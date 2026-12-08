"""Vacuum of the face field of a chart, as factors of its covariance.

Field: potential q on faces, flux Phi on faces, E = C q on seams. Dual variables x = A^(1/2) q, pi = A^(-1/2) Phi.
One field step: pi' = pi - h M x, x' = x + h pi', with M = A^(-1/2) C^T C A^(-1/2) and h = 1/3.
The step conserves H_eff = 1/2 pibar^T pibar + 1/2 x^T M_eff x, pibar = pi - (h/2) M x, M_eff = M (1 - h^2 M / 4).
The vacuum is the ground state of H_eff on the modes with nonzero eigenvalue. No regulator enters.
The uniform mode of q is unobservable and the total flux is conserved and central.

Factor form (action unit kappa = 1): q = Af xi and Phibar = Bf eta, with xi and eta independent, each of
covariance 1/2. Af = A^(-1/2) U w^(-1/2), Bf = A^(1/2) U w^(1/2), w = sqrt(eig M_eff), U the eigenvectors.
Phibar = A^(1/2) pibar is the flux centred on the step of q. The flux that the step moves is Phi = Phibar + (h/2) C^T C q.

Second canonical pair of the same state (centring 'potential'): qbar = q - (h/2) Phi / A and the flux Phi that the
step moves, with H_eff = 1/2 pi^T (1 - h^2 M / 4) pi + 1/2 xbar^T M xbar. Its factors take w' = sqrt(w / (1 - h^2 w / 4))
in place of sqrt(eig M_eff). qbar_f is built from the records of face f alone. Phibar_f of a face at the edge of a
cap holds q of the neighbours outside. The two pairs give two cap algebras that differ in the layer at the edge.

Every number of this module is a diagnostic of the computation. One step of the field is no reading of a clock.
"""
import copy
import hashlib
import os

import numpy as np
import scipy.linalg as sl
import scipy.sparse as sp
import scipy.sparse.linalg as spl

H = 1.0 / 3.0
LATTICE = (2.0 / np.sqrt(3.0)) ** 0.5   # distance between the centres of two neighbouring hexagonal faces (hexagon area 1)
DUAL = LATTICE / np.sqrt(3.0)           # length of the face side that one seam crosses
C_LATTICE = 3.0 ** 0.25                 # wave speed of the fully enrolled screen in sqrt(hexagon area) per time unit
PURITY_LIMIT = 1e-12                    # largest defect of X P = 1/4 on random columns that a decomposition may leave


