"""Tiny charts for item 1: a tree (registered path) and a ladder with two closed faces.

Two representations on the ladder:
  (i) my Fock engine (normal modes, normal-ordered K, split U = U_free . Coulomb . K);
 (ii) an independent grid code: face potentials a1, a2 (gauge a3 = 0) on a periodic grid,
      U_M = exp(-i H_M) of the FULL generator (sum E^2/108 + g(I - S)) by dense eigh, no split,
      U_B by FFT, vacuum = lowest eigenvector of the quantized conserved form of the step.
"""
import itertools, json, sys
import numpy as np
from scipy.linalg import expm, eigh, null_space
from afock import Field, H, KAPPA
from astation import G, kamp, Station, Config
from arun import Run


# ---------------------------------------------------------------- (a) tree: registered path
def tree_check():
    q = {0: 0, 1: 1, 2: 1, 3: 1, 4: 0, 5: -3}
    owners = (0, 12, 16)
    res = {}
    for edges in ([(16, 12), (0, 16)], [(12, 16), (16, 0)]):
        for flux0 in ((-1, -2), (1, 2), (-1, 2), (1, -2)):
            # words: labels at owners; field on edges fixed by conservation from the initial word
            init = {0: 5, 16: 1, 12: 1}
            def ext(lab, fl):
                x = {o: q[lab[o]] for o in owners}
                for (a, b), E in zip(edges, fl):
                    x[a] -= E; x[b] += E
                return x
            X0 = ext(init, flux0)
            # enumerate reachable words via swaps
            words = {tuple(init[o] for o in owners): flux0}
            stack = [dict(init)]
            while stack:
                lab = stack.pop(); fl = words[tuple(lab[o] for o in owners)]
                for k, (a, b) in enumerate(edges):
                    nl = dict(lab); nl[a], nl[b] = lab[b], lab[a]
                    nf = list(fl); nf[k] = fl[k] + q[lab[b]] - q[lab[a]]
                    key = tuple(nl[o] for o in owners)
                    if key not in words:
                        assert ext(nl, nf) == X0
                        words[key] = tuple(nf); stack.append(nl)
            keys = list(words); idx = {k: i for i, k in enumerate(keys)}
            n = len(keys)
            E2 = np.array([sum(x * x for x in words[k]) / 108 for k in keys])
            def Hm(active):
                Hm_ = np.diag(E2).astype(complex)
                for kk in active:
                    a, b = edges[kk]
                    for k in keys:
                        lab = dict(zip(owners, k)); nl = dict(lab); nl[a], nl[b] = lab[b], lab[a]
                        j = idx[tuple(nl[o] for o in owners)]; i = idx[k]
                        Hm_[i, i] += G; Hm_[j, i] -= G
                return Hm_
            # layers: priority 6 for 16-12 (edge index of 16-12), 25 for 0-16
            k1 = [i for i, e in enumerate(edges) if set(e) == {16, 12}][0]
            k2 = 1 - k1
            Us = [expm(-1j * Hm([k1])), expm(-1j * Hm([k2]))]
            # split form: U_E K with my kamp
            def split(active):
                U = np.zeros((n, n), complex)
                kk = active[0]; a, b = edges[kk]
                for k in keys:
                    lab = dict(zip(owners, k)); i = idx[k]
                    if lab[a] == lab[b]:
                        U[i, i] += 1; continue
                    nl = dict(lab); nl[a], nl[b] = lab[b], lab[a]; j = idx[tuple(nl[o] for o in owners)]
                    Dl = q[lab[b]] - q[lab[a]]; Ee = words[k][kk]
                    am, bm = kamp(Dl * (2 * Ee + Dl) / 216)
                    U[i, i] += am; U[j, i] += bm
                return np.exp(-1j * E2)[:, None] * U
            Ss = [split([k1]), split([k2])]
            v = np.zeros(n, complex); v[idx[(5, 1, 1)]] = 1
            vs = v.copy(); rows = []
            for c in range(4):
                v = Us[c % 2] @ v; vs = Ss[c % 2] @ vs
                p12 = sum(abs(v[idx[k]]) ** 2 for k in keys if dict(zip(owners, k))[12] == 5)
                rows.append(p12)
            res[str((edges, flux0))] = dict(P12=rows, split_vs_expm=float(np.abs(v - vs).max()))
    return res


