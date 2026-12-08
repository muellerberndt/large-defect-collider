"""E22: exact checks of the sharp charge camera and of the finite control menus.

Records. The archived Level 2 camera, the certified bay-census orientations
and the Level 202 radius 7,904 rim packets are read at their pinned commits
and checked by SHA-256 and Git blob SHA-1. At every one of the 320 cells the
charge change equals the sum of its outward link changes, and every repaired,
quiet and abstained gateway is counted.

Control menus. The closure of the signed pi/6 pulse menus to G_12 and G_60
follows from a Lie-ideal argument. This check tests the finite matrix and
number-theoretic inputs of that argument exactly: the paired-frame traces
are no algebraic integers, the block words have infinite order, and the
upper-block determinant image has order 12, or 60 with individually
selectable fifth-turns. It infers no density from a finite list of group
elements. The current matrices come from gauge_route_check.py of E12.

Run from a clone of the Collider:
    python3 docs/data/evidence/checks/charge_camera_check.py --output replay.json
Dependencies: Python 3.10+, SymPy.
"""
import argparse
from collections import Counter
from hashlib import sha256
import importlib.util
from itertools import combinations
import json
from math import gcd
from pathlib import Path

import sympy as sp

HERE = Path(__file__).resolve().parent
CURRENTS = HERE / "gauge_route_check.py"
# The packet pins (SHA-256 and Git blob SHA-1) are listed in pinned_modules.py.
LDC_BAY = "a8956f09caa3c7cb2e6d4749a9d2a7e202171e27"
LDC_CANDIDATES = "99e95f015a4f9751683e4ab60bfeb6d01fac87b4"


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def check_controls(algebra):
    FIELD, ROOT5, ZETA = algebra.FIELD, algebra.ROOT5, algebra.ZETA
    matrix, trace = algebra.matrix, algebra.trace
    frame, weak_frame, projectors, currents, opposite = algebra.geometry_and_currents()
    # Ad(exp(i*pi*H/6)) distinguishes all differences of the three eigenvalues.
    assert len({ZETA ** (5*k) for k in range(-2, 3)}) == 5
    tested = 0
    for a, b in combinations(range(12), 2):
        if b == opposite[a]:
            continue
        t = sum(i*j for i, j in zip(frame[a], frame[b]))
        u = sum(i*j for i, j in zip(weak_frame[a], weak_frame[b]))
        assert 5*t*t == FIELD.one and 5*u*u == FIELD.one
        upper = 4*trace(projectors[a][0]*projectors[b][0])-2
        lower = 4*trace(projectors[a][1]*projectors[b][1])-2
        assert upper == (1+t)**2-2 and lower == 2*u
        # The upper trace and lower norm in Q(sqrt(5)) fail integrality.
        assert 5*(upper + (1-t)**2-2) == FIELD(-8)
        assert 5*lower*(-lower) == FIELD(-4)
        tested += 1

    # Exponents in sixtieths of a full turn. The opposite chart pulses cancel.
    assert ROOT5**2 == FIELD(5)
    assert ZETA**5 * ZETA**(-5) == ZETA**12 * ZETA**(-12) == FIELD.one
    raw_order, primitive_order = 60//gcd(60, 5), 60//gcd(60, 5, 12)
    assert (raw_order, primitive_order) == (12, 60)

    coefficients = [FIELD.one/12-w[2]/4 for w in weak_frame]
    total = sum((h.scalarmul(c) for h,c in zip(currents, coefficients)),
                currents[0].scalarmul(FIELD.zero))
    thirds = [1, 1, 1, 0, -3]
    assert total == matrix([[FIELD(value)/3 if i==j else 0 for j in range(5)]
                            for i,value in enumerate(thirds)])
    return {"nonantipodal_pairs": tested,
            "projective_rotation_eigenvalue_sum_field_trace_colour": "-8/5",
            "projective_rotation_eigenvalue_sum_field_norm_weak": "-4/5",
            "block_determinant_image_order": raw_order,
            "with_individual_fifth_turns": primitive_order,
            "single_stock_electric_thirds": thirds}


