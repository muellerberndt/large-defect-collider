"""Measure complete face loops and encounters between two previously formed native stocks."""
import argparse
from collections import Counter
from contextlib import closing
import gzip
import hashlib
import json
from pathlib import Path
import sqlite3
import tempfile

import numpy as np

from build import ELECTRIC, NATIVE, Material, check, create, deposit, insert, nullable, scratch_db, sha
from verify import read_face, shard

ENCOUNTER_FIELDS = """id kind contact_rank first_row second_row first_offset second_offset first_slot second_slot
    first_mouth second_mouth first_contact_byte second_contact_byte first_contact_flux_thirds second_contact_flux_thirds
    first_partner_row second_partner_row first_partner_offset second_partner_offset first_formation_slot second_formation_slot
    first_formation_rank second_formation_rank first_birth_flux_thirds second_birth_flux_thirds first_partner_flux_thirds
    second_partner_flux_thirds first_initial_charge_thirds first_settled_charge_thirds second_initial_charge_thirds
    second_settled_charge_thirds first_component_id second_component_id first_terminal_status second_terminal_status""".split()


def rank(m,owners,slots):
    return m.rows[owners,8+2*slots].astype(int)+256*m.rows[owners,9+2*slots].astype(int)


def walk(m,a,s):
    origin=(a,s);base=int(m.geometry["address_base"]);entries=[];curl=0;flux=0;complete=True
    for _ in range(6):
        b=int(m.graph[a,s]);t=int(m.back[a,s]);check(m.core[a] and m.core[b] and m.graph[b,t]==a,"Incomplete face")
        w=int(m.rows[a,4+s]);v=int(m.rows[b,4+t]);status=w>>4
        check(status==v>>4 and (w&3)==((v>>2)&3) and (v&3)==((w>>2)&3),"Inconsistent native face receipt")
        current=nullable(m.fields[a,s]);other=nullable(m.fields[b,t])
        check((current==other==None) if current is None else other==-current,"Reverse electric receipt differs")
        delta=(w&3)-1 if status==1 else 0
        curl+=delta;complete&=current is not None;flux+=current or 0
        entries.append(dict(row=a,peer_row=b,offset=int(m.keys[a]),peer_offset=int(m.keys[b]),address=str(base+int(m.keys[a])),
          peer_address=str(base+int(m.keys[b])),slot=s,reverse_slot=t,mouth=int(m.ports[a,s]),peer_mouth=int(m.ports[b,t]),
          gateway_byte=w,opposite_gateway_byte=v,guard={0:"quiet",1:"strict",3:"abstained"}[status],rank=int(rank(m,a,s)),
          before_load=w&3,peer_before_load=(w>>2)&3,collar_increment=delta,first_primary_flux_thirds=current,
          second_primary_flux_thirds=other,own_initial_charge_thirds=int(m.fields[a,5]),own_settled_charge_thirds=int(m.fields[a,6])))
        a,s=b,(t+1)%3
        if (a,s)==origin:break
    check((a,s)==origin and len(entries) in (5,6),"Incomplete native face walk")
    return {"start_row":origin[0],"start_slot":origin[1],"steps":entries,
            "collar_sum":curl,"electric_circulation_thirds":flux if complete else None}


def face_replays(m,examples,root):
    out=[]
    for label,record in sorted(examples.items()):
        component,a,b,s,t,lf,rf,lc,rc,lfv,rfv=record
        for start,slot,fid,expected,efield in ((a,s,lf,lc,lfv),(b,t,rf,rc,rfv)):
            observation=walk(m,start,slot)
            iv,ic,ie=read_face(m.keys,m.graph,m.back,m.rows,m.fields,m.core,np.array([start]),np.array([slot]))
            check(int(iv[0])==fid and int(ic[0])==expected==observation["collar_sum"] and
                  observation["electric_circulation_thirds"]==efield==nullable(ie[0]),"Independent face orientation comparison failed")
            reverse=[]
            for st in reversed(observation["steps"]):
                k,j,ss,ts=st["peer_row"],st["row"],st["reverse_slot"],st["slot"]
                reverse.append(dict(row=k,peer_row=j,offset=st["peer_offset"],peer_offset=st["offset"],
                    address=st["peer_address"],peer_address=st["address"],slot=ss,reverse_slot=ts,mouth=int(m.ports[k,ss]),peer_mouth=int(m.ports[j,ts]),
                    gateway_byte=int(m.rows[k,4+ss]),opposite_gateway_byte=int(m.rows[j,4+ts]),guard=st["guard"],rank=int(rank(m,k,ss)),
                    before_load=st["peer_before_load"],peer_before_load=st["before_load"],collar_increment=-st["collar_increment"],
                    first_primary_flux_thirds=nullable(m.fields[k,ss]),second_primary_flux_thirds=nullable(m.fields[j,ts]),
                    own_initial_charge_thirds=int(m.fields[k,5]),own_settled_charge_thirds=int(m.fields[k,6])))
            out.append({"label":label,"component_id":component,"face_id":fid,"selected_endpoint_flux_thirds":int(m.fields[a,s]),
                "forward":observation,"reverse":{"start_row":reverse[0]["row"],"start_slot":reverse[0]["slot"],"steps":reverse,
                    "collar_sum":-expected,"electric_circulation_thirds":None if efield is None else -efield}})
    body={"schema":"ldc.electric-named-faces.v1","run":m.run,"release":m.registry["release"],"registry_sha256":m.manifest_sha,
          "unit":"e/3","faces":out}
    raw=(json.dumps(body,indent=2,allow_nan=False)+"\n").encode();digest=hashlib.sha256(raw).hexdigest();name="faces-"+digest[:16]+".json"
    (root/name).write_bytes(raw)
    return {"file":name,"sha256":digest,"bytes":len(raw),"records":len(out)}


