"""Export Level 202 contacts, strict formations and controls for the Collider."""

import argparse
import concurrent.futures
import hashlib
import json
import struct
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1] / "docs/LSS/data/reciprocal_seam_v5/catalogue.json"
JOB = "20261216-v5-r13952-02"
RELEASE = "20261216-recorded-seam-v5"
LEVEL = "level202-r13952"
ROOT = f"https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/{JOB}/observations/{LEVEL}/"
HOME = 1597151118
LAW = "reciprocal_seam_v5"
GROUPS = (
    "strict_electric",
    "strict_silent",
    "tie_exchange",
    "tie_stay",
    "quiet",
    "abstain",
)
LOAD = (0, 1, 1, 1, 1, 1, 2)
Q = (0, 1, 1, 1, 0, -3, -3)
PAIR = struct.Struct("<IIIH5Bb4B")
PIN = "e19aabc637ba02465c032deec76563468ba489a48b94d65d6d530af503b7459a"


def need(ok):
    if not ok:
        raise ValueError("Invalid archive reading")


def sha(b):
    return hashlib.sha256(b).hexdigest()


def contact(name, ordinal, raw):
    a, b, d, depth, t, pa, pb, x, y, flux, r, ra, rb, z = PAIR.unpack(raw)
    need(a != b and t < 3 and max(pa, pb) < 12 and max(ra, rb) < 6)
    need((z & 15) < 7 and z >> 4 < 7)
    need(r == int(name != "abstain" and abs(LOAD[z & 15] - LOAD[z >> 4]) == 2))

    def labels(v, table):
        return [table[v & 15], table[v >> 4]]

    if name == "abstain":
        need(x == y == 255 and depth == 0 and flux == -128)
        inc = out = cin = cout = [None, None]
        flux = None
        kind = "abstain"
    else:
        inc, out = labels(x, LOAD), labels(y, LOAD)
        cin, cout = labels(x, Q), labels(y, Q)
        need(
            depth > 0
            and sum(inc) == sum(out)
            and cout[0] - cin[0] == flux == cin[1] - cout[1]
        )
        kind = ["quiet", "tie", "strict"][abs(inc[0] - inc[1])]
        if kind == "strict":
            need(
                name == ("strict_electric" if flux else "strict_silent")
                and y in (0x45, 0x54)
            )
        elif kind == "tie":
            need(
                name == ("tie_stay" if x == y else "tie_exchange")
                and y in (x, (x >> 4) | ((x & 15) << 4))
            )
        else:
            need(name == "quiet" and x == y)
    return {
        "panel": "sample",
        "id": 3 * a + d % 3,
        "owners": [a, b],
        "slots": [d % 3, t],
        "ports": [pa, pb],
        "depth": depth,
        "incoming": inc,
        "outgoing": out,
        "charges_in": cin,
        "charges_out": cout,
        "kind": kind,
        "residual_strict": bool(r),
        "flux": flux,
        "group": name,
        "ordinal": ordinal,
        "record_sha256": sha(raw),
    }


def source(folder, staging):
    if staging:
        import boto3
        from botocore.config import Config
        from model.candidate_laws.reciprocal_seam.cloud.electric_storage import (
            ACCOUNT,
            BUCKET,
            REGION,
        )

        client = boto3.client(
            "s3",
            region_name=REGION,
            config=Config(
                connect_timeout=6,
                read_timeout=30,
                max_pool_connections=16,
                retries={"max_attempts": 6},
            ),
        )

    def read(name, offset, length, total):
        need(offset >= 0 and 0 < length <= total - offset)
        header = f"bytes={offset}-{offset + length - 1}"
        if folder:
            with (folder / name).open("rb") as stream:
                stream.seek(offset)
                data = stream.read(length)
        elif staging:
            response = client.get_object(
                Bucket=BUCKET,
                Key=f"runs/{JOB}/results/{LEVEL}/{name}",
                Range=header,
                ExpectedBucketOwner=ACCOUNT,
            )
            with response["Body"] as body:
                data = body.read()
            need(response["ContentRange"] == header.replace("=", " ") + f"/{total}")
        else:
            request = urllib.request.Request(
                ROOT + name, headers={"Range": header, "Accept-Encoding": "identity"}
            )
            for attempt in range(4):
                try:
                    with urllib.request.urlopen(request, timeout=45) as body:
                        need(
                            body.status == 206
                            and body.headers["Content-Range"]
                            == header.replace("=", " ") + f"/{total}"
                        )
                        data = body.read(length + 1)
                    break
                except OSError:
                    if attempt == 3:
                        raise
                    time.sleep(1 + attempt)
        need(len(data) == length)
        return data

    return read


