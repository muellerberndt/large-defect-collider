"""Build the searchable LDC catalogue exclusively from one named electric Level 202 run."""
import argparse
from collections import Counter, defaultdict
from contextlib import closing
import gzip
import hashlib
import itertools
import json
import math
import os
from pathlib import Path
import sqlite3
import struct
import subprocess
import tempfile

import numpy as np

HERE = Path(__file__).resolve().parent
RELEASE = "20261203-electric-seams-v1"
NATIVE = "18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1"
ELECTRIC = "de9c49ec42ac42407e5ae7b99769b1100e94c415451c8d6a29e5190f2e3c27e5"
FILES = {"keys.u64": ("<u8", 1), "rows.u8": ("u1", 48), "electric.i8": ("i1", 8),
         "neighbors.u32": ("<u4", 3), "reverse.u8": ("u1", 3), "ports.u8": ("u1", 3), "core-mask.u8": ("u1", 1)}
EDGE = np.dtype([("component","<u8"),("left","<u8"),("right","<u8"),("a","<u4"),("b","<u4"),
                 *[(field,"i1") for field in ("sa","sb","ca","cb","fa","fb","complete","work")]])
FIELDS = """board component_id class_id shape edges faces positive_marked_seams site_work_gaps bond_work_half_gaps
endpoint_load_entropy_change_nats ordered_seam_load_entropy_change_nats information_bits third_receipts lower_z upper_z
readout_group tested_deliveries topology_status empirical_signed_entropy_nats anchor_offset row_index x y z""".split()
SCHEMA = {
    "footprints": FIELDS + ["nonzero_faces","curl_sum","absolute_curl_half","squared_curl_half",
                            "moving_primary_seams","zero_primary_transfer_strict_seams"],
    "faces": "component_id face_id curl electric_circulation_thirds".split(),
    "seams": """component_id first_offset second_offset first_slot second_slot first_row second_row
        formation_rank seam_sign left_face_id right_face_id left_curl right_curl first_primary_flux_thirds
        second_primary_flux_thirds first_initial_charge_thirds first_settled_charge_thirds second_initial_charge_thirds
        second_settled_charge_thirds first_mouth second_mouth first_gateway_byte second_gateway_byte
        first_terminal_status second_terminal_status first_booked_slot second_booked_slot first_booked_outward_thirds
        first_booked_returned_thirds second_booked_outward_thirds second_booked_returned_thirds bond_work_half_gaps""".split(),
    "deliveries": """component_id source_offset partner_offset receiver_offset source_row partner_row receiver_row
        formation_rank source_seam_slot source_route_slot receiver_slot chart trial active_axis partner_axis
        raw_active raw_partner corrected_active corrected_partner incoming_byte booked_primary_thirds
        booked_outward_thirds booked_returned_thirds receiver_outward_thirds receiver_returned_thirds""".split(),
    "transport": """component_id receiver_offset outcome star_comparison source_star_sum receiver_star_sum
        receiver_face_0 receiver_curl_0 receiver_face_1 receiver_curl_1 receiver_face_2 receiver_curl_2""".split(),
    "seam_dispositions": """component_id source_offset partner_offset source_row partner_row source_terminal_status
        partner_terminal_status disposition receiver_offset receiver_row receiver_slot incoming_byte""".split(),
    "unlinked_formed_halves": """board station_offset row_index partner_offset partner_row station_role partner_in_core
        terminal_status disposition receiver_offset receiver_row receiver_slot incoming_byte formation_rank primary_flux_thirds
        initial_charge_thirds settled_charge_thirds x y z""".split(),
}


def check(test, message):
    if not np.all(test):
        raise ValueError(message)


def sha(path):
    with path.open("rb") as stream:
        digest = hashlib.sha256()
        while chunk := stream.read(2**20):
            digest.update(chunk)
        return digest.hexdigest()


def json_file(path):
    return json.loads(path.read_bytes())


def entropy(a, b):
    total = a + b
    return -sum(x/total*math.log(x/total) for x in (a,b) if x) if total else None


