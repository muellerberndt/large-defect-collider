"""Truncated Fock engine for the composed count (own derivation).

Mode j: leapfrog of the declared step on (Q_j, Xt_j), [Q, Xt] = i kappa.
Normal modes b_j with U_free = exp(-i sum phi_j n_j). Q_j = z_j b_j + h.c., Xt_j = y_j b_j + h.c.
P f(X) P and P D(gamma) g(X) P are applied exactly through normal ordering.
"""
from math import comb, factorial
import numpy as np
import scipy.sparse as sp
from numpy.polynomial.hermite_e import hermegauss
from astation import G, kamp

H = 1.0 / 3.0
KAPPA = 18.0


def normal_modes(w):
    """Return phi, z, y per mode; checks orientation and symplecticity."""
    phi = np.empty(len(w)); z = np.empty(len(w), complex); y = np.empty(len(w), complex)
    for j, wj in enumerate(w):
        M = np.array([[1 - H * H * wj, H * wj], [-H, 1.0]])
        ph = np.arccos(1 - H * H * wj / 2)
        ev, vec = np.linalg.eig(M)
        k = np.argmin(abs(ev - np.exp(1j * ph)))
        u = vec[:, k]
        S = np.column_stack([u.real, u.imag])
        det = np.linalg.det(S)
        assert det > 0, "orientation"
        S = S / np.sqrt(det)
        R = np.array([[np.cos(ph), np.sin(ph)], [-np.sin(ph), np.cos(ph)]])
        assert np.allclose(np.linalg.inv(S) @ M @ S, R, atol=1e-12)
        r = np.sqrt(KAPPA / 2)
        z[j] = r * (S[0, 0] - 1j * S[0, 1]); y[j] = r * (S[1, 0] - 1j * S[1, 1])
        assert abs((z[j] * np.conj(y[j]) - np.conj(z[j]) * y[j]) - 1j * KAPPA) < 1e-9
        phi[j] = ph
    return phi, z, y


class Fock:
    def __init__(self, nm, N):
        self.nm, self.N = nm, N
        states = [()]
        # enumerate occupation tuples with total <= N
        def rec(prefix, left, j):
            if j == nm:
                out.append(tuple(prefix)); return
            for k in range(left + 1):
                prefix.append(k); rec(prefix, left - k, j + 1); prefix.pop()
        out = []
        rec([], N, 0)
        self.states = out
        self.index = {s: i for i, s in enumerate(out)}
        self.dim = len(out)
        self.ntot = np.array([sum(s) for s in out])
        occ = np.array(out)
        self.occ = occ
        self.b = []
        for j in range(nm):
            rows, cols, vals = [], [], []
            for i, s in enumerate(out):
                if s[j] > 0:
                    t = list(s); t[j] -= 1
                    rows.append(self.index[tuple(t)]); cols.append(i); vals.append(np.sqrt(s[j]))
            self.b.append(sp.csr_matrix((vals, (rows, cols)), shape=(self.dim, self.dim)))

    def lower(self, coef):
        """Sparse sum_j coef_j b_j."""
        M = coef[0] * self.b[0]
        for j in range(1, self.nm):
            M = M + coef[j] * self.b[j]
        return M.tocsr()


