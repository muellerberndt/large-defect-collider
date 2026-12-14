"""Independent check of group_release.json by different constructions. See NOTE.md.

1. Archive: re-read every prepared group (placements and extended sample) with memory maps
   of the full native files, not the Window reader. Redo enrolment, loads, ranks, charges,
   labels, the vacant cluster, R and the exterior contacts. Confirm the listed witnesses and
   the candidates that the audit fix moved to "incomplete neighbourhood".
2. Trees: enumerate words combinatorially, take every flux from Gauss on the subtree,
   exponentiate each layer's full generator by its eigendecomposition, and read the cut from
   fluxes. This covers P_J, P_I, the spans of C2, every colour assignment, the supplied
   fields, the parked blank, the price-off background, the alternative schedule, the
   placements and the extended sample. Replay P_J and P_I with the registered dynamics.Sector.
3. Supplied path: sparse expm_multiply on the full path for counts 0 to 12: P_J, P_I, spans,
   centres, kept spacing, prices, the separated control from single releases, the cone slopes,
   and the static link prices from a closed formula. A joint far-apart release for the pairs.
4. Positive control of the group reader: the rigid carrier by closed-form two-by-two blocks,
   the attraction by eigendecompositions of the dense generator.
5. Ring: closed-form single-member bands against numerical Bloch matrices; the 40-home
   spectrum from words, dense exponentials of each layer and translation projectors; the
   dynamic ring test by sparse exponentials in the word basis.

Not recomputed here: the enumeration order and the reason counts of the selection (the audit
reproduced them with its own enumeration), the colour classes on the path, and the spectra on
the 60- and 80-home rings.
"""

import argparse
import json
import os
import sys
from collections import deque
from hashlib import sha256
from itertools import permutations, product
from math import pi
from pathlib import Path
from struct import pack

import numpy as np
from scipy.linalg import expm, schur
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import expm_multiply

G = pi / 4
Q = (0, 1, 1, 1, 0, -3)
SEED = 2026120202
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
N_OWNERS = 296040529
SIZE = 65536
TOL = 1e-10
COUNTS = 12
DENSE_LIMIT = 400


def need(ok, what):
    if not ok:
        raise SystemExit(f"CHECK FAILED: {what}")


def close(a, b, tol=TOL):
    a, b = np.asarray(a, float), np.asarray(b, float)
    return a.shape == b.shape and float(np.max(abs(a - b))) < tol


def window(x):
    return float(np.mean([x[n] for n in range(2, 9)]))


