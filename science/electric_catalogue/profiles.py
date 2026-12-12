"""Compile the Level 202 formation profiles and their run-local ID index.

Requires Python 3.11+ with sqlite3.deserialize and cryptography. The index is
a sequence of unsigned LEB128 pairs (component ID delta, zero-based group).
The first delta starts at radius * 10**10. A group gives the strict-link
electric energy in field units as moving_primary_seams / 2, verified against
both endpoint records below. The catalogue has no whole-body mass reading.
"""
import argparse
from array import array
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import gzip
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sqlite3

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey


RELEASE = "20261203-electric-seams-v1"
ARCHIVE = Path("/Volumes/My Passport/OPH Universes/Reciprocal Seam") / RELEASE / "observations"
OUTPUT = Path(__file__).resolve().parents[2] / "docs/LSS/data/profiles"
# Same public key and reviewed catalogues as docs/LSS/discovery-source.js.
SIGNER = Ed25519PublicKey.from_public_bytes(
    bytes.fromhex("c9f7d5fb871e0321a733c506cce96db2e141b76dc46e6e98a62dd48b0c8ccd0c")
)
CATALOGUES = {
    "level202-r2582": "a1d774e48009f0b482e68a0f41ce484739d2eea4f1112053b057f60875ae34c9",
    "level202-r3000": "9e8a82ece3dbd36c3c78ba804bfacc3c19dec5c527f6d13ea27c84a27d78a676",
    "level202-r7904": "288263d7ac90aeccaa828def34a8ed7deef9c4886a909f983947e0ce71854f86",
}
FIELDS = (
    "class_id", "shape", "edges", "faces", "nonzero_faces", "moving_primary_seams",
    "site_work_gaps", "bond_work_half_gaps", "information_bits", "third_receipts",
    "lower_z", "upper_z", "readout_group",
)
# Reconstruct each comparison separately before joining on the footprint ID.
# The signed face collar and the primary transfer measure different quantities.
READINGS = """
WITH links AS (
    SELECT component_id, count(*) AS n, sum(bond_work_half_gaps) AS work,
           sum(first_primary_flux_thirds * first_primary_flux_thirds) AS squares,
           sum(CASE WHEN first_primary_flux_thirds IN (-3,0,3)
                     AND first_primary_flux_thirds = -second_primary_flux_thirds
                     AND first_primary_flux_thirds = first_settled_charge_thirds - first_initial_charge_thirds
                     AND second_primary_flux_thirds = second_settled_charge_thirds - second_initial_charge_thirds
                    THEN 1 ELSE 0 END) AS agreed
    FROM seams GROUP BY component_id
), collars AS (
    SELECT component_id, count(*) AS size, sum(curl != 0) AS marked, sum(curl) AS balance
    FROM faces GROUP BY component_id
), receivers AS (
    SELECT component_id, count(*) AS delivered,
           sum(active_axis = 'Z' AND corrected_active = 0) AS lo,
           sum(active_axis = 'Z' AND corrected_active = 1) AS hi
    FROM deliveries GROUP BY component_id
)
SELECT f.component_id, {fields}
FROM footprints f JOIN links USING(component_id) JOIN collars USING(component_id)
LEFT JOIN receivers USING(component_id)
WHERE f.board = 'l202' AND n = f.edges AND agreed = n
  AND squares = 9 * f.moving_primary_seams
  AND n = f.moving_primary_seams + f.zero_primary_transfer_strict_seams
  AND work = f.bond_work_half_gaps AND size = f.faces
  AND marked = f.nonzero_faces AND balance = 0
  AND coalesce(delivered, 0) = f.third_receipts
  AND coalesce(lo, 0) = f.lower_z AND coalesce(hi, 0) = f.upper_z
ORDER BY f.component_id
""".format(fields=", ".join("f." + name for name in FIELDS))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def checked_bytes(raw, digest, name):
    require(sha256(raw).hexdigest() == digest, f"SHA-256 mismatch for {name}")
    return raw


def source(archive, run):
    folder = archive / "audits" / (run + "-defect-catalogue")
    raw = (folder / "discovery.json").read_bytes()
    SIGNER.verify((folder / "discovery.ed25519").read_bytes(), raw)
    discovery = json.loads(raw)
    native = archive / run / "manifest.json"
    catalogue = folder / "catalogue/catalogue.json"
    require(discovery["complete_reporting_core"] is True
            and discovery["native_manifest"] == native.relative_to(archive).as_posix()
            and discovery["products"]["catalogue"] == {
                "path": catalogue.relative_to(archive).as_posix(), "sha256": CATALOGUES[run]
            }, f"Unexpected products for {run}")
    digest = discovery["native_manifest_sha256"]
    manifest = json.loads(checked_bytes(native.read_bytes(), digest, native))
    cat = json.loads(checked_bytes(catalogue.read_bytes(), CATALOGUES[run], catalogue))
    for record in (discovery, manifest, cat):
        require((record["release"], record["run"]) == (RELEASE, run), f"Wrong run for {run}")
    require(cat["source_hashes"]["registry_sha256"] == digest and cat["partial_pilot"] is False,
            f"Wrong source or incomplete catalogue for {run}")
    totals = cat["meta"]["totals"]
    for key in ("footprints", "seams", "deliveries"):
        require(totals[key] == discovery["counts"][key], f"{run} inconsistent count of {key}")
    return catalogue.parent, cat


