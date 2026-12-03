"""Enumerate two consecutive retained +e/3 stocks on every complete isolated L202 dipole rim."""

import argparse
from collections import Counter
from contextlib import closing
import gzip
import hashlib
import json
from pathlib import Path
import sqlite3

from cryptography.hazmat.primitives.serialization import load_pem_public_key
import numpy as np

from quark_rims import PIN, RELEASE, RUN, check, sha

KEY_SHA = "0a2e88c82e4d651ae5b2332672e9f70f6df8afe364c39a319f9a9f92c3f318f0"
ISOLATED = """
SELECT f.component_id,s.first_row,s.first_slot,s.second_row,s.second_slot,
       l.electric_circulation_thirds IS NOT NULL,r.electric_circulation_thirds IS NOT NULL
FROM footprints f JOIN seams s USING(component_id)
JOIN faces l ON l.component_id=f.component_id AND l.face_id=s.left_face_id
JOIN faces r ON r.component_id=f.component_id AND r.face_id=s.right_face_id
WHERE f.edges=1 AND f.shape='single_seam_dipole' ORDER BY f.component_id
"""


def native_blocks(folder, name, dtype, width, registry, descriptor):
    """Read each full native file sequentially and authenticate its bytes while extracting small arrays."""
    row_dtype = np.dtype(dtype)
    size = registry["owners"]
    expected = registry["files"][f"{RUN}/material/{name}"]
    check(
        expected["sha256"] == descriptor[name]
        and expected["bytes"] == size * width * row_dtype.itemsize,
        "Native digest or extent",
    )
    digest = hashlib.sha256()
    with (folder / name).open("rb") as file:
        for start in range(0, size, 1 << 18):
            count = min(1 << 18, size - start)
            payload = file.read(count * width * row_dtype.itemsize)
            check(
                len(payload) == count * width * row_dtype.itemsize,
                "Incomplete native records",
            )
            digest.update(payload)
            yield (
                slice(start, start + count),
                np.frombuffer(payload, dtype=row_dtype).reshape(count, width),
            )
        check(
            file.read(1) == b"" and digest.hexdigest() == expected["sha256"],
            f"Wrong native data in {name}",
        )
    print(f"Authenticated {name}.", flush=True)


class Native:
    def __init__(self, folder, run, source_hashes):
        n = run["owners"]

        def blocks(name, dtype, width):
            return native_blocks(folder, name, dtype, width, run, source_hashes)

        def whole(name, dtype, width):
            data = np.empty((n, width), dtype=dtype)
            for pos, raw in blocks(name, dtype, width):
                data[pos] = raw
            return data

        self.graph = whole("neighbors.u32", "<u4", 3)
        self.reverse = whole("reverse.u8", "u1", 3)
        self.core = whole("core-mask.u8", "u1", 1)[:, 0]
        self.retained = np.empty(n, dtype=bool)
        self.formed = np.empty(n, dtype=np.uint8)
        self.guard = np.empty((n, 3), dtype=np.uint8)
        for pos, r in blocks("rows.u8", "u1", 48):
            self.retained[pos] = np.all(r[:, :3] == (1, 1, 1), axis=1)
            self.formed[pos] = np.where((r[:, 1] == 1) & (r[:, 2] == 2), r[:, 3], 255)
            self.guard[pos] = r[:, 4:7] >> 4
        self.charge = np.empty(n, dtype=np.int8)
        for pos, e in blocks("electric.i8", "i1", 8):
            self.retained[pos] &= np.all(e[:, 5:7] == (1, 1), axis=1)
            self.charge[pos] = e[:, 6]

    def path(self, root, slot, sign, other):
        """Consecutive turns on the same side of the strict seam remain on its face."""
        near_slot = (slot + sign) % 3
        near = self.graph[root, near_slot]
        near_reverse = self.reverse[root, near_slot]
        check(
            np.all(self.core[near])
            and np.array_equal(self.graph[near, near_reverse], root),
            "First step outside face",
        )
        far_slot = (near_reverse.astype(np.int8) + sign) % 3
        far = self.graph[near, far_slot]
        opposite = self.reverse[near, far_slot]
        check(
            np.all(self.core[far]) and np.array_equal(self.graph[far, opposite], near),
            "Second step outside face",
        )
        check(
            np.all((near != other) & (far != other) & (far != root)),
            "Rim path backtracks",
        )
        guard = self.guard[near, far_slot]
        check(
            np.array_equal(guard, self.guard[far, opposite]),
            "Retained pair gateway disagreement",
        )
        return self.retained[near] & self.retained[far], guard


