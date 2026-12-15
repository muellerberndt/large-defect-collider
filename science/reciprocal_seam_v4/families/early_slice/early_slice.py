#!/usr/bin/env python3
"""How much of an observer's history does the Level 202 cut hold?

Reads five published catalogue tables (census.json, runs.json, beat.json, information.json, eligible.json)
and writes early_slice.json.
Usage: python3 early_slice.py <data directory> <output.json>
The method and its criteria are fixed in METHOD.md, which names the first three tables. The other two tables and
the readings under the keys "added_after_the_audit" were added after the audit. Standard library only.
"""
import hashlib
import json
import math
import sys
from fractions import Fraction

MANIFEST = 'da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07'
TABLES = ('census.json', 'runs.json', 'beat.json', 'information.json', 'eligible.json')
PLANCK_TIME = 5.391247e-44          # seconds, CODATA 2022; used only under the declared clock convention c6
LEVEL = 202
RECORDS = 13952                     # records of observer 0 after its home record (research note)
BRACKET = 2781                      # intervals in which all seven stored receivers bracket each other (research note)
P_LIMIT = 1e-3
# Greatest distance from a home to another home in units of 2^level, from the audit's enumeration on complete small
# spheres: 5 to 6 by the position of the home (Levels 1 to 6, every link enrolled) and 5.4 at the position of observer 0
# (Levels 7 to 9, links enrolled at 15/16 per end). The seal is one record more. Level 202 has not been run.
SEAL = {'smallest_by_position': Fraction(5), 'largest_by_position': Fraction(6),
        'at_the_position_of_observer_0': Fraction(27, 5)}
BARYONS_PER_PHOTON = 6.1e-10        # literature value, for scale only; no normalised asymmetry of two counts


