#!/usr/bin/env python3
"""Print the key tables of results.json as Markdown. Usage: tables.py [results.json]

Each ratio is measured / predicted. mean±sd [min, max] (n) runs over the readings inside the window."""
import json
import os
import sys


def st(s, digits=4):
    if not s or not s.get('n'):
        return 'none'
    return f"{s['mean']:.{digits}f}±{s['sd']:.{digits}f} [{s['min']:.{digits}f}, {s['max']:.{digits}f}] ({s['n']})"


def short(s, digits=4):
    return 'none' if not s or not s.get('n') else f"{s['mean']:.{digits}f}±{s['sd']:.{digits}f} ({s['n']})"


def table(header, rows):
    print('| ' + ' | '.join(header) + ' |')
    print('|' + '---|' * len(header))
    for row in rows:
        print('| ' + ' | '.join(str(v) for v in row) + ' |')
    print()


def unpack(t):
    return [dict(zip(t['columns'], row)) for row in t['rows']]


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'results.json')
    with open(path) as handle:
        r = json.load(handle)
    charts = sorted(r['charts'].items())
    registered = r['about']['constants']['registered_seed']

    print('### Charts and state (diagnostics of the computation)\n')
    table(['chart', 'faces', 'R/c (time units)', 'R/c (steps)', 'c_light / c_lattice', 'l=1 split', 'X P - 1/4', 'step defect', 'local scale min, max'],
          [[n, c['checks']['F'], f"{c['light']['R_over_c']:.5f}", f"{c['light']['R_over_c_ticks']:.4f}", f"{c['light']['c_light_over_c_lattice']:.5f}",
            f"{c['light']['triplet_split']:.1e}", f"{c['state']['purity_defect']:.1e}",
            f"{max(v for k, v in c['state'].items() if 'step' in k and v is not None):.1e}",
            f"{c['local_light']['scale_min']:.3f}, {c['local_light']['scale_max']:.3f}"] for n, c in charts])

    print('### Calibration against 60 digits\n')
    for name, c in sorted(r['calibration'].items()):
        print(f"{name} ({c['chart']}, {c['faces']} faces). Caps:\n")
        table(['centre', 'alpha', 'faces', 'smallest sine', 'eps max', 'modes above floor', 'worst eps defect above floor',
               'agreement down to sine', 'eigenvalue reader agrees up to eps'],
              [[k['centre'], f"{k['alpha']:.4f}", k['faces'], f"{k['smallest_sine']:.1e}", f"{k['eps_max']:.1f}", k['modes_above_floor'],
                f"{k['worst_eps_defect_above_floor']:.1e}", f"{k['agreement_floor_sine']:.1e}", f"{k['gram_agreement_floor_eps']:.1f}"] for k in c['caps']])
        print('Candidate sine floors (the floor in force is ' + f"{c['summary']['rho_floor']:g}):\n")
        table(['sine floor', 'eps max', 'modes above', 'worst eps defect above', 'worst defect of the part of S inside the window',
               'probes accepted', 'worst defect accepted', f"probes with share < {c['summary']['share_strict']:g}", 'worst defect of those'],
              [[f"{k['floor']:g}", f"{k['eps_max']:.1f}", k['modes_above'], f"{k['worst_mode_defect_above']:.1e}",
                f"{k['worst_window_defect']:.1e}", k['accepted'],
                '' if k['worst_defect_accepted'] is None else f"{k['worst_defect_accepted']:.1e}", k['strict'],
                '' if k['worst_defect_strict'] is None else f"{k['worst_defect_strict']:.1e}"] for k in c['candidate_floors']])
        s = c['summary']
        over = 'no probe' if s['worst_defect_over_share'] is None else f"defect / share at most {s['worst_defect_over_share']:.2g}"
        print(f"All {s['probes']} probes: largest unresolved share {s['largest_unresolved_share']:.1e}; {over} for share >= "
              f"{s['share_strict']:g}; true share / reported share in "
              f"[{s['true_share_over_reported_share'][0]:.4f}, {s['true_share_over_reported_share'][1]:.4f}].")
        if s['probes_with_deep_share']:
            low, high = s['true_deep_share_over_reported_deep_share']
            print(f"Part of S in modes with sine below {s['deep_sine']:g}: {s['probes_with_deep_share']} probes hold one; largest true part "
                  f"{s['largest_deep_share_60']:.1e} (accepted probes: {s['largest_deep_share_60_accepted']:.1e}); largest reported part "
                  f"{s['largest_deep_share']:.1e}; true part / reported part in [{low:.2f}, {high:.2f}].")
        print()
        probes = unpack(c['probes'])
        edges = [0.0, 1e-12, 1e-9, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1.01]
        rows = []
        for low, high in zip(edges[:-1], edges[1:]):
            mine = [p for p in probes if low <= p['unresolved_share'] < high]
            lit = [p for p in probes if low <= p['gram_literal_share'] < high]
            rows.append([f'{low:g} to {high:g}', len(mine), f"{max(p['defect'] for p in mine):.1e}" if mine else '',
                         f"{max(p['defect'] / max(p['unresolved_share'], 1e-300) for p in mine):.1e}" if mine and low >= 1e-6 else '',
                         f"{max(p['eps_mean'] for p in mine):.1f}" if mine else '',
                         len(lit), f"{max(p['gram_defect'] for p in lit):.1e}" if lit else ''])
        print('Probes by share (principal-angle reader by its unresolved share; eigenvalue reader by its literal share):\n')
        table(['share', 'probes', 'worst defect', 'worst defect / share', 'largest mean eps', 'probes (eigenvalue reader)', 'worst defect (eigenvalue reader)'], rows)

    print('### Controls on the round finite-element sphere\n')
    rows = []
    for coupling, meshes in sorted(r['control'].items()):
        for mesh, c in sorted(meshes.items()):
            u = c['unruh_summary']
            for width, v in sorted(u['magnetic']['by_width'].items(), key=lambda kv: float(kv[0])):
                e = u['electric']['by_width'][width]
                rows.append([coupling, c['mesh'], c['vertices'], f'{float(width):.2f}', st(v['ratio_sky']), st(e['ratio_sky']), st(e['ratio_sky_weight'])])
    table(['coupling', 'mesh', 'vertices', 'width (mesh lengths)', 'magnetic: S / 2 pi boost', 'electric: S / 2 pi boost', 'electric: with weight term'], rows)
    rows = []
    for coupling, meshes in sorted(r['control'].items()):
        for mesh, c in sorted(meshes.items()):
            for share, v in sorted(c.get('clock_summary', {}).items()):
                rows.append([coupling, c['mesh'], share, f"{v['q_predicted']:.4f}", f"{v['resolved']}/{v['centres']}", short(v['q_sky_over_predicted']),
                             f"[{v['temperature_sky_low_over_predicted']['min']:.4f}, {v['temperature_sky_high_over_predicted']['max']:.4f}]",
                             short(v['literal_modes_only_over_predicted'])])
    table(['coupling', 'mesh', 'share', 'q predicted', 'resolved', 'q / predicted (beta form)', 'q / predicted (temperature bracket)',
           'q / predicted of a reader that drops the modes beyond the literal window'], rows)

    print('### Entropy of caps\n')
    table(['chart', 'slope per seam', 'centre scatter', 'offset', 'rms residual', 'slope per c-tick', 'log coefficient', 'slope per seam, one-step pair', 'complement defect'],
          [[n, f"{c['entropy_fit']['slope_per_seam']:.5f}±{c['entropy_fit']['slope_per_seam_error']:.5f}", f"{c['entropy_fit']['slope_centre_scatter']:.5f}",
            f"{c['entropy_fit']['offset']:.3f}±{c['entropy_fit']['offset_error']:.3f}", f"{c['entropy_fit']['rms_residual']:.3f}",
            f"{c['entropy_fit']['slope_per_c_tick']:.5f}", f"{c['entropy_fit']['with_log']['log_coefficient']:.2f}±{c['entropy_fit']['with_log']['log_coefficient_error']:.2f}",
            f"{c['entropy_fit_one_step']['slope_per_seam']:.5f}±{c['entropy_fit_one_step']['slope_per_seam_error']:.5f}",
            ', '.join(f'{row[-1]:.0e}' for row in c['entropy']['rows'] if row[-1] is not None)] for n, c in charts])
    print('One fit over the levels of a chart family, S = slope * seams + b * log(seams) + offset:\n')
    table(['charts', 'levels', 'caps', 'slope per seam', 'slope by centre', 'b', 'b by centre', 'offset', 'rms residual'],
          [[family, ', '.join(str(level) for level in e['levels']), e['points'], f"{e['slope_per_seam']:.5f}±{e['slope_per_seam_error']:.5f}",
            ', '.join(f'{v:.5f}' for v in e['slope_per_seam_by_centre']), f"{e['log_coefficient']:.3f}±{e['log_coefficient_error']:.3f}",
            ', '.join(f'{v:.3f}' for v in e['log_coefficient_by_centre']), f"{e['offset']:.3f}±{e['offset_error']:.3f}", f"{e['rms_residual']:.3f}"]
           for family, e in sorted(r['summary']['entropy_levels'].items())])
    table(['chart', 'separation', 'quantum part', 'classical part', 'total', 'total, one-step pair'],
          [[n, m['separation'], f"{m['quantum']:.3e}", f"{m['classical']:.3e}", f"{m['total']:.3e}", f"{o['total']:.3e}"]
           for n, c in charts for m, o in zip(c['mutual_information'], c['mutual_information_one_step'])])

    print('### Unruh relation: S / (2 pi * boost energy), depth 1.5, 2, 3 widths\n')
    rows = []
    for n, c in charts:
        u = c['unruh_summary']
        m, e = u['magnetic'], u['electric']
        rows.append([n, f"{m['resolved']}/{m['readings']}", st(m['ratio_sky']), st(m['ratio_local']), f"{e['resolved']}/{e['readings']}",
                     st(e['ratio_sky']), st(e['ratio_local']), st(e['ratio_local_weight'])])
    table(['chart', 'magnetic resolved', 'magnetic, sky light time', 'magnetic, local light time', 'electric resolved', 'electric, sky', 'electric, local',
           'electric, local with weight term'], rows)
    rows = []
    for n, c in charts:
        u = c['unruh_summary']
        rows.append([n, f"{u['magnetic']['centre_scatter']['ratio_local']:.4f}" if u['magnetic']['centre_scatter']['ratio_local'] else '',
                     short(u['magnetic']['ratio_local_strict']), short(u['electric']['ratio_local_strict']),
                     short(u['magnetic']['ratio_local_literal']), short(u['electric']['ratio_local_literal']),
                     f"{u['magnetic']['largest_literal_share_resolved']:.2f}",
                     ', '.join('none' if u[k]['largest_deep_share_resolved'] is None else f"{u[k]['largest_deep_share_resolved']:.1e}"
                               for k in ('magnetic', 'electric')),
                     f"{u['magnetic']['resolved_in_caps_with_pure_modes']}, {u['electric']['resolved_in_caps_with_pure_modes']}",
                     short(u['magnetic']['ratio_local_no_pure']), short(u['electric']['ratio_local_no_pure']),
                     short(u['magnetic']['extra_depth_1']['ratio_local']), short(u['electric']['extra_depth_1']['ratio_local'])])
    strict = r['about']['constants']['share_strict']
    table(['chart', 'centre scatter (magnetic, local)', f'magnetic local, share < {strict:g}', f'electric local, share < {strict:g}',
           'magnetic local, literal rule', 'electric local, literal rule', 'largest literal share accepted',
           f"largest part of an accepted S in modes with sine below {r['about']['constants']['deep_sine']:g} (magnetic, electric)",
           'accepted in caps with exactly pure modes (magnetic, electric)', 'magnetic local without those caps',
           'electric local without those caps', 'magnetic local at depth 1', 'electric local at depth 1'], rows)
    for n, c in charts:
        if c['chart'] != 'fully enrolled':
            continue
        u = c['unruh_summary']
        print(f'{n} by cap angle and by width:\n')
        table(['alpha', 'magnetic, sky', 'magnetic, local', 'electric, sky', 'electric, local', 'electric, local with weight'],
              [[a, st(v['ratio_sky']), st(v['ratio_local']), st(u['electric']['by_alpha'][a]['ratio_sky']), st(u['electric']['by_alpha'][a]['ratio_local']),
                st(u['electric']['by_alpha'][a]['ratio_local_weight'])] for a, v in sorted(u['magnetic']['by_alpha'].items())])
    print('Ratios by depth (distance of the probe centre inside the edge, in widths). Charts: local light time. Controls: sky light time.\n')
    rows = []
    sources = [(n, c['unruh_summary'], 'ratio_local', 'ratio_local_weight') for n, c in charts if c['chart'] == 'fully enrolled']
    sources += [(f"control {coupling}, mesh {c['mesh']}", c['unruh_summary'], 'ratio_sky', 'ratio_sky_weight')
                for coupling, meshes in sorted(r['control'].items()) for mesh, c in sorted(meshes.items())]
    for n, u, plain, weight in sources:
        depths = [('1', u['magnetic']['extra_depth_1'], u['electric']['extra_depth_1'])]
        depths += [(d, u['magnetic']['by_depth'][d], u['electric']['by_depth'][d]) for d in sorted(u['magnetic']['by_depth'], key=float)]
        for d, mag, ele in depths:
            rows.append([n, d, short(mag[plain]), short(ele[plain]), short(ele[weight])])
    table(['chart', 'depth', 'magnetic', 'electric', 'electric with weight term'], rows)
    print('Readings inside the window per cap angle and depth (resolved / all), magnetic then electric:\n')
    rows = []
    alphas = sorted({a for n, c in charts for a in c['unruh_summary']['magnetic']['resolved_by_alpha_and_depth']}, key=float)
    for n, c in charts:
        for kind in ('magnetic', 'electric'):
            m = c['unruh_summary'][kind]['resolved_by_alpha_and_depth']
            rows.append([n, kind] + ['; '.join(f'{d}: {v[0]}/{v[1]}' for d, v in sorted(m.get(a, {}).items(), key=lambda kv: float(kv[0])))
                                     for a in alphas])
    table(['chart', 'kind'] + [f'alpha {a}' for a in alphas], rows)

    print('### Trend with level\n')
    for family, t in sorted(r['summary']['unruh_trends'].items()):
        rows = []
        for width, levels in sorted(t['fixed_lattice_width'].items(), key=lambda kv: float(kv[0])):
            for level, e in sorted(levels.items()):
                rows.append([width, level, short(e['magnetic']['ratio_sky']), short(e['magnetic']['ratio_local']), short(e['electric']['ratio_sky']),
                             short(e['electric']['ratio_local']), short(e['electric']['ratio_local_weight'])])
        print(f'{family}, fixed width in lattice lengths:\n')
        table(['width', 'level', 'magnetic, sky', 'magnetic, local', 'electric, sky', 'electric, local', 'electric, local with weight'], rows)
        for key, label, first in (('fixed_lattice_width_matched_cells', 'fixed width in lattice lengths', 'width'),
                                  ('fixed_sky_width_matched_cells', 'fixed sky width (radians)', 'sky width')):
            m = t.get(key, {})
            names = sorted({k for v in m.values() for kind in v.values() for k in kind if k != 'cells'})
            if names:
                print(f'{family}, {label}, the cells (cap angle, depth) that every source resolves, mean±sd over cells (local light time; control: sky):\n')
                table([first, 'kind', 'cells'] + names,
                      [[width, kind, v[kind]['cells']] + [short(v[kind].get(n)) for n in names]
                       for width, v in sorted(m.items(), key=lambda kv: float(kv[0])) for kind in ('magnetic', 'electric')])
        rows = []
        for width, levels in sorted(t['fixed_sky_width'].items(), key=lambda kv: float(kv[0])):
            for level, e in sorted(levels.items()):
                if level == 'control_minimal':
                    rows.append([width, f"round sphere, mesh {e['mesh']}", short(e['magnetic']['ratio_sky']), '', '', short(e['electric']['ratio_sky']), '', ''])
                else:
                    rows.append([width, level, short(e['magnetic']['ratio_sky']), short(e['magnetic']['ratio_local']),
                                 short(e['magnetic'].get('local_minus_control')), short(e['electric']['ratio_sky']), short(e['electric']['ratio_local']),
                                 short(e['electric'].get('local_minus_control'))])
        print(f'{family}, fixed sky width (radians), with the round-sphere control of the same field:\n')
        table(['sky width', 'level', 'magnetic, sky', 'magnetic, local', 'magnetic: local minus control', 'electric, sky', 'electric, local',
               'electric: local minus control'], rows)

    print('### First law\n')
    rows = []
    for n, c in charts:
        for e in c['first_law_summary']:
            for kind in ('thermal', 'squeeze'):
                k = e[kind]
                rows.append([n, f"{e['alpha']:.1f}", e['faces'], f"{e['smallest_sine']:.0e}", kind, f"{k['order']:.3f}",
                             ', '.join(f'{v:.4f}' for v in k['difference_over_step2'][::2]), f"{k['largest_unresolved_share']:.0e}"])
    table(['chart', 'alpha', 'faces', 'smallest sine', 'family', 'order of (dS - dK)', '(dS - dK) / t^2 at t = 1e-2, 1e-3, 1e-4, 1e-5', 'largest unresolved share'], rows)

    print('### Cap clock against share\n')
    for n, c in charts:
        rows = []
        for share, v in sorted(c['clock_summary'].items()):
            rows.append([share, f"{v['share']:.4f}", f"{v['q_predicted']:.4f}",
                         f"{v['resolved']}/{v['centres']} ({v['resolved_without_pure_modes']})", short(v['q_sky']), short(v['q_sky_over_predicted']),
                         short(v['q_local_over_predicted']), f"{v['largest_unresolved_share']:.0e}",
                         f"[{v['temperature_sky_low_over_predicted']['min']:.4f}, {v['temperature_sky_high_over_predicted']['max']:.4f}]",
                         f"[{v['temperature_local_low_over_predicted']['min']:.4f}, {v['temperature_local_high_over_predicted']['max']:.4f}]",
                         short(v['literal_modes_only_over_predicted'])])
        print(f'{n}:\n')
        table(['share', 'area share', 'q predicted', 'resolved (of those, caps without exactly pure modes)', 'q (beta form, sky)',
               'q / predicted (sky)', 'q / predicted (local)',
               'largest unresolved share', 'temperature bracket / predicted (sky)', 'temperature bracket / predicted (local)',
               'reader that drops the modes beyond the literal window: q / predicted'], rows)

    print('### Refinement\n')
    ref = r['summary']['refinement']
    keys = ('flux_variance', 'potential_difference_variance', 'flux_cross', 'flux_cross_normalised')
    for family in ('fully enrolled', 'registered'):
        f = ref[family]
        rows = [[level, 'dense'] + [f'{v[k]:.7f}' for k in keys] for level, v in sorted(f['dense'].items())]
        rows += [[level, 'Lanczos'] + [f'{v[k]:.7f}' for k in keys] for level, v in sorted(f['lanczos'].items())]
        rows += [[step, 'difference'] + [f'{v[k]:+.7f}' for k in keys] for step, v in sorted(f['differences'].items())]
        if family == 'fully enrolled':
            rows.append(['round sphere', 'reference'] + [f"{ref['round_sphere_reference'][k]:.7f}" for k in keys])
        print(f'{family}:\n')
        table(['level', 'kind', '<Phi(g)^2> (R/c) / R^2', '<(q(g1) - q(g2))^2> R^2 / (R/c)', '<Phi(g1) Phi(g2)> (R/c) / R^2', 'normalised cross'], rows)
        print(f'{family}, the flux bump at ten places fixed by the landmark pentagons:\n')
        table(['level', '<Phi(g)^2> (R/c) / R^2 over the places', 'chart area under the bump / even sky', 'correlation of the two'],
              [[level, st(v['flux_variance']), st(v['area_density']), f"{v['correlation']:.3f}"] for level, v in sorted(f['places'].items())])
    seeds = r['summary']['seed_scatter_level_4_registered']
    if seeds:
        print('### Seed scatter at Level 4, registered charts (' + ', '.join(seeds['charts']) + ')\n')
        table(['reading', 'mean±sd [min, max] (n)'],
              [[k, st(v, 5)] for k, v in sorted(seeds.items()) if isinstance(v, dict) and 'mean' in v]
              + [[f'clock q / predicted at share {k}', st(v, 4)] for k, v in sorted(seeds['clock_q_local_over_predicted'].items())]
              + [[k, st(v, 5)] for k, v in sorted(ref.get('seed_scatter_level_4_registered', {}).items())])
    print('### Mirror check: modes of a cap against modes of its complement\n')
    mirrors = [(n, m) for n, c in charts for m in c['mirror']]
    mirrors += [(f"control {coupling} {mesh}", c['mirror']) for coupling, meshes in sorted(r['control'].items())
                for mesh, c in sorted(meshes.items()) if 'mirror' in c]
    floors = [row[0] for row in mirrors[0][1]['candidate_floors']['rows']]
    table(['chart', 'alpha', 'faces', 'modes above floor', 'worst eps defect above floor', 'agreement down to sine']
          + [f'worst defect above sine {f:g}' for f in floors],
          [[n, f"{m['alpha']:.4f}", m['faces'], m['modes_above_floor'], f"{m['worst_eps_defect_above_floor']:.1e}", f"{m['agreement_floor_sine']:.1e}"]
           + [f'{row[2]:.1e}' for row in m['candidate_floors']['rows']] for n, m in mirrors])
    print(f'Registered seed: {registered}.')


if __name__ == '__main__':
    main()
