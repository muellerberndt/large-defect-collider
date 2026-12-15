import numpy as np
from selectB import face_rings, seam_faces, alone, paths
from astation import Station, hops_from


def pick_C(sph, A, B):
    stA = Station(sph, A); stB = Station(sph, B)
    ringA = face_rings(sph, seam_faces(sph, stA.seams)); ringB = face_rings(sph, seam_faces(sph, stB.seams))
    near = set()
    for h in A + B:
        d = hops_from(sph, h); near |= set(np.nonzero((d >= 0) & (d <= 1))[0].tolist())
    lineA = alone(sph, A)[3][0][4]
    cand = []
    for hs in paths(sph):
        if set(hs) & near:
            continue
        st, comps, th, cas = alone(sph, hs)
        if len(cas) != 1:
            continue
        st = Station(sph, hs)
        rA = min(ringA[x] for x in seam_faces(sph, st.seams)); rB = min(ringB[x] for x in seam_faces(sph, st.seams))
        cand.append((rA, rB, abs(cas[0][4] - lineA), hs))
    same = [x for x in cand if x[0] == 3]
    pool = same if same else [x for x in cand if x[0] == max(y[0] for y in cand if y[0] < 3)]
    pool.sort(key=lambda x: (-x[1], x[2], x[3][1]))
    return pool[0], len(same), None
