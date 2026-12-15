"""Exact rational cone: first free count after which E on B's seams depends on E or Phi on A's seams."""
import sys
from fractions import Fraction as Fr
import numpy as np
from achart import Sphere
from astation import Station
sph = Sphere(sys.argv[1])
h = Fr(1, 3)
A6 = [int(x) for x in sph.area6]
C = sph.C.astype(int)
S, F = C.shape
colsC = [[(s, C[s, f]) for s in range(S) if C[s, f]] for f in range(F)]
rowsC = [[(f, C[s, f]) for f in range(F) if C[s, f]] for s in range(S)]

def step(E, P):
    P2 = [P[f] - h * sum(v * E[s] for s, v in colsC[f]) for f in range(F)]
    E2 = [E[s] + h * sum(v * Fr(6, A6[f]) * P2[f] for f, v in rowsC[s]) for s in range(S)]
    return E2, P2

def first(src_seams, dst_seams, kmax=12):
    best = None
    for s0 in src_seams:
        for kind in ("E", "P"):
            starts = [("E", s0)] if kind == "E" else [("P", f) for f in range(F) if C[s0, f]]
            for kk, idx in starts:
                E = [Fr(0)] * S; P = [Fr(0)] * F
                if kk == "E": E[idx] = Fr(1)
                else: P[idx] = Fr(1)
                for k in range(1, kmax + 1):
                    E, P = step(E, P)
                    vals = [E[d] for d in dst_seams]
                    if any(v != 0 for v in vals):
                        if best is None or k < best[0]:
                            best = (k, kk, idx, [str(v) for v in vals])
                        break
    return best

A = Station(sph, (3, 0, 4)); 
for name, hs in (("B main", (48, 52, 55)), ("C", (43, 42, 60)), ("near", (34, 68, 71))):
    st = Station(sph, hs)
    b = first(A.seams, st.seams)
    print(name, "k* =", b[0], "-> n_first =", b[0] + 1, "from", b[1], b[2], "values", b[3])
