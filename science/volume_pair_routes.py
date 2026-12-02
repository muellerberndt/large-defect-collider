"""Authenticate the native enrolled gateways on the paired-source aperture routes."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import networkx as nx
from volume_boundary import ROOT,DATA,require,source_board
from volume_journal_relays import l13_material


def mounted_rows(board):
    script="""import { readFile } from 'node:fs/promises';
import { mount,orientationTrial } from './docs/LSS/campaign-volume-engine.js';
import {loadMaterialPortChart} from './docs/LSS/material-ports.js';
const name=process.argv[1],input=JSON.parse(await readFile('./docs/LSS/data/volume-apertures.json'));
const m=mount(name,input.boards[name]),ids=[...m.sensors,m.quadrupole].map(s=>[s.id,m.nodes[s.station].offset]);
let ports={};
if(name==='l202'){const lookup=await loadMaterialPortChart(name,{load:async url=>new Response(await readFile(new URL(url)))});
 ports=Object.fromEntries(m.nodes.map(s=>[s.offset,lookup(s.offset)]));}
const wasm=(await WebAssembly.instantiate(await readFile('./docs/LSS/engine/aperture-pointer.wasm'))).instance.exports;
const lamps=orientationTrial(m,0,wasm).refs.map(i=>m.nodes[i].offset);
console.log(JSON.stringify({ids,ports,lamps}));"""
    return json.loads(subprocess.check_output(["node","--input-type=module","-e",script,board],cwd=ROOT))

def run(rer,cache):
    raw=(DATA/"volume-apertures.json").read_bytes();targets=(DATA/"volume-marker-native.json").read_bytes()
    out={}
    for name,aperture in json.loads(raw)["boards"].items():
        stations={n["offset"]:i for i,n in enumerate(aperture["stations"])};graph=nx.Graph();graph.add_nodes_from(stations)
        native=mounted_rows(name);ids=dict(native["ids"]);head=json.loads(targets)["boards"][name]["route"]
        center=head["center"];launch=[head["slits"][0],head["source"]]
        if name=="l13":
            edge,source,mouths,rows=l13_material(rer,cache,[list(stations)])
            for i,(peers,_,stock) in rows.items():
                for slot,j in enumerate(peers):
                    if j not in rows or j<=i:continue
                    back=rows[j][0].index(i);other=rows[j][2]
                    if stock[7]&(1<<slot) and other[7]&(1<<back):edge(i,j);graph.add_edge(i,j)
        else:
            source,rows=source_board(name,aperture);mouths=native["ports"]
            def edge(a,b):
                u=next(g for g in rows[a]["neighbors"] if g["offset"]==b);v=rows[b]["neighbors"][u["reverse_slot"]]
                i,j=u["slot"],v["slot"];x,y=u["service_receipt"],v["service_receipt"]
                require(u["enrolled"] and v["enrolled"] and u["verified"] and v["verified"] and v["offset"]==a and
                        u["service_rank"]==v["service_rank"] and u["service_rank"] and
                        (x>>4,x&3,x>>2&3)==(y>>4,y>>2&3,y&3),"Inconsistent enrolled native measurement")
                return {"from":a,"to":b,"slots":[i,j],"material_ports":[mouths[str(a)][i],mouths[str(b)][j]],
                        "native_rank":u["service_rank"],"material_words":[x,y]}
            for i in stations:
                for g in rows[i]["neighbors"]:
                    j=g["offset"]
                    if j in stations and j>i and g["enrolled"] and g["peer_enrolled"]:edge(i,j);graph.add_edge(i,j)
        booking={};registered={}
        for sensor,loc in ids.items():
            traces=[]
            for a,b in [(launch[0],loc),(launch[1],loc),(loc,center),*([(lamp,loc) for lamp in native["lamps"]] if sensor.startswith("A") else [])]:
                require(nx.has_path(graph,a,b),f"Unreachable detector {name} {sensor} {a} {b}")
                route=min(nx.all_shortest_paths(graph,a,b));traces.append([stations[i] for i in route])
                for u,v in zip(route,route[1:]):
                    low,high=min(u,v),max(u,v)
                    registered[str(low)+"-"+str(high)]=edge(low,high)
            booking[sensor]={"station":loc,"source_routes":traces[:2],"center_route":traces[2],"reference_lamp_routes":traces[3:]}
        out[name]={"launch":launch,"center":center,"enrolled_interior":graph.number_of_edges(),"reference_lamps":native["lamps"],
                   "gateways":sorted(registered.values(),key=lambda e:(e["from"],e["to"])),"bookings":booking,
                   "source":source if name=="l13" else {"material_rows_sha256":source["native_material_and_gateway_rows_sha256"]}}
    return {"format":1,"aperture_sha256":sha256(raw).hexdigest(),"target_sha256":sha256(targets).hexdigest(),"boards":out}

if __name__=="__main__":
    p=ArgumentParser(description=__doc__);p.add_argument("--cache",type=Path,required=True);p.add_argument("--rer",type=Path,default=ROOT.parent/"reverse-engineering-reality");p.add_argument("--verify",action="store_true");a=p.parse_args()
    result=run(a.rer,a.cache);raw=(json.dumps(result,separators=(",",":"))+"\n").encode();path=DATA/"volume-pair-routes.json"
    if a.verify:require(path.read_bytes()==raw,"The authenticated route inventory changed")
    else:path.write_bytes(raw)
    print({k:(b["enrolled_interior"],len(b["gateways"])) for k,b in result["boards"].items()})
