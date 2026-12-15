"""How do the strict repairs of the Level 202 cut scatter over blocks of growing size? The method is BLOCKS_METHOD.md.

    python3 blocks.py archive   <level202-r13952 directory> <archive.json> [rows of a trial]
    python3 blocks.py reference <reference.json> [seeds] [level]
    python3 blocks.py read      <archive.json> <reference.json> <blocks.json>

`archive` streams the prepared load and the formed code of every row with the keys and the reporting mask, hashes every
byte against the manifest and keeps exact integer sums per scale. `reference` settles fresh complete spheres by the
registered rules. `read` applies the criteria. Needs NumPy; `read` needs the standard library only.
"""
import hashlib, json, math, sys, time
from pathlib import Path

MANIFEST = 'da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07'
OWNERS = 296040529
FIELDS = ('formed', 'nonsingle')


# Exact sums per scale k: complete parents of 4^(k+1) homes, the counts of their four children, and for each parent
# q = 4 * sum N_i^2 - (sum N_i)^2 = 4 * sum (N_i - mean)^2. Stored: parents, sum N, sum q, sum q^2.
def blank():
    return {f: {} for f in FIELDS}


def add(acc, field, k, children):
    import numpy as np
    if not len(children): return
    c = children.astype(np.int64); s = c.sum(1); q = 4 * (c * c).sum(1) - s * s
    t = acc[field].setdefault(k, [0, 0, 0, 0])
    t[0] += len(c); t[1] += int(s.sum()); t[2] += int(q.sum()); t[3] += sum(int(x) for x in np.add.reduceat(q * q, np.arange(0, len(q), 1 << 16)))


def archive(root, out, rows=OWNERS):
    import numpy as np
    root, t0 = Path(root), time.time()
    raw = (root / 'manifest.json').read_bytes()
    assert hashlib.sha256(raw).hexdigest() == MANIFEST, 'another archive'
    listed, digests = json.loads(raw)['files'], {}

    def reader(name, width):
        f, digests[name] = open(root / 'material' / name, 'rb', buffering=0), hashlib.sha256()
        def take(n):
            buf = bytearray(n * width); view, at = memoryview(buf), 0
            while at < len(buf):
                got = f.readinto(view[at:at + (16 << 20)]); assert got, name + ' short'; at += got
            digests[name].update(buf); return buf
        return take

    row, key, mask = reader('rows.u8', 48), reader('keys.u64', 8), reader('core-mask.u8', 1)
    acc, total = blank(), {'reporting': 0, 'formed': 0, 'nonsingle': 0}
    # scales 0 to 4 inside a chunk cut at a multiple of 4^5 homes, larger scales from sums over 4^5 homes
    big = {name: np.zeros(1 << 22, np.int32) for name in ('reporting',) + FIELDS}
    carry = None
    for start in range(0, rows, 1 << 22):
        n = min(1 << 22, rows - start)
        R = np.frombuffer(row(n), 'u1').reshape(n, 48)
        K = np.frombuffer(key(n), '<u8').astype(np.int64); C = np.frombuffer(mask(n), 'u1') == 1
        F = C & (R[:, 2] == 2); Z = C & (R[:, 0] != 1)
        total['reporting'] += int(C.sum()); total['formed'] += int(F.sum()); total['nonsingle'] += int(Z.sum())
        if carry: K, C, F, Z = (np.concatenate([a, b]) for a, b in zip(carry, (K, C, F, Z)))
        assert (np.diff(K) > 0).all() and K[-1] < 1 << 32
        cut = len(K) if start + n == rows else int(np.searchsorted(K, K[-1] >> 10 << 10))
        carry = tuple(a[cut:] for a in (K, C, F, Z)); K, C, F, Z = K[:cut], C[:cut], F[:cut], Z[:cut]
        idx, have = K, C.astype(np.int64); val = {'formed': F.astype(np.int64), 'nonsingle': Z.astype(np.int64)}
        for k in range(0, 5):
            # idx are the blocks of 4^k homes of this chunk with `have` reporting homes each; group them by parent
            up = idx >> 2; at = np.flatnonzero(np.r_[True, up[1:] != up[:-1]])
            whole = np.add.reduceat(have, at) == 4 ** (k + 1)
            for f in FIELDS:
                first = at[whole]
                add(acc, f, k, np.stack([val[f][first + i] for i in range(4)], 1) if len(first) else np.zeros((0, 4)))
                val[f] = np.add.reduceat(val[f], at)
            have = np.add.reduceat(have, at); idx = up[at]
        np.add.at(big['reporting'], idx, have.astype(np.int32))
        for f in FIELDS: np.add.at(big[f], idx, val[f].astype(np.int32))
        if (start >> 22) % 8 == 0: print('%6.1f s' % (time.time() - t0), start + n, flush=True)
    have, val = big['reporting'].astype(np.int64), {f: big[f].astype(np.int64) for f in FIELDS}
    for k in range(5, 16):
        h = have.reshape(-1, 4).sum(1); whole = h == 4 ** (k + 1)
        for f in FIELDS:
            add(acc, f, k, val[f].reshape(-1, 4)[whole]); val[f] = val[f].reshape(-1, 4).sum(1)
        have = h
    assert int(have.sum()) == total['reporting'] and all(int(val[f].sum()) == total[f] for f in FIELDS)
    if rows == OWNERS:
        for name, d in digests.items(): assert d.hexdigest() == listed['level202-r13952/material/' + name]['sha256'], name
    Path(out).write_text(json.dumps({'schema': 'ldc.v4-blocks-archive.v1', 'run': 'level202-r13952', 'manifest_sha256': MANIFEST, 'rows': rows,
        'files_hashed': sorted(digests) if rows == OWNERS else [], 'totals': total, 'columns': ['parents', 'sum N', 'sum q', 'sum q^2'],
        'sums': {f: {str(k): v for k, v in sorted(acc[f].items())} for f in FIELDS}}, indent=1) + '\n')
    print(total, '%.1f s' % (time.time() - t0))


