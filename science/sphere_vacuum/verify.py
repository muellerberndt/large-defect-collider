#!/usr/bin/env python3
"""Verifier of the sphere vacuum readings in results.json.

It recomputes every Level 3 reading and the Level 3 control from the wiring, recomputes a sample of the Level 4
readings, recomputes the light radius and the refinement readings of Levels 3, 4 and 5 from the sparse operator,
re-derives every fit, table and trend of Levels 3 to 5 from the stored readings, repeats the convention on one
mode in a Fock space, repeats a small case at 60 digits, tests monotonicity under a restriction of the cap algebra
on the control, compares two LAPACK routines of the vacuum decomposition, and runs negative controls that must fail.
Exit status 0 only when every check passes and every negative control fails.

Usage: verify.py [--results FILE] [--cache DIR] [--deep] [--level5]
  --cache DIR  folder for wiring files (exported with Node when absent) and decompositions
  --deep       recompute every reading of the Level 4 fully enrolled chart and the Level 6 refinement readings
               as well (about three minutes)
  --level5     recompute a sample of the Level 5 readings with dense algebra (two decompositions on one
               thread, 4 GB)
"""
import argparse
import json
import os
import sys
import tempfile

for _name in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'VECLIB_MAXIMUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ.setdefault(_name, '1')

import numpy as np            # noqa: E402
import scipy.linalg as sl     # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import caps                   # noqa: E402
import chart as charts        # noqa: E402
import control                # noqa: E402
import readings as R          # noqa: E402
import run                    # noqa: E402
import screen                 # noqa: E402
from vacuum import DUAL, H, screen_vacuum   # noqa: E402

QUIET = lambda text: None


class Report:
    def __init__(self):
        self.count = self.failed = 0

    def check(self, name, ok, detail=''):
        self.count += 1
        self.failed += 0 if ok else 1
        print(('ok    ' if ok else 'FAIL  ') + name + (f' [{detail}]' if detail else ''), flush=True)

    def negative(self, name, mutant_passes, detail=''):
        """A negative control holds when the mutant fails the check that the true construction passes."""
        self.count += 1
        self.failed += 1 if mutant_passes else 0
        print(('FAIL  ' if mutant_passes else 'ok    ') + 'negative control, must fail: ' + name + (f' [{detail}]' if detail else ''), flush=True)


def near(a, b, rel, floor=1e-12):
    if a is None or b is None:
        return a is None and b is None
    return abs(a - b) <= rel * max(abs(a), abs(b)) + floor


def worst(a, b, rel, floor=1e-9, path=''):
    """Largest violation between two nested structures: (excess, path). Excess <= 0 means agreement."""
    if isinstance(a, dict) and isinstance(b, dict):
        if set(a) != set(b):
            return float('inf'), path + ' keys'
        return max((worst(a[k], b[k], rel, floor, f'{path}/{k}') for k in a), default=(-1.0, path))
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            return float('inf'), path + ' length'
        return max((worst(x, y, rel, floor, f'{path}[{i}]') for i, (x, y) in enumerate(zip(a, b))), default=(-1.0, path))
    if isinstance(a, bool) or isinstance(b, bool) or isinstance(a, str) or a is None or b is None:
        return (-1.0, path) if a == b else (float('inf'), path)
    return abs(a - b) - (rel * max(abs(a), abs(b)) + floor), path


def same(report, name, a, b, rel=1e-6, floor=1e-9):
    excess, path = worst(run.clean(a), run.clean(b), rel, floor)
    report.check(name, excess <= 0, '' if excess <= 0 else f'at {path}')


def keyed(rows, fields):
    return {tuple(round(r[f], 6) if isinstance(r[f], float) else r[f] for f in fields): r for r in rows}


