"""Compare a phase-gradient impulse with cell occupation on actual neighboring compact-mode and gateway preparations."""
import argparse
from hashlib import sha256
import json
from math import log, sqrt
from pathlib import Path

import networkx as nx
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import expm_multiply

from compact_custody_audit import portal_word
from compact_exchange_audit import DATA, digest


OUTPUT="compact-recoil.json"
CLOCK=np.arange(33)/4
SHOTS=131072
FIELDS={"held":(0,0,0),"up":(1,1,0),"down":(-1,-1,0),"reverse-up":(1,-1,0),
        "reverse-down":(-1,1,0),"uniform":(0,0,1)}
KINDS=("balanced","source-compact","partner-compact","source-gateway")


def prep_graph(fixture,compact,custody):
    n=len(fixture["cells"]);partner=fixture["partner_cell"]
    rows=[];cols=[];values=[]
    def edge(i,j):
        rows.extend((i,j,i,j));cols.extend((i,j,j,i));values.extend((1,1,-1,-1))
    native=nx.Graph();native.add_nodes_from(range(12));native.add_edges_from(compact["edges"])
    for k in range(n):
        for a,b in compact["edges"]:edge(12*k+a,12*k+b)
    for i,a,j,b in fixture["gateways"]:edge(12*i+a,12*j+b)
    h=coo_matrix((values,(rows,cols)),shape=(12*n,12*n)).tocsr()/2
    source=fixture["cells"][0];other=fixture["cells"][partner]
    gate_a,gate_b=next((a,b) for i,a,j,b in fixture["gateways"] if i==0 and j==partner)
    sf=next(f for f in compact["frames"] if f["mouths_by_slot"]==source["mouths"])
    tf=next(f for f in compact["frames"] if f["mouths_by_slot"]==other["mouths"])
    slots=[source["mouths"].index(gate_a),other["mouths"].index(gate_b)]
    route=next(c for c in custody["cases"] if c["source_frame"]==sf["frame"]
               and c["target_frame"]==tf["frame"] and c["facing_slots"]==slots)
    transport=list(range(12*n))
    for s,d in zip(route["ordered_source_ports"],route["ordered_target_ports"]):
        for u,v in portal_word(native,s,d,gate_a,gate_b):
            a=u if u<12 else 12*partner+(u-12);b=v if v<12 else 12*partner+(v-12)
            transport[a],transport[b]=transport[b],transport[a]
    A=np.zeros(12*n);A[:12]=np.array(sf["basis_columns"][0],float);A/=np.linalg.norm(A);B=A[transport]
    assert np.allclose(B[transport],A) and np.max(abs(A*B))==0
    assert abs(B[12*partner:12*partner+12]@B[12*partner:12*partner+12]-1)<1e-14
    assert np.max(abs(h@A-3*A))<1e-14 and np.max(abs(h@B-3*B))<1e-14
    assert A[gate_a]==A[12*partner+gate_b]==B[gate_a]==B[12*partner+gate_b]==0
    R=np.zeros((3,len(A)),dtype=float);R[0,:12]=1;R[1,12*partner:12*partner+12]=1;R[2,12:]=1;R[2,12*partner:12*partner+12]=0
    return h,A,B,transport,R,gate_a,12*partner+gate_b


def potentials(R,gain,uniform):
    return uniform+gain*(R[1]-R[0])/2


def propagate_gateway(h,R,gate,field):
    g1,g2,uniform=field;initial=np.zeros(h.shape[0],complex);initial[gate]=1
    first=expm_multiply(-1j*(h+diags(potentials(R,g1,uniform))),initial,start=0,stop=4,num=17)
    tail=expm_multiply(-1j*(h+diags(potentials(R,g2,uniform))),first[-1],start=0,stop=4,num=17)
    return np.vstack((first,tail[1:]))