def material_to_encounters(m,catalogue,output,scratch):
    metadata=json.loads((catalogue/"catalogue.json").read_text())
    check(m.manifest_sha==metadata["source_hashes"]["registry_sha256"] and not metadata["partial_pilot"] and
          metadata["run"]==m.run,"Bench and scientific catalogue use different preparations")
    output.mkdir(exist_ok=True,parents=True)
    tag=np.zeros(m.size,dtype=np.int64);examples={}
    for ref in metadata["parts"]:
        with shard(catalogue,ref,scratch) as db:
            contacts=db.execute("""SELECT s.component_id,s.first_row,s.second_row,s.first_slot,s.second_slot,
              s.left_face_id,s.right_face_id,s.left_curl,s.right_curl,l.electric_circulation_thirds,r.electric_circulation_thirds,
              s.first_primary_flux_thirds FROM seams s JOIN faces l ON l.component_id=s.component_id AND l.face_id=s.left_face_id
              JOIN faces r ON r.component_id=s.component_id AND r.face_id=s.right_face_id ORDER BY s.component_id,s.first_row""").fetchall()
            components,a,b=np.asarray([x[:3] for x in contacts],np.int64).T
            check((tag[a]==0)&(tag[b]==0),"Duplicate registered formation tag")
            tag[a]=components;tag[b]=components
            for row in contacts:
                category={-3:"negative strict transfer",0:"zero strict transfer",3:"positive strict transfer"}[row[-1]]
                if category not in examples:examples[category]=row[:-1]
                if row[9] is not None and row[9]!=0 and "measured electric circulation" not in examples:examples["measured electric circulation"]=row[:-1]
                if row[9] is None and "unread seam in the loop" not in examples:examples["unread seam in the loop"]=row[:-1]
    check(len(np.flatnonzero(tag))==2*metadata["meta"]["totals"]["seams"],"Bench misses registered formations")
    face_file=face_replays(m,examples,output)
    path=scratch/"encounters.sqlite";counts=Counter();sequence=0
    with closing(scratch_db(path)) as db:
        create(db,"encounters",ENCOUNTER_FIELDS)
        for start in range(0,m.size,2**19):
            sl=slice(start,min(m.size,start+2**19));stations=np.flatnonzero((m.rows[sl,2]==2)&(m.core[sl]==1))+start
            for s in range(3):
                peers=m.graph[stations,s]
                check(peers<m.size,"Core has exterior gateway")
                mask=(peers>stations)&(m.core[peers]==1)&(m.rows[peers,2]==2)
                a=stations[mask];b=peers[mask];t=m.back[a,s].astype(int)
                v=m.rows[a,4+s];w=m.rows[b,4+t];cut=rank(m,a,s)
                check(((v>>4)==(w>>4))&((v&3)==((w>>2)&3))&((w&3)==((v>>2)&3))&(cut==rank(m,b,t))&(m.graph[b,t]==a),"Inconsistent facing receipts")
                sa=m.rows[a,3].astype(int);sb=m.rows[b,3].astype(int);pa=m.graph[a,sa];pb=m.graph[b,sb]
                da=rank(m,a,sa);dbirth=rank(m,b,sb)
                accepted=(cut>da)&(cut>dbirth)&(pa!=b)&(pb!=a)&(v==5)&(w==5)
                a,b,t,sa,sb,pa,pb,da,dbirth,cut,v,w=[arr[accepted] for arr in [a,b,t,sa,sb,pa,pb,da,dbirth,cut,v,w]]
                if not len(a):continue
                check((pa!=pb)&(m.fields[a,s]==0)&(m.fields[b,t]==0)&(m.rows[a,1]==1)&(m.rows[b,1]==1)&(m.rows[pa,3]==m.back[a,sa])
                    &(m.rows[pb,3]==m.back[b,sb])&(m.graph[pa,m.back[a,sa]]==a)&(m.graph[pb,m.back[b,sb]]==b)
                    &(m.fields[pa,m.back[a,sa]]==-m.fields[a,sa])&(m.fields[pb,m.back[b,sb]]==-m.fields[b,sb])
                    &(((m.rows[a,7]>>s)&1)==1)&(((m.rows[b,7]>>t)&1)==1),"Quiet interaction lacks its two original formed pairs")
                kind=np.where((tag[a]==0)|(tag[b]==0),"incomplete",np.where(tag[a]==tag[b],"within","across"))
                cols=(np.arange(sequence,sequence+len(a)),kind,cut,a,b,m.keys[a],m.keys[b],np.full(len(a),s),t,
                     m.ports[a,s],m.ports[b,t],v,w,m.fields[a,s],m.fields[b,t],pa,pb,m.keys[pa],m.keys[pb],sa,sb,da,dbirth,
                     m.fields[a,sa],m.fields[b,sb],m.fields[pa,m.back[a,sa]],m.fields[pb,m.back[b,sb]],
                     m.fields[a,5],m.fields[a,6],m.fields[b,5],m.fields[b,6],tag[a],tag[b],m.rows[a,22],m.rows[b,22])
                records=list(zip(*(x.tolist() for x in cols)))
                insert(db,"encounters",records);counts.update(kind.tolist());sequence+=len(a)
        check(sequence>0 and sequence==sum(counts.values()),"No eligible encounter denominator")
        db.execute("CREATE UNIQUE INDEX encounter_id ON encounters(id)")
        db.execute("CREATE INDEX encounter_kind ON encounters(kind,id)")
        db.execute("CREATE INDEX encounter_first_footprint ON encounters(first_component_id,id)")
        db.execute("CREATE INDEX encounter_second_footprint ON encounters(second_component_id,id)")
        db.commit()
        check(db.execute("SELECT count(*) FROM encounters WHERE contact_rank<=first_formation_rank OR contact_rank<=second_formation_rank OR first_contact_flux_thirds!=0 OR second_contact_flux_thirds!=0").fetchone()[0]==0,"Invalid stored quiet encounter")
        check(db.execute("SELECT count(*) FROM (SELECT first_row,second_row FROM encounters GROUP BY first_row,second_row HAVING count(*)!=1)").fetchone()[0]==0,"Duplicated undirected contact")
    encounters=deposit(path,output,"quiet-encounters")
    result={"schema":"ldc.electric-face-encounter-benches.v1","run":m.run,"release":m.registry["release"],
         "registry_sha256":m.manifest_sha,"catalogue_sha256":sha(catalogue/"catalogue.json"),"source_sha256":sha(Path(__file__)),
         "native_kernel_sha256":NATIVE,"electric_kernel_sha256":ELECTRIC,"address_base":m.geometry["address_base"],"input_sha256":m.hashes,
         "faces":face_file,"encounters":{**encounters,"table":"encounters","fields":ENCOUNTER_FIELDS,"records":sequence,"by_kind":dict(counts)},
         "scope":"Both facing owners lie in the reporting core. They enrolled and recorded a quiet single-single service after both independently recorded strict birth ranks, with distinct original partners. At this contact the sharp primary field change is zero at both faces. Component ID zero denotes a boundary-censored formation. Terminal material readings belong to separately booked assays. Intervened strict outcomes, Fourier spectra and a joint spin read on the facing halves are unmeasured in this screen."}
    (output/"manifest.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps({"run":m.run,"faces":face_file["records"],"encounters":sequence,"by_kind":dict(counts)}),flush=True)


if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    for name in ("material","registry","catalogue","output"): cli.add_argument(name,type=Path)
    cli.add_argument("--scratch",type=Path); args=cli.parse_args()
    with tempfile.TemporaryDirectory(dir=args.scratch) as temp:
        material_to_encounters(Material(args.material,args.registry),args.catalogue,args.output,Path(temp))
