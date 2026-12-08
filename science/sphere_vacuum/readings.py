"""Readings of cap observers on one model: entropy, mutual information, Unruh relation, first law, cap clock and
refinement. Each function returns plain numbers.

A relative entropy with a share of unresolved modes at or above caps.SHARE_MAX carries resolved = False. Such a
reading is unresolved. It enters no statement about a departure from a prediction. deep_share is the part of a
relative entropy in modes whose energy double precision misreads (sine below caps.DEEP_SINE). It depends on rounding.
"""
from types import SimpleNamespace

import numpy as np
import scipy.linalg as sl
import scipy.sparse as sp

import caps
from caps import Cap, Reduction
from vacuum import H, lanczos_forms, sparse_sky

ENTROPY_ALPHAS = tuple(float(v) for v in np.linspace(0.2, np.pi / 2, 9))
UNRUH_ALPHAS = (0.4, 0.7, 1.0, float(np.pi / 2))
UNRUH_WIDTHS = (3.0, 6.0, 12.0)            # lattice lengths
UNRUH_DEPTHS = (1.0, 1.5, 2.0, 3.0)        # distance of the probe centre inside the edge, in widths
CLOCK_SHARES = (0.2, 0.3, 0.4, 0.5, 0.6, 0.7)
FIRST_LAW_STEPS = (1e-2, 3e-3, 1e-3, 3e-4, 1e-4, 3e-5, 1e-5)
BUMP_WIDTH, BUMP_SEPARATION = 0.3, 0.8
MUTUAL_ALPHA, MUTUAL_SEPARATIONS = 0.3, (0.9, 1.5)
AGREE = 1e-6
CLOCK_FACES = 6400                         # largest cap of the cap clock (memory of its dense reduction: 4 GB)


def entropy_table(model, centres, alphas=ENTROPY_ALPHAS, complement=5):
    """S_q of caps at the centres. One row per cap. complement: index of the angle whose complement is read too."""
    vac, rows = model.vac, []
    for c in centres:
        for index, alpha in enumerate(alphas):
            cap = Cap(model, c['centre'], alpha)
            if len(cap.faces) < 4:
                continue
            row = dict(centre=c['name'], alpha=alpha, faces=int(len(cap.faces)), share=cap.share,
                       boundary_seams=int(len(cap.crossing)), edge_angle=cap.edge,
                       S=cap.reduce(vectors=False).entropy())
            if index == complement and c is centres[min(1, len(centres) - 1)]:
                rest = np.flatnonzero(~cap.inside)
                other = Reduction(lambda: vac.A_rows(rest), lambda: vac.B_rows(rest), gauge=vac.gauge, vectors=False).entropy()
                row['complement_defect'] = abs(other - row['S'])
            rows.append(row)
    return rows


def linear_fit(columns, y):
    """Least squares with standard errors: (coefficients, errors, rms residual)."""
    design = np.column_stack(columns)
    coef, *_ = np.linalg.lstsq(design, y, rcond=None)
    res = y - design @ coef
    dof = max(len(y) - design.shape[1], 1)
    cov = np.linalg.inv(design.T @ design) * (res @ res) / dof
    return coef, np.sqrt(np.diag(cov)), float(np.sqrt(res @ res / dof))


def entropy_fits(rows, seam_ticks):
    """Fits S = eta_s * seams + c0, the same with a logarithm, and the slope per c-tick of edge length.

    seam_ticks: light time across the face side that one seam crosses, in field steps."""
    n = np.array([r['boundary_seams'] for r in rows], float)
    s = np.array([r['S'] for r in rows])
    one = np.ones(len(n))
    coef, err, rms = linear_fit([n, one], s)
    per_centre = []
    for name in sorted({r['centre'] for r in rows}):
        pick = np.array([r['centre'] == name for r in rows])
        per_centre.append(float(linear_fit([n[pick], one[pick]], s[pick])[0][0]))
    lcoef, lerr, lrms = linear_fit([n, np.log(n), one], s)
    return dict(points=int(len(n)), slope_per_seam=float(coef[0]), slope_per_seam_error=float(err[0]),
                offset=float(coef[1]), offset_error=float(err[1]), rms_residual=rms,
                slope_per_seam_by_centre=per_centre, slope_centre_scatter=float(np.std(per_centre, ddof=1)) if len(per_centre) > 1 else None,
                seam_in_c_ticks=float(seam_ticks), slope_per_c_tick=float(coef[0] / seam_ticks),
                slope_per_c_tick_error=float(err[0] / seam_ticks),
                with_log=dict(slope_per_seam=float(lcoef[0]), slope_per_seam_error=float(lerr[0]), log_coefficient=float(lcoef[1]),
                              log_coefficient_error=float(lerr[1]), offset=float(lcoef[2]), offset_error=float(lerr[2]),
                              rms_residual=lrms))


