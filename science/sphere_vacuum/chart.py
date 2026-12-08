"""Face chart of a complete icosahedral sphere, built from its gateway wiring.

Owners are the native observers. Gateway (a, s) joins owner a, slot s to owner peers[a][s], slot back[a][s].
A native face is one orbit of the walk (a, s) -> (peers[a][s], (back[a][s] + 1) % 3). It has 5 or 6 owners.
A seam is an enrolled gateway between owners of the largest enrolled component. Native faces that share a gateway
that is no seam join into one chart face. C has one row per seam and one column per chart face.
Areas count sixths of owners: a hexagon has area 1, a pentagon 5/6, a joined face the sum of its parts.

The chart is a diagnostic of the computation. It assigns no place and no time to any observer.
"""
import json
import os
import subprocess
from collections import deque

import numpy as np
import scipy.sparse as sp

HERE = os.path.dirname(os.path.abspath(__file__))
REGISTERED_SEED = '2026120113'


def wiring_name(level, seed=None):
    return f'sphere_L{level}.json' if seed is None else f'sphere_L{level}_s{seed}.json'


def wiring(level, seed=None, cache=None):
    """Gateway wiring of the complete sphere of one level. seed None selects the registered seed.

    Reads cache/sphere_L{level}[_s{seed}].json when the file exists. Otherwise runs export_wiring.mjs with Node
    and stores the result when a cache folder is given."""
    path = os.path.join(cache, wiring_name(level, seed)) if cache else None
    if path and os.path.exists(path):
        with open(path) as handle:
            return json.load(handle)
    command = ['node', os.path.join(HERE, 'export_wiring.mjs'), str(level)] + ([] if seed is None else [str(seed)])
    text = subprocess.run(command, check=True, capture_output=True, text=True).stdout
    if path:
        os.makedirs(cache, exist_ok=True)
        with open(path, 'w') as handle:
            handle.write(text)
    return json.loads(text)


class Chart:
    """Face chart: C (seams x faces, entries +1 and -1), area per face, and the landmarks of base face 0."""

    def __init__(self, **fields):
        self.__dict__.update(fields)

    def checks(self):
        """Euler count of the chart and the area sum. Both are exact integers or rationals."""
        euler = self.V - self.S + self.F
        return dict(owners=self.owners, V=self.V, S=self.S, F=self.F, euler=euler,
                    area_sum=float(self.area.sum()), area_expected=self.owners / 2.0,
                    native_pentagons=self.native_pentagons, native_hexagons=self.native_hexagons,
                    seams_inside_one_face=int(self.S - self.two_sided.sum()),
                    ok=bool(euler == 2 and abs(self.area.sum() - self.owners / 2.0) < 1e-9 * self.owners))


