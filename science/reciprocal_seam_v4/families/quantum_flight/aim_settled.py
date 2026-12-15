#!/usr/bin/env python3
"""Source and receivers of SETTLED.md: aim.py with the source replaced by the group nearest to the centre that gives up its
quantum fast enough (amplitude width at least LEAST per count).

    aim_settled.py REGION.npz OUT [--least .02]
"""
import argparse, json, math, sys
from pathlib import Path
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sla
import aim
import flight as fl
import qlight as q                                                   # found through flight.py


def widths(ch, least):
    """The groups in order of distance from the centre, with the width of each, up to the first that is fast enough."""
    co = fl.Coulomb(ch)
    S2 = ch.C @ sp.diags(1 / np.sqrt(ch.area))
    wmax = float(sla.eigsh((S2.T @ S2).tocsc(), k=1, return_eigenvectors=False)[0])
    band = (0.0, 2 * math.asin(q.H * math.sqrt(wmax) / 2))
    E0 = co.field(fl.Charges(ch.charge.astype(float)))
    G = fl.natural_groups(ch, 14)
    lev = [aim.levels_of(g, aim.group_statics(ch, co, g, E0), band) for g in G]
    out, T = [], 100
    for d, _, i in sorted((float(np.hypot(*ch.xy[g.homes[1]])), int(ch.keys[g.homes[1]]), i) for i, g in enumerate(G) if lev[i]):
        st = q.Station(ch, G[i].homes, "S"); st.word0 = G[i].word0
        run = fl.Run(ch, co, [st], 1, T, 110, fl.outside(ch, [st]))
        lv = run.levels[0]
        psi, a = run.prepare(["u"]), []
        for n in range(T + 1):
            if n:
                psi = run.count(psi, n)
            a.append(abs(np.vdot(lv["Vs"][n % lv["period"]][:, lv["idx"]["u"]], psi[:, 0])))
        a = np.array(a); ns = np.arange(T + 1); use = (ns >= 10) & (a > .3)
        out.append(dict(distance=d, homes=[int(ch.keys[h]) for h in G[i].homes], width=float(-2 * np.polyfit(ns[use], np.log(a[use]), 1)[0])))
        print("%.2f" % d, out[-1]["homes"], "width %.4f" % out[-1]["width"], flush=True)
        if out[-1]["width"] >= least:
            break
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("region"); ap.add_argument("out"); ap.add_argument("--least", type=float, default=.02)
    a = ap.parse_args()
    Path(a.out).mkdir(parents=True, exist_ok=True)
    ch = fl.Patch(a.region)
    near = widths(ch, a.least)
    (Path(a.out) / "widths.json").write_text(json.dumps(near, indent=1))
    slow = {tuple(x["homes"]) for x in near[:-1]}
    every = fl.natural_groups
    fl.natural_groups = lambda chart, reach: [g for g in every(chart, reach) if tuple(int(chart.keys[h]) for h in g.homes) not in slow]
    sys.argv = ["aim.py", a.region, a.out, "--shells", "8", "16", "24", "32", "--per-shell", "1"]
    aim.main()


if __name__ == "__main__":
    main()