def digest(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


# ---------------------------------------------------------------- 1. archive rows


class Rows:
    def __init__(self, run):
        m = run / "material"
        self.rows = np.memmap(m / "rows.u8", "u1", "r", shape=(N_OWNERS, 48))
        self.keys = np.memmap(m / "keys.u64", "<u8", "r", shape=(N_OWNERS,))
        self.nb = np.memmap(m / "neighbors.u32", "<u4", "r", shape=(N_OWNERS, 3))
        self.rev = np.memmap(m / "reverse.u8", "u1", "r", shape=(N_OWNERS, 3))
        self.core = np.memmap(m / "core-mask.u8", "u1", "r", shape=(N_OWNERS,))
        self.el = np.memmap(m / "electric.i8", "i1", "r", shape=(N_OWNERS, 8))

    def rank(self, i, s):
        return int(self.rows[i, 8 + 2 * s]) | int(self.rows[i, 9 + 2 * s]) << 8

    def bridge(self, i, s):
        """Enrolled quiet bridge from i through slot s, read from both raw rows."""
        j, t = int(self.nb[i, s]), int(self.rev[i, s])
        if j >= N_OWNERS or not self.core[j] or not self.core[i]:
            return None
        need(int(self.nb[j, t]) == i and int(self.rev[j, t]) == s, "reciprocal slots")
        a, b = int(self.rows[i, 4 + s]), int(self.rows[j, 4 + t])
        enrolled = (int(self.rows[i, 7]) >> s) & (int(self.rows[j, 7]) >> t) & 1
        if a >> 4 != 0 or not enrolled:
            return None
        need(b >> 4 == 0 and self.rank(i, s) == self.rank(j, t) and self.el[i, s] == -self.el[j, t] == 0,
             "quiet pair")
        return j, self.rank(i, s)

    def contacts(self, i):
        """Every enrolled contact of i that did not abstain, read from both raw rows."""
        out = []
        for s in range(3):
            j, t = int(self.nb[i, s]), int(self.rev[i, s])
            if j >= N_OWNERS or not self.core[j] or not self.core[i]:
                continue
            a, b = int(self.rows[i, 4 + s]) >> 4, int(self.rows[j, 4 + t]) >> 4
            need(a == b, "one decision per contact")
            if a == 3:
                continue
            need((int(self.rows[i, 7]) >> s) & (int(self.rows[j, 7]) >> t) & 1 == 1, "enrolled contact")
            need(self.rank(i, s) == self.rank(j, t), "shared rank")
            out.append((j, self.rank(i, s), a))
        return out

    def vacant(self, j):
        return bool(self.core[j]) and self.rows[j, 0] == 0 and self.rows[j, 1] == 0


def label(key):
    for trial in range(256):
        byte = sha256(b"reciprocal-seam-electric-stock\0" + pack("<4Q", SEED, 0, key, trial)).digest()[0]
        if byte != 255:
            return 1 + byte % 5
    raise ValueError


def check_archive(rows, prep):
    members = prep["members"]
    for m, q, lab in zip(members, prep["charges"], prep["shot_labels"]):
        need(int(rows.el[m, 6]) == q, "stored settled charge")
        need(rows.rows[m, 1] == 1, "member is a single")
        if q == 1:
            need(label(int(rows.keys[m])) == lab and rows.rows[m, 0] == 1, "sampler label")
        else:
            need(lab == 5 and q == -3, "lower label")
    # Own breadth-first search for the cluster, from raw rows.
    nodes, edges, todo = set(members), {}, deque(members)
    while todo:
        i = todo.popleft()
        for s in range(3):
            got = rows.bridge(i, s)
            if got is None:
                continue
            j, rank = got
            if j in members or rows.vacant(j):
                edges[(min(i, j), max(i, j))] = rank
                if j not in nodes:
                    nodes.add(j)
                    todo.append(j)
    need(sorted(nodes) == prep["homes"], "tree homes")
    need(sorted(edges) == sorted(tuple(sorted(e["rows"])) for e in prep["edges"]), "tree bridges")
    need(all(edges[tuple(sorted(e["rows"]))] == e["rank"] for e in prep["edges"]), "ranks")
    need(len(edges) == len(nodes) - 1, "tree")
    lo = prep["window_start"]
    for h in nodes:
        for s in range(3):
            j = int(rows.nb[h, s])
            need(lo <= j < lo + SIZE and rows.core[j], "complete neighbourhood")
    need([int(rows.keys[h]) for h in prep["homes"]] == prep["offsets"], "offsets")
    tree = {frozenset(e) for e in edges}
    ext = {}
    for h in nodes:
        for j, rank, decision in rows.contacts(h):
            if frozenset((h, j)) not in tree:
                ext[frozenset((h, j))] = (rank, decision)
    got = {frozenset(c["rows"]): (c["rank"], c["decision"]) for c in prep["exterior_contacts"]}
    need(ext == got, "exterior contacts")
    return edges


def no_vacant_neighbour(rows, group):
    for i in group:
        for s in range(3):
            got = rows.bridge(i, s)
            if got is not None and rows.vacant(got[0]):
                return False
    return True


def check_reclassified(rows, selection):
    """Members whose only enrolled vacant neighbours lie outside the window (audit m5)."""
    starts = (0, N_OWNERS - SIZE)
    moved = 0
    for lead, per_window in selection["outside_vacant_reclassified"].items():
        for widx, items in enumerate(per_window):
            lo = starts[widx]
            for item in items:
                group = item["members"]
                for i in group:
                    for s in range(3):
                        got = rows.bridge(i, s)
                        if got and lo <= got[0] < lo + SIZE and got[0] not in group:
                            need(not rows.vacant(got[0]), "no vacant neighbour inside the window")
                for i, J in item["bridges"]:
                    ends = [rows.bridge(i, s) for s in range(3)]
                    need(any(e is not None and e[0] == J for e in ends), "enrolled quiet bridge")
                    need(not lo <= J < lo + SIZE and rows.vacant(J), "vacant home outside the window")
                moved += 1
    return moved


# ---------------------------------------------------------------- 2. releases by words and Gauss


def subtree_sides(n, edges):
    """For each oriented edge (tail, head) the homes on the tail side."""
    adj = {h: [] for h in range(n)}
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    sides = []
    for a, b in edges:
        side, todo = {a}, [a]
        while todo:
            x = todo.pop()
            for y in adj[x]:
                if y not in side and not (x == a and y == b):
                    side.add(y)
                    todo.append(y)
        sides.append(np.array(sorted(side)))
    return sides


def distances(n, edges):
    adj = {h: [] for h in range(n)}
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    D = np.zeros((n, n))
    for s in range(n):
        seen, todo = {s: 0}, deque([s])
        while todo:
            x = todo.popleft()
            for y in adj[x]:
                if y not in seen:
                    seen[y] = seen[x] + 1
                    todo.append(y)
        for t, d in seen.items():
            D[s, t] = d
    return D


def basis(n, labels):
    words = set()
    for spots in permutations(range(n), len(labels)):
        w = [0] * n
        for p, lab in zip(spots, labels):
            w[p] = lab
        words.add(tuple(w))
    words = sorted(words)
    return words, {w: k for k, w in enumerate(words)}


def gauss_flux(words, start, sides, field):
    q = np.array([[Q[x] for x in w] for w in words], float)
    q0 = np.array([Q[x] for x in start], float)
    F = np.broadcast_to(np.asarray(field, float), (len(sides),))
    flux = np.zeros((len(words), len(sides)))
    for k, side in enumerate(sides):
        flux[:, k] = F[k] + (q[:, side] - q0[side]).sum(axis=1)
    return flux


def layer_rule(edges):
    ready, groups = {}, []
    for k, (a, b) in enumerate(edges):
        layer = max(ready.get(a, 0), ready.get(b, 0))
        if layer == len(groups):
            groups.append([])
        groups[layer].append(k)
        ready[a] = ready[b] = layer + 1
    return groups


def generators(words, index, edges, flux, parked=False, price_on=True, schedule=None, extra=None):
    n = len(words)
    diag = (flux**2).sum(axis=1) / 108 if price_on else np.zeros(n)
    if extra is not None:
        diag = diag + extra
    gens = []
    for layer in layer_rule(edges) if schedule is None else schedule:
        rows, cols, vals = list(range(n)), list(range(n)), list(diag)
        if not parked:
            for k in layer:
                a, b = edges[k]
                for x, w in enumerate(words):
                    y = list(w)
                    y[a], y[b] = y[b], y[a]
                    y = index[tuple(y)]
                    rows += [x, x]
                    cols += [x, y]
                    vals += [G, -G]
        gens.append(csr_matrix((vals, (rows, cols)), shape=(n, n)))
    return gens


def evolve(gens, start_index, n_words, counts):
    v = np.zeros(n_words, complex)
    v[start_index] = 1
    out = [abs(v) ** 2]
    if n_words <= DENSE_LIMIT:
        steps = []
        for g in gens:
            lam, V = np.linalg.eigh(g.toarray())
            steps.append((V * np.exp(-1j * lam)) @ V.T)
        for c in range(counts):
            v = steps[c % len(gens)] @ v
            out.append(abs(v) ** 2)
    else:
        for c in range(counts):
            v = expm_multiply(-1j * gens[c % len(gens)], v)
            out.append(abs(v) ** 2)
    out = np.array(out)
    need(np.max(abs(out.sum(axis=1) - 1)) < 1e-10, "norm")
    return out


def release(n, edges, member_pos, labels, keep, field=0, counts=COUNTS, parked=False, price_on=True,
            schedule=None, extra_fn=None):
    labs = [lab for lab, on in zip(labels, keep) if on]
    start = [0] * n
    for p, lab, on in zip(member_pos, labels, keep):
        if on:
            start[p] = lab
    start = tuple(start)
    words, index = basis(n, labs)
    flux = gauss_flux(words, start, subtree_sides(n, edges), field)
    extra = extra_fn(words) if extra_fn else None
    gens = generators(words, index, edges, flux, parked, price_on, schedule, extra)
    return words, flux, evolve(gens, index[start], len(words), counts), start


def cut_reading(words, flux, start, edges, R, field):
    """Charge in R read from fluxes: outward fluxes across the cut plus the fixed exterior."""
    Rset = set(R)
    F = np.broadcast_to(np.asarray(field, float), (len(edges),))
    q0 = [Q[x] for x in start]
    ext = 0.0
    for h in Rset:
        out = sum(F[k] for k, (a, b) in enumerate(edges) if a == h) - sum(
            F[k] for k, (a, b) in enumerate(edges) if b == h)
        ext += q0[h] - out
    read = np.full(len(words), ext)
    for k, (a, b) in enumerate(edges):
        if (a in Rset) != (b in Rset):
            read += -flux[:, k] if b in Rset else flux[:, k]
    direct = np.array([sum(Q[w[h]] for h in Rset) for w in words], float)
    need(np.allclose(read, direct, atol=1e-12, rtol=0), "cut reading equals enclosed charge")
    return read


def tree_index(prep):
    homes = prep["homes"]
    idx = {h: k for k, h in enumerate(homes)}
    edges = [(idx[e["rows"][0]], idx[e["rows"][1]]) for e in prep["edges"]]
    return idx, edges, [idx[h] for h in prep["R"]], [idx[m] for m in prep["members"]]


def tree_case(prep, labels, field=0, parked=False, price_on=True, schedule=None, extra_fn=None,
              singles=True):
    idx, edges, R, pos = tree_index(prep)
    n, k = len(prep["homes"]), len(labels)
    words, flux, prob, start = release(n, edges, pos, labels, [True] * k, field, COUNTS, parked,
                                       price_on, schedule, extra_fn)
    read = cut_reading(words, flux, start, edges, R, field)
    out = dict(PJ=prob @ (abs(read - sum(Q[x] for x in labels)) < 1e-9), words=words, prob=prob,
               start=start, edges=edges, n=n)
    if singles:
        Pi, where = [], []
        for i in range(k):
            keep = [j == i for j in range(k)]
            w1, f1, p1, s1 = release(n, edges, pos, labels, keep, field, COUNTS, parked, price_on, schedule)
            r1 = cut_reading(w1, f1, s1, edges, R, field)
            Pi.append(p1 @ (abs(r1 - Q[labels[i]]) < 1e-9))
            home = np.array([next(h for h, x in enumerate(w) if x) for w in w1])
            dist = np.zeros((COUNTS + 1, n))
            for c in range(COUNTS + 1):
                np.add.at(dist[c], home, p1[c])
            where.append(dist)
        out.update(PI=np.prod(Pi, axis=0), where=where)
    return out


def tree_spans(case):
    D = distances(case["n"], case["edges"])
    span = np.array([D[np.ix_(at, at)].max() for at in
                     (np.flatnonzero(np.array(w) != 0) for w in case["words"])])
    r0 = span[case["words"].index(case["start"])]
    rho_j = np.sqrt(case["prob"] @ (span - r0) ** 2)
    rho_i = []
    k = len(case["where"])
    for c in range(COUNTS + 1):
        acc = 0.0
        for combo in product(range(case["n"]), repeat=k):
            p = np.prod([case["where"][i][c][h] for i, h in enumerate(combo)])
            if p:
                acc += p * (D[np.ix_(combo, combo)].max() - r0) ** 2
        rho_i.append(np.sqrt(acc))
    return rho_j, np.array(rho_i), span, r0


def canonical(assign):
    seen = {}
    return tuple(seen.setdefault(a, len(seen) + 1) for a in assign)


def check_tree(prep, primary, rer):
    labels = prep["shot_labels"]
    base = tree_case(prep, labels)
    PJ, PI = base["PJ"], base["PI"]
    need(close(PJ, primary["PJ"]) and close(PI, primary["PI"]), "tree PJ, PI")
    need(abs(window(PJ - PI) - primary["window_mean_delta"]) < TOL, "window mean delta")
    rho_j, rho_i, _, _ = tree_spans(base)
    need(close(rho_j, primary["rho_joint"]) and close(rho_i, primary["rho_independent"]), "tree spans (C2)")
    idx_home = {h: k for k, h in enumerate(prep["homes"])}
    _, edges_i, _, pos_i = tree_index(prep)
    for F in ("18", "-18"):
        rF = tree_case(prep, labels, int(F))
        need(close(rF["PJ"], primary["positive_control"][F]["PJ"]), f"field {F} PJ")
        need(close(rF["PI"], primary["positive_control"][F]["PI"]), f"field {F} PI")
        for i, (c, lab) in enumerate(zip(primary["positive_control"][F]["first_contacts"], labels)):
            tail, head = c["edge"]
            home = idx_home[prep["members"][i]]
            need(home in (tail, head), "first contact touches the member")
            q, f = Q[lab], int(F)
            after = f - q if home == tail else f + q
            d = (after**2 - f**2) / 216
            w = np.sqrt(G * G + d * d)
            closed = (G * np.sin(w) / w) ** 2
            keep = [j == i for j in range(len(labels))]
            w1, _, p1, _ = release(len(prep["homes"]), edges_i, pos_i, labels, keep, f, c["count"])
            other = head if home == tail else tail
            moved = sum(pp for ww, pp in zip(w1, p1[c["count"]]) if ww[other] == lab)
            need(abs(closed - c["engine"]) < 1e-12 and abs(moved - closed) < 1e-12, "positive control closed form")
    parked = tree_case(prep, labels, parked=True)
    need(np.max(abs(parked["PJ"])) == 0 and np.max(abs(parked["PI"])) == 0, "parked blank")
    # Every colour assignment against its class, then the mixtures, with and without the price.
    classes = {tuple(c["pattern"]): c for c in primary["colour_classes"]}
    colours = [i for i, q in enumerate(prep["charges"]) if q == 1]
    mix, mix_off, mix_pj, mix_pj_off, count = 0.0, 0.0, 0.0, 0.0, 0
    for assign in product((1, 2, 3), repeat=len(colours)):
        lab = list(labels)
        for i, a in zip(colours, assign):
            lab[i] = a
        r = tree_case(prep, lab)
        r_off = tree_case(prep, lab, price_on=False)
        cls = classes[canonical(assign)]
        need(close(r["PJ"], cls["PJ"]) and close(r_off["PJ"], cls["price_off_PJ"]), "colour class")
        mix = mix + r["PJ"] - r["PI"]
        mix_off = mix_off + r_off["PJ"] - r_off["PI"]
        mix_pj, mix_pj_off = mix_pj + r["PJ"], mix_pj_off + r_off["PJ"]
        count += 1
    need(abs(window(mix / count) - primary["mixture"]["window_mean_delta"]) < TOL, "colour mixture")
    off = primary["price_off"]
    b_off = tree_case(prep, labels, price_on=False)
    need(close(b_off["PJ"], off["PJ"]) and close(b_off["PI"], off["PI"]), "price-off PJ, PI")
    need(close(mix_off / count, off["mixture_delta"]), "price-off mixture")
    need(close(PJ - b_off["PJ"], off["background"]["excess"]), "exclusion-aware background")
    need(abs(window((mix_pj - mix_pj_off) / count) - off["background"]["mixture_window_mean"]) < TOL,
         "background, mixture")
    need(close((PJ - PI) - (b_off["PJ"] - b_off["PI"]), off["electric_part"]), "electric part")
    # Registered implementation, joint and single releases.
    Rset = set(prep["R"])
    rank_edges = [tuple(e["rows"]) for e in prep["edges"]]

    def registered(members, labs):
        sector = rer(rank_edges, {h: 0 for h in prep["homes"]} | dict(zip(members, labs)), [0] * len(rank_edges))
        at = {h: n for n, h in enumerate(sector.owners)}
        target = sum(Q[x] for x in labs)
        return np.array([sum(p for w, p in sector.distribution(n).items()
                             if sum(Q[w[at[h]]] for h in Rset) == target) for n in range(COUNTS + 1)])

    need(close(registered(prep["members"], labels), primary["PJ"]), "registered Sector replay, P_J")
    reg_pi = np.prod([registered([m], [lab]) for m, lab in zip(prep["members"], labels)], axis=0)
    need(close(reg_pi, primary["PI"]), "registered Sector replay, P_I")
    return dict(window_mean_delta=window(PJ - PI), mixture=window(mix / count),
                price_off=window(b_off["PJ"] - b_off["PI"]))


def check_placement(prep, entry, spans=True):
    labels = prep["shot_labels"]
    r = tree_case(prep, labels)
    r_off = tree_case(prep, labels, price_on=False)
    need(close(r["PJ"], entry["PJ"]) and close(r["PI"], entry["PI"]), "placement PJ, PI")
    need(close(r["PJ"] - r["PI"], entry["delta"]), "placement delta")
    need(close(r_off["PJ"] - r_off["PI"], entry["price_off_delta"]), "placement price-off delta")
    need(abs(max((r["PJ"] - r["PI"])[9:]) - entry["late_max_delta"]) < TOL, "late counts")
    if spans:
        rho_j, rho_i, _, _ = tree_spans(r)
        need(close(rho_j, entry["rho_joint"]) and close(rho_i, entry["rho_independent"]), "placement spans")


def check_schedule(prep, entry):
    """Alternative reading: exterior contacts keep their priority slots as waits."""
    contacts = [(e["rank"], 0, k, frozenset(e["rows"])) for k, e in enumerate(prep["edges"])]
    contacts += [(c["rank"], 1, k, frozenset(c["rows"])) for k, c in enumerate(prep["exterior_contacts"])]
    busy, groups = {}, []
    for rank, kind, k, ends in sorted(contacts, key=lambda t: (t[0], t[1], t[2])):
        layer = max(busy.get(h, -1) for h in ends) + 1
        while len(groups) <= layer:
            groups.append([])
        if kind == 0:
            groups[layer].append(k)
        for h in ends:
            busy[h] = layer
    need(groups == entry["schedule"], "alternative schedule")
    r = tree_case(prep, prep["shot_labels"], schedule=groups)
    need(close(r["PJ"] - r["PI"], entry["delta"]), "alternative schedule delta")


def check_fields(prep, sweep):
    labels = prep["shot_labels"]
    picks = {-54, -27, -18, -1, 1, 18, 27, 54, sweep["uniform_argmax"]}
    for F in sorted(picks):
        r = tree_case(prep, labels, F)
        need(abs(window(r["PJ"] - r["PI"]) - sweep["uniform"][str(F)]) < TOL, f"uniform field {F}")
    need(max(sweep["uniform"].values()) == sweep["uniform_max"], "uniform maximum")
    rng = np.random.default_rng(SEED)
    for entry in sweep["random"]:
        f = rng.integers(-27, 28, size=len(prep["edges"])).tolist()
        need(f == entry["field"], "random fields from the stated seed")
        r = tree_case(prep, labels, np.array(f))
        need(abs(window(r["PJ"] - r["PI"]) - entry["window_mean_delta"]) < TOL, "random field")
    return len(picks) + len(sweep["random"])


# ---------------------------------------------------------------- 4. positive control of the reader


def check_carrier(prep, primary, entry):
    k = len(prep["members"])
    line = entry["line"]
    attach, r0 = prep["attach"]
    order = line[:k]
    need(sorted(order) == sorted(prep["members"]) and order[-1] == attach and line[k] == r0, "carrier line ends")
    need(set(line[k:]) <= set(prep["R"]), "carrier line inside R")
    idx, edges, _, _ = tree_index(prep)
    pairs = {frozenset((a, b)): n for n, (a, b) in enumerate(edges)}
    need(all(frozenset((idx[a], idx[b])) in pairs for a, b in zip(line, line[1:])), "carrier line on bridges")
    layer_of = {e: n for n, layer in enumerate(layer_rule(edges)) for e in layer}
    period = len(layer_rule(edges))
    sides = subtree_sides(len(prep["homes"]), edges)
    label_of = dict(zip(prep["members"], prep["shot_labels"]))
    q0 = np.zeros(len(prep["homes"]))
    for i, m in enumerate(order):
        q0[idx[line[i]]] = Q[label_of[m]]
    price = []
    for j in range(k + 1):
        q = np.zeros(len(prep["homes"]))
        for i, m in enumerate(order):
            q[idx[line[j + i]]] = Q[label_of[m]]
        E = np.array([(q - q0)[s].sum() for s in sides])
        price.append(E @ E / 108)
    price = np.array(price)
    need(close(price, entry["price"], 1e-12), "carrier price")
    moves = []
    for t in range(k):
        e = pairs[frozenset((idx[line[t + k - 1]], idx[line[t + k]]))]
        moves.append((t, layer_of[e]))
    need([m["layer"] for m in entry["moves"]] == [lay for _, lay in moves], "carrier layers")
    psi = np.zeros(k + 1, complex)
    psi[0] = 1
    P = [0.0]
    for c in range(COUNTS):
        new = psi * np.exp(-1j * price)
        for t, lay in moves:
            if lay != c % period:
                continue
            pa, pb = price[t], price[t + 1]
            m = (pa + pb) / 2 + G
            d = (pa - pb) / 2
            w = np.sqrt(G * G + d * d)
            z = np.exp(-1j * m)
            new[t] = z * ((np.cos(w) - 1j * d * np.sin(w) / w) * psi[t] + 1j * G * np.sin(w) / w * psi[t + 1])
            new[t + 1] = z * (1j * G * np.sin(w) / w * psi[t] + (np.cos(w) + 1j * d * np.sin(w) / w) * psi[t + 1])
        psi = new
        P.append(abs(psi[k]) ** 2)
    need(close(P, entry["PJ"]), "carrier arrival")
    need(abs(window(np.array(P) - np.array(primary["PI"])) - entry["window_mean_delta"]) < TOL, "carrier delta")
    return window(np.array(P) - np.array(primary["PI"]))


def check_attraction(prep, primary, entries):
    _, edges, _, _ = tree_index(prep)
    out = []
    for entry in entries:
        U = entry["U"]

        def extra(words):
            occ = np.array([[x != 0 for x in w] for w in words])
            return -U * np.array([sum(o[a] and o[b] for a, b in edges) for o in occ], float)

        r = tree_case(prep, prep["shot_labels"], extra_fn=extra, singles=False)
        r["where"] = []
        D = distances(r["n"], edges)
        span = np.array([D[np.ix_(at, at)].max() for at in
                         (np.flatnonzero(np.array(w) != 0) for w in r["words"])])
        r0 = span[r["words"].index(r["start"])]
        rho = np.sqrt(r["prob"] @ (span - r0) ** 2)
        need(close(r["PJ"], entry["PJ"]) and close(rho, entry["rho_joint"]), f"attraction {U}")
        need(abs(window(r["PJ"] - np.array(primary["PI"])) - entry["window_mean_delta"]) < TOL, "attraction delta")
        out.append(round(window(r["PJ"] - np.array(primary["PI"])), 6))
    return out


# ---------------------------------------------------------------- 3. supplied path


def path_case(lead, prep, path):
    """Full path, sparse exponentials, counts 0 to 12."""
    k = len(prep["members"])
    L = path["homes"]
    need(L == 2 * 14 + k + 1, f"{lead} path length")
    pos = path["members_at"]
    edges = sorted([(i, i + 1) for i in range(L - 1)], key=lambda e: (e[0] % 2, e[0]))
    R = [h for h in range(L) if h >= path["receiver_from"]]
    labels = prep["shot_labels"]
    words, flux, prob, start = release(L, edges, pos, labels, [True] * k)
    read = cut_reading(words, flux, start, edges, R, 0)
    PJ = prob @ (abs(read - sum(Q[x] for x in labels)) < 1e-9)
    at = [np.flatnonzero(np.array(w) != 0) for w in words]
    span = np.array([a.max() - a.min() for a in at], float)
    centre = np.array([a.mean() for a in at])
    s0 = words.index(start)
    rho = np.sqrt(prob @ (span - span[s0]) ** 2)
    sig = np.sqrt(prob @ (centre - centre[s0]) ** 2)
    kept = prob @ (span == span[s0])
    price = prob @ ((flux**2).sum(axis=1) / 108)
    Pi, disp, price_i = [], [], np.zeros(COUNTS + 1)
    for i in range(k):
        keep = [j == i for j in range(k)]
        w1, f1, p1, s1 = release(L, edges, pos, labels, keep)
        r1 = cut_reading(w1, f1, s1, edges, R, 0)
        Pi.append(p1 @ (abs(r1 - Q[labels[i]]) < 1e-9))
        disp.append((np.array([np.flatnonzero(np.array(w) != 0)[0] for w in w1]) - pos[i], p1))
        price_i += p1 @ ((f1**2).sum(axis=1) / 108)
    PI = np.prod(Pi, axis=0)
    first, last = int(np.argmin(pos)), int(np.argmax(pos))
    rho_s, kept_s, sig_s, single = [], [], [], []
    for n in range(COUNTS + 1):
        (da, pa), (db, pb) = (disp[first][0], disp[first][1][n]), (disp[last][0], disp[last][1][n])
        diff = np.subtract.outer(db, da)
        joint = np.outer(pb, pa)
        rho_s.append(np.sqrt((joint * diff**2).sum()))
        kept_s.append(joint[diff == 0].sum())
        means = [d @ p[n] for d, p in disp]
        var = [(d**2) @ p[n] - mu**2 for (d, p), mu in zip(disp, means)]
        sig_s.append(np.sqrt(sum(var) / k**2 + (sum(means) / k) ** 2))
        single.append(np.mean([np.sqrt((d**2) @ p[n]) for d, p in disp]))
    checks = dict(PJ=PJ, PI=PI, rho_joint=rho, rho_separated=rho_s, centre_rms_joint=sig,
                  centre_rms_separated=sig_s, kept_spacing_joint=kept, kept_spacing_separated=kept_s,
                  price_joint=price, price_independent=price_i)
    for key, value in checks.items():
        need(close(value, path[key]), f"{lead} path {key}")

    def fit(y):
        return float(np.polyfit(np.arange(4, COUNTS + 1), np.asarray(y)[4:], 1)[0])

    cone = dict(centre_joint=fit(sig), centre_independent=fit(sig_s), relative_joint=fit(rho),
                relative_separated=fit(rho_s), single=fit(single))
    for key, value in cone.items():
        need(abs(value - path["cone"][key]) < 1e-9, f"{lead} cone {key}")
    # Static link prices with each charge anchored at its launch home.
    q = [Q[x] for x in labels]

    def price_of(moves):
        E = np.zeros(L - 1)
        for i, d in moves:
            if d > 0:
                E[pos[i]:pos[i] + d] -= q[i]
            elif d < 0:
                E[pos[i] + d:pos[i]] += q[i]
        return E @ E / 108

    trans = [price_of([(i, d) for i in range(k)]) for d in range(7)]
    sep = [price_of([(first, -d), (last, d)]) for d in range(7)]
    need(close(trans, path["string"]["translate"], 1e-12) and close(sep, path["string"]["separate"], 1e-12),
         f"{lead} static link prices")
    return dict(window_mean_delta=window(PJ - PI), window_mean_rho_joint=window(rho),
                window_mean_rho_separated=window(rho_s))


def separated_pair(lead, prep, path, spacing=26, margin=14, counts=8):
    """Joint far-apart release; must equal the product and the separated span spread."""
    pos0 = path["members_at"]
    order = np.argsort(pos0)
    pos = list(pos0)
    pos[order[1]] += spacing
    L = max(pos) + margin + 2
    edges = sorted([(i, i + 1) for i in range(L - 1)], key=lambda e: (e[0] % 2, e[0]))
    labels = prep["shot_labels"]
    words, flux, prob, start = release(L, edges, pos, labels, [True, True], counts=counts)
    a = [path["receiver_from"] - p for p in pos0]
    Rs = [range(p + ai, p + ai + 13) for p, ai in zip(pos, a)]
    first, last = order[0], order[1]
    hit = np.zeros(len(words))
    dspan = np.zeros(len(words))
    for n, w in enumerate(words):
        at = [x for x in range(L) if w[x]]
        # Members cannot meet within eight counts, so the left home is the first member.
        left, right = min(at), max(at)
        hit[n] = (left in Rs[first]) and (right in Rs[last])
        dspan[n] = (right - left) - (pos[last] - pos[first])
    PS = prob @ hit
    rho = np.sqrt(prob @ dspan**2)
    need(close(PS, path["PI"][: counts + 1]), f"{lead} separated equals product")
    need(close(rho, path["rho_separated"][: counts + 1]), f"{lead} separated spread")
    return dict(window_mean_rho_separated=window(rho))


# ---------------------------------------------------------------- 5. ring


def circ(a, b):
    d = np.mod(a - b, 2 * pi)
    return np.minimum(d, 2 * pi - d)


def closed_bands(k):
    phi = np.arccos(np.cos(G) ** 2 - np.sin(G) ** 2 * np.cos(k))
    return np.mod(np.array([2 * G - phi, 2 * G + phi]), 2 * pi)


def check_bands():
    c, s = np.cos(G), np.sin(G)
    even = np.exp(-1j * G) * np.array([[c, 1j * s], [1j * s, c]])
    worst = 0.0
    for k in 2 * pi * np.arange(400) / 400:
        odd = np.exp(-1j * G) * np.array([[c, 1j * s * np.exp(-1j * k)], [1j * s * np.exp(1j * k), c]])
        num = np.sort(np.mod(-np.angle(np.linalg.eigvals(odd @ even)), 2 * pi))
        worst = max(worst, float(np.max(circ(num, np.sort(closed_bands(np.array([k]))[:, 0])))))
    need(worst < 1e-9, "closed-form bands")
    return worst


def continuum_samples(K, grid=1 << 15):
    k = 2 * pi * np.arange(grid) / grid
    a, b = closed_bands(k), closed_bands(K - k)
    return np.sort(np.mod(np.concatenate([a[i] + b[j] for i in (0, 1) for j in (0, 1)]), 2 * pi))


def gap_to(samples, e):
    i = np.searchsorted(samples, e)
    near = [samples[i % len(samples)], samples[i - 1]]
    return float(min(circ(e, x) for x in near))


def check_spectral(spec, L=40):
    M = L // 2
    margins = spec["margins"]
    ring = spec["rings"][str(L)]
    out = {}
    for kind, labels in (("identical", (1, 1)), ("distinct", (1, 2))):
        words = sorted({tuple(labels[0] if h == a else labels[1] if h == b else 0 for h in range(L))
                        for a in range(L) for b in range(L) if a != b})
        index = {w: n for n, w in enumerate(words)}
        n = len(words)
        U = np.eye(n, dtype=complex)
        for parity in (0, 1):
            H = np.zeros((n, n))
            for i in range(parity, L, 2):
                j = (i + 1) % L
                for x, w in enumerate(words):
                    y = list(w)
                    y[i], y[j] = y[j], y[i]
                    H[x, x] += G
                    H[index[tuple(y)], x] -= G
            U = expm(-1j * H) @ U
        shift = np.array([index[w[-2:] + w[:-2]] for w in words])
        T = np.zeros((n, n))
        T[shift, np.arange(n)] = 1
        dist = np.array([min(abs(a - b), L - abs(a - b)) for a, b in
                         ([h for h in range(L) if w[h]] for w in words)])
        launch = {name: index[tuple(labels[0] if h == x else labels[1] if h == x + 1 else 0 for h in range(L))]
                  for name, x in (("even", 0), ("odd", 1))}
        if kind == "identical":
            sectors = {"identical": np.eye(n)}
        else:
            swap = np.zeros((n, n))
            for x, w in enumerate(words):
                swap[index[tuple({1: 2, 2: 1}.get(v, v) for v in w)], x] = 1
            sectors = {}
            for name, sign in (("distinct_symmetric", 1), ("distinct_antisymmetric", -1)):
                vals, vecs = np.linalg.eigh((np.eye(n) + sign * swap) / 2)
                sectors[name] = vecs[:, vals > 0.5]
        for name, S in sectors.items():
            Us, Ts = S.conj().T @ U @ S, S.conj().T @ T @ S
            powers = [np.eye(len(Us))]
            for _ in range(M - 1):
                powers.append(Ts @ powers[-1])
            rows = []
            for m in range(M):
                tau = np.exp(2j * pi * m / M)
                P = sum(tau ** (-j) * powers[j] for j in range(M)) / M
                vals, vecs = np.linalg.eigh((P + P.conj().T) / 2)
                B = vecs[:, vals > 0.5]
                Tri, Z = schur(B.conj().T @ Us @ B, output="complex")
                need(np.allclose(Tri, np.diag(np.diag(Tri)), atol=1e-10), "normal block")
                eps = np.mod(-np.angle(np.diag(Tri)), 2 * pi)
                V = S @ B @ Z
                samples = continuum_samples(2 * pi * m / M)
                for j, e in enumerate(eps):
                    p = abs(V[:, j]) ** 2
                    rows.append((gap_to(samples, e), p[dist <= 3].sum(), p[launch["even"]], p[launch["odd"]]))
            rows = np.array(rows)
            for margin in margins:
                want = ring[name]["per_margin"][str(margin)]
                outside = rows[:, 0] > margin
                loc = (~outside) & (rows[:, 1] > 0.5)
                need(int(outside.sum()) == want["outside"] and int(loc.sum()) == want["localized_inside"],
                     f"{name} counts at margin {margin}")
                for key, sel in (("outside_weight", outside), ("localized_inside_weight", loc),
                                 ("bound_weight", outside | loc)):
                    need(abs(rows[sel, 2].sum() - want[key]["even"]) < 1e-8
                         and abs(rows[sel, 3].sum() - want[key]["odd"]) < 1e-8, f"{name} {key} at {margin}")
            out[name] = dict(outside=int((rows[:, 0] > 0.01).sum()),
                             bound=round(float(rows[(rows[:, 0] > 0.01) | (rows[:, 1] > 0.5), 2].sum()), 6))
    return out


def check_dynamic(dyn):
    L = dyn["ring"]
    for kind in ("identical", "distinct"):
        if kind == "identical":
            words = [(a, b) for a in range(L) for b in range(a + 1, L)]
        else:
            words = [(a, b) for a in range(L) for b in range(L) if a != b]
        index = {w: n for n, w in enumerate(words)}
        gens = []
        for parity in (0, 1):
            partner = np.arange(L)
            for i in range(parity, L, 2):
                partner[i], partner[(i + 1) % L] = (i + 1) % L, i
            rows, cols, vals = [], [], []
            for x, (a, b) in enumerate(words):
                if partner[a] == b:
                    targets = [] if kind == "identical" else [(b, a)]
                else:
                    targets = [(int(partner[a]), b), (a, int(partner[b]))]
                for y in targets:
                    y = tuple(sorted(y)) if kind == "identical" else y
                    rows += [x, index[y]]
                    cols += [x, x]
                    vals += [G, -G]
            gens.append(csr_matrix((vals, (rows, cols)), shape=(len(words), len(words))))
        d = np.array([min(abs(a - b), L - abs(a - b)) for a, b in words])
        for name, x in (("even", 0), ("odd", 1)):
            v = np.zeros(len(words), complex)
            v[index[(x, x + 1)]] = 1
            near1, near3 = [1.0], [1.0]
            for n in range(1, dyn["counts"] + 1):
                v = expm_multiply(-1j * gens[(n - 1) % 2], v)
                p = abs(v) ** 2
                near1.append(p[d <= 1].sum())
                near3.append(p[d <= 3].sum())
            need(close(near1, dyn[kind][name]["near1"]) and close(near3, dyn[kind][name]["near3"]),
                 f"dynamic ring {kind} {name}")
    return {kind: dyn[kind]["even"]["mean_near3"] for kind in ("identical", "distinct")}


def main(run, path):
    need(digest(run / "manifest.json") == MANIFEST, "manifest")
    data = json.loads(path.read_bytes())
    need(data["manifest_sha256"] == MANIFEST, "result manifest")
    rer_root = Path(os.environ.get("RER") or Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality")
    sys.path.insert(0, str(rer_root))
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    rows = Rows(run)
    report = dict(rer_files={
        name: digest(rer_root / "model/candidate_laws" / name)
        for name in ("reciprocal_seam_v4/dynamics.py", "reciprocal_seam/electric.py")
    })
    listed = data["selection"]["listed_witness"]
    for lead, w in listed.items():
        need(w["verdict"] == "no enrolled vacant neighbour" and no_vacant_neighbour(rows, w["members"]), f"{lead} witness")
    report["reclassified"] = check_reclassified(rows, data["selection"])
    for lead, block in data["leads"].items():
        preps = block["preparations"]
        for prep in preps + block["extended_preparations"]:
            check_archive(rows, prep)
        got = check_tree(preps[0], block["primary"], Sector)
        for prep, shifted in zip(preps[1:], block["shifted_placements"]):
            check_placement(prep, shifted)
        for prep, entry in zip(block["extended_preparations"], block["extended_sample"]):
            need(prep["candidate_index"] == entry["candidate_index"], "extended order")
            check_placement(prep, entry, spans=False)
        for prep, entry in zip(preps, block["schedule_reading"]):
            check_schedule(prep, entry)
        fields = check_fields(preps[0], block["field_sweep"])
        carrier = check_carrier(preps[0], block["primary"], block["reader_control"]["carrier"])
        attraction = check_attraction(preps[0], block["primary"], block["reader_control"]["attraction"])
        pathres = path_case(lead, preps[0], block["path"])
        shifted_path = path_case(lead, preps[0], block["path_shifted"])
        sep = separated_pair(lead, preps[0], block["path"]) if len(preps[0]["members"]) == 2 else None
        report[lead] = dict(tree=got, carrier=round(carrier, 6), attraction=attraction, fields_checked=fields,
                            extended=len(block["extended_sample"]), path=pathres, path_shifted=shifted_path,
                            separated=sep, criteria={k: block["criteria"][k] for k in ("C1", "C2", "C3", "C4")})
        print(lead, report[lead], flush=True)
    report["bands_max_error"] = check_bands()
    report["spectral"] = check_spectral(data["spectral"])
    print("spectral", report["spectral"], flush=True)
    report["dynamic"] = check_dynamic(data["spectral"]["dynamic"])
    print("dynamic", report["dynamic"], "reclassified", report["reclassified"])
    print("ALL CHECKS PASSED")
    return report


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("run", type=Path)
    ap.add_argument("result", type=Path)
    args = ap.parse_args()
    main(args.run, args.result)