def finite_angle_checks():
    # Reconstruct paired adjacent ports independently from their coordinates.
    phi = (1 + sp.sqrt(5)) / 2
    phi_bar = (1 - sp.sqrt(5)) / 2
    n = sp.Matrix([0, 1, phi]) / sp.sqrt(1 + phi**2)
    nq = sp.Matrix([1, phi, 0]) / sp.sqrt(1 + phi**2)
    m = sp.Matrix([0, 1, phi_bar]) / sp.sqrt(1 + phi_bar**2)
    mq = sp.Matrix([1, phi_bar, 0]) / sp.sqrt(1 + phi_bar**2)
    assert sp.simplify(n.dot(nq)) == 1 / sp.sqrt(5)
    assert sp.simplify(m.dot(mq)) == -1 / sp.sqrt(5)

    def upper(v):
        x, y, z = v
        cross = sp.Matrix([[0, -z, y], [z, 0, -x], [-y, x, 0]])
        return (sp.eye(3) - v * v.T - sp.I * cross) / 2

    def lower(v):
        x, y, z = v
        return sp.Matrix([[1 + z, x - sp.I * y], [x + sp.I * y, 1 - z]]) / 2

    # Projector exponentials are exact without a symbolic matrix exponential.
    phase = sp.sqrt(3) / 2 + sp.I / 2
    up = (sp.eye(3) + (phase - 1) * upper(n)) * (sp.eye(3) + (sp.conjugate(phase) - 1) * upper(nq))
    down = (sp.eye(2) + (sp.conjugate(phase) - 1) * lower(m)) * (sp.eye(2) + (phase - 1) * lower(mq))
    t3 = (6 + 2 * sp.sqrt(5) + 7 * sp.sqrt(3) - sp.sqrt(15)) / 10
    t2 = 1 - 1 / sp.sqrt(5) + sp.sqrt(3) * (1 + 1 / sp.sqrt(5)) / 2
    assert sp.simplify(sp.trace(up) - 1 - t3) == 0
    assert sp.simplify(sp.trace(down) - t2) == 0
    x = sp.Symbol("x")
    polynomial3 = sp.Poly(625*x**4 - 1500*x**3 - 925*x**2 + 3240*x - 659, x)
    polynomial2 = sp.Poly(25*x**4 - 100*x**3 + 95*x**2 + 40*x - 59, x)
    for value, polynomial in ((t3, polynomial3), (t2, polynomial2)):
        assert sp.simplify(polynomial.as_expr().subs(x, value)) == 0
        assert polynomial.is_irreducible and polynomial.content() == 1
        assert polynomial.LC() != 1
    # On block diagonal matrices the only H eigenvalue differences are 0, +-1.
    for delta in (-1, 0, 1):
        assert sp.simplify(sp.I * delta - (phase**delta - phase**(-delta))) == 0
    # Upper determinants in units of 1/60 turn: a signed trial contributes
    # +/-5. A registered frame pairs +12 with -12. An individually selectable
    # fifth-turn pulse contributes the exponent 12 on its own.
    registered = 60 // int(sp.igcd(60, 5, 12-12))
    individual = 60 // int(sp.igcd(60, 5, 12))
    assert (registered, individual) == (12, 60)
    return {"upper_trace_minus_one_minimal_polynomial": str(polynomial3.as_expr()),
            "lower_trace_minimal_polynomial": str(polynomial2.as_expr()),
            "both_block_words_infinite_order": True,
            "registered_chart_word_determinant_image_order": registered,
            "independent_fifth_turn_determinant_image_order": individual,
            "identity_component": "SU(3) x SU(2)",
            "registered_chart_word_closure": "{diag(A,B) in S(U(3)xU(2)): det(A)^12=1}",
            "independent_fifth_turn_closure": "{diag(A,B) in S(U(3)xU(2)): det(A)^60=1}",
            "continuous_central_U1_generated_by_native_angles": False}


