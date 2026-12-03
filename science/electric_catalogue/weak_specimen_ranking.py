"""Rank L202 receiving appointments by the three instrument properties declared in RANKING.md."""

import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np

from identity_audit import ROOT, require
from verify import sha, shard


RUN = "level202-r7904"
QUERY = """
SELECT d.component_id,d.source_row,d.partner_row,d.receiver_row,
       d.source_offset,d.partner_offset,d.receiver_offset,d.receiver_slot,
       d.corrected_active,d.raw_active,d.corrected_partner,d.raw_partner,
       d.trial,d.partner_axis='Z',
       l.electric_circulation_thirds IS NOT NULL AND r.electric_circulation_thirds IS NOT NULL
FROM deliveries d
JOIN seams s ON s.component_id=d.component_id AND s.first_row=d.source_row
   AND s.second_row=d.partner_row AND s.formation_rank=d.formation_rank
JOIN faces l ON l.component_id=s.component_id AND l.face_id=s.left_face_id
JOIN faces r ON r.component_id=s.component_id AND r.face_id=s.right_face_id
WHERE d.active_axis='Z'
ORDER BY d.component_id,d.source_offset
"""


def read_referenced_rows(path, owners, references, expected_hash):
    """Hash every material row and retain only booked source, partner and receiver rows."""
    require(path.stat().st_size == owners * 48, "Wrong native material row count")
    row_ids = np.unique(references)
    require(len(row_ids) and row_ids[0] >= 0 and row_ids[-1] < owners, "Booking row outside run")
    loaded = np.empty((len(row_ids), 48), dtype=np.uint8)
    digest = hashlib.sha256()
    cursor = 0
    rows_per_read = 131072
    with path.open("rb") as stream:
        for start in range(0, owners, rows_per_read):
            stop = min(start + rows_per_read, owners)
            chunk = stream.read((stop - start) * 48)
            require(len(chunk) == (stop - start) * 48, "Truncated native material")
            digest.update(chunk)
            end = row_ids.searchsorted(stop)
            raw = np.frombuffer(chunk, dtype=np.uint8).reshape(-1, 48)
            loaded[cursor:end] = raw[row_ids[cursor:end] - start]
            cursor = end
        require(not stream.read(1) and cursor == len(row_ids), "Native row count changed")
    require(digest.hexdigest() == expected_hash, "Native material hash differs")
    return loaded, row_ids.searchsorted(references)


def rank(archive):
    folder = archive / "audits" / (RUN + "-defect-catalogue")
    registry = archive / RUN / "manifest.json"
    subprocess.run(
        ["node", ROOT / "tools/verify-discovery-register.mjs", RUN, folder, registry, folder], check=True
    )
    manifest = folder / "catalogue/catalogue.json"
    catalogue = json.loads(manifest.read_bytes())
    signed = json.loads((folder / "discovery.json").read_bytes())
    summary = json.loads((ROOT / f"docs/LSS/data/excitations/{RUN}-identity-audit.json").read_bytes())
    native = json.loads(registry.read_bytes())
    rows_path = archive / RUN / "material/rows.u8"
    native_hash = native["files"][RUN + "/material/rows.u8"]["sha256"]
    require(
        sha(registry) == signed["native_manifest_sha256"] == summary["native_manifest_sha256"]
        and sha(manifest) == signed["products"]["catalogue"]["sha256"] == summary["catalogue_sha256"],
        "Inputs disagree with signed run",
    )
    base = int(catalogue["meta"]["boards"][0]["address_base"])
    batches = []
    for part in catalogue["parts"]:
        with shard(manifest.parent, part, None) as db:
            batches.append(np.asarray(db.execute(QUERY).fetchall(), dtype=np.int64).reshape(-1, 15))
    findings = np.concatenate(batches)
    rows, local = read_referenced_rows(rows_path, native["owners"], findings[:, 1:4], native_hash)
    source_index, partner_index, receiver_index = local.T
    (
        cid,
        source,
        partner,
        receiver,
        so,
        po,
        ro,
        slot,
        sign,
        raw,
        held,
        held_raw,
        trial,
        partner_z,
        complete,
    ) = findings.T
    require(
        np.all((sign == 0) | (sign == 1))
        and np.all(rows[source_index, 34] % 4 == 2)
        and np.array_equal(rows[source_index, 34] // 4 == 2, partner_z)
        and np.array_equal(rows[source_index, 29], trial)
        and np.array_equal(rows[source_index, 35], 2 * held_raw + raw)
        and np.array_equal(rows[source_index, 36], 2 * held + sign)
        and np.array_equal(rows[partner_index, 46], held_raw + 2 * held)
        and np.array_equal(rows[receiver_index, 37 + slot], 16 + 2 * raw + sign),
        "Source, held partner, receiving port or enrollment differs",
    )
    aligned = (trial == 0) & (partner_z == 1)
    vacant = rows[receiver_index, 1] == 0
    mask = 4 * aligned + 2 * vacant + complete
    score = aligned.astype(int) + vacant + complete
    branches = {}
    for bit, name in enumerate(("lower", "upper")):
        indices = np.flatnonzero(sign == bit)
        hist = Counter(map(int, score[indices]))
        masks = Counter(map(int, mask[indices]))
        best = int(np.max(score[indices], initial=-1))
        winners = [
            dict(
                component_id=int(cid[i]),
                station=str(base + int(so[i])),
                row_index=int(source[i]),
                partner=str(base + int(po[i])),
                partner_row=int(partner[i]),
                receiver=str(base + int(ro[i])),
                receiver_row=int(receiver[i]),
                incoming_slot=int(slot[i]),
                corrected_z=int(sign[i]),
                held_corrected=int(held[i]),
            )
            for i in indices[score[indices] == best]
        ]
        ordered = sorted(winners, key=lambda x: (x["component_id"], int(x["station"])))
        require(
            sum(hist.values()) == summary["totals"][name + "_z_deliveries"]
            and len(ordered) == hist[best]
            and best >= 0,
            "Incomplete ranked bookings",
        )
        branches[name] = dict(
            bookings=sum(hist.values()),
            score_counts={str(i): hist[i] for i in range(4)},
            property_masks={str(i): masks[i] for i in range(8)},
            best_score=best,
            first_place_ties=len(ordered),
            top_bookings=ordered,
        )
    return dict(
        schema="ldc.weak-specimen-ranking.v1",
        run=RUN,
        release=native["release"],
        catalogue_sha256=sha(manifest),
        native_manifest_sha256=sha(registry),
        native_material_sha256=native_hash,
        detail_shards=len(catalogue["parts"]),
        selection="All active-Z, distinct in-core third deliveries on complete footprints.",
        property_mask_bits={
            "4": "idle exposure and held Z",
            "2": "vacant settled receiver",
            "1": "both incident face circulations read",
        },
        branches=branches,
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    report = rank(args.observations)
    args.output.write_text(json.dumps(report, indent=2) + "\n")
    for name, b in report["branches"].items():
        print(name, b["score_counts"], b["top_bookings"][0]["component_id"])
