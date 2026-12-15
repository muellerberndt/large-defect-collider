"""Audit chart: enrolled component of owner 0 on a complete sphere (own code).

Archive layout used: neighbors.u32 (n,3), reverse.u8 (n,3), rows.u8 (n,48) with
status = rows[:,4+s] >> 4 (3 = abstained) and rank = rows[:,8+2s] + 256 rows[:,9+2s].
"""
import hashlib, json
from pathlib import Path
import numpy as np


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


class Sphere:
    def __init__(self, src):
        src = Path(src)
        m = src / "material"
        self.src = src
        self.manifest_sha = sha(src / "manifest.json")
        self.g = np.fromfile(m / "neighbors.u32", "<u4").reshape(-1, 3).astype(np.int64)
        self.v = np.fromfile(m / "reverse.u8", "u1").reshape(-1, 3).astype(np.int64)
        rows = np.fromfile(m / "rows.u8", "u1").reshape(-1, 48)
        self.status = (rows[:, 4:7] >> 4).astype(int)
        self.rank = rows[:, 8:14:2].astype(int) + 256 * rows[:, 9:14:2].astype(int)
        n = self.n = len(self.g)
        # reciprocity
        for a in range(n):
            for s in range(3):
                b, t = self.g[a, s], self.v[a, s]
                assert self.g[b, t] == a and self.v[b, t] == s
                assert self.status[a, s] == self.status[b, t]
                assert self.rank[a, s] == self.rank[b, t]
        self.enr = self.status != 3
        # component of owner 0
        dist = -np.ones(n, int); dist[0] = 0; fr = [0]
        while fr:
            nx = []
            for a in fr:
                for s in range(3):
                    if self.enr[a, s]:
                        b = self.g[a, s]
                        if dist[b] < 0:
                            dist[b] = dist[a] + 1; nx.append(b)
            fr = nx
        self.hops0 = dist
        member = dist >= 0
        # native faces: dart 3a+s -> 3*g[a,s] + (v[a,s]+1)%3
        step = (3 * self.g + (self.v + 1) % 3).ravel()
        lab = -np.ones(3 * n, int); nf = 0
        for d0 in range(3 * n):
            if lab[d0] >= 0:
                continue
            d = d0
            while lab[d] < 0:
                lab[d] = nf; d = step[d]
            nf += 1
        self.native = lab
        sizes = np.bincount(lab)
        assert nf == n // 2 + 2 and (sizes == 5).sum() == 12 and set(sizes) <= {5, 6}
        # seams: enrolled gateways with both ends in component
        partner = (3 * self.g + self.v).ravel()
        seam_darts = [3 * a + s for a in range(n) for s in range(3)
                      if self.enr[a, s] and member[a] and a < self.g[a, s]]
        isseam = np.zeros(3 * n, bool)
        for d in seam_darts:
            isseam[d] = isseam[partner[d]] = True
        # union native faces across non-seam gateways
        par = list(range(nf))
        def find(x):
            while par[x] != x:
                par[x] = par[par[x]]; x = par[x]
            return x
        for d in range(3 * n):
            if not isseam[d]:
                ra, rb = find(lab[d]), find(lab[partner[d]])
                if ra != rb:
                    par[max(ra, rb)] = min(ra, rb)
        roots = sorted({find(x) for x in range(nf)})
        rid = {r: k for k, r in enumerate(roots)}
        face_of_native = np.array([rid[find(x)] for x in range(nf)])
        self.face = face_of_native[lab]
        F = self.F = len(roots)
        self.area6 = np.bincount(self.face, minlength=F)
        S = self.S = len(seam_darts)
        self.seam_ends = np.array([(d // 3, self.g[d // 3, d % 3]) for d in seam_darts])
        self.seam_rank = np.array([self.rank[d // 3, d % 3] for d in seam_darts])
        self.seam_dart = np.array(seam_darts)
        C = np.zeros((S, F))
        for k, d in enumerate(seam_darts):
            C[k, self.face[d]] += 1
            C[k, self.face[partner[d]]] -= 1
        self.C = C
        self.bridge = np.all(C == 0, axis=1)
        V = self.V = int(member.sum())
        self.member = member
        D = np.zeros((n, S))
        for k, (a, b) in enumerate(self.seam_ends):
            D[a, k] += 1; D[b, k] -= 1
        self.D = D
        assert V - S + F == 2, (V, S, F)
        assert np.abs(D @ C).max() == 0
        self.seam_index = {}
        for k, (a, b) in enumerate(self.seam_ends):
            self.seam_index[(a, b)] = (k, +1); self.seam_index[(b, a)] = (k, -1)
        # owner adjacency through seams
        self.nbr = {a: [] for a in range(n)}
        for k, (a, b) in enumerate(self.seam_ends):
            self.nbr[a].append(b); self.nbr[b].append(a)

    def modes(self):
        A = self.area6 / 6.0
        Ah = 1 / np.sqrt(A)
        M = (Ah[:, None] * (self.C.T @ self.C)) * Ah[None, :]
        w, U = np.linalg.eigh(M)
        keep = w > 1e-9
        w, U = w[keep], U[:, keep]
        c = (self.C @ (Ah[:, None] * U)) / np.sqrt(w)[None, :]  # seams x modes, orthonormal
        return w, U, c


if __name__ == "__main__":
    import sys
    s = Sphere(sys.argv[1])
    w, U, c = s.modes()
    print("owners", s.n, "component", s.V, "seams", s.S, "faces", s.F, "bridges", int(s.bridge.sum()))
    print("modes", len(w), "max w", w.max(), "w", np.round(w, 4))
    print("orthonormal", np.abs(c.T @ c - np.eye(len(w))).max())
    print("area6", s.area6)
    # integer identity 3*corners - 2 C^T C = N^T N with N owner x face corner count
    Nmat = np.zeros((s.n, s.F), int)
    for d in range(3 * s.n):
        Nmat[d // 3, s.face[d]] += 1
    lhs = 3 * np.diag(s.area6) - 2 * (s.C.T @ s.C)
    print("identity 3*corners-2CtC == NtN:", np.array_equal(lhs.astype(int), Nmat.T @ Nmat))
    print("phi max", 2 * np.arcsin(np.sqrt(w.max()) / 6), "pi/3", np.pi / 3)
