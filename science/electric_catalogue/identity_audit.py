"""Measure how well registered footprint readers distinguish the terminal weak Z branch."""

import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import subprocess

from verify import sha, shard


ROOT = Path(__file__).resolve().parents[2]
SURVEYS = ROOT / "docs/LSS/data/excitations"
SINGLE_QUERY = """
SELECT d.component_id, d.corrected_active, d.source_offset, d.source_row,
       d.partner_offset, d.partner_row, d.receiver_offset, d.receiver_row,
       s.seam_sign, s.first_initial_charge_thirds, s.first_settled_charge_thirds,
       s.second_initial_charge_thirds, s.second_settled_charge_thirds,
       s.first_primary_flux_thirds, s.second_primary_flux_thirds, l.curl, r.curl,
       l.electric_circulation_thirds, r.electric_circulation_thirds,
       d.booked_primary_thirds, d.booked_outward_thirds, d.booked_returned_thirds,
       s.formation_rank, s.first_slot, s.second_slot, s.first_mouth, s.second_mouth,
       d.source_route_slot, d.receiver_slot, d.chart, d.trial, d.partner_axis
FROM deliveries d
JOIN footprints f ON f.component_id=d.component_id
JOIN seams s ON s.component_id=d.component_id AND s.first_offset=d.source_offset
    AND s.second_offset=d.partner_offset AND s.formation_rank=d.formation_rank
JOIN faces l ON l.component_id=s.component_id AND l.face_id=s.left_face_id
JOIN faces r ON r.component_id=s.component_id AND r.face_id=s.right_face_id
WHERE f.edges=1 AND f.shape='single_seam_dipole' AND d.active_axis='Z'
ORDER BY d.component_id
"""
FIELDS = (
    "seam_sign first_initial_charge_thirds first_settled_charge_thirds "
    "second_initial_charge_thirds second_settled_charge_thirds first_primary_flux_thirds "
    "second_primary_flux_thirds left_collar right_collar left_circulation_thirds right_circulation_thirds "
    "booked_primary_thirds booked_outward_thirds booked_returned_thirds formation_rank first_slot "
    "second_slot first_material_port second_material_port source_route_slot receiver_slot chart trial partner_axis"
).split()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def source_record(run, base, observation):
    component, bit, source, source_row, partner, partner_row, receiver, receiver_row = observation
    return dict(
        run=run,
        component_id=component,
        corrected_z=bit,
        station=str(base + source),
        row_index=source_row,
        partner=str(base + partner),
        partner_row=partner_row,
        receiver=str(base + receiver),
        receiver_row=receiver_row,
    )


def summarize_matches(counter):
    return dict(
        signatures=len(counter),
        signatures_with_both_z=sum(min(pair) > 0 for pair in counter.values()),
        minimum_errors=sum(min(pair) for pair in counter.values()),
        lower_z_deliveries=sum(pair[0] for pair in counter.values()),
        upper_z_deliveries=sum(pair[1] for pair in counter.values()),
    )


def native_kernel(binary):
    # Read every completed local result, including the quiet colour input controls.
    pairs = Counter()
    for left in range(7):
        for right in range(7):
            lines = subprocess.check_output([binary, "repair", str(left), str(right), "0"], text=True)
            terms = [json.loads(line) for line in lines.splitlines()]
            strict = (left, right) in ((6, 0), (0, 6))
            require(len(terms) == (4 if strict else 1), "Unexpected repair support")
            for term in terms:
                require(
                    term["input"] == [left, right]
                    and term["candidate"] == "161baf823dbdb809627b254cf5c2020964460dc2",
                    "Wrong candidate or changed preparation",
                )
                if strict:
                    require(
                        sorted(term["output"]) == [4, 5] and abs(term["amplitude_halves"]) == 1,
                        "Unexpected sharp strict output",
                    )
                    pairs[tuple(term["output"])] += 1
                else:
                    require(
                        term["output"] == [left, right] and term["amplitude_halves"] == 2,
                        "Unexpected quiet output",
                    )
    return dict(
        candidate="161baf823dbdb809627b254cf5c2020964460dc2",
        ordered_inputs=49,
        strict_inputs=2,
        quiet_inputs=47,
        strict_terms=sum(pairs.values()),
        direct_colour_terms=0,
        ordered_weak_output_multiplicities={f"{a},{b}": n for (a, b), n in sorted(pairs.items())},
    )


