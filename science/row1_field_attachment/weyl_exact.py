#!/usr/bin/env python3
"""Independent exact two-face Weyl composition and finite-word error bounds.

This route composes affine symplectic operators, rather than importing the
closed-form phase or the JavaScript field-loop simulator. The retained native
source export supplies currents only for the final cross-check. No charge
table is used to construct a quantum field operator.
"""
from __future__ import annotations

import argparse
from decimal import Decimal, localcontext, ROUND_CEILING, ROUND_FLOOR
from fractions import Fraction as F
import gzip
import hashlib
import json
from pathlib import Path

import sympy as sp

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ARCHIVE = ROOT / "docs/LSS/data/excitations/level202-r7904-two-face-field.json"
RECEIPT = HERE / "weyl_exact.json"


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def native_source():
    compressed = HERE / "native_source.json.gz"
    if compressed.exists():
        raw = gzip.decompress(compressed.read_bytes())
    else:
        raw = (HERE / "native_source.json").read_bytes()
    return json.loads(raw), hashlib.sha256(raw).hexdigest()


def geometry():
    """Reconstruct both incidence matrices from the archived reciprocal slots."""
    chart = json.loads(ARCHIVE.read_text())["chart"]
    owners = {owner["row"]: owner for owner in chart["owners"]}
    faces = []
    edge_set = set()
    for raw_face in chart["oriented_faces"]:
        face = []
        for i, (row, slot) in enumerate(raw_face):
            owner = owners[row]
            next_row = raw_face[(i + 1) % len(raw_face)][0]
            peer = owners[next_row]
            back = owner["reverse_slots"][slot]
            assert owner["neighbors"][slot] == next_row
            assert peer["neighbors"][back] == row
            assert peer["reverse_slots"][back] == slot
            a, b = owner["offset"], peer["offset"]
            assert owner["primary_thirds"][slot] == -peer["primary_thirds"][back]
            edge_set.add(tuple(sorted((a, b))))
            face.append(a)
        assert len(face) == len(set(face)) == 6
        faces.append(face)
    edges = sorted(edge_set)
    nodes = sorted({node for edge in edges for node in edge})
    C = sp.zeros(len(edges), len(faces))
    D = sp.zeros(len(nodes), len(edges))
    for i, (a, b) in enumerate(edges):
        D[nodes.index(a), i], D[nodes.index(b), i] = 1, -1
    for f, face in enumerate(faces):
        for a, b in zip(face, face[1:] + face[:1]):
            C[edges.index(tuple(sorted((a, b)))), f] = 1 if a < b else -1
    assert D * C == sp.zeros(len(nodes), len(faces))
    assert C.T * C == sp.Matrix([[6, -1], [-1, 6]])
    shared = [i for i in range(len(edges)) if C[i, 0] and C[i, 1]]
    assert len(shared) == 1
    return nodes, edges, faces, C, D, shared[0]


def matrix_json(matrix):
    return [[str(sp.factor(value)) for value in row] for row in matrix.tolist()]


