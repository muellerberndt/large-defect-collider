"""Independent audit of the receiver order at an archived source of the Level 202 cut (written before opening the
study's scripts). Field: declared chart (native faces merged across abstentions, area = corners/6), declared step
h = 1/3. Strict first count modulo two primes; sizes and threshold fronts in floating point on a larger patch.

usage: python -B receiver_audit.py MATERIAL_DIR KEY_A KEY_B OUT.json [R_exact R_float counts_float]
"""
import sys, json, time
from collections import deque
import numpy as np
import scipy.sparse as sp

P1, P2 = 1000000007, 998244353


class Arc:
    def __init__(self, m):
        import os
        N = os.path.getsize(m + '/core-mask.u8')
        self.N = N
        self.g = np.memmap(m + '/neighbors.u32', '<u4', 'r', shape=(N, 3))
        self.v = np.memmap(m + '/reverse.u8', 'u1', 'r', shape=(N, 3))
        self.core = np.memmap(m + '/core-mask.u8', 'u1', 'r', shape=(N,))
        self.rows = np.memmap(m + '/rows.u8', 'u1', 'r', shape=(N, 48))
        self.keys = np.memmap(m + '/keys.u64', '<u8', 'r', shape=(N,))

    def row_of(self, key):
        r = int(np.searchsorted(self.keys, np.uint64(key)))
        assert int(self.keys[r]) == key
        return r


def gather(arc, seeds, H):
    dist = {s: 0 for s in seeds}
    q = deque(seeds)
    while q:
        i = q.popleft()
        if dist[i] >= H:
            continue
        for j in arc.g[i]:
            j = int(j)
            if j < arc.N and j not in dist and arc.core[j] == 1 and arc.rows[j, 47] == 1:
                dist[j] = dist[i] + 1
                q.append(j)
    return dist


def build(arc, owners):
    ids = np.array(sorted(owners))
    loc = {int(o): k for k, o in enumerate(ids)}
    n = len(ids)
    nb = np.array(arc.g[ids], dtype=np.int64)
    rv = np.array(arc.v[ids], dtype=np.int64)
    rows = np.array(arc.rows[ids])
    dec = (rows[:, 4:7] >> 4).astype(np.int64)
    keys = np.array(arc.keys[ids], dtype=np.int64)
    nbl = np.array([[loc.get(int(j), -1) for j in r] for r in nb])
    seamflag = dec != 3
    # decision symmetry check
    asym = 0
    for i in range(n):
        for s in range(3):
            j = nbl[i, s]
            if j >= 0 and dec[i, s] != dec[j, rv[i, s]]:
                asym += 1
    # native faces (complete only)
    dface = -np.ones((n, 3), dtype=np.int64)
    faces = []   # list of dart lists
    incomplete = []
    for i in range(n):
        for s in range(3):
            if dface[i, s] != -1:
                continue
            darts = []
            ci, cs = i, s
            ok = True
            while True:
                darts.append((ci, cs))
                j = nbl[ci, cs]
                if j < 0:
                    ok = False
                    break
                ci, cs = j, (rv[ci, cs] + 1) % 3
                if (ci, cs) == (i, s):
                    break
                if len(darts) > 12:
                    ok = False
                    break
            fid = len(faces)
            for (a, b) in darts:
                dface[a, b] = fid
            faces.append(darts)
            incomplete.append(not ok)
    nf = len(faces)
    par = list(range(nf))

    def find(x):
        while par[x] != x:
            par[x] = par[par[x]]
            x = par[x]
        return x
    for i in range(n):
        for s in range(3):
            j = nbl[i, s]
            if j < 0 or seamflag[i, s]:
                continue
            a, b = find(dface[i, s]), find(dface[j, rv[i, s]])
            if a != b:
                par[a] = b
    cl_inc = {}
    cl_corners = {}
    for f in range(nf):
        r = find(f)
        cl_inc[r] = cl_inc.get(r, False) or incomplete[f]
        cl_corners[r] = cl_corners.get(r, 0) + len(faces[f])
    roots = sorted(cl_inc)
    rid = {r: k for k, r in enumerate(roots)}
    fidx = np.array([rid[find(f)] for f in range(nf)])
    finc = np.array([cl_inc[r] for r in roots])
    fcorn = np.array([cl_corners[r] for r in roots])
    hexes = sum(1 for f in range(nf) if not incomplete[f] and len(faces[f]) == 6)
    # seams (both ends loaded), oriented low key -> high key
    seams = []
    for i in range(n):
        for s in range(3):
            j = nbl[i, s]
            if j < 0 or not seamflag[i, s]:
                continue
            if keys[i] < keys[j]:
                a = rv[i, s]
                seams.append((i, j, s, a, fidx[dface[i, s]], fidx[dface[j, a]]))
    return dict(ids=ids, loc=loc, keys=keys, nbl=nbl, rv=rv, seamflag=seamflag, seams=seams, fidx=fidx,
                finc=finc, fcorn=fcorn, n=n, asym=asym, hexes=hexes, dface=dface)


