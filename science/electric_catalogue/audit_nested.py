"""Compare all Level 202 detail rows, component partitions and browser indexes.

The native reverse-walk audit in verify.py binds the seam and face observations.
This second pass starts at the authenticated SQLite shards. It does not call
the producer's component, classification, search or receiver code.
"""

import argparse
from collections import Counter, defaultdict
from contextlib import closing
import gzip
import json
from pathlib import Path
import sqlite3

import numpy as np
from profiles import ARCHIVE, CATALOGUES, RELEASE, checked_bytes, require, source

RUNS = tuple(CATALOGUES)
OUTPUT = (
    Path(__file__).resolve().parents[2]
    / "docs/LSS/data/discovery/nested-catalogues.json"
)


def attach(db, folder, ref, alias):
    packed = checked_bytes(
        (folder / ref["file"]).read_bytes(), ref["compressed_sha256"], ref["file"]
    )
    raw = checked_bytes(gzip.decompress(packed), ref["sha256"], ref["file"])
    require(
        len(raw) == ref["expanded"] and len(packed) == ref["bytes"],
        "Wrong database size",
    )
    db.deserialize(raw, name=alias)


def classify(seams, faces):
    """Independent tree centre from minimum eccentricity. Account for every face."""
    curls = {f: c for f, c, _ in faces}
    require(
        len(curls) == len(faces) == len(seams) + 1,
        "Repeated face or non-tree component",
    )
    if len(seams) == 1:
        left, right, sign = seams[0]
        require(
            left != right and curls[left] == sign == -curls[right] and abs(sign) == 1,
            "One-link collar mismatch",
        )
        return "single_seam_dipole", "single"
    adj = defaultdict(list)
    net = Counter()
    for left, right, sign in seams:
        require(left != right and abs(sign) == 1, "Invalid edge")
        adj[left].append(right)
        adj[right].append(left)
        net[left] += sign
        net[right] -= sign
    require(dict(net) == curls, "Face incidence does not reproduce the signed collar")

    def eccentricity(root):
        distance = {root: 0}
        queue = [root]
        for u in queue:
            for v in adj[u]:
                if v not in distance:
                    queue.append(v)
                    distance[v] = distance[u] + 1
        require(len(distance) == len(curls), "Disconnected footprint")
        return max(distance.values())

    def tree(u, parent, polarity):
        return polarity * curls[u], tuple(
            sorted(tree(v, u, polarity) for v in adj[u] if v != parent)
        )

    radii = {u: eccentricity(u) for u in curls}
    centers = [u for u, r in radii.items() if r == min(radii.values())]
    code = min(tree(u, None, sign) for u in centers for sign in (-1, 1))
    if any(len(a) > 2 for a in adj.values()):
        shape = "branched_component"
    elif any(curls[u] for u, a in adj.items() if len(a) == 2):
        shape = "path_with_internal_face_sum"
    else:
        shape = "extended_balanced_path"
    return shape, repr(code)


def compare_indexes(db, fields, first, last):
    """Use indexed lookups for each expected key and check the reverse counts at EOF."""
    mismatch = " OR ".join(f"f.{k} IS NOT s.{k}" for k in fields)
    # CROSS JOIN lets SQLite look up just this shard's IDs via the facts primary key.
    # A LEFT JOIN would materialize the whole search view for each part.
    matched = db.execute(f"""SELECT count(*) FROM part.footprints f
      CROSS JOIN main.footprints s USING(component_id) WHERE NOT ({mismatch})""").fetchone()[
        0
    ]
    require(
        matched == db.execute("SELECT count(*) FROM part.footprints").fetchone()[0],
        f"Search differs in {first}..{last}",
    )
    # The station index has one row per (participant, component), including a
    # booked receiver in the halo. Multiple roles can give the same row.
    routes, matched = db.execute("""
      WITH expected(station, component_id) AS (
        SELECT first_offset, component_id FROM part.seams UNION
        SELECT second_offset, component_id FROM part.seams UNION
        SELECT receiver_offset, component_id FROM part.seam_dispositions WHERE receiver_offset IS NOT NULL
      )
      SELECT count(*),sum((SELECT count(*) FROM lookup.stations r
          WHERE r.station=e.station AND r.component_id=e.component_id)=1) FROM expected e
    """).fetchone()
    require(routes == matched, f"Wrong native station route in {first}..{last}")
    search = list(
        db.execute(
            """SELECT component_id,outcome,star_comparison FROM main.transport
      WHERE component_id BETWEEN ? AND ? ORDER BY 1,2,3""",
            (first, last),
        )
    )
    detail = list(
        db.execute("""SELECT DISTINCT component_id,outcome,star_comparison
      FROM part.transport ORDER BY 1,2,3""")
    )
    require(search == detail, "Transport index differs")
    return routes, len(search)