def barycentric(offsets, depth):
    keys = np.asarray(offsets, dtype=np.int64)
    xyz = np.ones((len(keys), 3), np.int64)
    check((keys >= 0) & (keys < 4**depth), "Native offsets exceed the slice chart")
    for _ in range(depth):
        q = keys % 4
        keys = keys // 4
        a,b,c = xyz.T
        corner = 2*a+b+c
        xyz = np.column_stack((np.choose(q,(corner,c,b,a+c)),np.choose(q,(b,corner,c,a+b)),np.choose(q,(c,b,corner,b+c))))
    return xyz


def graph_class(curls, links):
    if len(links) == 1:
        return "single_seam_dipole", "single"
    adjacent = defaultdict(list)
    for a,b in links:
        adjacent[a].append(b)
        adjacent[b].append(a)
    if len(links) == len(curls)-1:
        remaining = set(curls)
        while len(remaining)>2:
            tips = {i for i in remaining if sum(j in remaining for j in adjacent[i])==1}
            check(tips, "Invalid connected face tree")
            remaining -= tips
        def encode(i,parent,sign):
            return sign*curls[i],tuple(sorted(encode(j,i,sign) for j in adjacent[i] if j!=parent))
        code = min(encode(i,None,s) for i in remaining for s in (-1,1))
        branch = max(map(len,adjacent.values()))>2
        interior = any(curls[i] for i in curls if len(adjacent[i])==2)
        shape = "branched_component" if branch else "path_with_internal_face_sum" if interior else "extended_balanced_path"
        return shape, repr(code)
    # General components get a reproducible topology record. Exhaustive small graph
    # labels use edge multiplicities; larger cycles explicitly carry only the coarse class.
    if len(curls)>8:
        return "cyclic_component",repr(("coarse",len(links),sorted((len(adjacent[i]),abs(curls[i])) for i in curls)))
    multiplicity=Counter(tuple(sorted(edge)) for edge in links)
    key=min((tuple(s*curls[i] for i in order),tuple(multiplicity[tuple(sorted(p))] for p in itertools.combinations(order,2)))
            for order in itertools.permutations(curls) for s in (-1,1))
    return "cyclic_component",repr(key)


class Material:
    def __init__(self, folder, run_manifest):
        self.folder=folder
        self.geometry=json_file(folder/"geometry.json")
        self.electric=json_file(folder/"electric-summary.json")
        self.registry=json_file(run_manifest)
        self.run=self.registry["run"]
        self.size=self.geometry["owners"]
        self.radius=self.geometry["core_radius"]
        check(self.run==f"level202-r{self.radius}" and self.registry["release"]==RELEASE and
              self.registry["native_kernel_sha256"]==NATIVE and self.registry["electric_kernel_sha256"]==ELECTRIC and
              self.registry["owners"]==self.size==self.electric["owners"] and self.electric["release"]==RELEASE and
              self.registry["reporting_owners"]==self.geometry["core"]==self.electric["reported_owners"],
              "Wrong run, producer, geometry or electric release")
        self.hashes={}
        self.arrays={}
        for name in (*FILES,"geometry.json","electric-summary.json","summary.json","boundary.json"):
            path=folder/name
            ref=self.registry["files"][self.run+"/material/"+name]
            self.hashes[name]=sha(path)
            check(self.hashes[name]==ref["sha256"] and path.stat().st_size==ref["bytes"],"Authenticated input differs: "+name)
            if name in FILES:
                dtype,width=FILES[name]
                check(path.stat().st_size==self.size*width*np.dtype(dtype).itemsize,"Incomplete input: "+name)
                self.arrays[name]=np.memmap(path,mode="r",dtype=dtype,shape=(self.size,width) if width!=1 else self.size)
        check(self.hashes["electric.i8"]==self.registry["electric_sha256"]==self.electric["electric_sha256"],"Electric digest mismatch")
        check(json_file(folder/"boundary.json")["core_certified"],"Core dependency certificate missing")
        self.keys=self.arrays["keys.u64"];self.rows=self.arrays["rows.u8"];self.graph=self.arrays["neighbors.u32"]
        self.back=self.arrays["reverse.u8"];self.fields=self.arrays["electric.i8"];self.core=self.arrays["core-mask.u8"]
        self.ports=self.arrays["ports.u8"];self.depth=4*self.geometry["address_width"]
        self.manifest_sha=sha(run_manifest)


