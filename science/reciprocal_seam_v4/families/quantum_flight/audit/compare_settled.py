"""Compare the audit engine's settled runs with the study's two-quantum runs, home by home and count by count.

usage: compare_settled.py AUDIT_DIR STUDY_DIR AIM.json OUT.json
"""
import json, os, sys
import numpy as np

A, S, aimf, out = sys.argv[1:5]
aim = json.load(open(aimf))


def mine(name):
    f = os.path.join(A, name + ".json")
    if not os.path.exists(f):
        return None
    return np.array([x["pos"][1] for x in json.load(open(f))["records"]])


def theirs(arm, link, r, N=2):
    run = json.load(open(os.path.join(S, f"settled_{arm}_{link}_N{N}_T240_r{r}.json")))
    return np.array([[v / sum(x["quanta"]) for v in x["st"][1]["p"]] for x in run["records"]])


res = {}
for r in (0, 2):
    Rf, Rs = mine(f"rel_full_r{r}"), mine(f"rel_static_r{r}")
    if Rf is None or Rs is None:
        continue
    T = len(Rf) - 1
    tL = (theirs("released", "full", r) - theirs("held", "full", r)) - (theirs("released", "static", r) - theirs("held", "static", r))
    tL = tL[:T + 1]
    mL = Rf - Rs
    d = aim["receivers"][r]["distance"]; cone = int(d / .522)
    diff = np.abs(mL - tL)
    i = np.unravel_index(diff.argmax(), diff.shape)
    res[f"receiver {r}"] = dict(
        counts=T, largest_L_study=float(np.abs(tL).max()), largest_L_audit=float(np.abs(mL).max()),
        largest_difference=float(diff.max()), at=[int(i[0]), int(i[1])], share=float(diff.max() / np.abs(tL).max()),
        L_before_light_audit=float(np.abs(mL[:cone + 1]).max()), L_before_light_study=float(np.abs(tL[:cone + 1]).max()),
        record_full_largest_difference=float(np.abs(Rf - theirs("released", "full", r)[:T + 1]).max()),
        table=[dict(n=n, L_study=[round(float(x), 6) for x in tL[n]], L_audit=[round(float(x), 6) for x in mL[n]]) for n in range(0, T + 1, 20)])
Hf, Hs = mine("held_full_r0"), mine("held_static_r0")
if Hf is not None and Hs is not None:
    res["held arms full minus static, r0"] = float(np.abs(Hf - Hs).max())
Rn, Hn = mine("rel_none_r0"), mine("held_none_r0")
if Rn is not None and Hn is not None and Hs is not None:
    Z = Rn - Hn; tZ = (theirs("released", "none", 0) - theirs("held", "none", 0))[:len(Z)]
    C = (mine("rel_static_r0") - Hs) - Z
    res["zero r0"] = dict(audit=float(np.abs(Z).max()), study=float(np.abs(tZ).max()), audit_before_light=float(np.abs(Z[:16]).max()),
                          study_before_light=float(np.abs(tZ[:16]).max()), C_audit=float(np.abs(C).max()))
f10, s10 = mine("rel_full_r10"), mine("rel_static_r10")
if f10 is not None and s10 is not None:
    d = aim["receivers"][10]["distance"]
    res["unreachable r10"] = dict(distance=d, counts=len(f10) - 1, cone=int(d / .522), largest_L=float(np.abs(f10 - s10).max()))
json.dump(res, open(out, "w"), indent=1)
for k, v in res.items():
    print(k, {a: b for a, b in v.items() if a != "table"} if isinstance(v, dict) else v)
