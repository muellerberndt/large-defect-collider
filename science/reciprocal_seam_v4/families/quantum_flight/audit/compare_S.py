"""Task B: audit S(n) (no subtraction) against the study's S, S_cut and X on the same counts.

usage: compare_S.py RUN_DIR AUDIT_PREFIX OUT.json R:DIST [R:DIST ...]
AUDIT_PREFIX + "{r}_{u|l}.json" are the audit engine's run files.
"""
import json, os, sys
import numpy as np

R, pre, out = sys.argv[1:4]
res = {}
for item in sys.argv[4:]:
    r, d = item.split(":"); r = int(r); d = float(d)

    def th(prep, cut=""):
        run = json.load(open(os.path.join(R, f"pair_{prep}_N2_T360_r{r}{cut}.json")))
        return {x["n"]: (x["st"][0]["u"] / sum(x["quanta"]), x["st"][1]["u"] / sum(x["quanta"]))
                for x in run["records"] if "u" in x["st"][1]}

    def mi(prep):
        run = json.load(open(f"{pre}{r}_{prep}.json"))
        return {x["n"]: (x["levels"][0]["u"], x["levels"][1]["u"]) for x in run["records"]}, run

    tu, tl, cu, cl = th("u"), th("l"), th("u", "_cut"), th("l", "_cut")
    (mu, ru), (ml, _) = mi("u"), mi("l")
    ns = np.array(sorted(set(tu) & set(mu)))
    S = np.array([tu[n][1] - tl[n][1] for n in ns]); Sc = np.array([cu[n][1] - cl[n][1] for n in ns]); X = S - Sc
    Sm = np.array([mu[n][1] - ml[n][1] for n in ns])
    src = np.array([tu[n][0] - mu[n][0] for n in ns])
    early = ns <= d / .522
    res[f"receiver {r}"] = dict(
        distance=d, counts=[int(ns[0]), int(ns[-1])], lines_audit=ru["lines"], patterns=ru["patterns"],
        disc_faces=ru["disc_faces"], maxX_study=float(X.max()), at_study=int(ns[X.argmax()]),
        maxS_audit=float(Sm.max()), at_audit=int(ns[Sm.argmax()]),
        largest_difference=float(np.abs(Sm - X).max()), share=float(np.abs(Sm - X).max() / X.max()),
        largest_source_upper_difference=float(np.abs(src).max()),
        before_light_S_audit=float(np.abs(Sm[early]).max()), before_light_S_study=float(np.abs(S[early]).max()),
        before_light_X_study=float(np.abs(X[early]).max()),
        table=[dict(n=int(n), X_study=float(a), S_study=float(b), S_audit=float(c)) for n, a, b, c in zip(ns, X, S, Sm) if n % 20 == 0])
json.dump(res, open(out, "w"), indent=1)
for k, v in res.items():
    print(k, {a: b for a, b in v.items() if a != "table"})
    for t in v["table"]:
        print("   ", t)
