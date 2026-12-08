"""Continuum control with a known answer: a conformally coupled scalar on a finite-element round sphere.

Mesh: the icosahedron subdivided `level` times, every vertex on the unit sphere (R = 1, c = 1). Stiffness: cotangent
weights of the flat triangles. Mass: one third of the adjacent triangle areas per vertex, scaled to 4 pi in total.
Operator: M = A^(-1/2) S A^(-1/2) + 1/4. The term 1/4 is the conformal coupling xi * curvature = (1/8) * 2.
State: ground state of H = 1/2 pi^2 + 1/2 x M x (continuous time, h = 0). Every phi_i and Pi_i of a cap is a reading.

Known answer (Casini, Huerta, Myers): the modular Hamiltonian of a cap of angle alpha generates the conformal
flow of the cap. On the cap's own fields
    K = 2 pi * sum [ b(t) (1/2 Pi^2/A + 1/2 k (dphi)^2 + (1/8) A phi^2) + A cos(t) / (4 sin alpha) phi^2 ],
    b(t) = (cos t - cos alpha) / sin alpha.
The last term comes from the conformal weight 1/2 of phi. The form carries no term on the edge itself.
"""
import numpy as np
import scipy.sparse as sp

from caps import Model, tangent, unit
from vacuum import LocalLight, Vacuum

_T = (1.0 + 5.0 ** 0.5) / 2.0
_VERTICES = [(-1, _T, 0), (1, _T, 0), (-1, -_T, 0), (1, -_T, 0), (0, -1, _T), (0, 1, _T), (0, -1, -_T), (0, 1, -_T),
             (_T, 0, -1), (_T, 0, 1), (-_T, 0, -1), (-_T, 0, 1)]
_FACES = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6),
          (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10),
          (8, 6, 7), (9, 8, 1)]


def icosphere(level):
    """Vertices on the unit sphere and triangles of the subdivided icosahedron (10 * 4^level + 2 vertices)."""
    verts = [np.array(v, float) / np.linalg.norm(v) for v in _VERTICES]
    faces = list(_FACES)
    for _ in range(level):
        cache, finer = {}, []

        def mid(a, b):
            key = (a, b) if a < b else (b, a)
            if key not in cache:
                m = verts[a] + verts[b]
                cache[key] = len(verts)
                verts.append(m / np.linalg.norm(m))
            return cache[key]

        for a, b, c in faces:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            finer += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        faces = finer
    return np.array(verts), np.array(faces)


def round_sphere(level, cache=None, mass2=0.25):
    """Model of the conformally coupled scalar on the finite-element round sphere of one level."""
    V, T = icosphere(level)
    n = len(V)
    weight = {}
    area = np.zeros(n)
    for a, b, c in T:
        for i, j, k in ((a, b, c), (b, c, a), (c, a, b)):
            u, w = V[i] - V[k], V[j] - V[k]
            cot = float(u @ w) / float(np.linalg.norm(np.cross(u, w)))
            key = (i, j) if i < j else (j, i)
            weight[key] = weight.get(key, 0.0) + 0.5 * cot
        area[[a, b, c]] += np.linalg.norm(np.cross(V[b] - V[a], V[c] - V[a])) / 6.0
    area *= 4.0 * np.pi / area.sum()
    bonds = np.array(sorted(weight))
    kbond = np.array([weight[tuple(b)] for b in bonds])
    rows = np.concatenate([bonds[:, 0], bonds[:, 1], bonds[:, 0], bonds[:, 1]])
    cols = np.concatenate([bonds[:, 0], bonds[:, 1], bonds[:, 1], bonds[:, 0]])
    vals = np.concatenate([kbond, kbond, -kbond, -kbond])
    S = sp.csr_matrix((vals, (rows, cols)), shape=(n, n))
    vac = Vacuum(S, area, h=0.0, mass2=mass2, cache=cache)
    length = float(np.arccos(np.clip((V[bonds[:, 0]] * V[bonds[:, 1]]).sum(1), -1, 1)).mean())
    local = LocalLight(V, bonds, area, 1.0, 1.0, width=1.0 * length / ((2.0 / np.sqrt(3.0)) ** 0.5), weight=kbond)
    return Model(vac, V, bonds, kbond, r_over_c=1.0, r_geo=1.0, lattice=length, local=local)


def centres(model):
    """Two cap centres with a tangent each: a generic point of the mesh and a vertex of the icosahedron."""
    v = model.dirs
    c1 = unit(0.5 * v[0] + 0.3 * v[1] + 0.2 * v[5])
    return [dict(name='generic', centre=c1, tangent=tangent(c1, unit(v[1] + v[5] + 0.3 * v[0]))),
            dict(name='vertex', centre=v[0], tangent=tangent(v[0], v[1]))]
