#!/usr/bin/env python3
"""Independent normalizable-field check of the charge-phase commutators.

This one-mode harmonic-field control checks the exact operator proof with
convergent Fock truncations. It is not the registered two-face source replay,
and it does not use point electric-field eigenstates or point projectors.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from math import sqrt
from pathlib import Path

import numpy as np
from scipy.linalg import block_diag, expm


HERE=Path(__file__).resolve().parent
CUTOFFS=(32,48,80)


def run_cutoff(cutoff):
    h,kappa,lam,current,face_norm2=1/3,18.,3.,1.,3.
    annihilator=np.diag(np.sqrt(np.arange(1,cutoff)),1)
    q=sqrt(kappa/2)*(annihilator+annihilator.conj().T)
    momentum=-1j*sqrt(kappa/2)*(annihilator-annihilator.conj().T)
    magnetic=expm(-1j*h*(momentum@momentum)/(2*kappa))
    quadratic=face_norm2*(q@q)/2
    # Arbitrarily different central phases test their cancellation. The
    # first material branch has native current +1, its return has current -1.
    central=(.7,-.4)
    field_step=block_diag(*[
        magnetic@expm(-1j*h*(quadratic+c*np.eye(cutoff))/kappa)
        for c in central
    ])
    radiative_shift=current/face_norm2
    displacement=expm(-1j*radiative_shift*momentum/kappa)
    zero=np.zeros_like(displacement)
    exchange=np.block([[zero,displacement.conj().T],[displacement,zero]])
    circulation_one=expm(-1j*lam*momentum/kappa)
    circulation=block_diag(circulation_one,circulation_one)
    inv=field_step.conj().T

    # Optional direct symplectic word: positive sign.
    loop_eight=(exchange@inv@circulation@field_step@exchange@inv@
                circulation.conj().T@field_step)
    # Primary robust double commutator: negative sign.
    comparison=exchange@field_step@exchange@inv
    loop_ten=circulation.conj().T@comparison@circulation@comparison.conj().T

    positive=np.diag(np.repeat(
        np.exp(1j*h*lam*np.array([current,-current])/kappa),cutoff))
    negative=positive.conj().T
    # The input subspace is specified; ALL output components are retained.
    # The vacuum is Gaussian. Fock1/2 extend the tested normalizable domain.
    support=[0,1,2,cutoff,cutoff+1,cutoff+2]
    difference8=(loop_eight-positive)[:,support]
    difference10=(loop_ten-negative)[:,support]
    target_coefficients=np.array([1.,1j,0.,1/2,-1j/3,1/4],dtype=complex)
    target_coefficients/=np.linalg.norm(target_coefficients)
    initial=np.zeros(2*cutoff,dtype=complex)
    initial[support]=target_coefficients
    expected=negative@initial
    actual=loop_ten@initial

    result={
        'cutoff':cutoff,
        'eight_word_complete_output_operator_error':float(np.linalg.norm(difference8,ord=2)),
        'ten_word_complete_output_operator_error':float(np.linalg.norm(difference10,ord=2)),
        'ten_word_complex_entangled_preparation_error':float(np.linalg.norm(actual-expected)),
        'eight_word_vacuum_phase':float(np.angle(loop_eight[0,0])),
        'ten_word_vacuum_phase':float(np.angle(loop_ten[0,0])),
        'expected_eight_word_phase':h*lam*current/kappa,
        'expected_ten_word_phase':-h*lam*current/kappa,
        'max_complete_output_norm_error':float(max(
            np.max(np.abs(np.sum(np.abs(loop_eight[:,support])**2,axis=0)-1)),
            np.max(np.abs(np.sum(np.abs(loop_ten[:,support])**2,axis=0)-1)))),
    }
    assert result['max_complete_output_norm_error']<1e-11
    return result


def run():
    rows=[run_cutoff(n) for n in CUTOFFS]
    for key in ['eight_word_complete_output_operator_error','ten_word_complete_output_operator_error']:
        assert all(b[key]<a[key]/10 for a,b in zip(rows,rows[1:]))
        assert rows[-1][key]<1e-10
    assert abs(rows[-1]['ten_word_vacuum_phase']+1/18)<1e-12
    assert abs(rows[-1]['eight_word_vacuum_phase']-1/18)<1e-12
    return {
        'schema':'ldc.row1-field-quadratic-fock-oracle.v1',
        'scope':'Independent one-mode regular-field convergence control, not the registered two-face source replay.',
        'proof_role':'Numerical validation of the exact operator proof; finite oscillator truncation is not itself an exact CCR representation.',
        'parameters':{'h':'1/3','kappa':'18','lambda':'3','incoming_current':'1','face_norm_squared':'3',
                      'central_sector_energies':['7/10','-2/5']},
        'generators':{
            'canonical_pair':'q=sqrt(kappa/2)(a+a†), p=-i sqrt(kappa/2)(a-a†)',
            'field_step':'U_b=exp[-i h p²/(2kappa)] exp[-i h (3q²/2+c_b)/kappa]',
            'source_exchange':'A=[[0,D†],[D,0]], D=exp[-i (1/3) p/kappa]',
            'circulation':'T=diag(D_3,D_3), D_3=exp[-i 3p/kappa]',
            'primary_loop':'K=A†UAU†; L=T†KTK†',
            'expected_material_phase':'diag(exp[-i/18],exp[+i/18]) tensor I_field',
        },
        'input_domain':{'material_branches':2,'field_fock_levels':[0,1,2],
                        'complex_preparation_coefficients':['1','i','0','1/2','-i/3','1/4'],
                        'normalization':'The six listed coefficients are normalized together.'},
        'output_domain':'Every output component is retained; no successful return projection or postselection.',
        'reference_statement':'The restricted-input operator norm bounds every preparation on that subspace, including an arbitrary untouched reference.',
        'results':rows,
        'script_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        'passed':True,
    }


def main():
    parser=argparse.ArgumentParser()
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--write',action='store_true')
    mode.add_argument('--verify',action='store_true')
    args=parser.parse_args()
    receipt=run()
    path=HERE/'quadratic_oracle.json'
    if args.write:
        path.write_text(json.dumps(receipt,indent=2)+'\n')
    else:
        retained=json.loads(path.read_text())
        for key in receipt:
            if key!='results':
                assert receipt[key]==retained[key],key
        assert len(receipt['results'])==len(retained['results'])
        for actual,expected in zip(receipt['results'],retained['results']):
            assert actual['cutoff']==expected['cutoff']
            for key in actual:
                if key!='cutoff':
                    # Platforms can change the last digits of convergent
                    # matrix-exponential errors; absolute gates above remain.
                    assert abs(actual[key]-expected[key])<max(1e-11,abs(expected[key])*1e-4),(key,actual[key],expected[key])
    print(json.dumps({'passed':True,'mode':'write' if args.write else 'verify',
                      'cutoffs':list(CUTOFFS),'final':receipt['results'][-1]}))


if __name__=='__main__':
    main()