# The registered settlement on one complete sphere: loads 0, 1, 2 with shares 1/7, 5/7, 1/7, each end enrols a link with
# probability 15/16, and the strict write takes mutually enrolled pairs of a double and a vacancy in falling order of
# the larger and then the smaller of their two ballots.
def sphere(level):
    import numpy as np
    faces = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
                      (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)], np.int64)
    nv = 12
    for _ in range(level):
        a, b, c = faces.T
        e = np.stack([np.stack([a, b], 1), np.stack([b, c], 1), np.stack([c, a], 1)], 1).reshape(-1, 2)
        _, inv = np.unique(e.min(1) * nv + e.max(1), return_inverse=True)
        m = (nv + inv).reshape(-1, 3); ab, bc, ca = m.T; nv += int(inv.max()) + 1
        faces = np.stack([np.stack([a, ab, ca], 1), np.stack([b, bc, ab], 1), np.stack([c, ca, bc], 1), m], 1).reshape(-1, 3)
    n = len(faces); e = np.stack([faces, np.roll(faces, -1, 1)], 2).reshape(-1, 2)
    order = np.argsort(e.min(1) * nv + e.max(1), kind='stable'); h1, h2 = order[0::2], order[1::2]
    nbr, rev = np.empty(3 * n, np.int64), np.empty(3 * n, np.int64)
    nbr[h1], nbr[h2], rev[h1], rev[h2] = h2 // 3, h1 // 3, h2 % 3, h1 % 3
    return nbr.reshape(n, 3), rev.reshape(n, 3)