def compose_loop(G, incidence_at_target):
    """D(z) U(S) algebra, D(z)D(w)=exp[-i z^T J w/(2 kappa)]D(z+w)."""
    h, current, pump, kappa = sp.symbols("h current pump kappa", real=True, nonzero=True)
    I, O = sp.eye(2), sp.zeros(2)
    J = O.row_join(I).col_join((-I).row_join(O))
    # Quantum implementer of p <- p-h Gq, then q <- q+h p.
    S = (I - h * h * G).row_join(h * I).col_join((-h * G).row_join(I))
    assert sp.simplify(S.T * J * S - J) == sp.zeros(4)
    electric_shift = (G.inv() * incidence_at_target * current).col_join(sp.zeros(2, 1))
    circulation = sp.Matrix([pump, 0, 0, 0])
    I4, zero = sp.eye(4), sp.zeros(4, 1)
    # Applied chronologically, rightmost first in T* A* U A U* T U A* U* A.
    # A is a native involution; its current changes sign after each swap.
    operations = [
        ("A", electric_shift, I4), ("U_inverse", zero, S.inv()),
        ("A_inverse", -electric_shift, I4), ("U", zero, S),
        ("T", circulation, I4), ("U_inverse", zero, S.inv()),
        ("A", electric_shift, I4), ("U", zero, S),
        ("A_inverse", -electric_shift, I4), ("T_inverse", -circulation, I4),
    ]
    displacement, symplectic, phase = zero, I4, sp.Integer(0)
    trace = []
    for name, next_displacement, next_matrix in operations:
        moved = next_matrix * displacement
        phase = sp.factor(phase - (next_displacement.T * J * moved)[0] / (2 * kappa))
        displacement = sp.simplify(next_displacement + moved)
        symplectic = sp.simplify(next_matrix * symplectic)
        trace.append({"operation": name, "phaseRadians": str(phase),
                      "displacement": matrix_json(displacement), "symplectic": matrix_json(symplectic)})
    expected = -h * pump * incidence_at_target[0] * current / kappa
    assert displacement == zero and symplectic == I4
    assert sp.simplify(phase - expected) == 0
    return {"phase": phase, "symbols": (h, current, pump, kappa),
            "step": S, "trace": trace, "expected": expected}


def atan_bounds(denominator, terms):
    total = sum((F((-1) ** j, (2 * j + 1) * denominator ** (2 * j + 1))
                 for j in range(terms)), F(0))
    next_term = F((-1) ** terms, (2 * terms + 1) * denominator ** (2 * terms + 1))
    return min(total, total + next_term), max(total, total + next_term)


def decimal_bound(value, upper=True):
    with localcontext() as context:
        context.prec = 45
        context.rounding = ROUND_CEILING if upper else ROUND_FLOOR
        return str(Decimal(value.numerator) / Decimal(value.denominator))


def finite_words():
    # Machin's formula follows by tangent addition: 4 atan(1/5)-atan(1/239)=pi/4.
    al, au = atan_bounds(5, 30)
    bl, bu = atan_bounds(239, 8)
    pi_lo, pi_hi = 16 * al - 4 * bu, 16 * au - 4 * bl
    assert F(3) < pi_lo < pi_hi < F(22, 7)
    rows, radii = [], {}
    for repeats, turns in [(377, 3), (3883, 34), (8520, 75)]:
        coefficient = F(2 * (3 * turns + 1), 3)
        lower = F(repeats, 18) - coefficient * pi_hi
        upper = F(repeats, 18) - coefficient * pi_lo
        radius = max(abs(lower), abs(upper))
        radii[repeats] = radius
        # Native loop current has |current| <=3 in the seven vacancy experiments.
        operator_error = 3 * radius
        half_ideal_plus = 1 if (3 * turns + 1) % 2 == 0 else 0
        # (1-cos(x))/2 <= x^2/4; half-current phase deviation is (3/2)*delta.
        half_probability_error = F(9, 16) * radius * radius
        rows.append({
            "repetitions": repeats, "wholeCircleTurns": turns,
            "angleErrorInterval": [str(lower), str(upper)],
            "absoluteAngleErrorUpper": decimal_bound(radius),
            "nativeSevenStockOperatorErrorUpper": decimal_bound(operator_error),
            "halfCurrentIdealXPlus": half_ideal_plus,
            "halfCurrentXProbabilityErrorUpper": decimal_bound(half_probability_error),
            "nativeExchangeBookings": 24 * repeats, "fieldStepOrInverseBookings": 4 * repeats,
        })
    half_tv_lower = 1 - F(9, 16) * (radii[377] ** 2 + radii[3883] ** 2)
    native_error = 3 * (radii[377] + radii[3883])
    return {
        "piInterval": [str(pi_lo), str(pi_hi)],
        "piProof": "Machin identity and alternating-series enclosures; no floating-point pi enters the bounds.",
        "words": rows,
        "pairedNativeOutcomeTVUpper": decimal_bound(native_error),
        "pairedHalfCurrentXOutcomeTVLower": decimal_bound(half_tv_lower, upper=False),
        "comparisonScope": "Outcome and refusal laws conditioned on each declared booking, under a common subsequent complete instrument. Different word lengths and control metadata are retained, not treated as random outcomes or erased.",
        "asymptoticScope": "The colour-centre is in the operator closure. No finite source word is asserted to equal a 2*pi turn exactly. The seven-stock bound extends to N tensor/dual factors with at most N times the operator error; it is not uniform over unbounded particle number.",
    }