def sha256(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()


def flat_count(r):
    """Homes within r links of a home on the flat tiling by triangular homes, where ring r holds 3r homes."""
    return 1 + 3 * r * (r + 1) // 2


def fewest_records(homes):
    """Fewest records of a journal with that many homes, if a journal of r records holds at most flat_count(r)."""
    r = math.isqrt(2 * homes // 3)
    while flat_count(r) < homes:
        r += 1
    while flat_count(r - 1) >= homes:
        r -= 1
    return r


def normal_two_sided(z):
    return math.erfc(abs(z) / math.sqrt(2))


def gamma_q(a, x):
    """Regularized upper incomplete gamma function Q(a, x)."""
    if x <= 0:
        return 1.0
    if x < a + 1:
        term = total = 1.0 / a
        n = a
        for _ in range(100000):
            n += 1
            term *= x / n
            total += term
            if abs(term) < abs(total) * 1e-16:
                break
        return 1.0 - total * math.exp(-x + a * math.log(x) - math.lgamma(a))
    tiny = 1e-300
    b = x + 1 - a
    c = 1 / tiny
    d = 1 / b
    h = d
    for i in range(1, 100000):
        an = -i * (i - a)
        b += 2
        d = an * d + b
        d = tiny if abs(d) < tiny else d
        c = b + an / c
        c = tiny if abs(c) < tiny else c
        d = 1 / d
        delta = d * c
        h *= delta
        if abs(delta - 1) < 1e-16:
            break
    return math.exp(-x + a * math.log(x) - math.lgamma(a)) * h


def share(name, hits, total, p):
    expected = total * p
    sd = math.sqrt(total * p * (1 - p))
    z = (hits - expected) / sd
    return {'test': name, 'kind': 'share', 'hits': hits, 'total': total, 'predicted_share': str(p),
            'observed_share': hits / total, 'expected': float(expected), 'z': z, 'p_value': normal_two_sided(z)}


def distribution(name, counts, weights):
    total = sum(counts)
    den = sum(weights)
    chi = 0.0
    cells = 0
    rows = []
    for n, w in zip(counts, weights):
        if w == 0:
            if n:
                raise SystemExit(name + ': a count in a cell predicted empty')
            rows.append({'observed': n, 'expected': 0.0})
            continue
        e = total * w / den
        chi += (n - e) ** 2 / e
        cells += 1
        rows.append({'observed': n, 'expected': e})
    dof = cells - 1
    return {'test': name, 'kind': 'distribution', 'total': total, 'predicted': [str(Fraction(w, den)) for w in weights],
            'cells': rows, 'chi_square': chi, 'dof': dof, 'p_value': gamma_q(dof / 2, chi / 2)}


def pair(name, plus, minus):
    total = plus + minus
    a = (plus - minus) / total
    se = 1 / math.sqrt(total)
    return {'pair': name, 'plus': plus, 'minus': minus, 'asymmetry': a, 'standard_error': se,
            'z': a / se, 'p_value': normal_two_sided(a / se)}


def main(data, out):
    paths = {name: data + '/' + name for name in TABLES}
    census, runs, beat, information, eligible = (json.load(open(paths[name])) for name in TABLES)
    for table in (census, beat, information, eligible):
        assert table['manifest_sha256'] == MANIFEST and table['run'] == 'level202-r13952'
    assert runs['manifest_sha256'] == MANIFEST

    # E1 · extent
    histories = [h['productive_ticks'] for h in runs['histories']]
    assert max(histories) == RECORDS
    heard = max(runs['histories'], key=lambda h: h['productive_ticks'])['origins']      # journal of observer 0
    sealed = {s['level']: s for s in sorted(runs['spheres'], key=lambda s: s['level']) if 'seal' in s}
    assert all(s['seal'] == 6 * 2 ** level for level, s in sealed.items())
    shares = {level: Fraction(s['origins'], s['owners']) for level, s in sealed.items()}     # homes a sealed journal holds
    sphere_owners = 20 * 4 ** LEVEL
    reporting = census['reporting']
    ball = flat_count(RECORDS)
    least = fewest_records(sphere_owners)
    unit = 2 ** LEVEL
    e1 = {
        'stored_receivers': len(histories), 'records_per_stored_receiver': sorted(histories),
        'records_observer_0': RECORDS,
        'bracket_window_intervals': BRACKET, 'bracket_window_consecutive_records': BRACKET + 1,
        'owners_in_cut': census['coverage']['owners'], 'reporting_owners': reporting,
        'homes_within_13952_links_on_the_flat_tiling': ball, 'reporting_equals_that_ball': reporting == ball,
        'journal_of_observer_0': {'initial_readings': heard, 'share_of_the_reporting_homes': heard / reporting,
                                  'reporting_homes_not_arrived': reporting - heard},
        'owners_on_level_202_sphere': str(sphere_owners), 'owners_on_level_202_sphere_float': float(sphere_owners),
        'cut_share_of_sphere': census['coverage']['owners'] / sphere_owners,
        'counting_bound': {
            'premise': 'a journal of r records holds at most 1 + 3r(r+1)/2 homes, the flat count',
            'least_records_for_every_home_of_level_202': str(least), 'least_records_float': float(least),
            'least_records_in_units_of_2_to_the_202': least / unit,
            'records_of_observer_0_as_a_share_of_that': RECORDS / least,
            'share_of_the_homes_held_by_the_sealed_journals': {str(k): float(v) for k, v in shares.items()},
            'least_records_for_the_smallest_of_these_shares_float':
                float(fewest_records(math.ceil(sphere_owners * min(shares.values()))))},
        'seals_of_one_journal_at_a_vertex_home': {str(k): s['seal'] for k, s in sealed.items()},
        'seal_level_202_extrapolated_not_run': {
            'in_units_of_2_to_the_202': {k: float(v) for k, v in SEAL.items()},
            'records': {k: float(v * unit) for k, v in SEAL.items()},
            'share_held_by_observer_0': {k: float(RECORDS / (v * unit)) for k, v in SEAL.items()}},
        'under_c6_seconds': {'observer_0': RECORDS * PLANCK_TIME, 'bracket_window': BRACKET * PLANCK_TIME},
    }

    # E2 · holders at an end of a booked comparison (each holder is an end of at most one)
    primary, booked, controls = census['primary'], census['booked'], census['controls']
    ends = 2 * booked['total'] + census['one_reporting_end']['booked_slots']
    e2 = {'holders_at_an_end_of_a_booked_comparison': ends, 'share_of_the_reporting_holders': ends / reporting}

    # E3 · the declared preparation
    hist = census['signed_change_from_minus4_to_plus4']
    internal = primary['strict'] + primary['quiet'] + primary['abstained']
    assert 2 * internal + census['one_reporting_end']['primary_slots'] == 3 * reporting
    assert sum(hist['held_to_held']) == booked['held_singles']
    assert sum(hist['formed_to_partner']) == booked['original_partner']
    assert sum(hist['formed_to_third']) == booked['formed_third']
    third = hist['formed_to_third']
    partner = hist['formed_to_partner']
    held = hist['held_to_held']
    bare = hist['held_to_nonsingle']
    tests = [
        share('E3a abstained share of internal comparisons', primary['abstained'], internal, Fraction(31, 256)),
        share('E3b moving share of strict comparisons', primary['moving'], primary['strict'], Fraction(1, 2)),
        distribution('E3c transfers between two held singles', held, [3, 1, 0, 3, 11, 3, 0, 1, 3]),
        distribution('E3d transfers between a held single and a home without a single', bare,
                     [3, 1, 0, 3, 2, 0, 0, 1, 0]),
        share('E3e formed stock to its partner: share of -3', partner[1], partner[1] + partner[7], Fraction(1, 2)),
        share('E3f formed stock to a third home: share of +1 among +1 and +4', third[5], third[5] + third[8], Fraction(1, 2)),
        share('E3f formed stock to a third home: share of -3 among -3 and +3', third[1], third[1] + third[7], Fraction(1, 2)),
        share('E3g third receipts: share of the lower marker', controls['third_z_lower'],
              controls['third_z_lower'] + controls['third_z_upper'], Fraction(1, 2)),
        distribution('E3h the 157 trial settings', census['acquired_trial_counts'], [1] * 157),
    ]
    assert [c for c in third if c] == [third[1], third[4], third[5], third[7], third[8]]
    lowest = min(t['p_value'] for t in tests)

    # E3 · added after the audit: prepared loads and charges (information.json), the axis of the third deliveries
    rows = {r['id']: r for r in information['rows']}
    loads, own_loads = rows['reporting']['counts'], rows['observer0']['counts']
    assert rows['reporting']['labels'] == rows['observer0']['labels'] == ['vacancy', 'single', 'double']
    assert sum(loads) == reporting and sum(own_loads) == heard
    assert loads[1] == reporting - census['terminal_status'][2] - census['coverage']['core_strict_halves']
    table = next(c for c in information['comparisons'] if c['id'] == 'initial_charge')
    assert table['y_labels'] == ['-3', '0', '1']
    charges = table['counts'][table['x_labels'].index('single')]
    assert sum(charges) == loads[1]
    counted = [eligible['counts'][k] for k in ('settled_B_1', 'settled_B_0', 'settled_B_2')]
    deliveries = controls['third_receipts_all_three_core']
    assert sum(counted) == deliveries == eligible['counts']['all_three_core']
    added = [
        distribution('loads zero, one and two of the reporting holders', loads, [1, 5, 1]),
        distribution('loads zero, one and two in the journal of observer 0', own_loads, [1, 5, 1]),
        distribution('charges -3, 0 and +1 thirds of the prepared singles', charges, [1, 1, 3]),
        share('third deliveries read on the Z axis', controls['third_z_lower'] + controls['third_z_upper'], deliveries,
              Fraction(1, 3)),
    ]

    # shares of singles, vacancies and doubles among the third homes: counted (eligible.json), and inferred from the
    # five transfer classes under the preparation that E3 tests
    n3 = sum(third)
    singles = (third[5] + third[8]) / 0.6 / n3
    doubles = 2 * (third[1] / n3 - singles / 10)
    vacancies = 2 * (third[7] / n3 - singles / 10)
    kinds = ('singles', 'vacancies', 'doubles')
    third_homes = {'counted': {'deliveries': deliveries, **dict(zip(kinds, counted))},
                   'counted_shares': {k: n / deliveries for k, n in zip(kinds, counted)},
                   'shares_inferred_from_the_transfer_classes': dict(zip(kinds, (singles, vacancies, doubles)))}

    # E4 · asymmetries. Conjugate means exchanged by a symmetry of the registered draws: issuer with receiver, upper with
    # lower, or vacancy with double. The expected asymmetry of every pair is zero.
    pairs = [
        pair('held to held, +4 against -4', held[8], held[0]),
        pair('held to held, +3 against -3', held[7], held[1]),
        pair('held to held, +1 against -1', held[5], held[3]),
        pair('held single to a home without a single, -1 against -4', bare[3], bare[0]),
        pair('held single to a home without a single, +3 against -3', bare[7], bare[1]),
        pair('formed to partner, +3 against -3', partner[7], partner[1]),
        pair('formed to third, +3 against -3', third[7], third[1]),
        pair('formed to third, +4 against +1', third[8], third[5]),
        pair('third receipts, upper against lower marker', controls['third_z_upper'], controls['third_z_lower']),
    ]
    contrast = pair('vacancy against double as the receiver of a held single', bare[3] + bare[7], bare[0] + bare[1])
    largest = max(sum((p['plus'], p['minus'])) for p in pairs)
    e4 = {'expected_asymmetry_of_every_pair': 0, 'pairs': pairs, 'added_after_the_audit': contrast,
          'largest_paired_count': largest, 'three_standard_errors_at_largest': 3 / math.sqrt(largest),
          'largest_z_in_size': max(abs(p['z']) for p in pairs),
          'resolved': [p['pair'] for p in pairs if abs(p['z']) > 3],
          'for_scale': {'baryons_per_photon': BARYONS_PER_PHOTON,
                        'paired_records_for_an_asymmetry_of_that_size_at_three_standard_errors': 9 / BARYONS_PER_PHOTON ** 2}}

    # E5 · frequency resolution
    lines = sorted({round(p['gap'], 12) for p in beat['panels'].values()})
    per_record = [g / 2 for g in lines]
    gaps = sorted(b - a for a, b in zip(per_record, per_record[1:]))
    e5 = {'resolution_rad_per_record': {'13952_records': 2 * math.pi / RECORDS, '2781_records': 2 * math.pi / BRACKET},
          'published_lines_rad_per_two_counts': lines, 'published_lines_rad_per_count': per_record,
          'smallest_difference_of_two_lines_rad_per_two_counts': 2 * gaps[0],
          'smallest_difference_of_two_lines_rad_per_count': gaps[0],
          'two_pi_over_the_smallest_difference_in_counts': 2 * math.pi / gaps[0],
          'whole_counts_needed_for_the_smallest_difference': math.ceil(2 * math.pi / gaps[0]),
          'whole_sweeps_needed_for_the_smallest_difference': math.ceil(math.pi / gaps[0]),
          'sweeps_per_window_of_the_published_reading': beat['sweeps_per_window'],
          'lines_separable_in_13952_records': all(g > 2 * math.pi / RECORDS for g in gaps),
          'lines_separable_in_2781_records': all(g > 2 * math.pi / BRACKET for g in gaps)}

    # E6 · the declared code: sum of T3 squared over sum of Q squared on the five levels
    q = [Fraction(1, 3)] * 3 + [Fraction(0), Fraction(-1)]
    t3 = [Fraction(0)] * 3 + [Fraction(1, 2), Fraction(-1, 2)]
    e6 = {'charges_of_the_five_levels': [str(x) for x in q], 'sum_of_charges': str(sum(q)),
          'weak_third_components': [str(x) for x in t3],
          'ratio_sum_t3_squared_over_sum_q_squared': str(sum(x * x for x in t3) / sum(x * x for x in q)),
          'three_colours_plus_one_lower': str(3 * q[0] + q[4])}

    result = {
        'schema': 'oph.early-slice.v2', 'run': census['run'], 'release': census['release'], 'manifest_sha256': MANIFEST,
        'inputs_sha256': {name: sha256(path) for name, path in paths.items()},
        'method_sha256': sha256(__file__.rsplit('/', 1)[0] + '/METHOD.md') if '/' in __file__ else sha256('METHOD.md'),
        'E1_extent': e1, 'E2_kind_of_record': e2,
        'E3_declared_preparation': {'criterion_p_value': P_LIMIT, 'tests': tests, 'lowest_p_value': lowest,
                                    'reading': 'declared preparation within sampling error' if lowest > P_LIMIT else 'deviation',
                                    'added_after_the_audit': added, 'third_homes': third_homes},
        'E4_asymmetry': e4, 'E5_frequency': e5, 'E6_declared_code': e6,
    }
    json.dump(result, open(out, 'w'), indent=1)
    print(json.dumps({k: result[k] for k in ('E1_extent', 'E2_kind_of_record', 'E4_asymmetry', 'E5_frequency', 'E6_declared_code')},
                     indent=1))
    for t in tests + added:
        print(t['test'], '| z' if t['kind'] == 'share' else '| chi2', round(t.get('z', t.get('chi_square')), 3),
              '| dof', t.get('dof', '-'), '| p', round(t['p_value'], 4))
    print('third homes, counted shares', [round(x, 5) for x in third_homes['counted_shares'].values()])


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
