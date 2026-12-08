#!/usr/bin/env python3
"""Exact native-field attachment audits and complete predicted pointer laws.

--write creates deterministic receipts. --verify reads and recomputes only.
Quantum apparatus assumptions and the operator proof are in quadratic.md.
The charge readout is consulted only in the final, independent comparison.
"""
from __future__ import annotations
import argparse
import cmath
from fractions import Fraction as F
import gzip
import hashlib
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
H, KAPPA = F(1, 3), F(18)
NATIVE_WORD = ('A', 'U_dagger', 'A_dagger', 'U', 'T',
               'U_dagger', 'A', 'U', 'A_dagger', 'T_dagger')
NAMES = ('vacancy', 'colour-1', 'colour-2', 'colour-3',
         'weak-upper', 'weak-lower', 'weak-double')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encoded(data):
    return (json.dumps(data, indent=2, sort_keys=True, allow_nan=False) + '\n').encode()


def compact(data):
    return (json.dumps(data, separators=(',', ':'), sort_keys=True, allow_nan=False) + '\n').encode()


def deterministic_gzip(data):
    # Fix the OS header byte as well as the timestamp across Python releases.
    output = bytearray(gzip.compress(data, compresslevel=9, mtime=0))
    output[9] = 255
    return bytes(output)


def fr(x):
    return str(x if isinstance(x, F) else F(x))


def vec(xs):
    return [F(x) for x in xs]


def add(a, b):
    return [x + y for x, y in zip(a, b)]


def scale(k, a):
    return [k * x for x in a]


def dot(a, b):
    return sum((x * y for x, y in zip(a, b)), F(0))


def cuts(D, e):
    return [dot(row, e) for row in D]


def field_step(e, b, C, inverse=False):
    """Independent exact transcription of ElectricField.step, including order."""
    e, b = e[:], b[:]
    if inverse:
        for v, magnetic in zip(C, b):
            e = add(e, scale(-H * magnetic, v))
        b = [magnetic + H * dot(v, e) for v, magnetic in zip(C, b)]
    else:
        b = [magnetic - H * dot(v, e) for v, magnetic in zip(C, b)]
        for v, magnetic in zip(C, b):
            e = add(e, scale(H * magnetic, v))
    return e, b


def central_example(D, e):
    # An intentionally nonlinear Gauss-sector term. The proof cancels every
    # function c, not only this finite test function.
    g = cuts(D, e)
    return sum((F(i + 1, 7) * x**3 + F(2 * i + 1, 11) * x**2
                for i, x in enumerate(g)), F(0))


def energy(D, e):
    return dot(e, e) / 2 + central_example(D, e)


def actual_four_corner_phase(D, e, delta, pump):
    # No stock charge or charge-phase operation enters this calculation.
    # This is the electric-factor comparison used in the full-step theorem.
    four_corners = (energy(D, add(add(e, delta), pump))
                    - energy(D, add(e, pump))
                    - energy(D, add(e, delta)) + energy(D, e))
    return -H * four_corners / KAPPA


def angular_distance(a, b):
    return abs(cmath.phase(a / b))


def pointer_law(angle, quadrature, dephased=False):
    """Complete retained outcome law for the declared final pointer instrument."""
    refusal_stages = ('prepare', 'loop', 'recombine', 'read')
    if dephased:
        outcomes = [{'path': path, 'pointer': pointer, 'probability': 0.25}
                    for path in (0, 1) for pointer in (0, 1)]
    else:
        component = math.cos(angle) if quadrature == 'X' else math.sin(angle)
        p0 = min(1.0, max(0.0, (1 + component) / 2))
        outcomes = [{'pointer': 0, 'probability': p0},
                    {'pointer': 1, 'probability': 1 - p0}]
    outcomes += [{'refusedAt': stage, 'probability': 0.0}
                 for stage in refusal_stages]
    assert abs(sum(o['probability'] for o in outcomes) - 1) < 2e-15
    assert all(0 <= o['probability'] <= 1 for o in outcomes)
    return outcomes


