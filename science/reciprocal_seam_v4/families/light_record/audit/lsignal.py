"""Signals D_X(h;n) = P_X(both) - P_X(alone) from the audit runs. usage: lsignal.py OUTDIR GROUPS.json RESULT.json"""
import json, sys
from pathlib import Path
import numpy as np

od = Path(sys.argv[1]); G = json.load(open(sys.argv[2]))
ring = {(p["i"], p["j"]): p["r"] for p in G["pairs"]}
PAIRS = [(0, 3), (2, 5), (4, 5)]
res = {}


def load(name):
    p = od / name
    return json.load(open(p)) if p.exists() else None


for (i, j) in PAIRS:
    r = ring[(i, j)]
    for N in (2, 3, 4, 5):
        for tag in ("", "nomag_"):
            both = load(f"{tag}both_g{i}_g{j}_N{N}.json")
            if both is None:
                continue
            T = len(both["norm"])
            entry = dict(r=r, first_possible=r + 2, T=T, lost_both_max=float(1 - min(both["norm"])))
            for si, g in enumerate((i, j)):
                al = load(f"{tag}alone_g{g}_N{N}.json")
                Pb = np.array(both["P"][si]); Pa = np.array(al["P"][0])[:T]
                D = Pb - Pa
                homes = G["groups"][g]["path"]
                k = np.unravel_index(np.argmax(abs(D)), D.shape)
                big = np.nonzero((abs(D) >= .01).any(1))[0]
                pre = abs(D[: r + 1]).max() if r + 1 > 0 else 0.0   # counts 1..r+1
                p, pp = Pb[k], Pa[k]
                entry[f"g{g}"] = dict(homes=homes, maxD=float(D[k]), at_home=homes[k[1]], at_count=int(k[0] + 1),
                                      first_count_01=int(big[0] + 1) if len(big) else None,
                                      max_before_first_possible=float(pre),
                                      lost_alone_max=float(1 - min(al["norm"][:T])),
                                      copies=float(9 * (p * (1 - p) + pp * (1 - pp)) / D[k] ** 2) if D[k] else None,
                                      D_first10=[float(x) for x in abs(D[:10]).max(1)])
            res[f"{tag}{i}-{j}-N{N}"] = entry
json.dump(res, open(sys.argv[3], "w"), indent=1)
for k, v in res.items():
    line = [k, "r", v["r"], "lost(both) %.2e" % v["lost_both_max"]]
    for g in [x for x in v if x.startswith("g")]:
        e = v[g]
        line += [g, e["homes"], "maxD %+.4f" % e["maxD"], "home", e["at_home"], "n", e["at_count"],
                 "first.01", e["first_count_01"], "pre %.1e" % e["max_before_first_possible"], "lostA %.1e" % e["lost_alone_max"]]
    print(*line)
