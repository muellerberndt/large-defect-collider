"""Independent check of boson_decays.json: recompute every criterion by a separate construction.

Words are found by breadth-first exchange from the launch word with the flux carried as in the registered
Sector, colour signs come from the parity of an explicit full-label representative, link blocks from expm,
lines from an FFT, templates from position enumeration. Nothing is imported from boson_decays.py.

Run: RER=/path/to/reverse-engineering-reality SOURCE=/path/to/level202-r13952 PYTHONPATH=$RER \
     OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python -B check_boson_decays.py --rer $RER --run $SOURCE
"""

import argparse
from array import array
from collections import Counter, defaultdict
from fractions import Fraction
from hashlib import sha256
from itertools import permutations, product
import json
from math import pi, sqrt
import os
from pathlib import Path
from struct import pack
import subprocess
import sys

import numpy as np
from scipy.linalg import expm
from scipy.optimize import brentq

HERE = Path(__file__).resolve().parent
V4 = HERE.parents[1]
WEBDIR = HERE.parents[3] / "docs/LSS/data/reciprocal_seam_v4"
RER_DEFAULT = Path(os.environ["RER"]) if os.environ.get("RER") else HERE.parents[3].parent / "reverse-engineering-reality"
SOURCE = os.environ.get("SOURCE")
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
OWNERS = 296040529
G = pi / 4
Q = {0: 0, 1: 1, 4: 0, 5: -3}
SURV = range(2, 11)
LATE = (8, 9, 10)
T = 24
FAIL = []


def sha(path):
    h = sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 22), b""):
            h.update(chunk)
    return h.hexdigest()


def same(label, mine, theirs, tol=1e-9):
    if isinstance(mine, (list, tuple)):
        ok = list(mine) == list(theirs)
    elif isinstance(mine, (bool, np.bool_)) or isinstance(theirs, bool) or mine is None or theirs is None or isinstance(mine, str):
        ok = mine == theirs
    else:
        ok = abs(float(mine) - float(theirs)) <= tol * max(1.0, abs(float(theirs)))
    print(("ok   " if ok else "FAIL ") + f"{label}: check {mine!r} json {theirs!r}")
    if not ok:
        FAIL.append(label)


def layer_rule(edges):
    """Each contact takes the layer after the latest earlier contact sharing an end."""
    last = {}
    out = []
    for k, (a, b) in enumerate(edges):
        lay = max(last.get(a, -1), last.get(b, -1)) + 1
        while len(out) <= lay:
            out.append([])
        out[lay].append(k)
        last[a] = last[b] = lay
    return out


def brickwork(L, odd_first=False):
    return [e for p in ((1, 0) if odd_first else (0, 1)) for e in [(h, h + 1) for h in range(L - 1) if h % 2 == p]]


class Geo:
    def __init__(self, L, stem=0, odd_first=False, buffer=1):
        self.L, self.m = L, (L - 5) // 2
        self.n = L + stem
        self.odd_first = odd_first
        self.edges = brickwork(L, odd_first)
        self.stem = list(range(L, L + stem))
        if stem:
            y = self.stem
            self.edges += [(y[0], y[1]), (y[2], y[3]), (self.m + 2, y[0]), (y[1], y[2])]
        self.C = list(range(self.m, self.m + 5))
        self.RL = list(range(self.m - buffer))
        self.RR = list(range(self.m + 5 + buffer, L))


def colour_parity(w, a, b):
    """Parity of the colour order after moving the label at a to b in a full-label representative."""
    cols = [h for h in range(len(w)) if w[h] == 1]
    val = {h: v for v, h in enumerate(cols)}
    moved = {}
    for h, v in val.items():
        moved[b if h == a else a if h == b else h] = v
    seq = [moved[h] for h in sorted(moved)]
    inv = sum(1 for i in range(len(seq)) for j in range(i + 1, len(seq)) if seq[i] > seq[j])
    return -1 if inv % 2 else 1


class Engine:
    """Breadth-first words from the launch word, flux carried by the exchange rule, expm link blocks."""

    def __init__(self, n, edges, launch):
        self.n, self.edges = n, edges
        self.layers = layer_rule(edges)
        K = len(edges)
        launch = bytes(launch)
        index = {launch: 0}
        words = [launch]
        flux = array("b", [0] * K)
        perm = [array("i") for _ in range(K)]
        sign = [array("b") for _ in range(K)]
        i = 0
        while i < len(words):
            w = words[i]
            f = flux[i * K:(i + 1) * K]
            for k, (a, b) in enumerate(edges):
                x, y = w[a], w[b]
                s = 1
                if x == y:
                    t = i
                    if x == 1:
                        s = -1
                else:
                    lst = bytearray(w)
                    lst[a], lst[b] = y, x
                    nw = bytes(lst)
                    g = f[k] + Q[y] - Q[x]
                    t = index.get(nw)
                    if t is None:
                        t = len(words)
                        index[nw] = t
                        words.append(nw)
                        h = array("b", f)
                        h[k] = g
                        flux.extend(h)
                    elif flux[t * K + k] != g:
                        raise ValueError("distinct electric histories")
                    if (x == 1) != (y == 1) and abs(a - b) > 1:
                        s = colour_parity(w, a, b)
                perm[k].append(t)
                sign[k].append(s)
            i += 1
        self.index = index
        self.words = words
        self.N = len(words)
        self.W = np.frombuffer(b"".join(words), np.uint8).reshape(self.N, n)
        self.E = np.frombuffer(flux, np.int8).reshape(self.N, K).copy()
        self.perm = [np.frombuffer(p, np.int32).copy() for p in perm]
        self.sign = [np.frombuffer(s, np.int8).copy() for s in sign]
        for p in self.perm:
            assert np.array_equal(p[p], np.arange(self.N))

    def blocks(self, price_on):
        """Per edge: small tables of expm block entries and the index of each word's entry."""
        cache = {}
        out = []
        for k in range(len(self.edges)):
            e = self.E[:, k].astype(np.int64)
            own = e * e if price_on else np.zeros(self.N, np.int64)
            other = own[self.perm[k]]
            key = own * 4096 + other * 2 + (self.sign[k] < 0)
            uniq, inv = np.unique(key, return_inverse=True)
            A = np.empty(len(uniq), complex)
            B = np.empty(len(uniq), complex)
            for u_, kk in enumerate(uniq):
                kk = int(kk)
                if kk not in cache:
                    o, rest = divmod(kk, 4096)
                    t, neg = divmod(rest, 2)
                    s = -1 if neg else 1
                    H = np.array([[o / 108 + G, -G * s], [-G * s, t / 108 + G]])
                    U = expm(-1j * H)
                    cache[kk] = (U[0, 0], U[0, 1])
                A[u_], B[u_] = cache[kk]
            out.append((A, B, inv.astype(np.int32)))
        return out

    def run(self, psi0, counts, price_on, observe):
        blocks = self.blocks(price_on)
        phases = []
        for lay in self.layers:
            idle = [k for k in range(len(self.edges)) if k not in lay]
            tot = np.zeros(self.N)
            for k in idle:
                tot += self.E[:, k].astype(float) ** 2
            phases.append(np.exp(-1j * tot / 108) if price_on else None)
        psi = psi0.astype(complex).copy()
        observe(0, psi)
        for c in range(1, counts + 1):
            li = (c - 1) % len(self.layers)
            for k in self.layers[li]:
                A, B, inv = blocks[k]
                psi = A[inv][:, None] * psi + B[inv][:, None] * psi[self.perm[k]]
            if phases[li] is not None:
                psi = psi * phases[li][:, None]
            observe(c, psi)
        assert np.allclose((abs(psi) ** 2).sum(axis=0), 1, atol=1e-12)
        return psi


