"""Export finite readings accessible to the selected observer and independent chart tests."""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import gzip
from hashlib import sha256
from itertools import combinations
import json
from math import acos, pi, sqrt
from pathlib import Path
import struct
from urllib.request import urlopen
import zlib

import numpy as np

HERE=Path(__file__).resolve().parent
CDN="https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261201-versioned-v3/observations/api/level13/"
BANDS_HASH="ea5e2d78027cc78d587916e78ef35c633b6a2101c42b788442defe006aa42db3"


def require(ok, text):
    if not np.all(ok):
        raise ValueError(text)


def fetch(cache,name,digest):
    p=cache/name
    if not p.exists():
        cache.mkdir(parents=True,exist_ok=True)
        data=urlopen(CDN+name,timeout=40).read()
        require(sha256(data).hexdigest()==digest,"Input digest differs for "+name)
        p.write_bytes(data)
    data=p.read_bytes()
    require(sha256(data).hexdigest()==digest,"Input digest differs for "+name)
    return data


def shells(version, histogram):
    h=np.asarray(histogram).reshape(4,3)
    return {"version":int(version),"count":int(h.sum()),"loads":h.sum(axis=0).tolist(),
            "slots":h.sum(axis=1).tolist(),"by_slot_load":h.tolist()}


def board_info(report):
    address=int(report["observer_native_address"])
    base=int(report["key_offset_base"])
    return {"observer_address":str(address),"observer_offset":address-base,"address_base":str(base),
            "complete_through_version":report["last_exact_version"],"closure_certified":report["closure_certified"],
            "seal_version":report.get("seal_version"),"suppliers":report["supplier_offsets_by_native_slot"],
            "totals":{"origins":report["origin_count"],"load_counts":report["load_counts"],
                      "slot_counts":report["ingress_counts_slots_0_1_2_self"]},"journal_sha256":report["journal_file_sha256"],
            "first_halo_version":report.get("first_halo_version")}


def origin_record(offset,version,packed,board):
    slot,load=divmod(int(packed),4)
    require(slot<4 and load<3 and (slot==3)==(version==0),"Invalid initial tag or ingress")
    return {"station_offset":int(offset),"station_address":str(int(board["address_base"])+int(offset)),
            "first_version":int(version),"ingress_slot":slot,"initial_load":load,
            "supplier_offset":board["suppliers"][slot] if slot!=3 else None,
            "supplier_version":int(version)-1 if version else None}


def group_histograms(counts,width):
    return [{"first_version":first,"last_version":min(first+width,len(counts))-1,
             "count":int(sum(counts[first:first+width]))} for first in range(0,len(counts),width)]


