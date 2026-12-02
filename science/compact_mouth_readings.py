"""Measure calibrated finite mouth quadratures and an independent interior clock on the isolated material cell."""
import argparse
from hashlib import sha256
import json
from math import log, sqrt
from pathlib import Path

import numpy as np

from compact_exchange_audit import DATA, digest


OUTPUT="compact-mouth-readings.json"
SHOTS=65536
TRAIN=np.asarray([0,1.25,2.5,3.75])
HOLDOUT=np.asarray([.375,2.125,4.875])
CLOCK=np.arange(9)*.2


def r(x):return round(float(x),8)


def first_stations(ports,board):
    spec=ports["boards"][board];end=0;found={}
    for jump,count in zip(spec["coverage_gap_length_pairs"][::2],spec["coverage_gap_length_pairs"][1::2]):
        start=end+jump;end=start+count
        for station in range(start,end):
            frame=spec["root_frame"]
            for shift in reversed(range(spec["chart_depth"])):frame=ports["child_frames"][frame][(station>>(2*shift))&3]
            found.setdefault(frame,station)
            if len(found)==6:return found
    raise ValueError("Missing material frame")


def preparations(frame):
    basis=np.asarray(frame["basis_columns"],dtype=float).T
    p=np.asarray(frame["projector_numerators"],float)/frame["projector_denominator"]
    target=int(frame["compact_support"][0])
    d=p[:,target]/np.linalg.norm(p[:,target])
    alt=next(v-d*(d@v) for v in basis.T if np.linalg.norm(v-d*(d@v))>.2)
    alt/=np.linalg.norm(alt)
    bright=np.eye(12)[:,frame["mouths_by_slot"][0]]
    assert abs(alt[target])<1e-12 and abs(alt@d)<1e-12
    return [(f"port-{i}",np.eye(12)[:,i]) for i in range(12)]+[
        ("compact-visible-inside",d),("orthogonal-compact",alt),
        ("same-mouth-plus",(bright+d)/sqrt(2)),("same-mouth-minus",(bright-d)/sqrt(2))],target,p


def experiment(board,station,frame,energy,U,description,psi,target,P,epsilon):
    name=description
    # One fixed, named counter-based preparation stream per physical fixture.
    key=f"compact-mouth-v1/{board}/{station}/{name}"
    seed=int.from_bytes(sha256(key.encode()).digest()[:8],"little")
    rng=np.random.Generator(np.random.PCG64(seed));ports=frame["mouths_by_slot"]
    lab=[];readings={};matrices={};max_quadrature_error=0
    for group,times in (("training",TRAIN),("held_out",HOLDOUT)):
        rows=np.concatenate([((U*np.exp(-1j*energy*t))@U.T)[ports,:] for t in times])
        absolute=rows@psi
        count=rng.binomial(SHOTS,np.clip((np.column_stack((absolute.real,absolute.imag))+1)/2,0,1))
        estimated=2*count/SHOTS-1
        max_quadrature_error=max(max_quadrature_error,float(np.max(abs(estimated-np.column_stack((absolute.real,absolute.imag))))))
        lab.extend({"bank":group,"time":r(time),"port":port,"x_plus":int(count[k,0]),"y_plus":int(count[k,1])}
                   for k,(time,port) in enumerate((t,p) for t in times for p in ports))
        readings[group]=estimated[:,0]+1j*estimated[:,1];matrices[group]=rows
    design=matrices["training"];inverse=np.linalg.pinv(design,rcond=1e-11)
    assert np.linalg.matrix_rank(design,tol=1e-10)==10 and np.max(abs(inverse@design-(np.eye(12)-P)))<1e-10
    bright_estimate=inverse@readings["training"]
    held=matrices["held_out"]@bright_estimate
    component_residual=float(np.linalg.norm(bright_estimate-(np.eye(12)-P)@psi))
    prediction=float(np.max(abs(held-readings["held_out"])))
    bound=float(np.linalg.norm(inverse,2)*sqrt(2*len(design))*epsilon)
    held_bound=float((np.linalg.norm(matrices["held_out"]@inverse,ord=np.inf)+1)*sqrt(2)*epsilon)
    assert max_quadrature_error<epsilon and component_residual<=bound and prediction<=held_bound
    clock=None;interior=None
    if name in ("compact-visible-inside","orthogonal-compact"):
        interior_p=float(abs(psi[target])**2)
        clicks=int(rng.binomial(SHOTS,interior_p))
        assert abs(clicks/SHOTS-interior_p)<=epsilon/2
        interior={"port":target,"clicks":clicks,"trials":SHOTS,"target_probability":r(interior_p)}
        if name=="compact-visible-inside":
            signal=np.array([((U*np.exp(-1j*energy*t))@U.T@psi)[target] for t in CLOCK])
            shots=rng.binomial(SHOTS,np.clip((np.column_stack((signal.real,signal.imag))+1)/2,0,1))
            means=2*shots/SHOTS-1;z=means[:,0]+1j*means[:,1]
            assert np.max(abs(means-np.column_stack((signal.real,signal.imag))))<epsilon
            phase=np.unwrap(np.angle(z))
            delta=sqrt(2)*epsilon
            errors=np.arcsin(delta/abs(z))
            # A graph-degree bound puts the true one-port exchange frequencies
            # in [0,5]. The steps are short enough to identify the correct turn.
            assert 5*.2+2*max(errors)<np.pi
            frequency=float((phase[0]-phase[-1])/(CLOCK[-1]-CLOCK[0]))
            radius=float((errors[0]+errors[-1])/(CLOCK[-1]-CLOCK[0]))
            assert frequency-radius<=3<=frequency+radius
            clock={"port":target,"raw":[{"time":r(t),"x_plus":int(v[0]),"y_plus":int(v[1])} for t,v in zip(CLOCK,shots)],
                   "frequency":r(frequency),"simultaneous_interval":[r(frequency-radius),r(frequency+radius)]}
    return {"board":board,"station":station,"frame":frame["frame"],"preparation":name,"seed_uint64":str(seed),
            "records":lab,"visible_part_error_norm":r(component_residual),"visible_error_bound":r(bound),
            "held_out_mouth_residual":r(prediction),"held_out_bound":r(held_bound),"max_quadrature_error":r(max_quadrature_error),
            "known_dark_weight":r(np.vdot(P@psi,P@psi).real),"interior_clicks":interior,"interior_clock":clock}


