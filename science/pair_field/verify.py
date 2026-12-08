#!/usr/bin/env python3
"""Verifier of the pair-in-field readings (results.json).

Usage:  python3 science/pair_field/verify.py [--data DIR] [--results FILE] [--quick]

1. Validation. Reruns validate.py: brute force on truncated Fock spaces, Gaussian route, classical limit,
   limits, structure of the cross phase. The stored validation block must pass the same tolerances.
2. Tables. Recomputes the declared action unit and every table of Levels 1, 3 and 4 and compares every stored
   number (relative 1e-9, absolute 1e-11). --quick recomputes Levels 1 and 3 and, at Level 4, the census, the
   principal pair and the reading beside all pairs; the stored pair-pair block and control of Level 4 are then
   checked against the laws only.
3. Laws. Identities that the stored numbers satisfy: Gauss split, Foster mean, first-step phase, reader
   formulas, linearity of the phase in the record count with its bounded remainder, window of the declared action
   unit and the rule on each level, the reading of one pair beside all pairs, exact cone, cancellation before the
   cone, the bridge pairs as control, calibration of the arrival and distance readers on the fully enrolled screen.
   First steps of three pairs of pairs of Level 3 from a literal Fraction step against the integer step of
   model.first_cross_terms and against their pinned values.
4. Negative controls. Each must fail:
   a. the closed form without the shift of the time-symmetric momentum against the brute force (validation 1);
   b. the two-pair closed form with the cross terms set to zero against the two-pair brute force;
   c. a stored validation block with one deviation above the tolerance;
   d. stored tables with one float and one integer changed;
   e. a wiring with one more abstained gateway against the stored Coulomb shares of Level 1.

--data  folder of the wiring exports. Left out: a temporary folder is filled by export_pairs.mjs (needs node)
        and removed at the end.
Exit status 0 when every check passes, 1 otherwise.
"""
import argparse
import copy
import json
import os
import shutil
import sys
import tempfile
import time
from fractions import Fraction

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import chart as ch          # noqa: E402
import model as md          # noqa: E402
import run as rn            # noqa: E402
import validate as va       # noqa: E402

REL, ABS = 1e-9, 1e-11
PAIRS = {'1': 3, '3': 61, '4': 218}
LOG3 = float(np.log(3.0))


def compare(stored, fresh, path='results'):
    """Mismatches between two JSON values as a list of texts. Numbers agree within REL and ABS."""
    if isinstance(stored, dict) or isinstance(fresh, dict):
        if not (isinstance(stored, dict) and isinstance(fresh, dict)):
            return ['%s: one side is no table' % path]
        out = ['%s: key %s on one side only' % (path, key) for key in sorted(set(stored) ^ set(fresh))]
        for key in sorted(set(stored) & set(fresh)):
            out += compare(stored[key], fresh[key], '%s.%s' % (path, key))
        return out
    if isinstance(stored, list) or isinstance(fresh, list):
        if not (isinstance(stored, list) and isinstance(fresh, list)) or len(stored) != len(fresh):
            return ['%s: lists of different length' % path]
        out = []
        for i, (a, b) in enumerate(zip(stored, fresh)):
            out += compare(a, b, '%s[%d]' % (path, i))
        return out
    exact = (bool, str, type(None))
    if isinstance(stored, exact) or isinstance(fresh, exact):
        return [] if type(stored) is type(fresh) and stored == fresh else ['%s: %r against %r' % (path, stored, fresh)]
    if isinstance(stored, int) and isinstance(fresh, int):
        return [] if stored == fresh else ['%s: %d against %d' % (path, stored, fresh)]
    a, b = float(stored), float(fresh)
    if abs(a - b) <= ABS + REL * max(abs(a), abs(b)):
        return []
    return ['%s: %.15g against %.15g' % (path, a, b)]


def normal(value):
    """The JSON form that run.py writes, read back."""
    return json.loads(rn.dump(rn.rounded(value)))


