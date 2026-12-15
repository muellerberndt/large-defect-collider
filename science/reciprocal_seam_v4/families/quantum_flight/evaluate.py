#!/usr/bin/env python3
"""Criteria of METHOD.md for one region.

    evaluate.py OUT RESULT.json [--T 360 --T3 200]

OUT holds aim.json and the run files of flight.py. For each receiver the program forms
    S(n) = chance of the upper level after the source gave up a quantum, minus the chance after the source was prepared
           in its lower level, each divided by the probability kept by the calculation,
    X(n) = S(n) - S_cut(n), where S_cut is the same difference with the field between the groups cut (exact value zero).
"""
import argparse, json, hashlib
from pathlib import Path
import numpy as np

SPEED = 0.5223                                   # fastest published speed of long waves on the archived slice, face spacings per count


def load(d, name):
    p = d / (name + ".json")
    return json.loads(p.read_text()) if p.exists() else None


def kept(r):
    return np.array([sum(x["quanta"]) for x in r["records"]])


def series(d, stem, tail=""):
    u, l = load(d, f"pair_u_{stem}{tail}"), load(d, f"pair_l_{stem}{tail}")
    if u is None or l is None:
        return None
    a, b = kept(u), kept(l)
    idx = np.array([k for k, x in enumerate(u["records"]) if "u" in x["st"][1]])
    S = np.array([u["records"][k]["st"][1]["u"] / a[k] - l["records"][k]["st"][1]["u"] / b[k] for k in idx])
    base = np.array([l["records"][k]["st"][1]["u"] / b[k] for k in idx])
    own = np.array([x["st"][1]["p"] for x in u["records"]]) / a[:, None] - np.array([x["st"][1]["p"] for x in l["records"]]) / b[:, None]
    ref = np.array([x["st"][1]["p"] for x in l["records"]]) / b[:, None]
    return dict(n=idx, S=S, own=own, ref=ref, base=base, lost=[float(1 - a[-1]), float(1 - b[-1])])


def reach(x, y, t):
    k = np.flatnonzero(y >= t)
    if not len(k):
        return None
    k = int(k[0])
    return float(x[k]) if k == 0 else float(x[k - 1] + (x[k] - x[k - 1]) * (t - y[k - 1]) / (y[k] - y[k - 1]))


