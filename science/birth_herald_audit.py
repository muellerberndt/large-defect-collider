"""Audit every native birth-herald denominator, finite projector and conditional meter with an independent sparse Hamiltonian."""
from fractions import Fraction
from hashlib import sha256
import json
from math import log,sqrt
from pathlib import Path
import sys

import sympy as sp

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import expm_multiply

from archive_campaign import Release, Wiring, positions


BASE=Path(__file__).resolve().parents[1]/"docs/LSS"
READ=BASE/"data/birth-herald.json"


def check_counts(receipt,expected,branch):
    n=receipt["denominators"][branch];counts=receipt["hits"][branch]
    assert n>0 and sum(counts)==n
    width=sqrt(log(2*250000/.01)/(2*n))
    assert max(abs(x/n-p) for x,p in zip(counts,expected))<=width


def patch(c,edges):
    n=12*len(c["cells"]);all_edges=[(12*i+a,12*i+b) for i in range(n//12) for a,b in edges]
    all_edges.extend((12*i+a,12*j+b) for i,a,j,b in c["gateways"])
    a,b=np.array(all_edges).T;rows=np.concatenate((a,b,a,b));cols=np.concatenate((a,b,b,a))
    signs=np.repeat([.5,.5,-.5,-.5],len(a))
    h=coo_matrix((signs,(rows,cols)),shape=(n,n)).tocsr();groups=[];seen=[set() for _ in range(n)]
    for index,(i,j) in enumerate(all_edges):
        g=0
        while g in seen[i] or g in seen[j]:g+=1
        seen[i].add(g);seen[j].add(g)
        if g==len(groups):groups.append([])
        groups[g].append(index)
    return h,a,b,groups


def check_native_births(cells):
    rer=BASE.parents[2]/"reverse-engineering-reality";sys.path.insert(0,str(rer))
    from model.candidate_laws.reciprocal_seam.openwave.row_02.common_port import strict_components, DOUBLE, VACANT
    source=Release(BASE/"data");meta=source.manifest("native-wiring/manifest.json")
    attestation=source.manifest("encounter-swap-sources.json")
    for filename,expected in attestation["witnessedSourceSHA256"].items():
        assert sha256((rer/filename).read_bytes()).hexdigest()==expected
    singlet=sp.Matrix([0,1,-1,0])/sp.sqrt(2);verified=[]
    for board in ("l13","l202"):
        wire=Wiring(source,board,meta)
        for f in (v for v in cells["cases"] if v["board"]==board):
            birth=f["formation"];offset=birth["source_offset"];neighbor=birth["partner_offset"]
            (bx,), (by,)=positions(wire.depth,[neighbor]);row=wire.read_station(np.array([offset]))
            slot=np.flatnonzero((row["nx"][0]==bx)&(row["ny"][0]==by)&row["covered"][0]);assert len(slot)==1
            s=int(slot[0]);receipt=int(row["receipt"][0,s]);rank=int(row["rank"][0,s]);back=int(row["back"][0,s])
            assert row["recorded"][0,s] and rank==birth["formation_rank"] and receipt>>4==1
            assert f["cells"][0]["mouths"][s]==f["source"]["gateway"] and f["cells"][f["partner_cell"]]["mouths"][back]==f["partner"]["gateway"]
            left,right=receipt&3,(receipt>>2)&3;assert {left,right}=={0,2}
            components=strict_components(*(DOUBLE if v==2 else VACANT for v in (left,right)))
            assert len(components)==2 and all(v==singlet/sp.sqrt(2) for v in components.values())
            verified.append((board,offset,neighbor,rank,left,right))
    return verified


def main():
    data=json.loads(READ.read_bytes())
    for filename,expected in data["inputs"].items():assert sha256((BASE/filename).read_bytes()).hexdigest()==expected
    cells=json.loads((BASE/"data/compact-cells.json").read_bytes());cert=json.loads((BASE/"data/compact-exchange-audit.json").read_bytes())
    sources=check_native_births(cells)
    print(f"Certified the strict write at all {len(sources)} registered addresses and both native weak/collar columns: {sources}")
    rawrows=0;phases=0;accept_positions=0;escapes=0
    for f in cells["cases"]:
        h,edge_a,edge_b,groups=patch(f,cells["internal"]);partner=12*f["partner_cell"];n=h.shape[0]
        frames=[next(m for m in cert["frames"] if m["mouths_by_slot"]==s["mouths"]) for s in [f["cells"][0],f["cells"][f["partner_cell"]]]]
        for operation in ("none","source","partner","both"):
            switched=[operation in ("source","both"),operation in ("partner","both")]
            v=np.zeros(n);sites=[f["source"],f["partner"]];offsets=[0,partner]
            for i in range(2):
                site=sites[i];j=site["adjacent_sensitive_port"] if switched[i] else site["gateway"]
                v[offsets[i]+j]=(1 if i==0 else -1)/sqrt(2)
                q=frames[i];assert Fraction(q["projector_numerators"][j][j],q["projector_denominator"]*2)==(Fraction(1,6) if switched[i] else 0)
            cols=[]
            for i,offset in enumerate(offsets):
                p=np.array(frames[i]["projector_numerators"])/frames[i]["projector_denominator"]
                z=np.zeros(n);z[offset:offset+12]=p@v[offset:offset+12];cols.append(z)
            for enabled in (False,True):
                r=next(r for r in data["runs"] if r["herald"]==enabled and r["footprint"]==f["id"] and r["operation"]==operation)
                vectors=cols+[v-cols[0]-cols[1]] if enabled else [np.zeros(n),np.zeros(n),v]
                assert r["issued"]==sum(r["all_enrollments"])
                for j,vec in enumerate(vectors):
                    w=float(vec@vec);assert abs(w-r["prediction"][j])<=5.1e-8
                    rawrows+=1
                    if not w:assert r["all_enrollments"][j]==0;continue
                    assert abs(r["classification_cohort"][j]/r["shots_per_instrument"]-w)<=sqrt(log(2*250000/.01)/(2*r["shots_per_instrument"]))
                    x=vec/sqrt(w);curve=expm_multiply(-1j*h,x,start=0,stop=4,num=17)
                    expected_energy={0:3.5,1:2.75,2:2.5}[sum(switched)]
                    if enabled:expected_energy=3 if j<2 else (expected_energy-3*sum(switched)/6)/(1-sum(switched)/6)
                    e=float(np.real(np.vdot(x,h@x)));assert abs(e-expected_energy)<1e-11
                    assert r["branch_readings"][j]["energy_interval"][0]<=expected_energy<=r["branch_readings"][j]["energy_interval"][1]
                    for k,psi in enumerate(curve):
                        c=r["journal"][k];pos=abs(psi)**2;home=[pos[:12].sum(),pos[partner:partner+12].sum()];check_counts(c["position"],[*home,1-sum(home)],j)
                        components=[np.vdot(psi[off:off+12],(np.array(fr["projector_numerators"])/fr["projector_denominator"])@psi[off:off+12]).real for off,fr in zip(offsets,frames)]
                        check_counts(c["compact"],[*components,1-sum(components)],j)
                        z=np.vdot(x,psi)
                        for axis,z0 in (("clock_x",z.real),("clock_y",z.imag)):check_counts(c[axis],[(1+z0)/2,(1-z0)/2],j)
                        if j<2:
                            accept_positions+=c["position"]["denominators"][j];escapes+=c["position"]["denominators"][j]-c["position"]["hits"][j][j]
                    seam=.5*abs(curve[-1,edge_a]-curve[-1,edge_b])**2
                    for block,members in zip(r["energy_matchings"],groups):
                        probability=seam[members].sum();check_counts(block,[probability,1-probability],j)
                    if j<2:
                        phases+=1;lo,hi=r["branch_readings"][j]["phase"]["interval"];assert lo<=3<=hi
    assert escapes==0 and phases==24
    totals=data["totals"];assert sum(totals[k] for k in ("source_yes","partner_yes","rejected","unheralded"))==totals["issued"]
    print(f"{rawrows} outcome slots, {phases} measured compact clocks, {accept_positions:,} independent accepted position records, {escapes} exterior arrivals. All 48 source configurations and every conditional pointer agree with the sparse native graph.")


if __name__=="__main__":main()
