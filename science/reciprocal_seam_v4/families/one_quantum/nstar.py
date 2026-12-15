"""Print n* = argmax_n S_B(n) of the A and B run (fixed before the trio run). Usage: nstar.py PARTS LEVEL N"""
import json, sys
from pathlib import Path
parts, L, N = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
u = json.loads((parts / f"run_L{L}_N{N}_main_u.json").read_text())
l = json.loads((parts / f"run_L{L}_N{N}_main_l.json").read_text())
ru = {r["n"]: r["st"][1]["levels"]["u"] for r in u["records"]}
rl = {r["n"]: r["st"][1]["levels"]["u"] for r in l["records"]}
S = {n: ru[n] - rl[n] for n in ru if n in rl and n > 0}
print(max(S, key=lambda n: (S[n], -n)))
