"""Station census and selection of B, C, detuned receiver (own implementation of the METHOD rules)."""
import sys, json, itertools, numpy as np
from achart import Sphere
from astation import Station, Config, levels, cascade, compensators, hops_from
TWO_PI3 = 2 * np.pi / 3


def face_rings(sph, faces):
    adj = {f: set() for f in range(sph.F)}
    for k in range(sph.S):
        if sph.bridge[k]:
            continue
        fs = np.nonzero(sph.C[k])[0]
        a, b = fs
        adj[a].add(b); adj[b].add(a)
    ring = {f: 0 for f in faces}; fr = list(faces); r = 0
    while fr:
        r += 1; nx = []
        for f in fr:
            for g in adj[f]:
                if g not in ring:
                    ring[g] = r; nx.append(g)
        fr = nx
    return ring


def seam_faces(sph, seams):
    out = set()
    for k in seams:
        out |= set(np.nonzero(sph.C[k])[0].tolist())
    return out


def alone(sph, homes):
    st = Station(sph, homes)
    comps = compensators(sph, list(homes), st.middle, set(homes))
    cfg = Config(sph, [st], comps)
    V = cfg.period()
    th, vec = levels(V)
    return st, comps, th, cascade(th, TWO_PI3)


def paths(sph):
    out = []
    for m in range(sph.n):
        nb = sph.nbr[m]
        for a, b in itertools.combinations(sorted(nb), 2):
            e1 = sph.seam_index[(a, m)][0]; e2 = sph.seam_index[(m, b)][0]
            if sph.bridge[e1] or sph.bridge[e2] or sph.seam_rank[e1] == sph.seam_rank[e2]:
                continue
            out.append((a, m, b))
    return out


if __name__ == "__main__":
    sph = Sphere(sys.argv[1])
    A = (3, 0, 4)
    stA, cA, thA, casA = alone(sph, A)
    lineA = casA[0][4]
    P = paths(sph)
    census = []
    for hs in P:
        st, comps, th, cas = alone(sph, hs)
        census.append((hs, len(cas), cas[0][3] / 2 if cas else None, cas[0][4] / 2 if cas else None))
    n_casc = sum(1 for c in census if c[1] == 1)
    print("three-home paths on two non-bridge seams with distinct priorities:", len(P), "with an in-band cascade:", n_casc)
    ringA = face_rings(sph, seam_faces(sph, stA.seams))
    nearA = set()
    for h in A:
        d = hops_from(sph, h); nearA |= set(np.nonzero((d >= 0) & (d <= 1))[0].tolist())
    cands = {}
    for hs, nc, ltu, lul in census:
        if nc != 1 or set(hs) & nearA:
            continue
        st = Station(sph, hs)
        r = min(ringA[f] for f in seam_faces(sph, st.seams))
        cands.setdefault(r, []).append((abs(lul - lineA / 2), hs[1], hs, lul))
    for r in sorted(cands):
        cands[r].sort()
        print("ring", r, "count", len(cands[r]), "best", [(round(x[0], 5), x[2], round(x[3], 5)) for x in cands[r][:3]])
