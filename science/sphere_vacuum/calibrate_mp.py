#!/usr/bin/env python3
"""Calibration of the double-precision readers against 60-digit arithmetic (mpmath).

The 60-digit side starts from the integer stiffness C^T C and the rational face areas of the chart, takes the
vacuum factors from its own eigendecomposition and reads each cap in a second canonical basis: x_i = q_i - q_ref
and p_i = Phi_i for the faces i other than a reference face, with the fluxes conditioned on their sum. nu_j^2 are
the eigenvalues of L^T P L with X = L L^T. It shares with the double-precision side only the list of faces of the
cap and the values of the kick, both passed as exact binary numbers.

Output: per cap the modular energies of both sides mode by mode, and per probe the relative entropy of both sides
with the shares that the double-precision reader reports, for each candidate sine floor of FLOORS.
at_floor(result) reads the output at the floor in force (caps.RHO_FLOOR) and states the window in which they agree.

Usage: calibrate_mp.py --level 2|3 [--registered] [--cache DIR] [--out FILE] [--alphas 0.4,0.7,1.0]
The second centre takes a cap at every angle. The pentagon centre takes one cap, at the angle before the last.
A Level 3 run takes about one hour on one core (pure Python arithmetic). Every number is a diagnostic of the reader.
"""
import argparse
import json
import os
import pickle
import sys
import time

for _name in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'VECLIB_MAXIMUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ.setdefault(_name, '1')

import mpmath as mp
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import caps      # noqa: E402
import screen    # noqa: E402

DPS = 60
AGREE = 1e-6
FLOORS = caps.CANDIDATE_FLOORS   # candidate sine floors; one calibration serves each of them


def key(floor):
    return f'{floor:g}'


def exact(x):
    """A double as the exact binary number it stores."""
    return mp.mpf(float(x))


def mp_vacuum(chart, cache=None, log=print):
    """Frequencies and eigenvectors of the nonzero modes at DPS digits: (omega, s, U as a list of rows)."""
    name = f"mp_eig_L{chart.level}_{'full' if chart.full else 'registered'}_s{chart.seed}_{DPS}.pkl"
    path = os.path.join(cache, name) if cache else None
    if path and os.path.exists(path):
        with open(path, 'rb') as handle:
            w, rows = pickle.load(handle)
        w = [mp.mpf(v) for v in w]
        rows = [[mp.mpf(v) for v in row] for row in rows]
    else:
        F = chart.F
        L = (chart.C.T @ chart.C).toarray()
        sixths = np.rint(chart.area * 6).astype(int)
        s = [mp.sqrt(mp.mpf(int(a)) / 6) for a in sixths]
        M = mp.matrix(F, F)
        for i in range(F):
            for j in np.flatnonzero(L[i]):
                M[i, int(j)] = mp.mpf(int(round(L[i, j]))) / (s[i] * s[int(j)])
        start = time.time()
        E, Q = mp.eigsy(M)
        log(f'  60-digit eigendecomposition of {F} faces: {time.time() - start:.0f} s')
        order = sorted(range(F), key=lambda k: E[k])
        w = [E[k] for k in order]
        rows = [[Q[i, k] for k in order] for i in range(F)]
        if path:
            os.makedirs(cache, exist_ok=True)
            with open(path, 'wb') as handle:
                pickle.dump(([mp.nstr(v, DPS + 5) for v in w], [[mp.nstr(v, DPS + 5) for v in row] for row in rows]), handle)
    if not (abs(w[0]) < mp.mpf(10) ** (-DPS + 12) and w[1] > mp.mpf(10) ** -8):
        raise ValueError('The chart has no single uniform mode.')
    h = mp.mpf(1) / 3
    omega = [mp.sqrt(v * (1 - h * h * v / 4)) for v in w[1:]]
    sixths = np.rint(chart.area * 6).astype(int)
    s = [mp.sqrt(mp.mpf(int(a)) / 6) for a in sixths]
    return omega, s, [row[1:] for row in rows]


