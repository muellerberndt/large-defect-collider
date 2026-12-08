"""Strict pairs coupled to the quantized field of the registered step: closed forms.

Derivation: NOTES.md. Conventions fixed here and validated by validate.py.

Field. Seam readings E (thirds of the charge unit), face readings b, flux Phi_f = A_f b_f. One step with h:
    b' = b - (h/A) C^T E ,  E' = E + h C b'.
On the Gauss sector of a charge configuration E = E_G + C q with C^T E_G = 0 (E_G is fixed by the charges and
never moves) and the step reads  Phi' = Phi - h C^T C q ,  q' = q + h Phi'/A.
Bracket [q_f, Phi_g] = i kappa delta_fg, symplectic form sigma((q,Phi),(q',Phi')) = q.Phi' - q'.Phi.
Step unitary U = exp(-i(h/2kappa) Phi^T A^-1 Phi) exp(-i(h/2kappa) E^T E): the electric factor acts on the state
first. In the Heisenberg picture U* R U = S R with S the classical step.
Modes: M = A^-1/2 C^T C A^-1/2 = sum_j w_j u_j u_j^T, x = A^1/2 q, pi = A^-1/2 Phi. Mode j turns by the angle
phi_j per step, cos phi_j = 1 - h^2 w_j/2. The step conserves H_eff = sum_j (pibar_j^2 + Om_j^2 x_j^2)/2 with the
time-symmetric momentum pibar = pi - (h/2) w x and Om_j^2 = w_j (1 - h^2 w_j/4). The vacuum of the step is the
ground state of H_eff on the modes with w_j > 0. The uniform mode is unobservable and the total flux is zero.

Birth. The moved code word w1 displaces the stored reading of one seam by d = +-3 e_s at fixed b. Split
d = d_G + d_C with d_G in ker C^T (Coulomb, the gradient field of the moved charge) and d_C = C dq in range C
(radiative). The field part is the Weyl operator W(d) = exp(-i dq.Phi/kappa): a shift of q at fixed Phi. It
also shifts pibar by -(h/2) w x. Coherent amplitude of mode j:
    alpha_j = xi_j (Om_j - i h w_j/2)/sqrt(2 kappa Om_j),  xi_j = c_j/w_j,  c_j = u_j^T A^-1/2 C^T d,
    kappa |alpha_j|^2 = g_j = c_j^2/(2 w_j Om_j).
Dressed birth (|w0>|vac> - |w1> W(d)|vac>)/sqrt 2. Phase reader after n steps:
    p(n) = (1 + V cos Theta)/2,  V = exp(-Gamma),  Theta = n theta_G + Phi_r,
    Gamma(n) = (1/kappa) sum_j g_j (1 - cos n phi_j),   Phi_r(n) = (1/kappa) sum_j g_j sin n phi_j,
    theta_G = (h/2kappa)(|E_bg + d_G|^2 - |E_bg|^2).
Local form of the phase (exact): Theta(n) = (h/2kappa) sum_{m<n} <d, E_m> with E_m the classical field
stepped from E_0 = E_bg + d, b_0 = 0.
"""
from fractions import Fraction
from math import gcd

import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sla

H = 1.0 / 3.0
LINK = 3            # link displacement of the moved word, thirds of the charge unit
LOG3 = float(np.log(3.0))