def pair_entropy(vac, first, second):
    """S_q of two disjoint caps held together, given both central fluxes, and the correlation of the two fluxes."""
    va, vb = caps._householder(len(first)), caps._householder(len(second))
    a = np.vstack([caps.zero_sum_rows(va, vac.A_rows(first)), caps.zero_sum_rows(vb, vac.A_rows(second))])
    ba, bb = vac.B_rows(first), vac.B_rows(second)
    z = np.stack([ba.sum(0), bb.sum(0)])
    rho = float(z[0] @ z[1] / np.sqrt((z[0] @ z[0]) * (z[1] @ z[1])))
    qz = np.linalg.qr(z.T)[0]
    b = np.vstack([caps.zero_sum_rows(va, ba), caps.zero_sum_rows(vb, bb)])
    b -= (b @ qz) @ qz.T
    ra = sl.qr(a.T, mode='r', check_finite=False)[0][:len(a)]
    rb = sl.qr(b.T, mode='r', check_finite=False)[0][:len(b)]
    two_nu = sl.svdvals(rb @ ra.T, check_finite=False)
    return float(caps.mode_entropy(np.maximum(two_nu - 1.0, 0.0) / 2.0).sum()), rho


def mutual_information(model, centre, alpha=MUTUAL_ALPHA, separations=MUTUAL_SEPARATIONS):
    """Mutual information of two caps of angle alpha whose centres lie the stated sky angles apart.

    Quantum part: S_q(A) + S_q(B) - S_q(A and B given both central fluxes). Classical part: that of the two
    central fluxes, -1/2 log(1 - rho^2)."""
    vac, rows = model.vac, []
    first = Cap(model, centre['centre'], alpha)
    sa = first.reduce(vectors=False).entropy()
    for gap in separations:
        second = Cap(model, caps.along(first.centre, centre['tangent'], gap), alpha)
        if np.intersect1d(first.faces, second.faces).size:
            continue
        sb = second.reduce(vectors=False).entropy()
        sab, rho = pair_entropy(vac, first.faces, second.faces)
        quantum, classical = sa + sb - sab, -0.5 * np.log1p(-rho * rho)
        rows.append(dict(alpha=alpha, separation=gap, faces=[int(len(first.faces)), int(len(second.faces))],
                         S_first=sa, S_second=sb, S_pair=sab, flux_correlation=rho, quantum=float(quantum),
                         classical=float(classical), total=float(quantum + classical)))
    return rows


def reduction(cap, name, store):
    """The cap's modes, kept in store under (centre name, angle) when store is a dictionary."""
    key = (name, round(cap.alpha, 9))
    if store is not None and key in store:
        return store[key]
    red = cap.reduce()
    if store is not None:
        store[key] = red
    return red


