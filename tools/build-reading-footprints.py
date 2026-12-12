#!/usr/bin/env python3
"""Join the dossier support offsets to the verified Level 202 formation index."""

import argparse
import gzip
import json
import sqlite3
from contextlib import closing
from hashlib import sha256
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "docs/LSS/data"
READINGS = DATA / "observer-readings"
OUT = READINGS / "footprint-links.json"
RUN = "level202-r7904"
RELEASE = "20261203-electric-seams-v1"
ARCHIVE = (
    Path("/Volumes/My Passport/OPH Universes/Reciprocal Seam")
    / RELEASE
    / "observations"
)
MANIFEST = "c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac"
CATALOGUE = "288263d7ac90aeccaa828def34a8ed7deef9c4886a909f983947e0ce71854f86"
PROFILES = "20fc83013bc60aa78974d2a1b781f503bd2054a861594825382ec77b79d9ad49"
PAIRS = "125d56dee6c3216d0021f3caac308724f509a2ec427c44f0d078a1df7d0c994b"


def check(ok, message):
    if not ok:
        raise ValueError(message)


def authenticated(path, digest):
    data = path.read_bytes()
    check(sha256(data).hexdigest() == digest, f"Unexpected digest of {path}")
    return data


def expanded(root, ref):
    path = root / ref["file"]
    data = gzip.decompress(
        authenticated(path, ref["compressed_sha256"])
        if "compressed_sha256" in ref
        else path.read_bytes()
    )
    check(
        len(data) == ref["expanded"] and sha256(data).hexdigest() == ref["sha256"],
        f"Invalid expanded index {path}",
    )
    return data


def database(root, ref):
    db = sqlite3.connect(":memory:")
    db.deserialize(expanded(root, ref))
    db.execute("PRAGMA query_only = ON")
    return closing(db)


def support():
    rows = json.loads(authenticated(READINGS / "pairs.json", PAIRS))
    dossiers = json.loads((READINGS / "dossiers.json").read_bytes())
    check(
        dossiers["inputs"]["pairs.json"] == PAIRS
        and dossiers["manifest_sha256"] == MANIFEST
        and (dossiers["release"], dossiers["run"]) == (RELEASE, RUN),
        "Unexpected dossier inputs",
    )
    check(len(dossiers["pairs"]) == len(rows), "Incomplete dossier index")
    offsets, strict = set(), []
    for a, b, *_, seams in rows:
        stored = dossiers["pairs"][f"{a}-{b}"]["archive"]["seams"]
        check([e[:9] for e in stored] == seams, f"Dossier differs at {a}-{b}")
        for x, _, _, y, _, _, change, _, formed in seams:
            offsets.update((x, y))
            if formed:
                strict.append((x, y, change))
    check(len(offsets) == dossiers["observers"], "Incorrect support size")
    return offsets, strict


def unsigned(data):
    # Same ULEB128 (component-ID increment, group) pairs as formation-profiles.js.
    value = shift = 0
    for byte in data:
        value |= (byte & 127) << shift
        if byte < 128:
            yield value
            value = shift = 0
        else:
            shift += 7
    check(shift == 0, "Incomplete formation index")


def profiles(ids, meta):
    root = DATA / "profiles"
    p = json.loads(authenticated(root / f"{RUN}.json", PROFILES))
    check(
        (p["run"], p["release"], p["catalogue_sha256"], p["native_manifest_sha256"])
        == (RUN, RELEASE, CATALOGUE, MANIFEST),
        "Wrong profile acquisition",
    )
    check(p["footprints"] == meta["meta"]["totals"]["footprints"], "Wrong index size")
    values = unsigned(expanded(root, p["index"]))
    counts = [0] * len(p["groups"])
    component = 7904 * 10**10
    selected = {}
    for _ in range(p["footprints"]):
        delta, group = next(values), next(values)
        component += delta
        g = p["groups"][group]
        if delta == 0 or (not counts[group] and component != g["first_id"]):
            raise ValueError("Invalid formation order")
        counts[group] += 1
        if component in ids:
            row = {k: v for k, v in g.items() if k not in ("first_id", "count")}
            row["energy18"] = 9 * row["moving_primary_seams"]
            selected[component] = row
    check(
        next(values, None) is None and counts == [g["count"] for g in p["groups"]],
        "Invalid profile totals",
    )
    check(selected.keys() == ids, "Missing linked profiles")
    return selected, p["index"]["sha256"]