class Vacuum:
    """Ground state of H_eff for stiffness L (faces x faces), face areas, step h and an optional mass term.

    mass2 > 0 adds mass2 to M (used by the conformal control). regulator > 0 adds it to M_eff and keeps the
    uniform mode (used only by the negative control of the verifier). driver names the LAPACK routine of the
    decomposition. When absent the routine is evr, and evd on a chart where evr leaves X P = 1/4 with a defect
    above PURITY_LIMIT."""

    def __init__(self, stiffness, area, h=H, mass2=0.0, regulator=0.0, cache=None, driver=None):
        self.L = sp.csr_matrix(stiffness)
        self.area = np.asarray(area, float)
        self.s = np.sqrt(self.area)
        self.h, self.mass2, self.regulator = float(h), float(mass2), float(regulator)
        self.F = len(self.area)
        self._adopt(*self._decompose(cache, driver=driver))
        if driver is None and self.purity_on_columns() > PURITY_LIMIT:
            # evr can leave the eigenvectors of close modes oblique. Divide and conquer (evd) keeps them orthonormal.
            self._adopt(*self._decompose(cache, driver='evd'))

    def _adopt(self, w, U, driver):
        h = self.h
        self.driver = driver
        if h * h * w[-1] >= 4.0:
            raise ValueError('The step is unstable on this chart.')
        self.w_all = w
        keep_all = self.mass2 > 0.0 or self.regulator > 0.0
        if not keep_all and not (abs(w[0]) < 1e-9 * w[-1] and w[1] > 1e-7 * w[-1]):
            raise ValueError('The chart has no single uniform mode.')
        first = 0 if keep_all else 1
        self.w = w[first:]
        self.weff = self.w * (1.0 - h * h * self.w / 4.0) + self.regulator
        self.omega = np.sqrt(self.weff)
        self.U = U[:, first:]
        self.n = self.U.shape[1]
        self.gauge = not keep_all
        self.centring = 'flux'

    def with_centring(self, centring):
        """The same state in the stated canonical pair: 'flux' (q, Phibar) or 'potential' (qbar, Phi)."""
        other = copy.copy(self)
        other.centring = centring
        if centring == 'flux':
            other.omega = np.sqrt(self.weff)
        elif centring == 'potential':
            other.omega = np.sqrt(self.w / (1.0 - self.h * self.h * self.w / 4.0) + self.regulator)
        else:
            raise ValueError('centring is flux or potential')
        return other

    def raw_covariance(self):
        """Covariance of the records (q, Phi) of one step, from the canonical pair of this object (dense)."""
        everything = np.arange(self.F)
        X, P = self.Xq(everything), self.Pf(everything)
        if self.centring == 'flux':        # Phi = Phibar + (h/2) L q
            half = 0.5 * self.h * (self.L @ X)
            return np.block([[X, half.T], [half, P + 0.5 * self.h * (self.L @ half.T)]])
        half = 0.5 * self.h * P / self.area[:, None]   # q = qbar + (h/2) Phi / A
        return np.block([[X + 0.5 * self.h * half / self.area[None, :], half], [half.T, P]])

    def _decompose(self, cache, driver=None):
        """Eigenvalues and eigenvectors of M and the LAPACK driver that gave them (evr when none is stated).
        A stated driver replaces the file in the cache."""
        D = sp.diags(1.0 / self.s)
        K = (D @ self.L @ D).tocsr()
        key = hashlib.sha256()
        for part in (K.indptr, K.indices, K.data, self.area, np.array([self.mass2])):
            key.update(np.ascontiguousarray(part).tobytes())
        path = os.path.join(cache, f'eig_{key.hexdigest()[:20]}.npz') if cache and self.F > 3000 else None
        if path and os.path.exists(path) and driver is None:
            saved = np.load(path)
            return saved['w'], saved['U'], str(saved['driver']) if 'driver' in saved else 'evr'
        M = K.toarray()
        if self.mass2:
            M[np.diag_indices(self.F)] += self.mass2
        w, U = sl.eigh(M, overwrite_a=True, check_finite=False, driver=driver)
        if path:
            os.makedirs(cache, exist_ok=True)
            np.savez(path, w=w, U=U, driver=np.array(driver or 'evr'))
        return w, U, driver or 'evr'

    # Factor rows of a set of faces.
    def A_rows(self, faces):
        faces = np.asarray(faces, dtype=np.intp)   # an index array: the rows below are a copy of U
        rows = self.U[faces]
        rows /= np.sqrt(self.omega)
        rows /= self.s[faces][:, None]
        return rows

    def B_rows(self, faces):
        faces = np.asarray(faces, dtype=np.intp)
        rows = self.U[faces]
        rows *= np.sqrt(self.omega)
        rows *= self.s[faces][:, None]
        return rows

    def Xq(self, rows, cols=None):
        """<q q> between two sets of faces. The uniform mode is absent: only differences of q are readings."""
        a = self.A_rows(rows)
        return 0.5 * a @ (a.T if cols is None else self.A_rows(cols).T)

    def Pf(self, rows, cols=None):
        """<Phibar Phibar> between two sets of faces."""
        b = self.B_rows(rows)
        return 0.5 * b @ (b.T if cols is None else self.B_rows(cols).T)

    def apply_Xq(self, v):
        return 0.5 * (self.U @ ((self.U.T @ (v / self.s)) / self.omega)) / self.s

    def apply_Pf(self, v):
        return 0.5 * (self.U @ ((self.U.T @ (v * self.s)) * self.omega)) * self.s

    # Light: the three lowest modes define the sky and the light radius.
    def sky(self):
        """Unit direction of every face from the three lowest modes."""
        tri = self.U[:, :3] / self.s[:, None]
        return tri / np.linalg.norm(tri, axis=1)[:, None]

    def light(self):
        """Light radius R/c in time units of H_eff from the l = 1 triplet: omega_1^2 = 2 c^2 / R^2."""
        low = self.weff[:6]
        r_over_c = float(np.sqrt(2.0 / low[:3].mean()))
        r_geo = float(np.sqrt(self.area.sum() / (4.0 * np.pi)))
        return dict(R_over_c=r_over_c, R_over_c_ticks=r_over_c / self.h if self.h else None, R_geo=r_geo,
                    c_light=r_geo / r_over_c, c_light_over_c_lattice=r_geo / r_over_c / C_LATTICE,
                    triplet=[float(v) for v in low[:3]], next=float(low[3]),
                    triplet_split=float((low[2] - low[0]) / low[:3].mean()),
                    step_angle_l1=float(np.arcsin(self.h * np.sqrt(low[:3].mean()))) if self.h else None,
                    lattice_lengths_per_radian=r_geo / LATTICE)

    # Checks of the state.
    def purity_defect(self):
        """max |X P - 1/4 (1 - u0 u0^T)| in dual variables; dense up to 3000 faces, random columns above."""
        if self.F > 3000:
            return self.purity_on_columns()
        u0 = self.s / np.sqrt(self.area.sum()) if self.gauge else np.zeros(self.F)
        X = 0.5 * (self.U / self.omega) @ self.U.T
        P = 0.5 * (self.U * self.omega) @ self.U.T
        return float(np.abs(X @ P - 0.25 * (np.eye(self.F) - np.outer(u0, u0))).max())

    def purity_on_columns(self, probes=24, seed=7):
        """max |(X P - 1/4 (1 - u0 u0^T)) Z| on random columns Z with standard normal entries."""
        u0 = self.s / np.sqrt(self.area.sum()) if self.gauge else np.zeros(self.F)
        Z = np.random.default_rng(seed).standard_normal((self.F, probes))
        XP = 0.25 * self.U @ (self.U.T @ Z)   # X (P Z) with the diagonal factors cancelling exactly
        PZ = 0.5 * self.U @ ((self.U.T @ Z) * self.omega[:, None])
        XPZ = 0.5 * self.U @ ((self.U.T @ PZ) / self.omega[:, None])
        target = 0.25 * (Z - np.outer(u0, u0 @ Z))
        return float(max(np.abs(XPZ - target).max(), np.abs(XP - target).max()))

    def step_defect(self, L=None, area=None, h=None):
        """Change of the covariance of (q, Phi) under one field step of the chart (L, area), relative to its
        largest entry. The covariance is this vacuum's. Dense up to 3000 faces."""
        L = self.L if L is None else sp.csr_matrix(L)
        area = self.area if area is None else np.asarray(area, float)
        h = self.h if h is None else h
        if self.F > 3000:
            raise ValueError('Use factor_step_defect above 3000 faces.')
        cov = self.raw_covariance()
        cov = 0.5 * (cov + cov.T)
        eye = sp.identity(self.F, format='csr')
        inv_area = sp.diags(1.0 / area)
        step = sp.bmat([[eye - h * h * (inv_area @ L), h * inv_area], [-h * L, eye]], format='csr')
        moved = step @ (step @ cov).T
        return float(np.abs(moved - cov).max() / np.abs(cov).max())

    def factor_step_defect(self, chunk=512):
        """The same statement in factor form: the step maps the factor columns of mode k onto a rotation of
        them by the angle t_k, sin t_k = h omega_k, cos t_k = 1 - h^2 w_k / 2. Works at every size."""
        h, worst, scale = self.h, 0.0, 0.0
        cos, sin = 1.0 - h * h * self.w / 2.0, h * self.omega
        for start in range(0, self.n, chunk):
            cols = slice(start, start + chunk)
            a = (self.U[:, cols] / np.sqrt(self.omega[cols])) / self.s[:, None]
            b = (self.U[:, cols] * np.sqrt(self.omega[cols])) * self.s[:, None]
            la = self.L @ a
            # Column of xi_k: (q, Phi) = (a, (h/2) L a). Column of eta_k: (0, b).
            q1, f1 = a - 0.5 * h * h * la / self.area[:, None], -0.5 * h * la
            q2, f2 = h * b / self.area[:, None], b
            c, s_ = cos[cols], sin[cols]
            worst = max(worst, np.abs(q1 - c * a).max(), np.abs(f1 - (c * 0.5 * h * la - s_ * b)).max(),
                        np.abs(q2 - s_ * a).max(), np.abs(f2 - (s_ * 0.5 * h * la + c * b)).max())
            scale = max(scale, np.abs(a).max(), np.abs(b).max())
        return float(worst / scale)


