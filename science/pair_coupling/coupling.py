#!/usr/bin/env python3
"""The coupling that observers read on the static pair-field construction, against the action unit kappa.

Construction: science/pair_field (NOTES.md there). Field step b' = b - (h/A) C^T E, E' = E + h C b' with
h = 1/3, bracket [q_f, Phi_g] = i kappa delta_fg, electric factor exp(-i (h/2 kappa) E^T E), one field step per
committed record of every owner (declared schedule). Seam readings are in thirds of the charge unit, and one
charge unit is 3 thirds.

Three readings, all kappa-free until the last line of each:

1. Link. The moved word of a strict pair carries one charge unit on its seam. Its reading owner's phase reader
   turns by Theta(1) = (h / 2 kappa) 9 after the first record (pair_field NOTES 2.6). In units of the time light
   needs for one cell length this is 9 / (2 kappa c_lat), with c_lat the light speed in cell lengths per unit of
   step time.

2. Range. Two reading owners compare hits at equal record counts and read the static phase rate
   theta_AB = (h / kappa) J_AB per record. J_AB is the second difference of the Green function of the Coulomb
   operator between their four owners. Against the light range rho in ticks the Green function follows
   -(g / 2 pi) ln rho, so two charge units read  -(9 g h / 2 pi kappa) ln rho  radians per tick:
   alpha_s = 9 g h / (2 pi kappa) per e-fold of range.

3. Light. The arrival of light fixes the range of two owners in ticks and the cell area per owner in
   (c tick)^2, from which c_tick = 1 / sqrt(cell area) cell lengths per tick and c_lat = c_tick / h.

Conditional conversion. The fine-structure paper normalizes the electric energy of a link in sector R as
(g^2 / 2) C_2(R) at unit distance, g^2 = 4 pi alpha, with a tick that moves a massless quantum by one link of
length sqrt(a_cell). If that normalization is the electric factor of the seam, then
    4 pi alpha = 9 / (kappa c_lat) ,   kappa = 9 / (4 pi alpha c_lat) = 9 h sqrt(cell area) / (4 pi alpha).
The identification is a premise (the same-cell map of the paper). Nothing here measures it.

Every chart, mode, fit constant and sky direction is a diagnostic of the computation. No observer holds it.

Usage: python3 science/pair_coupling/coupling.py --data <folder of pair_field exports> [--levels 3,4,5] [--out FILE]
"""
import argparse
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'pair_field'))
import chart as ch          # noqa: E402
import model as md          # noqa: E402

H = md.H
UNIT = md.LINK                                   # one charge unit in thirds
ALPHA_INV_THOMSON = 137.035999177                # CODATA 2022, measured
ALPHA_U_INV = 24.3166                            # fine-structure paper, chain output at P = 1.6309721
ALPHA_INV_UNIFIED_ELECTRIC = 8.0 / 3.0 * ALPHA_U_INV   # 1/alpha_em = 1/alpha_2 + 5/(3 alpha_1) at alpha_1 = alpha_2
KAPPA_DECLARED = 18.0
SAMPLE, MIN_ANGLE, GROUPS = 300, 0.1, 10
WINDOWS = ((0.1, 0.5), (0.3, 1.2))               # sky angles of the windowed fits against the light range


def closed_surface_fit(dirs, Gm, min_angle=MIN_ANGLE, groups=GROUPS):
    """Green function between owners against the sky angle: G = -(g / 4 pi) ln(1 - cos gamma) + c0."""
    cosg = np.clip(dirs @ dirs.T, -1.0, 1.0)
    iu = np.triu_indices(len(dirs), 1)
    gam = np.arccos(cosg[iu])
    keep = gam > min_angle
    x = -np.log(1.0 - cosg[iu][keep]) / (4.0 * np.pi)
    y = Gm[iu][keep]
    fit = md.line_fit(x, y)
    a, b = iu[0][keep], iu[1][keep]
    gs = np.array([md.line_fit(x[m], y[m])['slope'] for m in
                   ((a % groups != k) & (b % groups != k) for k in range(groups))])
    se = float(np.sqrt((groups - 1) / groups * ((gs - gs.mean()) ** 2).sum()))
    return dict(g=fit['slope'], g_jackknife_se=se, c0=fit['intercept'], rms_residual=fit['rms'], owner_pairs=int(keep.sum()))


