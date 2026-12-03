"""Search a fixed Level 202 catalogue shard for adjacent retained third-charge stocks on strict-birth face rims."""

import argparse
from collections import Counter
from contextlib import closing
import gzip
import hashlib
import json
from pathlib import Path
import sqlite3

import numpy as np

RUN = "level202-r7904"
RELEASE = "20261203-electric-seams-v1"
PIN = "288263d7ac90aeccaa828def34a8ed7deef9c4886a909f983947e0ce71854f86"


def sha(content):
    return hashlib.sha256(content).hexdigest()


def check(test, reason):
    if not test:
        raise ValueError(reason)


class NativeRims:
    def __init__(self, folder, n, base):
        self.base = base

        def load(name, dtype, width):
            return np.memmap(
                folder / name,
                mode="r",
                dtype=dtype,
                shape=(n, width) if width != 1 else (n,),
            )

        self.keys = load("keys.u64", "<u8", 1)
        self.graph = load("neighbors.u32", "<u4", 3)
        self.back = load("reverse.u8", "u1", 3)
        self.rows = load("rows.u8", "u1", 48)
        self.electric = load("electric.i8", "i1", 8)
        self.core = load("core-mask.u8", "u1", 1)
        self.ports = load("ports.u8", "u1", 3)

    def walk(self, start, slot):
        edges = []
        a, s = start, slot
        for _ in range(6):
            b = int(self.graph[a, s])
            t = int(self.back[a, s])
            check(
                self.core[a]
                and self.core[b]
                and self.graph[b, t] == a
                and self.back[b, t] == s,
                "Nonreciprocal or non-core face",
            )
            u, v = int(self.rows[a, 4 + s]), int(self.rows[b, 4 + t])
            check(
                u >> 4 == v >> 4 and u & 3 == (v >> 2) & 3 and (u >> 2) & 3 == v & 3,
                "Different facing load/guard readings",
            )
            e, f = int(self.electric[a, s]), int(self.electric[b, t])
            check(
                (e == f == -128) or (e != -128 and f == -e),
                "Different facing electric readings",
            )
            edges.append((a, s, b, t, u, None if e == -128 else e))
            a, s = b, (t + 1) % 3
            if (a, s) == (start, slot):
                break
        check(
            (a, s) == (start, slot)
            and len({e[0] for e in edges}) == len(edges)
            and len(edges) in (5, 6),
            "Unclosed or repeated face",
        )
        check(
            [i for i, e in enumerate(edges) if (e[4] >> 4) == 1] == [0],
            "Face does not support an isolated dipole",
        )
        return edges

    def reverse(self, start, slot):
        sequence = []
        a, s = start, slot
        for _ in range(6):
            p = (s + 2) % 3
            b = int(self.graph[a, p])
            t = int(self.back[a, p])
            sequence.append((b, t))
            a, s = b, t
            if (a, s) == (start, slot):
                break
        return list(reversed(sequence))

    def retained_third(self, row):
        return tuple(self.rows[row, :3]) == (1, 1, 1) and tuple(
            self.electric[row, 5:7]
        ) == (1, 1)

    def station(self, row):
        return dict(
            station=str(self.base + int(self.keys[row])),
            offset=int(self.keys[row]),
            row=row,
            initial_load=int(self.rows[row, 0]),
            settled_load=int(self.rows[row, 1]),
            payload=int(self.rows[row, 2]),
            initial_charge_thirds=int(self.electric[row, 5]),
            settled_charge_thirds=int(self.electric[row, 6]),
        )

    def paths(self, edges):
        rim = [edge[0] for edge in edges]
        paths = {
            int(self.electric[p[0], 6]): p
            for p in ([rim[0], rim[-1], rim[-2]], [rim[1], rim[2], rim[3]])
        }
        check(
            set(paths) == {-3, 0},
            "The strict stock charges differ from the registered sharp weak pair",
        )
        return paths

    def describe(self, component, fid, edges):
        check(
            self.reverse(*edges[0][:2]) == [e[:2] for e in edges],
            "Independent reverse walk differs",
        )
        paths = self.paths(edges)
        described = {}
        for q, path in sorted(paths.items()):
            check(
                all(self.retained_third(x) for x in path[1:]),
                "Counterpart does not supply two retained singles",
            )
            charges = [int(self.electric[x, 6]) for x in path]
            described["lower" if q == -3 else "upper"] = dict(
                rows=path,
                charges_thirds=charges,
                retained_pair_sum_thirds=sum(charges[1:]),
                three_station_sum_thirds=sum(charges),
            )
        lead, slot, partner, opposite, *_ = edges[0]
        rank = int(self.rows[lead, 8 + 2 * slot]) + 256 * int(
            self.rows[lead, 9 + 2 * slot]
        )
        check(
            rank
            == int(self.rows[partner, 8 + 2 * opposite])
            + 256 * int(self.rows[partner, 9 + 2 * opposite]),
            "Birth ranks differ",
        )
        return dict(
            component_id=component,
            face_id=fid,
            formation_rank=rank,
            paths=described,
            stations=[self.station(e[0]) for e in edges],
            oriented_rim=[
                dict(
                    first_row=a,
                    slot=s,
                    first_material_port=int(self.ports[a, s]),
                    second_row=b,
                    reverse_slot=t,
                    second_material_port=int(self.ports[b, t]),
                    first_receipt=u,
                    second_receipt=int(self.rows[b, 4 + t]),
                    first_primary_thirds=q,
                    second_primary_thirds=-q,
                )
                for a, s, b, t, u, q in edges
            ],
        )


