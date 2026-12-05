#!/usr/bin/env python3
"""Largest margin of a flat chart of a recorded order, over every number of chart directions.

A flat chart gives each record a chart time equal to its version and a place along some
chart directions. It fits when every ordered pair lies inside the cone and every unordered
pair outside it. Put the first record at the origin and let G be the Gram matrix of the
other places. Then every squared separation is linear in G, and a chart with any number of
directions exists exactly when some positive semidefinite G gives

    separation^2 <= gap^2 - t   on every ordered pair,
    separation^2 >= gap^2 + t   on every unordered pair,

with t > 0, where gap is the difference of the two versions. The script maximises t with a
conic solver. A positive t proves nothing by itself: the script cuts the solution to its
leading directions, rounds the places to integers and scores every pair in exact integer
arithmetic. The chart it writes is the proof. The dual weights of the solver bound t from
above, so a largest margin of zero means that no chart separates the pairs strictly in any
number of directions.

The input is a JSON file with `events_owner_offset_and_version` and
`covers_earlier_later_indices`, as `tools/causal-set.mjs events` or `chart` writes it.
Needs numpy, scipy and scs.
"""
import argparse, json, sys
try:
    import numpy as np, scipy.sparse as sp, scs
except ImportError as missing:
    sys.exit(f"This script needs numpy, scipy and scs ({missing.name} is missing). Install them with: python3 -m pip install numpy scipy scs")


def order_of(record):
    events = record["events_owner_offset_and_version"]; n = len(events); below = [0] * n
    covers = record["covers_earlier_later_indices"]
    changed = True
    while changed:
        changed = False
        for a, b in covers:
            if a == b: raise SystemExit("A link joins a record to itself.")
            new = below[b] | below[a] | (1 << a)
            if new != below[b]: below[b] = new; changed = True
    if any(below[i] >> i & 1 for i in range(n)): raise SystemExit("The links close a cycle.")
    version = [v for _, v in events]
    ordered = [[bool(below[max(i, j)] >> min(i, j) & 1) or bool(below[min(i, j)] >> max(i, j) & 1) for j in range(n)] for i in range(n)]
    return n, version, ordered


def largest_margin(n, version, ordered, eps):
    m = n - 1
    at = lambda a, b: (min(a, b) * (2 * m - min(a, b) + 1)) // 2 + (max(a, b) - min(a, b))
    count = m * (m + 1) // 2; margin = count
    rows, cols, vals, bound = [], [], [], []
    for i in range(n):
        for j in range(i + 1, n):
            sign = 1.0 if ordered[i][j] else -1.0; r = len(bound)
            terms = [(at(j - 1, j - 1), 1.0)] if i == 0 else [(at(i - 1, i - 1), 1.0), (at(j - 1, j - 1), 1.0), (at(i - 1, j - 1), -2.0)]
            for k, v in terms: rows.append(r); cols.append(k); vals.append(sign * v)
            rows.append(r); cols.append(margin); vals.append(1.0)
            bound.append(sign * float((version[j] - version[i]) ** 2))
    pairs = len(bound)
    rows.append(pairs); cols.append(margin); vals.append(1.0); bound.append(1.0)   # t <= 1 keeps the problem bounded
    scale = np.ones(count)
    for a in range(m):
        for b in range(a + 1, m): scale[at(a, b)] = np.sqrt(2.0)
    rows += list(range(pairs + 1, pairs + 1 + count)); cols += list(range(count)); vals += list(-scale)
    A = sp.csc_matrix((vals, (rows, cols)), shape=(pairs + 1 + count, count + 1))
    cost = np.zeros(count + 1); cost[margin] = -1.0
    solution = scs.SCS(dict(A=A, b=np.array(bound + [0.0] * count), c=cost), dict(l=pairs + 1, s=[m]),
                       eps_abs=eps, eps_rel=eps, max_iters=2_000_000, verbose=False).solve()
    if solution["info"]["status"] != "solved": raise SystemExit("The solver stopped with status " + solution["info"]["status"] + ".")
    G = np.zeros((m, m))
    for a in range(m):
        for b in range(a, m): G[a, b] = G[b, a] = solution["x"][at(a, b)]
    weights = np.maximum(solution["y"][:pairs], 0)
    signs = np.array([1.0 if ordered[i][j] else -1.0 for i in range(n) for j in range(i + 1, n)])
    gaps = np.array([float((version[j] - version[i]) ** 2) for i in range(n) for j in range(i + 1, n)])
    return float(solution["x"][margin]), float((weights * signs * gaps).sum() / weights.sum()), G, solution["info"]["iter"]


def agreement(points, ordered):
    """Exact integer score of a chart, with the fields of the collider's chartAgreement."""
    n = len(points); out = dict(pairs=0, agree=0, timelikeOrdered=0, spacelikeUnordered=0, lightlikeOrdered=0, lightlikeUnordered=0, misses=0)
    for i in range(n):
        for j in range(i + 1, n):
            t = points[j][0] - points[i][0]; s = t * t - sum((points[j][k] - points[i][k]) ** 2 for k in range(1, len(points[i])))
            out["pairs"] += 1
            if s > 0: out["timelikeOrdered" if ordered[i][j] and t > 0 else "misses"] += 1
            elif s < 0: out["misses" if ordered[i][j] else "spacelikeUnordered"] += 1
            elif not ordered[i][j] and t != 0: out["lightlikeUnordered"] += 1
            elif ordered[i][j] and t > 0: out["lightlikeOrdered"] += 1
            else: out["misses"] += 1
    out["agree"] = out["timelikeOrdered"] + out["spacelikeUnordered"]
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("order", help="order or chart experiment file")
    parser.add_argument("--unit", type=int, default=100000, help="chart units per version (default 100000)")
    parser.add_argument("--eps", type=float, default=1e-9, help="solver tolerance")
    parser.add_argument("--title", help="title of the experiment file")
    parser.add_argument("--output", help="write the experiment file with the found chart there")
    args = parser.parse_args()
    record = json.load(open(args.order)); n, version, ordered = order_of(record)
    t, dual, G, iterations = largest_margin(n, version, ordered, args.eps)
    w, q = np.linalg.eigh(G); rank = np.argsort(-w); w, q = w[rank], q[:, rank]
    chart = None
    for directions in range(1, n):
        places = np.vstack([np.zeros(directions), q[:, :directions] * np.sqrt(np.maximum(w[:directions], 0))])
        points = [[args.unit * version[i]] + [int(round(args.unit * places[i, k])) for k in range(directions)] + [0] * max(0, 3 - directions) for i in range(n)]
        score = agreement(points, ordered)
        if score["agree"] == score["pairs"]:
            chart = dict(space=directions, found=True, unit=args.unit, time="version times unit", points=points, agreement=score,
                         search=dict(method="largest margin over every number of chart directions, cut to its leading directions and rounded",
                                     largest_margin=round(t, 9), dual_bound=round(dual, 9), solver="scs " + scs.__version__, tolerance=args.eps, iterations=iterations))
            break
    summary = dict(records=n, largest_margin=t, dual_bound=dual, exact_chart_directions=chart["space"] if chart else None)
    if args.output:
        if not chart: raise SystemExit("No exact chart came out of the solution. Largest margin " + repr(t) + ".")
        record["charts"] = [chart]
        if args.title: record["title"] = args.title
        json.dump(record, open(args.output, "w"), separators=(",", ":"), ensure_ascii=False); open(args.output, "a").write("\n")
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
