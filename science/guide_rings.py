"""Identify and authenticate simple booked comparison loops on the shipped native patches."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

ROOT=Path(__file__).resolve().parents[1]
output=ROOT/"docs/LSS/data/guide-rings.json"
fixtures=json.loads((ROOT/"docs/LSS/data/probe-fixtures.json").read_bytes())
data=[]
with tempfile.TemporaryDirectory() as temp:
    for b in fixtures["cases"]:
        dest=Path(temp)/"slice.json"
        subprocess.run(["node","tools/slice.mjs","--board",b["board"],"--footprint",str(b["id"]),
                        "--radius",str(b["radius"]),"--output",str(dest)],cwd=ROOT,stdout=subprocess.DEVNULL,check=True)
        patch=json.loads(dest.read_bytes())
        idx={n:i for i,n in enumerate(b["nodes"])}
        loop=patch["path"]
        assert loop and loop[0]==loop[-1]==b["formation"]["source_offset"] and len(set(loop))==len(loop)-1
        nodes=[idx[n] for n in loop[:-1]]
        gates=[]
        for a,c in zip(loop,loop[1:]):
            records=patch["nodes"][idx[a]]["neighbors"]
            gate=next(g for g in records if g["offset"]==c)
            assert gate["verified"] and patch["nodes"][idx[c]]["neighbors"][gate["reverse_slot"]]["offset"]==a
            gates.append([gate["slot"],gate["reverse_slot"]])
        data.append({"board":b["board"],"id":b["id"],"ring_indices":nodes,"facing_slots":gates,
                     "archive_shard_sha256":b["shard_sha256"]})
payload=(json.dumps(data,separators=(",",":"))+"\n").encode()
if "--verify" in __import__("sys").argv:
    assert payload==output.read_bytes()
else:
    output.write_bytes(payload)
print("Native cycles:",[len(d["ring_indices"]) for d in data],hashlib.sha256(payload).hexdigest())