# ---------------------------------------------------------------- (b) ladder
class Ladder:
    def __init__(self, areas=(1.0, 5 / 6, 2.0)):
        self.n = 6
        self.seam_ends = np.array([(0, 1), (1, 2), (3, 4), (4, 5), (0, 3), (1, 4), (2, 5)])
        self.S = 7; self.F = 3
        cyc = {0: [0, 1, 4, 3], 1: [1, 2, 5, 4], 2: [0, 3, 4, 5, 2, 1]}
        C = np.zeros((7, 3))
        for f, cy in cyc.items():
            for i in range(len(cy)):
                a, b = cy[i], cy[(i + 1) % len(cy)]
                for k, (x, y) in enumerate(self.seam_ends):
                    if (x, y) == (a, b): C[k, f] += 1
                    if (x, y) == (b, a): C[k, f] -= 1
        self.C = C
        self.area = np.array(areas)
        D = np.zeros((6, 7))
        for k, (a, b) in enumerate(self.seam_ends):
            D[a, k] += 1; D[b, k] -= 1
        self.D = D
        assert np.abs(D @ C).max() == 0
        self.bridge = np.all(C == 0, axis=1)
        self.seam_rank = np.array([1, 2, 3, 4, 5, 6, 7])
        self.seam_index = {}
        self.nbr = {a: [] for a in range(6)}
        for k, (a, b) in enumerate(self.seam_ends):
            self.seam_index[(a, b)] = (k, 1); self.seam_index[(b, a)] = (k, -1)
            self.nbr[a].append(b); self.nbr[b].append(a)

    def modes(self):
        A = self.area; Ah = 1 / np.sqrt(A)
        M = (Ah[:, None] * (self.C.T @ self.C)) * Ah[None, :]
        w, U = np.linalg.eigh(M); keep = w > 1e-9; w, U = w[keep], U[:, keep]
        c = (self.C @ (Ah[:, None] * U)) / np.sqrt(w)[None, :]
        return w, U, c


