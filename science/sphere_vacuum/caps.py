"""Readings of a cap observer in the vacuum of the face field.

The cap observer holds the faces within sky angle alpha of a centre. Its algebra: differences of q inside the cap
and the fluxes Phibar_f inside, with the cap's total flux as centre. The state on it is Gaussian. Conditioned on
the central flux it has modes j with symplectic eigenvalue nu_j >= 1/2 and modular energy
eps_j = log((nu_j + 1/2) / (nu_j - 1/2)). The modular Hamiltonian is K = sum_j eps_j (x_j^2 + p_j^2) / 2.

Reader (class Reduction). The observables of the cap are a.xi (a in V_A) and b.eta (b in V_B) for the vacuum
factors of vacuum.py, with commutator i a.b and covariances a.a'/2 and b.b'/2. Orthonormal principal vectors
a_j, b_j with a_i.b_j = delta_ij cos(t_j) give x_j = a_j.xi / sqrt(cos t_j), p_j = b_j.eta / sqrt(cos t_j), so
    nu_j = 1 / (2 cos t_j),    eps_j = 2 log((1 + cos t_j) / sin t_j),    nu_j - 1/2 = sin^2 t_j / (2 cos t_j (1 + cos t_j)).
sin t_j is the canonical correlation of mode j with the rest of the sphere. The reader takes sin t_j as singular
values of (1 - Q_A Q_A^T) Q_B, which double precision resolves to about 1e-14 absolute. A mode is RESOLVED when
sin t_j >= RHO_FLOOR, i.e. eps_j <= 2 log(2 / RHO_FLOOR). The Gram reader (class GramReduction) takes
nu_j^2 - 1/4 as eigenvalues and resolves only nu_j - 1/2 >= LITERAL_FLOOR, i.e. eps_j <= 25.3.

Relative entropy of a classical kick d: S(d) = 1/2 d^T k d = 1/2 sum_j eps_j (shift_j)^2, shift of (x_j, p_j).
One mode check: a thermal mode with nu displaced by (dx, dp) has S = eps (dx^2 + dp^2) / 2.
A reading reports S with every mode at its double-precision energy and the share u of S that unresolved modes
carry. S (1 - u) is the relative entropy on the subalgebra of the resolved modes. It is a lower bound of S on the
cap algebra. A reading is accepted when u is below SHARE_MAX. u is a lower bound of the true share: double
precision reads no modular energy above about 75, and the deepest modes of a large cap lie beyond. A reading
reports the part of S in modes with sine below DEEP_SINE as its deep share: double precision misreads the energy of
such a mode by more than 1e-3. A cap with more faces than its complement holds exactly pure modes (eps infinite);
Cap.pure_modes counts them.

RHO_FLOOR is the smallest candidate floor at which every test of the reader holds 1e-6 in eps with a margin of 5:
60-digit arithmetic on Levels 2 and 3, and cap against complement on Levels 3, 4, 5 and on the control meshes.
"""
import numpy as np
import scipy.linalg as sl

RHO_FLOOR = 1e-10        # smallest resolved canonical correlation of the principal-angle reader (calibrated): eps <= 47.4
LITERAL_FLOOR = 1e-11    # smallest resolved nu - 1/2 of the Gram reader
SHARE_MAX = 1e-3         # largest accepted share of a reading in unresolved modes
SHARE_STRICT = 1e-4      # below this share a reading agrees with 60-digit arithmetic to 1e-6 (calibrated)
SHARE_BOUND = 0.01       # a reading departs from 60-digit arithmetic by at most this factor times its share (calibrated)
DEEP_SINE = 1e-14        # below this sine double precision misreads the modular energy of a mode by more than 1e-3 (calibrated)
EPS_MAX = 2.0 * np.log(2.0 / RHO_FLOOR)
CANDIDATE_FLOORS = (1e-14, 1e-13, 1e-12, 3e-12, 1e-11, 3e-11, 1e-10, 1e-9)   # sine floors that the calibration and the mirror check tabulate
EDGE_TOLERANCE = 1e-9    # a face within this sky angle beyond alpha counts as inside (ties decided by rule)
EPS_LITERAL = float(np.log(1.0 / LITERAL_FLOOR + 1.0))


