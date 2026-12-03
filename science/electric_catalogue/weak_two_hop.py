"""Follow a sharp strict-born weak stock across two vacant chambers on measured L202 wiring."""

import argparse
from collections import Counter
from fractions import Fraction
from functools import cache
import json
from pathlib import Path
import subprocess

from electric_weak import QUERY, Readout, native_counterexamples
from identity_audit import ROOT, require
from quark_rims import NativeRims
from verify import sha, shard


RUN = "level202-r7904"
PIN = "161baf823dbdb809627b254cf5c2020964460dc2"
CHARGE = (0, 1, 1, 1, 0, -3, -3)
LOAD = (0, 1, 1, 1, 1, 1, 2)
ARMS = {
    "two_exchanges": ("exchange", "exchange"),
    "park_at_source": ("withhold", "exchange"),
    "park_at_first_receiver": ("exchange", "withhold"),
    "first_gate_ordinary": ("repair", "exchange"),
    "second_gate_ordinary": ("exchange", "repair"),
    "both_withheld": ("withhold", "withhold"),
}


@cache
def terms(binary, operation, left, right, flux=0):
    raw = subprocess.check_output([binary, operation, str(left), str(right), str(flux)], text=True)
    results = [json.loads(line) for line in raw.splitlines()]
    require(sum(r["amplitude_halves"] ** 2 for r in results) == 4, "Incomplete native term weights")
    for r in results:
        a, b = r["output"]
        delta = CHARGE[a] - CHARGE[left]
        require(
            r["candidate"] == PIN
            and r["operation"] == operation
            and r["input"] == [left, right]
            and delta == CHARGE[right] - CHARGE[b] == r["outward_change_thirds"]
            and r["outward_flux_thirds"] == [flux + delta, -flux - delta],
            "Charge or reciprocal pointer mismatch",
        )
    return results


def probe(binary, stock):
    # The ancillary double faces the tested station. Both write halves read the
    # strict collar only on a vacancy. Sum every completed branch of the probe.
    return sum(
        (
            Fraction(t["amplitude_halves"] ** 2, 4)
            for t in terms(binary, "repair", stock, 6)
            if t["collar"] is not None
        ),
        start=Fraction(),
    )


def route_panel(binary, stock, first, second):
    resident = [stock, 0, 0]
    flux = [0, 0]
    initial = resident.copy()
    for j, op in enumerate([first, second]):
        (r,) = terms(binary, op, resident[j], resident[j + 1], flux[j])
        resident[j : j + 2] = r["output"]
        flux[j] = r["outward_flux_thirds"][0]
    # Independently propagate an occupation marker using the booked swaps.
    # For these inputs the ordinary gate on a settled single or two vacancies
    # is quiet. This also checks the polarity on the path and at every cut.
    position = 0 if first != "exchange" else 1 if second != "exchange" else 2
    expected = [0, 0, 0]
    expected[position] = stock
    require(resident == expected, "Observer route and independent permutation differ")
    occupancy_probe = [probe(binary, label) for label in resident[1:]]
    require(occupancy_probe == [1 - int(i == position) for i in (1, 2)], "Occupancy meter disagrees")
    q = CHARGE[stock]
    require(flux == [-q * int(position >= 1), -q * int(position == 2)], "Wrong oriented route flux")
    result = dict(
        forward_outward_thirds=flux.copy(),
        reciprocal_outward_thirds=[-x for x in flux],
        final_loads=[LOAD[label] for label in resident],
        final_charges_thirds=[CHARGE[label] for label in resident],
        strict_probe_probability=[str(x) for x in occupancy_probe],
    )
    # On an undisturbed replica undo both actual operations in reverse order.
    for j, op in [(1, second), (0, first)]:
        (r,) = terms(binary, op, resident[j], resident[j + 1], flux[j])
        resident[j : j + 2] = r["output"]
        flux[j] = r["outward_flux_thirds"][0]
    require(
        resident == initial and flux == [0, 0], "Inverse failed to restore the address and both pointers"
    )
    result.update(returned_loads=[LOAD[x] for x in resident], returned_outward_thirds=flux)
    return result