def experiment(fixture,prepared,kind,field,epsilon):
    h,A,B,transport,R,gate_a,gate_b=prepared;g1,g2,u=FIELDS[field]
    same=kind!="source-gateway";theta=g1*np.minimum(CLOCK,4)+g2*np.maximum(CLOCK-4,0)
    if same:
        # Check both exact dark eigenmodes against the full attached Hamiltonians.
        for gain in (g1,g2):
            terms=h+diags(potentials(R,gain,u))
            assert np.max(abs(terms@A-(3+u-gain/2)*A))<1e-14
            assert np.max(abs(terms@B-(3+u+gain/2)*B))<1e-14
        left,right={"balanced":(1/sqrt(2),1/sqrt(2)),"source-compact":(1,0),"partner-compact":(0,1)}[kind]
        states=np.exp(-1j*(3+u)*CLOCK)[:,None]*(left*np.exp(1j*theta/2)[:,None]*A+right*np.exp(-1j*theta/2)[:,None]*B)
    else:
        states=propagate_gateway(h,R,gate_a,FIELDS[field])
    p=abs(states)**2;home=p@R.T
    assert np.max(abs(home.sum(axis=1)-1))<2e-12
    if same:assert np.max(abs(home-home[0]))<1e-12 and np.max(p[:,[gate_a,gate_b]])==0
    seed=int.from_bytes(sha256(f"native-compact-recoil-v1/{fixture['board']}/{fixture['id']}/{kind}/{field}".encode()).digest()[:8],"little")
    rng=np.random.Generator(np.random.PCG64(seed))
    reports=[]
    for row in home:
        distribution=np.maximum(row,0);distribution/=distribution.sum();reports.append(rng.multinomial(SHOTS,distribution))
    reports=np.array(reports)
    gateway_counts=rng.binomial(SHOTS,np.clip(p[:,[gate_a,gate_b]],0,1))
    assert np.max(abs(reports/SHOTS-home))<epsilon and np.max(abs(gateway_counts/SHOTS-p[:,[gate_a,gate_b]]))<epsilon
    phase=None;segments=None;closing=None
    if same:
        # A separate controlled 42-native-SWAP analyzer exchanges the two modes.
        # A quarter turn of the right-hand preparation gives the sine comparison.
        turn=states*(1+(1j-1)*R[1])
        rx=np.sum(states.conj()*states[:,transport],axis=1).real
        ry=np.sum(turn.conj()*turn[:,transport],axis=1).real
        ideal=2*left*right*np.column_stack((np.cos(theta),np.sin(theta)))
        assert np.max(abs(np.column_stack((rx,ry))-ideal))<1e-12
        phase=rng.binomial(SHOTS,np.clip((1+ideal)/2,0,1));z=(2*phase[:,0]/SHOTS-1)+1j*(2*phase[:,1]/SHOTS-1)
        assert np.max(abs(2*phase/SHOTS-1-ideal))<=2*epsilon
        if kind=="balanced":
            errors=np.arcsin(2*sqrt(2)*epsilon/abs(z))
            assert .25+2*max(errors)<np.pi
            angle=np.unwrap(np.angle(z));segments=[]
            for start,end,known in ((0,16,g1),(16,32,g2)):
                rate=(angle[end]-angle[start])/(CLOCK[end]-CLOCK[start]);radius=(errors[start]+errors[end])/(CLOCK[end]-CLOCK[start])
                assert rate-radius<=known<=rate+radius
                segments.append({"phase_slope":round(float(rate),8),"simultaneous_99_interval":[round(float(rate-radius),8),round(float(rate+radius),8)]})
            closing=round(float(angle[-1]-angle[0]),8)
    raw=np.column_stack((reports,gateway_counts,phase)) if phase is not None else np.column_stack((reports,gateway_counts))
    return {"board":fixture["board"],"footprint":fixture["id"],"source":fixture["cells"][0]["offset"],
            "partner":fixture["cells"][fixture["partner_cell"]]["offset"],"facing_ports":[gate_a,gate_b%12],
            "kind":kind,"field":field,"seed_uint64":str(seed),"journal":raw.tolist(),
            "phase_segments":segments,"integrated_phase":closing,
            "observed_partner_fraction_range":round(float(np.ptp(reports[:,1]/SHOTS)),8)}


def build(data):
    paths=["compact-cells.json","compact-exchange-audit.json","compact-custody-audit.json"]
    raw=[(data/p).read_bytes() for p in paths];cells,compact,custody=[json.loads(x) for x in raw]
    assert custody["compact_certificate_sha256"]==digest(raw[1]) and cells["internal"]==compact["edges"]
    # One joint three-outcome cell reading, two independent mouth counters, and
    # two further Ramsey counters for compact sources. The uncertainty budget
    # conservatively includes every marginal of the joint cell reading.
    number=len(cells["cases"]);settings=number*len(FIELDS)*len(CLOCK)*(3*5+3)
    marginals=number*len(FIELDS)*len(CLOCK)*(3*7+5)
    epsilon=sqrt(log(2*marginals/.01)/(2*SHOTS))
    runs=[]
    for f in cells["cases"]:
        prepared=prep_graph(f,compact,custody)
        for field in FIELDS:
            for kind in KINDS:runs.append(experiment(f,prepared,kind,field,epsilon))
    for f in cells["cases"]:
        bright=[r for r in runs if r["footprint"]==f["id"] and r["kind"]=="source-gateway"]
        assert min(r["observed_partner_fraction_range"] for r in bright)>4*epsilon
        quiet=next(r for r in bright if r["field"]=="held");driven=next(r for r in bright if r["field"]=="up")
        differential=max(abs(a[1]-b[1])/SHOTS for a,b in zip(quiet["journal"],driven["journal"]))
        assert differential>2*epsilon
    return {"schema":"oph.ldc.compact-native-gradient.v1","sources":dict(zip(paths,map(digest,raw))),
            "domain":"Full uniform equal-load exchange on six actual 46-cell patches. A commissioned scalar potential holds a constant value on each cell's twelve ports during each of two exposure windows. Source and partner receive opposite halves of the declared difference. Other cells receive the common offset only.",
            "fixtures":number,"trials":len(runs),"compact_trials":sum(r["kind"]!="source-gateway" for r in runs),
            "bright_controls":sum(r["kind"]=="source-gateway" for r in runs),"detector_settings":settings,
            "independent_preparations":settings*SHOTS,"shots_per_setting":SHOTS,"time":CLOCK.tolist(),
            "rows":["source_cell","partner_cell","other_cells","forming_mouth","facing_mouth","ramsey_X_plus","ramsey_Y_plus"],
            "fields":FIELDS,"simultaneous_99_probability_halfwidth":round(epsilon,9),"runs":runs}


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--data",type=Path,default=DATA)
    parser.add_argument("--output",type=Path);parser.add_argument("--verify",action="store_true");args=parser.parse_args()
    report=build(args.data);raw=json.dumps(report,sort_keys=True,separators=(",",":")).encode()+b"\n";target=args.output or args.data/OUTPUT
    if args.verify:assert target.read_bytes()==raw
    else:target.write_bytes(raw)
    print(f"{report['trials']} gradient trials · {report['detector_settings']} settings · {digest(raw)}")
    for r in report["runs"]:
        if r["footprint"]==4293383343 and r["field"]=="up":print(r["kind"],r["phase_segments"],r["observed_partner_fraction_range"])


if __name__=="__main__":main()