def launch_words(geo, name):
    w = [0] * geo.n
    for t in (0, 1, 4):
        w[geo.C[t]] = 1
    a, b = geo.C[2], geo.C[3]
    if name == "W-":
        w[a] = w[b] = 5
        return w, [(tuple(w), 1.0)]
    if name == "W+":
        w[a] = w[b] = 4
        return w, [(tuple(w), 1.0)]
    w0 = list(w)
    w0[a], w0[b] = 4, 5
    w1 = list(w)
    w1[a], w1[b] = 5, 4
    s = 1 if name == "Z" else -1
    return w0, [(tuple(w0), 1 / sqrt(2)), (tuple(w1), s / sqrt(2))]


def shift(word, t, geo):
    out = [0] * geo.n
    for h, x in enumerate(word):
        if x:
            if h >= geo.L or not 0 <= h + t < geo.L:
                return None
            out[h + t] = x
    return tuple(out)


def read(eng, geo, terms, counts=T, price_on=True):
    """Per-count readings of one prepared vector."""
    idx = [(eng.index[bytes(w)], c) for w, c in terms]
    trans = []
    for t in range(-geo.L, geo.L + 1):
        mv = [(shift(w, t, geo), c) for w, c in terms]
        if all(x is not None for x, _ in mv):
            trans.append([(eng.index[bytes(x)], c) for x, c in mv])
    W = eng.W
    occC = (W[:, geo.C] != 0).all(axis=1)
    keys = []
    for R in (geo.RL, geo.RR):
        sub = W[:, R]
        keys += [(sub == 1).sum(axis=1), (sub == 4).sum(axis=1), (sub == 5).sum(axis=1)]
    key = np.stack(keys, axis=1)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    total = int((W != 0).sum(axis=1)[0])
    arrived = uniq[:, [0, 1, 2]].sum(axis=1) + uniq[:, [3, 4, 5]].sum(axis=1) == total

    def contiguous(R):
        occ = (W[:, R] != 0).astype(np.int8)
        # contiguous and non-empty: exactly one rising edge in the padded occupancy
        pad = np.concatenate([np.zeros((len(occ), 1), np.int8), occ], axis=1)
        return (np.diff(pad, axis=1) == 1).sum(axis=1) == 1

    mask2B = arrived[inv] & contiguous(geo.RL) & contiguous(geo.RR)
    cluster = ((W[:, :geo.L] != 0).sum(axis=1) == total) & contiguous(list(range(geo.L)))
    psi0 = np.zeros((eng.N, 1), complex)
    for i, c in idx:
        psi0[i, 0] += c
    out = defaultdict(list)

    def obs(n, psi):
        p = abs(psi[:, 0]) ** 2
        out["S"].append(p[occC].sum())
        amp = sum(np.conj(c) * psi[i, 0] for i, c in idx)
        out["A"].append(amp)
        out["F"].append(abs(amp) ** 2)
        out["Pint"].append(sum(abs(sum(np.conj(c) * psi[i, 0] for i, c in tr)) ** 2 for tr in trans))
        out["P2B"].append(p[mask2B].sum())
        out["cluster"].append(p[cluster].sum())
        d = np.zeros(len(uniq))
        np.add.at(d, inv, p)
        out["dist"].append({tuple(int(x) for x in uniq[j]): d[j] for j in range(len(uniq)) if d[j] > 0})

    eng.run(psi0, counts, price_on, obs)
    return {k: (np.array(v) if k != "dist" else v) for k, v in out.items()}


def single(geo, label, x, cache, price_on=True):
    key = (geo.L, len(geo.stem), geo.odd_first, label, x, price_on)
    if key not in cache:
        w = [0] * geo.n
        w[x] = label
        eng = Engine(geo.n, geo.edges, w)
        pos = np.array([int(np.flatnonzero(r)[0]) for r in eng.W])
        P, A = [], []

        def obs(n, psi):
            p = abs(psi[:, 0]) ** 2
            P.append(np.bincount(pos, weights=p, minlength=geo.n))
            A.append(psi[eng.index[bytes(w)], 0])

        psi0 = np.zeros((eng.N, 1), complex)
        psi0[eng.index[bytes(w)], 0] = 1
        eng.run(psi0, T, price_on, obs)
        cache[key] = (np.array(P), np.array(A))
    return cache[key]