def ranks(v):
    return np.argsort(np.argsort(v)).astype(float)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out"); ap.add_argument("result"); ap.add_argument("--T", type=int, default=360); ap.add_argument("--T3", type=int, default=200)
    a = ap.parse_args()
    d = Path(a.out)
    aim = load(d, "aim")
    res = dict(region=aim["window"], manifest=aim["manifest"], fingerprint=aim["fingerprint"], patch_sha256=aim["patch_sha256"], faces=aim["faces"],
               contacts=aim["contacts"], homes=aim["homes"], groups=aim["groups"], source=aim["source"])
    # emission
    au, al = load(d, f"alone_u_N2_T{a.T}"), load(d, f"alone_l_N2_T{a.T}")
    ku, kl = kept(au), kept(al)
    one = lambda r, k: np.array([x["quanta"][1] for x in r["records"]]) / k
    res["emission"] = dict(upper_left=au["records"][-1]["st"][0]["u"] / ku[-1], one_quantum=float(one(au, ku)[-1]), one_quantum_lower=float(one(al, kl)[-1]),
                           more_than_one=float(au["records"][-1]["quanta"][2] / ku[-1]), lost=[float(1 - ku[-1]), float(1 - kl[-1])],
                           counts=[s["n"] for s in au["spread"]],
                           mean_distance=[float((np.dot(np.subtract(s["shells"], t["shells"]), (np.array(au["edges"][1:]) + au["edges"][:-1]) / 2)) / np.sum(np.subtract(s["shells"], t["shells"])))
                                          for s, t in zip(au["spread"], al["spread"])])
    up = np.array([[x["n"], x["st"][0]["u"]] for x in au["records"] if "u" in x["st"][0]])
    res["emission"]["half_time"] = reach(up[:, 0], 1 - up[:, 1], .5)
    # first-order map
    grid = np.arange(0, a.T + 1, 4)
    md, ms = [], []
    for r in aim["map"]:
        c = np.array(r["curve"])
        if r["distance"] <= 48 and c.max() > 0:
            md.append(r["distance"]); ms.append(reach(grid, c, .1 * c.max()))
    md, ms = np.array(md), np.array(ms)
    fit = np.polyfit(md, ms, 1)
    res["map"] = dict(groups=len(md), counts_per_spacing=float(fit[0]), offset=float(fit[1]), scatter=float(np.std(ms - np.polyval(fit, md))),
                      rank_correlation=float(np.corrcoef(ranks(md), ranks(ms))[0, 1]),
                      medians=[dict(from_=lo, to=lo + 8, groups=int(((md >= lo) & (md < lo + 8)).sum()), start=float(np.median(ms[(md >= lo) & (md < lo + 8)]))) for lo in range(4, 44, 8)])
    # receivers
    rows = []
    for i, r in enumerate(aim["receivers"]):
        s, c = series(d, f"N2_T{a.T}_r{i}"), series(d, f"N2_T{a.T}_r{i}", "_cut")
        if s is None or c is None:
            continue
        n, X = s["n"], s["S"] - c["S"]
        O = s["own"] - c["own"]
        m = np.abs(O).max(axis=1)
        k = int(m.argmax()); h = int(np.abs(O[k]).argmax()); p = float(s["ref"][k, h])
        curve = np.interp(n, grid, r["curve"])
        hold = [load(d, f"pair_l_N2_T{a.T}_r{i}_hold{j}") for j in range(3)]
        row = dict(receiver=i, shell=r["shell"], distance=r["distance"], homes=r["homes"], lower_at=r["lower_at"], neutral=r["neutral"], detuning=r["detuning"],
                   largest=float(X.max()), at=int(n[X.argmax()]), cut_largest=float(np.abs(c["S"]).max()), least=float(X.min()),
                   start=reach(n, X, .1 * X.max()), start_map=reach(grid, np.array(r["curve"]), .1 * max(r["curve"])), first_1e_4=reach(n, X, 1e-4),
                   before_light=float(np.abs(X[n <= r["distance"] / SPEED]).max()), map_correlation=float(np.corrcoef(X, curve)[0, 1]), map_largest=r["p"], map_at=r["at"],
                   own_largest=float(m.max()), own_at=k, own_cut=float(np.abs(c["own"]).max()), own_reference=p,
                   copies=int(np.ceil(25 * 2 * p * (1 - p) / O[k, h] ** 2)), lost=s["lost"])
        if all(hold):
            U = np.array([[x["records"][q]["st"][1]["u"] / kept(x)[q] for q in n] for x in hold])
            P = np.array([np.array([x["st"][1]["p"] for x in y["records"]]) / kept(y)[:, None] for y in hold])
            row["static_level"] = float((U.max(0) - U.min(0)).max()); row["static_own"] = float((P.max(0) - P.min(0)).max())
        t, tc = series(d, f"N3_T{a.T3}_r{i}"), series(d, f"N3_T{a.T3}_r{i}", "_cut")
        q = series(d, f"N2_T{a.T3}_r{i}")
        if t is not None:
            w = n <= a.T3
            ref = t["S"] - (tc["S"] if tc is not None else 0)
            row["three_quanta"] = dict(counts=a.T3, change=float(np.abs(ref - X[w][:len(ref)]).max()), largest=float(ref.max()), lost=t["lost"], cut=tc is not None,
                                       own_change=float(np.abs(np.abs(t["own"] - (tc["own"] if tc is not None else 0)) - np.abs(O[:len(t["own"])])).max()))
        row["curve"] = dict(n=[int(x) for x in n[::2]], rise=[float(x) for x in X[::2]], map=[float(x) for x in curve[::2]])
        rows.append(row)
    res["receivers"] = rows
    # three groups
    trio = {}
    for p in sorted(d.glob("trio_*.json")):
        r = json.loads(p.read_text())
        k = kept(r)
        out = []
        for b in r["both"]:
            x = r["records"][b["n"]]
            u1, u2 = x["st"][1]["u"] / k[b["n"]], x["st"][2]["u"] / k[b["n"]]
            out.append(dict(n=b["n"], first=u1, second=u2, both=b["both"] / k[b["n"]], against_chance=b["both"] / k[b["n"]] / (u1 * u2)))
        trio[p.stem] = out
    res["trio"] = trio
    D = np.array([r["distance"] for r in rows]); st = np.array([r["start"] for r in rows])
    heard = [r for r in rows if r["largest"] >= .003 and r["largest"] >= 5 * r["cut_largest"]]
    need = int(np.ceil(.8 * len(rows)))                                # 12 of 15
    e, crit = res["emission"], {}
    crit["1 emission"] = dict(left=e["upper_left"], one=e["one_quantum"], lower=e["one_quantum_lower"], holds=e["upper_left"] <= .05 and e["one_quantum"] >= .9 and e["one_quantum_lower"] <= .05)
    crit["2 reception"] = dict(heard=len(heard), of=len(rows), holds=len(heard) >= need)
    crit["3 not before light"] = dict(largest=max(r["before_light"] for r in rows), holds=all(r["before_light"] < 1e-4 for r in rows))
    rho = float(np.corrcoef(ranks(D), ranks(st))[0, 1])
    crit["4 later when farther"] = dict(rank_correlation=rho, map_counts_per_spacing=res["map"]["counts_per_spacing"], receivers_line=[float(x) for x in np.polyfit(D, st, 1)],
                                        holds=rho >= .6 and 2.5 <= res["map"]["counts_per_spacing"] <= 4.5)
    good = sum(r["map_correlation"] >= .8 for r in rows)
    crit["5 map"] = dict(at_least_08=good, of=len(rows), start_ratio=sorted(r["start"] / r["start_map"] for r in rows), holds=good >= need)
    share = [r["static_level"] / r["largest"] for r in rows if "static_level" in r]
    crit["6 static control"] = dict(largest_share=max(share, default=None), receivers=len(share), holds=len(share) == len(rows) and max(share) <= .05)
    three = {r["receiver"]: r["three_quanta"]["change"] / r["three_quanta"]["largest"] for r in rows if "three_quanta" in r}
    crit["7 cutoff"] = dict(largest_change={str(k): v for k, v in three.items()}, holds=len(three) >= 2 and max(three.values()) <= .15)
    o = next((v for k, v in trio.items() if k.startswith("trio_u") and not k.endswith("_cut")), None)
    c = next((v for k, v in trio.items() if k.startswith("trio_u") and k.endswith("_cut")), None)
    if o and c:
        top = max(o, key=lambda x: x["first"] * x["second"])
        size = top["first"] * top["second"]
        off = max(abs(x["both"] - x["first"] * x["second"]) for x in c) / size
        crit["8 one or the other"] = dict(count=top["n"], first=top["first"], second=top["second"], both=top["both"], against_chance=top["against_chance"], cut_departure=off,
                                          holds=top["against_chance"] <= .5 and off <= .01)
    res["criteria"] = crit
    res["programs"] = {f: hashlib.sha256((Path(__file__).resolve().parent / f).read_bytes()).hexdigest() for f in ("flight.py", "aim.py", "evaluate.py", "../one_quantum/qlight.py", "../one_quantum/one_quantum.py")
                       if (Path(__file__).resolve().parent / f).exists()}
    Path(a.result).write_text(json.dumps(res, indent=1, default=lambda x: x.item()))
    print(json.dumps({k: res[k] for k in ("emission", "map")}))
    for k, v in crit.items():
        print("HOLDS" if v["holds"] else "FAILS", k, {x: y for x, y in v.items() if x != "holds"})
    for r in rows:
        print("%2d d %.1f largest %.4f at %d cut %.4f | start %.0f map %.0f | before light %.1e | corr %.2f | own %.4f cut %.4f copies %d | static %s %s | N3 %s" % (
            r["receiver"], r["distance"], r["largest"], r["at"], r["cut_largest"], r["start"], r["start_map"], r["before_light"], r["map_correlation"], r["own_largest"], r["own_cut"], r["copies"],
            "%.5f" % r["static_level"] if "static_level" in r else "-", "%.4f" % r["static_own"] if "static_own" in r else "-", r.get("three_quanta")))
    for k, v in trio.items():
        print(k, [(x["n"], round(x["first"], 4), round(x["second"], 4), round(x["both"], 6), round(x["against_chance"], 2)) for x in v if x["n"] % 60 == 0])


if __name__ == "__main__":
    main()