def compare_rows(report, name, mine, old, key, exact=(), close=None, pick=None):
    mine, old = keyed(mine, key), keyed(old, key)
    if set(mine) != set(old):
        report.check(name, False, 'different rows')
        return
    bad = None
    for k in old:
        if pick and not pick(old[k]):
            continue
        for f in exact:
            if mine[k][f] != old[k][f]:
                bad = bad or (k, f)
        for f, rel in (close or {}).items():
            if not near(mine[k].get(f), old[k].get(f), rel(old[k]) if callable(rel) else rel):
                bad = bad or (k, f)
    report.check(name, bad is None, '' if bad is None else f'{bad}')


def window(row):
    """Tolerance of a recomputed relative entropy: 1e-6 inside the strict window, and the calibrated bound on the
    part that unresolved modes carry (two double-precision runs can each depart by that bound)."""
    return 1e-6 + 2.0 * caps.SHARE_BOUND * row['unresolved_share']


def accepted(row):
    return row['unresolved_share'] < caps.SHARE_MAX


def stored_parts(results):
    """The stored readings in the form that the tables of run.py take."""
    parts, controls = {}, {}
    for name, c in results['charts'].items():
        parts[name] = dict(level=c['level'], seed=c['seed'], chart=c['chart'], light=c['light'], checks=c['checks'],
                           entropy=run.unpack(c['entropy']), entropy_one_step=run.unpack(c['entropy_one_step']),
                           unruh=run.unpack(c['unruh']), clock=run.unpack(c['clock']),
                           first_law=c['first_law'], refinement=c['refinement'],
                           refinement_places=run.unpack(c['refinement_places']))
        for row in parts[name]['entropy']:
            if row['complement_defect'] is None:
                del row['complement_defect']
    for coupling, meshes in results['control'].items():
        for c in meshes.values():
            controls[(coupling, c['mesh'])] = dict(coupling=coupling, mesh=c['mesh'], unruh=run.unpack(c['unruh']),
                                                    **({'clock': run.unpack(c['clock'])} if 'clock' in c else {}))
    return parts, controls


def structure(report, results):
    expected = {run.chart_name(level, None, full) for level in run.LEVELS for full in (True, False)}
    expected |= {run.chart_name(4, seed, False) for seed in run.SEEDS}
    report.check('all charts of Levels 3, 4, 5 and both extra seeds are stored', expected <= set(results['charts']),
                 f"{sorted(results['charts'])}")
    report.check('schema of the results', results.get('schema') == run.SCHEMA, str(results.get('schema')))
    report.check('the stored gate passed', results['gate']['ok'] and all(c['ok'] for c in results['gate']['checks']))
    for name, c in sorted(results['charts'].items()):
        k = c['checks']
        report.check(f'{name}: Euler number 2 and total area N/2', k['euler'] == 2 and k['area_sum'] == k['area_expected'] == k['owners'] / 2)
        defects = [v for v in c['state'].values() if v is not None]
        report.check(f'{name}: covariance invariant under one step and X P = 1/4 to 1e-12', max(defects) < 1e-12, f'{max(defects):.1e}')
        margins = [cap['margin'] for cap in c['caps']]
        report.check(f'{name}: no cap decided by rounding', min(margins) > 1e-11, f'{min(margins):.1e}')
        mirror = max(m['worst_eps_defect_above_floor'] for m in c['mirror'])
        report.check(f'{name}: cap and complement give the same modes above the floor to 1e-6', mirror <= 1e-6, f'{mirror:.1e}')
        complement = [r['complement_defect'] for r in run.unpack(c['entropy']) if r['complement_defect'] is not None]
        report.check(f'{name}: S_q(cap) = S_q(complement)', len(complement) == 1 and complement[0] < 1e-8, f'{complement}')
        rows = run.unpack(c['unruh']) + run.unpack(c['clock'])
        report.check(f'{name}: the deep share of every reading lies inside its unresolved share',
                     all(0.0 <= r['deep_share'] <= r['unresolved_share'] * (1.0 + 1e-8) + 1e-18 for r in rows))