def build(archive):
    root = archive / "audits" / f"{RUN}-defect-catalogue" / "catalogue"
    manifest = json.loads(authenticated(archive / RUN / "manifest.json", MANIFEST))
    meta = json.loads(authenticated(root / "catalogue.json", CATALOGUE))
    for item in (manifest, meta):
        check((item["run"], item["release"]) == (RUN, RELEASE), "Wrong acquisition")
    check(
        meta["production"] and meta["source_hashes"]["registry_sha256"] == MANIFEST,
        "Station directory does not certify the requested run",
    )
    offsets, strict = support()
    routes = meta["routes"]["l202"]
    stations = {}
    with database(root, routes) as db:
        for offset in sorted(offsets):
            hits = db.execute(
                "SELECT component_id FROM stations WHERE station=?", (offset,)
            )
            components = sorted({n for (n,) in hits})
            if components:
                stations[offset] = components
    with database(root, meta["unmapped"]) as db:
        extras = db.execute(
            "SELECT station_offset FROM unlinked_formed_halves WHERE board='l202'"
        )
        additional = sorted(offsets & {x for (x,) in extras})
    ids = {i for components in stations.values() for i in components}
    footprints, index_hash = profiles(ids, meta)
    with database(root, meta["search"]) as db:
        db.row_factory = sqlite3.Row
        for component, profile in footprints.items():
            result = db.execute(
                "SELECT * FROM footprints WHERE component_id=?", (component,)
            ).fetchone()
            check(
                result is not None
                and all(result[k] == profile[k] for k in result.keys() if k in profile),
                f"Formation and search records disagree for {component}",
            )
            for key in ("tested_deliveries", "topology_status"):
                profile[key] = result[key]

    # Check every strict occurrence, even when a particular opening sums to zero.
    for x, y, change in strict:
        common = set(stations.get(x, [])) & set(stations.get(y, []))
        check(len(common) == 1, f"Ambiguous strict contact {x}, {y}")
        profile = footprints[common.pop()]
        moving = profile["moving_primary_seams"]
        check(
            abs(change) in (0, 3)
            and (moving > 0 if change else moving < profile["edges"]),
            f"Opening incompatible with profile at {x}, {y}",
        )

    return {
        "schema": "oph.observer-census.footprint-links.v1",
        "release": RELEASE,
        "run": RUN,
        "manifest_sha256": MANIFEST,
        "catalogue_sha256": CATALOGUE,
        "inputs": {
            "pairs.json": PAIRS,
            "profiles": PROFILES,
            "expanded_profile_index": index_hash,
            **{
                ref["file"]: ref["sha256"]
                for ref in (routes, meta["search"], meta["unmapped"])
            },
        },
        "guide": {
            "domain": "Only offsets at the two ends of dossier archive seams. Additional calibration "
            "receivers outside these supports are not indexed. Index hashes cover expanded bytes.",
            "stations": "All matching complete footprint IDs by offset, including booked receivers. "
            "An absent support offset has no route in this index. Additional lists offsets "
            "on truncated components. This audit joins records across instruments. It cannot "
            "establish what caused a reading or which comparisons reached one observer.",
            "footprints": "A complete footprint can extend beyond the pair. Its energy18 divided by 18 "
            "is the sum of squared strict electric changes at one end per seam divided by "
            "18, relative to zero incoming field. It excludes binding and material terms. "
            "No rest mass is inferred. Information_bits is the surprisal of the shape class "
            "among complete footprints on this cut.",
            "readout": "Third receipts and lower_z, upper_z counts use separately booked weak comparisons. "
            "Zero counts with no measured Z leave the sign unknown. Tested deliveries counts "
            "third receipts with a covered topology comparison.",
        },
        "summary": {
            "observers": len(offsets),
            "linked": len(stations),
            "additional": len(additional),
            "footprints": len(footprints),
            "strict_occurrences": len(strict),
        },
        "stations": stations,
        "additional": additional,
        "footprints": footprints,
    }


def main():
    parser = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""Run with Python 3.11+ and SQLite deserialize support from the repository root.
  node tools/build-reading-dossiers.mjs --verify
  python3 tools/build-reading-footprints.py
  python3 tools/build-reading-footprints.py --verify

The default writes docs/LSS/data/observer-readings/footprint-links.json.
The tests check run and index hashes, every dossier contact against pairs.json,
profile totals, shape and weak outcomes against the search index, and every
strict contact against both station routes and the electric profile.
Only mounted audit indexes and the run manifest are needed from the archive.""",
    )
    parser.add_argument(
        "--archive",
        type=Path,
        default=ARCHIVE,
        help=f"observations root (default {ARCHIVE})",
    )
    parser.add_argument(
        "--verify", action="store_true", help="compare bytes without writing"
    )
    args = parser.parse_args()
    result = build(args.archive)
    data = (
        json.dumps(result, separators=(",", ":"), ensure_ascii=False) + "\n"
    ).encode()
    if args.verify:
        check(OUT.read_bytes() == data, f"Stale receipt {OUT}")
    else:
        OUT.write_bytes(data)
    print("Verified" if args.verify else "Wrote", OUT.name, result["summary"])


if __name__ == "__main__":
    main()
