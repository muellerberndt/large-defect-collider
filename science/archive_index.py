"""Publish one queryable row per archived forming source, including every supplemental station alias."""
import argparse
import gzip
import json
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

import numpy as np

from archive_campaign import DEFAULT_DATA, ROOT, Release, Wiring, file_hash, read_traces, require
from repair_history_trials import RESULT_FIELDS, seed_rows, write_graph
from enclosing_currents import FIELDS as MOTION
from fixed_apertures import FIELDS as APERTURE


SIZE=16384
COLUMNS=[
    ("source_delta","<u4"),("partner_relative","<i4"),("record_anchor_relative","<i4"),
    ("shape_class","u1"),("record_flags","u1"),("formation_rank","u1"),("birth_sign","i1"),
    ("native_bond_half_gaps","i1"),("later_quiet_source","i1"),("later_quiet_partner","i1"),
    ("disposition","u1"),("site_delta","i1"),("bond_delta","i1"),("changed_appointments","u1"),
    ("removed_strict","u1"),("added_strict","u1"),("changed_homes","u1"),
    ("positive_hops","u1"),("negative_hops","u1"),("one_rim_hops","u1"),("two_rim_hops","u1"),
    ("fixed_flags","u1"),("cross_r1","u1"),("cross_r2","u1"),("cross_r3","u1"),
    ("changed_r2_reporters","u1"),("changed_r3_reporters","u1"),("changed_final_inside_r2","u1")]
FIXED={"complete":1,"identical_remote":2,"hidden_motion":4,"hidden_work":8,"quiet_distinguishes":16,
       "recoil_reference":32,"known_halo":64,"censored":128}


def encoded(array,spec):
    limits=np.iinfo(np.dtype(spec))
    require(array.min()>=limits.min and array.max()<=limits.max,"Column exceeds its declared lossless storage")
    return np.asarray(array,dtype=spec)


def run(program,chart,seeds,out,fields,count):
    subprocess.run([str(program),str(chart),str(seeds),str(out)],check=True)
    return np.fromfile(out,dtype="<i4").reshape(count,fields)


def compile_engines(folder):
    result={}
    for name in ("repair-history","enclosing-currents","fixed-aperture"):
        output=folder/name
        subprocess.run(["rustc","--edition=2021","-O",str(ROOT/"tools"/(name+".rs")),"-o",str(output)],check=True)
        result[name]=output
    return result


def persist(path,raw,verify):
    if verify:require(path.read_bytes()==raw,f"Regenerated index differs at {path.name}")
    else:path.write_bytes(raw)