def screen_vacuum(chart, cache=None, regulator=0.0, driver=None):
    """Vacuum of the face field on a chart of the screen."""
    return Vacuum(chart.C.T @ chart.C, chart.area, h=H, regulator=regulator, cache=cache, driver=driver)


class LocalLight:
    """Local speed of light on the sky of a chart, from the same stiffness and areas that generate the step.

    Around a sky point the light-speed tensor is T = sum_s k(s) dn_s dn_s^T / sum_f k(f) A_f, with dn_s the sky
    difference of the two faces of seam s and k a von Mises kernel of the stated width. A linear potential along
    a unit tangent e has energy over mass e^T T e, the squared speed in radians per time unit. The light time
    over a short sky distance d along the normal e of an edge is d / sqrt(e^T T e)."""

    def __init__(self, dirs, seam_faces, area, r_over_c, r_geo, width, weight=None):
        from scipy.spatial import cKDTree
        self.dirs, self.r_over_c = dirs, r_over_c
        ok = seam_faces[:, 0] >= 0
        f1, f2 = seam_faces[ok, 0], seam_faces[ok, 1]
        dn = dirs[f1] - dirs[f2]
        if weight is not None:
            dn = dn * np.sqrt(weight[ok])[:, None]
        mid = dirs[f1] + dirs[f2]
        mid /= np.linalg.norm(mid, axis=1)[:, None]
        comp = np.stack([dn[:, 0] ** 2, dn[:, 1] ** 2, dn[:, 2] ** 2, dn[:, 0] * dn[:, 1], dn[:, 0] * dn[:, 2],
                         dn[:, 1] * dn[:, 2]], 1)
        kappa = (r_geo / (width * LATTICE)) ** 2
        self.tensor = np.zeros((len(dirs), 6))
        for start in range(0, len(dirs), 1000):
            rows = slice(start, start + 1000)
            ks = np.exp(kappa * (dirs[rows] @ mid.T - 1.0))
            kf = np.exp(kappa * (dirs[rows] @ dirs.T - 1.0))
            self.tensor[rows] = (ks @ comp) / (kf @ area)[:, None]
        # A seam difference taken at another sky point leans out of the tangent plane of this face. The part of
        # the trace along the face's own direction returns to the tangent plane (exact for an isotropic field).
        t, n = self.tensor, dirs
        normal = (t[:, 0] * n[:, 0] ** 2 + t[:, 1] * n[:, 1] ** 2 + t[:, 2] * n[:, 2] ** 2 + 2 * t[:, 3] * n[:, 0] * n[:, 1]
                  + 2 * t[:, 4] * n[:, 0] * n[:, 2] + 2 * t[:, 5] * n[:, 1] * n[:, 2])
        trace = t[:, :3].sum(1)
        self.leak = normal / trace
        self.tensor = t * (trace / (trace - normal))[:, None]
        self.trace = trace
        self.tree = cKDTree(dirs)
        self.width = width

    def speed2(self, points, tangent):
        """Squared sky speed along unit tangents at sky points (nearest face of the tensor field)."""
        t = self.tensor[self.tree.query(points)[1]]
        e = tangent
        return (t[:, 0] * e[:, 0] ** 2 + t[:, 1] * e[:, 1] ** 2 + t[:, 2] * e[:, 2] ** 2
                + 2 * t[:, 3] * e[:, 0] * e[:, 1] + 2 * t[:, 4] * e[:, 0] * e[:, 2] + 2 * t[:, 5] * e[:, 1] * e[:, 2])

    def isotropic(self):
        """Per face: sqrt(trace T / 2) times R/c. The value 1 means the global light radius holds locally."""
        return np.sqrt(self.trace / 2.0) * self.r_over_c

    def anisotropy(self):
        """Per face: (largest - smallest tangential eigenvalue) / their sum."""
        t = self.tensor * (1.0 - self.leak)[:, None]
        m = np.empty((len(t), 3, 3))
        m[:, 0, 0], m[:, 1, 1], m[:, 2, 2] = t[:, 0], t[:, 1], t[:, 2]
        m[:, 0, 1] = m[:, 1, 0] = t[:, 3]
        m[:, 0, 2] = m[:, 2, 0] = t[:, 4]
        m[:, 1, 2] = m[:, 2, 1] = t[:, 5]
        e = np.linalg.eigvalsh(m)
        return (e[:, 2] - e[:, 1]) / (e[:, 2] + e[:, 1])

    def slowness(self, points, polar, centre, edge):
        """Mean over the radial sky segment from each point to the cap edge of 1 / ((R/c) * radial speed).

        Simpson rule on three points. The value multiplies the global light time (R/c) * angle."""
        tangent = points - np.outer(points @ centre, centre)
        norm = np.linalg.norm(tangent, axis=1)
        flat = norm < 1e-9
        tangent[~flat] /= norm[~flat][:, None]
        out = np.zeros(len(points))
        for weight, part in ((1 / 6, 0.0), (4 / 6, 0.5), (1 / 6, 1.0)):
            angle = polar + part * (edge - polar)
            where = np.cos(angle)[:, None] * centre + np.sin(angle)[:, None] * tangent
            radial = -np.sin(angle)[:, None] * centre + np.cos(angle)[:, None] * tangent
            speed2 = self.speed2(where, radial)
            if flat.any():
                speed2[flat] = self.trace[self.tree.query(where[flat])[1]] / 2.0
            out += weight / (self.r_over_c * np.sqrt(speed2))
        return out


