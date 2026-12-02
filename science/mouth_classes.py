"""Classify every choice of three mouth coordinates on one native exchange cell, including an enrolled exceptional relay."""
import argparse
from collections import Counter
from itertools import combinations
import json
from pathlib import Path
import tempfile

import networkx as nx
import numpy as np
import sympy as sp

from compact_custody_audit import port_permutations
from compact_exchange_audit import ROOT, DATA, digest
from volume_journal_relays import l13_material


OUTPUT = "mouth-classes.json"
ROOT5 = sp.sqrt(5)


def clean(x):
    return sp.simplify(sp.radsimp(x))


def exact_matrix(x):
    return [[str(clean(x[i,j])) for j in range(x.cols)] for i in range(x.rows)]


def spectrum(graph):
    a=sp.Matrix(nx.to_numpy_array(graph,nodelist=range(12),dtype=int))
    phi=(1+ROOT5)/2
    coordinates=sp.Matrix([[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],
                           [0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],
                           [phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]])
    eigenspaces=[(sp.Integer(5),sp.ones(12,1)),(ROOT5,coordinates),
                 (sp.Integer(-1),sp.Matrix.hstack(*(a+sp.eye(12)).nullspace())),
                 (-ROOT5,coordinates.subs(ROOT5,-ROOT5))]
    for ev,u in eigenspaces:
        assert u.rank()==u.cols and (a*u-ev*u).applyfunc(clean)==sp.zeros(12,u.cols)
    assert sum(u.cols for _,u in eigenspaces)==12
    return a,eigenspaces


def dark_levels(mouths,a,eigenspaces):
    levels=[];dimension=0
    for energy,u in eigenspaces:
        k=u.extract(mouths,range(u.cols)).nullspace()
        d=len(k);dimension+=d;basis=None;projector=sp.zeros(12,12)
        if d:
            basis=(u*sp.Matrix.hstack(*k)).applyfunc(clean)
            projector=(basis*(basis.T*basis).inv()*basis.T).applyfunc(clean)
            assert (a*projector-energy*projector).applyfunc(clean)==sp.zeros(12,12)
            assert (projector*projector-projector).applyfunc(clean)==sp.zeros(12,12)
            assert projector==projector.T and sp.trace(projector).simplify()==d
        assert all(projector.row(m)==sp.zeros(1,12) for m in mouths)
        levels.append({"adjacency":str(energy),"exchange_frequency":str(clean((5-energy)/2)),
                       "cell_multiplicity":u.cols,"dark_nullity":d,"mouth_rank":u.cols-d,
                       "support_ports":[p for p in range(12) if projector[p,p]!=0],
                       "point_source_weights":[str(projector[p,p]) for p in range(12)],
                       "basis_columns":exact_matrix(basis.T) if basis is not None else [],
                       "projector":exact_matrix(projector) if d else None})
    reader=sp.eye(12).extract(mouths,range(12))
    observation=sp.Matrix.vstack(*(reader*a**k for k in range(4)))
    assert observation.rank()==12-dimension
    return levels,observation.rank()


def classify(graph,automorphisms,a,eigenspaces):
    unseen=set(combinations(range(12),3));all_sets={};classes={}
    while unseen:
        representative=min(unseen)
        reached={tuple(sorted(m[v] for v in representative)):m for m in reversed(automorphisms)}
        orbit=set(reached);assert orbit<=unseen;unseen-=orbit
        distance=sorted(nx.shortest_path_length(graph,x,y) for x,y in combinations(representative,2))
        name="".join(map(str,distance));assert name not in classes
        levels,rank=dark_levels(representative,a,eigenspaces)
        classes[name]={"pair_distances":distance,"representative":list(representative),
                       "triples":len(orbit),"stabilizer":len(automorphisms)//len(orbit),
                       "visible_moment_rank":rank,"levels":levels}
        for m,permutation in reached.items():
            all_sets[m]={"mouths":list(m),"class":name,"representative_to_mouths":list(permutation)}
    assert set(all_sets)==set(combinations(range(12),3))
    assert sorted((k,c["triples"]) for k,c in classes.items())==[("111",20),("112",60),("122",60),("123",60),("222",20)]
    # Exact antipodal quotient. The complete A=-1 subspace is constant on
    # each pair and has zero sum across the six pair values.
    antipode={v:next(w for w in graph if nx.shortest_path_length(graph,v,w)==3) for v in graph}
    axes=sorted({tuple(sorted((v,w))) for v,w in antipode.items()})
    group={v:i for i,ports in enumerate(axes) for v in ports}
    lift=sp.Matrix(12,6,lambda v,k:int(group[v]==k))
    rev=sp.Matrix(12,12,lambda v,w:int(antipode[v]==w))
    assert a*lift==lift*(sp.ones(6,6)-sp.eye(6))
    assert (sp.eye(12)-rev)*(a*a)==5*(sp.eye(12)-rev)
    for mouths,witness in all_sets.items():
        free=set(range(6))-{group[v] for v in mouths};count=len(free)
        representative=classes[witness["class"]]["levels"][2]
        permutation=witness["representative_to_mouths"];inverse={v:k for k,v in enumerate(permutation)}
        assert representative["dark_nullity"]==count-1
        for v in range(12):
            for w in range(12):
                expected=(sp.Rational(int(group[v]==group[w]),2)-sp.Rational(1,2*count)
                          if group[v] in free and group[w] in free else 0)
                assert sp.Rational(representative["projector"][inverse[v]][inverse[w]])==expected
    return classes,all_sets