def rings(G, src_seam, R):
    F = len(G['finc'])
    adj = [[] for _ in range(F)]
    for (i, j, s, a, f1, f2) in G['seams']:
        if f1 != f2:
            adj[f1].append(f2); adj[f2].append(f1)
    i, j, s, a, f1, f2 = G['seams'][src_seam]
    ring = -np.ones(F, dtype=np.int64)
    q = deque()
    for f in (f1, f2):
        ring[f] = 0; q.append(f)
    while q:
        f = q.popleft()
        if ring[f] >= R + 1:
            continue
        for g in adj[f]:
            if ring[g] < 0:
                ring[g] = ring[f] + 1; q.append(g)
    # exactness requirement: no incomplete cluster within ring R
    bad = [f for f in range(F) if 0 <= ring[f] <= R and G['finc'][f]]
    return ring, bad


def patch_ops(G, ring, R):
    pf = np.nonzero((ring >= 0) & (ring <= R))[0]
    fmap = -np.ones(len(ring), dtype=np.int64); fmap[pf] = np.arange(len(pf))
    ps = [k for k, sm in enumerate(G['seams']) if fmap[sm[4]] >= 0 or fmap[sm[5]] >= 0]
    smap = {k: q for q, k in enumerate(ps)}
    r, c, v = [], [], []
    for q, k in enumerate(ps):
        _, _, _, _, f1, f2 = G['seams'][k]
        if f1 == f2:
            continue
        if fmap[f1] >= 0:
            r.append(q); c.append(fmap[f1]); v.append(1)
        if fmap[f2] >= 0:
            r.append(q); c.append(fmap[f2]); v.append(-1)
    C = sp.csr_matrix((v, (r, c)), shape=(len(ps), len(pf)), dtype=np.int64)
    corners = G['fcorn'][pf]
    return pf, ps, smap, C, corners


def run_mod(C, corners, src_q, listeners_seams, p, T):
    CT = C.T.tocsr()
    inv3 = pow(3, p - 2, p)
    cB = np.array([(2 * pow(int(c), p - 2, p)) % p for c in corners], dtype=np.int64)
    E = np.zeros(C.shape[0], dtype=np.int64); E[src_q] = 1
    B = np.zeros(C.shape[1], dtype=np.int64)
    first = np.zeros(len(listeners_seams), dtype=np.int64)
    L = np.array(listeners_seams)
    for t in range(1, T + 1):
        B = (B - (cB * ((CT @ E) % p)) % p) % p
        E = (E + (inv3 * ((C @ B) % p)) % p) % p
        nz = (E[L] != 0).any(axis=1)
        first[(first == 0) & nz] = t
    return first


def run_float(C, corners, src_q, listeners_seams, T):
    CT = C.T.tocsr()
    h = 1.0 / 3.0
    A = corners / 6.0
    E = np.zeros(C.shape[0]); E[src_q] = 1.0
    B = np.zeros(C.shape[1])
    L = np.array(listeners_seams)
    hist = np.zeros((T + 1, len(L)))
    for t in range(1, T + 1):
        B = B - (h / A) * (CT @ E)
        E = E + h * (C @ B)
        hist[t] = np.abs(E[L]).max(axis=1)
    return hist


