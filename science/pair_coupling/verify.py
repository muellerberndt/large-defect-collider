#!/usr/bin/env python3
"""Verifier of science/pair_coupling/results.json.

Recomputes the readings of Levels 3 and 4 (and Level 5 with --deep) from the native wiring and compares them
with the stored file, with the light study (science/sphere_light/results.json, written by other code) and with
the pair-field study (science/pair_field/results.json). Checks the identities that the conversion rests on and
requires three negative controls to fail.

Usage: python3 science/pair_coupling/verify.py [--data <folder>] [--deep]
Needs NumPy and SciPy, and Node for the wiring export when --data is not given.
"""
import argparse
import copy
import json
import math
import os
import shutil
import sys
import tempfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'pair_field'))
import chart as ch            # noqa: E402
import model as md            # noqa: E402
import coupling as cp         # noqa: E402

REL = 1e-7                    # recomputation against the stored file (LAPACK last digits)
checks, failures = 0, []


def check(name, ok, detail=''):
    global checks
    checks += 1
    if not ok:
        failures.append('%s %s' % (name, detail))


def close(a, b, rel=REL, floor=1e-12):
    return abs(a - b) <= rel * max(abs(a), abs(b)) + floor


def compare(name, new, old, rel=REL):
    """Every number of two nested readings agrees."""
    if isinstance(old, dict):
        check(name + ' keys', isinstance(new, dict) and set(new) == set(old))
        for k in old:
            if isinstance(new, dict) and k in new:
                compare('%s.%s' % (name, k), new[k], old[k], rel)
    elif isinstance(old, list):
        check(name + ' length', isinstance(new, list) and len(new) == len(old))
        for i, (x, y) in enumerate(zip(new, old)):
            compare('%s[%d]' % (name, i), x, y, rel)
    elif isinstance(old, bool) or isinstance(old, str) or old is None:
        check(name, new == old, '%r against %r' % (new, old))
    elif name.endswith(('identity_abs_max', 'abs_deviation_max', 'poisson_residual', 'coulomb_sky_residual')):
        check(name, abs(new) < 1e-9 and abs(old) < 1e-9, '%r against %r' % (new, old))
    else:
        check(name, close(float(new), float(old), rel), '%r against %r' % (new, old))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--data')
    ap.add_argument('--results', default=os.path.join(HERE, 'results.json'))
    ap.add_argument('--deep', action='store_true', help='also recompute Level 5 (about six minutes)')
    a = ap.parse_args()
    data, temporary = a.data, None
    if not data:
        data = temporary = tempfile.mkdtemp(prefix='pair_coupling_')
    try:
        with open(a.results) as handle:
            stored = json.load(handle)
        with open(os.path.join(HERE, '..', 'sphere_light', 'results.json')) as handle:
            light = json.load(handle)
        with open(os.path.join(HERE, '..', 'pair_field', 'results.json')) as handle:
            field = json.load(handle)
        check('schema', stored.get('schema') == 'ldc.pair-coupling.v1')
        check('seed', stored.get('seed') == str(field['source']['seed']), '%r' % stored.get('seed'))
        by = {(r['level'], r['enrollment']): r for r in stored['levels']}
        levels = [3, 4] + ([5] if a.deep else [])
        fresh = {}
        for level in levels:
            for full in (False, True):
                r = cp.reading(level, full, data)
                r['conversion'] = cp.conversion(r['link_reading']['kappa_alpha'])
                r = json.loads(json.dumps(r))
                fresh[(level, r['enrollment'])] = r
                compare('L%d %s' % (level, r['enrollment']), r, by[(level, r['enrollment'])])

        # ---- stored readings against the two other studies and against their own identities ----------------
        for (level, enrollment), r in by.items():
            tag = 'L%d %s' % (level, enrollment)
            kind = 'full' if enrollment == 'every gateway' else 'registered'
            other = light['radius'][kind][str(level)]
            check(tag + ' light radius', close(r['light']['radius_ticks'], other['radius_ticks'], 1e-7))
            check(tag + ' cell area', close(r['light']['cell_area_light_ticks2'], other['cell_area'], 1e-6))
            check(tag + ' owners', r['owners'] == other['owners'] and r['component'] == other['component'])
            g, h, cell = r['coulomb']['light_sky']['g'], r['h'], r['light']['cell_area_light_ticks2']
            check(tag + ' alpha_s kappa', close(r['range_reading']['alpha_s_kappa_closed_surface'], 9.0 * g * h / (2.0 * math.pi), 1e-12))
            check(tag + ' kappa alpha', close(r['link_reading']['kappa_alpha'], 9.0 * h * math.sqrt(cell) / (4.0 * math.pi), 1e-12))
            check(tag + ' cell crossing', close(r['link_reading']['phase_kappa_per_cell_crossing'],
                                               r['link_reading']['phase_kappa_per_record'] * math.sqrt(cell), 1e-12))
            check(tag + ' link premise', close(r['link_reading']['phase_kappa_per_cell_crossing'],
                                              2.0 * math.pi * r['link_reading']['kappa_alpha'], 1e-12))
            conv, ka = r['conversion'], r['link_reading']['kappa_alpha']
            check(tag + ' thomson', close(conv['kappa_at_thomson'], ka * 137.035999177, 1e-12))
            check(tag + ' unified electric', close(conv['kappa_at_unified_electric'], ka * 8.0 / 3.0 * 24.3166, 1e-12))
            check(tag + ' declared', close(conv['alpha_inverse_at_declared_kappa'], 18.0 / ka, 1e-12))
            check(tag + ' identity', r['pairs']['identity_abs_max'] < 1e-9)
            check(tag + ' link phase', r['pairs']['link_phase_kappa_first_record']['abs_deviation_max'] < 1e-9
                  and close(r['pairs']['link_phase_kappa_first_record']['expected'], 1.5, 1e-12))
            if kind == 'full':
                gs = [g, r['coulomb']['coulomb_sky']['g'], r['coulomb']['g_spectral'], r['pairs']['coulomb_sky']['g_from_pairs'],
                      r['pairs']['light_sky']['g_from_pairs']]
                check(tag + ' four estimators', max(gs) / min(gs) < 1.004, '%r' % gs)
                check(tag + ' honeycomb', all(abs(v / math.sqrt(3.0) - 1.0) < 0.003 for v in gs), '%r' % gs)
                check(tag + ' duality', abs(r['coulomb']['g_over_light_speed2'] - 1.0) < 0.006)
                for w in r['range_reading']['light_sky_windows']:
                    check(tag + ' window', abs(w['alpha_s_kappa'] / r['range_reading']['alpha_s_kappa_closed_surface'] - 1.0) < 0.01)
            if kind == 'registered' and str(level) in field['levels'] and 'two_pair' in field['levels'][str(level)]:
                law = field['levels'][str(level)]['two_pair']['coulomb_law']
                check(tag + ' pair-field g', close(g, law['g'], 1e-8), '%r against %r' % (g, law['g']))
                check(tag + ' pair-field g, Coulomb sky', close(r['coulomb']['coulomb_sky']['g'], law['coulomb_sky']['g'], 1e-8))
        spread = {level: max(v) / min(v) for level, v in
                  ((level, [by[(level, 'registered')]['coulomb']['light_sky']['g'], by[(level, 'registered')]['coulomb']['coulomb_sky']['g'],
                            by[(level, 'registered')]['coulomb']['g_spectral'], by[(level, 'registered')]['pairs']['coulomb_sky']['g_from_pairs']])
                   for level in sorted({k[0] for k in by}))}
        ordered = [spread[k] for k in sorted(spread)]
        check('estimators converge', all(x > y for x, y in zip(ordered, ordered[1:])), '%r' % ordered)
        for row in stored['large_screens']:
            ka = 9.0 * (1.0 / 3.0) * math.sqrt(row['cell_area_light_ticks2']) / (4.0 * math.pi)
            check('large ' + row['screen'], close(row['kappa_alpha'], ka, 1e-12) and close(row['kappa_at_thomson'], ka * 137.035999177, 1e-12))
        check('large Level 8', close(stored['large_screens'][0]['cell_area_light_ticks2'], light['radius']['registered']['8']['cell_area'], 1e-12))
        check('large limit', close(stored['large_screens'][1]['cell_area_light_ticks2'], light['radius']['asymptote']['cell_area_seen_by_the_l1_triplet'], 1e-12))

        # ---- negative controls: each must be rejected --------------------------------------------------------
        controls = []
        # 1. one more abstained gateway changes the readings of the registered Level 3 chart
        wiring = copy.deepcopy(ch.load_wiring(3, data))
        n = int(wiring['owners'])
        enrolled, peers, back = wiring['enrolled'], wiring['peers'], wiring['back']
        births = {(b['owners'][0], b['slots'][0]) for b in wiring['births']}
        cut = next(a_ * 3 + t for a_ in range(40, n) for t in range(3) if enrolled[a_ * 3 + t] and (a_, t) not in births
                   and (peers[a_ * 3 + t], back[a_ * 3 + t]) not in births)
        enrolled[cut] = 0
        enrolled[peers[cut] * 3 + back[cut]] = 0
        altered = tempfile.mkdtemp(prefix='pair_coupling_altered_')
        try:
            with open(ch.wiring_path(altered, 3), 'w') as handle:
                json.dump(wiring, handle)
            r = cp.reading(3, False, altered)
        finally:
            shutil.rmtree(altered, ignore_errors=True)
        controls.append(('one more abstained gateway', not close(r['coulomb']['light_sky']['g'], by[(3, 'registered')]['coulomb']['light_sky']['g'], REL)
                         and not close(r['light']['radius_ticks'], by[(3, 'registered')]['light']['radius_ticks'], REL)))
        # 2. a stored cell area moved by two parts in a million is caught by the light study
        moved = by[(4, 'registered')]['light']['cell_area_light_ticks2'] * (1.0 + 2e-6)
        controls.append(('stored cell area moved', not close(moved, light['radius']['registered']['4']['cell_area'], 1e-6)))
        # 3. the flat logarithm in place of the closed-surface law misses the slope of the regular screen
        f4 = fresh[(4, 'every gateway')]
        wiring4 = ch.load_wiring(4, data)
        chart = ch.build_chart(wiring4, full=True)
        f = md.Field(chart)
        sky = f.sky()
        own = chart.owners[:: max(1, chart.V // cp.SAMPLE)]
        idx = chart.owner_index[own]
        Gm = f.green_columns(idx)[idx]
        dirs = f.owner_directions(own, sky['faces'])
        iu = np.triu_indices(len(own), 1)
        gam = np.arccos(np.clip(dirs @ dirs.T, -1.0, 1.0)[iu])
        keep = gam > cp.MIN_ANGLE
        flat = -md.line_fit(np.log(gam[keep]), 9.0 * cp.H * Gm[iu][keep])['slope']
        controls.append(('flat logarithm', abs(flat / f4['range_reading']['alpha_s_kappa_closed_surface'] - 1.0) > 0.05))
        for name, rejected in controls:
            check('control: ' + name, rejected, 'was not rejected')
    finally:
        if temporary:
            shutil.rmtree(temporary, ignore_errors=True)
    if failures:
        print('FAILED %d of %d checks' % (len(failures), checks))
        for line in failures[:40]:
            print('  ' + line)
        sys.exit(1)
    print('pair coupling: %d checks passed, %d negative controls rejected' % (checks, len(controls)))


if __name__ == '__main__':
    main()
