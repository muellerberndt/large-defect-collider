#!/usr/bin/env python3
"""A fully linked hexagonal sheet in the format of export_region.py: all homes vacant but one lower, three contact classes.
Control for the wiring of the archived slice. `uniform.py RINGS OUT.npz`"""
import sys, hashlib
from pathlib import Path
import numpy as np
R, out = int(sys.argv[1]), sys.argv[2]
# faces on the triangular lattice, spacing 1
a1, a2 = np.array([1.0, 0.0]), np.array([0.5, np.sqrt(3) / 2])
faces = [(i, j) for i in range(-R, R + 1) for j in range(-R, R + 1) if max(abs(i), abs(j), abs(i + j)) <= R]
home, hxy, edges, Cr, Cc, Cv = {}, [], {}, [], [], []
def h(p):
    k = (round(p[0] * 6 / 1.0), round(p[1] * 6 / 1.0 * 2))
    k = tuple(np.round(np.asarray(p) * 1000).astype(int) // 2)
    if k not in home:
        home[k] = len(hxy); hxy.append(p)
    return home[k]
corner = [np.array([np.cos(np.pi / 6 + m * np.pi / 3), np.sin(np.pi / 6 + m * np.pi / 3)]) / np.sqrt(3) for m in range(6)]
fxy = []
for f, (i, j) in enumerate(faces):
    c = i * a1 + j * a2; fxy.append(c)
    hs = [h(c + d + 1e-9) for d in corner]
    for x, y in zip(hs, hs[1:] + hs[:1]):
        e = (min(x, y), max(x, y))
        if e not in edges:
            edges[e] = len(edges)
        Cr.append(edges[e]); Cc.append(f); Cv.append(1 if x < y else -1)
hxy, fxy = np.array(hxy), np.array(fxy)
E = np.array(list(edges))
ang = np.mod(np.arctan2(*(hxy[E[:, 1]] - hxy[E[:, 0]]).T[::-1]), np.pi)
prio = 1 + np.round((ang - ang.min()) / (np.pi / 3)).astype(int) % 3
V = len(hxy)
deg = np.bincount(E.ravel(), minlength=V)
mid = int(np.hypot(*hxy.T).argmin())
nb = {int(prio[k]): int(E[k].sum() - mid) for k in np.flatnonzero((E == mid).any(1))}
load, charge = np.zeros(V, int), np.zeros(V, int)
load[mid], charge[mid] = 1, -3
hxy = hxy - hxy[mid];
corners = np.full(len(faces), 6)
np.savez_compressed(out, window="uniform sheet", rings=R, manifest="none", fingerprint="none", keys=np.arange(V), load=load, charge=charge, xy=hxy, a=E[:, 0], b=E[:, 1],
                    priority=prio, Cr=Cr, Cc=Cc, Cv=Cv, corners=corners, face_ring=np.array([max(abs(i), abs(j), abs(i + j)) for i, j in faces]), face_xy=fxy, seam_ring=np.zeros(len(E), int))
print("faces", len(faces), "homes", V, "contacts", len(E), "degree", np.bincount(deg), "priorities", np.bincount(prio), "neighbours of the centre by priority", nb, hashlib.sha256(Path(out).read_bytes()).hexdigest()[:12])