def stars(m, stations):
    """Return the three face IDs, collar readings and complete-face flags by native slot."""
    start=np.repeat(stations,3).astype(np.int64); slot=np.tile(np.arange(3),len(stations))
    owner=start.copy();out=slot.copy();anchor=3*m.keys[start].astype(np.int64)+slot
    values=np.zeros(len(start),np.int64);covered=np.zeros(len(start),bool)
    active=np.arange(len(start))
    for step in range(1,7):
        peer=m.graph[owner[active],out[active]]
        ok=peer<m.size;active=active[ok];peer=peer[ok]
        ok=m.core[peer].astype(bool)&m.core[owner[active]].astype(bool);active=active[ok];peer=peer[ok]
        a,s=owner[active],out[active];t=m.back[a,s];v=m.rows[a,4+s];w=m.rows[peer,4+t]
        check((m.graph[peer,t]==a)&((v>>4)==(w>>4))&((v&3)==((w>>2)&3)),"Inconsistent collar along route contour")
        values[active]+=np.where(v>>4==1,(v&3).astype(int)-1,0)
        anchor[active]=np.minimum(anchor[active],3*m.keys[a].astype(np.int64)+s)
        owner[active]=peer;out[active]=(t+1)%3
        done=(owner[active]==start[active])&(out[active]==slot[active])
        check(not done.any() or step>=5,"Unexpected short native face")
        covered[active[done]]=True;active=active[~done]
    check(len(active)==0,"Contour failed to close")
    return anchor.reshape(-1,3),values.reshape(-1,3),covered.reshape(-1,3)


def classify_contours(source,received,a,b):
    if a is None or b is None:
        return "coverage_partial","coverage_partial"
    distinct=[v for k,v in received.items() if v and k not in source]
    origin=[v for v in source.values() if v]
    outcome=("source_quiet" if not origin else "receiver_quiet" if not any(received.values())
             else "shared_only" if not distinct else "distinct_sign_match" if any(u*v>0 for u in origin for v in distinct)
             else "distinct_nonmatching")
    star=("same_nonzero" if a==b and a else "zero_at_both" if a==b else "lost" if not b else "appeared" if not a else "different_nonzero")
    return outcome,star


def native_components(material, destination):
    binary=destination/"formation-components"
    subprocess.run(["c++","-O3","-std=c++17",str(HERE/"formation_components.cpp"),"-o",str(binary)],check=True)
    output=destination/"formations.bin"
    stats=json.loads(subprocess.check_output([str(binary),str(material.folder),str(output)]))
    check(stats["strict_seams_in_buffer"]==material.electric["counts"]["strict_seams"],"Full strict denominator differs")
    native=np.memmap(output,mode="r",dtype=EDGE)
    check(len(native)==stats["core_or_crossing_strict_seams"],"Incomplete component file")
    return native,stats


def create(db, table, columns):
    db.execute("CREATE TABLE "+table+"("+",".join(columns)+")")


def insert(db,table,records):
    if records:
        db.executemany("INSERT INTO "+table+" VALUES("+",".join("?" for _ in records[0])+")",records)


def deposit(dbfile, target, label):
    digest=sha(dbfile);name=f"{label}-{digest[:16]}.sqlite.gz";p=target/name
    with dbfile.open("rb") as data, p.open("wb") as out, gzip.GzipFile(filename="",mode="wb",fileobj=out,mtime=0,compresslevel=4) as pack:
        while buf:=data.read(2**20):pack.write(buf)
    return {"file":name,"sha256":digest,"compressed_sha256":sha(p),"bytes":p.stat().st_size,"expanded":dbfile.stat().st_size}


def scratch_db(path):
    db=sqlite3.connect(path)
    db.execute("PRAGMA journal_mode=OFF"); db.execute("PRAGMA synchronous=OFF"); db.execute("PRAGMA temp_store=MEMORY")
    return db


def primary_classes(edges,starts):
    counts=Counter(); definitions={}; ids=np.ones(len(starts)-1,np.int32)
    def define(shape,code):
        key=(shape,code)
        if key not in definitions:
            definitions[key]=len(definitions)+1
        return definitions[key]
    define("single_seam_dipole","single")
    valid=edges["complete"][starts[:-1]].astype(bool);lengths=np.diff(starts)
    counts[1]=int((valid & (lengths==1)).sum())
    for i in np.flatnonzero(valid & (lengths>1)):
        part=edges[starts[i]:starts[i+1]]
        curls={int(f):int(v) for side in ("a","b") for f,v in zip(part["left" if side=="a" else "right"],part["c"+side])}
        links=list(zip(part["left"].tolist(),part["right"].tolist()))
        shape,code=graph_class(curls,links)
        cls=define(shape,code);ids[i]=cls;counts[cls]+=1
    return ids,counts,{cls:key for key,cls in definitions.items()}


