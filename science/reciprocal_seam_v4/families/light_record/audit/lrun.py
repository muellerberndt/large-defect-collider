"""Joint step on archived groups: own run code on the verified Fock field engine.

One count n (layer (n-1) mod P of the v4 priority rule over the released contacts):
  release on every seam  prod_e exp(-i[E_e^2/108 + g chi_e (I - S_e)])
  then the magnetic half prod_f exp(-i h Phi_f^2/(2 kappa A_f)).
E = E_L(word) + E_T.  E_L = D^+ rho(word): archived settled charges of every home,
the released lowers at their word positions, uniform background -Q/V.  E_T in the
26 transverse normal modes, starting in the c5 vacuum (no displacement).
Active contact with the lower on it: 2x2 mixing with d = Delta(2 E_e + Delta)/216,
E_e = E_L,e(word) + X_e (operator); the move writes Delta on E_e, i.e. Delta*P_T e_e
on the transverse coordinates.  Equal neutral labels on a contact: S = I, no term.

usage: lrun.py ARCHIVE OUT.json N T --released i [j] [--nomag]
"""
import argparse, json, time, itertools
import numpy as np
from achart import Sphere
from afock import Field, KAPPA, H
from astation import kamp
from lgroups import labels, groups

QL = -3


class Joint:
    def __init__(self, sph, lab, q, G, released, N, nomag=False):
        self.sph, self.G, self.rel, self.N, self.nomag = sph, G, released, N, nomag
        w, U, c = sph.modes()
        self.c = c
        self.f = Field(w, c, N)
        self.q0 = q.astype(float).copy()
        # positions: list of homes per released group, start at archived lower
        self.paths = [G[i]["path"] for i in released]
        self.words = list(itertools.product(*[range(3) for _ in released]))
        self.widx = {wd: k for k, wd in enumerate(self.words)}
        self.w0 = tuple(p.index(G[i]["lower"]) for p, i in zip(self.paths, released))
        self.Dp = np.linalg.pinv(sph.D)
        self.EL = np.array([self.coulomb(wd) for wd in self.words])
        self.ELsq = (self.EL ** 2).sum(1)
        # layers: v4 rule over the released contacts by priority
        contacts = sorted((int(sph.seam_rank[e]), int(e), si) for si, i in enumerate(released) for e in G[i]["seams"])
        ready, layers = {}, []
        for r, e, si in contacts:
            a, b = sph.seam_ends[e]
            L = max(ready.get(a, 0), ready.get(b, 0))
            while len(layers) <= L:
                layers.append([])
            layers[L].append((si, e)); ready[a] = ready[b] = L + 1
        self.layers = layers
    def rho(self, wd):
        r = self.q0.copy()
        for si, p in enumerate(wd):
            for k, h in enumerate(self.paths[si]):
                r[h] = QL if k == p else 0.0
        # the released homes held their archived labels: lower -3, neutrals 0
        r -= r.sum() / len(r)
        return r

    def coulomb(self, wd):
        r = self.rho(wd)
        E = self.Dp @ r
        assert np.abs(self.sph.D @ E - r).max() < 1e-9
        return E

    def hop(self, si, e, wd):
        a, b = self.sph.seam_ends[e]
        pos = self.paths[si][wd[si]]
        if pos not in (a, b):
            return None                      # lower elsewhere: equal neutral labels, S = I
        other = b if pos == a else a
        nw = list(wd); nw[si] = self.paths[si].index(other)
        Delta = 3 if pos == a else -3        # E_e -> E_e + q(other) - q(lower) oriented a->b
        return tuple(nw), Delta

    def step(self, psi, n):
        L = self.layers[(n - 1) % len(self.layers)]
        for si, e in L:
            new = np.zeros_like(psi); touched = np.zeros(len(self.words), bool)
            for k, wd in enumerate(self.words):
                h = self.hop(si, e, wd)
                if h is None:
                    continue
                tgt, Dl = h
                if self.nomag:
                    stay, move = self.apply_K_ip(e, Dl, self.EL[k, e], Dl * self.c[e], n - 1, psi[k][None, :])
                else:
                    stay, move = self.f.apply_K(e, Dl, self.EL[k, e], Dl * self.c[e], psi[k][None, :])
                new[k] += stay[0]; new[self.widx[tgt]] += move[0]; touched[k] = True
            new[~touched] += psi[~touched]
            psi = new
        psi = psi * np.exp(-1j * self.ELsq / 108)[:, None]
        if not self.nomag:
            psi = psi * self.f.free[None, :]
        return psi

    def apply_K_ip(self, e, Delta, ELe, delta, m, psi):
        """No magnetic half, interaction picture w.r.t. the transverse electric half El_T^m.
        El_T^-m T_delta El_T^m = T_delta exp(i m beta (2 delta.Q + |delta|^2)), beta = 1/108,
        = D(gamma_m) with gamma_m = -i delta conj(y)/kappa + i lambda conj(z), lambda = 2 m beta delta
        (the two phases cancel).  The final El_T^n leaves word probabilities unchanged."""
        f = self.f
        alpha = f.alpha(e)
        o = f.ops(("A", e), alpha)
        lam = 2 * m * delta / 108.0
        gam = -1j * delta * np.conj(f.y) / KAPPA + 1j * lam * np.conj(f.z)
        Gb = f.fock.lower(np.conj(gam)); Gd = Gb.getH().tocsr()
        ag = np.sum(alpha * gam); g2 = np.sum(abs(gam) ** 2)
        fa = lambda x: kamp(Delta * (2 * (ELe + x) + Delta) / 216)[0]
        fb = lambda x: kamp(Delta * (2 * (ELe + x) + Delta) / 216)[1]
        stay = f.apply_normal(o, f.hcoef(fa, o["sig"]), psi)
        t = f.exp_low(Gb, psi, -1.0)
        t = f.apply_normal(o, f.hcoef(fb, o["sig"], -np.conj(ag)), t)
        t = f.exp_low(Gd, t, 1.0)
        return stay, np.exp(-g2 / 2) * t

    def _unused(self, psi):
        return psi

    def run(self, T):
        psi = np.zeros((len(self.words), self.f.fock.dim), complex)
        psi[self.widx[self.w0], 0] = 1.0
        out = {"norm": [], "P": [[] for _ in self.rel], "quanta": []}
        for n in range(1, T + 1):
            psi = self.step(psi, n)
            pw = np.sum(abs(psi) ** 2, axis=1)
            out["norm"].append(float(pw.sum()))
            for si in range(len(self.rel)):
                P = np.zeros(3)
                for k, wd in enumerate(self.words):
                    P[wd[si]] += pw[k]
                out["P"][si].append(P.tolist())
            pn = np.bincount(self.f.fock.ntot, weights=np.sum(abs(psi) ** 2, axis=0), minlength=self.N + 1)
            out["quanta"].append(pn.tolist())
        return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("archive"); ap.add_argument("out"); ap.add_argument("N", type=int); ap.add_argument("T", type=int)
    ap.add_argument("--released", type=int, nargs="+", required=True)
    ap.add_argument("--nomag", action="store_true")
    ap.add_argument("--held-at", nargs=2, type=int, default=None, metavar=("GROUP", "HOME"),
                    help="hold group GROUP with its lower at HOME (static relocation diagnostic)")
    a = ap.parse_args()
    sph = Sphere(a.archive)
    lab, q, payload = labels(a.archive)
    G = groups(sph, lab, payload=payload)
    if a.held_at:
        g, home = a.held_at
        assert home in G[g]["path"] and g not in a.released
        q = q.copy()
        for h in G[g]["path"]:
            q[h] = 0
        q[home] = QL
    t0 = time.time()
    J = Joint(sph, lab, q, G, a.released, a.N, nomag=a.nomag)
    res = J.run(a.T)
    res.update(manifest_sha256=sph.manifest_sha, N=a.N, T=a.T, released=a.released, nomag=a.nomag, held_at=a.held_at,
               homes=J.paths, start=[J.paths[s][p] for s, p in enumerate(J.w0)],
               layers=[[(si, int(e), [int(x) for x in sph.seam_ends[e]]) for si, e in L] for L in J.layers],
               static_E_on_contacts={str(int(e)): float(J.EL[J.widx[J.w0], e]) for i in a.released for e in G[i]["seams"]},
               fock_dim=J.f.fock.dim, seconds=time.time() - t0)
    json.dump(res, open(a.out, "w"))
    print(a.out, "dim", J.f.fock.dim, "secs %.1f" % res["seconds"], "lost at T %.3e" % (1 - res["norm"][-1]))
