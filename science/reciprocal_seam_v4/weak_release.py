"""Compare the outer two receivers of two repairs sharing a quiet bridge."""

from itertools import combinations
import math

import numpy as np
from scipy.linalg import expm

from compact import require

# H A C D, with path edges oriented left to right.
EDGES = [(0, 1), (1, 2), (2, 3)]


def indicator(word):
    return np.array([word[0] == 5, word[3] == 5, word[0] == word[3] == 5], float)


def release(pattern):
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    dl, dr, qa, qc, left, right = pattern
    word = tuple(5 if x == -1 else 4 for x in (-1 - qa, qa, qc, -1 - qc))
    flux = (-3 * dl, 0, 3 * dr)
    # If a tip had already become a single, that end preceded the bridge.
    order = (
        [i for i, first in ((0, left), (2, right)) if first]
        + [1]
        + [i for i, first in ((0, left), (2, right)) if not first]
    )
    trial = Sector(
        [EDGES[i] for i in order], dict(enumerate(word)), [flux[i] for i in order]
    )
    layers = [[order[k] for k in group] for group in trial.layers]
    expected = (
        ([[0, 2], [1]] if left else [[1], [0, 2]])
        if left == right
        else [[0], [1], [2]] if left else [[2], [1], [0]]
    )
    require(layers == expected, "load-derived contact order")
    # Separate construction on the six placements of the two lower charges.
    words = [
        tuple(5 if i in occ else 4 for i in range(4))
        for occ in combinations(range(4), 2)
    ]
    q = lambda x: -3 * (np.array(x) == 5).astype(int)
    costs = []
    for x in words:
        f = flux + np.cumsum(q(x) - q(word))[:3]
        costs.append(float(f @ f) / 108)

    def step(active):
        h = np.diag(costs)
        for edge in active:
            for j, x in enumerate(words):
                y = list(x)
                y[edge], y[edge + 1] = y[edge + 1], y[edge]
                h[j, j] += math.pi / 4
                h[j, words.index(tuple(y))] -= math.pi / 4
        return expm(-1j * h)

    full = [step(layer) for layer in layers]
    parked = [step([i for i in layer if i != 1]) for layer in layers]
    native = np.stack([indicator(x) for x in trial.words])
    flags = np.stack([indicator(x) for x in words])
    psi = blank = np.eye(6, dtype=complex)[:, words.index(word)]
    marked = abs(psi) ** 2
    rows = []

    def connected(p):
        return p[2] - p[0] * p[1]

    for n in range(1, 13):
        k = (n - 1) % len(layers)
        psi = full[k] @ psi
        blank = parked[k] @ blank
        marked = abs(full[k]) ** 2 @ marked
        direct = abs(psi) ** 2
        alt = abs(trial.evolve(n)) ** 2
        observed = alt @ native
        require(
            np.max(abs(direct[[words.index(x) for x in trial.words]] - alt)) < 1e-11,
            "kernel comparison",
        )
        zero = connected((abs(blank) ** 2) @ flags)
        require(abs(zero) < 1e-11, "unlinked control")
        rows.append([*observed, connected(observed), zero, connected(marked @ flags)])
    return dict(layers=layers, observations=np.round(rows, 12).tolist())


def openings(pattern):
    """X–H–A–C–D–Y, with X and Y vacant. Only terminal occupancy is read."""
    from itertools import permutations
    from scipy.sparse import csr_matrix
    from scipy.sparse.linalg import expm_multiply
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    dl, dr, qa, qc, left, right = pattern
    start = (0, *(5 if x == -1 else 4 for x in (-1 - qa, qa, qc, -1 - qc)), 0)
    flux = (0, -3 * dl, 0, 3 * dr, 0)
    # Both end visits come after the adjacent strict service. Their other
    # endpoint is free so the layer construction will schedule them immediately.
    order = (
        [i for i, first in ((1, left), (3, right)) if first]
        + [2]
        + [i for i, first in ((1, left), (3, right)) if not first]
        + [0, 4]
    )
    sector = Sector(
        [(i, i + 1) for i in order], dict(enumerate(start)), [flux[i] for i in order]
    )
    layers = [[order[k] for k in group] for group in sector.layers]
    # Independent matrix in lexicographic order. Determine every field by a
    # prefix of the charge differences, and rederive the two-site permutations.
    words = sorted(set(permutations(start)))
    ix = {w: i for i, w in enumerate(words)}
    require(len(sector.words) == len(words) == 90, "six-home support")
    q = lambda w: -3 * (np.array(w) == 5).astype(int)
    f = flux + np.cumsum(q(words) - q(start), axis=1)[:, :5]
    cost = np.sum(f**2, axis=1) / 108

    def step(active):
        h = np.diag(cost)
        for edge in active:
            for j, w in enumerate(words):
                z = list(w)
                z[edge], z[edge + 1] = z[edge + 1], z[edge]
                h[j, j] += math.pi / 4
                h[j, ix[tuple(z)]] -= math.pi / 4
        return csr_matrix(-1j * h)

    def masks(w):
        occupied = tuple(i for i, t in enumerate(w) if t)
        return (
            occupied == (1, 2, 3, 4),
            occupied in ((0, 1, 2, 3), (2, 3, 4, 5)),
            bool(w[0] and w[-1]),
        )

    flags = np.array([masks(w) for w in words], float)
    native = [expm(-1j * sector._generator(active)) for active in sector.layers]
    arms = [
        [step(set(layer) - omit) for layer in layers] for omit in [set(), {0, 4}, {2}]
    ]
    v = sector.launch()
    copies = [np.eye(90, dtype=complex)[:, ix[start]] for arm in arms]
    perm = [ix[w] for w in sector.words]
    marks = abs(v) ** 2
    mix = [abs(u) ** 2 for u in native]
    readings = []
    for n in range(12):
        k = n % len(layers)
        v = native[k] @ v
        marks = mix[k] @ marks
        marked = marks @ flags[perm]
        copies = [expm_multiply(arm[k], c) for arm, c in zip(arms, copies)]
        require(
            np.max(abs(copies[0][perm] - v)) < 1e-11, "independent six-home release"
        )
        if n == 8:
            require(np.max(abs(sector.evolve(9) - v)) < 1e-11, "matching order")
        (home, shift, ends), closed, apart = [(abs(c) ** 2) @ flags for c in copies]
        require(abs(apart[1]) < 1e-11, "shift without transfer")
        require(abs(closed[0] - 1) < 1e-11, "parked outlets")
        readings.append(
            [
                home,
                shift,
                1 - home - shift,
                ends,
                closed[0],
                1 - sum(apart[:2]),
                apart[2],
                marked[1],
                1 - sum(marked[:2]),
            ]
        )
    return dict(layers=layers, observations=np.round(readings, 12).tolist())