def build(w, full=False, pentagon_area=5.0 / 6.0):
    """Chart of the wiring w. full=True enrols every native gateway (the fully enrolled screen).

    pentagon_area differs from 5/6 only in the negative control of the verifier."""
    n = w['owners']
    P = np.asarray(w['peers']).reshape(n, 3).tolist()
    B = np.asarray(w['back']).reshape(n, 3).tolist()
    E = [[True] * 3 for _ in range(n)] if full else np.asarray(w['enrolled']).reshape(n, 3).astype(bool).tolist()
    for a in range(n):
        for t in range(3):
            b, u = P[a][t], B[a][t]
            if P[b][u] != a or B[b][u] != t or E[b][u] != E[a][t]:
                raise ValueError('The wiring is not reciprocal.')
    # Native faces.
    face = [[-1] * 3 for _ in range(n)]
    sizes, least = [], []
    for a in range(n):
        for t in range(3):
            if face[a][t] >= 0:
                continue
            f, k, x, y, low = len(sizes), 0, a, t, a
            while face[x][y] < 0:
                face[x][y] = f
                k += 1
                low = min(low, x)
                x, y = P[x][y], (B[x][y] + 1) % 3
            if (x, y) != (a, t) or k not in (5, 6):
                raise ValueError('A native face is no closed ring of 5 or 6 owners.')
            sizes.append(k)
            least.append(low)
    # Largest enrolled component of owners.
    label = [-1] * n
    counts = []
    for start in range(n):
        if label[start] >= 0:
            continue
        label[start] = len(counts)
        queue, size = deque([start]), 0
        while queue:
            a = queue.popleft()
            size += 1
            for t in range(3):
                b = P[a][t]
                if E[a][t] and label[b] < 0:
                    label[b] = label[start]
                    queue.append(b)
        counts.append(size)
    main = int(np.argmax(counts))
    # Join native faces across every gateway that is no seam of the largest component: abstained gateways and
    # enrolled gateways between owners of a smaller component.
    parent = list(range(len(sizes)))

    def find(u):
        while parent[u] != u:
            parent[u] = parent[parent[u]]
            u = parent[u]
        return u

    for a in range(n):
        for t in range(3):
            if not E[a][t] or label[a] != main:
                u, v = find(face[a][t]), find(face[P[a][t]][B[a][t]])
                if u != v:
                    parent[max(u, v)] = min(u, v)
    root = [find(u) for u in range(len(sizes))]
    # Seams and the incidence matrix.
    gid, rows, cols, vals, seam_owner, seam_slot = {}, [], [], [], [], []
    S = 0
    for a in range(n):
        if label[a] != main:
            continue
        for t in range(3):
            b = P[a][t]
            if E[a][t] and a < b:
                u, v = root[face[a][t]], root[face[b][B[a][t]]]
                if u != v:
                    for g, sign in ((u, 1.0), (v, -1.0)):
                        if g not in gid:
                            gid[g] = len(gid)
                        rows.append(S)
                        cols.append(gid[g])
                        vals.append(sign)
                seam_owner.append(a)
                seam_slot.append(t)
                S += 1
    F = len(gid)
    area = np.zeros(F)
    for f0, r in enumerate(root):
        if r not in gid:
            raise ValueError('A native face lies in no chart face.')
        area[gid[r]] += pentagon_area if sizes[f0] == 5 else 1.0
    C = sp.csr_matrix((vals, (rows, cols)), shape=(S, F))
    two_sided = np.diff(C.indptr) == 2
    seam_faces = np.full((S, 2), -1)
    seam_faces[two_sided, 0] = C.indices[C.indptr[:-1][two_sided]]
    seam_faces[two_sided, 1] = C.indices[C.indptr[:-1][two_sided] + 1]
    # Landmarks: the three native pentagons at the corners of base face 0 (owners 0 .. 4^level - 1),
    # ordered by their least owner. The first holds owner 0.
    block = n // 20
    touching = sorted({f for a in range(block) for f in face[a] if sizes[f] == 5}, key=lambda f: least[f])
    if len(touching) != 3 or least[touching[0]] != 0:
        raise ValueError('Base face 0 does not touch three native pentagons with owner 0 at a corner.')
    return Chart(owners=n, V=int(counts[main]), S=S, F=F, C=C, area=area, two_sided=two_sided, seam_faces=seam_faces,
                 seam_owner=np.asarray(seam_owner), seam_slot=np.asarray(seam_slot),
                 native_pentagons=int(sum(1 for k in sizes if k == 5)), native_hexagons=int(sum(1 for k in sizes if k == 6)),
                 landmark_faces=[gid[root[f]] for f in touching], holds_owner_0=bool(label[0] == main),
                 isolated_owners=int(n - counts[main]), full=bool(full), level=w.get('level'), seed=w.get('seed'),
                 pentagon_area=float(pentagon_area))


def load(level, seed=None, full=False, cache=None, pentagon_area=5.0 / 6.0):
    chart = build(wiring(level, seed, cache), full=full, pentagon_area=pentagon_area)
    report = chart.checks()
    if not report['ok']:
        raise ValueError(f'Chart check failed: {report}')
    return chart
