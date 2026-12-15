"""How good are the standard error and the bound of the block reading? Two simulations, written apart from blocks.py.

    python3 bound_checks.py bound_checks.json          # about 10 minutes, 2 GB of memory

1. Standard error. 150 complete Level 8 spheres with their own wiring, settled by the registered rules (shares 1/7, 5/7,
   1/7, enrolment 15/16 per end, the better ranked pair first). The scatter of the power between spheres is compared with
   the standard error that blocks.py would state for the pooled spheres.
2. Coverage. 200 repetitions at the block structure of the cut: blocks of 64 to 1,048,576 homes under 47 parents, counts
   with the mean and the plateau of the cut, and a planted part A of equal contrast on every scale. The share of
   repetitions in which the bound max(A, 0) + 2 standard errors lies below the planted part is the failure rate.
"""
from hashlib import sha256
import json, math, sys
from pathlib import Path
import numpy as np


def sphere(level):
    """Neighbours and reverse slots of the 20 * 4^level triangles of a subdivided icosahedron."""
    g = (1 + 5 ** .5) / 2
    V = np.array([(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)], float)
    near = lambda a, b: abs(np.linalg.norm(V[a] - V[b]) - 2) < 1e-9
    faces = np.array([(i, j, k) for i in range(12) for j in range(i + 1, 12) for k in range(j + 1, 12) if near(i, j) and near(j, k) and near(i, k)], np.int64)
    assert len(faces) == 20
    points = 12
    for _ in range(level):
        a, b, c = faces.T; n = len(faces)
        e = np.concatenate([np.stack(x, 1) for x in ((a, b), (b, c), (c, a))])
        edges, inverse = np.unique(e.min(1) * (points + 1) + e.max(1), return_inverse=True)
        m = points + inverse; points += len(edges); ab, bc, ca = m[:n], m[n:2 * n], m[2 * n:]
        faces = np.stack([np.stack(x, 1) for x in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))], 1).reshape(-1, 3)
    n = len(faces); e = np.stack([faces, np.roll(faces, -1, 1)], 2).reshape(-1, 2)
    key = e.min(1) * (points + 1) + e.max(1); o = np.argsort(key, kind='stable'); assert (key[o[::2]] == key[o[1::2]]).all()
    far = np.empty(3 * n, np.int64); far[o[::2]], far[o[1::2]] = o[1::2], o[::2]
    return (far // 3).reshape(n, 3), (far % 3).reshape(n, 3)


def formed(neighbour, reverse, rng):
    n = len(neighbour); u = rng.random(n); load = np.where(u < 1 / 7, 0, np.where(u < 6 / 7, 1, 2))
    enrolled, rank = rng.random((n, 3)) < 15 / 16, rng.random(n)
    h, g, s = np.repeat(np.arange(n), 3), neighbour.ravel(), np.tile(np.arange(3), n)
    ok = (h < g) & enrolled.ravel() & enrolled[g, reverse.ravel()] & (load[h] + load[g] == 2) & (load[h] != 1)
    h, g = h[ok], g[ok]; used = np.zeros(n, bool)
    for i in np.lexsort((-np.minimum(rank[h], rank[g]), -np.maximum(rank[h], rank[g]))).tolist():
        if not used[h[i]] and not used[g[i]]: used[h[i]] = used[g[i]] = True
    return used.astype(np.int64)


def powers(v, scales):
    """Per scale: number of parents, total count, and 4 sum c^2 - (sum c)^2 of the four children of every parent."""
    for k in range(scales):
        c = v.reshape(-1, 4); s = c.sum(1); yield k, len(c), int(s.sum()), (4 * (c * c).sum(1) - s * s).astype(float); v = s


def standard_error(level=8, spheres=150, seed=99):
    wiring, rng = sphere(level), np.random.default_rng(seed); rows = [list(powers(formed(*wiring, rng), level)) for _ in range(spheres)]
    out = []
    for k in range(1, level):
        q = np.concatenate([r[k][3] for r in rows]); mean = sum(r[k][2] for r in rows) / (4 * len(q))
        stated = q.std(ddof=1) / math.sqrt(len(q)) / 12 / mean
        each = np.array([r[k][3].mean() / 12 / (r[k][2] / (4 * r[k][1])) for r in rows])
        out.append({'k': k, 'power': float(q.mean() / 12 / mean), 'stated': stated, 'between spheres': float(each.std(ddof=1) / math.sqrt(spheres))})
        out[-1]['stated over actual'] = out[-1]['stated'] / out[-1]['between spheres']
    return {'level': level, 'spheres': spheres, 'seed': seed, 'scales': out}


def coverage(planted, repetitions=200, parents=47, seed=1):
    rng = np.random.default_rng(seed); l1, l2 = 1.96, 1.56                   # 2 Poisson(l1) + Poisson(l2): mean 5.48 and variance over mean 1.716, as in the cut
    fits = []
    for _ in range(repetitions):
        c = np.zeros(parents)
        for _ in range(8): c = np.repeat(c, 4) + rng.normal(0, math.sqrt(.75 * planted), 4 * len(c))
        v = 2 * rng.poisson(l1 * (1 + c)) + rng.poisson(l2 * (1 + c)); rows = []
        for k, n, s, q in powers(v, 8):
            mean = s / (4 * n); rows.append((k + 3, q.mean() / 12 / mean, q.std(ddof=1) / math.sqrt(n) / 12 / mean, mean))
        k, y, e, m = np.array(rows).T; X = np.stack([np.ones(8), -2.0 ** -k, m], 1) / e[:, None]
        fits.append((np.linalg.lstsq(X, y / e, rcond=None)[0][2], math.sqrt(np.linalg.inv(X.T @ X)[2, 2])))
    a, e = np.array(fits).T
    return {'planted part': planted, 'repetitions': repetitions, 'seed': seed, 'mean fitted part': float(a.mean()), 'scatter over stated error': float(a.std(ddof=1) / e.mean()),
            'bound below the planted part': float((np.maximum(a, 0) + 2 * e < planted).mean()), 'stated errors needed for 97.7 % coverage': float(np.quantile((planted - a) / e, .977))}


if __name__ == '__main__':
    result = {'script_sha256': sha256(Path(__file__).read_bytes()).hexdigest(), 'standard_error': standard_error(), 'coverage': [coverage(a) for a in (0.0, 5.8e-6, 2e-5)]}
    Path(sys.argv[1]).write_text(json.dumps(result, indent=1) + '\n', encoding='utf-8'); print(json.dumps(result, indent=1))