def check_archives(pins, ldc_root=None, packet_dir=None):
    hashes = {}

    def packet(commit, name):
        key = f"{commit}:{name}"
        digest, blob = pins.PACKETS[key]
        data, _ = pins.read_pinned(commit, name, digest, ldc_root=ldc_root, pinned_dir=packet_dir)
        assert pins.git_blob_sha1(data) == blob, key
        hashes[key] = digest
        return json.loads(data)

    bay = packet(LDC_BAY, "science/bay_census/results.json")
    charges = {"lower weak": -3, "upper weak": 0}
    for sector in bay["certificates"]:
        initial = (-3, 0) if sector["orientation"] == "double_to_vacancy" else (0, -3)
        incoming = sector["incomingLinkThirds"]
        residual = initial[0]-incoming, initial[1]+incoming
        for word in sector["code"]:
            flux = word["linkThirds"]
            assert (charges[word["left"]]-flux, charges[word["right"]]+flux) == residual

    camera = packet(LDC_BAY, "docs/LSS/data/player-electric/birth-level2.json")
    cells = {row[0]: row for row in camera["nodes"]}
    assert len(cells) == len(camera["nodes"]) == 320
    counts, source_charges = Counter(), Counter()
    for addr, row in cells.items():
        # Packed camera fields are specified in docs/LSS/player-camera.js.
        peers, reverse, words, electric = row[4], row[5], row[6], row[8]
        assert electric[6]-electric[5] == sum(f for f in electric[:3] if f != -128)
        source_charges[electric[6]] += 1
        for slot, peer in enumerate(peers):
            if addr > peer:
                continue
            status, load = words[slot] >> 4, words[slot] & 3
            flux, other = electric[slot], cells[peer][8][reverse[slot]]
            if status == 3:
                assert flux == other == -128
                counts["abstained"] += 1
            elif status == 0:
                assert flux == other == 0
                counts["quiet_zero"] += 1
            else:
                assert status == 1 and flux == -other and load in (0, 2)
                former_double = flux if load == 2 else -flux
                assert former_double in (0, 3)
                counts["strict_unit" if former_double else "strict_zero"] += 1
    assert counts == {"strict_unit": 12, "strict_zero": 8, "quiet_zero": 391, "abstained": 69}

    assert source_charges == {-3: 102, 0: 93, 1: 125}

    base = "docs/LSS/data/excitations/level202-r7904-"
    rim = packet(LDC_CANDIDATES, base+"quark-rims.json")["representative"]
    transfer = packet(LDC_CANDIDATES, base+"rim-transfer.json")["commissioned"]["named_selective_control"]
    assert (rim["component_id"], rim["face_id"]) == (transfer["component_id"], transfer["face_id"])
    by_row = {s["row"]: s["settled_charge_thirds"] for s in rim["stations"]}
    lower, upper = ([by_row[n] for n in rim["paths"][side]["rows"]]
                    for side in ("lower", "upper"))
    assert (lower, upper) == ([-3, 1, 1], [0, 1, 1])
    assert (transfer["booked_source_row"], transfer["booked_receiver_row"]) == (248, 251)
    for arm, reading in (("withhold", 0), ("repair", 0), ("exchange", 1)):
        assert {item["receiver_charge_thirds"] for item in transfer["arms"][arm]} == {reading}
    return {"packet_sha256": hashes, "certified_orientations_and_fluxes": len(bay["certificates"]),
            "level2_gateways": dict(counts), "level2_final_stock_counts_by_charge_thirds": dict(source_charges),
            "separate_footprint": rim["component_id"], "sharp_stock_thirds": [lower, upper],
            "two_stock_lower_sum_thirds": sum(lower[:2]), "receiver_control_thirds": [0, 0, 1]}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--output", type=Path, help="write the receipt to this file")
    pins = load("pinned_modules", HERE / "pinned_modules.py")
    pins.add_arguments(parser, "--packet-dir")
    args = parser.parse_args()
    report = {"schema": "ldc.evidence.charge-camera-and-control-menus.v1", "status": "PASS",
              "controls": check_controls(load("current_algebra", CURRENTS)),
              "finite_angle_group": finite_angle_checks(),
              "records": check_archives(pins, args.ldc_root, args.pinned_dir),
              "script_sha256": sha256(Path(__file__).read_bytes()).hexdigest(),
              "current_algebra_helper_sha256": sha256(CURRENTS.read_bytes()).hexdigest()}
    text = json.dumps(report, indent=2, sort_keys=True) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(text)
    print(text, end="")


if __name__ == "__main__":
    main()
