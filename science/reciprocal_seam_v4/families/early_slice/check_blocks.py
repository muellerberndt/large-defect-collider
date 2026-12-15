"""Independent check of blocks.json. Shares no code with blocks.py.

    python3 check_blocks.py [level202-r13952 directory]

1 Recomputes every power, error, chi-square and fit from the stored exact sums. 2 Compares the totals with the two
published counts of the cut. 3 Settles the first reference spheres again by a second algorithm, in rounds of locally
highest pairs. 4 Shows that the comparison can fail: another enrolment, and a planted pattern with equal contrast on
every scale. 5 With the archive at hand, recounts the first 4,194,304 rows block by block. Needs NumPy.
"""
import hashlib, json, math, sys
from fractions import Fraction
from pathlib import Path
import numpy as np

HERE, failed, done = Path(__file__).parent, [], 0
DATA = HERE.parents[3] / 'docs/LSS/data/reciprocal_seam_v4'
B = json.loads((HERE / 'blocks.json').read_text())


def say(ok, text):
    global done
    done += 1
    if not ok: failed.append(text)
    print('ok  ' if ok else 'FAIL', text)


def close(a, b, tol=1e-9): return abs(a - b) <= tol * max(1, abs(a), abs(b))


def q(chi2, dof):
    """Upper tail of chi-square by integrating the density on a fine grid."""
    top = max(400.0, 4 * chi2); x = np.linspace(math.sqrt(chi2), math.sqrt(top), 400001)       # t = sqrt(x) removes the pole at 0
    y = 2 * x ** (dof - 1) * np.exp(-x * x / 2 - (dof / 2) * math.log(2) - math.lgamma(dof / 2))
    return float(np.trapezoid(y, x))


def power(row):
    parents, n, s, s2 = (int(x) for x in row)
    p = Fraction(s, 12) / Fraction(n, 4)                                  # (sum q / 4 / 3 parents) / (n / 4 parents)
    var = (Fraction(s2, parents) - Fraction(s, parents) ** 2) / (parents - 1)
    return float(p), math.sqrt(var) / 12 / float(Fraction(n, 4 * parents)), float(Fraction(n, 4 * parents))


def solve(points, f):
    X = np.array([[g(k, m) for g in f] for k, _, _, m in points], float); s = np.array([p[2] for p in points]); y = np.array([p[1] for p in points])
    c = np.abs(X / s[:, None]).max(0); A = X / s[:, None] / c
    v, *_ = np.linalg.lstsq(A, y / s, rcond=None); cov = np.linalg.inv(A.T @ A)
    return v / c, np.sqrt(np.diag(cov)) / c, float(((y / s - A @ v) ** 2).sum())


# 1 · the stored sums
R, sums = B['result'], B['archive']['sums']
say(hashlib.sha256((HERE / 'BLOCKS_METHOD.md').read_bytes()).hexdigest() == B['method_sha256'] == (HERE / 'BLOCKS_METHOD.sha256').read_text().split()[0], 'the method file is unchanged since its digest was recorded')
last = max(int(k) for k, v in sums['formed'].items() if v[0] >= 10)
say(last == B['largest_scale'] == 10, 'largest scale with at least ten complete parents: %d' % last)
P = {f: [(k, *power(sums[f][str(k)])) for k in range(1, last + 1)] for f in sums}
for f in P:
    say(all(close(t['power'], p[1]) and close(t['standard_error'], p[2], 1e-7) and close(t['mean_count'], p[3]) for t, p in zip(B['table'][f], P[f])), 'powers and errors of ' + f)
c1 = sum(((p - 5 / 7) / s) ** 2 for _, p, s, _ in P['nonsingle'])
say(close(c1, R['B1_control']['chi_square'], 1e-6) and abs(q(c1, last) - R['B1_control']['p_value']) < 1e-6 and q(c1, last) > 1e-3, 'B1: chi-square %.2f, %d d.o.f., p %.3f' % (c1, last, q(c1, last)))
ref = [power(B['reference']['sums']['formed'][str(k)]) for k in range(1, 7)]
c2 = sum((p[1] - r[0]) ** 2 / (p[2] ** 2 + r[1] ** 2) for p, r in zip(P['formed'], ref))
say(close(c2, R['B2_rules']['chi_square'], 1e-6) and abs(q(c2, 6) - R['B2_rules']['p_value']) < 1e-6 and q(c2, 6) > 1e-3, 'B2: chi-square %.2f, 6 d.o.f., p %.2f' % (c2, q(c2, 6)))
one, edge, flat = (lambda k, m: 1), (lambda k, m: -2.0 ** -k), (lambda k, m: m)
use = P['formed'][2:]
v, e, c3 = solve(use, [one, edge]); w = R['B3_finite_range']
say(close(v[0], w['plateau'], 1e-6) and close(e[0], w['plateau_standard_error'], 1e-6) and close(c3, w['chi_square'], 1e-5) and abs(q(c3, 6) - w['p_value']) < 1e-5 and q(c3, 6) > 1e-3,
    'B3: plateau %.4f ± %.4f, chi-square %.2f, 6 d.o.f., p %.2f' % (v[0], e[0], c3, q(c3, 6)))
