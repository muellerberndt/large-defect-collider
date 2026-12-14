"""Declared face chart c2 around a seam of the Level 202 r13952 cut.

Reads the archived neighbours, reverse slots and primary decisions with memory
maps. Faces are the orbits of the native rotation (leave by slot a+1 after
arriving by slot a), merged across every gateway that carries no seam
(decision 3, abstention). The area of a face is its corner count over six.
Seams are oriented from the lower archive row to the higher one, which is
also the lower native offset (keys are sorted). C[seam, face] is +1 when the
face boundary runs along the seam orientation and -1 against it.
"""

from collections import deque
from hashlib import sha256
import json
from pathlib import Path

import numpy as np
import scipy.sparse as sp

N = 296040529
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
SOURCE = Path(
    "/Volumes/My Passport/OPH Universes/Reciprocal Seam v4/"
    "20261213-v4-r13952-01/observations/level202-r13952"
)


def require(ok, what):
    if not ok:
        raise ValueError(what)


def digest(path):
    h = sha256()
    with Path(path).open("rb") as f:
        while chunk := f.read(8 << 20):
            h.update(chunk)
    return h.hexdigest()


class Archive:
    def __init__(self, source=SOURCE):
        self.source = Path(source)
        require(digest(self.source / "manifest.json") == MANIFEST, "manifest")
        m = self.source / "material"
        self.g = np.memmap(m / "neighbors.u32", "<u4", "r", shape=(N, 3))
        self.v = np.memmap(m / "reverse.u8", "u1", "r", shape=(N, 3))
        self.core = np.memmap(m / "core-mask.u8", "u1", "r", shape=(N,))
        self.rows = np.memmap(m / "rows.u8", "u1", "r", shape=(N, 48))
        self.e = np.memmap(m / "electric.i8", "i1", "r", shape=(N, 8))
        self.keys = np.memmap(m / "keys.u64", "<u8", "r", shape=(N,))
        self.ports = np.memmap(m / "ports.u8", "u1", "r", shape=(N, 3))

    def row_of(self, key):
        r = int(np.searchsorted(self.keys, np.uint64(key)))
        require(r < N and int(self.keys[r]) == key, "unknown offset")
        return r

    def owners(self, seeds, hops):
        """All owners within `hops` gateways (seams or abstentions) of the seeds."""
        dist = {int(s): 0 for s in seeds}
        q = deque(dist)
        while q:
            i = q.popleft()
            d = dist[i]
            if d >= hops:
                continue
            for s in range(3):
                j = int(self.g[i, s])
                # Halo owners carry no primary decisions; the chart stops there.
                if j >= N or not self.core[j] or self.rows[j, 47] != 1:
                    continue
                if j not in dist:
                    dist[j] = d + 1
                    q.append(j)
        return dist


