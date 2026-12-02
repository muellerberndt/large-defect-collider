"""Use internal occupation counters to measure three relative native exchange frequencies at registered exceptional stations."""
import argparse
from hashlib import sha256
import json
from math import log, sqrt
from pathlib import Path

import numpy as np
import sympy as sp

from compact_exchange_audit import DATA, digest


OUTPUT = "compact-frequency-gaps.json"
SHOTS = 262144
TIME = np.arange(53)/5
NAMES = ["low–middle", "middle–high", "low–high"]
CHANNELS = ["plus", "minus", "plus_i", "minus_i", "dephased"]


def rounded(x):
    return round(float(x),9)


def templates(packet,native):
    geometry=packet["classes"]["123"]
    sets={tuple(s["mouths"]):s for s in packet["sets"]}
    decomposition=[q for q in geometry["levels"] if q["dark_nullity"]]
    energy=np.array([float(sp.sympify(q["exchange_frequency"])) for q in decomposition])
    projections=np.array([[[float(sp.sympify(v)) for v in row] for row in q["projector"]] for q in decomposition])
    a=np.zeros((12,12))
    for u,v in native["edges"]:a[u,v]=a[v,u]=1
    h=(5*np.eye(12)-a)/2;eigen,u=np.linalg.eigh(h)
    propagator=np.array([(u*np.exp(-1j*eigen*t))@u.T for t in TIME])
    bank={}
    for row in packet["level13_registered_aperture"]["frame_rows"]:
        if row["class"]!="123":continue
        mouths=tuple(sorted(row["mouths_by_slot"]));permutation=sets[mouths]["representative_to_mouths"]
        inv=np.argsort(permutation)
        modes=projections[:,inv,:][:,:,inv]
        common=[k for k in range(12) if all(m[k,k]>0 for m in modes)]
        target=common[0];assert target==4
        vec=np.array([m[:,target]/sqrt(m[target,target]) for m in modes]);assert min(vec[:,target])>0
        assert np.max(abs(vec@vec.T-np.eye(3)))<1e-12
        assert np.max(abs(vec[:,mouths]))==0
        assert np.max(abs(h@vec.T-vec.T*energy))<1e-12
        propagated=np.einsum("tij,sj->tsi",propagator,vec)
        assert np.max(abs(propagated[:,:,mouths]))<1e-12
        assert np.max(abs(propagated-vec[None,:,:]*np.exp(-1j*TIME[:,None,None]*energy[None,:,None])))<1e-12
        bank[row["offset"]]=(row["mouths_by_slot"],target,energy,vec,propagated)
    assert len(bank)==38
    return bank