v, e, _ = solve(use, [one, edge, flat]); w = R['B4_scale_invariant_part']
say(close(v[2] * 1e6, w['variance_per_scale'] * 1e6, 1e-4) and close(e[2] * 1e6, w['standard_error'] * 1e6, 1e-4) and abs(v[2]) < 3 * e[2] and not w['resolved'],
    'B4: %.2f ± %.2f in 10^-6, not resolved, contrast bound %.4f' % (v[2] * 1e6, e[2] * 1e6, math.sqrt(max(v[2], 0) + 2 * e[2])))
say(close(w['bound_on_the_contrast'], math.sqrt(max(v[2], 0) + 2 * e[2]), 1e-5), 'the bound follows from the fit')

# 2 · totals against the census, the information table and the second count
info = json.loads((DATA / 'information.json').read_text()); cen = json.loads((DATA / 'census.json').read_text()); rec = json.loads((HERE.parents[1] / 'recount/full_recount.json').read_text())
tot = B['archive']['totals']; loads = next(r for r in info['rows'] if r['id'] == 'reporting')['counts']
say(tot['reporting'] == cen['reporting'] and tot['formed'] == rec['formed_owners'], 'reporting homes %d and formed homes %d equal the published counts' % (tot['reporting'], tot['formed']))
say(tot['nonsingle'] == loads[0] + loads[2] and sum(loads) == tot['reporting'], 'prepared vacancies and doubles %d equal the information table' % tot['nonsingle'])
share = tot['formed'] / tot['reporting']; small = B['reference']['totals']; s0 = small['formed'] / small['homes']
say(abs(share - s0) < 5 * math.sqrt(1.72 * share / small['homes']), 'share of formed homes: archive %.6f, reference %.6f' % (share, s0))


# 3 · the settlement in rounds
def sphere(level):
    """Neighbours by the recursion of the native addresses: home h of level L + 1 is child h % 4 of home h // 4, child 3 is the middle one."""
    ico = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    at = {}
    for f, t in enumerate(ico):
        for s in range(3): at.setdefault(frozenset((t[s], t[(s + 1) % 3])), []).append((f, s))
    nbr, rev = np.zeros((20, 3), np.int64), np.zeros((20, 3), np.int64)
    for (f, s), (g, u) in at.values(): nbr[f, s], rev[f, s], nbr[g, u], rev[g, u] = g, u, f, s
    for _ in range(level):
        n = len(nbr); h = np.arange(n); N, V = np.zeros((4 * n, 3), np.int64), np.zeros((4 * n, 3), np.int64)
        for c in range(3):
            N[4 * h + c, 0], V[4 * h + c, 0] = 4 * nbr[:, c] + (rev[:, c] + 1) % 3, 2
            N[4 * h + c, 2], V[4 * h + c, 2] = 4 * nbr[:, (c + 2) % 3] + rev[:, (c + 2) % 3], 0
            N[4 * h + c, 1], V[4 * h + c, 1] = 4 * h + 3, (c + 2) % 3
            N[4 * h + 3, c], V[4 * h + 3, c] = 4 * h + (c + 1) % 3, 1
        nbr, rev = N, V
    assert (nbr[nbr, rev] == np.arange(len(nbr))[:, None]).all()
    return nbr, rev


def rounds(nbr, rev, seed, enrolment=15 / 16):
    rng, n = np.random.default_rng(seed), len(nbr)
    load = np.array([0, 1, 1, 1, 1, 1, 2])[rng.integers(0, 7, n)]
    enrol = rng.random((n, 3)) < enrolment
    ballot = rng.permutation(n)
    a = np.repeat(np.arange(n), 3); b = nbr.ravel()
    keep = (a < b) & enrol.ravel() & enrol[b, rev.ravel()] & (load[a] + load[b] == 2) & (load[a] != 1)
    a, b = a[keep], b[keep]
    rank = np.maximum(ballot[a], ballot[b]) * n + np.minimum(ballot[a], ballot[b])
    formed = np.zeros(n, bool)
    while len(a):
        best = np.full(n, -1); np.maximum.at(best, a, rank); np.maximum.at(best, b, rank)
        win = (best[a] == rank) & (best[b] == rank)
        formed[a[win]] = formed[b[win]] = True
        open_ = ~formed[a] & ~formed[b]; a, b, rank = a[open_], b[open_], rank[open_]
    return formed.astype(np.int64)


