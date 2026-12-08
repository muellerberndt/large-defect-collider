#!/usr/bin/env python3
"""Strict pairs in the quantized field of the registered step: readings on Levels 1, 3 and 4.

Usage:  python3 science/pair_field/run.py --data DIR [--arrays DIR] [--levels 1,3,4] [--out FILE]

--data    folder of the wiring exports (pairs_L<level>.json). Missing exports are written there by
          `node science/pair_field/export_pairs.mjs`.
--arrays  folder for the full series and pair-pair tables (npz). Left out: no arrays are written.
--out     results JSON (default: results.json beside this file).

The validation of validate.py runs first. No table is produced when it fails.

Source: native replay of the registered seed (settlement, strict births) and the strict column of the shipped
kernel. Declared: the area-weighted step, the seam-local electric factor, the action unit kappa = 18, the vacuum
of the step as the field's state before the births, and one synchronous schedule (every birth before the first
field step, one field step per committed record of every owner). A step count is no clock reading: n counts steps
of the field, v the reading owner's own records, and the declared schedule sets n = v.
"""
import argparse
import hashlib
import json
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chart as ch          # noqa: E402
import model as md          # noqa: E402
import validate as va       # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
SCHEMA = 'ldc.pair-field.v1'
LEVELS = (1, 3, 4)
KAPPA_UNIT = 9.0                                  # one charge quantum squared, thirds squared
KAPPA_DECLARED = 18.0                             # the action unit, a constant of the declaration
KAPPA_STRONG = 2.0 * md.H / np.pi                 # the electric factor of one third turns by pi/4 per step
V_FLOOR, PHASE_FLOOR = 0.8, 1.0                   # the two conditions on the declared kappa
FRONT_FRACTION, CREST_FRACTION = 0.1, 0.3         # levels of the front and of the first crest
WINDOW_RADII = 3.5                                # arrival window in units of the light radius R/c
LIGHT_FLOOR = 5.0                                 # least light travel time of a timed pair of pairs, steps
CLOSEST = 200                                     # pairs of pairs tabulated row by row
STRONG_COUPLING = 0.1                             # |<d_G^A, d_G^B>| at or above this enters the late-rate check
EXACT_SHARE_OWNERS = 100                          # charts up to this size get exact rational Coulomb shares


