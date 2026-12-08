#!/usr/bin/env python3
"""Exact finite certificate for the specified twelve-port common-current law.

Standalone: Python 3 and SymPy only; no simulator or manuscript imports.
All matrix identities are over Q(zeta_60), not floating-point tolerances.
The specified rule is H_p = P(n_p) direct-sum -Q(m_p), where the two
icosahedral frames are Galois conjugates before separate normalization.
The certificate concerns this local operation menu. It does not infer a
continuum gauge field, measured particle species, or spacetime chirality.

Usage: python gauge_route_check.py --output gauge_route_checks.json
"""

from __future__ import annotations

import argparse
from collections import deque
from hashlib import sha256
from itertools import combinations, product
import json
from pathlib import Path
import platform

import sympy as sp
from sympy.polys.matrices import DomainMatrix


ZSYMBOL = sp.Symbol("z")
FIELD = sp.QQ.algebraic_field((sp.Poly(sp.cyclotomic_poly(60, ZSYMBOL), ZSYMBOL), ZSYMBOL))
ZETA = FIELD.unit
IMAG = ZETA ** 15
ROOT5 = 1 + 2 * (ZETA ** 12 + ZETA ** -12)
HALF = FIELD.one / 2


def matrix(rows):
    return DomainMatrix([[FIELD.convert(x) for x in row] for row in rows],
                        (len(rows), len(rows[0])), FIELD)


def identity(n):
    return DomainMatrix.eye(n, FIELD).to_dense()


def trace(a):
    return sum(a.diagonal(), FIELD.zero)


def flatten(a):
    return [x for row in a.to_list() for x in row]


def columns(matrices):
    return matrix(list(map(list, zip(*(flatten(a) for a in matrices), strict=True))))


def block(a, b):
    return matrix([row + [0, 0] for row in a.to_list()]
                  + [[0, 0, 0] + row for row in b.to_list()])


PAULI = (matrix([[0, 1], [1, 0]]), matrix([[0, -IMAG], [IMAG, 0]]),
         matrix([[1, 0], [0, -1]]))


def weak_projector(v):
    result = identity(2)
    for component, sigma in zip(v, PAULI, strict=True):
        result += sigma.scalarmul(component)
    return result.scalarmul(HALF)


def geometry_and_currents():
    assert ROOT5 * ROOT5 == FIELD(5)
    phi, conjugate_phi = (1 + ROOT5) / 2, (1 - ROOT5) / 2
    radius = (ZETA ** 12 - ZETA ** -12) / IMAG
    conjugate_radius = (ZETA ** 6 - ZETA ** -6) / IMAG
    raw, conjugate = [], []
    for a, sign in product((1, -1), (1, -1)):
        b, other = sign * phi, sign * conjugate_phi
        raw.extend(((0, a, b), (a, b, 0), (b, 0, a)))
        conjugate.extend(((0, a, other), (a, other, 0), (other, 0, a)))
    frame = [[FIELD.convert(x) / radius for x in v] for v in raw]
    other_frame = [[FIELD.convert(x) / conjugate_radius for x in v] for v in conjugate]
    assert all(sum(x*x for x in v) == FIELD.one for v in frame + other_frame)
    n, m = matrix(frame).transpose(), matrix(other_frame).transpose()
    assert n * n.transpose() == identity(3).scalarmul(FIELD(4))
    assert m * m.transpose() == identity(3).scalarmul(FIELD(4))
    assert (n * m.transpose()).is_zero_matrix
    opposite = [frame.index([-x for x in v]) for v in frame]
    projectors = []
    for v, w in zip(frame, other_frame, strict=True):
        x, y, z = v
        cross = matrix([[0, -z, y], [z, 0, -x], [-y, x, 0]])
        p = (identity(3) - matrix([[a*b for b in v] for a in v])
             - cross.scalarmul(IMAG)).scalarmul(HALF)
        q = weak_projector(w)
        assert p*p == p and q*q == q
        assert trace(p) == trace(q) == FIELD.one
        projectors.append((p, q))
    currents = [block(p, -q) for p, q in projectors]
    total = sum(currents, DomainMatrix.zeros((5, 5), FIELD).to_dense())
    assert total == matrix([[4 if i == j and i < 3 else -6 if i == j else 0
                             for j in range(5)] for i in range(5)])
    assert all(trace(h) == FIELD.zero for h in currents)
    even = [currents[p] + currents[q] for p, q in enumerate(opposite) if p < q]
    odd = [currents[p] - currents[q] for p, q in enumerate(opposite) if p < q]
    assert columns(even).rank() == columns(odd).rank() == 6
    assert columns(currents).rank() == 12
    return frame, other_frame, projectors, currents, opposite


