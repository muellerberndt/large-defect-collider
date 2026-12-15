"""Collect the parts of one_quantum.py into one_quantum.json and evaluate the criteria of METHOD.md.

Every criterion is evaluated as written. Where a written definition is defective, the record says so and gives the
intended reading next to it, marked `post_hoc`.
"""

import hashlib
import json
import math
from pathlib import Path

import numpy as np


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


class Parts:
    def __init__(self, folder):
        self.folder = Path(folder)
        self.d = {}
        for p in sorted((self.folder / "parts").glob("*.json")):
            self.d[p.stem] = json.loads(p.read_text())

    def run(self, L, N, var, prep):
        return self.d.get(f"run_L{L}_N{N}_{var}_{prep}")

    def has(self, L, N, var, preps=("u", "l")):
        return all(self.run(L, N, var, p) is not None for p in preps)


def ser(run, si, key, sub):
    return {r["n"]: r["st"][si][key][sub] for r in run["records"]}


def quanta(run):
    return {r["n"]: r["quanta"] for r in run["records"]}


def diff_series(a, b):
    return {n: a[n] - b[n] for n in a if n in b}


def emission(P, L, N, phi):
    u, l = P.run(L, N, "emit", "u"), P.run(L, N, "emit", "l")
    pu, pl = ser(u, 0, "levels", "l"), ser(l, 0, "levels", "l")
    qu, ql = quanta(u), quanta(l)
    dPl = diff_series(pu, pl)
    n_w = max(dPl, key=lambda n: (dPl[n], -n))                      # as written
    n_i = max(pu, key=lambda n: (pu[n], -n))                        # intended: largest P_A(l | u)
    line = u["stations"][0]["line"]

    def at(n):
        d1 = qu[n][1] - ql[n][1]
        d2 = sum(qu[n][2:]) - sum(ql[n][2:])
        keys = sorted(int(k) for k in u["spectrum"])
        k = min(keys, key=lambda x: (abs(x - n), x))
        su, sl = np.array(u["spectrum"][str(k)]), np.array(l["spectrum"][str(k)])
        ex = np.clip(su - sl, 0, None)
        ph = np.array(phi)
        cen = float((ph * ex).sum() / ex.sum()) if ex.sum() > 0 else float("nan")
        frac = float(ex[np.abs(ph - line) <= 0.05].sum() / ex.sum()) if ex.sum() > 0 else float("nan")
        top = [dict(phi=float(ph[j]), weight=float(ex[j])) for j in np.argsort(-ex)[:4]]
        return dict(n=n, P_A_lower_given_u=pu[n], P_A_lower_given_l=pl[n], dP_lower=dPl[n],
                    P1_u=qu[n][1], P1_l=ql[n][1], dP1=d1, dP2plus=d2, P0_u=qu[n][0],
                    spectrum_count=k, centroid=cen, fraction_within_005=frac, top_modes=top)

    out = dict(level=L, N=N, line=line, line_hi=u["stations"][0]["line_hi"], station=u["stations"][0]["homes"],
               as_written=at(n_w), intended=at(n_i), norm_end_u=u["records"][-1]["norm"],
               horizon=u["horizon"], curve=[(n, pu[n]) for n in sorted(pu) if n % 10 == 0])
    t = P.run(L, N, "emit", "t")
    if t is not None:
        pt = ser(t, 0, "levels", "l")
        nt = max(pt, key=lambda n: (pt[n], -n))
        qt = quanta(t)
        out["cascade"] = dict(n=nt, P_A_lower_given_t=pt[nt], P_A_upper_given_t=ser(t, 0, "levels", "u")[nt],
                              P2_t=sum(qt[nt][2:]), P2_l=sum(ql[nt][2:]), P1_t=qt[nt][1])
    return out


