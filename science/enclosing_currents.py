"""Test enclosed signed load contrasts on two independent native rims throughout the held-write census."""
import argparse
from collections import Counter
from itertools import groupby
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from archive_campaign import DEFAULT_DATA, ROOT, Release, Wiring, file_hash, histogram, read_traces, reference, require
from repair_history_trials import MISSING, PACKED, index_to_station, seed_rows, write_graph


OUTPUT="enclosing-currents.json"
FIELDS=("censored","current_rank_cuts","signed_pair_cuts","pair_closures","positive_hops","negative_hops",
        "complete_rim_readings","incomplete_rim_attempts","isolated_radius_one","isolated_radius_two",
        "compensated_radius_one","compensated_radius_two","hops_witnessed_radius_one",
        "hops_witnessed_both_radii","simultaneous_two_end_hops","cuts_with_two_rim_isolation","halo_touched")


def native_trace(program,graphfile,seedfile,result,i,wire):
    raw=subprocess.check_output([str(program),str(graphfile),str(seedfile),str(result),str(i)],text=True)
    cuts,stations=[],set()
    for line in raw.splitlines():
        mark,*values=line.split()
        v=list(map(int,values))
        if mark=="C":
            rank,positive,negative=v
            cuts.append({"rank":rank,"positive":positive,"negative":negative,"rims":[]})
            stations.update([x for x in (positive,negative) if x>=0])
        elif mark=="R":
            rank,sign,center,radius,complete,original,held,local,edges=v
            require(cuts[-1]["rank"]==rank,"Rim rank differs")
            cuts[-1]["rims"].append({"center":center,"sign":1 if sign==0 else -1,"radius":radius,
                                     "complete":bool(complete),"baseline_inward":original,"control_inward":held,
                                     "enclosed_load_difference":local,"edges":edges,"gateways":[]})
        elif mark=="B":
            rank,sign,radius,a,slot,b,back=v
            r=cuts[-1]["rims"][-1]
            require(cuts[-1]["rank"]==rank and r["radius"]==radius and r["sign"]==(1 if sign==0 else -1),
                    "Rim gateway attached to wrong region")
            r["gateways"].append([a,slot,b,back])
            stations.update((a,b))
        else:raise ValueError("Unrecognized rim trace")
    ids=sorted(stations)
    names=dict(zip(ids,map(int,index_to_station(wire,ids))))
    for cut in cuts:
        for pole in ("positive","negative"):cut[pole]=names[cut[pole]] if cut[pole]>=0 else None
        for r in cut["rims"]:
            r["center"]=names[r["center"]]
            if r["complete"]:require(len(r["gateways"])==r["edges"],"A sampled perimeter lost a gateway")
            r["gateways"]=sorted([[names[a],s,names[b],t] for a,s,b,t in r["gateways"]])
    return cuts