def table(fields, level):
    out = {}
    for v in fields:
        for k in range(level):
            c = v.reshape(-1, 4); s = c.sum(1); z = 4 * (c * c).sum(1) - s * s
            t = out.setdefault(k, [0, 0, 0, 0]); t[0] += len(c); t[1] += int(s.sum()); t[2] += int(z.sum()); t[3] += int((z * z).sum()); v = s
    return out


nbr, rev = sphere(8); seeds = range(B['reference']['first_seed'], B['reference']['first_seed'] + B['reference']['seeds'])
own = table((rounds(nbr, rev, s) for s in seeds), 8)
say(all(own[k] == B['reference']['sums']['formed'][str(k)] for k in range(8)), 'all %d reference spheres settle to the same sums in rounds, with the wiring built by the address recursion' % len(seeds))

# 4 · the comparison can fail
alt = table((rounds(nbr, rev, 7000 + s, 3 / 4) for s in range(30)), 8); alt = [power(alt[k]) for k in range(1, 7)]
ca = sum((p[1] - r[0]) ** 2 / (p[2] ** 2 + r[1] ** 2) for p, r in zip(P['formed'], alt))
say(q(ca, 6) < 1e-3, 'control: spheres with enrolment 3/4 in place of 15/16 fail B2, chi-square %.0f' % ca)


def planted(variance, seed):
    """Counts of blocks of 4^3 homes under 47 parents of 4^11, white scatter plus the same contrast on every scale."""
    rng = np.random.default_rng(seed); contrast = np.zeros(47)
    for _ in range(8): contrast = np.repeat(contrast, 4) + rng.normal(0, math.sqrt(.75 * variance), 4 * len(contrast))
    mean = 5.4797 * (1 + contrast); v = np.rint(mean + rng.normal(0, np.sqrt(1.7 * mean))).astype(np.int64); pts = []
    for k in range(3, 11):
        c = v.reshape(-1, 4); s = c.sum(1); z = 4 * (c * c).sum(1) - s * s
        pts.append((k, *power([len(c), int(s.sum()), int(z.sum()), int((z * z).sum())]))); v = s
    return solve(pts, [one, edge, flat])


got = [planted(5e-5, s) for s in range(12)]; null = [planted(0, 100 + s) for s in range(12)]
hit = [v[2] / e[2] for v, e, _ in got]; miss = [v[2] / e[2] for v, e, _ in null]
say(sum(h > 3 for h in hit) >= 11, 'control: a planted contrast variance of 5e-5 per scale is returned as %.1fe-5 on average and resolved in %d of 12 trials' % (1e5 * sum(v[2] for v, _, _ in got) / 12, sum(h > 3 for h in hit)))
say(sum(abs(m) > 3 for m in miss) <= 1, 'control: without a planted pattern %d of 12 trials pass three standard errors' % sum(abs(m) > 3 for m in miss))

# 5 · the first rows of the archive, block by block
if len(sys.argv) > 1:
    root, n = Path(sys.argv[1]) / 'material', 1 << 22
    with open(root / 'rows.u8', 'rb') as f: R8 = np.frombuffer(f.read(48 * n), 'u1').reshape(n, 48)
    with open(root / 'keys.u64', 'rb') as f: K = np.frombuffer(f.read(8 * n), '<u8').astype(np.int64)
    with open(root / 'core-mask.u8', 'rb') as f: C = np.frombuffer(f.read(n), 'u1') == 1
    sys.path.insert(0, str(HERE)); import tempfile, subprocess
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([sys.executable, '-B', str(HERE / 'blocks.py'), 'archive', sys.argv[1], d + '/trial.json', str(n)], check=True, capture_output=True)
        trial = json.loads(Path(d + '/trial.json').read_text())['sums']
    low = int(K[0])
    for name, flag in (('formed', R8[:, 2] == 2), ('nonsingle', R8[:, 0] != 1)):
        same = True
        for k in range(0, 8):
            base = low >> 2 * (k + 1) << 2; size = 4 * ((int(K[-1]) >> 2 * (k + 1)) + 1) - base
            idx = (K >> 2 * k) - base
            count = np.bincount(idx[C & flag], minlength=size).reshape(-1, 4); homes = np.bincount(idx[C], minlength=size).reshape(-1, 4).sum(1)
            c = count[homes == 4 ** (k + 1)]; s = c.sum(1); z = 4 * (c * c).sum(1) - s * s
            same &= [len(c), int(s.sum()), int(z.sum()), int((z * z).sum())] == trial[name].get(str(k), [0, 0, 0, 0])
        say(same, 'first 4,194,304 rows, %s: the sums of eight scales agree with a count by block number' % name)
print('%d checks, %d failed' % (done, len(failed)))
sys.exit(1 if failed else 0)
