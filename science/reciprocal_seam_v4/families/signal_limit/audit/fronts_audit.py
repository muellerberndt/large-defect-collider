"""Independent audit: field first reading vs journal (enrolled distance) on complete spheres.

Written by the auditor from the textual definitions only (chart c2, step c3), before opening the study's scripts.
Arithmetic modulo two primes different from the study's; exceptions are rechecked with exact Fractions.

usage: python -B fronts_audit.py SPHERE.npz LEVEL OUT.json [--full] [--chunk N] [--sources all|K]
"""
import sys, json, time
from fractions import Fraction
from collections import deque
import numpy as np
import scipy.sparse as sp

P1, P2 = 1000000007, 998244353


def load(path):
    z = np.load(path)
    nb = z['neighbors'].astype(np.int64)
    rv = z['reverse'].astype(np.int64)
    dec = (z['primary_rows'][:, 4:7] >> 4).astype(np.int64)
    fr = (z['first_receipts'] >> 4).astype(np.int64)
    return nb, rv, dec, fr


def build(nb, rv, dec, full):
    n = len(nb)
    # gateways: unordered (i,s)-(j,a), keep i<j representative
    seam_flag = (dec != 3) if not full else np.ones_like(dec, dtype=bool)
    # enrolled component of owner 0 over seam gateways
    comp = -np.ones(n, dtype=np.int64)
    comp[0] = 0
    q = deque([0])
    while q:
        i = q.popleft()
        for s in range(3):
            if seam_flag[i, s]:
                j = nb[i, s]
                if comp[j] < 0:
                    comp[j] = 0
                    q.append(j)
    incomp = comp == 0
    # seams: enrolled gateways inside component
    is_seam = seam_flag & incomp[:, None] & incomp[nb]
    # native faces: dart (i,s) -> (j, (a+1)%3)
    dart_face = -np.ones((n, 3), dtype=np.int64)
    nf = 0
    corners = []
    for i in range(n):
        for s in range(3):
            if dart_face[i, s] >= 0:
                continue
            c = 0
            ci, cs = i, s
            while dart_face[ci, cs] < 0:
                dart_face[ci, cs] = nf
                c += 1
                j = nb[ci, cs]; a = rv[ci, cs]
                ci, cs = j, (a + 1) % 3
            corners.append(c)
            nf += 1
    corners = np.array(corners)
    # merge native faces across non-seam gateways (union-find)
    par = list(range(nf))

    def find(x):
        while par[x] != x:
            par[x] = par[par[x]]
            x = par[x]
        return x
    for i in range(n):
        for s in range(3):
            if not is_seam[i, s]:
                j = nb[i, s]; a = rv[i, s]
                fa, fb = find(dart_face[i, s]), find(dart_face[j, a])
                if fa != fb:
                    par[fa] = fb
    roots = sorted(set(find(f) for f in range(nf)))
    rid = {r: k for k, r in enumerate(roots)}
    F = len(roots)
    face_of_native = np.array([rid[find(f)] for f in range(nf)])
    mcorners = np.zeros(F, dtype=np.int64)
    np.add.at(mcorners, face_of_native, corners)
    # seam list, oriented low owner -> high owner
    seams = []
    rowsC = []
    for i in range(n):
        for s in range(3):
            j = nb[i, s]
            if is_seam[i, s] and i < j:
                a = rv[i, s]
                f1 = face_of_native[dart_face[i, s]]   # boundary runs i->j : +1
                f2 = face_of_native[dart_face[j, a]]   # boundary runs j->i : -1
                seams.append((i, j, s, a))
                rowsC.append((f1, f2))
    S = len(seams)
    r, c, v = [], [], []
    bridge = np.zeros(S, dtype=bool)
    for k, (f1, f2) in enumerate(rowsC):
        if f1 == f2:
            bridge[k] = True
            continue
        r += [k, k]; c += [f1, f2]; v += [1, -1]
    C = sp.csr_matrix((v, (r, c)), shape=(S, F), dtype=np.int64)
    # owner -> seams incidence
    seam_at = [[] for _ in range(n)]
    for k, (i, j, s, a) in enumerate(seams):
        seam_at[i].append(k); seam_at[j].append(k)
    return dict(n=n, incomp=incomp, is_seam=is_seam, seams=seams, C=C, F=F, mcorners=mcorners,
                bridge=bridge, seam_at=seam_at)


