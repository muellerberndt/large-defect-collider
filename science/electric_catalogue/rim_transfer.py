"""Measure separate and simultaneous fractional-stock transfers on Level 202 rim groups."""

import argparse
from collections import Counter
from functools import lru_cache
from itertools import product
import json
from pathlib import Path
import subprocess

from quark_rims import NativeRims, PIN, RELEASE, RUN, check
from verify import sha, shard


ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "docs/LSS/data/excitations"
PRIMARY_PIN = "161baf823dbdb809627b254cf5c2020964460dc2"
REFERENCE = DATA / (RUN + "-quark-rims.json")
QUERY = """
    SELECT f.component_id,s.first_row,s.first_slot,s.second_row,s.second_slot,
           s.left_face_id,s.right_face_id
    FROM footprints f JOIN seams s USING(component_id)
    WHERE f.edges=1 AND f.shape='single_seam_dipole' ORDER BY f.component_id
"""
BANKS = ("neither", "near_only", "far_only", "both")
PREDICTIONS = {
    "independent_local_exchange": ["00", "10", "01", "11"],
    "compulsory_joint_arrival_at_the_two_receivers": ["00", "11", "11", "11"],
    "stationary_on_all_four_arms": ["00", "00", "00", "00"],
    "joint_threshold_at_these_receivers": ["00", "00", "00", "11"],
}
ABSENT = -128


def route(m, row):
    source = m.electric[row]
    port = int(source[7])
    if port == ABSENT:
        check(int(source[3]) == int(source[4]) == ABSENT, "Unexpected unbooked reading")
        return None
    check(0 <= port < 3, "Invalid booked slot")
    peer, back = int(m.graph[row, port]), int(m.back[row, port])
    check(
        peer < len(m.rows) and back < 3 and m.graph[peer, back] == row and m.back[peer, back] == port,
        "Booked native gateways fail reciprocity",
    )
    remote = m.electric[peer]
    f, out, ret = (int(source[i]) for i in (port, 3, 4))
    check(
        int(remote[7]) == back
        and f != ABSENT
        and out != ABSENT
        and ret == f
        and [int(remote[i]) for i in (back, 3, 4)] == [-f, -out, -ret]
        and out - f == int(remote[6]) - int(source[6]),
        "Inconsistent charged exchange or inverse",
    )
    initiators = [
        a for a, b in ((row, port), (peer, back)) if int(m.rows[a, 22]) == 1 and int(m.rows[a, 23]) == b
    ]
    check(len(initiators) == 1, "Missing unique booking origin")
    return dict(
        row=row,
        peer=peer,
        slot=port,
        peer_slot=back,
        material_port=int(m.ports[row, port]),
        peer_material_port=int(m.ports[peer, back]),
        initiating_row=initiators[0],
        primary_thirds=f,
        outward_thirds=out,
        returned_thirds=ret,
        peer_primary_thirds=-f,
        peer_outward_thirds=-out,
        peer_returned_thirds=-ret,
        peer_settled_charge_thirds=int(remote[6]),
        peer_core=bool(m.core[peer]),
    )


def witness(m, component, face, edges, path, routes):
    support = sorted(set([*path, *(r["peer"] for r in routes if r)]))
    rim_rows = [step[0] for step in edges]
    check(m.reverse(*edges[0][:2]) == [e[:2] for e in edges], "Witness reverse face-walk failed")
    region = dict(
        component_id=component,
        face_id=face,
        rim_rows=rim_rows,
        weak_near_far_rows=path,
        stations=[m.station(i) for i in support],
        booked_routes=routes,
    )
    internal = []
    for a, b in zip(path, path[1:]):
        (slot,) = [s for s in range(3) if m.graph[a, s] == b]
        t = int(m.back[a, slot])
        internal.append(
            dict(
                row=a,
                peer=b,
                slot=slot,
                peer_slot=t,
                material_port=int(m.ports[a, slot]),
                peer_material_port=int(m.ports[b, t]),
                primary_thirds=int(m.electric[a, slot]),
            )
        )
    region["internal_routes"] = internal
    return region


