"""Independently compare every downloadable footprint, terminal arrival and flux to the native slice."""
import argparse
from collections import Counter
from contextlib import closing, contextmanager
import gzip
import hashlib
import json
from pathlib import Path
import sqlite3
import tempfile

import numpy as np


def check(test, message):
    if not np.all(test):
        raise ValueError(message)


def sha(path):
    with path.open("rb") as stream:
        h=hashlib.sha256()
        while b:=stream.read(1024*1024):
            h.update(b)
        return h.hexdigest()


@contextmanager
def shard(root,ref,scratch):
    file=root/ref["file"]
    check(file.stat().st_size==ref["bytes"] and sha(file)==ref["compressed_sha256"],"Published compressed SQLite record differs")
    with tempfile.NamedTemporaryFile(dir=scratch,suffix=".sqlite") as unpacked, gzip.open(file,"rb") as packed:
        h=hashlib.sha256()
        while b:=packed.read(2**20):
            unpacked.write(b);h.update(b)
        unpacked.flush()
        check(unpacked.tell()==ref["expanded"] and h.hexdigest()==ref["sha256"],"Expanded public SQLite record differs")
        with closing(sqlite3.connect("file:"+unpacked.name+"?mode=ro",uri=True)) as db:
            check(db.execute("PRAGMA quick_check").fetchone()==("ok",),"SQLite integrity failure")
            yield db


def read_face(keys,graph,back,stock,field,core,owner,port):
    """Read the entire contour in reverse and normalize to the generator's forward orientation."""
    a=owner.copy();s=port.copy()
    fid=3*keys[a].astype(np.int64)+s
    collars=np.zeros(len(a),int);flux=np.zeros(len(a),int)
    unread=np.zeros(len(a),bool);done=np.zeros(len(a),bool)
    for depth in range(6):
        ix=np.flatnonzero(~done)
        x=a[ix];u=s[ix]
        # Invert the successor (peer, reverse+1) without using the stored face IDs.
        t=(u+2)%3;b=graph[x,t];v=back[x,t].astype(int)
        check((b<len(core))&(core[b]==1)&(graph[b,v]==x),"Incomplete reported face")
        byte=stock[b,4+v];q=field[b,v].astype(int)
        collars[ix]+=np.where(byte>>4==1,(byte&3).astype(int)-1,0)
        flux[ix]+=np.where(q==-128,0,q);unread[ix]|=q==-128
        fid[ix]=np.minimum(fid[ix],3*keys[b].astype(np.int64)+v)
        a[ix]=b;s[ix]=v
        closed=(b==owner[ix])&(v==port[ix])
        check(depth>=4 or not closed.any(),"Short face")
        done[ix[closed]]=True
    check(done,"Face does not close")
    flux[unread]=-128
    return fid,collars,flux


