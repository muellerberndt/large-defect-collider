"""Complete spheres of release 20261203-electric-seams-v1: wiring, declared face chart c2, field step c2/c3.

Inputs are the archived arrays of one level (neighbors, reverse, primary_rows, first_receipts). Nothing here is
an observer reading; the chart and the step are declared pieces of the parent law.

Conventions
  corner (k, a)  owner k, arrival slot a. The face boundary through it leaves k by slot a+1 towards g[k, a+1].
                 So the face of corner (k, s-1) runs along the gateway (k, s) in the direction k -> g[k, s].
  seam           enrolled gateway (primary decision != 3) inside observer 0's enrolled component,
                 oriented from the lower owner index to the higher.
  chart face     native faces merged across every gateway that is no seam; area = corners / 6.
  C[seam, face]  +1 for the face that runs along the seam orientation, -1 for the face that runs against it.
  D[owner, seam] outward reading at the owner: +1 at the lower end, -1 at the higher end.
  priority       the shared ballot priority of an enrolled contact: u16 at primary_rows[k, 8 + 2 s].
"""

from fractions import Fraction
import hashlib
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.sparse import csgraph

SEED = 2026120113
H = Fraction(1, 3)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


def load(observations, level):
    path = Path(observations) / f"level{level}" / f"level{level}-seed{SEED}.npz"
    z = np.load(path, allow_pickle=False)
    out = {k: z[k] for k in z.files}
    out["file"] = f"level{level}/level{level}-seed{SEED}.npz"
    out["sha256"] = sha256(path)
    out["manifest_sha256"] = sha256(Path(observations) / f"level{level}" / "manifest.json")
    return out


class Sphere:
    def __init__(self, arr, full=False):
        g = arr["neighbors"].astype(np.int64)
        v = arr["reverse"].astype(np.int64)
        rows = arr["primary_rows"]
        n = g.shape[0]
        self.n, self.g, self.v, self.full = n, g, v, full
        dec = (rows[:, 4:7] >> 4).astype(np.int64)
        prio = np.ascontiguousarray(rows[:, 8:14]).view("<u2").astype(np.int64)
        self.dec, self.prio = dec, prio
        # reciprocity and shared decisions
        for s in range(3):
            j, t = g[:, s], v[:, s]
            assert np.all(g[j, t] == np.arange(n)) and np.all(v[j, t] == s)
            assert np.all(dec[j, t] == dec[:, s])
        enrolled = np.ones((n, 3), bool) if full else dec != 3
        self.enrolled = enrolled
        # enrolled component of observer 0
        r, c = np.nonzero(enrolled)
        A = sp.coo_matrix((np.ones(r.size), (r, g[r, c])), shape=(n, n)).tocsr()
        ncomp, lab = csgraph.connected_components(A, directed=False)
        member = lab == lab[0]
        self.member = member
        is_seam = enrolled & member[:, None] & member[g]
        self.is_seam = is_seam
        # corners: union-find via connected components
        corner = np.arange(3 * n).reshape(n, 3)
        nxt_k = np.stack([g[:, (a + 1) % 3] for a in range(3)], 1)
        nxt_a = np.stack([v[:, (a + 1) % 3] for a in range(3)], 1)
        src = corner.reshape(-1)
        dst = (3 * nxt_k + nxt_a).reshape(-1)
        Gn = sp.coo_matrix((np.ones(src.size), (src, dst)), shape=(3 * n, 3 * n))
        nnat, native = csgraph.connected_components(Gn, directed=False)
        sizes = np.bincount(native)
        assert set(np.unique(sizes)) <= {5, 6} and (sizes == 5).sum() == 12 and nnat == n // 2 + 2
        self.native = native
        self.native_size = sizes
        # merge across non-seams: corner (k,s) with corner (g[k,s], v[k,s])
        ks, ss = np.nonzero(~is_seam)
        a1 = 3 * ks + ss
        b1 = 3 * g[ks, ss] + v[ks, ss]
        Gm = sp.coo_matrix((np.ones(src.size + a1.size), (np.r_[src, a1], np.r_[dst, b1])), shape=(3 * n, 3 * n))
        nf, face = csgraph.connected_components(Gm, directed=False)
        self.F = nf
        self.face_of_corner = face
        self.area6 = np.bincount(face, minlength=nf)  # corners per face
        # seams
        ks, ss = np.nonzero(is_seam & (np.arange(n)[:, None] < g))
        js, ts = g[ks, ss], v[ks, ss]
        self.S = ks.size
        self.sa, self.ss_, self.sb, self.st = ks, ss, js, ts
        fp = face[3 * ks + (ss - 1) % 3]   # runs along a -> b
        fm = face[3 * js + (ts - 1) % 3]   # runs along b -> a
        self.fp, self.fm = fp, fm
        self.bridge = fp == fm
        S = self.S
        rowsC = np.r_[np.arange(S), np.arange(S)]
        colsC = np.r_[fp, fm]
        valsC = np.r_[np.ones(S, np.int64), -np.ones(S, np.int64)]
        self.C = sp.csr_matrix((valsC, (rowsC, colsC)), shape=(S, nf), dtype=np.int64)
        self.C.sum_duplicates()
        self.C.eliminate_zeros()
        self.D = sp.csr_matrix((np.r_[np.ones(S, np.int64), -np.ones(S, np.int64)],
                                (np.r_[ks, js], np.r_[np.arange(S), np.arange(S)])), shape=(n, S), dtype=np.int64)
        # seam id per slot, outward sign per slot
        seam_of = -np.ones((n, 3), np.int64)
        sign_of = np.zeros((n, 3), np.int64)
        seam_of[ks, ss] = np.arange(S)
        seam_of[js, ts] = np.arange(S)
        sign_of[ks, ss] = 1
        sign_of[js, ts] = -1
        self.seam_of, self.sign_of = seam_of, sign_of
        self.V = int(member.sum())
        assert self.V - S + nf == 2 or not member.all(), (self.V, S, nf)
        assert int(abs(self.D @ self.C).sum()) == 0  # D C = 0
        self.seam_prio = prio[ks, ss]
        assert np.all(prio[js, ts] == self.seam_prio) or full

    # ---- distances
    def enrolled_distance(self, sources):
        """Breadth-first distance over seams from each source owner (rows)."""
        S = self.S
        A = sp.coo_matrix((np.ones(2 * S), (np.r_[self.sa, self.sb], np.r_[self.sb, self.sa])),
                          shape=(self.n, self.n)).tocsr()
        return csgraph.shortest_path(A, unweighted=True, indices=np.asarray(sources))

    def seam_adjacency(self):
        """Seams sharing a chart face (the field's one-step neighbourhood), including itself."""
        Cabs = abs(self.C).astype(np.int64)
        M = (Cabs @ Cabs.T).tocsr()
        M.data[:] = 1
        return M

    def step_matrix_support(self):
        """Boolean support of the one-count map (E, B) -> (E', B') of the declared step."""
        S, F = self.S, self.F
        Cabs = abs(self.C).astype(np.int64)
        # B' = B - (h/A) C^T E  ; E' = E + h C B'
        I_S = sp.identity(S, dtype=np.int64, format="csr")
        I_F = sp.identity(F, dtype=np.int64, format="csr")
        BB = I_F
        BE = Cabs.T
        EB = Cabs @ BB
        EE = I_S + Cabs @ BE
        top = sp.hstack([EE, EB])
        bot = sp.hstack([BE, BB])
        M = sp.vstack([top, bot]).tocsr()
        M.data[:] = 1
        return M