def by_board(board,release,replay,geometry,programs,facts,fixtures,dest,folder,verify):
    base,extras=read_traces(release,board,replay)
    _,which=np.unique(extras["source_offset"],return_index=True)
    trace=np.concatenate((base,extras[which]))
    n=len(trace)
    wire=Wiring(release,board,geometry);chart=folder/"chart";seedfile=folder/"seeds"
    write_graph(wire,chart);seeds=seed_rows(wire,trace);seeds.tofile(seedfile)
    print(f"{board}: joining the digests of {n:,} preparations and three complete experiment families",flush=True)
    single=run(programs["repair-history"],chart,seedfile,folder/"singles",len(RESULT_FIELDS),n)
    motion=run(programs["enclosing-currents"],chart,seedfile,folder/"motion",len(MOTION),n)
    fixed=run(programs["fixed-aperture"],chart,seedfile,folder/"fixed",4+3*len(APERTURE),n)
    for name,table,key in (("repair-interventions",single,"all_seed_result_sha256"),
                           ("enclosing-currents",motion,"all_seed_and_rim_results_sha256"),
                           ("fixed-apertures",fixed,"all_preparation_results_sha256")):
        require(file_hash(seeds.tobytes()+table.tobytes())==facts[name]["boards"][board][key],f"Entire {name} index disagrees with the published campaign")
    source=trace["source_offset"];partner=trace["partner_offset"];cls=trace["class_id"]
    assert len(np.unique(source))==n
    aliases=np.zeros(n,dtype=int)
    extra_pos={int(p):len(base)+i for i,p in enumerate(source[len(base):])}
    for row in extras:
        i=extra_pos[int(row["source_offset"])]
        alias=int(row["record_id"]);flag=4 if alias==source[i] else 8
        require(alias in (source[i],partner[i]) and (aliases[i]&flag)==0,"Duplicate or unmatched reporting station alias")
        aliases[i]|=flag
    has_recoil=np.zeros(n,dtype=bool);reference_probes=[]
    for f in fixtures["cases"]:
        if f["board"]!=board:continue
        idx=np.flatnonzero((source==f["formation"]["source_offset"])&(partner==f["formation"]["partner_offset"])&(trace["record_id"]==f["id"]))
        require(len(idx)==1 and f["recoil_mass"] is None,"Recoil fixture has no exact archived source or supplied a different native reading")
        has_recoil[idx[0]]=True
        reference_probes.append({"source":int(source[idx[0]]),"record":int(trace["record_id"][idx[0]]),"archived_rest_energy":None})
    sf=fixed[:,4:].reshape(n,3,len(APERTURE))
    good=(single[:,9]==0)&(motion[:,0]==0)&(fixed[:,0]==0)
    complete=good & np.all(sf[:,:,0]==1,axis=1) & np.all(sf[:,:,10]==1,axis=1)
    hidden=(sf[:,1,13]==0)&(sf[:,2,13]==0)&(sf[:,1,16]==0)&(sf[:,2,16]==0)&complete
    site=single[:,2]-single[:,1];bond=single[:,8]
    require((site==fixed[:,2])&(bond==fixed[:,3]),"Joined fixed-aperture work differs from causal repair work")
    flags=(complete.astype(int)*FIXED["complete"]+hidden*FIXED["identical_remote"]+
           (hidden&(sf[:,1,6]>0))*FIXED["hidden_motion"]+(hidden&((site!=0)|(bond!=0)))*FIXED["hidden_work"]+
           (complete&~hidden&(sf[:,1,4]==0)&(sf[:,2,4]==0))*FIXED["quiet_distinguishes"]+
           has_recoil*FIXED["recoil_reference"]+(single[:,10]!=0)*FIXED["known_halo"]+(~good)*FIXED["censored"])
    columns={"source_delta":source,"partner_relative":partner-source,
             "record_anchor_relative":np.where(cls>0,trace["record_id"]//3,trace["record_id"])-source,
             "shape_class":cls,"record_flags":aliases+np.where(cls>0,trace["record_id"]%3,0),
             "formation_rank":trace["formation_rank"],"birth_sign":trace["seam_sign"],
             "native_bond_half_gaps":np.maximum(-1,trace["bond_work_half_gaps"]),
             "later_quiet_source":np.maximum(-1,trace["first_later_quiet_contacts"]),
             "later_quiet_partner":np.maximum(-1,trace["second_later_quiet_contacts"]),
             "disposition":trace["disposition"],"site_delta":site,"bond_delta":bond,
             "changed_appointments":single[:,0],"removed_strict":single[:,1],"added_strict":single[:,2],"changed_homes":single[:,4],
             "positive_hops":motion[:,4],"negative_hops":motion[:,5],"one_rim_hops":motion[:,12],"two_rim_hops":motion[:,13],
             "fixed_flags":flags,"cross_r1":sf[:,0,7],"cross_r2":sf[:,1,7],"cross_r3":sf[:,2,7],
             "changed_r2_reporters":sf[:,1,14],"changed_r3_reporters":sf[:,2,14],"changed_final_inside_r2":sf[:,1,15]}
    order=np.argsort(source)
    blocks=[]
    for part,first in enumerate(range(0,n,SIZE)):
        select=order[first:first+SIZE]
        pieces=[b"LDCIDX01",struct.pack("<I",len(select))]
        for name,spec in COLUMNS:
            v=columns[name][select]
            if name=="source_delta":v=np.diff(v,prepend=0)
            pieces.append(encoded(v,spec).tobytes())
        raw=b"".join(pieces);compressed=gzip.compress(raw,compresslevel=9,mtime=0)
        path=f"{board}-{part:03}.bin.gz";persist(dest/path,compressed,verify)
        blocks.append({"file":path,"rows":len(select),"source_min":int(source[select[0]]),"source_max":int(source[select[-1]]),
                       "compressed_bytes":len(compressed),"expanded_bytes":len(raw),
                       "compressed_sha256":file_hash(compressed),"expanded_sha256":file_hash(raw)})
    def count(mask):return int(np.count_nonzero(mask))
    classes={}
    for label,pop in (("complete",cls!=0),("supplemental",cls==0)):
        stats={"sources":count(pop),"moved":count(pop&((motion[:,4]+motion[:,5])>0)),"two_rim_motion":count(pop&(motion[:,13]>0)),
               "hidden_motion":count(pop&hidden&(sf[:,1,6]>0)),"hidden_work":count(pop&hidden&((site!=0)|(bond!=0))),
               "hidden_remote":count(pop&hidden),"changed_site_work":count(pop&(site!=0)),
               "no_work_crossing":count(pop&(sf[:,0,7]>0)&(site==0)&(bond==0)),
               "reference_recoil":count(pop&has_recoil),"recoil_mass_read":0}
        require(stats["two_rim_motion"]==facts["enclosing-currents"]["boards"][board][label]["histories_with_two_rim_motion"],
                "Two-rim source count differs from the independently published census")
        require(stats["hidden_motion"]==facts["fixed-apertures"]["boards"][board][label]["identical_remote_shells_with_interior_motion"],
                "Blind motion count differs from the independently published aperture census")
        require(stats["hidden_work"]==facts["fixed-apertures"]["boards"][board][label]["identical_remote_shells_with_changed_site_gain"],
                "Blind work count differs from the independently published aperture census")
        classes[label]=stats
    for f in (chart,seedfile,folder/"singles",folder/"motion",folder/"fixed"):f.unlink()
    print(f"{board}: {len(blocks)} shards, {sum(b['compressed_bytes'] for b in blocks):,} bytes.",flush=True)
    return {"rows":n,"shards":blocks,"complete_footprints":int(np.unique(trace["record_id"][cls>0]).size),
            "additional_station_rows":len(extras),"recoil_calibration_sources":reference_probes,"counts":classes}


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--data",type=Path,default=DEFAULT_DATA);ap.add_argument("--output",type=Path);ap.add_argument("--verify",action="store_true")
    args=ap.parse_args();dest=args.output or args.data/"archive-index"
    if not args.verify:dest.mkdir(parents=True,exist_ok=True)
    release=Release(args.data);replay=release.manifest("screen-replay/manifest.json");geometry=release.manifest("native-wiring/manifest.json")
    names=("repair-interventions","enclosing-currents","fixed-apertures")
    facts={k:release.manifest(k+".json") for k in names}
    fixtures=release.manifest("probe-fixtures.json")
    manifest={"schema":"oph.ldc.archive-outcome-index.v1","columns":COLUMNS,"fixed_flags":FIXED,"classes":replay["classes"],
              "dispositions":replay["dispositions"],"boards":{},
              "source_summaries_sha256":{k:release.files[k+".json"] for k in names},
              "recoil_fixture_sha256":release.files["probe-fixtures.json"]}
    with TemporaryDirectory(prefix="ldc-observer-index-") as tmp:
        folder=Path(tmp);engines=compile_engines(folder)
        for board in ("l13","l202"):manifest["boards"][board]=by_board(board,release,replay,geometry,engines,facts,fixtures,dest,folder,args.verify)
    raw=json.dumps(manifest,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n"
    persist(dest/"manifest.json",raw,args.verify)
    if dest.resolve()==(DEFAULT_DATA/"archive-index").resolve():
        pin=("export const archiveIndexSHA256 = '"+file_hash(raw)+"';\n").encode()
        persist(ROOT/"docs/LSS/archive-index-pin.js",pin,args.verify)
    print(f"{'Verified' if args.verify else 'Wrote'} {dest/'manifest.json'} · SHA-256 {file_hash(raw)}",flush=True)


if __name__=="__main__":main()
