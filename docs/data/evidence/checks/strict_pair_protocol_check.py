#!/usr/bin/env python3
"""E17: the declared strict-pair observer protocol on every strict pair of 51 native preparations.

native_cohort_export.mjs settles each preparation with the pinned Collider
modules of commit 1b9758b. This check then executes the declared stock/link
pointer instruments on every strict pair it finds and stores every branch
weight. All arithmetic in the pair replay is rational and no outcome is
sampled. The probabilities belong to the declared instruments; the check
derives no Born rule from integer loads.

Run from a clone of the Collider:
    python3 docs/data/evidence/checks/strict_pair_protocol_check.py --output replay.json
Add --records DIR to write the complete branch and charge record payloads.
Dependencies: Python 3.10+, SymPy, Node.js 22+.
"""
from __future__ import annotations

import argparse
from fractions import Fraction as F
from functools import cache
from hashlib import sha256
import importlib.util
from itertools import product
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import sympy as sp

HERE = Path(__file__).resolve().parent
EXPORT = HERE / "native_cohort_export.mjs"
BETA = (F(0), F(1, 2), F(-1, 2), F(1, 2), F(-1, 2))
STOCK_CHARGES = (0, 1, 1, 1, 0, -3, -3)
DOUBLE_END_CHARGES = (-3, -3, 0, -3, 0)
VACANT_END_CHARGES = (0, 0, -3, 0, -3)
DOUBLE_END_FLUX = (0, 0, 3, 0, 3)


