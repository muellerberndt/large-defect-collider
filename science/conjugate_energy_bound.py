"""Vacuum-referenced energy bound for the supplied colour determinant plus upper stock.

From large-defect-collider run ../reverse-engineering-reality/.venv/bin/python
-B science/conjugate_energy_bound.py. The exact energy bound covers every
orbital amplitude in the specified internal sector on the authenticated ring.
"""

from collections import Counter
from fractions import Fraction
from hashlib import sha256
from itertools import combinations, permutations
import json
from pathlib import Path
import sys

import numpy as np
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.csgraph import connected_components

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/LSS/data"
sys.path.insert(0, str(ROOT.parent / "reverse-engineering-reality"))
from model.executable_model.carrier import CELL_SEAMS
from model.experiments.joined_seam.replay import KAPPA


def geometry():
    raw = (DATA/"compact-cells.json").read_bytes()
    compact = json.loads(raw)
    recoil = json.loads((DATA/"birth-vacancy-recoil.json").read_bytes())
    digest = sha256(raw).hexdigest()
    assert recoil["release_geometry_sha256"] == digest
    assert recoil["fixture"] == 4293383343 and recoil["kappa"] == KAPPA == 8
    (case,) = [c for c in compact["cases"] if c["id"] == recoil["fixture"]]
    partner = case["partner_cell"]
    assert case["formation"]["source_offset"] == case["cells"][0]["offset"] == 1431127786
    assert case["formation"]["partner_offset"] == case["cells"][partner]["offset"] == 1431127797
    inlet = case["partner"]["gateway"]
    assert inlet == 3 and [0, case["source"]["gateway"], partner, inlet] in case["gateways"]
    assert inlet in case["cells"][partner]["mouths"]
    path = recoil["custody"]
    assert path["outside_station"] == 1431127699 and path["path"][-1] == [1431127699, 0]
    cycle = path["cycle"]
    assert sorted(cycle) == list(range(12))
    edges = {frozenset(edge) for edge in CELL_SEAMS}
    assert edges == {frozenset(edge) for edge in compact["internal"]}
    assert all(frozenset(pair) in edges for pair in zip(cycle, cycle[1:]+cycle[:1]))
    where = cycle.index(inlet)
    arrival_cycle = cycle[where:]+cycle[:where]
    assert {frozenset(pair) for pair in zip(arrival_cycle, arrival_cycle[1:]+arrival_cycle[:1])} == {
        frozenset(pair) for pair in zip(cycle, cycle[1:]+cycle[:1])}
    assert recoil["empty_chamber_comparisons"]["cycle"]["occupied"]["measured_energy"] == 16
    return {"fixture": case["id"], "geometry_sha256": digest, "source_and_partner_gateway":
            [[case["cells"][0]["offset"], case["source"]["gateway"]], [case["cells"][partner]["offset"], inlet]],
            "arrival_cell_cycle_from_inlet": arrival_cycle, "calibrated_chamber": path["path"][-1],
            "calibrated_cycle": cycle, "native_internal_seams": len(edges), "active": len(cycle),
            "calibrated_chamber_uniform_single_above_empty": 16,
            "matching": "Select the same twelve native internal edges on both stations, hold the other eighteen internal edges and exterior gateways during the energy read, and use the vacant reference on that station."}


def sign(items):
    return (-1)**sum(a>b for i, a in enumerate(items) for b in items[i+1:])


def edge_certificate(n):
    """Assemble twice H and check its action directly on the six colour words."""
    configs = [(weak, colours) for weak in range(n) for colours in combinations([i for i in range(n) if i != weak], 3)]
    index = {c: i for i, c in enumerate(configs)}
    perms = list(permutations(range(3)))
    cases, lower_grid = Counter(), Counter()
    rows, cols, entries = [], [], []
    for j, (weak, colours) in enumerate(configs):
        occupied = {weak, *colours}
        transitions, colour_pairs = 0, 0
        for left in range(n):
            right = (left+1)%n
            def swap(site):
                return right if site == left else left if site == right else site
            placed = [swap(site) for site in colours]
            target = tuple(sorted(placed))
            i = index[swap(weak), target]
            parity = sign(placed)
            for incoming in perms:
                # The signed determinant amplitude for each outgoing literal
                # colour word follows from its new site ordering after SWAP.
                outgoing = tuple(incoming[placed.index(site)] for site in target)
                assert sign(outgoing) == parity*sign(incoming)
            cc = left in colours and right in colours
            boundary = (left in occupied) != (right in occupied)
            colour_pairs += cc
            transitions += boundary
            if cc:
                assert i == j and parity == -1
            else:
                assert parity == 1  # also across the cut: two remaining colours are crossed
            cases["both_colour" if cc else "boundary" if boundary else "other"] += 1
            rows.extend((j, i))
            cols.extend((j, j))
            entries.extend((1+2*KAPPA*boundary, -parity))
        assert transitions >= 2 and transitions%2 == 0
        if transitions == 2:
            assert colour_pairs >= 1
        lower_grid[transitions, colour_pairs] += 1
    matrix = coo_matrix((entries, (rows, cols)), shape=(len(configs),)*2, dtype=np.int64).tocsr()
    matrix.eliminate_zeros()
    assert (matrix-matrix.T).nnz == 0
    # Exact PSD decomposition of twice H - 2 diag(8 b + c).
    # Every remaining exchange is 1/2 times I-S on its two-word orbit,
    # i.e. 1/2 times a squared amplitude difference. Fixed positive
    # swaps contribute zero and fixed negative swaps were counted in c.
    floors = np.asarray(matrix.sum(axis=1)).ravel()  # twice the diagonal comparison
    diagonal_residue = matrix - csr_matrix((floors, (np.arange(len(configs)),)*2), shape=matrix.shape)
    diagonal_residue.eliminate_zeros()
    off = diagonal_residue.tocoo()
    assert all(value < 0 for i, j, value in zip(off.row, off.col, off.data) if i != j)
    assert np.all(np.asarray(diagonal_residue.sum(axis=1)).ravel() == 0)
    assert min(floors) == 34 and min(KAPPA*b+c for b, c in lower_grid) == 17
    assert Counter(floors) == Counter({e: sum(q for (b, c), q in lower_grid.items() if 2*(KAPPA*b+c)==e)
                                       for e in set(floors)})
    return configs, matrix, {"configurations": len(configs), "material_words": 6*len(configs),
            "edge_configurations": dict(cases), "literal_swap_coefficients_checked": 6*n*len(configs),
            "boundary_and_adjacent_colour_counts": [[b, c, hits] for (b,c),hits in sorted(lower_grid.items())],
            "sharp_diagonal_lower_comparison": 17, "configurations_attaining_comparison": lower_grid[2,1],
            "matrix_identity": "H = diag(8 b + c) + a nonnegative weighted graph Laplacian on determinant amplitudes. b counts occupied/vacant boundaries, c counts adjacent colour pairs. This holds for complex amplitudes."}


