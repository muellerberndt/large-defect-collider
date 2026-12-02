"""Compare every word on predeclared fixed perimeters and every primary record of their native shell reporters."""
import argparse
from itertools import groupby
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from archive_campaign import DEFAULT_DATA, ROOT, Release, Wiring, file_hash, read_traces, reference, require
from repair_history_trials import MISSING, PACKED, index_to_station, seed_rows, write_graph


OUTPUT="fixed-apertures.json"
FIELDS=("complete_perimeter","crossing_gateways","crossing_appointments","changed_crossing_words","changed_crossing_currents",
        "changed_quiet_crossings","interior_signed_hops","crossing_signed_hops","exterior_signed_hops","nonzero_enclosed_cuts",
        "complete_shell","shell_reporters","shell_endpoint_appointments","changed_shell_endpoint_words","distinct_changed_shell_reporters",
        "changed_final_interior_homes","changed_final_shell_homes","settled_enclosed_difference")


def signatures(stats):
    s=stats[:,4:].reshape(-1,3,len(FIELDS))
    good=stats[:,0]==0
    full=good & np.all(s[:,:,0]==1,axis=1) & np.all(s[:,:,10]==1,axis=1)
    mobile=(s[:,1,6]+s[:,1,7]+s[:,1,8])>0
    hidden=(s[:,1,13]==0)&(s[:,2,13]==0)&(s[:,1,16]==0)&(s[:,2,16]==0)
    return s,good,full,mobile,hidden


def summarize(stats):
    s,good,full,mobile,hidden=signatures(stats)
    by={}
    for i in range(3):
        p=s[good & (s[:,i,0]!=0),i,:]
        h=s[good & (s[:,i,10]!=0),i,:]
        by[str(i+1)]={
            "complete_perimeters":len(p),"complete_shells":len(h),
            "crossing_words_unchanged":int((p[:,3]==0).sum()),
            "crossing_currents_unchanged":int((p[:,4]==0).sum()),
            "quiet_words_distinguish_despite_same_currents":int(((p[:,3]>0)&(p[:,4]==0)).sum()),
            "ever_nonzero_enclosed":int((p[:,9]>0).sum()),
            "all_shell_primary_records_unchanged":int(((h[:,13]==0)&(h[:,16]==0)).sum()),
            "shell_detected_through_other_gateways":int(((h[:,13]>0)&(h[:,3]==0)).sum()),
            "unchanged_shell_with_interior_hop":int(((h[:,13]==0)&(h[:,16]==0)&(h[:,6]>0)).sum()),
            "unchanged_shell_with_different_final_interior":int(((h[:,13]==0)&(h[:,16]==0)&(h[:,15]>0)).sum())}
    inner_motion=(s[:,1,6]>0)
    work=stats[full&hidden,2:4]
    readings,counts=np.unique(work,axis=0,return_counts=True)
    return {"attempted":len(stats),"closed_controls":int(good.sum()),"all_three_domains_complete":int(full.sum()),
            "censored_or_incomplete":len(stats)-int(full.sum()),
            "identical_radius_two_and_three_shell_journals":int((full&hidden).sum()),
            "identical_remote_shells_with_different_interior_settlement":int((full&hidden&(s[:,1,15]>0)).sum()),
            "identical_remote_shells_with_interior_motion":int((full&hidden&inner_motion).sum()),
            "identical_remote_shells_with_interior_motion_and_changed_settlement":int((full&hidden&inner_motion&(s[:,1,15]>0)).sum()),
            "same_two_crossing_journals_with_interior_motion":int((full&(s[:,0,3]==0)&(s[:,1,3]==0)&(s[:,0,6]>0)).sum()),
            "same_signed_currents_but_distinct_outer_shells":int((full&(s[:,1,4]==0)&(s[:,2,4]==0)&~hidden).sum()),
            "identical_remote_shells_with_changed_site_gain":int(np.count_nonzero(work[:,0])),
            "identical_remote_shells_with_changed_bond_gain":int(np.count_nonzero(work[:,1])),
            "work_among_indistinguishable_remote_preparations":[[int(a),int(b),int(n)] for (a,b),n in zip(readings,counts)],
            "by_radius":by}


