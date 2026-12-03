"""Match complete defect footprints of two nested preparations by native gateway."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path

from verify import shard


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_footprints(folder, manifest, scratch):
    radius = int(manifest["run"].split("-r")[1])
    namespace = radius * 10**10
    previous = -1
    for chunk in manifest["parts"]:
        with shard(folder, chunk, scratch) as db:
            measurements = {}
            for table in ("faces", "seams", "deliveries"):
                # Local storage indices change when owners are added around a nested cut.
                # The native offsets, gateway slots, ranks and measured records stay comparable.
                names = [r[1] for r in db.execute("PRAGMA table_info("+table+")")
                         if r[1] != "component_id" and not r[1].endswith("_row")]
                grouped = defaultdict(list)
                for cid, *values in db.execute("SELECT component_id,"+",".join(names)+" FROM "+table):
                    grouped[cid].append(tuple(values))
                measurements[table] = grouped
            fields = ("component_id,class_id,shape,edges,faces,site_work_gaps,bond_work_half_gaps,"
                      "nonzero_faces,curl_sum,absolute_curl_half,squared_curl_half,"
                      "moving_primary_seams,zero_primary_transfer_strict_seams")
            for cid, cls, *properties in db.execute("SELECT "+fields+" FROM footprints ORDER BY component_id"):
                key = cid - namespace
                if not previous < key < 3 * 4**16:
                    raise ValueError("Catalogue anchor was duplicated or outside the native chart")
                previous = key
                signature = manifest["class_census"][str(cls)]["signature"]
                fixed = (signature, tuple(properties), tuple(sorted(measurements["faces"][cid])),
                         tuple(sorted(measurements["seams"][cid])))
                yield key, fixed, frozenset(measurements["deliveries"][cid])


def compare(earlier, later, scratch):
    files = [p / "catalogue.json" for p in (earlier, later)]
    manifests = [json.loads(p.read_bytes()) for p in files]
    small, large = manifests
    if (small["release"] != large["release"] or any(m["partial_pilot"] for m in manifests)
            or small["meta"]["boards"][0]["address_base"] != large["meta"]["boards"][0]["address_base"]
            or int(small["run"].split("-r")[1]) >= int(large["run"].split("-r")[1])):
        raise ValueError("Choose two complete, ordered cuts in the same native address chart")
    counts = Counter()
    small_stream = read_footprints(earlier, small, scratch)
    small_row = next(small_stream, None)
    for key, measurements, deliveries in read_footprints(later, large, scratch):
        counts["larger_footprints"] += 1
        if small_row is None or key < small_row[0]:
            counts["newly_complete_footprints"] += 1
            continue
        anchor, earlier_measurements, earlier_deliveries = small_row
        if key != anchor or earlier_measurements != measurements:
            raise ValueError(f"Smaller complete footprint {anchor} has different native geometry or readings")
        if not earlier_deliveries.issubset(deliveries):
            raise ValueError(f"Smaller footprint {anchor} lost an observed third receiver")
        counts["common_footprints"] += 1
        counts["common_face_records"] += len(measurements[2])
        counts["common_strict_seams"] += len(measurements[3])
        counts["common_third_receiver_records"] += len(earlier_deliveries)
        counts["newly_visible_receivers_on_common_footprints"] += len(deliveries - earlier_deliveries)
        small_row = next(small_stream, None)
    if small_row is not None:
        raise ValueError("Larger catalogue ended before the smaller catalogue")
    smaller = small["meta"]["totals"]
    if (counts["common_footprints"] != smaller["footprints"] or counts["common_strict_seams"] != smaller["seams"]
            or counts["common_third_receiver_records"] != smaller["deliveries"]
            or counts["larger_footprints"] != large["meta"]["totals"]["footprints"]):
        raise ValueError("Nested census did not account for the complete input catalogues")
    return {"schema": "ldc.nested-electric-footprints.v1", "release": small["release"],
            "catalogues": {m["run"]: digest(p) for m, p in zip(manifests, files, strict=True)},
            "native_manifests": {m["run"]: m["source_hashes"]["registry_sha256"] for m in manifests},
            "same_native_address_base": small["meta"]["boards"][0]["address_base"],
            "compared": ["canonical face geometry", "face collars and electric circulation", "rank and both native gateway receipts",
                         "primary charge and flux at both ends", "booked flux and inverse", "third receiver and facing records"],
            "counts": dict(counts)}


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("smaller", type=Path)
    cli.add_argument("larger", type=Path)
    cli.add_argument("--scratch", type=Path, required=True)
    cli.add_argument("--output", type=Path, required=True)
    args = cli.parse_args()
    result = compare(args.smaller, args.larger, args.scratch)
    args.output.write_text(json.dumps(result, indent=2)+"\n")
    print(json.dumps(result["counts"]))
