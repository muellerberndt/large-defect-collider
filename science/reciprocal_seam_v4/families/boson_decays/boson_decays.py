"""Release W, Z and scalar contents in the vacancy vacuum under the registered v4 update. See NOTE.md.

Run: RER=/path/to/reverse-engineering-reality SOURCE=/path/to/level202-r13952 PYTHONPATH=$RER \
     OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python -B boson_decays.py --rer $RER --run $SOURCE
"""

import argparse
from collections import Counter
from fractions import Fraction
from functools import cache
from hashlib import sha256
from itertools import combinations, permutations, product
import json
from math import comb, cos, pi, sin, sqrt
import os
from pathlib import Path
import subprocess
import sys
import time
from types import SimpleNamespace

import numpy as np

HERE = Path(__file__).resolve().parent
V4 = HERE.parents[1]
sys.path.insert(0, str(V4))

from audit_sources import MANIFEST, N as OWNERS, WEB, check, digest  # noqa: E402
from markers import SIZE, Window, shot_charge  # noqa: E402

RER_DEFAULT = Path(os.environ["RER"]) if os.environ.get("RER") else HERE.parents[3].parent / "reverse-engineering-reality"
SOURCE = os.environ.get("SOURCE")  # the cut level202-r13952 of campaign 20261213-v4-r13952-01
G = pi / 4
QARR = np.array([0, 1, 0, 0, 0, -3], np.int8)  # vacancy, colour (colour-blind), -, -, upper, lower; thirds of e
LCODE = np.array([0, 1, 0, 0, 2, 3], np.int64)
COL, UP, LO = 1, 4, 5
COUNTS = 24
SURVIVAL = list(range(2, 11))
LATE = [8, 9, 10]
SIZES = (17, 21, 25)
RECUR_SIZE = 29  # supplied, used only to locate the first recurrence of L3 (NOTE.md, Changes after the first control runs)
STEM = 4
GRID = 4096
OFF, SZ = 32, 65
CHUNK = 1 << 17
NAMES = {"u": "ν", "l": "e⁻", "cu": "d̄", "cl": "ū", "ccu": "u", "ccl": "d", "cccu": "e⁺", "cccl": "ν̄"}
CONTENTS = {"W-": (3, 0, 2), "W+": (3, 2, 0), "Z/h": (3, 1, 1)}
LEPTONS = {"ν", "e⁻", "e⁺", "ν̄"}
LINE_UNITS = "centre, fwhm, gamma_line and gamma_line_template in rad per matched count; window, start, end, counts and tau in matched counts"

LEVEL = {
    "1": "1 · substrate",
    "2a": "2a · observer measurement",
    "2b": "2b · emergent consensus universe (not tested)",
}
PROV = {
    "follow": "prepared follow-up on a fresh copy (predicted, not recorded)",
    "archive": "archived history",
    "declared": "declared code",
    "supplied": "supplied apparatus",
    "none": "not tested",
}


def tag(d, level, scope, provenance, **extra):
    d["level"] = LEVEL[level]
    d["scope"] = scope
    d["provenance"] = PROV[provenance]
    d.update(extra)
    return d