def unruh_rows(model, centres, alphas=UNRUH_ALPHAS, widths=UNRUH_WIDTHS, depths=UNRUH_DEPTHS, angular=False, log=None,
               store=None):
    """Relative entropy of electric and magnetic kicks against 2 pi times their boost energy.

    widths: lattice lengths, or sky angles when angular is set. Returns (rows, caps). store keeps the modes of the
    hemisphere at the second centre for the cap clock and the mirror check."""
    rows, cap_rows = [], []
    for c in centres:
        for alpha in alphas:
            cap = Cap(model, c['centre'], alpha)
            keep = store if alpha > 1.5 and c is centres[min(1, len(centres) - 1)] else None
            red = reduction(cap, c['name'], keep)
            cap_rows.append(dict(cap.describe(), centre=c['name'], **red.summary()))
            for width in widths:
                wa = width if angular else model.width(width)
                for depth in depths:
                    at = cap.edge - depth * wa
                    if at < 0:
                        continue
                    pc = caps.along(cap.centre, c['tangent'], at)
                    both = caps.kick_readings(cap, red, pc, wa, np.cross(pc, c['tangent']))
                    for kind in ('electric', 'magnetic'):
                        k = both[kind]
                        row = dict(centre=c['name'], alpha=alpha, width=wa / (model.lattice / model.r_geo), width_angle=wa,
                                   depth=depth, kind=kind, pure_modes=cap.pure_modes, S=k['S'], predicted_sky=k['predicted_sky'],
                                   predicted_local=k['predicted_local'], unresolved_share=k['unresolved_share'],
                                   literal_share=k['literal_share'], deep_share=k['deep_share'], eps_mean=k['eps_mean'],
                                   resolved=bool(k['unresolved_share'] < caps.SHARE_MAX),
                                   ratio_sky=k['S'] / k['predicted_sky'], ratio_local=k['S'] / k['predicted_local'])
                        if kind == 'electric':
                            row.update(weight_term=k['weight_term'],
                                       ratio_sky_weight=k['S'] / (k['predicted_sky'] + k['weight_term']),
                                       ratio_local_weight=k['S'] / (k['predicted_local'] + k['weight_term']))
                        rows.append(row)
            if log:
                log(f"    cap {c['name']} alpha {alpha:.3f}: {len(cap.faces)} faces")
            del red     # the modes of one cap leave memory before the next cap is reduced
    return rows, cap_rows


def mirror_check(model, cap, one=None):
    """Sines of the cap's modes against those of its complement (equal for a pure state on the sphere).

    The two sides come from different matrices. The smallest sine down to which their modular energies agree to
    1e-6 is a reading of the reader's floor on this chart."""
    vac = model.vac
    rest = np.flatnonzero(~cap.inside)
    one = one or cap.reduce(vectors='sines')
    two = Reduction(lambda: vac.A_rows(rest), lambda: vac.B_rows(rest), gauge=vac.gauge, vectors='sines')
    n = min(one.k, two.k)
    rel = np.abs(one.eps[:n] - two.eps[:n]) / one.eps[:n]
    above = (one.sin[:n] >= caps.RHO_FLOOR) & (two.sin[:n] >= caps.RHO_FLOOR)
    bad = np.flatnonzero(rel > AGREE)
    table = []
    for floor in caps.CANDIDATE_FLOORS:
        pick = (one.sin[:n] >= floor) & (two.sin[:n] >= floor)
        table.append([floor, int(pick.sum()), float(rel[pick].max()) if pick.any() else 0.0])
    return dict(alpha=cap.alpha, faces=int(len(cap.faces)), complement_faces=int(len(rest)), modes_compared=int(n),
                modes_above_floor=int(above.sum()), worst_eps_defect_above_floor=float(rel[above].max()),
                candidate_floors=dict(columns=['floor', 'modes_above', 'worst_eps_defect_above'], rows=table),
                agreement_floor_sine=float(one.sin[n - 1] if not len(bad) else one.sin[max(bad[0] - 1, 0)]),
                first_disagreeing_sine=float(one.sin[bad[0]]) if len(bad) else None,
                smallest_sine=float(min(one.sin[n - 1], two.sin[n - 1])))