class MpCap:
    """The cap's modes at DPS digits in the reference-face basis."""

    def __init__(self, omega, s, rows, faces):
        m = len(faces)
        root = [mp.sqrt(v) for v in omega]
        a = [[rows[f][k] / (s[f] * root[k]) for k in range(len(omega))] for f in faces]
        b = [[rows[f][k] * (s[f] * root[k]) for k in range(len(omega))] for f in faces]
        X = [[None] * m for _ in range(m)]
        P = [[None] * m for _ in range(m)]
        for i in range(m):
            for j in range(i + 1):
                X[i][j] = X[j][i] = mp.fdot(a[i], a[j]) / 2
                P[i][j] = P[j][i] = mp.fdot(b[i], b[j]) / 2
        ref = m - 1
        row_sum = [mp.fsum(P[i]) for i in range(m)]
        total = mp.fsum(row_sum)
        k = self.k = m - 1
        xr = mp.matrix(k, k)
        for i in range(k):
            for j in range(k):
                xr[i, j] = X[i][j] - X[i][ref] - X[ref][j] + X[ref][ref]
        pr = [[P[i][j] - row_sum[i] * row_sum[j] / total for j in range(k)] for i in range(k)]
        factor = mp.cholesky(xr)
        lower = [[factor[i, j] for j in range(k)] for i in range(k)]
        cols = [[lower[i][j] for i in range(k)] for j in range(k)]            # columns of L
        pl = [[mp.fdot(pr[i], cols[j]) for j in range(k)] for i in range(k)]
        plc = [[pl[i][j] for i in range(k)] for j in range(k)]
        B = mp.matrix(k, k)
        for i in range(k):
            for j in range(i + 1):
                B[i, j] = B[j, i] = mp.fdot(cols[i], plc[j])
        n2, W = mp.eigsy(B)
        self.W = [[W[i, j] for i in range(k)] for j in range(k)]              # eigenvectors as rows
        self.lower, self.cols = lower, cols
        self.delta = [v - mp.mpf(1) / 4 for v in n2]
        self.nu = [mp.sqrt(v) for v in n2]
        floor = mp.mpf(10) ** (-DPS + 8)
        self.eps = [mp.log((nu + mp.mpf(1) / 2) ** 2 / max(d, floor)) for nu, d in zip(self.nu, self.delta)]
        self.sin = [mp.sqrt(max(d, 0)) / nu for nu, d in zip(self.nu, self.delta)]

    def entropy(self):
        total = mp.mpf(0)
        for nu, d in zip(self.nu, self.delta):
            x = max(d, 0) / (nu + mp.mpf(1) / 2)
            total += (x + 1) * mp.log(1 + x) - (x * mp.log(x) if x > 0 else 0)
        return total

    def _read(self, terms):
        """(S, share of S in modes with sine below each candidate floor, share in modes with nu - 1/2 below the literal floor)."""
        total = mp.fsum(terms)
        deep = {key(f): float(mp.fsum(t for t, s in zip(terms, self.sin) if s < f) / total) for f in FLOORS}
        literal = mp.fsum(t for t, nu in zip(terms, self.nu) if nu - mp.mpf(1) / 2 < caps.LITERAL_FLOOR)
        return total / 2, deep, float(literal / total)

    def kick_q(self, a_cap):
        d = [exact(v) - exact(a_cap[-1]) for v in a_cap[:-1]]
        y = []
        for i in range(self.k):                                               # L y = d
            y.append((d[i] - mp.fdot(self.lower[i][:i], y)) / self.lower[i][i])
        c = [mp.fdot(w, y) for w in self.W]
        return self._read([e * nu * v * v for e, nu, v in zip(self.eps, self.nu, c)])

    def kick_p(self, b_cap):
        d = [exact(v) for v in b_cap[:-1]]
        y = [mp.fdot(col, d) for col in self.cols]                            # L^T d
        c = [mp.fdot(w, y) for w in self.W]
        return self._read([e / nu * v * v for e, nu, v in zip(self.eps, self.nu, c)])


def probes(model, cap, tangent):
    """Family of kicks in one cap: widths in lattice lengths and depths in widths, both kinds."""
    out = []
    for width in (1.5, 2.0, 3.0, 4.0, 6.0):
        wa = model.width(width)
        for depth in (0.5, 1.0, 1.5, 2.0, 3.0):
            at = cap.edge - depth * wa
            if at < 0:
                continue
            pc = caps.along(cap.centre, tangent, at)
            g = caps.gauss(model.dirs, pc, wa)
            area = model.area[cap.faces]
            dip = area * g[cap.faces] * (model.dirs[cap.faces] @ np.cross(pc, tangent))
            dip -= area * g[cap.faces] * (dip.sum() / (area * g[cap.faces]).sum())
            dip[-1] -= dip.sum()                                               # exact zero sum on the reference face
            out.append(dict(width=width, depth=depth, kind='electric', kick=g[cap.faces]))
            out.append(dict(width=width, depth=depth, kind='magnetic', kick=dip))
    return out