class Field:
    def __init__(self, w, c, N, nherm=96):
        self.w, self.c = w, c
        self.phi, self.z, self.y = normal_modes(w)
        self.fock = Fock(len(w), N)
        self.N = N
        self.free = np.exp(-1j * (self.fock.occ @ self.phi))
        self.xg, wg = hermegauss(nherm)
        self.wg = wg / np.sqrt(2 * np.pi)
        self.cache = {}

    def alpha(self, e):
        return self.c[e] * self.z           # X_e = alpha.b + h.c.

    def gamma(self, delta):
        """Displacement for a Q-shift by delta_j (mode vector)."""
        return -1j * delta * np.conj(self.y) / KAPPA

    def ops(self, key, alpha, gamma=None):
        if key in self.cache:
            return self.cache[key]
        Ab = self.fock.lower(alpha); Ad = Ab.getH().tocsr()
        out = dict(Ab=Ab, Ad=Ad, sig=np.sqrt(np.sum(abs(alpha) ** 2)))
        if gamma is not None:
            Gb = self.fock.lower(np.conj(gamma)); Gd = Gb.getH().tocsr()
            out.update(Gb=Gb, Gd=Gd, g2=np.sum(abs(gamma) ** 2), ag=np.sum(alpha * gamma))
        self.cache[key] = out
        return out

    def hcoef(self, f, sig, shift=0.0):
        """Coefficients of :X^n: for f(X + shift), n = 0..2N."""
        vals = f(sig * self.xg + shift)
        co = []
        for n in range(2 * self.N + 1):
            He = np.polynomial.hermite_e.hermeval(self.xg, [0] * n + [1])
            co.append(np.sum(self.wg * vals * He) / factorial(n) / sig ** n)
        return np.array(co)

    def apply_normal(self, o, co, psi):
        """sum_n co_n :X^n: psi on a block psi[..., dim] (vectors as rows)."""
        N = self.N
        L = [psi]
        for m in range(1, N + 1):
            L.append(L[-1] @ o["Ab"].T)
        R = []
        for j in range(N + 1):
            acc = 0
            for m in range(N + 1):
                if j + m < len(co):
                    acc = acc + co[j + m] * comb(j + m, j) * L[m]
            R.append(acc)
        out = R[N]
        for j in range(N - 1, -1, -1):
            out = R[j] + out @ o["Ad"].T
        return out

    def exp_low(self, M, psi, sign=1.0):
        out = psi; term = psi
        for l in range(1, self.N + 1):
            term = (term @ M.T) * (sign / l); out = out + term
        return out

    def apply_K(self, e, Delta, ELe, delta, psi):
        """Return (stay, move) blocks for words with the lower on seam e."""
        alpha = self.alpha(e)
        gam = self.gamma(delta)
        o = self.ops(("K", e, Delta), alpha, gam)
        fa = lambda x: kamp(Delta * (2 * (ELe + x) + Delta) / 216)[0]
        fb = lambda x: kamp(Delta * (2 * (ELe + x) + Delta) / 216)[1]
        stay = self.apply_normal(o, self.hcoef(fa, o["sig"]), psi)
        # D(gamma) g(X) = e^{-|g|^2/2} e^{gamma b+} g(X - conj(alpha.gamma)) e^{-gamma* b}
        t = self.exp_low(o["Gb"], psi, -1.0)
        t = self.apply_normal(o, self.hcoef(fb, o["sig"], -np.conj(o["ag"])), t)
        t = self.exp_low(o["Gd"], t, 1.0)   # raising exponential, truncated (same series)
        move = np.exp(-o["g2"] / 2) * t
        return stay, move

    def displaced_vacuum(self, delta):
        gam = self.gamma(delta)
        Gd = self.fock.lower(np.conj(gam)).getH().tocsr()
        v = np.zeros(self.fock.dim, complex); v[0] = 1
        v = self.exp_low(Gd, v[None, :], 1.0)[0]
        return np.exp(-np.sum(abs(gam) ** 2) / 2) * v

    def overlap_shift(self, u, v, delta):
        """<u| P D(gamma(delta)) P |v> for vectors u, v."""
        gam = self.gamma(delta)
        Gb = self.fock.lower(np.conj(gam))   # gamma*.b
        lu = self.exp_low(Gb, u[None, :], 1.0)[0]   # e^{+gamma* b} u
        lv = self.exp_low(Gb, v[None, :], -1.0)[0]  # e^{-gamma* b} v
        return np.exp(-np.sum(abs(gam) ** 2) / 2) * np.vdot(lu, lv)