def verify_brackets(currents):
    basis = columns(currents)
    _, pivot_rows = basis.transpose().rref()
    assert len(pivot_rows) == 12
    solver = basis.extract(pivot_rows, range(12)).inv()
    brackets = []
    for a, b in combinations(currents, 2):
        hermitian_bracket = (a*b - b*a).scalarmul(IMAG)
        target = columns([hermitian_bracket])
        coefficient = solver * target.extract(pivot_rows, [0])
        assert basis * coefficient == target
        brackets.append(hermitian_bracket)
    assert len(brackets) == 66
    assert columns(brackets).rank() == 11
    return {"unordered_brackets_checked": 66, "commutator_span_rank": 11,
            "all_brackets_in_original_twelve_dimensional_span": True}


def pulse(projector_pair, exponent):
    p, q = projector_pair
    return (identity(3) + p.scalarmul(ZETA ** exponent - 1),
            identity(2) + q.scalarmul(ZETA ** -exponent - 1))


def compose(left, right):
    return left[0] * right[0], left[1] * right[1]


def transport(u, inverse, pair):
    return u[0] * pair[0] * inverse[0], u[1] * pair[1] * inverse[1]


def verify_inner_rotations(projectors, opposite):
    generators, inverse_generators, permutations = [], [], []
    for p in (0, 1):
        u = compose(pulse(projectors[opposite[p]], -12), pulse(projectors[p], 12))
        inverse = compose(pulse(projectors[p], -12), pulse(projectors[opposite[p]], 12))
        assert compose(u, inverse) == (identity(3), identity(2))
        permutation = tuple(projectors.index(transport(u, inverse, pair)) for pair in projectors)
        assert sorted(permutation) == list(range(12))
        generators.append(u)
        inverse_generators.append(inverse)
        permutations.append(permutation)
    start = tuple(range(12))
    charts = {start: ((identity(3), identity(2)), (identity(3), identity(2)), ())}
    queue = deque([start])
    while queue:
        permutation = queue.popleft()
        u, inverse, word = charts[permutation]
        for j, generator in enumerate(generators):
            new_permutation = tuple(permutations[j][p] for p in permutation)
            if new_permutation not in charts:
                charts[new_permutation] = (compose(generator, u),
                                          compose(inverse, inverse_generators[j]), word + (j,))
                queue.append(new_permutation)
                assert len(charts) <= 60
    assert len(charts) == 60
    checks = 0
    for permutation, (u, inverse, _) in charts.items():
        assert compose(u, inverse) == (identity(3), identity(2))
        for p, q in enumerate(permutation):
            assert transport(u, inverse, projectors[p]) == projectors[q]
            checks += 1
    assert checks == 720
    return {"generating_vertex_ports": [0, 1], "proper_maps": 60,
            "exact_current_covariance_identities": checks,
            "maximum_vertex_word_length": max(len(v[2]) for v in charts.values()),
            "all_implementers_are_words_in_the_same_port_pulses": True}


def same_frame_control(frame, projectors):
    currents = [block(p, -weak_projector(v)) for v, (p, _) in zip(frame, projectors, strict=True)]
    rank = columns(currents).rank()
    assert rank == 9
    brackets = [(a*b-b*a).scalarmul(IMAG) for a, b in combinations(currents, 2)]
    enlarged_rank = columns(currents + brackets).rank()
    assert enlarged_rank == 12
    return {"same_triplet_frame_linear_rank": rank,
            "same_frame_rank_after_adding_first_commutators": enlarged_rank,
            "reason_for_failure": "The twelve original derivatives are not independent; Lie closure alone does not repair faithfulness of that derivative map."}


