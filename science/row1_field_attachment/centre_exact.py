#!/usr/bin/env python3
"""Independent geometric centre and charge-character comparison.

The geometry route imports no OPH or LDC modules and opens no electric data
until its centre has been constructed. It reconstructs the pinned native
icosahedral frames and P_p-Q_p projector contract. An optional --oph-root
checks the actual pinned source-file bytes and CELL_SEAMS literal as well.
The subsequent route reads only native vacancy-exchange outputs, not a
material charge table or a programmed electric phase.
"""
from __future__ import annotations

import argparse
import ast
import gzip
import hashlib
import json
from itertools import combinations, product
from math import gcd, lcm
from pathlib import Path

import sympy as S


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OPH_PIN = '9092e32f1e463289b8ce44b20247c350cd81275d'
SOURCE_SHA256 = {
    'model/executable_model/carrier.py':
        '327fc33189ff6242f7367f625a3f70d97167e79bd4f8a740266d7eb09e237bbd',
    'model/experiments/joined_seam/current_epoch.py':
        'e84de46ad683e722cade9bac1bf97a3ac47f719b0994b022da370e11850b981d',
    'model/candidate_laws/reciprocal_seam/coupled/make_tables.py':
        'ac1ca382c1f16e02498db83818384a1c39466edd681db0034de313cc5c29ca00',
    'model/candidate_laws/reciprocal_seam/SPEC.md':
        'b13779669181473237b04b03c64f050c72d0812c8d90688331681ce178c082c8',
    'model/candidate_laws/reciprocal_seam/particles/standard_model/quark_channels.py':
        '7803f5fbe4836aea78501f4cabad4f1bd4e56360dd6f5e1f5c0430bcc69e9f6c',
}
# Geometric data from the pinned public carrier, not electric stock data.
CELL_SEAMS = (
    (0, 1), (0, 5), (0, 7), (0, 10), (0, 11), (1, 5), (1, 7), (1, 8), (1, 9), (2, 3),
    (2, 4), (2, 6), (2, 10), (2, 11), (3, 4), (3, 6), (3, 8), (3, 9), (4, 5), (4, 9),
    (4, 11), (5, 9), (5, 11), (6, 7), (6, 8), (6, 10), (7, 8), (7, 10), (8, 9), (10, 11),
)


def sha(blob: bytes) -> str:
    return hashlib.sha256(blob).hexdigest()


def simple(x):
    return S.simplify(S.radsimp(x))


def matrix_simple(m):
    return m.applyfunc(simple)


def matrix_equal(a, b):
    return a.shape == b.shape and all(simple(x) == 0 for x in a-b)


def strings(m):
    return [[str(simple(x)) for x in row] for row in m.tolist()]


def graph_map(source_edges, target_edges):
    """Deterministic independent adjacency backtracking on twelve vertices."""
    source = [set() for _ in range(12)]
    target = [set() for _ in range(12)]
    for a, b in source_edges:
        source[a].add(b); source[b].add(a)
    for a, b in target_edges:
        target[a].add(b); target[b].add(a)
    mapping = []

    def extend():
        a = len(mapping)
        if a == 12:
            return tuple(mapping)
        for b in range(12):
            if b in mapping or len(source[a]) != len(target[b]):
                continue
            if all((j in source[a]) == (mapped in target[b])
                   for j, mapped in enumerate(mapping)):
                mapping.append(b)
                answer = extend()
                if answer is not None:
                    return answer
                mapping.pop()
        return None

    result = extend()
    assert result is not None
    assert {tuple(sorted((result[a], result[b]))) for a, b in source_edges} == set(target_edges)
    return result


