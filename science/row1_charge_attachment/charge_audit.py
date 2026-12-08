#!/usr/bin/env python3
"""Exact row-1 charge-identification audit of the public LDC source.

Uses source output columns; no private manuscript source and no assumed charge
table is used to solve the conservation constraints or infer the table. Source
charge writes are retained separately from matter amplitudes throughout.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import sympy as S


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def count_vector(a, b):
    v = [0] * 7
    v[a] += 1
    v[b] += 1
    return S.Matrix([v])


def conservation_rows(columns):
    out = []
    for col in columns:
        before = count_vector(*col['input'])
        for term in col['terms']:
            out.append(count_vector(term['left'], term['right']) - before)
    return S.Matrix.vstack(*out)


def encode(x):
    if isinstance(x, dict):
        return {k: encode(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [encode(v) for v in x]
    if isinstance(x, S.MatrixBase):
        return [[str(v) for v in row] for row in x.tolist()]
    if isinstance(x, S.Basic):
        return str(x)
    return x


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--ldc-root', type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument('--out', type=Path, default=Path(__file__).parent)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--write',action='store_true',help='Write computed source terms and audit receipt.')
    mode.add_argument('--verify',action='store_true',help='Recompute and compare retained artifacts (default).')
    args = parser.parse_args()
    root = args.ldc_root.resolve()
    base = Path(__file__).resolve().parent
    raw = json.loads(subprocess.check_output(
        ['node', str(base/'export_source.mjs'), str(root)], text=True))
    native, joined = raw['native'], raw['joined']
    C_native, C_joined = conservation_rows(native), conservation_rows(joined)
    C = C_native.col_join(C_joined)
    assert C_native.rank() == C_joined.rank() == C.rank() == 1
    q = S.symbols('qv qc1 qc2 qc3 qu qd qdouble')
    qs = S.Matrix(q)
    nonzero = sorted(set(tuple(row) for row in C.tolist()) - {(0,)*7})
    assert nonzero == [(-1,0,0,0,1,1,-1)]
    bare = list(S.linsolve((C, S.zeros(C.rows, 1)), q))[0]

    # The three stated calibrations are additional rows, never inferred from C.
    vacuum = S.Matrix([[1,0,0,0,0,0,0]])
    colour = S.Matrix([[0,1,-1,0,0,0,0],[0,0,1,-1,0,0,0]])
    weak_gap = S.Matrix([[0,0,0,0,-1,1,0]])
    A = C.col_join(vacuum).col_join(colour).col_join(weak_gap)
    rhs = S.zeros(A.rows,1); rhs[-1,0] = -1
    normalized = list(S.linsolve((A,rhs),q))[0]
    assert A.rank() == 5
    c,t = S.symbols('c t', real=True)
    family = S.Matrix([0,c,c,c,t,t-1,2*t-1])
    assert A*family == rhs
    # Bare constraints admit the literal hypercharge half split. Weak-gap
    # calibration excludes it; the t=1/2 family survives that calibration.
    hypercharge = S.Matrix([0,S.Rational(1,3),S.Rational(1,3),S.Rational(1,3),
                           -S.Rational(1,2),-S.Rational(1,2),-1])
    assert C*hypercharge == S.zeros(C.rows,1)
    assert (weak_gap*hypercharge)[0] == 0
    half = family.subs({t:S.Rational(1,2),c:S.Rational(5,6)})
    assert A*half == rhs
    q0 = family.subs({t:0,c:S.Rational(1,3)})
    loads = S.Matrix([0,1,1,1,1,1,2])
    colours = S.Matrix([0,1,1,1,0,0,0])
    assert family == q0+t*loads+(c-t-S.Rational(1,3))*colours
    assert C*loads == S.zeros(C.rows,1)
    assert C*colours == S.zeros(C.rows,1)
    weak_loads = loads-colours
    assert C*weak_loads == S.zeros(C.rows,1)
    # Additional relative colour calibration, not branch conservation.
    relative = S.Matrix([[0,1,0,0,-1,0,0]])
    B = A.col_join(relative); rhs_B = rhs.col_join(S.Matrix([S.Rational(1,3)]))
    assert B.rank() == 6 and B*(q0+t*loads) == rhs_B
    trace = S.Matrix([[0,1,1,1,1,1,0]])
    assert (trace*(q0+t*loads))[0] == 5*t
    assert B.col_join(trace).rank() == 7

    # Recover current differences from WASM output, independently of JS/Rust
    # CHARGE_THIRDS declarations. Use vacancy to define a zero of *excess*.
    by_key = {(col['operation'],*col['input']):col for col in native}
    def delta(operation, a, b):
        terms=by_key[(operation,a,b)]['terms']
        assert len(terms)==1
        return S.Integer(terms[0]['changeThirds'])
    dnull = delta('withhold',4,0)
    du = delta('exchange',4,0)
    dd = delta('exchange',5,0)
    dc = delta('exchange',1,0)
    gain = dd-du
    assert gain != 0
    inferred_t = (dnull-du)/gain
    inferred_c = (dnull-dc)/gain
    inferred = family.subs({t:inferred_t,c:inferred_c})
    assert inferred_t == 0 and inferred_c == S.Rational(1,3)
    assert gain == 3
    residuals=[]
    for col in native:
        a,b=col['input']
        for term in col['terms']:
            predicted=gain*(inferred[term['left']]-inferred[a])
            residuals.append(S.Integer(term['changeThirds'])-predicted)
            assert residuals[-1] == 0
    # A free c needs a fourth independent setting. The one-offset shortcut uses
    # c=t+1/3 and has only three unknown coefficients.
    design_full = S.Matrix([[1,0,0,0],[1,0,-1,0],[1,1,-1,0],[1,0,0,-1]])
    # beta=(intercept, gain, gain*t, gain*c).
    observed=S.Matrix([dnull,du,dd,dc])
    beta=design_full.inv()*observed
    assert beta == S.Matrix([0,3,0,1])
    assert design_full.det() == -1
    design_offset=S.Matrix([[1,0,0],[1,0,-1],[1,1,-1]])
    assert design_offset.det() == 1
    assert design_offset[:2,:].rank() == 2
    # Held columns include reverse directions and the two unused colours.
    training={('withhold',4,0),('exchange',4,0),('exchange',5,0),('exchange',1,0)}
    held_columns=[col for col in native if (col['operation'],*col['input']) not in training]
    held_terms=sum(len(col['terms']) for col in held_columns)
    assert held_terms == len(residuals)-4
    # A common offset of a field record cancels from before/after differences.
    F,b,g,h,k=S.symbols('F b g h k', real=True)
    assert S.expand((g*(F-t)+b)-(g*F+b)) == -g*t
    # Solve all exact gain/intercept controls; no stochastic confidence claim.
    controls=[]
    for gv in [S.Rational(1,2),1,2,-1]:
        for bv in [-7,0,5]:
            for tv,cv in [(0,S.Rational(1,3)),(S.Rational(1,2),S.Rational(5,6)),(2,-3)]:
                model=S.Matrix([bv,gv,gv*tv,gv*cv])
                rec=design_full*model
                fit=design_full.inv()*rec
                assert fit==model
                assert fit[2]/fit[1]==tv and fit[3]/fit[1]==cv
                controls.append({'gain':gv,'intercept':bv,'t':tv,'c':cv,'recovered':True})

    # No claim that the unchanged-flux predicate is covariant. At F=0 a
    # double-vacancy birth has two flux outcomes 1-t and -t (one each with p=1/2).
    strict_flux=[1-t,-t]
    unchanged={}
    for tv in [S.Rational(-1),0,S.Rational(1,2),1,2]:
        values=[v.subs(t,tv) for v in strict_flux]
        unchanged[str(tv)]=sum(S.Rational(1,2) for v in values if v==0)
    assert unchanged['0']==unchanged['1']==S.Rational(1,2)
    assert unchanged['1/2']==0
    # Projectors onto two fixed-label weak words share the same one-load
    # offset, so normalized local phase is changed only by a scalar.
    Qweak=S.diag(t,t-1)
    assert Qweak-S.diag(0,-1)==t*S.eye(2)
    # A controlled FIELD ENERGY comparison at fixed reference F is not blind.
    energy_delta=S.expand(((F+1-t)**2-(F-t)**2)/2)
    assert energy_delta==F-t+S.Rational(1,2)

    # The primitive compact character admits every integer offset, including
    # different labels for the neutral weak member. It cannot choose t=0.
    compact=[]
    for tv in [-2,-1,0,1,2]:
        charge=q0+tv*loads
        assert all((3*x).q==1 for x in charge)
        assert charge[4].q==charge[5].q==charge[6].q==1
        gcd=S.igcd(*[int(3*x) for x in charge])
        assert gcd==1
        compact.append({'t':tv,'charge':list(charge),'primitive_thirds_gcd':gcd,
                        'weak_2pi_character_trivial':True})

    # Direct primary conservation in the current assignment. Booked colour
    # exchange can move thirds, so it is deliberately excluded here.
    primary=[]
    for col in native:
        if col['operation']!='repair': continue
        a,b=col['input']
        for term in col['terms']:
            dl=q0[term['left']]-q0[a]
            assert dl.q==1
            primary.append(dl)
    assert all((3*x).q==1 for x in q0)
    assert (3*S.Rational(1,2)).q!=1

    # Independent full-bay reconstruction from raw joined columns, as a
    # comparison frame only. The operative five-word reflection below uses
    # solely the native strict birth column. No other joined-write column is
    # needed for that reflection. Compare every coefficient of z**N.
    joined_by_input={tuple(col['input']):col for col in joined}
    q3=3*q0
    E=S.Matrix([[1,-1],[-1,1]])/2
    X=S.Matrix([[0,1],[1,0]])
    echo=[]
    for pair in [(6,0),(0,6)]:
        for incoming in [-3,0,3]:
            residual=q3[pair[0]]-incoming
            inputs=[(a,b,q3[a]-residual) for a in range(7) for b in range(7)
                    if q3[a]+q3[b]==-3]
            columns=[]
            for a,b,F_in in inputs:
                terms=[]
                for term in joined_by_input[(a,b)]['terms']:
                    word=(term['coin'],term['contrast'],term['left'],term['right'],
                          F_in+q3[term['left']]-q3[a])
                    amplitude=S.sympify(term['amplitude'].replace('−','-').replace('√2','sqrt(2)'))
                    terms.append((word,amplitude))
                columns.append(terms)
            outputs=sorted({word for terms in columns for word,_ in terms})
            output_idx={word:i for i,word in enumerate(outputs)}
            n,m=len(inputs),len(outputs)
            W=S.zeros(m,n)
            for j,terms in enumerate(columns):
                for word,amplitude in terms:
                    W[output_idx[word],j]+=amplitude
            assert W.T*W==S.eye(n)
            J=S.zeros(n).row_join(W.T).col_join(W.row_join(S.eye(m)-W*W.T))
            assert J.T==J and J*J==S.eye(n+m)
            labels=sorted({(term['left'],term['right'],incoming+q3[term['left']]-q3[pair[0]])
                           for term in joined_by_input[pair]['terms']},key=lambda w:(w[2]!=incoming,w[0],w[1]))
            V=S.zeros(n+m,2)
            for coin in [0,1]:
                for j,label in enumerate(labels):
                    word=(coin,loads[pair[0]]-loads[pair[1]],*label)
                    V[n+output_idx[word],j]=S.sqrt(2)/2
            assert V.T*V==S.eye(2)
            JV=J*V
            strict_index=inputs.index((pair[0],pair[1],S.Integer(incoming)))
            blank_vector=S.zeros(n+m,1)
            blank_vector[strict_index,0]=1
            birth_vector=S.zeros(n+m,1)
            for term in by_key[('repair',*pair)]['terms']:
                word=(term['coin'],term['collar'],term['left'],term['right'],
                      incoming+term['changeThirds'])
                birth_vector[n+output_idx[word],0]+=S.Rational(term['amplitudeHalves'],2)
            assert birth_vector==S.zeros(n,1).col_join(W[:,strict_index])
            assert (birth_vector.T*birth_vector)[0]==1
            assert (blank_vector.T*birth_vector)[0]==0
            difference=blank_vector-birth_vector
            Jb=S.eye(n+m)-difference*difference.T
            assert Jb.T==Jb and Jb*Jb==S.eye(n+m)
            assert Jb*blank_vector==birth_vector and Jb*birth_vector==blank_vector
            changed=Jb-S.eye(n+m)
            active=[i for i in range(n+m) if any(changed[i,j]!=0 for j in range(n+m))]
            assert len(active)==5
            assert all(changed[i,j]==0 for i in range(n+m) for j in range(n+m)
                       if i not in active or j not in active)
            JbV=Jb*V
            assert JbV==JV
            for owner in [0,1]:
                stock_indices=[word[owner] for word in inputs]+[word[2+owner] for word in outputs]
                native_charge=[q0[index] for index in stock_indices]
                assert all(qe.q==1 for qe in native_charge)
                counts=[loads[index] for index in stock_indices]
                N=S.diag(*counts)
                n_input=loads[pair[owner]]
                effective=S.eye(2)+(n_input-1)*E
                assert J*N*JV==V*effective
                assert Jb*N*JbV==V*effective
                for power in [0,1,2]:
                    selector=S.diag(*[int(count==power) for count in counts])
                    coefficient=(E if power==n_input else S.zeros(2))+(S.eye(2)-E if power==1 else S.zeros(2))
                    assert J*selector*JV==V*coefficient
                    assert Jb*selector*JbV==V*coefficient
                parity=S.diag(*[(-1)**count for count in counts])
                assert J*parity*JV==-V*X
                assert Jb*parity*JbV==-V*X
                echo.append({'input':list(pair),'incoming_thirds':incoming,'owner_end':owner,
                             'input_load':n_input,'blank_dimension':n,'written_dimension':m,
                             'charge_on_bay_integral':True,'load_intertwiner':True,
                             'all_three_polynomial_coefficients':True,'parity_is_minus_X':True,
                             'operative_echo':'strict-column reflection Jb=I-(b-beta)(b-beta)^T',
                             'strict_column_from_native_kernel':True,
                             'strict_reflection_active_words':len(active),
                             'strict_reflection_involution':True,
                             'strict_reflection_fixes_outside_five_words':True,
                             'strict_reflection_equals_full_echo_on_code':True,
                             'strict_reflection_load_intertwiner':True,
                             'strict_reflection_all_polynomial_coefficients':True,
                             'strict_reflection_parity_is_minus_X':True})
    assert len(echo)==12

    pins={}
    for p in ['src/electric.rs','docs/LSS/electric-field.js','docs/LSS/work-bay.js',
              'docs/LSS/work-bay-runtime.js','docs/LSS/engine/lss.wasm']:
        pins[p]=sha(root/p)
    current_commit=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()
    expected=None
    if not args.write:
        expected=json.loads((args.out/'charge_audit.json').read_text())
    # The cited input checkpoint remains valid after this audit is committed.
    # Executed file hashes, not equality of an evolving repository HEAD, bind it.
    commit=current_commit if expected is None else expected['source_commit']
    source_text=json.dumps(raw,indent=2)+'\n'
    result={
      'schema':'ldc-row1-independent-charge-audit-v1',
      'status':'exact algebra and source replay; no acceptance promotion',
      'source_commit':commit,'source_sha256':pins,
      'source_terms_sha256':hashlib.sha256(source_text.encode()).hexdigest(),
      'native_columns':len(native),'native_terms':sum(len(x['terms']) for x in native),
      'joined_columns':len(joined),'joined_terms':sum(len(x['terms']) for x in joined),
      'conservation':{'rank':C.rank(),'nullity':7-C.rank(),'nonzero_rows':nonzero,
        'bare_solution':bare,'with_vacuum_colour_and_gap_rank':A.rank(),
        'remaining_dimension':7-A.rank(),'full_normalized_family':list(family),
        'colour_relative_calibration':'c-t=1/3 is an additional condition',
        'one_offset_family':list(q0+t*loads),'trace_of_five_single_levels':5*t},
      'countermodels':{'literal_half_split_hypercharge':list(hypercharge),
        'gap_normalized_half_current':list(half),'outside_one_offset_family':list(family.subs({c:7,t:0}))},
      'current_identification':{'training_names':['withhold upper/vacancy','upper exit','lower exit','colour-1 exit'],
        'raw_thirds':list(observed),'design':design_full,'rank':design_full.rank(),'determinant':design_full.det(),
        'fit_intercept_gain_gain_t_gain_c':list(beta),'inferred_t':inferred_t,'inferred_c':inferred_c,
        'inferred_charge_in_weak_gap_units':list(inferred),'held_columns':len(held_columns),
        'held_terms':held_terms,'all_native_flux_residuals_zero':all(x==0 for x in residuals),
        'meaning':'Recovers the implemented electric lift; the lift source itself declares its charge table.'},
      'gain_intercept_controls':controls,
      'unchanged_flux_hit_probability_by_t':unchanged,
      'fixed_reference_field_energy_gap':energy_delta,
      'compact_integer_offset_controls':compact,
      'primary_whole_unit_terms':len(primary),
      'primary_whole_unit_changes':sorted(set(primary)),
      'independent_echo_checks':echo,
      'echo_same_flux_probability':'cos(pi*t)**2',
      'echo_domain':'Five-word native-strict-column reflection on existing q0-dressed code, inserted candidate electric phase; not a replacement q_t electric lift.',
      'script_sha256':{'charge_audit.py':sha(Path(__file__)),'export_source.mjs':sha(base/'export_source.mjs')},
      'passed':True,
    }
    computed=encode(result)
    if args.write:
        args.out.mkdir(parents=True,exist_ok=True)
        (args.out/'source_terms.json').write_text(source_text)
        (args.out/'charge_audit.json').write_text(json.dumps(computed,indent=2)+'\n')
    else:
        assert computed==expected, 'Recomputed audit differs from retained receipt.'
        assert (args.out/'source_terms.json').read_text()==source_text, 'Recomputed source terms differ.'
    print(json.dumps({'passed':True,'native_terms':result['native_terms'],'joined_terms':result['joined_terms'],
                      'rank':C.rank(),'normalized_parameters':2,'t':str(inferred_t),'c':str(inferred_c),
                      'held_terms':held_terms,'controls':len(controls),'mode':'write' if args.write else 'verify',
                      'source_commit':commit,'actual_head':current_commit,'output':str(args.out/'charge_audit.json')}))


if __name__=='__main__':
    main()
