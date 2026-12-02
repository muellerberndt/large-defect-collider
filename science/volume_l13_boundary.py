"""Complete the original bounded Level 13 cut assay using five identified material shards."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from volume_boundary import DATA,ROOT,require,entropy
from volume_journal_relays import l13_material
import networkx as nx


def acquire(rer,cache):
    aperture_raw=(DATA/"volume-apertures.json").read_bytes();coarse_raw=(DATA/"volume-boundary-native.json").read_bytes()
    aperture=json.loads(aperture_raw)["boards"]["l13"];coarse=json.loads(coarse_raw)["boards"]["l13"]["cuts"]
    origins={n["offset"]:n["report"] for n in aperture["stations"]}
    read,cert,mouths,rows=l13_material(rer,cache,[sorted(origins)])
    complete=[]
    for old in coarse:
        region=old["region"];cut=[];strict_local=[]
        initial=[];final=[]
        for i in region:
            peers,ports,stock=rows[i]
            require(stock[47]==1 and stock[0]==origins[i][2],"Central origin and local material register differ")
            initial.append(stock[0]);current=stock[0];schedule=[]
            for slot,j in enumerate(peers):
                other_peers,other_ports,other=rows[j];back=other_peers.index(i);word,peer=stock[4+slot],other[4+back]
                rank=stock[8+2*slot]+256*stock[9+2*slot];remote=other[8+2*back]+256*other[9+2*back]
                enrolled=bool(stock[7]&(1<<slot)),bool(other[7]&(1<<back))
                require(rank==remote and all(enrolled)==(rank>0)==(word>>4!=3) and
                        (word>>4,word&3,word>>2&3)==(peer>>4,peer>>2&3,peer&3),"Unmatched local material records")
                require(ports[slot]==other_ports[3+back] and ports[3+slot]==other_ports[back],"Boundary mouths disagree")
                if rank:schedule.append((rank,word,j))
                if j not in region:
                    cut.append({"inner":i,"outer":j,"slots":[slot,back],"material_ports":[ports[slot],other_ports[back]],
                                "local_receipts":{"inner":word,"outer":peer,"rank":rank if rank else None,"enrolled":list(enrolled)}})
            for rank,word,peer in sorted(schedule):
                require(word&3==current,"Local word is discontinuous")
                if word>>4==1:current=1;strict_local.append([i,peer,rank,word])
            require(current==stock[1],"Settled material stock differs");final.append(current)
        cut.sort(key=lambda e:(e["inner"],e["outer"]))
        require({(e["inner"],e["outer"],*e["slots"]) for e in cut}=={(e["inner"],e["outer"],*e["slots"]) for e in old["cut"]},
                "Full material assay uses another geometric boundary")
        by_pair={(e["inner"],e["outer"]):e["local_receipts"] for e in cut}
        require(all(e["local_receipts"] is None or by_pair[e["inner"],e["outer"]]==e["local_receipts"] for e in old["cut"]),
                "A newly read shard conflicts with an earlier local material receipt")
        strict=[e for e in cut if e["local_receipts"]["inner"]>>4==1]
        outward=sum((e["local_receipts"]["inner"]&3)-1 for e in strict)
        require(sum(final)-sum(initial)==-outward,"Crossing and regional stock readings disagree")
        frequencies=lambda word:[word.count(i) for i in range(3)]
        complete.append({**old,"settled_word":final,"cut":cut,"fully_read_cut_links":len(cut),
                         "previous_local_shard_cut_links":old["fully_read_cut_links"],
                         "mutually_enrolled_read":sum(all(e["local_receipts"]["enrolled"]) for e in cut),
                         "strict_read":len(strict),"strict_incident_local_reads":strict_local,
                         "balance":{"outward_stock_units":outward,"observed_regional_change":sum(final)-sum(initial)},
                         "origin_sampling_initial_entropy_bits":entropy(frequencies(initial)),
                         "origin_sampling_settled_entropy_bits":entropy(frequencies(final))})
    frames_raw=(DATA/"compact-exchange-audit.json").read_bytes()
    frames={tuple(f["mouths_by_slot"]) for f in json.loads(frames_raw)["frames"]}
    enrolled=nx.Graph()
    for i,(peers,_,stock) in rows.items():
        enrolled.add_node(i)
        for slot,j in enumerate(peers):
            if j<=i or j not in rows:continue
            back=rows[j][0].index(i);other=rows[j][2]
            if not (stock[7]&(1<<slot) and other[7]&(1<<back)):continue
            read(i,j);enrolled.add_edge(i,j)
    permitted=enrolled.subgraph(i for i in rows if tuple(mouths[str(i)]) in frames)
    original=list(nx.all_shortest_paths(enrolled,10,0));alternate=sorted(nx.all_shortest_paths(permitted,10,0))
    require(len(original)==3 and all(len(p)==9 and 67108867 in p for p in original),"Shortest relay result differs")
    require(len(alternate)==2 and all(len(p)==11 for p in alternate),"Six-frame relay result differs")
    station=67108867;peers,ports,stock=rows[station]
    return {"schema":1,"aperture_sha256":sha256(aperture_raw).hexdigest(),"earlier_cut_sha256":sha256(coarse_raw).hexdigest(),
            "center":0,"all_station_rows":len(rows),"slot_to_material_ports":mouths,"source":cert,"cuts":complete,
            "relay_geometry":{"reference_frames_sha256":sha256(frames_raw).hexdigest(),"candidate_offset":10,
                "certified_enrolled_interior_edges":enrolled.number_of_edges(),"six_frame_stations":len(permitted),
                "all_shortest_paths":sorted(original),"six_frame_shortest_paths":[{"offsets":path,
                   "gateways":[read(a,b) for a,b in zip(path,path[1:])]} for path in alternate],
                "exceptional_shortest_station":{"offset":station,"peers":peers,"outgoing_mouths":ports[:3],
                   "remote_mouths":ports[3:],"local_words":stock[4:7],"nomination_mask":stock[7],
                   "ranks":[stock[8+i*2]+256*stock[9+i*2] for i in range(3)]}}}


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--rer",type=Path,default=ROOT.parent/"reverse-engineering-reality")
    p.add_argument("--cache",type=Path,required=True);p.add_argument("--verify",action="store_true");a=p.parse_args()
    release=acquire(a.rer,a.cache);raw=(json.dumps(release,separators=(",",":"),allow_nan=False)+"\n").encode()
    path=DATA/"volume-boundary-l13-complete.json"
    if a.verify:require(path.read_bytes()==raw,"Cross-shard material cut differs")
    else:path.write_bytes(raw)
    print(json.dumps({"sha256":sha256(raw).hexdigest(),"summary":[[c["hops"],len(c["region"]),len(c["cut"]),
          c["mutually_enrolled_read"],c["strict_read"],c["balance"]["outward_stock_units"]] for c in release["cuts"]]}))