def calibrate(level, full, alphas, cache, log=print):
    mp.mp.dps = DPS
    model = screen.load_model(level, full=full, cache=cache)
    omega, s, rows = mp_vacuum(model.chart, cache, log)
    worst_frequency = max(abs(float(o) - d) / d for o, d in zip(omega, model.vac.omega))
    out = dict(level=level, chart='fully enrolled' if full else 'registered', faces=int(model.vac.F), digits=DPS,
               frequency_defect_of_double=worst_frequency, caps=[], probes=[])
    for centre in screen.centres(model)[:2]:
        for alpha in alphas:
            cap = caps.Cap(model, centre['centre'], alpha)
            if len(cap.faces) < 8 or (centre['name'] == 'pentagon' and alpha != alphas[-2]):
                continue
            start = time.time()
            high = MpCap(omega, s, rows, [int(f) for f in cap.faces])
            red = cap.reduce()
            x, p = caps.reduced_covariances(model.vac.A_rows(cap.faces), model.vac.B_rows(cap.faces))
            gram = caps.GramReduction(x, p)
            order = sorted(range(high.k), key=lambda j: -high.sin[j])
            sin = np.array([float(high.sin[j]) for j in order])
            eps = np.array([float(high.eps[j]) for j in order])
            rel = np.abs(red.eps - eps) / eps
            sin_rel = np.abs(red.sin - sin) / sin
            bad = np.flatnonzero(rel > AGREE)
            first_bad = int(bad[0]) if len(bad) else None
            gram_eps = np.sort(gram.eps)
            gram_rel = np.abs(gram_eps - eps) / eps
            gram_bad = np.flatnonzero(gram_rel > AGREE)
            by_floor = {}
            for f in FLOORS:
                above = sin >= f
                by_floor[key(f)] = dict(modes_above=int(above.sum()), worst_eps_defect=float(rel[above].max()) if above.any() else 0.0,
                                        worst_sine_defect=float(sin_rel[above].max()) if above.any() else 0.0)
            entry = dict(centre=centre['name'], alpha=float(alpha), faces=int(len(cap.faces)), modes=int(high.k),
                         smallest_sine=float(sin[-1]), eps_max=float(eps[-1]), by_floor=by_floor,
                         agreement_floor_sine=float(sin[-1] if first_bad is None else sin[max(first_bad - 1, 0)]),
                         agreement_floor_eps=float(eps[-1] if first_bad is None else eps[max(first_bad - 1, 0)]),
                         first_disagreeing_sine=float(sin[first_bad]) if first_bad is not None else None,
                         gram_agreement_floor_eps=float(eps[gram_bad[0] - 1]) if len(gram_bad) and gram_bad[0] else float(eps[-1]),
                         gram_first_disagreeing_eps=float(eps[gram_bad[0]]) if len(gram_bad) else None,
                         entropy=float(high.entropy()), entropy_defect_of_double=float(abs(high.entropy() - red.entropy())),
                         modes_table=[[float(f'{a:.6e}'), float(f'{b:.9f}'), float(f'{c:.3e}'), float(f'{d:.3e}')]
                                      for a, b, c, d in zip(sin, eps, rel, gram_rel)])
            out['caps'].append(entry)
            for probe in probes(model, cap, centre['tangent']):
                electric = probe['kind'] == 'electric'
                S, deep, literal = (high.kick_q if electric else high.kick_p)(probe['kick'])
                if electric:
                    double, shifts = red.kick_q(probe['kick']), red.shifts_q(probe['kick'])
                    g = gram.kick_q(caps.zero_sum(red.v, probe['kick']))
                else:
                    double, shifts = red.kick_p(probe['kick']), red.shifts_p(probe['kick'])
                    g = gram.kick_p(caps.zero_sum(red.v, probe['kick']))
                terms = red.eps * shifts * shifts / red.cos
                shares = {key(f): [float(terms[red.sin < f].sum() / terms.sum()), deep[key(f)]] for f in FLOORS}
                out['probes'].append(dict(
                    centre=centre['name'], alpha=float(alpha), faces=int(len(cap.faces)), kind=probe['kind'],
                    width=probe['width'], depth=probe['depth'], S_60=float(S), S_double=double['S'],
                    defect=float(abs(double['S'] - S) / S), shares=shares,
                    literal_share=double['literal_share'], literal_share_60=literal,
                    eps_mean=double['eps_mean'], gram_defect=float(abs(g['S'] - S) / S), gram_literal_share=g['literal_share']))
            log(f"  {centre['name']} alpha {alpha}: {len(cap.faces)} faces, smallest sine {sin[-1]:.2e}, "
                f"agreement down to sine {entry['agreement_floor_sine']:.2e}, {time.time() - start:.0f} s")
    return out


