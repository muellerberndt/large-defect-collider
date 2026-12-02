"""Certify two equal weak flips, their actual success probabilities and ring energies.

From the collider run ../reverse-engineering-reality/.venv/bin/python -B
science/dicke_exchange_witness.py. All material coefficients and probabilities
are checked exactly. The comparisons assume an already prepared Dicke reference.
"""

from collections import Counter
from fractions import Fraction
from itertools import combinations, permutations
import json
from math import comb

import numpy as np
import sympy as sp

from conjugate_energy_bound import geometry


def masks(n, m):
    return [sum(1 << j for j in occupied) for occupied in combinations(range(n), m)]


def flip(source, port, raising):
    """Unnormalized coefficient map of the reservoir-supplied local flip."""
    bit = 1 << port
    return {word ^ bit: amp for word, amp in source.items() if bool(word & bit) != raising}


def difference(source, i, j, raising):
    out = Counter(flip(source, i, raising))
    out.subtract(flip(source, j, raising))
    return {word: coeff for word, coeff in out.items() if coeff}


def swap(word, i, j):
    return word ^ ((1 << i) | (1 << j)) if (word >> i ^ word >> j) & 1 else word


def twice_laplacian(n):
    # Twice the free seam generator is L on the coefficient space.
    eye = np.eye(n, dtype=np.int64)
    return 2*eye - np.roll(eye, 1, axis=0) - np.roll(eye, -1, axis=0)


def literal_branch(n, raising):
    m = n//2
    source = dict.fromkeys(masks(n, m), 1)
    weight = len(source)   # squared norm of the unnormalized Dicke sum
    delta = 1 if raising else -1
    terminal = masks(n, m + delta)
    idx = {word: i for i, word in enumerate(terminal)}
    columns = np.array([[int(bool(word & (1 << j)) == raising) for j in range(n)]
                        for word in terminal], dtype=np.int64)
    assert all({word: 1 for word in terminal if columns[idx[word], j]} == flip(source, j, raising)
               for j in range(n))
    gram = columns.T @ columns
    diagonal = Fraction(1, 2)
    off = Fraction(n, 4*(n-1))
    gamma = diagonal-off
    eye = np.eye(n, dtype=np.int64)
    assert np.array_equal(gram, int(weight*gamma)*eye + int(weight*off)*np.ones((n,n), dtype=np.int64))
    free = np.zeros_like(columns)
    perp = n*eye - np.ones((n,n), dtype=np.int64)
    for j in range(n):
        k = (j+1) % n
        reordered = [idx[swap(word, j, k)] for word in terminal]
        free += columns - columns[reordered]   # follows every complete literal stock SWAP
        upper = np.array([(word >> j) & 1 for word in terminal], dtype=np.int64)
        signed_site = columns.T @ ((2*upper[:, None]-1)*columns)
        coefficient = int(2*weight*gamma/(n-2))
        assert np.array_equal(perp @ signed_site @ perp,
                              delta*coefficient*(perp @ (eye-2*np.outer(eye[j], eye[j])) @ perp))
        # 2i times oriented physical upper-stock current, read on literal SWAP partners.
        source_rows = [a for a, word in enumerate(terminal) if word & (1 << j) and not word & (1 << k)]
        incidence = columns[source_rows].T @ columns[[reordered[a] for a in source_rows]]
        one_incidence = np.outer(eye[j], eye[k])
        assert np.array_equal(perp @ (incidence-incidence.T) @ perp,
                              -delta*coefficient*(perp @ (one_incidence-one_incidence.T) @ perp))
    assert np.array_equal(free, columns @ twice_laplacian(n))
    assert not np.any(free.sum(axis=1))   # sharp zero energy for the uniform mode, both branches

    i, j = 0, 1
    # Exhaust both tested bits with arbitrary spectator tensor factors.
    for bits in range(4):
        basis_word = {bits: 1}
        assert not flip(flip(basis_word, i, raising), i, raising)
        for other_sign in (False, True):
            assert flip(flip(basis_word, i, raising), j, other_sign) == flip(flip(basis_word, j, other_sign), i, raising)
    both = flip(flip(source, i, raising), j, raising)
    assert both == flip(flip(source, j, raising), i, raising) and both
    assert {swap(w, i, j): a for w,a in both.items()} == both
    first = difference(source, i, j, raising)
    squared = difference(first, i, j, raising)
    assert squared == {word: -2*amp for word, amp in both.items()}
    mode_norm = Fraction(sum(c*c for c in squared.values()), 4*weight)
    assert mode_norm == Fraction(n-2, 4*(n-1))
    # A two-address selector, difference at launch and sum at return,
    # implements (T_i - T_j)/2 upon also reading the opposite spent reservoir.
    # Each second attempt supplies a fresh reservoir of the original input sign.
    first_accept = Fraction(sum(c*c for c in first.values()), 4*weight)
    joint_accept = Fraction(sum(c*c for c in squared.values()), 16*weight)
    assert first_accept == gamma/2 and joint_accept == mode_norm/4
    return {"material_words": len(terminal), "reference_words": weight, "off_diagonal_gram": str(off),
            "diagonal_gram": str(diagonal), "gram_on_zero_sum": str(gamma), "gram_on_uniform": str(diagonal+(n-1)*off),
            "two_equal_normalized_envelope_operator_square_norm_squared": str(mode_norm),
            "two_address_selector_first_joint_flag_probability": str(first_accept),
            "two_address_selector_both_rounds_joint_flag_probability": str(joint_accept),
            "second_round_probability_given_first": str(joint_accept/first_accept),
            "full_n_address_uniform_return_both_rounds_probability": str(mode_norm/(n*n)),
            "same_two_source_positions_exchange_phase": 1}


