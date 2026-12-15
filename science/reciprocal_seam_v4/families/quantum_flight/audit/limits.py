"""The five limits of SETTLED.md recomputed from run files alone.

usage: limits.py RUN_DIR AIM.json OUT.json [RECEIVERS, default 0,1,2,3]
L(N) = (R - H)full - (R - H)static per home and count, chances divided by the kept probability. Where held arms
of N = 3 are absent, the N = 2 held arms are used (SETTLED.md: the held arms agree); both forms are reported.
"""
import json, os, sys
import numpy as np
from scipy.stats import spearmanr

d, aimf, out = sys.argv[1:4]
recs = [int(x) for x in (sys.argv[4] if len(sys.argv) > 4 else "0,1,2,3").split(",")]
aim = json.load(open(aimf))


def P(arm, link, N, r):
    f = os.path.join(d, f"settled_{arm}_{link}_N{N}_T240_r{r}.json")
    if not os.path.exists(f):
        return None
    return np.array([[v / sum(x["quanta"]) for v in x["st"][1]["p"]] for x in json.load(open(f))["records"]])


def start(Lh):
    m = Lh.max()
    return int(np.argmax(Lh >= .1 * m))


rows = []
for r in recs:
    dist = aim["receivers"][r]["distance"]; cone = int(dist / .522)
    Hf2, Hs2 = P("held", "full", 2, r), P("held", "static", 2, r)
    Rf2, Rs2 = P("released", "full", 2, r), P("released", "static", 2, r)
    Rn2, Hn2 = P("released", "none", 2, r), P("held", "none", 2, r)
    Rf3, Rs3 = P("released", "full", 3, r), P("released", "static", 3, r)
    Hf3, Hs3 = P("held", "full", 3, r), P("held", "static", 3, r)
    row = dict(receiver=r, distance=dist, cone=cone)
    if Hf2 is not None and Hs2 is not None:
        row["held_full_minus_static_N2"] = float(np.abs(Hf2 - Hs2).max())
    if any(x is None for x in (Rf2, Rs2, Hf2, Hs2)):
        rows.append(row); continue
    L2 = (Rf2 - Hf2) - (Rs2 - Hs2)
    row["L2"] = float(np.abs(L2).max())
    if Rn2 is not None and Hn2 is not None:
        C = (Rs2 - Hs2) - (Rn2 - Hn2)
        row["C"] = float(np.abs(C).max()); row["zero"] = float(np.abs(Rn2 - Hn2).max())
    if Rf3 is not None and Rs3 is not None:
        H3f = Hf3 if Hf3 is not None else Hf2; H3s = Hs3 if Hs3 is not None else Hs2
        L3 = (Rf3 - H3f) - (Rs3 - H3s)
        L3r = Rf3 - Rs3
        m = min(len(L2), len(L3))
        a = np.abs(L3).max(1); h = int(np.abs(L3).max(0).argmax())
        row.update(L3=float(np.abs(L3).max()), L3_released_only=float(np.abs(L3r).max()),
                   before_light=float(np.abs(L3[:cone + 1]).max()), change_2_3=float(np.abs(L3[:m] - L2[:m]).max()),
                   start_all_homes=start(a), start_top_home=start(np.abs(L3[:, h])))
    rows.append(row)
res = dict(receivers=rows)
have3 = [x for x in rows if "L3" in x]
if len(have3) == len(recs):
    heard = [x for x in rows if x["L3"] >= .003]
    res["1 the record answers"] = dict(heard=len(heard), holds=len(heard) >= 3)
    res["2 it comes with the field"] = dict(least_ratio=min(x["L3"] / x["C"] for x in heard) if heard and all("C" in x for x in heard) else None)
    res["2 it comes with the field"]["holds"] = res["2 it comes with the field"]["least_ratio"] is not None and res["2 it comes with the field"]["least_ratio"] >= 5
    res["3 not before light"] = dict(largest=max(x["before_light"] for x in rows), holds=max(x["before_light"] for x in rows) <= 1e-3)
    for key in ("start_all_homes", "start_top_home"):
        rho = float(spearmanr([x["distance"] for x in rows], [x[key] for x in rows])[0])
        res[f"4 later when farther ({key})"] = dict(rank=rho, holds=rho >= .8 - 1e-9)
    share = max(x["change_2_3"] / x["L3"] for x in heard) if heard else None
    res["5 cutoff"] = dict(largest_share=share, holds=share is not None and share <= .5)
json.dump(res, open(out, "w"), indent=1)
print(json.dumps(res, indent=1))