def export(manifest, read):
    need(sha(manifest) == PIN)
    m = json.loads(manifest)
    need(
        [m[k] for k in ("law", "release", "job", "run", "shot", "seed", "passes")]
        == [LAW, RELEASE, JOB, LEVEL, 0, 2026120202, 1]
    )
    need(m["journal"]["observer_key"] == HOME and m["reporting_owners"] == 292008385)
    s = m["summary"]
    files = m["files"]

    def file(name):
        return files[LEVEL + "/catalogue/" + name]

    def full(name):
        f = file(name)
        data = read("catalogue/" + name, 0, f["bytes"], f["bytes"])
        need(sha(data) == f["sha256"])
        return json.loads(data)

    def info(g, n, width):
        fn = g + ".bin"
        if not n:
            need(LEVEL + "/catalogue/" + fn not in files)
            return {"count": 0, "bytes": 0, "sha256": None, "url": None}
        spec = file(fn)
        need(spec["bytes"] == n * width)
        return {
            "count": n,
            "bytes": spec["bytes"],
            "sha256": spec["sha256"],
            "url": ROOT + "catalogue/" + fn,
        }

    need(full("counts.json") == s)
    centre = full("central.json")
    need(len(centre) == 21 and len({r["id"] for r in centre}) == 21)
    directory = {g: info(g, s["group_counts"][g], PAIR.size) for g in GROUPS}
    need(sum(z["count"] for z in directory.values()) == s["offers"])
    samples = []
    for group, meta in directory.items():
        n = meta["count"]
        if n:
            samples.extend(
                (group, k) for k in sorted({1 + i * (n - 1) // 15 for i in range(16)})
            )

    def get(pair):
        g, ordinal = pair
        return contact(
            g,
            ordinal,
            read(
                "catalogue/" + g + ".bin", (ordinal - 1) * 24, 24, directory[g]["bytes"]
            ),
        )

    seen = {r["id"] for r in centre}
    records = list(centre)
    with concurrent.futures.ThreadPoolExecutor(10) as pool:
        for row in pool.map(get, samples):
            if row["id"] not in seen:
                records.append(row)
            else:
                need(
                    all(
                        next(c for c in centre if c["id"] == row["id"])[field]
                        == row[field]
                        for field in [
                            "owners",
                            "depth",
                            "kind",
                            "flux",
                            "outgoing",
                            "incoming",
                        ]
                    )
                )
            seen.add(row["id"])
    # Include a positive control for the independent terminal-gap filter.
    # The targeted examples have no sampling weight in a frequency estimate.
    for g in ("tie_exchange", "tie_stay", "quiet"):
        entry = directory[g]
        length = min(entry["count"], 4096)
        if not length:
            continue
        block = read("catalogue/" + g + ".bin", 0, PAIR.size * length, entry["bytes"])
        for i in range(length):
            edge = block[PAIR.size * i : PAIR.size * (i + 1)]
            if edge[20]:
                row = contact(g, i + 1, edge)
                if row["id"] not in seen:
                    row["selection"] = "terminal gap control"
                    records.append(row)
                    seen.add(row["id"])
                break
    return {
        "law": LAW,
        "release": RELEASE,
        "campaign": JOB,
        "run": LEVEL,
        "seed": m["seed"],
        "shot": 0,
        "manifest_sha256": PIN,
        "manifest_url": ROOT + "manifest.json",
        "summary": dict(s, receiver_key=HOME),
        "records": records,
        "directory": directory,
        "material": {
            k: {**files[LEVEL + "/material/" + k], "url": ROOT + "material/" + k}
            for k in ("core-mask.u8", "rows.u8", "electric.i8", "visits.u8", "keys.u64")
        },
        "formations": {
            "index": info(
                "formations", s["complete_footprints"] + s["rim_footprints"], 32
            ),
            "footprints": info("footprints", s["footprint_edges"], 40),
        },
        "record_selection": "All internal contacts in the central three rings and up to 16 evenly spaced ordinals in each directory. Also the first terminal gap, if present, among the first 4096 entries of each tie and quiet group. Group counts use all core contacts.",
        "units": "Charge in thirds. Depth orders dependencies. It does not measure elapsed time.",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "manifest", type=Path, help="The pinned level202-r13952 manifest.json"
    )
    opt = parser.add_mutually_exclusive_group()
    opt.add_argument(
        "--local", type=Path, help="Parent of catalogue/ in a verified local copy"
    )
    opt.add_argument(
        "--staging",
        action="store_true",
        help="Use the authenticated RER staging reader before release",
    )
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = export(args.manifest.read_bytes(), source(args.local, args.staging))
    raw = (json.dumps(result, indent=2, allow_nan=False) + "\n").encode()
    if args.check:
        need(DEST.read_bytes() == raw)
    else:
        DEST.parent.mkdir(parents=True, exist_ok=True)
        DEST.write_bytes(raw)
    print(
        len(result["records"]),
        "indexed comparisons,",
        result["summary"]["offers"],
        "total,",
        sha(raw),
    )
