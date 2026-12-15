#!/usr/bin/env python3
"""Evaluate the criteria of METHOD.md from the parts.

    evaluate.py PARTS OUT.json

Cutoffs two and three on Level 1, and one and two on Level 3, were fixed in METHOD.md. Higher cutoffs were added after the
first evaluation had shown that up to a fifth of the probability leaves the space of three quanta; they are marked as an
extension. On Level 3 they come from reduced.py and end at count 60 or 100.
"""
import hashlib, itertools, json, sys
from pathlib import Path
import numpy as np

P = Path(sys.argv[1])
HERE = Path(__file__).resolve().parent
load = lambda n: json.loads((P / (n + ".json")).read_text())


def signal(level, N, ref, pair):
    """Own records of both groups: rows are counts, columns the homes; released and held arms."""
    b = load(f"both_L{level}_N{N}_{ref}_{pair[0]}_{pair[1]}")
    out = []
    for k, g in enumerate(pair):
        a = load(f"alone_L{level}_N{N}_{ref}_{g}" + (f"_{pair[1 - k]}" if ref == "far" else ""))
        X = np.array([r["p"][k] for r in b["records"]])
        Y = np.array([r["p"][0] for r in a["records"]])
        out.append((X, Y))
    return b, out


def summary(level, N, ref, pair):
    b, out = signal(level, N, ref, pair)
    per = []
    lim = b["ring"] + 2
    for k, (X, Y) in enumerate(out):
        D = X - Y
        n, h = np.unravel_index(np.argmax(np.abs(D)), D.shape)
        p, p2, d = float(X[n, h]), float(Y[n, h]), float(D[n, h])
        f = np.flatnonzero(np.abs(D).max(axis=1) >= .01)
        per.append(dict(group=pair[k], home_index=int(h), count=int(n), released=p, held=p2, signal=d,
                        copies=int(np.ceil(9 * (p * (1 - p) + p2 * (1 - p2)) / d ** 2)) if abs(d) > 1e-9 else None,
                        first_count=int(f[0]) if len(f) else None,
                        before_first_possible=float(np.abs(D[:lim]).max()),
                        largest_to_count={str(c): float(np.abs(D[:c + 1]).max()) for c in (20, 40, 60, 100, 200)}))
    return dict(pair=list(pair), ring=b["ring"], first_possible=lim, largest=max(abs(r["signal"]) for r in per), by_group=per,
                lost=float(1 - min(sum(r["quanta"]) for r in b["records"])),
                one_quantum_max=max(r["quanta"][1] for r in b["records"]),
                two_or_more_max=max(sum(r["quanta"][2:]) for r in b["records"]))


def extension(N, T, pair):
    """Level 3 at higher cutoffs, up to count T."""
    b = load(f"red_both_L3_N{N}_T{T}_{pair[0]}_{pair[1]}")
    D = []
    for k, g in enumerate(pair):
        a = load(f"red_alone_L3_N{N}_T{T}_{g}")
        X, Y = np.array([r["p"][k] for r in b["records"]]), np.array([r["p"][0] for r in a["records"]])
        D.append((X, Y))
    per = []
    for k, (X, Y) in enumerate(D):
        d = X - Y
        n, h = np.unravel_index(np.argmax(np.abs(d)), d.shape)
        p, p2 = float(X[n, h]), float(Y[n, h])
        f = np.flatnonzero(np.abs(d).max(axis=1) >= .01)
        per.append(dict(group=pair[k], home_index=int(h), count=int(n), released=p, held=p2, signal=float(d[n, h]),
                        copies=int(np.ceil(9 * (p * (1 - p) + p2 * (1 - p2)) / d[n, h] ** 2)), first_count=int(f[0]) if len(f) else None,
                        before_first_possible=float(np.abs(d[:b["ring"] + 2]).max()),
                        largest_to_count={str(c): float(np.abs(d[:c + 1]).max()) for c in (20, 40, 60, 80, 100) if c <= T}))
    return D, dict(pair=list(pair), ring=b["ring"], first_possible=b["ring"] + 2, cutoff=N, counts=T, largest=max(abs(r["signal"]) for r in per), by_group=per,
                   lost=float(1 - min(sum(r["quanta"]) for r in b["records"])), mean_quanta_at_end=sum(k * x for k, x in enumerate(b["records"][-1]["quanta"])),
                   patterns_kept=b["basis"]["modes_kept"], patterns=b["basis"]["modes"])


def difference(level, N1, N2, ref, pair):
    """Largest change of the signal, over all counts and homes, between two cutoffs."""
    a, b = signal(level, N1, ref, pair)[1], signal(level, N2, ref, pair)[1]
    return max(float(np.abs((x[0] - x[1]) - (y[0] - y[1])).max()) for x, y in zip(a, b))