def discrete_kernel_and_matter():
    # Standard charge convention: Psi(A,B,z)=diag(z^-2 A,z^3 B).
    kernel = [(a, b, c) for a, b, c in product(range(3), range(2), range(6))
              if (a-c) % 3 == 0 and (b+c) % 2 == 0]
    assert len(kernel) == 6
    assert set(kernel) == {(c % 3, c % 2, c) for c in range(6)}
    components = []
    for color_occupation, weak_occupation in product(range(4), range(3)):
        if (color_occupation, weak_occupation) in ((0, 0), (3, 2)):
            continue
        components.append({"color_occupation": color_occupation,
                           "weak_occupation": weak_occupation,
                           "dimension": int(sp.binomial(3, color_occupation) * sp.binomial(2, weak_occupation)),
                           "charge_6Y": -2 * color_occupation + 3 * weak_occupation})
    assert sum(c["dimension"] for c in components) + 2 == 32
    survivors = []
    for mask in range(1, 1 << 10):
        chosen = [c for i, c in enumerate(components) if mask & (1 << i)]
        occupations = {(c["color_occupation"], c["weak_occupation"]) for c in chosen}
        if any((3-a, 2-b) in occupations for a, b in occupations):
            continue
        grav = sum(c["dimension"] * c["charge_6Y"] for c in chosen)
        cubic = sum(c["dimension"] * c["charge_6Y"] ** 3 for c in chosen)
        color = sum(int(sp.binomial(2, c["weak_occupation"])) * c["charge_6Y"]
                    for c in chosen if c["color_occupation"] in (1, 2))
        weak = sum(int(sp.binomial(3, c["color_occupation"])) * c["charge_6Y"]
                   for c in chosen if c["weak_occupation"] == 1)
        if (grav, cubic, color, weak) != (0, 0, 0, 0):
            continue
        color_cubic = sum(int(sp.binomial(2, c["weak_occupation"]))
                          * (1 if c["color_occupation"] == 1 else -1)
                          for c in chosen if c["color_occupation"] in (1, 2))
        doublets = sum(int(sp.binomial(3, c["color_occupation"]))
                       for c in chosen if c["weak_occupation"] == 1)
        assert color_cubic == 0 and doublets == 4
        assert sum(c["dimension"] for c in chosen) == 15
        survivors.append({"components": chosen, "dimension": 15,
                          "weak_doublets": doublets, "su3_cubic_anomaly": color_cubic})
    assert len(survivors) == 2
    splits = {str(center): [[a, b, c] for a, b, c in product(range(5), range(2), range(2))
                           if center + 3*a + 8*b + 10*c == 12] for center in (0, 1)}
    assert splits == {"0": [[4, 0, 0]], "1": [[1, 1, 0]]}
    return {"cover_convention": "Psi(A,B,z)=diag(z^-2 A,z^3 B)",
            "kernel_in_Z3_times_Z2_times_Z6": kernel, "kernel_order": 6,
            "exterior_dimension": 32, "nontrivial_exterior_components": components,
            "chiral_anomaly_free_nonempty_subsets": survivors,
            "compact_dimension_splits_3_8_10": splits}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    frame, _, projectors, currents, opposite = geometry_and_currents()
    print("Exact projectors and linear rank 12: PASS", flush=True)
    brackets = verify_brackets(currents)
    print("All 66 brackets, derived rank 11: PASS", flush=True)
    rotations = verify_inner_rotations(projectors, opposite)
    print("All 720 current covariance identities under 60 inner rotations: PASS", flush=True)
    control = same_frame_control(frame, projectors)
    finite = discrete_kernel_and_matter()
    receipt = {
        "status": "PASS", "arithmetic": "exact Q(zeta_60), cyclotomic polynomial Phi_60",
        "python": platform.python_version(), "sympy": sp.__version__,
        "script_sha256": sha256(Path(__file__).read_bytes()).hexdigest(),
        "reference_implementation": "https://github.com/FloatingPragma/observer-patch-holography/blob/85a10f0a209ce1f2fa19b0acdff6ceba47d7f1c4/model/candidate_laws/reciprocal_seam/coupled/joint_structure.py",
        "implementation": "Independent explicit-coordinate reconstruction; no simulator imports or sampled counts",
        "current": {"ports": 12, "linear_rank": 12, "antipodal_even_rank": 6,
                    "antipodal_odd_rank": 6, "sum_diagonal": [4, 4, 4, -6, -6], **brackets},
        "inner_rotations": rotations, "negative_control": control,
        "kernel_and_exterior": finite,
        "scope": "The specified common port service and declared exterior menu. No continuum dynamics, physical spin, particle identification, or line-operator global-form selection is inferred."
    }
    text = json.dumps(receipt, indent=2) + "\n"
    if args.output:
        args.output.write_text(text)
        print("Saved " + str(args.output), flush=True)
    else:
        print(text)


if __name__ == "__main__":
    main()