class Unresolved(ValueError):
    """The reading carries too large a share of modes beyond the resolved window."""


def accepted(reading):
    """S of a reading inside the window. A reading outside the window is refused."""
    if not reading['unresolved_share'] < SHARE_MAX:
        raise Unresolved(f"share of unresolved modes {reading['unresolved_share']:.2e} is not below {SHARE_MAX:g}")
    return reading['S']


def _householder(m):
    v = np.full(m, 1.0 / np.sqrt(m))
    v[-1] -= 1.0
    return v / np.linalg.norm(v)


def zero_sum_rows(v, rows, overwrite=False):
    """T^T rows for the orthonormal basis T of zero-sum vectors (first m - 1 columns of 1 - 2 v v^T).

    overwrite=True works inside rows and returns a view of it."""
    if not overwrite:
        return (rows - 2.0 * np.outer(v, v @ rows))[:-1]
    along = v @ rows
    for start in range(0, len(v), 512):
        rows[start:start + 512] -= np.outer(2.0 * v[start:start + 512], along)
    return rows[:-1]


def zero_sum(v, x):
    return (x - 2.0 * v * (v @ x))[:-1]


def mode_entropy(nu_minus_half):
    """Entropy of one mode from nu - 1/2 (nats)."""
    d = np.maximum(nu_minus_half, 0.0)
    low = np.where(d > 0, d * np.log(np.where(d > 0, d, 1.0)), 0.0)
    return (d + 1.0) * np.log1p(d) - low


