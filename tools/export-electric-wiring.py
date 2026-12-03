"""Build range-readable screen geometry, repair receipts, gateway ports and flux from a settled Level 202 run."""
import argparse
from collections import Counter
from hashlib import file_digest, sha256
import gzip
import json
from pathlib import Path

import numpy as np

SIDE = 64
CELLS = 2*SIDE*SIDE
PLANES = 24
WIDTH = 3*SIDE
BLOCK = 131072
DEPTH = 16


def insist(condition, message):
    if not np.all(condition):
        raise ValueError(message)


def centroid(keys):
    # Express the three ordered native corners in their parent's coordinates.
    key = keys.astype(np.uint64,copy=True)
    insist(key < 4**DEPTH, "Owner outside the registered 16-digit chart")
    a = b = c = np.ones(len(keys),dtype=np.int32)
    for _ in range(DEPTH):
        child = (key & 3).astype(np.uint8)
        key >>= 2
        corner = 2*a+b+c
        a,b,c = (np.choose(child,(corner,c,b,a+c)), np.choose(child,(b,corner,c,a+b)),
                 np.choose(child,(c,b,corner,b+c)))
    return a,b


def generate(source, output, run, release, manifest):
    geometry=json.loads((source/"geometry.json").read_text())
    summary=json.loads((source/"electric-summary.json").read_text())
    files=manifest["files"]
    insist(manifest["run"]==run and manifest["release"]==release,"Source manifest has a different identity")
    n=manifest["owners"]
    inputs={}
    def array(filename,dtype,width):
        path=source/filename
        spec=files[run+"/material/"+filename]
        with path.open("rb") as f:
            digest=file_digest(f,"sha256").hexdigest()
        insist(path.stat().st_size==spec["bytes"]==np.dtype(dtype).itemsize*n*width and digest==spec["sha256"],
               "Archive mismatch for "+filename)
        inputs[filename]=digest
        return np.memmap(path,mode="r",dtype=dtype,shape=(n,width) if width>1 else (n,))
    keys=array("keys.u64","<u8",1)
    core=array("core-mask.u8","u1",1)
    graph=array("neighbors.u32","<u4",3)
    reverse=array("reverse.u8","u1",3)
    ports=array("ports.u8","u1",3)
    rows=array("rows.u8","u1",48)
    electric=array("electric.i8","i1",8)
    insist(summary["electric_sha256"]==inputs["electric.i8"],"Electric instrument digest changed")
    tx=np.empty(n,dtype=np.int32)
    x=np.empty(n,dtype=np.int32)
    y=np.empty(n,dtype=np.int32)
    for lo in range(0,n,BLOCK):
        hi=min(lo+BLOCK,n)
        x[lo:hi],y[lo:hi]=centroid(keys[lo:hi])
        tx[lo:hi]=(x[lo:hi]//WIDTH)*2048+y[lo:hi]//WIDTH
    ordering=np.argsort(tx,kind="stable")
    tile_ids,start=np.unique(tx[ordering],return_index=True)
    output.mkdir(parents=True,exist_ok=True)
    path=output/"tiles.bin"
    tiles={}
    counts=Counter()
    with path.open("wb") as pack:
        for tile,lo,hi in zip(tile_ids,start,np.r_[start[1:],n],strict=True):
            owners=ordering[lo:hi]
            ox,oy=x[owners],y[owners]
            ordinals=((oy%WIDTH//3)*SIDE+(ox%WIDTH//3))*2+(ox%3-1)
            insist(np.unique(ordinals).size==len(owners),"Duplicate triangle in a screen tile")
            active=core[owners]
            material=rows[owners]
            sharp=electric[owners]
            ranks=material[:,8:14].copy().view("<u2").reshape(-1,3)
            insist((ranks<255)|(ranks==65535),"Unencodable native rank")
            planes=np.zeros((PLANES,CELLS),dtype=np.uint8)
            planes[0,ordinals]=128+64*active+material[:,7]
            planes[1,ordinals]=material[:,0]+4*material[:,1]
            planes[3:6,ordinals]=np.where(ranks==65535,255,ranks).T
            planes[6:9,ordinals]=material[:,4:7].T
            planes[9:17,ordinals]=sharp.view("u1").T
            planes[17:20,ordinals]=ports[owners].T
            planes[20:24,ordinals]=owners.astype("<u4").view("u1").reshape(-1,4).T
            charges=np.where(sharp[:,:3]==-128,0,sharp[:,:3]).sum(axis=1)
            insist(charges==sharp[:,6].astype(int)-sharp[:,5],"Primary charge budget failed")
            dirs=np.zeros(len(owners),dtype=np.uint8)
            orient=np.where(ox%3==1,1,-1)
            for slot in range(3):
                peers=graph[owners,slot]
                present=peers<n
                peer=peers[present]
                back=reverse[owners[present],slot]
                insist((active==0)|present,"Reporting station has a missing peer")
                insist(back<3,"Invalid reverse slot")
                insist(graph[peer,back]==owners[present],"Peer address mismatch")
                insist(reverse[peer,back]==slot,"Reverse slot mismatch")
                left,right=sharp[present,slot],electric[peer,back]
                insist((left==-128)&(right==-128)|(left.astype(int)==-right.astype(int)),"Nonreciprocal sharp reading")
                dx=(x[peer]-ox[present])*orient[present]
                dy=(y[peer]-oy[present])*orient[present]
                insist(((dx==1)&(dy==1))|((dx==-2)&(dy==1))|((dx==1)&(dy==-2)),"Invalid triangle displacement")
                direction=np.full(len(owners),3,dtype=np.uint8)
                direction[present]=np.where(dx==-2,1,np.where(dy==-2,2,0))
                dirs|=direction<<(2*slot)
                mutual=((material[present,7]>>slot)&(rows[peer,7]>>back)&1).astype(bool)
                counts.update(internal_directed_ports=len(peer),exterior_directed_ports=int((~present).sum()),
                              mutual_directed_ports=int(mutual.sum()),
                              core_core_directed_ports=int((active[present]&core[peer]).sum()))
                insist(mutual==((ranks[present,slot]>0)&(ranks[present,slot]<65535)),"Service/enrollment mismatch")
            planes[2,ordinals]=dirs
            raw=planes.tobytes();zipped=gzip.compress(raw,compresslevel=3,mtime=0)
            ax,ay=divmod(int(tile),2048)
            tiles[f"{ax},{ay}"]=[path.name,len(owners),len(zipped),sha256(zipped).hexdigest(),
                                  sha256(raw).hexdigest(),pack.tell()]
            pack.write(zipped)
            counts.update(archived_stations=len(owners),reporting_stations=int(active.sum()),
                          halo_stations=int(len(owners)-active.sum()),populated_tiles=1)
    insist(counts["archived_stations"]==n and counts["reporting_stations"]==manifest["reporting_owners"],
           "Tile catalogue omits enrolled addresses")
    with path.open("rb") as f:
        digest=file_digest(f,"sha256").hexdigest()
    board={"depth":DEPTH,"denominator":3<<DEPTH,"summary":counts,"exterior_offsets":{},"tiles":tiles,"input_sha256":inputs,
           "bounds":{"min_x":int(x.min()),"max_x":int(x.max()),"min_y":int(y.min()),"max_y":int(y.max())}}
    index={"version":2,"run":run,"release":release,"tile_width":WIDTH,"cells_per_side":SIDE,"bytes_per_cell":PLANES,
           "key_offset_base":str(geometry["address_base"]),
           "encoding":"Nine screen, enrollment, rank and directed load-receipt planes. Eight signed electric planes in archive order. Three native gateway-to-material ports. Four little-endian storage index bytes.",
           "pack":{"name":path.name,"sha256":digest,"bytes":path.stat().st_size},"boards":{"l202":board}}
    (output/"manifest.json").write_text(json.dumps(index,separators=(",",":"))+"\n")
    print(json.dumps({"run":run,"release":release,"pack":index["pack"],"summary":counts}),flush=True)


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("manifest",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--run",default="level202-r7904")
    parser.add_argument("--release",default="20261203-electric-seams-v1")
    args=parser.parse_args()
    generate(args.source,args.output,args.run,args.release,json.loads(args.manifest.read_text()))
