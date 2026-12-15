"""Task D: recompute criteria 1, 2, 3, 4 (rank part), 6, 7 and 8 of METHOD.md from the run files alone.

usage: check_criteria.py RUN_DIR AIM_OR_EVAL_JSON OUT.json
The second file supplies only the receiver distances (aim.json or an evaluation file with "receivers").
"""
import json, sys, glob, os
import numpy as np
from scipy.stats import spearmanr

d, distf, out = sys.argv[1:4]
J = lambda f: json.load(open(os.path.join(d, f)))


def curve(run, k):
    n, P = [], []
    for r in run["records"]:
        st = r["st"][k]
        if "u" in st:
            n.append(r["n"]); P.append(st["u"] / sum(r["quanta"]))
    return np.array(n), np.array(P)


dist = {}
src = json.load(open(distf))
for i, r in enumerate(src.get("receivers", [])):
    dist[r.get("receiver", i)] = r["distance"]
res = {}
au, al = J("alone_u_N2_T360.json"), J("alone_l_N2_T360.json")
qu, ql = au["records"][-1]["quanta"], al["records"][-1]["quanta"]
left = au["records"][-1]["st"][0]["u"] / sum(qu)
res["1 emission"] = dict(left=left, one=qu[1] / sum(qu), lower=ql[1] / sum(ql),
                         holds=bool(left <= .05 and qu[1] / sum(qu) >= .9 and ql[1] / sum(ql) <= .05))
recs = sorted({int(f.split("_r")[1].split("_")[0].split(".")[0]) for f in glob.glob(os.path.join(d, "pair_u_N2_T360_r*.json"))})
rows = []
for r in recs:
    try:
        n, Pu = curve(J(f"pair_u_N2_T360_r{r}.json"), 1); _, Pl = curve(J(f"pair_l_N2_T360_r{r}.json"), 1)
        _, Cu = curve(J(f"pair_u_N2_T360_r{r}_cut.json"), 1); _, Cl = curve(J(f"pair_l_N2_T360_r{r}_cut.json"), 1)
    except FileNotFoundError:
        continue
    S, Sc = Pu - Pl, Cu - Cl
    X = S - Sc
    mx = X.max(); i = int(np.argmax(X >= .1 * mx))
    start = n[i] if i == 0 else n[i - 1] + (.1 * mx - X[i - 1]) / (X[i] - X[i - 1]) * (n[i] - n[i - 1])
    dd = dist.get(r, np.nan)
    before = np.abs(X[n <= dd / .522]).max() if np.isfinite(dd) else np.nan
    row = dict(receiver=r, distance=dd, largest=float(mx), at=int(n[np.argmax(X)]), cut_largest=float(np.abs(Sc).max()),
               start=float(start), before_light=float(before), heard=bool(mx >= .003 and mx >= 5 * np.abs(Sc).max()))
    hp = []
    for h in range(3):
        f = f"pair_l_N2_T360_r{r}_hold{h}.json"
        if os.path.exists(os.path.join(d, f)):
            hp.append(curve(J(f), 1)[1])
    if len(hp) == 3:
        m = min(len(x) for x in hp); H = np.array([x[:m] for x in hp])
        row["static_share"] = float((H.max(0) - H.min(0)).max() / mx)
    rows.append(row)
res["receivers"] = rows
res["2 reception"] = dict(heard=sum(r["heard"] for r in rows), of=len(rows))
res["3 not before light"] = dict(largest=float(np.nanmax([r["before_light"] for r in rows])) if rows else None)
if len(rows) > 2:
    res["4 rank"] = float(spearmanr([r["distance"] for r in rows], [r["start"] for r in rows])[0])
res["6 static"] = max((r.get("static_share", 0) for r in rows), default=None)
# 7: three quanta
c7 = {}
for f in glob.glob(os.path.join(d, "pair_u_N3_T200_r*.json")):
    r = int(f.split("_r")[-1].split(".")[0])
    n3, u3 = curve(J(os.path.basename(f)), 1); _, l3 = curve(J(f"pair_l_N3_T200_r{r}.json"), 1)
    n2, u2 = curve(J(f"pair_u_N2_T360_r{r}.json"), 1); _, l2 = curve(J(f"pair_l_N2_T360_r{r}.json"), 1)
    m = n2 <= 200
    S2, S3 = (u2 - l2)[m], (u3 - l3)[: m.sum()]
    c7[r] = float(np.abs(S3 - S2).max() / S2.max())
res["7 cutoff (S, N3 vs N2)"] = c7
# 8: trio
for f in glob.glob(os.path.join(d, "trio_u_N2_T300_*.json")):
    if f.endswith("_cut.json"): continue
    t = J(os.path.basename(f)); tc = J(os.path.basename(f).replace(".json", "_cut.json"))
    both = {b["n"]: b["both"] for b in t["both"]}; bothc = {b["n"]: b["both"] for b in tc["both"]}
    best = None
    for rec, recc in zip(t["records"], tc["records"]):
        if rec["n"] in both:
            k = sum(rec["quanta"]); kc = sum(recc["quanta"])
            p1, p2 = rec["st"][1]["u"] / k, rec["st"][2]["u"] / k
            pc1, pc2 = recc["st"][1]["u"] / kc, recc["st"][2]["u"] / kc
            row = dict(n=rec["n"], first=p1, second=p2, both=both[rec["n"]] / k, ratio=both[rec["n"]] / k / (p1 * p2),
                       cut_departure=abs(bothc[rec["n"]] / kc - pc1 * pc2) / (p1 * p2))
            if best is None or p1 * p2 > best["first"] * best["second"]:
                best = row
    res["8 one or the other " + os.path.basename(f)] = best
json.dump(res, open(out, "w"), indent=1)
print(json.dumps({k: v for k, v in res.items() if k != "receivers"}, indent=1))
for r in rows: print(r)