def grouped(db, table):
    # Keep multiplicities. Only dense storage indexes depend on the cut.
    names = [
        r[1]
        for r in db.execute("PRAGMA part.table_info(" + table + ")")
        if r[1] != "component_id" and not r[1].endswith("_row")
    ]
    out = defaultdict(list)
    for cid, *values in db.execute(
        "SELECT component_id," + ",".join(names) + " FROM part." + table
    ):
        out[cid].append(tuple(values))
    return out


def stream(archive, run, result):
    folder, cat = source(archive, run)
    radius = int(run.split("-r")[1])
    prefix = radius * 10**10
    manifest = json.loads((archive / run / "manifest.json").read_bytes())
    directory = archive / run / "material"

    def header(name):
        path = directory / name
        return json.loads(
            checked_bytes(path.read_bytes(), cat["source_hashes"]["files"][name], name)
        )

    geom = header("geometry.json")
    electric = header("electric-summary.json")
    require(header("boundary.json")["core_certified"], "Uncertified boundary")
    identity = dict(
        base=geom["address_base"],
        center=geom["center"],
        seed=manifest["seed"],
        shot=electric["shot"],
        reference=electric["reference"],
        native=manifest["native_kernel_sha256"],
        electric=manifest["electric_kernel_sha256"],
    )
    require(
        result.setdefault("chart", identity) == identity
        and geom["core_radius"] == radius
        and cat["meta"]["boards"][0]["address_base"] == identity["base"],
        "Different acquisition",
    )
    coverage = cat["meta"]["coverage"]["l202"]
    totals = cat["meta"]["totals"]
    counts = Counter()
    classes = Counter()
    defs = {
        int(k): (v["shape"], v["signature"]) for k, v in cat["class_census"].items()
    }
    require(len(set(defs.values())) == len(defs), "Repeated class signature")
    # A native face in two components would mean the catalogue split a connected graph.
    face_ids = np.empty(totals["footprints"] + totals["seams"], dtype=np.int64)
    limit = 0
    previous = 0
    with closing(sqlite3.connect(":memory:", cached_statements=0)) as db:
        attach(db, folder, cat["search"], "main")
        db.execute("CREATE INDEX audit_transfer ON transport(component_id)")
        for alias in ["lookup", "part"]:
            db.execute(f"ATTACH ':memory:' AS {alias}")
        attach(db, folder, cat["routes"]["l202"], "lookup")
        attach(db, folder, cat["unmapped"], "part")
        unlinked = list(
            db.execute("""SELECT station_offset,partner_in_core,disposition
          FROM part.unlinked_formed_halves""")
        )
        counts["boundary_owners"] = len(unlinked)
        counts["boundary_third_all_in_core"] = sum(
            in_core and d == "third_in_core" for _, in_core, d in unlinked
        )
        counts["boundary_third_partner_outside"] = sum(
            not in_core and d == "third_in_core" for _, in_core, d in unlinked
        )
        require(
            len(set(x for x, _, _ in unlinked)) == len(unlinked)
            and counts["boundary_third_all_in_core"]
            == coverage["distinct_third_excluded_incomplete_footprint"]
            and len(unlinked) + 2 * totals["seams"]
            == coverage["formed_weak_half_station_records"],
            "Boundary coverage disagrees",
        )
        for i, ref in enumerate(cat["parts"]):
            if i % 32 == 0:
                print(run, i + 1, "of", len(cat["parts"]), flush=True)
            # Different files may have the same schema cookie but different
            # index root pages. Give each part a fresh SQLite schema.
            db.execute("DETACH part")
            db.execute("ATTACH ':memory:' AS part")
            attach(db, folder, ref, "part")
            routes, transport = compare_indexes(
                db, cat["fields"], ref["first"], ref["last"]
            )
            counts["station_routes"] += routes
            counts["transport_filters"] += transport
            faces, seams, booked, arrivals, surveys = [
                grouped(db, t)
                for t in (
                    "faces",
                    "seams",
                    "seam_dispositions",
                    "deliveries",
                    "transport",
                )
            ]
            rows = db.execute("""SELECT component_id,class_id,shape,edges,faces,site_work_gaps,
                 bond_work_half_gaps,anchor_offset,information_bits,third_receipts,tested_deliveries,
                 lower_z,upper_z,moving_primary_seams,positive_marked_seams,x,y,z
                 FROM part.footprints ORDER BY component_id""").fetchall()
            require(
                (len(rows), rows[0][0], rows[-1][0])
                == (ref["count"], ref["first"], ref["last"]),
                "Wrong part bounds",
            )
            for (
                cid,
                cls,
                shape,
                n,
                v,
                site,
                bond,
                anchor,
                bits,
                d,
                tested,
                lo,
                hi,
                moving,
                plus,
                x,
                y,
                z,
            ) in rows:
                key = cid - prefix
                require(
                    previous < key < 3 * 4**16, f"Duplicate or invalid gateway {key}"
                )
                previous = key
                fs = sorted(faces.pop(cid))
                es = sorted(seams.pop(cid))
                bs = sorted(booked.pop(cid))
                ds = sorted(arrivals.pop(cid, ()))
                ts = sorted(surveys.pop(cid, ()))
                require(
                    len(fs) == v
                    and len(es) == n == site == len(bs)
                    and d == len(ds) == len(ts),
                    f"Record count mismatch {cid}",
                )
                # Removing first_row and second_row leaves offsets, slots, rank,
                # sign and left/right faces in positions 0 through 7.
                require(
                    key == 3 * anchor + es[0][2]
                    and anchor == es[0][0]
                    and all(e[0] < e[1] and e[:2] == b[:2] for e, b in zip(es, bs))
                    and sum(e[-1] for e in es) == bond
                    and sum(e[5] > 0 for e in es) == plus
                    and sum(e[10] != 0 for e in es) == moving,
                    f"Bad anchor or seam summary {cid}",
                )
                require(
                    [(b[0], b[1], b[5]) for b in bs if b[4] == "third_in_core"]
                    == [a[:3] for a in ds]
                    and sorted(a[2] for a in ds) == [t[0] for t in ts]
                    and tested == sum(t[1] != "coverage_partial" for t in ts),
                    f"Delivery attribution {cid}",
                )
                actual = classify([(e[6], e[7], e[5]) for e in es], fs)
                require(
                    defs[cls] == actual and actual[0] == shape,
                    f"Wrong signed tree {cid}",
                )
                for fid, _, _ in fs:
                    face_ids[limit] = fid
                    limit += 1
                classes[cls] += 1
                counts["footprints"] += 1
                counts["seams"] += n
                counts["deliveries"] += d
                counts["partial_surveys"] += d - tested
                yield (
                    key,
                    (actual, site, bond, lo, hi, moving, plus, x, y, z),
                    fs,
                    es,
                    bs,
                    ds,
                    ts,
                    cls,
                    bits,
                )
            require(
                not any((faces, seams, booked, arrivals, surveys)),
                "Orphaned observations",
            )
        require(
            limit == len(face_ids) and len(np.unique(face_ids)) == limit,
            "Face reused across components",
        )
        counts["faces"] = limit
        for metric, table in [
            ("footprints", "main.footprints"),
            ("station_routes", "lookup.stations"),
            ("transport_filters", "main.transport"),
        ]:
            require(
                counts[metric]
                == db.execute("SELECT count(*) FROM " + table).fetchone()[0],
                f"Unexpected entries in {table}",
            )
        require(
            all(counts[k] == totals[k] for k in ("footprints", "seams", "deliveries"))
            and classes
            == {int(k): v["footprints"] for k, v in cat["class_census"].items()},
            "Bad census",
        )
        result["cuts"][run] = dict(
            native_manifest_sha256=cat["source_hashes"]["registry_sha256"],
            catalogue_sha256=CATALOGUES[run],
            reporting_owners=geom["core"],
            classes=len(classes),
            truncated_components=coverage[
                "boundary_truncated_components_in_signed_seam_census"
            ],
            **counts,
        )