def dense_rims(graph,seed,wire,published):
    """Simulate both complete forward schedules inside a patch. Read home loads and rim journals independently."""
    source,slot=map(int,seed)
    partner=int(graph[source]["neighbor"][slot])
    region={source,partner};front=region.copy()
    for _ in range(18):
        front={int(b) for a in front for b in graph[a]["neighbor"] if b!=MISSING}-region
        region.update(front)
    events=[]
    for a in region:
        for s in range(3):
            b,rank,word=(int(graph[a][col][s]) for col in ("neighbor","rank","receipt"))
            if rank in (0,255) or word==255 or (b in region and b<a):continue
            events.append((rank,a,b,s,word))
    events.sort()
    initial={a:int(graph[a]["load"]&3) for a in region}
    archived=initial.copy();held=initial.copy()
    receipts={}
    nodes=sorted(region)
    names=dict(zip(nodes,map(int,index_to_station(wire,nodes))))
    packed={native:key for key,native in names.items()}
    measured={c["rank"]:c for c in published}
    cuts=0
    for rank,group in groupby(events,key=lambda ev:ev[0]):
        current_changed=False
        for _,a,b,slot,word in group:
            x,y=archived[a],archived[b] if b in region else ((word>>2)&3)
            u,v=held[a],held[b] if b in region else y
            require(x==word&3 and y==(word>>2)&3,"Dense rim oracle baseline differs")
            base=abs(x-y)==2
            altered=abs(u-v)==2 and {a,b}!={source,partner}
            if (x,y)!=(u,v) or altered!=base:require(b in region,"Dense rim oracle encountered a cropped arm")
            current_changed|=base!=altered
            old,new=(x-1 if base else 0),(u-1 if altered else 0)
            receipts[a,b]=(old,new);receipts[b,a]=(-old,-new)
            if base:
                archived[a]=1
                if b in region:archived[b]=1
            if altered:
                held[a]=1
                if b in region:held[b]=1
        if not current_changed:continue
        cuts+=1
        cut=measured[rank]
        diff={a:held[a]-archived[a] for a in region if held[a]!=archived[a]}
        for pole,sign in (("positive",1),("negative",-1)):
            p=[names[a] for a,val in diff.items() if val==sign]
            require(p==([] if cut[pole] is None else [cut[pole]]),"Dense rim oracle observed different signed homes")
        for r in cut["rims"]:
            center=packed[r["center"]]
            inner={center};edge=inner.copy();charted=True
            for _ in range(r["radius"]):
                if any(MISSING in graph[a]["neighbor"] for a in edge):charted=False
                edge={int(b) for a in edge for b in graph[a]["neighbor"] if b!=MISSING}-inner
                inner.update(edge)
            out=[]
            for a in inner:
                for s,neighbor in enumerate(graph[a]["neighbor"]):
                    b=int(neighbor)
                    if b==MISSING:charted=False;continue
                    if b in inner:continue
                    t=np.flatnonzero(graph[b]["neighbor"]==a)
                    require(len(t)==1,"Missing reverse port in oracle rim")
                    back=int(t[0]);out.append((a,s,b,back))
                    if (int(graph[a]["flags"])>>s)&1 and (int(graph[b]["flags"])>>back)&1 and (
                            int(graph[a]["rank"][s]) in (0,255) or int(graph[a]["receipt"][s])==255 or int(graph[b]["receipt"][back])==255):
                        charted=False
            require(charted==r["complete"],"Rim geometry completion differs")
            if not charted:continue
            require(sorted([[names[a],s,names[b],t] for a,s,b,t in out])==r["gateways"],"Perimeter ports differ")
            local=sum(held[a]-archived[a] for a in inner)
            gain=[-sum(receipts.get((a,b),(0,0))[arm] for a,_,b,_ in out) for arm in (0,1)]
            require(gain==[r["baseline_inward"],r["control_inward"]] and local==r["enclosed_load_difference"]==gain[1]-gain[0],
                    "Independent absolute perimeter readings differ from enclosed home loads")
    require(cuts==len(published),"Dense oracle found a different number of physical current cuts")


def summarize(stats,records):
    good=stats[:,0]==0
    s=stats[good]
    moved=s[:,4]+s[:,5]
    return {"attempted":len(stats),"closed":int(good.sum()),"censored":int((~good).sum()),
            "totals":dict(zip(FIELDS,map(int,s.sum(axis=0)))),
            "histories_with_motion":int((moved>0).sum()),"histories_with_radius_one_motion":int((s[:,12]>0).sum()),
            "histories_with_two_rim_motion":int((s[:,13]>0).sum()),"histories_with_two_rim_isolation":int((s[:,15]>0).sum()),
            "distinct_catalogue_records_with_motion":int(np.unique(records[good][moved>0]).size),
            "distinct_catalogue_records_with_two_rim_motion":int(np.unique(records[good][s[:,13]>0]).size),
            "total_signed_hops_histogram":histogram(moved),"two_rim_motion_histogram":histogram(s[:,13])}


