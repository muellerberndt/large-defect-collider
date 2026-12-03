"""Index the newly measured catalogue footprints and their named receivers for the LDC screen inspector."""
import argparse
from collections import Counter
from contextlib import contextmanager
import gzip
from hashlib import file_digest, sha256
from itertools import groupby
import json
from pathlib import Path
import shutil
import sqlite3
from tempfile import TemporaryDirectory

import numpy as np
from build import barycentric

WIDTH=384
FIELDS="""source_offset partner_offset receiver_offset formation_rank seam_sign left_face_id right_face_id left_curl
right_curl disposition incoming_byte active_axis corrected_active raw_active partner_axis corrected_partner raw_partner
source_star_sum receiver_star_sum star_comparison bond_work_half_gaps primary_flux_thirds partner_flux_thirds source_row partner_row""".split()
SQL="""
SELECT f.component_id,f.class_id,f.x,f.y,f.anchor_offset,
       s.first_offset,s.second_offset,t.receiver_offset,s.formation_rank,s.seam_sign,
       s.left_face_id,s.right_face_id,s.left_curl,s.right_curl,t.disposition,t.incoming_byte,
       d.active_axis,d.corrected_active,d.raw_active,d.partner_axis,d.corrected_partner,d.raw_partner,
       p.source_star_sum,p.receiver_star_sum,p.star_comparison,s.bond_work_half_gaps,
       s.first_primary_flux_thirds,s.second_primary_flux_thirds,s.first_row,s.second_row
FROM footprints AS f JOIN seams AS s USING(component_id)
JOIN seam_dispositions AS t ON t.component_id=s.component_id AND t.source_offset=s.first_offset
                           AND t.partner_offset=s.second_offset
LEFT JOIN deliveries AS d ON d.component_id=t.component_id AND d.source_offset=t.source_offset
                          AND d.partner_offset=t.partner_offset AND d.receiver_offset=t.receiver_offset
LEFT JOIN transport AS p ON p.component_id=d.component_id AND p.receiver_offset=d.receiver_offset
ORDER BY f.component_id,s.first_offset,s.second_offset
"""

def digest(path):
    with path.open("rb") as f: return file_digest(f,"sha256").hexdigest()

@contextmanager
def shard(folder,ref,work):
    raw=folder/ref["file"]
    if digest(raw)!=ref["compressed_sha256"]: raise ValueError("Compressed catalogue digest changed")
    path=work/"reading.sqlite"
    with gzip.open(raw,"rb") as src,path.open("wb") as out: shutil.copyfileobj(src,out)
    if digest(path)!=ref["sha256"]: raise ValueError("Catalogue shard digest changed")
    db=sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True)
    try: yield db
    finally: db.close()

def dumps(x):
    return json.dumps(x,separators=(",",":"),allow_nan=False)