def scan(observations, hash_inputs=False):
    manifest_path = observations / RUN / "manifest.json"
    catalogue = observations / "audits" / (RUN + "-defect-catalogue") / "catalogue"
    catfile = catalogue / "catalogue.json"
    native = json.loads(manifest_path.read_bytes())
    cat = json.loads(catfile.read_bytes())
    lead = json.loads(REFERENCE.read_bytes())
    check(
        sha(catfile) == PIN == lead["catalogue_sha256"]
        and sha(manifest_path) == cat["source_hashes"]["registry_sha256"] == lead["native_manifest_sha256"]
        and native["release"] == cat["release"] == RELEASE
        and native["run"] == cat["run"] == RUN,
        "Inputs are outside the registered release",
    )
    folder = observations / RUN / "material"
    file_hashes = dict(cat["source_hashes"]["files"])
    for name in (
        "keys.u64",
        "neighbors.u32",
        "reverse.u8",
        "core-mask.u8",
        "ports.u8",
        "rows.u8",
        "electric.i8",
    ):
        descriptor = native["files"][f"{RUN}/material/{name}"]
        check(
            file_hashes[name] == descriptor["sha256"]
            and (folder / name).stat().st_size == descriptor["bytes"],
            "Native descriptor differs",
        )
        if hash_inputs:
            check(sha(folder / name) == file_hashes[name], "Native input hash differs")
    m = NativeRims(folder, native["owners"], int(cat["meta"]["boards"][0]["address_base"]))
    parts = cat["parts"]
    targets = {}
    strata = []
    target_id = lead["representative"]["component_id"]
    target_face = lead["representative"]["face_id"]
    for ordinal in (0, len(parts) // 2, len(parts) - 2):
        part = parts[ordinal]
        counts = {branch: Counter() for branch in ("lower", "upper")}
        isolated = 0
        with shard(catalogue, part, None) as db:
            check(db.execute("SELECT count(*) FROM footprints").fetchone()[0] == part["count"], "Shard count")
            for cid, a, s, b, t, left, right in db.execute(QUERY):
                isolated += 1
                for row, slot, face in ((a, s, left), (b, t, right)):
                    edges = m.walk(row, slot)
                    check(face == min(3 * int(m.keys[e[0]]) + e[1] for e in edges), "Wrong face")
                    all_electrodes = all(e[-1] is not None for e in edges)
                    for weak_charge, path in m.paths(edges).items():
                        if not all(m.retained_third(i) for i in path[1:]):
                            continue
                        branch = "lower" if weak_charge == -3 else "upper"
                        c = counts[branch]
                        c["eligible_rims"] += 1
                        routes = [route(m, i) for i in path]
                        if any(r and not r["peer_core"] for r in routes):
                            c["halo_rims"] += 1
                            continue
                        exterior = [
                            bool(r and r["peer"] not in path and r["outward_thirds"] != r["primary_thirds"])
                            for r in routes[1:]
                        ]
                        moving = sum(exterior)
                        c[("zero", "one", "two")[moving] + "_visible_exterior_transfers"] += 1
                        only_one = sum(r is not None for r in routes) == 1 and moving == 1
                        c["one_visible_and_other_two_unbooked"] += only_one
                        if all_electrodes and cid == target_id and face == target_face:
                            targets["named_" + branch] = witness(m, cid, face, edges, path, routes)
                        eligible = (
                            all_electrodes
                            and moving == 2
                            and routes[0] is None
                            and len(set(path + [r["peer"] for r in routes[1:]])) == 5
                            and all(r["peer"] not in [e[0] for e in edges] for r in routes[1:])
                            and all(m.rows[r["peer"], 1] <= 1 for r in routes[1:])
                        )
                        if eligible:
                            c["double_booking_control_rims"] += 1
                            key = "double_" + branch
                            if key not in targets or (cid, face) < (
                                targets[key]["component_id"],
                                targets[key]["face_id"],
                            ):
                                targets[key] = witness(m, cid, face, edges, path, routes)
        for c in counts.values():
            check(
                c["eligible_rims"]
                == sum(
                    c[n]
                    for n in (
                        "halo_rims",
                        "zero_visible_exterior_transfers",
                        "one_visible_exterior_transfers",
                        "two_visible_exterior_transfers",
                    )
                ),
                "Missing booking group",
            )
        strata.append(
            dict(
                zero_based_shard=ordinal,
                first_component=part["first"],
                last_component=part["last"],
                compressed_sha256=part["compressed_sha256"],
                expanded_sha256=part["sha256"],
                footprints=part["count"],
                isolated_dipoles=isolated,
                lower=dict(sorted(counts["lower"].items())),
                upper=dict(sorted(counts["upper"].items())),
            )
        )
        print("Read shard", ordinal, counts, flush=True)
    for branch in ("lower", "upper"):
        check(
            strata[0][branch]["eligible_rims"] == lead["endpoint_comparisons"][branch]["matching_faces"],
            "First-shard reference did not reproduce",
        )
    check(
        set(targets) == {"named_lower", "named_upper", "double_lower", "double_upper"},
        "Control coverage incomplete",
    )
    return dict(
        manifest_sha256=sha(manifest_path),
        catalogue_sha256=PIN,
        selection_sha256=sha(REFERENCE),
        native_input_sha256={
            n: file_hashes[n]
            for n in (
                "keys.u64",
                "neighbors.u32",
                "reverse.u8",
                "core-mask.u8",
                "ports.u8",
                "rows.u8",
                "electric.i8",
            )
        },
        strata=strata,
        witnesses=targets,
    )


@lru_cache(None)
def kernel(binary, op, a, b, prior):
    raw = subprocess.check_output([str(binary), op, str(a), str(b), str(prior)], text=True)
    (result,) = [json.loads(line) for line in raw.splitlines()]
    check(
        result["candidate"] == PRIMARY_PIN and result["amplitude_halves"] == 2,
        "Unexpected law or coherent split on the test aperture",
    )
    return result


def replay(w, binary):
    """Replay the two booked exits and the two internal rims using the completed native operations."""
    region = w["weak_near_far_rows"]
    exits = w["booked_routes"][1:]
    check(all(exits) and w["booked_routes"][0] is None, "Double-exit chamber lacks its booked comparison")
    rows = sorted({*region, *(g["peer"] for g in exits)})
    stations = {s["row"]: s for s in w["stations"]}
    links = w["internal_routes"] + exits

    q = (0, 1, 1, 1, 0, -3, -3)
    nominal = {
        i: {(0, 0): 0, (1, 0): 4, (1, -3): 5, (1, 1): 1}[
            stations[i]["settled_load"], stations[i]["settled_charge_thirds"]
        ]
        for i in rows
    }
    arms = []
    for arm, active in zip(BANKS, ((False, False), (True, False), (False, True), (True, True)), strict=True):
        recorded = None
        for near_stock in (1, 2, 3):
            for far_stock in (1, 2, 3):
                for reverse_order in (False, True):
                    stocks = dict(nominal)
                    stocks[region[1]], stocks[region[2]] = near_stock, far_stock
                    initial = dict(stocks)
                    fields = [g["primary_thirds"] for g in links]
                    opening = list(fields)

                    def apply(k, op):
                        r = links[k]
                        a, b = r["row"], r["peer"]
                        term = kernel(binary, op, stocks[a], stocks[b], fields[k])
                        charges_before = q[stocks[a]], q[stocks[b]]
                        stocks[a], stocks[b] = term["output"]
                        fields[k], opposite = term["outward_flux_thirds"]
                        check(
                            fields[k] == -opposite
                            and term["outward_change_thirds"]
                            == q[stocks[a]] - charges_before[0]
                            == charges_before[1] - q[stocks[b]],
                            "Native charge or opposite copy mismatch",
                        )

                    order = (1, 0) if reverse_order else (0, 1)
                    for k in order:
                        apply(k + 2, "exchange" if active[k] else "withhold")
                    # The independent oracle follows source/receiver stock provenance.
                    labels = {i: i for i in rows}
                    for enabled, r in zip(active, exits, strict=True):
                        if enabled:
                            a, b = r["row"], r["peer"]
                            labels[a], labels[b] = labels[b], labels[a]
                    oracle = {i: q[initial[labels[i]]] for i in rows}
                    snapshots = []
                    for step in range(3):
                        if step:
                            sweep = range(3, -1, -1) if reverse_order else range(4)
                            for k in sweep:
                                apply(k, "repair")
                        charges = {i: q[stocks[i]] for i in rows}
                        check(charges == oracle, "Independent two-end permutation disagrees")
                        delta = [charges[g["peer"]] - q[initial[g["peer"]]] for g in exits]
                        local = sum(charges[i] - q[initial[i]] for i in region)
                        contrasted = [fields[k + 2] - opening[k + 2] for k in (0, 1)]
                        check(
                            local == -sum(delta) == sum(contrasted) and contrasted == [-d for d in delta],
                            "Region difference and two facing receiver changes disagree",
                        )
                        snapshots.append(
                            dict(
                                completed_rim_sweeps=step,
                                near_far_receiver_deltas_thirds=delta,
                                region_charge_sum_thirds=sum(charges[i] for i in region),
                                weak_near_far_charge_thirds=[charges[i] for i in region],
                                source_flux_after_thirds=[fields[k + 2] for k in (0, 1)],
                            )
                        )
                    for k in reversed(order):
                        apply(k + 2, "exchange" if active[k] else "withhold")
                    check(
                        stocks == initial and fields == opening, "Inverse failed to restore settled register"
                    )
                    if recorded is None:
                        recorded = snapshots
                    check(
                        snapshots == recorded,
                        "Charge report depends on a hidden colour basis or service order",
                    )
        pattern = "".join(str(int(d != 0)) for d in recorded[1]["near_far_receiver_deltas_thirds"])
        arms.append(dict(arm=arm, outcome=pattern, sweeps=recorded, restored=True))
    seen = [a["outcome"] for a in arms]
    check(seen == PREDICTIONS["independent_local_exchange"], "Unexpected native comparison outcome")
    for g, out in zip(exits, arms[-1]["sweeps"][0]["source_flux_after_thirds"], strict=True):
        check(
            out == g["outward_thirds"] and g["returned_thirds"] == g["primary_thirds"],
            "Double-tap control failed to reproduce the archived bookings",
        )
    return dict(
        component_id=w["component_id"],
        face_id=w["face_id"],
        basis_and_order_checks_per_arm=18,
        stock_and_link_inverse_checks_passed=True,
        opening_region_charge_sum_thirds=sum(stations[i]["settled_charge_thirds"] for i in region),
        arms=arms,
        exact_arm_matches={
            name: sum(a == b for a, b in zip(row, seen, strict=True)) for name, row in PREDICTIONS.items()
        },
    )


def named_selective_control(lower, upper, binary):
    source, receiver = lower["booked_routes"][2]["row"], lower["booked_routes"][2]["peer"]
    reference = json.loads(REFERENCE.read_bytes())["representative"]
    check(
        reference["component_id"] == lower["component_id"] == upper["component_id"]
        and reference["face_id"] == lower["face_id"] == upper["face_id"],
        "Named rim reference",
    )
    rim = reference["oriented_rim"]
    rows = {s["row"]: s for s in reference["stations"] + lower["stations"]}
    q = (0, 1, 1, 1, 0, -3, -3)
    basis = {
        i: {(1, 1): 1, (1, 0): 4, (1, -3): 5}[(s["settled_load"], s["settled_charge_thirds"])]
        for i, s in rows.items()
    }
    positive = [i for i, stock in basis.items() if stock == 1]
    check(len(positive) == 4 and basis[source] == 1 and basis[receiver] == 4, "Control support")
    routes = [(r["first_row"], r["second_row"], r["first_primary_thirds"]) for r in rim]
    routes.append((source, receiver, lower["booked_routes"][2]["primary_thirds"]))
    labels = ["withhold", "repair", "exchange"]
    output = {}
    for op in labels:
        readings = None
        for colours in product((1, 2, 3), repeat=4):
            for reverse in (False, True):
                stocks = dict(basis)
                stocks.update(zip(positive, colours, strict=True))
                opening = dict(stocks)
                fields = [e for a, b, e in routes]
                initial = list(fields)

                def perform(index, operation):
                    a, b, _ = routes[index]
                    record = kernel(binary, operation, stocks[a], stocks[b], fields[index])
                    stocks[a], stocks[b] = record["output"]
                    fields[index], other = record["outward_flux_thirds"]
                    check(fields[index] == -other, "Missing facing copy")

                perform(6, op)
                snapshots = []
                for n in range(3):
                    if n:
                        for k in range(6, -1, -1) if reverse else range(7):
                            perform(k, "repair")
                    effect = int(op == "exchange")
                    expected = dict(opening)
                    if effect:
                        expected[source], expected[receiver] = expected[receiver], expected[source]
                    check(
                        expected == stocks
                        and fields[:6] == initial[:6]
                        and fields[6] - initial[6] == -effect,
                        "Rim sweep or export disagrees with the independent permutation",
                    )
                    snapshots.append(
                        dict(
                            sweeps=n,
                            lower_weak_near_far_thirds=[q[stocks[i]] for i in lower["weak_near_far_rows"]],
                            upper_weak_near_far_thirds=[q[stocks[i]] for i in upper["weak_near_far_rows"]],
                            receiver_charge_thirds=q[stocks[receiver]],
                            source_to_receiver_field_thirds=fields[6],
                        )
                    )
                perform(6, op)
                check(stocks == opening and fields == initial, "Named control inverse failed")
                if readings is None:
                    readings = snapshots
                check(snapshots == readings, "Sharp charge changed across compatible preparations")
        output[op] = readings
    return dict(
        component_id=lower["component_id"],
        face_id=lower["face_id"],
        booked_source_row=source,
        booked_receiver_row=receiver,
        compatible_basis_and_sweep_orders_per_arm=162,
        arms=output,
        scope="Fresh replay of the actual outer-stock reservation, withhold and ordinary-repair controls, then two ordinary sweeps of the six rim seams and the booked exit before the inverse. The four retained stocks range over every compatible sharp colour basis. The six-station aperture measures each original rim charge and the outside receiver.",
    )


def make_receipt(observations, binary, hash_inputs=False):
    info = scan(observations, hash_inputs)
    named = info["witnesses"]["named_lower"]
    routes = named["booked_routes"]
    check(
        routes[:2] == [None, None] and routes[2]["row"] == 248 and routes[2]["peer"] == 251,
        "Nominated lower stock and two untreated holdings differ",
    )
    check(
        (routes[2]["primary_thirds"], routes[2]["outward_thirds"], routes[2]["returned_thirds"])
        == (0, -1, 0),
        "Nominated booked flux and return differ",
    )
    check(
        info["witnesses"]["named_upper"]["booked_routes"] == [None, None, None],
        "Upper control booking differs",
    )
    return dict(
        schema="ldc.electric-rim-transfer.v1",
        release=RELEASE,
        run=RUN,
        native_manifest_sha256=info["manifest_sha256"],
        catalogue_sha256=PIN,
        input_rim_selection_sha256=info["selection_sha256"],
        native_input_sha256=info["native_input_sha256"],
        kernel_pin=PRIMARY_PIN,
        scope="Charge-bearing terminal exchanges of retained singles on measured three-station rims. Archive and commissioned detector arms have separate preparations.",
        archive=dict(
            selection="First, middle and penultimate shards in catalogue order. Count each lower or upper face rim with two retained +e/3 neighbours. A visible exterior transfer needs a distinct in-core receiver outside this triad, a nonzero change versus its primary electrode, a facing copy and an inverse restoring the primary. Halo pairs stay separate. Counts refer to rims; repeated stations and reservations can enter more than one rim.",
            strata=info["strata"],
            witnesses=info["witnesses"],
            named_result="On the earlier named lower group the outer single has an archived exclusive booking to neutral row 251. Its electric pointer changes by −e/3 and the opposite pointer by +e/3. The inverse restores both. The other two group members have no booking in this wave. The upper counterpart has no booking at any of its three stations.",
        ),
        commissioned=dict(
            selection="For each weak endpoint choose the least component and face among the three scanned strata with complete electrodes, an unbooked weak end, two booked retained stocks and two distinct responsive off-face receivers. Receiver loads are zero or one. Reuse the actual reservations on fresh copies.",
            readout="Record the weak, near and far charges, both receiver charge contrasts and both reciprocal field pointers. Zero and one in a pattern mean unchanged and changed charge at the specified near/far receiver. Use all nine compatible sharp colour assignments to the two retained stocks and both service orders. Every arm includes two ordinary repair sweeps of the four enrolled links, then the inverse booked operations.",
            predictions=PREDICTIONS,
            named_selective_control=named_selective_control(named, info["witnesses"]["named_upper"], binary),
            chambers={
                kind: replay(info["witnesses"]["double_" + kind], binary) for kind in ("lower", "upper")
            },
        ),
        interpretation="The booked current from one selected constituent can be read separately. Within this tested aperture an enabled exit does not compel an arrival at the other measured receiver during the two ordinary sweeps. The paired positive arm changes both receiver charges. A composite disrupted by an imposed full exchange remains compatible. These comparisons leave binding energy, spontaneous correlated transport, colour representation and flavour open.",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("observations", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--binary", type=Path, default=ROOT / "target/release/lss")
    parser.add_argument(
        "--hash-inputs", action="store_true", help="Rehash the full native arrays before bounded reads."
    )
    args = parser.parse_args()
    result = make_receipt(args.observations, args.binary, args.hash_inputs)
    args.output.write_text(json.dumps(result, indent=2) + "\n")