def calibration(report, results):
    """The stored summary of the 60-digit calibration follows from the stored caps and probes and passes the gate."""
    import calibrate_mp
    for name, c in sorted(results['calibration'].items()):
        summary = calibrate_mp.summarise(dict(probes=run.unpack(c['probes']), caps=c['caps']), caps.RHO_FLOOR)
        same(report, f'calibration {name}: stored summary follows from the stored caps and probes', summary, c['summary'], 1e-8, 1e-15)
        for check in run.calibration_checks(c['level'], summary):
            report.check(f"calibration {check['name']}", check['ok'], f"{check['value']}")


def one_mode(report):
    """One thermal mode in a Fock space: <x^2> = nu and S(displaced || thermal) = eps (dx^2 + dp^2) / 2."""
    size, nu, dx, dp = 140, 0.8, 0.3, -0.2
    eps = np.log((nu + 0.5) / (nu - 0.5))
    weights = (1.0 - np.exp(-eps)) * np.exp(-eps * np.arange(size))
    lower = np.diag(np.sqrt(np.arange(1.0, size)), 1)
    x = (lower + lower.T) / np.sqrt(2.0)
    report.check('one mode: nu = <x^2> of the thermal state with modular energy eps', near(float(weights @ np.diag(x @ x)), nu, 1e-10))
    amplitude = (dx + 1j * dp) / np.sqrt(2.0)
    shift = sl.expm(amplitude * lower.T - np.conj(amplitude) * lower)
    rho = (shift * weights) @ shift.conj().T
    report.check('one mode: the kick moves <x> by dx', near(float(np.trace(rho @ x).real), dx, 1e-9))
    lam = np.clip(np.linalg.eigvalsh(0.5 * (rho + rho.conj().T)), 1e-300, None)
    relative = float((lam * np.log(lam)).sum() - (np.diag(rho).real * np.log(weights)).sum())
    report.check('one mode: S = eps (dx^2 + dp^2) / 2', near(relative, eps * (dx * dx + dp * dp) / 2.0, 1e-8),
                 f'{relative:.10f} against {eps * (dx * dx + dp * dp) / 2.0:.10f}')


def small_mp(report, cache):
    import calibrate_mp
    result = calibrate_mp.at_floor(calibrate_mp.calibrate(1, True, [1.2, 1.5, 1.0], cache, log=QUIET))
    s = result['summary']
    report.check('60 digits, Level 1: both readers see the same modes', s['worst_mode_defect_above_floor'] <= 1e-9,
                 f"{s['worst_mode_defect_above_floor']:.1e}")
    report.check('60 digits, Level 1: every relative entropy agrees to 1e-9', s['probes'] >= 8 and s['worst_defect_accepted'] <= 1e-9,
                 f"{s['probes']} probes, {s['worst_defect_accepted']:.1e}")
    entropy = max(c['entropy_defect_of_double'] for c in result['caps'])
    report.check('60 digits, Level 1: cap entropies agree to 1e-12', entropy <= 1e-12, f'{entropy:.1e}')


