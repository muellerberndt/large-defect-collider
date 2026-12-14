"""Build the clock and one-sweep sidecar without copying the group directory.

Run from the Collider root with python3 -B science/collective/measurements.py
/path/to/reverse-engineering-reality. For a deliberate source revision, update
the measurement digest in docs/LSS/v4-collective-measures.js and renew data
receipts. Verify with node tools/verify-collective-measures.mjs. No mounted
archive required.
"""

import argparse
from array import array
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import struct

DATA = Path(__file__).resolve().parents[2] / "docs/LSS/data/reciprocal_seam_v4"
RESEARCH = "model/candidate_laws/reciprocal_seam_v4/openwave/row_26"
PINS = {
    "collective_index.json": "6ddd16a178f21f65e6090a07c446963830b3d867c3d55dd8076e6a4d8851d161",
    "collective_dates.bin": "a52a388e12a91b83ca17f46da4700716be957c73cc49d46794ca88ed9e11032b",
    "group_return.json": "7bea00ec9f586ee64665279248c2d3b62e17b7cf877a2c1b102c05bbbf9d9e96",
    "group_returns.bin": "38c5fdd82d0e78ed6b6fbf6e68d62fa3f2e710e0ca2270fb9b3287d0565d9c34",
}


def require(test, why):
    if not test:
        raise ValueError(why)


def read(root, name, digest):
    data = (root / name).read_bytes()
    require(sha256(data).hexdigest() == digest, name)
    return data


def group_pages(meta, dates):
    groups, homes = 139530, 885430
    require(
        dates[:16] == struct.pack("<4sIII", b"RGC1", 1, groups, homes), "RER header"
    )
    site = 16 + 14 * groups
    require(len(dates) == site + 6 * homes, "RER size")
    rows = array("I")
    compressed = {}
    receipts = json.loads((DATA.parent / "receipts.json").read_bytes())["files"]
    idx = pos = 0
    for j, f in enumerate(meta["index"]["groups"]):
        data = gzip.decompress(read(DATA, f["path"], f["sha256"]))
        n, m = f["count"], f["homes"]
        require(
            data[:16] == struct.pack("<4sIII", b"LDCG", 1, n, m) and pos == f["first"],
            "group page",
        )
        members = data[16 + 24 * n :]
        require(len(members) == 4 * m, "group membership")
        rows.extend(a for (a,) in struct.iter_unpack("<I", members))
        # Six per-home byte planes: unsigned offset from the anchor and date
        # delta from the first listed home (first is absolute, mod 65536).
        # Lengths, flags, identifiers and archive rows stay in the parent page.
        offsets = bytearray()
        stamps = bytearray()
        for row, anchor, slot, repairs, flags, top, pattern in struct.iter_unpack(
            "<IIBBxBHH8x", data[16 : 16 + 24 * n]
        ):
            expected = struct.unpack_from("<QHHBB", dates, 16 + 14 * pos)
            require(
                expected == (3 * anchor + slot, top, pattern, repairs, flags),
                "wrong group join",
            )
            stop = idx + 2 * repairs
            require(min(rows[idx:stop]) == row, "incorrect archive anchor")
            start = idx
            while idx < stop:
                off, date = struct.unpack_from("<IH", dates, site + 6 * idx)
                require(date <= 13952 or date == 65535, "clock range")
                require((off == anchor) == (rows[idx] == row), "native anchor")
                offsets.extend(struct.pack("<I", off - anchor))
                if idx == start:
                    first = date
                stamps.extend(
                    struct.pack("<H", date if idx == start else (date - first) % 65536)
                )
                idx += 1
            pos += 1
        require(len(stamps) == 2 * m, "page extent")
        raw = struct.pack("<4sIII", b"LDM1", j, n, m)
        raw += b"".join(offsets[k::4] for k in range(4)) + stamps[::2] + stamps[1::2]
        # zlib versions can differ. Reuse the checked-in compressed bytes
        # only after validating their receipt and exact decompressed contents.
        name = f"collective/measures-{j:02d}.bin.gz"
        compressed[name] = gzip.compress(raw, compresslevel=9, mtime=0)
        if (DATA / name).exists():
            previous = (DATA / name).read_bytes()
            if (
                sha256(previous).hexdigest()
                == receipts.get("reciprocal_seam_v4/" + name)
                and gzip.decompress(previous) == raw
            ):
                compressed[name] = previous
    require((pos, idx) == (groups, homes), "missing group")
    # Native archive row order is offset order. Check every offset and the
    # reverse page's group position instead of trusting a second forward copy.
    order = iter(sorted(range(homes), key=rows.__getitem__))
    end = array("I")
    total = 0
    for i in range(groups):
        total += 2 * dates[16 + 14 * i + 12]
        end.append(total)
    prior_row = prior_offset = -1
    for f in meta["index"]["homes"]:
        data = gzip.decompress(read(DATA, f["path"], f["sha256"]))
        n = f["count"]
        require(
            data[:12] == struct.pack("<4sII", b"LDCH", 1, n)
            and len(data) == 12 + 8 * n,
            "reverse page",
        )
        for k in range(n):
            i = next(order)
            off = struct.unpack_from("<I", data, 12 + 4 * k)[0]
            owner = struct.unpack_from("<I", data, 12 + 4 * (k + n))[0]
            require(
                prior_row < rows[i]
                and prior_offset < off
                and off == struct.unpack_from("<I", dates, site + 6 * i)[0],
                "reverse home",
            )
            require((end[owner - 1] if owner else 0) <= i < end[owner], "reverse group")
            prior_row, prior_offset = rows[i], off
    require(next(order, None) is None, "missing reverse page")
    return compressed


