#!/usr/bin/env python3
"""Independent reader of sm_sort.json. Imports nothing from the experiment, the catalogue code or RER.

Routes:
 (1) core-wide settled load and charge by streaming rows.u8, electric.i8 and core-mask.u8 in bounded
     chunks (--full; otherwise the catalogue table is read);
 (2) own path walker on the raw window bytes;
 (3) group records decoded with struct and compared, topology by topology, with the count, open,
     charge, vacant, writes, booked and footprint histograms of collective.json;
 (4) neighbourhood contents by brute-force enumeration;
 (5) colour by Pieri tensoring, isospin by Clebsch-Gordan recursion and explicit projectors, z sign and
     hypercharge from 5 x 5 generators, 2I content from the 120 explicit icosians;
 (6) booked pairs: the route table and the charge-pair table solved together by elimination, with the
     labels enumerated from load and charge; every booking of the two windows decoded from the raw
     bytes and checked against the classes of its cell;
 (7) sharp triples from eligible.json, with the colour receivers taken from the elimination;
 (8) the method hash recomputed from NOTE.md, and the input hashes of the files this check reads.

The Standard Model table below is written independently, but it repeats the census's definitional
choices: which components enter (charged Higgs components included), that D removes nothing, and that
E removes Z and Higgs on the field lead. It cannot detect a disputed choice of that kind.

    OPENBLAS_NUM_THREADS=1 ~/.pyenv/versions/3.13.7/bin/python -B check_sm_sort.py [--full]
"""

import argparse
import gzip
import hashlib
import itertools
import json
import struct
import sys
from collections import Counter, defaultdict
from fractions import Fraction as F
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
WEB = HERE.parents[3] / "docs/LSS/data/reciprocal_seam_v4"
FAMILIES = HERE.parent
RUN = Path("/Volumes/My Passport/OPH Universes/Reciprocal Seam v4/"
           "20261213-v4-r13952-01/observations/level202-r13952")
OWNERS, WIN = 296040529, 65536
FAIL = []
# Settled (load, charge in thirds) of each label of the five-level code, and the reverse map.
LAB = {"k": (1, 1), "u": (1, 0), "l": (1, -3), "v": (0, 0), "d": (2, -3)}
OF = {v: k for k, v in LAB.items()}
KEY = "kuldvs"


def ok(cond, what):
    print(("PASS " if cond else "FAIL ") + what)
    if not cond:
        FAIL.append(what)


def key_of(**c):
    return tuple(int(c.get(x, 0)) for x in KEY)


