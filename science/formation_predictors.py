"""Test whether local birth-work records uniquely predict independently observed held-write responses."""
import argparse
import gzip
import json
from pathlib import Path
import struct

import numpy as np

from archive_campaign import DEFAULT_DATA, Release, Wiring, file_hash, positions, require


OUTPUT="formation-predictors.json"
TIERS={"work":"Archived site and enrolled-bond work",
       "class_and_seam":"Work, signed footprint class, forming rank and signed orientation",
       "forming_pair":"The same readings and both forming observers’ complete nine-byte primary port records",
       "source_star":"The same readings and the complete nine-byte records of the source and all three native neighbors"}


def load_index(release,manifest,board):
    cells={name:[] for name,_ in manifest["columns"]}
    for b in manifest["boards"][board]["shards"]:
        comp=release.read("archive-index/"+b["file"]);require(file_hash(comp)==b["compressed_sha256"],"Compressed source index differs")
        raw=gzip.decompress(comp);require(file_hash(raw)==b["expanded_sha256"],"Expanded source column differs")
        require(raw[:8]==b"LDCIDX01" and struct.unpack_from("<I",raw,8)[0]==b["rows"],"Source table header differs")
        offset=12
        for name,typ in manifest["columns"]:
            x=np.frombuffer(raw,dtype=typ,count=b["rows"],offset=offset);offset+=b["rows"]*np.dtype(typ).itemsize
            if name=="source_delta":x=np.cumsum(x,dtype=np.int64)
            cells[name].append(x)
        require(offset==len(raw),"Unexpected source column")
    result={k:np.concatenate(v) for k,v in cells.items()}
    complete=result["shape_class"]!=0
    return {k:v[complete] for k,v in result.items()}


def observed_port_rows(wire,source,partner):
    pairs=[];stars=[];covered=[]
    for start in range(0,len(source),8192):
        s=source[start:start+8192];p=partner[start:start+8192]
        xp,yp=positions(wire.depth,p)
        record=wire.read_station(s)
        facing=(record["nx"]==xp[:,None])&(record["ny"]==yp[:,None])&record["covered"]
        require(facing.sum(axis=1)==1,"Native born partner does not occupy one unique source slot")
        front=facing.argmax(axis=1);k=np.arange(len(s));back=record["back"][k,front]
        pair=np.column_stack((front,back,record["local"],record["adjacent"][k,front])).astype(np.uint8)
        all_ports=np.column_stack((front,back,record["local"],record["adjacent"].reshape(len(s),27))).astype(np.uint8)
        pairs.append(pair);stars.append(all_ports);covered.append(record["covered"].all(axis=1))
    return np.concatenate(pairs),np.concatenate(stars),np.concatenate(covered)


def distributions(groups,output):
    vals,classes=np.unique(output,return_inverse=True);n=int(groups.max())+1
    counts=np.bincount(groups*len(vals)+classes,minlength=n*len(vals)).reshape(n,len(vals))
    totals=counts.sum(axis=1);ambiguous=(counts>0).sum(axis=1)>1
    return {"distinct_measured_outcomes":len(vals),"ambiguous_signature_groups":int(ambiguous.sum()),
            "sources_in_ambiguous_groups":int(totals[ambiguous].sum()),
            "minimum_disagreements_for_any_deterministic_lookup":int((totals-counts.max(axis=1)).sum())}


def first_pair(groups,flags_a,flags_b,footprint):
    n=int(groups.max())+1
    hist_a=np.bincount(groups[flags_a],minlength=n);hist_b=np.bincount(groups[flags_b],minlength=n)
    ok=(hist_a>0)&(hist_b>0)
    if not np.any(ok):return None
    ids_a=np.flatnonzero(flags_a&ok[groups]);ids_b=np.flatnonzero(flags_b&ok[groups])
    choices={}
    for idx in ids_b:
        g=int(groups[idx]);bucket=choices.setdefault(g,[])
        if not bucket or len(bucket)==1 and footprint[bucket[0]]!=footprint[idx]:bucket.append(int(idx))
    for idx in ids_a:
        other=next((j for j in choices[int(groups[idx])] if footprint[j]!=footprint[idx]),None)
        if other is not None:return int(idx),other
    return None