def at_floor(result, floor=None):
    """The calibration read at one sine floor: caps and probes carry the fields of that floor, with the summary
    and a table of every candidate floor."""
    floor = caps.RHO_FLOOR if floor is None else floor
    k = key(floor)
    if k not in result['caps'][0]['by_floor']:
        raise ValueError(f'The calibration holds no reading at the sine floor {k}.')
    out = {name: value for name, value in result.items() if name not in ('caps', 'probes')}
    out['caps'] = [dict({n: v for n, v in c.items() if n != 'by_floor'}, modes_above_floor=c['by_floor'][k]['modes_above'],
                        worst_eps_defect_above_floor=c['by_floor'][k]['worst_eps_defect'],
                        worst_sine_defect_above_floor=c['by_floor'][k]['worst_sine_defect']) for c in result['caps']]
    deep = key(caps.DEEP_SINE)
    out['probes'] = [dict({n: v for n, v in p.items() if n != 'shares'}, unresolved_share=p['shares'][k][0],
                          unresolved_share_60=p['shares'][k][1], window_defect=window_defect(p, k),
                          deep_share=p['shares'][deep][0], deep_share_60=p['shares'][deep][1]) for p in result['probes']]
    out['summary'] = summarise(out, floor)
    table = []
    for name in sorted(result['caps'][0]['by_floor'], key=float):
        probes = [(p['shares'][name][0], p['defect']) for p in result['probes']]
        accepted = [d for s, d in probes if s < caps.SHARE_MAX]
        strict = [d for s, d in probes if s < caps.SHARE_STRICT]
        table.append(dict(floor=float(name), eps_max=float(2.0 * np.log(2.0 / float(name))),
                          modes_above=sum(c['by_floor'][name]['modes_above'] for c in result['caps']),
                          worst_mode_defect_above=max(c['by_floor'][name]['worst_eps_defect'] for c in result['caps']),
                          worst_window_defect=max(window_defect(p, name) for p in result['probes']),
                          accepted=len(accepted), worst_defect_accepted=max(accepted, default=None),
                          strict=len(strict), worst_defect_strict=max(strict, default=None)))
    out['candidate_floors'] = table
    return out


def window_defect(probe, name):
    """Relative difference of the two sides in the part of S that the modes above the floor carry."""
    double, high = probe['shares'][name]
    inside_double, inside_high = probe['S_double'] * (1.0 - double), probe['S_60'] * (1.0 - high)
    return float(abs(inside_double - inside_high) / inside_high) if inside_high > 0 else 0.0