# ------------------------------------------------------------------ (1) stocks
def stream_stocks(run, chunk=2_000_000):
    settled, initial = Counter(), Counter()
    with open(run / "material/rows.u8", "rb") as fr, open(run / "material/electric.i8", "rb") as fe, \
            open(run / "material/core-mask.u8", "rb") as fc:
        done = 0
        while done < OWNERS:
            n = min(chunk, OWNERS - done)
            r = np.frombuffer(fr.read(48 * n), np.uint8).reshape(n, 48)
            e = np.frombuffer(fe.read(8 * n), np.int8).reshape(n, 8)
            c = np.frombuffer(fc.read(n), np.uint8) == 1
            for tally, load, charge in ((settled, r[c, 1], e[c, 6]), (initial, r[c, 0], e[c, 5])):
                code = load.astype(np.int64) * 256 + (charge.astype(np.int64) + 128)
                for v, x in zip(*np.unique(code, return_counts=True)):
                    tally[(int(v) // 256, int(v) % 256 - 128)] += int(x)
            done += n
    return settled, initial


# ------------------------------------------------------------------ window bytes
def window(run, start):
    def grab(name, width):
        with open(run / "material" / name, "rb") as f:
            f.seek(start * width)
            return np.frombuffer(f.read(WIN * width), np.uint8).reshape(WIN, width)
    rows = grab("rows.u8", 48)
    nb = grab("neighbors.u32", 12).view("<u4").astype(np.int64) - start
    el = grab("electric.i8", 8).view(np.int8).astype(int)
    core = grab("core-mask.u8", 1)[:, 0] == 1
    return rows, nb, el, core


# ------------------------------------------------------------------ (2) window walker
def walk(rows, nb, q, core):
    def inside(i, s):
        j = int(nb[i, s])
        return j if 0 <= j < WIN and core[i] and core[j] else None

    def quiet_held(i, seen):
        for s in range(3):
            if rows[i, 4 + s] >> 4:
                continue
            j = inside(i, s)
            if j is not None and j not in seen and rows[j, 2] == 1:
                yield j

    out = []
    for a in range(WIN):
        if rows[a, 2] != 2 or not core[a]:
            continue
        s = int(rows[a, 3])
        if rows[a, 4 + s] >> 4 == 3:
            continue
        h = inside(a, s)
        if h is None:
            continue
        for b in quiet_held(a, {h, a}):
            for c in quiet_held(b, {h, a, b}):
                out.append((a, b, c, None))
                for d in quiet_held(c, {h, a, b, c}):
                    out.append((a, b, c, d))
    return out


# ------------------------------------------------------------------ (6) bookings in a window
def bookings(rows, nb, el, core):
    """Every booking whose issuer and receiver lie in the window and in the core: route, transfer,
    pair content; and the sharp triple H-A-B of every formed issuer booked to a third."""
    q = el[:, 6]
    label = [OF.get((int(rows[i, 1]), int(q[i]))) for i in range(WIN)]
    pairs, triples, skipped, bad = Counter(), Counter(), 0, []
    for i in np.nonzero(core & (rows[:, 22] == 1))[0].tolist():
        s = int(rows[i, 23])
        if s > 2 or int(el[i, 7]) != s or el[i, s] == -128 or el[i, 3] == -128:
            bad.append(("booking record", i))
            continue
        j = int(nb[i, s])
        if not (0 <= j < WIN and core[j]):
            skipped += 1
            continue
        t = int(el[i, 3]) - int(el[i, s])
        if t != int(q[j]) - int(q[i]) or label[i] not in ("k", "u", "l") or label[j] is None:
            bad.append(("transfer or label", i))
            continue
        formed = rows[i, 2] == 2
        if formed:
            partner = rows[i, 4 + s] >> 4 == 1
            if partner != (s == int(rows[i, 3])):
                bad.append(("partner slot", i))
            route = "formed_to_partner" if partner else "formed_to_third"
        else:
            route = "held_to_held" if rows[j, 1] == 1 else "held_to_nonsingle"
        if route == "formed_to_partner":
            pairs[(route, t, key_of(u=1, l=1, s=1))] += 1
            if {label[i], label[j]} != {"u", "l"}:
                bad.append(("partner labels", i))
            continue
        pairs[(route, t, key_of(**Counter([label[i], label[j]])))] += 1
        if route == "formed_to_third":
            h = int(nb[i, int(rows[i, 3])])
            if 0 <= h < WIN and core[h]:
                if {label[h], label[i]} != {"u", "l"}:
                    bad.append(("strict pair labels", i))
                c = Counter([label[h], label[i], label[j]])
                c["s"] = 1
                triples[(label[j], t, key_of(**c))] += 1
    return pairs, triples, skipped, bad


# ------------------------------------------------------------------ (5) group theory
def pieri(k):
    reps = Counter({(0, 0): 1})
    for _ in range(k):
        nxt = Counter()
        for (a, b), m in reps.items():
            nxt[(a, b + 1)] += m
            if b:
                nxt[(a + 1, b - 1)] += m
            if a:
                nxt[(a - 1, b)] += m
        reps = nxt
    dim = lambda a, b: (a + 1) * (b + 1) * (a + b + 2) // 2  # noqa: E731
    return {ab: F(m * dim(*ab), 3 ** k) for ab, m in reps.items()}


def cg_weight(labels, T):
    """Weight of total isospin T for sharp doublet labels (+1 upper, -1 lower), coupled one at a time."""
    dist = {F(0): F(1)}
    M = F(0)
    for x in labels:
        m = F(x, 2)
        nxt = defaultdict(F)
        for j, w in dist.items():
            if m > 0:
                nxt[j + F(1, 2)] += w * (j + M + 1) / (2 * j + 1)
                if j > 0:
                    nxt[j - F(1, 2)] += w * (j - M) / (2 * j + 1)
            else:
                nxt[j + F(1, 2)] += w * (j - M + 1) / (2 * j + 1)
                if j > 0:
                    nxt[j - F(1, 2)] += w * (j + M) / (2 * j + 1)
        dist = {j: w for j, w in nxt.items() if w}
        M += m
    return dist.get(F(T), F(0))


def projector_weight(up, dn, T):
    """Explicit S^2 on the fixed-M sector; weight of the product state |up..up dn..dn>."""
    n = up + dn
    states = [s for s in itertools.product((1, -1), repeat=n) if s.count(1) == up]
    index = {s: i for i, s in enumerate(states)}
    S2 = np.zeros((len(states), len(states)))
    Mz = (up - dn) / 2
    for s, i in index.items():
        S2[i, i] += Mz * Mz + n / 2  # Sz^2 plus the diagonal of (S+S- + S-S+)/2, which is n/2
        for p in range(n):
            for r in range(n):
                if p != r and s[p] == 1 and s[r] == -1:
                    t = list(s)
                    t[p], t[r] = -1, 1
                    S2[index[tuple(t)], i] += 1.0
    vals, vecs = np.linalg.eigh(S2)
    psi = np.zeros(len(states))
    psi[index[tuple([1] * up + [-1] * dn)]] = 1.0
    sel = np.abs(vals - float(T) * (float(T) + 1)) < 1e-6
    return float(np.sum((vecs[:, sel].T @ psi) ** 2))


def icosians():
    # Coordinates as pairs (a, b) meaning a + b sqrt5.
    half, phi, iphi = (0.5, 0.0), (0.25, 0.25), (-0.25, 0.25)
    els = set()
    for i in range(4):
        for sgn in (1, -1):
            v = [(0.0, 0.0)] * 4
            v[i] = (float(sgn), 0.0)
            els.add(tuple(v))
    for signs in itertools.product((1, -1), repeat=4):
        els.add(tuple((0.5 * s, 0.0) for s in signs))
    even = [p for p in itertools.permutations(range(4))
            if sum(1 for x in range(4) for y in range(x + 1, 4) if p[x] > p[y]) % 2 == 0]
    for signs in itertools.product((1, -1), repeat=3):
        base = [(0.0, 0.0), (half[0] * signs[0], 0.0), (iphi[0] * signs[1], iphi[1] * signs[1]),
                (phi[0] * signs[2], phi[1] * signs[2])]
        for p in even:
            els.add(tuple(base[p[x]] for x in range(4)))
    return sorted(els)


def characters():
    r5 = 5 ** 0.5
    els = icosians()
    g = np.array([[a + b * r5 for a, b in e] for e in els])
    gs = np.array([[a - b * r5 for a, b in e] for e in els])

    def mul(x, y):
        return np.array([x[0] * y[0] - x[1] * y[1] - x[2] * y[2] - x[3] * y[3],
                         x[0] * y[1] + x[1] * y[0] + x[2] * y[3] - x[3] * y[2],
                         x[0] * y[2] - x[1] * y[3] + x[2] * y[0] + x[3] * y[1],
                         x[0] * y[3] + x[1] * y[2] - x[2] * y[1] + x[3] * y[0]])
    keys = {tuple(np.round(x, 9)) for x in g}
    closed = len(g) == 120 and all(tuple(np.round(mul(x, y), 9)) in keys for x in g[::7] for y in g)
    ok(closed, "120 icosians close under multiplication")

    def spins(c, top):
        chi = [np.ones_like(c), 2 * c]
        while len(chi) <= top:
            chi.append(2 * c * chi[-1] - chi[-2])
        return chi
    s, t = spins(g[:, 0], 5), spins(gs[:, 0], 2)
    ch = {"1": s[0], "2": s[1], "3": s[2], "4": s[3], "5": s[4], "6": s[5], "2'": t[1], "3'": t[2],
          "4'": s[1] * t[1]}
    gram = max(abs(np.mean(ch[a] * ch[b]) - (a == b)) for a in ch for b in ch)
    ok(gram < 1e-9, "nine 2I characters orthonormal on the explicit group")
    return ch


def decompose(ch, colour, weak, k, w):
    chi = ch[colour] ** k * ch[weak] ** w
    out = {}
    for name, c in ch.items():
        m = np.mean(chi * c)
        if abs(m - round(m)) > 1e-6 * max(1, abs(m)):
            return None
        if round(m):
            out[name] = int(round(m))
    return out


# Standard Model table, written independently: (group, Q in thirds, colour (a,b), 2T, 6Y, statistics).
SM = [("charged leptons", -3, (0, 0), 1, -3, "f"), ("charged leptons", -3, (0, 0), 0, -6, "f"),
      ("charged antileptons", 3, (0, 0), 1, 3, "f"), ("charged antileptons", 3, (0, 0), 0, 6, "f"),
      ("neutrinos", 0, (0, 0), 1, -3, "f"), ("neutrinos", 0, (0, 0), 1, 3, "f"),
      ("up", 2, (1, 0), 1, 1, "f"), ("up", 2, (1, 0), 0, 4, "f"),
      ("anti-up", -2, (0, 1), 1, -1, "f"), ("anti-up", -2, (0, 1), 0, -4, "f"),
      ("down", -1, (1, 0), 1, 1, "f"), ("down", -1, (1, 0), 0, -2, "f"),
      ("anti-down", 1, (0, 1), 1, -1, "f"), ("anti-down", 1, (0, 1), 0, 2, "f"),
      ("photon", 0, (0, 0), 2, 0, "b"), ("photon", 0, (0, 0), 0, 0, "b"), ("gluon", 0, (1, 1), 0, 0, "b"),
      ("W+", 3, (0, 0), 2, 0, "b"), ("W-", -3, (0, 0), 2, 0, "b"),
      ("Z", 0, (0, 0), 2, 0, "b"), ("Z", 0, (0, 0), 0, 0, "b"),
      ("Higgs", 0, (0, 0), 1, 3, "b"), ("Higgs", 0, (0, 0), 1, -3, "b"),
      ("Higgs", 3, (0, 0), 1, 3, "b"), ("Higgs", -3, (0, 0), 1, -3, "b")]
GROUPS = list(dict.fromkeys(x[0] for x in SM))
FERMION = {x[0] for x in SM if x[5] == "f"}
Z = np.diag([1, 1, 1, -1, -1])
YGEN = [F(1, 3)] * 3 + [F(-1, 2)] * 2


def quantum(c):
    k, u, l, d = (c.get(x, 0) for x in "kuld")
    members = [0] * k + [3] * u + [4] * l
    sign = int(np.prod([Z[m, m] for m in members] + [Z[3, 3] * Z[4, 4]] * d))
    Y = sum((YGEN[m] for m in members), F(0)) + d * (YGEN[3] + YGEN[4])
    return k - 3 * l - 3 * d, sign, Y, F(u - l, 2)


def sort_content(c):
    """Survivors and per-multiplet weights (sharp, connected) for one content, all conditions at once."""
    k, u, l, s = (c.get(x, 0) for x in "kuls")
    q3, sign, Y, T3 = quantum(c)
    col = pieri(k)
    alive = defaultdict(list)
    for g, q, R, t2, y6, st in SM:
        if q != q3 or not col.get(R):
            continue
        if (-1) ** t2 != sign or F(y6, 6) != Y or abs(T3) > F(t2, 2) or (F(t2, 2) - T3).denominator != 1:
            continue
        alive[g].append((R, t2, y6))
    if c.get("field"):
        for g in ("Z", "Higgs"):
            alive.pop(g, None)
        return sorted(alive, key=GROUPS.index), {}
    weights = {}
    for g, ms in alive.items():
        for R, t2, y6 in ms:
            T = F(t2, 2)
            sharp = cg_weight([1] * u + [-1] * l, T)
            conn = cg_weight([1] * (u - s) + [-1] * (l - s), T)
            weights[(g, t2, y6)] = (col[R] * sharp, col[R] * conn)
    return sorted(alive, key=GROUPS.index), weights


def attribution(c):
    """Stage at which each target leaves, filters applied cumulatively in the order A, B, C1, C2, E."""
    q3, sign, Y, T3 = quantum(c)
    col = pieri(c.get("k", 0))
    tests = [("A", lambda m: m[1] == q3), ("B", lambda m: bool(col.get(m[2]))),
             ("C1", lambda m: (-1) ** m[3] == sign),
             ("C2", lambda m: F(m[4], 6) == Y and abs(T3) <= F(m[3], 2) and (F(m[3], 2) - T3).denominator == 1)]
    out = {}
    for g in GROUPS:
        ms = [m for m in SM if m[0] == g]
        for stage, test in tests:
            ms = [m for m in ms if test(m)]
            if not ms:
                out[g] = stage
                break
        else:
            if c.get("field") and g in ("Z", "Higgs"):
                out[g] = "E"
    return out


# ------------------------------------------------------------------ (6) booked pairs from the two tables
def route_pairs(route):
    """(issuer, receiver, content) for every label pair a route admits."""
    if route == "formed_to_partner":
        return [("u", "l", key_of(u=1, l=1, s=1)), ("l", "u", key_of(u=1, l=1, s=1))]
    issuers = ["u", "l"] if route.startswith("formed") else ["k", "u", "l"]
    if route == "formed_to_third":
        receivers = list(LAB)
    else:
        receivers = [x for x in LAB if (LAB[x][0] == 1) == (route == "held_to_held")]
    return [(a, b, key_of(**Counter([a, b]))) for a in issuers for b in receivers]


def solve_booked(rt, cp):
    ts = [int(t) for t in rt["y_labels"]]
    R = {(r, t): x for r, row in zip(rt["x_labels"], rt["counts"]) for t, x in zip(ts, row)}
    C = {(tuple(int(v) for v in lab.split(",")), t): x for lab, row in zip(cp["x_labels"], cp["counts"])
         for t, x in zip(ts, row)}
    feas = defaultdict(set)  # (route, pair, t) -> contents
    for (r, t), x in R.items():
        for a, b, cont in route_pairs(r):
            pair = (LAB[a][1], LAB[b][1])
            if x and pair[1] - pair[0] == t and C.get((pair, t)):
                feas[(r, pair, t)].add(cont)
    known = {}
    changed = True
    while changed:
        changed = False
        for axis, totals in ((0, R), (1, C)):
            for cell, total in totals.items():
                members = [f for f in feas if ((f[0], f[2]) if axis == 0 else (f[1], f[2])) == cell]
                open_ = [f for f in members if f not in known]
                if len(open_) == 1:
                    known[open_[0]] = total - sum(known[f] for f in members if f in known)
                    changed = True
    sums_ok = all(v >= 0 for v in known.values())
    for axis, totals in ((0, R), (1, C)):
        for cell, total in totals.items():
            members = [f for f in feas if ((f[0], f[2]) if axis == 0 else (f[1], f[2])) == cell]
            sums_ok &= (not members) == (total == 0)
            if members and all(f in known for f in members):
                sums_ok &= sum(known[f] for f in members) == total
    cells = {}
    for (r, t), x in R.items():
        if not x:
            continue
        fixed, open_count, open_set = Counter(), x, set()
        for f, conts in feas.items():
            if (f[0], f[2]) != (r, t):
                continue
            if f in known and len(conts) == 1:
                if known[f]:
                    fixed[next(iter(conts))] += known[f]
                    open_count -= known[f]
            else:
                open_set |= conts
        cells[(r, t)] = (dict(fixed), (open_count, frozenset(open_set)) if open_count else None)
    return cells, known, sums_ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--full", action="store_true", help="stream the three material files (about 17 GB)")
    ap.add_argument("--json", type=Path, default=HERE / "sm_sort.json")
    a = ap.parse_args()
    out = json.loads(a.json.read_bytes())
    classes = out["classes"]
    contents = out["contents"]
    by = lambda fam: [c for c in classes if c["family"] == fam]  # noqa: E731
    ok(hashlib.sha256((RUN / "manifest.json").read_bytes()).hexdigest() == out["manifest_sha256"]
       == "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07", "manifest SHA-256")

    # (8) Input hashes of the files this check reads, and the method hash.
    read = {"catalogue/%s.json" % n: WEB / ("%s.json" % n)
            for n in ("information", "census", "collective", "weak-sums", "eligible", "directory")}
    read.update({"families/%s/%s.json" % (f, f): FAMILIES / f / ("%s.json" % f)
                 for f in ("colour_symmetry", "current_response", "photon_field", "weak_currents", "group_release")})
    stale = [k for k, p in read.items() if hashlib.sha256(p.read_bytes()).hexdigest() != out["inputs_sha256"].get(k)]
    ok(not stale, "input hashes of the catalogue and family files read here %s" % stale)
    lines = (HERE / "NOTE.md").read_text().split("\n")
    method = "\n".join(lines[lines.index("## Method"):lines.index("## Results")])
    ok(hashlib.sha256(method.encode()).hexdigest() == out["method_sha256"], "method text hash (NOTE.md)")

    # (1) Stocks.
    info = {c["id"]: c for c in json.loads((WEB / "information.json").read_bytes())["comparisons"]}
    if a.full:
        settled, initial = stream_stocks(RUN)
        print("streamed settled table", dict(sorted(settled.items())))
    else:
        settled, initial = Counter(), Counter()
        for name, tally in (("settled_charge", settled), ("initial_charge", initial)):
            for li, row in enumerate(info[name]["counts"]):
                for ci, x in enumerate(row):
                    if x:
                        tally[(li, (-3, 0, 1)[ci])] += x
        print("stocks read from the catalogue table (run with --full to stream the archive)")
    ok(set(settled) == {(0, 0), (1, 1), (1, 0), (1, -3), (2, -3)}, "five stock cells and no other")
    stock = {c["name"]: c["count"] for c in by("1 stocks")}
    ok(stock == {"colour single": settled[(1, 1)], "upper": settled[(1, 0)], "lower": settled[(1, -3)],
                 "double": settled[(2, -3)], "vacancy (reference)": settled[(0, 0)]}, "stock counts")
    sub = {c["name"]: c.get("sub_counts") for c in by("1 stocks")}
    ok(sub["upper"]["held"] == initial[(1, 0)] and sub["lower"]["held"] == initial[(1, -3)]
       and sub["upper"]["repair_born"] + sub["lower"]["repair_born"] == settled[(1, 0)] + settled[(1, -3)]
       - initial[(1, 0)] - initial[(1, -3)], "held and repair-born sub-counts")

    # Repairs and groups (3).
    census = json.loads((WEB / "census.json").read_bytes())
    coll = json.loads((WEB / "collective.json").read_bytes())
    ok(by("2 strict repairs")[0]["count"] == census["primary"]["strict"], "repairs")
    ok(by("3 linked pairs")[0]["count"] == coll["census"]["sizes"]["2"], "linked pairs")
    recs, hashes_ok = [], True
    for entry in coll["index"]["groups"]:
        raw = (WEB / entry["path"]).read_bytes()
        hashes_ok &= hashlib.sha256(raw).hexdigest() == entry["sha256"]
        blob = gzip.decompress(raw)
        magic, _, count, _ = struct.unpack_from("<4sIII", blob, 0)
        recs += [struct.unpack_from("<IIBBBBHHbBBBBBBB", blob, 16 + 24 * i) for i in range(count)]
    ok(hashes_ok, "18 group record files match the index hashes")
    size_count = Counter(r[3] for r in recs)
    ok({c["name"]: c["count"] for c in by("4 groups")}
       == {"group of %d linked repairs" % n: size_count[n] for n in range(3, 9)}, "groups of 3 to 8 (struct decode)")
    mine_t = defaultdict(lambda: defaultdict(Counter))
    for r in recs:
        t = mine_t[r[6]]
        is_open = (r[5] & 3) != 0
        t["count"]["n"] += 1
        t["open"]["n"] += is_open
        t["charge"][str(r[8])] += 1
        if is_open:
            t["charge_open"][str(r[8])] += 1
        t["vacant_neighbours"][str(r[10])] += 1
        t["writes"][str(r[13])] += 1
        t["booked"][str(min(r[14], 1))] += 1  # the histogram reads whether any member booked
        t["footprints"][str(r[15])] += 1
    bad_topo = []
    listed = [t for t in coll["topologies"] if t["repairs"] >= 3]
    for t in listed:
        m = mine_t.get(t["id"])
        if m is None:
            bad_topo.append((t["id"], "missing"))
            continue
        if m["count"]["n"] != t["count"] or m["open"]["n"] != t["open"]:
            bad_topo.append((t["id"], "count or open"))
        for h in ("charge", "charge_open", "vacant_neighbours", "writes", "booked", "footprints"):
            if dict(+m[h]) != {k: v for k, v in t.get(h, {}).items() if v}:
                bad_topo.append((t["id"], h))
    ok(not bad_topo and set(mine_t) == {t["id"] for t in listed},
       "group records against the topology histograms, %d topologies of 3-8 repairs: count, open, charge, "
       "charge of open groups, vacant neighbours, writes, any booked member, footprints %s"
       % (len(listed), bad_topo[:4]))
    # (4) Neighbourhoods by enumeration.
    mine6c = Counter()
    for r in recs:
        n, q, obs, vac = r[3], r[8], r[9], r[10]
        if q == -128:
            mine6c[(n, "unread")] += 1
            continue
        if not -3 <= q <= 3:
            mine6c[(n, "outside")] += 1
            continue
        sols = [(kk, uu, ll) for kk in range(obs + 1) for ll in range(obs + 1) for uu in [obs - vac - kk - ll]
                if uu >= 0 and kk - 3 * ll - 3 * n == q]
        ok(len(sols) == 1, "unique neighbourhood split") if len(sols) != 1 else None
        kk, uu, ll = sols[0]
        mine6c[(n, (kk, n + uu, n + ll, vac, n))] += 1
    theirs6c = Counter()
    for c in by("6c group neighbourhoods"):
        n = int(c["name"].split()[0])
        if c.get("unread"):
            theirs6c[(n, "unread")] += c["count"]
        elif c.get("charge_only"):
            theirs6c[(n, "outside")] += c["count"]
        else:
            x = c["content"]
            theirs6c[(n, (x.get("k", 0), x.get("u", 0), x.get("l", 0), x.get("v", 0), x.get("s", 0)))] += c["count"]
    ok(+mine6c == +theirs6c, "group neighbourhood classes (struct decode and enumeration)")
    sums = json.loads((WEB / "weak-sums.json").read_bytes())["regions"]
    for reg, fam, singles, vac in ((sums[0], "6a neighbourhoods of one repair", 3, 1),
                                   (sums[1], "6b neighbourhoods of two linked repairs", 6, 0)):
        st = reg["strict"]
        split = defaultdict(set)
        for labels in itertools.product((1, 0, -3), repeat=singles):
            split[sum(labels) - 3 * st].add(tuple(sorted(labels)))
        mine = Counter()
        for qs, x in reg["observed"].items():
            qv = int(qs)
            if -3 <= qv <= 3:
                ok(len(split[qv]) == 1, "unique split %s Q=%d" % (fam[:2], qv)) if len(split[qv]) != 1 else None
                labels = next(iter(split[qv]))
                mine[(labels.count(1), labels.count(0) + st, labels.count(-3) + st, vac, st)] += x
            else:
                mine["outside"] += x
        theirs = Counter()
        for c in by(fam):
            x = c["content"]
            key = "outside" if c.get("charge_only") else (x.get("k", 0), x.get("u", 0), x.get("l", 0), x.get("v", 0),
                                                         x.get("s", 0))
            theirs[key] += c["count"]
        ok(mine == theirs, fam + " (enumeration)")

    # (2) Regional classes with an own walker; (6) bookings of the same windows.
    regional = defaultdict(lambda: [0, set()])
    win_pairs, win_triples, skipped, bad_book = Counter(), Counter(), 0, []
    for start in (0, OWNERS - WIN):
        rows, nb, el, core = window(RUN, start)
        q = el[:, 6]
        for a_, b_, c_, d_ in walk(rows, nb, q, core):
            subsets = [("B,C", (b_, c_)), ("A,B", (a_, b_)), ("A,B,C", (a_, b_, c_))] if d_ is None else \
                [("B,C,D", (b_, c_, d_)), ("A,B,C,D", (a_, b_, c_, d_))]
            for name, mem in subsets:
                ch = [int(q[j]) for j in mem]
                key = (name, ch.count(1), ch.count(0), ch.count(-3))
                regional[key][0] += 1
                regional[key][1].add(tuple(sorted(start + j for j in mem)))
        bp, bt, bs, bb = bookings(rows, nb, el, core)
        win_pairs += bp
        win_triples += bt
        skipped += bs
        bad_book += bb
    mine = {k: (v[0], len(v[1])) for k, v in regional.items()}
    theirs = {}
    for c in by("5 regional groups"):
        x = c["content"]
        theirs[(c["name"].split(":")[0], x.get("k", 0), x.get("u", 0), x.get("l", 0))] = (c["count"],
                                                                                          c["distinct_member_sets"])
    ok(mine == theirs, "regional classes: subset readings and distinct member sets (own walker, %d classes)"
       % len(mine))

    # (6) Booked pairs: catalogue tables solved by elimination, against the census classes.
    cells, known, sums_ok = solve_booked(info["route_0"], info["charge_pair_0"])
    ok(sums_ok, "route and charge-pair tables consistent under the label rules (elimination)")
    cid_key = {i: key_of(**s["content"]) for i, s in contents.items() if not s["content"].get("field")}
    theirs8 = defaultdict(lambda: [Counter(), None])
    for c in by("8 booked pairs"):
        cell = theirs8[(c["route"], c["transfer_thirds"])]
        if c.get("unresolved"):
            cell[1] = (c["count"], frozenset(cid_key[i] for i in c["contents_possible"]))
        else:
            cell[0][key_of(**c["content"])] += c["count"]
    ok({k: (dict(v[0]), v[1]) for k, v in theirs8.items()} == cells,
       "booked pairs: %d cells, resolved contents and unresolved remainders (elimination)" % len(cells))
    ok(sum(c["count"] for c in by("8 booked pairs")) == census["booked"]["total"], "booked pairs total")
    allowed = defaultdict(set)
    for (r, t), (fixed, rest) in cells.items():
        allowed[(r, t)] |= set(fixed) | (set(rest[1]) if rest else set())
    stray = [k for k in win_pairs if k[2] not in allowed[(k[0], k[1])]]
    seen_open = {(r, t): sorted(sorted({k[2] for k in win_pairs if k[:2] == (r, t)} & set(rest[1])))
                 for (r, t), (fixed, rest) in cells.items() if rest}
    ok(not stray and not bad_book,
       "every booking of the two windows lies in a class of its cell: %d bookings, %d with the receiver "
       "outside the window or the core %s %s" % (sum(win_pairs.values()), skipped, stray[:3], bad_book[:3]))
    print("     contents seen in the windows in each unresolved cell:")
    for (r, t), seen in sorted(seen_open.items()):
        print("       %s %+d: %s" % (r, t, ["".join("%s%d" % (x, n) for x, n in zip(KEY, s_) if n) for s_ in seen]))

    # (7) Sharp triples H-A-B.
    ec = json.loads((WEB / "eligible.json").read_bytes())["counts"]
    third = sum(info["route_0"]["counts"][info["route_0"]["x_labels"].index("formed_to_third")])
    colour_b = sum(x for (r, p, t), x in known.items() if r == "formed_to_third" and p[1] == 1)
    ok(third == ec["all_three_core"] + ec["third_with_H_outside"] == census["booked"]["formed_third"]
       and sum(x for (r, p, t), x in known.items() if r == "formed_to_partner") == ec["core_original_partner"],
       "formed routes against eligible.json")
    h = ec["third_with_H_outside"]
    want9 = {key_of(k=1, u=1, l=1, s=1): (colour_b - h, [colour_b - h, colour_b]),
             key_of(u=1, l=1, v=1, s=1): (ec["settled_B_0"], None),
             key_of(u=1, l=1, d=1, s=1): (ec["settled_B_2"], None),
             frozenset({key_of(u=2, l=1, s=1), key_of(u=1, l=2, s=1)}):
                 (ec["settled_B_1"] - colour_b, [ec["settled_B_1"] - colour_b, ec["settled_B_1"] - colour_b + h])}
    got9 = {}
    for c in by("9 sharp triples"):
        k_ = frozenset(cid_key[i] for i in c["contents_possible"]) if c.get("unresolved") else key_of(**c["content"])
        got9[k_] = (c["count"], c.get("count_range"))
    ok(got9 == want9, "sharp triples: counts and ranges (eligible.json and the elimination)")
    ok(out["families"]["9 sharp triples"]["exact_total"] == ec["all_three_core"], "sharp triples: exact total")
    by_b = defaultdict(set)
    for (b, t, k_), x in win_triples.items():
        by_b[b].add((t, k_))
    tri_ok = all((b == "k") == (t in (1, 4)) for b, ts in by_b.items() for t, _ in ts) and all(
        any(k_ == w or (isinstance(w, frozenset) and k_ in w) for w in want9) for ts in by_b.values() for _, k_ in ts)
    ok(tri_ok and win_triples, "every sharp triple of the two windows has a census content; B is a colour single "
       "exactly at transfers +1 and +4 (%d triples)" % sum(win_triples.values()))

    # (5) Stages per content.
    ch = characters()
    bad_sort, bad_w, bad_2i, bad_sign, bad_left, bad_d, bad_id = [], [], [], [], [], [], []
    mine_surv = {}
    for cid, st in sorted(contents.items()):
        c = st["content"]
        surv, weights = sort_content(c)
        mine_surv[cid] = surv
        if surv != st["survivors"]:
            bad_sort.append((cid, surv, st["survivors"]))
        left = {g: stg for stg in ("B", "C1", "C2", "E") for g in st[stg]["left"]}
        if st["A"]["left"] or left != {g: s for g, s in attribution(c).items() if s != "A"}:
            bad_left.append(cid)
        if c.get("field"):
            continue
        q3, sign, Y, T3 = quantum(c)
        for g, qq, R, t2, y6, stt in SM:  # C1 is implied by C2 on every multiplet of the right charge
            if qq == q3 and ((F(t2, 2) - T3).denominator == 1) != ((-1) ** t2 == sign):
                bad_id.append((cid, g))
        if st["z_sign"] != sign or F(st["hypercharge"]) != Y:
            bad_sign.append(cid)
        if st["D"]["flagged"] != [g for g in surv if g in FERMION] or st["D"]["removes"] != "none":
            bad_d.append(cid)
        k, u, l, d = (c.get(x, 0) for x in "kuld")
        for g, rows_ in st["C2"]["matched"].items():
            if g not in surv:
                continue
            for r in rows_:
                key = (g, int(2 * F(r["T"])), int(6 * F(r["Y"])))
                if key not in weights or weights[key] != (F(r["w_sharp"]), F(r["w_connected"])):
                    bad_w.append((cid, g, r["multiplet"]))
                if u + l <= 10:
                    pw = projector_weight(u, l, F(r["T"]))
                    if abs(pw - float(F(r["w_T_sharp"]))) > 1e-9:
                        bad_w.append((cid, g, "projector"))
        free = u + l - 2 * c.get("s", 0)
        for prem, (cc, ww) in (("premise_i_slow_frame_colour_3_weak_2p", ("3", "2'")),
                               ("premise_ii_fast_frame_colour_3p_weak_2", ("3'", "2"))):
            for acc, w in (("sharp", u + l), ("connected", free)):
                if decompose(ch, cc, ww, k, w) != st["2I"][prem][acc]:
                    bad_2i.append((cid, prem, acc))
    ok(not bad_sort, "survivors per content, all conditions at once (independent table, Pieri, 5 x 5 generators) %s"
       % bad_sort[:3])
    ok(not bad_left, "stage of each removal, filters applied in the stated order %s" % bad_left[:3])
    ok(not bad_id, "identity: on every multiplet of the class charge, T - T3 integer exactly when the centre "
       "signs agree %s" % bad_id[:3])
    ok(not bad_sign, "z sign and hypercharge per content")
    ok(not bad_d, "D flags exactly the surviving fermion targets and removes none %s" % bad_d[:3])
    ok(not bad_w, "weights per multiplet (CG recursion; projectors up to 10 labels) %s" % bad_w[:3])
    ok(not bad_2i, "2I content under both premises and both accounts (explicit icosians) %s" % bad_2i[:3])
    for k_ in range(2, 4):
        ok({x: str(y) for x, y in pieri(k_).items()} == {tuple(map(int, x.strip("()").split(","))): y for x, y in
                                                       contents[next(i for i, s in contents.items()
                                                                     if s["content"].get("k") == k_)]["B"]
                                                       ["colour_weights"].items()}, "colour weights k=%d" % k_)
    # Stage summaries: removals per stage by content and by summed class counts.
    att = {cid: attribution(st["content"]) for cid, st in contents.items()}
    by_content, by_class = defaultdict(Counter), defaultdict(lambda: defaultdict(Counter))
    for cid, a_ in att.items():
        for g, stg in a_.items():
            by_content[stg][g] += 1
    for c in classes:
        if c.get("content_id") and c["count"] is not None:
            for g, stg in att[c["content_id"]].items():
                by_class[stg][g][c["family"]] += c["count"]
    rs, rc = out["removed_by_stage_contents"], out["removed_by_stage_classes"]
    no_group = sum(1 for a_ in att.values() if all(a_.get(g) == "A" for g in GROUPS))
    none_after_c2 = sum(1 for a_ in att.values() if any(a_.get(g) != "A" for g in GROUPS)
                        and all(a_.get(g) in ("A", "B", "C1", "C2") for g in GROUPS))
    ok(all(rs[s] == dict(by_content[s]) for s in ("B", "C1", "C2", "E"))
       and all(rc[s] == {g: dict(v) for g, v in by_class[s].items()} for s in ("B", "C1", "C2", "E"))
       and rs["A"] == {"contents_with_no_sm_group": no_group} and rs["no_survivor_after_C2"] == none_after_c2,
       "stage summaries: removals by content and by summed class counts (%d contents with no group at A, %d "
       "with none after C2)" % (no_group, none_after_c2))
    # Unresolved classes: no survivor; the possible survivors are the union over the possible contents.
    unres = [c for c in classes if c.get("contents_possible")]
    ok(all(c["survivors"] == [] and c["content_id"] is None and c["possible_survivors"] == sorted(
        {g for i in c["contents_possible"] for g in mine_surv[i]}, key=GROUPS.index) for c in unres),
       "unresolved classes: no survivor, possible survivors recomputed (%d classes)" % len(unres))
    # Sensitivity: contents that keep a boson target.
    bos = {i: [g for g in s if g not in FERMION] for i, s in mine_surv.items() if s}
    bos = {i: s for i, s in bos.items() if s}
    ok(bos == out["sensitivity"]["D_removes_fermion_targets"]["survivors"]
       and out["counts"]["contents_with_survivors"] == sum(1 for s in mine_surv.values() if s),
       "sensitivity: %d contents keep a boson target, of %d with survivors"
       % (len(bos), sum(1 for s in mine_surv.values() if s)))
    # Per-target tallies recomputed from the classes.
    per = defaultdict(Counter)
    for c in classes:
        for g in c["survivors"]:
            if c["count"] is not None:
                per[g][c["family"]] += c["count"]
    ok(all(dict(per[g]) == out["per_target"][g]["count_by_family"] for g in GROUPS), "per-target counts")
    ok(all(c["tally_made_by_an_observer"] is False for c in classes), "no tally attributed to an observer")
    print("\n%s: %d failure(s)" % ("CHECK PASSED" if not FAIL else "CHECK FAILED", len(FAIL)))
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