def dense_apertures(graph,seed,wire):
    """Compute both absolute finite journals by forwarding initial loads, without using the sparse difference schedule."""
    source,slot=map(int,seed)
    partner=int(graph[source]["neighbor"][slot])
    layers=[{source}]
    for _ in range(16):
        seen=set.union(*layers)
        layers.append({int(b) for a in layers[-1] for b in graph[a]["neighbor"] if b!=MISSING}-seen)
    patch=set.union(*layers)
    nodes=sorted(patch)
    names=dict(zip(nodes,map(int,index_to_station(wire,nodes))))
    homes=[{a:int(graph[a]["load"]&3) for a in patch} for _ in range(2)]
    words=[{},{}]
    schedule=[]
    for a in patch:
        for t in range(3):
            b=int(graph[a]["neighbor"][t]);rank=int(graph[a]["rank"][t]);word=int(graph[a]["receipt"][t])
            if rank in (0,255) or word==255 or (b in patch and b<a):continue
            schedule.append((rank,a,t,b,word))
    cuts=[];site_delta=0
    for rank,events in groupby(sorted(schedule),key=lambda e:e[0]):
        current_changed=False
        for _,a,t,b,word in events:
            x,y=word&3,(word>>2)&3
            require(x==homes[0][a] and (b not in patch or y==homes[0][b]),"Dense fixed aperture has a different native seal")
            if b in patch:
                back=int(np.flatnonzero(graph[b]["neighbor"]==a)[0])
            for arm in (0,1):
                own,peer=homes[arm][a],homes[arm][b] if b in patch else y
                held=arm==1 and {a,b}=={source,partner}
                service=0 if held else 2 if abs(own-peer)==2 else 1
                words[arm][a,t]=[rank,service,own,peer]
                if b in patch:words[arm][b,back]=[rank,service,peer,own]
                if service==2:
                    homes[arm][a]=1
                    if b in patch:homes[arm][b]=1
            if words[0][a,t]!=words[1][a,t]:require(b in patch,"Changed gateway left dense verification region")
            current_changed|=(words[0][a,t][1]==2)!=(words[1][a,t][1]==2)
            site_delta+=int(words[1][a,t][1]==2)-int(words[0][a,t][1]==2)
        if current_changed:
            diff={a:homes[1][a]-homes[0][a] for a in patch if homes[1][a]!=homes[0][a]}
            ends=[next((a for a,q in diff.items() if q==sign),None) for sign in (1,-1)]
            cuts.append({"rank":rank,"positive":names[ends[0]] if ends[0] is not None else None,
                         "negative":names[ends[1]] if ends[1] is not None else None,"packed":ends})
    domains=[]
    for radius in (1,2,3):
        interior=set.union(*layers[:radius+1]);shell=layers[radius]
        full=all(MISSING not in graph[a]["neighbor"] for a in interior)
        crossing=[[],[]];journal=[[],[]];shell_full=full
        for a in sorted(interior,key=names.get):
            for s in range(3):
                b=int(graph[a]["neighbor"][s])
                if b==MISSING or b in interior:continue
                t=int(np.flatnonzero(graph[b]["neighbor"]==a)[0])
                mutual=int(graph[a]["flags"])&(1<<s) and int(graph[b]["flags"])&(1<<t)
                if mutual and ((a,s) not in words[0] or (b,t) not in words[0]):full=False
                for arm in (0,1):
                    crossing[arm].append([names[a],s,names[b],t,int(bool(int(graph[a]["flags"])&(1<<s))),
                            int(bool(int(graph[b]["flags"])&(1<<t))),words[arm].get((a,s)),words[arm].get((b,t))])
        shell_full&=full
        for a in sorted(shell,key=names.get):
            for s in range(3):
                b=int(graph[a]["neighbor"][s])
                if b==MISSING:shell_full=False;continue
                t=int(np.flatnonzero(graph[b]["neighbor"]==a)[0])
                if int(graph[a]["flags"])&(1<<s) and int(graph[b]["flags"])&(1<<t) and (
                        (a,s) not in words[0] or (b,t) not in words[0]):shell_full=False
            for arm in (0,1):
                journal[arm].append([names[a],int(graph[a]["flags"]),int(graph[a]["load"]&3),homes[arm][a],
                                     [names.get(int(b)) for b in graph[a]["neighbor"]],
                                     [words[arm].get((a,s)) for s in range(3)]])
        changed_rows=[a!=b for a,b in zip(journal[0],journal[1])]
        changed_words=sum(1 for a,b in zip(journal[0],journal[1]) for x,y in zip(a[5],b[5]) if x!=y)
        physical_changes=sum(1 for a,b in zip(crossing[0],crossing[1]) if a[-2:]!=b[-2:])
        flags=[0,0,0];nonzero=0
        for j,c in enumerate(cuts):
            p,n=c["packed"];nonzero+=int((p in interior)!=(n in interior))
            if j==0 or p is None:continue
            for old,new in zip(cuts[j-1]["packed"],c["packed"]):
                if old==new or old is None:continue
                flags[1 if (old in interior)!=(new in interior) else 0 if old in interior else 2]+=1
        canon=lambda payload:file_hash(json.dumps(payload,separators=(",",":")).encode())
        domains.append({"radius":radius,"perimeter_complete":bool(full),"shell_complete":bool(shell_full),
                        "crossing_sha256":[canon(v) for v in crossing],"full_shell_sha256":[canon(v) for v in journal],
                        "shell_reporters":len(shell),"changed_shell_reporters":int(sum(changed_rows)),
                        "changed_shell_words":changed_words,"changed_crossing_words":physical_changes,
                        "settled_enclosed_difference":int(sum(homes[1][a]-homes[0][a] for a in interior)),
                        "changed_settled_interior_homes":int(sum(homes[1][a]!=homes[0][a] for a in interior)),
                        "interior_settled_differences":sorted([[names[a],homes[0][a],homes[1][a]] for a in interior if homes[1][a]!=homes[0][a]]),
                        "changed_settled_shell_homes":int(sum(homes[1][a]!=homes[0][a] for a in shell)),
                        "hops_by_location":flags,"nonzero_cuts":nonzero,"crossing_records":crossing,"shell_records":journal})
    for c in cuts:del c["packed"]
    bond_delta=0
    for a in patch:
        for slot,neigh in enumerate(graph[a]["neighbor"]):
            b=int(neigh)
            if b==MISSING or (int(graph[a]["flags"])&(1<<slot))==0 or (b in patch and b<a):continue
            back=int(np.flatnonzero(graph[b]["neighbor"]==a)[0])
            if (int(graph[b]["flags"])&(1<<back))==0:continue
            old_b=homes[0][b] if b in patch else int(graph[b]["load"]>>2)
            new_b=homes[1][b] if b in patch else old_b
            bond_delta+=int(abs(homes[0][a]-old_b)==2)-int(abs(homes[1][a]-new_b)==2)
    return domains,cuts,[site_delta,bond_delta]


