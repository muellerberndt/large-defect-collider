#!/usr/bin/env python3
"""Vacuum of the face field on a complete sphere as cap observers read it: all readings and their tables.

Stages. Each stage writes one part file into the cache folder. `assemble` writes results.json.
  control  --mesh M --coupling conformal|minimal   round finite-element sphere; conformal has a known answer
  gate                                             checks the 60-digit calibration and the conformal control
  chart    --level L [--seed S] [--full]           all readings of one chart; refused unless the gate passed
  refine   --level L                               refinement readings without dense algebra
  assemble [--out FILE]                            fits, tables and trends from the parts
  all                                              every stage in order for Levels 3, 4, 5 (about two hours)

The calibration files calibration_L2.json and calibration_L3.json come from calibrate_mp.py and lie in the cache.
Options: --cache DIR (wiring files, decompositions, parts), --threads 1|2 (dense algebra; one thread when absent).
Accelerate on macOS runs its QR and SVD on more than two cores under a cap of 2. The stored results use one thread.
Every number is a diagnostic of the computation or a reading of a named cap observer. One field step is no clock.
"""
import argparse
import copy
import json
import os
import sys
import time


def _preset_threads():
    count = sys.argv[sys.argv.index('--threads') + 1] if '--threads' in sys.argv[:-1] else None
    if count not in (None, '1', '2'):
        raise SystemExit('--threads takes 1 or 2')
    for name in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'VECLIB_MAXIMUM_THREADS', 'MKL_NUM_THREADS'):
        if count:
            os.environ[name] = count
        else:
            os.environ.setdefault(name, '1')


_preset_threads()

import numpy as np   # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import calibrate_mp        # noqa: E402
import caps                # noqa: E402
import chart as charts     # noqa: E402
import control             # noqa: E402
import readings as R       # noqa: E402
import screen              # noqa: E402
from vacuum import C_LATTICE, DUAL, H, LATTICE   # noqa: E402

SCHEMA = 'ldc.sphere-vacuum.v1'
LEVELS = (3, 4, 5)
REFINE_LEVELS = (3, 4, 5, 6)              # levels of the refinement readings from the sparse operator
SEEDS = ('11', '12')
GRID_DEPTH = 1.5                          # smallest depth of the specified grid, in widths
STORE_FACES = 6000                        # a chart with more faces keeps no cap modes between readings (memory)
GATE_WIDE, GATE_NARROW = 0.015, 0.035     # allowed departure of the conformal control: width >= 6, >= 3 mesh lengths
GATE_CLOCK = {3: 0.02, 4: 0.01}             # allowed departure of the control's cap clock by mesh level
UNRUH_COLUMNS = ['centre', 'alpha', 'width', 'width_angle', 'depth', 'kind', 'pure_modes', 'S', 'unresolved_share', 'literal_share',
                 'deep_share', 'eps_mean', 'resolved', 'ratio_sky', 'ratio_local', 'ratio_sky_weight', 'ratio_local_weight']


def radius(level):
    """R_geo of a complete sphere: total area 10 * 4^level in hexagon areas."""
    return float(np.sqrt(10.0 * 4 ** level / (4.0 * np.pi)))


ANGULAR_WIDTHS = tuple(3.0 * 2 ** k * LATTICE / radius(5) for k in range(3))   # 3, 6, 12 lattice lengths of Level 5