def phasor_from_two_complete_laws(x_law, y_law):
    # This reconstruction consumes pointer probabilities, not current labels.
    def expectation(law):
        return sum((1 if o.get('pointer') == 0 else -1) * o['probability']
                   for o in law if 'pointer' in o)
    return complex(expectation(x_law), expectation(y_law))


def winding_from_laws(laws, endpoint_tolerance=0.03, max_arc=0.25):
    """A finite-record diagnostic with its explicit short-closing-arc contract.

    The exact compact topology is proved in quantization.md. These 114 samples
    test the certified circle interpolation; finite data alone cannot prohibit
    an extra winding between samples. No source charge is an input here.
    """
    z = [phasor_from_two_complete_laws(pair['X'], pair['Y']) for pair in laws]
    visibility_error = max(abs(abs(a) - 1) for a in z)
    adjacent = [cmath.phase(b / a) for a, b in zip(z, z[1:])]
    closure_error = abs(z[-1] - z[0])
    admissible = (visibility_error < 1e-12 and closure_error < endpoint_tolerance
                  and max(map(abs, adjacent), default=0) < max_arc)
    result = {'samples': len(z), 'visibilityError': visibility_error,
              'endpointDistance': closure_error,
              'maximumAdjacentArcRadians': max(map(abs, adjacent), default=0),
              'endpointTolerance': endpoint_tolerance,
              'adjacentArcBound': max_arc,
              'shortClosureAdmitted': admissible}
    if admissible:
        turn = sum(adjacent) + cmath.phase(z[0] / z[-1])
        winding = round(turn / (2 * math.pi))
        assert abs(turn / (2 * math.pi) - winding) < 1e-12
        result['inferredWinding'] = winding
        result['totalArgumentRadians'] = turn
    else:
        result['inferredWinding'] = None
    return result


def pi_interval(terms=40):
    def atan_bounds(inv):
        subtotal = sum((F((-1)**j, (2*j+1) * inv**(2*j+1))
                        for j in range(terms)), F(0))
        next_term = F((-1)**terms, (2*terms+1) * inv**(2*terms+1))
        return min(subtotal, subtotal+next_term), max(subtotal, subtotal+next_term)
    a0, a1 = atan_bounds(5)
    b0, b1 = atan_bounds(239)
    return 16*a0 - 4*b1, 16*a1 - 4*b0