def lanczos_forms(K, vectors, functions, steps=400):
    """v^T f(K^T K) v for each start vector and each function f, by Lanczos with full reorthogonalisation.

    K is sparse (seams x faces in dual variables). Used where a dense decomposition does not fit."""
    out = []
    steps = min(steps, K.shape[1] - 1)
    for v in vectors:
        norm = np.linalg.norm(v)
        basis = np.zeros((steps + 1, K.shape[1]))
        basis[0] = v / norm
        alpha, beta = [], []
        for j in range(steps):
            q = basis[j]
            z = K.T @ (K @ q)
            alpha.append(float(q @ z))
            for _ in range(2):
                z -= basis[:j + 1].T @ (basis[:j + 1] @ z)
            b = float(np.linalg.norm(z))
            if b < 1e-13 * max(1.0, abs(alpha[-1])):
                break
            beta.append(b)
            basis[j + 1] = z / b
        k = len(alpha)
        theta, S = sl.eigh_tridiagonal(np.array(alpha), np.array(beta[:k - 1]))
        weights = S[0] ** 2
        out.append([float(norm * norm * (weights * f(theta)).sum()) for f in functions])
    return out


def sparse_sky(chart, h=H):
    """Sky directions and light radius of a chart from four sparse eigenpairs (no dense decomposition)."""
    s = np.sqrt(chart.area)
    D = sp.diags(1.0 / s)
    M = (D @ (chart.C.T @ chart.C) @ D).tocsc()
    shift = -1e-3 * 8.0 * np.pi / chart.area.sum()
    start = np.random.default_rng(0).standard_normal(M.shape[0])   # fixed start vector: the same digits on every run
    w, U = spl.eigsh(M, k=5, sigma=shift, which='LM', v0=start)
    order = np.argsort(w)
    w, U = w[order], U[:, order]
    if not (abs(w[0]) < 1e-9 and w[1] > 0):
        raise ValueError('The chart has no single uniform mode.')
    weff = w[1:] * (1.0 - h * h * w[1:] / 4.0)
    tri = U[:, 1:4] / s[:, None]
    return tri / np.linalg.norm(tri, axis=1)[:, None], float(np.sqrt(2.0 / weff[:3].mean())), [float(v) for v in weff]
