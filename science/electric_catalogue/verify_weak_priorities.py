"""Independently locate every maximal three-property weak booking using native reverse face walks."""

import argparse
from collections import Counter
from contextlib import closing
import gzip
import hashlib
import json
from pathlib import Path
import sqlite3

import numpy as np

from identity_audit import require
from verify import sha


def inspect(archive, report):
    run = report["run"]
    folder = archive / "audits" / (run + "-defect-catalogue") / "catalogue"
    catalogue_file = folder / "catalogue.json"
    registry_file = archive / run / "manifest.json"
    catalogue = json.loads(catalogue_file.read_bytes())
    registry = json.loads(registry_file.read_bytes())
    require(
        sha(catalogue_file) == report["catalogue_sha256"]
        and sha(registry_file)
        == report["native_manifest_sha256"]
        == catalogue["source_hashes"]["registry_sha256"]
        and run == registry["run"] == catalogue["run"] == "level202-r7904"
        and len(catalogue["parts"]) == report["detail_shards"],
        "Run or catalogue mismatch",
    )
    n = registry["owners"]

    def array(name, dtype, width):
        return np.memmap(
            archive / run / "material" / name,
            mode="r",
            dtype=dtype,
            shape=(n, width) if width > 1 else (n,),
        )

    material = array("rows.u8", "u1", 48)
    electric = array("electric.i8", "i1", 8)
    graph = array("neighbors.u32", "<u4", 3)
    reverse = array("reverse.u8", "u1", 3)
    keys = array("keys.u64", "<u8", 1)
    core = array("core-mask.u8", "u1", 1)

    # The alternate SQL reader uses only terminal deliveries. All seam identity,
    # endpoint vacancy and electrode-completeness checks below come from native rows.
    bookings = []
    query = """SELECT component_id,source_row,partner_row,receiver_row,source_seam_slot,source_route_slot,
        receiver_slot,corrected_active,corrected_partner,source_offset,partner_offset,receiver_offset
        FROM deliveries WHERE trial=0 AND active_axis='Z' AND partner_axis='Z'"""
    for part in catalogue["parts"]:
        compressed = (folder / part["file"]).read_bytes()
        require(
            hashlib.sha256(compressed).hexdigest() == part["compressed_sha256"], "Wrong compressed shard"
        )
        raw = gzip.decompress(compressed)
        require(hashlib.sha256(raw).hexdigest() == part["sha256"], "Wrong expanded shard")
        with closing(sqlite3.connect(":memory:")) as db:
            db.deserialize(raw)
            bookings.extend(db.execute(query))

    def backwards(home, slot):
        x, s = home, slot
        directed = []
        readable = True
        for _ in range(6):
            previous = (s - 1) % 3
            y = int(graph[x, previous])
            facing = int(reverse[x, previous])
            require(
                core[x] and core[y] and graph[y, facing] == x and reverse[y, facing] == previous,
                "Broken native face",
            )
            outward, remote = int(electric[x, previous]), int(electric[y, facing])
            require(
                (outward == remote == -128) or (outward != -128 and outward == -remote),
                "Electrode copy differs",
            )
            readable &= outward != -128
            directed.append(3 * int(keys[y]) + facing)
            x, s = y, facing
            if (x, s) == (home, slot):
                break
        require(
            (x, s) == (home, slot) and len(directed) == len(set(directed)) and len(directed) in (5, 6),
            "Incomplete face",
        )
        return min(directed), readable

    counts = Counter()
    best = [[], []]
    base = int(catalogue["meta"]["boards"][0]["address_base"])
    for cid, a, b, c, s, u, v, z, h, ao, bo, co in bookings:
        t = int(reverse[a, s])
        raw_pair = int(material[a, 35])
        receiver_word = int(material[c, 37 + v])
        held_word = int(material[b, 46])
        require(
            len({a, b, c}) == 3
            and graph[a, s] == b
            and graph[b, t] == a
            and graph[a, u] == c
            and graph[c, v] == a
            and reverse[a, u] == v
            and reverse[c, v] == u,
            "Wrong birth or terminal route",
        )
        require(
            material[a, 29] == 0
            and material[a, 34] == 10
            and material[a, 36] == 2 * h + z
            and held_word // 2 == h
            and h == 1 - z
            and receiver_word // 4 == 4
            and receiver_word & 1 == z
            and raw_pair == 2 * (held_word & 1) + ((receiver_word >> 1) & 1)
            and [int(keys[row]) for row in (a, b, c)] == [ao, bo, co],
            "Idle calibration, receiving copies or native addresses differ",
        )
        counts["aligned", z] += 1
        if material[c, 1] != 0:
            continue
        counts["aligned_vacant", z] += 1
        left, lv = backwards(a, s)
        right, rv = backwards(b, t)
        require(left != right, "Incident faces coincide")
        if lv and rv:
            best[z].append(
                dict(
                    component_id=cid,
                    station=str(base + ao),
                    row_index=a,
                    partner=str(base + bo),
                    partner_row=b,
                    receiver=str(base + co),
                    receiver_row=c,
                    incoming_slot=v,
                    corrected_z=z,
                    held_corrected=h,
                )
            )
    require(len(bookings) == 348, "Idle Z/Z control census differs")
    for z, name in enumerate(("lower", "upper")):
        found = sorted(best[z], key=lambda r: (r["component_id"], int(r["station"])))
        result = report["branches"][name]
        require(
            result["best_score"] == 3
            and result["first_place_ties"] == len(found)
            and result["top_bookings"] == found
            and len(found) > 0,
            "Maximum-score appointments or ordering differ",
        )
        require(
            sum(result["property_masks"][str(i)] for i in range(4, 8)) == counts["aligned", z]
            and result["property_masks"]["6"] + result["property_masks"]["7"]
            == counts["aligned_vacant", z],
            "Idle or vacant subset differs",
        )
        print(
            f"{name}: {counts['aligned', z]} idle Z/Z, {counts['aligned_vacant', z]} also vacant, "
            f"{len(found)} also fully read. First footprint {found[0]['component_id']}."
        )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path)
    cli.add_argument("ranking", type=Path)
    args = cli.parse_args()
    inspect(args.observations, json.loads(args.ranking.read_bytes()))