def correlated(meta, pat, codes):
    counts = {t["id"]: Counter() for t in meta["topologies"]}
    keys = [
        (top, k)
        for top in sorted(counts)
        for k in range(1, 1 + len(pat["topologies"][str(top)]))
    ]
    lookup = dict(zip(keys, codes, strict=True))
    unlike = ordered = 0
    for f in meta["index"]["groups"]:
        data = gzip.decompress(read(DATA, f["path"], f["sha256"]))
        for flags, t, k, charge in struct.iter_unpack(
            "<11xBHHb7x", data[16 : 16 + 24 * f["count"]]
        ):
            code = lookup[t, k]
            if flags & 3 or code >> 6:
                continue
            if code & 7:
                unlike += 1
            elif "1" in pat["topologies"][str(t)][k - 1][2]:
                ordered += 1
            else:
                continue
            counts[t][charge] += 1
    require((unlike, ordered) == (103742, 30500), "closed tree transfer")
    return counts


def build(rer):
    root = rer / RESEARCH
    index, dates, returns, codes = (read(root, k, v) for k, v in PINS.items())
    index = json.loads(index)
    returns = json.loads(returns)
    meta, patterns = (
        json.loads(read(DATA, k, v)) for k, v in returns["catalogue_inputs"].items()
    )
    for doc in (index, returns, patterns):
        require(
            doc["manifest_sha256"] == meta["manifest_sha256"]
            and doc["run"] == meta["run"],
            "different run",
        )
    require(
        index["sha256"]
        == returns["member_index_sha256"]
        == PINS["collective_dates.bin"],
        "member digest",
    )
    require(
        returns["patterns_sha256"] == PINS["group_returns.bin"] and len(codes) == 15979,
        "pattern digest",
    )
    correlation = correlated(meta, patterns, codes)
    blobs = group_pages(meta, dates)
    blobs["collective/returns.bin"] = codes
    receipt = dict(
        schema="ldc.collective-measures.v1",
        law=meta["law"],
        campaign=meta["campaign"],
        seed=meta["seed"],
        shot=meta["shot"],
        source_sha256=PINS,
        catalogue_sha256=returns["catalogue_inputs"],
        **{
            k: index[k]
            for k in (
                "run",
                "release",
                "manifest_sha256",
                "observer_zero",
                "horizon",
                "central_sha256",
                "all_homes",
                "sensitivity",
                "anchors",
            )
        },
        counts=returns["counts"],
        correlated=correlation,
        units=returns["units"],
        by_field_and_unlike={
            f: {
                n: dict(probability=r["probability"], lower=r["lower"])
                for n, r in bank.items()
            }
            for f, bank in returns["by_field_and_unlike"].items()
        },
        pages=[
            dict(
                path=k,
                sha256=sha256(v).hexdigest(),
                group_sha256=meta["index"]["groups"][i]["sha256"],
            )
            for i, (k, v) in enumerate(blobs.items())
            if k.endswith(".gz")
        ],
    )
    blobs["collective-measures.json"] = (
        json.dumps(receipt, separators=(",", ":"), allow_nan=False) + "\n"
    ).encode()
    for k, v in blobs.items():
        if not (DATA / k).exists() or (DATA / k).read_bytes() != v:
            (DATA / k).write_bytes(v)
    print(
        f"Checked 139530 groups and 885430 member dates. Wrote {len(blobs)} files, {sum(map(len, blobs.values()))} bytes."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rer", type=Path)
    build(parser.parse_args().rer)