def build(data):
    compact_raw=(data/"compact-exchange-audit.json").read_bytes();compact=json.loads(compact_raw)
    raw_ports=(data/"material-ports.json").read_bytes();ports=json.loads(raw_ports)
    assert digest(raw_ports)==compact["material_ports_sha256"]
    A=np.zeros((12,12))
    for a,b in compact["edges"]:A[a,b]=A[b,a]=1
    energy,U=np.linalg.eigh((5*np.eye(12)-A)/2)
    cases=[];regular=2*6*16*3*(len(TRAIN)+len(HOLDOUT))*2
    interior=2*6*2;clocks=2*6*len(CLOCK)*2
    settings=regular+interior+clocks
    epsilon=sqrt(2*log(2*settings/.01)/SHOTS)
    for board in ("l13","l202"):
        starts=first_stations(ports,board)
        for frame in compact["frames"]:
            launch,target,P=preparations(frame)
            for name,psi in launch:
                cases.append(experiment(board,starts[frame["frame"]],frame,energy,U,name,psi,target,P,epsilon))
    pairs=[]
    for key in ("compact","same-mouth"):
        for board in ("l13","l202"):
            for f in range(6):
                subset=[c for c in cases if c["board"]==board and c["frame"]==f]
                first,second=([next(c for c in subset if c["preparation"]==n) for n in ("compact-visible-inside","orthogonal-compact")]
                              if key=="compact" else [next(c for c in subset if c["preparation"]==n) for n in ("same-mouth-plus","same-mouth-minus")])
                gap=max(abs(2*(a[axis]-b[axis])/SHOTS) for a,b in zip(first["records"],second["records"]) for axis in ("x_plus","y_plus"))
                assert gap<=2*epsilon
                pairs.append({"family":key,"board":board,"frame":f,"max_difference_in_sampled_quadrature_means":r(gap),
                              "bound_under_identical_response":r(2*epsilon),"independent_record_streams":True})
    return {"schema":"oph.ldc.compact-mouth-readouts.v1","domain":"Independently prepared one-down-stock material cell. All thirty internal seams are uniform; exterior seam exposure is parked. A calibrated coherent reference arm at a selected port, an X/Y control analyzer and a separately sampled local occupation detector are added readout instruments.",
            "compact_certificate_sha256":digest(compact_raw),"shots_per_setting":SHOTS,"quadrature_settings":regular+clocks,
            "interior_occupation_settings":interior,"settings":settings,"pointer_outcomes":settings*SHOTS,"calibrated_preparations":len(cases),
            "simultaneous_99_halfwidth_per_quadrature":r(epsilon),"training_times":TRAIN.tolist(),"holdout_times":HOLDOUT.tolist(),
            "visible_linear_rank":10,"hidden_dimension":2,"runs":cases,"indistinguishable_pairs":pairs}


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--data",type=Path,default=DATA);ap.add_argument("--output",type=Path);ap.add_argument("--verify",action="store_true");args=ap.parse_args()
    state=build(args.data);raw=json.dumps(state,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n";dest=args.output or args.data/OUTPUT
    if args.verify:assert raw==dest.read_bytes()
    else:dest.write_bytes(raw)
    print(f"{state['calibrated_preparations']} preparations, {state['settings']:,} calibrated pointer settings, {state['pointer_outcomes']:,} finite detector outcomes. {digest(raw)}")


if __name__=="__main__":main()