def settle(nbr, rev, seed):
    import numpy as np
    rng, n = np.random.default_rng(seed), len(nbr)
    load = np.array([0, 1, 1, 1, 1, 1, 2])[rng.integers(0, 7, n)]
    enrol = rng.random((n, 3)) < 15 / 16
    ballot = rng.permutation(n)
    f, s = np.nonzero((np.arange(n)[:, None] < nbr) & enrol & enrol[nbr, rev] & (load[:, None] + load[nbr] == 2) & (load[nbr] != 1))
    g = nbr[f, s]
    order = np.lexsort((-np.minimum(ballot[f], ballot[g]), -np.maximum(ballot[f], ballot[g])))
    formed = bytearray(n)
    for a, b in zip(f[order].tolist(), g[order].tolist()):
        if not formed[a] and not formed[b]: formed[a] = formed[b] = 1
    return np.frombuffer(formed, 'u1').astype(np.int64), (load != 1).astype(np.int64)


def reference(out, seeds=120, level=8):
    nbr, rev = sphere(level); acc, first = blank(), 2026121500
    totals = {'homes': len(nbr) * seeds, 'formed': 0, 'nonsingle': 0}
    for seed in range(first, first + seeds):
        for f, v in zip(FIELDS, settle(nbr, rev, seed)):
            totals[f] += int(v.sum())
            for k in range(level):
                add(acc, f, k, v.reshape(-1, 4)); v = v.reshape(-1, 4).sum(1)
    Path(out).write_text(json.dumps({'schema': 'ldc.v4-blocks-reference.v1', 'level': level, 'first_seed': first, 'seeds': seeds, 'totals': totals,
        'columns': ['parents', 'sum N', 'sum q', 'sum q^2'], 'sums': {f: {str(k): v for k, v in sorted(acc[f].items())} for f in FIELDS}}, indent=1) + '\n')
    print(totals)


def power(row):
    """P_k and its standard error from the exact sums of one scale."""
    parents, n, q, q2 = row
    mean, scatter = q / parents, math.sqrt(max(q2 / parents - (q / parents) ** 2, 0) / (parents - 1))
    unit = 12 * n / (4 * parents)                       # q = 4 SS, SS has 3 degrees of freedom, mean count per child
    return mean / unit, scatter / unit, n / (4 * parents)


def tail(chi2, dof):
    """Upper tail of the chi-square distribution."""
    a, x = dof / 2, chi2 / 2
    if x <= 0: return 1.0
    if x < a + 1:
        term = total = 1 / a; i = a
        while term > total * 1e-16: i += 1; term *= x / i; total += term
        return 1 - total * math.exp(-x + a * math.log(x) - math.lgamma(a))
    b = x + 1 - a; c = 1e300; d = 1 / b; h = d
    for i in range(1, 10000):
        an = -i * (i - a); b += 2; d = 1 / (an * d + b); c = b + an / c; h *= c * d
        if abs(c * d - 1) < 1e-15: break
    return h * math.exp(-x + a * math.log(x) - math.lgamma(a))


def fit(points, columns):
    """Weighted least squares; returns values, standard errors, chi-square."""
    m = len(columns); A = [[0.0] * (2 * m) for _ in range(m)]; rhs = [0.0] * m
    for k, y, s, mean in points:
        v = [c(k, mean) for c in columns]
        for i in range(m):
            rhs[i] += v[i] * y / s ** 2
            for j in range(m): A[i][j] += v[i] * v[j] / s ** 2
    scale = [math.sqrt(A[i][i]) for i in range(m)]
    M = [[A[i][j] / scale[i] / scale[j] for j in range(m)] + [float(i == j) for j in range(m)] for i in range(m)]
    for i in range(m):
        p = max(range(i, m), key=lambda r: abs(M[r][i])); M[i], M[p] = M[p], M[i]
        d = M[i][i]; M[i] = [x / d for x in M[i]]
        for r in range(m):
            if r != i: f = M[r][i]; M[r] = [x - f * y for x, y in zip(M[r], M[i])]
    inv = [[M[i][m + j] / scale[i] / scale[j] for j in range(m)] for i in range(m)]
    val = [sum(inv[i][j] * rhs[j] for j in range(m)) for i in range(m)]
    chi2 = sum(((y - sum(v * c(k, mean) for v, c in zip(val, columns))) / s) ** 2 for k, y, s, mean in points)
    return val, [math.sqrt(inv[i][i]) for i in range(m)], chi2


