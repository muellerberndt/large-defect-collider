"""Measure single- and double-booking responses at every archived mutual formation encounter."""
import argparse
from collections import Counter
import gzip
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from archive_campaign import DEFAULT_DATA, ROOT, Release, Wiring, file_hash, histogram, positions, require
from repair_history_trials import PACKED, RESULT_FIELDS, dense_oracle, write_graph, trace_case


OUTPUT = "encounter-interventions.json"
FIELDS = RESULT_FIELDS + ("contact_kind", "contact_incoming_a", "contact_incoming_b")


def family_summary(stats, selected):
    good = selected & np.all(stats[:,:,9] == 0,axis=1)
    part = stats[good]
    site = part[:,:,2] - part[:,:,1]
    bond = part[:,:,8]
    cross_site = site[:,2] - site[:,0] - site[:,1]
    cross_bond = bond[:,2] - bond[:,0] - bond[:,1]
    changes,counts=np.unique(np.column_stack((cross_site,cross_bond,part[:,2,12])),
                             axis=0,return_counts=True)
    return {"comparisons":int(selected.sum()),"closed":int(good.sum()),"censored":int((selected&~good).sum()),
            "joint_contact_strict":int((part[:,2,12]==2).sum()),
            "single_a_contact_strict":int((part[:,0,12]==2).sum()),
            "single_b_contact_strict":int((part[:,1,12]==2).sum()),
            "site_nonlinear":int((cross_site!=0).sum()),"bond_nonlinear":int((cross_bond!=0).sum()),
            "either_work_nonlinear":int(((cross_site!=0)|(cross_bond!=0)).sum()),
            "interaction_site_gaps":histogram(cross_site),"interaction_bond_half_gaps":histogram(cross_bond),
            "joint_work_and_contact":[{"site_interaction_gaps":int(a),"bond_interaction_half_gaps":int(b),
                                       "joint_contact":"strict" if kind==2 else "quiet","encounters":int(n)}
                                      for (a,b,kind),n in zip(changes,counts)],
            "joint_incoming_loads":[[int(a),int(b),int(n)] for (a,b),n in
                                    zip(*np.unique(part[:,2,13:15],axis=0,return_counts=True))]}