def flight(P, L, N, var, si_recv=1, si_src=0):
    u, l = P.run(L, N, var, "u"), P.run(L, N, var, "l")
    bu, bl = ser(u, si_recv, "levels", "u"), ser(l, si_recv, "levels", "u")
    S = diff_series(bu, bl)
    n_pk = max(S, key=lambda n: (S[n], -n))
    half = min(n for n in sorted(S) if S[n] >= S[n_pk] / 2)
    keys = list(u["records"][0]["st"][si_recv]["levels"].keys())
    recs_u = {r["n"]: r for r in u["records"]}
    recs_l = {r["n"]: r for r in l["records"]}

    def delta(n, bare=False):
        a, b = recs_u[n]["st"][si_recv], recs_l[n]["st"][si_recv]
        if bare:
            return max(abs(a["bare_levels"][k] - b["bare_levels"][k]) for k in keys)
        return max([abs(a["levels"][k] - b["levels"][k]) for k in keys]
                   + [abs(x - y) for x, y in zip(a["positions"], b["positions"])])

    dense = [n for n in range(0, 41) if n in recs_u and n in recs_l]
    out = dict(level=L, N=N, variant=var, stations=[s["homes"] for s in u["stations"]],
               lines=[s["line"] for s in u["stations"]], ring=u.get("ring"),
               max_S=S[n_pk], n_peak=n_pk, n_half=half, delta=[(n, delta(n)) for n in dense],
               src_lower_at_peak=ser(u, si_src, "levels", "l")[n_pk],
               norm_end=u["records"][-1]["norm"],
               curve=[(n, S[n]) for n in sorted(S) if n % 10 == 0])
    if "bare_levels" in u["records"][1]["st"][si_recv]:
        out["delta_bare"] = [(n, delta(n, True)) for n in dense if "bare_levels" in recs_u[n]["st"][si_recv]]
    return out


