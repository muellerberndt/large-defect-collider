"""Audit runs (field at rest) against the study's N = 2 files, home by home and count by count.

usage: compare_rest.py AUDIT_DIR PREFIX STUDY_DIR AIM.json RECEIVER OUT.json
Audit files: AUDIT_DIR/PREFIX_{rel|held}_{full|static|none}_rR.json
"""
import json, os, sys
import numpy as np

A, pre, S, aimf, r, out = sys.argv[1:7]
r = int(r)
aim = json.load(open(aimf))


def mine(arm, link):
    f = os.path.join(A, f"{pre}_{arm}_{link}_r{r}.json")
    return np.array([x["pos"][1] for x in json.load(open(f))["records"]]) if os.path.exists(f) else None


def theirs(arm, link):
    f = os.path.join(S, f"settled_{arm}_{link}_N2_T240_r{r}.json")
    return np.array([[v / sum(x["quanta"]) for v in x["st"][1]["p"]] for x in json.load(open(f))["records"]]) if os.path.exists(f) else None


res = dict(receiver=r, distance=aim["receivers"][r]["distance"])
cone = int(res["distance"] / .522)
for arm, link in (("rel", "full"), ("rel", "static"), ("held", "full"), ("held", "static"), ("rel", "none"), ("held", "none")):
    m, t = mine(arm, link), theirs("released" if arm == "rel" else "held", link)
    if m is not None and t is not None:
        res[f"record {arm} {link}, largest difference"] = float(np.abs(m - t[:len(m)]).max())
mRf, mRs, mHf, mHs = mine("rel", "full"), mine("rel", "static"), mine("held", "full"), mine("held", "static")
tRf, tRs, tHf, tHs = theirs("released", "full"), theirs("released", "static"), theirs("held", "full"), theirs("held", "static")
if mHf is not None and mHs is not None:
    res["audit held full minus static"] = float(np.abs(mHf - mHs).max())
if mRf is not None and mRs is not None and tRf is not None:
    T = len(mRf)
    mL = (mRf - mRs) - ((mHf - mHs) if mHf is not None and mHs is not None else 0)
    tL = ((tRf - tHf) - (tRs - tHs))[:T]
    diff = np.abs(mL - tL)
    res.update(largest_L_study=float(np.abs(tL).max()), largest_L_audit=float(np.abs(mL).max()),
               largest_difference=float(diff.max()), share=float(diff.max() / np.abs(tL).max()),
               before_light_audit=float(np.abs(mL[:cone + 1]).max()), before_light_study=float(np.abs(tL[:cone + 1]).max()))
mRn, mHn = mine("rel", "none"), mine("held", "none")
if mRn is not None and mHn is not None and mRs is not None and mHs is not None:
    C = (mRs - mHs) - (mRn - mHn)
    res["audit C (none at settled homes)"] = float(np.abs(C).max())
    res["audit zero"] = float(np.abs(mRn - mHn).max())
json.dump(res, open(out, "w"), indent=1)
print(json.dumps(res, indent=1))