class Grid:
    def __init__(self, lad, ng, span, EL_words, station_seams, hop):
        self.lad = lad
        C = lad.C; Cp = C[:, :2]; self.Cp = Cp
        A = lad.area
        self.W = Cp.T @ Cp
        self.K = np.diag(1 / A[:2]) + np.ones((2, 2)) / A[2]
        x = np.linspace(-span, span, ng, endpoint=False); dx = x[1] - x[0]
        self.x = x; self.ng = ng
        k = 2 * np.pi * np.fft.fftfreq(ng, d=dx)
        self.k = k
        A1, A2 = np.meshgrid(x, x, indexing="ij")
        self.a = np.stack([A1.ravel(), A2.ravel()], 1)        # grid points x 2
        K1, K2 = np.meshgrid(k, k, indexing="ij")
        self.kk = np.stack([K1.ravel(), K2.ravel()], 1)
        # Phi = -i kappa d/da  -> in Fourier: Phi = kappa * k
        Phi = KAPPA * self.kk
        self.UB = np.exp(-1j * (H / KAPPA) * 0.5 * np.einsum("ni,ij,nj->n", Phi, self.K, Phi))
        self.EL = EL_words; self.nw = len(EL_words)
        self.ET = self.a @ Cp.T                                 # grid x seams
        self.hop = hop

    def fft(self, psi):
        return np.fft.fft2(psi.reshape(self.ng, self.ng)).ravel()

    def ifft(self, psi):
        return np.fft.ifft2(psi.reshape(self.ng, self.ng)).ravel()

    def shift_matrix(self, da):
        """Dense translation a -> a + da on the periodic grid (spectral)."""
        F = np.fft.fft(np.eye(self.ng), axis=0)
        Fi = np.fft.ifft(np.eye(self.ng), axis=0)
        T1 = Fi @ np.diag(np.exp(-1j * self.k * da[0])) @ F
        T2 = Fi @ np.diag(np.exp(-1j * self.k * da[1])) @ F
        return np.kron(T1, T2)

    def da_of(self, seam, Delta):
        return np.linalg.solve(self.W, self.Cp.T @ (Delta * np.eye(self.lad.S)[seam]))

    def UM(self, active):
        """exp(-i H_M) by dense eigh of the full generator (no split)."""
        ng2 = self.ng ** 2; nw = self.nw
        Hd = np.zeros(nw * ng2)
        for wi in range(nw):
            E = self.EL[wi][None, :] + self.ET
            Hd[wi * ng2:(wi + 1) * ng2] = (E ** 2).sum(1) / 108
        Hm = np.diag(Hd).astype(complex)
        for (si, e) in active:
            for wi in range(nw):
                h = self.hop(si, e, wi)
                if h is None:
                    continue
                wj, Dl = h
                T = self.shift_matrix(self.da_of(e, Dl))
                Hm[wi * ng2:(wi + 1) * ng2, wi * ng2:(wi + 1) * ng2] += G * np.eye(ng2)
                Hm[wj * ng2:(wj + 1) * ng2, wi * ng2:(wi + 1) * ng2] -= G * T
        ev, V = eigh(Hm)
        return (V * np.exp(-1j * ev)[None, :]) @ V.conj().T, np.abs(Hm - Hm.conj().T).max()

    def vacuum(self):
        # classical step on (a, Phi): Phi' = Phi - h W a ; a' = a + h K Phi'
        I2 = np.eye(2); Z = np.zeros((2, 2))
        E1 = np.block([[I2, Z], [-H * self.W, I2]])
        B1 = np.block([[I2, H * self.K], [Z, I2]])
        L = B1 @ E1
        # invariant forms: L^T G L = G
        basis = []
        for i in range(4):
            for j in range(i, 4):
                Gm = np.zeros((4, 4)); Gm[i, j] = Gm[j, i] = 1; basis.append(Gm)
        Mx = np.array([(L.T @ Gm @ L - Gm).ravel() for Gm in basis]).T
        ns = null_space(Mx)
        best = None
        rng = np.random.default_rng(1)
        for _ in range(2000):
            cvec = rng.normal(size=ns.shape[1])
            Gm = sum(ci * sum(nv * b for nv, b in zip(ns[:, k], basis)) for k, ci in enumerate(cvec))
            if np.linalg.eigvalsh(Gm).min() > 0:
                best = Gm; break
            if np.linalg.eigvalsh(-Gm).min() > 0:
                best = -Gm; break
        assert best is not None
        self.Ginv = best
        assert np.abs(L.T @ best @ L - best).max() < 1e-10
        # quantize symmetric: a-a part diag, Phi-Phi part in Fourier, cross terms symmetrized
        ng2 = self.ng ** 2
        Ga, Gp, Gx = best[:2, :2], best[2:, 2:], best[:2, 2:]
        F = np.fft.fft(np.eye(self.ng), axis=0) ; Fi = np.fft.ifft(np.eye(self.ng), axis=0)
        D1 = Fi @ np.diag(KAPPA * self.k) @ F     # Phi on one axis
        I = np.eye(self.ng)
        Ph = [np.kron(D1, I), np.kron(I, D1)]
        Xa = [np.diag(self.a[:, 0]), np.diag(self.a[:, 1])]
        Gop = np.zeros((ng2, ng2), complex)
        for i in range(2):
            for j in range(2):
                Gop += Ga[i, j] * Xa[i] @ Xa[j] + Gp[i, j] * Ph[i] @ Ph[j]
                Gop += Gx[i, j] * (Xa[i] @ Ph[j] + Ph[j] @ Xa[i])
        Gop = (Gop + Gop.conj().T) / 2
        ev, V = eigh(Gop)
        return V[:, 0], ev[:3]