def first_law(model, centre, alpha, steps=FIRST_LAW_STEPS):
    """delta S_q against delta <K> = 1/2 Tr(k delta sigma) for two one-parameter families of states.

    thermal: both quadratures of the l = 1 mode along the cap axis gain variance t.
    squeeze: the l = 1 mode along the tangent is squeezed by exp(2 t) in q and exp(-2 t) in the flux.
    Both act on the whole sphere. The cap observer reads the conditioned state of its own algebra."""
    vac = model.vac
    cap = Cap(model, centre['centre'], alpha)
    ar, br = vac.A_rows(cap.faces), vac.B_rows(cap.faces)
    red = Reduction(ar, br, gauge=vac.gauge)
    kq, kp = red.forms()
    ua = sl.solve_triangular(red.ra, red.ya, lower=False, check_finite=False)
    ub = sl.solve_triangular(red.rb, red.yb, lower=False, check_finite=False)
    weight = red.eps / red.cos
    X, P = 0.5 * ar @ ar.T, 0.5 * br @ br.T

    def reduce(x, p):
        if not vac.gauge:
            return x, p
        p1 = p.sum(1)
        pc = p - np.outer(p1, p1) / p1.sum()
        both = lambda m: caps.zero_sum_rows(red.v, caps.zero_sum_rows(red.v, m).T).T
        return both(x), both(pc)

    x0, p0 = reduce(X, P)
    s0 = caps.covariance_entropy(x0, p0)
    out = dict(cap=cap.describe(), centre=centre['name'], entropy=s0, smallest_sine=float(red.sin.min()))
    for kind, axis in (('thermal', cap.centre), ('squeeze', centre['tangent'])):
        e = np.zeros(vac.n)
        e[:3] = axis / np.linalg.norm(axis)
        a, b = ar @ e, br @ e
        rows = []
        for t in steps:
            fa, fb = (t, t) if kind == 'thermal' else (0.5 * np.expm1(2 * t), 0.5 * np.expm1(-2 * t))
            x1, p1 = reduce(X + fa * np.outer(a, a), P + fb * np.outer(b, b))
            ds = caps.covariance_entropy(x1, p1) - s0
            dk = 0.5 * float(np.sum(kq * (x1 - x0))) + 0.5 * float(np.sum(kp * (p1 - p0)))
            modes = 0.5 * weight * (np.einsum('ij,ik,kj->j', ua, x1 - x0, ua) + np.einsum('ij,ik,kj->j', ub, p1 - p0, ub))
            share = float(np.abs(modes[~red.resolved]).sum() / np.abs(modes).sum())
            rows.append(dict(step=t, dS=ds, dK=dk, difference=ds - dk, difference_over_step2=(ds - dk) / (t * t),
                             unresolved_share=share, resolved=bool(share < caps.SHARE_MAX)))
        out[kind] = rows
    return out