def modinv(a, p):
    return pow(int(a) % p, p - 2, p)


class ModStep:
    """The declared step modulo a prime p: B' = B - (h/A) C^T E ; E' = E + h C B'."""

    def __init__(self, sph, p):
        self.p = p
        self.C = sph.C.astype(np.int64)
        self.CT = self.C.T.tocsr()
        h = modinv(3, p)
        # h / A = (1/3) * 6 / corners = 2 / corners
        self.hA = np.array([2 * modinv(c, p) % p for c in sph.area6], dtype=np.int64)
        self.h = h

    def step(self, E, B):
        p = self.p
        CE = (self.CT @ E) % p
        B = (B - (self.hA[:, None] * CE) % p) % p if E.ndim == 2 else (B - (self.hA * CE) % p) % p
        CB = (self.C @ B) % p
        E = (E + (self.h * CB) % p) % p
        return E, B


def exact_step(sph, E, B):
    """Exact rational step on dict-sparse vectors (E: seam -> Fraction, B: face -> Fraction)."""
    C = sph.C
    CT = sph.CT if hasattr(sph, "CT") else C.T.tocsr()
    sph.CT = CT
    newB = dict(B)
    touched = set()
    for s, e in E.items():
        if e == 0:
            continue
        for k in range(C.indptr[s], C.indptr[s + 1]):
            f, c = int(C.indices[k]), int(C.data[k])
            newB[f] = newB.get(f, Fraction(0)) - H * Fraction(6, int(sph.area6[f])) * c * e
            touched.add(f)
    newE = dict(E)
    for f in touched | {f for f, b in newB.items() if b != 0}:
        b = newB.get(f, Fraction(0))
        if b == 0:
            continue
        for k in range(CT.indptr[f], CT.indptr[f + 1]):
            s, c = int(CT.indices[k]), int(CT.data[k])
            newE[s] = newE.get(s, Fraction(0)) + H * c * b
    return newE, newB
