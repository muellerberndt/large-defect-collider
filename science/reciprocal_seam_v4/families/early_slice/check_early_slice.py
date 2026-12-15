#!/usr/bin/env python3
"""Independent check of early_slice.json against the five catalogue tables.

Usage: python3 check_early_slice.py <data directory> <early_slice.json>

Every number is recomputed here from census.json, runs.json, beat.json, information.json and
eligible.json and then compared with early_slice.json. Nothing is taken from the producing script.
Exact quantities use integers or rationals. The chi-square survival function is the finite Poisson sum
that is exact for an even number of degrees of freedom, cross-checked by a numerical integral of the
density. The normal tail comes from the power series and the continued fraction of the error function,
cross-checked by a numerical integral. Predicted proportions are derived from the charge table and the
preparation.

Tolerances: integers and rationals exact, floating-point values 1e-9 relative, p-values 1e-9 absolute.
One line per check. Exit code 0 only if every check passes. Standard library only.
Lines marked "extra" test consequences of the same declared preparation that the study does not list;
they use the criterion of the method (p above 0.001).
"""
import hashlib
import json
import math
import os
import sys
from fractions import Fraction as Fr

MANIFEST = 'da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07'
RUN = 'level202-r13952'
RADIUS = 13952          # core radius of the cut in gateways (research note on the cut geometry)
HALO = 96               # buffer rings around the core (same note)
BRACKET = 2781          # intervals in which the seven stored receivers bracket each other (research note)
LEVEL = 202
T_PLANCK = 5.391247e-44  # s, CODATA 2022; enters only under the declared clock convention c6
NOTE_SECONDS = {'observer_0': '7.5218678144E-40', 'bracket_window': '1.4993057907E-40'}  # research note
# range of the extrapolated seal in units of 2^202, from the enumeration of the audit on complete small spheres
SEAL = {'smallest_by_position': Fr(5), 'largest_by_position': Fr(6), 'at_the_position_of_observer_0': Fr(27, 5)}
P_LIMIT = Fr(1, 1000)
REL = 1e-9
ABS_P = 1e-9

RESULTS = []


def check(name, passed, detail=''):
    RESULTS.append(bool(passed))
    print(('ok   ' if passed else 'FAIL ') + name + (': ' + detail if detail else ''))


def close(a, b, rel=REL):
    return abs(a - b) <= rel * max(abs(a), abs(b), 1e-300)


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


# ---------- own statistics ----------

def erf_series(x):
    """erf x = 2/sqrt(pi) * sum (-1)^n x^(2n+1) / (n! (2n+1)); used for 0 <= x < 2."""
    terms, power, factorial, n = [], x, 1.0, 0
    while True:
        term = power / (factorial * (2 * n + 1))
        terms.append(term if n % 2 == 0 else -term)
        if term < 1e-19 and n > x * x:
            break
        n += 1
        power *= x * x
        factorial *= n
    return 2 / math.sqrt(math.pi) * math.fsum(terms)


def erfc_fraction(x, depth=4000):
    """erfc x = exp(-x^2)/sqrt(pi) / (x + (1/2)/(x + 1/(x + (3/2)/(x + ...)))); used for x >= 2."""
    tail = x
    for k in range(depth, 0, -1):
        tail = x + (k / 2) / tail
    return math.exp(-x * x) / math.sqrt(math.pi) / tail


def normal_two_sided(z):
    x = abs(z) / math.sqrt(2)
    return 1 - erf_series(x) if x < 2 else erfc_fraction(x)