def rnd(x, k=12):
    if isinstance(x, dict):
        return {key: rnd(v, k) for key, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [rnd(v, k) for v in x]
    if isinstance(x, (np.bool_, bool)):
        return bool(x)
    if isinstance(x, (np.integer, int)):
        return int(x)
    if isinstance(x, (complex, np.complexfloating)):
        return [rnd(float(x.real), k), rnd(float(x.imag), k)]
    if isinstance(x, (float, np.floating)):
        x = float(x)
        if x != x or x in (float("inf"), float("-inf")):
            return None
        y = float(f"{x:.{k}g}")
        return 0.0 if y == 0 else y
    if isinstance(x, np.ndarray):
        return rnd(x.tolist(), k)
    return x


# ---------------------------------------------------------------- engine


def encode(words):
    """Integer key of each word: ten bits of 4*home + label code per member, members in owner order."""
    n_words = len(words)
    rows, cols = np.nonzero(words)
    k = len(rows) // max(n_words, 1)
    check(len(rows) == k * n_words, "equal inventory in every word")
    pos = cols.reshape(n_words, k).astype(np.int64)
    lab = LCODE[words[rows, cols]].reshape(n_words, k)
    key = np.zeros(n_words, np.int64)
    for j in range(k):
        key |= (pos[:, j] * 4 + lab[:, j]) << (10 * j)
    return key


def enumerate_words(n, counts):
    words = np.zeros((1, n), np.uint8)
    for label, k in zip((COL, UP, LO), counts):
        if not k:
            continue
        choice = np.array(list(combinations(range(n), k)), np.intp).reshape(-1, k)
        rep = np.repeat(words, len(choice), axis=0)
        pos = np.tile(choice, (len(words), 1))
        free = (np.take_along_axis(rep, pos, axis=1) == 0).all(axis=1)
        rep, pos = rep[free], pos[free]
        np.put_along_axis(rep, pos, label, axis=1)
        words = rep
    keys = encode(words)
    order = np.argsort(keys, kind="stable")
    return words[order], keys[order]


def tails(n, edges):
    """M[h, k] = 1 when home h lies on the side of the first end of edge k."""
    adj = {h: [] for h in range(n)}
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    M = np.zeros((n, len(edges)))
    for k, (a, b) in enumerate(edges):
        seen, stack = {a}, [a]
        while stack:
            x = stack.pop()
            for y in adj[x]:
                if {x, y} == {a, b} or y in seen:
                    continue
                seen.add(y)
                stack.append(y)
        M[sorted(seen), k] = 1
    return M


class Space:
    """Colour-blind words with fixed label counts on a tree, in the colour-singlet sector."""

    def __init__(self, n, edges, counts, layers_of):
        self.n = n
        self.edges = [(int(a), int(b)) for a, b in edges]
        self.layers = [tuple(x) for x in layers_of(self.edges)]  # the registered layer rule
        self.counts = tuple(counts)
        self.words, self.keys = enumerate_words(n, counts)
        self.N = len(self.words)
        K = len(self.edges)
        self.perm = np.empty((K, self.N), np.int32)
        self.neg = np.zeros((K, self.N), bool)
        colour = self.words == COL
        for k, (i, j) in enumerate(self.edges):
            sw = self.words.copy()
            sw[:, [i, j]] = self.words[:, [j, i]]
            key = encode(sw)
            idx = np.searchsorted(self.keys, key)
            check(np.all(idx < self.N) and np.array_equal(self.keys[np.minimum(idx, self.N - 1)], key), "closed")
            check(np.array_equal(idx[idx], np.arange(self.N)), "the exchange is an involution")
            self.perm[k] = idx
            lo, hi = min(i, j), max(i, j)
            between = colour[:, lo + 1:hi].sum(axis=1)
            ci, cj = colour[:, i], colour[:, j]
            self.neg[k] = (ci & cj) | ((ci ^ cj) & (between % 2 == 1))
        self.tail = tails(n, self.edges)

    def index(self, word):
        key = encode(np.array([word], np.uint8))[0]
        i = int(np.searchsorted(self.keys, key))
        check(i < self.N and self.keys[i] == key, "word in space")
        return i


def coefficient_tables():
    """Closed-form two-by-two block of one active link, per (own E, other E, sector sign) and price switch."""
    out = {}
    for price_on in (True, False):
        TA = np.zeros((2, SZ, SZ), complex)
        TB = np.zeros((2, SZ, SZ), complex)
        for s, sigma in enumerate((1, -1)):
            for a in range(SZ):
                for b in range(SZ):
                    own = (a - OFF) ** 2 if price_on else 0
                    other = (b - OFF) ** 2 if price_on else 0
                    m = (own + other) / 216 + G
                    d = (own - other) / 216
                    w = sqrt(G * G + d * d)
                    z = complex(cos(m), -sin(m))
                    TA[s, a, b] = z * (cos(w) - 1j * d * sin(w) / w)
                    TB[s, a, b] = z * 1j * G * sigma * sin(w) / w
        out[price_on] = (TA.ravel(), TB.ravel())
    return out


TABLES = coefficient_tables()


class Exterior:
    """Fluxes fixed by Gauss with zero internal flux at the launch word; per-edge coefficient codes."""

    def __init__(self, space, launch):
        q0 = QARR[np.asarray(launch, np.uint8)].astype(np.float64)
        K = len(space.edges)
        E = np.empty((space.N, K), np.int16)
        for s in range(0, space.N, CHUNK):
            dq = QARR[space.words[s:s + CHUNK]].astype(np.float64) - q0
            E[s:s + CHUNK] = np.rint(dq @ space.tail).astype(np.int16)
        check(np.abs(E).max(initial=0) < OFF, "flux table range")
        self.E = E
        self.code = np.empty((K, space.N), np.int32)
        for k in range(K):
            e = E[:, k].astype(np.int32)
            self.code[k] = space.neg[k] * SZ * SZ + (e + OFF) * SZ + (e[space.perm[k]] + OFF)
        e2 = E.astype(np.float64) ** 2
        self.price = e2.sum(axis=1) / 108
        self.idle = []
        for layer in space.layers:
            idle = [k for k in range(K) if k not in layer]
            self.idle.append(np.exp(-1j * e2[:, idle].sum(axis=1) / 108))


def evolve(space, ext, psi0, counts, price_on, observe):
    TA, TB = TABLES[price_on]
    psi = np.array(psi0, complex)
    observe(0, psi)
    for c in range(1, counts + 1):
        li = (c - 1) % len(space.layers)
        for k in space.layers[li]:
            ix = ext.code[k]
            psi = TA[ix][:, None] * psi + TB[ix][:, None] * psi[space.perm[k]]
        if price_on:
            psi *= ext.idle[li][:, None]
        observe(c, psi)
    norm = (abs(psi) ** 2).sum(axis=0)
    check(np.max(abs(norm - 1)) < 1e-12, "norm")
    return psi


# ---------------------------------------------------------------- geometry and readers


class Geometry:
    def __init__(self, L, stem=0, odd_first=False, buffer=1):
        self.L, self.stem_len = L, stem
        self.m = (L - 5) // 2
        # supplied brickwork: links (h, h+1) with h even first; the variant puts h odd first (Changes after the audit)
        path = sorted([(h, h + 1) for h in range(L - 1)], key=lambda e: ((e[0] + odd_first) % 2, e[0]))
        edges = list(path)
        self.n = L + stem
        if stem:
            check(stem == 4, "stem of four homes")
            J, y = self.m + 2, list(range(L, L + 4))
            edges += [(y[0], y[1]), (y[2], y[3]), (J, y[0]), (y[1], y[2])]  # supplied priority
        self.edges = edges
        self.content = list(range(self.m, self.m + 5))
        self.RL = list(range(0, self.m - buffer))
        self.RR = list(range(self.m + 5 + buffer, L))
        self.stem = list(range(L, L + stem))
        self.name = (f"path{L}" + (f"+stem{stem}" if stem else "") + (", odd links first" if odd_first else "")
                     + ("" if buffer else ", receivers without buffer homes"))


def arrangement_words(geo, weak, kind):
    """Launch word(s) and coefficients for a content with weak homes at content indices weak."""
    i, j = weak
    w = [0] * geo.n
    for t, h in enumerate(geo.content):
        if t not in (i, j):
            w[h] = COL
    a, b = geo.content[i], geo.content[j]
    if kind == "W-":
        w[a] = w[b] = LO
        return [(tuple(w), 1.0)], {"W-": [(tuple(w), 1.0)]}
    if kind == "W+":
        w[a] = w[b] = UP
        return [(tuple(w), 1.0)], {"W+": [(tuple(w), 1.0)]}
    w0 = list(w)
    w0[a], w0[b] = UP, LO
    w1 = list(w)
    w1[a], w1[b] = LO, UP
    r = 1 / sqrt(2)
    return [(tuple(w0), 1.0)], {"Z": [(tuple(w0), r), (tuple(w1), r)], "h": [(tuple(w0), r), (tuple(w1), -r)]}


def shifted(word, t, geo):
    out = [0] * geo.n
    for h in range(geo.L):
        if word[h]:
            if not 0 <= h + t < geo.L:
                return None
            out[h + t] = word[h]
    for h in geo.stem:
        if word[h]:
            return None
    return tuple(out)


class Readers:
    """Masks and category codes of one space on one geometry."""

    def __init__(self, space, geo):
        self.space, self.geo = space, geo
        W = space.words
        occ = W != 0
        self.maskC = occ[:, geo.content].all(axis=1)
        self.maskStem = occ[:, geo.stem].any(axis=1) if geo.stem else np.zeros(space.N, bool)

        def side(R):
            sub = W[:, R]
            nc = (sub == COL).sum(axis=1)
            nu = (sub == UP).sum(axis=1)
            nl = (sub == LO).sum(axis=1)
            o = sub != 0
            cnt = o.sum(axis=1)
            first = np.where(cnt > 0, o.argmax(axis=1), 0)
            last = np.where(cnt > 0, len(R) - 1 - o[:, ::-1].argmax(axis=1), -1)
            contiguous = (cnt > 0) & (last - first + 1 == cnt)
            return nc, nu, nl, cnt, contiguous

        ncL, nuL, nlL, cL, kL = side(geo.RL)
        ncR, nuR, nlR, cR, kR = side(geo.RR)
        self.cat = ((ncL + 4 * nuL + 12 * nlL) * 36 + (ncR + 4 * nuR + 12 * nlR)).astype(np.int64)
        total = sum(space.counts)
        arrived = cL + cR == total
        self.mask2B = arrived & kL & kR
        # cluster: every member on the path, on contiguous homes, in any order and at any place (Changes after the audit)
        po = occ[:, :geo.L]
        pc = po.sum(axis=1)
        pf = po.argmax(axis=1)
        pl = geo.L - 1 - po[:, ::-1].argmax(axis=1)
        self.maskCluster = (pc == total) & (pl - pf + 1 == total)

    def support(self, terms):
        return [(self.space.index(w), c) for w, c in terms]

    def translations(self, terms):
        out = []
        for t in range(-self.geo.L, self.geo.L + 1):
            moved = [(shifted(w, t, self.geo), c) for w, c in terms]
            if any(w is None for w, _ in moved):
                continue
            out.append((t, [(self.space.index(w), c) for w, c in moved]))
        return out


class Record:
    """Per-count readings of one or more prepared vectors."""

    def __init__(self, readers, states):
        self.R = readers
        self.names = list(states)
        self.sup = [readers.support(states[k]) for k in self.names]
        self.trans = [readers.translations(states[k]) for k in self.names]
        self.S, self.A, self.Pint, self.P2B, self.stem, self.dist, self.cluster = [], [], [], [], [], [], []

    def psi0(self):
        v = np.zeros((self.R.space.N, len(self.names)), complex)
        for col, sup in enumerate(self.sup):
            for i, c in sup:
                v[i, col] += c
        return v

    def __call__(self, n, psi):
        p = abs(psi) ** 2
        self.S.append(p[self.R.maskC].sum(axis=0))
        self.P2B.append(p[self.R.mask2B].sum(axis=0))
        self.stem.append(p[self.R.maskStem].sum(axis=0))
        self.cluster.append(p[self.R.maskCluster].sum(axis=0))
        self.A.append(np.array([sum(np.conj(c) * psi[i, col] for i, c in sup) for col, sup in enumerate(self.sup)]))
        self.Pint.append(np.array([
            sum(abs(sum(np.conj(c) * psi[i, col] for i, c in sup)) ** 2 for _, sup in tr)
            for col, tr in enumerate(self.trans)
        ]))
        self.dist.append(np.stack([np.bincount(self.R.cat, weights=p[:, col], minlength=1296) for col in range(p.shape[1])]))

    def series(self, col):
        return dict(
            S=np.array([x[col] for x in self.S]),
            A=np.array([x[col] for x in self.A]),
            F=np.array([abs(x[col]) ** 2 for x in self.A]),
            Pint=np.array([x[col] for x in self.Pint]),
            P2B=np.array([x[col] for x in self.P2B]),
            stem=np.array([x[col] for x in self.stem]),
            dist=np.array([x[col] for x in self.dist]),
            cluster=np.array([x[col] for x in self.cluster]),
        )


# ---------------------------------------------------------------- partitions and templates


def decode(cat):
    l, r = divmod(int(cat), 36)

    def parts(x):
        nl, rest = divmod(x, 12)
        nu, nc = divmod(rest, 4)
        return nc, nu, nl

    return parts(l), parts(r)


def frag(p):
    nc, nu, nl = p
    return "c" * nc + "u" * nu + "l" * nl


@cache
def classify(counts):
    """Per category: arrived, unordered partition, SM-like, channel name, charges."""
    out = {}
    for cat in range(1296):
        (a, b) = decode(cat)
        if any(x > y for x, y in zip(a, counts)) or any(x > y for x, y in zip(b, counts)):
            continue
        if any(x + y > z for x, y, z in zip(a, b, counts)):
            continue
        arrived = all(x + y == z for x, y, z in zip(a, b, counts))
        fl, fr = frag(a) or "∅", frag(b) or "∅"
        part = " | ".join(sorted([fl, fr]))
        sm = arrived and a[1] + a[2] == 1 and b[1] + b[2] == 1
        channel = " ".join(sorted([NAMES[frag(a)], NAMES[frag(b)]])) if sm else None
        nl, nr = sum(a), sum(b)
        split = f"{min(nl, nr)}–{max(nl, nr)}" if arrived else None
        lone = None
        if arrived and min(nl, nr) == 1 and max(nl, nr) > 1:
            lone = {"c": "colour", "u": "upper", "l": "lower"}[frag(a) if nl == 1 else frag(b)]
        out[cat] = dict(arrived=arrived, partition=part, sm=sm, channel=channel,
                        QL=a[0] - 3 * a[2], QR=b[0] - 3 * b[2], split=split, lone=lone)
    return out


def ways(counts, a):
    return comb(counts[0], a[0]) * comb(counts[1], a[1]) * comb(counts[2], a[2])


def count_template(counts):
    """Equal weight per way among SM-like partitions (channel counting)."""
    w = Counter()
    for cat, c in classify(counts).items():
        if c["sm"]:
            a, _ = decode(cat)
            w[c["channel"]] += ways(counts, a)
    total = sum(w.values())
    return {k: v / total for k, v in sorted(w.items())}


def independent_dist(members, Ps, geo):
    """Ordered category distribution of independent members: product of single arrival probabilities."""
    d = np.zeros(1296)
    a = [P[geo.RL].sum() for P in Ps]
    b = [P[geo.RR].sum() for P in Ps]
    for sides in product((0, 1), repeat=len(members)):
        p = 1.0
        L = [0, 0, 0]
        R = [0, 0, 0]
        for (label, _), s, x, y in zip(members, sides, a, b):
            slot = {COL: 0, UP: 1, LO: 2}[label]
            if s == 0:
                p *= x
                L[slot] += 1
            else:
                p *= y
                R[slot] += 1
        d[(L[0] + 4 * L[1] + 12 * L[2]) * 36 + (R[0] + 4 * R[1] + 12 * R[2])] += p
    return d


def pair_mask(geo, k):
    """Over (R_L u R_R)^k: both sides non-empty, no coincidence, each side contiguous."""
    R = np.array(geo.RL + geo.RR)
    left = np.array([True] * len(geo.RL) + [False] * len(geo.RR))
    grids = np.meshgrid(*([np.arange(len(R), dtype=np.int8)] * k), indexing="ij")
    idx = np.stack([g.ravel() for g in grids], axis=1)
    pos, isl = R.astype(np.int16)[idx], left[idx]
    srt = np.sort(pos, axis=1)
    distinct = (np.diff(srt, axis=1) > 0).all(axis=1)
    nl = isl.sum(axis=1)
    ok = distinct & (nl > 0) & (nl < k)
    big = 10 ** 4
    lmin = np.where(isl, pos, big).min(axis=1)
    lmax = np.where(isl, pos, -big).max(axis=1)
    rmin = np.where(~isl, pos, big).min(axis=1)
    rmax = np.where(~isl, pos, -big).max(axis=1)
    ok &= (lmax - lmin + 1 == nl) & (rmax - rmin + 1 == k - nl)
    return R, ok.reshape([len(R)] * k)


def cluster_independent(Ps, L):
    """P(independent members on distinct contiguous path homes): sum over places and orders (Changes after the audit)."""
    k = len(Ps)
    M = np.array([P[:L] for P in Ps])
    total = 0.0
    for order in permutations(range(k)):
        v = np.ones(L - k + 1)
        for j, o in enumerate(order):
            v = v * M[j, o:o + L - k + 1]
        total += float(v.sum())
    return total


def independent_pair(Ps, R, mask):
    T = Ps[0][R]
    for P in Ps[1:]:
        T = T[..., None] * P[R]
    return float(T[mask].sum())


def tv(p, q):
    keys = set(p) | set(q)
    return 0.5 * sum(abs(p.get(k, 0) - q.get(k, 0)) for k in keys)


def summarize_window(dists, counts, window):
    """Mean over the window of the category distribution, read as partitions, channels and charges."""
    cls = classify(counts)
    mean = np.mean([dists[n] for n in window], axis=0)
    part, chan, charges, splits, lone = Counter(), Counter(), Counter(), Counter(), Counter()
    arrived = sm = 0.0
    for cat, c in cls.items():
        p = float(mean[cat])
        charges[f"({c['QL']},{c['QR']})"] += p
        if c["arrived"]:
            arrived += p
            part[c["partition"]] += p
            splits[c["split"]] += p
            if c["lone"]:
                lone[c["lone"]] += p
            if c["sm"]:
                sm += p
                chan[c["channel"]] += p
    part_n = {k: v / arrived for k, v in sorted(part.items())} if arrived > 0 else {}
    chan_n = {k: v / sm for k, v in sorted(chan.items())} if sm > 0 else {}
    n_lone = sum(lone.values())
    return dict(
        arrived=arrived,
        sm_fraction=sm / arrived if arrived > 0 else 0.0,
        partitions=part_n,
        splits={k: v / arrived for k, v in sorted(splits.items())} if arrived > 0 else {},
        lone_member_in_one_four={k: v / n_lone for k, v in sorted(lone.items())} if n_lone > 0 else {},
        channels=chan_n,
        charges={k: v for k, v in sorted(charges.items()) if v > 1e-15},
    )


def invisible(dists, counts, window):
    """Both receivers read zero: νν̄-like arrivals first; copies not yet arrived are listed apart (Changes after the audit)."""
    cls = classify(counts)
    mean = np.mean([dists[n] for n in window], axis=0)
    out = {"νν̄-like arrivals": 0.0, "arrivals without a split": 0.0, "other arrivals": 0.0, "copies not yet arrived": 0.0}
    for cat, c in cls.items():
        if c["QL"] == 0 and c["QR"] == 0:
            p = float(mean[cat])
            if not c["arrived"]:
                out["copies not yet arrived"] += p
            elif "∅" in c["partition"]:  # the empty side sorts last (Changes after the second full run)
                out["arrivals without a split"] += p
            elif c["channel"] == "ν ν̄":
                out["νν̄-like arrivals"] += p
            else:
                out["other arrivals"] += p
    out["both receivers read zero"] = sum(out.values())
    return out


# ---------------------------------------------------------------- line


def line(A):
    A = np.asarray(A, complex)
    n = np.arange(len(A))
    w = -pi + 2 * pi * np.arange(GRID) / GRID
    P = abs(np.exp(1j * np.outer(w, n)) @ A) ** 2
    k = int(np.argmax(P))
    half = P[k] / 2
    dw = 2 * pi / GRID

    def walk(step):
        prev = P[k]
        for j in range(1, GRID // 2 + 1):
            cur = P[(k + step * j) % GRID]
            if cur < half:
                return (j - 1 + (prev - half) / (prev - cur)) * dw
            prev = cur
        return None

    left, right = walk(-1), walk(1)
    return dict(centre=float(w[k]), fwhm=None if left is None or right is None else left + right)


def exp_window(F, nw):
    best = None
    for a in range(1, nw - 3):
        for b in range(a + 4, nw + 1):
            y = F[a:b + 1]
            if np.any(y <= 1e-300):
                continue
            x = np.arange(a, b + 1)
            ly = np.log(y)
            slope, icpt = np.polyfit(x, ly, 1)
            res = np.max(abs(ly - (slope * x + icpt)))
            if slope < 0 and res <= 0.05:
                cand = (b - a + 1, -a, float(slope), float(res))
                if best is None or cand[:2] > best[:2]:
                    best = cand
    if best is None:
        return None
    length, a, slope, res = best
    return dict(start=-a, end=-a + length - 1, counts=length, slope=slope, tau=-1 / slope, residual=res)


def gamma_line(fwhm, nw):
    """Window-corrected width: the decay rate whose pure exponential over the same window has this FWHM."""
    if fwhm is None:
        return None
    n = np.arange(nw + 1)

    def f(g):
        return line(np.exp(-g * n / 2))["fwhm"]

    if fwhm <= f(0.0):
        return 0.0
    lo, hi = 0.0, 0.01
    while True:
        v = f(hi)
        if v is None or v >= fwhm:
            break
        lo, hi = hi, 2 * hi
        if hi > 64:
            return None
    for _ in range(60):
        mid = (lo + hi) / 2
        v = f(mid)
        if v is None or v >= fwhm:
            hi = mid
        else:
            lo = mid
    v = f(lo)
    if v is None or abs(v - fwhm) > 1e-3 * fwhm:
        return None
    return (lo + hi) / 2


def line_reading(A, A_I, nw):
    F = abs(np.asarray(A)) ** 2
    obs, tpl = line(A[:nw + 1]), line(A_I[:nw + 1])
    win = exp_window(F, nw)
    gt = obs["fwhm"] * win["tau"] if (win and obs["fwhm"] is not None) else None
    inf = float("inf")  # an unresolved template line is broader than any resolved one
    R2 = bool(
        obs["fwhm"] is not None
        and obs["fwhm"] <= 0.5 * (inf if tpl["fwhm"] is None else tpl["fwhm"])
        and gt is not None
        and 0.9 <= gt <= 1.1
    )
    g_obs, g_tpl = gamma_line(obs["fwhm"], nw), gamma_line(tpl["fwhm"], nw)
    gt2 = g_obs * win["tau"] if (win and g_obs is not None) else None
    R2p = bool(
        g_obs is not None
        and g_obs <= 0.5 * (inf if g_tpl is None else g_tpl)
        and gt2 is not None
        and 0.9 <= gt2 <= 1.1
    )
    return dict(window=nw, line=obs, template_line=tpl, exponential_window=win, gamma_tau=gt, R2=R2,
                gamma_line=g_obs, gamma_line_template=g_tpl, gamma_line_tau=gt2, R2_prime=R2p, units=LINE_UNITS)


# ---------------------------------------------------------------- singles and candidates


class Lab:
    """Spaces, singles and templates on one geometry."""

    def __init__(self, geo, layers_of):
        self.geo = geo
        self.layers_of = layers_of
        self.spaces = {}
        self.readers = {}
        self.single_cache = {}
        self.masks = {}

    def space(self, counts):
        if counts not in self.spaces:
            sp = Space(self.geo.n, self.geo.edges, counts, self.layers_of)
            self.spaces[counts] = sp
            self.readers[counts] = Readers(sp, self.geo)
        return self.spaces[counts], self.readers[counts]

    def single(self, label, x, price_on=True):
        key = (label, x, price_on)
        if key not in self.single_cache:
            counts = {COL: (1, 0, 0), UP: (0, 1, 0), LO: (0, 0, 1)}[label]
            sp, _ = self.space(counts)
            w = [0] * self.geo.n
            w[x] = label
            ext = Exterior(sp, w)
            i0 = sp.index(w)
            where = np.nonzero(sp.words)[1]
            P, A = [], []

            def obs(n, psi):
                p = abs(psi[:, 0]) ** 2
                P.append(np.bincount(where, weights=p, minlength=self.geo.n))
                A.append(psi[i0, 0])

            psi0 = np.zeros((sp.N, 1), complex)
            psi0[i0] = 1
            evolve(sp, ext, psi0, COUNTS, price_on, obs)
            self.single_cache[key] = (np.array(P), np.array(A))
        return self.single_cache[key]

    def pmask(self, k):
        if k not in self.masks:
            self.masks[k] = pair_mask(self.geo, k)
        return self.masks[k]


def members_of(terms):
    w = terms[0][0]
    return [(lab, h) for h, lab in enumerate(w) if lab]


def templates(lab, components, price_on=True):
    """Independent-member templates; probabilities are the equal mixture over components."""
    geo = lab.geo
    k = len(members_of(components[0]))
    R, mask = lab.pmask(k)
    out = dict(S=np.zeros(COUNTS + 1), Pint=np.zeros(COUNTS + 1), P2B=np.zeros(COUNTS + 1),
               dist=np.zeros((COUNTS + 1, 1296)), cluster=np.zeros(COUNTS + 1))
    for comp in components:
        mem = members_of(comp)
        singles = [lab.single(label, x, price_on) for label, x in mem]
        for n in range(COUNTS + 1):
            Ps = [s[0][n] for s in singles]
            out["S"][n] += np.prod([P[geo.content].sum() for P in Ps]) / len(components)
            pint = 0.0
            for t in range(-geo.L, geo.L + 1):
                if all(0 <= x + t < geo.L for _, x in mem):
                    pint += np.prod([P[x + t] for P, (_, x) in zip(Ps, mem)])
            out["Pint"][n] += pint / len(components)
            out["P2B"][n] += independent_pair(Ps, R, mask) / len(components)
            out["dist"][n] += independent_dist(mem, Ps, geo) / len(components)
            out["cluster"][n] += cluster_independent(Ps, geo.L) / len(components)
    ref = [lab.single(label, x, price_on) for label, x in members_of(components[0])]
    out["A"] = np.prod([s[1] for s in ref], axis=0)
    out["F"] = abs(out["A"]) ** 2
    return out


def run_content(lab, kind, weak, price_on=True, with_templates=True):
    """Joint release of one content kind (W-, W+ or Z/h batched) for one arrangement."""
    counts = CONTENTS[kind]
    sp, rd = lab.space(counts)
    launch, states = arrangement_words(lab.geo, weak, kind)
    ext = Exterior(sp, launch[0][0])
    rec = Record(rd, states)
    evolve(sp, ext, rec.psi0(), COUNTS, price_on, rec)
    out = {}
    for col, name in enumerate(rec.names):
        s = rec.series(col)
        comps = [[t] for t in states[name]]
        tpl = templates(lab, comps, price_on) if with_templates else None
        out[name] = dict(series=s, template=tpl, words=sp.N, counts=counts, launch=launch[0][0],
                         layers=[list(x) for x in sp.layers])
    return out


def mean_over(x, window):
    return float(np.mean([x[n] for n in window]))


def breakup(tv_ind):
    """The break-up clause of the fate rule."""
    return "independent break-up" if tv_ind <= 0.1 else "correlated break-up"


def fate(res, window_s=SURVIVAL, window_l=LATE):
    s, t = res["series"], res["template"]
    counts = res["counts"]
    pint = mean_over(s["Pint"], window_s)
    p2b, p2bi = mean_over(s["P2B"], window_l), mean_over(t["P2B"], window_l)
    obs = summarize_window(s["dist"], counts, window_l)
    ind = summarize_window(t["dist"], counts, window_l)
    tv_ind = tv(obs["partitions"], ind["partitions"])
    if pint >= 0.5:
        verdict = "persists"
    elif p2b >= 0.05 and p2b >= 2 * p2bi:
        verdict = "two bound fragments"
    else:
        verdict = breakup(tv_ind)
    return dict(mean_Pint=pint, mean_P2B=p2b, mean_P2B_independent=p2bi, tv_to_independent=tv_ind, fate=verdict)


def criteria(res, nw, window_l=LATE):
    s, t = res["series"], res["template"]
    counts = res["counts"]
    R1v = mean_over(s["S"] - t["S"], SURVIVAL)
    ln = line_reading(s["A"], t["A"], nw)
    obs = summarize_window(s["dist"], counts, window_l)
    ind = summarize_window(t["dist"], counts, window_l)
    cnt = count_template(counts)
    C1 = obs["arrived"] >= 0.05 and obs["sm_fraction"] >= 0.9
    tv2 = tv(obs["channels"], cnt) if obs["channels"] else None
    C2 = tv2 is not None and tv2 <= 0.1
    tv3 = tv(obs["partitions"], ind["partitions"]) if obs["partitions"] else None
    C3 = tv3 is not None and tv3 >= 0.1
    R1p = mean_over(s["Pint"] - t["Pint"], SURVIVAL)
    return dict(
        R1=dict(mean_S_minus_SI=R1v, pass_=R1v >= 0.05),
        R1_prime=dict(mean_Pint_minus_Pint_I=R1p, pass_=R1p >= 0.05),
        R2=ln,
        resonance=bool(R1v >= 0.05 and ln["R2"]),
        resonance_prime=bool(R1p >= 0.05 and ln["R2_prime"]),
        C1=dict(arrived=obs["arrived"], sm_fraction=obs["sm_fraction"], pass_=bool(C1)),
        C2=dict(tv_to_count=tv2, pass_=bool(C2)),
        C3=dict(tv_to_independent=tv3, pass_=bool(C3)),
        channels_verdict=bool(C1 and C2 and C3),
        observed=obs,
        independent=ind,
        independent_note="T_ind is the product of single-member arrival probabilities and holds only configurations "
        "in which every member arrived; its charges and invisible fraction are read over those configurations.",
        count_template=cnt,
        count_template_note="T_count gives equal weight per way among SM-like partitions: the colour-counting template, "
        "not the Standard Model weighting. The Standard Model weights the Z channels by couplings, and the h channels by "
        "Yukawa couplings with no tree-level νν̄.",
    )


def compact(res, window_l=LATE, ext_window=None):
    """JSON block of one content release."""
    s, t = res["series"], res["template"]
    counts = res["counts"]
    out = dict(
        words=res["words"],
        layers=res["layers"],
        launch_word="".join(".c..ul"[x] for x in res["launch"]),
        S=s["S"], S_independent=t["S"], F=s["F"], F_independent=t["F"],
        P_int=s["Pint"], P_int_independent=t["Pint"],
        P_2B=s["P2B"], P_2B_independent=t["P2B"],
        cluster=s["cluster"], cluster_independent=t["cluster"],
        mean_cluster_survival_window=mean_over(s["cluster"], SURVIVAL),
        mean_cluster_independent_survival_window=mean_over(t["cluster"], SURVIVAL),
        all_arrived=[sum(s["dist"][n][c] for c, v in classify(counts).items() if v["arrived"]) for n in range(COUNTS + 1)],
        late=summarize_window(s["dist"], counts, window_l),
        late_independent=summarize_window(t["dist"], counts, window_l),
        fate=fate(res),
    )
    if s["stem"].any():
        out["stem_occupancy"] = s["stem"]
    if counts == (3, 1, 1):
        out["invisible"] = invisible(s["dist"], counts, window_l)
        out["invisible_independent"] = invisible(t["dist"], counts, window_l)
    if ext_window:
        out["extended_window"] = ext_window
        out["extended"] = summarize_window(s["dist"], counts, ext_window)
        out["extended_independent"] = summarize_window(t["dist"], counts, ext_window)
    return out


def recurrence_by_reader(a, b):
    """Per reader, the first count at which it differs between two sizes by more than 1e-10."""
    sa, sb = a["series"], b["series"]
    out = {}
    for k in ("S", "F", "Pint", "P2B", "dist"):
        out[k] = None
        for n in range(COUNTS + 1):
            if np.max(abs(np.asarray(sa[k][n]) - np.asarray(sb[k][n]))) > 1e-10:
                out[k] = n
                break
    return out


def recurrence(a, b):
    """First count at which any reading differs between two sizes by more than 1e-10."""
    found = [v for v in recurrence_by_reader(a, b).values() if v is not None]
    return min(found) if found else None


# ---------------------------------------------------------------- controls


def full_word(cb, perm):
    out, it = list(cb), iter(perm)
    for h, x in enumerate(cb):
        if x == COL:
            out[h] = next(it)
    return tuple(out)


def parity(p):
    s, p = 1, list(p)
    for i in range(len(p)):
        for j in range(i + 1, len(p)):
            if p[i] > p[j]:
                s = -s
    return s


def sector_case(Sector, layers_of, n, edges, terms_by_name, counts, label):
    """E1: the colour-blind engine against the registered Sector with full labels."""
    launch = terms_by_name[next(iter(terms_by_name))][0][0]
    full0 = full_word(launch, (1, 2, 3)[:counts[0]])
    sec = Sector(edges, {h: full0[h] for h in range(n)}, [0] * len(edges))
    sp = Space(n, edges, counts, layers_of)
    ext = Exterior(sp, launch)
    check(sp.layers == [tuple(x) for x in sec.layers], "same layers")
    lookup = {w: k for k, w in enumerate(sec.words)}
    perms = list(permutations((1, 2, 3))) if counts[0] == 3 else [(1,) * counts[0]]
    norm = 1 / sqrt(len(perms)) if counts[0] == 3 else 1.0
    sgn = [parity(p) if counts[0] == 3 else 1 for p in perms]
    # flux agreement word by word
    flux_ok = True
    for k, w in enumerate(sec.words):
        cb = tuple(COL if x in (1, 2, 3) else x for x in w)
        i = sp.index(cb)
        flux_ok &= tuple(int(x) for x in ext.E[i]) == tuple(int(x) for x in sec.fluxes[k])
    out = dict(case=label, homes=n, edges=len(edges), words_full=len(sec.words), words_colour_blind=sp.N,
               layers=[list(x) for x in sp.layers], flux_agreement=bool(flux_ok))
    worst = 0.0
    leak = 0.0
    for name, terms in terms_by_name.items():
        v = np.zeros(len(sec.words), complex)
        for w, c in terms:
            for p, s in zip(perms, sgn):
                v[lookup[full_word(w, p)]] += c * s * norm
        mine = np.zeros((sp.N, 1), complex)
        for w, c in terms:
            mine[sp.index(w), 0] += c
        hist = []
        evolve(sp, ext, mine, 6, True, lambda n, psi: hist.append(psi[:, 0].copy()))
        for n in range(1, 7):
            ref = sec.evolve(n, initial=v)
            proj = np.zeros(sp.N, complex)
            for i, cb in enumerate(sp.words):
                for p, s in zip(perms, sgn):
                    proj[i] += s * norm * ref[lookup[full_word(tuple(cb), p)]]
            leak = max(leak, abs(1 - np.vdot(proj, proj).real))
            worst = max(worst, float(np.max(abs(proj - hist[n]))))
    out.update(max_amplitude_difference=worst, singlet_leak=leak, pass_=bool(worst <= 1e-12 and leak <= 1e-12 and flux_ok))
    return out


def engine_check(Sector, layers_of):
    cases = []
    path6 = sorted([(h, h + 1) for h in range(5)], key=lambda e: (e[0] % 2, e[0]))
    path7 = sorted([(h, h + 1) for h in range(6)], key=lambda e: (e[0] % 2, e[0]))
    y7 = [(0, 1), (2, 3), (1, 2), (3, 4), (5, 6), (2, 5)]
    y6 = [(0, 1), (2, 3), (1, 2), (4, 5), (1, 4)]
    r = 1 / sqrt(2)
    c, u, l = COL, UP, LO
    cases.append(sector_case(Sector, layers_of, 6, path6, {"W-": [((c, c, l, l, c, 0), 1.0)]}, (3, 0, 2), "path6 W-"))
    cases.append(sector_case(Sector, layers_of, 6, path6, {"W+": [((c, c, u, u, c, 0), 1.0)]}, (3, 2, 0), "path6 W+"))
    cases.append(sector_case(Sector, layers_of, 6, path6,
                             {"Z": [((c, c, u, l, c, 0), r), ((c, c, l, u, c, 0), r)],
                              "h": [((c, c, u, l, c, 0), r), ((c, c, l, u, c, 0), -r)]}, (3, 1, 1), "path6 Z and h"))
    cases.append(sector_case(Sector, layers_of, 7, path7, {"W-": [((0, c, l, c, l, c, 0), 1.0)]}, (3, 0, 2), "path7 W- c l c l c"))
    cases.append(sector_case(Sector, layers_of, 7, y7, {"W-": [((c, c, l, l, c, 0, 0), 1.0)]}, (3, 0, 2), "Y7 W-"))
    cases.append(sector_case(Sector, layers_of, 6, y6,
                             {"Z": [((c, u, l, c, c, 0), r), ((c, l, u, c, c, 0), r)],
                              "h": [((c, u, l, c, c, 0), r), ((c, l, u, c, c, 0), -r)]}, (3, 1, 1), "Y6 Z and h"))
    cases.append(sector_case(Sector, layers_of, 6, path6, {"lower": [((0, 0, l, 0, 0, 0), 1.0)]}, (0, 0, 1), "path6 single lower"))
    cases.append(sector_case(Sector, layers_of, 6, path6, {"upper": [((0, 0, u, 0, 0, 0), 1.0)]}, (0, 1, 0), "path6 single upper"))
    cases.append(sector_case(Sector, layers_of, 6, path6, {"colour": [((0, 0, c, 0, 0, 0), 1.0)]}, (1, 0, 0), "path6 single colour"))
    cases.append(sector_case(Sector, layers_of, 2, [(0, 1)],
                             {"strict pair": [((u, l), r), ((l, u), -r)]}, (0, 1, 1), "isolated strict pair"))
    cases.append(sector_case(Sector, layers_of, 6, path6,
                             {"strict pair": [((0, 0, u, l, 0, 0), r), ((0, 0, l, u, 0, 0), -r)]}, (0, 1, 1), "path6 strict pair"))
    cases.append(sector_case(Sector, layers_of, 6, path6, {"two lowers": [((0, 0, l, l, 0, 0), 1.0)]}, (0, 0, 2), "path6 two lowers"))
    return dict(cases=cases, pass_=all(x["pass_"] for x in cases), counts_compared=list(range(1, 7)))


def far_pair_check(layers_of):
    """N1: members launched 26 homes apart reproduce the product of single releases.

    The same real product feeds N2: the observed category reader with interleaved receivers (even homes and odd homes)
    against T_ind from the two single releases (Changes after the audit)."""
    L = 40
    edges = sorted([(h, h + 1) for h in range(L - 1)], key=lambda e: (e[0] % 2, e[0]))
    out, n2 = [], []
    for name, labels, counts in (("colour and lower", (COL, LO), (1, 0, 1)), ("two lowers", (LO, LO), (0, 0, 2))):
        xs = (7, 33)
        sp = Space(L, edges, counts, layers_of)
        w = [0] * L
        w[xs[0]], w[xs[1]] = labels
        ext = Exterior(sp, w)
        psi0 = np.zeros((sp.N, 1), complex)
        psi0[sp.index(w)] = 1
        joint = []
        evolve(sp, ext, psi0, 12, True, lambda n, psi: joint.append(abs(psi[:, 0]) ** 2))
        singles = []
        for lab_, x in zip(labels, xs):
            c1 = {COL: (1, 0, 0), LO: (0, 0, 1)}[lab_]
            s1 = Space(L, edges, c1, layers_of)
            w1 = [0] * L
            w1[x] = lab_
            e1 = Exterior(s1, w1)
            p0 = np.zeros((s1.N, 1), complex)
            p0[s1.index(w1)] = 1
            hist = []
            evolve(s1, e1, p0, 12, True, lambda n, psi: hist.append(abs(psi[:, 0]) ** 2))
            where = np.nonzero(s1.words)[1]
            singles.append([np.bincount(where, weights=h, minlength=L) for h in hist])
        worst = 0.0
        rows, cols = np.nonzero(sp.words)
        pos = cols.reshape(sp.N, 2)
        labs = sp.words[rows, cols].reshape(sp.N, 2)
        if labels[0] == labels[1]:
            first, second = pos[:, 0], pos[:, 1]  # identical labels keep their order
        else:
            first = np.where(labs[:, 0] == labels[0], pos[:, 0], pos[:, 1])
            second = np.where(labs[:, 0] == labels[0], pos[:, 1], pos[:, 0])
        for n in range(13):
            prod_ = singles[0][n][first] * singles[1][n][second]
            worst = max(worst, float(np.max(abs(prod_ - joint[n]))))
        out.append(dict(pair=name, homes=L, launch=list(xs), counts=12, max_difference=worst, pass_=worst <= 1e-12))
        g = SimpleNamespace(L=L, n=L, content=list(xs), stem=[], RL=list(range(0, L, 2)), RR=list(range(1, L, 2)))
        rec = Record(Readers(sp, g), {name: [(tuple(w), 1.0)]})
        for n in range(13):
            rec(n, np.sqrt(joint[n])[:, None])
        d_obs = rec.series(0)["dist"]
        mem = list(zip(labels, xs))
        d_ind = [independent_dist(mem, [singles[0][n], singles[1][n]], g) for n in range(13)]
        worst_cat = max(float(np.max(abs(d_obs[n] - d_ind[n]))) for n in range(13))
        worst_tv = max(tv(summarize_window(d_obs, counts, [n])["partitions"], summarize_window(d_ind, counts, [n])["partitions"])
                       for n in range(13))
        n2.append(dict(pair=name, receivers="even homes | odd homes", counts=list(range(13)),
                       max_category_difference=worst_cat, max_partition_tv=worst_tv,
                       pass_=bool(worst_cat <= 1e-12 and worst_tv <= 1e-12)))
    return dict(cases=out, pass_=all(x["pass_"] for x in out)), n2


def n2_planted(lab):
    """N2 on planted five-member states on the criteria path: the observed reader (Record) against T_ind.

    Member j may sit only on the path homes h with h mod 5 = j, uniformly, so the planted product is a state of the
    content's own words. The correlated plant puts every member on its left-receiver homes or every member on its
    right-receiver homes with equal weight; T_ind then uses the plant's own single-member marginals and must fail."""
    geo = lab.geo
    out = {}
    for kind, counts in CONTENTS.items():
        sp, rd = lab.space(counts)
        launch, _ = arrangement_words(geo, (2, 3), kind)
        mem = members_of(launch)
        k = len(mem)
        homes = [[h for h in range(geo.L) if h % k == j] for j in range(k)]
        left = [[h for h in H if h in geo.RL] for H in homes]
        right = [[h for h in H if h in geo.RR] for H in homes]

        def planted(groups):
            p = np.zeros(sp.N)
            weight = 1.0 / float(np.prod([len(g_) for g_ in groups]))
            for combo in product(*groups):
                w = [0] * geo.n
                for (label, _), h in zip(mem, combo):
                    w[h] = label
                p[sp.index(tuple(w))] += weight
            return p

        def uniform(groups):
            return [np.bincount(g_, minlength=geo.n) / len(g_) for g_ in groups]

        arrived = [c for c, v in classify(counts).items() if v["arrived"]]
        cases = {}
        for case, p, Ps in (
            ("product", planted(homes), uniform(homes)),
            ("correlated", 0.5 * planted(left) + 0.5 * planted(right),
             [0.5 * a + 0.5 * b for a, b in zip(uniform(left), uniform(right))]),
        ):
            rec = Record(rd, {kind: [(launch[0][0], 1.0)]})
            rec(0, np.sqrt(p)[:, None])
            d_obs = rec.series(0)["dist"]
            d_ind = [independent_dist(mem, Ps, geo)]
            o, i = summarize_window(d_obs, counts, [0]), summarize_window(d_ind, counts, [0])
            t3 = tv(o["partitions"], i["partitions"])
            cases[case] = dict(arrived_observed_reader=o["arrived"], arrived_independent=i["arrived"],
                               max_category_difference=float(np.max(abs(d_obs[0][arrived] - d_ind[0][arrived]))),
                               tv_partitions=t3, break_up_clause=breakup(t3))
        out[kind] = cases
    ok = all(c["product"]["tv_partitions"] <= 1e-12 and c["product"]["max_category_difference"] <= 1e-12
             and c["product"]["break_up_clause"] == "independent break-up"
             and c["correlated"]["tv_partitions"] >= 0.1 and c["correlated"]["break_up_clause"] == "correlated break-up"
             for c in out.values())
    return dict(path=geo.L, member_homes="path homes h with h mod 5 = j for member j, in launch order (disjoint)",
                weights="uniform on those homes", contents=out, pass_=bool(ok))


def block_walk(L, start, counts):
    """Supplied rigid carrier: block position walking with the brickwork coin exp(-ig(I-S)), no price."""
    nb = L - 4
    b = np.zeros(nb, complex)
    b[start] = 1
    hist = [b.copy()]
    stay, hop = (1 - 1j) / 2, (1 + 1j) / 2
    for c in range(1, counts + 1):
        parity_ = (c - 1) % 2
        nb_ = b.copy()
        for x in range(parity_, nb - 1, 2):
            nb_[x] = stay * b[x] + hop * b[x + 1]
            nb_[x + 1] = hop * b[x] + stay * b[x + 1]
        b = nb_
        hist.append(b.copy())
    return hist


def rigid_carrier(lab, kind="W-", weak=(2, 3)):
    """K1: the content as a supplied rigid block; every reader unchanged."""
    geo = lab.geo
    counts = CONTENTS[kind]
    sp, rd = lab.space(counts)
    _, states = arrangement_words(geo, weak, kind)
    name = next(iter(states))
    terms = states[name]
    rec = Record(rd, {name: terms})
    hist = block_walk(geo.L, geo.m, COUNTS)
    for n, b in enumerate(hist):
        psi = np.zeros((sp.N, 1), complex)
        for x in range(len(b)):
            if b[x] == 0:
                continue
            for w, c in terms:
                ww = shifted(w, x - geo.m, geo)
                psi[sp.index(ww), 0] += b[x] * c
        rec(n, psi)
    s = rec.series(0)
    tpl = templates(lab, [[t] for t in terms])
    res = dict(series=s, template=tpl, counts=counts)
    f = fate(res)
    d = mean_over(s["S"] - tpl["S"], SURVIVAL)
    dp = mean_over(s["Pint"] - tpl["Pint"], SURVIVAL)
    return dict(content=name, mean_P_int=f["mean_Pint"], mean_S_minus_SI=d, mean_Pint_minus_Pint_I=dp, fate=f["fate"],
                mean_cluster=mean_over(s["cluster"], SURVIVAL),
                pass_=bool(f["mean_Pint"] >= 0.5 and d >= 0.05 and f["fate"] == "persists"),
                K1_prime_pass=bool(dp >= 0.05 and f["fate"] == "persists"))


def golden_rule():
    """K2: discrete level at band centre coupled to the end of a chain, continuous time per count."""
    J, v, M, nw = Fraction(5, 3), Fraction(1, 2), 200, 19
    H = np.zeros((M + 1, M + 1))
    H[0, 1] = H[1, 0] = float(v)
    for i in range(1, M):
        H[i, i + 1] = H[i + 1, i] = float(J)
    val, vec = np.linalg.eigh(H)
    amp = vec[0] ** 2
    A = np.array([np.sum(amp * np.exp(-1j * val * n)) for n in range(nw + 1)])
    gamma_gr = float(2 * v * v / J)
    # exact pole: x(1 - v^2/(2J^2)) = v^2/(2J^2) sqrt(4J^2 + x^2), Gamma = 2x
    a = float(v * v / (2 * J * J))
    x = gamma_gr / 2
    for _ in range(200):
        x = a * sqrt(4 * float(J) ** 2 + x * x) / (1 - a)
    F = abs(A) ** 2
    ln_ = line(A)
    win = exp_window(F, nw)
    gt = ln_["fwhm"] * win["tau"] if win else None
    ok = ln_["fwhm"] is not None and abs(ln_["fwhm"] - gamma_gr) <= 0.1 * gamma_gr and gt is not None and 0.9 <= gt <= 1.1
    prime = []
    for w in (19, 10, 8):  # 8 is the line window of L2 (Changes after the audit)
        lw = line(A[:w + 1])
        ww = exp_window(F, w)
        g = gamma_line(lw["fwhm"], w)
        gt2 = g * ww["tau"] if (ww and g is not None) else None
        okp = g is not None and abs(g - 2 * x) <= 0.1 * 2 * x and gt2 is not None and 0.9 <= gt2 <= 1.1
        prime.append(dict(window=w, fwhm=lw["fwhm"], gamma_line=g, exponential_window=ww, gamma_line_tau=gt2,
                          pass_=bool(okp)))
    return dict(J=float(J), v=float(v), sites=M, window=nw, gamma_golden_rule=gamma_gr, gamma_exact_pole=2 * x,
                fwhm=ln_["fwhm"], centre=ln_["centre"], exponential_window=win, gamma_tau=gt, pass_=bool(ok),
                K2_prime=prime, K2_prime_pass=all(c["pass_"] for c in prime),
                units="gamma, fwhm, centre and gamma_line in rad per count of the supplied chain; window and tau in counts")


def two_fragments(lab):
    """K3: supplied rigid fragments of W- moving outward one home per count."""
    geo = lab.geo
    sp, rd = lab.space(CONTENTS["W-"])
    launch, _ = arrangement_words(geo, (2, 3), "W-")
    w0 = launch[0][0]
    out = []
    for name, left, right, chan in (("{cccl} | {l}", "cccl", "l", "e⁻ ν̄"), ("{ccl} | {cl}", "ccl", "cl", "d ū")):
        rec = Record(rd, {"W-": [(w0, 1.0)]})
        for n in range(COUNTS + 1):
            if n == 0:
                w = w0
            else:
                x = max(0, geo.m + 1 - n)
                y = min(geo.L - len(right), geo.m + 4 + n - len(right) + 1)
                w = [0] * geo.n
                for t, ch in enumerate(left):
                    w[x + t] = {"c": COL, "l": LO}[ch]
                for t, ch in enumerate(right):
                    w[y + t] = {"c": COL, "l": LO}[ch]
                w = tuple(w)
            psi = np.zeros((sp.N, 1), complex)
            psi[sp.index(w), 0] = 1
            rec(n, psi)
        s = rec.series(0)
        late = summarize_window(s["dist"], (3, 0, 2), LATE)
        p2b = mean_over(s["P2B"], LATE)
        ok = abs(late["channels"].get(chan, 0) - 1) < 1e-12 and abs(late["sm_fraction"] - 1) < 1e-12 and abs(p2b - 1) < 1e-12
        out.append(dict(supplied=name, channel=chan, channel_fraction=late["channels"].get(chan, 0),
                        sm_fraction=late["sm_fraction"], P_2B=p2b, pass_=bool(ok)))
    return dict(cases=out, pass_=all(x["pass_"] for x in out))


# ---------------------------------------------------------------- declared readings


def stability_of_singles(rer, run, charts):
    lifts = list(charts.lifts())
    conserving = 0
    for _, _, u in lifts:
        conserving += bool(max(abs(u[3, 4]), abs(u[4, 3])) <= 1e-12 and np.max(abs(u[:3, 3:])) <= 1e-12)
    processes = [
        dict(process="booked full exchange used by the release", source="model/candidate_laws/reciprocal_seam/electric.py:57-59; "
             "model/candidate_laws/reciprocal_seam_v4/dynamics.py:82-86",
             reading="permutes the two labels of a link and moves their charge current; the inventory is conserved"),
        dict(process="release domain", source="model/candidate_laws/reciprocal_seam_v4/dynamics.py:56-58",
             reading="only vacancies and singles after preparation; no double, hence no strict write inside a release"),
        dict(process="native repair comparison", source="model/candidate_laws/reciprocal_seam/electric.py:46-54",
             reading="identity on every pair except (vacancy, double) (lines 51-52)"),
        dict(process="strict write and collar coin", source="model/experiments/joined_seam/replay.py:57-72",
             reading="writes an upper-lower pair from (vacancy, double), (u,l) with +1/2 and (l,u) with -1/2 per coin "
             "(lines 65-68); other load pairs are relabelled by slot, which permutes the two labels (lines 69-71); "
             "no single changes its label"),
        dict(process="face step", source="model/candidate_laws/reciprocal_seam/electric.py:119-136",
             reading="changes link fluxes and face values only"),
        dict(process="booked port pulses and chart lifts (apparatus)", source="model/candidate_laws/reciprocal_seam_v4/charts.py:46-75; "
             "the RER note reciprocal_seam_v4/SPEC.md, line 9 (bookings, charts and reference kept)", reading=f"unitaries on the five-level code, block diagonal in colour and weak labels; "
             f"{conserving} of {len(lifts)} lifts commute with the declared charge, the others rotate an upper into a lower "
             "and need a supplied charge reference; booked by an apparatus, not run by the release"),
    ]
    census = archive_census(run)
    return tag(dict(processes=processes, lifts=len(lifts), charge_conserving_lifts=conserving,
                    reading="On the release domain no registered process changes the label of a single. "
                    "Exchange permutes labels, births need a double, and the booked lifts are apparatus.",
                    archive=census), "1", "shared record", "declared")


def archive_census(run):
    check(digest(run / "manifest.json") == MANIFEST, "manifest before any archive read")
    marks_path = WEB / "markers.json"
    marks = json.loads(marks_path.read_bytes())
    out = []
    for start, marker in zip((0, OWNERS - SIZE), marks["windows"], strict=True):
        check(marker["first_row"] == start, "window start")
        w = Window(run, start)
        hashes = {k: sha256(b.tobytes()).hexdigest() for k, b in w.buffers.items()}
        check(hashes == marker["input_sha256"], "window inputs")
        core = w.core == 1
        held = np.flatnonzero(core & (w.r[:, 2] == 1))
        formed = np.flatnonzero(core & (w.r[:, 2] == 2))
        shot = np.array([shot_charge(int(w.keys[i])) for i in held])
        load = (w.r[held, 0] == 1) & (w.r[held, 1] == 1)
        charge = w.e[held, 5] == w.e[held, 6]
        sharp = w.e[held, 6] == shot
        out.append(dict(first_row=start, rows=SIZE, core=int(core.sum()), held_singles=len(held),
                        held_load_1_to_1=int(load.sum()), held_charge_equal_settled=int(charge.sum()),
                        settled_equal_shot=int(sharp.sum()),
                        held_charges=dict(sorted(Counter(int(x) for x in w.e[held, 6]).items())),
                        strict_formed=len(formed),
                        strict_settled_charges=dict(sorted(Counter(int(x) for x in w.e[formed, 6]).items())),
                        input_sha256=hashes))
    return tag(dict(windows=out, markers_sha256=digest(marks_path), manifest_sha256=MANIFEST,
                    note="Check of the storage of the archived history, not of the stability of singles. The producer "
                    "writes the compared values equal by construction: coupled/coupled_run.cpp lines 122-123 set the "
                    "initial and settled load and the held flag, coupled/electric_run.cpp lines 113-114 set the settled "
                    "charge of a single to its shot charge, and only the strict branches (coupled_run.cpp line 142, "
                    "electric_run.cpp line 139) change them (the RER folder model/candidate_laws/reciprocal_seam/)."),
               "1", "several observers (each home's own record)", "archive")


def face_quantum(electric):
    edges = [(0, 1), (1, 2), (0, 2), (1, 3), (2, 3)]
    faces = [(0, 1, 2), (1, 3, 2)]
    h = Fraction(1, 3)
    x = {(0, 1): Fraction(2, 3), (1, 2): Fraction(-1), (0, 2): Fraction(1, 2), (1, 3): Fraction(0), (2, 3): Fraction(3)}
    y = {(0, 1): Fraction(-5, 4), (1, 2): Fraction(2, 7), (0, 2): Fraction(0), (1, 3): Fraction(1), (2, 3): Fraction(-2, 3)}
    a, b = Fraction(3, 7), Fraction(-2, 5)

    def run(init, steps):
        f = electric.ElectricField(edges, init, faces=faces)
        Qs = []
        for _ in range(steps + 1):
            E = [f.read(*e) for e in edges]
            B = [f._magnetic[c] for c in f._faces]
            CtE = [sum(f.read(p, q) for p, q in f._faces[c]) for c in f._faces]
            Qs.append(sum(e * e for e in E) + sum(bb * bb for bb in B) - h * sum(bb * ce for bb, ce in zip(B, CtE)))
            if len(Qs) <= steps:
                f.step()
        return E + B, Qs

    linear = True
    conserved = True
    for steps in (1, 2, 3, 5):
        mix = {e: a * x[e] + b * y[e] for e in edges}
        vx, qx = run(x, steps)
        vy, qy = run(y, steps)
        vm, qm = run(mix, steps)
        linear &= all(m == a * p + b * q for m, p, q in zip(vm, vx, vy))
        conserved &= len(set(qx)) == 1 and len(set(qy)) == 1 and len(set(qm)) == 1
    return tag(dict(chart="two triangular faces sharing seam (1,2)", step=str(h), exact_linear=bool(linear),
                    quadratic_form_conserved=bool(conserved),
                    reading="The registered face step is exactly linear and conserves Q = E^T E + B^T B - h B^T C^T E "
                    "(unit areas). With the field vacuum declared as the ground state of Q (the RER note reciprocal_seam/SPEC.md, c5) "
                    "a state with one quantum stays a state with one quantum under the step. The release has no face "
                    "cycles (the RER note reciprocal_seam_v4/SPEC.md, line 11), so no two-photon channel is read and the Landau-Yang selection is not "
                    "tested here."), "1", "shared record", "declared")


def spin_contents(charts):
    chi_h, chi_z, off = [], [], 0.0
    for _, _, u in charts.lifts():
        uc, uw = u[:3, :3], u[3:, 3:]
        off = max(off, float(np.max(abs(u[:3, 3:]))), float(np.max(abs(u[3:, :3]))))
        dc, dw = np.linalg.det(uc), np.linalg.det(uw)
        chi_h.append(dc * dw)
        chi_z.append(dc * (np.trace(uw) ** 2 + np.trace(uw @ uw)) / 2)
    chi_h, chi_z = np.array(chi_h), np.array(chi_z)
    return tag(dict(
        lifts=len(chi_h), block_diagonal=off <= 1e-12,
        h_character_max_deviation_from_1=float(np.max(abs(chi_h - 1))),
        h_trivial=bool(np.max(abs(chi_h - 1)) <= 1e-12),
        h_j=dict(premise_i_slow_frame="0", premise_ii_fast_frame="0"),
        z_dimension=int(round(float(np.max(abs(chi_z))))),
        z_norm=float(np.mean(abs(chi_z) ** 2)),
        z_irreducible=bool(abs(np.mean(abs(chi_z) ** 2) - 1) <= 1e-12),
        z_j=dict(premise_i_slow_frame="3 (3', cited from spin_isospin)", premise_ii_fast_frame="1 (3, cited from spin_isospin)"),
        reading="The h content transforms by det(colour block) x det(weak block) = 1 on all lifts: the trivial "
        "representation, j = 0 under both frame premises. The Z content carries the irreducible three-dimensional "
        "representation of the W content (colour singlet times weak symmetric square)."), "1", "shared record", "declared",
        premise="every j statement is declared code under a stated frame premise; spin_frame decided no frame")


# ---------------------------------------------------------------- string scale and control contents


def string_scale(layers_of):
    L, x0, n = 81, 40, 40
    edges = sorted([(h, h + 1) for h in range(L - 1)], key=lambda e: (e[0] % 2, e[0]))
    out = {}
    for name, label, counts, price_on in (("lower", LO, (0, 0, 1), True), ("lower, price off", LO, (0, 0, 1), False),
                                          ("colour", COL, (1, 0, 0), True), ("upper", UP, (0, 1, 0), True)):
        sp = Space(L, edges, counts, layers_of)
        w = [0] * L
        w[x0] = label
        ext = Exterior(sp, w)
        psi0 = np.zeros((sp.N, 1), complex)
        psi0[sp.index(w)] = 1
        where = np.nonzero(sp.words)[1]
        mean_abs, reach = [], 0
        hist = []
        evolve(sp, ext, psi0, n, price_on, lambda c, psi: hist.append(abs(psi[:, 0]) ** 2))
        for c, p in enumerate(hist):
            P = np.bincount(where, weights=p, minlength=L)
            mean_abs.append(float(P @ abs(np.arange(L) - x0)))
            if c <= 36:
                big = np.flatnonzero(P > 1e-3)
                reach = max(reach, int(abs(big - x0).max()))
        k = int(np.argmax(mean_abs[1:])) + 1
        out[name] = dict(mean_excursion=mean_abs, first_maximum_count=k, first_maximum=mean_abs[k],
                         largest_reach_above_one_per_mille_to_count_36=reach)
    return tag(dict(path=L, launch=x0, counts=n, results=out,
                    prediction=dict(price_per_link_charge_e=1 / 12, ratio_to_g=(1 / 12) / G, price_per_link_charge_e3=1 / 108,
                                    turnaround_lower_counts=6 * pi, excursion_lower_homes=6 * pi),
                    units="mean excursion, maximum and reach in homes; counts in matched counts; prices in rad per link and count"),
               "1", "several observers (the homes of the path)", "follow")


def control_contents(lab, layers_of):
    geo = lab.geo
    r = 1 / sqrt(2)
    a, b = geo.m + 2, geo.m + 3
    out = {}
    # isolated strict pair: the two-word orbit
    sp = Space(2, [(0, 1)], (0, 1, 1), layers_of)
    w0, w1 = (UP, LO), (LO, UP)
    ext = Exterior(sp, w0)
    i0, i1 = sp.index(w0), sp.index(w1)
    hist = []
    psi0 = np.zeros((sp.N, 1), complex)
    psi0[i0, 0], psi0[i1, 0] = r, -r
    evolve(sp, ext, psi0, COUNTS, True, lambda n, psi: hist.append(psi[:, 0].copy()))
    sing = np.array([abs(r * h[i0] - r * h[i1]) ** 2 for h in hist])
    trip = np.array([abs(r * h[i0] + r * h[i1]) ** 2 for h in hist])
    out["isolated strict pair"] = tag(dict(words=sp.N, fluxes={"u l": int(ext.E[i0, 0]), "l u": int(ext.E[i1, 0])},
                                           singlet=sing, triplet=trip, min_singlet=float(sing.min())),
                                      "1", "several observers (the two homes of the link)", "follow")
    for name, counts, terms in (
        ("strict pair in the path", (0, 1, 1), None),
        ("two lowers", (0, 0, 2), None),
        ("single lower", (0, 0, 1), None),
        ("single upper", (0, 1, 0), None),
        ("single colour", (1, 0, 0), None),
    ):
        sp, rd = lab.space(counts)
        w = [0] * geo.n
        if name == "strict pair in the path":
            w[a], w[b] = UP, LO
            w1 = list(w)
            w1[a], w1[b] = LO, UP
            states = {name: [(tuple(w), r), (tuple(w1), -r)]}
        elif name == "two lowers":
            w[a] = w[b] = LO
            states = {name: [(tuple(w), 1.0)]}
        else:
            w[a] = {"single lower": LO, "single upper": UP, "single colour": COL}[name]
            states = {name: [(tuple(w), 1.0)]}
        ext = Exterior(sp, w)
        rec = Record(rd, states)
        evolve(sp, ext, rec.psi0(), COUNTS, True, rec)
        s = rec.series(0)
        comps = [[t] for t in states[name]]
        tpl = templates(lab, comps)
        late = summarize_window(s["dist"], counts, LATE)
        late_i = summarize_window(tpl["dist"], counts, LATE)
        out[name] = tag(dict(words=sp.N, S=s["S"], S_independent=tpl["S"], F=s["F"], P_int=s["Pint"],
                             late=late, late_independent=late_i,
                             tv_to_independent=tv(late["partitions"], late_i["partitions"]) if late["partitions"] else None),
                        "1", "several observers (the homes of the path)", "follow")
    return out


# ---------------------------------------------------------------- main


def method_sha256():
    text = (HERE / "NOTE.md").read_text()
    start = text.index("## Method")
    end = text.find("\n## ", start + 3)
    return sha256(text[start:end if end > 0 else len(text)].encode()).hexdigest()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--rer", type=Path, default=RER_DEFAULT)
    ap.add_argument("--run", type=Path, default=Path(SOURCE) if SOURCE else None,
                    help="the cut level202-r13952; defaults to the environment variable SOURCE")
    ap.add_argument("--output", type=Path, default=HERE / "boson_decays.json")
    ap.add_argument("--quick", action="store_true", help="testing only: L1 and the controls")
    args = ap.parse_args()
    check(args.run is not None, "give the archive cut with --run or SOURCE")
    rer = args.rer.resolve()
    sys.path.insert(0, str(rer))
    t0 = time.time()

    def log(msg):
        print(f"[{time.time() - t0:7.1f}s] {msg}", file=sys.stderr, flush=True)

    check(digest(args.run / "manifest.json") == MANIFEST, "manifest before any archive read")
    from model.candidate_laws.reciprocal_seam import electric
    from model.candidate_laws.reciprocal_seam_v4 import charts, dynamics
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    layers_of = dynamics._layers
    check(dynamics.RATE == G and dynamics.PHASE_DENOMINATOR == 108, "declared rate and price")
    check(tuple(electric.CHARGE_THIRDS[:6]) == (0, 1, 1, 1, 0, -3), "declared charges")

    result = dict(
        experiment="boson_decays",
        law="reciprocal_seam_v4",
        release="20261203-electric-seams-v1",
        campaign="20261213-v4-r13952-01",
        cut="level202-r13952",
        seed=2026120202,
        shot=0,
        manifest_sha256=MANIFEST,
        rer_commit=None,  # filled at the end: the last commit that changed a recorded RER file (Changes after the audit)
        method_sha256=method_sha256(),
        constants=dict(g=G, price_denominator=108, counts=COUNTS, survival_window=SURVIVAL, late_window=LATE,
                       sizes=list(SIZES), stem=STEM, grid=GRID),
    )
    log("engine check against Sector")
    result["E1_engine_check"] = tag(engine_check(Sector, layers_of), "1", "shared record", "declared",
                                    note="Comparison of two implementations of the registered update.")
    check(result["E1_engine_check"]["pass_"], "E1")
    log("N1 far pair")
    n1, n2_far = far_pair_check(layers_of)
    result["N1_far_pair"] = tag(n1, "1", "several observers", "follow")
    check(result["N1_far_pair"]["pass_"], "N1")

    sizes = SIZES[:1] if args.quick else SIZES
    labs = {L: Lab(Geometry(L), layers_of) for L in sizes + (() if args.quick else (RECUR_SIZE,))}
    arrangements = list(combinations(range(5), 2))
    primary = (2, 3)
    L2 = SIZES[1] if not args.quick else SIZES[0]
    raw = {}
    for L in sizes:
        arrs = arrangements if L in SIZES[:2] else [primary]
        for weak in arrs:
            for kind in CONTENTS:
                raw[(L, weak, kind, True)] = run_content(labs[L], kind, weak, True)
            log(f"L={L} arrangement {weak}")
        for kind in CONTENTS:
            raw[(L, primary, kind, False)] = run_content(labs[L], kind, primary, False)
        log(f"L={L} price off")
        if L == L2:
            n2_plant = n2_planted(labs[L])
            log(f"L={L} N2 planted states")
        if L != SIZES[0]:
            labs[L].spaces.clear()
            labs[L].readers.clear()
    if not args.quick:
        for kind in CONTENTS:
            raw[(RECUR_SIZE, primary, kind, True)] = run_content(labs[RECUR_SIZE], kind, primary, True, False)
            labs[RECUR_SIZE].spaces.clear()
            labs[RECUR_SIZE].readers.clear()
        log(f"L={RECUR_SIZE} recurrence size")

    names = ["W-", "W+", "Z", "h"]
    kind_of = {"W-": "W-", "W+": "W+", "Z": "Z/h", "h": "Z/h"}

    def get(L, weak, name, price_on=True):
        return raw[(L, weak, kind_of[name], price_on)][name]

    # first recurrence counts
    rec_counts, rec_detail = {}, {}
    pairs = [(SIZES[0], SIZES[1]), (SIZES[1], SIZES[2]), (SIZES[2], RECUR_SIZE)] if not args.quick else []
    for La, Lb in pairs:
        for name in names:
            arrs = arrangements if (La, Lb) == (SIZES[0], SIZES[1]) else [primary]
            for weak in arrs:
                rec_detail[(La, weak, name)] = recurrence_by_reader(get(La, weak, name), get(Lb, weak, name))
                rec_counts[(La, weak, name)] = recurrence(get(La, weak, name), get(Lb, weak, name))

    def nw_of(L, weak, name):
        r = rec_counts.get((L, weak, name))
        return min(COUNTS - 1, (r - 1) if r is not None else COUNTS - 1)

    def ext_window(L, weak, name):
        """Three counts before the category distribution first differs from the next size (Changes after the first full run)."""
        d = rec_detail.get((L, weak, name))
        if d is None or L == SIZES[0]:
            return None
        r = d["dist"] if d["dist"] is not None else COUNTS + 1
        return [r - 3, r - 2, r - 1]

    cand = {}
    for name in names:
        block = dict(sizes={})
        for L in sizes:
            res = get(L, primary, name)
            nw = nw_of(L, primary, name) if not args.quick else 11
            crit = criteria(res, nw)
            off = compact(get(L, primary, name, False))
            block["sizes"][str(L)] = tag(dict(
                first_recurrence_count=rec_counts.get((L, primary, name)),
                first_difference_by_reader=rec_detail.get((L, primary, name)),
                size_affected_in_late_window=bool(rec_counts.get((L, primary, name)) is not None
                                                  and rec_counts[(L, primary, name)] <= max(LATE)),
                primary=tag(compact(res, ext_window=ext_window(L, primary, name)), "1", "several observers (the homes of the path)", "follow"),
                criteria=tag(crit, "1", "several observers (the homes of the path)", "follow"),
                price_off_background=tag(off, "1", "several observers (the homes of the path)", "follow",
                                         supplied="electric price removed"),
                receivers=tag(dict(late_charge_readings=crit["observed"]["charges"],
                                   note="Each receiver cut reads the flux on its cut link, equal by Gauss to the charge "
                                   "that entered it; the pair of readings is the joint reading of two observers. Only "
                                   "joint readings are recorded; the reading of one receiver is their marginal."),
                              "2a", "several observers", "follow"),
            ), "1", "several observers (the homes of the path)", "follow")
        # arrangements
        arr = {}
        for L in sizes[:2] if not args.quick else sizes:
            for weak in arrangements:
                res = get(L, weak, name)
                late = summarize_window(res["series"]["dist"], res["counts"], LATE)
                arr.setdefault(str(L), {})["".join("w" if t in weak else "c" for t in range(5))] = dict(
                    first_recurrence_count=rec_counts.get((L, weak, name)),
                    fate=fate(res),
                    late=late,
                    tv_to_primary=tv(late["partitions"], summarize_window(get(L, primary, name)["series"]["dist"],
                                                                         res["counts"], LATE)["partitions"]),
                )
        block["arrangements"] = tag(arr, "1", "several observers (the homes of the path)", "follow")
        # Method: if the first recurrence of L1 falls inside the late window, the criteria use L2 and L3.
        r1 = rec_counts.get((sizes[0], primary, name))
        crit_sizes = list(sizes[1:3]) if (r1 is not None and r1 <= max(LATE) and len(sizes) > 2) else list(sizes[:2])
        both = [block["sizes"][str(L)]["criteria"] for L in crit_sizes]
        block["verdict"] = tag(dict(
            criteria_sizes=crit_sizes,
            resonance_on_criteria_sizes=all(c["resonance"] for c in both),
            resonance_prime_on_criteria_sizes=all(c["resonance_prime"] for c in both),
            channels_on_criteria_sizes=all(c["channels_verdict"] for c in both),
            fate_by_size={str(L): block["sizes"][str(L)]["primary"]["fate"]["fate"] for L in sizes},
            max_tv_between_arrangements_L2=max(v["tv_to_primary"] for v in arr[str(sizes[min(1, len(sizes) - 1)])].values()),
        ), "1", "several observers (the homes of the path)", "follow")
        cand[name] = block
        log(f"read {name}")
    result["candidates"] = cand

    # Y tree, primary arrangement
    ylab = Lab(Geometry(SIZES[0], STEM), layers_of)
    ytree = {}
    for kind in CONTENTS:
        for price_on in (True, False):
            rr = run_content(ylab, kind, primary, price_on)
            for name, res in rr.items():
                ytree.setdefault(name, {})["price on" if price_on else "price off"] = compact(res)
    result["y_tree"] = tag(dict(geometry=ylab.geo.name, edges=ylab.geo.edges, contents=ytree), "1",
                           "several observers (the homes of the tree)", "follow", supplied="priority of the stem links")
    del ylab
    log("Y tree")

    # the split of the five members between the receivers (Changes after the audit)
    variants = {}
    for vname, vgeo in (("odd links first", Geometry(L2, odd_first=True)),
                        ("receivers without buffer homes", Geometry(L2, buffer=0))):
        vlab = Lab(vgeo, layers_of)
        block = dict(geometry=vgeo.name, receivers=dict(left=[vgeo.RL[0], vgeo.RL[-1]], right=[vgeo.RR[0], vgeo.RR[-1]]))
        for kind in CONTENTS:
            for name, res in run_content(vlab, kind, primary).items():
                block["layers"] = res["layers"]
                block[name] = dict(late=summarize_window(res["series"]["dist"], res["counts"], LATE),
                                   late_independent=summarize_window(res["template"]["dist"], res["counts"], LATE),
                                   fate=fate(res))
        variants[vname] = block
        del vlab
        log(f"split variant: {vname}")

    def split_row(summary):
        lep = sum(v for k, v in summary["channels"].items() if all(x in LEPTONS for x in k.split(" ")))
        sp_ = summary["splits"]
        return dict(two_three=sp_.get("2–3", 0.0), one_four=sp_.get("1–4", 0.0), unsplit=sp_.get("0–5", 0.0),
                    lepton_like_among_sm_like=lep, lone_member_in_one_four=summary["lone_member_in_one_four"])

    splits = {}
    for name in names:
        rows = {}
        for L in sizes:
            blk = cand[name]["sizes"][str(L)]
            rows[f"late {L}"] = split_row(blk["primary"]["late"])
            rows[f"late {L}, independent template"] = split_row(blk["primary"]["late_independent"])
            rows[f"late {L}, price off"] = split_row(blk["price_off_background"]["late"])
            if "extended" in blk["primary"]:
                w_ = blk["primary"]["extended_window"]
                rows[f"extended {L} (counts {w_[0]}-{w_[-1]})"] = split_row(blk["primary"]["extended"])
        for vname, block in variants.items():
            rows[f"late {L2}, {vname}"] = split_row(block[name]["late"])
            rows[f"late {L2}, {vname}, independent template"] = split_row(block[name]["late_independent"])
        arr = cand[name]["arrangements"][str(L2)]
        tt = [v["late"]["splits"].get("2–3", 0.0) for v in arr.values()]
        of = [v["late"]["splits"].get("1–4", 0.0) for v in arr.values()]
        lp = [split_row(v["late"])["lepton_like_among_sm_like"] for v in arr.values()]
        obs, ind = rows[f"late {L2}"], rows[f"late {L2}, independent template"]
        splits[name] = dict(
            rows=rows,
            arrangements=dict(size=L2, two_three=[min(tt), max(tt)], one_four=[min(of), max(of)],
                              lepton_like_among_sm_like=[min(lp), max(lp)]),
            one_four_independent_over_observed=ind["one_four"] / obs["one_four"] if obs["one_four"] > 0 else None,
            lepton_like_odd_first_over_registered=(rows[f"late {L2}, odd links first"]["lepton_like_among_sm_like"]
                                                   / obs["lepton_like_among_sm_like"]
                                                   if obs["lepton_like_among_sm_like"] > 0 else None),
        )
    result["splits"] = tag(dict(
        reading="Among arrivals, the number of members in the smaller receiver: 0-5 (unsplit), 1-4 or 2-3. Every "
        "lepton-like SM channel (e⁻ν̄, e⁺ν, e⁺e⁻, νν̄) needs a 1-4 split with all three colours and one weak label on "
        "one side; the quark-like channels need 2-3. The lone member of a 1-4 split is given by label.",
        contents=splits, variants=variants), "1", "several observers (the homes of the path)", "follow",
        supplied="odd-links-first priority and receivers without buffer homes are supplied variants")
    log("splits")

    result["controls"] = dict(
        K1_rigid_carrier=tag(rigid_carrier(labs[SIZES[0]]), "1", "several observers", "supplied"),
        K2_golden_rule=tag(golden_rule(), "1", "one observer", "supplied"),
        K3_two_fragments=tag(two_fragments(labs[SIZES[0]]), "1", "several observers", "supplied"),
    )
    result["controls"]["N2_independent_through_readers"] = tag(dict(
        far_pair=n2_far,
        planted=n2_plant,
        pass_=bool(all(c["pass_"] for c in n2_far) and n2_plant["pass_"]),
        reading="A real product (the far pair of N1, members moving independently under the update) and planted "
        "products on the criteria path, fed through the observed reader, return T_ind of their own single-member "
        "distributions; a planted correlated state with the same reader returns a total variation far above 0.1. "
        "The comparison can fail, and the break-up clause of the fate rule reads independent break-up on a product.",
        note="Replaces the comparison of T_ind with itself (Changes after the audit)."),
        "1", "several observers", "supplied")
    log("controls")
    result["string_scale"] = string_scale(layers_of)
    result["control_contents"] = control_contents(labs[SIZES[0]], layers_of)
    log("control contents")
    result["declared"] = dict(
        stability_of_singles=stability_of_singles(rer, args.run, charts),
        face_quantum=face_quantum(electric),
        spin=spin_contents(charts),
    )
    log("declared readings")
    result["level_2b"] = tag(dict(statement="Not tested. To agree on one decay event the source home and the two "
                                  "receivers would need to share the release record, each receiver's arrival record on "
                                  "its own matched count and the comparison matching both arrivals to the same release "
                                  "(Q_L + Q_R equal to the content charge). Such records give an order, release before "
                                  "each arrival, and no elapsed time."), "2b", "several observers", "none")
    controls_ok = (result["controls"]["K1_rigid_carrier"]["K1_prime_pass"]
                   and result["controls"]["K2_golden_rule"]["K2_prime_pass"])

    def earns(n):
        v = cand[n]["verdict"]
        return bool(controls_ok and v["resonance_prime_on_criteria_sizes"] and v["channels_on_criteria_sizes"])

    result["proposed_points"] = dict(
        rule="A point under Source or Species for W-, W+, Z or h only if Resonance' and Channels hold on both "
        "criteria sizes and K1' and K2' pass (NOTE.md, Changes after the first control runs).",
        controls_for_the_rule=bool(controls_ok),
        proposal={n: int(earns(n)) for n in names},
        any=any(earns(n) for n in names),
        note="Proposal only. Scores change only through RANKING.md after an independent audit.",
    )
    result["supplied_not_an_observer_record"] = [
        "brickwork priority on paths and the priority of the stem links",
        "exterior fixed at the launch word",
        "receivers, cuts, windows and sizes",
        "independent and channel-counting templates",
        "price-off variant",
        "rigid carrier (K1), golden-rule chain (K2), rigid fragments (K3)",
        "far-pair receivers on even and odd homes and planted product and correlated states (N2)",
        "odd-links-first priority and receivers without buffer homes (variants of the split reading)",
        f"size {RECUR_SIZE} used only to locate the first recurrence of L3",
    ]
    collider = {f"science/reciprocal_seam_v4/{f}": digest(V4 / f) for f in ("audit_sources.py", "markers.py", "compact.py")}
    collider["docs/LSS/data/reciprocal_seam_v4/markers.json"] = digest(WEB / "markers.json")
    result["collider_sha256"] = collider
    result["script_sha256"] = digest(Path(__file__))
    imported = {
        str(Path(m.__file__).resolve().relative_to(rer))
        for m in list(sys.modules.values())
        if getattr(m, "__file__", None) and Path(m.__file__).resolve().is_relative_to(rer)
    }
    data = {"model/candidate_laws/reciprocal_seam/coupled/gauge/atomic-rechart.json",
            "model/candidate_laws/reciprocal_seam/coupled/coupled_run.cpp",  # cited by the archive census note
            "model/candidate_laws/reciprocal_seam/coupled/electric_run.cpp"}
    files = sorted(imported | data)
    result["rer_sha256"] = {f: digest(rer / f) for f in files}
    git = ["git", "--no-optional-locks", "-C", str(rer)]
    result["rer_commit"] = subprocess.check_output(git + ["log", "-1", "--format=%H", "HEAD", "--", *files], text=True).strip()
    result["rer_files_equal_commit"] = subprocess.run(git + ["diff", "--quiet", result["rer_commit"], "--", *files]).returncode == 0
    result["rer_commit_note"] = ("The last commit of the research checkout that changed any recorded RER file. Later "
                                 "commits that leave these files unchanged leave the JSON unchanged.")
    result["manifest_file_sha256"] = digest(args.run / "manifest.json")
    text = (json.dumps(rnd(result), indent=1, ensure_ascii=False) + "\n").encode()
    if str(args.output) == "-":
        sys.stdout.buffer.write(text)
    else:
        args.output.write_bytes(text)
    log(f"wrote {args.output.name}")


if __name__ == "__main__":
    main()