def audit(observations, run, binary, scratch):
    product = observations / "audits" / (run + "-defect-catalogue")
    registry = observations / run / "manifest.json"
    subprocess.run(
        ["node", ROOT / "tools/verify-discovery-register.mjs", run, product, registry, product], check=True
    )
    discovery = json.loads((product / "discovery.json").read_bytes())
    folder = product / "catalogue"
    manifest_path = folder / "catalogue.json"
    manifest = json.loads(manifest_path.read_bytes())
    survey_path = SURVEYS / (run + ".json")
    survey = json.loads(survey_path.read_bytes())
    roster = json.loads((ROOT / "docs/data/top-candidates.json").read_bytes())
    require(
        sha(registry)
        == manifest["source_hashes"]["registry_sha256"]
        == survey["native_manifest_sha256"]
        == discovery["native_manifest_sha256"]
        and sha(manifest_path) == survey["catalogue_sha256"] == discovery["products"]["catalogue"]["sha256"]
        and sha(survey_path) == roster["runs"][run]["measurement_sha256"]
        and manifest["run"] == run
        and manifest["release"] == survey["release"] == discovery["release"]
        and not manifest["partial_pilot"],
        "Scientific inputs differ from the registered acquisition",
    )
    base = int(survey["address_base"])
    populations = Counter()
    branches = defaultdict(lambda: [0, 0])
    expected_branches = defaultdict(lambda: [0, 0])
    birth_charges = Counter()
    # Preserve the order and outward sign on the two incident faces. An unread
    # circulation stays None. Terminal bits and native identities are never lookup inputs.
    coarse = defaultdict(lambda: [0, 0])
    fine = defaultdict(lambda: [0, 0])
    examples = {}
    last_component = -1
    for part in manifest["parts"]:
        with shard(folder, part, scratch) as db:
            counts = db.execute(
                "SELECT count(*),min(component_id),max(component_id),count(DISTINCT component_id) FROM footprints"
            ).fetchone()
            require(
                counts == (part["count"], part["first"], part["last"], part["count"])
                and part["first"] > last_component,
                "Missing or duplicate footprints",
            )
            last_component = part["last"]
            for cls, n, lower, upper in db.execute(
                "SELECT class_id,count(*),sum(lower_z),sum(upper_z) FROM footprints GROUP BY class_id"
            ):
                populations[cls] += n
                expected_branches[cls][0] += lower
                expected_branches[cls][1] += upper
            for cls, bit, n in db.execute("""
                SELECT f.class_id,d.corrected_active,count(*) FROM deliveries d JOIN footprints f USING(component_id)
                WHERE active_axis='Z' GROUP BY f.class_id,d.corrected_active"""):
                require(bit in (0, 1), "Invalid corrected weak bit")
                branches[cls][bit] += n
            for left, right, n in db.execute("""
                SELECT first_settled_charge_thirds,second_settled_charge_thirds,count(*)
                FROM seams GROUP BY first_settled_charge_thirds,second_settled_charge_thirds"""):
                birth_charges[left, right] += n
            for row in db.execute(SINGLE_QUERY):
                obs, key = row[:8], row[8:]
                bit = obs[1]
                coarse[key[:14]][bit] += 1
                fine[key][bit] += 1
                # Keep the minimum footprint ID for each outcome and complete setting.
                examples.setdefault((key, bit), obs)
    results = []
    for cls, pop in sorted(populations.items()):
        lo, up = branches[cls]
        definition = manifest["class_census"][str(cls)]
        require(
            pop == definition["footprints"] and [lo, up] == expected_branches[cls],
            "Class readout reconciliation failed",
        )
        results.append(dict(class_id=cls, shape=definition["shape"], footprints=pop, lower_z=lo, upper_z=up))
    totals = dict(
        footprints=sum(populations.values()),
        classes=len(populations),
        strict_seams=sum(birth_charges.values()),
        lower_z_deliveries=sum(lo for lo, up in branches.values()),
        upper_z_deliveries=sum(up for lo, up in branches.values()),
        classes_with_both_z=sum(min(pair) > 0 for pair in branches.values()),
        minimum_class_errors=sum(min(pair) for pair in branches.values()),
    )
    require(
        totals["footprints"] == survey["totals"]["footprints"]
        and totals["strict_seams"] == survey["totals"]["seams"]
        and set(birth_charges) == {(-3, 0), (0, -3)}
        and totals["lower_z_deliveries"] == survey["weak_branches"]["lower_z"]["deliveries"]
        and totals["upper_z_deliveries"] == survey["weak_branches"]["upper_z"]["deliveries"],
        "Incomplete or changed excitation census",
    )
    dipoles = [r for r in results if r["shape"] == "single_seam_dipole"]
    summary = summarize_matches(fine)
    require(
        len(dipoles) == 1
        and (dipoles[0]["lower_z"], dipoles[0]["upper_z"])
        == (summary["lower_z_deliveries"], summary["upper_z_deliveries"]),
        "Unmatched isolated third-receiver delivery",
    )
    # Choose a pair with both face circulations acquired. Prefer the most
    # replicated minority outcome, then total support, then lowest footprint ID.
    paired = [k for k, (lo, up) in fine.items() if lo and up and None not in k]
    require(paired, "No fully read matched pair for this detector setting")
    key = max(paired, key=lambda k: (min(fine[k]), sum(fine[k]), -examples[k, 0][0]))
    witness = dict(
        class_id=dipoles[0]["class_id"],
        signature=dict(zip(FIELDS, key, strict=True)),
        matching_fields=FIELDS,
        matching_lower_z_deliveries=fine[key][0],
        matching_upper_z_deliveries=fine[key][1],
        lower=source_record(run, base, examples[key, 0]),
        upper=source_record(run, base, examples[key, 1]),
    )
    return dict(
        schema="ldc.footprint-identity-audit.v1",
        release=survey["release"],
        run=run,
        native_manifest_sha256=sha(registry),
        catalogue_sha256=sha(manifest_path),
        survey_sha256=sha(survey_path),
        discovery_sha256=sha(product / "discovery.json"),
        detail_shards=len(manifest["parts"]),
        units="Charge and outward electric readings in thirds of e. Z counts distinct booked deliveries on complete footprints.",
        totals=totals,
        classes=results,
        direct_strict_birth=native_kernel(binary),
        sharp_endpoint_pairs=[
            dict(first_charge_thirds=a, second_charge_thirds=b, seams=n)
            for (a, b), n in sorted(birth_charges.items())
        ],
        isolated_dipoles=dict(
            formation_and_electric=dict(fields=FIELDS[:14], **summarize_matches(coarse)),
            with_booking_settings=dict(fields=FIELDS, **summary),
        ),
        matched_witnesses=[witness],
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path)
    cli.add_argument("run", choices=["level202-r2582", "level202-r3000", "level202-r7904"])
    cli.add_argument("output", type=Path)
    cli.add_argument("--binary", type=Path, default=ROOT / "target/release/lss")
    cli.add_argument("--scratch", type=Path)
    args = cli.parse_args()
    result = audit(args.observations, args.run, args.binary, args.scratch)
    args.output.write_text(json.dumps(result, indent=2) + "\n")
    print(result["run"], result["totals"], flush=True)