def generate():
    compressed_source = (HERE / 'native_source.json.gz').read_bytes()
    raw_source = gzip.decompress(compressed_source)
    source = json.loads(raw_source)
    C = [vec(v) for v in source['geometry']['faceIncidence']]
    D = [vec(v) for v in source['geometry']['divergence']]
    edges = source['geometry']['edges']
    target = source['geometry']['targetEdgeIndex']
    off_face = source['geometry']['offFaceEdgeIndex']
    v = C[0]
    assert v[target] == 1 and v[off_face] == 0
    assert all(dot(row, column) == 0 for row in D for column in C)
    exchanges = {tuple(c['input']): c['terms'][0] for c in source['columns']
                 if c['operation'] == 'exchange'}
    assert len(exchanges) == 49
    assert all(t['amplitudeHalves'] == 2 and t['coin'] is None for t in exchanges.values())
    backgrounds = source['backgrounds']
    source_hashes = {'native_source.json.gz': digest(compressed_source),
                     'native_source_uncompressed': digest(raw_source),
                     'study.py': digest(Path(__file__).read_bytes())}

    # All emitted branches, including strict four-branch births, are compared
    # term by term against the actual field translation. Field phases depend
    # only on before/after electric readings and face incidence.
    covariance = []
    for background in backgrounds:
        e = vec(background['electric'])
        for face_index, face in enumerate(C):
            for orientation in (1, -1):
                for column in source['columns']:
                    norm = F(0)
                    for term_index, term in enumerate(column['terms']):
                        amplitude = F(term['amplitudeHalves'], 2)
                        norm += amplitude**2
                        after = e[:]
                        after[target] += orientation * F(term['changeThirds'])
                        phase_exponent = dot(face, after) - dot(face, e)
                        expected = face[target] * orientation * F(term['changeThirds'])
                        assert phase_exponent == expected
                        covariance.append({'background': background['label'], 'face': face_index,
                            'orientation': orientation, 'operation': column['operation'],
                            'input': column['input'], 'term': term_index,
                            'amplitude': fr(amplitude), 'output': [term['left'], term['right']],
                            'phaseExponentFromField': fr(phase_exponent),
                            'coin': term['coin'], 'collar': term['collar']})
                    assert norm == 1

    # Independent replay of the actual rational field step on all retained
    # intermediate backgrounds. This checks order as well as reversibility.
    native_step_checks = []
    for before, after in zip(source['faceSteps'], source['faceSteps'][1:]):
        e, b = field_step(vec(before['electric']), vec(before['magnetic']), C)
        assert list(map(fr, e)) == after['electric']
        assert list(map(fr, b)) == after['magnetic']
        back_e, back_b = field_step(e, b, C, inverse=True)
        assert list(map(fr, back_e)) == before['electric']
        assert list(map(fr, back_b)) == before['magnetic']
        native_step_checks.append({'step': after['step'], 'forwardMatched': True, 'inverseMatched': True})

    # Return of the complete affine field trajectory and the exact scalar from
    # four energy corners. The regular-field operator proof supplies the
    # noncommuting magnetic factors; we do not interpret these means as joint
    # sharp E/B quantum states.
    loops = []
    for seam, control in ((target, 'incident'), (off_face, 'nonincident-null')):
        for background in backgrounds:
            for pair, first_term in exchanges.items():
                for orientation in (1, -1):
                    for pump_sign in (1, -1):
                        e0, b0 = vec(background['electric']), vec(background['magnetic'])
                        e, b, material = e0[:], b0[:], pair
                        delta = [F(0)] * len(edges)
                        delta[seam] = orientation * F(first_term['changeThirds'])
                        pump = scale(F(3 * pump_sign), v)
                        trace = []
                        for op in NATIVE_WORD:
                            if op in ('A', 'A_dagger'):
                                term = exchanges[material]
                                e[seam] += orientation * F(term['changeThirds'])
                                material = (term['left'], term['right'])
                            elif op == 'T':
                                e = add(e, pump)
                            elif op == 'T_dagger':
                                e = add(e, scale(-1, pump))
                            else:
                                e, b = field_step(e, b, C, inverse=op == 'U_dagger')
                            trace.append({'operation': op, 'material': list(material),
                                          'electric': list(map(fr, e)), 'magnetic': list(map(fr, b))})
                        assert (e, b, material) == (e0, b0, pair)
                        phase = actual_four_corner_phase(D, e0, delta, pump)
                        expected = -H * dot(pump, delta) / KAPPA
                        assert phase == expected
                        if control == 'nonincident-null':
                            assert phase == 0
                        loops.append({'control': control, 'background': background['label'],
                            'input': list(pair), 'orientation': orientation, 'pumpSign': pump_sign,
                            'sourceCurrent': fr(first_term['changeThirds']),
                            'phaseRadiansPerWord': fr(phase), 'allFieldsAndMaterialReturned': True,
                            'gaussSectorTermCancelled': True, 'trace': trace})

    primitive = []
    for stock in range(7):
        term = exchanges[(stock, 0)]
        delta = [F(0)] * len(edges)
        delta[target] = F(term['changeThirds'])
        phase = actual_four_corner_phase(D, vec(backgrounds[0]['electric']), delta, scale(F(3), v))
        primitive.append({'stock': stock, 'name': NAMES[stock],
                          'fieldIncrement': fr(delta[target]), 'phaseRadiansPerWord': fr(phase)})

    # Relative phase is retained by the full source-dressed active/parked code.
    # Routing transports one and the same stock and is coherently uncomputed.
    # The field loop is NOT quantum-controlled by a booking bit.
    sectors = [{'id': p['name'], 'sourceStocks': [p['stock']],
                'phase': F(p['phaseRadiansPerWord']), 'kind': 'native-primitive'} for p in primitive]
    colour_phase = sum((F(primitive[s]['phaseRadiansPerWord']) for s in (1, 2, 3)), F(0))
    sectors += [{'id': 'colour-singlet-triple', 'sourceStocks': [1, 2, 3],
                 'phase': colour_phase, 'kind': 'finite-tensor-sector',
                 'scope': 'antisymmetric colour tensor; all six signed permutations have the same phase'},
                {'id': 'half-current-comparison', 'sourceStocks': None,
                 'phase': -H * F(3) * F(3, 2) / KAPPA,
                 'kind': 'changed-lift-control',
                 'scope': 'representable rational field translation 3/2; not a native daughter'},
                {'id': 'two-half-total-comparison', 'sourceStocks': None,
                 'phase': -H * F(3) * F(3) / KAPPA,
                 'kind': 'changed-lift-control',
                 'scope': 'two hypothetical half-current translations; collective response alone matches the parent'},
                {'id': 'pump-omitted-null', 'sourceStocks': [5], 'phase': F(0),
                 'kind': 'booked-null', 'scope': 'omit T and its inverse, leaving K K dagger'},
                {'id': 'nonincident-edge-null', 'sourceStocks': [5], 'phase': F(0),
                 'kind': 'native-geometry-null', 'scope': 'target edge outside the face and every pump owner'}]
    periods = list(range(114)) + [377, 3883, 8520]
    journals = []
    tomography = {}
    for sector in sectors:
        coherent_laws = []
        for n in periods:
            phase = sector['phase'] * n
            pair = {quadrature: pointer_law(float(phase), quadrature) for quadrature in ('X', 'Y')}
            if n < 114:
                coherent_laws.append(pair)
            # Means, not joint sharp E/B values: the regular Gaussian can have
            # covariance kappa/2 I in canonical (q,Phi); the theorem does not
            # depend on that covariance or on any untouched reference.
            for background in backgrounds:
                for quadrature in ('X', 'Y'):
                    for dephased in (False, True):
                        law = pointer_law(float(phase), quadrature, dephased)
                        journals.append({'sector': sector['id'], 'sectorKind': sector['kind'],
                            'meanPreparation': background['label'], 'repetitions': n,
                            'quadrature': quadrature,
                            'pathPublishedBeforeRecombination': dephased,
                            'phaseRadians': fr(phase),
                            'outcomes': law})
        tomography[sector['id']] = winding_from_laws(coherent_laws)
    for stock in range(7):
        inferred = tomography[NAMES[stock]]['inferredWinding']
        assert inferred is not None
        assert inferred == -int(F(primitive[stock]['fieldIncrement']))
    assert tomography['colour-singlet-triple']['inferredWinding'] == 3
    assert tomography['half-current-comparison']['inferredWinding'] is None
    assert tomography['two-half-total-comparison']['inferredWinding'] == -3

    # The source field itself is not an integer rotor. The native two-face
    # eigenmode has exact denominators 9**n while its cut readings stay fixed.
    denominators = []
    p_previous, p_current = 1, 4
    for step, snap in enumerate(source['faceSteps']):
        if step == 0:
            p = 1
        elif step == 1:
            p = 4
        else:
            p_previous, p_current = p_current, 13*p_current - 81*p_previous
            p = p_current
        coefficient = F(p, 9**step)
        expected = scale(coefficient, add(C[0], C[1]))
        assert expected == vec(snap['electric'])
        assert coefficient.denominator == 9**step and p % 3 == 1
        denominators.append({'step': step, 'coefficient': fr(coefficient),
                             'reducedDenominator': coefficient.denominator})

    # Exact alternating-series pi enclosure and complete-law error bounds.
    pi_lo, pi_hi = pi_interval()
    assert float(pi_lo) == float(pi_hi) == math.pi
    centre_approximations = []
    for n, k in ((377, 3), (3883, 34), (8520, 75)):
        target_turns = F(3*k + 1, 3)
        low = F(n, 18) - 2 * target_turns * pi_hi
        high = F(n, 18) - 2 * target_turns * pi_lo
        error = max(abs(low), abs(high))
        primitive_bound = 3 * error
        half_limit = 1 if k % 2 else -1
        half_angle = -F(n, 12)
        centre_approximations.append({'repetitions': n, 'integerTurns': k,
            'angleErrorInterval': [fr(low), fr(high)],
            'absoluteAngleErrorUpper': fr(error),
            'primitiveOperatorErrorUpper': fr(primitive_bound),
            'conditionedCompleteOutcomeTVUpper': fr(primitive_bound),
            'bookedExchanges': 24 * n, 'fieldStepsOrInverses': 4 * n,
            'halfControlLimit': half_limit,
            'halfControlXPointerZero': pointer_law(float(half_angle), 'X')[0]['probability'],
            'halfControlPhaseErrorUpper': fr(F(3, 2) * error)})
    # Exact 1-cos(x) <= x^2/2 gives separation of the local half controls,
    # conditioned on their different declared repetition settings.
    first, second = centre_approximations[:2]
    e1 = F(first['halfControlPhaseErrorUpper'])
    e2 = F(second['halfControlPhaseErrorUpper'])
    half_x_tv_lower = 1 - (e1*e1 + e2*e2)/4
    assert half_x_tv_lower > F(999999, 1000000)

    # Only here consult the independent matter-side readout. It is a check of
    # current/charge attachment, not an input to phase generation or topology.
    readout = source['independentMatterReadoutThirds']
    attachment = []
    for p in primitive:
        matched_excess = F(readout[p['stock']] - readout[0], 3)
        field_excess = -F(p['fieldIncrement'])/3
        phase_winding = tomography[p['name']]['inferredWinding']
        assert matched_excess == field_excess == F(phase_winding, 3)
        attachment.append({'stock': p['stock'], 'name': p['name'],
                           'relativeChargeInElectronUnits': fr(field_excess),
                           'pointerInferredWinding': phase_winding,
                           'independentMatterReadoutAgreed': True})
    assert all(F(readout[1], 3) == F(readout[s], 3) for s in (2, 3))
    assert attachment[5]['relativeChargeInElectronUnits'] == '-1'

    apparatus = {
        'status': 'new commissioned model apparatus; predicted complete laws, not an archived phase acquisition',
        'quantumFieldInput': 'regular canonical field, [q_f,Phi_g]=i kappa delta_fg, source Maxwell symplectic step and inverse; central Gauss-sector phase arbitrary',
        'h': fr(H), 'kappa': fr(KAPPA), 'pumpMagnitude': '3',
        'operatorWord': 'T† A† U A U† T U A† U† A',
        'chronologicalPrimitiveWord': list(NATIVE_WORD),
        'oneWordBudget': {'nativeExchanges': 24, 'fieldStepsOrInverses': 4},
        'reference': 'same-stock active/parked joint matter-field code, source-defined two-swap transport and exact inverse; fixed unconditional loop',
        'codePreparation': 'commissioned coherent route preparation and matched full-code recombiner; not inferred from observable completeness',
        'parkedOwner': source['referencePath']['parkedOwner'],
        'activeOwner': source['pump']['owners']['a'],
        'finalPointerObserver': source['pump']['owners']['a'],
        'routePointerLabels': {'0': 'parked; apply the two-swap outward route',
                               '1': 'active; leave the stock at a'},
        'quadratureOutcomeLabels': {'0': 'Pauli eigenvalue +1', '1': 'Pauli eigenvalue -1',
                                    'Y': 'matrix [[0,-i],[i,0]] in parked/active order'},
        'pointerReadout': 'X or Y of the retained neutral route pointer; every refusal stage retained',
        'phaseRule': 'p0(X)=(1+cos(phi))/2; p0(Y)=(1+sin(phi))/2',
        'dephasingControl': 'publish the active/parked path before recombination; all four path/final-pointer outcomes have probability 1/4',
        'fieldStateScope': 'arbitrary normalizable regular-field states and retained references; rational E/B trajectories audit source means only',
        'approximationScope': 'norm-to-TV comparisons condition on the declared booking and compare the same subsequent measurement; protocol metadata are retained',
        'windingScope': 'finite samples test the certified short-arc interpolation; the exact compact closure and generated daughter domain are proved separately',
    }
    audits = {'schema': 'ldc.row1-field-audit.v1', 'sourceHashes': source_hashes,
              'covariance': covariance, 'nativeFieldStepChecks': native_step_checks,
              'returnedLoops': loops, 'fullFieldDenominatorWitness': denominators}
    records = {'schema': 'ldc.row1-field-journals.v1', 'sourceHashes': source_hashes,
               'apparatus': apparatus, 'sectors': [{k: fr(value) if isinstance(value, F) else value
                    for k, value in sector.items()} for sector in sectors],
               'journals': journals}
    audit_raw, records_raw = compact(audits), compact(records)
    audit_gz, records_gz = deterministic_gzip(audit_raw), deterministic_gzip(records_raw)
    summary = {'schema': 'ldc.row1-field-study.v1', 'sourceHashes': source_hashes,
        'apparatus': apparatus,
        'counts': {'nativeSourceColumns': len(source['columns']),
                  'nativeSourceTerms': sum(len(c['terms']) for c in source['columns']),
                  'nativePumpCases': len(source['pump']['cases']),
                  'nativeReferencePathCases': len(source['referencePath']['cases']),
                  'exactCovarianceCases': len(covariance),
                  'exactReturnedLoopCases': len(loops),
                  'nativeFieldStepAndInverseChecks': len(native_step_checks),
                  'journalSettings': len(journals),
                  'retainedTerminalOutcomes': sum(len(j['outcomes']) for j in journals)},
        'primitiveSourceCurrents': primitive,
        'fieldPhaseMatterAttachment': attachment,
        'pointerWindingDiagnostics': tomography,
        'finiteCentreApproximations': centre_approximations,
        'halfControlConditionedXTVLower': fr(half_x_tv_lower),
        'piEnclosure': {'method': 'Machin identity with 40 alternating-series terms for each arctangent',
                        'lower': fr(pi_lo), 'upper': fr(pi_hi)},
        'fullFieldDenominatorWitness': denominators,
        'artifacts': {
            'audit.json.gz': {'compressedSha256': digest(audit_gz), 'uncompressedSha256': digest(audit_raw)},
            'records.json.gz': {'compressedSha256': digest(records_gz), 'uncompressedSha256': digest(records_raw)}}}
    return summary, audit_gz, records_gz


def verify():
    summary, audit, records = generate()
    assert json.loads((HERE / 'result.json').read_bytes()) == summary, 'result.json differs'
    assert gzip.decompress((HERE / 'audit.json.gz').read_bytes()) == gzip.decompress(audit), 'audit receipt differs'
    assert gzip.decompress((HERE / 'records.json.gz').read_bytes()) == gzip.decompress(records), 'journal receipt differs'
    # Compressed hashes are meaningful provenance too, not just decompressed data.
    assert digest((HERE / 'audit.json.gz').read_bytes()) == summary['artifacts']['audit.json.gz']['compressedSha256']
    assert digest((HERE / 'records.json.gz').read_bytes()) == summary['artifacts']['records.json.gz']['compressedSha256']
    return summary['counts']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--write', action='store_true')
    group.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    if args.verify:
        print(json.dumps(verify(), indent=2))
    else:
        summary, audit, records = generate()
        (HERE / 'audit.json.gz').write_bytes(audit)
        (HERE / 'records.json.gz').write_bytes(records)
        (HERE / 'result.json').write_bytes(encoded(summary))
        print(json.dumps(summary['counts'], indent=2))


if __name__ == '__main__':
    main()