def compare(a, b, c):
    key = a[0]
    require(
        a[:6] == b[:6],
        f"Gateway {key} changed geometry, formation, booking or delivery",
    )
    require(len(a[6]) == len(b[6]), f"Lost receiver survey at {key}")
    for old, new in zip(a[6], b[6]):
        if old == new:
            continue
        # A cut can complete a receiver's previously unread face. No known
        # face, curl or star sum may change, including a measured zero.
        require(
            old[1:3] == ("coverage_partial", "coverage_partial")
            and new[1] != "coverage_partial"
            and old[0] == new[0]
            and all(x is None or x == y for x, y in zip(old[3:], new[3:])),
            f"Changed recorded receiver contour at {key}",
        )
        c["receiver_surveys_completed"] += 1
        c.setdefault("example_completed_gateway", key)
    c["footprints"] += 1
    c["faces"] += len(a[2])
    c["strict_seams"] += len(a[3])
    c["deliveries"] += len(a[5])
    c["class_numbers_changed"] += a[7] != b[7]
    c["information_values_changed"] += a[8] != b[8]


def audit(archive):
    result = dict(
        schema="ldc.nested-detail-audit.v1", release=RELEASE, cuts={}, pairs={}
    )
    inputs = [stream(archive, run, result) for run in RUNS]
    heads = [next(g) for g in inputs[:2]]
    pairs = {(0, 1): Counter(), (0, 2): Counter(), (1, 2): Counter()}
    for largest in inputs[2]:
        same = [h is not None and h[0] == largest[0] for h in heads]
        require(not same[0] or same[1], "Smaller gateway absent from middle cut")
        if same[0]:
            compare(heads[0], heads[1], pairs[0, 1])
        for i, h in enumerate(heads):
            require(
                h is None or h[0] >= largest[0],
                "Smaller gateway absent from largest cut",
            )
            if same[i]:
                compare(h, largest, pairs[i, 2])
                heads[i] = next(inputs[i], None)
    require(heads == [None, None], "Largest cut ended early")
    for (i, j), c in pairs.items():
        small, big = RUNS[i], RUNS[j]
        require(
            c["footprints"] == result["cuts"][small]["footprints"], "Incomplete overlap"
        )
        c["additional_complete_footprints"] = (
            result["cuts"][big]["footprints"] - c["footprints"]
        )
        result["pairs"][small + "-to-" + big] = dict(c)
    return result


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--archive", type=Path, default=ARCHIVE)
    p.add_argument("--output", type=Path, default=OUTPUT)
    p.add_argument("--verify", action="store_true")
    args = p.parse_args()
    result = audit(args.archive)
    data = json.dumps(result, indent=2) + "\n"
    if args.verify:
        require(args.output.read_text() == data, "Audit receipt differs")
    else:
        args.output.write_text(data)
    print(json.dumps(result["pairs"], indent=2))