def verify(source,registry,catalogue,out,scratch=None):
    manifest=json.loads((catalogue/"catalogue.json").read_text()); run=json.loads(registry.read_text())
    check(manifest["source_hashes"]["registry_sha256"]==sha(registry) and run["run"]==manifest["run"]
          and run["release"]==manifest["release"]=="20261203-electric-seams-v1","Catalogue/run identity mismatch")
    check(not manifest["partial_pilot"],"Partial catalogue cannot pass a complete audit")
    n=run["owners"];arr={}
    for name,kind,w in [('keys.u64','<u8',1),('neighbors.u32','<u4',3),('core-mask.u8','u1',1),
                        ('reverse.u8','u1',3),('rows.u8','u1',48),('electric.i8','i1',8),('ports.u8','u1',3)]:
        p=source/name
        check(sha(p)==run["files"][run["run"]+'/material/'+name]["sha256"]==manifest["source_hashes"]["files"][name],
              "Catalogue native input changed: "+name)
        arr[name]=np.memmap(p,mode="r",dtype=kind,shape=n if w==1 else (n,w))
    keys=arr['keys.u64'];graph=arr['neighbors.u32'];back=arr['reverse.u8'];core=arr['core-mask.u8'];rows=arr['rows.u8'];field=arr['electric.i8']
    seen=np.zeros(n,np.uint8);recv_seen=np.zeros(n,bool);slots=Counter();totals=Counter();examples={};last_id=-1
    base=int(manifest["meta"]["boards"][0]["address_base"]);idbase=int(run["run"].split('-r')[1])*10**10
    part_counts=[]
    for ref in manifest["parts"]:
        with shard(catalogue,ref,scratch) as db:
            ids=db.execute("SELECT count(*),min(component_id),max(component_id),count(DISTINCT component_id) FROM footprints").fetchone()
            check((ref["count"],ref["first"],ref["last"],ref["count"])==ids and ids[1]>last_id,"Overlapping or incomplete footprint shard")
            totals["footprints"]+=ids[0];last_id=ids[2]
            labels="component_id first_offset second_offset first_row second_row first_slot second_slot formation_rank first_primary_flux_thirds second_primary_flux_thirds left_face_id right_face_id left_curl right_curl first_initial_charge_thirds second_initial_charge_thirds first_settled_charge_thirds second_settled_charge_thirds".split()
            cols=np.array(db.execute("SELECT "+",".join(labels)+" FROM seams").fetchall(),dtype=np.int64).T
            c,ak,bk,a,b,s,t,rank,f,g,lf,rf,lc,rc,aq,bq,af,bf=cols
            check((core[a]==1)&(core[b]==1)&(keys[a]==ak)&(keys[b]==bk)&(ak<bk)&(graph[a,s]==b)&(graph[b,t]==a)
                  &(rows[a,2]==2)&(rows[b,2]==2)&(rows[a,3]==s)&(rows[b,3]==t)&(rows[a,1]==1)&(rows[b,1]==1)
                  &(rows[a,4+s]>>4==1)&(rows[b,4+t]>>4==1),"Census includes an unproved persistent strict seam")
            check((rank==rows[a,8+2*s].astype(int)+256*rows[a,9+2*s].astype(int))&(rank==rows[b,8+2*t].astype(int)+256*rows[b,9+2*t].astype(int))
                  &(f==field[a,s])&(g==field[b,t])&(f==-g)&(aq==field[a,5])&(bq==field[b,5])&(af==field[a,6])&(bf==field[b,6])
                  &(f==af-aq)&(g==bf-bq),"Rank or independent endpoint Gauss comparison differs")
            endpoints=np.r_[a,b];check(not np.any(seen[endpoints]) and len(np.unique(endpoints))==len(endpoints),"A strict owner was used twice")
            seen[endpoints]=1
            faces={}
            for owners,slots_,fid,curl in ((a,s,lf,lc),(b,t,rf,rc)):
                ids_,curls_,fields_=read_face(keys,graph,back,rows,field,core,owners,slots_)
                check((ids_==fid)&(curls_==curl),"Independent reversed face walk differs")
                faces.update({(int(x),int(i)):(int(v),None if e==-128 else int(e)) for x,i,v,e in zip(c,ids_,curls_,fields_)})
            expected={(i,k):(v,e) for i,k,v,e in db.execute("SELECT component_id,face_id,curl,electric_circulation_thirds FROM faces")}
            check(faces==expected,"Face electric circulation or collar differs from the opposite walk")
            check(not db.execute("SELECT 1 FROM footprints f WHERE f.edges!=(SELECT count(*) FROM seams s WHERE f.component_id=s.component_id)"
                 " OR f.curl_sum!=0 OR f.component_id != ?+(SELECT MIN(3*first_offset+first_slot) FROM seams WHERE component_id=f.component_id) LIMIT 1",(idbase,)).fetchone(),"Footprint geometry or namespaced anchor differs")
            check(not db.execute("SELECT 1 FROM footprints f WHERE f.third_receipts!=(SELECT count(*) FROM deliveries d WHERE f.component_id=d.component_id) OR f.lower_z!=(SELECT count(*) FROM deliveries d WHERE f.component_id=d.component_id AND active_axis='Z' AND corrected_active=0) OR f.upper_z!=(SELECT count(*) FROM deliveries d WHERE f.component_id=d.component_id AND active_axis='Z' AND corrected_active=1) LIMIT 1").fetchone(),"Weak branch counts differ")
            for k in (-3,0,3):
                ix=np.flatnonzero(f==k);slots[k]+=len(ix)
                if len(ix) and str(k) not in examples:
                    i=ix[0];examples[str(k)]={"component_id":int(c[i]),"row":int(a[i]),"address":str(base+int(ak[i])),
                      "partner_row":int(b[i]),"partner_address":str(base+int(bk[i])),"slot":int(s[i]),"opposite_slot":int(t[i]),
                      "rank":int(rank[i]),"first_flux_thirds":int(f[i]),"second_flux_thirds":int(g[i])}
            totals["seams"]+=len(a)
            terminal=list(db.execute("SELECT component_id,source_row,partner_row,receiver_row,source_seam_slot,source_route_slot,receiver_slot,raw_active,raw_partner,corrected_active,corrected_partner,incoming_byte,booked_outward_thirds,booked_returned_thirds,receiver_outward_thirds,receiver_returned_thirds FROM deliveries"))
            if terminal:
                ci,so,pa,re,se,ro,rr,u,v,w,z,inb,of,ret,eo,er=np.asarray(terminal).T
                check((core[re]==1)&(so!=re)&(pa!=re)&(graph[so,se]==pa)&(graph[so,ro]==re)&(graph[re,rr]==so)&(rows[so,22]==1)
                      &(rows[so,35]==u+2*v)&(rows[so,36]==w+2*z)&(rows[re,37+rr]==inb)&(inb==16+2*u+w)&(rows[pa,46]==v+2*z)
                      &(field[so,7]==ro)&(field[re,7]==rr)&(field[so,4]==ret)&(field[so,3]==of)&(field[re,4]==er)&(field[re,3]==eo)
                      &(of==-eo)&(ret==-er)&(ret==field[so,ro]),"Third arrival or electric inverse mismatch")
                check(not np.any(recv_seen[re]) and len(np.unique(re))==len(re),"Receiver duplicated")
                recv_seen[re]=True;totals["deliveries"]+=len(re)
                if "third" not in examples:
                    examples["third"]={"component_id":int(ci[0]),"source_row":int(so[0]),"receiver_row":int(re[0]),"receiver_address":str(base+int(keys[re[0]])),"incoming_byte":int(inb[0])}
            part_counts.append((ref["count"],ref["first"],ref["last"]))
    with shard(catalogue,manifest["unmapped"],scratch) as db:
        for owner,partner,offset in db.execute("select row_index,partner_row,station_offset from unlinked_formed_halves"):
            check(core[owner] and not seen[owner] and rows[owner,2]==2 and keys[owner]==offset and graph[owner,rows[owner,3]]==partner,
                  "Supplemental formation lacks native support")
            seen[owner]=2;totals["unmapped_owners"]+=1
    expected_arrivals=0
    for start in range(0,n,2**19):
        sl=slice(start,min(n,start+2**19))
        check((seen[sl]!=0)==((core[sl]==1)&(rows[sl,2]==2)),"An in-core formed stock is missing")
        a=np.flatnonzero((seen[sl]==1)&(rows[sl,22]==1))+start
        re=graph[a,rows[a,23]];pa=graph[a,rows[a,3]]
        chosen=(core[re]==1)&(pa!=re)
        check(recv_seen[re[chosen]],"A distinct third-receiver copy is missing from an eligible formation")
        expected_arrivals+=int(chosen.sum())
    check(expected_arrivals==totals["deliveries"],"Full distinct-third enrollment differs")
    with shard(catalogue,manifest["search"],scratch) as db:
        check(db.execute("SELECT count(*) FROM footprints").fetchone()[0]==totals["footprints"],"Search index misses entries")
        check(db.execute("SELECT sum(edges),sum(third_receipts) FROM footprints").fetchone()==(totals["seams"],totals["deliveries"]),"Search observations disagree")
    with shard(catalogue,manifest["routes"]["l202"],scratch) as db:
        for sample in examples.values():
            if "address" in sample:
                check(db.execute("SELECT 1 FROM stations WHERE station=? AND component_id=?",(int(sample["address"])-base,sample["component_id"])).fetchone(),"Native-address index missed sample")
    check(all(totals[k]==manifest["meta"]["totals"][k] for k in ("footprints","seams","deliveries")) and
          dict(sorted(slots.items()))=={int(k):v for k,v in manifest["first_endpoint_primary_flux_thirds"].items()},"Public counts mismatch")
    check(all(slots[k]>0 for k in (-3,0,3)),"Missing one registered transfer control")
    result={"schema":"ldc.electric-defect-catalogue.audit.v1","run":run["run"],"release":run["release"],"radius":int(run["run"].split('-r')[1]),
            "registry_sha256":sha(registry),"catalogue_sha256":sha(catalogue/"catalogue.json"),"verifier_sha256":sha(Path(__file__)),
            "all_native_inputs_hash_verified":True,"all_downloads_hash_verified":True,"shards":len(part_counts),"counts":dict(totals),
            "first_endpoint_flux_thirds":dict(slots),"examples":examples,"opposite_face_walk_checked":True,"all_core_formed_owners_accounted":True}
    out.write_text(json.dumps(result,indent=2)+"\n");print(json.dumps(result["counts"]),flush=True)


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("material","registry","catalogue","output"):p.add_argument(name,type=Path)
    p.add_argument("--scratch",type=Path);a=p.parse_args()
    verify(a.material,a.registry,a.catalogue,a.output,a.scratch)