def compare_chart(report, name, mine, old):
    report.check(f'{name}: chart counts', mine['checks'] == old['checks'])
    report.check(f'{name}: light radius', near(mine['light']['R_over_c'], old['light']['R_over_c'], 1e-9))
    compare_rows(report, f'{name}: entropy of every cap', mine['entropy'], run.unpack(old['entropy']), ('centre', 'alpha'),
                 exact=('faces', 'boundary_seams'), close=dict(S=1e-8, share=1e-9, edge_angle=1e-9))
    seam_ticks = DUAL * mine['light']['R_over_c'] / (mine['light']['R_geo'] * H)
    same(report, f'{name}: entropy fits', R.entropy_fits(mine['entropy'], seam_ticks), old['entropy_fit'], 1e-6)
    compare_rows(report, f'{name}: entropy of every cap, records of one step', mine['entropy_one_step'], run.unpack(old['entropy_one_step']),
                 ('centre', 'alpha'), exact=('faces', 'boundary_seams'), close=dict(S=1e-8))
    same(report, f'{name}: mutual information, records of one step', mine['mutual_one_step'], old['mutual_information_one_step'], 1e-6, 1e-11)
    key = ('centre', 'alpha', 'width', 'depth', 'kind')
    compare_rows(report, f'{name}: relative entropies and ratios inside the window', mine['unruh'], run.unpack(old['unruh']), key,
                 close=dict(S=window, ratio_sky=window, ratio_local=window), pick=accepted)
    compare_rows(report, f'{name}: resolved flags', mine['unruh'], run.unpack(old['unruh']), key, exact=('resolved',),
                 pick=lambda r: not caps.SHARE_MAX / 3 < r['unresolved_share'] < caps.SHARE_MAX * 3)
    key = ('centre', 'share_nominal')
    compare_rows(report, f'{name}: cap clock', mine['clock'], run.unpack(old['clock']), key, exact=('faces',),
                 close=dict(q_sky=window, q_local=window, q_predicted=1e-9), pick=accepted)
    compare_rows(report, f'{name}: cap clock, temperature brackets', mine['clock'], run.unpack(old['clock']), key,
                 close=dict(q_temperature_sky_low=2e-3, q_temperature_sky_high=2e-3, q_temperature_local_low=2e-3,
                            q_temperature_local_high=2e-3, q_temperature_sky_literal_modes=2e-2))
    ok = True
    for a, b in zip(mine['first_law'], old['first_law']):
        for kind in ('thermal', 'squeeze'):
            for x, y in zip(a[kind], b[kind]):
                ok = ok and near(x['dS'], y['dS'], 1e-6, 1e-13) and near(x['dK'], y['dK'], 1e-6, 1e-13)
    report.check(f'{name}: first law, delta S and delta K', ok)
    orders = [abs(e[kind]['order'] - 2.0) for e in run.first_law_summary(mine['first_law']) for kind in ('thermal', 'squeeze')]
    report.check(f'{name}: first law, the difference falls as the square of the step', max(orders) < 0.05, f'{max(orders):.3f}')
    same(report, f'{name}: refinement readings', mine['refinement'], old['refinement'], 1e-8)
    compare_rows(report, f'{name}: bump readings at landmark places', mine['refinement_places'], run.unpack(old['refinement_places']),
                 ('place',), close=dict(flux_variance=1e-8, area_density=1e-8))
    same(report, f'{name}: mutual information', mine['mutual'], old['mutual_information'], 1e-6, 1e-11)
    mirror = max(m['worst_eps_defect_above_floor'] for m in mine['mirror'])
    report.check(f'{name}: cap and complement modes agree above the floor', mirror <= 1e-6, f'{mirror:.1e}')


def level3(report, results, cache):
    for full in (True, False):
        name = run.chart_name(3, None, full)
        compare_chart(report, name, run.clean(run.chart_part(3, None, full, cache, QUIET)), results['charts'][name])
    mine = run.clean(run.control_part(3, 'conformal', cache, QUIET))
    old = results['control']['conformal']['mesh_3']
    compare_rows(report, 'conformal control, mesh 3: ratios inside the window', mine['unruh'], run.unpack(old['unruh']),
                 ('centre', 'alpha', 'width', 'depth', 'kind'), close=dict(S=window, ratio_sky=window), pick=accepted)
    checks = run.control_checks(mine)
    report.check('conformal control, mesh 3: the reader returns the known answer', all(c['ok'] for c in checks),
                 '; '.join(f"{c['value']:.4f} of {c['limit']}" for c in checks))
    dropped = [abs(r['q_temperature_sky_literal_modes'] / r['q_predicted'] - 1.0) for r in mine['clock'] if r['share_nominal'] >= 0.6]
    report.negative('conformal control, mesh 3: a reader that drops the modes beyond the literal window returns the known '
                    'cap clock at shares 0.6 and 0.7', min(dropped) <= run.GATE_CLOCK[3], f'departure {min(dropped):.3f} to {max(dropped):.3f}')