class Field:
    """Modes, vacuum and classical step of one chart. Diagnostic of the computation."""

    def __init__(self, chart, h=H):
        self.chart, self.h = chart, float(h)
        self.A = chart.area.astype(float)
        self.sA = np.sqrt(self.A)
        self.C = chart.C.tocsr()
        self.Ct = chart.C.T.tocsr()
        self.Gm = chart.G.tocsr()
        K = self.C @ sp.diags(1.0 / self.sA)
        self.M = (K.T @ K).toarray()
        w, U = np.linalg.eigh(self.M)
        self.w_all, self.U_all = w, U
        scale = max(1.0, float(w[-1]))
        if chart.F > 1 and (abs(w[0]) > 1e-9 * scale or w[1] < 1e-9 * scale):
            raise ValueError('The chart needs exactly one uniform mode.')
        if self.h ** 2 * w[-1] >= 4.0:
            raise ValueError('The step is unstable on this chart: h^2 w_max = %.4f.' % (self.h ** 2 * w[-1]))
        self.w = w[1:].copy()
        self.U = U[:, 1:].copy()
        self.weff = self.w * (1.0 - self.h ** 2 * self.w / 4.0)
        self.Om = np.sqrt(self.weff)
        self.phi = 2.0 * np.arcsin(self.h * np.sqrt(self.w) / 2.0)
        self._lu = None

    # ---- kicks -------------------------------------------------------------------------------------------
    def kick(self, seam, displacement=LINK):
        d = np.zeros(self.chart.S)
        d[seam] = displacement
        return d

    def mode_kick(self, D):
        """c_j = u_j^T A^-1/2 C^T d for each column d of D."""
        D = np.asarray(D, dtype=float)
        return self.U.T @ ((self.Ct @ D) / (self.sA[:, None] if D.ndim == 2 else self.sA))

    def weights(self, c, pibar=True):
        """g_j = kappa |alpha_j|^2. pibar=False drops the shift of the time-symmetric momentum (a wrong form,
        kept for the negative control)."""
        c = np.asarray(c, dtype=float)
        w, Om = (self.w[:, None], self.Om[:, None]) if c.ndim == 2 else (self.w, self.Om)
        return c * c / (2.0 * w * Om) if pibar else c * c * Om / (2.0 * w * w)

    def cross_weights(self, cA, cB):
        return cA * cB / (2.0 * self.w * self.Om)

    def series(self, g, n):
        """Gamma(n) kappa and Phi_r(n) kappa for step counts n. g: (modes,) or (modes, k)."""
        n = np.atleast_1d(np.asarray(n, dtype=float))
        ang = np.outer(n, self.phi)
        return (1.0 - np.cos(ang)) @ g, np.sin(ang) @ g

    # ---- Coulomb part ------------------------------------------------------------------------------------
    def potential(self, rho):
        """Solve L pot = rho for neutral columns rho on the owners (L = G^T G), first owner grounded."""
        if self._lu is None:
            self._L = (self.Gm.T @ self.Gm).tocsc()
            self._lu = sla.splu(self._L[1:, 1:].tocsc())
        pot = np.zeros_like(rho, dtype=float)
        pot[1:] = self._lu.solve(np.ascontiguousarray(rho[1:], dtype=float))
        return pot

    def coulomb(self, D):
        """Coulomb part d_G of each column of D: the gradient field with the divergence of d (Gauss)."""
        D = np.asarray(D, dtype=float)
        rho = self.Gm.T @ D
        pot = self.potential(rho)
        DG = self.Gm @ pot
        resid = float(np.abs(self._L @ pot - rho).max()) if rho.size else 0.0
        return DG, pot, resid

    def green_columns(self, idx):
        """Columns of the pseudo-inverse of L for the owners idx: the potential of one unit charge on the
        uniform neutralizing background, with zero mean."""
        rho = np.full((self.chart.V, len(idx)), -1.0 / self.chart.V)
        rho[np.asarray(idx), np.arange(len(idx))] += 1.0
        pot = self.potential(rho)
        return pot - pot.mean(axis=0)

    def shares(self, D):
        """|d_G|^2 and |d_C|^2 of each column: Poisson route and mode route, with their largest difference."""
        D = np.asarray(D, dtype=float)
        DG, _, resid = self.coulomb(D)
        dG2 = (DG * DG).sum(axis=0)
        dC2 = ((D - DG) ** 2).sum(axis=0)
        c = self.mode_kick(D)
        dC2_modes = (c * c / (self.w[:, None] if c.ndim == 2 else self.w)).sum(axis=0)
        return dict(dG2=dG2, dC2=dC2, dC2_modes=dC2_modes, DG=DG, c=c, poisson_residual=resid,
                    route_difference=float(np.abs(dC2 - dC2_modes).max()),
                    curl_of_coulomb=float(np.abs(self.Ct @ DG).max()))

    def radiative_share_all_seams(self):
        """|P_C e_s|^2 for every seam s (the share of a unit link kick that radiates). Its sum is F - 1."""
        KU = (self.C @ sp.diags(1.0 / self.sA)) @ self.U
        return (KU * KU / self.w[None, :]).sum(axis=1)

    # ---- classical step ----------------------------------------------------------------------------------
    def step(self, E, b):
        b = b - self.h * (self.Ct @ E) / (self.A[:, None] if E.ndim == 2 else self.A)
        E = E + self.h * (self.C @ b)
        return E, b

    def classical(self, E0, steps, watch=None, keep=False):
        """Plain float step from E_0, b_0 = 0. Returns the readings E_m on the watched seams for m = 0..steps-1
        (shape steps x len(watch) [x columns]) and, with keep, the lists of E_m and b_m for m = 0..steps."""
        E = np.array(E0, dtype=float)
        b = np.zeros((self.chart.F,) + E.shape[1:])
        seen, Es, bs = [], [E.copy()], [b.copy()]
        for _ in range(steps):
            if watch is not None:
                seen.append(E[watch].copy())
            E, b = self.step(E, b)
            if keep:
                Es.append(E.copy())
                bs.append(b.copy())
        return (np.array(seen) if watch is not None else None), (Es, bs) if keep else (E, b)

    # ---- vacuum of the step ------------------------------------------------------------------------------
    def vacuum(self):
        """Covariance of the vacuum at kappa = 1 in the stored variables: X = <q q>, Z = <{q, Phi}>/2, P = <Phi Phi>."""
        U, s = self.U, self.sA
        X = (U / (2.0 * self.Om)) @ U.T / np.outer(s, s)
        Z = (U * (self.h * self.w / (4.0 * self.Om))) @ U.T * np.outer(1.0 / s, s)
        P = (U * (self.w / (2.0 * self.Om))) @ U.T * np.outer(s, s)
        return X, Z, P

    def vacuum_checks(self):
        """Step invariance of the covariance and purity on the reduced space, largest absolute deviations."""
        X, Z, P = self.vacuum()
        F, h = self.chart.F, self.h
        CtC = (self.Ct @ self.C).toarray()
        Ainv = np.diag(1.0 / self.A)
        # S on (q, Phi): Phi' = Phi - h CtC q ; q' = q + h A^-1 Phi'
        S = np.block([[np.eye(F) - h * h * Ainv @ CtC, h * Ainv], [-h * CtC, np.eye(F)]])
        Sig = np.block([[X, Z], [Z.T, P]])
        J = np.block([[np.zeros((F, F)), np.eye(F)], [-np.eye(F), np.zeros((F, F))]])
        invariance = float(np.abs(S @ Sig @ S.T - Sig).max())
        symplectic = float(np.abs(S @ J @ S.T - J).max())
        # purity: (Sig J)^2 = -1/4 on the reduced space (zero on the uniform mode and the total flux)
        Pq = (self.U / self.sA[:, None]) @ (self.U * self.sA[:, None]).T    # projector on q without its uniform mode
        Pp = (self.U * self.sA[:, None]) @ (self.U / self.sA[:, None]).T    # projector on Phi without the total flux
        R = np.block([[Pq, np.zeros((F, F))], [np.zeros((F, F)), Pp]])
        SJ = Sig @ J
        purity = float(np.abs(SJ @ SJ + 0.25 * R).max())
        return dict(invariance=invariance, symplectic=symplectic, purity=purity)

    def gram(self, d, steps, dG2=None):
        """Weyl Gram form of the vacuum overlap K(n) = <W(d) vac | U^n W(d) vac>, n = 1..steps, from the plain
        classical step and the vacuum covariance:
            K = exp[(i/2kappa) sigma(z, S^n z) - (1/4kappa) Q(S^n z - z)],
            sigma(z, S^n z) = h n |d_G|^2 - h sum_{m<n} <d, E_m>,   Q(e) = 2 (J e)^T Sigma_1 (J e).
        Returns kappa*log|K| and kappa*arg K."""
        X, Z, P = self.vacuum()
        if dG2 is None:
            dG2 = float(self.shares(d[:, None])['dG2'][0])
        E, b = np.array(d, dtype=float), np.zeros(self.chart.F)
        dq = np.zeros(self.chart.F)
        acc, logabs, arg = 0.0, [], []
        for n in range(1, steps + 1):
            acc += float(d @ E)
            E, b = self.step(E, b)
            dq = dq + self.h * b              # q_n - q_0 up to the uniform mode
            dPhi = self.A * b
            quad = float(dPhi @ X @ dPhi - 2.0 * dPhi @ (Z @ dq) + dq @ P @ dq)
            sigma = self.h * n * dG2 - self.h * acc
            logabs.append(-0.5 * quad)
            arg.append(0.5 * sigma)
        return np.array(logabs), np.array(arg)

    # ---- light-defined sky -------------------------------------------------------------------------------
    def sky(self):
        """Directions of the faces from the three lowest modes, and the light radius R/c in steps."""
        tri = self.U[:, 0:3] / self.sA[:, None]
        dirs = tri / np.linalg.norm(tri, axis=1)[:, None]
        phi1 = self.phi[0:3]
        return dict(faces=dirs, phi1=phi1, radius_steps=float(np.sqrt(2.0) / phi1.mean()),
                    speed2_area_units=float(self.w[0:3].mean() * self.A.sum() / (8.0 * np.pi)),
                    triplet_spread=float((self.w[2] - self.w[0]) / self.w[0:3].mean()))

    def owner_directions(self, owners, faces):
        """Direction of an owner: the normalized mean of the directions of the faces at its three corners."""
        v = faces[self.chart.face_of_dart[np.asarray(owners)]].sum(axis=-2)
        return v / np.linalg.norm(v, axis=-1)[..., None]

    def coulomb_sky(self, sweeps=80):
        """Directions of the owners from the three lowest modes of the Coulomb operator L = G^T G.
        Subspace iteration with the grounded solve, started from the light-sky directions of the owners.
        Returns the directions (row per chart owner), the three eigenvalues and the residual |L X - X lam|."""
        own = self.chart.owners
        X = self.owner_directions(own, self.sky()['faces'])
        L = (self.Gm.T @ self.Gm).tocsr()
        for _ in range(sweeps):
            X = X - X.mean(axis=0)
            X = self.potential(X)
            X = X - X.mean(axis=0)
            X, _ = np.linalg.qr(X)
        lam, R = np.linalg.eigh(X.T @ (L @ X))
        X = X @ R
        resid = float(np.abs(L @ X - X * lam).max())
        return X / np.linalg.norm(X, axis=1)[:, None], lam, resid