def geometric_centre():
    """Complete this construction before opening any electric-source receipt."""
    r5 = S.sqrt(5)
    phi = (1+r5)/2
    vertices = []
    for a, b in product((1, -1), (phi, -phi)):
        vertices.extend(S.Matrix(v) for v in ((0, a, b), (a, b, 0), (b, 0, a)))
    coordinate_edges = [(a, b) for a, b in combinations(range(12), 2)
                        if simple((vertices[a]-vertices[b]).dot(vertices[a]-vertices[b])) == 4]
    assert len(coordinate_edges) == 30
    mapping = graph_map(CELL_SEAMS, coordinate_edges)
    frame = S.Matrix.hstack(*(vertices[p] for p in mapping))
    conjugate = frame.xreplace({r5: -r5})
    laplacian = 5*S.eye(12)
    for a, b in CELL_SEAMS:
        laplacian[a, b] = laplacian[b, a] = -1
    assert matrix_equal(frame*laplacian, (5-r5)*frame)
    assert matrix_equal(conjugate*laplacian, (5+r5)*conjugate)
    assert matrix_equal(frame*frame.T, 4*simple(frame[:, 0].dot(frame[:, 0]))*S.eye(3))
    assert matrix_equal(conjugate*conjugate.T,
                        4*simple(conjugate[:, 0].dot(conjugate[:, 0]))*S.eye(3))
    pauli = (S.Matrix([[0, 1], [1, 0]]), S.Matrix([[0, -S.I], [S.I, 0]]), S.diag(1, -1))
    generators = []
    projector_checks = []
    for p in range(12):
        n = frame[:, p]/S.sqrt(simple(frame[:, p].dot(frame[:, p])))
        m = conjugate[:, p]/S.sqrt(simple(conjugate[:, p].dot(conjugate[:, p])))
        x, y, z = n
        cross = S.Matrix([[0, -z, y], [z, 0, -x], [-y, x, 0]])
        P = (S.eye(3)-n*n.T-S.I*cross)/2
        Q = (S.eye(2)+sum((v*s for v, s in zip(m, pauli)), S.zeros(2)))/2
        assert matrix_equal(P, P.H) and matrix_equal(P*P, P)
        assert matrix_equal(Q, Q.H) and matrix_equal(Q*Q, Q)
        assert simple(S.trace(P)) == simple(S.trace(Q)) == 1
        H = S.diag(P, -Q)
        assert simple(S.trace(H)) == 0
        generators.append(H)
        projector_checks.append({'port': p, 'colour_rank': 1, 'weak_rank': 1,
                                 'hermitian': True, 'projectors': True, 'trace_balanced': True})
    groups = [[p for p in range(12) if frame[axis, p] == 0] for axis in range(3)]
    assert all(len(group) == 4 for group in groups)
    sums = [matrix_simple(sum((generators[p] for p in group), S.zeros(5))) for group in groups]
    assert all(matrix_equal(g[3:5, 3:5], -2*S.eye(2)) for g in sums)
    common = matrix_simple(sum(generators, S.zeros(5)))
    assert common == S.diag(4, 4, 4, -6, -6)
    weights = [S.Rational(5, 24)+r5/8, S.Rational(5, 24)-r5/8, -S.Rational(5, 12)]
    assert simple(sum(weights)) == 0
    T = matrix_simple(sum((a*g for a, g in zip(weights, sums)), S.zeros(5)))
    assert T == S.diag(S.Rational(1, 3), S.Rational(1, 3), -S.Rational(2, 3), 0, 0)
    centre = S.diag(*(simple(S.cos(2*S.pi*T[j,j])+S.I*S.sin(2*S.pi*T[j,j])) for j in range(5)))
    omega = (-1+S.I*S.sqrt(3))/2
    assert matrix_equal(centre, S.diag(omega, omega, omega, 1, 1))
    assert matrix_equal(centre**3, S.eye(5)) and centre != S.eye(5)
    assert simple(centre.det()) == 1
    # Registered stock extension: vacancy is trivial, double is weak determinant.
    centre7 = S.diag(1, centre, simple(centre[3:5, 3:5].det()))
    report = {
        'basis': 'Native icosahedral/Galois frames and P_p-Q_p projector formula; no electric input.',
        'ports': 12, 'seams': 30, 'native_port_to_coordinate_vertex': list(mapping),
        'cell_seams': [list(e) for e in CELL_SEAMS],
        'frame': strings(frame), 'galois_frame': strings(conjugate),
        'slow_laplacian_eigenvalue': '5 - sqrt(5)', 'fast_laplacian_eigenvalue': 'sqrt(5) + 5',
        'exact_frame_band_checks': True, 'rank_one_checks': projector_checks,
        'zero_coordinate_groups': groups, 'four_port_sums': [strings(g) for g in sums],
        'all_port_sum': strings(common), 'group_weights': [str(simple(w)) for w in weights],
        'centre_generator': strings(T), 'weak_generator_exactly_zero': True,
        'centre_on_five_code_levels': strings(centre), 'centre_on_seven_stocks': strings(centre7),
        'centre_order': 3, 'centre_determinant': '1',
        'gate_scope': 'Exact element of generated port group; a finite synthesis needs its own error bound.'
    }
    return report, centre7