def clean(value, digits=10):
    if isinstance(value, dict):
        return {str(k): clean(v, digits) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [clean(v, digits) for v in value]
    if isinstance(value, (bool, np.bool_)):
        return bool(value)
    if isinstance(value, (int, np.integer)):
        return int(value)
    if isinstance(value, (float, np.floating)):
        return float(f'{float(value):.{digits}g}') if np.isfinite(value) else None
    return value


def dump(value, depth=0, limit=4):
    """JSON text with sorted keys: dictionaries indented to a fixed depth, rows on single lines."""
    if isinstance(value, dict) and value and depth < limit:
        pad = ' ' * (depth + 1)
        items = [f'{pad}{json.dumps(k)}: {dump(value[k], depth + 1, limit)}' for k in sorted(value)]
        return '{\n' + ',\n'.join(items) + '\n' + ' ' * depth + '}'
    if isinstance(value, list) and value and isinstance(value[0], (list, dict)) and depth <= limit:
        pad = ' ' * (depth + 1)
        return '[\n' + ',\n'.join(pad + json.dumps(v, sort_keys=True) for v in value) + '\n' + ' ' * depth + ']'
    return json.dumps(value, sort_keys=True)


def pack(rows, columns):
    return dict(columns=list(columns), rows=[[row.get(c) for c in columns] for row in rows])


def unpack(table):
    return [dict(zip(table['columns'], row)) for row in table['rows']]


def part_path(cache, name):
    return os.path.join(cache, f'part_{name}.json')


def write_part(cache, name, data):
    os.makedirs(cache, exist_ok=True)
    with open(part_path(cache, name), 'w') as handle:
        json.dump(clean(data), handle, sort_keys=True)


def read_part(cache, name):
    with open(part_path(cache, name)) as handle:
        return json.load(handle)


def chart_name(level, seed=None, full=False):
    return f"L{level}_{'full' if full else 'registered'}" + (f'_s{seed}' if seed else '')


def stats(values):
    v = np.asarray([x for x in values if x is not None], float)
    if not len(v):
        return dict(n=0)
    return dict(n=int(len(v)), mean=float(v.mean()), sd=float(v.std(ddof=1)) if len(v) > 1 else 0.0,
                min=float(v.min()), max=float(v.max()))


def local_summary(model):
    iso, aniso = model.local.isotropic(), model.local.anisotropy()
    return dict(kernel_width=model.local.width, scale_min=float(iso.min()), scale_mean=float(iso.mean()),
                scale_max=float(iso.max()), scale_sd=float(iso.std()), anisotropy_mean=float(aniso.mean()),
                anisotropy_max=float(aniso.max()))


# Stages.

def control_part(mesh, coupling, cache, log):
    model = control.round_sphere(mesh, cache=cache, mass2=0.25 if coupling == 'conformal' else 0.0)
    cs = control.centres(model)[:(2 if mesh <= 4 else 1)]
    widths = [w for w in ANGULAR_WIDTHS if w >= 2.9 * model.lattice]
    store = {} if mesh <= 4 else None
    rows, cap_rows = R.unruh_rows(model, cs, widths=widths, angular=True, log=log, store=store)
    part = dict(kind='control', coupling=coupling, mesh=mesh, vertices=int(model.vac.F), mesh_length=model.lattice,
                local_light=local_summary(model), unruh=rows, caps=cap_rows)
    if model.vac.F <= 3000:
        part['purity_defect'] = model.vac.purity_defect()
    if mesh <= 4:
        last = cs[-1]
        part['mirror'] = R.mirror_check(model, caps.Cap(model, last['centre'], np.pi / 2),
                                        store.get((last['name'], round(np.pi / 2, 9))))
        part['clock'] = R.cap_clock(model, cs, log=log, store=store)
    return part


def chart_part(level, seed, full, cache, log):
    model = screen.load_model(level, seed=seed, full=full, cache=cache)
    vac, chart = model.vac, model.chart
    cs = screen.centres(model)
    part = dict(kind='chart', level=level, seed=str(chart.seed), chart='fully enrolled' if full else 'registered',
                checks=chart.checks(), light=model.light, local_light=local_summary(model),
                landmark_areas=[float(chart.area[f]) for f in chart.landmark_faces],
                state=dict(purity_defect=vac.purity_defect(), factor_step_defect=vac.factor_step_defect(),
                           step_defect=vac.step_defect() if vac.F <= 3000 else None))
    log(f'  state: {part["state"]}, eigenvectors by LAPACK {vac.driver}')
    part['entropy'] = R.entropy_table(model, cs)
    part['mutual'] = R.mutual_information(model, cs[1])
    one_step = copy.copy(model)
    one_step.vac = vac.with_centring('potential')
    part['entropy_one_step'] = R.entropy_table(one_step, cs, complement=-1)
    part['mutual_one_step'] = R.mutual_information(one_step, cs[1])
    log('  entropy and mutual information read')
    store = {} if vac.F <= STORE_FACES else None
    part['unruh'], part['caps'] = R.unruh_rows(model, cs, log=log, store=store)
    half = caps.Cap(model, cs[1]['centre'], np.pi / 2)
    part['mirror'] = [R.mirror_check(model, half, (store or {}).get((cs[1]['name'], round(np.pi / 2, 9))))]
    if level <= 4:
        part['mirror'].append(R.mirror_check(model, caps.Cap(model, cs[1]['centre'], 1.0)))
    log('  mirror check read')
    part['first_law'] = [R.first_law(model, cs[1], a) for a in ((0.4, 0.7) if level <= 4 else (0.4,))]
    part['clock'] = R.cap_clock(model, cs if level <= 4 else cs[1:2], log=log, store=store)
    part['refinement'] = R.refinement(model, cs)
    part['refinement_places'] = R.refinement_places(model)
    return part


def refine_part(level, cache, log):
    """Refinement readings of both charts of one level from the sparse operator (Lanczos, no dense algebra)."""
    out = dict(kind='refine', level=level)
    for full in (True, False):
        family = 'fully enrolled' if full else 'registered'
        try:
            chart = charts.load(level, full=full, cache=cache)
        except ValueError as error:      # a chart that charts.load refuses is reported as absent
            out[family] = dict(absent=str(error))
            log(f'  Level {level} {family}: no chart ({error})')
            continue
        out[family] = dict(R.refinement_lanczos(chart, screen.centres), checks=chart.checks())
        log(f'  Level {level} {family}: {chart.F} faces')
    return out


def read_calibration(cache, level):
    """The 60-digit calibration of one level, read at the sine floor in force."""
    with open(os.path.join(cache, f'calibration_L{level}.json')) as handle:
        return calibrate_mp.at_floor(json.load(handle))


def calibration_checks(level, summary):
    """Agreement of the double-precision reader with 60 digits at the floor in force."""
    s, between = summary, summary['worst_defect_over_share']
    return [dict(name=f'Level {level}: the calibration is read at the sine floor in force', ok=bool(s['rho_floor'] == caps.RHO_FLOOR),
                 value=s['rho_floor']),
            dict(name=f'Level {level}: modes above the sine floor agree with 60 digits to 1e-6',
                 ok=bool(s['worst_mode_defect_above_floor'] <= R.AGREE), value=s['worst_mode_defect_above_floor']),
            dict(name=f'Level {level}: the part of every reading inside the window agrees with 60 digits to 1e-6',
                 ok=bool(s['worst_window_defect'] <= R.AGREE), value=s['worst_window_defect'], readings=s['probes']),
            dict(name=f'Level {level}: readings with unresolved share below {caps.SHARE_STRICT:g} agree with 60 digits to 1e-6',
                 ok=bool(s['strict'] > 0 and s['worst_defect_strict'] <= R.AGREE), value=s['worst_defect_strict'], readings=s['strict']),
            dict(name=f'Level {level}: every other reading departs from 60 digits by at most {caps.SHARE_BOUND:g} times its unresolved share',
                 ok=bool(between is None or between <= caps.SHARE_BOUND), value=between, readings=s['beyond_strict'])]


def thin_modes(rows, keep=24):
    """Every mode with sine below 1e-8 and a thinned list of the modes above (rows sorted by falling sine)."""
    shallow = [r for r in rows if r[0] >= 1e-8]
    return shallow[::max(1, len(shallow) // keep)] + [r for r in rows if r[0] < 1e-8]


def gate(cache):
    """The two conditions for any table: agreement with 60 digits inside the window, and the conformal control."""
    checks = []
    for level in (2, 3):
        if not os.path.exists(os.path.join(cache, f'calibration_L{level}.json')):
            checks.append(dict(name=f'calibration at Level {level} exists', ok=False, value=None))
            continue
        checks += calibration_checks(level, read_calibration(cache, level)['summary'])
    for mesh in (3, 4):
        if not os.path.exists(part_path(cache, f'control_conformal_m{mesh}')):
            checks.append(dict(name=f'conformal control at mesh {mesh} exists', ok=False, value=None))
            continue
        checks += control_checks(read_part(cache, f'control_conformal_m{mesh}'))
    return dict(ok=bool(all(c['ok'] for c in checks)), checks=checks)


def control_checks(part):
    """Departures of the conformal control from the Casini-Huerta-Myers answer, inside the window."""
    mesh, out = part['mesh'], []
    good = [r for r in part['unruh'] if r['resolved']]
    for label, low, high, limit in (('3 to 6', 2.9, 5.9, GATE_NARROW), ('6 or more', 5.9, 1e9, GATE_WIDE)):
        for kind, column in (('electric', 'ratio_sky_weight'), ('magnetic', 'ratio_sky')):
            mine = [abs(r[column] - 1.0) for r in good if r['kind'] == kind and low <= r['width'] < high]
            if mine:
                out.append(dict(name=f'mesh {mesh}: {kind} kicks of width {label} mesh lengths return 2 pi * boost energy',
                                ok=bool(max(mine) <= limit), value=max(mine), limit=limit, readings=len(mine)))
    if 'clock' in part:
        direct = [abs(r['q_sky'] / r['q_predicted'] - 1.0) for r in part['clock'] if r['resolved']]
        bracket = [max(abs(r['q_temperature_sky_low'] / r['q_predicted'] - 1.0), abs(r['q_temperature_sky_high'] / r['q_predicted'] - 1.0))
                   for r in part['clock']]
        limit = GATE_CLOCK[mesh]
        out.append(dict(name=f'mesh {mesh}: cap clock of resolved shares returns cos(alpha/2)', ok=bool(max(direct) <= limit),
                        value=max(direct), limit=limit, readings=len(direct)))
        out.append(dict(name=f'mesh {mesh}: temperature bracket of every share holds cos(alpha/2)', ok=bool(max(bracket) <= limit),
                        value=max(bracket), limit=limit, readings=len(bracket)))
    return out


# Tables.

def unruh_summary(rows):
    """Ratios measured / predicted over the specified grid (depth 1.5, 2, 3 widths), readings inside the window
    only. The extra depth of one width appears under by_depth and extra_depth_1."""
    out = {}
    for kind in ('electric', 'magnetic'):
        extra = [r for r in rows if r['kind'] == kind and r['depth'] < GRID_DEPTH and r['resolved']]
        mine = [r for r in rows if r['kind'] == kind and r['depth'] >= GRID_DEPTH]
        good = [r for r in mine if r['resolved']]
        columns = ['ratio_sky', 'ratio_local'] + (['ratio_sky_weight', 'ratio_local_weight'] if kind == 'electric' else [])
        literal = [r for r in mine if r['literal_share'] < caps.SHARE_MAX]
        entry = dict(readings=len(mine), resolved=len(good), unresolved=len(mine) - len(good), literal_rule=len(literal),
                     resolved_in_caps_with_pure_modes=sum(1 for r in good if r['pure_modes']),
                     largest_literal_share_resolved=max((r['literal_share'] for r in good), default=None),
                     largest_deep_share_resolved=max((r['deep_share'] for r in good), default=None))
        for column in columns:
            entry[column] = stats([r[column] for r in good])
            entry[column + '_strict'] = stats([r[column] for r in good if r['unresolved_share'] < caps.SHARE_STRICT])
            entry[column + '_literal'] = stats([r[column] for r in literal])
            entry[column + '_no_pure'] = stats([r[column] for r in good if not r['pure_modes']])
        entry['resolved_by_alpha_and_depth'] = {
            f'{a:.4f}': {f'{d:g}': [sum(1 for r in good if r['alpha'] == a and r['depth'] == d),
                                    sum(1 for r in mine if r['alpha'] == a and r['depth'] == d)]
                         for d in sorted({r['depth'] for r in mine if r['alpha'] == a})}
            for a in sorted({r['alpha'] for r in mine})}
        entry['by_alpha'] = {f'{a:.4f}': {c: stats([r[c] for r in good if r['alpha'] == a]) for c in columns}
                             for a in sorted({r['alpha'] for r in mine})}
        entry['by_width'] = {f'{w:g}': {c: stats([r[c] for r in good if round(r['width'], 6) == w]) for c in columns}
                             for w in sorted({round(r['width'], 6) for r in mine})}
        entry['by_depth'] = {f'{d:g}': {c: stats([r[c] for r in good if r['depth'] == d]) for c in columns}
                             for d in sorted({r['depth'] for r in mine})}
        entry['extra_depth_1'] = {c: stats([r[c] for r in extra]) for c in columns}
        cells = {}
        for r in good:
            cells.setdefault((r['alpha'], round(r['width'], 6), r['depth']), []).append(r)
        entry['centre_scatter'] = {}
        for column in columns:
            spread = [float(np.std([r[column] for r in cell], ddof=1)) for cell in cells.values() if len(cell) >= 3]
            entry['centre_scatter'][column] = float(np.mean(spread)) if spread else None
        out[kind] = entry
    return out


def cell_means(rows, column):
    cells = {}
    for r in rows:
        if r['resolved'] and r.get(column) is not None and r['depth'] >= GRID_DEPTH:
            cells.setdefault((round(r['alpha'], 6), r['depth'], r['kind']), []).append(r[column])
    return {k: float(np.mean(v)) for k, v in cells.items()}


def unruh_trends(parts, controls):
    """Ratios against level at fixed width in lattice lengths and at fixed sky width, with the round-sphere
    control of the same field (minimal coupling) at the same sky width."""
    out = {}
    for family in ('fully enrolled', 'registered'):
        mine = {p['level']: p for p in parts.values() if p['chart'] == family and p['seed'] == charts.REGISTERED_SEED}
        lattice, angle, matched, matched_sky = {}, {}, {}, {}
        for width in R.UNRUH_WIDTHS:
            for level, p in sorted(mine.items()):
                rows = [r for r in p['unruh'] if round(r['width'], 6) == width and r['resolved'] and r['depth'] >= GRID_DEPTH]
                if not rows:
                    continue
                lattice.setdefault(f'{width:g}', {})[f'L{level}'] = {
                    kind: {c: stats([r[c] for r in rows if r['kind'] == kind])
                           for c in ('ratio_sky', 'ratio_local') + (('ratio_local_weight',) if kind == 'electric' else ())}
                    for kind in ('electric', 'magnetic')}
            # The same comparison on the cells (cap angle, depth) that every level resolves at this width.
            cells = {f'L{level}': cell_means([r for r in p['unruh'] if round(r['width'], 6) == width], 'ratio_local')
                     for level, p in sorted(mine.items())}
            if sum(1 for c in cells.values() if c) > 1:
                matched[f'{width:g}'] = matched_cells(cells)
        for wa in ANGULAR_WIDTHS:
            key = f'{wa:.4f}'
            reference = None
            for mesh in (5, 4):
                c = controls.get(('minimal', mesh))
                if c and any(abs(r['width_angle'] - wa) < 1e-9 for r in c['unruh']):
                    reference = [r for r in c['unruh'] if abs(r['width_angle'] - wa) < 1e-9 and r['depth'] >= GRID_DEPTH]
                    angle.setdefault(key, {})['control_minimal'] = dict(
                        mesh=mesh, **{kind: {c2: stats([r[c2] for r in reference if r['kind'] == kind and r['resolved']])
                                             for c2 in ('ratio_sky',) + (('ratio_sky_weight',) if kind == 'electric' else ())}
                                      for kind in ('electric', 'magnetic')})
                    break
            for level, p in sorted(mine.items()):
                rows = [r for r in p['unruh'] if abs(r['width_angle'] - wa) < 1e-9 and r['depth'] >= GRID_DEPTH]
                if not any(r['resolved'] for r in rows):
                    continue
                entry = {}
                for kind in ('electric', 'magnetic'):
                    good = [r for r in rows if r['kind'] == kind and r['resolved']]
                    entry[kind] = {c: stats([r[c] for r in good])
                                   for c in ('ratio_sky', 'ratio_local') + (('ratio_local_weight',) if kind == 'electric' else ())}
                    if reference:
                        ours, theirs = cell_means(good, 'ratio_local'), cell_means([r for r in reference if r['kind'] == kind], 'ratio_sky')
                        common = sorted(set(ours) & set(theirs))
                        entry[kind]['local_minus_control'] = stats([ours[k] - theirs[k] for k in common])
                angle.setdefault(key, {})[f'L{level}'] = entry
            cells = {f'L{level}': cell_means([r for r in p['unruh'] if abs(r['width_angle'] - wa) < 1e-9], 'ratio_local')
                     for level, p in sorted(mine.items())}
            if reference:
                cells['control_minimal'] = cell_means(reference, 'ratio_sky')
            if sum(1 for c in cells.values() if c) > 1:
                matched_sky[key] = matched_cells(cells)
        out[family] = dict(fixed_lattice_width=lattice, fixed_lattice_width_matched_cells=matched, fixed_sky_width=angle,
                           fixed_sky_width_matched_cells=matched_sky)
    return out


def matched_cells(cells):
    """Statistics per source over the cells (cap angle, depth, kind) that every source with readings resolves."""
    cells = {name: c for name, c in cells.items() if c}
    common = sorted(set.intersection(*(set(c) for c in cells.values())))
    return {kind: dict(cells=sum(1 for k in common if k[2] == kind),
                       **{name: stats([c[k] for k in common if k[2] == kind]) for name, c in cells.items()})
            for kind in ('electric', 'magnetic')}


def clock_summary(rows):
    out = {}
    for share in sorted({r['share_nominal'] for r in rows}):
        mine = [r for r in rows if r['share_nominal'] == share]
        good = [r for r in mine if r['resolved']]
        out[f'{share:g}'] = dict(
            centres=len(mine), resolved=len(good), resolved_without_pure_modes=sum(1 for r in good if not r['pure_modes']),
            share=float(np.mean([r['share'] for r in mine])),
            q_predicted=float(np.mean([r['q_predicted'] for r in mine])),
            q_sky=stats([r['q_sky'] for r in good]), q_local=stats([r['q_local'] for r in good]),
            q_sky_over_predicted=stats([r['q_sky'] / r['q_predicted'] for r in good]),
            q_local_over_predicted=stats([r['q_local'] / r['q_predicted'] for r in good]),
            q_sky_over_predicted_no_pure=stats([r['q_sky'] / r['q_predicted'] for r in good if not r['pure_modes']]),
            q_unresolved_as_read=stats([r['q_sky'] for r in mine if not r['resolved']]),
            largest_unresolved_share=max(r['unresolved_share'] for r in mine),
            largest_deep_share_resolved=max((r['deep_share'] for r in good), default=None),
            temperature_sky_low_over_predicted=stats([r['q_temperature_sky_low'] / r['q_predicted'] for r in mine]),
            temperature_sky_high_over_predicted=stats([r['q_temperature_sky_high'] / r['q_predicted'] for r in mine]),
            temperature_local_low_over_predicted=stats([r['q_temperature_local_low'] / r['q_predicted'] for r in mine]),
            temperature_local_high_over_predicted=stats([r['q_temperature_local_high'] / r['q_predicted'] for r in mine]),
            literal_modes_only_over_predicted=stats([r['q_temperature_sky_literal_modes'] / r['q_predicted'] for r in mine]))
    return out


def first_law_summary(entries):
    out = []
    for e in entries:
        item = dict(alpha=e['cap']['alpha'], faces=e['cap']['faces'], smallest_sine=e['smallest_sine'])
        for kind in ('thermal', 'squeeze'):
            t = np.array([r['step'] for r in e[kind]])
            d = np.abs(np.array([r['difference'] for r in e[kind]]))
            pick = t >= 1e-4
            item[kind] = dict(order=float(np.polyfit(np.log(t[pick]), np.log(d[pick]), 1)[0]),
                              largest_unresolved_share=max(r['unresolved_share'] for r in e[kind]),
                              difference_over_step2=[r['difference_over_step2'] for r in e[kind]],
                              relative_difference_at_smallest_step=float(d[-1] / abs(e[kind][-1]['dS'])))
        out.append(item)
    return out


def refinement_summary(parts, refine):
    keys = ('flux_variance', 'potential_difference_variance', 'flux_cross', 'flux_cross_normalised')
    out = dict(round_sphere_reference=R.round_sphere_reference(), bump_width=R.BUMP_WIDTH, separation=R.BUMP_SEPARATION)
    for family in ('fully enrolled', 'registered'):
        mine = {p['level']: p for p in parts.values() if p['chart'] == family and p['seed'] == charts.REGISTERED_SEED}
        levels = {f'L{level}': {k: p['refinement'][k] for k in keys} for level, p in sorted(mine.items())}
        lanczos = {f"L{r['level']}": {k: r[family][k] for k in keys} for r in refine if 'absent' not in r[family]}
        defect = {name: max(abs(lanczos[name][k] - levels[name][k]) / abs(levels[name][k]) for k in keys)
                  for name in levels if name in lanczos}
        series = dict(lanczos)
        series.update(levels)       # the dense reading where a level has one, the Lanczos reading elsewhere
        names = sorted(series, key=lambda s: int(s[1:]))
        steps = {f'{a}_to_{b}': {k: series[b][k] - series[a][k] for k in keys} for a, b in zip(names[:-1], names[1:])}
        places = {f'L{level}': dict(flux_variance=stats([r['flux_variance'] for r in p['refinement_places']]),
                                    area_density=stats([r['area_density'] for r in p['refinement_places']]),
                                    correlation=float(np.corrcoef([r['flux_variance'] for r in p['refinement_places']],
                                                                  [r['area_density'] for r in p['refinement_places']])[0, 1]))
                  for level, p in sorted(mine.items())}
        out[family] = dict(dense=levels, lanczos=lanczos, lanczos_defect=defect, differences=steps, places=places)
    seeds = [p for p in parts.values() if p['chart'] == 'registered' and p['level'] == 4]
    if len(seeds) > 1:
        out['seed_scatter_level_4_registered'] = {k: stats([p['refinement'][k] for p in seeds]) for k in keys}
    return out


def entropy_levels(parts):
    """One fit over the levels of a chart family (registered seed): S = eta_s * seams + b * log(seams) + c0."""
    out = {}
    for family in ('fully enrolled', 'registered'):
        mine = [p for _, p in sorted(parts.items()) if p['chart'] == family and p['seed'] == charts.REGISTERED_SEED]
        rows = [r for p in mine for r in p['entropy']]
        if len(mine) < 2:
            continue

        def fit(pick):
            n = np.array([r['boundary_seams'] for r in pick], float)
            coef, err, rms = R.linear_fit([n, np.log(n), np.ones(len(n))], np.array([r['S'] for r in pick]))
            return [float(x) for x in coef], [float(x) for x in err], rms

        coef, err, rms = fit(rows)
        centres = [fit([r for r in rows if r['centre'] == name])[0] for name in sorted({r['centre'] for r in rows})]
        out[family] = dict(levels=[p['level'] for p in mine], points=len(rows), slope_per_seam=coef[0], slope_per_seam_error=err[0],
                           log_coefficient=coef[1], log_coefficient_error=err[1], offset=coef[2], offset_error=err[2], rms_residual=rms,
                           slope_per_seam_by_centre=[c[0] for c in centres], log_coefficient_by_centre=[c[1] for c in centres])
    return out


def seed_scatter(parts, fits, unruh):
    names = [n for n, p in parts.items() if p['chart'] == 'registered' and p['level'] == 4]
    if len(names) < 2:
        return None
    clock = {}
    for share in ('0.2', '0.3', '0.4', '0.5'):
        clock[share] = stats([clock_summary(parts[n]['clock'])[share]['q_local_over_predicted'].get('mean') for n in names])
    return dict(charts=sorted(names), faces=[parts[n]['checks']['F'] for n in sorted(names)],
                R_over_c=stats([parts[n]['light']['R_over_c'] for n in names]),
                entropy_slope_per_seam=stats([fits[n]['slope_per_seam'] for n in names]),
                entropy_offset=stats([fits[n]['offset'] for n in names]),
                entropy_log_coefficient=stats([fits[n]['with_log']['log_coefficient'] for n in names]),
                magnetic_ratio_local=stats([unruh[n]['magnetic']['ratio_local']['mean'] for n in names]),
                magnetic_ratio_sky=stats([unruh[n]['magnetic']['ratio_sky']['mean'] for n in names]),
                electric_ratio_local=stats([unruh[n]['electric']['ratio_local']['mean'] for n in names]),
                electric_ratio_local_weight=stats([unruh[n]['electric']['ratio_local_weight']['mean'] for n in names]),
                clock_q_local_over_predicted=clock)


def assemble(cache, out_path, log):
    verdict = gate(cache)
    if not verdict['ok']:
        raise SystemExit('The gate fails. No table is produced.\n' + json.dumps(verdict, indent=1))
    names = sorted(f[5:-5] for f in os.listdir(cache) if f.startswith('part_') and f.endswith('.json'))
    parts = {n[6:]: read_part(cache, n) for n in names if n.startswith('chart_')}
    controls = {}
    for n in names:
        if n.startswith('control_'):
            p = read_part(cache, n)
            controls[(p['coupling'], p['mesh'])] = p
    refine = [read_part(cache, n) for n in names if n.startswith('refine_')]
    calibration = {}
    for level in (2, 3):
        c = read_calibration(cache, level)
        columns = sorted(c['probes'][0])
        calibration[f'L{level}'] = dict(level=c['level'], chart=c['chart'], faces=c['faces'], digits=c['digits'],
                                        frequency_defect_of_double=c['frequency_defect_of_double'], summary=c['summary'],
                                        candidate_floors=c['candidate_floors'],
                                        caps=[{k: v for k, v in cap.items() if k != 'modes_table'} for cap in c['caps']],
                                        modes=[dict(centre=cap['centre'], alpha=cap['alpha'], columns=['sine', 'eps', 'defect', 'gram_defect'],
                                                    rows=thin_modes(cap['modes_table'])) for cap in c['caps']],
                                        probes=pack(c['probes'], columns))
    fits, unruh, clock, law = {}, {}, {}, {}
    result_charts = {}
    for name, p in parts.items():
        seam_ticks = DUAL * p['light']['R_over_c'] / (p['light']['R_geo'] * H)
        fits[name] = R.entropy_fits(p['entropy'], seam_ticks)
        unruh[name] = unruh_summary(p['unruh'])
        clock[name] = clock_summary(p['clock'])
        law[name] = first_law_summary(p['first_law'])
        result_charts[name] = dict(
            level=p['level'], seed=p['seed'], chart=p['chart'], checks=p['checks'], light=p['light'], state=p['state'],
            local_light=p['local_light'], landmark_areas=p['landmark_areas'],
            entropy=pack(p['entropy'], ['centre', 'alpha', 'faces', 'share', 'boundary_seams', 'edge_angle', 'S', 'complement_defect']),
            entropy_fit=fits[name], mutual_information=p['mutual'], caps=p['caps'], mirror=p['mirror'],
            entropy_one_step=pack(p['entropy_one_step'], ['centre', 'alpha', 'faces', 'boundary_seams', 'S']),
            entropy_fit_one_step=R.entropy_fits(p['entropy_one_step'], seam_ticks), mutual_information_one_step=p['mutual_one_step'],
            unruh=pack(p['unruh'], UNRUH_COLUMNS), unruh_summary=unruh[name],
            first_law=p['first_law'], first_law_summary=law[name],
            clock=pack(p['clock'], sorted(p['clock'][0])), clock_summary=clock[name],
            refinement=p['refinement'],
            refinement_places=pack(p['refinement_places'], ['place', 'flux_variance', 'area_density']))
    result_controls = {}
    for (coupling, mesh), p in sorted(controls.items()):
        entry = dict(mesh=mesh, vertices=p['vertices'], mesh_length=p['mesh_length'], local_light=p['local_light'], caps=p['caps'],
                     unruh=pack(p['unruh'], UNRUH_COLUMNS), unruh_summary=unruh_summary(p['unruh']))
        for key in ('purity_defect', 'mirror'):
            if key in p:
                entry[key] = p[key]
        if 'clock' in p:
            entry['clock'] = pack(p['clock'], sorted(p['clock'][0]))
            entry['clock_summary'] = clock_summary(p['clock'])
        if coupling == 'conformal':
            entry['checks'] = control_checks(p)
        result_controls.setdefault(coupling, {})[f'mesh_{mesh}'] = entry
    about = dict(
        field='potential q and flux Phi on chart faces, E = C q on seams, step h = 1/3, action unit 1',
        state='ground state of H_eff on the modes with nonzero eigenvalue; no regulator',
        algebra='differences of q inside the cap and the fluxes inside, given the cap total flux',
        reader='principal angles between the q-factor and flux-factor row spaces of the cap',
        constants=dict(h=H, lattice_length=LATTICE, dual_length=DUAL, c_lattice=C_LATTICE, rho_floor=caps.RHO_FLOOR,
                       eps_max=float(caps.EPS_MAX), literal_floor=caps.LITERAL_FLOOR, eps_literal=caps.EPS_LITERAL, deep_sine=caps.DEEP_SINE,
                       share_max=caps.SHARE_MAX, share_strict=caps.SHARE_STRICT, share_bound=caps.SHARE_BOUND,
                       edge_tolerance=caps.EDGE_TOLERANCE, registered_seed=charts.REGISTERED_SEED),
        grids=dict(entropy_alphas=list(R.ENTROPY_ALPHAS), unruh_alphas=list(R.UNRUH_ALPHAS), unruh_widths=list(R.UNRUH_WIDTHS),
                   unruh_depths=list(R.UNRUH_DEPTHS), clock_shares=list(R.CLOCK_SHARES), first_law_steps=list(R.FIRST_LAW_STEPS),
                   control_sky_widths=list(ANGULAR_WIDTHS), mutual_alpha=R.MUTUAL_ALPHA, mutual_separations=list(R.MUTUAL_SEPARATIONS)),
        gate_limits=dict(control_width_6_or_more=GATE_WIDE, control_width_3_to_6=GATE_NARROW,
                         control_clock_by_mesh={f'mesh_{k}': v for k, v in GATE_CLOCK.items()}))
    result = dict(schema=SCHEMA, about=about, gate=verdict, calibration=calibration, control=result_controls, charts=result_charts, refine=refine,
                  summary=dict(entropy={n: {k: fits[n][k] for k in ('slope_per_seam', 'slope_per_seam_error', 'offset', 'offset_error',
                                                                     'rms_residual', 'slope_centre_scatter', 'slope_per_c_tick')}
                                        for n in fits},
                               entropy_levels=entropy_levels(parts),
                               unruh_trends=unruh_trends(parts, controls),
                               seed_scatter_level_4_registered=seed_scatter(parts, fits, unruh),
                               refinement=refinement_summary(parts, refine)))
    text = dump(clean(result)) + '\n'
    with open(out_path, 'w') as handle:
        handle.write(text)
    log(f'{out_path}: {len(text)} bytes, {len(parts)} charts, {len(controls)} controls')
    return result


def wait_for_load(limit=12.0, log=print):
    while os.getloadavg()[0] > limit:
        log(f'  1-minute load {os.getloadavg()[0]:.1f} exceeds {limit:g}; waiting')
        time.sleep(30)


def run_stage(name, cache, log, compute, force=False, heavy=False):
    if os.path.exists(part_path(cache, name)) and not force:
        log(f'{name}: present')
        return
    if heavy:
        wait_for_load(log=log)
    start = time.time()
    log(f'{name}: start')
    write_part(cache, name, compute())
    log(f'{name}: {time.time() - start:.0f} s')


def require_gate(cache):
    path = os.path.join(cache, 'gate.json')
    if not os.path.exists(path) or not json.load(open(path))['ok']:
        raise SystemExit('The gate has not passed. Run the controls and the stage `gate` first.')


def write_gate(cache, log):
    verdict = gate(cache)
    with open(os.path.join(cache, 'gate.json'), 'w') as handle:
        json.dump(clean(verdict), handle, sort_keys=True, indent=1)
    for check in verdict['checks']:
        log(f"  {'pass' if check['ok'] else 'FAIL'}  {check['name']}: {check['value']}")
    log(f"gate: {'pass' if verdict['ok'] else 'FAIL'}")
    return verdict['ok']


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('stage', choices=['control', 'gate', 'chart', 'refine', 'assemble', 'all'])
    parser.add_argument('--cache', required=True, help='folder for wiring files, decompositions, calibration files and parts')
    parser.add_argument('--threads', default=None, help='threads of the dense algebra: 1 or 2')
    parser.add_argument('--level', type=int)
    parser.add_argument('--seed', default=None, help='seed of the settlement; the registered seed when absent')
    parser.add_argument('--full', action='store_true', help='fully enrolled chart in place of the registered chart')
    parser.add_argument('--mesh', type=int)
    parser.add_argument('--coupling', choices=['conformal', 'minimal'], default='conformal')
    parser.add_argument('--out', default=os.path.join(HERE, 'results.json'))
    parser.add_argument('--force', action='store_true', help='recompute a part that exists')
    args = parser.parse_args()
    log = lambda text: print(text, file=sys.stderr, flush=True)
    cache = args.cache
    if args.stage == 'control':
        run_stage(f'control_{args.coupling}_m{args.mesh}', cache, log, lambda: control_part(args.mesh, args.coupling, cache, log),
                  args.force, heavy=args.mesh >= 5)
    elif args.stage == 'gate':
        sys.exit(0 if write_gate(cache, log) else 1)
    elif args.stage == 'chart':
        require_gate(cache)
        run_stage('chart_' + chart_name(args.level, args.seed, args.full), cache, log,
                  lambda: chart_part(args.level, args.seed, args.full, cache, log), args.force, heavy=args.level >= 5)
    elif args.stage == 'refine':
        run_stage(f'refine_L{args.level}', cache, log, lambda: refine_part(args.level, cache, log), args.force)
    elif args.stage == 'assemble':
        assemble(cache, args.out, log)
    else:
        for mesh, coupling in ((3, 'conformal'), (4, 'conformal'), (4, 'minimal')):
            run_stage(f'control_{coupling}_m{mesh}', cache, log, lambda: control_part(mesh, coupling, cache, log), args.force)
        if not write_gate(cache, log):
            sys.exit(1)
        jobs = [(level, None, full) for level in LEVELS if level <= 4 for full in (True, False)] + [(4, s, False) for s in SEEDS]
        for level, seed, full in jobs:
            run_stage('chart_' + chart_name(level, seed, full), cache, log, lambda: chart_part(level, seed, full, cache, log), args.force)
        for coupling in ('conformal', 'minimal'):
            run_stage(f'control_{coupling}_m5', cache, log, lambda: control_part(5, coupling, cache, log), args.force, heavy=True)
        for full in (True, False):
            run_stage('chart_' + chart_name(5, None, full), cache, log, lambda: chart_part(5, None, full, cache, log), args.force, heavy=True)
        for level in REFINE_LEVELS:
            run_stage(f'refine_L{level}', cache, log, lambda: refine_part(level, cache, log), args.force)
        assemble(cache, args.out, log)


if __name__ == '__main__':
    main()