class Chart:
    """Faces, areas, seams and incidence on the owners of one neighbourhood."""

    def __init__(self, arc, owners, enroll_all=False):
        """enroll_all=True supplies the fully enrolled chart on the same geometry
        (control only: every gateway is treated as a seam with zero change)."""
        ids = np.array(sorted(owners), dtype=np.int64)
        self.ids = ids
        pos = {int(r): k for k, r in enumerate(ids)}
        self.pos = pos
        g = np.asarray(arc.g[ids], dtype=np.int64)
        v = np.asarray(arc.v[ids], dtype=np.int64)
        rows = np.asarray(arc.rows[ids])
        e = np.asarray(arc.e[ids], dtype=np.int64)
        core = np.asarray(arc.core[ids])
        self.g, self.v, self.e = g, v, e
        self.keys = np.asarray(arc.keys[ids], dtype=np.int64)
        dec = rows[:, 4:7] >> 4
        self.archived_dec = dec.copy()
        if enroll_all:
            dec = np.zeros_like(dec)
            e = np.where(e == -128, 0, e)
            e = np.zeros_like(e)
        self.enroll_all = enroll_all
        self.dec = dec
        inside = np.array([[int(x) in pos for x in row] for row in g])
        self.inside = inside
        # Native checks on every gateway with both ends present.
        for k, i in enumerate(ids):
            require(core[k] == 1 and rows[k, 47] == 1, "core and certification")
            for s in range(3):
                if not inside[k, s]:
                    continue
                kj = pos[int(g[k, s])]
                t = int(v[k, s])
                require(t < 3 and g[kj, t] == i and v[kj, t] == s, "reciprocity")
                require(dec[k, s] == dec[kj, t], "shared decision")
                if dec[k, s] == 3:
                    require(e[k, s] == -128 and e[kj, t] == -128, "abstention")
                else:
                    require(dec[k, s] in (0, 1), "decision")
                    require(e[k, s] == -e[kj, t] or enroll_all, "opposite readings")
                    require(dec[k, s] == 1 or e[k, s] == 0, "quiet seam")
        n = len(ids)
        # Corner (k, a): arrival slot a, departure slot a+1. Union-find on corners.
        parent = np.arange(3 * n)

        def find(x):
            root = x
            while parent[root] != root:
                root = parent[root]
            while parent[x] != root:
                parent[x], x = root, parent[x]
            return root

        def union(a, b):
            ra, rb = find(a), find(b)
            if ra != rb:
                parent[max(ra, rb)] = min(ra, rb)

        complete_corner = np.zeros(3 * n, bool)
        elementary = {}
        orbit_lengths = []
        orbits = []
        for k in range(n):
            for a in range(3):
                c0 = 3 * k + a
                if c0 in elementary:
                    continue
                cyc = [c0]
                kk, aa = k, a
                ok = True
                for _ in range(64):
                    s = (aa + 1) % 3
                    if not inside[kk, s]:
                        ok = False
                        break
                    kk, aa = pos[int(g[kk, s])], int(v[kk, s])
                    c = 3 * kk + aa
                    if c == c0:
                        break
                    cyc.append(c)
                else:
                    ok = False
                if not ok:
                    continue
                orbit_lengths.append(len(cyc))
                orbits.append(cyc)
                for c in cyc:
                    elementary[c] = c0
                    complete_corner[c] = True
                    union(c0, c)
        self.orbit_lengths = np.bincount(orbit_lengths)
        # Merge across abstained gateways.
        for k in range(n):
            for s in range(3):
                if inside[k, s] and dec[k, s] == 3:
                    kj, t = pos[int(g[k, s])], int(v[k, s])
                    union(3 * kj + t, 3 * k + s)
        roots = np.array([find(c) for c in range(3 * n)])
        # A chart face is complete when every corner of its class lies in a
        # complete elementary orbit and no corner of the class is missing.
        incomplete = set(roots[~complete_corner].tolist())
        for k in range(n):
            for s in range(3):
                if not inside[k, s]:
                    incomplete.add(roots[3 * k + s])
                    incomplete.add(roots[3 * k + (s - 1) % 3])
        uniq, inverse, counts = np.unique(roots, return_inverse=True, return_counts=True)
        self.face_of_corner = inverse
        self.hex_corners = orbits
        self.hex_face = np.array([inverse[c[0]] for c in orbits], dtype=np.int64)
        self.area = counts / 6.0
        self.corners = counts
        self.complete = np.array([u not in incomplete for u in uniq])
        # Seams: gateways with decision 0 or 1, oriented from lower row to higher.
        seams, rowsC, colsC, vals = [], [], [], []
        for k in range(n):
            i = int(ids[k])
            for s in range(3):
                if not inside[k, s] or dec[k, s] == 3:
                    continue
                j = int(g[k, s])
                if j < i:
                    continue
                kj, t = pos[j], int(v[k, s])
                sid = len(seams)
                seams.append((k, s, kj, t))
                fp = inverse[3 * k + (s - 1) % 3]  # runs k -> kj
                fm = inverse[3 * kj + (t - 1) % 3]  # runs kj -> k
                rowsC += [sid, sid]
                colsC += [fp, fm]
                vals += [1, -1]
        self.seams = np.array(seams, dtype=np.int64)
        self.C = sp.csr_matrix(
            (vals, (rowsC, colsC)), shape=(len(seams), len(uniq)), dtype=np.int64
        )
        self.C.sum_duplicates()
        self.C.eliminate_zeros()
        # Divergence D (owners x seams): outward flux at the lower-row end.
        k0, k1 = self.seams[:, 0], self.seams[:, 2]
        m = len(seams)
        self.D = sp.csr_matrix(
            (np.r_[np.ones(m), -np.ones(m)], (np.r_[k0, k1], np.r_[np.arange(m), np.arange(m)])),
            shape=(n, m),
        )
        self.seam_index = {}
        for sid, (k, s, kj, t) in enumerate(self.seams):
            self.seam_index[(int(ids[k]), int(ids[kj]))] = (sid, 1)
            self.seam_index[(int(ids[kj]), int(ids[k]))] = (sid, -1)
        # Archived primary change on each seam, outward from the lower row.
        self.measured = np.array([e[k, s] for k, s, _, _ in self.seams], dtype=np.int64)

    def develop(self, start_row):
        """Plane positions of owners from the native rotation (face spacing 1).

        Slot s of owner k points along theta_k + 120 s degrees. Crossing a
        gateway from (k, s) to (j, t) gives theta_j = theta_k + 120 (s - t) + 180.
        Every gateway between developed owners is checked for consistency.
        """
        a = 1 / np.sqrt(3)
        n = len(self.ids)
        pos = np.full((n, 2), np.nan)
        ang = np.full(n, np.nan)
        k0 = self.pos[int(start_row)]
        pos[k0] = 0.0
        ang[k0] = 0.0
        q = deque([k0])
        while q:
            k = q.popleft()
            for s in range(3):
                if not self.inside[k, s]:
                    continue
                j, t = self.pos[int(self.g[k, s])], int(self.v[k, s])
                th = np.radians(ang[k] + 120 * s)
                p = pos[k] + a * np.array([np.cos(th), np.sin(th)])
                aj = (ang[k] + 120 * (s - t) + 180) % 360
                if np.isnan(ang[j]):
                    pos[j], ang[j] = p, aj
                    q.append(j)
                else:
                    require(np.allclose(pos[j], p, atol=1e-9), "flat development")
                    require(abs(((ang[j] - aj + 180) % 360) - 180) < 1e-9, "slot frame")
        self.xy = pos
        self.theta = ang
        return pos

    def seam(self, a_row, b_row):
        """Seam id and sign of the reading a -> b."""
        return self.seam_index[(int(a_row), int(b_row))]

    def faces_of_seam(self, sid):
        col = self.C[sid].indices
        return [int(c) for c in col]

    def face_rings(self, start_faces, rmax):
        """Ring of each face in the chart face adjacency (shared seams)."""
        if not hasattr(self, "_adj"):
            Cabs = abs(self.C)
            self._adj = (Cabs.T @ Cabs).tocsr()
        ip, ix = self._adj.indptr, self._adj.indices
        ring = {int(f): 0 for f in start_faces}
        frontier = list(ring)
        for r in range(1, rmax + 1):
            nxt = []
            for f in frontier:
                for f2 in ix[ip[f]:ip[f + 1]]:
                    f2 = int(f2)
                    if f2 not in ring:
                        ring[f2] = r
                        nxt.append(f2)
            frontier = nxt
        return ring