def acquire(station,source,pair,label,epsilon):
    mouths,port,energies,modes,propagated=source;lo,hi=pair
    a,b=modes[lo,port],modes[hi,port];omega=energies[hi]-energies[lo]
    phases=np.array([1,-1,1j,-1j])
    low=propagated[:,lo,port];high=propagated[:,hi,port]
    probs=np.column_stack([abs((low+phase*high)/sqrt(2))**2 for phase in phases]+[(abs(low)**2+abs(high)**2)/2])
    baseline=(a*a+b*b)/2
    formula=np.column_stack([baseline+a*b*np.cos(np.angle(phase)-omega*TIME) for phase in phases]+[np.full(len(TIME),baseline)])
    assert np.max(abs(probs-formula))<1e-12
    seed=int.from_bytes(sha256(f"compact-native-frequency-v1/l13/{station}/{lo}-{hi}".encode()).digest()[:8],"little")
    rng=np.random.Generator(np.random.PCG64(seed));counts=rng.binomial(SHOTS,probs).astype(np.uint32)
    # The external attachment contributes zero on these certified modes at every tick.
    # All three native gateway occupations are checked on all five preparations.
    gateway=np.array([abs((propagated[:,lo,m]+phase*propagated[:,hi,m])/sqrt(2))**2
                      for m in mouths for phase in phases]+[(abs(propagated[:,lo,m])**2+abs(propagated[:,hi,m])**2)/2 for m in mouths])
    assert gateway.max()<1e-24
    gateway_counts=rng.binomial(SHOTS,np.zeros((len(mouths),len(TIME),len(CHANNELS))))
    assert not gateway_counts.any()
    observed=counts/SHOTS
    assert np.max(abs(observed-probs))<=epsilon
    z=(observed[:,0]-observed[:,1])+1j*(observed[:,2]-observed[:,3])
    radius=2*sqrt(2)*epsilon
    assert min(abs(z))>radius
    angles=np.arcsin(radius/abs(z))
    # The graph degree bounds the full one-stock bandwidth by five.
    # A comparison separated by 0.2 cannot cross an unknown 2π winding.
    assert 5*.2+2*max(angles)<np.pi
    phases_measured=np.unwrap(np.angle(z))
    rate=(phases_measured[-1]-phases_measured[0])/(TIME[-1]-TIME[0])
    r=(angles[0]+angles[-1])/(TIME[-1]-TIME[0])
    assert rate-r<=omega<=rate+r
    contrast_observed=observed[:,0].max()-observed[:,0].min()
    mix_range=observed[:,-1].max()-observed[:,-1].min()
    assert mix_range<=2*epsilon and contrast_observed>mix_range+4*epsilon
    return {"station":station,"ports_by_slot":mouths,"interior_port":port,"line":label,
            "levels":list(pair),"shots_per_setting":SHOTS,"seed_uint64":str(seed),
            "frequency_difference":rounded(rate),"simultaneous_99_interval":[rounded(rate-r),rounded(rate+r)],
            "integer_interior_clicks":counts.tolist(),"gateway_clicks_per_setting":0,
            "calibrated_baseline":rounded(baseline),"calibrated_cosine_amplitude":rounded(a*b),
            "measured_coherent_range":rounded(contrast_observed),"measured_dephased_range":rounded(mix_range)}


def build(data):
    raw=(data/"mouth-classes.json").read_bytes();classes=json.loads(raw)
    compact=(data/"compact-exchange-audit.json").read_bytes()
    assert digest(compact)==classes["compact_certificate_sha256"]
    bank=templates(classes,json.loads(compact))
    pairs=[(0,1),(1,2),(0,2)];settings=len(bank)*len(pairs)*len(TIME)*len(CHANNELS)*4
    epsilon=sqrt(log(2*settings/.01)/(2*SHOTS))
    runs=[acquire(s,bank[s],pair,name,epsilon) for s in sorted(bank) for name,pair in zip(NAMES,pairs)]
    return {"schema":"oph.ldc.native-compact-frequency-gaps.v1","source_sha256":digest(raw),
            "domain":"Prepared single down-stock in native mouth-dark eigenmodes on an actually registered Level 13 material cell. Native port occupation is the only readout. Four internal relative preparation phases and a dephased mixture are independently repeated. The graph energy shift is unobservable by these occupations.",
            "shots_per_setting":SHOTS,"calibrated_settings":settings,"binary_detector_outcomes":settings*SHOTS,
            "actual_exceptional_stations":len(bank),"clock_estimates":len(runs),"exposures":TIME.tolist(),"detector_channels":CHANNELS,
            "simultaneous_99_probability_halfwidth":rounded(epsilon),
            "calibrated_native_frequency_differences":[rounded(x) for x in ((1+sqrt(5))/2,(sqrt(5)-1)/2,sqrt(5))],
            "equal_load_half_laplacian_max_bandwidth":5,"runs":runs}


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--data",type=Path,default=DATA);p.add_argument("--output",type=Path);p.add_argument("--verify",action="store_true");args=p.parse_args()
    report=build(args.data);raw=json.dumps(report,sort_keys=True,separators=(",",":")).encode()+b"\n";target=args.output or args.data/OUTPUT
    if args.verify:assert target.read_bytes()==raw
    else:target.write_bytes(raw)
    print(f"{len(report['runs'])} internal clocks · {report['calibrated_settings']:,} settings · {report['binary_detector_outcomes']:,} simulated binary trials · {digest(raw)}")
    for row in report["runs"]:
        if row["station"]==67108867:print(row["line"],row["frequency_difference"],row["simultaneous_99_interval"])


if __name__=="__main__":main()