def board_run(board,release,replay_meta,wire_meta,program,folder):
    complete,extra=read_traces(release,board,replay_meta)
    _,unique=np.unique(extra["source_offset"],return_index=True)
    traces=np.concatenate((complete,extra[unique]))
    wire=Wiring(release,board,wire_meta)
    chart=folder/"primary"; seeds=folder/"seeds";results=folder/"results"
    write_graph(wire,chart);start=seed_rows(wire,traces);start.tofile(seeds)
    print(f"{board}: checking two enclosing rims through all {len(traces):,} matched preparations",flush=True)
    subprocess.run([str(program),str(chart),str(seeds),str(results)],check=True)
    stats=np.fromfile(results,dtype="<i4").reshape(len(traces),len(FIELDS))
    closed=stats[:,0]==0
    visible=np.arange(len(traces))<len(complete)
    movement=stats[:,4]+stats[:,5]
    choices={}
    for key,mask in {"two_rims_follow":stats[:,13]>0,"one_rim_follows":(stats[:,12]>0)&(stats[:,13]==0),
                     "compensated_birth":movement==0,"rematched_closure":stats[:,3]>0,
                     "longest_signed_route":movement>0,"boundary_read":~visible}.items():
        candidates=np.flatnonzero(closed & mask & (visible if key!="boundary_read" else True))
        if len(candidates):
            idx=np.argmax(movement[candidates]) if key=="longest_signed_route" else np.argmin(stats[candidates,1])
            choices[key]=int(candidates[idx])
    graph=np.memmap(chart,dtype=PACKED,mode="r")
    cases={}
    verified=np.flatnonzero(closed)
    sample=set(choices.values())|set(verified[np.linspace(0,len(verified)-1,23,dtype=int)].tolist())
    for i in sorted(sample):
        cuts=native_trace(program,chart,seeds,folder/"pick",i,wire)
        dense_rims(graph,start[i],wire,cuts)
        for name,idx in choices.items():
            if idx==i:cases[name]={**reference(traces[i],not visible[i]),"cuts":cuts,"readings":dict(zip(FIELDS,map(int,stats[i])))}
    report={"complete":summarize(stats[:len(complete)],traces["record_id"][:len(complete)]),
            "supplemental":summarize(stats[len(complete):],traces["record_id"][len(complete):]),
            "dense_forward_verifications":len(sample),"all_seed_and_rim_results_sha256":file_hash(start.tobytes()+stats.tobytes()),
            "cases":cases}
    print(f"{board}: {report['complete']['histories_with_motion']:,} mobile signs; "
          f"{report['complete']['histories_with_two_rim_motion']:,} tracked on two independent rims",flush=True)
    del graph,wire
    for f in (chart,seeds,results):f.unlink()
    return report


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data",type=Path,default=DEFAULT_DATA);ap.add_argument("--output",type=Path);ap.add_argument("--verify",action="store_true")
    args=ap.parse_args()
    release=Release(args.data)
    replay=release.manifest("screen-replay/manifest.json");wire=release.manifest("native-wiring/manifest.json")
    report={"schema":"oph.ldc.signed-rim-transport.v1","boards":{},
            "instrument":"Read the two arms' cumulative signed strict currents across the geodesic rims of radius one and two at the end of each rank with changed current. Compare with the held minus ordinary enclosed sharp home load.",
            "production_sha256":file_hash((ROOT/"tools/enclosing-currents.rs").read_bytes()),
            "primary_driver_sha256":file_hash((ROOT/"tools/repair-history.rs").read_bytes()),
            "kernel_sha256":file_hash((ROOT/"src/engine.rs").read_bytes())}
    with TemporaryDirectory(prefix="ldc-enclosing-currents-") as tmp:
        folder=Path(tmp);program=folder/"enclosing-currents"
        subprocess.run(["rustc","--edition=2021","-O",str(ROOT/"tools/enclosing-currents.rs"),"-o",str(program)],check=True)
        for board in ("l13","l202"):report["boards"][board]=board_run(board,release,replay,wire,program,folder)
    report["input_sha256"]=file_hash("".join(f"{k}\0{v}\n" for k,v in sorted(release.files.items())).encode())
    raw=json.dumps(report,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n"
    out=args.output or args.data/OUTPUT
    if args.verify:require(raw==out.read_bytes(),"Enclosing-current report differs")
    else:out.write_bytes(raw)
    print(f"{'Verified' if args.verify else 'Wrote'} {out} · SHA-256 {file_hash(raw)}",flush=True)


if __name__=="__main__":main()
