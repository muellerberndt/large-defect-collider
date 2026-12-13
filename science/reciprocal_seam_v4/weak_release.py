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