class Reduction:
    """Modular modes of the cap from the factor rows of its faces (principal-angle reader).

    a_rows, b_rows: (faces, modes), as arrays or as functions that return a fresh array (the reduction then
    works inside that array and holds one side at a time). gauge=True takes zero-sum combinations of q and
    conditions the fluxes on their sum. vectors=False returns the spectrum only (enough for the entropy).
    vectors='sines' returns the sines and modular energies without the mode vectors (enough to compare a cap
    with its complement)."""

    def __init__(self, a_rows, b_rows, gauge=True, vectors=True, rho_floor=RHO_FLOOR):
        self.gauge, self.rho_floor = gauge, rho_floor
        ar = a_rows() if callable(a_rows) else np.array(a_rows, float)
        if gauge:
            self.v = _householder(ar.shape[0])
            ar = zero_sum_rows(self.v, ar, overwrite=True)
        k = self.k = ar.shape[0]
        if not vectors:
            ra = sl.qr(ar.T, mode='raw', overwrite_a=True, check_finite=False)[1]
            del ar
            rb = sl.qr(self._flux_rows(b_rows).T, mode='raw', overwrite_a=True, check_finite=False)[1]
            two_nu = sl.svdvals(rb @ ra.T, check_finite=False)
            self.nu_minus_half = np.maximum(two_nu - 1.0, 0.0) / 2.0
            self.sin = self.cos = self.eps = None
            return
        qa, self.ra = sl.qr(ar.T, mode='economic', overwrite_a=True, check_finite=False)
        del ar
        qb, self.rb = sl.qr(self._flux_rows(b_rows).T, mode='economic', overwrite_a=True, check_finite=False)
        cm = qa.T @ qb
        for start in range(0, k, 512):
            qb[:, start:start + 512] -= qa @ cm[:, start:start + 512]
        del qa
        rz = sl.qr(qb, mode='raw', overwrite_a=True, check_finite=False)[1]
        del qb
        if vectors == 'sines':
            self.sin = np.sort(sl.svdvals(rz, overwrite_a=True, check_finite=False))[::-1]
            self.cos = np.sqrt(np.maximum(1.0 - self.sin ** 2, 0.0))
            self.eps = 2.0 * np.log((1.0 + self.cos) / np.maximum(self.sin, 1e-300))
            self.nu_minus_half = self.sin ** 2 / (2.0 * self.cos * (1.0 + self.cos))
            self.resolved = self.sin >= rho_floor
            return
        _, sn, ybt = sl.svd(rz, full_matrices=False, overwrite_a=True, check_finite=False)
        del _, rz
        yb = ybt.T.copy()
        del ybt
        cy = cm @ yb
        cs = np.linalg.norm(cy, axis=0)
        big = sn > 0.6
        if big.sum() > 1:   # angles above 37 degrees: resolve them by their cosines
            ua, cc, vt = sl.svd(cy[:, big], full_matrices=False, check_finite=False)
            yb[:, big] = yb[:, big] @ vt.T
            cy[:, big] = ua * cc
            cs[big] = cc
            sn[big] = np.sqrt(np.maximum(1.0 - cc * cc, 0.0))
        self.unit_defect = float(np.abs(sn * sn + cs * cs - 1.0).max())
        order = np.argsort(-sn, kind='stable')
        self.sin, self.cos = sn[order], cs[order]
        self.yb, self.ya = yb[:, order], (cy / cs)[:, order]
        self.eps = 2.0 * np.log((1.0 + self.cos) / np.maximum(self.sin, 1e-300))
        self.nu_minus_half = self.sin ** 2 / (2.0 * self.cos * (1.0 + self.cos))
        self.resolved = self.sin >= rho_floor
        self.literal = self.nu_minus_half >= LITERAL_FLOOR
        self.deep = self.sin < DEEP_SINE

    def _flux_rows(self, b_rows):
        """Flux rows of the reduced variables in an array that the reduction owns."""
        br = b_rows() if callable(b_rows) else np.array(b_rows, float)
        if not self.gauge:
            return br
        bz = br.sum(0)
        self.central_flux_variance = float(0.5 * bz @ bz)
        bz = bz / np.linalg.norm(bz)
        br = zero_sum_rows(self.v, br, overwrite=True)
        for start in range(0, br.shape[0], 512):
            br[start:start + 512] -= np.outer(br[start:start + 512] @ bz, bz)
        return br

    def entropy(self):
        return float(mode_entropy(self.nu_minus_half).sum())

    def summary(self):
        out = dict(modes=int(self.k), entropy=self.entropy(), nu_max=float(self.nu_minus_half.max() + 0.5))
        if self.sin is not None:
            out.update(unresolved_modes=int((~self.resolved).sum()), modes_beyond_literal_floor=int((~self.literal).sum()),
                       deep_modes=int(self.deep.sum()), smallest_sine=float(self.sin.min()), unit_defect=self.unit_defect,
                       eps_min=float(self.eps.min()), eps_max_resolved=float(self.eps[self.resolved].max()))
        return out

    def _read(self, shifts):
        terms = self.eps * shifts * shifts / self.cos
        total = float(terms.sum())
        return dict(S=0.5 * total, unresolved_share=float(terms[~self.resolved].sum() / total),
                    literal_share=float(terms[~self.literal].sum() / total), deep_share=float(terms[self.deep].sum() / total),
                    eps_mean=float((self.eps * terms).sum() / total))

    def shifts_q(self, a_cap):
        d = zero_sum(self.v, a_cap) if self.gauge else np.asarray(a_cap, float)
        return self.ya.T @ sl.solve_triangular(self.ra, d, trans='T', lower=False, check_finite=False)

    def shifts_p(self, b_cap):
        d = zero_sum(self.v, b_cap) if self.gauge else np.asarray(b_cap, float)
        return self.yb.T @ sl.solve_triangular(self.rb, d, trans='T', lower=False, check_finite=False)

    def kick_q(self, a_cap):
        """Relative entropy of a displacement of q by a_cap (values on the cap's faces)."""
        return self._read(self.shifts_q(a_cap))

    def kick_p(self, b_cap):
        """Relative entropy of a displacement of the fluxes by b_cap. The sum of b_cap must vanish for gauge=True."""
        if self.gauge and abs(np.sum(b_cap)) > 1e-9 * np.abs(b_cap).sum():
            raise ValueError('A flux kick that changes the central flux lies outside the conditioned state.')
        return self._read(self.shifts_p(b_cap))

    def temperature_p(self, u_cap):
        """u^T k_p^(-1) u for a profile u on the cap's faces (zero-sum part for gauge=True), with the part of
        it carried by unresolved modes. Unresolved modes add at most their part: the form is bounded.
        literal_part: the sum over the modes inside the literal window alone, the value that a reader returns
        when it drops every mode with nu - 1/2 below LITERAL_FLOOR."""
        shifts = self.shifts_q(u_cap)
        terms = shifts * shifts / (self.cos * self.eps)
        deep = ~self.resolved
        bound = float((shifts[deep] ** 2 / self.cos[deep]).sum() / (2.0 * np.log(2.0 / self.rho_floor)))
        return dict(T=float(terms.sum()), unresolved_part=float(terms[deep].sum()), unresolved_bound=bound,
                    literal_part=float(terms[self.literal].sum()))

    def forms(self):
        """Dense k_q and k_p in the reduced variables (small caps only)."""
        ua = sl.solve_triangular(self.ra, self.ya, lower=False, check_finite=False)
        ub = sl.solve_triangular(self.rb, self.yb, lower=False, check_finite=False)
        weight = self.eps / self.cos
        return (ua * weight) @ ua.T, (ub * weight) @ ub.T