def representative_weights(triple,classes,all_sets):
    key=tuple(sorted(triple));w=all_sets[key]
    p=w["representative_to_mouths"];inv=np.argsort(p)
    return [{"exchange_frequency":v["exchange_frequency"],"dark_nullity":v["dark_nullity"],
             "point_source_weights":[v["point_source_weights"][int(i)] for i in inv],
             "support_ports":[p for p,i in enumerate(inv) if v["point_source_weights"][int(i)]!="0"]}
            for v in classes[w["class"]]["levels"]]


def subcode_route(standard,permutations,relay):
    q0=np.array(standard["frames"][0]["projector_numerators"],dtype=int)
    orbit={}
    for m in permutations:
        q=np.zeros_like(q0);q[np.ix_(m,m)]=q0
        orbit[q.tobytes()]=q
    exceptional=[1,2,3]
    compatible=sorted([np.flatnonzero(q.diagonal()).tolist() for q in orbit.values() if not np.any(q[exceptional])])
    assert len(orbit)==10 and compatible==[[4,5,6,7,8,11],[4,5,6,7,9,10]]
    named=relay["boards"]["l13"];ports=named["slot_to_material_ports"];edges=named["source_path"]["edges"]
    pure=next(f for f in standard["frames"] if f["mouths_by_slot"]==ports[str(edges[0]["from"])])
    q0=np.array(pure["projector_numerators"],dtype=int)
    states={q0.tobytes():(q0,[])};widths=[]
    for e in edges:
        left,right=e["material_ports"];next_states={}
        for previous,history in states.values():
            for m in permutations:
                if m[left]!=right:continue
                q=np.zeros_like(previous);q[np.ix_(m,m)]=previous
                if np.any(q[ports[str(e["to"])]]):continue
                path=[*history,{"edge":e,"native_automorphism":list(m),
                               "target_support":np.flatnonzero(q.diagonal()).tolist(),"target_projector_sixths":q.tolist()}]
                next_states.setdefault(q.tobytes(),(q,path))
        states=next_states;widths.append(len(states));assert states
    end,route=next(iter(states.values()))
    target=next(f for f in standard["frames"] if f["mouths_by_slot"]==ports[str(edges[-1]["to"])])
    assert np.array_equal(end,target["projector_numerators"])
    return {"standard_projector_orbit":len(orbit),"exceptional_standard_subcode_supports":compatible,
            "source_offset":edges[0]["from"],"target_offset":edges[-1]["to"],
            "reachable_subcodes_after_each_hop":widths,"verified_route":route}