def board_run(board, release, wire_meta, program, directory, ref):
    compressed=release.read(ref["file"])
    require(file_hash(compressed)==ref["sha256"],"Registered meeting archive checksum differs")
    data=json.loads(gzip.decompress(compressed))
    rows=[dict(zip(data["columns"],row)) for row in data["rows"]]
    require(len(rows)==ref["mutual_services"],"Registered meeting count differs")
    kinds=np.array([r["kind"] for r in rows])
    wire=Wiring(release,board,wire_meta)
    graph_file=directory/f"{board}.graph"
    oracle=write_graph(wire,graph_file)
    graph=np.memmap(graph_file,dtype=PACKED,mode="r")
    partners=[]
    matrix=np.zeros((len(rows),6),dtype="<u4")
    for side,j in (("a",0),("b",1)):
        endpoints=np.array([r[f"offset_{side}"] for r in rows])
        expected=np.array([r[f"partner_{side}"] for r in rows])
        load_site = wire.packed(*positions(wire.depth,endpoints))
        partner = wire.packed(*positions(wire.depth,expected))
        slots=np.array([r[f"birth_slot_{side}"] for r in rows])
        require((graph[load_site]["neighbor"][np.arange(len(rows)),slots]==partner) &
                (graph[load_site]["rank"][np.arange(len(rows)),slots]==[r[f"rank_{side}"] for r in rows]) &
                (graph[load_site]["receipt"][np.arange(len(rows)),slots]>>4==1),"A registered birth differs")
        matrix[:,2*j]=load_site
        matrix[:,2*j+1]=slots
        matrix[:,4+j]=load_site
        partners.append(partner)
    pairs=set()
    for i,(r,arms) in enumerate(zip(rows,matrix)):
        a,b=map(int,arms[4:])
        for owner,other,slot in ((a,b,r["slot_a"]),(b,a,r["slot_b"])):
            require(graph[owner]["neighbor"][slot]==other and graph[owner]["receipt"][slot]==5 and
                    graph[owner]["rank"][slot]==r["contact_rank"],"Joined meeting lacks reciprocal native readings")
        sources=tuple(sorted((min(a,int(partners[0][i])),min(b,int(partners[1][i])))))
        require(sources not in pairs,"Two records selected the same pair of forming writes")
        pairs.add(sources)
    input_file=directory/f"{board}.preparations"
    out_file=directory/f"{board}.results"
    matrix.tofile(input_file)
    subprocess.run([str(program),str(graph_file),str(input_file),str(out_file),"--pairs"],check=True)
    stats=np.fromfile(out_file,dtype="<i4").reshape(len(rows),3,len(FIELDS))
    good=np.all(stats[:,:,9]==0,axis=1)
    site=stats[:,:,2]-stats[:,:,1]
    site_cross=site[:,2]-site[:,0]-site[:,1]
    bond=stats[:,:,8]
    bond_cross=bond[:,2]-bond[:,0]-bond[:,1]
    contact_strict=stats[:,2,12]==2
    choices={}
    for tag,mask in {
            "activated_contact":contact_strict & (site_cross!=0),
            "interacting_quiet_contact":~contact_strict & ((site_cross!=0)|(bond_cross!=0)),
            "bond_only_interaction":(site_cross==0)&(bond_cross!=0),
            "additive_comparison":~contact_strict&(site_cross==0)&(bond_cross==0),
            "boundary_contact":kinds=="incomplete"}.items():
        eligible=np.flatnonzero(good & mask)
        if len(eligible): choices[tag]=int(eligible[np.argmin(stats[eligible,2,0])])
    holdouts=set(choices.values())|set(np.flatnonzero(good)[np.linspace(0,good.sum()-1,26,dtype=int)])
    checked=0
    for i in sorted(holdouts):
        bookings=matrix[i,:4].reshape(2,2)
        contact=tuple(map(int,matrix[i,4:]))
        for j,enrolled in enumerate((bookings[:1],bookings[1:],bookings)):
            expected,escaped=dense_oracle(graph,enrolled,contact=contact)
            if escaped: expected,escaped=dense_oracle(graph,enrolled,radius=32,contact=contact)
            require(not escaped,"The dense control reached its patch boundary")
            for field in (*FIELDS[:9],*FIELDS[12:]):
                require(expected[field]==stats[i,j,FIELDS.index(field)],f"Dense {board} encounter {i}/{j} differs on {field}")
            checked+=1
    cases={}
    for label,i in choices.items():
        arms=[]
        for j in range(3):
            t=trace_case(program,graph_file,input_file,directory/"case.out",i,wire,paired_arm=j)
            readings=dict(zip(FIELDS,map(int,stats[i,j])))
            require(len(t["events"])==readings["changed_appointments"],"Missing changed encounter receipts")
            arms.append({"readings":readings,**t})
        cases[label]={"encounter_index":i,**rows[i],"site_interaction_gaps":int(site_cross[i]),
                      "bond_interaction_half_gaps":int(bond_cross[i]),"arms":arms}
    report={"all":family_summary(stats,np.ones(len(rows),dtype=bool)),
            "by_footprint_relation":{k:family_summary(stats,kinds==k) for k in ("same","different","incomplete")},
            "oracle":{"reporting_endpoint_receipts":oracle["reporting_endpoint_receipts"],"full_forward_arms":checked},
            "all_comparisons_sha256":file_hash(matrix.tobytes()+stats.tobytes()),"cases":cases}
    print(f"{board}: {report['all']['closed']:,} four-arm experiments, {report['all']['joint_contact_strict']:,} newly strict contacts, "
          f"{report['all']['either_work_nonlinear']:,} work interactions; {checked} dense comparator arms",flush=True)
    del graph,wire
    for f in (graph_file,input_file,out_file):f.unlink()
    return report


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data",type=Path,default=DEFAULT_DATA)
    ap.add_argument("--output",type=Path)
    ap.add_argument("--verify",action="store_true")
    args=ap.parse_args()
    release=Release(args.data)
    wire_meta=release.manifest("native-wiring/manifest.json")
    encounters=release.manifest("encounter-audit.json")
    report={"schema":"oph.ldc.encounter-interventions.v1","boards":{},
            "quantity":"Measurement cross term W_AB - W_A - W_B + W_0 under two independent appointments closed in advance.",
            "arms":["original","hold formation A","hold formation B","hold both formations"],
            "production_sha256":file_hash((ROOT/"tools/repair-history.rs").read_bytes()),
            "kernel_sha256":file_hash((ROOT/"src/engine.rs").read_bytes())}
    with TemporaryDirectory(prefix="ldc-encounter-controls-") as tmp:
        folder=Path(tmp)
        program=folder/"repair-history"
        subprocess.run(["rustc","--edition=2021","-O",str(ROOT/"tools/repair-history.rs"),"-o",str(program)],check=True)
        for board in ("l13","l202"):
            report["boards"][board]=board_run(board,release,wire_meta,program,folder,encounters["boards"][board])
    canonical="".join(f"{name}\0{h}\n" for name,h in sorted(release.files.items()))
    report["input_sha256"]=file_hash(canonical.encode())
    output=args.output or args.data/OUTPUT
    raw=json.dumps(report,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n"
    if args.verify: require(output.read_bytes()==raw,"Regenerated encounter response campaign differs")
    else:output.write_bytes(raw)
    print(f"{'Verified' if args.verify else 'Wrote'} {output} · SHA-256 {file_hash(raw)}",flush=True)


if __name__=="__main__":
    main()