class Checks:
    def __init__(self):
        self.failed, self.count = [], 0

    def ok(self, name, condition, detail=''):
        self.count += 1
        if not condition:
            self.failed.append('%s %s' % (name, detail))
            print('  FAIL %s %s' % (name, detail))

    def close(self, name, a, b, tol=1e-9):
        self.ok(name, abs(a - b) <= tol * max(1.0, abs(a), abs(b)), '%.15g against %.15g' % (a, b))

    def must_fail(self, name, action, marker=None):
        """`action` must raise AssertionError (with `marker` in its text) or return a non-empty list."""
        self.count += 1
        try:
            found = action()
        except AssertionError as error:
            found = [str(error)]
        if not found or (marker is not None and not any(marker in text for text in found)):
            self.failed.append('negative control passes: %s' % name)
            print('  FAIL negative control passes: %s' % name)
        else:
            print('  rejected as required: %s (%s)' % (name, str(found[0])[:110]))


# ---- laws of the stored numbers ----------------------------------------------------------------------------
def laws(res, ck):
    h = 1.0 / 3.0
    declared = res['kappa']['declared']
    kappa = declared['kappa']
    ck.ok('declared kappa is a multiple of 9', kappa % 9.0 == 0.0 and kappa > 0)
    ck.ok('declared kappa lies in its window', declared['window_low_every_step'] <= kappa <= declared['window_high'])
    ck.close('declared kappa follows its rule', kappa, 9.0 * max(1, int(np.floor(declared['geometric_centre'] / 9.0 + 0.5))))
    ck.close('geometric centre', declared['geometric_centre'], np.sqrt(declared['window_low_every_step'] * declared['window_high']))
    ck.close('coupling 9/kappa', declared['coupling'], 9.0 / kappa)
    ck.close('strong kappa', res['kappa']['strong'], 2.0 * h / np.pi)
    for level, entry in res['levels'].items():
        rule = entry['kappa_rule']
        ck.close('L%s rule of the action unit' % level, rule['value'], 9.0 * max(1, int(np.floor(rule['geometric_centre'] / 9.0 + 0.5))))
        ck.close('L%s centre of the readable window' % level, rule['geometric_centre'],
                 np.sqrt(rule['window_low_every_step'] * rule['window_high']))
    ck.ok('the rule names the declared action unit at Level 4 and 9 at Level 1',
          res['levels']['4']['kappa_rule']['value'] == kappa == declared['rule_value'] and res['levels']['1']['kappa_rule']['value'] == 9.0)
    beside = declared['all_pairs_born']
    ck.ok('declared kappa keeps the floor beside all pairs and 9 does not', beside['V_min_declared'] >= 0.8 > beside['V_min_unit'])
    ck.ok('declared kappa is the least multiple of 9 at the floor beside all pairs', beside['least_multiple_of_9_at_floor'] == kappa)
    ck.ok('readable phase beside all pairs', beside['theta_last_declared'] >= 1.0)
    for level, entry in res['levels'].items():
        tag = 'L%s ' % level
        c = entry['chart']
        ck.ok(tag + 'Euler count', c['V'] - c['E'] + c['F'] == 2 and c['euler'] == 2)
        ck.ok(tag + 'area sum', c['area_sum_sixths'] == 3 * c['owners'] and c['owners'] == 20 * 4 ** int(level))
        ck.ok(tag + 'twelve pentagons', c['native_pentagons'] == 12)
        ck.ok(tag + 'strict pairs', c['strict_pairs'] == PAIRS[level] == c['settlement']['strict'])
        ck.ok(tag + 'stable step', c['h2_w_max'] < 4.0)
        share = c['all_seams_coulomb_share']
        ck.close(tag + 'Foster mean of the Coulomb share', share['mean'], (c['V'] - 1) / c['E'], 1e-11)
        ck.close(tag + 'radiative shares sum to F - 1', share['sum_radiative'], c['F'] - 1, 1e-11)
        ck.ok(tag + 'vacuum invariant and pure', max(c['vacuum'].values()) < 1e-12, str(c['vacuum']))
        ck.ok(tag + 'Gauss split residuals', max(c['routes_dC2'], c['poisson_residual'], c['curl_of_coulomb']) < 1e-10)
        col = entry['census']['columns']
        k = len(col['index'])
        ck.ok(tag + 'census size', k == PAIRS[level] and all(len(v) == k for v in col.values()))
        for i in range(k):
            ck.close(tag + 'shares add to 9, pair %d' % i, col['coulomb_norm2'][i] + col['radiative_norm2'][i], 9.0, 1e-10)
            ck.close(tag + 'phase rate, pair %d' % i, col['phase_rate'][i], col['coulomb_norm2'][i] / 2.0, 1e-11)
            ck.close(tag + 'first-step radiative phase, pair %d' % i, col['phi_kappa_n1'][i], h / 2.0 * col['radiative_norm2'][i], 1e-10)
            ck.ok(tag + 'dephasing is no gain, pair %d' % i,
                  min(col['gamma_kappa_n1'][i], col['gamma_kappa_last'][i]) >= -1e-12
                  and col['gamma_kappa_max'][i] >= max(col['gamma_kappa_n1'][i], col['gamma_kappa_half'][i], col['gamma_kappa_last'][i]) - 1e-12)
            if col['bridge'][i]:
                ck.ok(tag + 'bridge pair %d is all Coulomb' % i, abs(col['radiative_norm2'][i]) < 1e-10 and abs(col['gamma_kappa_max'][i]) < 1e-12
                      and abs(col['phi_kappa_sum'][i]) < 1e-12)
            ck.ok(tag + 'owner of the double, pair %d' % i,
                  col['double_owner'][i] == (col['owners_0'][i] if col['loads_0'][i] == 2 else col['owners_1'][i])
                  and col['displacement_thirds'][i] == (3 if col['loads_0'][i] == 2 else -3))
            if 'coulomb_share_exact' in col:
                ck.close(tag + 'exact rational share, pair %d' % i, float(Fraction(col['coulomb_share_exact'][i])), col['coulomb_norm2'][i] / 9.0, 1e-12)
        s = entry['census']['summary']
        ck.ok(tag + 'bridge census', s['bridge_pairs'] == sum(col['bridge']) and s['pairs'] == k)
        ck.close(tag + 'mean Coulomb norm', s['coulomb_norm2']['mean'], float(np.mean(col['coulomb_norm2'])), 1e-10)
        p = entry['principal']
        D = p['D']
        ck.ok(tag + 'principal pair is the first birth', p['index'] == 0 and p['reading_owner'] == col['owners_0'][0] and D == col['D'][0])
        ck.ok(tag + 'journal of the reading owner', sum(p['shells']) == c['V'] and p['origins'][-1] == c['V'] and len(p['shells']) == D + 1)
        ck.ok(tag + 'series length', len(p['gamma_kappa']) == D + 1 and p['gamma_kappa'][0] == 0.0 and p['phi_kappa'][0] == 0.0)
        ck.close(tag + 'the first reading is the whole link', p['seam_reading_history'][0], 3.0)
        ck.close(tag + 'mean seam reading is the Coulomb reading', float(np.mean(p['seam_reading_history'])) * 3.0,
                 p['coulomb_norm2'] + 2.0 * p['phi_kappa'][D] / (h * D), 1e-9)
        ck.ok(tag + 'routes of the principal pair', max(p['checks'].values()) < 1e-10, str(p['checks']))
        for key, t in p['kappas'].items():
            kp = t['kappa']
            ck.close(tag + 'Coulomb phase per step, kappa %s' % key, t['theta_G_per_step'], h * p['coulomb_norm2'] / (2.0 * kp), 1e-11)
            ck.close(tag + 'first-step phase, kappa %s' % key, t['first_step_phase'], h * 9.0 / (2.0 * kp), 1e-12)
            ck.ok(tag + 'Gram readout, kappa %s' % key, t['gram_readout_deviation'] < 1e-10)
            ck.close(tag + 'visibility at the last step, kappa %s' % key, t['V_last'], float(np.exp(-p['gamma_kappa'][D] / kp)), 1e-11)
            ck.close(tag + 'phase at the last step, kappa %s' % key, t['theta_last'], (D * h * p['coulomb_norm2'] / 2.0 + p['phi_kappa'][D]) / kp, 1e-11)
            for row in t['triggers']:
                v = row['v']
                ck.ok(tag + 'trigger steps', row['record']['n'] == v and row['parked']['n'] == 0 and row['origin']['n'] == p['origins'][v] - 1)
                ck.close(tag + 'first-step phase on the record trigger', t['triggers'][0]['record']['theta'], t['first_step_phase'], 1e-11)
                for name in ('record', 'parked', 'origin'):
                    a = row[name]
                    wide = 1e-11 * max(1.0, abs(a['theta']))          # the stored phase holds 12 digits
                    ck.close(tag + 'phase reader formula', a['p'], 0.5 * (1.0 + a['V'] * np.cos(a['theta'])), wide)
                    ck.close(tag + 'quadrature reader formula', a['p_quadrature'], 0.5 * (1.0 + a['V'] * np.sin(a['theta'])), wide)
                    ck.close(tag + 'modular parameter', a['u'], a['theta'] / LOG3, 1e-11)
                ck.ok(tag + 'parked pair holds its reading', row['parked']['p'] == 1.0 and row['parked']['p_quadrature'] == 0.5)
            for name, hd in t['linearity'].items():
                wide = 1e-11 * max(1.0, abs(hd['theta_exact']))       # the stored phases hold 12 digits
                ck.close(tag + 'line: difference of the phase', hd['theta_difference'], hd['theta_line'] - hd['theta_exact'], wide)
                ck.close(tag + 'line: difference of the reading', hd['p_difference'], hd['p_line'] - hd['p_exact'], 1e-9)
                ck.close(tag + 'line: reading formula', hd['p_line'], 0.5 * (1.0 + hd['V_line'] * np.cos(hd['theta_line'])), wide)
                ck.ok(tag + 'phase minus the Coulomb advance within the remainder bound, %s trigger' % name,
                      abs(hd['theta_exact'] - hd['steps_at_last'] * t['theta_G_per_step']) <= t['phase_remainder_bound'] + 1e-11)
            ck.ok(tag + 'largest remainder within its bound, kappa %s' % key, t['phase_remainder_abs_max'] <= t['phase_remainder_bound'] + 1e-12)
            ck.close(tag + 'remainder bound is sum g / kappa, kappa %s' % key, t['phase_remainder_bound'], p['gamma_kappa_long_run_mean'] / kp, 1e-11)
            for g in t['gram']:
                z = (2.0 * g['p'] - 1.0) + 1j * (2.0 * g['p_quadrature'] - 1.0)
                K = np.conj(z) * np.exp(1j * g['n'] * t['theta_G_per_step'])
                ck.close(tag + 'overlap modulus from the two readings', abs(K), g['abs_K'], 1e-10)
                ck.close(tag + 'overlap phase from the two readings', float(np.angle(K * np.exp(-1j * g['arg_K']))), 0.0, 1e-9)
        if level == '4':
            t = p['kappas'][repr(float(kappa))]
            ck.ok('Level 4 principal pair keeps V >= 0.8 at every step', t['V_min'] >= 0.8)
            ck.ok('Level 4 principal pair reaches 1 rad', t['theta_last'] >= 1.0)
            ck.close('window from the principal pair', declared['window_high'], t['theta_last'] * kappa, 1e-10)
            ck.close('window floor from the principal pair', declared['window_low_every_step'],
                     float(max(p['gamma_kappa'][1:]) / np.log(1.25)), 1e-10)
            crowd4 = entry['all_pairs_born']['kappas']
            ck.close('floor beside all pairs, declared kappa', beside['V_min_declared'], crowd4[repr(float(kappa))]['principal']['V_min'], 1e-11)
            ck.close('floor beside all pairs, kappa 9', beside['V_min_unit'], crowd4['9.0']['principal']['V_min'], 1e-11)
        crowd_laws(tag, entry['all_pairs_born'], p, k, ck)
        if 'two_pair' in entry:
            pair_laws(tag, entry['two_pair'], entry['control_full_screen'], k, ck)


