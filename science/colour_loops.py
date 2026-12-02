"""Survey longer material routes on exactly the same six archived observers."""
import hashlib
import json
from pathlib import Path
import sys
from exchange_rings import chart

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"docs/LSS/data"
sys.path.insert(0,str(ROOT.parent/"reverse-engineering-reality"))
from model.executable_model.carrier import CELL_SEAMS

def paths(start,target,size,neighbors):
    def walk(path):
        if len(path)==size:
            if path[-1]==target:
                yield path
            return
        for v in neighbors[path[-1]]:
            if v not in path and (v!=target or len(path)==size-1):
                yield from walk(path+[v])
    return walk([start])

def build():
    raw=(DATA/"exchange-rings.json").read_bytes()
    existing=json.loads(raw)["rings"]
    ports=json.loads((DATA/"material-ports.json").read_bytes())
    neighbors={n:sorted(b if a==n else a for a,b in CELL_SEAMS if n in (a,b)) for n in range(12)}
    routes=[]
    for ring in existing:
        for size in [3,4,5]:
            sites=[]
            for i in range(6):
                entry,mid,exit_port=ring["sites"][3*i:3*i+3]
                path=next(paths(entry["port"],exit_port["port"],size,neighbors))
                if size==3: assert path==[entry["port"],mid["port"],exit_port["port"]]
                mouth=chart(ports,ring["board"],entry["station"])
                sites.extend({"station":entry["station"],"port":p,"slot":mouth.index(p) if p in mouth else None} for p in path)
            assert len({(s["station"],s["port"]) for s in sites})==6*size
            routes.append({"fixture":ring["id"],"length":len(sites),"board":ring["board"],"sites":sites})
    return {"schema":1,"source_sha256":hashlib.sha256(raw).hexdigest(),"routes":routes}

if __name__=="__main__":
    val=build();raw=(json.dumps(val,separators=(",",":"))+"\n").encode()
    path=DATA/"colour-routes.json"
    if "--verify" in sys.argv: assert path.read_bytes()==raw
    else: path.write_bytes(raw)
    print("18 material surveys. Six identical station sets, each with 18, 24 and 30 port circuits.")