def combos(geo, mem):
    """All placements of the members on receiver homes: category key and the bound-pair flag per placement."""
    R = np.array(geo.RL + geo.RR)
    k = len(mem)
    idx = np.array(list(product(range(len(R)), repeat=k)), np.int16)
    homes = R[idx]
    left = np.isin(homes, geo.RL)
    key = np.zeros((len(idx), 6), np.int64)
    for j, (x, _) in enumerate(mem):
        slot = {1: 0, 4: 1, 5: 2}[x]
        key[:, slot] += left[:, j]
        key[:, 3 + slot] += ~left[:, j]
    occL = np.zeros((len(idx), geo.L), np.int8)
    occR = np.zeros((len(idx), geo.L), np.int8)
    rows = np.arange(len(idx))
    multi = np.zeros(len(idx), bool)
    for j in range(k):
        multi |= (occL[rows, homes[:, j]] + occR[rows, homes[:, j]]) > 0
        occL[rows, homes[:, j]] += left[:, j]
        occR[rows, homes[:, j]] += ~left[:, j]

    def one_run(o):
        pad = np.concatenate([np.zeros((len(o), 1), np.int8), (o > 0).astype(np.int8)], axis=1)
        return (np.diff(pad, axis=1) == 1).sum(axis=1) == 1

    bound = ~multi & one_run(occL) & one_run(occR)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    return idx, R, [tuple(int(v) for v in u) for u in uniq], inv, bound


def templates(geo, terms, cache):
    """Independent members by enumeration of receiver placements; probabilities mixed over components."""
    out = dict(S=np.zeros(T + 1), Pint=np.zeros(T + 1), P2B=np.zeros(T + 1), dist=[Counter() for _ in range(T + 1)],
               cluster=np.zeros(T + 1))
    for w, _ in terms:
        mem = [(x, h) for h, x in enumerate(w) if x]
        sing = [single(geo, x, h, cache) for x, h in mem]
        idx, R, keys, inv, bound = combos(geo, mem)
        for n in range(T + 1):
            Ps = [s[0][n] for s in sing]
            out["S"][n] += np.prod([P[geo.C].sum() for P in Ps]) / len(terms)
            out["Pint"][n] += sum(np.prod([P[h + t] for P, (_, h) in zip(Ps, mem)])
                                  for t in range(-geo.L, geo.L) if all(0 <= h + t < geo.L for _, h in mem)) / len(terms)
            p = np.ones(len(idx))
            for j, P in enumerate(Ps):
                p *= P[R][idx[:, j]]
            out["P2B"][n] += p[bound].sum() / len(terms)
            d = np.bincount(inv, weights=p, minlength=len(keys))
            for kk, v in zip(keys, d):
                if v > 0:
                    out["dist"][n][kk] += v / len(terms)
            # cluster of independent members: each set of consecutive path homes, each assignment of members to it
            out["cluster"][n] += sum(np.prod([Ps[j][t + o] for j, o in enumerate(order)])
                                     for t in range(geo.L - len(mem) + 1)
                                     for order in permutations(range(len(mem)))) / len(terms)
    ref = [single(geo, x, h, cache) for h, x in enumerate(terms[0][0]) if x]
    out["A"] = np.prod([s[1] for s in ref], axis=0)
    return out


def frag(nc, nu, nl):
    return "c" * nc + "u" * nu + "l" * nl


NAME = {"u": "ν", "l": "e⁻", "cu": "d̄", "cl": "ū", "ccu": "u", "ccl": "d", "cccu": "e⁺", "cccl": "ν̄"}


def window(dists, counts, win):
    total = sum(counts)
    part, chan, split, lone = Counter(), Counter(), Counter(), Counter()
    arrived = sm = nunu = waiting = 0.0
    for n in win:
        for k, p in dists[n].items():
            p = p / len(win)
            zero = k[0] - 3 * k[2] == 0 and k[3] - 3 * k[5] == 0
            if sum(k) != total:
                waiting += p * zero
                continue
            arrived += p
            a, b = frag(*k[:3]) or "∅", frag(*k[3:]) or "∅"
            part[" | ".join(sorted([a, b]))] += p
            nl, nr = sum(k[:3]), sum(k[3:])
            split[(min(nl, nr), max(nl, nr))] += p
            if min(nl, nr) == 1 and max(nl, nr) > 1:
                lone[a if nl == 1 else b] += p
            if k[1] + k[2] == 1 and k[4] + k[5] == 1:
                sm += p
                chan[" ".join(sorted([NAME[a], NAME[b]]))] += p
                nunu += p * (zero and {a, b} == {"u", "cccl"})
    return dict(arrived=arrived, sm=sm / arrived if arrived else 0.0,
                part={k: v / arrived for k, v in part.items()} if arrived else {},
                chan={k: v / sm for k, v in chan.items()} if sm else {},
                split={k: v / arrived for k, v in split.items()} if arrived else {},
                lone={k: v / sum(lone.values()) for k, v in lone.items()} if lone else {},
                nunu=nunu, waiting_zero=waiting)


def lepton_like(w):
    """Share of SM-like arrivals whose two fragments are both lepton-like (no fragment with one or two colours)."""
    return sum(v for k, v in w["chan"].items() if all(x in ("ν", "e⁻", "e⁺", "ν̄") for x in k.split(" ")))


def counting(counts):
    """Channel counting by enumerating distinguishable members over the two sides."""
    members = [1] * counts[0] + [4] * counts[1] + [5] * counts[2]
    c = Counter()
    for sides in product((0, 1), repeat=len(members)):
        k = [0] * 6
        for x, s in zip(members, sides):
            k[3 * s + {1: 0, 4: 1, 5: 2}[x]] += 1
        if k[1] + k[2] == 1 and k[4] + k[5] == 1:
            c[" ".join(sorted([NAME[frag(*k[:3])], NAME[frag(*k[3:])]]))] += 1
    tot = sum(c.values())
    return {k: v / tot for k, v in c.items()}


def tv(p, q):
    return 0.5 * sum(abs(p.get(k, 0) - q.get(k, 0)) for k in set(p) | set(q))


GRID = 4096