def helper():
    spec = importlib.util.spec_from_file_location("pinned_modules", HERE / "pinned_modules.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def check_addresses(topologies):
    """Reconstruct every peer independently from the icosahedral face table."""
    faces = [(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),
             (1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),
             (3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),
             (4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
    directed = {(face[s], face[(s+1) % 3]): (a,s)
                for a, face in enumerate(faces) for s in range(3)}

    @cache
    def peer(level, address, slot):
        if level == 0:
            face = faces[address]
            return directed[face[(slot+1) % 3], face[slot]]
        parent, child = divmod(address, 4)
        if child == 3:
            return 4*parent + (slot+1) % 3, 1
        if slot == 1:
            return 4*parent + 3, (child+2) % 3
        b, t = peer(level-1, parent, child if slot == 0 else (child+2) % 3)
        return (4*b + (t+1) % 3, 2) if slot == 0 else (4*b+t, 0)

    checked = 0
    for topology in topologies:
        level, owners = topology["level"], topology["owners"]
        assert owners == 20 * 4**level
        for a in range(owners):
            for slot in range(3):
                expected = topology["peers"][3*a+slot], topology["back"][3*a+slot]
                assert peer(level, a, slot) == expected
                assert peer(level, *expected) == (a, slot)
                checked += 1
    return checked


def squared_norm(v):
    return sum(x * x for x in v)


def read(v, setting, outcome):
    """Kraus vector from the neutral-pointer controlled flip and pointer read."""
    if setting == "Z":
        hit = tuple(x if i in (0, 1, 3) else F(0) for i, x in enumerate(v))
    else:
        assert setting == "X"
        overlap = sum(x * y for x, y in zip(BETA, v))
        hit = tuple(overlap * x for x in BETA)
    return hit if outcome else tuple(x - y for x, y in zip(v, hit))


def three_read_tree():
    # The first received datum selects the second setting.
    result = []
    for outcomes in product((0, 1), repeat=3):
        first, second, third = outcomes
        setting = "Z" if first else "X"
        state = read(read(read(BETA, "Z", first), setting, second), "Z", third)
        result.append({"outcomes": list(outcomes), "second_action": setting,
                       "weight": str(squared_norm(state))})
    assert sum(F(r["weight"]) for r in result) == 1
    assert sum(F(r["weight"]) for r in result if r["outcomes"][-1]) == F(3, 4)
    expected = [F(1, 8)] * 4 + [F(0), F(0), F(0), F(1, 2)]
    assert [F(r["weight"]) for r in result] == expected
    return result


def modular_write_phase(v):
    """R(pi); its local calibration increment is pi/log(3), not global time."""
    return tuple(-x if i in (0, 1, 3) else x for i, x in enumerate(v))


def diagonal_pointer_read(v, values, observed):
    """Extracted Kraus map of the charge/finite-relative-flux pointer."""
    return tuple(x if label == observed else F(0) for x, label in zip(v, values))


def charge_pointer_checks():
    # The three-bit neutral pointer resolves all native electric charge values.
    pointer = sp.zeros(56)
    for stock, charge in enumerate(STOCK_CHARGES):
        for ready in range(8):
            pointer[8*stock + (ready+charge) % 8, 8*stock+ready] = 1
    assert pointer.T * pointer == sp.eye(56)
    stock_q = sp.diag(*STOCK_CHARGES)
    assert pointer * sp.kronecker_product(stock_q, sp.eye(8)) == sp.kronecker_product(stock_q, sp.eye(8)) * pointer
    for residue in range(8):
        kraus = pointer.extract([8*i+residue for i in range(7)], [8*i for i in range(7)])
        expected = sp.diag(*(int(q % 8 == residue) for q in STOCK_CHARGES))
        assert kraus == expected
        assert kraus * kraus == kraus
    assert len({q % 8 for q in STOCK_CHARGES}) == len(set(STOCK_CHARGES))
    # Color coherence within the charge-one eigenspace is not measured away.
    color = sp.Matrix([0, 1, 1, 0, 0, 0, 0]) / sp.sqrt(2)
    color_projector = sp.diag(*(int(q == 1) for q in STOCK_CHARGES))
    assert color_projector * color == color

    # A coherent copy can be uncomputed; a durable which-charge record dephases.
    copy = sp.zeros(40)
    for basis, q in enumerate(DOUBLE_END_CHARGES):
        for ready in range(8):
            copy[8*basis + (ready+q) % 8, 8*basis+ready] = 1
    assert copy.T * copy == sp.eye(40)
    assert len({f % 8 for f in (-3, 0, 3)}) == 3
    flux_copy = sp.zeros(40)
    for basis, flux in enumerate(DOUBLE_END_FLUX):
        for ready in range(8):
            flux_copy[8*basis + (ready+flux) % 8, 8*basis+ready] = 1
    assert flux_copy.T * flux_copy == sp.eye(40)
    for residue in range(8):
        kraus = flux_copy.extract([8*i+residue for i in range(5)], [8*i for i in range(5)])
        assert kraus == sp.diag(*(int(f % 8 == residue) for f in DOUBLE_END_FLUX))
    beta = sp.Matrix(BETA)
    phase = sp.diag(-1, -1, 1, -1, 1)
    pointer_ready = sp.eye(8)[:, 0]
    advanced = phase * beta
    assert (beta.T * advanced)[0] == 0
    copied = copy * sp.kronecker_product(advanced, pointer_ready)
    uncomputed = copy.T * copied
    restored = sp.kronecker_product(phase, sp.eye(8)) * uncomputed
    assert restored == sp.kronecker_product(beta, pointer_ready)
    charge_projectors = [sp.diag(*(int(q == observed) for q in DOUBLE_END_CHARGES))
                         for observed in sorted(set(DOUBLE_END_CHARGES))]
    dephased = sum((p * (advanced * advanced.T) * p for p in charge_projectors), sp.zeros(5))
    attempted_return = phase * dephased * phase
    assert sp.trace((beta * beta.T) * attempted_return) == sp.Rational(1, 2)
    for p in charge_projectors:
        assert p * phase == phase * p
    return {"native_charge_menu_thirds": list(STOCK_CHARGES),
            "pointer_dimension": 8, "distinct_charge_residues": [0, 1, 5],
            "bounded_relative_flux_residues": [0, 3, 5],
            "repeatable_selective_projectors": True,
            "within_charge_color_coherence_preserved": True,
            "coherent_copy_uncompute_then_phase_return_hit": "1",
            "phase_hit_after_one_pi_modular_gate": "0",
            "durable_charge_record_then_phase_return_hit": "1/2",
            "electric_charge_not_exterior_hypercharge": True,
            "modular_increment_per_post_birth_record": "pi/log(3)",
            "absolute_unbounded_flux_reader_claimed": False}


def local_charge_histories(row, pair):
    """Both possible record histories; phases and reads are own-write operations."""
    first_double = pair["pre_service_loads"][0] == 2
    charges = (DOUBLE_END_CHARGES, VACANT_END_CHARGES) if first_double else (VACANT_END_CHARGES, DOUBLE_END_CHARGES)
    fluxes = (DOUBLE_END_FLUX, tuple(-x for x in DOUBLE_END_FLUX))
    if not first_double:
        fluxes = fluxes[::-1]
    base = f'L{row["level"]}/S{row["seed"]}/pair-{pair["owners"][0]}-{pair["owners"][1]}/charge'
    histories = []
    for word in (0, 1):
        history_id = f"{base}/branch-{word}"
        records = []
        previous = [None, None]
        for endpoint, owner in enumerate(pair["owners"]):
            blank = (F(1), F(0), F(0), F(0), F(0))
            initial_read = diagonal_pointer_read(blank, charges[endpoint], charges[endpoint][0])
            initial_read = diagonal_pointer_read(initial_read, fluxes[endpoint], 0)
            assert squared_norm(initial_read) == 1
            observed = {"load": pair["pre_service_loads"][endpoint],
                        "electric_charge_thirds": charges[endpoint][0],
                        "relative_outward_flux_thirds": 0}
            record = {"id": f"{base}/owner-{owner}/v0", "owner": owner,
                      "local_tick": 0, "previous_record": None,
                      "operation": "read_initial_charge_and_reference_flux_then_commit",
                      "data": observed, "modular_increment": None,
                      "conditional_read_probability": "1",
                      "comparison": "initial retained reference",
                      "next_action": "execute_strict_repair"}
            records.append(record)
            previous[endpoint] = record
        prediction = BETA
        probability = F(1)
        for own_tick in (1, 2):
            for endpoint, owner in enumerate(pair["owners"]):
                # Every invocation belongs to this observer's next committed read.
                # The latest peer record arrives before this read;
                # no unread peer outcome enters this observer's own prediction.
                old = previous[endpoint]
                peer_record = previous[1-endpoint]
                prediction = modular_write_phase(prediction)
                q = charges[endpoint][1 + word]
                flux = fluxes[endpoint][1 + word]
                read_order = ("flux", "charge") if old["next_action"] == "read_flux_then_charge" else ("charge", "flux")
                for observable in read_order:
                    values, observed_value = (charges[endpoint], q) if observable == "charge" else (fluxes[endpoint], flux)
                    prediction = diagonal_pointer_read(prediction, values, observed_value)
                new_probability = squared_norm(prediction)
                conditional = new_probability / probability
                assert conditional == (F(1, 2) if own_tick == 1 and endpoint == 0 else F(1))
                probability = new_probability
                delta_q = q - old["data"]["electric_charge_thirds"]
                delta_f = flux - old["data"]["relative_outward_flux_thirds"]
                assert delta_q == delta_f
                record = {"id": f"{history_id}/owner-{owner}/v{own_tick}",
                          "owner": owner, "local_tick": own_tick,
                          "previous_record": old["id"],
                          "received_peer_record": peer_record["id"],
                          "operation": "R(pi)_charge_link_read_commit",
                          "read_order": list(read_order),
                          "data": {"load": 1, "electric_charge_thirds": q,
                                   "relative_outward_flux_thirds": flux},
                          "modular_increment": "pi/log(3)",
                          "conditional_read_probability": str(conditional),
                          "comparison": {"charge_change_thirds": delta_q,
                                         "outward_flux_change_thirds": delta_f,
                                         "gauss_difference_thirds": delta_q-delta_f},
                          "next_action": "read_flux_then_charge" if delta_q else "read_charge_then_flux"}
                records.append(record)
                previous[endpoint] = record
            assert sum(p["data"]["electric_charge_thirds"] for p in previous) == -3
        assert probability == F(1, 2)
        assert all(r["previous_record"] is None or any(p["id"] == r["previous_record"] and p["owner"] == r["owner"] and p["local_tick"] + 1 == r["local_tick"] for p in records) for r in records)
        seen = set()
        for record in records:
            if record["local_tick"]:
                assert record["received_peer_record"] in seen
            seen.add(record["id"])
        histories.append({"id": history_id, "branch_probability": str(probability),
                          "code_word": word, "records": records})
    return {"level": row["level"], "seed": row["seed"], "owners": pair["owners"],
            "protocol": "initial local record, birth, two own-write modular/charge continuations",
            "flux_reference": "prepared outward seam value; only relative shifts 0,+3,-3 read",
            "histories": histories}


def exact_joint_checks():
    beta = sp.Matrix(BETA)
    blank = sp.eye(5)[:, 0]
    ident = sp.eye(5)
    echo = ident - (blank - beta) * (blank - beta).T
    link = sp.diag(1, 1, 0, 1, 0)
    phase = echo * (blank * blank.T) * echo
    assert echo.T * echo == ident and echo * blank == beta
    assert phase == beta * beta.T
    embedding = sp.Matrix([[0, 0], [1, 0], [0, 1], [1, 0], [0, 1]]) / sp.sqrt(2)
    code_link = sp.diag(1, 0)
    code_phase = sp.Matrix([[1, -1], [-1, 1]]) / 2
    assert link * embedding == embedding * code_link
    assert phase * embedding == embedding * code_phase

    # Both orientations and three incoming fluxes test the same symbolic law.
    gauss_cases = []
    for f in (-7, 0, 11):
        qa = sp.diag(-3, -3, 0, -3, 0)
        qb = sp.diag(0, 0, -3, 0, -3)
        flux = sp.diag(f, f, f + 3, f, f + 3)
        for orientation in (1, -1):
            left, right, outward = (qa, qb, flux) if orientation == 1 else (qb, qa, -flux)
            ga, gb = left - outward, right + outward
            assert ga == ga[0, 0] * ident and gb == gb[0, 0] * ident
            for observable in (echo, link, phase):
                assert observable * ga == ga * observable
                assert observable * gb == gb * observable
            gauss_cases.append({"incoming_flux": f, "orientation": orientation,
                                "joint_gauss_values": [int(ga[0, 0]), int(gb[0, 0])]})

    pointer_flip = sp.Matrix([[0, 1], [1, 0]])
    for projector in (link, phase):
        dilation = sp.kronecker_product(ident - projector, sp.eye(2)) + sp.kronecker_product(projector, pointer_flip)
        assert dilation.T * dilation == sp.eye(10)
        # Pointer input is 0; extract the Kraus operator of output pointer a from the dilation.
        for a in (0, 1):
            kraus = dilation.extract([2 * i + a for i in range(5)], [2 * i for i in range(5)])
            assert kraus == (projector if a else ident - projector)

    assert squared_norm(read(BETA, "X", 1)) == 1
    assert squared_norm(read(BETA, "Z", 1)) == F(1, 2)
    sign_stripped = (F(0), F(1, 2), F(1, 2), F(1, 2), F(1, 2))
    assert squared_norm(read(sign_stripped, "X", 1)) == 0
    dephased = link * (beta * beta.T) * link + (ident - link) * (beta * beta.T) * (ident - link)
    assert sp.trace(phase * dephased) == sp.Rational(1, 2)
    return {"joint_gauss_cases": gauss_cases, "pointer_dilations_verified": 2,
            "wrong_relative_sign_phase_hit": "0", "discarded_link_phase_hit": "1/2",
            "ideal_phase_hit": "1", "ideal_link_hit": "1/2",
            "adaptive_tree": three_read_tree(),
            "scope": "Joint stock/link Gauss invariance, declared pointer maps and rational adaptive branch replay"}


def replay(data):
    address_checks = check_addresses(data["topologies"])
    outputs = []
    charge_outputs = []
    rows = []
    for row in data["rows"]:
        endpoints = set()
        for pair in row["strict_pairs"]:
            assert sorted(pair["pre_service_loads"]) == [0, 2]
            assert pair["settled_loads"] == [1, 1]
            assert endpoints.isdisjoint(pair["owners"])
            endpoints.update(pair["owners"])
            orientation = 1 if pair["pre_service_loads"][0] == 2 else -1
            # Reinitialize and execute the pointer-derived Kraus maps per named pair.
            branches = three_read_tree()
            outputs.append({"level": row["level"], "seed": row["seed"], **pair,
                            "orientation_from_first_owner": orientation,
                            "joint_gauss_at_reference_zero": [-3, 0] if orientation == 1 else [0, -3],
                            "branch_records": branches})
            charge_outputs.append(local_charge_histories(row, pair))
        assert len(row["strict_pairs"]) == row["counts"]["strict"]
        rows.append({"level": row["level"], "seed": row["seed"],
                     "pairs_executed": len(row["strict_pairs"]),
                     "branch_records": 8 * len(row["strict_pairs"]),
                     "charge_branch_histories": 2 * len(row["strict_pairs"]),
                     "local_charge_records": 12 * len(row["strict_pairs"]),
                     "final_hit_probability_per_pair": "3/4"})
    return outputs, charge_outputs, rows, data["source"], address_checks


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--output", type=Path, help="write the receipt to this file")
    parser.add_argument("--records", type=Path, help="write both record payloads into this directory")
    pins = helper()
    pins.add_arguments(parser)
    args = parser.parse_args()
    checks = exact_joint_checks()
    charge_checks = charge_pointer_checks()
    with TemporaryDirectory(prefix="ldc-strict-pairs-") as temporary:
        native = Path(temporary) / "native"
        pins.materialize(pins.LAW_COMMIT, pins.LAW_MODULES, native,
                         ldc_root=args.ldc_root, pinned_dir=args.pinned_dir)
        export = Path(temporary) / "native-cohort.json"
        pins.run_node(EXPORT, "--native-dir", native, "--output", export)
        raw = export.read_bytes()
    data = json.loads(raw)
    assert data["source"] == pins.source_record(pins.LAW_COMMIT, pins.LAW_MODULES)
    records, charge_records, rows, source, address_checks = replay(data)
    payload = pins.canonical_bytes({"schema": "ldc.evidence.strict-pair-branch-records.v1", "rows": records})
    charge_payload = pins.canonical_bytes({
        "schema": "ldc.evidence.strict-pair-charge-records.v1",
        "interpretation": "Calculated alternative local record histories, not jointly realized outcomes or a global physical clock",
        "rows": charge_records})
    if args.records:
        args.records.mkdir(parents=True, exist_ok=True)
        (args.records / "strict_pair_branch_records.json").write_bytes(payload)
        (args.records / "strict_pair_charge_records.json").write_bytes(charge_payload)
    report = {"passed": True, "source": source,
              "export_sha256": sha256(raw).hexdigest(),
              "branch_records_sha256": sha256(payload).hexdigest(),
              "charge_records_sha256": sha256(charge_payload).hexdigest(),
              "script_sha256": sha256(Path(__file__).read_bytes()).hexdigest(),
              "export_script_sha256": sha256(EXPORT.read_bytes()).hexdigest(),
              "exact_joint_checks": checks,
              "local_charge_reader": charge_checks,
              "address_slots_checked": address_checks,
              "ensemble_rows": rows, "total_pairs_executed": len(records),
              "total_branch_records": 8 * len(records),
              "total_charge_branch_histories": 2 * len(charge_records),
              "total_local_charge_records": 12 * len(charge_records),
              "statistical_shots": 0,
              "scope": "Exact executions of declared quantum apparatus on source-reconstructed native birth supports; no Born-rule derivation or physical laboratory acquisition"}
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({k: report[k] for k in ("passed", "total_pairs_executed", "total_branch_records", "total_charge_branch_histories", "total_local_charge_records", "statistical_shots")}))


if __name__ == "__main__":
    main()