def build(folder,out):
    source_path=folder/"catalogue.json"
    source=json.loads(source_path.read_bytes())
    if source["schema"]!="ldc.electric-defect-catalogue.v1": raise ValueError("Unknown catalogue")
    namespace=int(source["run"].split("-r")[-1])*10**10
    out.mkdir(parents=True,exist_ok=True)
    counts=Counter()
    span=0
    selected=None
    default_center=barycentric([1431127786],16)[0]
    with TemporaryDirectory(dir=out) as tmp:
        work=Path(tmp)
        grid=sqlite3.connect(work/"spatial.sqlite")
        grid.execute("PRAGMA journal_mode=OFF")
        grid.execute("PRAGMA synchronous=OFF")
        grid.execute("CREATE TABLE inventory(tile INTEGER, id INTEGER, entry TEXT)")
        for ref in source["parts"]:
            with shard(folder,ref,work) as db:
                entries=[]
                key_offsets=[]; origins=[]
                for key,group in groupby(db.execute(SQL), key=lambda r:r[0]):
                    rows=list(group); _,cls,x,y,anchor=rows[0][:5]
                    seams=[r[5:] for r in rows]
                    if any(len(s)!=len(FIELDS) or s[-4]!=-s[-3] for s in seams):
                        raise ValueError("Native signed seam or spatial field layout differs")
                    entries.append(((x//WIDTH)*2048+y//WIDTH,key,dumps([key,cls,x,y,None,seams,anchor])))
                    key_offsets.append((key-namespace)//3);origins.append((x,y))
                    for seam in seams:
                        for offset in seam[:3]:
                            if offset is not None: key_offsets.append(offset); origins.append((x,y))
                    counts["formations"]+=len(seams)
                    counts["footprints"]+=1
                    counts["third_deliveries"]+=sum(s[9]=="third_in_core" for s in seams)
                    if any(s[9]=="third_in_core" for s in seams):
                        dx,dy=int(x-default_center[0]),int(y-default_center[1])
                        choice=(max(abs(dx),abs(dy),abs(dx+dy)),key)
                        if selected is None or choice<selected: selected=choice
                if len(entries)!=ref["count"]: raise ValueError("Screen export omitted a joined footprint")
                if key_offsets:
                    delta=barycentric(key_offsets,16)[:,:2]-np.asarray(origins)
                    span=max(span,int(np.abs(delta).max()),int(np.abs(delta.sum(axis=1)).max()))
                grid.executemany("INSERT INTO inventory VALUES(?,?,?)",entries)
                grid.commit()
        with shard(folder,source["unmapped"],work) as db:
            for row in db.execute("SELECT station_offset,station_role,x,y,partner_offset,receiver_offset,formation_rank,"
                                  "primary_flux_thirds,disposition,row_index,partner_row,incoming_byte FROM unlinked_formed_halves"):
                key,role,x,y,partner,receiver,rank,flux,disposition,index,peer_row,byte=row
                values=dict(source_offset=key,partner_offset=partner,receiver_offset=receiver,formation_rank=rank,
                            primary_flux_thirds=flux,source_row=index,partner_row=peer_row,disposition=disposition,incoming_byte=byte)
                seam=[values.get(f) for f in FIELDS]
                grid.execute("INSERT INTO inventory VALUES(?,?,?)",((x//WIDTH)*2048+y//WIDTH,key,dumps([key,0,x,y,role,[seam],key])))
                counts["additional_stations"]+=1
        if (counts["formations"]!=source["meta"]["totals"]["seams"]
                or counts["footprints"]!=source["meta"]["totals"]["footprints"]
                or counts["third_deliveries"]!=source["meta"]["totals"]["deliveries"]):
            raise ValueError("Spatial catalogue and measured source have different coverage")
        grid.execute("CREATE INDEX bytile ON inventory(tile,id)")
        tiles={}
        with (out/"tiles.bin").open("wb") as pack:
            for tile,rows in groupby(grid.execute("SELECT tile,entry FROM inventory ORDER BY tile,id"),key=lambda r:r[0]):
                records=[r[1] for r in rows]
                raw=("["+",".join(records)+"]").encode()
                zipped=gzip.compress(raw,compresslevel=3,mtime=0)
                x,y=divmod(tile,2048)
                tiles[f"{x},{y}"]=["tiles.bin",len(records),len(zipped),sha256(zipped).hexdigest(),sha256(raw).hexdigest(),pack.tell()]
                pack.write(zipped)
        grid.close()
    board=source["meta"]["boards"][0]
    data={"version":2,"run":source["run"],"release":source["release"],"catalogue_sha256":digest(source_path),
          "tile_width":WIDTH,"seam_fields":FIELDS,"component_namespace":namespace,
          "default_footprint":selected[1] if selected else source["parts"][0]["first"],
          "classes":{k:v["shape"] for k,v in source["class_census"].items()},
          "boards":{"l202":{"address_base":board["address_base"],"denominator":3<<16,
                            "footprints":counts["footprints"],"formation_seams":counts["formations"],
                            "supplemental_stations":counts["additional_stations"],"max_anchor_station_distance":max(6,span),
                            "tiles":tiles}},"pack":{"name":"tiles.bin","sha256":digest(out/"tiles.bin"),"bytes":(out/"tiles.bin").stat().st_size}}
    (out/"manifest.json").write_text(dumps(data)+"\n")
    print(dumps({"source":data["catalogue_sha256"],"counts":counts,"pack":data["pack"]}),flush=True)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("catalogue",type=Path);p.add_argument("output",type=Path)
    args=p.parse_args();build(args.catalogue,args.output)