def read_parts(folder, parts):
    # Prefetch a bounded number of detail shards. The order is the signed order
    # even when reads from the external drive complete out of sequence.
    with ThreadPoolExecutor(max_workers=4) as readers:
        for start in range(0, len(parts), 12):
            batch = parts[start:start + 12]
            files = [folder / part["file"] for part in batch]
            for part, packed in zip(batch, readers.map(Path.read_bytes, files), strict=True):
                yield read_part(part, packed)


def read_part(part, packed):
    filename = part["file"]
    checked_bytes(packed, part["compressed_sha256"], filename)
    raw = checked_bytes(gzip.decompress(packed), part["sha256"], filename)
    require(len(packed) == part["bytes"] and len(raw) == part["expanded"], f"Size mismatch in {filename}")
    with closing(sqlite3.connect(":memory:")) as db:
        db.deserialize(raw)
        rows = db.execute(READINGS).fetchall()
        # A missing, inconsistent or uncorroborated record must fail the build.
        require(len(rows) == part["count"] == db.execute("SELECT count(*) FROM footprints").fetchone()[0]
                and rows[0][0] == part["first"] and rows[-1][0] == part["last"],
                f"Missing or inconsistent readings in {filename}")
        return rows


def varint(data, value):
    while value >= 128:
        data.append(128 | (value & 127))
        value >>= 7
    data.append(value)


def compile_profiles(archive, run):
    folder, cat = source(archive, run)
    previous = int(run.split("-r")[1]) * 10**10
    deltas, indices = array("Q"), array("I")
    groups, lookup = [], {}
    for rows in read_parts(folder, cat["parts"]):
        for row in rows:
            cid, key = row[0], row[1:]
            require(cid > previous, f"Unordered or repeated footprint {cid}")
            if key not in lookup:
                lookup[key] = len(groups)
                groups.append(dict(zip(FIELDS, key, strict=True), count=0, first_id=cid))
            index = lookup[key]
            groups[index]["count"] += 1
            deltas.append(cid - previous)
            indices.append(index)
            previous = cid

    totals, coverage = cat["meta"]["totals"], cat["meta"]["coverage"]["l202"]
    classes, branches = Counter(), Counter()
    links = moving = receipts = 0
    for group in groups:
        count = group["count"]
        cls = str(group["class_id"])
        require(group["shape"] == cat["class_census"][cls]["shape"], f"Wrong shape for class {cls}")
        classes[cls] += count
        branches[group["readout_group"]] += count
        links += count * group["edges"]
        moving += count * group["moving_primary_seams"]
        receipts += count * group["third_receipts"]
    flux = cat["first_endpoint_primary_flux_thirds"]
    require(len(indices) == totals["footprints"] and receipts == totals["deliveries"]
            and links == totals["seams"] == coverage["complete_component_strict_seams"]
            and moving == flux["-3"] + flux["3"] and links - moving == flux["0"]
            and classes == {k: v["footprints"] for k, v in cat["class_census"].items()}
            and branches == cat["readout_groups"], f"Profile counts disagree for {run}")

    # Minimize varint lengths. Ties retain the order of first occurrence.
    order = sorted(range(len(groups)), key=lambda i: -groups[i]["count"])
    rank = {old: new for new, old in enumerate(order)}
    binary = bytearray()
    for delta, index in zip(deltas, indices, strict=True):
        varint(binary, delta)
        varint(binary, rank[index])
    result = {
        "schema": "ldc.formation-profiles.v1", "release": RELEASE, "run": run,
        "native_manifest_sha256": cat["source_hashes"]["registry_sha256"],
        "catalogue_sha256": CATALOGUES[run],
        "footprints": len(indices), "strict_links": links,
        "truncated_components": coverage["boundary_truncated_components_in_signed_seam_census"],
        "groups": [groups[i] for i in order],
        "index": {"file": run + ".bin.gz", "sha256": sha256(binary).hexdigest(), "expanded": len(binary)},
    }
    return result, binary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, default=ARCHIVE, help="Electric release observations directory")
    parser.add_argument("--output", type=Path, default=OUTPUT, help="Profile directory")
    parser.add_argument("--run", choices=CATALOGUES, help="Process a single cut (default: all three)")
    parser.add_argument("--verify", action="store_true", help="Recompute and compare JSON and expanded index bytes")
    args = parser.parse_args()
    if not args.verify:
        args.output.mkdir(parents=True, exist_ok=True)
    for run in ([args.run] if args.run else CATALOGUES):
        profiles, binary = compile_profiles(args.archive, run)
        metadata = (json.dumps(profiles, separators=(",", ":"), allow_nan=False) + "\n").encode()
        index_file = args.output / profiles["index"]["file"]
        json_file = args.output / (run + ".json")
        if args.verify:
            require(json_file.read_bytes() == metadata, f"{json_file} differs from the release")
            require(gzip.decompress(index_file.read_bytes()) == binary, f"{index_file} differs from the release")
        else:
            buf = BytesIO()
            with gzip.GzipFile(fileobj=buf, mode="wb", mtime=0) as compressed:
                compressed.write(binary)
            index_file.write_bytes(buf.getvalue())
            json_file.write_bytes(metadata)
        print(f"{run} {profiles['footprints']} footprints, {len(profiles['groups'])} groups, "
              f"JSON SHA-256 {sha256(metadata).hexdigest()}", flush=True)


if __name__ == "__main__":
    main()