def verify_oph_sources(oph_root):
    for relative, expected in SOURCE_SHA256.items():
        assert sha((oph_root/relative).read_bytes()) == expected, relative+' source SHA-256'
    tree = ast.parse((oph_root/'model/executable_model/carrier.py').read_text())
    assignments = [node for node in tree.body if isinstance(node, ast.Assign)
                   and any(isinstance(t, ast.Name) and t.id == 'CELL_SEAMS' for t in node.targets)]
    assert len(assignments) == 1 and ast.literal_eval(assignments[0].value) == CELL_SEAMS


def electric_comparison(centre7):
    """Separate route: read actual exchange outputs only after geometry is fixed."""
    compressed = (HERE/'native_source.json.gz').read_bytes()
    raw = gzip.decompress(compressed)
    summary = json.loads((HERE/'native_source.summary.json').read_text())
    assert sha(compressed) == summary['compressedSha256']
    assert sha(raw) == summary['uncompressedSha256']
    source = json.loads(raw)
    for relative, digest in source['sourceHashes'].items():
        assert sha((ROOT/relative).read_bytes()) == digest, relative+' executed-source SHA-256'
    columns = {(c['operation'], *c['input']): c['terms'] for c in source['columns']}
    currents = []
    for stock in range(7):
        terms = columns['exchange', stock, 0]
        assert len(terms) == 1
        term = terms[0]
        assert (term['left'], term['right'], term['amplitudeHalves']) == (0, stock, 2)
        currents.append(S.Integer(term['changeThirds']))
    # The raw weak gap sets the unit once; no assumed electromagnetic table.
    gap = currents[5]-currents[4]
    assert gap > 0
    charges = [-d/gap for d in currents]
    full_turn = S.diag(*(simple(S.cos(2*S.pi*q)+S.I*S.sin(2*S.pi*q)) for q in charges))
    assert matrix_equal(full_turn, centre7)
    full_period = S.diag(*(simple(S.cos(6*S.pi*q)+S.I*S.sin(6*S.pi*q)) for q in charges))
    assert full_period == S.eye(7)
    assert all((3*q).q == 1 for q in charges)
    h, kappa = S.Rational(1, 3), S.Integer(18)
    lambdas = {case['lambda'] for case in source['pump']['cases']}
    assert lambdas == {-3, 3}
    coefficient = simple(h*3/kappa)
    assert coefficient == S.Rational(1, 18)
    # All complete source terms must carry the inferred current difference.
    term_count = 0
    for column in source['columns']:
        a, b = column['input']
        for term in column['terms']:
            x, y = term['left'], term['right']
            assert charges[x]+charges[y] == charges[a]+charges[b]
            assert gap*(charges[x]-charges[a]) == term['changeThirds']
            term_count += 1
    return {
        'native_source_sha256': sha(raw), 'native_source_gzip_sha256': sha(compressed),
        'source_hashes': source['sourceHashes'],
        'raw_vacancy_currents': [str(d) for d in currents], 'observed_weak_gap': str(gap),
        'inferred_excess_charges_in_weak_gap_units': [str(q) for q in charges],
        'field_loop_current_coefficient': str(coefficient),
        'centre_from_geometry_before_current_data': True,
        'electric_full_turn_equals_geometric_centre': True,
        'six_pi_period_on_all_seven_stocks': True,
        'source_columns': len(source['columns']), 'source_term_correspondences': term_count,
        'all_terms_preserve_inferred_charge_and_match_current': True,
        'meaning': 'Actual current/field-loop character agrees with independently constructed port centre; no charge table is derived from bare material repair.'
    }