def booked(m,a,b,sa):
    if m.rows[a,22]!=1:
        return None
    s=int(m.rows[a,23]);r=int(m.graph[a,s]);t=int(m.back[a,s]);byte=int(m.rows[r,37+t])
    check(m.rows[a,2]==2 and m.rows[a,3]==sa and m.graph[r,t]==a and int(m.rows[a,35]&1)*2+int(m.rows[a,36]&1)+16==byte
          and m.fields[a,7]==s and m.fields[r,7]==t and m.fields[a,3]==-m.fields[r,3] and m.fields[a,4]==-m.fields[r,4]
          and m.fields[a,4]==m.fields[a,s] and m.fields[r,4]==m.fields[r,t],"Booked source or matching receiver copy differs")
    return r,s,t,byte


def nullable(value):
    return None if value==-128 else int(value)


def branch(n,lo,up):
    return "both" if lo and up else "lower_only" if lo else "upper_only" if up else "other_axes_only" if n else "no_third_receipt"


def build(folder,registry,dest,scratch,shard_size=8192,limit=None):
    m=Material(folder,registry)
    prefix=m.radius*10**10
    dest.mkdir(parents=True,exist_ok=True);scratch.mkdir(parents=True,exist_ok=True)
    check(not (dest/"catalogue.json").exists(),"Use a fresh generation directory")
    edges,stats=native_components(m,scratch)
    starts=np.r_[0,np.flatnonzero(edges["component"][1:]!=edges["component"][:-1])+1,len(edges)]
    ids,classes,defs=primary_classes(edges,starts)
    total=sum(classes.values());ok=edges["complete"][starts[:-1]].astype(bool)
    which=np.flatnonzero(ok)
    if limit:which=which[:limit]
    print("Complete footprints",total,"classes",len(classes),"selected",len(which),flush=True)
    chunks=[];groups=Counter();outcomes=Counter();stars_seen=Counter();statuses=Counter();charges=Counter()
    nseams=ndeliveries=nunmapped=nexternal=0
    scope="""An entry joins native faces across persistent reciprocal strict formations. Both endpoints record a strict guard, opposite double/vacancy loads, equal Book rank, settled singles, reciprocal partner slots and opposite primary electric readings. Every incident face must close entirely inside the reporting core. Component IDs are assigned within this named acquisition from its minimum directed strict gateway. Face curls read the oriented collar. Electric circulation uses only complete seam readings and can be missing. The signed terminal material measurements require their own booked replica."""
    board="l202"
    search=scratch_db(scratch/"search.sqlite"); routes=scratch_db(scratch/"routes.sqlite");extra=scratch_db(scratch/"additional.sqlite")
    create(search,"facts",["component_id INTEGER PRIMARY KEY","anchor_offset","row_index","x","y","z","style","readout"])
    style_fields=FIELDS[2:12]; read_fields=FIELDS[12:19]
    create(search,"styles",["id INTEGER PRIMARY KEY",*style_fields]);create(search,"readouts",["id INTEGER PRIMARY KEY",*read_fields])
    create(search,"transport",["board","component_id","outcome","star_comparison"])
    create(search,"notes",["board","component_id","name","note","tags","PRIMARY KEY(board,component_id)"])
    create(routes,"stations",["station","component_id"]);create(extra,"unlinked_formed_halves",SCHEMA["unlinked_formed_halves"])
    create(extra,"supplemental_contours",["board","source_offset","outcome","star_comparison"])
    style_map={};read_map={}
    def intern(db,table,registry,value):
        if value not in registry:
            idx=len(registry)+1;registry[value]=idx;insert(db,table,[(idx,*value)])
        return registry[value]
    for chunk_start in range(0,len(which),shard_size):
        selected=which[chunk_start:chunk_start+shard_size]
        partfile=scratch/"chunk.sqlite";partfile.unlink(missing_ok=True)
        with closing(scratch_db(partfile)) as db:
            for name,cols in SCHEMA.items():
                if name!="unlinked_formed_halves":create(db,name,cols)
            bucket={name:[] for name in SCHEMA}
            facts=[];route_records=[];transport_records=[]
            # Compare all source and recipient incident faces in vectorized batches.
            lo,hi=int(starts[selected[0]]),int(starts[selected[-1]+1])
            region=edges[lo:hi];active=region[(region["complete"]==1)&(m.rows[region["a"],22]==1)]
            sources=active["a"];receivers=m.graph[sources,m.rows[sources,23]].astype(np.int64)
            distinct=(receivers!=active["b"]) & m.core[receivers].astype(bool)
            sites=np.unique(np.r_[sources[distinct],receivers[distinct]])
            face_keys,curls,seen=stars(m,sites);lookup={int(site):i for i,site in enumerate(sites)}
            first_rows=edges["a"][starts[selected]]
            points=barycentric(m.keys[first_rows],m.depth).tolist()
            for group_index,point in zip(selected,points):
                part=edges[starts[group_index]:starts[group_index+1]]
                component=prefix+int(part[0]["component"]);cls=int(ids[group_index]);shape=defs[cls][0]
                faceinfo={};n=len(part);moving=plus=lower=upper=deliveries=compared=0;work=int(part["work"].sum())
                anchor=int(part[0]["a"])
                routes_this=set();comp_trans=set()
                for raw in part:
                    component_key,lface,rface,a,b,sa,sb,lc,rc,lf,rf,_,payout=raw.tolist()
                    ka,kb=int(m.keys[a]),int(m.keys[b]);rank=int(m.rows[a,8+2*sa])+256*int(m.rows[a,9+2*sa])
                    ef=m.fields[a];eg=m.fields[b];primary=int(ef[sa]);sign=int(m.rows[a,0])-1
                    plus+=sign>0;moving+=primary!=0;charges[primary]+=1
                    # Both material images are persistent and their electric numerators agree with opposite signs.
                    for f,c,field in [(lface,lc,lf),(rface,rc,rf)]:
                        value=(c,nullable(field))
                        if faceinfo.setdefault(f,value)!=value:raise ValueError("Different readings for the same face")
                    bucket["seams"].append((component,ka,kb,sa,sb,a,b,rank,sign,lface,rface,lc,rc,primary,int(eg[sb]),
                         *map(int,ef[5:7]),*map(int,eg[5:7]),int(m.ports[a,sa]),int(m.ports[b,sb]),
                         int(m.rows[a,4+sa]),int(m.rows[b,4+sb]),int(m.rows[a,22]),int(m.rows[b,22]),
                         nullable(ef[7]),nullable(eg[7]),nullable(ef[3]),nullable(ef[4]),nullable(eg[3]),nullable(eg[4]),payout))
                    routes_this.update((ka,kb))
                    booked_copy=booked(m,a,b,sa)
                    receiver=receiver_key=receiver_slot=incoming=None
                    disposition="no_terminal_acquisition"
                    if booked_copy:
                        receiver,rs,receiver_slot,incoming=booked_copy;receiver_key=int(m.keys[receiver])
                        routes_this.add(receiver_key)
                        disposition="original_partner" if receiver==b else "third_in_core" if m.core[receiver] else "receiver_in_halo"
                        if disposition=="third_in_core":
                            ar=m.rows[a];ax=int(ar[34]&3);bx=int(ar[34]>>2);rawbit=int(ar[35]);correct=int(ar[36])
                            check(ax<3 and bx<3 and rawbit<4 and correct<4 and int(m.rows[b,45])==bx and
                                  int(m.rows[b,46])==(rawbit>>1)+2*(correct>>1),"Original partner's held record differs")
                            if ax==2:
                                if correct&1:upper+=1
                                else:lower+=1
                            deliveries+=1
                            bucket["deliveries"].append((component,ka,kb,receiver_key,a,b,receiver,rank,sa,rs,receiver_slot,int(ar[24]),
                                  int(ar[29]),"XYZ"[ax],"XYZ"[bx],rawbit&1,rawbit>>1,correct&1,correct>>1,incoming,
                                  int(ef[rs]),int(ef[3]),int(ef[4]),int(m.fields[receiver,3]),int(m.fields[receiver,4])))
                            si,ri=lookup[a],lookup[receiver]
                            sc=int(curls[si].sum()) if seen[si].all() else None;rr=int(curls[ri].sum()) if seen[ri].all() else None
                            rv={int(k):int(v) for k,v,covered in zip(face_keys[ri],curls[ri],seen[ri]) if covered}
                            outcome,star=classify_contours({lface:lc,rface:rc},rv,sc,rr)
                            comp_trans.add((board,component,outcome,star));outcomes[outcome]+=1;stars_seen[star]+=1
                            compared+=outcome!="coverage_partial"
                            receiver_faces=list(itertools.chain.from_iterable((int(k),int(v)) if s else (None,None)
                                         for k,v,s in zip(face_keys[ri],curls[ri],seen[ri])))
                            bucket["transport"].append((component,receiver_key,outcome,star,sc,rr,*receiver_faces))
                    bucket["seam_dispositions"].append((component,ka,kb,a,b,int(m.rows[a,22]),int(m.rows[b,22]),
                                                        disposition,receiver_key,receiver,receiver_slot,incoming))
                vals=[c for c,f in faceinfo.values()];check(sum(vals)==0,"Internal collar does not cancel")
                bucket["faces"].extend((component,k,c,f) for k,(c,f) in faceinfo.items())
                status="screen_compared" if compared else "coverage_partial" if deliveries else "no_delivery"
                grp=branch(deliveries,lower,upper);statuses[status]+=1;groups[grp]+=1
                style=(cls,shape,n,len(faceinfo),plus,n,work,-math.log(2),-entropy(plus,n-plus),-math.log2(classes[cls]/total))
                reads=(deliveries,lower,upper,grp,compared,status,entropy(lower,upper))
                k0=int(m.keys[anchor]);row=(board,component,*style,*reads,k0,anchor,*point)
                bucket["footprints"].append((*row,sum(v!=0 for v in vals),sum(vals),sum(abs(v) for v in vals)/2,
                                              sum(v*v for v in vals)/2,moving,n-moving))
                facts.append((component,k0,anchor,*point,intern(search,"styles",style_map,style),intern(search,"readouts",read_map,reads)))
                route_records.extend((k,component) for k in routes_this);transport_records.extend(sorted(comp_trans))
                nseams+=n;ndeliveries+=deliveries
            for table,entries in bucket.items():insert(db,table,entries)
            for table in ["seams","faces","deliveries","transport","seam_dispositions","footprints"]:
                db.execute(f"CREATE INDEX {table}_id ON {table}(component_id)")
            db.commit();insert(search,"facts",facts);insert(routes,"stations",route_records);insert(search,"transport",transport_records)
        ref=deposit(partfile,dest,"formations-"+str(chunk_start//shard_size))
        ref.update(board=board,first=facts[0][0],last=facts[-1][0],count=len(facts));chunks.append(ref)
        if len(chunks)%10==0:print("Complete static shards",len(chunks),"of",math.ceil(len(which)/shard_size),flush=True)
    for group_index in np.flatnonzero(~ok):
        for item in edges[starts[group_index]:starts[group_index+1]]:
            a,b,sa,sb=map(int,[item["a"],item["b"],item["sa"],item["sb"]]);birth=booked(m,a,b,sa)
            if birth and birth[0]!=b and m.core[a] and m.core[b] and m.core[birth[0]]:nexternal+=1
            for x,y,s in [(a,b,sa),(b,a,sb)]:
                if not m.core[x]:continue
                r=rs=byte=key=None;disp="outside_complete_footprint"
                if x==a and birth:
                    r,_,rs,byte=birth;key=int(m.keys[r]);disp="original_partner" if y==r else "third_in_core" if m.core[r] else "receiver_in_halo"
                rank=int(m.rows[x,8+2*s])+256*int(m.rows[x,9+2*s])
                point=barycentric(np.array([m.keys[x]]),m.depth)[0].tolist()
                insert(extra,"unlinked_formed_halves",[(board,int(m.keys[x]),x,int(m.keys[y]),y,"source" if x==a else "partner",int(m.core[y]),
                       int(m.rows[x,22]),disp,key,r,rs,byte,rank,int(m.fields[x,s]),int(m.fields[x,5]),int(m.fields[x,6]),*point)])
                nunmapped+=1
    check(limit or 2*nseams+nunmapped==int(np.count_nonzero((m.rows[:,2]==2)&(m.core==1))),"Unaccounted persistent formation owner")
    search.execute("CREATE VIEW footprints AS SELECT 'l202' AS board,f.component_id,s."+ ",s.".join(style_fields)+",r."+",r.".join(read_fields)
                   +",f.anchor_offset,f.row_index,f.x,f.y,f.z FROM facts f JOIN styles s ON f.style=s.id JOIN readouts r ON f.readout=r.id")
    search.execute("CREATE INDEX transport_filter ON transport(outcome,star_comparison)")
    routes.execute("CREATE INDEX station_keys ON stations(station)")
    extra.execute("CREATE UNIQUE INDEX additional_stations ON unlinked_formed_halves(station_offset)")
    for db in (search,routes,extra):db.commit();db.close()
    search_ref=deposit(scratch/"search.sqlite",dest,"search");route_ref=deposit(scratch/"routes.sqlite",dest,"routes")
    extra_ref=deposit(scratch/"additional.sqlite",dest,"additional-stations")
    current=not limit and m.radius==7904
    boundary=int((~ok).sum())
    summary={"run":m.run,"board":board,"id":board,"level":202,"label":f"Level 202 radius {m.radius:,}",
             "domain":scope,"address_base":m.geometry["address_base"],"address_width":m.geometry["address_width"],
             "reporting_owners":m.geometry["core"],"excluded_truncated":boundary,"expected_footprints":len(which),
             "expected_seams":nseams,"expected_receipts":ndeliveries,"footprints":len(which)}
    counts={"footprints":len(which),"seams":nseams,"deliveries":ndeliveries,"confirmed":0}
    coverage={"formed_weak_half_station_records":2*nseams+nunmapped,"complete_component_strict_seams":nseams,
              "distinct_third_excluded_incomplete_footprint":nexternal,"boundary_truncated_components_in_signed_seam_census":boundary}
    source={"active_run":m.run,"release":RELEASE,"registry_sha256":m.manifest_sha,"files":m.hashes,"native":NATIVE,"electric":ELECTRIC,
            "source_sha256":{name:sha(HERE/name) for name in ("formation_components.cpp","build.py")}}
    manifest={"format":2,"schema":"ldc.electric-defect-catalogue.v1","run":m.run,"release":RELEASE,"production":current,"fields":FIELDS,
          "meta":{"boards":[summary],"coverage":{board:coverage},"totals":counts,"shapes":sorted({v[0] for v in defs.values()}),
                  "classes":sorted(classes),"receivers":sorted(groups),"outcomes":sorted(outcomes),"stars":sorted(stars_seen),"statuses":sorted(statuses)},
          "parts":chunks,"search":search_ref,"routes":{board:route_ref},"unmapped":extra_ref,"panels":{},
          "evidence":{"formation":scope,"electric":"Electric numerators are changes in units of e/3. A missing slot denotes an unread abstaining seam.",
                      "identification":"Physical spin, colour Casimir, intrinsic rest mass and binding energy require additional calibrated acquisitions on the same excitation."},
          "source_hashes":source,"controls":stats,"first_endpoint_primary_flux_thirds":dict(sorted(charges.items())),
          "readout_groups":dict(sorted(groups.items())),"class_census":{str(c):{"shape":defs[c][0],"signature":defs[c][1],"footprints":n} for c,n in sorted(classes.items())},
          "partial_pilot":bool(limit),"missing_measurements":["whole-footprint rest energy","guide inertia","binding energy","particle identity"]}
    manifest["products_base"]="https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/"+RELEASE+"/observations/audits/"+m.run+"-defect-catalogue/catalogue/"
    result=dest/"catalogue.json";result.write_text(json.dumps(manifest,indent=2,allow_nan=False)+"\n")
    print(json.dumps({"verified":m.run,"manifest_sha256":sha(result),"counts":counts,"coverage":coverage,"pilot":bool(limit)}),flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("material",type=Path);parser.add_argument("manifest",type=Path);parser.add_argument("output",type=Path)
    parser.add_argument("--scratch",type=Path);parser.add_argument("--pilot-footprints",type=int)
    args=parser.parse_args()
    with tempfile.TemporaryDirectory(dir=args.scratch) as temporary:
        build(args.material,args.manifest,args.output,Path(temporary),limit=args.pilot_footprints)
