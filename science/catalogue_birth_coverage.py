"""Audit the exact local geometry for one-swapped-end compact birth heralds on every indexed strict source."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import sys

import numpy as np

from archive_campaign import ROOT, DEFAULT_DATA, Release, Wiring, positions, require, file_hash, read_traces

FIELDS=[("source","<u8"),("partner","<u8"),("record","<u8"),("shape","u1"),("record_flags","u1"),
        ("birth_sign","i1"),("rank","u1"),("source_core","u1"),("partner_core","u1"),
        ("source_slot","u1"),("partner_slot","u1"),("source_rank","u1"),("partner_rank","u1"),
        ("source_word","u1"),("partner_word","u1"),("source_frame","u1"),("partner_frame","u1"),
        ("source_gateway","u1"),("partner_gateway","u1"),("source_target","u1"),("partner_target","u1"),
        ("predicate_mask","<u2")]
CHECKS=["unique_reciprocal_geometry","both_ports_enrolled","both_strict_ranks_equal_index",
        "both_strict_words_equal_signed_index","both_material_addresses_covered","source_gateway_null",
        "partner_gateway_null","source_adjacent_third_weight","partner_adjacent_third_weight"]
OUTPUT="catalogue-birth-coverage.json"


def native_certificate(release,table,audit,rer):
    import sympy as sp
    source=rer/"model/executable_model/carrier.py"
    require(file_hash(source.read_bytes())==audit["native_carrier_sha256"],"Source carrier hash differs")
    sys.path.insert(0,str(rer))
    from model.executable_model.carrier import CELL_SEAMS
    edges=[tuple(e) for e in audit["edges"]]
    require(sorted(edges)==sorted(CELL_SEAMS) and len(edges)==30,"Exact carrier seams differ")
    A=np.zeros((12,12),dtype=np.int64)
    for p,q in edges:A[p,q]=A[q,p]=1
    require(A.sum(axis=1)==5,"Wrong icosahedral internal valence")
    maps=[];targets=np.full((6,3),255,dtype=np.uint8)
    for f,row in enumerate(audit["frames"]):
        Q=np.array(row["projector_numerators"],dtype=np.int64);D=row["projector_denominator"]
        mouths=table["material_ports_by_slot"][f]
        require(row["frame"]==f and row["mouths_by_slot"]==mouths,"Unsigned frame mouth differ")
        kernel=sp.Matrix(np.vstack((np.eye(12,dtype=int)+A,np.eye(12,dtype=int)[mouths]))).nullspace()
        require(len(kernel)==2,"Different native dark dimension")
        B=sp.Matrix.hstack(*kernel)
        require(B*(B.T*B).inv()*B.T==sp.Matrix(Q)/D,"Native column projection differs from its independently rebuilt nullspace")
        require(Q.T==Q,"Projector is not symmetric")
        require(Q@Q==D*Q,"Frame compact operator fails idempotence")
        require(A@Q==-Q,"Incorrect interior exchange eigenvalue")
        require(np.trace(Q)==2*D and np.all(Q[mouths,:]==0),"Incorrect compact dimension or gateway support")
        for slot,mouth in enumerate(mouths):
            choices=np.flatnonzero((A[mouth]==1)&(3*np.diag(Q)==D))
            require(len(choices)>0,"A booked mouth lacks an inward one-third point")
            target=targets[f,slot]=choices[0]
            require(3*np.sum(Q[:,target]**2)==D*D and np.all(Q[:,mouth]==0),"Point column normalization differs")
            maps.append(dict(frame=f,slot=slot,gateway=int(mouth),interior=int(target),alternatives=choices.tolist(),
                             gatewayWeight="0",interiorWeight="1/3"))
    return np.asarray(table["material_ports_by_slot"],dtype=np.uint8),targets,maps


def native_birth_columns(release,rer):
    import sympy as sp
    attested=release.manifest("encounter-swap-sources.json")
    sys.path.insert(0,str(rer))
    from model.candidate_laws.reciprocal_seam.openwave.row_02.common_port import strict_components,DOUBLE,VACANT
    for name,expected in attested["witnessedSourceSHA256"].items():
        require(file_hash((rer/name).read_bytes())==expected,"Pinned strict-column implementation differs")
    tag=sp.Matrix([0,1,-1,0])/sp.sqrt(2)
    result={}
    for loads,order in [("0,2",(VACANT,DOUBLE)),("2,0",(DOUBLE,VACANT))]:
        cols=strict_components(*order)
        require(len(cols)==2 and all(v==tag/sp.sqrt(2) for v in cols.values()),"Strict collar fails weak singlet factorization")
        result[loads]=[dict(coin=int(coin),signedContrast=int(contrast),weakNormSquared="1/2") for coin,contrast in cols]
    return result


def original_birth_rows(release,board,replay):
    complete,extras=read_traces(release,board,replay)
    _,first=np.unique(extras["source_offset"],return_index=True)
    joined=np.concatenate((complete,extras[first]))
    joined.sort(order="source_offset")
    require(np.all(np.diff(joined["source_offset"])>0),"Original replay lists a duplicated forming source")
    return joined,len(extras)


def index_arrays(release,index,board,shard):
    gzip_bytes=release.read("archive-index/"+shard["file"])
    require(file_hash(gzip_bytes)==shard["compressed_sha256"],"Index transport differs")
    raw=gzip.decompress(gzip_bytes);n=shard["rows"]
    require(file_hash(raw)==shard["expanded_sha256"] and raw[:8]==b"LDCIDX01" and struct.unpack_from("<I",raw,8)[0]==n,"Index payload differs")
    columns={};i=12
    for name,kind in index["columns"]:
        columns[name]=np.frombuffer(raw,dtype=kind,count=n,offset=i);i+=n*np.dtype(kind).itemsize
    require(i==len(raw),"Incomplete input columns")
    columns["source"]=np.cumsum(columns["source_delta"],dtype=np.int64)
    require(columns["source"][0]==shard["source_min"] and columns["source"][-1]==shard["source_max"] and np.all(np.diff(columns["source"])>0),"Noncanonical source order")
    return columns


def chart_locator(board,table):
    spec=table["boards"][board]
    units=np.asarray(spec["coverage_gap_length_pairs"],dtype=np.int64).reshape(-1,2)
    ends=np.cumsum(units.sum(axis=1));starts=ends-units[:,1]
    child=np.asarray(table["child_frames"],dtype=np.uint8)
    def locate(ids):
        which=np.searchsorted(ends,ids,side="right")
        covered=(which<len(ends))&(ids>=starts[np.minimum(which,len(starts)-1)])
        frame=np.full(len(ids),spec["root_frame"],dtype=np.uint8)
        for shift in reversed(range(spec["chart_depth"])):
            frame=child[frame,(ids>>(2*shift))&3]
        return frame,covered
    return locate


def read_endpoint(wire,owner,others):
    obs=wire.read_station(owner);ox,oy=positions(wire.depth,others)
    facing=obs["covered"]&(obs["nx"]==ox[:,None])&(obs["ny"]==oy[:,None])
    links=facing.sum(axis=1)==1;slot=facing.argmax(axis=1);k=np.arange(len(owner))
    return dict(link=links,slot=slot,reverse=obs["back"][k,slot],word=obs["receipt"][k,slot],
                rank=obs["rank"][k,slot],enrolled=(obs["local"][:,0]&(1<<slot))!=0,
                recorded=obs["recorded"][k,slot],core=(obs["local"][:,0]&64)!=0)


def descriptor_block(wire,locate,inward,mouth,values):
    src=values["source"];peer=src+values["partner_relative"];rank=values["formation_rank"]
    sign=values["birth_sign"].astype(np.int64);cl=values["shape_class"];flags=values["record_flags"]
    a,b=read_endpoint(wire,src,peer),read_endpoint(wire,peer,src)
    af,ac=locate(src);bf,bc=locate(peer)
    ga,gb=mouth[af,a["slot"]],mouth[bf,b["slot"]]
    ta,tb=inward[af,a["slot"]],inward[bf,b["slot"]]
    geom=a["link"]&b["link"]&(a["reverse"]==b["slot"])&(b["reverse"]==a["slot"])
    rank_ok=a["recorded"]&b["recorded"]&(a["rank"]==rank)&(b["rank"]==rank)
    sign_ok=np.isin(sign,[-1,1])&(a["word"]==(16|((1-sign)<<2)|(1+sign)))&(b["word"]==(16|((1+sign)<<2)|(1-sign)))
    check=(geom,a["enrolled"]&b["enrolled"],rank_ok,sign_ok,ac&bc,ac&(ga<12),bc&(gb<12),ac&(ta<12),bc&(tb<12))
    words=sum(v.astype(np.uint16)<<j for j,v in enumerate(check))
    record=np.where(cl>0,3*(src+values["record_anchor_relative"])+(flags&3),src+values["record_anchor_relative"])
    rows=np.zeros(len(src),dtype=FIELDS)
    entries=[src,peer,record,cl,flags,sign,rank,a["core"],b["core"],a["slot"],b["slot"],a["rank"],b["rank"],
             a["word"],b["word"],np.where(ac,af,255),np.where(bc,bf,255),np.where(ac,ga,255),np.where(bc,gb,255),
             np.where(ac,ta,255),np.where(bc,tb,255),words]
    for (key,_),v in zip(FIELDS,entries):rows[key]=v
    return rows,check


def sample(row):
    return {f:int(row[f]) for f,_ in FIELDS}


def board_report(release,board,index,meta,table,inward,mouth,fixtures,output_dir,select,replay,verify):
    originals,alias_count=original_birth_rows(release,board,replay)
    wire=Wiring(release,board,meta);locate=chart_locator(board,table);info=index["boards"][board]
    tallies={k:dict(indexed=0,eligible=0,exceptions=0,both_in_reporting_core=0) for k in ["complete","supplemental"]}
    rank_sign=np.zeros((256,2),dtype=np.int64);den=np.zeros((6,3,6,3),dtype=np.int64)
    failures=np.zeros(len(CHECKS),dtype=np.int64);cohorts=[];head=hashlib.sha256();examples={}
    docket={x["formation"]["source_offset"]:x for x in fixtures if x["board"]==board};matched=[];canonical=bytearray();last=-1
    outfile=(output_dir/(board+".bin")).open("wb") if output_dir else None
    try:
        for shard in info["shards"]:
            cols=index_arrays(release,index,board,shard)
            require(cols["source"][0]>last,"Duplicate source at a shard boundary");last=cols["source"][-1]
            rows,checks=descriptor_block(wire,locate,inward,mouth,cols)
            i=np.searchsorted(originals["source_offset"],rows["source"])
            require(np.all(i<len(originals)),"Indexed owner missing from raw screen-replay")
            for field,original in [("source","source_offset"),("partner","partner_offset"),("shape","class_id"),("record","record_id"),("rank","formation_rank"),("birth_sign","seam_sign")]:
                require(rows[field]==originals[original][i],"Independent sharp recording differs in "+field)
            np.add.at(rank_sign,(rows["rank"],(rows["birth_sign"]>0).astype(int)),1)
            good=rows["predicate_mask"]==(1<<len(CHECKS))-1
            failures+=[(~c).sum() for c in checks]
            complete=rows["shape"]>0
            for key,domain in (("complete",complete),("supplemental",~complete)):
                v=tallies[key];v["indexed"]+=int(domain.sum());v["eligible"]+=int((domain&good).sum())
                v["exceptions"]+=int((domain&~good).sum());v["both_in_reporting_core"]+=int((domain&(rows["source_core"]==1)&(rows["partner_core"]==1)).sum())
                if key not in examples and (domain&good).any():examples[key]=sample(rows[np.flatnonzero(domain&good)[0]])
            rep=rows[good];np.add.at(den,(rep["source_frame"],rep["source_slot"],rep["partner_frame"],rep["partner_slot"]),1)
            for addr,fixture in docket.items():
                j=np.searchsorted(rows["source"],addr)
                if j>=len(rows) or rows["source"][j]!=addr:continue
                rec=sample(rows[j]);require(rec["partner"]==fixture["formation"]["partner_offset"] and good[j],"Registered fixture lacks its original pair")
                for side in ("source","partner"):
                    require(rec[side+"_target"]==fixture[side]["adjacent_sensitive_port"] and rec[side+"_gateway"]==fixture[side]["gateway"],"Published fixture booking differs")
                matched.append(dict(fixture=fixture["id"],source=addr,partner=rec["partner"],source_target=rec["source_target"],partner_target=rec["partner_target"]))
            if select is not None:
                j=np.searchsorted(rows["source"],select)
                if j<len(rows) and int(rows["source"][j])==select:
                    print(json.dumps(sample(rows[j])));return None
            raw=rows.tobytes();head.update(raw);canonical.extend(raw)
            if outfile:outfile.write(raw)
            cohorts.append(dict(indexShard=shard["file"],first=int(rows["source"][0]),last=int(rows["source"][-1]),
                                indexed=len(rows),eligible=int(good.sum()),descriptorSHA256=file_hash(raw)))
    finally:
        if outfile:outfile.close()
    if select is not None:raise ValueError("No indexed birth at the selected source")
    for k,v in tallies.items():require(v["indexed"]==info["counts"][k]["sources"],"Input class total differs")
    require(len(matched)==len(docket) and len(originals)==info["rows"],"Missing published source record or fixture")
    packed=gzip.compress(bytes(canonical),compresslevel=6,mtime=0)
    name="catalogue-birth-coverage-"+board+".bin.gz"
    dest=release.root/name
    if verify:require(dest.read_bytes()==packed,"Canonical descriptor download differs")
    else:dest.write_bytes(packed)
    return dict(counts=tallies,descriptorDownload=dict(file=name,compressedBytes=len(packed),expandedBytes=len(canonical),sha256=file_hash(packed)),
                originalReplaySources=len(originals),supplementalOriginalStationRecords=alias_count,
                strictRanksAndOrientations=[dict(rank=int(r),sign=2*int(s)-1,sources=int(rank_sign[r,s])) for r,s in np.argwhere(rank_sign>0)],
                predicateFailures=dict(zip(CHECKS,[int(x) for x in failures])),
                indexed=info["rows"],eligible=sum(v["eligible"] for v in tallies.values()),exceptions=int(info["rows"]-den.sum()),
                descriptorsSHA256=head.hexdigest(),firstExamples=examples,registeredFixtures=matched,shards=cohorts,
                frameSlotCounts=[dict(sourceFrame=int(a),sourceSlot=int(b),partnerFrame=int(c),partnerSlot=int(d),
                                      sources=int(den[a,b,c,d])) for a,b,c,d in np.argwhere(den>0)])


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--data",type=Path,default=DEFAULT_DATA);ap.add_argument("--rer",type=Path,default=ROOT.parent/"reverse-engineering-reality")
    ap.add_argument("--verify",action="store_true");ap.add_argument("--emit-descriptors",type=Path);ap.add_argument("--source",type=int);ap.add_argument("--board",choices=["l13","l202"])
    opt=ap.parse_args()
    if (opt.source is None)!=(opt.board is None):ap.error("--board and --source must be supplied together")
    if opt.emit_descriptors:opt.emit_descriptors.mkdir(exist_ok=True,parents=True)
    release=Release(opt.data);idx=release.manifest("archive-index/manifest.json");geo=release.manifest("native-wiring/manifest.json")
    pin=re.search(r"[a-f0-9]{64}",(opt.data.parent/"archive-index-pin.js").read_text()).group()
    require(release.files["archive-index/manifest.json"]==pin,"Released index pin differs")
    replay=release.manifest("screen-replay/manifest.json");table=release.manifest("material-ports.json");audit=release.manifest("compact-exchange-audit.json")
    require(release.files["material-ports.json"]==audit["material_ports_sha256"],"Published native material hash differs")
    fixture=release.manifest("compact-cells.json")["cases"]
    mouth,inward,maps=native_certificate(release,table,audit,opt.rer);columns=native_birth_columns(release,opt.rer);boards={}
    for board in ([opt.board] if opt.board else ["l13","l202"]):
        boards[board]=board_report(release,board,idx,geo,table,inward,mouth,fixture,opt.emit_descriptors,opt.source,replay,opt.verify)
        if opt.source is not None:return
        print(board,boards[board]["indexed"],boards[board]["eligible"],boards[board]["descriptorsSHA256"],flush=True)
    summary=dict(schema="ldc.bounded-birth-geometry/v1",descriptorFields=FIELDS,bytesPerDescriptor=np.dtype(FIELDS).itemsize,
                 predicateBits=CHECKS,uncoveredPortSentinel=255,indexSHA256=pin,
                 scope="Exhaustive geometric input availability at actually recorded strict sources, including indexed supplemental sources. Fresh controlled replicas and supplied projectors are premises of a conversion. No new trials or spontaneous tags were counted.",
                 descriptorOrder="Increasing original unique source offset per board; little-endian concatenated fixed fields without padding.",materialSHA256=audit["material_ports_sha256"],
                 projectorSHA256=release.files["compact-exchange-audit.json"],nativeCarrierSHA256=audit["native_carrier_sha256"],
                 localBookings=maps,strictWeakCollarColumns=columns,
                 finiteOneEndHerald=dict(preparation="fresh strict weak singlet, weak-upper environment, blank transfer collars, one full internal swap, local compact projector",
                                          untreatedFacingMouthWeight="0",swappedInternalPointWeight="1/3",localHalfWeight="1/2",
                                          unconditionalSwappedEndYes="1/6",otherEndYes="0",rejected="5/6"),
                 boards=boards,indexed=sum(b["indexed"] for b in boards.values()),
                 eligible=sum(b["eligible"] for b in boards.values()),sampledTrials=0,
                 allArchivedInputSHA256=file_hash("".join(k+"\0"+v+"\n" for k,v in sorted(release.files.items())).encode()))
    raw=(json.dumps(summary,separators=(",",":"),sort_keys=True,allow_nan=False)+"\n").encode();path=opt.data/OUTPUT
    if opt.verify:require(path.read_bytes()==raw,"Census differs from the released geometric coverage")
    else:path.write_bytes(raw)
    print(summary["indexed"],summary["eligible"],file_hash(raw))


if __name__=="__main__":main()