def countermodels(centre7):
    q = [S.Rational(1, 6)]*3+[S.Rational(1, 4), -S.Rational(3, 4)]
    assert sum(q) == 0 and q[3]-q[4] == 1
    period_in_two_pi = lcm(*(int(x.q) for x in q))
    primitive = [int(period_in_two_pi*x) for x in q]
    assert period_in_two_pi == 12 and gcd(*primitive) == 1
    assert 3*q[0] == S.Rational(1, 2) and q[3]+q[4] == -S.Rational(1, 2)
    q7 = [S.Integer(0), *q, q[3]+q[4]]
    turns = S.diag(*(simple(S.cos(2*S.pi*x)+S.I*S.sin(2*S.pi*x)) for x in q7))
    assert not matrix_equal(turns, centre7)
    hyper = [S.Integer(0)]+[S.Rational(1, 3)]*3+[-S.Rational(1, 2)]*2+[-S.Integer(1)]
    hyperturn = S.diag(*(simple(S.cos(2*S.pi*x)+S.I*S.sin(2*S.pi*x)) for x in hyper))
    assert not matrix_equal(hyperturn, centre7)
    k, m, nu, nd = S.symbols('k m nu nd', integer=True)
    integer_alias_charge = S.expand(3*m*(1-2*k)/3 + nu*k+nd*(k-1))
    assert integer_alias_charge.is_integer is True
    return {
        'compact_trace_balanced_quarter_offset': {
            'five_weights': [str(x) for x in q], 'trace': '0', 'weak_gap': '1',
            'primitive_cocharacter': primitive, 'full_period': '24*pi',
            'colour_determinant_singlet_charge': '1/2', 'weak_determinant_singlet_charge': '-1/2',
            'electric_centre_comparison_fails': True},
        'pure_hypercharge': {'seven_weights': [str(x) for x in hyper],
            'strict_source_charge': '-1', 'weak_daughter_charges': ['-1/2', '-1/2'],
            'electric_centre_comparison_fails': True},
        'integer_offset_aliases': {
            'singlet_charge_with_colour_count_3m': str(integer_alias_charge),
            'integer_for_all_integer_parameters': True,
            'scope': 'Quantization does not require choosing the remaining integer offset uniquely.'}
    }


def compute():
    # This order is deliberate: the independent target is fixed before currents.
    geometry, centre7 = geometric_centre()
    alternatives = countermodels(centre7)
    comparison = electric_comparison(centre7)
    return {
        'schema': 'ldc.row1-independent-centre.v1',
        'oph_pin': OPH_PIN, 'oph_source_sha256': SOURCE_SHA256,
        'source_contract': 'Pinned public carrier/frame/projector formulas reconstructed without importing OPH or LDC modules; --oph-root optionally verifies upstream bytes.',
        'script_sha256': sha(Path(__file__).read_bytes()),
        'geometry': geometry, 'independent_electric_comparison': comparison,
        'countermodels': alternatives,
        'passed': True,
        'scope': 'Exact geometric centre and finite-source loop-character correspondence; no autonomous quantum field-control admission or official row award is asserted.'
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--write', action='store_true')
    modes.add_argument('--verify', action='store_true')
    parser.add_argument('--oph-root', type=Path)
    args = parser.parse_args()
    if args.oph_root:
        verify_oph_sources(args.oph_root)
    actual = compute()
    path = HERE/'centre_exact.json'
    if args.write:
        path.write_text(json.dumps(actual, indent=2)+'\n')
    else:
        assert json.loads(path.read_text()) == actual, 'Independent centre receipt differs.'
    print(json.dumps({'passed': True, 'ports': 12, 'exact_centre_order': 3,
                      'stock_comparisons': 7, 'native_term_correspondences': 153,
                      'compact_half_singlet_countermodel_verified': True,
                      'upstream_source_files_verified': len(SOURCE_SHA256) if args.oph_root else 0,
                      'mode': 'write' if args.write else 'verify'}, indent=2))


if __name__ == '__main__':
    main()