def census_part(native, folder, ref):
    data = (folder / ref["file"]).read_bytes()
    check(
        len(data) == ref["bytes"] and sha(data) == ref["compressed_sha256"],
        "Detail shard compressed digest",
    )
    expanded = gzip.decompress(data)
    check(
        len(expanded) == ref["expanded"] and sha(expanded) == ref["sha256"],
        "Detail shard expanded digest",
    )
    with closing(sqlite3.connect(":memory:")) as db:
        db.deserialize(expanded)
        inventory = db.execute(
            "SELECT COUNT(*),MIN(component_id),MAX(component_id) FROM footprints"
        ).fetchone()
        check(
            inventory == (ref["count"], ref["first"], ref["last"]),
            "Footprint shard numbering",
        )
        n = db.execute(
            "SELECT COUNT(*) FROM footprints WHERE edges=1 AND shape='single_seam_dipole'"
        ).fetchone()[0]
        ids, a, s, b, t, left_read, right_read = (
            np.asarray(db.execute(ISOLATED).fetchall(), dtype=np.int64).reshape(-1, 7).T
        )
    check(
        n == len(ids) and np.all(np.diff(ids) > 0),
        "Isolated dipoles missing or duplicated",
    )
    check(
        np.all(native.core[a] & native.core[b])
        and np.array_equal(native.graph[a, s], b)
        and np.array_equal(native.graph[b, t], a)
        and np.array_equal(native.reverse[a, s], t)
        and np.array_equal(native.reverse[b, t], s),
        "Birth reciprocity",
    )
    check(
        np.all(
            (native.formed[a] == s)
            & (native.formed[b] == t)
            & (native.guard[a, s] == 1)
            & (native.guard[b, t] == 1)
        ),
        "Strict formation",
    )
    qa, qb = native.charge[a], native.charge[b]
    check(
        np.all(((qa == 0) & (qb == -3)) | ((qa == -3) & (qb == 0))),
        "Unexpected sharp endpoint charge",
    )
    tally = Counter(
        shard_footprints=ref["count"],
        isolated_dipoles=n,
        incident_faces=2 * n,
        fully_read_faces=int(left_read.sum() + right_read.sum()),
    )
    distinct = {name: np.zeros(n, dtype=bool) for name in ("lower", "upper", "both")}
    for sense, readable in ((-1, left_read.astype(bool)), (1, right_read.astype(bool))):
        matches = []
        for start, slot, q, end, turn in ((a, s, qa, b, sense), (b, t, qb, a, -sense)):
            passed, guard = native.path(start, slot, turn, end)
            check(
                np.all((guard[passed] == 0) | (guard[passed] == 3)),
                "Pair guard outside quiet/abstained",
            )
            for charge, name in ((-3, "lower"), (0, "upper")):
                mask = passed & (q == charge)
                tally[name + "_matches"] += int(mask.sum())
                tally[name + "_fully_read_matches"] += int((mask & readable).sum())
                tally[name + "_quiet_pair_gates"] += int((mask & (guard == 0)).sum())
                tally[name + "_abstained_pair_gates"] += int(
                    (mask & (guard == 3)).sum()
                )
                distinct[name] |= mask
            matches.append(passed)
        both = matches[0] & matches[1]
        distinct["both"] |= both
        tally["faces_matching_both_ends"] += int(both.sum())
        tally["fully_read_faces_matching_both_ends"] += int((both & readable).sum())
    for name, flags in distinct.items():
        tally[name + "_distinct_dipoles"] += int(flags.sum())
    return tally


def first_shard_control(receipt):
    t = receipt["counts"]
    expected = dict(
        shard_footprints=t["shard_footprints"],
        isolated_dipoles=t["isolated_dipoles"],
        incident_faces=t["incident_faces"],
        fully_read_faces=t["faces_with_six_or_five_read_electrodes"],
        faces_matching_both_ends=t["faces_passing_at_both_ends"],
        fully_read_faces_matching_both_ends=t["fully_read_faces_passing_at_both_ends"],
        both_distinct_dipoles=receipt[
            "distinct_dipoles_with_matches_at_both_ends_on_one_face"
        ],
    )
    for name, r in receipt["endpoint_comparisons"].items():
        expected.update(
            {
                name + "_matches": r["matching_faces"],
                name + "_fully_read_matches": r["fully_read_matching_faces"],
                name + "_distinct_dipoles": r["distinct_matching_dipoles"],
                name + "_abstained_pair_gates": r["retained_pair_gateway"]["abstained"],
                name + "_quiet_pair_gates": r["retained_pair_gateway"]["quiet"],
            }
        )
    return expected