def spectrum(A):
    """|sum_n A_n e^{+i w n}|^2 on w_k = -pi + 2 pi k / GRID, by inverse FFT."""
    pad = np.zeros(GRID, complex)
    pad[:len(A)] = A
    P = abs(np.fft.ifft(pad) * GRID) ** 2
    return np.roll(P, GRID // 2) * 1.0


def fwhm(A):
    P = spectrum(np.asarray(A, complex))
    k = int(np.argmax(P))
    half = P[k] / 2
    dw = 2 * pi / GRID
    ends = []
    for step in (-1, 1):
        j = 1
        while j <= GRID // 2 and P[(k + step * j) % GRID] >= half:
            j += 1
        if j > GRID // 2:
            return None
        a, b = P[(k + step * (j - 1)) % GRID], P[(k + step * j) % GRID]
        ends.append((j - 1 + (a - half) / (a - b)) * dw)
    return ends[0] + ends[1]


def width(fw, nw):
    if fw is None:
        return None
    n = np.arange(nw + 1)

    def f(g):
        v = fwhm(np.exp(-g * n / 2))
        return (1e9 if v is None else v) - fw

    if f(0.0) >= 0:
        return 0.0
    hi = 0.01
    while f(hi) < 0:
        hi *= 2
        if hi > 64:
            return None
    lo = hi / 2 if hi > 0.01 else 0.0
    g = brentq(f, lo, hi, xtol=1e-14)
    v = fwhm(np.exp(-g * n / 2))
    return None if v is None or abs(v - fw) > 1e-3 * fw else g


def expo(F, nw):
    best = None
    for a in range(1, nw - 3):
        for b in range(a + 4, nw + 1):
            y = np.asarray(F[a:b + 1])
            if np.any(y <= 1e-300):
                continue
            X = np.stack([np.arange(a, b + 1), np.ones(b - a + 1)], axis=1)
            coef, *_ = np.linalg.lstsq(X, np.log(y), rcond=None)
            r = np.max(abs(np.log(y) - X @ coef))
            if coef[0] < 0 and r <= 0.05 and (best is None or (b - a, -a) > (best[1] - best[0], -best[0])):
                best = (a, b, coef[0])
    return None if best is None else -1 / best[2]


def criteria(s, t, counts, nw):
    out = {}
    out["R1"] = np.mean([s["S"][n] - t["S"][n] for n in SURV])
    out["R1p"] = np.mean([s["Pint"][n] - t["Pint"][n] for n in SURV])
    fo, ft = fwhm(s["A"][:nw + 1]), fwhm(t["A"][:nw + 1])
    tau = expo(s["F"], nw)
    inf = float("inf")
    out["fwhm"], out["fwhm_t"], out["tau"] = fo, ft, tau
    out["R2"] = bool(fo is not None and fo <= 0.5 * (inf if ft is None else ft) and tau is not None and 0.9 <= fo * tau <= 1.1)
    go, gt = width(fo, nw), width(ft, nw)
    out["g"], out["g_t"] = go, gt
    out["R2p"] = bool(go is not None and go <= 0.5 * (inf if gt is None else gt) and tau is not None and 0.9 <= go * tau <= 1.1)
    o, i = window(s["dist"], counts, LATE), window(t["dist"], counts, LATE)
    out["arrived"], out["sm"] = o["arrived"], o["sm"]
    out["C1"] = bool(o["arrived"] >= 0.05 and o["sm"] >= 0.9)
    out["tv2"] = tv(o["chan"], counting(counts)) if o["chan"] else None
    out["C2"] = bool(out["tv2"] is not None and out["tv2"] <= 0.1)
    out["tv3"] = tv(o["part"], i["part"]) if o["part"] else None
    out["C3"] = bool(out["tv3"] is not None and out["tv3"] >= 0.1)
    pint = np.mean([s["Pint"][n] for n in SURV])
    p2b, p2bi = np.mean([s["P2B"][n] for n in LATE]), np.mean([t["P2B"][n] for n in LATE])
    out["fate"] = ("persists" if pint >= 0.5 else "two bound fragments" if p2b >= 0.05 and p2b >= 2 * p2bi
                   else "independent break-up" if tv(o["part"], i["part"]) <= 0.1 else "correlated break-up")
    out["pint"], out["p2b"], out["p2bi"] = pint, p2b, p2bi
    return out


def first_difference(a, b):
    """Per reader, the first count at which two sizes differ by more than 1e-10; and the earliest of them."""
    out = {}
    for k in ("S", "F", "Pint", "P2B", "dist"):
        out[k] = None
        for n in range(T + 1):
            if k == "dist":
                keys = set(a["dist"][n]) | set(b["dist"][n])
                d = max(abs(a["dist"][n].get(x, 0) - b["dist"][n].get(x, 0)) for x in keys)
            else:
                d = abs(a[k][n] - b[k][n])
            if d > 1e-10:
                out[k] = n
                break
    found = [v for v in out.values() if v is not None]
    return (min(found) if found else None), out


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--rer", type=Path, default=RER_DEFAULT)
    ap.add_argument("--run", type=Path, default=Path(SOURCE) if SOURCE else None)
    ap.add_argument("--json", type=Path, default=HERE / "boson_decays.json")
    args = ap.parse_args()
    if args.run is None:
        raise SystemExit("give the archive cut with --run or SOURCE")
    rer = args.rer.resolve()
    sys.path.insert(0, str(rer))
    J = json.loads(args.json.read_text())

    # provenance
    same("manifest", sha(args.run / "manifest.json"), J["manifest_sha256"], 0)
    text = (HERE / "NOTE.md").read_text()
    a = text.index("## Method")
    b = text.find("\n## ", a + 3)
    same("method section digest", sha256(text[a:b].encode()).hexdigest(), J["method_sha256"])
    same("script digest", sha(HERE / "boson_decays.py"), J["script_sha256"])
    for f, d in J["rer_sha256"].items():
        same(f"rer {f}", sha(rer / f), d)
    for f, d in J["collider_sha256"].items():
        same(f"collider {f}", sha(HERE.parents[3] / f), d)
    # The JSON records the last commit that changed a recorded RER file, so later unrelated commits leave it valid.
    files = list(J["rer_sha256"])
    git = ["git", "--no-optional-locks", "-C", str(rer)]
    pinned = subprocess.check_output(git + ["log", "-1", "--format=%H", "HEAD", "--", *files], text=True).strip()
    same("rer commit: last commit that changed a recorded file", pinned, J["rer_commit"])
    equal = subprocess.run(git + ["diff", "--quiet", J["rer_commit"], "--", *files]).returncode == 0
    same("rer files equal the recorded commit", equal, J["rer_files_equal_commit"])
    same("rer files equal the recorded commit (required)", equal, True)

    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    # E1 by a third implementation on two small cases
    for label, n, edges, w0, terms in (
        ("path6 Z", 6, brickwork(6), (1, 1, 4, 5, 1, 0), [((1, 1, 4, 5, 1, 0), 1 / sqrt(2)), ((1, 1, 5, 4, 1, 0), 1 / sqrt(2))]),
        ("Y7 W-", 7, [(0, 1), (2, 3), (1, 2), (3, 4), (5, 6), (2, 5)], (1, 1, 5, 5, 1, 0, 0), [((1, 1, 5, 5, 1, 0, 0), 1.0)]),
    ):
        eng = Engine(n, edges, w0)
        full0 = list(w0)
        it = iter((1, 2, 3))
        full0 = [next(it) if x == 1 else x for x in full0]
        sec = Sector(edges, {h: full0[h] for h in range(n)}, [0] * len(edges))
        look = {w: k for k, w in enumerate(sec.words)}
        perms = [(1, 2, 3), (1, 3, 2), (2, 1, 3), (2, 3, 1), (3, 1, 2), (3, 2, 1)]
        sg = [1, -1, -1, 1, 1, -1]

        def full(w, p):
            it = iter(p)
            return tuple(next(it) if x == 1 else x for x in w)

        v = np.zeros(len(sec.words), complex)
        for w, c in terms:
            for p, s in zip(perms, sg):
                v[look[full(w, p)]] += c * s / sqrt(6)
        psi0 = np.zeros((eng.N, 1), complex)
        for w, c in terms:
            psi0[eng.index[bytes(w)], 0] += c
        hist = []
        eng.run(psi0, 5, True, lambda k, psi: hist.append(psi[:, 0].copy()))
        worst = 0.0
        for k in range(1, 6):
            ref = sec.evolve(k, initial=v)
            for i, w in enumerate(eng.words):
                amp = sum(s / sqrt(6) * ref[look[full(tuple(w), p)]] for p, s in zip(perms, sg))
                worst = max(worst, abs(amp - hist[k][i]))
        same(f"E1 third implementation {label} below 1e-12", bool(worst <= 1e-12), True)

    # candidates on L1, L2 and L3, and on 29 homes to locate the first recurrence of L3; variants of the split on L2
    cache = {}
    reads, tpls = {}, {}
    for L in (17, 21, 25, 29):
        geo = Geo(L)
        for kind in ("W-", "W+", "Z/h"):
            w0, _ = launch_words(geo, "Z" if kind == "Z/h" else kind)
            eng = Engine(geo.n, geo.edges, w0)
            for name in (("Z", "h") if kind == "Z/h" else (kind,)):
                _, terms = launch_words(geo, name)
                reads[(L, name)] = read(eng, geo, terms)
                if L < 29:
                    tpls[(L, name)] = templates(geo, terms, cache)
                if L == 21:
                    reads[("price off", name)] = read(eng, geo, terms, price_on=False)
                    reads[("no buffer", name)] = read(eng, Geo(L, buffer=0), terms)
            del eng
        print(f"L={L} done", flush=True)
    geo = Geo(21, odd_first=True)
    for kind in ("W-", "W+", "Z/h"):
        w0, _ = launch_words(geo, "Z" if kind == "Z/h" else kind)
        eng = Engine(geo.n, geo.edges, w0)
        for name in (("Z", "h") if kind == "Z/h" else (kind,)):
            _, terms = launch_words(geo, name)
            reads[("odd first", name)] = read(eng, geo, terms)
        del eng
    print("odd links first done", flush=True)
    for name in ("W-", "W+", "Z", "h"):
        counts = (3, 2, 0) if name == "W+" else (3, 0, 2) if name == "W-" else (3, 1, 1)
        blk = J["candidates"][name]["sizes"]
        r, ext = {}, {}
        for La, Lb in ((17, 21), (21, 25), (25, 29)):
            r[La], detail = first_difference(reads[(La, name)], reads[(Lb, name)])
            same(f"{name} first recurrence L{La}", r[La], blk[str(La)]["first_recurrence_count"], 0)
            for k, v in detail.items():
                same(f"{name} first difference of {k} L{La}", v, blk[str(La)]["first_difference_by_reader"][k], 0)
            ext[La] = [detail["dist"] - 3, detail["dist"] - 2, detail["dist"] - 1]

        # the split of the members between the receivers, the cluster reader and the invisible fraction
        rows = J["splits"]["contents"][name]["rows"]

        def split_same(label, w, row):
            same(f"{label} two-three", w["split"].get((2, 3), 0.0), row["two_three"])
            same(f"{label} one-four", w["split"].get((1, 4), 0.0), row["one_four"])
            same(f"{label} unsplit", w["split"].get((0, 5), 0.0), row["unsplit"])
            same(f"{label} lepton-like among SM-like", lepton_like(w), row["lepton_like_among_sm_like"])
            same(f"{label} lone colour in one-four", w["lone"].get("c", 0.0), row["lone_member_in_one_four"].get("colour", 0.0))

        for L in (21, 25):
            split_same(f"{name} late {L}", window(reads[(L, name)]["dist"], counts, LATE), rows[f"late {L}"])
            split_same(f"{name} late {L} independent", window(tpls[(L, name)]["dist"], counts, LATE),
                       rows[f"late {L}, independent template"])
            label = f"extended {L} (counts {ext[L][0]}-{ext[L][-1]})"
            split_same(f"{name} {label}", window(reads[(L, name)]["dist"], counts, ext[L]), rows[label])
            pr = blk[str(L)]["primary"]
            same(f"{name} L{L} mean cluster", np.mean([reads[(L, name)]["cluster"][n] for n in SURV]),
                 pr["mean_cluster_survival_window"])
            same(f"{name} L{L} mean cluster independent", np.mean([tpls[(L, name)]["cluster"][n] for n in SURV]),
                 pr["mean_cluster_independent_survival_window"])
            same(f"{name} L{L} cluster at count 10", reads[(L, name)]["cluster"][10], pr["cluster"][10])
            if name in ("Z", "h"):
                w, wi = window(reads[(L, name)]["dist"], counts, LATE), window(tpls[(L, name)]["dist"], counts, LATE)
                same(f"{name} L{L} νν̄-like arrivals", w["nunu"], pr["invisible"]["νν̄-like arrivals"])
                same(f"{name} L{L} copies not yet arrived reading zero", w["waiting_zero"], pr["invisible"]["copies not yet arrived"])
                same(f"{name} L{L} νν̄-like arrivals independent", wi["nunu"], pr["invisible_independent"]["νν̄-like arrivals"])
        split_same(f"{name} late 21 price off", window(reads[("price off", name)]["dist"], counts, LATE), rows["late 21, price off"])
        split_same(f"{name} late 21 odd links first", window(reads[("odd first", name)]["dist"], counts, LATE),
                   rows["late 21, odd links first"])
        split_same(f"{name} late 21 no buffer homes", window(reads[("no buffer", name)]["dist"], counts, LATE),
                   rows["late 21, receivers without buffer homes"])
        crit_sizes = [21, 25] if r[17] is not None and r[17] <= max(LATE) else [17, 21]
        v = J["candidates"][name]["verdict"]
        same(f"{name} criteria sizes", crit_sizes, v["criteria_sizes"])
        verdict = {}
        for L in (17, 21, 25):
            nw = min(T - 1, r[L] - 1 if r[L] is not None else T - 1)
            c = criteria(reads[(L, name)], tpls[(L, name)], counts, nw)
            jc = blk[str(L)]["criteria"]
            jf = blk[str(L)]["primary"]["fate"]
            p = f"{name} L{L}"
            same(f"{p} R1", c["R1"], jc["R1"]["mean_S_minus_SI"])
            same(f"{p} R1'", c["R1p"], jc["R1_prime"]["mean_Pint_minus_Pint_I"])
            same(f"{p} line window", nw, jc["R2"]["window"], 0)
            same(f"{p} FWHM", c["fwhm"], jc["R2"]["line"]["fwhm"], 1e-6)
            same(f"{p} template FWHM", c["fwhm_t"], jc["R2"]["template_line"]["fwhm"], 1e-6)
            same(f"{p} tau", c["tau"], None if jc["R2"]["exponential_window"] is None else jc["R2"]["exponential_window"]["tau"], 1e-6)
            same(f"{p} Gamma_line", c["g"], jc["R2"]["gamma_line"], 1e-6)
            same(f"{p} Gamma_line template", c["g_t"], jc["R2"]["gamma_line_template"], 1e-6)
            same(f"{p} R2", c["R2"], jc["R2"]["R2"])
            same(f"{p} R2'", c["R2p"], jc["R2"]["R2_prime"])
            same(f"{p} arrived", c["arrived"], jc["C1"]["arrived"])
            same(f"{p} SM-like fraction", c["sm"], jc["C1"]["sm_fraction"])
            same(f"{p} C1", c["C1"], jc["C1"]["pass_"])
            same(f"{p} TV to counting", c["tv2"], jc["C2"]["tv_to_count"])
            same(f"{p} C2", c["C2"], jc["C2"]["pass_"])
            same(f"{p} TV to independent", c["tv3"], jc["C3"]["tv_to_independent"])
            same(f"{p} C3", c["C3"], jc["C3"]["pass_"])
            same(f"{p} mean P_int", c["pint"], jf["mean_Pint"])
            same(f"{p} mean P_2B", c["p2b"], jf["mean_P2B"])
            same(f"{p} mean P_2B independent", c["p2bi"], jf["mean_P2B_independent"])
            same(f"{p} fate", c["fate"], jf["fate"])
            verdict[L] = c
        same(f"{name} resonance", all(verdict[L]["R1"] >= 0.05 and verdict[L]["R2"] for L in crit_sizes), v["resonance_on_criteria_sizes"])
        same(f"{name} resonance'", all(verdict[L]["R1p"] >= 0.05 and verdict[L]["R2p"] for L in crit_sizes), v["resonance_prime_on_criteria_sizes"])
        same(f"{name} channels", all(verdict[L]["C1"] and verdict[L]["C2"] and verdict[L]["C3"] for L in crit_sizes), v["channels_on_criteria_sizes"])
        same(f"{name} count template", tv(counting(counts), J["candidates"][name]["sizes"]["17"]["criteria"]["count_template"]), 0.0)

    # K1 rigid carrier on L1, W- primary
    geo = Geo(17)
    w0, terms = launch_words(geo, "W-")
    nb = geo.L - 4
    U = np.eye(nb, dtype=complex)
    lay = [np.eye(nb, dtype=complex) for _ in (0, 1)]
    for p in (0, 1):
        for x in range(p, nb - 1, 2):
            lay[p][np.ix_([x, x + 1], [x, x + 1])] = expm(-1j * G * np.array([[1, -1], [-1, 1]]))
    b = np.zeros(nb, complex)
    b[geo.m] = 1
    S, Pint = [], []
    for n in range(T + 1):
        if n:
            b = lay[(n - 1) % 2] @ b
        S.append(abs(b[geo.m]) ** 2)
        Pint.append(float(np.sum(abs(b) ** 2)))
    t = templates(geo, terms, cache)
    d = np.mean([S[n] - t["S"][n] for n in SURV])
    dp = np.mean([Pint[n] - t["Pint"][n] for n in SURV])
    jk = J["controls"]["K1_rigid_carrier"]
    same("K1 mean S - S_I", d, jk["mean_S_minus_SI"])
    same("K1 mean P_int - P_int,I", dp, jk["mean_Pint_minus_Pint_I"])
    same("K1 pass", bool(np.mean(Pint[2:11]) >= 0.5 and d >= 0.05), jk["pass_"])
    same("K1 mean cluster (a rigid block stays contiguous)", 1.0, jk["mean_cluster"])
    same("K1' pass", bool(dp >= 0.05 and np.mean(Pint[2:11]) >= 0.5), jk["K1_prime_pass"])

    # K2 golden rule
    M, Jh, v_ = 200, 5 / 3, 0.5
    H = np.diag([v_] + [Jh] * (M - 1), 1)
    H = H + H.T
    A = np.array([expm(-1j * H * n)[0, 0] for n in range(20)])
    F = abs(A) ** 2
    jk = J["controls"]["K2_golden_rule"]
    fw = fwhm(A)
    same("K2 FWHM", fw, jk["fwhm"], 1e-6)
    tau = expo(F, 19)
    same("K2 pass", bool(abs(fw - 0.3) <= 0.03 and 0.9 <= fw * tau <= 1.1), jk["pass_"])
    pole = jk["gamma_exact_pole"]
    x = brentq(lambda x: x * (1 - 0.25 / (2 * Jh * Jh)) - 0.25 / (2 * Jh * Jh) * sqrt(4 * Jh * Jh + x * x), 0.01, 1)
    same("K2 exact pole", 2 * x, pole, 1e-9)
    same("K2' windows include the line window of L2", [c["window"] for c in jk["K2_prime"]], [19, 10, 8])
    for c in jk["K2_prime"]:
        w = c["window"]
        g = width(fwhm(A[:w + 1]), w)
        tw = expo(F, w)
        same(f"K2' window {w} Gamma_line", g, c["gamma_line"], 1e-6)
        same(f"K2' window {w} pass", bool(abs(g - 2 * x) <= 0.1 * 2 * x and 0.9 <= g * tw <= 1.1), c["pass_"])

    # K3 supplied fragments, read by this script's own partition code
    for case, left, right, chan in ((0, "cccl", "l", "e⁻ ν̄"), (1, "ccl", "cl", "d ū")):
        n = 9
        x = max(0, geo.m + 1 - n)
        y = min(geo.L - len(right), geo.m + 5 + n - len(right))
        k = [0] * 6
        for ch in left:
            k["cul".index(ch)] += 1
        for ch in right:
            k[3 + "cul".index(ch)] += 1
        ok = all(h in geo.RL for h in range(x, x + len(left))) and all(h in geo.RR for h in range(y, y + len(right)))
        d = window([{tuple(k): 1.0}] * (T + 1), (3, 0, 2), LATE)
        same(f"K3 case {case}", bool(ok and abs(d["chan"].get(chan, 0) - 1) < 1e-12 and d["sm"] == 1.0),
             J["controls"]["K3_two_fragments"]["cases"][case]["pass_"])

    # N1 far pair: joint against product, colour and lower
    L = 40
    edges = brickwork(L)
    w = [0] * L
    w[7], w[33] = 1, 5
    eng = Engine(L, edges, w)
    psi0 = np.zeros((eng.N, 1), complex)
    psi0[eng.index[bytes(w)], 0] = 1
    hist = []
    eng.run(psi0, 12, True, lambda n, psi: hist.append(abs(psi[:, 0]) ** 2))
    sing = []
    for lab_, x0 in ((1, 7), (5, 33)):
        ws = [0] * L
        ws[x0] = lab_
        e1 = Engine(L, edges, ws)
        p0 = np.zeros((e1.N, 1), complex)
        p0[e1.index[bytes(ws)], 0] = 1
        hh = []
        e1.run(p0, 12, True, lambda n, psi: hh.append(abs(psi[:, 0]) ** 2))
        pos = np.array([int(np.flatnonzero(r)[0]) for r in e1.W])
        sing.append([np.bincount(pos, weights=h, minlength=L) for h in hh])
    pc = np.array([int(np.flatnonzero(r == 1)[0]) for r in eng.W])
    pl = np.array([int(np.flatnonzero(r == 5)[0]) for r in eng.W])
    worst = max(float(np.max(abs(sing[0][n][pc] * sing[1][n][pl] - hist[n]))) for n in range(13))
    same("N1 colour and lower below 1e-12", bool(worst <= 1e-12), J["N1_far_pair"]["cases"][0]["pass_"])

    # N2: the same real product read with receivers on even and odd homes, against the product of the single sides
    jn = J["controls"]["N2_independent_through_readers"]
    worst = 0.0
    for n in range(13):
        obs = Counter()
        for i, (xc, xl) in enumerate(zip(pc, pl)):
            obs[(xc % 2, xl % 2)] += hist[n][i]
        for sc, sl in product((0, 1), repeat=2):
            ind = sing[0][n][sc::2].sum() * sing[1][n][sl::2].sum()
            worst = max(worst, abs(obs[(sc, sl)] - ind))
    same("N2 far pair (colour and lower) through the reader below 1e-12", bool(worst <= 1e-12), jn["far_pair"][0]["pass_"])

    # N2: planted states on 21 homes, member j on the homes h with h mod 5 = j
    geo = Geo(21)
    for kind, name in (("W-", "W-"), ("W+", "W+"), ("Z/h", "Z")):
        w0, _ = launch_words(geo, name)
        mem = [x for x in w0 if x]
        homes = [[h for h in range(geo.L) if h % 5 == j] for j in range(5)]
        sides = [[[h for h in H if h in geo.RL], [h for h in H if h in geo.RR]] for H in homes]
        counts = (sum(x == 1 for x in mem), sum(x == 4 for x in mem), sum(x == 5 for x in mem))

        def observe(groups, weight):
            d = Counter()
            for combo in product(*groups):
                k = [0] * 6
                for x, h in zip(mem, combo):
                    slot = {1: 0, 4: 1, 5: 2}[x]
                    if h in geo.RL:
                        k[slot] += 1
                    elif h in geo.RR:
                        k[3 + slot] += 1
                d[tuple(k)] += weight / np.prod([len(g) for g in groups])
            return d

        def independent(left, right):
            d = Counter()
            for side in product((0, 1), repeat=5):
                k = [0] * 6
                p_ = 1.0
                for x, s_, a, b in zip(mem, side, left, right):
                    k[3 * s_ + {1: 0, 4: 1, 5: 2}[x]] += 1
                    p_ *= b if s_ else a
                d[tuple(k)] += p_
            return d

        o = window([observe(homes, 1.0)], counts, [0])
        i = window([independent([len(sd[0]) / len(H) for sd, H in zip(sides, homes)],
                                [len(sd[1]) / len(H) for sd, H in zip(sides, homes)])], counts, [0])
        jp = jn["planted"]["contents"][kind]
        same(f"N2 planted product {kind}: partitions equal T_ind", bool(tv(o["part"], i["part"]) <= 1e-12),
             jp["product"]["tv_partitions"] <= 1e-12)
        corr = observe([sd[0] for sd in sides], 0.5) + observe([sd[1] for sd in sides], 0.5)
        oc = window([corr], counts, [0])
        ic = window([independent([0.5] * 5, [0.5] * 5)], counts, [0])
        same(f"N2 planted correlated {kind}: total variation", tv(oc["part"], ic["part"]), jp["correlated"]["tv_partitions"])
    same("N2 pass", True, jn["pass_"])

    # declared readings
    from model.candidate_laws.reciprocal_seam import electric
    from model.candidate_laws.reciprocal_seam_v4 import charts

    lifts = [u for _, _, u in charts.lifts()]
    dev = max(abs(np.prod(np.linalg.eigvals(u[:3, :3])) * np.prod(np.linalg.eigvals(u[3:, 3:])) - 1) for u in lifts)
    same("h trivial on all lifts", bool(dev <= 1e-12), J["declared"]["spin"]["h_trivial"])
    same("lifts conserving the declared charge", sum(abs(u[3, 4]) <= 1e-12 and abs(u[4, 3]) <= 1e-12 for u in lifts),
         J["declared"]["stability_of_singles"]["charge_conserving_lifts"])
    edges = [(0, 1), (1, 2), (0, 2), (1, 3), (2, 3)]
    faces = [(0, 1, 2), (1, 3, 2)]
    C = np.zeros((5, 2), object)
    for f_, cyc in enumerate(faces):
        for p, q in zip(cyc, cyc[1:] + cyc[:1]):
            s_ = 1 if p < q else -1
            C[edges.index((min(p, q), max(p, q))), f_] = s_
    h = Fraction(1, 3)
    E0 = [Fraction(2, 3), Fraction(-1), Fraction(1, 2), Fraction(0), Fraction(3)]
    E, B = list(E0), [Fraction(0), Fraction(0)]
    fld = electric.ElectricField(edges, dict(zip(edges, E0)), faces=faces)
    agree = True
    for _ in range(3):
        B = [B[f_] - h * sum(C[s_, f_] * E[s_] for s_ in range(5)) for f_ in range(2)]
        E = [E[s_] + h * sum(C[s_, f_] * B[f_] for f_ in range(2)) for s_ in range(5)]
        fld.step()
        agree &= [fld.read(*e) for e in edges] == E
    same("face step equals B' = B - hC^T E, E' = E + hCB'", bool(agree), J["declared"]["face_quantum"]["exact_linear"])

    # archive census by direct reads at row offsets
    same("manifest before the archive census", sha(args.run / "manifest.json"), MANIFEST, 0)
    markers = json.loads((WEBDIR / "markers.json").read_text())
    for j, (start, marker) in enumerate(zip((0, OWNERS - 65536), markers["windows"])):
        mat = args.run / "material"
        rows = np.fromfile(mat / "rows.u8", np.uint8, count=65536 * 48, offset=start * 48).reshape(65536, 48)
        el = np.fromfile(mat / "electric.i8", np.int8, count=65536 * 8, offset=start * 8).reshape(65536, 8)
        core = np.fromfile(mat / "core-mask.u8", np.uint8, count=65536, offset=start)
        keys = np.fromfile(mat / "keys.u64", "<u8", count=65536, offset=start * 8)
        for name, buf in (("rows.u8", rows), ("electric.i8", el), ("core-mask.u8", core), ("keys.u64", keys)):
            same(f"window {j} {name} digest", sha256(buf.tobytes()).hexdigest(), marker["input_sha256"][name], 0)
        held = (core == 1) & (rows[:, 2] == 1)
        jw = J["declared"]["stability_of_singles"]["archive"]["windows"][j]
        same(f"window {j} held singles", int(held.sum()), jw["held_singles"], 0)
        same(f"window {j} held load 1 to 1", int(((rows[held, 0] == 1) & (rows[held, 1] == 1)).sum()), jw["held_load_1_to_1"], 0)
        same(f"window {j} held charge equals settled", int((el[held, 5] == el[held, 6]).sum()), jw["held_charge_equal_settled"], 0)
        same(f"window {j} strict formed", int(((core == 1) & (rows[:, 2] == 2)).sum()), jw["strict_formed"], 0)
        # the producer's stock draw (electric_run.cpp, single_charge): SHA-256 of the domain with its NUL and four
        # little-endian words (seed, shot, key, trial); the first byte below 255 picks (+1, +1, +1, 0, -3)[byte % 5]
        shots = []
        for key in keys[held]:
            for trial in range(256):
                byte = sha256(b"reciprocal-seam-electric-stock\0" + pack("<QQQQ", 2026120202, 0, int(key), trial)).digest()[0]
                if byte < 255:
                    shots.append((1, 1, 1, 0, -3)[byte % 5])
                    break
        same(f"window {j} settled charge equals shot charge", int((el[held, 6] == np.array(shots)).sum()), jw["settled_equal_shot"], 0)
        same(f"window {j} settled equals shot for every held single", jw["settled_equal_shot"], jw["held_singles"], 0)

    # string scale of the lower
    L, x0 = 81, 40
    w = [0] * L
    w[x0] = 5
    eng = Engine(L, brickwork(L), w)
    psi0 = np.zeros((eng.N, 1), complex)
    psi0[eng.index[bytes(w)], 0] = 1
    pos = np.array([int(np.flatnonzero(r)[0]) for r in eng.W])
    ex = []
    eng.run(psi0, 40, True, lambda n, psi: ex.append(float((abs(psi[:, 0]) ** 2) @ abs(pos - x0))))
    same("lower first maximum count", int(np.argmax(ex[1:]) + 1), J["string_scale"]["results"]["lower"]["first_maximum_count"], 0)

    # proposed points follow the rule
    ctl = J["controls"]["K1_rigid_carrier"]["K1_prime_pass"] and J["controls"]["K2_golden_rule"]["K2_prime_pass"]
    for name in ("W-", "W+", "Z", "h"):
        v = J["candidates"][name]["verdict"]
        same(f"{name} proposed point", int(ctl and v["resonance_prime_on_criteria_sizes"] and v["channels_on_criteria_sizes"]),
             J["proposed_points"]["proposal"][name], 0)
    print(f"\n{len(FAIL)} failures")
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