def restriction(report, cache):
    """Monotonicity on the conformal control. A cap observer who holds differences of phi and the fluxes given
    their sum holds a part of the records of the observer who holds every phi. Its relative entropy for the same
    kick is no larger. For a flux kick the two agree to 1e-3."""
    model = control.round_sphere(3, cache=cache)
    grid = dict(widths=[w for w in run.ANGULAR_WIDTHS if w >= 2.9 * model.lattice], angular=True)
    key = ('centre', 'alpha', 'width', 'depth', 'kind')
    every = keyed(R.unruh_rows(model, control.centres(model), **grid)[0], key)
    model.vac.gauge = model.gauge = True
    fewer = keyed(R.unruh_rows(model, control.centres(model), **grid)[0], key)
    pairs = [(every[k], fewer[k]) for k in sorted(every) if accepted(every[k]) and accepted(fewer[k])]
    excess = max(b['S'] / a['S'] - 1.0 - window(a) - window(b) for a, b in pairs)
    report.check('conformal control, mesh 3: the observer of differences of phi reads no more relative entropy than the '
                 'observer of every phi', len(pairs) >= 20 and excess <= 0.0,
                 f"{len(pairs)} kicks, ratios {min(b['S'] / a['S'] for a, b in pairs):.4f} to {max(b['S'] / a['S'] for a, b in pairs):.6f}")
    flux = [abs(b['S'] / a['S'] - 1.0) for a, b in pairs if a['kind'] == 'magnetic']
    report.check('conformal control, mesh 3: both observers read a flux kick alike to 1e-3', max(flux) <= 1e-3,
                 f'{max(flux):.1e} in {len(flux)} kicks')


def drivers(report, cache):
    """The cap readings do not hang on the LAPACK routine that decomposes the stiffness. The Level 5 registered chart
    takes evd; every other chart takes evr."""
    model = screen.load_model(3, full=True, cache=cache)
    faces = caps.Cap(model, screen.centres(model)[1]['centre'], np.pi / 2).faces
    read = []
    for driver in ('evr', 'evd'):
        vac = screen_vacuum(model.chart, driver=driver)
        modes = caps.Reduction(vac.A_rows(faces), vac.B_rows(faces), gauge=True, vectors='sines')
        read.append((vac.purity_defect(), modes.entropy(), modes.sin, modes.eps))
    report.check('Level 3: X P = 1/4 to 1e-12 with either LAPACK routine', max(read[0][0], read[1][0]) < 1e-12,
                 f'{read[0][0]:.1e}, {read[1][0]:.1e}')
    report.check('Level 3: both LAPACK routines give the same entropy of the hemisphere', near(read[0][1], read[1][1], 1e-10),
                 f'{abs(read[0][1] - read[1][1]):.1e}')
    above = (read[0][2] >= caps.RHO_FLOOR) & (read[1][2] >= caps.RHO_FLOOR)
    defect = float((np.abs(read[0][3] - read[1][3]) / read[0][3])[above].max())
    report.check('Level 3: both LAPACK routines give the same modular energies above the floor to 1e-6', defect <= 1e-6,
                 f'{int(above.sum())} modes, {defect:.1e}')


def sample(report, results, cache, level):
    """A sample of one level recomputed: light radius, three entropies, the kicks in one cap."""
    for full in (True, False):
        name = run.chart_name(level, None, full)
        old = results['charts'][name]
        model = screen.load_model(level, full=full, cache=cache)
        centre = screen.centres(model)[1:2]
        report.check(f'{name}: light radius recomputed', near(model.light['R_over_c'], old['light']['R_over_c'], 1e-9))
        mine = run.clean(R.entropy_table(model, centre, alphas=R.ENTROPY_ALPHAS[1:8:3], complement=-1))
        stored = [r for r in run.unpack(old['entropy']) if r['centre'] == 'generic_1' and any(near(r['alpha'], m['alpha'], 1e-9) for m in mine)]
        compare_rows(report, f'{name}: three cap entropies recomputed', mine, stored, ('centre', 'alpha'),
                     exact=('faces', 'boundary_seams'), close=dict(S=1e-8))
        rows = run.clean(R.unruh_rows(model, centre, alphas=(0.7,))[0])
        stored = [r for r in run.unpack(old['unruh']) if r['centre'] == 'generic_1' and near(r['alpha'], 0.7, 1e-9)]
        compare_rows(report, f'{name}: kicks in one cap recomputed', rows, stored, ('centre', 'alpha', 'width', 'depth', 'kind'),
                     close=dict(S=window, ratio_sky=window, ratio_local=window), pick=accepted)