def quotient_floor(configs, twice_h, n):
    """An outward-rounded spectral enclosure backed by exact rational row ratios."""
    relative = list(combinations(range(1,n), 3))
    at = {v:i for i,v in enumerate(relative)}
    orbits = [at[tuple(sorted((c-w)%n for c in cols))] for w,cols in configs]
    dim = len(relative)
    lift = csr_matrix((np.ones(len(configs), dtype=np.int64), (np.arange(len(configs)), orbits)),
                      shape=(len(configs), dim))
    # When a colour passes the coordinate cut in one step, the two
    # remaining colours change their ordering relative to it.
    for _, cs in configs:
        assert sign([(c+1)%n for c in cs]) == 1
    reps = [i for i,(w,_) in enumerate(configs) if w==0]
    reduced = (twice_h@lift)[reps, :]
    assert (twice_h@lift-lift@reduced).nnz == 0 and (reduced-reduced.T).nnz == 0
    assert reduced.shape == (165,165) and connected_components(twice_h, directed=False)[0] == 1
    values, vectors = np.linalg.eigh(reduced.toarray())
    candidate = vectors[:,0]*np.sign(vectors[:,0].sum())
    assert min(candidate)>0
    # Convert the floating suggestion to a strictly positive integer witness.
    # The resulting lower/upper bounds are exact, independent of eigensolver
    # error, and apply to the full irreducible off-diagonal-negative H.
    vector = np.array([int(round(float(x)*10**22)) for x in candidate], dtype=object)
    # Refine the proposed weights using positive integer shifted power steps.
    # This improves relative errors on rare configurations before evaluating
    # the exact ratios. All iteration and division below uses integer data.
    integer_rows = reduced.toarray().astype(object)
    shift = 256
    positive = shift*np.eye(dim,dtype=object)-integer_rows
    assert all(v>=0 for v in positive.flat)
    for _ in range(30):
        vector = positive@vector
    assert min(vector)>0
    advanced = integer_rows@vector
    ratios = [Fraction(int(u), 2*int(v)) for u,v in zip(advanced,vector,strict=True)]
    lo, hi = min(ratios), max(ratios)
    scale = 100_000
    outward = [lo.numerator*scale//lo.denominator, -((-hi.numerator*scale)//hi.denominator)]
    assert hi-lo < Fraction(1,100_000)
    assert outward[0] > 17*scale
    return {"zero_momentum_dimension": dim, "physical_ground_momentum": 0,
            "ground_energy_outward_lower_upper_x100000": outward,
            "numerical_ground_energy": round(float(values[0]/2), 10),
            "certificate": "For the strictly positive integer comparison vector lift(v), min_i (H v)_i/v_i and max_i (H v)_i/v_i bracket the lowest eigenvalue. The full signed determinant matrix has nonpositive off-diagonals and is connected. Its positive ground vector is translation invariant."}


def run():
    setup = geometry()
    n = len(setup["arrival_cell_cycle_from_inlet"])
    configs, twice_h, certificate = edge_certificate(n)
    floor = quotient_floor(configs, twice_h, n)
    single = np.zeros((n,n), dtype=np.int64)
    for a in range(n):
        b = (a+1)%n
        single[a,a] += 2*KAPPA+1
        single[b,b] += 2*KAPPA+1
        single[a,b] -= 1
        single[b,a] -= 1
    assert np.all(single@np.ones(n, dtype=np.int64) == 32)
    alternating = (-1)**np.arange(n)
    assert np.array_equal(single@alternating, 36*alternating)
    assert np.all(np.diag(single) == 34) and np.all(np.sum(abs(single),axis=1)-abs(np.diag(single)) == 2)
    return {"geometry": setup, "integer_edge_certificate": certificate, "spectral_check": floor,
            "reference_in_both_cells": {"empty": 0, "one_uniform_weak_lower": 16,
                "entire_one_weak_lower_band_extrema_by_row_bounds_and_exact_modes": [16,18],
                "all_positive_determinant_states_at_least": 17,
                "certified_separation_above_highest_single_stock_line_x100000":
                    floor["ground_energy_outward_lower_upper_x100000"][0]-18*100000},
            "scope": "Compared at identical vacuum, active blank-collar graph and generator on one station. Three distinct unit-load colour stocks always occupy their colour determinant, with one upper stock at a fourth distinct site. Arbitrary spatial amplitudes and all momenta are covered. A changing collar, a different internal sector or a different field can change the bound. These are finite chamber energy readings."}


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
