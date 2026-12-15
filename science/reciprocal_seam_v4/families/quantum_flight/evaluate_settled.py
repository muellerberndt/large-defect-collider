#!/usr/bin/env python3
"""Readings and criteria of SETTLED.md for one region.

    evaluate_settled.py OUT RESULT.json

P(h; n) is the chance that home h of the receiver records "I hold the lower" after count n, divided by the probability that
the calculation keeps. With the source released (R) or held (H) and the link between the groups full, static or none:
    total   T = (R - H)_full   - (R - H)_none
    static  C = (R - H)_static - (R - H)_none
    light   L = T - C = (R - H)_full - (R - H)_static
The difference (R - H)_none is zero in an exact calculation.
"""
import argparse, hashlib, json
from pathlib import Path
import numpy as np

SPEED = .522                                     # fastest published speed of long waves on the archived slice, face spacings per count


def load(d, arm, link, N, r, T=240):
    p = d / f"settled_{arm}_{link}_N{N}_T{T}_r{r}.json"
    if not p.exists():
        return None
    x = json.loads(p.read_text())
    k = np.array([sum(y["quanta"]) for y in x["records"]])
    return dict(p=np.array([y["st"][1]["p"] for y in x["records"]]) / k[:, None], kept=k, quanta=np.array([y["quanta"] for y in x["records"]]) / k[:, None])


def peak(Z):
    m = np.abs(Z).max(axis=1)
    n = int(m.argmax())
    return float(m[n]), n, int(np.abs(Z[n]).argmax())


def start(Z, share=.1):
    """First count, between counts by interpolation, at which the largest change over the three homes passes a share of its maximum."""
    m = np.abs(Z).max(axis=1)
    n = int(np.flatnonzero(m >= share * m.max())[0])
    return float(n) if n == 0 else float(n - 1 + (share * m.max() - m[n - 1]) / (m[n] - m[n - 1]))


def ranks(v):
    return np.argsort(np.argsort(v)).astype(float)


def criteria(rows):
    """The five limits of SETTLED.md, read on L with three quanta in the released arms."""
    three = {g["receiver"]: g["three_quanta"] for g in rows if "three_quanta" in g}
    heard = [g for g in rows if g["receiver"] in three and three[g["receiver"]]["light"] >= .003]
    c = {"1 the record answers": dict(heard=len(heard), of=len(rows), holds=len(heard) >= 3),
         "2 it comes with the field": dict(least_ratio=min([three[g["receiver"]]["light"] / max(g["static"], 1e-12) for g in heard], default=0)),
         "3 not before light": dict(largest=max(x["before_light"] for x in three.values())),
         "4 later when farther": dict(rank_correlation=float(np.corrcoef(ranks([g["distance"] for g in rows if g["receiver"] in three]), ranks([x["start"] for x in three.values()]))[0, 1])),
         "5 cutoff": dict(largest_share=max([three[g["receiver"]]["largest_change"] / three[g["receiver"]]["light"] for g in heard], default=9))}
    c["2 it comes with the field"]["holds"] = c["2 it comes with the field"]["least_ratio"] >= 5
    c["3 not before light"]["holds"] = c["3 not before light"]["largest"] <= 1e-3
    c["4 later when farther"]["holds"] = c["4 later when farther"]["rank_correlation"] >= .8 - 1e-9
    c["5 cutoff"]["holds"] = c["5 cutoff"]["largest_share"] <= .5
    return c


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out"); ap.add_argument("result")
    a = ap.parse_args()
    d = Path(a.out)
    aim = json.loads((d / "aim.json").read_text())
    rows = []
    for r, g in enumerate(aim["receivers"]):
        x = {(arm, link): load(d, arm, link, 2, r) for arm in ("released", "held") for link in ("full", "static", "none")}
        if any(v is None for v in x.values()):
            continue
        D = {link: x["released", link]["p"] - x["held", link]["p"] for link in ("full", "static", "none")}
        T, C, L = D["full"] - D["none"], D["static"] - D["none"], D["full"] - D["static"]
        n = np.arange(len(T))
        size, at, h = peak(L)
        p, q = x["held", "full"]["p"][at, h], x["released", "full"]["p"][at, h]
        early = n <= g["distance"] / SPEED
        row = dict(receiver=r, distance=g["distance"], homes=g["homes"], lower_at=g["lower_at"], neutral=g["neutral"], priorities=g["priorities"],
                   light=size, at=at, home=g["homes"][h], held=float(p), released=float(q), copies=int(np.ceil(25 * (p * (1 - p) + q * (1 - q)) / L[at, h] ** 2)),
                   total=peak(T)[0], static=peak(C)[0], static_at_peak=float(np.abs(C[at]).max()), zero=peak(D["none"])[0],
                   start=start(L), before_light=float(np.abs(L[early]).max()), static_before_light=float(np.abs(C[early]).max()),
                   kept=[float(x["released", "full"]["kept"][-1]), float(x["held", "full"]["kept"][-1])])
        R3, S3 = load(d, "released", "full", 3, r), load(d, "released", "static", 3, r)
        if R3 and S3:
            L3 = R3["p"] - S3["p"] - (x["held", "full"]["p"] - x["held", "static"]["p"])
            s3, a3, h3 = peak(L3)
            row["three_quanta"] = dict(light=s3, at=a3, home=g["homes"][h3], start=start(L3), before_light=float(np.abs(L3[early]).max()), largest_change=float(np.abs(L3 - L).max()),
                                       correlation=float(np.corrcoef(L3.ravel(), L.ravel())[0, 1]), kept=float(R3["kept"][-1]))
            row["curve_three"] = [[round(float(v), 6) for v in L3[:, j]] for j in range(3)]
        row["curve"] = dict(light=[[round(float(v), 6) for v in L[:, j]] for j in range(3)], static=[[round(float(v), 6) for v in C[:, j]] for j in range(3)])
        rows.append(row)
        t = row.get("three_quanta", {})
        print("%2d d %.1f light %.4f at %d (record %.3f -> %.3f, %d copies) static %.4f zero %.4f total %.4f | start %.0f before light %.1e | three quanta %.4f at %s start %s change %.4f corr %.3f kept %.2f -> %.2f" % (
            r, g["distance"], size, at, p, q, row["copies"], row["static"], row["zero"], row["total"], row["start"], row["before_light"],
            t.get("light", np.nan), t.get("at"), round(t["start"]) if t else None, t.get("largest_change", np.nan), t.get("correlation", np.nan), row["kept"][0], t.get("kept", np.nan)))
    crit = criteria(rows)
    for k, v in crit.items():
        print("HOLDS" if v["holds"] else "FAILS", k, {i: j for i, j in v.items() if i != "holds"})
    res = dict(criteria=crit, region=aim["window"], manifest=aim["manifest"], fingerprint=aim["fingerprint"], patch_sha256=aim["patch_sha256"], source=aim["source"], receivers=rows,
               programs={f: hashlib.sha256((Path(__file__).resolve().parent / f).read_bytes()).hexdigest() for f in ("settled.py", "evaluate_settled.py", "flight.py", "aim.py")})
    Path(a.result).write_text(json.dumps(res, indent=1, default=lambda v: v.item()))


if __name__ == "__main__":
    main()