def vacant(m, row):
    return tuple(m.rows[row, :3]) == (0, 0, 0) and tuple(m.electric[row, 5:7]) == (0, 0)


def edge(m, row, slot):
    other = int(m.graph[row, slot])
    if other >= len(m.core) or m.core[other] != 1:
        return None
    reverse = int(m.back[row, slot])
    require(
        reverse < 3 and m.graph[other, reverse] == row and m.back[other, reverse] == slot,
        "Facing slot mismatch",
    )
    u, v = int(m.rows[row, 4 + slot]), int(m.rows[other, 4 + reverse])
    require(
        u >> 4 == v >> 4 and (u & 3) == ((v >> 2) & 3) and ((u >> 2) & 3) == (v & 3),
        "Facing guard mismatch",
    )
    if u >> 4 != 0:
        return None
    require(
        m.rows[row, 7] & 1 << slot
        and m.rows[other, 7] & 1 << reverse
        and int(m.electric[row, slot]) == int(m.electric[other, reverse]) == 0,
        "Quiet enrolled pointer differs",
    )
    return dict(
        first_row=int(row),
        first_slot=slot,
        first_port=int(m.ports[row, slot]),
        second_row=other,
        second_slot=reverse,
        second_port=int(m.ports[other, reverse]),
    )


def auxiliary(m, row, occupied):
    for slot in range(3):
        gate = edge(m, row, slot)
        if gate and gate["second_row"] not in occupied:
            return gate
    return None


def chamber(m, rec):
    a, b, c = rec.source_row, rec.partner_row, rec.receiver_row
    require(len({a, b, c}) == 3, "Third receiver is not distinct")
    if not vacant(m, c):
        return None
    for slot in range(3):
        second = edge(m, c, slot)
        if not second:
            continue
        d = second["second_row"]
        if d in (a, b) or not vacant(m, d):
            continue
        roles = {a, b, c, d}
        # Occupancy readings use separate copies, but spare arms must also be
        # distinct from both transit stations and the held original partner.
        first_probe = auxiliary(m, c, roles)
        if first_probe:
            last_probe = auxiliary(m, d, roles | {first_probe["second_row"]})
            if last_probe:
                first = edge(m, a, rec.source_route_slot)
                require(
                    first and first["second_row"] == c and first["second_slot"] == rec.receiver_slot,
                    "Booked gate is not the recorded quiet gateway",
                )
                return first, second, first_probe, last_probe
    return None