def by_board(board,release,replay_meta,wire_meta,program,folder):
    base,extra=read_traces(release,board,replay_meta)
    _,unique=np.unique(extra["source_offset"],return_index=True)
    trace=np.concatenate((base,extra[unique]));wire=Wiring(release,board,wire_meta)
    chart=folder/"primary";seeds=folder/"seeds";out=folder/"result"
    write_graph(wire,chart);starts=seed_rows(wire,trace);starts.tofile(seeds)
    print(f"{board}: comparing the full fixed shell and crossing journals of {len(starts):,} preparations",flush=True)
    subprocess.run([str(program),str(chart),str(seeds),str(out)],check=True)
    raw=np.fromfile(out,dtype="<i4").reshape(len(starts),4+3*len(FIELDS))
    s,good,full,mobile,hidden=signatures(raw)
    choices={};complete=np.arange(len(raw))<len(base)
    for key,mask in {"identical_remote_motion":hidden&(s[:,1,6]>0)&(s[:,1,15]>0),
                     "quiet_shell_distinguishes":~hidden&(s[:,1,4]==0)&(s[:,2,4]==0)&(s[:,1,3]>0),
                     "identical_remote_work":hidden&(raw[:,2]!=0)&(raw[:,3]!=0),
                     "visible_crossing":(s[:,1,4]>0)&(s[:,1,9]>0)}.items():
        eligible=np.flatnonzero(full&complete&mask)
        if len(eligible):choices[key]=int(eligible[np.argmin(s[eligible,1,6]+s[eligible,1,7]+s[eligible,1,8])])
    graph=np.memmap(chart,dtype=PACKED,mode="r")
    checks=set(choices.values())|set(np.linspace(0,len(trace)-1,25,dtype=int).tolist())
    cases={}
    for i in sorted(checks):
        domains,cuts,work=dense_apertures(graph,starts[i],wire)
        require(work==raw[i,2:4].tolist(),"Independent fixed-aperture work differs")
        for j,r in enumerate(domains):
            m=dict(zip(FIELDS,map(int,s[i,j])))
            for key,field in {"perimeter_complete":"complete_perimeter","shell_complete":"complete_shell",
                                "changed_shell_words":"changed_shell_endpoint_words","changed_shell_reporters":"distinct_changed_shell_reporters",
                                "changed_crossing_words":"changed_crossing_words","settled_enclosed_difference":"settled_enclosed_difference",
                                "changed_settled_interior_homes":"changed_final_interior_homes","changed_settled_shell_homes":"changed_final_shell_homes",
                                "nonzero_cuts":"nonzero_enclosed_cuts"}.items():require(r[key]==m[field],f"Dense aperture {board}/{i}/{j+1} differs on {field}")
            require(r["hops_by_location"]==[m["interior_signed_hops"],m["crossing_signed_hops"],m["exterior_signed_hops"]],"Dense inside/crossing/outside hops differ")
        for key,idx in choices.items():
            if i==idx:cases[key]={**reference(trace[i]),"cuts":cuts,"fixed_apertures":domains,
                                   "site_work_delta_gaps":work[0],"bond_work_delta_half_gaps":work[1]}
    report={"complete":summarize(raw[:len(base)]),"supplemental":summarize(raw[len(base):]),
            "dense_full_aperture_trials":len(checks),"cases":cases,"all_preparation_results_sha256":file_hash(starts.tobytes()+raw.tobytes())}
    print(f"{board}: {report['complete']['identical_remote_shells_with_interior_motion']:,} mobile interiors with identical remote shell journals",flush=True)
    del graph,wire
    for path in (chart,seeds,out):path.unlink()
    return report


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--data",type=Path,default=DEFAULT_DATA);ap.add_argument("--output",type=Path);ap.add_argument("--verify",action="store_true");args=ap.parse_args()
    release=Release(args.data);replay=release.manifest("screen-replay/manifest.json");wiring=release.manifest("native-wiring/manifest.json")
    report={"schema":"oph.ldc.fixed-aperture.v1","boards":{},
            "instruments":"Fixed geodesic balls at radius one, two and three about the catalogued source. Perimeter words include both directed regulated crossing receipts. Full shell journals include each named reporter's enrollment, native neighbors, initial and settled home, all three appointments with incoming loads and operation.",
            "producer_sha256":file_hash((ROOT/"tools/fixed-aperture.rs").read_bytes())}
    with TemporaryDirectory(prefix="ldc-fixed-shells-") as tmp:
        folder=Path(tmp);program=folder/"fixed-apertures"
        subprocess.run(["rustc","--edition=2021","-O",str(ROOT/"tools/fixed-aperture.rs"),"-o",str(program)],check=True)
        for board in ("l13","l202"):report["boards"][board]=by_board(board,release,replay,wiring,program,folder)
    report["input_sha256"]=file_hash("".join(f"{k}\0{v}\n" for k,v in sorted(release.files.items())).encode())
    raw=json.dumps(report,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n"
    out=args.output or args.data/OUTPUT
    if args.verify:require(raw==out.read_bytes(),"Fixed aperture journal census differs")
    else:out.write_bytes(raw)
    print(f"{'Verified' if args.verify else 'Wrote'} {out} · SHA-256 {file_hash(raw)}",flush=True)


if __name__=="__main__":main()