def run():
    source, source_digest = native_source()
    nodes, edges, faces, C, D, shared = geometry()
    assert source["geometry"]["edges"] == [list(edge) for edge in edges]
    assert source["geometry"]["faceIncidence"] == [list(map(int, C[:, f])) for f in range(2)]
    G = C.T * C
    P = C * G.inv() * C.T
    assert P * C == C and P.T == P and P * P == P
    assert D * P == sp.zeros(len(nodes), len(edges))
    results = []
    for orientation in [1, -1]:
        incidence = C[shared, :].T * orientation
        algebra = compose_loop(G, incidence)
        h, current, pump, kappa = algebra["symbols"]
        checks = []
        exchanges = [column for column in source["columns"] if column["operation"] == "exchange"]
        assert len(exchanges) == 49
        for column in exchanges:
            assert len(column["terms"]) == 1
            term = column["terms"][0]
            value = algebra["phase"].subs({h: sp.Rational(1, 3), pump: 3,
                                          kappa: 18, current: term["changeThirds"]})
            expected = -orientation * C[shared, 0] * sp.Rational(term["changeThirds"], 18)
            assert sp.simplify(value - expected) == 0
            checks.append({"input": column["input"], "nativeCurrent": term["changeThirds"],
                           "phaseRadians": str(value)})
        results.append({"orientation": orientation, "symbolicPhase": str(algebra["phase"]),
                        "finalSymplecticIdentity": True, "finalDisplacementZero": True,
                        "steps": algebra["trace"], "nativeExchangeChecks": checks})
    return {
        "schema": "ldc.row1-field-weyl-exact.v1", "passed": True,
        "sourceHashes": {str(ARCHIVE.relative_to(ROOT)): digest(ARCHIVE),
                         "nativeSourceUncompressed": source_digest,
                         str(Path(__file__).relative_to(ROOT)): digest(Path(__file__))},
        "method": "Independent exact affine symplectic/Weyl multiplication on the actual two-face Gram matrix; all phases rational symbolic expressions.",
        "geometry": {"owners": nodes, "faces": faces, "edges": [list(e) for e in edges],
                     "gram": matrix_json(G), "targetEdge": list(edges[shared]),
                     "divergenceOfEveryFaceZero": True, "radiativeProjectorExact": True},
        "regularFieldScope": "Operator algebra in two canonical modes and the untouched Gauss sectors. No sharp electric point eigenstate or simultaneous sharp E/Phi acquisition is required. Arbitrary sector phases cancel by the separate theorem in quadratic.md.",
        "orientations": results, "exactNativeExchangeChecks": 98,
        "finiteWords": finite_words(),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    result = run()
    if args.write:
        RECEIPT.write_text(json.dumps(result, indent=2) + "\n")
    else:
        assert result == json.loads(RECEIPT.read_text()), "Exact Weyl receipt differs"
    print(json.dumps({"passed": True, "exactNativeExchangeChecks": result["exactNativeExchangeChecks"],
                      "fieldReturn": "identity", "phase": "-h*pump*incidence*current/kappa",
                      "pairedHalfCurrentXOutcomeTVLower": result["finiteWords"]["pairedHalfCurrentXOutcomeTVLower"]}))