def reduced_covariances(a_rows, b_rows, gauge=True):
    """Covariances of the reduced variables: X of the q-combinations and P of the fluxes given their sum."""
    if not gauge:
        return 0.5 * a_rows @ a_rows.T, 0.5 * b_rows @ b_rows.T
    v = _householder(a_rows.shape[0])
    ar = zero_sum_rows(v, a_rows)
    bz = b_rows.sum(0)
    bz = bz / np.linalg.norm(bz)
    br = zero_sum_rows(v, b_rows)
    br -= np.outer(br @ bz, bz)
    return 0.5 * ar @ ar.T, 0.5 * br @ br.T


def covariance_entropy(x, p):
    """Entropy of the Gaussian state with covariances x and p (no x-p correlation), from Cholesky factors."""
    lx = np.linalg.cholesky(x)
    lp = np.linalg.cholesky(p)
    nu = sl.svdvals(lx.T @ lp, check_finite=False)
    return float(mode_entropy(np.maximum(nu - 0.5, 0.0)).sum())


class GramReduction:
    """The double-precision reader that takes nu^2 as eigenvalues of X^(1/2) P X^(1/2) (literal window)."""

    def __init__(self, x, p):
        self.lx = np.linalg.cholesky(x)
        b = self.lx.T @ p @ self.lx
        n2, self.w = np.linalg.eigh(0.5 * (b + b.T))
        self.delta = n2 - 0.25
        clipped = np.maximum(self.delta, 1e-17)
        self.nu = np.sqrt(0.25 + clipped)
        self.eps = np.log((self.nu + 0.5) ** 2 / clipped)
        self.literal = (self.nu - 0.5) >= LITERAL_FLOOR

    def entropy(self):
        return float(mode_entropy(np.maximum(self.delta, 0.0) / (self.nu + 0.5)).sum())

    def _read(self, terms):
        total = float(terms.sum())
        return dict(S=0.5 * total, literal_share=float(terms[~self.literal].sum() / total))

    def kick_q(self, d):
        c = self.w.T @ sl.solve_triangular(self.lx, d, lower=True, check_finite=False)
        return self._read(self.eps * self.nu * c * c)

    def kick_p(self, d):
        c = self.w.T @ (self.lx.T @ d)
        return self._read(self.eps / self.nu * c * c)