def range_fit(dirs, Gm, radius_ticks, window):
    """Static phase rate of two charge units, times kappa, against their light range rho in ticks, for owners
    whose sky angle rho c / R lies in the window. The closed-surface law reads
    rate kappa = -(9 g h / 4 pi) ln(1 - cos(rho c / R)) + const, which is -(9 g h / 2 pi) ln rho at short range.
    Returns alpha_s kappa = 9 g h / (2 pi) of the window."""
    cosg = np.clip(dirs @ dirs.T, -1.0, 1.0)
    iu = np.triu_indices(len(dirs), 1)
    gam = np.arccos(cosg[iu])
    keep = (gam > window[0]) & (gam < window[1])
    rho = gam[keep] * radius_ticks
    x = -0.5 * np.log(1.0 - np.cos(rho / radius_ticks))
    fit = md.line_fit(x, UNIT ** 2 * H * Gm[iu][keep])
    return dict(window=list(window), alpha_s_kappa=fit['slope'], alpha_s_kappa_se=fit['slope_se'], rms_residual=fit['rms'],
                owner_pairs=int(keep.sum()), range_ticks=[float(rho.min()), float(rho.max())])


def pair_reading(f, chart, pairs, dirs_of):
    """Strict pairs: J_AB from the Coulomb parts of their kicks, the same J from the Green function of their four
    owners, and the slope of J against the continuum form at g = 1 for each sky."""
    k = len(pairs)
    D = np.zeros((chart.S, k))
    D[[p['seam'] for p in pairs], np.arange(k)] = [p['displacement'] for p in pairs]
    DG, _, resid = f.coulomb(D)
    J = DG.T @ DG
    ends = np.array([p['owners'] for p in pairs])                       # smaller owner, larger owner
    q = np.array([[p['displacement'], -p['displacement']] for p in pairs], dtype=float)
    idx = chart.owner_index[ends]                                       # k x 2
    flat = idx.reshape(-1)
    Gm = f.green_columns(flat)[flat].reshape(k, 2, k, 2)
    J_green = np.einsum('ai,aibj,bj->ab', q, Gm, q)
    iu = np.triu_indices(k, 1)
    bridge = np.array([bool(chart.bridge[p['seam']]) for p in pairs])
    out = dict(pairs=k, pairs_on_a_bridge=int(bridge.sum()), poisson_residual=resid,
               identity_abs_max=float(np.abs(J - J_green)[iu].max()), coulomb_norm2_mean=float(np.diag(J).mean()))
    for name, dirs_fn in dirs_of.items():
        dirs = dirs_fn(ends)                                            # k x 2 x 3
        centre = dirs.sum(axis=1)
        centre /= np.linalg.norm(centre, axis=1)[:, None]
        ang = np.arccos(np.clip(centre @ centre.T, -1.0, 1.0))[iu]
        Jp = np.zeros((k, k))
        for i in range(2):
            for j in range(2):
                cosg = np.clip(dirs[:, i] @ dirs[:, j].T, -1.0, 1.0)
                Jp += np.outer(q[:, i], q[:, j]) * (-np.log(np.maximum(1.0 - cosg, 1e-300)) / (4.0 * np.pi))
        good = ~(bridge[iu[0]] | bridge[iu[1]]) & (ang > np.quantile(ang, 0.2))
        x, y = Jp[iu][good], J[iu][good]
        slope = float(x @ y / (x @ x))
        out[name] = dict(g_from_pairs=slope, correlation=float(np.corrcoef(x, y)[0, 1]), pairs_of_pairs=int(good.sum()),
                         relative_rms_deviation=float(np.sqrt(((y - slope * x) ** 2).mean() / (y ** 2).mean())))
    # link reading: phase of the moved word after the first record, times kappa
    sh = f.shares(D)
    gk, pk = f.series(f.weights(sh['c']), np.arange(0, 2))
    theta1 = H / 2.0 * sh['dG2'] + pk[1]
    out['link_phase_kappa_first_record'] = dict(expected=H / 2.0 * UNIT ** 2, abs_deviation_max=float(np.abs(theta1 - H / 2.0 * UNIT ** 2).max()))
    return out