def rounded(x, digits=12):
    """Plain JSON value with floats rounded to `digits` significant digits."""
    if isinstance(x, dict):
        return {str(k): rounded(v, digits) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [rounded(v, digits) for v in x]
    if isinstance(x, np.ndarray):
        return [rounded(v, digits) for v in x.tolist()]
    if isinstance(x, (bool, np.bool_)):
        return bool(x)
    if isinstance(x, (int, np.integer)):
        return int(x)
    if isinstance(x, (float, np.floating)):
        x = float(x)
        if not np.isfinite(x):
            raise ValueError('A reading is not finite.')
        return float('%.*g' % (digits, x))
    return x


def dump(obj, level=0, width=150):
    """Deterministic JSON text: sorted keys, short values on one line, lists of numbers wrapped."""
    flat = json.dumps(obj, sort_keys=True, separators=(', ', ': '))
    if not isinstance(obj, (dict, list)) or len(flat) + level <= width:
        return flat
    pad = ' ' * (level + 1)
    if isinstance(obj, dict):
        body = [pad + json.dumps(str(k)) + ': ' + dump(obj[k], level + 1, width) for k in sorted(obj)]
        return '{\n' + ',\n'.join(body) + '\n' + ' ' * level + '}'
    if all(not isinstance(v, (dict, list)) for v in obj):
        lines, line = [], pad
        for i, v in enumerate(obj):
            item = json.dumps(v) + (', ' if i + 1 < len(obj) else '')
            if len(line) + len(item) > width and line.strip():
                lines.append(line.rstrip())
                line = pad
            line += item
        lines.append(line.rstrip())
        return '[\n' + '\n'.join(lines) + '\n' + ' ' * level + ']'
    body = [pad + dump(v, level + 1, width) for v in obj]
    return '[\n' + ',\n'.join(body) + '\n' + ' ' * level + ']'


def dist(x):
    x = np.asarray(x, dtype=float)
    if not len(x):
        return dict(count=0)
    q = np.quantile(x, [0.25, 0.5, 0.75])
    return dict(count=int(len(x)), min=x.min(), q25=q[0], median=q[1], mean=x.mean(), q75=q[2], max=x.max(),
                std=x.std())


def first_at_least(values, bound):
    """1-based index of the first entry at or above the bound, or None."""
    hit = np.flatnonzero(np.asarray(values) >= bound)
    return int(hit[0]) + 1 if len(hit) else None


def fit_block(x, y):
    fit = md.line_fit(x, y)
    return dict(points=fit['points'], slope=fit['slope'], slope_se=fit['slope_se'], intercept=fit['intercept'],
                intercept_se=fit['intercept_se'], rms=fit['rms'])


def kernel_sha256():
    """SHA-256 of the shipped kernel whose strict column the export reads."""
    with open(os.path.join(HERE, '..', '..', 'docs', 'LSS', 'engine', 'lss.wasm'), 'rb') as handle:
        return hashlib.sha256(handle.read()).hexdigest()


# ---- one level: chart, field, pairs and their series ---------------------------------------------------------
class Level:
    def __init__(self, level, data):
        self.level = level
        self.wiring = ch.load_wiring(level, data)
        self.chart = ch.build_chart(self.wiring)
        self.field = md.Field(self.chart)
        self.pairs = ch.strict_pairs(self.wiring, self.chart)
        f, c, k = self.field, self.chart, len(self.pairs)
        self.seams = np.array([p['seam'] for p in self.pairs])
        self.disp = np.array([p['displacement'] for p in self.pairs], dtype=float)
        self.tips = np.array([p['tips'][0] for p in self.pairs])
        self.nmax = int(self.tips.max())
        self.D = np.zeros((c.S, k))
        self.D[self.seams, np.arange(k)] = self.disp
        self.sh = f.shares(self.D)
        self.c = self.sh['c']
        self.g = f.weights(self.c)
        self.n = np.arange(0, self.nmax + 1)
        self.Gk, self.Pk = f.series(self.g, self.n)                 # (nmax+1) x pairs, kappa-free
        self.dG2, self.dC2 = self.sh['dG2'], self.sh['dC2']
        self.theta_k = self.n[:, None] * f.h / 2.0 * self.dG2[None, :] + self.Pk   # Theta(n) kappa
        for p in self.pairs:
            j = ch.journal(c, p['owners'][0])
            if j['tip'] != p['tips'][0] or j['shells'].tolist() != p['shells']:
                raise ValueError('The journal shells of the export differ from the shells over enrolled gateways.')
        self._cross = None

    def cross_phase(self):
        """chi_AB(n) kappa = h sum_{m<n} <d_A, E_m^B> for every ordered pair of pairs, n = 0..nmax, from the plain
        step. The diagonal is twice the phase of one pair: it is compared with the mode sums and set to zero."""
        if self._cross is None:
            k = len(self.pairs)
            seen, _ = self.field.classical(self.D, self.nmax, watch=self.seams)     # seen[m, A, B] = E_m^B at the seam of A
            chi = np.concatenate([np.zeros((1, k, k)), self.field.h * np.cumsum(seen * self.disp[None, :, None], axis=0)])
            idx = np.arange(k)
            self.cross_self_check = float(np.abs(chi[:, idx, idx] - 2.0 * self.theta_k).max())
            chi[:, idx, idx] = 0.0
            self._cross = chi
        return self._cross

    def chart_summary(self):
        f, c = self.field, self.chart
        out = dict(c.checks)
        out.update(seed=self.wiring['seed'], owners=int(c.n), h='1/3', w_max=float(f.w[-1]),
                   h2_w_max=float(f.h ** 2 * f.w[-1]), w_min=float(f.w[0]), strict_pairs=len(self.pairs),
                   settlement=self.wiring['counts'], vacuum=f.vacuum_checks(),
                   routes_dC2=float(self.sh['route_difference']), poisson_residual=float(self.sh['poisson_residual']),
                   curl_of_coulomb=float(self.sh['curl_of_coulomb']))
        share = 1.0 - f.radiative_share_all_seams()
        out['all_seams_coulomb_share'] = dict(dist(share), foster_mean=(c.V - 1) / c.S, sum_radiative=float((1 - share).sum()))
        return out


def census(lv, kappas):
    """Every strict pair of the level. Reading owner: end 0. A census of the replay. No single observer holds it."""
    f, rows = lv.field, []
    for k, p in enumerate(lv.pairs):
        D = p['tips'][0]
        Gk, Pk = lv.Gk[: D + 1, k], lv.Pk[: D + 1, k]
        half = D // 2
        late = slice(half + 1, D + 1)
        marks = dict(n1=1, n2=2, n3=3, half=half, last=D)
        row = dict(index=p['index'], owners=list(p['owners']), slots=list(p['slots']), loads=list(p['loads']),
                   rank=p['rank'], orientation=p['orientation'], double_owner=p['double_owner'], seam=p['seam'],
                   bridge=bool(lv.chart.bridge[p['seam']]), displacement_thirds=p['displacement'],
                   D=D, D_end1=p['tips'][1],
                   coulomb_norm2=lv.dG2[k], radiative_norm2=lv.dC2[k], coulomb_share=lv.dG2[k] / md.LINK ** 2,
                   phase_rate=lv.dG2[k] / 2.0,
                   gamma_kappa={name: Gk[n] for name, n in marks.items()},
                   phi_kappa={name: Pk[n] for name, n in marks.items()},
                   theta_kappa_last=lv.theta_k[D, k],
                   gamma_kappa_long_run_mean=lv.g[:, k].sum(), gamma_kappa_max=Gk.max(), gamma_kappa_argmax=int(Gk.argmax()),
                   gamma_kappa_sum=Gk[1:].sum(), phi_kappa_sum=Pk[1:].sum(),
                   gamma_kappa_late_mean=Gk[late].mean(), phi_kappa_late_mean=Pk[late].mean(),
                   phi_kappa_late_rms=float(np.sqrt((Pk[late] ** 2).mean())),
                   efold_step={repr(float(kp)): first_at_least(Gk[1:], kp) for kp in kappas})
        if lv.chart.V <= EXACT_SHARE_OWNERS:
            exact = md.exact_coulomb_share(lv.chart, p['seam'])
            row['coulomb_share_exact'] = '%d/%d' % (exact.numerator, exact.denominator)
            row['coulomb_share_exact_difference'] = abs(float(exact) - row['coulomb_share'])
        rows.append(row)
    live = [r for r in rows if not r['bridge']]
    keep = np.array([not r['bridge'] for r in rows])
    Dmin = int(lv.tips.min())
    quart = lambda a: {name: np.quantile(a[1: Dmin + 1][:, keep], q, axis=1) for name, q in (('q25', 0.25), ('median', 0.5), ('q75', 0.75))}
    series = dict(steps=[1, Dmin], pairs=int(keep.sum()), gamma_kappa=quart(lv.Gk), phi_kappa=quart(lv.Pk))
    summary = dict(pairs=len(rows), bridge_pairs=len(rows) - len(live),
                   D=dist([r['D'] for r in rows]),
                   coulomb_norm2=dist([r['coulomb_norm2'] for r in rows]),
                   radiative_norm2=dist([r['radiative_norm2'] for r in rows]),
                   coulomb_share=dist([r['coulomb_share'] for r in rows]),
                   phase_rate=dist([r['phase_rate'] for r in rows]),
                   gamma_kappa_last=dist([r['gamma_kappa']['last'] for r in rows]),
                   gamma_kappa_long_run_mean=dist([r['gamma_kappa_long_run_mean'] for r in rows]),
                   gamma_kappa_max=dist([r['gamma_kappa_max'] for r in rows]),
                   phi_kappa_last=dist([r['phi_kappa']['last'] for r in rows]),
                   phi_kappa_late_rms=dist([r['phi_kappa_late_rms'] for r in rows]),
                   without_bridges=dict(coulomb_share=dist([r['coulomb_share'] for r in live]),
                                        radiative_norm2=dist([r['radiative_norm2'] for r in live]),
                                        gamma_kappa_long_run_mean=dist([r['gamma_kappa_long_run_mean'] for r in live]),
                                        gamma_kappa_max=dist([r['gamma_kappa_max'] for r in live])),
                   per_kappa={})
    for kp in kappas:
        V_last = np.array([np.exp(-r['gamma_kappa']['last'] / kp) for r in rows])
        V_min = np.array([np.exp(-r['gamma_kappa_max'] / kp) for r in rows])
        V_mean = np.array([np.exp(-r['gamma_kappa_long_run_mean'] / kp) for r in rows])
        theta_last = np.array([r['theta_kappa_last'] / kp for r in rows])
        efold = [r['efold_step'][repr(float(kp))] for r in rows]
        reached = [e for e in efold if e is not None]
        summary['per_kappa'][repr(float(kp))] = dict(
            coupling=md.LINK ** 2 / kp, theta_G_per_step=dist([f.h * r['phase_rate'] / kp for r in rows]),
            V_last=dist(V_last), V_min=dist(V_min), V_at_long_run_mean=dist(V_mean), theta_last=dist(theta_last),
            efold_reached=len(reached), efold_step=dist(reached) if reached else None)
    return dict(columns=columns(rows, skip=('orientation', 'coulomb_share')), summary=summary, series=series)


def columns(rows, skip=()):
    """Rows of flat or one-level records as columns: one list per field, in the order of the rows."""
    out = {}
    for key in rows[0]:
        if key in skip:
            continue
        first = rows[0][key]
        if isinstance(first, dict):
            for sub in first:
                out['%s_%s' % (key, sub)] = [r[key][sub] for r in rows]
        elif isinstance(first, (list, tuple)):
            for i in range(len(first)):
                out['%s_%d' % (key, i)] = [r[key][i] for r in rows]
        else:
            out[key] = [r[key] for r in rows]
    return out


def kappa_rule(lv):
    """The rule that names the action unit, on the principal pair of a level: the multiple of 9 nearest to the
    geometric centre of the readable window, V(n) >= 0.8 at every step n <= D and Theta(D) >= 1 rad."""
    D = lv.pairs[0]['tips'][0]
    gmax, glast = float(lv.Gk[1: D + 1, 0].max()), float(lv.Gk[D, 0])
    low_all = gmax / np.log(1.0 / V_FLOOR)            # V(n) >= 0.8 at every step n <= D
    low_last = glast / np.log(1.0 / V_FLOOR)          # V(D) >= 0.8
    high = float(lv.theta_k[D, 0]) / PHASE_FLOOR      # Theta(D) >= 1 rad
    centre = float(np.sqrt(low_all * high))
    return dict(value=KAPPA_UNIT * max(1, int(np.floor(centre / KAPPA_UNIT + 0.5))), D=int(D), window_low_every_step=low_all,
                window_low_last_step=low_last, window_high=high, geometric_centre=centre)


def declare_kappa(lv4):
    """The declared action unit kappa = 18 against the two conditions on the principal pair of Level 4."""
    rule = kappa_rule(lv4)
    D, low_all, low_last, high, centre = (rule[key] for key in ('D', 'window_low_every_step', 'window_low_last_step',
                                                                 'window_high', 'geometric_centre'))
    kappa = KAPPA_DECLARED
    if not low_all <= kappa <= high:
        raise ValueError('The declared action unit lies outside the readable window.')
    # the same pair beside every other strict pair of the level, born on the same vacuum and unread
    chi = lv4.cross_phase()[: D + 1, 0, :]

    def beside_all(kp):
        VF = np.exp(-lv4.Gk[1: D + 1, 0] / kp) * np.abs(np.cos(chi[1:] / (2.0 * kp)).prod(axis=1))
        return float(VF.min()), float((lv4.theta_k[D, 0] + chi[D].sum() / 2.0) / kp)

    multiples = [m * KAPPA_UNIT for m in range(1, int(high // KAPPA_UNIT) + 1)]
    least = next((kp for kp in multiples if beside_all(kp)[0] >= V_FLOOR), None)
    return dict(kappa=kappa, coupling=md.LINK ** 2 / kappa, window_low_every_step=low_all, window_low_last_step=low_last,
                window_high=high, geometric_centre=centre, rule='multiple of 9 nearest to the geometric centre of the window',
                rule_value=rule['value'],
                conditions=dict(V_floor=V_FLOOR, phase_floor_rad=PHASE_FLOOR, pair='Level 4 principal pair, reading owner end 0', D=D),
                unit_also_admissible=bool(low_all <= KAPPA_UNIT <= high),
                all_pairs_born=dict(V_min_declared=beside_all(kappa)[0], V_min_unit=beside_all(KAPPA_UNIT)[0],
                                    theta_last_declared=beside_all(kappa)[1], least_multiple_of_9_at_floor=least))


def principal(lv, kappas):
    """Clock law, triggers, linearity of the phase in the record count, modular parameter and Gram readout of the
    first strict birth."""
    f, p, k = lv.field, lv.pairs[0], 0
    D = p['tips'][0]
    jr = ch.journal(lv.chart, p['owners'][0])
    origins = jr['origins']
    n_origin = origins - 1                                  # steps under the origin trigger at version v
    Gk, Pk = lv.Gk[: D + 1, k], lv.Pk[: D + 1, k]
    dG2 = float(lv.dG2[k])
    d = lv.D[:, k]
    big = np.unique(np.concatenate([n_origin, np.arange(D + 1)]))
    Gb, Pb = f.series(lv.g[:, k], big)
    look = {int(n): i for i, n in enumerate(big)}
    logabs, arg = f.gram(d, D, dG2=dG2)
    seen, _ = f.classical(d, D, watch=[p['seam']])
    local = f.h / 2.0 * np.cumsum(p['displacement'] * seen[:, 0])
    out = dict(index=p['index'], reading_owner=p['owners'][0], peer=p['owners'][1], slot=p['slots'][0], rank=p['rank'],
               orientation=p['orientation'], double_owner=p['double_owner'], bridge=bool(lv.chart.bridge[p['seam']]),
               displacement_thirds=p['displacement'], D=D, shells=jr['shells'], origins=origins,
               coulomb_norm2=dG2, radiative_norm2=float(lv.dC2[k]), phase_rate=dG2 / 2.0,
               gamma_kappa=Gk, phi_kappa=Pk, gamma_kappa_long_run_mean=float(lv.g[:, k].sum()),
               seam_reading_history=seen[:, 0] * np.sign(p['displacement']),
               checks=dict(gram_logabs=float(np.abs(logabs + Gk[1:]).max()), gram_arg=float(np.abs(arg + Pk[1:]).max()),
                           local_phase=float(np.abs(local - lv.theta_k[1: D + 1, k]).max())),
               kappas={})
    marks = [1, 2, 3, D]
    half = D // 2
    schedules = (('record', np.arange(D + 1)), ('parked', np.zeros(D + 1, dtype=np.int64)), ('origin', n_origin))
    for kp in kappas:
        th_G = f.h * dG2 / (2.0 * kp)

        def at(n):
            i = look[int(n)]
            V, th = float(np.exp(-Gb[i] / kp)), float(n * th_G + Pb[i] / kp)
            return dict(n=int(n), V=V, theta=th, p=float(md.hit(V, th)), p_quadrature=float(md.hit(V, th, np.pi / 2.0)),
                        u=th / md.LOG3)

        table = [dict(v=v, **{name: at(steps[v]) for name, steps in schedules}) for v in marks]
        # linearity of the phase in the record count: Theta(v) = v theta_G + Phi_r(v) with |Phi_r| <= sum_j g_j / kappa.
        # A line through the phases of the records 1 .. D/2, read at D, misses Theta(D) by a functional of Phi_r.
        linearity = {}
        vs = np.arange(1, half + 1)
        for name, steps in schedules:
            # the tick of the line: one step of the field, counted by the owner as one committed record (record
            # trigger) or as one received origin (origin trigger). The parked trigger takes no step.
            theta = np.array([at(steps[v])['theta'] for v in vs])
            vis = np.array([at(steps[v])['V'] for v in vs])
            exact = at(steps[D])
            if steps[D] == 0:
                fit = dict(slope=0.0, intercept=0.0, rms=0.0)
                th_line = 0.0
            else:
                fit = md.line_fit(steps[vs], theta)
                th_line = md.line_value(fit, float(steps[D]))[0]
            V_line = float(vis[len(vis) // 2:].mean())
            pp, pq = float(md.hit(V_line, th_line)), float(md.hit(V_line, th_line, np.pi / 2.0))
            linearity[name] = dict(fit_versions=[1, half], steps_at_last=int(steps[D]), phase_per_tick=fit['slope'],
                                   intercept=fit['intercept'], fit_rms=fit['rms'],
                                   coulomb_phase_per_step=th_G, theta_line=th_line,
                                   theta_exact=exact['theta'], theta_difference=th_line - exact['theta'],
                                   V_line=V_line, V_exact=exact['V'],
                                   p_line=pp, p_exact=exact['p'], p_difference=pp - exact['p'],
                                   p_quadrature_line=pq, p_quadrature_exact=exact['p_quadrature'],
                                   p_quadrature_difference=pq - exact['p_quadrature'])
        gram_rows, worst = [], 0.0
        for n in sorted({1, 2, 3, half, D}):
            a = at(n)
            K = np.exp(-Gk[n] / kp - 1j * Pk[n] / kp)
            Kq = md.overlap_from_quadratures(a['p'], a['p_quadrature'], n, th_G)
            Kg = np.exp(logabs[n - 1] / kp + 1j * arg[n - 1] / kp)
            worst = max(worst, abs(K - Kq), abs(K - Kg))
            gram_rows.append(dict(n=n, abs_K=float(abs(K)), arg_K=float(np.angle(K)), p=a['p'], p_quadrature=a['p_quadrature']))
        Vs = np.exp(-Gk[1:] / kp)
        out['kappas'][repr(float(kp))] = dict(
            kappa=kp, coupling=md.LINK ** 2 / kp, theta_G_per_step=th_G, modular_rate_per_step=th_G / md.LOG3,
            first_step_phase=f.h * md.LINK ** 2 / (2.0 * kp), V_min=float(Vs.min()), V_last=float(Vs[-1]),
            theta_last=float(lv.theta_k[D, k] / kp), efold_step=first_at_least(Gk[1:], kp),
            readable=bool(Vs.min() >= V_FLOOR and th_G < np.pi), triggers=table, linearity=linearity,
            phase_remainder_bound=float(lv.g[:, k].sum()) / kp, phase_remainder_abs_max=float(np.abs(Pk).max()) / kp,
            gram=gram_rows, gram_readout_deviation=float(worst))
    return out


def crowd(lv, kappas):
    """Every strict pair of the level born on the same vacuum, the other pairs left unread.

    Word pattern b of the other pairs adds the phase sum_B b_B chi_AB(n) to pair A. The phase reader of A hits
    with p = (1 + V_A F_A cos(Theta_A + delta_A))/2, F_A = prod_B cos(chi_AB/2), delta_A = sum_B chi_AB/2.
    A reader that also holds the words of the other pairs reads the phase of its pattern at the full V_A."""
    f, k = lv.field, len(lv.pairs)
    h, idx, tips = f.h, np.arange(k), lv.tips
    chi = lv.cross_phase()                                          # (nmax + 1, k, k), kappa-free
    total = chi.sum(axis=2)                                         # sum_B chi_AB(n) kappa
    J = lv.sh['DG'].T @ lv.sh['DG']
    Jsum = J.sum(axis=1) - np.diag(J)                               # sum_B <d_G^A, d_G^B>
    halves = tips // 2
    late = (total[tips, idx] - total[halves, idx]) / ((tips - halves) * h)
    strong = np.abs(Jsum) >= STRONG_COUPLING
    D = int(tips[0])
    half = D // 2
    out = dict(pairs=k, self_phase_check=lv.cross_self_check, coulomb_sum=dist(Jsum),
               late_rate_over_coulomb=dict(threshold=STRONG_COUPLING, **dist(late[strong] / Jsum[strong])),
               principal=dict(D=D, coulomb_sum=float(Jsum[0]), cross_phase_kappa_sum=total[: D + 1, 0],
                              pairs_inside_cone_at_last=int((chi[D, 0] != 0.0).sum()),
                              late_rate_over_coulomb=float(late[0] / Jsum[0]) if Jsum[0] != 0.0 else None),
               kappas={})
    for kp in kappas:
        F = np.cos(chi / (2.0 * kp)).prod(axis=2)                   # (n, A)
        delta = total / (2.0 * kp)
        V = np.exp(-lv.Gk / kp)
        theta = lv.theta_k / kp
        VF = V * np.abs(F)
        vmin = np.array([VF[1: tips[a] + 1, a].min() for a in range(k)])
        rows = []
        for n in sorted({1, 2, 3, half, D}):
            th, w = float(theta[n, 0] + delta[n, 0]), float(V[n, 0] * F[n, 0])
            rows.append(dict(n=n, V_alone=float(V[n, 0]), theta_alone=float(theta[n, 0]), factor=float(F[n, 0]),
                             phase_shift=float(delta[n, 0]), p=0.5 * (1.0 + w * np.cos(th)), p_quadrature=0.5 * (1.0 + w * np.sin(th)),
                             p_alone=float(md.hit(V[n, 0], theta[n, 0]))))
        vs = np.arange(1, half + 1)
        fit = md.line_fit(vs, theta[vs, 0] + delta[vs, 0])
        th_line = md.line_value(fit, float(D))[0]
        w_line = float(VF[vs[len(vs) // 2:], 0].mean())
        th_exact, w_exact = float(theta[D, 0] + delta[D, 0]), float(V[D, 0] * F[D, 0])
        pp, pe = 0.5 * (1.0 + w_line * np.cos(th_line)), 0.5 * (1.0 + w_exact * np.cos(th_exact))
        linearity = dict(fit_versions=[1, half], phase_per_tick=fit['slope'], intercept=fit['intercept'], fit_rms=fit['rms'],
                         theta_line=th_line, theta_exact=th_exact, theta_difference=th_line - th_exact, V_line=w_line,
                         V_exact=abs(w_exact), p_line=pp, p_exact=pe, p_difference=pp - pe)
        out['kappas'][repr(float(kp))] = dict(
            kappa=kp, factor_last=dist(F[tips, idx]), phase_shift_last=dist(delta[tips, idx]), V_last=dist(VF[tips, idx]),
            V_min=dist(vmin), pairs_at_or_above_floor=int((vmin >= V_FLOOR).sum()),
            principal=dict(rows=rows, V_min=float(vmin[0]), linearity_record=linearity))
    return out


# ---- two pairs -------------------------------------------------------------------------------------------------
def coulomb_law(f, sample=300, min_angle=0.1, groups=10):
    """Green function of the Coulomb operator between owners against the sky angle:
    G(gamma) = -(g/4pi) log(1 - cos gamma) + c0, the law of a closed surface with its neutralizing term. Fitted on
    the light sky (directions from the three lowest modes of the step) and on the Coulomb sky (directions from the
    three lowest modes of the Coulomb operator); the jackknife describes the scatter over groups of owners. g, c0 and
    g/c^2 are diagnostics of the computation."""
    c = f.chart
    sky = f.sky()
    own = c.owners[:: max(1, c.V // sample)]
    idx = c.owner_index[own]
    Gm = f.green_columns(idx)[idx]
    c2 = sky['speed2_area_units']
    spread = lambda v: float(np.sqrt((groups - 1) / groups * ((v - v.mean()) ** 2).sum()))

    def law(dirs):
        cosg = np.clip(dirs @ dirs.T, -1.0, 1.0)
        iu = np.triu_indices(len(own), 1)
        keep = np.arccos(cosg[iu]) > min_angle
        x = -np.log(1.0 - cosg[iu][keep]) / (4.0 * np.pi)
        y = Gm[iu][keep]
        fit = md.line_fit(x, y)
        a, b = iu[0][keep], iu[1][keep]
        jack = []
        for gidx in range(groups):                   # leave out every pair that touches one group of owners
            m = (a % groups != gidx) & (b % groups != gidx)
            jack.append(md.line_fit(x[m], y[m]))
        gs = np.array([j['slope'] for j in jack])
        cs = np.array([j['intercept'] for j in jack])
        return dict(owner_pairs=int(keep.sum()), g=fit['slope'], g_jackknife_se=spread(gs), c0=fit['intercept'],
                    c0_jackknife_se=spread(cs), rms_residual=fit['rms'],
                    c0_predicted=fit['slope'] * (np.log(2.0) - 1.0) / (4.0 * np.pi),
                    g_over_light_speed2=fit['slope'] / c2, g_over_light_speed2_se=spread(gs) / c2)

    light = law(f.owner_directions(own, sky['faces']))
    out = dict(owners=int(len(own)), min_angle=min_angle, light_speed2=c2, **light)
    out['coulomb_sky'] = law(f.coulomb_sky()[0][idx])
    return out


def dipole_prediction(q, dirs, g):
    """Continuum coupling of two pairs from the directions of their four owners:
    9 [G(D,D') - G(D,V') - G(V,D') + G(V,V')] with G = -(g/4pi) log(1 - cos gamma)."""
    k = len(q)
    out = np.zeros((k, k))
    for i in range(2):
        for j in range(2):
            cosg = np.clip(dirs[:, i] @ dirs[:, j].T, -1.0, 1.0)
            out += np.outer(q[:, i], q[:, j]) * (-(g / (4.0 * np.pi)) * np.log(np.maximum(1.0 - cosg, 1e-300)))
    return out


def agreement(J, Jp, r, good, edges):
    rows = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = good & (r >= lo) & (r <= hi)
        if m.sum() < 3:
            continue
        rms = float(np.sqrt((J[m] ** 2).mean()))
        rows.append(dict(chord_low=lo, chord_high=hi, pairs=int(m.sum()), rms_exact=rms,
                         rms_predicted=float(np.sqrt((Jp[m] ** 2).mean())),
                         correlation=float(np.corrcoef(J[m], Jp[m])[0, 1]),
                         relative_rms_deviation=float(np.sqrt(((J[m] - Jp[m]) ** 2).mean()) / rms),
                         sign_agreement=float((np.sign(J[m]) == np.sign(Jp[m])).mean())))
    return rows


def geometry(f, own):
    """Light-sky geometry of pairs: owner directions, angle between pair centres, chord in units of the square
    root of the hexagon area, light travel time in steps."""
    sky = f.sky()
    dirs = f.owner_directions(own, sky['faces'])
    centre = dirs.sum(axis=1)
    centre /= np.linalg.norm(centre, axis=1)[:, None]
    ang = np.arccos(np.clip(centre @ centre.T, -1.0, 1.0))
    radius = float(np.sqrt(f.A.sum() / (4.0 * np.pi)))
    return sky, dirs, ang, 2.0 * np.sin(ang / 2.0) * radius, ang * sky['radius_steps'], radius


def arrivals(Sab, window):
    """Sab[m, i] = <d_A, E_m^B> of pair of pairs i, m = 0, 1, ... The cross phase after n steps holds the terms
    m < n. Returns, as counts n = m + 1 of field steps (-1 for none): the first term at FRONT_FRACTION of the
    largest term inside the window and the first local maximum at CREST_FRACTION of it; and the largest term
    inside the window. The first nonzero term is decided in exact arithmetic (model.first_cross_terms)."""
    sig = np.abs(Sab)
    win = sig[:window]
    largest = win.max(axis=0)
    ok = largest > 0

    def first_true(mask, offset):
        return np.where(mask.any(axis=0), mask.argmax(axis=0) + offset, -1)

    front = first_true(ok[None, :] & (win >= FRONT_FRACTION * largest[None, :]), 1)
    inner = ok[None, :] & (win[1:-1] >= win[:-2]) & (win[1:-1] > win[2:]) & (win[1:-1] >= CREST_FRACTION * largest[None, :])
    crest = first_true(inner, 2)
    return front, crest, largest


def arrival_summary(first, front, crest, light, window):
    """First term, front and first crest against the light travel time for the timed pairs of pairs."""
    timed = (first >= 0) & (light >= LIGHT_FLOOR) & (light <= 0.8 * window)
    out = dict(window_steps=int(window), light_steps_low=LIGHT_FLOOR, light_steps_high=0.8 * window,
               front_fraction=FRONT_FRACTION, crest_fraction=CREST_FRACTION, timed_pairs=int(timed.sum()))
    for name, arr in (('first', first), ('front', front), ('crest', crest)):
        m = timed & (arr >= 0)
        out[name] = dict(over_light=dist(arr[m] / light[m]), fit=fit_block(light[m], arr[m]))
    return out


def pair_hops(c, own, A_, B_):
    """Least number of enrolled gateways between an owner of pair A and an owner of pair B. An owner of A holds
    the origin of an owner of B from its record of that number on."""
    uniq = np.unique(own)
    hop = ch.owner_hops(c, uniq)
    row = np.searchsorted(uniq, own)
    col = c.owner_index[own]
    return np.minimum.reduce([hop[row[A_, i], col[B_, j]] for i in (0, 1) for j in (0, 1)])


def journal_block(first, front, crest, hops, light, ring):
    """Arrival of the cross phase against the journal horizon under the schedule of one field step per committed
    record: after n records an owner holds the origins within n gateways."""
    m = first >= 0
    out = dict(pairs=int(m.sum()), hops=dist(hops[m]), light_steps_per_hop=fit_block(hops[m], light[m]),
               rings_per_hop=fit_block(hops[m], ring[m]))
    for name, arr in (('first', first), ('front', front), ('crest', crest)):
        mm = m & (arr >= 0)
        out[name] = dict(minus_hops=dist(arr[mm] - hops[mm]), before_hops=float((arr[mm] < hops[mm]).mean()),
                         steps_per_hop=fit_block(hops[mm], arr[mm]))
    return out


def two_pair(lv, kappa, arrays=None, closest=None):
    """Every pair of strict pairs of the level: Coulomb coupling, cross phase, cross dephasing, connected
    correlation of the two phase readers, exact signal cone, front and first crest against the light travel time."""
    f, c, k = lv.field, lv.chart, len(lv.pairs)
    h = f.h
    own = np.array([p['owners'] for p in lv.pairs])
    sky, ldirs, ang, chord, light, radius = geometry(f, own)
    Rc = sky['radius_steps']
    window = int(np.ceil(WINDOW_RADII * Rc))
    steps = max(lv.nmax, window)
    J = lv.sh['DG'].T @ lv.sh['DG']
    J_modes = lv.D.T @ lv.D - (lv.c / f.w[:, None]).T @ lv.c
    # plain classical step from every kick: readings at every pair seam
    seen, _ = f.classical(lv.D, steps, watch=lv.seams)            # seen[m, A, B] = E_m^B at the seam of A
    S = seen * lv.disp[None, :, None]                             # <d_A, E_m^B>, m = 0..steps-1
    chi_k = np.concatenate([np.zeros((1, k, k)), h * np.cumsum(S, axis=0)])     # chi(n) kappa, n = 0..steps
    symmetry = float(np.abs(chi_k - chi_k.transpose(0, 2, 1)).max())
    iu = np.triu_indices(k, 1)
    A_, B_ = iu
    npp = len(A_)
    Sab = S[:, A_, B_]
    first, first_value, before_value = md.first_cross_terms(c, lv.seams, lv.disp, A_, B_, steps)
    front, crest, largest = arrivals(Sab, window)
    ring = np.array([ch.seam_rings(c, s)[lv.seams] for s in lv.seams])[A_, B_]
    hops = pair_hops(c, own, A_, B_)
    reached = first >= 0
    conn = np.flatnonzero(reached)
    cone_ok = bool(np.all(first[conn] >= ring[conn] + 2) and np.all(ring[conn] >= 0))
    bridge_pair = c.bridge[lv.seams[A_]] | c.bridge[lv.seams[B_]]
    Jv = J[A_, B_]
    lsel, r = light[A_, B_], chord[A_, B_]
    cw = lv.c / np.sqrt(2.0 * f.w * f.Om)[:, None]

    def mode_sums(n):
        """Gamma_AB(n) kappa and Phi_AB(n) kappa for every pair of pairs."""
        return (cw * (1.0 - np.cos(n * f.phi))[:, None]).T @ cw, (cw * np.sin(n * f.phi)[:, None]).T @ cw

    # the reading steps of each pair of pairs
    Dab = np.minimum(lv.tips[A_], lv.tips[B_])
    n_half, n_last = Dab // 2, Dab
    Gab, Pab_dev = {}, 0.0
    for n in np.unique(np.concatenate([n_half, n_last])):
        Gab[int(n)], Pm = mode_sums(n)
        Pab_dev = max(Pab_dev, float(np.abs(n * h * J + 2.0 * Pm - chi_k[n])[iu].max()))
    cols = {}
    for tag, nn in (('half', n_half), ('last', n_last)):
        chi = chi_k[nn, A_, B_]
        gab = np.array([Gab[int(n)][a, b] for n, a, b in zip(nn, A_, B_)])
        thA, thB = lv.theta_k[nn, A_] / kappa, lv.theta_k[nn, B_] / kappa
        GA, GB = lv.Gk[nn, A_] / kappa, lv.Gk[nn, B_] / kappa
        C, pA, pB, pAB = md.connected_closed(thA, thB, chi / kappa, GA, GB, gab / kappa)
        C_phase = md.connected_closed(thA, thB, chi / kappa, GA, GB, 0.0 * gab)[0]
        C_vac = md.connected_closed(thA, thB, 0.0 * chi, GA, GB, gab / kappa)[0]
        cols[tag] = dict(n=nn, chi_kappa=chi, coulomb_kappa=nn * h * Jv, radiative_kappa=chi - nn * h * Jv,
                         gamma_ab_kappa=gab, C=C, C_cross_phase_only=C_phase, C_vacuum_only=C_vac,
                         pA=pA, pB=pB, pAB=pAB,
                         shift_A_given_B=0.5 * np.exp(-GA) * (np.cos(thA + chi / kappa) - np.cos(thA)),
                         shift_B_given_A=0.5 * np.exp(-GB) * (np.cos(thB + chi / kappa) - np.cos(thB)),
                         marginal_A_alone=0.5 * (1.0 + np.exp(-GA) * np.cos(thA)),
                         marginal_B_alone=0.5 * (1.0 + np.exp(-GB) * np.cos(thB)))
    # the last step before the exact cone of each connected pair of pairs
    nb = first[conn] - 1
    exact_before = max(abs(h * float(before_value[i])) for i in conn)        # chi_AB(nb) kappa, exact arithmetic
    float_before = float(np.abs(chi_k[nb, A_[conn], B_[conn]]).max())        # the same reading from the float step
    if exact_before != 0.0 or float_before > 1e-12:
        raise ValueError('A cross phase differs from zero before its first term.')
    gab_b, pab_b = np.zeros(len(conn)), np.zeros(len(conn))
    for n in np.unique(nb):
        Gm, Pm = mode_sums(n)
        m = nb == n
        gab_b[m], pab_b[m] = Gm[A_[conn][m], B_[conn][m]], Pm[A_[conn][m], B_[conn][m]]
    coulomb_b = nb * h * Jv[conn]
    thA, thB = lv.theta_k[nb, A_[conn]] / kappa, lv.theta_k[nb, B_[conn]] / kappa
    GA, GB = lv.Gk[nb, A_[conn]] / kappa, lv.Gk[nb, B_[conn]] / kappa
    C_b, pA_b, pB_b, _ = md.connected_closed(thA, thB, 0.0 * nb, GA, GB, gab_b / kappa)
    alone = np.maximum(np.abs(pA_b - 0.5 * (1.0 + np.exp(-GA) * np.cos(thA))), np.abs(pB_b - 0.5 * (1.0 + np.exp(-GB) * np.cos(thB))))
    first_term = np.array([abs(float(first_value[i])) for i in conn])
    before = dict(pairs=int(len(conn)), step=dist(nb), cross_phase_abs_max=exact_before, cross_phase_float_abs_max=float_before,
                  coulomb_term_kappa_abs=dist(np.abs(coulomb_b)), radiative_term_kappa_abs=dist(np.abs(2.0 * pab_b)),
                  cancellation_residual_abs_max=float(np.abs(coulomb_b + 2.0 * pab_b).max()),
                  cross_dephasing_kappa_abs=dist(np.abs(gab_b)), connected_abs=dist(np.abs(C_b)),
                  marginal_shift_abs_max=float(alone.max()),
                  first_term_over_largest=dist(first_term / largest[conn]))
    # selection of the tabulated pairs of pairs
    order = np.argsort(ang[A_, B_], kind='stable')
    chosen = order if closest is None else order[:closest]
    listed = order[:CLOSEST]
    good = ~bridge_pair
    # Coulomb law, dipole form and continuum predictions
    q = np.stack([lv.disp, -lv.disp], axis=1)
    g = sky['speed2_area_units']
    Jp_light = dipole_prediction(q, ldirs, g)[A_, B_]
    cdirs, clam, cres = f.coulomb_sky()
    Jp_coulomb = dipole_prediction(q, cdirs[c.owner_index[own]], g)[A_, B_]
    edges = np.quantile(r[good], np.linspace(0.0, 1.0, 6))
    power = md.line_fit(np.log(r[good]), np.log(np.abs(Jv[good])))
    far = good & (r >= edges[1])
    power_far = md.line_fit(np.log(r[far]), np.log(np.abs(Jv[far])))
    by_distance = []
    dedges = np.quantile(r[good], np.linspace(0.0, 1.0, 11))
    for lo, hi in zip(dedges[:-1], dedges[1:]):
        m = good & (r >= lo) & (r <= hi)
        rms = float(np.sqrt((Jv[m] ** 2).mean()))
        by_distance.append(dict(chord_low=lo, chord_high=hi, chord_median=float(np.median(r[m])), pairs=int(m.sum()),
                                light_steps_median=float(np.median(lsel[m])), coulomb_rms=rms,
                                coulomb_abs_median=float(np.median(np.abs(Jv[m]))),
                                coulomb_rms_times_chord2=rms * float(np.median(r[m])) ** 2))
    bins = []
    insel = np.zeros(npp, dtype=bool)
    insel[chosen] = True
    qedges = np.quantile(lsel[chosen], np.linspace(0.0, 1.0, 11))
    for lo, hi in zip(qedges[:-1], qedges[1:]):
        m = insel & (lsel >= lo) & (lsel <= hi)
        if not m.any():
            continue
        mr = m & reached
        entry = dict(light_steps_low=lo, light_steps_high=hi, pairs=int(m.sum()), connected_pairs=int(mr.sum()),
                     chord_median=float(np.median(r[m])), coulomb_rms=float(np.sqrt((Jv[m] ** 2).mean())),
                     first_step_median=float(np.median(first[mr])) if mr.any() else None,
                     front_step_median=float(np.median(front[mr & (front >= 0)])) if (mr & (front >= 0)).any() else None,
                     crest_step_median=float(np.median(crest[mr & (crest >= 0)])) if (mr & (crest >= 0)).any() else None)
        for tag in ('half', 'last'):
            cc = cols[tag]
            entry[tag] = dict(connected_abs_median=float(np.median(np.abs(cc['C'][m]))), connected_abs_max=float(np.abs(cc['C'][m]).max()),
                              cross_phase_abs_median=float(np.median(np.abs(cc['chi_kappa'][m])) / kappa),
                              cross_dephasing_abs_median=float(np.median(np.abs(cc['gamma_ab_kappa'][m])) / kappa),
                              shift_abs_median=float(np.median(np.abs(cc['shift_A_given_B'][m]))))
        bins.append(entry)
    # late rate of the cross phase against the Coulomb rate, strongly coupled pairs of pairs
    strong = good & (np.abs(Jv) >= STRONG_COUPLING)
    late_rate = (cols['last']['chi_kappa'] - cols['half']['chi_kappa']) / (h * (n_last - n_half))
    causality = dict(
        pairs_of_pairs=int(npp), never_connected=int((~reached).sum()), bridge_pairs_of_pairs=int(bridge_pair.sum()),
        never_connected_all_bridge=bool(np.all(bridge_pair[~reached]) and np.all(reached[~bridge_pair])),
        cone_respected=cone_ok, first_equals_ring_plus_2=float((first[conn] == ring[conn] + 2).mean()),
        first_minus_ring=dist(first[conn] - ring[conn]), ring=dist(ring[conn]),
        cross_phase_symmetry=symmetry, cross_phase_modes_against_step=Pab_dev,
        coulomb_routes=float(np.abs(J - J_modes).max()),
        before_cone=before, arrival=arrival_summary(first, front, crest, lsel, window),
        journal=journal_block(first, front, crest, hops, lsel, ring),
        largest_term_over_coulomb=dist(largest[conn] / np.abs(Jv[conn])),
        late_rate_over_coulomb=dict(threshold=STRONG_COUPLING, **dist(late_rate[strong] / Jv[strong])))

    def largest_abs(key):
        """Largest abs value of a column over the pairs of pairs that hold a bridge pair, at D/2 and at D."""
        return max((float(np.abs(cols[tag][key][bridge_pair]).max()) for tag in cols if bridge_pair.any()), default=0.0)

    def column(values, scale=1.0):
        return [None if v < 0 else int(v) for v in values] if values.dtype.kind == 'i' else values * scale

    rows = dict(A=A_[listed], B=B_[listed], light_steps=lsel[listed], chord=r[listed], hops=hops[listed],
                ring=column(ring[listed]), first_step=column(first[listed]), front_step=column(front[listed]),
                crest_step=column(crest[listed]), coulomb=Jv[listed], D=Dab[listed])
    for tag in ('half', 'last'):
        cc = cols[tag]
        rows[tag] = dict(cross_phase_kappa=cc['chi_kappa'][listed], cross_dephasing_kappa=cc['gamma_ab_kappa'][listed],
                         C=cc['C'][listed], shift_A_given_B=cc['shift_A_given_B'][listed])
    out = dict(kappa=kappa, pairs=k, pairs_of_pairs=int(npp), tabulated=int(len(chosen)),
               selection='every pair of strict pairs' if closest is None else '%d closest pairs of strict pairs by light-sky angle' % closest,
               light=dict(radius_steps=Rc, speed2_area_units=g, geometric_radius=radius, triplet_spread=sky['triplet_spread'],
                          antipode_steps=np.pi * Rc),
               coulomb_law=coulomb_law(f),
               dipole=dict(power_law=dict(exponent=power['slope'], exponent_se=power['slope_se'], log_prefactor=power['intercept'],
                                          log_rms=power['rms'], pairs=power['points']),
                           power_law_beyond_first_fifth=dict(exponent=power_far['slope'], exponent_se=power_far['slope_se'],
                                                             log_prefactor=power_far['intercept'], pairs=power_far['points']),
                           by_distance=by_distance,
                           light_sky_owners=agreement(Jv, Jp_light, r, good, edges),
                           coulomb_sky_owners=agreement(Jv, Jp_coulomb, r, good, edges),
                           coulomb_sky=dict(eigenvalues=clam, residual=cres)),
               bridge_control=dict(pairs_of_pairs=int(bridge_pair.sum()),
                                   cross_phase_kappa_abs_max=largest_abs('chi_kappa'), cross_dephasing_kappa_abs_max=largest_abs('gamma_ab_kappa'),
                                   connected_abs_max=largest_abs('C'), shift_abs_max=largest_abs('shift_A_given_B')),
               connected=dict(half=dist(np.abs(cols['half']['C'][chosen])), last=dist(np.abs(cols['last']['C'][chosen]))),
               connected_cross_phase_only=dict(half=dist(np.abs(cols['half']['C_cross_phase_only'][chosen])),
                                               last=dist(np.abs(cols['last']['C_cross_phase_only'][chosen]))),
               connected_vacuum_only=dict(half=dist(np.abs(cols['half']['C_vacuum_only'][chosen])),
                                          last=dist(np.abs(cols['last']['C_vacuum_only'][chosen]))),
               conditional_shift=dict(half=dist(np.abs(cols['half']['shift_A_given_B'][chosen])),
                                      last=dist(np.abs(cols['last']['shift_A_given_B'][chosen]))),
               cross_phase=dict(half=dist(np.abs(cols['half']['chi_kappa'][chosen]) / kappa),
                                last=dist(np.abs(cols['last']['chi_kappa'][chosen]) / kappa)),
               cross_dephasing=dict(half=dist(np.abs(cols['half']['gamma_ab_kappa'][chosen]) / kappa),
                                    last=dist(np.abs(cols['last']['gamma_ab_kappa'][chosen]) / kappa)),
               coulomb_abs=dist(np.abs(Jv[chosen])),
               bins=bins, causality=causality, closest_rows=rows)
    if arrays:
        os.makedirs(arrays, exist_ok=True)
        np.savez_compressed(os.path.join(arrays, 'pair_pairs_L%d.npz' % lv.level), A=A_, B=B_, angle=ang[A_, B_], light_steps=lsel,
                            chord=r, ring=ring, hops=hops, first=first, front=front, crest=crest, largest_term=largest,
                            coulomb=Jv, D=Dab,
                            chosen=chosen, **{'%s_%s' % (tag, key): val for tag in cols for key, val in cols[tag].items()})
    return out


def control_full_screen(level, data):
    """Control of the readers of distance and arrival: the same gateways on the fully enrolled screen."""
    wiring = ch.load_wiring(level, data)
    reg = ch.build_chart(wiring)
    pairs = ch.strict_pairs(wiring, reg)
    c = ch.build_chart(wiring, full=True)
    f = md.Field(c)
    k = len(pairs)
    seams = np.array([c.seam_of[(p['owners'][0], p['slots'][0])][0] for p in pairs])
    disp = np.array([p['displacement'] for p in pairs], dtype=float)
    D = np.zeros((c.S, k))
    D[seams, np.arange(k)] = disp
    sh = f.shares(D)
    J = sh['DG'].T @ sh['DG']
    own = np.array([p['owners'] for p in pairs])
    sky, dirs, ang, chord, light, radius = geometry(f, own)
    window = int(np.ceil(WINDOW_RADII * sky['radius_steps']))
    iu = np.triu_indices(k, 1)
    A_, B_ = iu
    seen, _ = f.classical(D, window, watch=seams)
    Sab = (seen * disp[None, :, None])[:, A_, B_]
    first = md.first_cross_terms(c, seams, disp, A_, B_, window)[0]
    front, crest, largest = arrivals(Sab, window)
    ring = np.array([ch.seam_rings(c, s)[seams] for s in seams])[A_, B_]
    reached = first >= 0
    hops = pair_hops(c, own, A_, B_)
    r = chord[iu]
    Jp = dipole_prediction(np.stack([disp, -disp], axis=1), dirs, sky['speed2_area_units'])[iu]
    good = np.ones(len(r), dtype=bool)
    power = md.line_fit(np.log(r), np.log(np.abs(J[iu])))
    return dict(level=level, chart=dict(c.checks, h2_w_max=float(f.h ** 2 * f.w[-1])),
                coulomb_share=dist(sh['dG2'] / md.LINK ** 2), light=dict(radius_steps=sky['radius_steps'],
                speed2_area_units=sky['speed2_area_units'], triplet_spread=sky['triplet_spread'], sqrt3=float(np.sqrt(3.0))),
                coulomb_law=coulomb_law(f), power_law=dict(exponent=power['slope'], exponent_se=power['slope_se'], pairs=power['points']),
                agreement=agreement(J[iu], Jp, r, good, np.quantile(r, np.linspace(0.0, 1.0, 6))),
                pairs_of_pairs=int(len(A_)), unconnected_in_window=int((~reached).sum()),
                cone_respected=bool(np.all(first[reached] >= ring[reached] + 2)),
                first_equals_ring_plus_2=float((first[reached] == ring[reached] + 2).mean()),
                arrival=arrival_summary(first, front, crest, light[iu], window),
                journal=journal_block(first, front, crest, hops, light[iu], ring))


# ---- assembly ----------------------------------------------------------------------------------------------------
STATEMENTS = dict(
    forced_by_the_law=[
        'The strict column writes the singlet of two code words: w0 leaves the link, w1 moves it by 3 thirds outward from the owner of the double.',
        'A strict birth writes its link on a seam of the field: one code word moves the electric reading of its seam by one charge unit and the other leaves it.',
        'The field step is a linear symplectic map of the face variables, so within one charge sector the unitary that implements it at action unit kappa is unique up to a phase.',
        'The kick sits on one seam. Every reading that it changes elsewhere arrives through the step, inside the exact cone of the step.',
    ],
    declared=[
        'The field step is the area-weighted step of the sphere field, equal to the registered step on elementary hexagons.',
        'The electric factor is the seam-local quadratic form of the complete seam reading (equivalently: no conditional phase before the cone connects two pairs). This fixes the relative phase of the two charge sectors that a pair superposes. The phase rate of a pair on a bridge seam is a convention.',
        'The action unit kappa = 18, a constant of the declaration. The rule that names it (the multiple of 9 nearest the geometric centre of the readable window of the principal pair of Level 4) gives 9 on the principal pair of Level 1.',
        'The vacuum of the step as the state of the field before the births, with zero seam readings before the births (E_bg = 0).',
        'One synchronous schedule: the settlement with every strict birth is complete before the first field step, the field takes one step per journal round, and every owner commits one record per field step (n = v). A joint reading of two owners is taken at equal record counts. The parked and per-origin triggers of the trigger table are alternatives to n = v.',
        'Every strict birth of a level acts on the same vacuum before the first step (pairs of pairs, and one pair beside all other pairs).',
        'Each pair is held without a booked exchange between its birth and its reading.',
        'The echo of the dressed birth as the phase reader, its quarter-turn companion as the quadrature reader, and the word reader (flux reader) of the phase-flux comparison.',
        'A reading p is the frequency of hits over N replays of the registered preparation under the declared schedule.',
    ],
    measured=[
        'Coulomb and radiative shares of every strict pair, phase rates, dephasing series, clock tables, the Gram readout, the couplings of pairs of pairs, the exact signal cone, the front and the first crest against the light travel time.',
    ],
    boundary=[
        'The strict pairs are static two-state sources whose coupling commutes with their words: the field dephases each pair and mediates a retarded conditional phase between two pairs, while the word populations stay fixed between birth and reading and nothing scatters. The model is exactly solvable.',
    ])


def build(data, levels=LEVELS, arrays=None, log=print, validation=True, pair_levels=(3, 4)):
    """Validation, declared action unit and the readings of the levels. `pair_levels` get the pair-pair block and
    the control on the fully enrolled screen."""
    started = time.time()
    out = dict(schema=SCHEMA)
    validation_seconds = 0.0
    if validation:
        log('validation ...')
        out['validation'] = rounded(va.run_all(data), 3)
        validation_seconds = time.time() - started
        log('validation passed in %.1f s' % validation_seconds)
    lv4 = Level(4, data)
    declared = declare_kappa(lv4)
    kappa = declared['kappa']
    kappas = (kappa, KAPPA_UNIT, KAPPA_STRONG)
    out.update(source=dict(seed=lv4.wiring['seed'], kernel='docs/LSS/engine/lss.wasm', kernel_sha256=kernel_sha256(),
                           preparation='Native replay of the registered seed: settlement, enrolled gateways and strict births. The strict column is read from the shipped kernel. The quantized field, its vacuum, the action unit and the readers are a declared construction on that replay. No archived detector acquisition.'),
               reading='Hit probabilities of the echo readers of strict pairs after n steps of the field, as closed forms validated by brute force. A reading p is the frequency of hits over N replays of the registered preparation under the declared schedule. n counts steps of the field and v the reading owner\'s own records. Under the declared synchronous schedule every owner commits one record per field step, so a common n is an equal record count of the owners by construction: a constant of the construction and no clock reading. A level-wide table is a census of the replay. No single observer holds it.',
               statements=STATEMENTS, h='1/3', link_thirds=md.LINK,
               kappa=dict(declared=declared, unit=KAPPA_UNIT, strong=KAPPA_STRONG,
                          couplings={repr(float(kp)): md.LINK ** 2 / kp for kp in kappas}),
               levels={}, run_seconds={})
    for level in levels:
        t0 = time.time()
        lv = lv4 if level == 4 else Level(level, data)
        entry = dict(chart=lv.chart_summary(), light=lv.field.sky(), census=census(lv, kappas), principal=principal(lv, kappas),
                     kappa_rule=kappa_rule(lv), all_pairs_born=crowd(lv, kappas))
        del entry['light']['faces']
        if level in pair_levels:
            entry['two_pair'] = two_pair(lv, kappa, arrays=arrays, closest=None if level == 3 else CLOSEST)
            entry['control_full_screen'] = control_full_screen(level, data)
        if arrays:
            os.makedirs(arrays, exist_ok=True)
            np.savez_compressed(os.path.join(arrays, 'series_L%d.npz' % level), gamma_kappa=lv.Gk, phi_kappa=lv.Pk,
                                theta_kappa=lv.theta_k, tips=lv.tips, coulomb_norm2=lv.dG2, radiative_norm2=lv.dC2)
        out['levels'][str(level)] = entry
        out['run_seconds'][str(level)] = time.time() - t0
        log('Level %d done in %.1f s' % (level, time.time() - t0))
    out['run_seconds']['validation'] = validation_seconds
    out['run_seconds']['total'] = time.time() - started
    return out


def write(result, path):
    timing = result.pop('run_seconds', None)
    with open(path, 'w') as handle:
        handle.write(dump(rounded(result)))
        handle.write('\n')
    return timing


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--data', required=True)
    ap.add_argument('--arrays')
    ap.add_argument('--levels', default='1,3,4')
    ap.add_argument('--out', default=os.path.join(HERE, 'results.json'))
    args = ap.parse_args()
    levels = tuple(int(x) for x in args.levels.split(','))
    result = build(args.data, levels, args.arrays)
    timing = write(result, args.out)
    print('wrote', args.out)
    print('run seconds', json.dumps(rounded(timing, 4)))


if __name__ == '__main__':
    main()