def read(source, ref, out):
    a, r = json.loads(Path(source).read_text()), json.loads(Path(ref).read_text())
    assert a['rows'] == OWNERS and a['manifest_sha256'] == MANIFEST, 'trial run'
    last = max(int(k) for k, v in a['sums']['formed'].items() if v[0] >= 10)
    table = {}
    for f in FIELDS:
        table[f] = []
        for k in range(1, last + 1):
            p, s, m = power(a['sums'][f][str(k)])
            table[f].append({'k': k, 'homes': 4 ** k, 'parents': a['sums'][f][str(k)][0], 'mean_count': m, 'power': p, 'standard_error': s})
    pts = {f: [(t['k'], t['power'], t['standard_error'], t['mean_count']) for t in table[f]] for f in FIELDS}
    b1 = sum(((y - 5 / 7) / s) ** 2 for _, y, s, _ in pts['nonsingle'])
    b2, rows = 0.0, []
    for k, y, s, _ in pts['formed'][:6]:
        p, e, _m = power(r['sums']['formed'][str(k)]); z = (y - p) / math.hypot(s, e); b2 += z * z
        rows.append({'k': k, 'archive': y, 'reference': p, 'reference_standard_error': e, 'z': z})
    use = [p for p in pts['formed'] if p[0] >= 3]
    one, edge, flat = (lambda k, m: 1.0), (lambda k, m: -2.0 ** -k), (lambda k, m: m)
    v3, e3, c3 = fit(use, [one, edge]); v4, e4, c4 = fit(use, [one, edge, flat])
    bound = max(v4[2], 0) + 2 * e4[2]
    result = {
        'B1_control': {'prediction': '5/7', 'chi_square': b1, 'dof': last, 'p_value': tail(b1, last), 'holds': tail(b1, last) > 1e-3},
        'B2_rules': {'scales': rows, 'chi_square': b2, 'dof': 6, 'p_value': tail(b2, 6), 'holds': tail(b2, 6) > 1e-3},
        'B3_finite_range': {'plateau': v3[0], 'plateau_standard_error': e3[0], 'edge': v3[1], 'edge_standard_error': e3[1], 'chi_square': c3, 'dof': len(use) - 2,
                            'p_value': tail(c3, len(use) - 2), 'holds': tail(c3, len(use) - 2) > 1e-3},
        'B4_scale_invariant_part': {'variance_per_scale': v4[2], 'standard_error': e4[2], 'sigmas': v4[2] / e4[2], 'resolved': abs(v4[2]) > 3 * e4[2],
                                    'bound_on_the_variance': bound, 'bound_on_the_contrast': math.sqrt(bound), 'chi_square': c4, 'dof': len(use) - 3}}
    Path(out).write_text(json.dumps({'schema': 'ldc.v4-blocks.v1', 'run': 'level202-r13952', 'manifest_sha256': MANIFEST,
        'method_sha256': hashlib.sha256(Path(__file__).with_name('BLOCKS_METHOD.md').read_bytes()).hexdigest(),
        'largest_scale': last, 'table': table, 'result': result, 'archive': a, 'reference': r}, indent=1) + '\n')
    for f in FIELDS:
        for t in table[f]: print('%-9s k %2d  homes %9d  parents %9d  mean %12.3f  power %.5f ± %.5f' % (f, t['k'], t['homes'], t['parents'], t['mean_count'], t['power'], t['standard_error']))
    for name, v in result.items(): print(name, {k: x for k, x in v.items() if k != 'scales'})
    for x in rows: print('B2', x)


if __name__ == '__main__':
    what, rest = sys.argv[1], sys.argv[2:]
    if what == 'archive': archive(rest[0], rest[1], int(rest[2]) if len(rest) > 2 else OWNERS)
    elif what == 'reference': reference(rest[0], *(int(x) for x in rest[1:]))
    elif what == 'read': read(*rest)
    else: raise SystemExit(__doc__)
