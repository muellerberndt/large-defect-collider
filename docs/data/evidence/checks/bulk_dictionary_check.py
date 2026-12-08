#!/usr/bin/env python3
"""Independent diagnostic for a proposed screen-time/null-depth dictionary.

This is an audit of the declared regular field law, not an LDC acquisition.
It reconstructs the mesh independently using the earlier FEM audit helper,
and computes an exact commutator of two disjoint angular edge readings.
No archived simulator value is used as an input.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import itertools
import json
from pathlib import Path

import sympy as sp


def metric_decoder_checks():
    """Exact polarization and conditional Hadamard algebra, not native data."""
    u = [sp.eye(4).col(i) for i in range(4)]
    directions = [u[1], u[2], u[3],
                  u[1]+u[2], u[1]+u[3], u[2]+u[3],
                  u[0]+2*u[1], u[0]-2*u[1],
                  u[0]+2*u[2], u[0]+2*u[3]]
    components = [(0, 0), (0, 1), (0, 2), (0, 3), (1, 1),
                  (1, 2), (1, 3), (2, 2), (2, 3), (3, 3)]
    decoder_input = sp.Matrix([
        [(1 if a == b else 2)*v[a]*v[b] for a, b in components]
        for v in directions
    ])
    inverse = decoder_input.inv()
    assert inverse*decoder_input == sp.eye(10)
    reference_metric = sp.diag(-1, 1, 1, 1)
    spacelike_norms = [(v.T*reference_metric*v)[0] for v in directions]
    assert all(q > 0 for q in spacelike_norms)
    row_norms = [sum(abs(x) for x in inverse.row(i)) for i in range(10)]
    assert max(row_norms) == 5
    corners = sp.Matrix(list(itertools.product((-1, 1), repeat=10))).T
    errors = inverse*corners
    observed = [max(abs(x) for x in errors.row(i)) for i in range(10)]
    assert observed == row_norms
    assert corners.cols == 1024

    # The state-dependent smooth terms are independent symbols. This verifies
    # the leading reciprocal identity conditional on the displayed Hadamard
    # form, not whether the native screen has that four-dimensional limit.
    eps, q, kappa, length = sp.symbols("eps q kappa length", positive=True)
    area_correction, log_coefficient, state_value, state_slope = sp.symbols(
        "area_correction log_coefficient state_value state_slope", real=True)
    synge = q*eps**2/2
    two_point = kappa/(8*sp.pi**2)*(
        (1+area_correction*eps**2)/synge
        +log_coefficient*sp.log(synge/length**2)
        +state_value+state_slope*eps)
    quadratic_reading = sp.simplify(kappa/(4*sp.pi**2*eps**2*two_point))
    limit = sp.limit(quadratic_reading, eps, 0, dir="+")
    assert sp.simplify(limit-q) == 0
    assert sp.diff(limit, state_value) == sp.diff(limit, state_slope) == 0
    return {
        "scope": "exact conditional metric-decoder algebra; no native 3+1 Hadamard-limit claim",
        "component_order": [f"g{a}{b}" for a, b in components],
        "directions": [[int(x) for x in v] for v in directions],
        "quadratic_map": [[str(x) for x in decoder_input.row(i)] for i in range(10)],
        "inverse": [[str(x) for x in inverse.row(i)] for i in range(10)],
        "exact_inverse_identity": True,
        "reference_metric": "diag(-1,1,1,1)",
        "reference_spacelike_norms": [str(x) for x in spacelike_norms],
        "inverse_absolute_row_sums": [str(x) for x in row_norms],
        "maximum_inverse_absolute_row_sum": "5",
        "error_box_vertices_checked": corners.cols,
        "all_error_box_vertex_bounds_satisfied": True,
        "row_bounds_all_attained": True,
        "hadamard_leading_reciprocal_limit": str(limit),
        "hadamard_target_quadratic_value": str(q),
        "smooth_state_value_and_slope_independent": True,
        "hadamard_identity_verified": True,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    helper = Path(__file__).resolve().with_name("field_refinement_check.py")
    spec = importlib.util.spec_from_file_location("independent_regular_chart", helper)
    mesh = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mesh)
    vertices, triangles = mesh.initial_mesh()
    vertices, triangles = mesh.refine(vertices, triangles)
    lap, _, valence, edges = mesh.matrices(vertices, triangles)
    n = len(vertices)
    L = sp.Matrix(lap.toarray().tolist())
    area = sp.Matrix([sp.Rational(int(x), 6) for x in valence])
    Ainv = sp.diag(*[1 / x for x in area])
    h = sp.Rational(1, 3)
    ones = sp.ones(n, 1)
    K = sp.eye(n) - ones * area.T / sum(area)
    # [q,Phi] = i*kappa*K; S_q,Phi(2)=2h A^-1-h^3 A^-1 L A^-1.
    B1 = h * Ainv
    B2 = 2 * h * Ainv - h**3 * Ainv * L * Ainv
    selected = None
    for a, b in edges:
        for c, d in edges:
            if len({a, b, c, d}) != 4:
                continue
            alpha = sp.zeros(n, 1)
            beta = sp.zeros(n, 1)
            alpha[a], alpha[b] = 1, -1
            beta[c], beta[d] = 1, -1
            reduced = (h**3 * alpha.T * Ainv * L * Ainv * beta)[0]
            if reduced:
                one_tick = sp.simplify((-alpha.T * B1 * K.T * beta)[0])
                two_ticks = sp.simplify((-alpha.T * B2 * K.T * beta)[0])
                assert one_tick == 0
                assert two_ticks == reduced
                assert sum(alpha) == sum(beta) == 0
                selected = {
                    "alpha_edge": [a, b],
                    "beta_edge": [c, d],
                    "valences": [int(valence[x]) for x in (a, b, c, d)],
                    "one_tick_commutator_over_i_kappa": str(one_tick),
                    "two_tick_commutator_over_i_kappa": str(two_ticks),
                    "supports_disjoint": True,
                    "projected_face_bracket_checked": True,
                }
                break
        if selected:
            break
    assert selected is not None
    report = {
        "schema": "ldc.bulk-dictionary-check.v1",
        "purpose": "Audit a pointwise null-depth dictionary and the conditional metric decoder",
        "scope": "Exact finite declared-field and conditional metric algebra; independent audit, not live LDC evidence",
        "source_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "mesh_helper_sha256": hashlib.sha256(helper.read_bytes()).hexdigest(),
        "chart": {"level": 1, "field_faces": n, "owners": len(triangles), "h": str(h)},
        "witness": selected,
        "metric_decoder": metric_decoder_checks(),
        "null_cone_disjoint_angle_symplectic_pairing": "0",
        "conclusion": "Direct pointwise time-to-depth dictionary fails for these readings",
        "limitation": "Does not exclude a different, nonlocal holographic observable map",
        "pass": True,
    }
    output = json.dumps(report, indent=2, sort_keys=True) + "\n"
    if args.output:
        args.output.write_text(output)
    print(output, end="")


if __name__ == "__main__":
    main()
