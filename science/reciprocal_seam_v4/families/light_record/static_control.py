#!/usr/bin/env python3
"""Control made after the runs: how much does a home's own record change when the lower of the other group only rests at
another of its three homes? No group is released but the one that is read, so nothing is sent.

    static_control.py ARCHIVE OUT.json [--N 3 --horizon 200]
"""
import argparse, itertools, json, time
from pathlib import Path
import numpy as np
import light_record as lr
import qlight as q
import one_quantum as oq


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("archive"); ap.add_argument("out"); ap.add_argument("--N", type=int, default=3); ap.add_argument("--horizon", type=int, default=200)
    a = ap.parse_args()
    t0 = time.time()
    env = oq.environment(a.archive, 1)
    load, charge = lr.archive_charges(a.archive, 1)
    G = lr.natural_groups(env, load, charge)
    rows = []
    for i, j in itertools.combinations(range(len(G)), 2):
        if not lr.allowed(env, G[i], G[j]):
            continue
        for x, y in ((i, j), (j, i)):                                 # x is released and read, the lower of y rests at one of its homes
            P = []
            for k in range(3):
                c = np.array(charge, dtype=int).copy()
                c[list(G[y].homes)] = 0
                c[G[y].homes[k]] = -3
                rec = lr.release(env, [G[x]], a.N, c, "archive", a.horizon)
                P.append([r["p"][0] for r in rec])
            P = np.array(P)                                           # positions x counts x homes
            D = P.max(0) - P.min(0)
            rows.append(dict(read=x, resting=y, ring=q.station_ring(env["ch"], G[x], G[y], env["FD"]), largest=float(D.max()), at=int(D.max(1).argmax()),
                             to_count={str(n): float(D[:n + 1].max()) for n in (20, 40, 60, 100, 200)}))
            print(x, y, rows[-1]["ring"], "%.4f at %d" % (rows[-1]["largest"], rows[-1]["at"]), {k: round(v, 4) for k, v in rows[-1]["to_count"].items()}, round(time.time() - t0), "s", flush=True)
    Path(a.out).write_text(json.dumps(dict(level=1, N=a.N, counts=a.horizon, manifest_sha256=env["w"]["manifest_sha256"], made="after the runs of METHOD.md", rows=rows), indent=1))


if __name__ == "__main__":
    main()