def main(folder, rer_commit, here):
    folder = Path(folder)
    P = Parts(folder)
    res = dict(question="Does one station of released stocks lose one quantum of the declared field and a distant "
                        "station gain it (law v4 with the face step, supplied composition)?",
               provenance=dict(rer_commit=rer_commit, release="20261203-electric-seams-v1",
                               script_sha256=sha(here / "one_quantum.py"), module_sha256=sha(here / "qlight.py"),
                               collect_sha256=sha(here / "collect_one_quantum.py"),
                               method_sha256=sha(folder / "METHOD.md"),
                               method_sha256_recorded=(folder / "METHOD.sha256").read_text().split()[0]))
    # parts must come from the present script and module
    stale = [k for k, v in P.d.items() if v.get("script_sha256") != res["provenance"]["script_sha256"]
             or v.get("module_sha256") != res["provenance"]["module_sha256"]]
    res["provenance"]["parts"] = sorted(P.d)
    res["provenance"]["parts_from_other_code"] = stale
    manifests = {}
    for k, v in P.d.items():
        if k.startswith("census_L"):
            manifests[k[-2:]] = dict(manifest_sha256=v["manifest_sha256"], archive_sha256=v["archive_sha256"])
    res["provenance"]["archive"] = manifests

    res["census"] = {k[-2:]: {kk: vv for kk, vv in v.items() if kk not in ("script_sha256", "module_sha256")}
                     for k, v in P.d.items() if k.startswith("census_")}
    res["cone"] = {k[-2:]: {name: {kk: vv for kk, vv in pr.items() if kk != "classical_profile"}
                            for name, pr in v["pairs"].items()} for k, v in P.d.items() if k.startswith("cone_")}
    for k, v in P.d.items():
        if k.startswith("cone_"):
            for name, pr in v["pairs"].items():
                prof = np.array(pr["classical_profile"])
                m = prof.max()
                res["cone"][k[-2:]][name]["classical_first"] = int(np.argmax(prof > 0) + 1)
                res["cone"][k[-2:]][name]["classical_10pct"] = int(np.argmax(prof >= 0.1 * m) + 1)
                res["cone"][k[-2:]][name]["classical_50pct"] = int(np.argmax(prof >= 0.5 * m) + 1)

    phi = {L: P.run(L, 2, "emit", "u")["phi"] for L in (1, 3) if P.run(L, 2, "emit", "u")}
    res["emission"] = {f"L{L}_N{N}": emission(P, L, N, phi[L]) for L in (1, 3) for N in (1, 2, 3)
                       if P.has(L, N, "emit")}
    res["flight"] = {}
    for L in (1, 3):
        for var in ("main", "near", "far", "det", "planted"):
            for N in (1, 2, 3):
                if P.has(L, N, var):
                    res["flight"][f"L{L}_N{N}_{var}"] = flight(P, L, N, var)
        for N in (2, 3):
            if P.has(L, N, "swap"):
                res["flight"][f"L{L}_N{N}_swap"] = flight(P, L, N, "swap", si_recv=0, si_src=1)
    # coincidence
    res["coincidence"] = {}
    for L, top in ((1, 3), (3, 2)):
        # The two receivers are compared at the count of the largest rise in the run with one receiver (nstar.py).
        trios = {N: P.run(L, N, "trio", "u") for N in (2, 3)}
        if not any(trios.values()):
            continue
        one = res["flight"].get(f"L{L}_N{top}_main")
        if one is None:
            raise SystemExit(f"Level {L}: two receivers were run and the run with one receiver, which fixes their count, is missing")
        nstar = one["n_peak"]
        for N, u in trios.items():
            if u is None:
                continue
            pb, pc = ser(u, 1, "levels", "u"), ser(u, 2, "levels", "u")
            j = {int(k): v for k, v in u["joint"].items()}
            g_at = lambda n: j[n] / (pb[n] * pc[n])
            nb = max(j, key=lambda n: pb[n] * pc[n])
            rec = dict(level=L, N=N, n_star=nstar, P_B=pb[nstar], P_C=pc[nstar], P_BC=j[nstar], g=g_at(nstar),
                       n_best=nb, g_best=g_at(nb), P_B_best=pb[nb], P_C_best=pc[nb],
                       g_range=[min(g_at(n) for n in j if pb[n] > 0.01 and pc[n] > 0.01),
                                max(g_at(n) for n in j if pb[n] > 0.01 and pc[n] > 0.01)]
                       if any(pb[n] > 0.01 and pc[n] > 0.01 for n in j) else None,
                       stations=[s["homes"] for s in u["stations"]], lines=[s["line"] for s in u["stations"]],
                       ring=u.get("ring"))
            lo = P.run(L, N, "trio", "l")
            if lo is not None:
                rec["P_B_given_A_l"] = ser(lo, 1, "levels", "u")[nstar]
                rec["P_C_given_A_l"] = ser(lo, 2, "levels", "u")[nstar]
            res["coincidence"][f"L{L}_N{N}"] = rec
    c = P.d.get("classical_L1_N4")
    if c:
        recs = c["records"]
        best = max(recs, key=lambda r: r["st"][0]["levels"]["u"] * r["st"][1]["levels"]["u"])
        pb, pc = best["st"][0]["levels"]["u"], best["st"][1]["levels"]["u"]
        res["coincidence"]["classical_L1_N4"] = dict(n_emit=c["n_emit"], mode_weight=c["mode_weight"],
                                                     initial_norm=c["initial_norm"], n=best["n"], P_B=pb, P_C=pc,
                                                     P_BC=best["joint_uu"], g=best["joint_uu"] / (pb * pc),
                                                     norm_end=recs[-1]["norm"])
    # two-home station alone
    res["pair"] = {}
    for L in (1, 3):
        for N in (2, 3):
            if P.has(L, N, "pair"):
                u, l = P.run(L, N, "pair", "u"), P.run(L, N, "pair", "l")
                qu, ql = quanta(u), quanta(l)
                pl = ser(u, 0, "levels", "l")
                res["pair"][f"L{L}_N{N}"] = dict(
                    split=u["stations"][0]["line"], max_lower_given_u=max(pl.values()),
                    max_dP1=max(qu[n][1] - ql[n][1] for n in qu if n in ql),
                    max_dP2plus=max(sum(qu[n][2:]) - sum(ql[n][2:]) for n in qu if n in ql),
                    lower_given_u_end=pl[max(pl)])
    # truncation
    res["truncation"] = {}
    for var in ("emit", "main"):
        if P.has(1, 2, var) and P.has(1, 3, var):
            worst = 0.0
            for prep in ("u", "l"):
                a, b = P.run(1, 2, var, prep), P.run(1, 3, var, prep)
                ra = {r["n"]: r for r in a["records"]}
                for r in b["records"]:
                    for si in range(len(r["st"])):
                        for k, v in r["st"][si]["levels"].items():
                            worst = max(worst, abs(v - ra[r["n"]]["st"][si]["levels"][k]))
            res["truncation"][f"L1_{var}_N2_vs_N3"] = worst
    for L in (1, 3):
        for var in ("emit", "main"):
            if P.has(L, 1, var) and P.has(L, 2, var):
                worst = 0.0
                for prep in ("u", "l"):
                    a, b = P.run(L, 1, var, prep), P.run(L, 2, var, prep)
                    ra = {r["n"]: r for r in a["records"]}
                    for r in b["records"]:
                        if r["n"] in ra:
                            for si in range(len(r["st"])):
                                for k, v in r["st"][si]["levels"].items():
                                    worst = max(worst, abs(v - ra[r["n"]]["st"][si]["levels"][k]))
                res["truncation"][f"L{L}_{var}_N1_vs_N2"] = worst
    norm_loss = {}
    for k, v in P.d.items():
        if k.startswith("run_") and v["N"] == 2:
            norm_loss[k] = 1 - v["records"][-1]["norm"]
    res["truncation"]["norm_loss_N2_max"] = max(norm_loss.values())
    res["truncation"]["norm_loss_N2_worst_run"] = max(norm_loss, key=norm_loss.get)

    res["criteria"] = criteria(res, P)
    (folder / "one_quantum.json").write_text(json.dumps(res, indent=1, default=float))
    print("one_quantum.json written;", sum(1 for v in res["criteria"].values() if v.get("pass") is True), "pass,",
          sum(1 for v in res["criteria"].values() if v.get("pass") is False), "fail,",
          sum(1 for v in res["criteria"].values() if v.get("pass") is None), "undecided")