def simpson(f, a, b, steps):
    h = (b - a) / steps
    odd = math.fsum(f(a + (2 * i - 1) * h) for i in range(1, steps // 2 + 1))
    even = math.fsum(f(a + 2 * i * h) for i in range(1, steps // 2))
    return h / 3 * (f(a) + f(b) + 4 * odd + 2 * even)


def normal_two_sided_integral(z):
    a = abs(z)
    return 2 / math.sqrt(2 * math.pi) * simpson(lambda t: math.exp(-t * t / 2), a, a + 40, 80000)


def chi2_sf_even(x, dof):
    """Exact for even dof: exp(-x/2) * sum_{j < dof/2} (x/2)^j / j!."""
    assert dof % 2 == 0 and dof > 0
    h = x / 2
    if h == 0:
        return 1.0
    return math.fsum(math.exp(-h + j * math.log(h) - math.lgamma(j + 1)) for j in range(dof // 2))


def chi2_sf_integral(x, dof):
    k = dof / 2
    norm = k * math.log(2) + math.lgamma(k)
    upper = max(x, dof) + 60 * math.sqrt(2 * dof) + 200
    return simpson(lambda t: math.exp((k - 1) * math.log(t) - t / 2 - norm), x, upper, 400000)


def share_test(hits, total, p):
    """z and two-sided p for a binomial share with predicted probability p (a Fraction)."""
    numerator = Fr(hits) - total * p
    variance = total * p * (1 - p)
    z = float(numerator) / math.sqrt(float(variance))
    return z, normal_two_sided(z), total * p


def distribution_test(counts, weights):
    """Pearson chi-square against integer weights; cells of weight zero must be empty."""
    total, den = sum(counts), sum(weights)
    chi, cells = Fr(0), 0
    for n, w in zip(counts, weights):
        if w == 0:
            if n:
                return None
            continue
        e = Fr(total * w, den)
        chi += (n - e) ** 2 / e
        cells += 1
    dof = cells - 1
    return float(chi), dof, chi2_sf_even(float(chi), dof)


def transfer_weights(issuers, receivers):
    """Counts of d = receiver charge - issuer charge, d from -4 to +4, over equally likely pairs."""
    w = [0] * 9
    for qi in issuers:
        for qr in receivers:
            w[qr - qi + 4] += 1
    return w


def main(data, result_path):
    paths = {n: os.path.join(data, n) for n in ('census.json', 'runs.json', 'beat.json', 'information.json', 'eligible.json')}
    census, runs, beat, info, eligible = (json.load(open(path)) for path in paths.values())
    out = json.load(open(result_path))

    # ---------- self-tests of the statistics written here ----------
    worst = max(abs(normal_two_sided(z) / math.erfc(z / math.sqrt(2)) - 1) for z in
                (0.0, 0.1, 0.3, 1.0, 1.4967, 2.0, 2.8, 2.83, 3.0, 4.0, 6.0))
    check('self-test normal tail (series and continued fraction against the library erfc)', worst < 1e-11,
          'largest relative difference %.1e' % worst)
    worst = max(abs(normal_two_sided(z) - normal_two_sided_integral(z)) for z in (0.3, 1.4215, 1.4967, 3.3))
    check('self-test normal tail against a numerical integral', worst < 1e-11, 'largest difference %.1e' % worst)
    worst = max(abs(chi2_sf_even(x, k) - chi2_sf_integral(x, k)) for x, k in ((4.43, 6), (4.14, 4), (175.05, 156), (2.0, 2)))
    check('self-test chi-square tail (finite Poisson sum against a numerical integral)', worst < 1e-10,
          'largest difference %.1e' % worst)
    check('self-test chi-square tail, 2 d.o.f. equals exp(-x/2)', close(chi2_sf_even(3.7, 2), math.exp(-1.85), 1e-14))
    check('self-test chi-square with 1 d.o.f. equals the two-sided normal tail',
          abs(chi2_sf_integral(1.4967 ** 2, 1) - normal_two_sided(1.4967)) < 1e-6,
          'difference %.1e (integrable singularity limits the integral)' % abs(chi2_sf_integral(1.4967 ** 2, 1) - normal_two_sided(1.4967)))

    # ---------- inputs ----------
    check('inputs: the five tables carry the pinned manifest, and the four that name a run name this one',
          all(t['manifest_sha256'] == MANIFEST and t['run'] == RUN for t in (census, beat, info, eligible))
          and runs['manifest_sha256'] == MANIFEST)
    check('inputs: the result records a digest for exactly these five tables', set(out['inputs_sha256']) == set(paths))
    check('inputs: result names the same run, release and manifest',
          out['run'] == RUN and out['manifest_sha256'] == MANIFEST and out['release'] == census['release'] == beat['release'],
          out['release'])
    for name, path in paths.items():
        digest = sha256(path)
        check('inputs: SHA-256 of ' + name + ' equals the recorded digest', digest == out['inputs_sha256'][name], digest)
    method = os.path.join(os.path.dirname(os.path.abspath(result_path)), 'METHOD.md')
    if os.path.exists(method):
        check('inputs: SHA-256 of METHOD.md beside the result equals the recorded digest',
              sha256(method) == out['method_sha256'], out['method_sha256'])
    else:
        print('skip inputs: no METHOD.md beside the result; recorded digest ' + out['method_sha256'])

    # ---------- E1 extent ----------
    e1 = out['E1_extent']
    ticks = sorted(h['productive_ticks'] for h in runs['histories'])
    check('E1 seven stored receivers and their record counts', len(ticks) == 7 == e1['stored_receivers']
          and ticks == e1['records_per_stored_receiver'], str(ticks))
    check('E1 largest stored history equals the cut radius', max(ticks) == RADIUS == e1['records_observer_0'],
          '%d' % max(ticks))
    check('E1 bracket window recorded as in the research note, 2,781 intervals or 2,782 consecutive records',
          e1['bracket_window_intervals'] == BRACKET and e1['bracket_window_consecutive_records'] == BRACKET + 1)
    reporting, owners = census['reporting'], census['coverage']['owners']
    ball = lambda r: 1 + 3 * r * (r + 1) // 2
    check('E1 reporting holders = 1 + 3r(r+1)/2 at r = 13,952 (exact)', reporting == ball(RADIUS) == e1['reporting_owners']
          == e1['homes_within_13952_links_on_the_flat_tiling'] and e1['reporting_equals_that_ball'] is True, '%d' % ball(RADIUS))
    check('E1 extra: owners of the cut = 1 + 3R(R+1)/2 at R = 13,952 + 96 (exact)', owners == ball(RADIUS + HALO)
          == e1['owners_in_cut'], '%d' % ball(RADIUS + HALO))
    primary = census['primary']
    internal = primary['strict'] + primary['quiet'] + primary['abstained']
    one_end = census['one_reporting_end']['primary_slots']
    check('E1 2*(strict+quiet+abstained) + one-end slots = 3*reporting (exact)', 2 * internal + one_end == 3 * reporting,
          '2*%d + %d = %d' % (internal, one_end, 3 * reporting))
    check('E1 extra: internal comparisons = 9r^2/4 and one-end slots = 9r/2 + 3 on the ball (exact)',
          4 * internal == 9 * RADIUS ** 2 and 2 * one_end == 9 * RADIUS + 6, '%d and %d' % (internal, one_end))
    spheres = runs['spheres']
    check('E1 owners of every listed complete sphere = 20*4^L (exact)', all(s['owners'] == 20 * 4 ** s['level'] for s in spheres),
          ', '.join('L%d %d' % (s['level'], s['owners']) for s in spheres))
    sealed = {s['level']: s['seal'] for s in spheres if 'seal' in s}
    check('E1 seals listed for Levels 8, 10 and 13 only, each 6*2^L (exact)', sorted(sealed) == [8, 10, 13]
          and all(v == 6 * 2 ** k for k, v in sealed.items())
          and {str(k): v for k, v in sealed.items()} == e1['seals_of_one_journal_at_a_vertex_home'], str(sealed))
    check('E1 extra: productive records of those three journals = seal - 1',
          all(s['ticks'] == s['seal'] - 1 for s in spheres if 'seal' in s))
    check('E1 extra: each of the three seals belongs to one selected journal (scope "central"); Levels 1 to 4 store every journal (scope "all")',
          all(s['scope'] == 'central' for s in spheres if 'seal' in s) and all(s['scope'] == 'all' for s in spheres if 'seal' not in s))
    small = {s['level']: s['ticks'] for s in spheres if 'seal' not in s}
    check('E1 extra: on Levels 1 to 4 every journal is stored and the median departs from 6*2^L - 1 at Levels 3 and 4',
          sorted(small) == [1, 2, 3, 4] and [small[k][1] for k in (1, 2, 3, 4)] == [11, 23, 46, 89],
          'min, median, max of productive records: ' + ', '.join('L%d %s (6*2^L-1 = %d)' % (k, small[k], 6 * 2 ** k - 1) for k in sorted(small)))
    sphere = 20 * 4 ** LEVEL
    check('E1 owners of a Level 202 sphere, 20*4^202 (exact integer)', str(sphere) == e1['owners_on_level_202_sphere']
          and close(float(sphere), e1['owners_on_level_202_sphere_float']), '%.4e' % sphere)
    check('E1 share of the sphere in the cut', close(float(Fr(owners, sphere)), e1['cut_share_of_sphere']), '%.4e' % float(Fr(owners, sphere)))
    unit, seal = 2 ** LEVEL, e1['seal_level_202_extrapolated_not_run']
    check('E1 range of the extrapolated seal in record counts, and the share of it held by observer 0',
          all(set(part) == set(SEAL) for part in seal.values())
          and all(close(float(k), seal['in_units_of_2_to_the_202'][n]) and close(float(k * unit), seal['records'][n])
                  and close(float(Fr(RADIUS) / (k * unit)), seal['share_held_by_observer_0'][n]) for n, k in SEAL.items()),
          ', '.join('%s %.1f*2^202 = %.4e, share %.3e' % (n, k, k * unit, Fr(RADIUS) / (k * unit)) for n, k in SEAL.items()))
    # no journal can hold every origin of the sphere before its ball can contain them
    floor = math.isqrt(2 * sphere // 3)
    while ball(floor) < sphere:
        floor += 1
    while ball(floor - 1) >= sphere:
        floor -= 1
    bound = e1['counting_bound']
    check('E1 counting bound: smallest r with 1 + 3r(r+1)/2 >= 20*4^202 (exact integer), and 13,952 records as a share of it',
          ball(floor) >= sphere > ball(floor - 1) and str(floor) == bound['least_records_for_every_home_of_level_202']
          and close(float(floor), bound['least_records_float']) and close(float(Fr(floor, unit)), bound['least_records_in_units_of_2_to_the_202'])
          and close(float(Fr(RADIUS, floor)), bound['records_of_observer_0_as_a_share_of_that']) and Fr(RADIUS, floor) < Fr(6, 10 ** 58),
          '%.4e = %.4f*2^202, share %.3e' % (floor, Fr(floor, unit), Fr(RADIUS, floor)))
    # a holder hears its own connected component: the three sealed journals hold less than every home of their spheres
    hears = {s['level']: Fr(s['origins'], s['owners']) for s in spheres if 'seal' in s}
    homes_needed = math.ceil(sphere * min(hears.values()))
    part = math.isqrt(2 * homes_needed // 3) - 2
    while ball(part) < homes_needed:
        part += 1
    check('E1 share of the homes in the three sealed journals, and the bound for the smallest of these shares',
          set(bound['share_of_the_homes_held_by_the_sealed_journals']) == {str(k) for k in hears}
          and all(close(float(v), bound['share_of_the_homes_held_by_the_sealed_journals'][str(k)]) for k, v in hears.items())
          and ball(part) >= homes_needed > ball(part - 1)
          and close(float(part), bound['least_records_for_the_smallest_of_these_shares_float'])
          and '%.1e' % part == '%.1e' % floor and '%.2f' % Fr(part, unit) == '%.2f' % Fr(floor, unit) and Fr(RADIUS, part) < Fr(6, 10 ** 58),
          ', '.join('L%d %.5f' % (k, v) for k, v in hears.items()) + '; %.4e = %.4f*2^202, share %.3e' % (part, Fr(part, unit), Fr(RADIUS, part)))
    check('E1 extra: the whole range of the extrapolated seal lies above the counting bound', min(SEAL.values()) * unit > floor,
          '5*2^202 is %.2f times the bound' % (5 * unit / floor))
    c6 = e1['under_c6_seconds']
    mine = {'observer_0': RADIUS * T_PLANCK, 'bracket_window': BRACKET * T_PLANCK}
    check('E1 seconds under c6 (one record = one Planck time, 5.391247e-44 s), for the two archived counts and no other',
          set(c6) == set(mine) and all(close(mine[k], c6[k]) for k in mine), ', '.join('%s %.5e' % (k, v) for k, v in mine.items()))
    check('E1 seconds of the two archived counts equal the research note', all(close(mine[k], float(v), 1e-10) for k, v in NOTE_SECONDS.items()),
          str(NOTE_SECONDS))

    # ---------- E2 kind of record ----------
    booked, controls, hist = census['booked'], census['controls'], census['signed_change_from_minus4_to_plus4']
    e2, ends = out['E2_kind_of_record'], 2 * booked['total'] + census['one_reporting_end']['booked_slots']
    check('E2 reporting holders at an end of a booked comparison, two per comparison inside the cut and one per boundary slot',
          ends == e2['holders_at_an_end_of_a_booked_comparison'] and close(ends / reporting, e2['share_of_the_reporting_holders']),
          '%d of %d = %.4f' % (ends, reporting, ends / reporting))

    # ---------- E3 the declared preparation ----------
    held, nonsingle, third, partner = (hist[k] for k in ('held_to_held', 'held_to_nonsingle', 'formed_to_third', 'formed_to_partner'))
    check('E3 histogram sums equal their class totals (exact)',
          sum(held) == booked['held_singles'] and sum(nonsingle) == booked['neither_formed'] - booked['held_singles']
          and sum(third) == booked['formed_third'] and sum(partner) == booked['original_partner']
          and sum(map(sum, (held, nonsingle, third, partner))) == booked['total'],
          '%d + %d + %d + %d = %d' % (sum(held), sum(nonsingle), sum(third), sum(partner), booked['total']))
    check('E3 extra: zero-transfer cell of held-to-held and the moving total agree with the booked counts (exact)',
          held[4] == booked['held_singles_equal'] and booked['total'] - held[4] - nonsingle[4] - third[4] - partner[4] == booked['moving'])
    check('E3 extra: producer controls, changed loads = 2*strict and changed charges = 2*moving (exact)',
          controls['changed_load_ends'] == 2 * primary['strict'] and controls['changed_charge_ends'] == 2 * primary['moving'])
    trials = census['acquired_trial_counts']
    check('E3 the 157 trial counts sum to the issuers of the terminal status table (exact)',
          len(trials) == 157 and sum(trials) == census['terminal_status'][1], '%d' % sum(trials))

    levels = [1, 1, 1, 0, -3]            # three colours, upper, lower, in thirds (charge table of the specification)
    vacancy, double = 0, -3
    w_c = transfer_weights(levels, levels)
    w_d = transfer_weights(levels, [vacancy, double])
    check('E3c predicted 25ths derived from the charge table, receiver minus issuer', w_c == [3, 1, 0, 3, 11, 3, 0, 1, 3], str(w_c))
    check('E3d predicted tenths derived from the charge table, receiver minus issuer', w_d == [3, 1, 0, 3, 2, 0, 0, 1, 0], str(w_d))
    check('E3d the mirrored convention (issuer minus receiver) is excluded by the empty cells',
          all(n == 0 for n, w in zip(nonsingle, w_d) if w == 0) and any(n for n, w in zip(nonsingle, w_d[::-1]) if w == 0))
    check('E3e and E3f occupied cells are those the charge table allows',
          [i - 4 for i, n in enumerate(partner) if n] == [-3, 3] and [i - 4 for i, n in enumerate(third) if n] == [-3, 0, 1, 3, 4])

    tests, added = out['E3_declared_preparation']['tests'], out['E3_declared_preparation']['added_after_the_audit']
    half = Fr(1, 2)
    mine_p, added_p = [], []

    def compare_share(index, label, hits, total, p, bank=tests, kept=mine_p):
        z, pv, expected = share_test(hits, total, p)
        t = bank[index]
        kept.append(pv)
        check(label, t['kind'] == 'share' and t['hits'] == hits and t['total'] == total and t['predicted_share'] == str(p)
              and close(z, t['z']) and abs(pv - t['p_value']) < ABS_P and close(float(expected), t['expected'])
              and close(hits / total, t['observed_share']) and pv > P_LIMIT,
              '%d of %d, expected %s, z = %+.4f, p = %.4f' % (hits, total, ('%d' % expected) if expected.denominator == 1 else '%.1f' % float(expected), z, pv))

    def compare_distribution(index, label, counts, weights, bank=tests, kept=mine_p):
        got = distribution_test(counts, weights)
        t = bank[index]
        if got is None:
            check(label, False, 'a count in a cell predicted empty')
            return
        chi, dof, pv = got
        kept.append(pv)
        den = sum(weights)
        check(label, t['kind'] == 'distribution' and t['total'] == sum(counts) and t['dof'] == dof and close(chi, t['chi_square'])
              and abs(pv - t['p_value']) < ABS_P and t['predicted'] == [str(Fr(w, den)) for w in weights]
              and [c['observed'] for c in t['cells']] == list(counts)
              and all(close(float(Fr(sum(counts) * w, den)), c['expected']) if w else c['expected'] == 0 for w, c in zip(weights, t['cells']))
              and pv > P_LIMIT, 'n = %d, chi-square = %.4f, %d d.o.f., p = %.4f' % (sum(counts), chi, dof, pv))

    check('E3 nine tests in the recorded order', [t['test'][:3] for t in tests] == ['E3a', 'E3b', 'E3c', 'E3d', 'E3e', 'E3f', 'E3f', 'E3g', 'E3h'])
    p_abstain = 1 - Fr(15, 16) ** 2
    check('E3a predicted share 1 - (15/16)^2 = 31/256 and an integer expectation', p_abstain == Fr(31, 256) and (internal * p_abstain).denominator == 1,
          'expected %d' % (internal * p_abstain))
    compare_share(0, 'E3a abstained share of the internal comparisons', primary['abstained'], internal, p_abstain)
    compare_share(1, 'E3b share of strict comparisons with a nonzero electric change', primary['moving'], primary['strict'], half)
    compare_distribution(2, 'E3c transfers between two held singles', held, w_c)
    compare_distribution(3, 'E3d transfers from a held single to a home without a single', nonsingle, w_d)
    compare_share(4, 'E3e formed stock delivered to its partner, share of -3', partner[1], partner[1] + partner[7], half)
    compare_share(5, 'E3f formed stock to a third home, share of +1 among +1 and +4', third[5], third[5] + third[8], half)
    compare_share(6, 'E3f formed stock to a third home, share of -3 among -3 and +3', third[1], third[1] + third[7], half)
    lower, upper = controls['third_z_lower'], controls['third_z_upper']
    compare_share(7, 'E3g third receipts, share of the lower marker', lower, lower + upper, half)
    compare_distribution(8, 'E3h the 157 trial settings', trials, [1] * 157)
    check('E3h range of the 157 counts', (min(trials), max(trials)) == (334236, 337777), '%d to %d; largest cell %+.2f standard deviations'
          % (min(trials), max(trials), (max(trials) - sum(trials) / 157) / math.sqrt(sum(trials) / 157 * 156 / 157)))
    e3 = out['E3_declared_preparation']
    check('E3 lowest of the nine p-values and the reading', len(mine_p) == 9 and abs(min(mine_p) - e3['lowest_p_value']) < ABS_P
          and min(mine_p) > P_LIMIT and e3['criterion_p_value'] == 0.001 and e3['reading'] == 'declared preparation within sampling error',
          'lowest p = %.4f' % min(mine_p))
    n3 = sum(third)
    s = Fr(5 * (third[5] + third[8]), 3 * n3)                  # P(+1) + P(+4) = (3/5) s
    v = 2 * (Fr(third[7], n3) - s / 10)                        # P(+3) = s/10 + v/2
    d = 2 * (Fr(third[1], n3) - s / 10)                        # P(-3) = s/10 + d/2
    th = e3['third_homes']['shares_inferred_from_the_transfer_classes']
    check('E3 shares of singles, vacancies and doubles among third homes, inferred from the transfer classes',
          close(float(s), th['singles']) and close(float(v), th['vacancies']) and close(float(d), th['doubles']),
          '%.5f, %.5f, %.5f (sum %.5f; standard error of the first %.5f)' % (s, v, d, s + v + d,
                                                                             math.sqrt(0.6 * float(s) * (1 - 0.6 * float(s)) / n3) / 0.6))

    # consequences of the same declared preparation outside the method: the study reports four tests and the counted
    # third homes, which are compared with it; the others are marked "extra"
    singles = reporting - census['terminal_status'][2] - census['coverage']['core_strict_halves']
    z, pv, _ = share_test(singles, reporting, Fr(5, 7))
    check('E3 extra: share of homes prepared with a single load against 5/7', pv > P_LIMIT,
          '%d of %d, z = %+.4f, p = %.4f' % (singles, reporting, z, pv))
    z, pv, _ = share_test(third[4], third[1] + third[4] + third[7], half)
    check('E3 extra: formed stock to a third home, zero transfer as frequent as -3 and +3 together', pv > P_LIMIT,
          '%d against %d, z = %+.4f, p = %.4f' % (third[4], third[1] + third[7], z, pv))
    c, homes = eligible['counts'], e3['third_homes']
    n = c['all_three_core']
    direct = [c['settled_B_1'], c['settled_B_0'], c['settled_B_2']]
    names = ('singles', 'vacancies', 'doubles')
    check('E3 counted third homes (eligible.json) and their shares', sum(direct) == n == controls['third_receipts_all_three_core']
          and homes['counted'] == {'deliveries': n, **dict(zip(names, direct))}
          and set(homes['counted_shares']) == set(names) and all(close(k / n, homes['counted_shares'][name]) for name, k in zip(names, direct)),
          'singles %d, vacancies %d, doubles %d of %d = %.5f, %.5f, %.5f' % (*direct, n, *(k / n for k in direct)))
    se = math.sqrt(0.6 * float(s) * (1 - 0.6 * float(s)) / n3) / 0.6
    z, pv, _ = share_test(direct[1], direct[1] + direct[2], half)
    check('E3 extra: the counted share of singles agrees with the inferred one within 3 standard errors; vacancy against double',
          abs(direct[0] / n - float(s)) < 3 * se and pv > P_LIMIT,
          '%.5f against %.5f, standard error %.5f; vacancy against double z = %+.4f, p = %.4f' % (direct[0] / n, float(s), se, z, pv))
    colour = third[5] + third[8]                          # receivers with a colour level; counted on all third deliveries
    outside = n3 - n                                      # third deliveries with a home outside the reporting set
    zs = [(colour - k - 0.6 * direct[0]) / math.sqrt(direct[0] * 0.24) for k in (0, outside)]
    check('E3 extra: colour levels among the single third homes against 3/5', all(normal_two_sided(z) > P_LIMIT for z in zs),
          '%d of %d, z = %+.2f (z = %+.2f if the %d deliveries with a home outside all had a colour receiver), p = %.3f'
          % (colour, direct[0], zs[0], zs[1], outside, normal_two_sided(zs[0])))
    rows = {r['id']: r for r in info['rows']}
    tables = {t['id']: t for t in info['comparisons']}
    loads, own = rows['reporting']['counts'], rows['observer0']['counts']
    t = tables['initial_charge']
    classes = t['counts'][t['x_labels'].index('single')]
    check('E3 labels and totals of the information table (exact)',
          rows['reporting']['labels'] == rows['observer0']['labels'] == ['vacancy', 'single', 'double'] and t['y_labels'] == ['-3', '0', '1']
          and sum(loads) == reporting and loads[1] == singles == sum(classes) and sum(own) == rows['observer0']['n'],
          '%d reporting holders, %d of them prepared single, %d readings in the journal of observer 0' % (reporting, singles, sum(own)))
    check('E3 four tests added after the audit', len(added) == 4)
    compare_distribution(0, 'E3 added: prepared loads of the reporting holders against 1/7, 5/7, 1/7', loads, [1, 5, 1], added, added_p)
    compare_distribution(1, 'E3 added, 2a: prepared loads in the journal of observer 0 against 1/7, 5/7, 1/7', own, [1, 5, 1], added, added_p)
    compare_distribution(2, 'E3 added: charges -3, 0 and +1 thirds of the prepared singles against 1/5, 1/5, 3/5', classes, [1, 1, 3], added, added_p)
    compare_share(3, 'E3 added: third deliveries read on the Z axis, one of three equally likely axes', lower + upper,
                  controls['third_receipts_all_three_core'], Fr(1, 3), added, added_p)
    heard, journal = [row[0] for row in tables['receipt']['counts']], e1['journal_of_observer_0']
    stored = max(runs['histories'], key=lambda h: h['productive_ticks'])
    check('E1 initial readings in the journal of observer 0 and the reporting homes that have not arrived',
          heard == own and sum(sum(row) for row in tables['receipt']['counts']) == reporting
          and sum(own) == stored['origins'] == journal['initial_readings'] and reporting - sum(own) == journal['reporting_homes_not_arrived']
          and close(sum(own) / reporting, journal['share_of_the_reporting_homes']),
          '%d of %d = %.4f by record 13,952; %d have not arrived' % (sum(own), reporting, sum(own) / reporting, reporting - sum(own)))

    # ---------- E4 asymmetries ----------
    e4 = out['E4_asymmetry']
    pairs = [('held to held, +4 against -4', held[8], held[0]), ('held to held, +3 against -3', held[7], held[1]),
             ('held to held, +1 against -1', held[5], held[3]),
             ('held single to a home without a single, -1 against -4', nonsingle[3], nonsingle[0]),
             ('held single to a home without a single, +3 against -3', nonsingle[7], nonsingle[1]),
             ('formed to partner, +3 against -3', partner[7], partner[1]),
             ('formed to third, +3 against -3', third[7], third[1]), ('formed to third, +4 against +1', third[8], third[5]),
             ('third receipts, upper against lower marker', upper, lower)]
    check('E4 nine pairs in the recorded order', [p['pair'] for p in e4['pairs']] == [p[0] for p in pairs])
    formed_charges = [0, -3]                              # a formed stock is the upper or the lower by one fair bit
    w_t = transfer_weights(formed_charges, levels)
    w_u = transfer_weights(formed_charges, [vacancy, double])
    check('E4 expected asymmetry zero: on the charge table the two members of every pair of transfers have equal weight',
          e4['expected_asymmetry_of_every_pair'] == 0 and w_c == w_c[::-1] and w_d[3] == w_d[0] and w_d[7] == w_d[1]
          and all(w[7] == w[1] and w[8] == w[5] for w in (w_t, w_u)), 'formed stock to a single %s, to a vacancy or double %s' % (w_t, w_u))
    largest, resolved = 0, []
    for (name, plus, minus), rec in zip(pairs, e4['pairs']):
        total = plus + minus
        a, se = (plus - minus) / total, 1 / math.sqrt(total)
        z = (plus - minus) / math.sqrt(total)
        pv = normal_two_sided(z)
        largest = max(largest, total)
        if abs(z) > 3:
            resolved.append(name)
        check('E4 ' + name, rec['plus'] == plus and rec['minus'] == minus and close(a, rec['asymmetry']) and close(se, rec['standard_error'])
              and close(z, rec['z']) and abs(pv - rec['p_value']) < ABS_P,
              'asymmetry %+.5f, standard error %.5f, z = %+.2f' % (a, se, z))
    check('E4 no pair above three standard errors', resolved == [] == e4['resolved'])
    three = 3 / math.sqrt(largest)
    check('E4 largest paired count and its three standard errors', largest == e4['largest_paired_count'] == 8922814
          and close(three, e4['three_standard_errors_at_largest']), '%d, %.4e' % (largest, three))
    z_all = [(plus - minus) / math.sqrt(plus + minus) for _, plus, minus in pairs]
    check('E4 largest z in size among the nine pairs', close(max(map(abs, z_all)), e4['largest_z_in_size']), '%.4f' % max(map(abs, z_all)))
    plus, minus, rec = nonsingle[3] + nonsingle[7], nonsingle[0] + nonsingle[1], e4['added_after_the_audit']
    z = (plus - minus) / math.sqrt(plus + minus)
    check('E4 added: vacancy against double as the receiver of a held single', rec['plus'] == plus and rec['minus'] == minus
          and close((plus - minus) / (plus + minus), rec['asymmetry']) and close(1 / math.sqrt(plus + minus), rec['standard_error'])
          and close(z, rec['z']) and abs(normal_two_sided(z) - rec['p_value']) < ABS_P and normal_two_sided(z) > P_LIMIT,
          '%d against %d, z = %+.4f, p = %.4f' % (plus, minus, z, normal_two_sided(z)))
    scale = e4['for_scale']
    per_photon = scale['baryons_per_photon']
    check('E4 for scale: paired records for an asymmetry of the size of the baryon-to-photon ratio, 9/A^2',
          per_photon == 6.1e-10 and close(9 / per_photon ** 2, scale['paired_records_for_an_asymmetry_of_that_size_at_three_standard_errors']),
          '%.1e gives %.3e (6.0e-10 would give %.3e)' % (per_photon, 9 / per_photon ** 2, 9 / 6.0e-10 ** 2))

    # ---------- E5 frequency resolution ----------
    e5 = out['E5_frequency']
    panels = beat['panels']
    check('E5 twelve panels; each line is the first odd phase minus the first even phase',
          len(panels) == 12 and all(abs(p['odd_phase'][0] - p['even_phase'][0] - p['gap']) < 1e-12 for p in panels.values()))
    lines = []
    for g in sorted(p['gap'] for p in panels.values()):
        if not lines or g - lines[-1] > 1e-9:
            lines.append(g)
    check('E5 four distinct lines in radians per two counts', len(lines) == 4 and len(e5['published_lines_rad_per_two_counts']) == 4
          and all(abs(a - b) < 1e-9 for a, b in zip(lines, e5['published_lines_rad_per_two_counts'])), ', '.join('%.6f' % g for g in lines))
    check('E5 the same lines halved to radians per count', all(abs(a / 2 - b) < 1e-9 for a, b in zip(lines, e5['published_lines_rad_per_count'])),
          ', '.join('%.4f' % (g / 2) for g in lines))
    gap = min(b - a for a, b in zip(lines, lines[1:])) / 2
    first = [next(n for n in range(1, 10000) if 2 * math.pi / n <= step) for step in (gap, 2 * gap)]        # counts, sweeps
    check('E5 smallest difference of two lines and the first whole counts and sweeps that separate them',
          abs(gap - e5['smallest_difference_of_two_lines_rad_per_count']) < 1e-9
          and abs(2 * gap - e5['smallest_difference_of_two_lines_rad_per_two_counts']) < 1e-9
          and close(2 * math.pi / gap, e5['two_pi_over_the_smallest_difference_in_counts'], 1e-6)
          and first == [e5['whole_counts_needed_for_the_smallest_difference'], e5['whole_sweeps_needed_for_the_smallest_difference']],
          '%.5f rad per count, %.5f per sweep, 2*pi over it = %.2f counts; %d whole counts, %d whole sweeps' % (gap, 2 * gap, 2 * math.pi / gap, *first))
    res = {'13952_records': 2 * math.pi / RADIUS, '2781_records': 2 * math.pi / BRACKET}
    check('E5 resolution 2*pi/T for both record counts', all(close(res[k], e5['resolution_rad_per_record'][k]) for k in res),
          '%.4e and %.4e rad per record' % (res['13952_records'], res['2781_records']))
    check('E5 both record counts separate the four lines', gap > res['2781_records'] > res['13952_records']
          and e5['lines_separable_in_13952_records'] is True and e5['lines_separable_in_2781_records'] is True)
    check('E5 sweeps per window of the published reading', beat['sweeps_per_window'] == 1024 == e5['sweeps_per_window_of_the_published_reading'],
          'one window of 1,024 sweeps resolves %.5f rad per sweep; the closest two lines differ by %.5f rad per sweep' % (2 * math.pi / 1024, 2 * gap))

    # ---------- E6 the declared code ----------
    e6 = out['E6_declared_code']
    q = [Fr(1, 3)] * 3 + [Fr(0), Fr(-1)]
    t3 = [Fr(0)] * 3 + [Fr(1, 2), Fr(-1, 2)]
    ratio = sum(x * x for x in t3) / sum(x * x for x in q)
    check('E6 sum of T3 squared over sum of Q squared on the five levels = 3/8 (exact)', ratio == Fr(3, 8)
          and e6['ratio_sum_t3_squared_over_sum_q_squared'] == '3/8', '(1/2) / (4/3) = %s' % ratio)
    check('E6 charges of the five levels sum to zero; three colours and one lower sum to zero (exact)', sum(q) == 0 == 3 * q[0] + q[4]
          and e6['sum_of_charges'] == '0' and e6['three_colours_plus_one_lower'] == '0'
          and e6['charges_of_the_five_levels'] == [str(x) for x in q] and e6['weak_third_components'] == [str(x) for x in t3])
    check('E6 the charge table in thirds matches the five levels', [3 * x for x in q] == levels)
    table = [0] + levels + [double]
    check('E6 extra: mean charge of a prepared home on the seven equally likely states', Fr(sum(table), 7) == Fr(-3, 7),
          '%s thirds of the elementary charge per home (the table sums to %d)' % (Fr(sum(table), 7), sum(table)))
    # baryon-to-photon ratio from the baryon density quoted in the note, with SI constants only: the critical
    # density from Newton's constant, the photon density of a blackbody at 2.7255 K, and Avogadro's number of
    # baryons per gram. That last convention is good to one per cent, which is the tolerance stated below.
    zeta3, k_b, hbar, c, g_newton, avogadro, t_cmb = 1.2020569031595942, 1.380649e-23, 1.054571817e-34, 299792458.0, 6.67430e-11, 6.02214076e23, 2.7255
    photons = 2 * zeta3 / math.pi ** 2 * (k_b * t_cmb / (hbar * c)) ** 3
    rho = 3 * (1e5 / 3.0856775814913673e22) ** 2 / (8 * math.pi * g_newton)
    eta = 0.0224 * rho * 1e3 * avogadro / photons
    check('E6 baryon-to-photon ratio from a baryon density of 0.0224', 5.9e-10 < eta < 6.3e-10 and abs(per_photon / eta - 1) < 0.02,
          '%.2e at one gram of baryons per mole and 2.7255 K (%.1f photons per cubic centimetre); the recorded ratio %.1e differs by %+.1f per cent (tolerance 2 per cent)'
          % (eta, photons / 1e6, per_photon, 100 * (per_photon / eta - 1)))

    failed = RESULTS.count(False)
    print('%d checks, %d failed' % (len(RESULTS), failed))
    return 1 if failed else 0


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit('usage: python3 check_early_slice.py <data directory> <early_slice.json>')
    sys.exit(main(sys.argv[1], sys.argv[2]))