def run_board(board,release,index,geometry):
    cells=load_index(release,index,board);src=cells["source_delta"];partner=src+cells["partner_relative"]
    footprint=3*(src+cells["record_anchor_relative"])+(cells["record_flags"]&3)
    wire=Wiring(release,board,geometry);pair,stars,full=observed_port_rows(wire,src,partner);del wire
    work=cells["native_bond_half_gaps"][:,None].astype(np.uint8)
    ctx=np.column_stack((work,cells["shape_class"],cells["formation_rank"],cells["birth_sign"])).astype(np.uint8)
    moved=(cells["positive_hops"]+cells["negative_hops"])>0;visible=cells["two_rim_hops"]>0
    # Encode exact pairs of signed calibrated meter differences without collisions.
    site=cells["site_delta"].astype(int);bond=cells["bond_delta"].astype(int)
    joint=(site-site.min())*(bond.max()-bond.min()+1)+(bond-bond.min())
    responses={"site_gain":site,"two_meter_gain":joint,"any_signed_hop":moved.astype(int),"two_rim_hop":visible.astype(int)}
    reports={};witnesses={}
    def row(i):
        return {"component":int(footprint[i]),"source":int(src[i]),"partner":int(partner[i]),"rank":int(cells["formation_rank"][i]),
                "shape_class":int(cells["shape_class"][i]),"birth_sign":int(cells["birth_sign"][i]),"archived_site_gaps":1,
                "archived_bond_half_gaps":int(cells["native_bond_half_gaps"][i]),"held_site_gaps":int(site[i]),"held_bond_half_gaps":int(bond[i]),
                "positive_hops":int(cells["positive_hops"][i]),"negative_hops":int(cells["negative_hops"][i]),"two_rim_hops":int(cells["two_rim_hops"][i]),
                "source_slot":int(pair[i,0]),"partner_slot":int(pair[i,1]),"source_primary":pair[i,2:11].tolist(),"partner_primary":pair[i,11:20].tolist()}
    for name,fields in (("work",work),("class_and_seam",ctx),("forming_pair",np.column_stack((ctx,pair))),("source_star",np.column_stack((ctx,stars)))):
        keep=(cells["native_bond_half_gaps"]>=0)&(full if name=="source_star" else True)
        arr=np.ascontiguousarray(fields[keep]);inds=np.flatnonzero(keep)
        blob=arr.view(np.dtype((np.void,arr.shape[1]))).ravel()
        _,groups,n=np.unique(blob,return_inverse=True,return_counts=True)
        reports[name]={"compared_sources":len(inds),"signature_groups":len(n),"groups_with_multiple_sources":int((n>1).sum()),
                       "outcomes":{k:distributions(groups,v[inds]) for k,v in responses.items()}}
        tests={"opposite_site_work":(site[inds]<0,site[inds]>0),"different_motion":(~moved[inds],moved[inds]),
               "different_rim_motion":(~visible[inds],visible[inds]),"different_bond_work":(bond[inds]<0,bond[inds]==0)}
        for test,(a,b) in tests.items():
            found=first_pair(groups,a,b,footprint[inds])
            if found:
                i,j=inds[found[0]],inds[found[1]]
                require(np.array_equal(fields[i],fields[j]),"Published local prediction witness has different keys")
                witness={"tier":name,"signature_bytes":fields[i].tolist(),"signature_sha256":file_hash(fields[i].tobytes()),
                         "first":row(i),"second":row(j)}
                witnesses[test]=witness
        # Does an identical original signature *and* an identical two-meter intervention payout force motion?
        boosted=np.column_stack((arr,site[inds].astype(np.uint8),bond[inds].astype(np.uint8)))
        _,g=np.unique(np.ascontiguousarray(boosted).view(np.dtype((np.void,boosted.shape[1]))).ravel(),return_inverse=True)
        m=first_pair(g,~moved[inds],moved[inds],footprint[inds])
        if m:
            i,j=inds[m[0]],inds[m[1]]
            require(np.array_equal(fields[i],fields[j]) and joint[i]==joint[j],"Conditional-work witness differs")
            witnesses["same_both_meter_gains_different_motion"]={"tier":name,"signature_bytes":fields[i].tolist(),
                "signature_sha256":file_hash(fields[i].tobytes()),"first":row(i),"second":row(j)}
    print(f"{board}: {len(src):,} complete birth histories; local-record witnesses {[(k,v['tier']) for k,v in witnesses.items()]}",flush=True)
    return {"tiers":reports,"witnesses":witnesses}


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--data",type=Path,default=DEFAULT_DATA);ap.add_argument("--output",type=Path);ap.add_argument("--verify",action="store_true");args=ap.parse_args()
    release=Release(args.data);idx=release.manifest("archive-index/manifest.json");geo=release.manifest("native-wiring/manifest.json")
    r={"schema":"oph.ldc.local-prediction.v1","tiers":TIERS,
       "domain":"Complete catalogued formation sources with measured bond payout. Absolute addresses are deliberately excluded from the local predictor and retained in each witness. Two arms preserve the same source graph. Comparisons treat translated local records as the same input.",
       "boards":{board:run_board(board,release,idx,geo) for board in ("l13","l202")}}
    r["index_sha256"]=release.files["archive-index/manifest.json"]
    r["input_sha256"]=file_hash("".join(f"{k}\0{v}\n" for k,v in sorted(release.files.items())).encode())
    raw=json.dumps(r,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n";out=args.output or args.data/OUTPUT
    if args.verify:require(raw==out.read_bytes(),"Conditional source reading census differs")
    else:out.write_bytes(raw)
    print(f"{'Verified' if args.verify else 'Wrote'} {out} · SHA-256 {file_hash(raw)}",flush=True)


if __name__=="__main__":main()