# ---- exact first cross terms ---------------------------------------------------------------------------------
class ScaledStep:
    """The plain step with h = 1/3 in integers. Readings carry the common denominator of their step:
        E_m = e_m / (3L)^m ,  b_m = beta_m / (3^(m-1) L^m) ,  L the least common multiple of the corner counts,
        beta_{m+1} = 3L beta_m - (2L/c_f) (C^T e_m)_f ,  e_{m+1} = 3L e_m + C beta_{m+1}
    (h/A_f = 2/c_f). A bridge seam has a zero row of C: its reading never moves and it moves no face."""

    def __init__(self, chart):
        L = 1
        for k in chart.corners.tolist():
            L = L * k // gcd(L, k)
        self.L, self.three_L = L, 3 * L
        self.mult = [2 * (L // k) for k in chart.corners.tolist()]
        self.live = (~chart.bridge).tolist()
        self.left, self.right = chart.left.tolist(), chart.right.tolist()
        self.face_seams = [[] for _ in range(chart.F)]
        for s in np.flatnonzero(~chart.bridge).tolist():
            self.face_seams[self.left[s]].append((s, True))
            self.face_seams[self.right[s]].append((s, False))

    def first_nonzero(self, seam, kick, watch, steps):
        """Kick of `kick` thirds on `seam` with b_0 = 0. For every watched seam: the least m < steps with E_m != 0
        at that seam, the reading E_m there and the sum of the readings E_0 .. E_(m-1) there, both as Fractions;
        (-1, None, sum up to m = steps - 1) when every reading up to m = steps - 1 is zero. The step stops once
        every watched seam is decided."""
        out = {}
        pending = {s for s in watch if self.live[s] or s == seam}
        for s in set(watch) - pending:                 # a bridge reading never moves from zero
            out[s] = (-1, None, Fraction(0))
        e, beta, three_L = {seam: int(kick)}, {}, self.three_L
        total = dict.fromkeys(pending, 0)              # sum of the readings E_0 .. E_(m-1), times (3L)^m
        read = 0                                       # steps whose readings entered the sums
        for m in range(steps):
            for s in list(pending):
                value = e.get(s, 0)
                if value:
                    out[s] = (m, Fraction(value, three_L ** m), Fraction(total[s], three_L ** m))
                    pending.discard(s)
                else:
                    total[s] = (total[s] + value) * three_L
            read = m + 1
            if not pending or m == steps - 1:
                break
            faces = set(beta)
            for s in e:
                if self.live[s]:
                    faces.add(self.left[s])
                    faces.add(self.right[s])
            nbeta = {}
            for f in faces:
                circ = 0
                for s, plus in self.face_seams[f]:
                    v = e.get(s)
                    if v:
                        circ += v if plus else -v
                v = three_L * beta.get(f, 0) - self.mult[f] * circ
                if v:
                    nbeta[f] = v
            ne = {s: three_L * v for s, v in e.items()}
            for f, v in nbeta.items():
                for s, plus in self.face_seams[f]:
                    ne[s] = ne.get(s, 0) + (v if plus else -v)
            e = {s: v for s, v in ne.items() if v}
            beta = nbeta
        for s in pending:
            out[s] = (-1, None, Fraction(total[s], three_L ** read))
        return out


def first_cross_terms(chart, seams, kicks, A, B, steps):
    """The first nonzero term of the cross phase chi_AB(n) kappa = h sum_{m<n} <d_A, E_m^B> of each pair of pairs
    (A[i], B[i]) in exact arithmetic: the plain step from the kick of B, read at the seam of A. Returns first[i] =
    m + 1 for the least m with <d_A, E_m^B> != 0 (the step count at which chi_AB first differs from zero; -1 when
    the term is zero at every m < steps), term[i] = <d_A, E_m^B> at that m (a Fraction, None for -1) and
    before[i] = sum_{j<m} <d_A, E_j^B> (a Fraction: chi_AB kappa / h at the step before the first term)."""
    if any(float(k) != int(k) for k in kicks):
        raise ValueError('The exact step takes kicks of whole thirds.')
    step = ScaledStep(chart)
    first = np.full(len(A), -1, dtype=np.int64)
    term, before = [None] * len(A), [None] * len(A)
    rows = {}
    for i, b in enumerate(np.asarray(B).tolist()):
        rows.setdefault(b, []).append(i)
    for b, idx in rows.items():
        watch = sorted({int(seams[A[i]]) for i in idx})
        found = step.first_nonzero(int(seams[b]), int(kicks[b]), watch, steps)
        for i in idx:
            m, value, total = found[int(seams[A[i]])]
            kick = int(kicks[A[i]])
            before[i] = kick * total
            if m >= 0:
                first[i] = m + 1
                term[i] = kick * value
    return first, term, before


# ---- exact Coulomb share on small charts -------------------------------------------------------------------
def exact_coulomb_share(chart, seam):
    """|d_G|^2/9 of a kick on `seam` as an exact rational: the effective resistance between its two owners."""
    V = chart.V
    L = [[Fraction(0)] * V for _ in range(V)]
    for a, b in chart.owner_index[chart.seams].tolist():
        L[a][a] += 1
        L[b][b] += 1
        L[a][b] -= 1
        L[b][a] -= 1
    a, b = chart.owner_index[chart.seams[seam]].tolist()
    # ground owner b, solve L phi = e_a on the rest by fraction elimination
    keep = [v for v in range(V) if v != b]
    n = len(keep)
    Mx = [[L[i][j] for j in keep] + [Fraction(1 if i == a else 0)] for i in keep]
    for col in range(n):
        piv = next(r for r in range(col, n) if Mx[r][col] != 0)
        Mx[col], Mx[piv] = Mx[piv], Mx[col]
        inv = 1 / Mx[col][col]
        Mx[col] = [v * inv for v in Mx[col]]
        for r in range(n):
            if r != col and Mx[r][col] != 0:
                f = Mx[r][col]
                Mx[r] = [x - f * y for x, y in zip(Mx[r], Mx[col])]
    return Mx[keep.index(a)][n]


# ---- readings of one pair -----------------------------------------------------------------------------------
def hit(V, theta, reader=0.0):
    """Hit probability of the echo reader with reader phase chi: (1 + V cos(Theta - chi))/2.
    chi = 0 is the phase reader, chi = pi/2 the quadrature reader."""
    return 0.5 * (1.0 + V * np.cos(theta - reader))


def overlap_from_quadratures(p, pq, n, theta_G):
    """Complex vacuum overlap K(n) from the two readings and the Coulomb rate: K = conj(z) exp(i n theta_G),
    z = (2p - 1) + i (2 p_q - 1) = V exp(i Theta)."""
    return np.conj((2.0 * p - 1.0) + 1j * (2.0 * pq - 1.0)) * np.exp(1j * n * theta_G)


# ---- two pairs -----------------------------------------------------------------------------------------------
def joint(thA, thB, chi, GA, GB, GAB, readers=(0.0, 0.0)):
    """Joint statistics of the two echo readers. Branch (a,b) carries the phase a thA + b thB + a b chi and two
    branches that differ by (da,db) overlap with exp(-(da^2 GA + db^2 GB + 2 da db GAB)).
    Returns p[i][j] with index 0 = hit, 1 = complement, first index reader A."""
    out = np.zeros((2, 2))
    branches = [(0, 0), (0, 1), (1, 0), (1, 1)]
    for i, sA in enumerate((1.0, -1.0)):
        for j, sB in enumerate((1.0, -1.0)):
            f = [(sA * np.exp(1j * readers[0])) ** a * (sB * np.exp(1j * readers[1])) ** b
                 * np.exp(-1j * (a * thA + b * thB + a * b * chi)) for a, b in branches]
            tot = 0.0
            for k, (a, b) in enumerate(branches):
                for l, (a2, b2) in enumerate(branches):
                    da, db = a2 - a, b2 - b
                    tot += (np.conj(f[k]) * f[l] * np.exp(-(da * da * GA + db * db * GB + 2 * da * db * GAB))).real
            out[i, j] = tot / 16.0
    return out


def connected(thA, thB, chi, GA, GB, GAB, readers=(0.0, 0.0)):
    """C_AB = p(hit,hit) - p_A(hit) p_B(hit) and the marginals."""
    p = joint(thA, thB, chi, GA, GB, GAB, readers)
    pA, pB = p[0].sum(), p[:, 0].sum()
    return float(p[0, 0] - pA * pB), float(pA), float(pB), p


def connected_closed(thA, thB, chi, GA, GB, GAB):
    """Closed form of C_AB for the two phase readers (readers = (0,0)), vectorized."""
    VA, VB = np.exp(-GA), np.exp(-GB)
    pA = 0.5 + 0.25 * VA * (np.cos(thA) + np.cos(thA + chi))
    pB = 0.5 + 0.25 * VB * (np.cos(thB) + np.cos(thB + chi))
    pAB = 0.25 + 0.125 * VA * (np.cos(thA) + np.cos(thA + chi)) + 0.125 * VB * (np.cos(thB) + np.cos(thB + chi)) \
        + 0.125 * VA * VB * (np.exp(-2.0 * GAB) * np.cos(thA + thB + chi) + np.exp(2.0 * GAB) * np.cos(thA - thB))
    return pAB - pA * pB, pA, pB, pAB


# ---- small fits ------------------------------------------------------------------------------------------------
def line_fit(x, y):
    """Least squares y = slope x + intercept with standard errors from the residuals."""
    x, y = np.asarray(x, dtype=float), np.asarray(y, dtype=float)
    A = np.vstack([x, np.ones_like(x)]).T
    coef, *_ = np.linalg.lstsq(A, y, rcond=None)
    res = y - A @ coef
    dof = max(len(x) - 2, 1)
    cov = np.linalg.inv(A.T @ A) * float(res @ res) / dof
    return dict(slope=float(coef[0]), intercept=float(coef[1]), slope_se=float(np.sqrt(cov[0, 0])),
                intercept_se=float(np.sqrt(cov[1, 1])), covariance=float(cov[0, 1]),
                rms=float(np.sqrt(res @ res / len(x))), points=int(len(x)))


def line_value(fit, x):
    """Value of a fitted line at x with its standard error from the covariance of the two coefficients."""
    var = fit['slope_se'] ** 2 * x * x + 2.0 * fit['covariance'] * x + fit['intercept_se'] ** 2
    return fit['slope'] * x + fit['intercept'], float(np.sqrt(max(var, 0.0)))