def sparse(report, results, cache, levels):
    """Refinement readings and light radius of both charts of a level from the sparse operator (no dense algebra)."""
    keys = ('flux_variance', 'potential_difference_variance', 'flux_cross', 'flux_cross_normalised')
    stored = {r['level']: r for r in results['refine']}
    for level in levels:
        if level not in stored:
            report.check(f'Level {level}: refinement readings from the sparse operator are stored', False)
            continue
        mine = run.clean(run.refine_part(level, cache, QUIET))
        same(report, f'Level {level}: refinement readings recomputed by Lanczos', mine, stored[level], 1e-7)
        for full in (True, False):
            name, family = run.chart_name(level, None, full), 'fully enrolled' if full else 'registered'
            if name not in results['charts'] or 'absent' in mine[family]:
                continue
            old = results['charts'][name]
            report.check(f'{name}: chart counts recomputed', mine[family]['checks'] == old['checks'])
            report.check(f'{name}: light radius from sparse eigenpairs equals the stored one', near(mine[family]['R_over_c'], old['light']['R_over_c'], 1e-8),
                         f"{mine[family]['R_over_c']:.8f}")
            defect = max(abs(old['refinement'][k] - mine[family][k]) / abs(mine[family][k]) for k in keys)
            report.check(f'{name}: stored dense refinement readings agree with the Lanczos readings', defect < 1e-6, f'{defect:.1e}')


def derived(report, results):
    """Every fit, table and trend follows from the stored readings. No unresolved reading enters a ratio table."""
    parts, controls = stored_parts(results)
    fits, unruh = {}, {}
    for name, p in sorted(parts.items()):
        c = results['charts'][name]
        seam_ticks = DUAL * p['light']['R_over_c'] / (p['light']['R_geo'] * H)
        fits[name], unruh[name] = R.entropy_fits(p['entropy'], seam_ticks), run.unruh_summary(p['unruh'])
        ok = max(worst(run.clean(a), b, 1e-6, 1e-9)[0] for a, b in (
            (fits[name], c['entropy_fit']), (R.entropy_fits(p['entropy_one_step'], seam_ticks), c['entropy_fit_one_step']),
            (unruh[name], c['unruh_summary']), (run.clock_summary(p['clock']), c['clock_summary']),
            (run.first_law_summary(p['first_law']), c['first_law_summary']))) <= 0
        report.check(f'{name}: fits and tables follow from the stored readings', ok)
        for kind in ('electric', 'magnetic'):
            grid = [r for r in p['unruh'] if r['kind'] == kind and r['depth'] >= run.GRID_DEPTH]
            resolved = sum(1 for r in grid if r['unresolved_share'] < caps.SHARE_MAX)
            flagged = sum(1 for r in grid if r['resolved'])
            report.check(f'{name}: {kind} ratios use the readings inside the window only',
                         resolved == flagged == c['unruh_summary'][kind]['ratio_sky']['n'] == c['unruh_summary'][kind]['resolved'])
    same(report, 'entropy fit over the levels follows from the stored readings', run.entropy_levels(parts), results['summary']['entropy_levels'])
    same(report, 'trend tables follow from the stored readings', run.unruh_trends(parts, controls), results['summary']['unruh_trends'])
    same(report, 'seed scatter follows from the stored readings', run.seed_scatter(parts, fits, unruh),
         results['summary']['seed_scatter_level_4_registered'])
    same(report, 'refinement table follows from the stored readings', run.refinement_summary(parts, results['refine']),
         results['summary']['refinement'])
    for mesh, c in sorted(results['control']['conformal'].items()):
        checks = run.control_checks(dict(mesh=c['mesh'], unruh=run.unpack(c['unruh']), **({'clock': run.unpack(c['clock'])} if 'clock' in c else {})))
        report.check(f'conformal control {mesh}: the stored readings pass the gate', all(k['ok'] for k in checks),
                     '; '.join(f"{k['value']:.4f} of {k['limit']}" for k in checks))