def describe(m, rec, gates, binary, folder, registry):
    a, b, c = rec.source_row, rec.partner_row, rec.receiver_row
    first, second, p1, p2 = gates
    d = second["second_row"]
    primary_q = rec.first_settled_charge_thirds
    stock = 4 if primary_q == 0 else 5
    require(
        primary_q in (-3, 0)
        and CHARGE[stock] == int(m.electric[a, 6])
        and int(m.electric[b, 6]) + primary_q == -3,
        "Strict weak sharp endpoint pair differs",
    )
    inputs = [6 if m.rows[row, 0] == 2 else 0 for row in (a, b)]
    require(sorted(inputs) == [0, 6], "Changed original load preparation")
    outputs = [
        t
        for t in terms(binary, "repair", *inputs)
        if t["outward_change_thirds"] == rec.first_primary_flux_thirds
    ]
    require(
        len(outputs) == 2 and all(r["output"] == [stock, 9 - stock] for r in outputs),
        "The original signed primary outcome does not select this sharp word",
    )
    (r,) = terms(binary, "exchange", stock, 0, rec.booked_primary_thirds)
    (inv,) = terms(binary, "exchange", 0, stock, r["outward_flux_thirds"][0])
    require(
        r["outward_flux_thirds"] == [rec.booked_outward_thirds, rec.receiver_outward_thirds]
        and inv["outward_flux_thirds"] == [rec.booked_returned_thirds, rec.receiver_returned_thirds],
        "First outward and returned readings differ from archived swap",
    )
    # The formation helper also checks rank, distinct routes, partner's held
    # read, chart, raw/corrected receiver copies, native address and all mouths.
    (original,) = native_counterexamples([rec], folder, registry)
    addresses = [m.station(i) for i in (a, b, c, d, p1["second_row"], p2["second_row"])]
    return dict(
        component_id=rec.component_id,
        roles=[
            "source",
            "held_partner",
            "first_receiver",
            "second_receiver",
            "first_probe_owner",
            "second_probe_owner",
        ],
        stations=addresses,
        original_birth_and_booking=original,
        original_electric_stock="upper_neutral" if stock == 4 else "lower_negative",
        historical_terminal_z="upper" if rec.corrected_active else "lower",
        archived_booked_gate=first,
        commissioned_second_gate=second,
        commissioned_first_probe=p1,
        commissioned_second_probe=p2,
        condition_probability="1/2",
        calibration="Sharp birth flux selects this weak word. Both collar coin values give the same route.",
    )