def survey(obs, first_path):
    loc = obs / "audits" / (RUN + "-defect-catalogue")
    native_bytes = (obs / RUN / "manifest.json").read_bytes()
    registry = json.loads(native_bytes)
    manifest_bytes = (loc / "catalogue/catalogue.json").read_bytes()
    manifest = json.loads(manifest_bytes)
    first_bytes = first_path.read_bytes()
    first = json.loads(first_bytes)
    discovery = (loc / "discovery.json").read_bytes()
    key = (loc / "discovery-public-key.pem").read_bytes()
    check(sha(key) == KEY_SHA, "Unexpected signing key")
    load_pem_public_key(key).verify((loc / "discovery.ed25519").read_bytes(), discovery)
    registered = json.loads(discovery)
    audit_bytes = (loc / "catalogue-audit.json").read_bytes()
    audit = json.loads(audit_bytes)
    check(
        sha(native_bytes)
        == manifest["source_hashes"]["registry_sha256"]
        == registered["native_manifest_sha256"]
        == first["native_manifest_sha256"]
        and sha(manifest_bytes)
        == PIN
        == registered["products"]["catalogue"]["sha256"]
        == first["catalogue_sha256"]
        and sha(audit_bytes) == registered["products"]["independent_audit"]["sha256"]
        and audit["opposite_face_walk_checked"]
        and audit["all_native_inputs_hash_verified"]
        and not manifest["partial_pilot"]
        and registered["complete_reporting_core"]
        and registered["release"]
        == manifest["release"]
        == registry["release"]
        == RELEASE
        and registry["run"] == RUN,
        "Run, catalogue, first-shard control or independent catalogue audit mismatch",
    )
    raw_sources = {
        name: manifest["source_hashes"]["files"][name]
        for name in (
            "neighbors.u32",
            "reverse.u8",
            "core-mask.u8",
            "rows.u8",
            "electric.i8",
        )
    }
    native = Native(obs / RUN / "material", registry, raw_sources)
    total = Counter()
    parts = manifest["parts"]
    check(parts[0] == first["detail_shard"], "Initial control used a different shard")
    last = -1
    for idx, ref in enumerate(parts, 1):
        check(last < ref["first"] <= ref["last"], "Overlapping catalogue shards")
        last = ref["last"]
        measured = census_part(native, loc / "catalogue", ref)
        if idx == 1:
            check(
                dict(measured) == first_shard_control(first),
                "Independent scalar face-walk control disagrees",
            )
            print(
                "First shard agrees with the scalar face walk on every count.",
                flush=True,
            )
        total.update(measured)
        if idx % 64 == 0 or idx == len(parts):
            print(f"Checked {idx}/{len(parts)} detail shards.", flush=True)
    all_isolated = sum(
        c["footprints"]
        for c in manifest["class_census"].values()
        if c["shape"] == "single_seam_dipole"
    )
    check(
        total["shard_footprints"]
        == audit["counts"]["footprints"]
        == manifest["meta"]["totals"]["footprints"]
        and total["isolated_dipoles"] == all_isolated
        and total["incident_faces"] == 2 * all_isolated
        and len(parts) == audit["shards"],
        "The full cut failed to reconcile",
    )
    endpoints = {}
    for name, charge in (("lower", -3), ("upper", 0)):
        endpoints[name] = dict(
            sharp_strict_endpoint_charge_thirds=charge,
            opportunities=total["incident_faces"],
            matching_faces=total[name + "_matches"],
            distinct_matching_dipoles=total[name + "_distinct_dipoles"],
            fully_read_matching_faces=total[name + "_fully_read_matches"],
            retained_pair_gateway={
                "quiet": total[name + "_quiet_pair_gates"],
                "abstained": total[name + "_abstained_pair_gates"],
            },
        )
    return dict(
        schema="ldc.reciprocal-seam.quark-rim-census.v1",
        release=RELEASE,
        run=RUN,
        native_manifest_sha256=sha(native_bytes),
        catalogue_sha256=PIN,
        discovery_sha256=sha(discovery),
        signed_catalogue_audit_sha256=sha(audit_bytes),
        native_input_sha256=raw_sources,
        authenticated_detail_shards=len(parts),
        reference_first_shard=dict(
            file=first_path.name,
            sha256=sha(first_bytes),
            reproduced_every_first_shard_count=True,
            component_id=first["representative"]["component_id"],
            face_id=first["representative"]["face_id"],
        ),
        scope="Every complete isolated single-seam dipole in the radius-7,904 reporting cut. One path per strict endpoint and incident face. Both neighbouring sites must retain load one and sharp +1/3 charge at both cuts.",
        full_electrode_coverage="All face-electrode primary readings available on the incident native face. This classification comes from the authenticated face table and its signed independent reverse-walk verification.",
        counts=dict(
            footprints=total["shard_footprints"],
            isolated_dipoles=total["isolated_dipoles"],
            incident_faces=total["incident_faces"],
            fully_read_faces=total["fully_read_faces"],
            faces_passing_at_both_ends=total["faces_matching_both_ends"],
            fully_read_faces_passing_at_both_ends=total[
                "fully_read_faces_matching_both_ends"
            ],
        ),
        endpoint_comparisons=endpoints,
        distinct_dipoles_with_matches_at_both_ends_on_one_face=total[
            "both_distinct_dipoles"
        ],
        interpretation="Each retained pair supplies a sharp local stock-charge sum +2/3. The measured lower endpoint adds -1, giving -1/3. The neutral upper endpoint preserves +2/3. Independently retained neighbouring stocks give all these records. Binding, colour representation, coherent transport and flavour require a discriminating comparison on the addressed stocks.",
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path)
    cli.add_argument("first_shard_receipt", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    result = survey(args.observations, args.first_shard_receipt)
    args.output.write_text(json.dumps(result, indent=2) + "\n")
    print(result["counts"], result["endpoint_comparisons"], flush=True)
