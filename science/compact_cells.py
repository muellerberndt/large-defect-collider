"""Build complete echosahedral neighborhoods around the six already registered formation mouths."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess,hashlib,json,sys
import numpy as np
import sympy as sp
from exchange_rings import chart

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"docs/LSS/data"
sys.path.insert(0,str(ROOT.parent/"reverse-engineering-reality"))
from model.executable_model.carrier import CELL_SEAMS

def build():
    f=json.loads((DATA/"probe-fixtures.json").read_bytes())["cases"]
    chart_table=json.loads((DATA/"material-ports.json").read_bytes())
    closure=sp.eye(12)
    for a,b in CELL_SEAMS: closure[a,b]=closure[b,a]=1
    cases=[]
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/"patch.json"
        for item in f:
            subprocess.run(["node","tools/slice.mjs","--board",item["board"],"--footprint",str(item["id"]),
                "--radius","5","--output",str(path)],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
            patch=json.loads(path.read_bytes());assert patch["completed_radius"]==5
            cells=sorted(patch["nodes"],key=lambda x:(x["ring"],x["offset"]))
            ix={c["offset"]:i for i,c in enumerate(cells)}
            data=[];edges=[]
            for i,c in enumerate(cells):
                mouths=chart(chart_table,item["board"],c["offset"])
                data.append({**{k:c[k] for k in ["offset","world","tangent","ring"]},"mouths":mouths})
                for gate in c["neighbors"]:
                    j=ix.get(gate["offset"])
                    if j is None or i>=j:continue
                    other=cells[j]["neighbors"][gate["reverse_slot"]]
                    assert gate["verified"] and other["verified"] and other["offset"]==c["offset"] and other["reverse_slot"]==gate["slot"]
                    facing=chart(chart_table,item["board"],cells[j]["offset"])
                    edges.append([i,mouths[gate["slot"]],j,facing[gate["reverse_slot"]]])
            assert len(edges)==len(patch["edges"]) and cells[0]["offset"]==patch["center"]
            formation=patch["selected_formation"]
            contact=next(e for e in edges if e[0]==0 and cells[e[2]]["offset"]==formation["partner_offset"])
            gateway=contact[1];dest=contact[2]
            def prepare(i,gate):
                m=data[i]["mouths"];b=sp.Matrix.hstack(*closure.col_join(sp.eye(12)[m,:]).nullspace())
                P=b*(b.T*b).inv()*b.T
                target=next(p for p in range(12) if P[p,p]>0 and tuple(sorted((gate,p))) in CELL_SEAMS)
                u=sp.simplify(P[:,target]/sp.sqrt(P[target,target]))
                u2=next(s for p in range(12) if (s:=sp.simplify(P[:,p]-u*(u.T*P[:,p])[0]))!=sp.zeros(12,1))
                u2=sp.simplify(u2/sp.sqrt((u2.T*u2)[0]))
                assert u2[target]==0 and (u.T*u2)[0]==0 and P[target,target]==sp.Rational(1,3)
                return {"gateway":gate,"adjacent_sensitive_port":target,"modes":[list(map(float,u)),list(map(float,u2))],
                        "projector":np.array(P.tolist(),dtype=float).round(14).tolist()}
            cases.append({"id":item["id"],"board":item["board"],"cells":data,"gateways":edges,"geometry":patch["geometry"],
                          "formation":formation,"partner_cell":dest,"source":prepare(0,gateway),"partner":prepare(dest,contact[3]),
                          "archive_sha256":item["shard_sha256"]})
    return {"schema":1,"internal":[list(e) for e in CELL_SEAMS],"cases":cases}
if __name__=="__main__":
    packet=build();raw=(json.dumps(packet,separators=(",",":"))+"\n").encode();p=DATA/"compact-cells.json"
    if "--verify" in sys.argv: assert p.read_bytes()==raw
    else:p.write_bytes(raw)
    print([(c["board"],c["id"],len(c["cells"]),len(c["gateways"]),c["source"]["gateway"],c["source"]["adjacent_sensitive_port"]) for c in packet["cases"]])