def cap_clock(model, centres, shares=CLOCK_SHARES, log=None, store=None, limit=CLOCK_FACES):
    """Modular period at the cap centre against that of a flat disc of equal area. A cap with more faces than
    limit is not read: its dense reduction needs more than 4 GB. A reduction taken from store leaves the store.

    Probe: a flux dipole of Gaussian width 0.4 * alpha at the centre, tapered to zero at the edge. beta form:
    S / energy against 2 pi * light time. Temperature form: u^T k_p^(-1) u for the matching test profile, with
    the bracket that unresolved modes allow. Flat disc under the equal-area map: light time cos(alpha/2) times
    that of the cap, so the predicted clock ratio is q = cos(alpha/2) = sqrt(1 - share).
    q_temperature_sky_literal_modes: the temperature form of a reader that drops every mode beyond the literal
    window. It is a diagnostic of that reader."""
    rows = []
    for c in centres:
        for share in shares:
            alpha = 2.0 * np.arcsin(np.sqrt(share))
            cap = Cap(model, c['centre'], alpha)
            if len(cap.faces) > limit:
                continue
            red = (store or {}).pop((c['name'], round(cap.alpha, 9)), None) or cap.reduce()
            edge, area = cap.edge, model.area[cap.faces]
            side = np.cross(cap.centre, c['tangent'])
            profile = np.exp(-cap.polar ** 2 / (2.0 * (0.4 * edge) ** 2)) * np.clip(1.0 - (cap.polar / edge) ** 2, 0.0, None) ** 2
            u = profile * (model.dirs[cap.faces] @ side)
            dip = area * u
            dip -= area * profile * (dip.sum() / (area * profile).sum())
            b = red.kick_p(dip)
            energy = 0.5 * dip * dip / area
            sky, loc = caps.boost_energy(cap, np.zeros(len(cap.interior)), energy)
            q_pred = float(np.cos(edge / 2.0))
            u = u - u.mean()
            temp = red.temperature_p(u)
            live = (np.abs(u) > 0) & (cap.polar < edge)
            tau = cap.light_time(cap.polar[live])
            slow = model.local.slowness(model.dirs[cap.faces][live], cap.polar[live], cap.centre, edge)
            t_sky = float((area[live] * u[live] ** 2 / (2.0 * np.pi * tau)).sum())
            t_loc = float((area[live] * u[live] ** 2 / (2.0 * np.pi * tau * slow)).sum())
            t_low = temp['T'] - temp['unresolved_part']
            rows.append(dict(
                centre=c['name'], share_nominal=share, share=cap.share, alpha=alpha, edge_angle=edge, faces=int(len(cap.faces)),
                pure_modes=cap.pure_modes,
                q_predicted=q_pred, q_from_share=float(np.sqrt(max(1.0 - cap.share, 0.0))),
                q_sky=q_pred * 2.0 * np.pi * sky / b['S'], q_local=q_pred * 2.0 * np.pi * loc / b['S'],
                unresolved_share=b['unresolved_share'], literal_share=b['literal_share'], deep_share=b['deep_share'],
                eps_mean=b['eps_mean'], resolved=bool(b['unresolved_share'] < caps.SHARE_MAX),
                unresolved_modes=int((~red.resolved).sum()), smallest_sine=float(red.sin.min()),
                q_temperature_sky_low=q_pred * t_low / t_sky, q_temperature_sky_high=q_pred * (t_low + temp['unresolved_bound']) / t_sky,
                q_temperature_local_low=q_pred * t_low / t_loc, q_temperature_local_high=q_pred * (t_low + temp['unresolved_bound']) / t_loc,
                q_temperature_sky_literal_modes=q_pred * temp['literal_part'] / t_sky))
            if log:
                log(f"    clock {c['name']} share {share}: {len(cap.faces)} faces")
            del red
    return rows


def bumps(model, centres):
    """Three Gaussian bumps of sky width 0.3: one for the flux reading, two for the pair 0.8 rad apart."""
    first, second = centres[1], centres[2]
    return (caps.gauss(model.dirs, second['centre'], BUMP_WIDTH), caps.gauss(model.dirs, first['centre'], BUMP_WIDTH),
            caps.gauss(model.dirs, caps.along(first['centre'], first['tangent'], BUMP_SEPARATION), BUMP_WIDTH))


def refinement(model, centres):
    """Vacuum correlations of fixed smooth probes, in units of the light radius.

    Phi(g) = sum_f g_f Phibar_f and q(g) = sum_f A_f g_f q_f / sum_f A_f g_f. Unit of Phi^2: R_geo^2 / (R/c).
    Unit of q^2: (R/c) / R_geo^2. R_geo^2 = (total area) / (4 pi) and R/c is the light radius in time units."""
    vac, area = model.vac, model.area
    g0, g1, g2 = bumps(model, centres)
    unit_flux = model.r_geo ** 2 / model.r_over_c
    form = lambda u, v: float(u @ vac.apply_Pf(v))
    d = area * g1 / (area * g1).sum() - area * g2 / (area * g2).sum()
    return dict(flux_variance=form(g0, g0) / unit_flux, potential_difference_variance=float(d @ vac.apply_Xq(d)) * unit_flux,
                flux_cross=form(g1, g2) / unit_flux, flux_cross_normalised=form(g1, g2) / np.sqrt(form(g1, g1) * form(g2, g2)))


def bump_solid_angle(width=BUMP_WIDTH):
    """Integral of the Gaussian bump over the unit sphere."""
    x, wq = np.polynomial.legendre.leggauss(4000)
    return float(2.0 * np.pi * (wq @ np.exp(-np.arccos(x) ** 2 / (2.0 * width * width))))


