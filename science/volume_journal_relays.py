"""Authenticate shortest enrolled receipt relays for the two named compact-mode source pairs."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import struct
import sys
from urllib.request import urlopen
import zlib
from volume_boundary import DATA, ROOT, require
from volume_marker import port_chart

BASE="https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261201-coupled-v2/level13/"


def asset(folder,name,url,digest):
    path=folder/name
    if not path.exists():
        raw=urlopen(url,timeout=90).read()
        require(sha256(raw).hexdigest()==digest,"Wrong remote native shard")
        path.write_bytes(raw)
    raw=path.read_bytes()
    require(sha256(raw).hexdigest()==digest,"Wrong cached native shard")
    return raw


def l13_material(rer,cache,paths):
    sys.path.insert(0,str(rer.resolve()))
    from model.candidate_laws.reciprocal_seam.openwave.row_30.cross_level import SHARD_ROW
    import numpy as np
    certpath=rer/"model/candidate_laws/reciprocal_seam/v3/runs/level13-material-identity.json"
    cert=certpath.read_bytes();identity=json.loads(cert)
    require(identity["passed"] and identity["owners_compared_exhaustively"]==20*4**13,"Material release is not identical on this native carrier")
    cache.mkdir(parents=True,exist_ok=True)
    manifest=asset(cache,"manifest.json",BASE+"manifest.json",identity["archived_manifest_sha256"])
    entries=json.loads(manifest)["shards"]
    owners=sorted(set(v for p in paths for v in p));rows={};sources={}
    for e in entries:
        wanted=[v for v in owners if e["first"]<=v<e["first"]+e["count"]]
        if not wanted:continue
        name=Path(e["path"]).name;raw=asset(cache,name,BASE+e["path"],e["sha256"])
        sources[name]={"url":BASE+e["path"],"sha256":e["sha256"]}
        header=struct.Struct("<8sHHHII");magic,width,sci,packed,frame,count=header.unpack_from(raw)
        require((magic,width,sci,packed,frame,count)==(b"JLAWFRM1",4,48,SHARD_ROW.itemsize,e["frame_rows"],e["count"]),"Wrong native frame")
        blocks=(count+frame-1)//frame
        offsets=[struct.unpack_from("<I",raw,header.size+8*j+4)[0] for j in range(blocks)]
        offsets.append(struct.unpack_from("<I",raw,header.size+8*blocks)[0]);require(offsets[-1]==len(raw),"Truncated shard")
        for v in wanted:
            block,ordinal=divmod(v-e["first"],frame)
            records=np.frombuffer(zlib.decompress(raw[offsets[block]:offsets[block+1]]),dtype=SHARD_ROW)
            row=records[ordinal];require(int(row["key"])==v,"Address and material row differ")
            rows[v]=(list(map(int,row["peers"])),list(map(int,row["ports"])),list(map(int,row["material"])))
    def edge(a,b):
        ap,portsA,ar=rows[a];bp,portsB,br=rows[b];i=ap.index(b);j=bp.index(a)
        wA,wB=ar[4+i],br[4+j];ra=ar[8+2*i]+256*ar[9+2*i];rb=br[8+2*j]+256*br[9+2*j]
        require(ar[47] and br[47] and ar[7]&(1<<i) and br[7]&(1<<j) and ra==rb and ra>0 and
                (wA>>4,wA&3,wA>>2&3)==(wB>>4,wB>>2&3,wB&3),"Unenrolled or inconsistent edge")
        require(portsA[i]==portsB[3+j] and portsB[j]==portsA[3+i],"Physical mouth chart differs")
        return {"from":a,"to":b,"slots":[i,j],"material_ports":[portsA[i],portsB[j]],"native_rank":ra,"material_words":[wA,wB]}
    return edge,{"identity_sha256":sha256(cert).hexdigest(),"manifest_sha256":identity["archived_manifest_sha256"],"shards":sources},{str(i):rows[i][1][:3] for i in owners},rows


def validate_path(board,origins,edges,canonical_ingress):
    seq=[edges[0]["from"],*(e["to"] for e in edges)]
    require(all(e["from"]==seq[i] for i,e in enumerate(edges)),"Broken relay")
    entries=[origins[i] for i in seq]
    versions=[q[0] for q in entries]
    require(versions==list(range(len(seq)-1,-1,-1)),"The relay does not attain the enrolled graph distance")
    require(edges[-1]["slots"][1]==canonical_ingress and all(q[1]==canonical_ingress for q in entries[:-1]),
            "The route does not reproduce the nominated first-ingress chain")
    return {"offsets":seq,"addresses":[str(int(board["address_base"])+i) for i in seq],
            "enrolled_hops":len(edges),"central_first_versions":versions,"central_origin_words":entries,
            "central_ingress":canonical_ingress,"edges":edges}


def run(rer,cache):
    native=(DATA/"volume-marker-native.json").read_bytes();fixture=json.loads(native)
    apertures=(DATA/"volume-apertures.json").read_bytes();screens=json.loads(apertures)["boards"]
    result={}
    for name in ["l202","l13"]:
        aperture=screens[name];target=fixture["boards"][name];route=target["route"]
        origins={n["offset"]:n["report"] for n in aperture["stations"]}
        other_ingresses=[]
        if name=="l202":
            edges=route["gateway_receipts"][0]
            station_ports={}
            for e in [*edges,*route["gateway_receipts"][1]]:
                fake={"source":e["to"],"slits":[e["from"]]}
                ports=port_chart(name,fake)
                station_ports[str(e["from"])]=ports[0];station_ports[str(e["to"])]=ports[1]
                e["material_ports"]=[ports[0][e["slots"][0]],ports[1][e["slots"][1]]]
            alternatives=[];provenance={"native_material_and_gateway_rows_sha256":route["native_material_and_gateway_rows_sha256"]}
            other=route["gateway_receipts"][1]
            other_ingresses=[{"offsets":route["lanes"][1],"edges":other,"central_ingress":other[-1]["slots"][1],
                              "enrolled_hops":len(other),"source_first_ingress":origins[other[0]["from"]][1]}]
        else:
            candidates=[[10,11,9,14,2,67108865,67108867,67108864,0],
                        [10,11,9,67108870,67108876,67108865,67108867,67108864,0],
                        [10,13,15,14,2,67108865,67108867,67108864,0]]
            read,provenance,station_ports,_=l13_material(rer,cache,candidates)
            sets=[[read(a,b) for a,b in zip(p,p[1:])] for p in candidates]
            edges=sets[0];alternatives=[validate_path(aperture,origins,es,2) for es in sets[1:]]
        source=edges[0]["from"];ingress=origins[source][1];primary=validate_path(aperture,origins,edges,ingress)
        result[name]={"source":source,"partner":edges[0]["to"],"optical_receiver":route["receiver"],"center":route["center"],
           "source_path":primary,"partner_path":validate_path(aperture,origins,edges[1:],ingress),
           "optical_receiver_suffix":validate_path(aperture,origins,edges[3:],ingress) if len(edges)>3 else None,
           "other_first_ingress_compatible_shortest_paths":alternatives,"shortest_paths_with_other_entry":other_ingresses,
           "slot_to_material_ports":station_ports,"native_provenance":provenance,"central_journal_sha256":aperture["journal_sha256"]}
    return {"format":1,"aperture_sha256":sha256(apertures).hexdigest(),"tagged_source_sha256":sha256(native).hexdigest(),
           "shortest_path_certificate":"The authenticated central first-acquisition version equals the enrolled hop distance on this retained-copy construction. Each named path uses exactly that many mutually acknowledged gateways and reproduces the center's registered first ingress.",
           "clock_scope":"Archived service ranks identify mutually enrolled native appointments. A newly commissioned payload books new ordered relay rounds along these gateways.",
           "boards":result}


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--rer",type=Path,default=ROOT.parent/"reverse-engineering-reality")
    p.add_argument("--cache",type=Path,required=True);p.add_argument("--verify",action="store_true");args=p.parse_args()
    release=run(args.rer,args.cache);raw=(json.dumps(release,separators=(",",":"),allow_nan=False)+"\n").encode()
    output=DATA/"volume-journal-relays.json"
    if args.verify:require(output.read_bytes()==raw,"Registered central relay audit differs")
    else:output.write_bytes(raw)
    print(json.dumps({"sha256":sha256(raw).hexdigest(),"paths":{n:v["source_path"]["offsets"] for n,v in release["boards"].items()}}))