def reading(level, full, data):
    wiring = ch.load_wiring(level, data)
    chart = ch.build_chart(wiring, full=full)
    f = md.Field(chart)
    sky = f.sky()
    N = int(chart.n)
    Rc = sky['radius_steps']
    cell = 4.0 * np.pi * Rc ** 2 / N                                    # cell area per owner, (c tick)^2
    c_tick = 1.0 / math.sqrt(cell)
    own = chart.owners[:: max(1, chart.V // SAMPLE)]
    idx = chart.owner_index[own]
    Gm = f.green_columns(idx)[idx]
    light_dirs = f.owner_directions(own, sky['faces'])
    csky, lam, cres = f.coulomb_sky()
    law_light = closed_surface_fit(light_dirs, Gm)
    law_coulomb = closed_surface_fit(csky[idx], Gm)
    g_spectral = 8.0 * np.pi / (chart.V * float(lam.mean()))
    windows = [range_fit(light_dirs, Gm, Rc, w) for w in WINDOWS]
    windows_coulomb_sky = [range_fit(csky[idx], Gm, Rc, w) for w in WINDOWS]
    reg = ch.build_chart(wiring) if full else chart
    pairs = ch.strict_pairs(wiring, reg)
    if full:                                                            # same gateways on the fully enrolled screen
        for p in pairs:
            seam, sign = chart.seam_of[(p['owners'][0], p['slots'][0])]
            if sign != 1:
                raise ValueError('The seam of a birth is stored from its smaller owner.')
            p['seam'] = seam
    dirs_of = dict(light_sky=lambda ends: f.owner_directions(ends, sky['faces']),
                   coulomb_sky=lambda ends: csky[chart.owner_index[ends]])
    g = law_light['g']
    return dict(level=level, enrollment='every gateway' if full else 'registered', owners=N, component=int(chart.V),
                seams=int(chart.S), faces=int(chart.F), h=H,
                light=dict(radius_ticks=Rc, cell_area_light_ticks2=cell, cell_lengths_per_tick=c_tick,
                           cell_lengths_per_step_time=c_tick / H, speed2_hexagon_units=sky['speed2_area_units'],
                           triplet_spread=sky['triplet_spread']),
                coulomb=dict(light_sky=law_light, coulomb_sky=law_coulomb, g_spectral=g_spectral,
                             coulomb_sky_eigenvalues=[float(v) for v in lam], coulomb_sky_residual=cres,
                             g_over_light_speed2=g / sky['speed2_area_units']),
                range_reading=dict(alpha_s_kappa_closed_surface=UNIT ** 2 * g * H / (2.0 * np.pi),
                                   alpha_s_kappa_closed_surface_se=UNIT ** 2 * law_light['g_jackknife_se'] * H / (2.0 * np.pi),
                                   light_sky_windows=windows, coulomb_sky_windows=windows_coulomb_sky),
                pairs=pair_reading(f, chart, pairs, dirs_of),
                link_reading=dict(phase_kappa_per_record=H / 2.0 * UNIT ** 2,
                                  phase_kappa_per_cell_crossing=UNIT ** 2 / (2.0 * c_tick / H),
                                  kappa_alpha=UNIT ** 2 / (4.0 * np.pi * c_tick / H)))


def conversion(kappa_alpha):
    """kappa for a given alpha, and alpha for the declared kappa, under the link normalization of the paper."""
    return dict(kappa_alpha=kappa_alpha, alpha_inverse_per_kappa=1.0 / kappa_alpha,
                kappa_at_thomson=kappa_alpha * ALPHA_INV_THOMSON,
                kappa_at_unified_electric=kappa_alpha * ALPHA_INV_UNIFIED_ELECTRIC,
                kappa_at_unified=kappa_alpha * ALPHA_U_INV,
                alpha_inverse_at_declared_kappa=KAPPA_DECLARED / kappa_alpha)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--data', required=True, help='folder of pair_field exports (pairs_L<level>.json); missing levels are exported')
    ap.add_argument('--levels', default='3,4,5')
    ap.add_argument('--out', default=os.path.join(HERE, 'results.json'))
    ap.add_argument('--light', default=os.path.join(HERE, '..', 'sphere_light', 'results.json'))
    a = ap.parse_args()
    levels = [int(v) for v in a.levels.split(',')]
    rows = []
    for level in levels:
        for full in (False, True):
            r = reading(level, full, a.data)
            r['conversion'] = conversion(r['link_reading']['kappa_alpha'])
            rows.append(r)
            print('L%d %-13s R/c %8.3f ticks  cell %.5f  g %.4f (coulomb sky %.4f, spectral %.4f, pairs %.4f)  alpha_s kappa %.4f (near window %.4f, Coulomb sky %.4f)  kappa alpha %.5f'
                  % (level, r['enrollment'], r['light']['radius_ticks'], r['light']['cell_area_light_ticks2'], r['coulomb']['light_sky']['g'],
                     r['coulomb']['coulomb_sky']['g'], r['coulomb']['g_spectral'], r['pairs']['coulomb_sky']['g_from_pairs'],
                     r['range_reading']['alpha_s_kappa_closed_surface'], r['range_reading']['light_sky_windows'][0]['alpha_s_kappa'],
                     r['range_reading']['coulomb_sky_windows'][0]['alpha_s_kappa'],
                     r['link_reading']['kappa_alpha']), flush=True)
    with open(a.light) as handle:
        light = json.load(handle)
    asym = light['radius']['asymptote']
    stored = {kind: {L: dict(radius_ticks=v['radius_ticks'], cell_area=v['cell_area']) for L, v in light['radius'][kind].items()}
              for kind in ('registered', 'full')}
    large = []
    for kind, cell in (('registered, Level 8', light['radius']['registered']['8']['cell_area']),
                       ('registered, limit of the light study', asym['cell_area_seen_by_the_l1_triplet']),
                       ('every gateway, Level 8', light['radius']['full']['8']['cell_area'])):
        ka = UNIT ** 2 * H * math.sqrt(cell) / (4.0 * np.pi)
        large.append(dict(screen=kind, cell_area_light_ticks2=cell, **conversion(ka)))
    out = dict(schema='ldc.pair-coupling.v1', seed=str(json.load(open(ch.wiring_path(a.data, levels[0])))['seed']),
               constants=dict(h=H, charge_unit_thirds=UNIT, kappa_declared=KAPPA_DECLARED, alpha_inverse_thomson=ALPHA_INV_THOMSON,
                              alpha_inverse_unified=ALPHA_U_INV, alpha_inverse_unified_electric=ALPHA_INV_UNIFIED_ELECTRIC,
                              sample=SAMPLE, min_angle=MIN_ANGLE, windows=[list(w) for w in WINDOWS]),
               statements=dict(
                   measured='light radius, cell area, Coulomb slope g, the static coupling of every pair of strict pairs',
                   derived='alpha_s kappa = 9 g h / (2 pi); phase of one charged link per cell crossing of light 9 / (2 kappa c_lat)',
                   premise='4 pi alpha = 9 / (kappa c_lat): the electric normalization of a link in the fine-structure paper, read on the seam',
                   not_measured='the identification of the seam coupling with the Thomson coupling; screening by charged matter; '
                                'a potential that falls as 1/r; a third direction of space'),
               levels=rows, light_study=dict(stored=stored, asymptote=asym), large_screens=large)
    with open(a.out, 'w') as handle:
        json.dump(out, handle, indent=1, sort_keys=True)
        handle.write('\n')
    print('wrote', a.out)


if __name__ == '__main__':
    main()