def negatives(report, results, cache):
    model = screen.load_model(3, full=True, cache=cache)
    centre = screen.centres(model)[1]
    alpha = R.ENTROPY_ALPHAS[3]
    cap = caps.Cap(model, centre['centre'], alpha)
    stored = [r for r in run.unpack(results['charts']['L3_full']['entropy']) if r['centre'] == 'generic_1' and near(r['alpha'], alpha, 1e-9)][0]['S']
    entropy = cap.reduce(vectors=False).entropy()
    report.check('cap entropy without a regulator equals the stored value', near(entropy, stored, 1e-8), f'{entropy:.10f}')
    regulated = screen_vacuum(model.chart, regulator=1e-6)
    mutant = caps.Reduction(regulated.A_rows(cap.faces), regulated.B_rows(cap.faces), gauge=False, vectors=False).entropy()
    report.negative('a regulated zero mode (mu^2 = 1e-6) leaves the cap entropy at the stored value', near(mutant, stored, 1e-8),
                    f'{mutant:.6f} against {stored:.6f}')

    row = R.cap_clock(model, [centre], shares=(0.7,))[0]
    try:
        caps.accepted(dict(S=1.0, unresolved_share=row['unresolved_share']))
        passes = True
    except caps.Unresolved:
        passes = False
    report.negative('a probe outside the window is accepted', passes, f"share of unresolved modes {row['unresolved_share']:.1e}")
    inside = R.unruh_rows(model, [centre], alphas=(0.7,))[0][0]
    report.check('a probe inside the window is accepted', caps.accepted(inside) == inside['S'], f"share {inside['unresolved_share']:.1e}")

    true_defect = model.vac.step_defect()
    report.check('the covariance is invariant under one step', true_defect < 1e-12, f'{true_defect:.1e}')
    mutant = screen_vacuum(charts.build(charts.wiring(3, None, cache), full=True, pentagon_area=1.0))
    defect = mutant.step_defect(area=model.chart.area)
    report.negative('the vacuum built with unit areas on pentagons is invariant under the step', defect < 1e-12, f'defect {defect:.1e}')

    for name, c in sorted(results['calibration'].items()):
        probes = run.unpack(c['probes'])
        beyond = [p['gram_defect'] for p in probes if p['gram_literal_share'] >= caps.SHARE_MAX]
        if beyond:
            report.negative(f'calibration {name}: the reader that takes nu^2 as eigenvalues agrees with 60 digits beyond eps = 25',
                            max(beyond) <= 1e-6, f'defect up to {max(beyond):.1e} in {len(beyond)} probes')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--results', default=os.path.join(HERE, 'results.json'))
    parser.add_argument('--cache', default=None)
    parser.add_argument('--deep', action='store_true')
    parser.add_argument('--level5', action='store_true')
    args = parser.parse_args()
    with open(args.results) as handle:
        results = json.load(handle)
    report = Report()
    with tempfile.TemporaryDirectory() as temporary:
        cache = args.cache or temporary
        structure(report, results)
        calibration(report, results)
        one_mode(report)
        small_mp(report, cache)
        level3(report, results, cache)
        restriction(report, cache)
        drivers(report, cache)
        sample(report, results, cache, 4)
        sparse(report, results, cache, (3, 4, 5))
        derived(report, results)
        negatives(report, results, cache)
        if args.deep:
            name = run.chart_name(4, None, True)
            compare_chart(report, name + ' (all readings)', run.clean(run.chart_part(4, None, True, cache, QUIET)), results['charts'][name])
            sparse(report, results, cache, (6,))
        if args.level5:
            sample(report, results, cache, 5)
    print(f'{report.count} checks, {report.failed} failed')
    sys.exit(1 if report.failed else 0)


if __name__ == '__main__':
    main()
