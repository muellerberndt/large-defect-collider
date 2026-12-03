"""Verify class-level error counts from the independent search index and matched witnesses from raw native rows."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from verify import shard


def verify(archive, path):
    j = json.loads(path.read_bytes())
    run = j["run"]
    totals = j["totals"]
    directory = archive / run / "material"
    catalog = archive / "audits" / (run + "-defect-catalogue") / "catalogue"
    candidate = (catalog / "catalogue.json").read_bytes()
    assert hashlib.sha256(candidate).hexdigest() == j["catalogue_sha256"]
    reg = (archive / run / "manifest.json").read_bytes()
    assert hashlib.sha256(reg).hexdigest() == j["native_manifest_sha256"]
    catalog_data = json.loads(candidate)
    with shard(catalog, catalog_data["search"], None) as db:
        data = db.execute("""
          SELECT s.class_id, COUNT(*), SUM(s.edges), SUM(r.third_receipts), SUM(r.lower_z), SUM(r.upper_z)
          FROM facts f JOIN styles s ON f.style=s.id JOIN readouts r ON f.readout=r.id
          GROUP BY s.class_id ORDER BY s.class_id
          """).fetchall()
    sum_by_field = [sum(row[idx] for row in data) for idx in range(1, 6)]
    errors = sum(min(row[4:6]) for row in data)
    mixed = sum(min(row[4:6]) > 0 for row in data)
    assert sum_by_field == [
        totals["footprints"],
        totals["strict_seams"],
        catalog_data["meta"]["totals"]["deliveries"],
        totals["lower_z_deliveries"],
        totals["upper_z_deliveries"],
    ]
    assert (
        len(data) == totals["classes"]
        and errors == totals["minimum_class_errors"]
        and mixed == totals["classes_with_both_z"]
    )
    assert [(r[0], r[1], r[4], r[5]) for r in data] == [
        (r["class_id"], r["footprints"], r["lower_z"], r["upper_z"])
        for r in j["classes"]
    ]
    base = int(catalog_data["meta"]["boards"][0]["address_base"])
    print(
        f"{run} search index recovered {sum_by_field[0]:,} footprints, {sum_by_field[1]:,} strict seams, {sum_by_field[2]:,} deliveries, {sum_by_field[3]:,} lower and {sum_by_field[4]:,} upper. Class errors {errors:,}. Mixed classes {mixed}/{len(data)}.",
        flush=True,
    )
    n = json.loads(reg)["owners"]
    kind = {
        "keys.u64": ("<u8", 1),
        "neighbors.u32": ("<u4", 3),
        "reverse.u8": ("u1", 3),
        "rows.u8": ("u1", 48),
        "electric.i8": ("i1", 8),
        "ports.u8": ("u1", 3),
        "core-mask.u8": ("u1", 1),
    }
    arr = {
        name: np.memmap(
            directory / name,
            mode="r",
            dtype=dtype,
            shape=(n, width) if width > 1 else (n,),
        )
        for name, (dtype, width) in kind.items()
    }
    keys = arr["keys.u64"]
    graph = arr["neighbors.u32"]
    back = arr["reverse.u8"]
    rows = arr["rows.u8"]
    fields = arr["electric.i8"]
    ports = arr["ports.u8"]
    core = arr["core-mask.u8"]

    def rim(start, slot):
        """Walk backwards from the anchor via local predecessor; accumulate forward readings from peers."""
        a, s = start, slot
        visited = []
        strict = 0
        work = 0
        electric = 0
        for _ in range(6):
            backward = (s - 1) % 3
            previous = int(graph[a, backward])
            forward = int(back[a, backward])
            assert (
                core[previous] == core[a] == 1
                and graph[previous, forward] == a
                and back[previous, forward] == backward
            )
            write = rows[previous, 4 + forward] >> 4
            assert write == rows[a, 4 + backward] >> 4
            if write == 1:
                strict += 1
                work += int(rows[previous, 4 + forward] & 3) - 1
            transfer = int(fields[previous, forward])
            assert transfer != -128 and transfer == -int(fields[a, backward])
            electric += transfer
            visited.append(3 * int(keys[previous]) + forward)
            a, s = previous, forward
            if (a, s) == (start, slot):
                break
        assert (
            (a, s) == (start, slot)
            and len(visited) == len(set(visited))
            and len(visited) in (5, 6)
            and strict == 1
        )
        return work, electric, min(visited), len(visited)

    for witness in j["matched_witnesses"]:
        target = witness["signature"]
        for outcome, label in enumerate(("lower", "upper")):
            r = witness[label]
            a, b, c = (r[k] for k in ("row_index", "partner_row", "receiver_row"))
            s, t, u, v = (
                target[k]
                for k in (
                    "first_slot",
                    "second_slot",
                    "source_route_slot",
                    "receiver_slot",
                )
            )
            assert [str(base + int(keys[i])) for i in (a, b, c)] == [
                r["station"],
                r["partner"],
                r["receiver"],
            ]
            assert len({a, b, c}) == 3 and all(core[i] for i in (a, b, c))
            assert (
                graph[a, s] == b
                and graph[b, t] == a
                and graph[a, u] == c
                and graph[c, v] == a
            )
            assert (
                back[a, s] == t
                and back[b, t] == s
                and back[a, u] == v
                and back[c, v] == u
            )
            assert rows[a, 3] == s and rows[b, 3] == t and rows[a, 2] == rows[b, 2] == 2
            assert rows[a, 22] == 1 and rows[a, 23] == u and rows[a, 34] & 3 == 2
            assert rows[a, 4 + s] >> 4 == rows[b, 4 + t] >> 4 == 1
            assert r["component_id"] == int(run.split("-r")[-1]) * 10**10 + min(
                3 * int(keys[a]) + s, 3 * int(keys[b]) + t
            )
            assert (
                r["corrected_z"] == outcome == rows[a, 36] & 1
                and rows[c, 37 + v] == 16 + 2 * (rows[a, 35] & 1) + outcome
            )
            assert rows[b, 45] == rows[a, 34] >> 2 and rows[b, 46] == (
                rows[a, 35] >> 1
            ) + 2 * (rows[a, 36] >> 1)
            assert (
                fields[a, 7] == u
                and fields[c, 7] == v
                and fields[a, 3] == -fields[c, 3]
                and fields[a, 4] == -fields[c, 4]
            )
            assert fields[a, 4] == fields[a, u] and fields[c, 4] == fields[c, v]
            left, right = rim(a, s), rim(b, t)
            assert left[2] != right[2]
            rank = int.from_bytes(rows[a, 8 + 2 * s : 10 + 2 * s].tobytes(), "little")
            assert rank == int.from_bytes(
                rows[b, 8 + 2 * t : 10 + 2 * t].tobytes(), "little"
            )
            exact = dict(
                seam_sign=int(rows[a, 0]) - 1,
                first_initial_charge_thirds=int(fields[a, 5]),
                first_settled_charge_thirds=int(fields[a, 6]),
                second_initial_charge_thirds=int(fields[b, 5]),
                second_settled_charge_thirds=int(fields[b, 6]),
                first_primary_flux_thirds=int(fields[a, s]),
                second_primary_flux_thirds=int(fields[b, t]),
                left_collar=left[0],
                right_collar=right[0],
                left_circulation_thirds=left[1],
                right_circulation_thirds=right[1],
                booked_primary_thirds=int(fields[a, u]),
                booked_outward_thirds=int(fields[a, 3]),
                booked_returned_thirds=int(fields[a, 4]),
                formation_rank=rank,
                first_slot=s,
                second_slot=t,
                first_material_port=int(ports[a, s]),
                second_material_port=int(ports[b, t]),
                source_route_slot=u,
                receiver_slot=v,
                chart=int(rows[a, 24]),
                trial=int(rows[a, 29]),
                partner_axis="XYZ"[rows[a, 34] >> 2],
            )
            assert exact == target
            print(
                "native independently checked",
                r["component_id"],
                label,
                "face ids and lengths",
                left[2:],
                right[2:],
                flush=True,
            )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "observations", type=Path, help="Release observations directory on the archive"
    )
    parser.add_argument(
        "identity_receipts",
        type=Path,
        nargs="+",
        help="One or more run-specific identity-audit JSON files",
    )
    args = parser.parse_args()
    if not __debug__:
        parser.error("Run without Python -O so verification assertions execute")
    for receipt in args.identity_receipts:
        verify(args.observations, receipt)