def enrolled_dist(nb, is_seam, src_list, n):
    """BFS over seams from a set of sources."""
    d = -np.ones(n, dtype=np.int64)
    q = deque()
    for x in src_list:
        d[x] = 0; q.append(x)
    while q:
        i = q.popleft()
        for s in range(3):
            if is_seam[i, s]:
                j = nb[i, s]
                if d[j] < 0:
                    d[j] = d[i] + 1; q.append(j)
    return d


def field_first_counts_mod(G, src_idx, p, nmax):
    """For each source seam (columns) return first count (1..nmax) at which each owner's seams change, mod p.
    Returns array owners x sources of first counts (0 = never within nmax)."""
    C = G['C']; CT = C.T.tocsr()
    S, F = C.shape
    inv3 = pow(3, p - 2, p)
    coefB = np.array([(2 * pow(int(c), p - 2, p)) % p for c in G['mcorners']], dtype=np.int64)  # h/A = 2/corners
    m = len(src_idx)
    E = np.zeros((S, m), dtype=np.int64)
    E[src_idx, np.arange(m)] = 1
    B = np.zeros((F, m), dtype=np.int64)
    n = G['n']
    # owner x seam incidence (boolean)
    rr, cc = [], []
    for x in range(n):
        for k in G['seam_at'][x]:
            rr.append(x); cc.append(k)
    Inc = sp.csr_matrix((np.ones(len(rr), dtype=np.int64), (rr, cc)), shape=(n, S))
    first = np.zeros((n, m), dtype=np.int64)
    E0 = E.copy()
    for t in range(1, nmax + 1):
        cte = (CT @ E) % p
        B = (B - (coefB[:, None] * cte) % p) % p
        cb = (C @ B) % p
        E = (E + (inv3 * cb) % p) % p
        dE = (E != E0).astype(np.int64)   # change relative to unkicked copy = E - E0 is response minus initial kick
        # response relative to the unkicked copy is the whole linear response; unkicked copy is identically zero
        # except the source column itself is kicked at count 0; a reading 'differs' when E differs from the
        # unkicked copy (which is 0): use E != 0, but exclude nothing: the source seam's own owners are excluded later
        nz = (Inc @ (E != 0).astype(np.int64)) > 0
        newly = nz & (first == 0)
        first[newly] = t
        if (first > 0).sum() == 0 and t > 3:
            pass
    return first


def exact_first(G, src, listener, nmax):
    """Exact rational first count at which listener's seams are nonzero, for a unit kick on seam src."""
    C = G['C'].tocoo()
    S, F = G['C'].shape
    rowsC = [[] for _ in range(S)]
    colsC = [[] for _ in range(F)]
    for r, c, v in zip(C.row, C.col, C.data):
        rowsC[r].append((c, int(v))); colsC[c].append((r, int(v)))
    E = [Fraction(0)] * S; E[src] = Fraction(1)
    B = [Fraction(0)] * F
    h = Fraction(1, 3)
    vals = []
    for t in range(1, nmax + 1):
        for f in range(F):
            ssum = sum((v * E[r] for r, v in colsC[f]), Fraction(0))
            if ssum:
                B[f] = B[f] - h / Fraction(int(G['mcorners'][f]), 6) * ssum
        newE = list(E)
        for s_ in range(S):
            ssum = sum((v * B[c] for c, v in rowsC[s_]), Fraction(0))
            if ssum:
                newE[s_] = E[s_] + h * ssum
        E = newE
        reading = [E[k] for k in G['seam_at'][listener]]
        vals.append(reading)
        if any(r != 0 for r in reading):
            return t, vals
    return 0, vals