def run(obs, binary, hash_inputs):
    directory = obs / RUN
    catalogue = obs / "audits" / (RUN + "-defect-catalogue") / "catalogue"
    register = directory / "manifest.json"
    manifest_path = catalogue / "catalogue.json"
    mfest = json.loads(manifest_path.read_bytes())
    survey = json.loads((ROOT / "docs/LSS/data/excitations" / (RUN + ".json")).read_bytes())
    require(
        sha(register) == survey["native_manifest_sha256"] == mfest["source_hashes"]["registry_sha256"]
        and sha(manifest_path) == survey["catalogue_sha256"]
        and survey["run"] == RUN
        and mfest["release"] == survey["release"] == "20261203-electric-seams-v1",
        "Unauthenticated release inputs",
    )
    native = json.loads(register.read_bytes())
    m = NativeRims(directory / "material", native["owners"], int(survey["address_base"]))
    files = {
        n: native["files"][f"{RUN}/material/{n}"]["sha256"]
        for n in (
            "rows.u8",
            "electric.i8",
            "keys.u64",
            "neighbors.u32",
            "reverse.u8",
            "ports.u8",
            "core-mask.u8",
        )
    }
    require(
        all(h == mfest["source_hashes"]["files"][n] for n, h in files.items()),
        "Source catalogue and arrays differ",
    )
    if hash_inputs:
        for n, h in files.items():
            require(sha(directory / "material" / n) == h, "Raw archive changed: " + n)
    chosen = []
    windows = []
    # Spatial coverage is deliberately limited to three separated detail
    # windows. Keep at most one address per sharp/terminal/orientation stratum
    # in each. Where a candidate overlaps an included apparatus choose the
    # next event. All incoming terminal Z bookings in each window are examined.
    used = set()
    for idx in (0, (len(mfest["parts"]) - 1) // 2, len(mfest["parts"]) - 1):
        ref = mfest["parts"][idx]
        counts = Counter()
        retained = set()
        with shard(catalogue, ref, None) as db:
            for values in db.execute(QUERY):
                rec = Readout(*values)
                if rec.active_axis != "Z":
                    continue
                counts["z_bookings"] += 1
                if not vacant(m, rec.receiver_row):
                    continue
                counts["with_vacant_first_receiver"] += 1
                gates = chamber(m, rec)
                if not gates:
                    continue
                counts["with_two_vacancies_and_probe_arms"] += 1
                stratum = (
                    int(m.rows[rec.source_row, 0]),
                    rec.first_settled_charge_thirds,
                    rec.corrected_active,
                )
                cells = {
                    rec.source_row,
                    rec.partner_row,
                    rec.receiver_row,
                    *(g["second_row"] for g in gates),
                }
                if stratum in retained or cells & used:
                    continue
                retained.add(stratum)
                used.update(cells)
                chosen.append(describe(m, rec, gates, binary, directory / "material", native))
        windows.append(
            dict(
                detail_shard=idx,
                compressed_sha256=ref["compressed_sha256"],
                expanded_sha256=ref["sha256"],
                first_component_id=ref["first"],
                last_component_id=ref["last"],
                counts=dict(counts),
                selected_disjoint_sources=len(retained),
            )
        )
    groups = Counter((w["original_electric_stock"], w["historical_terminal_z"]) for w in chosen)
    require(
        len(groups) == 4
        and {w["stations"][0]["initial_load"] for w in chosen} == {0, 2}
        and all(n["selected_disjoint_sources"] for n in windows),
        "Coverage of sharp branches or controls is incomplete",
    )
    calibrations = {str(i): str(probe(binary, i)) for i in range(7)}
    require(
        calibrations == {str(i): str(int(i == 0)) for i in range(7)},
        "Independent load guard and double probe disagree",
    )
    panels = {
        branch: {name: route_panel(binary, stock, *gates) for name, gates in ARMS.items()}
        for branch, stock in [("upper_neutral", 4), ("lower_negative", 5)]
    }
    return dict(
        schema="ldc.weak-two-hop.v1",
        run=RUN,
        release=survey["release"],
        native_manifest_sha256=sha(register),
        catalogue_sha256=sha(manifest_path),
        native_input_sha256=files,
        candidate=PIN,
        selection="Catalogue-order stratified scan of first, midpoint and last detail shards. Relocated stock starts on the original source. Both receivers began and settled vacant. Both probe owners and all path owners are distinct and in core. Each terminal Z is its own historical material exposure.",
        preparation="Fresh sharp preparations use the original double/vacancy orientation, conditioning on the archived birth flux word. First swap replays the registered idle electric appointment. The second swap is commissioned on an independently enrolled quiet gateway. Each station's separate terminal strict-collar probe uses an added double on a spare gateway. All comparisons use the same input word and held original partner. The inverse arm uses a fresh copy before probing. The two destructive probe arms are read on separate fresh copies; the source, first receiver and final receiver loads are also listed.",
        stock_order=["source", "first_receiver", "second_receiver"],
        field_order=["source_to_first", "first_to_second"],
        probe_order=["first_receiver", "second_receiver"],
        arms={k: list(v) for k, v in ARMS.items()},
        calibrated_probability_of_strict_collar_given_local_stock=calibrations,
        cohort_windows=windows,
        disjoint_source_count=len(chosen),
        strata=[
            dict(sharp_branch=s, historical_terminal_z=z, disjoint_sources=n)
            for (s, z), n in sorted(groups.items())
        ],
        sources=chosen,
        panels=panels,
        inference="On this controlled aperture a genuinely vacant terminal gives a strict double-probe collar with probability one. An arrived weak single gives zero on that same probe. A remote origin report with local vacancy or an ordinary quiet service predicts the vacant outcome. The charged branch additionally changes both route fields and their reciprocal copies. The neutral branch gives zero route current both when parked and when carried. The intervention identifies local occupancy, sharp charge and route custody. The commissioned second swap and probes are new acquisitions in the finite replay. Scalar matter with the same internal charges, alternative lepton flavours and other preparations implementing the same stock and operations remain tied on these readers.",
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--binary", type=Path, default=ROOT / "target/release/lss")
    cli.add_argument("--hash-inputs", action="store_true")
    args = cli.parse_args()
    data = run(args.observations, args.binary, args.hash_inputs)
    args.output.write_text(json.dumps(data, indent=2) + "\n")
    print(data["disjoint_source_count"], data["strata"], flush=True)
