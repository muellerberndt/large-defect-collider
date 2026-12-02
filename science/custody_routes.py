"""Compile authenticated internal port permutations across native gateways and station-to-journal routes."""
import hashlib
import json
import subprocess
from pathlib import Path
import sys
import networkx as nx
import numpy as np

ROOT=Path(__file__).resolve().parents[1]; DATA=ROOT/"docs/LSS/data"
def build():
    packet=json.loads((DATA/"compact-cells.json").read_bytes())
    audit=json.loads((DATA/"compact-exchange-audit.json").read_bytes())
    relay=json.loads((DATA/"volume-journal-relays.json").read_bytes())
    true_geometry=json.loads(subprocess.check_output(["node","tools/custody-geometry.mjs"],cwd=ROOT))
    graph=nx.Graph();graph.add_nodes_from(range(12));graph.add_edges_from(packet["internal"])
    automorphisms=sorted(tuple(iso[p] for p in range(12)) for iso in nx.isomorphism.GraphMatcher(graph,graph).isomorphisms_iter())
    assert len(automorphisms)==120
    shortest={(a,b):min(tuple(p) for p in nx.all_shortest_paths(graph,a,b)) for a in range(12) for b in range(12)}
    frames={tuple(x["mouths_by_slot"]):x for x in audit["frames"]}
    def data(stations,geometry,links,pathid,board,central):
        routes=[]
        # A station with extra dark dimensions can store the transported two-mode
        # subcode. Choose a certified template that is zero on every ACTUAL mouth.
        carrying = frames[tuple(stations[0]["mouths"])]
        for i,lin in enumerate(links):
            a,b=lin["material_ports"];u,v=stations[i],stations[i+1]
            fa=carrying
            support=sorted(fa["compact_support"])
            exact=frames.get(tuple(v["mouths"]))
            candidates=[exact] if exact else [f for f in frames.values() if set(f["compact_support"]).isdisjoint(v["mouths"])]
            assert candidates
            Pu=np.asarray(fa["projector_numerators"])/fa["projector_denominator"]
            choices=[]
            for fb in candidates:
                Pv=np.asarray(fb["projector_numerators"])/fb["projector_denominator"]
                for perm in automorphisms:
                    if perm[a]==b and np.array_equal(Pu,Pv[np.ix_(perm,perm)]):
                        choices.append((perm,fb))
            assert choices, (u["mouths"],v["mouths"],a,b)
            def cost(s):
                return sum(len(shortest[p,a])+len(shortest[s[p],b]) for p in support)
            perm,fb=min(choices,key=lambda x:(cost(x[0]),x[0],x[1]["frame"]));carrying=fb;moves=[];cuts=[]
            assert set(fb["compact_support"]).isdisjoint(v["mouths"])
            assert set(fa["compact_support"]).isdisjoint(u["mouths"])
            Pu=np.asarray(fa["projector_numerators"])/fa["projector_denominator"]
            Pv=np.asarray(fb["projector_numerators"])/fb["projector_denominator"]
            assert np.array_equal(Pu,Pv[np.ix_(perm,perm)])
            for p in support:
                prior=[]
                for cell,seq in [(i,shortest[p,a]),(i+1,shortest[perm[p],b])]:
                    prior.extend([[12*cell+l,12*cell+r] for l,r in zip(seq,seq[1:])])
                moves.extend(prior+[[12*i+a,12*(i+1)+b]]+prior[::-1]);cuts.append(len(moves))
            apparent=list(range(12*len(stations)))
            for j,k in moves:apparent[j],apparent[k]=apparent[k],apparent[j]
            expected=list(range(len(apparent)))
            for p in support:
                j,k=12*i+p,12*(i+1)+perm[p];expected[j],expected[k]=expected[k],expected[j]
            assert expected==apparent
            routes.append({"gateway":lin,"source_template":fa["frame"],"destination_template":fb["frame"],"automorphism":list(perm),"moves":moves,"component_cuts":cuts,"support":support,
                           "crossings":sum(j//12!=k//12 for j,k in moves)})
        f=frames[tuple(stations[0]["mouths"])];basis=np.array(f["basis_columns"],dtype=float)
        u=basis[0]/np.linalg.norm(basis[0]);v=basis[1]-u*(basis[1]@u);v/=np.linalg.norm(v)
        return {"id":pathid,"board":board,"stations":stations,"geometry":geometry,"hops":routes,"central":central,
                "source_basis":np.stack([u,v]).round(14).tolist(),"source_support":f["compact_support"]}
    output=[]
    for case in packet["cases"]:
        source=case["cells"][0]
        for a,p,b,q in case["gateways"]:
            if a!=0:continue
            dest=case["cells"][b]
            gate={"from":source["offset"],"to":dest["offset"],"slots":[source["mouths"].index(p),dest["mouths"].index(q)],"material_ports":[p,q]}
            output.append(data([source,dest],case["geometry"],[gate],str(case["id"])+"-s"+str(gate["slots"][0]),case["board"],False))
    for board,b in relay["boards"].items():
        g=true_geometry[board];stations=g["stations"]
        for s in stations:s["mouths"]=b["slot_to_material_ports"][str(s["offset"])]
        output.append(data(stations,g["geometry"],b["source_path"]["edges"],"observer0",board,True))
    assert all(h["crossings"]==6 for r in output for h in r["hops"])
    sources=["compact-cells.json","compact-exchange-audit.json","volume-journal-relays.json"]
    return {"schema":1,"internal":packet["internal"],"routes":output,"sources":{s:hashlib.sha256((DATA/s).read_bytes()).hexdigest() for s in sources}}
if __name__=="__main__":
    out=build();blob=(json.dumps(out,separators=(",",":"))+"\n").encode();p=DATA/"compact-custody-routes.json"
    if "--verify" in sys.argv:assert p.read_bytes()==blob
    else:p.write_bytes(blob)
    print([(r["board"],r["id"],len(r["hops"]),sum(len(h["moves"]) for h in r["hops"])) for r in out["routes"] if r["central"]])
