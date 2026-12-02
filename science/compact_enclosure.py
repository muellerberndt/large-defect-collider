"""Survey every material port and oriented current on a fixed native shell, with independent interior occupation."""
import argparse
from hashlib import sha256
import json
from math import log,sqrt
from pathlib import Path

import numpy as np
import networkx as nx
from scipy.sparse.linalg import expm_multiply

from birth_herald_audit import BASE,patch
from compact_custody_audit import port_permutations


SHOTS=32768
TIMES=np.arange(9)/8
OUTPUT=BASE/"data/compact-enclosure.json"


def build():
    paths=["compact-cells.json","compact-exchange-audit.json"]
    raw=[(BASE/"data"/p).read_bytes() for p in paths];cells,cert=map(json.loads,raw)
    internal=nx.Graph();internal.add_nodes_from(range(12));internal.add_edges_from(cert["edges"]);symmetries=port_permutations(internal)
    runs=[];settings=0;named=[]
    for f in cells["cases"]:
        h,edge_a,edge_b,groups=patch(f,cells["internal"]);sites=f["cells"]
        inside=np.array([c["ring"]<=1 for c in sites]).repeat(12);shell=np.array([c["ring"] in (1,2) for c in sites]).repeat(12)
        distant=next(i for i,c in enumerate(sites) if c["ring"]==3)
        frames=[next(m for m in cert["frames"] if m["mouths_by_slot"]==sites[j]["mouths"]) for j in (0,distant)]
        va,vb=(np.array(m["basis_columns"][0]) for m in frames)
        assert any(set(perm[p] for p in sites[0]["mouths"])==set(sites[distant]["mouths"])
                   and (np.array_equal(va,vb[list(perm)]) or np.array_equal(va,-vb[list(perm)])) for perm in symmetries)
        assert len(sites)==46 and int(shell.sum())==108
        cross=[(int(a),int(b)) if inside[a] else (int(b),int(a)) for a,b in zip(edge_a,edge_b) if inside[a]!=inside[b]]
        assert len(cross)==6 and all(shell[a] and shell[b] for a,b in cross)
        a,b=cross[0];spec={"board":f["board"],"footprint":f["id"],"center":sites[0]["offset"],
          "outer_dark":sites[distant]["offset"],"shell_cells":[c["offset"] for c in sites if c["ring"] in (1,2)],
          "cut_edges":[[sites[i//12]["offset"],i%12,sites[j//12]["offset"],j%12] for i,j in cross]}
        named.append(spec)
        for kind in ("compact-inside","compact-outside","bright-outward","bright-inward"):
            initial=np.zeros(h.shape[0],complex)
            if kind.startswith("compact"):
                index=0 if kind.endswith("inside") else distant
                frame=next(fr for fr in cert["frames"] if fr["mouths_by_slot"]==sites[index]["mouths"])
                ray=np.array(frame["basis_columns"][0],int);assert np.dot(ray,ray)==4
                initial[12*index:12*(index+1)]=ray/2
                assert np.max(abs(h@initial-3*initial))==0 and np.max(abs(initial[shell]))==0
            else:initial[a]=1/sqrt(2);initial[b]=(1j if kind=="bright-outward" else -1j)/sqrt(2)
            wave=expm_multiply(-1j*h,initial,start=0,stop=1,num=len(TIMES))
            seed=int.from_bytes(sha256(f"native-enclosure-v1/{f['board']}/{f['id']}/{kind}".encode()).digest()[:8],"little")
            rng=np.random.Generator(np.random.PCG64(seed));journal=[];eps=sqrt(log(2*100000/.01)/(2*SHOTS))
            for t,z in zip(TIMES,wave):
                p=abs(z)**2;pi=float(p[inside].sum());p_shell=p[shell]
                currents=[];total=0
                for l,r in cross:
                    plus=abs(z[l]-1j*z[r])**2/2;minus=abs(z[l]+1j*z[r])**2/2
                    probs=np.clip([plus,minus,1-plus-minus],0,1);probs/=sum(probs)
                    reads=rng.multinomial(SHOTS,probs);assert np.max(abs(reads/SHOTS-probs))<eps
                    currents.append(reads[:2].tolist());total+=(plus-minus)/2
                derivative=2*(np.conj(z[inside])*(-1j*(h@z)[inside])).real.sum()
                assert abs(derivative+total)<2e-10
                probs=np.clip(np.r_[p_shell,1-p_shell.sum()],0,1);probs/=probs.sum()
                shells=rng.multinomial(SHOTS,probs)[:-1];interior=int(rng.binomial(SHOTS,np.clip(pi,0,1)))
                assert np.max(abs(shells/SHOTS-p_shell))<eps and abs(interior/SHOTS-pi)<eps
                if kind.startswith("compact"):
                    assert not np.any(shells) and not np.any(currents) and interior==(SHOTS if kind=="compact-inside" else 0)
                journal.append({"time":float(t),"region_clicks":interior,"shell_port_clicks":shells.tolist(),"cut_plus_minus":currents})
            e=.5*abs(wave[-1,edge_a]-wave[-1,edge_b])**2;seams=[]
            for group in groups:seams.append(int(rng.binomial(SHOTS,np.clip(e[group].sum(),0,1))))
            energy=sum(seams)/SHOTS;rad=eps*len(groups);assert abs(energy-e.sum())<=rad
            if kind=="bright-outward":assert journal[0]["cut_plus_minus"][0]==[SHOTS,0] and journal[2]["region_clicks"]<SHOTS/2-4*eps*SHOTS
            if kind=="bright-inward":assert journal[0]["cut_plus_minus"][0]==[0,SHOTS] and journal[2]["region_clicks"]>SHOTS/2+4*eps*SHOTS
            settings+=len(TIMES)*(2+len(cross))+len(groups)
            runs.append({"board":f["board"],"footprint":f["id"],"kind":kind,"seed_uint64":str(seed),"journal":journal,
                         "work_counts":seams,"work":energy,"work_interval":[energy-rad,energy+rad],"predicted_total_stock":1})
    return {"schema":"oph.ldc.passive-native-enclosure.v1","inputs":dict(zip(paths,[sha256(x).hexdigest() for x in raw])),
            "trials":len(runs),"settings":settings,"shots_per_meter":SHOTS,"independent_preparations":settings*SHOTS,
            "scope":"All 108 relative stock-occupation ports on native rings 1 and 2, the three-outcome oriented currents of all six crossing gateways and an independent stock counter within ring 1. Uniform material exchange on the registered radius-five fixture.",
            "fixtures":named,"runs":runs}


if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--verify",action="store_true");args=parser.parse_args()
    s=build();raw=json.dumps(s,sort_keys=True,separators=(",",":")).encode()+b"\n"
    if args.verify:assert OUTPUT.read_bytes()==raw
    else:OUTPUT.write_bytes(raw)
    print(s["trials"],s["settings"],s["independent_preparations"],sha256(raw).hexdigest())
    for r in s["runs"][:4]:print(r["kind"],r["journal"][2]["region_clicks"],r["work"],r["work_interval"])