def refinement_places(model):
    """Flux variance of the bump at places fixed by the three landmark pentagons, with the chart area under the
    bump relative to a sky that carries the area evenly. The places do not depend on the frame of the sky."""
    a, b, c = (model.dirs[f] for f in model.chart.landmark_faces)
    mix = lambda x, y, z: caps.unit(x * a + y * b + z * c)
    spots = [('pentagon', a), ('edge midpoint', mix(1, 1, 0)), ('edge quarter', mix(3, 1, 0)), ('face centre', mix(1, 1, 1)),
             ('generic_1', mix(0.55, 0.30, 0.15)), ('generic_2', mix(0.30, 0.33, 0.37)), ('inner', mix(0.7, 0.2, 0.1)),
             ('antipode of pentagon', -a), ('antipode of face centre', -mix(1, 1, 1)), ('antipode of generic_1', -mix(0.55, 0.30, 0.15))]
    unit_flux = model.r_geo ** 2 / model.r_over_c
    even = bump_solid_angle() * model.r_geo ** 2
    rows = []
    for name, centre in spots:
        g = caps.gauss(model.dirs, centre, BUMP_WIDTH)
        rows.append(dict(place=name, flux_variance=float(g @ model.vac.apply_Pf(g)) / unit_flux,
                         area_density=float((model.area * g).sum() / even)))
    return rows


def refinement_lanczos(chart, centres_of, steps=400):
    """The same three readings without a dense decomposition (Lanczos on the sparse operator)."""
    dirs, r_over_c, _ = sparse_sky(chart)
    area = chart.area
    s = np.sqrt(area)
    r_geo = float(np.sqrt(area.sum() / (4.0 * np.pi)))
    model = SimpleNamespace(dirs=dirs, chart=chart)
    g0, g1, g2 = bumps(model, centres_of(model))
    d = area * g1 / (area * g1).sum() - area * g2 / (area * g2).sum()
    K = (chart.C @ sp.diags(1.0 / s)).tocsr()
    eff = lambda w: np.clip(w * (1.0 - H * H * w / 4.0), 0.0, None)
    root = lambda w: np.sqrt(eff(w))
    inverse = lambda w: np.where(w > 1e-9, 1.0 / np.sqrt(np.where(w > 1e-9, eff(w), 1.0)), 0.0)
    f = lanczos_forms(K, [s * g0, s * g1, s * g2, s * (g1 + g2), d / s], [root, inverse], steps)
    unit_flux = r_geo ** 2 / r_over_c
    cross = 0.25 * (f[3][0] - f[1][0] - f[2][0])
    return dict(flux_variance=0.5 * f[0][0] / unit_flux, potential_difference_variance=0.5 * f[4][1] * unit_flux,
                flux_cross=cross / unit_flux, flux_cross_normalised=cross / (0.5 * np.sqrt(f[1][0] * f[2][0])),
                R_over_c=r_over_c, R_geo=r_geo, faces=int(chart.F), lanczos_steps=int(steps))


def round_sphere_reference(width=BUMP_WIDTH, separation=BUMP_SEPARATION, lmax=150):
    """The three readings for the same field on a round sphere in continuous time (reference values)."""
    x, wq = np.polynomial.legendre.leggauss(4000)
    g = np.exp(-np.arccos(x) ** 2 / (2.0 * width * width))
    p_prev, p = np.ones_like(x), x.copy()
    c = np.cos(separation)
    s_prev, s_now = 1.0, c
    g0 = 2.0 * np.pi * float(wq @ g)
    flux = cross = diff = 0.0
    for ell in range(1, lmax + 1):
        gl = 2.0 * np.pi * float(wq @ (g * p))
        weight = (2 * ell + 1) / (4.0 * np.pi) * gl * gl
        root = np.sqrt(ell * (ell + 1.0))
        flux += 0.5 * root * weight
        cross += 0.5 * root * weight * s_now
        diff += 0.5 * weight / (g0 * g0) * 2.0 * (1.0 - s_now) / root
        p_prev, p = p, ((2 * ell + 1) * x * p - ell * p_prev) / (ell + 1)
        s_prev, s_now = s_now, ((2 * ell + 1) * c * s_now - ell * s_prev) / (ell + 1)
    return dict(flux_variance=flux, potential_difference_variance=diff, flux_cross=cross, flux_cross_normalised=cross / flux)