def survey(observations):
    registry = (observations / RUN / "manifest.json").read_bytes()
    native = json.loads(registry)
    root = observations / "audits" / (RUN + "-defect-catalogue") / "catalogue"
    c_bytes = (root / "catalogue.json").read_bytes()
    catalog = json.loads(c_bytes)
    check(
        sha(c_bytes) == PIN
        and sha(registry) == catalog["source_hashes"]["registry_sha256"]
        and catalog["release"] == native["release"] == RELEASE
        and catalog["run"] == native["run"] == RUN,
        "Wrong archive",
    )
    ref = catalog["parts"][0]
    compressed = (root / ref["file"]).read_bytes()
    check(
        len(compressed) == ref["bytes"] and sha(compressed) == ref["compressed_sha256"],
        "Shipped shard",
    )
    blob = gzip.decompress(compressed)
    check(len(blob) == ref["expanded"] and sha(blob) == ref["sha256"], "Expanded shard")
    base = int(catalog["meta"]["boards"][0]["address_base"])
    m = NativeRims(observations / RUN / "material", native["owners"], base)
    counts = Counter()
    matches = Counter()
    both_ids = set()
    component_ids = {q: set() for q in (-3, 0)}
    complete = Counter()
    pair_seams = {q: Counter() for q in (-3, 0)}
    witness = None
    with closing(sqlite3.connect(":memory:")) as db:
        db.deserialize(blob)
        check(
            db.execute(
                "SELECT COUNT(*),MIN(component_id),MAX(component_id) FROM footprints"
            ).fetchone()
            == (ref["count"], ref["first"], ref["last"]),
            "Shard denominator",
        )
        counts["shard_footprints"] = ref["count"]
        isolated = db.execute(
            "SELECT count(*) FROM footprints WHERE edges=1 AND shape='single_seam_dipole'"
        ).fetchone()[0]
        rows = db.execute("""
          SELECT f.component_id,s.first_row,s.first_slot,s.second_row,s.second_slot,
                 s.left_face_id,s.right_face_id,l.electric_circulation_thirds,r.electric_circulation_thirds
          FROM footprints f JOIN seams s USING(component_id)
          JOIN faces l ON l.component_id=f.component_id AND l.face_id=s.left_face_id
          JOIN faces r ON r.component_id=f.component_id AND r.face_id=s.right_face_id
          WHERE f.edges=1 AND f.shape='single_seam_dipole' ORDER BY f.component_id
        """)
        for component, a, s, b, t, left, right, el, er in rows:
            counts["isolated_dipoles"] += 1
            check(
                m.graph[a, s] == b
                and m.graph[b, t] == a
                and m.rows[a, 2] == m.rows[b, 2] == 2
                and m.rows[a, 1] == m.rows[b, 1] == 1
                and m.rows[a, 3] == s
                and m.rows[b, 3] == t,
                "Persistent reciprocal strict stock",
            )
            for x, u, fid, electric_sum in ((a, s, left, el), (b, t, right, er)):
                edges = m.walk(x, u)
                check(
                    fid == min(3 * int(m.keys[e[0]]) + e[1] for e in edges),
                    "Face identifier",
                )
                values = [e[-1] for e in edges]
                measured = None not in values
                check(
                    (sum(values) if measured else None) == electric_sum,
                    "Catalogue face circulation disagrees",
                )
                counts["incident_faces"] += 1
                counts["faces_with_six_or_five_read_electrodes"] += measured
                passed = []
                for q, path in m.paths(edges).items():
                    if not all(m.retained_third(i) for i in path[1:]):
                        continue
                    matches[q] += 1
                    complete[q] += measured
                    component_ids[q].add(component)
                    pair_slots = np.flatnonzero(m.graph[path[1]] == path[2])
                    check(len(pair_slots) == 1, "Missing adjoining retained-stock link")
                    slot = int(pair_slots[0])
                    guard = int(m.rows[path[1], 4 + slot]) >> 4
                    pair_seams[q][{0: "quiet", 3: "abstained"}[guard]] += 1
                    passed.append(q)
                if len(passed) == 2:
                    both_ids.add(component)
                    counts["faces_passing_at_both_ends"] += 1
                    if measured:
                        counts["fully_read_faces_passing_at_both_ends"] += 1
                        if witness is None or (component, fid) < (
                            witness["component_id"],
                            witness["face_id"],
                        ):
                            witness = m.describe(component, fid, edges)
        check(
            counts["isolated_dipoles"] == isolated
            and counts["incident_faces"] == 2 * isolated
            and witness is not None,
            "Coverage or witness",
        )
    endpoints = {}
    for q, name in ((-3, "lower"), (0, "upper")):
        endpoints[name] = dict(
            sharp_strict_endpoint_charge_thirds=q,
            opportunities=counts["incident_faces"],
            matching_faces=matches[q],
            distinct_matching_dipoles=len(component_ids[q]),
            fully_read_matching_faces=complete[q],
            retained_pair_gateway=dict(sorted(pair_seams[q].items())),
        )
    return dict(
        schema="ldc.reciprocal-seam.quark-rims.v1",
        run=RUN,
        release=RELEASE,
        native_manifest_sha256=sha(registry),
        catalogue_sha256=PIN,
        detail_shard=ref,
        scope="All isolated single-seam dipoles in the first ordered detail shard. On each incident face follow two steps away from each strict endpoint along the rim. Both intervening neighbours must retain prepared single stock, load 1 at both cuts and sharp +1/3 charge at both cuts. Electrode completeness is a separate count. This contiguous shard is a bounded locality survey.",
        charge_unit="One third of the elementary charge",
        counts=dict(sorted(counts.items())),
        endpoint_comparisons=endpoints,
        distinct_dipoles_with_matches_at_both_ends_on_one_face=len(both_ids),
        representative=witness,
        selection="Lowest component number and then lowest face ID with both matching endpoint controls and every face electrode read.",
        interpretation="On each selected path the adjacent retained singles contribute +2/3 in total. Including the strictly formed lower endpoint gives -1/3. Including the upper endpoint gives +2/3. These are sums of sharp local stock charges. Independently prepared neighbouring singles and a weak endpoint give these same records. The acquisition supplies no paired colour representation, binding, joint free motion or flavour measurement on the three-station support.",
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    receipt = survey(args.observations)
    args.output.write_text(json.dumps(receipt, indent=2) + "\n")
    print(
        receipt["counts"],
        receipt["endpoint_comparisons"],
        receipt["representative"]["component_id"],
    )