def crowd_laws(tag, a, p, k, ck):
    """One pair beside every other strict pair of the level, born on the same vacuum and unread."""
    D = p['D']
    series = a['principal']['cross_phase_kappa_sum']
    ck.ok(tag + 'all pairs: census size', a['pairs'] == k and a['principal']['D'] == D and len(series) == D + 1)
    ck.ok(tag + 'all pairs: self phase from the plain step', a['self_phase_check'] < 1e-9)
    ck.ok(tag + 'all pairs: no cross phase after one step', series[0] == 0.0 and series[1] == 0.0)
    ck.ok(tag + 'all pairs: pairs inside the cone', 0 <= a['principal']['pairs_inside_cone_at_last'] <= k - 1)
    for key, t in a['kappas'].items():
        kp = t['kappa']
        rows = t['principal']['rows']
        ck.ok(tag + 'all pairs: marks, kappa %s' % key, [r['n'] for r in rows] == sorted({1, 2, 3, D // 2, D}))
        for r in rows:
            n = r['n']
            wide = 1e-11 * max(1.0, abs(r['theta_alone']))            # the stored phase holds 12 digits
            ck.close(tag + 'all pairs: phase shift', r['phase_shift'], series[n] / (2.0 * kp), 1e-10)
            ck.close(tag + 'all pairs: reader formula', r['p'],
                     0.5 * (1.0 + r['V_alone'] * r['factor'] * np.cos(r['theta_alone'] + r['phase_shift'])), wide)
            ck.close(tag + 'all pairs: reader alone', r['p_alone'], 0.5 * (1.0 + r['V_alone'] * np.cos(r['theta_alone'])), wide)
            ck.close(tag + 'all pairs: visibility alone', r['V_alone'], float(np.exp(-p['gamma_kappa'][n] / kp)), 1e-11)
            ck.close(tag + 'all pairs: phase alone', r['theta_alone'], (n * p['coulomb_norm2'] / 6.0 + p['phi_kappa'][n]) / kp, 1e-11)
            ck.ok(tag + 'all pairs: the factor is a product of cosines', abs(r['factor']) <= 1.0 + 1e-12)
        ck.ok(tag + 'all pairs: nothing at the first step, kappa %s' % key,
              rows[0]['factor'] == 1.0 and rows[0]['phase_shift'] == 0.0 and rows[0]['p'] == rows[0]['p_alone'])
        ck.ok(tag + 'all pairs: least visibility, kappa %s' % key,
              t['principal']['V_min'] <= min(r['V_alone'] * abs(r['factor']) for r in rows) + 1e-12)
        ck.ok(tag + 'all pairs: census of the floor, kappa %s' % key, 0 <= t['pairs_at_or_above_floor'] <= k
              and t['V_min']['count'] == k and t['V_min']['max'] <= 1.0 + 1e-12)
        hd = t['principal']['linearity_record']
        ck.close(tag + 'all pairs: line, difference of the phase', hd['theta_difference'], hd['theta_line'] - hd['theta_exact'],
                 1e-11 * max(1.0, abs(hd['theta_exact'])))
        ck.close(tag + 'all pairs: line, difference of the reading', hd['p_difference'], hd['p_line'] - hd['p_exact'], 1e-9)
        ck.close(tag + 'all pairs: line, reading formula', hd['p_line'],
                 0.5 * (1.0 + hd['V_line'] * np.cos(hd['theta_line'])), 1e-11 * max(1.0, abs(hd['theta_line'])))


def pair_laws(tag, t, control, k, ck):
    cz = t['causality']
    ck.ok(tag + 'pairs of pairs', t['pairs_of_pairs'] == k * (k - 1) // 2 == cz['pairs_of_pairs'])
    bc = t['bridge_control']
    ck.ok(tag + 'bridge pairs as control: no cross phase, cross dephasing, correlation or shift',
          bc['pairs_of_pairs'] == cz['bridge_pairs_of_pairs'] > 0
          and max(bc['cross_phase_kappa_abs_max'], bc['cross_dephasing_kappa_abs_max'], bc['connected_abs_max'], bc['shift_abs_max']) < 1e-12)
    ck.ok(tag + 'exact cone respected', cz['cone_respected'] is True and cz['first_minus_ring']['min'] >= 2)
    ck.ok(tag + 'never connected means a bridge pair', cz['never_connected'] == cz['bridge_pairs_of_pairs'] and cz['never_connected_all_bridge'] is True)
    ck.ok(tag + 'cross phase symmetric', cz['cross_phase_symmetry'] < 1e-10)
    ck.ok(tag + 'mode form of the cross phase', cz['cross_phase_modes_against_step'] < 1e-9)
    ck.ok(tag + 'Coulomb coupling by two routes', cz['coulomb_routes'] < 1e-10)
    b = cz['before_cone']
    ck.ok(tag + 'no cross phase before the cone, exact arithmetic', b['cross_phase_abs_max'] == 0.0
          and b['pairs'] == cz['pairs_of_pairs'] - cz['never_connected'])
    ck.ok(tag + 'the float step agrees before the cone to rounding', b['cross_phase_float_abs_max'] < 1e-15)
    ck.ok(tag + 'no marginal shift before the cone', b['marginal_shift_abs_max'] < 1e-12)
    ck.ok(tag + 'Coulomb and radiative terms cancel before the cone', b['cancellation_residual_abs_max'] < 1e-10
          and b['coulomb_term_kappa_abs']['max'] > 1e-2
          and abs(b['coulomb_term_kappa_abs']['max'] - b['radiative_term_kappa_abs']['max']) < 1e-10)
    ck.ok(tag + 'vacuum correlation before the cone', 0.0 < b['connected_abs']['max'] < 1e-3 and b['cross_dephasing_kappa_abs']['max'] > 1e-3)
    rows = t['closest_rows']
    n = len(rows['A'])
    ck.ok(tag + 'rows of the closest pairs', n == 200 and all(len(v) == n for v in rows.values() if isinstance(v, list))
          and rows['light_steps'] == sorted(rows['light_steps']))
    ck.ok(tag + 'cone in the rows', all((f is None and r is None) or (f is not None and r is not None and f >= r + 2)
                                        for f, r in zip(rows['first_step'], rows['ring'])))
    ck.ok(tag + 'bridge rows carry no coupling', all(abs(c) < 1e-12 for c, f in zip(rows['coulomb'], rows['first_step']) if f is None))
    if t['tabulated'] == n:
        ck.close(tag + 'row table against its summary', t['coulomb_abs']['max'], max(abs(x) for x in rows['coulomb']), 1e-11)
        ck.close(tag + 'connected correlation against its summary', t['connected']['last']['max'], max(abs(x) for x in rows['last']['C']), 1e-11)
    ck.ok(tag + 'dipole exponent near -2', -2.2 < t['dipole']['power_law']['exponent'] < -1.7)
    cl = t['coulomb_law']
    ck.ok(tag + 'Coulomb law: the Coulomb sky fits with a smaller residual than the light sky',
          cl['coulomb_sky']['rms_residual'] < cl['rms_residual'] and cl['coulomb_sky']['owner_pairs'] > 0)
    ck.ok(tag + 'Coulomb sky solved', t['dipole']['coulomb_sky']['residual'] < 1e-12)
    # calibration of the readers on the fully enrolled screen
    ck.ok(tag + 'control screen is round', control['light']['triplet_spread'] < 1e-9)
    ck.ok(tag + 'control light speed near sqrt 3', abs(control['light']['speed2_area_units'] / np.sqrt(3.0) - 1.0) < 0.01)
    ck.ok(tag + 'control Coulomb constant equals light speed squared within 1 percent', abs(control['coulomb_law']['g_over_light_speed2'] - 1.0) < 0.01)
    ck.ok(tag + 'control Coulomb share is 2/3', abs(control['coulomb_share']['mean'] - 2.0 / 3.0) < 2e-3)
    ck.ok(tag + 'control crest travels at light speed within 5 percent', abs(control['arrival']['crest']['fit']['slope'] - 1.0) < 0.05)
    ck.ok(tag + 'control dipole form', min(row['correlation'] for row in control['agreement'][1:]) > 0.999)
    ck.ok(tag + 'control cone', control['cone_respected'] is True)
    ck.ok(tag + 'control census of pairs of pairs', control['pairs_of_pairs'] == k * (k - 1) // 2
          and 0 <= control['unconnected_in_window'] < control['pairs_of_pairs'] // 100)


# ---- exact first steps ---------------------------------------------------------------------------------------
# Pairs of pairs (A, B) of Level 3 whose first term follows a cancellation of the step: first step and the first
# term h <d_A, E_m^B> of the cross phase, exact.
FIRST_PINS = {(26, 31): (8, Fraction(-481, 275068547190)), (37, 44): (6, Fraction(23, 2361960)),
              (14, 59): (11, Fraction(601574, 980390146943025))}


def fraction_first(chart, seam, kick, read, steps):
    """The plain step with h = 1/3 in literal Fractions from E_0 = kick on `seam`, b_0 = 0: the least n = m + 1 with
    E_m != 0 at the seam `read`, and E_m there."""
    h = Fraction(1, 3)
    live = ~chart.bridge
    faces = [[] for _ in range(chart.F)]
    for s in np.flatnonzero(live).tolist():
        faces[int(chart.left[s])].append((s, 1))
        faces[int(chart.right[s])].append((s, -1))
    area = [Fraction(int(k), 6) for k in chart.corners]
    E, b = {seam: Fraction(kick)}, {}
    for m in range(steps):
        if E.get(read, 0) != 0:
            return m + 1, E[read]
        circ = {}
        for s, v in E.items():
            if live[s]:
                circ[int(chart.left[s])] = circ.get(int(chart.left[s]), 0) + v
                circ[int(chart.right[s])] = circ.get(int(chart.right[s]), 0) - v
        for f, v in circ.items():
            b[f] = b.get(f, 0) - h * v / area[f]
        b = {f: v for f, v in b.items() if v != 0}
        for f, v in b.items():
            for s, sign in faces[f]:
                E[s] = E.get(s, 0) + h * sign * v
        E = {s: v for s, v in E.items() if v != 0}
    return -1, None


def first_regression(data, ck):
    wiring = ch.load_wiring(3, data)
    chart = ch.build_chart(wiring)
    pairs = ch.strict_pairs(wiring, chart)
    seams = np.array([p['seam'] for p in pairs])
    kicks = np.array([p['displacement'] for p in pairs], dtype=float)
    A_ = np.array([a for a, _ in FIRST_PINS])
    B_ = np.array([b for _, b in FIRST_PINS])
    first, term, before = md.first_cross_terms(chart, seams, kicks, A_, B_, 40)
    rings = ch.seam_rings(chart, int(seams[B_[0]]))
    for i, ((a, b), (n_pin, chi_pin)) in enumerate(FIRST_PINS.items()):
        n_lit, value = fraction_first(chart, int(seams[b]), int(kicks[b]), int(seams[a]), 40)
        n_rev, value_rev = fraction_first(chart, int(seams[a]), int(kicks[a]), int(seams[b]), 40)
        lit = Fraction(1, 3) * int(kicks[a]) * value
        ck.ok('L3 first step of pairs %d and %d: literal Fractions, integer step and pin agree' % (a, b),
              n_lit == n_rev == int(first[i]) == n_pin and lit == Fraction(1, 3) * term[i] == chi_pin
              and Fraction(1, 3) * int(kicks[b]) * value_rev == chi_pin and before[i] == 0,
              '%s %s %s %s' % (n_lit, n_rev, first[i], lit))
    ck.ok('L3 pairs 26 and 31: the first term follows the cone by one step', int(first[0]) == int(rings[seams[26]]) + 3)


# ---- negative controls ---------------------------------------------------------------------------------------
def mutant_wiring(data, stored):
    """Level 1 with one more abstained gateway: the Coulomb shares must differ from the stored ones."""
    wiring = ch.load_wiring(1, data)
    chart = ch.build_chart(wiring)
    taken = {p['seam'] for p in ch.strict_pairs(wiring, chart)}
    seam = next(s for s in range(chart.S) if not chart.bridge[s] and s not in taken)
    (a, b), (t, u) = chart.seams[seam], chart.seam_slots[seam]
    mutant = dict(wiring, enrolled=list(wiring['enrolled']))
    mutant['enrolled'][3 * a + t] = mutant['enrolled'][3 * b + u] = 0
    mchart = ch.build_chart(mutant)
    pairs = ch.strict_pairs(mutant, mchart)
    field = md.Field(mchart)
    D = np.zeros((mchart.S, len(pairs)))
    for i, p in enumerate(pairs):
        D[p['seam'], i] = p['displacement']
    fresh = normal(field.shares(D)['dG2'])
    return compare(stored['levels']['1']['census']['columns']['coulomb_norm2'], fresh, 'mutant wiring')


def negative_controls(data, stored, fresh, ck):
    ck.must_fail('closed form without the time-symmetric momentum against the brute force',
                 lambda: va.assert_brute(va.brute_product(kappas=(9.0,), pibar=False, parts=('single',))) and [],
                 marker='single_phase_reader')
    ck.must_fail('two-pair closed form without cross terms against the brute force',
                 lambda: va.assert_brute(va.brute_product(kappas=(9.0,), coupled=False, parts=('two',))) and [],
                 marker='two_pair_joint')
    bad = copy.deepcopy(stored['validation'])
    key = sorted(bad['brute_product']['kappas'])[0]
    bad['brute_product']['kappas'][key]['single_phase_reader'] = 1e-6
    ck.must_fail('stored validation block with a deviation of 1e-6', lambda: va.assert_report(bad) and [], marker='single_phase_reader')
    bad = copy.deepcopy(stored)
    bad['levels']['4']['principal']['coulomb_norm2'] *= 1.0 + 1e-6
    ck.must_fail('stored Coulomb share changed by one part in a million', lambda: compare(bad, fresh), marker='coulomb_norm2')
    bad = copy.deepcopy(stored)
    bad['levels']['3']['two_pair']['closest_rows']['first_step'][0] += 1
    ck.must_fail('stored first step changed by one', lambda: compare(bad, fresh), marker='first_step')
    ck.must_fail('wiring with one more abstained gateway', lambda: mutant_wiring(data, stored), marker='mutant wiring')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--data')
    ap.add_argument('--results', default=os.path.join(HERE, 'results.json'))
    ap.add_argument('--quick', action='store_true')
    args = ap.parse_args()
    started = time.time()
    with open(args.results) as handle:
        text = handle.read()
    stored = json.loads(text)
    ck = Checks()
    ck.ok('results file is in the written form', text == rn.dump(stored) + '\n')
    ck.ok('schema', stored.get('schema') == rn.SCHEMA)
    ck.ok('kernel of the strict column', stored['source']['kernel_sha256'] == rn.kernel_sha256(),
          'the shipped kernel differs from the kernel of the stored results')
    temporary = None if args.data else tempfile.mkdtemp(prefix='pair_field_')
    data = args.data or temporary
    try:
        print('1. validation')
        t0 = time.time()
        try:
            report = normal(rn.rounded(va.run_all(data), 3))
            va.assert_report(stored['validation'])
            ck.ok('validation report has the stored shape', not compare(structure(stored['validation']), structure(report)))
        except AssertionError as error:
            ck.ok('validation', False, str(error))
        print('   %.1f s' % (time.time() - t0))
        print('2. tables')
        t0 = time.time()
        fresh = rn.build(data, validation=False, log=lambda *a: None, pair_levels=(3,) if args.quick else (3, 4))
        fresh.pop('run_seconds')
        fresh = normal(fresh)
        reference = copy.deepcopy(stored)
        reference.pop('validation')
        if args.quick:
            for key in ('two_pair', 'control_full_screen'):
                reference['levels']['4'].pop(key)
        mismatches = compare(reference, fresh)
        for text in mismatches[:20]:
            print('  MISMATCH', text)
        ck.ok('every stored number is recomputed', not mismatches, '%d mismatches' % len(mismatches))
        print('   %.1f s' % (time.time() - t0))
        print('3. laws')
        before = ck.count
        laws(stored, ck)
        first_regression(data, ck)
        print('   %d identities' % (ck.count - before))
        print('4. negative controls')
        t0 = time.time()
        negative_controls(data, stored, dict(fresh, validation=stored['validation'],
                                             levels=dict(fresh['levels'], **({'4': stored['levels']['4']} if args.quick else {}))), ck)
        print('   %.1f s' % (time.time() - t0))
    finally:
        if temporary:
            shutil.rmtree(temporary)
    print('%d checks, %d failed, %.1f s' % (ck.count, len(ck.failed), time.time() - started))
    if ck.failed:
        print('pair_field verification FAILED')
        return 1
    print('pair_field verification passed')
    return 0


def structure(value):
    """Keys and list lengths of a JSON value, numbers replaced by zero."""
    if isinstance(value, dict):
        return {k: structure(v) for k, v in value.items()}
    if isinstance(value, list):
        return [structure(v) for v in value]
    return 0 if isinstance(value, (int, float)) and not isinstance(value, bool) else value


if __name__ == '__main__':
    sys.exit(main())