# Geometry of caps and probes on the sky.

def unit(x):
    return x / np.linalg.norm(x)


def tangent(centre, toward):
    """Unit tangent at centre pointing along the great circle to the direction toward."""
    return unit(toward - (toward @ centre) * centre)


def along(centre, tang, angle):
    return np.cos(angle) * centre + np.sin(angle) * tang


def angles(dirs, centre):
    return np.arccos(np.clip(dirs @ centre, -1.0, 1.0))


def gauss(dirs, centre, width):
    d = angles(dirs, centre)
    return np.exp(-d * d / (2.0 * width * width))


class Model:
    """A vacuum with the sky, the bonds that carry electric energy and the conversion of angles to light time.

    bonds: (count, 2) faces; kbond: stiffness per bond (1 on seams of the screen); lattice: the length unit of
    probe widths in the area units of the chart; r_over_c: light radius in time units; local: LocalLight or None."""

    def __init__(self, vac, dirs, bonds, kbond, r_over_c, r_geo, lattice, local=None):
        self.vac, self.dirs, self.bonds, self.kbond = vac, dirs, bonds, kbond
        self.r_over_c, self.r_geo, self.lattice, self.local = r_over_c, r_geo, lattice, local
        self.area, self.gauge = vac.area, vac.gauge
        self.mid = dirs[bonds[:, 0]] + dirs[bonds[:, 1]]
        self.mid /= np.linalg.norm(self.mid, axis=1)[:, None]

    def width(self, lattice_lengths):
        return lattice_lengths * self.lattice / self.r_geo

    def electric_energies(self, a):
        """Energy of a displacement a of q per bond and per face, as H_eff books it.

        Screen: 1/2 E_s^2 on seams and -(h^2/8) (C^T C a)_f^2 / A_f on faces. Control: mass term on faces."""
        bond = 0.5 * self.kbond * (a[self.bonds[:, 0]] - a[self.bonds[:, 1]]) ** 2
        h, mass2 = self.vac.h, self.vac.mass2
        face = 0.5 * mass2 * self.area * a * a
        if h:
            face = face - (h * h / 8.0) * (self.vac.L @ a) ** 2 / self.area
        return bond, face


class Cap:
    """Faces within sky angle alpha of a centre, with the seams inside and across its edge."""

    def __init__(self, model, centre, alpha):
        self.model, self.centre, self.alpha = model, unit(centre), float(alpha)
        self.polar_all = angles(model.dirs, self.centre)
        self.inside = self.polar_all <= alpha + EDGE_TOLERANCE
        self.faces = np.flatnonzero(self.inside)
        self.polar = self.polar_all[self.faces]
        self.margin = float(np.abs(self.polar_all - alpha - EDGE_TOLERANCE).min())
        in1, in2 = self.inside[model.bonds[:, 0]], self.inside[model.bonds[:, 1]]
        self.interior = np.flatnonzero(in1 & in2)
        self.crossing = np.flatnonzero(in1 ^ in2)
        self.bond_polar = angles(model.mid, self.centre)
        self.edge = float(self.bond_polar[self.crossing].mean())
        self.share = float(model.area[self.faces].sum() / model.area.sum())
        # A cap with more faces than its complement holds modes that are exactly pure on the sphere.
        self.pure_modes = int(max(0, 2 * len(self.faces) - len(self.inside)))

    def reduce(self, vectors=True, rho_floor=RHO_FLOOR):
        vac = self.model.vac
        return Reduction(lambda: vac.A_rows(self.faces), lambda: vac.B_rows(self.faces), gauge=vac.gauge, vectors=vectors,
                         rho_floor=rho_floor)

    def light_time(self, polar, edge=None):
        """Casini-Huerta-Myers light time (R/c)(cos t - cos alpha)/sin alpha; it tends to distance/c at the edge."""
        e = self.edge if edge is None else edge
        return self.model.r_over_c * (np.cos(polar) - np.cos(e)) / np.sin(e)

    def describe(self):
        return dict(alpha=self.alpha, faces=int(len(self.faces)), share=self.share, boundary_seams=int(len(self.crossing)),
                    edge_angle=self.edge, margin=self.margin, exactly_pure_modes=self.pure_modes)