def ladder_check(ng=36, span=None, T=12, Nf=16):
    lad = Ladder()
    w, U, c = lad.modes()
    f = Field(w, c, Nf)
    r = Run(lad, f, [(0, 1, 2)], comps=[3, 4, 5])
    cfg = r.cfg
    # Fock engine run, prepared u and also a coherent mixture
    out = {"fock": {}, "grid": {}, "modes_w": w.tolist(), "phi": f.phi.tolist()}
    Pa = np.linalg.solve(lad.C[:, :2].T @ lad.C[:, :2], lad.C[:, :2].T @ c)
    siga = np.sqrt((abs(Pa) ** 2 * abs(f.z)[None, :] ** 2).sum(1)).max()
    span = span or 7.5 * siga
    out["sigma_a"] = float(siga)
    def hop(si, e, wi):
        h = cfg.hop(si, e, cfg.words[wi])
        if h is None:
            return None
        return cfg.widx[h[0]], h[1]
    gr = Grid(lad, ng, span, cfg.EL, None, hop)
    vac, gev = gr.vacuum()
    out["grid_vacuum_eigs"] = gev.tolist()
    UMs = []
    herm = []
    for L in cfg.layers:
        Um, hh = gr.UM(L); UMs.append(Um); herm.append(hh)
    ng2 = ng ** 2
    for prep in ("u", "l", "t"):
        psi = r.prepare([prep])
        v = r.vprep[0]
        # grid preparation
        g = np.zeros((cfg.words.__len__(), ng2), complex)
        for wi, wd in enumerate(cfg.words):
            p = wd[0]
            dvec = r.delta_of(0, p)                      # mode coordinates; convert to seam vector
            dseam = c @ dvec                             # transverse seam vector
            da = np.linalg.solve(gr.W, gr.Cp.T @ dseam)
            g[wi] = v[p] * (gr.shift_matrix(da) @ vac)
        g /= np.linalg.norm(g)
        rf, rg = [], []
        for n in range(T + 1):
            if n:
                psi = r.step(psi, n - 1)
                g = (UMs[(n - 1) % len(UMs)] @ g.ravel()).reshape(len(cfg.words), ng2)
                g = np.array([gr.ifft(gr.UB * gr.fft(row)) for row in g])
            o = r.read(psi, n)
            rf.append(dict(lev=o["lev0"], pos=o["pos0"]))
            # grid readers
            pos = np.sum(abs(g) ** 2, axis=1)
            deltas = [np.linalg.solve(gr.W, gr.Cp.T @ (c @ r.delta_of(0, p))) for p in range(3)]
            rho = np.zeros((3, 3), complex)
            for p in range(3):
                for qq in range(3):
                    T_ = gr.shift_matrix(deltas[qq] - deltas[p])
                    rho[p, qq] = np.vdot(g[qq], T_ @ g[p])
            Lv = r.levels[0]; Vn = np.eye(3, dtype=complex)
            for c_ in range(n):
                Vn = Lv["steps"][c_ % 2] @ Vn
            lev = {}
            for name in ("t", "u", "l"):
                vv = Vn @ Lv["vec"][:, Lv[name]]; vv /= np.linalg.norm(vv)
                lev[name] = float(np.real(vv.conj() @ rho @ vv))
            rg.append(dict(lev=lev, pos=pos.tolist()))
        out["fock"][prep] = rf; out["grid"][prep] = rg
    diff = max(abs(a["lev"][k] - b["lev"][k]) for p in ("u", "l", "t") for a, b in zip(out["fock"][p], out["grid"][p]) for k in a["lev"])
    diffp = max(abs(x - y) for p in ("u", "l", "t") for a, b in zip(out["fock"][p], out["grid"][p]) for x, y in zip(a["pos"], b["pos"]))
    out["max_level_diff"] = diff; out["max_pos_diff"] = diffp; out["hermiticity"] = max(herm)
    # declared step check: no active contact, compare <E_s> with the classical step
    lad_d = r.delta_of(0, 0)
    vec0 = f.displaced_vacuum(lad_d)
    E_cl = c @ lad_d; Bf = np.zeros(3)
    A = lad.area; errs = []
    psi1 = vec0.copy()
    for n in range(10):
        Bf = Bf - (H / A) * (lad.C.T @ E_cl); E_cl = E_cl + H * (lad.C @ Bf)
        psi1 = f.free * psi1
        # <E_s> = sum_j c_j[s] <Q_j>, <Q_j> = 2 Re(z_j <b_j>)
        bj = np.array([np.vdot(psi1, f.fock.b[j] @ psi1) for j in range(len(w))])
        Eq = c @ (2 * np.real(f.z * bj))
        errs.append(float(np.abs(Eq - E_cl).max()))
    out["declared_step_max_err"] = max(errs)
    return out


if __name__ == "__main__":
    res = dict(tree=tree_check())
    for k, v in res["tree"].items():
        print("tree", k, np.round(v["P12"], 9), "split vs expm", v["split_vs_expm"])
    ng = int(sys.argv[1]) if len(sys.argv) > 1 else 32
    lc = ladder_check(ng=ng)
    res["ladder"] = lc
    print("ladder modes w", np.round(lc["modes_w"], 4), "grid vacuum eigs", np.round(lc["grid_vacuum_eigs"], 4))
    print("grid ng", ng, "max |level fock - grid|", lc["max_level_diff"], "max |pos diff|", lc["max_pos_diff"], "hermiticity", lc["hermiticity"])
    print("declared step: max |<E>_fock - classical step|", lc["declared_step_max_err"])
    for p in ("u",):
        for n in (0, 1, 2, 3, 6, 12):
            print(p, n, {k: round(v, 6) for k, v in lc["fock"][p][n]["lev"].items()}, {k: round(v, 6) for k, v in lc["grid"][p][n]["lev"].items()})
    json.dump(res, open(f"tiny_ng{ng}.json", "w"))