def main():
    path, level, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    full = '--full' in sys.argv
    chunk = 400
    if '--chunk' in sys.argv:
        chunk = int(sys.argv[sys.argv.index('--chunk') + 1])
    nsrc = 'all'
    if '--sources' in sys.argv:
        nsrc = sys.argv[sys.argv.index('--sources') + 1]
    t0 = time.time()
    nb, rv, dec, fr = load(path)
    G = build(nb, rv, dec, full)
    n = G['n']; S = len(G['seams'])
    comp_owners = np.nonzero(G['incomp'])[0]
    res = dict(level=level, enrollment='full' if full else 'registered', owners=n, component=int(G['incomp'].sum()),
               seams=S, faces=G['F'], bridges=int(G['bridge'].sum()), largest_face_corners=int(G['mcorners'].max()))
    # journal check: fr[x,y] vs enrolled distance (registered only)
    if not full:
        bad = 0; tot = 0; bad_native = 0
        for y in comp_owners:
            d = enrolled_dist(nb, G['is_seam'], [y], n)
            row = fr[:, y]
            m = G['incomp']
            tot += int(m.sum())
            bad += int((row[m] != d[m]).sum())
        res['journal_pairs'] = tot; res['journal_neq_enrolled_distance'] = bad
        # orientation check fr symmetric?
        res['journal_symmetric'] = bool((fr[np.ix_(comp_owners, comp_owners)] == fr[np.ix_(comp_owners, comp_owners)].T).all())
    nonbridge = np.nonzero(~G['bridge'])[0]
    srcs = nonbridge
    if nsrc != 'all':
        rng = np.random.default_rng(12345)
        srcs = np.sort(rng.choice(nonbridge, size=int(nsrc), replace=False))
    nmax = 80
    tally = dict(pairs_both=0, field_first=0, tied=0, journal_first=0, field_never=0)
    exceptions = []
    never_listeners = set()
    hist_dist_first = {}
    for c0 in range(0, len(srcs), chunk):
        cs = srcs[c0:c0 + chunk]
        f1 = field_first_counts_mod(G, cs, P1, nmax)
        f2 = field_first_counts_mod(G, cs, P2, nmax)
        for jj, s in enumerate(cs):
            i, j, _, _ = G['seams'][s]
            d = enrolled_dist(nb, G['is_seam'], [i, j], n)
            a = f1[:, jj]; b = f2[:, jj]
            ff = np.where((a > 0) & (b > 0), np.minimum(a, b), np.maximum(a, b))
            # disagreement of primes: take the earlier nonzero (a nonzero residue proves nonzero)
            mask = G['incomp'].copy(); mask[i] = False; mask[j] = False
            xs = np.nonzero(mask)[0]
            fx = ff[xs]; dx = d[xs]
            never = fx == 0
            tally['field_never'] += int(never.sum())
            for x in xs[never]:
                never_listeners.add(int(x))
            both = ~never
            tally['pairs_both'] += int(both.sum())
            tally['field_first'] += int((fx[both] < dx[both]).sum())
            tally['tied'] += int((fx[both] == dx[both]).sum())
            jf = both & (fx > dx)
            tally['journal_first'] += int(jf.sum())
            for x, fv, dv in zip(xs[jf], fx[jf], dx[jf]):
                exceptions.append(dict(source_seam=int(s), ends=[int(i), int(j)], listener=int(x), T_F=int(fv), d=int(dv)))
            for t in range(1, 6):
                sel = fx == t
                if sel.any():
                    hist_dist_first[t] = max(hist_dist_first.get(t, 0), int(dx[sel].max()))
        print(f'chunk {c0} done {time.time()-t0:.1f}s', flush=True)
    res['sources'] = int(len(srcs)); res['nonbridge_sources'] = int(len(nonbridge))
    res['tally'] = tally
    res['never_listener_owners'] = len(never_listeners)
    res['largest_distance_first_read_at_count'] = hist_dist_first
    # exact recheck of exceptions
    if len(exceptions) <= 400 and not full:
        dis = 0
        for e in exceptions:
            t, _ = exact_first(G, e['source_seam'], e['listener'], e['T_F'])
            e['exact_T_F'] = t
            if t != e['T_F']:
                dis += 1
        res['exceptions_exact_disagreements'] = dis
    res['exceptions'] = exceptions
    # listener seam structure for exceptions
    gidx = {}
    for k, (i, j, s_, a) in enumerate(G['seams']):
        gidx[(i, s_)] = k; gidx[(j, a)] = k
    for e in exceptions:
        x = e['listener']
        e['listener_gateways'] = [('bridge' if G['bridge'][gidx[(x, s_)]] else 'seam') if (x, s_) in gidx else 'non-seam'
                                  for s_ in range(3)]
    res['seconds'] = round(time.time() - t0, 1)
    json.dump(res, open(out, 'w'), indent=1)
    print(json.dumps({k: v for k, v in res.items() if k != 'exceptions'}, indent=1))
    print('exceptions', len(exceptions))


if __name__ == '__main__':
    main()