def boost_energy(cap, energies_bond, energies_face, edge=None, local=True):
    """Sum of element energies weighted by their light time to the edge: the sky form and the local form.

    energies_bond: per interior bond of the cap; energies_face: per face of the cap. The local form multiplies
    each light time by the mean slowness of light along the radial sky segment to the edge."""
    model = cap.model
    tb, tf = cap.light_time(cap.bond_polar[cap.interior], edge), cap.light_time(cap.polar, edge)
    sky = float((tb * energies_bond).sum() + (tf * energies_face).sum())
    if not local or model.local is None:
        return sky, None
    e = cap.edge if edge is None else edge
    total = np.abs(energies_bond).sum() + np.abs(energies_face).sum()
    sb = np.ones(len(tb))
    pick = np.abs(energies_bond) > 1e-13 * total
    sb[pick] = model.local.slowness(model.mid[cap.interior][pick], cap.bond_polar[cap.interior][pick], cap.centre, e)
    sf = np.ones(len(tf))
    pick = np.abs(energies_face) > 1e-13 * total
    sf[pick] = model.local.slowness(model.dirs[cap.faces][pick], cap.polar[pick], cap.centre, e)
    return sky, float((tb * sb * energies_bond).sum() + (tf * sf * energies_face).sum())


def weight_term(cap, a, edge=None):
    """Term of the conformal modular Hamiltonian of a cap that carries q itself (conformal weight 1/2):
    2 pi (c/R) sum_f A_f cos(t_f) / (4 sin alpha) q_f^2. The control (all q_f observable) takes it as written.
    The screen (differences of q only) takes it about the weighted mean of q over the cap."""
    model, e = cap.model, cap.edge if edge is None else edge
    w = model.area[cap.faces] * np.cos(cap.polar) / (4.0 * np.sin(e) * model.r_over_c)
    q = a[cap.faces]
    if model.gauge:
        q = q - (w * q).sum() / w.sum()
    return float(2.0 * np.pi * (w * q * q).sum())


def kick_readings(cap, red, probe_centre, width, side, edge=None):
    """Electric and magnetic kick of Gaussian profile at one place: measured relative entropies, shares of
    unresolved modes, and the predictions 2 pi * boost energy (sky form, local form, weight term)."""
    model = cap.model
    g = gauss(model.dirs, probe_centre, width)
    out = {}
    # Electric kick: a bump of q over the whole sphere. The cap observer reads its differences inside the cap.
    e = red.kick_q(g[cap.faces])
    bond, face = model.electric_energies(g)
    sky, loc = boost_energy(cap, bond[cap.interior], face[cap.faces], edge)
    out['electric'] = dict(e, predicted_sky=2 * np.pi * sky, predicted_local=None if loc is None else 2 * np.pi * loc,
                           weight_term=weight_term(cap, g, edge),
                           energy=float(bond.sum() + face.sum()), energy_in_cap=float(bond[cap.interior].sum() + face[cap.faces].sum()))
    # Magnetic kick: a zero-sum flux dipole inside the cap.
    area = model.area[cap.faces]
    dip = area * g[cap.faces] * (model.dirs[cap.faces] @ side)
    dip -= area * g[cap.faces] * (dip.sum() / (area * g[cap.faces]).sum())
    b = red.kick_p(dip)
    em = 0.5 * dip * dip / area
    sky, loc = boost_energy(cap, np.zeros(len(cap.interior)), em, edge)
    out['magnetic'] = dict(b, predicted_sky=2 * np.pi * sky, predicted_local=None if loc is None else 2 * np.pi * loc,
                           energy=float(em.sum()))
    return out