def two_receivers(u, l, lo=40, hi=200):
    R = {x["n"]: np.array(x["BC"]) / x["norm"] for x in u["records"]}
    S = {x["n"]: np.array(x["BC"]) / x["norm"] for x in l["records"]}
    best = None
    for n in sorted(set(R) & set(S)):
        if not lo <= n <= hi:
            continue
        a, b = R[n], S[n]
        dB, dC = a.sum(1) - b.sum(1), a.sum(0) - b.sum(0)
        cov = (a - np.outer(a.sum(1), a.sum(0))) - (b - np.outer(b.sum(1), b.sum(0)))
        for i, j in itertools.product(range(a.shape[0]), range(a.shape[1])):
            pr = dB[i] * dC[j]
            if best is None or abs(pr) > best[0]:
                best = (abs(pr), n, i, j, float(dB[i]), float(dC[j]), float(cov[i, j]), float(1 + cov[i, j] / pr))
    _, n, i, j, b_, c_, cov, g = best
    return dict(count=n, home_B=i, home_C=j, change_B=b_, change_C=c_, covariance=cov, g=g,
                lost=float(1 - min(x["norm"] for x in u["records"])))


def have(name):
    return (P / (name + ".json")).exists()


def main():
    g = load("groups_L1")
    pairs = [p["pair"] for p in g["pairs"]]
    res = dict(law="reciprocal_seam_v4", manifest={"1": g["manifest_sha256"]}, background={"1": g["background"]}, band={"1": g["band"]},
               groups={"1": g["groups"]}, method_sha256=hashlib.sha256((HERE / "METHOD.md").read_bytes()).hexdigest())
    cut = {ref: [N for N in (2, 3, 4, 5, 6) if all(have(f"both_L1_N{N}_{ref}_{i}_{j}") for i, j in pairs)] for ref in ("archive", "far")}
    L1 = {ref: {N: [summary(1, N, ref, p) for p in pairs] for N in cut[ref]} for ref in cut}
    res["level1"] = L1
    res["cutoff_change"] = {ref: {f"{a}-{b}": [difference(1, a, b, ref, p) for p in pairs] for a, b in zip(cut[ref], cut[ref][1:])} for ref in cut}
    res["trio"] = {N: two_receivers(load(f"trio_L1_N{N}_u"), load(f"trio_L1_N{N}_l")) for N in (2, 3, 4) if have(f"trio_L1_N{N}_u") and have(f"trio_L1_N{N}_l")}
    res["wave"] = {N: two_receivers(load(f"wave_L1_N{N}_on"), load(f"wave_L1_N{N}_off"), 0, 10 ** 9) for N in (3, 4)}
    if have("groups_L3"):
        G = load("groups_L3")
        res["manifest"]["3"], res["background"]["3"], res["band"]["3"] = G["manifest_sha256"], G["background"], G["band"]
        cand = sorted((abs(G["groups"][i]["lines"][0] - G["groups"][j]["lines"][0]), G["groups"][i]["homes"], G["groups"][j]["homes"], [i, j])
                      for p in G["pairs"] if p["ring"] <= 3 for i, j in [p["pair"]] if G["groups"][i]["lines"] and G["groups"][j]["lines"])[:3]
        chosen = [c[3] for c in cand]
        res["groups"]["3"] = {str(i): G["groups"][i] for p in chosen for i in p}
        res["level3_selected"] = [dict(pair=c[3], line_difference=c[0]) for c in cand]
        Ns = [N for N in (1, 2, 3) if all(have(f"both_L3_N{N}_archive_{i}_{j}") for i, j in chosen)]
        res["level3"] = {N: [summary(3, N, "archive", p) for p in chosen] for N in Ns}
        res["level3_cutoff_change"] = {f"{a}-{b}": [difference(3, a, b, "archive", p) for p in chosen] for a, b in zip(Ns, Ns[1:])}
        res["level3_extension"] = []
        for T in (60, 100):
            for p in chosen:
                last = None
                for N in (3, 4, 5, 6):
                    if not have(f"red_both_L3_N{N}_T{T}_{p[0]}_{p[1]}"):
                        continue
                    D, rec = extension(N, T, p)
                    if last is not None:
                        rec["change_from_cutoff_below"] = max(float(np.abs((a[0] - a[1]) - (b[0] - b[1])).max()) for a, b in zip(D, last))
                    last = D
                    res["level3_extension"].append(rec)
    big = lambda rows, t: sum(r["largest"] >= t for r in rows)
    rel = lambda ref, a, b: [abs(x["largest"] - y["largest"]) / y["largest"] for x, y in zip(L1[ref][a], L1[ref][b])]
    pre = lambda ref, N: [max(r["before_first_possible"] for r in s["by_group"]) for s in L1[ref][N]]
    top, ftop = cut["archive"][-1], cut["far"][-1]
    V = {}
    V["R1"] = dict(fixed=dict(cutoff=3, pairs=big(L1["archive"][3], .05), of=len(pairs)), extension=dict(cutoff=top, pairs=big(L1["archive"][top], .05), of=len(pairs)))
    V["R1"]["passes"] = 2 * V["R1"]["fixed"]["pairs"] >= len(pairs) and 2 * V["R1"]["extension"]["pairs"] >= len(pairs)
    if "level3" in res:
        top3 = max(res["level3"])
        V["R2"] = dict(fixed=dict(cutoff=top3, largest=[s["largest"] for s in res["level3"][top3]], lost=[s["lost"] for s in res["level3"][top3]]),
                       extension=[{k: r.get(k) for k in ("pair", "cutoff", "counts", "largest", "lost", "change_from_cutoff_below")} for r in res["level3_extension"]])
        V["R2"]["passes_as_written"] = max(V["R2"]["fixed"]["largest"]) >= .01
    V["R3"] = dict(largest_before={f"{ref} {N}": max(pre(ref, N)) for ref in cut for N in cut[ref]},
                   least_factor_2_to_3={ref: min(a / b for a, b in zip(pre(ref, 2), pre(ref, 3)) if b > 1e-12) for ref in cut})
    V["R3"]["passes"] = all(x <= 1e-2 for x in V["R3"]["largest_before"].values()) and min(V["R3"]["least_factor_2_to_3"].values()) >= 5
    V["R4"] = {f"{ref} {a}-{b}": dict(largest_relative_change=max(rel(ref, a, b)), pairs_within_20_percent=sum(x <= .2 for x in rel(ref, a, b)))
               for ref in cut for a, b in zip(cut[ref], cut[ref][1:])}
    V["R4"]["passes"] = V["R4"]["archive 2-3"]["largest_relative_change"] <= .2
    V["R5"] = dict(fixed=dict(cutoff=3, pairs=big(L1["far"][3], .05)), extension=dict(cutoff=ftop, pairs=big(L1["far"][ftop], .05)), of=len(pairs))
    V["R5"]["passes"] = 2 * V["R5"]["fixed"]["pairs"] >= len(pairs) and 2 * V["R5"]["extension"]["pairs"] >= len(pairs)
    V["R6"] = dict(g={N: r["g"] for N, r in res["trio"].items()}, passes=res["trio"][3]["g"] < .5)
    V["R6b"] = dict(g={N: r["g"] for N, r in res["wave"].items()}, passes=all(r["g"] >= .9 for r in res["wave"].values()))
    res["verdicts"] = V
    if len(sys.argv) > 2:
        Path(sys.argv[2]).write_text(json.dumps(res, indent=1))
    for ref in cut:
        for N in cut[ref][-2:]:
            print(ref, "cutoff", N)
            for s in L1[ref][N]:
                print("  ", s["pair"], "ring", s["ring"], "largest %.3f" % s["largest"], [(r["group"], r["home_index"], r["count"], round(r["signal"], 3), r["copies"], r["first_count"], "%.0e" % r["before_first_possible"]) for r in s["by_group"]], "lost %.4f" % s["lost"], "one %.2f two+ %.2f" % (s["one_quantum_max"], s["two_or_more_max"]))
        print("  change of the signal between cutoffs", {k: "%.3f" % max(v) for k, v in res["cutoff_change"][ref].items()})
    if "level3" in res:
        for N in res["level3"]:
            print("Level 3 cutoff", N)
            for s in res["level3"][N]:
                print("  ", s["pair"], "ring", s["ring"], "largest %.4f" % s["largest"], [(r["group"], r["home_index"], r["count"], round(r["signal"], 4), r["copies"], r["first_count"], "%.0e" % r["before_first_possible"]) for r in s["by_group"]], "lost %.4f" % s["lost"], "one %.3f" % s["one_quantum_max"])
        print("  change", res["level3_cutoff_change"])
        for s in res["level3_extension"]:
            print("  ext", s["pair"], "ring", s["ring"], "cutoff", s["cutoff"], "counts", s["counts"], "largest %.4f" % s["largest"], [(r["group"], r["home_index"], r["count"], round(r["signal"], 4), r["copies"], r["first_count"], "%.0e" % r["before_first_possible"]) for r in s["by_group"]], "lost %.4f" % s["lost"], "change", s.get("change_from_cutoff_below"), "patterns", s["patterns_kept"])
    print(json.dumps(V, indent=1))


if __name__ == "__main__":
    main()
