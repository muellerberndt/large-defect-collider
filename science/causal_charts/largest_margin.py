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
arithmetic. The chart it writes is the proof.

The bound on t from above does not rest on the solver either. Any nonnegative weights on the
pairs bound the margin of every chart, as `certified_bound` shows, and the script evaluates
that bound for the dual weights the solver returns. A bound of 1e-8 says that no chart, in
any number of directions, separates the pairs from the cone by more than 1e-8. It does not
say that a chart with a smaller positive margin is absent: that statement is as fine as the
arithmetic of the solve, which is floating point.

The input is a JSON file with `events_owner_offset_and_version` and
`covers_earlier_later_indices`, as `tools/causal-set.mjs events` or `chart` writes it.
Needs numpy, scipy and scs.
"""
import argparse, json, os, sys

np = sp = scs = None


def packages():
    """Load the numerical packages when a solve is asked for, so the help text needs none of them."""
    global np, sp, scs
    try:
        import numpy, scipy.sparse, scs as solver
    except ImportError as missing:
        sys.exit(f"This script needs numpy, scipy and scs ({missing.name} is missing). Install them with: python3 -m pip install numpy scipy scs")
    np, sp, scs = numpy, scipy.sparse, solver


def order_of(record):
    """The versions and the order of a record file. Refuses what is no recorded order."""
    if not isinstance(record, dict) or not isinstance(record.get("events_owner_offset_and_version"), list) or not isinstance(record.get("covers_earlier_later_indices"), list):
        raise SystemExit("The file holds no events_owner_offset_and_version and covers_earlier_later_indices. Write one with: node tools/causal-set.mjs events --output FILE")
    events = record["events_owner_offset_and_version"]; n = len(events); below = [0] * n
    covers = record["covers_earlier_later_indices"]
    if n < 2: raise SystemExit("A chart needs at least two records.")
    whole = lambda x: isinstance(x, int) and not isinstance(x, bool)
    if any(not isinstance(e, list) or len(e) != 2 or not whole(e[1]) or e[1] < 0 for e in events):
        raise SystemExit("Every event is a pair of an owner and a whole version.")
    for link in covers:
        if not isinstance(link, list) or len(link) != 2 or not all(whole(x) and 0 <= x < n for x in link):
            raise SystemExit("A link names a record outside the file.")
        # The chart time of a record is its version, so a link must lead to a greater version.
        if events[link[1]][1] <= events[link[0]][1]:
            raise SystemExit("A link runs to a record with no greater version. The chart time of a record is its version.")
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
    return float(solution["x"][margin]), certified_bound(n, version, ordered, solution["y"][:pairs]), G, solution["info"]["iter"]


def certified_bound(n, version, ordered, weights):
    """An upper bound on the margin of every chart, from any nonnegative weights on the pairs.

    Every pair of a chart with margin t obeys  sign * separation^2 <= sign * gap^2 - t,  with sign +1 on an
    ordered pair and -1 on an unordered one. Weighted with weights that sum to one and added over the pairs,
    the left side is <Y, X>, where X is the Gram matrix of the places and
    Y = sum of weight * sign * (e_i - e_j)(e_i - e_j)^T. If Y + shift * I is positive definite, then
    <Y, X> >= -shift * trace(X), because X is positive semidefinite. With the first record at the origin and
    below every other record, the squared distance of a record from the origin is at most its squared gap to
    the first record, so trace(X) is at most the sum of those squared gaps. Therefore

        t <= sum of weight * sign * gap^2 + shift * trace bound

    for every chart in every number of directions. The weights need not be optimal for this to hold. A
    Cholesky factorisation shows that Y + shift * I is positive definite, and tools/verify-causal-tools.mjs
    repeats that factorisation for the saved weights.
    """
    w = np.maximum(np.asarray(weights, dtype=float), 0.0); total = float(w.sum())
    if not total > 0: return dict(bound=None, reason="the solver returned no weights")
    if not all(ordered[0][j] and version[j] > version[0] for j in range(1, n)):
        return dict(bound=None, reason="the first record does not lie below every other record")
    w = w / total
    listed = [(i, j) for i in range(n) for j in range(i + 1, n)]
    keep = [k for k in range(len(listed)) if w[k] > 1e-13]
    saved = [[listed[k][0], listed[k][1], float(f"{w[k]:.12g}")] for k in keep]
    scale = sum(x for _, _, x in saved); saved = [[i, j, x / scale] for i, j, x in saved]
    Y = np.zeros((n, n)); weighted = 0.0
    for i, j, x in saved:
        s = x if ordered[i][j] else -x
        Y[i, i] += s; Y[j, j] += s; Y[i, j] -= s; Y[j, i] -= s
        weighted += s * float((version[j] - version[i]) ** 2)
    shift = 1.25 * max(0.0, -float(np.linalg.eigvalsh(Y)[0])) + 2e-11
    while True:
        try: np.linalg.cholesky(Y + shift * np.eye(n)); break
        except np.linalg.LinAlgError: shift *= 2
    trace = float(sum((version[j] - version[0]) ** 2 for j in range(1, n)))
    return dict(bound=weighted + shift * trace, weighted_gaps=weighted, shift=shift, trace_bound=trace, weights=saved)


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
    parser.add_argument("--certificate", help="write the weights that prove the bound there")
    args = parser.parse_args()
    if not args.eps > 0: raise SystemExit("--eps is a positive tolerance.")
    if args.unit < 1: raise SystemExit("--unit is a positive whole number of chart units per version.")
    try:
        with open(args.order) as file: record = json.load(file)
    except OSError as problem: raise SystemExit(f"Cannot read {args.order}: {problem.strerror}.")
    except ValueError: raise SystemExit(f"{args.order} is no JSON file.")
    for path in (args.output, args.certificate):
        if path and not os.access(os.path.dirname(os.path.abspath(path)), os.W_OK): raise SystemExit(f"Cannot write {path}.")
    n, version, ordered = order_of(record)
    packages()
    t, certificate, G, iterations = largest_margin(n, version, ordered, args.eps)
    dual = certificate["bound"]
    if dual is None: raise SystemExit("No bound on the margin: " + certificate["reason"] + ".")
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
    summary = dict(records=n, largest_margin=t, dual_bound=dual, exact_chart_directions=chart["space"] if chart else None,
                   bound_certificate=dict(weighted_gaps=certificate["weighted_gaps"], shift=certificate["shift"], trace_bound=certificate["trace_bound"], weights=len(certificate["weights"])),
                   reading="No chart of these records, in any number of chart directions, has a margin above dual_bound. The solver's value largest_margin is a floating-point result. An exact chart, where one is written, is scored on every pair in whole numbers.")
    if args.output:
        if not chart: raise SystemExit("No exact chart came out of the solution. Largest margin " + repr(t) + ".")
        record["charts"] = [chart]
        if args.title: record["title"] = args.title
        json.dump(record, open(args.output, "w"), separators=(",", ":"), ensure_ascii=False); open(args.output, "a").write("\n")
    if args.certificate:
        with open(args.certificate, "w") as file:
            json.dump(dict(records=n, dual_bound=dual, weighted_gaps=certificate["weighted_gaps"], shift=certificate["shift"], trace_bound=certificate["trace_bound"],
                           weights_first_second_weight=certificate["weights"]), file, separators=(",", ":")); file.write("\n")
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
