#!/usr/bin/env python3
"""Exact exterior-sector readout checks, without a simulator import.

The coherent controlled-word and selective-pointer apparatus are explicit
finite construction hypotheses.
This checks its algebraic classifier, not an acquired particle spectrum.
"""
from __future__ import annotations

import argparse
from hashlib import sha256
import json
from pathlib import Path

import sympy as sp


def annihilator(mode: int, modes: int = 5):
    dimension = 1 << modes
    entries = {}
    for word in range(dimension):
        if word & (1 << mode):
            sign = (-1) ** ((word & ((1 << mode) - 1)).bit_count())
            entries[word ^ (1 << mode), word] = sign
    return sp.SparseMatrix(dimension, dimension, entries)


def main():
    dim = 32
    eye = sp.eye(dim)
    zero = sp.zeros(dim)
    a = [annihilator(j) for j in range(5)]
    creation = [x.H for x in a]
    for i in range(5):
        for j in range(5):
            assert a[i]*a[j] + a[j]*a[i] == zero
            assert a[i]*creation[j] + creation[j]*a[i] == (eye if i == j else zero)
    e = [[creation[i]*a[j] for j in range(5)] for i in range(5)]
    nc = sum((e[i][i] for i in range(3)), zero)
    nw = e[3][3] + e[4][4]
    q = -2*nc + 3*nw
    # The trace-normalized fundamental Casimir identity is evaluated directly
    # in the independently built fermionic matrix-unit representation.
    colour = sp.Rational(1, 2)*sum((e[i][j]*e[j][i] for i in range(3)
                                  for j in range(3)), zero) - nc*nc/6
    weak = sp.Rational(1, 2)*sum((e[i][j]*e[j][i] for i in (3, 4)
                                for j in (3, 4)), zero) - nw*nw/4
    assert colour == sp.Rational(2, 3)*nc*(3*eye-nc)
    assert weak == sp.Rational(3, 4)*nw*(2*eye-nw)

    # These rational complex generators have the same commutant as the
    # normalized Hermitian bases. Omitting the diagonal normalization here
    # changes neither the representation nor the irreducibility test.
    generators = []
    for subset in ((0, 1, 2), (3, 4)):
        for i_index, i in enumerate(subset):
            for j in subset[i_index+1:]:
                generators.extend([e[i][j] + e[j][i], sp.I*(e[j][i]-e[i][j])])
        for i in subset[:-1]:
            generators.append(e[i][i] - e[subset[-1]][subset[-1]])
    assert len(generators) == 11
    assert all(g*q == q*g for g in generators)

    spectrum = sorted(set(q.diagonal()))
    assert spectrum == [-6, -4, -3, -2, -1, 0, 1, 2, 3, 4, 6]
    x = sp.Symbol('x')
    projectors = {}
    entries = []
    for charge in spectrum:
        polynomial = sp.prod((x-other)/(charge-other) for other in spectrum if other != charge)
        coefficients = sp.Poly(polynomial, x)
        projector = zero.copy()
        for (degree,), coefficient in coefficients.terms():
            projector += coefficient*(q**degree)
        assert projector == sp.diag(*[int(v == charge) for v in q.diagonal()])
        assert projector*projector == projector and projector.H == projector
        indices = [i for i, value in enumerate(q.diagonal()) if value == charge]
        n = len(indices)
        restricted = [g.extract(indices, indices) for g in generators]
        commutant_matrix = sp.Matrix.vstack(*[
            sp.kronecker_product(sp.eye(n), g)
            - sp.kronecker_product(g.T, sp.eye(n)) for g in restricted
        ])
        commutant_dimension = n*n - commutant_matrix.rank()
        assert commutant_dimension == (4 if charge == 0 else 1)
        c_values = set(colour[i, i] for i in indices)
        w_values = set(weak[i, i] for i in indices)
        assert len(c_values) == len(w_values) == 1
        entries.append({
            'six_Y': int(charge), 'rank': n,
            'colour_quadratic_casimir': str(next(iter(c_values))),
            'weak_quadratic_casimir': str(next(iter(w_values))),
            'commutant_dimension': commutant_dimension,
            'projector_degree': coefficients.degree(),
            'projector_coefficients_descending': [str(v) for v in coefficients.all_coeffs()],
        })
        projectors[charge] = projector
    assert sum(projectors.values(), zero) == eye
    assert all(projectors[r]*projectors[s] == zero for r in spectrum for s in spectrum if r != s)

    even_nontrivial = [i for i in range(dim) if i.bit_count() in (2, 4)]
    assert len(even_nontrivial) == 15
    selected_spectrum = sorted({q[i, i] for i in even_nontrivial})
    assert selected_spectrum == [-4, -3, 1, 2, 6]
    # An arbitrary current H_p has eigenvalues (1,0,0,0,-1); every exterior
    # lift therefore has eigenvalues in {-1,0,1}. Verify on its eigenbasis.
    hp = e[0][0] - e[4][4]
    assert hp**3 == hp
    up = eye + sp.I*hp/2 + (sp.sqrt(3)/2 - 1)*(hp**2)
    um = eye - sp.I*hp/2 + (sp.sqrt(3)/2 - 1)*(hp**2)
    assert sp.simplify(up*um-eye) == zero
    assert (up-um)/sp.I == hp

    # Native five-level projectors in the paper's charge convention.
    q5 = sp.diag(-2, -2, -2, 3, 3)
    assert (3*sp.eye(5)-q5)/5 == sp.diag(1, 1, 1, 0, 0)
    assert (q5+2*sp.eye(5))/5 == sp.diag(0, 0, 0, 1, 1)

    # First and second charge moments do not resolve the full extension.
    distributions = [{-1: sp.Rational(1, 2), 1: sp.Rational(1, 2)},
                     {0: sp.Rational(3, 4), -2: sp.Rational(1, 8), 2: sp.Rational(1, 8)}]
    moments = [[sum(weight*charge**k for charge, weight in dist.items()) for k in range(3)]
               for dist in distributions]
    assert moments[0] == moments[1] == [1, 0, 1]
    assert distributions[0].get(0, 0) != distributions[1].get(0, 0)

    # An added finite selective instrument on the declared exterior occupancy
    # register: five coherent controlled additions to a four-bit pointer.
    weights = [-2, -2, -2, 3, 3]
    labels = {int(value): int(value) % 16 for value in spectrum}
    assert len(set(labels.values())) == len(spectrum)
    pointer_permutation = []
    for stock in range(dim):
        for pointer in range(16):
            value = pointer
            for mode, weight in enumerate(weights):
                if stock & (1 << mode):
                    value = (value+weight) % 16
            assert value == (pointer+int(q[stock, stock])) % 16
            pointer_permutation.append(16*stock+value)
    assert sorted(pointer_permutation) == list(range(dim*16))
    kraus = [sp.diag(*[int(pointer_permutation[16*stock] % 16 == label)
                       for stock in range(dim)]) for label in range(16)]
    for charge in spectrum:
        assert kraus[labels[int(charge)]] == projectors[charge]
    assert sum((k.H*k for k in kraus), zero) == eye
    assert all(g*k == k*g for g in generators for k in kraus)
    # All matrix units, including off-diagonal within-sector coherences,
    # have exactly the advertised selective maps.
    for i in range(dim):
        for j in range(dim):
            for label in range(16):
                actual = kraus[label][i, i]*kraus[label][j, j]
                expected = int(labels[int(q[i, i])] == label == labels[int(q[j, j])])
                assert actual == expected

    result = {
        'schema': 'ldc.exterior-representation-readout.v1',
        'passed': True,
        'script_sha256': sha256(Path(__file__).read_bytes()).hexdigest(),
        'ambient_dimension': dim,
        'charge_spectrum': [int(v) for v in spectrum],
        'sector_checks': entries,
        'selected_packet': {'dimension': 15, 'six_Y_spectrum': [int(v) for v in selected_spectrum],
                            'maximum_projector_degree': 4},
        'native_stock': {'dimension': 5, 'six_Y_spectrum': [-2, 3], 'maximum_projector_degree': 1},
        'all_projectors_orthogonal_and_complete': True,
        'every_nonzero_charge_sector_irreducible': True,
        'zero_charge_sector': 'Two equivalent neutral singlets; Q does not distinguish their multiplicity.',
        'signed_pi_over_six_word_identity': 'H=(U_plus-U_minus)/i, including the exterior lift',
        'first_two_moment_control': {'shared_moments': [str(v) for v in moments[0]],
                                    'different_zero_sector_weights': ['0', '3/4']},
        'constructed_selective_instrument': {
            'controlled_occupation_additions': 5,
            'pointer_bits': 4,
            'joint_basis_states_checked': 512,
            'matrix_units_per_outcome_checked': 1024,
            'pointer_outcomes': 16,
            'nonzero_outcomes': 11,
            'exact_lueders_kraus_projectors': True,
            'gauge_frame_invariant': True,
            'electric_charge_preserving': 'All Kraus projectors and occupation controls are diagonal in the calibrated charge basis.',
            'additional_control_premise': 'Coherent controlled additions from the five exterior occupation bits; no intermediate occupation measurement.',
            'native_pulse_only_synthesis_claimed': False,
        },
        'scope': 'Exact finite representation with declared controlled-word and selective-pointer apparatus. '
                 'No acquisition of the exterior menu, field dynamics, spacetime spin or particle species is claimed.',
    }
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    result = main()
    content = json.dumps(result, indent=2) + '\n'
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(content)
    else:
        print(content, end='')