def actual_aperture(data,rer,cache,all_sets):
    raw=(data/"volume-apertures.json").read_bytes();ap=json.loads(raw)["boards"]["l13"]
    owners=[n["offset"] for n in ap["stations"]];read,source,ports,rows=l13_material(rer,cache,[owners])
    classes={n:all_sets[tuple(sorted(ports[str(n)]))]["class"] for n in owners}
    graph=nx.Graph();graph.add_nodes_from(owners);missing=Counter()
    for i,si,j,sj in ap["edges"]:
        a,b=owners[i],owners[j]
        left,lp,la=rows[a];right,rp,ra=rows[b]
        assert left[si]==b and right[sj]==a and lp[si]==rp[3+sj] and rp[sj]==lp[3+si]
        flags=[la[47] and la[7]&(1<<si),ra[47] and ra[7]&(1<<sj)]
        if not all(flags):
            missing["single_endpoint_only" if any(flags) else "both_endpoints_absent"]+=1
            continue
        read(a,b);graph.add_edge(a,b)
    ordinary=graph.subgraph(n for n in owners if classes[n]=="222")
    alternatives=list(nx.all_shortest_paths(ordinary,10,0))
    shortest=list(nx.all_shortest_paths(graph,10,0))
    assert all(len(p)==9 and any(classes[n]!="222" for n in p) for p in shortest)
    assert len(shortest)==3 and min(len(p) for p in alternatives)==11
    bypass=min(alternatives);sealed=[read(a,b) for a,b in zip(bypass,bypass[1:])]
    original_ingress=next(n["report"][1] for n in ap["stations"] if n["offset"]==10)
    return {"aperture_sha256":digest(raw),"native_archive":source,"owners":len(owners),
            "enrolled_gateways":len(graph.edges),"unenrolled_gateways":sum(missing.values()),"missing_enrollment_reasons":dict(missing),"class_counts":dict(Counter(classes.values())),
            "frame_rows":[{"offset":n,"mouths_by_slot":ports[str(n)],"class":classes[n]} for n in owners],
            "shortest_enrolled_routes":shortest,"shortest_full_code_bypasses":len(alternatives),
            "one_full_code_bypass":bypass,"bypass_mutual_enrollment_receipts":sealed,
            "bypass_center_ingress":sealed[-1]["slots"][1],"source_original_ingress":original_ingress}


def build(data,rer,cache):
    compact=(data/"compact-exchange-audit.json").read_bytes();standard=json.loads(compact)
    relay_raw=(data/"volume-journal-relays.json").read_bytes();relay=json.loads(relay_raw)
    graph=nx.Graph();graph.add_nodes_from(range(12));graph.add_edges_from(standard["edges"])
    autos=port_permutations(graph);a,spec=spectrum(graph);classes,all_sets=classify(graph,autos,a,spec)
    local={all_sets[tuple(sorted(f["mouths_by_slot"]))]["class"] for f in standard["frames"]}
    assert local=={"222"}
    relay_classes={n:dict(Counter(all_sets[tuple(sorted(m))]["class"] for m in r["slot_to_material_ports"].values()))
                   for n,r in relay["boards"].items()}
    local_counts={b:sum(coverage["stations_by_frame"]) for b,coverage in standard["coverage"].items()}
    assert all(local_counts[b]==standard["coverage"][b]["station_mouth_charts"] for b in local_counts)
    return {"schema":"oph.ldc.native-three-mouth-orbits.v1","domain":"Every three-of-twelve external mouth set on the same uniform 30-seam echosahedral exchange cell. Native witnessing is recorded separately for each certified release and named path.",
            "native_internal_automorphisms":len(autos),"distinct_mouth_sets":len(all_sets),
            "compact_certificate_sha256":digest(compact),"journal_relay_sha256":digest(relay_raw),
            "classes":classes,"sets":[all_sets[m] for m in sorted(all_sets)],
            "published_local_slices":{"known_mouth_class":"222","addresses":local_counts},
            "named_journal_route_station_classes":relay_classes,
            "exceptional_registered_station":{"board":"l13","offset":67108867,"mouths":[1,2,3],
                                             "class":"123","levels":representative_weights([1,2,3],classes,all_sets)},
            "unknown_two_mode_relay":subcode_route(standard,autos,relay),
            "level13_registered_aperture":actual_aperture(data,rer,cache,all_sets)}


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--data",type=Path,default=DATA)
    p.add_argument("--rer",type=Path,default=ROOT.parent/"reverse-engineering-reality")
    p.add_argument("--cache",type=Path,default=Path(tempfile.gettempdir())/"ldc-native-central-relay")
    p.add_argument("--output",type=Path);p.add_argument("--verify",action="store_true");args=p.parse_args()
    report=build(args.data,args.rer,args.cache);raw=json.dumps(report,sort_keys=True,separators=(",",":")).encode()+b"\n";target=args.output or args.data/OUTPUT
    if args.verify:assert target.read_bytes()==raw
    else:target.write_bytes(raw)
    print(f"{len(report['classes'])} native classes · {report['distinct_mouth_sets']} sets · {digest(raw)}")
    for code,v in sorted(report["classes"].items()):print(code,v["triples"],[x["dark_nullity"] for x in v["levels"]],v["visible_moment_rank"])
    print(report["level13_registered_aperture"]["class_counts"])


if __name__=="__main__":main()