def dispersion(n):
    # Fourier computation uses exact polynomials modulo z**n-1. The
    # n entries of each column are 1,z,...,z**(n-1), with z any nth root.
    z, k = sp.symbols("z k", real=False)
    vec = sp.Matrix([z**i for i in range(n)])
    residual = sp.Matrix(twice_laplacian(n))*vec - (2-z-z**(n-1))*vec
    assert all(sp.rem(v,z**n-1,z)==0 for v in residual)
    assert sp.limit((1-sp.cos(k))/k**2, k, 0) == sp.Rational(1,2)
    return {"plane_wave_energy_above_same_Dicke_reference": "1 - cos(k), k = 2 pi s/n",
            "plane_wave_energy_variance": 0, "uniform_energy": 0,
            "smallest_nonuniform_energy": str(sp.simplify(1-sp.cos(2*sp.pi/n))),
            "long_wave_limit_energy_over_k_squared": "1/2",
            "finite_ring_gap_limit": "1-cos(2 pi/n) tends to zero as 2 pi^2/n^2",
            "any_mean_zero_normalized_envelope": "local excess Q_j = sign*(1-2|f_j|^2)/(n-2); directed seam current = -sign*2 Im(conj(f_j)f_k)/(n-2)"}


def run():
    setup = geometry()
    cycle = setup["arrival_cell_cycle_from_inlet"]
    n = len(cycle)
    assert n == 12
    # Site 0 of this three-site control is the externally supplied reservoir.
    # Both arms book the gateway once and the same internal seam twice.
    ids = setup["source_and_partner_gateway"]
    assert ids == [[1431127786,0],[1431127797,3]] and cycle[:2] == [3,9]
    gate, local = (0,1), (1,2)
    for tokens in permutations(range(3)):
        for arm, target in (((local,local,gate),1), ((local,gate,local),2)):
            moved = list(tokens)
            for a,b in arm:
                moved[a], moved[b] = moved[b], moved[a]
            expected = list(tokens)
            expected[0], expected[target] = expected[target], expected[0]
            assert moved == expected
    return {"station_and_inlet": setup["source_and_partner_gateway"][1], "native_cycle": cycle,
            "two_address_selector_sites": cycle[:2], "geometry_sha256": setup["geometry_sha256"],
            "common_reservoir": ids[0], "two_address_matched_native_routes":
            [["3-9","3-9","gateway"], ["3-9","gateway","3-9"]],
            "raised": literal_branch(n, True), "lowered": literal_branch(n, False), "dispersion": dispersion(n),
            "instrument": "Address input (|i>-|j>)/sqrt(2), return (|i>+|j>)/sqrt(2), a known upper or lower reservoir stock, full controlled stock SWAP, and the opposite spent-stock flag. Both successes require a second freshly supplied identical reservoir and retention of all misses.",
            "reference": "All n material sites are unit-load weak singles, with the coherent symmetric half-upper Dicke preparation. The other native seams are held. Exact fractions are conditional on this reference being ready. Symmetric zero-energy heralding from a single sharp half-upper word succeeds separately with probability " + str(Fraction(1,comb(n,n//2))),
            "consequence": "The tested weak-flip operations admit two successes in one identical signed envelope and have gapless relative-energy lines. They reverse the registered charge contrast on the prepared reference. A separate spatial-spin or field assignment requires its own instrument."}


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