def criteria(res, P):
    C = {}
    cen = res["census"]
    C["C1.1_band_identity"] = dict(
        value={L: dict(identity=c["band_identity_exact"], phi_max=c["phi_max"]) for L, c in cen.items()},
        **{"pass": all(c["band_identity_exact"] and c["phi_max"] < math.pi / 3 for c in cen.values())})
    C["C1.2_two_home_split"] = dict(
        value={L: dict(split_min=c["two_home"]["split_min"], split_max=c["two_home"]["split_max"],
                       phi_max=c["phi_max"], Emax=c["two_home"]["Emax"]) for L, c in cen.items()},
        **{"pass": all(c["two_home"]["split_min"] >= math.pi / 2 and c["two_home"]["split_min"] > c["phi_max"]
                       for c in cen.values())},
        note="As written the frozen-field splits must be at least pi/2. They fall short by up to "
             + "%.1e" % max(math.pi / 2 - c["two_home"]["split_min"] for c in cen.values())
             + " rad because the frozen-field reference drops the transverse part of each write; the closed-contact "
               "bound 2w >= pi/2 is exact. The band statement (split > phi_max) holds with margin "
             + "%.3f" % min(c["two_home"]["split_min"] - c["phi_max"] for c in cen.values()) + " rad.",
        intended={"pass": all(c["two_home"]["split_min"] > c["phi_max"] + 0.5 for c in cen.values()),
                  "post_hoc": True})
    C["C1.3_three_home_lines"] = dict(
        value={L: c["three_home"] for L, c in cen.items()},
        **{"pass": all(c["three_home"]["in_band_lines_per_station"][-1] == c["three_home"]["count"]
                       and len(c["three_home"]["in_band_lines_per_station"]) == 3 for c in cen.values())})
    if "L1" in cen and "registered_v4_path" in cen["L1"]:
        C["C1.3_registered_path"] = dict(value=cen["L1"]["registered_v4_path"],
                                         **{"pass": None}, note="report: both seams are bridges, zero coupling")
    # C2
    for key, e in res["emission"].items():
        L = int(key[1])
        N = int(key.split("_N")[1])
        if N == 1:
            continue
        thr = 0.5 if L == 1 else 0.3
        w, i = e["as_written"], e["intended"]
        C[f"C2.1_transition_{key}"] = dict(
            value=w["dP_lower"], **{"pass": w["dP_lower"] >= thr},
            note="As written dP_lower = P_A(l|u) - P_A(l|l) subtracts the lower preparation's own lower population "
                 "(about one), so it cannot be positive; this is a defect of the written definition.",
            intended={"value": i["P_A_lower_given_u"], "pass": i["P_A_lower_given_u"] >= thr, "n": i["n"],
                      "post_hoc": True})
        ratio_w = w["dP1"] / w["dP_lower"] if w["dP_lower"] else float("nan")
        ratio_i = i["dP1"] / i["P_A_lower_given_u"]
        C[f"C2.2_one_quantum_{key}"] = dict(
            value=dict(ratio=ratio_w, dP2plus=w["dP2plus"]),
            **{"pass": 0.9 <= ratio_w <= 1.1 and abs(w["dP2plus"]) <= 0.1 * abs(w["dP_lower"])},
            note="Fails as written for the reason of C2.1.",
            intended={"ratio": ratio_i, "dP2plus": i["dP2plus"],
                      "pass": 0.9 <= ratio_i <= 1.1 and abs(i["dP2plus"]) <= 0.1 * i["P_A_lower_given_u"],
                      "post_hoc": True})
        C[f"C2.3_contrast_{key}"] = dict(value=dict(P1_u=w["P1_u"], bound=1 / math.e),
                                         **{"pass": (w["P1_u"] > 1 / math.e) if L == 1 else None},
                                         intended={"P1_u": i["P1_u"]})
        C[f"C2.4_frequency_{key}"] = dict(
            value=dict(line=e["line"], centroid=w["centroid"], fraction=w["fraction_within_005"]),
            **{"pass": abs(w["centroid"] - e["line"]) <= 0.05 and w["fraction_within_005"] >= 0.5},
            intended=dict(centroid=i["centroid"], fraction=i["fraction_within_005"]))
        if "cascade" in e:
            C[f"C2.5_cascade_{key}"] = dict(value=e["cascade"], **{"pass": None})
    # C3
    for L in (1, 3):
        cone = res["cone"].get(f"L{L}", {})
        C[f"C3.1_cone_L{L}"] = dict(value={k: dict(n_first=v["n_first"], ring=v["ring"]) for k, v in cone.items()},
                                    **{"pass": all(v["n_first"] == v["ring"] + 2 for v in cone.values())})
        Ns = [N for N in (1, 2, 3) if f"L{L}_N{N}_main" in res["flight"]]
        nf = cone["main"]["n_first"]
        pre = {N: max(d for n, d in res["flight"][f"L{L}_N{N}_main"]["delta"] if 1 <= n < nf) for N in Ns}
        post = max(d for n, d in res["flight"][f"L{L}_N{Ns[-1]}_main"]["delta"] if n >= nf)
        post = max(post, res["flight"][f"L{L}_N{Ns[-1]}_main"]["max_S"])
        ok = all(pre[a] >= 10 * pre[b] for a, b in zip(Ns, Ns[1:])) and post >= 100 * pre[Ns[-1]]
        C[f"C3.2_cone_numerical_L{L}"] = dict(value=dict(pre_cone=pre, post_max=post), **{"pass": ok})
        thr = 0.2 if L == 1 else 0.02
        Nm = Ns[-1]
        m = res["flight"][f"L{L}_N{Nm}_main"]
        C[f"C3.3_transfer_L{L}"] = dict(value=dict(max_S=m["max_S"], N=Nm), **{"pass": m["max_S"] >= thr})
        C[f"C3.4_arrival_L{L}"] = dict(value=dict(n_first=nf, n_half=m["n_half"], n_peak=m["n_peak"]), **{"pass": None})
        Nd = max(N for N in (1, 2, 3) if f"L{L}_N{N}_det" in res["flight"]) if any(
            f"L{L}_N{N}_det" in res["flight"] for N in (1, 2, 3)) else None
        if Nd:
            d = res["flight"][f"L{L}_N{Nd}_det"]
            mm = res["flight"][f"L{L}_N{Nd}_main"]
            C[f"C3.5_resonance_L{L}"] = dict(value=dict(max_S_det=d["max_S"], max_S=mm["max_S"],
                                                        ratio=d["max_S"] / mm["max_S"]),
                                             **{"pass": d["max_S"] <= 0.1 * mm["max_S"]})
        Ns_ = [N for N in (2, 3) if f"L{L}_N{N}_swap" in res["flight"]]
        if Ns_:
            s = res["flight"][f"L{L}_N{Ns_[-1]}_swap"]
            mm = res["flight"][f"L{L}_N{Ns_[-1]}_main"]
            C[f"C3.7_swap_L{L}"] = dict(value=dict(max_S_A=s["max_S"], max_S_B=mm["max_S"], ratio=s["max_S"] / mm["max_S"]),
                                        **{"pass": 0.5 <= s["max_S"] / mm["max_S"] <= 2})
    C["C3.6_withheld_step"] = dict(**{"pass": None}, note="proof in NOTE.md; brute force in the check")
    C["C3.8_no_charge"] = dict(**{"pass": None}, note="structural; numerical part in the check")
    if "L1_N2_planted" in res["flight"]:
        p = res["flight"]["L1_N2_planted"]
        m = res["flight"]["L1_N2_main"]
        nf = res["cone"]["L1"]["main"]["n_first"]
        pre = max(d for n, d in p["delta"] if 1 <= n < nf)
        C["C3.9_planted_law"] = dict(value=dict(max_S=p["max_S"], v4_max_S=m["max_S"], pre_cone=pre),
                                     **{"pass": p["max_S"] <= 0.01 * m["max_S"] and pre > 1e-6})
    if "L1_N3_main" in res["flight"] and "delta_bare" in res["flight"]["L1_N3_main"]:
        b2 = dict(res["flight"]["L1_N2_main"]["delta_bare"])[1]
        b3 = dict(res["flight"]["L1_N3_main"]["delta_bare"])[1]
        C["C3.10_planted_detector"] = dict(value=dict(count1_N2=b2, count1_N3=b3), **{"pass": b2 < 10 * b3})
    # C4
    for L in (1, 3):
        thr = 0.05 if L == 1 else 0.01
        key = f"L{L}_N{3 if L == 1 else 2}"
        if key in res["coincidence"]:
            c = res["coincidence"][key]
            dec = c["P_B"] >= thr and c["P_C"] >= thr
            C[f"C4.1_coincidence_L{L}"] = dict(value=dict(g=c["g"], P_B=c["P_B"], P_C=c["P_C"], n_star=c["n_star"]),
                                               **{"pass": (c["g"] <= 0.5) if dec else None})
    if "classical_L1_N4" in res["coincidence"]:
        c = res["coincidence"]["classical_L1_N4"]
        C["C4.2_classical_control"] = dict(value=dict(g=c["g"], P_B=c["P_B"], P_C=c["P_C"]), **{"pass": c["g"] >= 0.8})
    if "L1_N2" in res["coincidence"] and "L1_N3" in res["coincidence"]:
        a, b = res["coincidence"]["L1_N2"]["g"], res["coincidence"]["L1_N3"]["g"]
        C["C4.3_coincidence_truncation"] = dict(value=dict(N2=a, N3=b), **{"pass": abs(a - b) <= 0.1})
    # C5
    for k, v in res["pair"].items():
        C[f"C5_two_home_{k}"] = dict(value=v, **{"pass": v["max_dP1"] <= 0.02})
    # C6
    t = res["truncation"]
    C["C6_truncation"] = dict(value=t, **{"pass": all(v <= 0.02 for k, v in t.items() if "N2_vs_N3" in k)
                                          and t["norm_loss_N2_max"] <= 0.02})
    return C