def summarise(result, floor):
    """The window at one floor: worst defect of the double-precision readers in classes of the share they report.

    window_defect: the part of S inside the window. defect: the whole S, with the modes outside the window as
    double precision computes them. strict: probes with unresolved share below caps.SHARE_STRICT."""
    edges = [0.0, 1e-12, 1e-9, 1e-6, 1e-4, 1e-3, 1e-2, 1.0]
    table, gram = [], []
    for low, high in zip(edges[:-1], edges[1:]):
        inside = [p for p in result['probes'] if low <= p['unresolved_share'] < high or (high == 1.0 and p['unresolved_share'] >= low)]
        if inside:
            table.append(dict(share_from=low, share_below=high, probes=len(inside), worst_defect=max(p['defect'] for p in inside),
                              worst_eps_mean=max(p['eps_mean'] for p in inside)))
        inside = [p for p in result['probes'] if low <= p['gram_literal_share'] < high or (high == 1.0 and p['gram_literal_share'] >= low)]
        if inside:
            gram.append(dict(share_from=low, share_below=high, probes=len(inside), worst_defect=max(p['gram_defect'] for p in inside)))
    accepted = [p for p in result['probes'] if p['unresolved_share'] < caps.SHARE_MAX]
    strict = [p for p in result['probes'] if p['defect'] <= AGREE]
    inside = [p for p in result['probes'] if p['unresolved_share'] < caps.SHARE_STRICT]
    between = [p for p in result['probes'] if p['unresolved_share'] >= caps.SHARE_STRICT]
    ratios = [p['unresolved_share_60'] / p['unresolved_share'] for p in result['probes'] if p['unresolved_share'] >= 1e-9]
    deep = [p for p in result['probes'] if p['deep_share_60'] >= 1e-12]
    return dict(
        deep_sine=caps.DEEP_SINE, probes_with_deep_share=len(deep),
        largest_deep_share=max((p['deep_share'] for p in result['probes']), default=None),
        largest_deep_share_60=max((p['deep_share_60'] for p in result['probes']), default=None),
        largest_deep_share_60_accepted=max((p['deep_share_60'] for p in accepted), default=None),
        true_deep_share_over_reported_deep_share=[min((p['deep_share_60'] / max(p['deep_share'], 1e-300) for p in deep), default=None),
                                                  max((p['deep_share_60'] / max(p['deep_share'], 1e-300) for p in deep), default=None)],
        rho_floor=floor, eps_max=float(2.0 * np.log(2.0 / floor)), share_max=caps.SHARE_MAX, share_strict=caps.SHARE_STRICT,
        share_bound=caps.SHARE_BOUND, agreement=AGREE,
        probes=len(result['probes']), accepted=len(accepted), strict=len(inside), beyond_strict=len(between),
        worst_window_defect=max(p['window_defect'] for p in result['probes']),
        largest_unresolved_share=max(p['unresolved_share'] for p in result['probes']),
        worst_defect_strict=max(p['defect'] for p in inside) if inside else None,
        worst_defect_over_share=max((p['defect'] / p['unresolved_share'] for p in between), default=None),
        worst_defect_accepted=max(p['defect'] for p in accepted) if accepted else None,
        true_share_over_reported_share=[min(ratios, default=None), max(ratios, default=None)],
        probes_within_agreement=len(strict),
        largest_share_within_agreement=max((p['unresolved_share'] for p in strict), default=None),
        smallest_share_outside_agreement=min((p['unresolved_share'] for p in result['probes'] if p['defect'] > AGREE), default=None),
        largest_eps_mean_within_agreement=max((p['eps_mean'] for p in strict), default=None),
        worst_mode_defect_above_floor=max(c['worst_eps_defect_above_floor'] for c in result['caps']),
        mode_agreement_floor_sine=max(c['agreement_floor_sine'] for c in result['caps'] if c['first_disagreeing_sine'] is not None)
        if any(c['first_disagreeing_sine'] is not None for c in result['caps']) else None,
        gram_mode_agreement_floor_eps=min((c['gram_agreement_floor_eps'] for c in result['caps']
                                           if c['gram_first_disagreeing_eps'] is not None), default=None),
        by_unresolved_share=table, gram_by_literal_share=gram)


def rounded(value, digits=12):
    if isinstance(value, dict):
        return {k: rounded(v, digits) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [rounded(v, digits) for v in value]
    if isinstance(value, (float, np.floating)):
        return float(f'{float(value):.{digits}g}')
    if isinstance(value, np.integer):
        return int(value)
    return value


def main():
    parser = argparse.ArgumentParser(description='Calibrate the cap readers against 60-digit arithmetic.')
    parser.add_argument('--level', type=int, default=2)
    parser.add_argument('--registered', action='store_true', help='registered chart in place of the fully enrolled chart')
    parser.add_argument('--alphas', default=None, help='comma separated cap angles')
    parser.add_argument('--cache', default=None, help='folder for wiring files and the 60-digit decomposition')
    parser.add_argument('--out', default=None, help='output file (JSON); standard output when absent')
    args = parser.parse_args()
    alphas = [float(v) for v in args.alphas.split(',')] if args.alphas else ([0.7, 1.0, 1.3, 1.5708] if args.level <= 2 else [0.4, 0.7, 1.25, 1.0, 1.5708])
    result = rounded(calibrate(args.level, not args.registered, alphas, args.cache, log=lambda text: print(text, file=sys.stderr, flush=True)))
    text = json.dumps(result, sort_keys=True, indent=1) + '\n'
    if args.out:
        with open(args.out, 'w') as handle:
            handle.write(text)
    else:
        sys.stdout.write(text)


if __name__ == '__main__':
    main()