def large13(report, witness, cache):
    board=board_info(report)
    manifest=json.loads(fetch(cache,"bands.json",BANDS_HASH)); sources=manifest["files"]
    require(manifest["source_sha256"]==board["journal_sha256"],"Level 13 shell index has another source")
    require(manifest["origin_count"]==board["totals"]["origins"],"Incorrect index count")
    def band_meta(name):
        return json.loads(fetch(cache,name,sources[name]["sha256"]))
    names=sorted(k for k in sources if k.endswith(".json"))
    with ThreadPoolExecutor(max_workers=8) as workers:
        bands=list(workers.map(band_meta,names))
    counts=[]
    for band in bands:
        require(band["first"]==len(counts),"Level 13 shell index gap")
        counts.extend(band["counts"])
    require(len(counts)==board["complete_through_version"]+1 and sum(counts)==board["totals"]["origins"],"Bad spherical census")
    require(max(counts)==report["origins_per_update"]["peak_count"],"Peak shell disagrees with deposit")
    named={v["origin"]:role for role,v in witness["recorded_origins_by_role"].items()}
    versions=set(range(33))|{64,128,255,2000,2001,2002,49149,49150,49151}
    selected=[]; by_tag={}; first_records=[]
    for band_id in sorted({i//256 for i in versions}):
        stem=f"band-{band_id:05}"; meta=bands[band_id]
        index=fetch(cache,stem+".idx",sources[stem+".idx"]["sha256"])
        payload=fetch(cache,stem+".bin",sources[stem+".bin"]["sha256"])
        for version in sorted(i for i in versions if i//256==band_id):
            lo,hi=meta["offsets"][version%256:version%256+2]
            seen=np.zeros(12,dtype=np.int64); found=0
            for position,size,n in struct.iter_unpack("<QII",index[16*lo:16*hi]):
                block=zlib.decompress(payload[position:position+size])
                require(len(block)==5*n,"Incomplete Level 13 shell block")
                offsets=np.cumsum(np.frombuffer(block,dtype="<u4",count=n),dtype=np.int64)
                packed=np.frombuffer(block,dtype=np.uint8,offset=4*n)
                require(((packed%4)<3)&((packed//4)<4)&((packed//4==3)==(version==0)), "Invalid tag code")
                seen+=np.bincount(packed//4*3+packed%4,minlength=12)
                found+=n
                if version<=3:
                    first_records.extend(origin_record(k,version,val,board) for k,val in zip(offsets,packed))
                if version in (2000,2001,2002):
                    for offset,role in named.items():
                        hit=np.flatnonzero(offsets==offset)
                        if len(hit):
                            old=witness["recorded_origins_by_role"][role]
                            item=origin_record(offset,version,packed[hit[0]],board)
                            require(item["initial_load"]==old["sharp_initial_load"] and item["ingress_slot"]==old["native_receiving_slot"] and version==old["first_receiving_version"], "Named Level 13 witness differs")
                            by_tag[role]={**item,"role":role,"component_id":1719147,"field_position":None,"status":"recorded"}
            require(found==counts[version],"Level 13 shell size differs from range-index count")
            selected.append(shells(version,seen))
    require(set(by_tag)==set(named.values()),"Missing named Level 13 origin")
    board.update(shells=selected,shell_bins=group_histograms(counts,256),tags=list(by_tag.values()),
        first_records=first_records,origin_shell_width=256,scope="Native zero on the full Level 13 sphere. Complete selected journal through the seal. The selected shell details retain all incoming sharp reports in those versions. Bins count all 49,152 productive and initial versions.",
        central_readout={"own_release_status":report["clock_readout"]["selected_owner_native_terminal"]["status"],
                         "paired_commit_clock_samples":report["clock_readout"]["v3_updates_with_paired_clock_sample"]})
    return board


def large202(report,path,tags):
    board=board_info(report)
    require(sha256(path.read_bytes()).hexdigest()==board["journal_sha256"],"Level 202 journal checksum differs")
    with np.load(path) as data:
        offsets=np.cumsum(data["offset_delta"],dtype=np.int64)
        versions=np.cumsum(data["version_delta"],dtype=np.int32)
        packed=data["port_and_load"]
    require((np.diff(offsets)>0).all() and len(offsets)==board["totals"]["origins"],"Level 202 tag ordering or count differs")
    require((versions>=0)&(versions<=board["complete_through_version"]) & (packed%4<3) & (packed//4<4) & ((packed//4==3)==(versions==0)),"Invalid encoded Level 202 journal row")
    bins=np.bincount(12*versions+(packed//4)*3+packed%4,minlength=(board["complete_through_version"]+1)*12).reshape(-1,4,3)
    require(bins.sum(axis=(0,1)).tolist()==board["totals"]["load_counts"] and bins.sum(axis=(0,2)).tolist()==board["totals"]["slot_counts"],"Level 202 aggregate does not match native deposit")
    wanted=set(range(33))|{64,128,256,512,1024,1500,2000,2500,2999,3000}; items=[]
    for id,role,offset in tags:
        i=offsets.searchsorted(offset)
        if i<len(offsets) and offsets[i]==offset:
            item=origin_record(offset,versions[i],packed[i],board); wanted.add(item["first_version"])
            status="recorded"
        else:
            item={"station_offset":int(offset),"station_address":str(int(board["address_base"])+int(offset)),
                  "first_version":None,"ingress_slot":None,"initial_load":None,"supplier_offset":None,"supplier_version":None}
            status="absent_from_certified_prefix"
        items.append({**item,"role":role,"component_id":id,"field_position":None,"status":status})
    first=np.flatnonzero(versions<=3)
    board.update(shells=[shells(k,bins[k]) for k in sorted(wanted)],shell_bins=group_histograms(bins.sum(axis=(1,2)),32),
        tags=items,first_records=sorted([origin_record(offsets[i],versions[i],packed[i],board) for i in first],
                            key=lambda row:(row["first_version"],row["station_offset"])),
        origin_shell_width=32,scope="Selected central observer in the radius-3,000 Level 202 slice. A reachable halo station first occurs at version 3,001. No closure seal is observed.",
        central_readout={"own_release_status":"no booked hand or peer click in the verified selected material row",
                         "paired_commit_clock_samples":0})
    return board


def chart_witness(chart, order_blob):
    require(sha256(order_blob).hexdigest()==chart["source_order_uncompressed_sha256"],"Chart order digest differs")
    order=json.loads(order_blob)
    universe=[tuple(k) for k in order["events_owner_offset_and_version"]]
    lookup={key:i for i,key in enumerate(universe)}
    adjacency=defaultdict(list)
    for a,b in order["covers_earlier_later_indices"]: adjacency[a].append(b)
    def future(start):
        seen=set(); queue=[start]
        while queue:
            for nxt in adjacency[queue.pop()]:
                if nxt not in seen:seen.add(nxt);queue.append(nxt)
        return seen
    events=[]; mapped=[]; tag=chart["nonplanar_order_witness"]
    for (owner,k),flat in zip(chart["events_in_coordinate_order"],chart["flat_two_space_one_time_coordinates_t_x_y"],strict=True):
        mapped.append(lookup[(owner,k)])
        events.append({"owner_offset":owner,"version":k,"flat":[*flat,0],
                       "lifted":[*flat,tag["chosen_z_chart_units"] if owner==tag["owner_given_nonzero_z"] else 0]})
    futures={e:future(e) for e in mapped}; comparable=0
    for left,right in combinations(range(len(events)),2):
        forward=mapped[right] in futures[mapped[left]]; reverse=mapped[left] in futures[mapped[right]]
        comparable+=forward or reverse
        for label in ("flat","lifted"):
            dt,dx,dy,dz=[b-a for a,b in zip(events[left][label],events[right][label])]
            interval=dt*dt-dx*dx-dy*dy-dz*dz
            require(interval!=0 and ((interval>0 and dt>0)==forward) and ((interval>0 and dt<0)==reverse),"Chart violates the measured partial order")
    count=len(events)*(len(events)-1)//2
    require(comparable==81 and count-comparable==90,"Chart comparison counts differ")
    return {"events":events,"observer_offset":order["center_offset"],"target_offset":tag["owner_given_nonzero_z"],
            "coordinates":"[t,x,y,z] in auxiliary flat chart units with c=1; these coordinates are comparison witnesses.",
            "range_flat":75,"range_lifted":85,"ordered":comparable,"incomparable":count-comparable,"tip_version":4,
            "scope":"Same authenticated partial order on this closed 19-event interval. A fifth independently fixed landmark tests additional pairs."}


def produce(rer, cache, catalogue):
    v=rer/"model/candidate_laws/reciprocal_seam/v3"
    used={}
    def input(path):
        raw=path.read_bytes();used[str(path.relative_to(rer))]=sha256(raw).hexdigest();return raw
    def get(path):return json.loads(input(path))
    reports=get(v/"runs/level13-observer0.json"),get(v/"runs/level202-r3000/level202-central.json")
    l13=large13(reports[0],get(v/"observer_tests/matter/level13-observer0-weak-witness.json"),cache)
    catalog=json.loads((catalogue/"catalogue.json").read_text());import sqlite3
    tags=[]
    for key in (4293383343,4290841757,4791453123):
        part=next(s for s in catalog["parts"] if s["board"]=="l202" and s["first"]<=key<=s["last"])
        raw=gzip.decompress((catalogue/part["file"]).read_bytes())
        require(sha256(raw).hexdigest()==part["sha256"],"Footprint shard digest differs")
        used["LSS/data/catalogue/"+part["file"]]=part["sha256"]
        with sqlite3.connect(":memory:") as db:
            db.deserialize(raw)
            for a,b,c in db.execute("SELECT source_offset,partner_offset,receiver_offset FROM deliveries WHERE board='l202' AND component_id=?",(key,)):
                tags.extend((key,role,station) for role,station in (("source",a),("original_partner",b),("receiving_observer",c)))
    journal=v/"runs/level202-r3000/level202-central-journal.npz"
    l202=large202(reports[1],journal,tags);used[str(journal.relative_to(rer))]=reports[1]["journal_file_sha256"]
    doc=get(v/"observer_tests/causality/order-geometry.json")
    metric=chart_witness(doc,gzip.decompress(input(v/"observer_tests/causality/observer-past-order.json.gz")))
    fold=get(v/"spacetime/range-order.json")
    metric["heldout"]={"initial_range_75_matches":3028,"initial_range_85_matches":3055,"total":3055,
                       "range_75_after_four_unit_landmark_shift":fold["planar_75_with_fifth_shifted_to_x_minus_74"]["five_held_matches"]}
    verified=any(vv.get("planar_75_matches")==3028 and vv.get("raised_85_matches")==3055 for vv in fold["panels"].values())
    require(verified,"Held-out five-station comparison differs")
    f=get(v/"spacetime/field-identifiability.json")
    field={"source_offset":f["source_offset"],"booked_peer_offset":f["booked_peer_offset"],
          "central_offset":f["observer_0_offset"],"source_trials":f["source_preparation_trials"],
          "remote_probabilities":f["corrected_click_probabilities"],"worst_case_decoder_error":f["least_possible_worst_arm_absolute_probability_error"],
          "click_counts":f["matched_detector_control"]["corrected_click_counts"],"copies_per_arm":f["matched_detector_control"]["copies_per_arm"],
          "matched_central_journal":True,"scope":f["scope"]}
    require(f["unchanged_central_history"]["raw_origin_rows_sha256"]==reports[1]["raw_origin_rows_sha256"] and
            not f["central_clock_or_booked_peer_read_in_local_material_row"],"Mismatched central history across remote arms")
    modal=get(v/"spacetime/radial-acquisition.json")
    testrows=[]
    for end in modal["added_path_experiment"]["endpoint_results"]:
        cal=end["measured_gain_reference_first_three"];g=[sqrt(x/cal[0]) for x in cal]
        for t in end["tests"]:
            a,b=t["first_two_measured_amplitudes"];ratio=b/(g[1]*a)
            require(abs(10*acos(ratio/2)/pi-1-t["inferred_range_in_seam_units"])<2e-5 and
                    abs(g[2]*a*(ratio**2-1)-t["predicted_signed_third"])<2e-5,"Modal readout and inferred depth differ")
            testrows.append({k:t[k] for k in ("source","receiver","first_two_measured_amplitudes","inferred_range_in_seam_units","joint_99_range_interval","predicted_signed_third","held_signed_third","held_chain_hops")})
    waist=v.parent/"openwave/row_28/waist_test"
    echo=get(waist/"results.json")["level202_certified_window"]; held=get(waist/"heldout-geometry.json")
    require(echo["input_digest"]==reports[1]["journal_file_sha256"] and sum(x["pairs"] for x in echo["same_duration_challenges"].values())==23,"Echo panel scope differs")
    overlap=get(v/"spacetime/radial-lags.json")["recentered_shared_updates"]
    return {"schema":"ldc.observer-volume.v1","model":"Reciprocal Seam v3",
            "boards":{"l13":l13,"l202":l202},"metric_witness":metric,"field_witness":field,
            "modal_control":{"level":1,"observers":80,"sources":[5,67],"receivers":[7,64],"tests":testrows,
                             "model":modal["added_path_experiment"]["model"],"scope":modal["scope"]},
            "echo_control":{"observer_offset":l202["observer_offset"],"duration_units":"added calibrated transponder pulse exposures",
                "trials_per_quadrature":65536,"reflector_pairs":23,"pulse_shells":[{"duration":int(k),"reflectors":x["reflectors"],
                "pairs":x["pairs"],"held_reverse_misses":len(held["level202_by_direct_return_version"][k]["held_reverse_misses"]),
                "held_triangle_tests":held["level202_by_direct_return_version"][k]["held_triangle_count"],
                "held_flat_triangle_misses":len(held["level202_by_direct_return_version"][k]["held_flat_triangle_misses"])}
                for k,x in echo["same_duration_challenges"].items()]},
            "chart_overlap":{"shared_source_updates":overlap["count"],
                "matched_enrolled_origin_lag_shift":overlap["change_predicted_by_difference_of_initial_lags"],
                "shift_counts":overlap["earlier_or_later_version_at_second_receiver"]},
            "registered_sources":{**used,"level13_bands_manifest_sha256":BANDS_HASH},
            "domain":"Initial-sharp report identity, load, first journal version and receiving port are native. Angular locations for ingress slots and any weighting over compatible bulk positions require additional instrument premises. Charts and controlled range readouts use their stated event menus and preparations."}


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--rer",type=Path,required=True)
    p.add_argument("--cache",type=Path,required=True)
    p.add_argument("--output",type=Path,default=HERE.parent/"docs/LSS/data/observer-volume.json")
    p.add_argument("--verify",action="store_true");args=p.parse_args()
    result=produce(args.rer.resolve(),args.cache.resolve(),HERE.parent/"docs/LSS/data/catalogue")
    data=json.dumps(result,ensure_ascii=False,separators=(",",":"),allow_nan=False)+"\n"
    if args.verify:require(args.output.read_text()==data,"Observer volume deposit differs");print("Verified both tag registers and independent chart and field controls.")
    else:args.output.write_text(data)
