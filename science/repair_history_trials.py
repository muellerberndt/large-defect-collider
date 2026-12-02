"""Withhold each catalogued strict write, replay the frozen native primary schedule, and audit both arms."""
import argparse
from collections import Counter
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from archive_campaign import (DEFAULT_DATA, ROOT, Release, Wiring, file_hash, histogram,
                              offsets_at, positions, read_traces, reference, require, ent_bits)


OUTPUT = "repair-interventions.json"
RESULT_FIELDS = ("changed_appointments", "removed_strict", "added_strict", "last_rank",
                 "changed_settled_observers", "settled_vacancies_delta", "settled_singles_delta",
                 "settled_doubles_delta", "bond_work_delta_half_gaps", "censored", "touched_halo",
                 "downstream_appointments_examined")
PACKED = np.dtype([("neighbor","<u4",3),("rank","u1",3),("receipt","u1",3),("flags","u1"),("load","u1")])
MISSING = 0xffffffff


def write_graph(wire, target):
    """Prepare the shared event graph; re-read each reporting station in its own dependency order."""
    cells, slots = wire.rows.shape[1], np.arange(3)
    k = np.arange(cells)
    checks = Counter()
    checks["reporting_settled_histogram"] = np.zeros(3,dtype=np.int64)
    checks["buffered_settled_histogram"] = np.zeros(3,dtype=np.int64)
    with target.open("wb") as out:
        out.write(bytes(PACKED.itemsize*cells))
        for t, (tx,ty) in enumerate(wire.tile_coordinates[1:],start=1):
            raw = wire.rows[t]
            x = tx*wire.width+3*((k//2)%wire.side)+(k%2)+1
            y = ty*wire.width+3*(k//(2*wire.side))+(k%2)+1
            dirs = (raw[:,2,None]>>(2*slots))&3
            sign = np.where(x%3==1,1,-1)[:,None]
            nx = x[:,None]+sign*np.where(dirs==1,-2,1)
            ny = y[:,None]+sign*np.where(dirs==2,-2,1)
            peer = wire.packed(nx,ny)
            known = (dirs!=3)&(raw[:,0,None]>=128)&(wire.rows.reshape(-1,9)[peer,0]>=128)
            d = np.empty(cells,dtype=PACKED)
            d["neighbor"] = np.where(known,peer,MISSING)
            d["rank"] = raw[:,3:6]
            d["receipt"] = raw[:,6:9]
            d["flags"] = raw[:,0]
            d["load"] = raw[:,1]
            current = raw[:,1]&3
            core = (raw[:,0]&64!=0) & (raw[:,0]>=128)
            order = np.argsort(d["rank"],axis=1)
            last = np.zeros(cells,dtype=np.uint8)
            for step in range(3):
                slot=order[:,step]
                rank=d["rank"][k,slot]
                word=d["receipt"][k,slot]
                recorded=(rank>0)&(rank<255)&(word!=255)
                own, other = word&3,(word>>2)&3
                entered = core & recorded
                require(~entered | ((rank>last) & (own==current) & ((word>>4)==(abs(own.astype(int)-other)==2))),
                        "Core's sealed home, isolated service guard, or dependency order differs")
                checks["reporting_endpoint_receipts"] += int(entered.sum())
                current=np.where(recorded & (word>>4==1),1,current)
                last=np.where(recorded,rank,last)
            require(~core | (current==(raw[:,1]>>2)), "Independently replayed home load differs from settlement")
            checks["reporting_stations"] += int(core.sum())
            checks["reporting_settled_histogram"] += np.bincount(current[core],minlength=3)
            checks["buffered_settled_histogram"] += np.bincount((raw[:,1]>>2)[raw[:,0]>=128],minlength=3)
            d.tofile(out)
    for field in ("reporting_settled_histogram","buffered_settled_histogram"):
        checks[field] = list(map(int,checks[field]))
    return dict(checks)


def index_to_station(wire, packed):
    keys = np.asarray(packed, dtype=np.int64)
    t, k = np.divmod(keys, wire.rows.shape[1])
    coords = np.asarray(wire.tile_coordinates)[t]
    x = coords[:,0]*wire.width + 3*((k//2)%wire.side) + (k%2)+1
    y = coords[:,1]*wire.width + 3*(k//(2*wire.side)) + (k%2)+1
    return offsets_at(wire.depth,x,y)


def seed_rows(wire, trace):
    chunks=[]
    for start in range(0,len(trace),8192):
        part=trace[start:start+8192]
        x,y=positions(wire.depth,part["source_offset"])
        px,py=positions(wire.depth,part["partner_offset"])
        node=wire.at(x,y)
        dirs=(node[:,2,None]>>(2*np.arange(3)))&3
        sign=np.where(x%3==1,1,-1)[:,None]
        matches=(dirs!=3)&(x[:,None]+sign*np.where(dirs==1,-2,1)==px[:,None])&(y[:,None]+sign*np.where(dirs==2,-2,1)==py[:,None])
        require(matches.sum(axis=1)==1,"Compared strict birth lacks a unique gateway")
        chunks.append(np.column_stack((wire.packed(x,y),matches.argmax(axis=1))).astype("<u4"))
    return np.concatenate(chunks)


def trace_case(program, graph_file, seed_file, output, i, wire, paired_arm=None):
    selector = [str(i)] if paired_arm is None else ["--pairs",str(i),str(paired_arm)]
    lines = subprocess.check_output([str(program),str(graph_file),str(seed_file),str(output),*selector],text=True).splitlines()
    events, final = [], []
    for line in lines:
        fields = line.split()
        nums = list(map(int,fields[1:]))
        if fields[0] == "E":
            rank,a,slot,b,back,word,peer,cx,cy,kind,ax,ay=nums
            events.append({"rank":rank,"a":a,"b":b,"slot_a":slot,"slot_b":back,
                           "native_receipts":[word,peer],"control_incoming":[cx,cy],
                           "control_service":("withheld","quiet","strict")[kind],"control_outgoing":[ax,ay]})
        elif fields[0]=="F":
            final.append({"station":nums[0],"archived":nums[1],"withheld":nums[2]})
        else:
            raise ValueError("Unexpected native history trace")
    nodes=sorted({e[s] for e in events for s in ("a","b")}|{r["station"] for r in final})
    names=dict(zip(nodes,map(int,index_to_station(wire,nodes))))
    for e in events:
        for s in ("a","b"):
            e[s]=names[e[s]]
    for f in final:
        f["station"]=names[f["station"]]
    return {"events":sorted(events,key=lambda e:(e["rank"],min(e["a"],e["b"]))),
            "settled_observers":sorted(final,key=lambda e:e["station"])}


def dense_oracle(graph, seed, radius=12, contact=None):
    """Full forward replay on a bounded patch. The independent arm starts from initial sharp seals."""
    seeds=np.asarray(seed).reshape(-1,2)
    withheld_pairs=set()
    for a,slot in seeds:
        b=int(graph[int(a)]["neighbor"][int(slot)])
        withheld_pairs.add(tuple(sorted((int(a),b))))
    inside={p for pair in withheld_pairs for p in pair}
    frontier=inside.copy()
    for _ in range(radius):
        adjacent={int(v) for owner in frontier for v in graph[owner]["neighbor"] if v!=MISSING}
        frontier=adjacent-inside
        inside.update(frontier)
    events=[]
    for a in inside:
        row=graph[a]
        for s,(b,r,w) in enumerate(zip(row["neighbor"],row["rank"],row["receipt"])):
            b,r,w=map(int,(b,r,w))
            if r==0 or r==255 or w==255: continue
            if b in inside and b<a: continue
            events.append((r,a,b,s,w))
    events.sort()
    control={a:int(graph[a]["load"]&3) for a in inside}
    archived=dict(control)
    stats=Counter()
    boundary=False
    for rank,a,b,slot,word in events:
        x,y=word&3,(word>>2)&3
        require(x==archived[a] and (b not in inside or y==archived[b]),"Dense oracle archive ordering differs")
        base_strict=abs(x-y)==2
        require(base_strict==(word>>4==1),"Dense oracle archive guard differs")
        cx,cy=control[a],control[b] if b in inside else y
        withheld=(min(a,b),max(a,b)) in withheld_pairs
        new_strict=(not withheld) and abs(cx-cy)==2
        if contact is not None and (a,b) in (contact,contact[::-1]):
            stats["contact_kind"] = 2 if new_strict else 0 if withheld else 1
            stats["contact_incoming_a"],stats["contact_incoming_b"]=(cx,cy) if (a,b)==contact else (cy,cx)
        if withheld or (cx,cy)!=(x,y):
            stats["changed_appointments"]+=1
            stats["removed_strict"]+=int(base_strict and not new_strict)
            stats["added_strict"]+=int(new_strict and not base_strict)
            stats["last_rank"]=max(stats["last_rank"],rank)
            boundary |= b not in inside
        if base_strict:
            archived[a]=1
            if b in inside: archived[b]=1
        if new_strict:
            control[a]=1
            if b in inside:control[b]=1
    touched=[a for a in inside if archived[a]!=control[a]]
    changes=Counter()
    for a in touched:
        changes[control[a]]+=1
        changes[archived[a]]-=1
    require(all(archived[a]==int(graph[a]["load"]>>2) for a in inside),"Dense baseline settling differs")
    stats["changed_settled_observers"]=len(touched)
    for v,name in enumerate(("settled_vacancies_delta","settled_singles_delta","settled_doubles_delta")):
        stats[name]=changes[v]
    # Independently sum the meter over every eligible interior and outgoing incident edge,
    # using the measured baseline load as the boundary condition only when no changed service left the patch.
    bond_diff=0
    for a in inside:
        row=graph[a]
        for slot,peer in enumerate(row["neighbor"]):
            b=int(peer)
            if b==MISSING or (row["flags"]>>slot)&1==0 or (b in inside and b<a):continue
            back=np.flatnonzero(graph[b]["neighbor"]==a)
            if len(back)!=1 or (graph[b]["flags"]>>int(back[0]))&1==0:continue
            pa=archived[b] if b in inside else int(graph[b]["load"]>>2)
            pc=control[b] if b in inside else pa
            bond_diff+=int(abs(archived[a]-pa)==2)-int(abs(control[a]-pc)==2)
    stats["bond_work_delta_half_gaps"]=bond_diff
    return stats,boundary


def select_cases(stats, trace, complete_n):
    verified=stats[:,9]==0
    choices={}
    masks={
        "two_replacements":(stats[:,1]==1)&(stats[:,2]==2),
        "two_archived_one_replacement":(stats[:,1]==2)&(stats[:,2]==1),
        "closed_rematch":(stats[:,4]==0)&(stats[:,2]>=2),
        "quiet_work_difference":(stats[:,1]==1)&(stats[:,2]==0)&(stats[:,8]<0),
        "changed_receipts_same_settlement":(stats[:,4]==0)&(stats[:,0]>1),
        "longest_history":np.ones(len(trace),dtype=bool),
    }
    for key,mask in masks.items():
        candidates=np.flatnonzero(mask & verified & (np.arange(len(trace))<complete_n))
        if not len(candidates):continue
        if key=="longest_history": idx=candidates[np.argmax(stats[candidates,0])]
        elif key=="quiet_work_difference":idx=candidates[np.argmax(trace["bond_work_half_gaps"][candidates])]
        else: idx=candidates[np.argmin(stats[candidates,0])]
        choices[key]=int(idx)
    return choices


def summarize(stats, trace, baseline_counts):
    closed=stats[:,9]==0
    s=stats[closed]
    gain=s[:,2]-s[:,1]
    joint,n=np.unique(np.stack((gain,s[:,8],s[:,4]),axis=1),axis=0,return_counts=True)
    deltas=np.unique(s[:,5:8],axis=0)
    terminal=[]
    for d in deltas:
        take=(s[:,5:8]==d).all(axis=1)
        terminal.append({"delta_load_counts":d.tolist(),"histories":int(take.sum()),
                         "entropy_delta_bits_per_station":ent_bits((np.asarray(baseline_counts)+d).tolist())-ent_bits(baseline_counts)})
    return {"attempted":len(stats),"closed":int(closed.sum()),"censored":int((~closed).sum()),
            "halo_touched":int((stats[:,10]!=0).sum()),
            "changed_appointment_histogram":histogram(s[:,0]),"removed_strict_histogram":histogram(s[:,1]),
            "added_strict_histogram":histogram(s[:,2]),"settled_changes_histogram":histogram(s[:,4]),
            "site_work_delta_gaps":histogram(gain),"bond_work_delta_half_gaps":histogram(s[:,8]),
            "changed_work_and_settlement":[{"site_gaps":int(a),"bond_half_gaps":int(b),"settled_changes":int(c),"histories":int(v)}
                                          for (a,b,c),v in zip(joint,n)],
            "changed_appointments_total":int(s[:,0].sum()),"settled_histogram_response":terminal,
            "source_work_and_net_site_work":[[int(a),int(b),int(count)] for (a,b),count in zip(
                *np.unique(np.stack((trace["bond_work_half_gaps"][closed],gain),axis=1),axis=0,return_counts=True))]
                if np.all(trace["bond_work_half_gaps"]>=0) else None}


def board_trials(board, directory, release, replay_meta, wire_meta, program, selected_source=None):
    complete, extra=read_traces(release,board,replay_meta)
    # The supplementary SQL catalogue is station-keyed. Suppress each distinct *forming service* once.
    _, extra_index=np.unique(extra["source_offset"],return_index=True)
    supplemental=extra[extra_index]
    trace=np.concatenate((complete,supplemental))
    require(len(np.unique(trace["source_offset"]))==len(trace),"One strict formation would be perturbed twice")
    print(f"{board}: {len(trace):,} independent preparations",flush=True)
    wire=Wiring(release,board,wire_meta)
    graph_file=directory/f"{board}.primary"
    oracle=write_graph(wire,graph_file)
    wire_seed=seed_rows(wire,trace)
    seed_file=directory/f"{board}.seeds"
    wire_seed.tofile(seed_file)
    file=directory/f"{board}.out"
    if selected_source is not None:
        idx=np.flatnonzero(trace["source_offset"]==selected_source)
        require(len(idx)==1,"Source is outside the catalogue")
        observed=trace_case(program,graph_file,seed_file,file,int(idx[0]),wire)
        return {**reference(trace[idx[0]],idx[0]>=len(complete)),**observed}
    subprocess.run([str(program),str(graph_file),str(seed_file),str(file)],check=True)
    stats=np.fromfile(file,dtype="<i4").reshape(len(trace),len(RESULT_FIELDS))
    case_indices=select_cases(stats,trace,len(complete))
    cases={}
    graph=np.memmap(graph_file,dtype=PACKED,mode="r")
    sample=set(case_indices.values())
    verified=np.flatnonzero(stats[:,9]==0)
    sample.update(verified[np.linspace(0,len(verified)-1,24).astype(int)].tolist())
    checked=0
    for idx in sorted(sample):
        oracle_counts,boundary=dense_oracle(graph,wire_seed[idx])
        if boundary:
            oracle_counts,boundary=dense_oracle(graph,wire_seed[idx],radius=32)
        require(not boundary,"An oracle comparison escaped the verification patch")
        for key in RESULT_FIELDS[:9]:
            require(oracle_counts[key]==stats[idx,RESULT_FIELDS.index(key)],f"Dense and sparse differ for {board}/{idx}/{key}")
        checked+=1
    for key, idx in case_indices.items():
        c=trace_case(program,graph_file,seed_file,directory/"case.out",idx,wire)
        station=reference(trace[idx])
        summary=dict(zip(RESULT_FIELDS,map(int,stats[idx])))
        require(len(c["events"])==summary["changed_appointments"],"Trace leaves out changed events")
        cases[key]={**station,"archived_seed_bond_work_half_gaps":int(trace["bond_work_half_gaps"][idx]),
                    "readings":summary,**c}
    report={"complete":summarize(stats[:len(complete)],complete,oracle["buffered_settled_histogram"]),
            "supplemental":summarize(stats[len(complete):],supplemental,oracle["buffered_settled_histogram"]),
            "oracle":{**oracle,"independent_full_patch_replays":checked},"cases":cases,
            "all_seed_result_sha256":file_hash(wire_seed.tobytes()+stats.tobytes())}
    del graph,wire
    for path in [graph_file,seed_file,file]:path.unlink()
    print(f"{board}: {report['complete']['closed']+report['supplemental']['closed']:,} closed cones; {checked} independent full-patch replays",
          flush=True)
    return report


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data",type=Path,default=DEFAULT_DATA)
    ap.add_argument("--output",type=Path)
    ap.add_argument("--verify",action="store_true")
    ap.add_argument("--trace",nargs=2,metavar=("BOARD","SOURCE_OFFSET"))
    args=ap.parse_args()
    release=Release(args.data)
    replay_meta=release.manifest("screen-replay/manifest.json")
    wire_meta=release.manifest("native-wiring/manifest.json")
    with TemporaryDirectory(prefix="ldc-repair-histories-") as tmp:
        folder=Path(tmp)
        program=folder/"repair-history"
        subprocess.run(["rustc","--edition=2021","-O",str(ROOT/"tools/repair-history.rs"),"-o",str(program)],check=True)
        if args.trace:
            board,source=args.trace
            print(json.dumps(board_trials(board,folder,release,replay_meta,wire_meta,program,int(source)),indent=2))
            return
        report={"schema":"oph.ldc.withheld-write.v1","boards":{},"law":"Reciprocal Seam v3 sharp-load primary service",
                "intervention":"Withhold precisely one strict comparison. Preserve initial seals, enrollments, every other scheduled service and its dependency rank. Terminate at primary settlement."}
        for board in ("l13","l202"):
            report["boards"][board]=board_trials(board,folder,release,replay_meta,wire_meta,program)
    canonical="".join(f"{name}\0{h}\n" for name,h in sorted(release.files.items()))
    report["input_sha256"]=file_hash(canonical.encode())
    report["kernel_sha256"]=file_hash((ROOT/"src/engine.rs").read_bytes())
    output=args.output or args.data/OUTPUT
    raw=json.dumps(report,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n"
    if args.verify: require(output.read_bytes()==raw,"Regenerated intervention campaign differs")
    else: output.write_bytes(raw)
    print(f"{'Verified' if args.verify else 'Wrote'} {output} · SHA-256 {file_hash(raw)}",flush=True)


if __name__=="__main__":
    main()