def main():
    m, ka, kb, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    Rx, Rf, Tf = 16, 40, 68
    if len(sys.argv) > 5:
        Rx, Rf, Tf = int(sys.argv[5]), int(sys.argv[6]), int(sys.argv[7])
    t0 = time.time()
    arc = Arc(m)
    ra, rb = arc.row_of(ka), arc.row_of(kb)
    H = int(sys.argv[8]) if len(sys.argv) > 8 else 260
    dist = gather(arc, [ra, rb], H)
    G = build(arc, dist)
    print('owners', G['n'], 'asym', G['asym'], time.time() - t0, flush=True)
    la, lb = G['loc'][ra], G['loc'][rb]
    src = [k for k, sm in enumerate(G['seams']) if {sm[0], sm[1]} == {la, lb}]
    assert len(src) == 1
    src = src[0]
    res = dict(source=[ka, kb], gathered_owners=G['n'], decision_asymmetries=G['asym'])
    ringF, badF = rings(G, src, Rf)
    res['float_patch_incomplete_faces_within_R'] = len(badF)
    if badF:
        Rf = int(min(ringF[f] for f in badF)) - 1   # cut back to the last complete ring
        Tf = 2 * Rf - 12
        ringF, badF = rings(G, src, Rf)
        res['float_patch_cut_back_to'] = Rf
    ringX, badX = rings(G, src, Rx)
    res['exact_patch_incomplete_faces_within_R'] = len(badX)
    # enrolled distance from nearer end (BFS over seams among loaded owners)
    n = G['n']
    d = -np.ones(n, dtype=np.int64)
    q = deque([la, lb]); d[la] = 0; d[lb] = 0
    while q:
        i = q.popleft()
        for s in range(3):
            j = G['nbl'][i, s]
            if j >= 0 and G['seamflag'][i, s] and d[j] < 0:
                d[j] = d[i] + 1; q.append(j)
    # listeners: three enrolled contacts, all three corner faces within ring 10 (exact chart ring)
    seamidx = {}
    for k, sm in enumerate(G['seams']):
        seamidx[(sm[0], sm[2])] = k; seamidx[(sm[1], sm[3])] = k
    listeners = []
    for x in range(n):
        if x in (la, lb):
            continue
        if not all(G['seamflag'][x]) or any(G['nbl'][x] < 0):
            continue
        fr = [ringX[G['fidx'][G['dface'][x, s]]] for s in range(3)]
        if min(fr) < 0 or max(fr) > 10:
            continue
        listeners.append(x)
    res['listeners'] = len(listeners)
    # exact patch
    pf, ps, smap, C, corners = patch_ops(G, ringX, Rx)
    res['exact_patch'] = dict(rings=Rx, faces=len(pf), seams=len(ps), hexagons_total_loaded=G['hexes'])
    Ls = [[smap[seamidx[(x, s)]] for s in range(3)] for x in listeners]
    TX = 2 * Rx - 10 - 1
    f1 = run_mod(C, corners, smap[src], Ls, P1, TX)
    f2 = run_mod(C, corners, smap[src], Ls, P2, TX)
    TF = np.where((f1 > 0) & (f2 > 0), np.minimum(f1, f2), np.maximum(f1, f2))
    res['prime_disagreements'] = int((f1 != f2).sum())
    # float patch
    pfF, psF, smapF, CF, cornersF = patch_ops(G, ringF, Rf)
    res['float_patch'] = dict(rings=Rf, faces=len(pfF), seams=len(psF))
    LsF = [[smapF[seamidx[(x, s)]] for s in range(3)] for x in listeners]
    hist = run_float(CF, cornersF, smapF[src], LsF, Tf)
    dx = np.array([d[x] for x in listeners])
    first_size = np.array([hist[t, k] if t > 0 else np.nan for k, t in enumerate(TF)])

    def thr(level):
        out = np.full(len(listeners), -1)
        for k in range(len(listeners)):
            w = np.nonzero(hist[:, k] >= level)[0]
            if len(w):
                out[k] = w[0]
        return out
    t2, t3 = thr(1e-2), thr(1e-3)
    res['strict'] = dict(field_strictly_first=int(((TF > 0) & (TF < dx)).sum()), tied=int((TF == dx).sum()),
                         journal_first=int(((TF > dx) | (TF == 0)).sum()), field_unresolved=int((TF == 0).sum()))
    res['first_change_relative'] = dict(median=float(np.nanmedian(first_size)), min=float(np.nanmin(first_size)),
                                        max=float(np.nanmax(first_size)),
                                        quartiles=[float(np.nanpercentile(first_size, 25)), float(np.nanpercentile(first_size, 75))])

    def order(tt):
        never = tt < 0
        undet = never & (dx > Tf)
        return dict(journal_first_determined=int(((tt > dx) | (never & (dx <= Tf))).sum()), tied=int((tt == dx).sum()),
                    field_first=int(((tt >= 0) & (tt < dx)).sum()), field_never_within_counts=int(never.sum()),
                    undetermined_neither_within_window=int(undet.sum()),
                    journal_first_as_study_counts=int(((tt > dx) | never).sum()))
    res['at_1e-2'] = order(t2)
    res['at_1e-3'] = order(t3)
    res['float_counts'] = Tf
    res['d_distribution'] = dict(min=int(dx.min()), median=float(np.median(dx)), max=int(dx.max()))
    res['peak_over_window'] = dict(median=float(np.median(hist.max(axis=0))), below_1e2=int((hist.max(axis=0) < 1e-2).sum()))
    res['per_listener'] = [dict(key=int(G['keys'][x]), d=int(dx[k]), T_F=int(TF[k]), first=float(first_size[k]),
                                t1e2=int(t2[k]), t1e3=int(t3[k])) for k, x in enumerate(listeners)]
    res['seconds'] = round(time.time() - t0, 1)
    json.dump(res, open(out, 'w'), indent=1)
    print(json.dumps({k: v for k, v in res.items() if k != 'per_listener'}, indent=1))


if __name__ == '__main__':
    main()
