"""Medium waves: flips and triplets in matter media under the registered v4 exchange.

See NOTE.md for the question, the criteria fixed before computing and the results.

    export RER=/path/to/reverse-engineering-reality
    export SOURCE=/path/to/level202-r13952
    PYTHONPATH="$RER" OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B medium_waves.py --run "$SOURCE"

RER is the research checkout (default: a sibling of the Collider checkout named
reverse-engineering-reality); SOURCE is the mounted level202-r13952 cut of campaign
20261213-v4-r13952-01. No random numbers are drawn. Two runs on the same inputs write
byte-identical JSON.
"""

import argparse
from collections import Counter, deque
from hashlib import sha256
import json
from math import acos, asin, cos, hypot, pi, sin, sqrt
import os
from pathlib import Path
from struct import pack
import subprocess
import sys

import numpy as np
import scipy
from scipy.linalg import expm
import sympy as sp

HERE = Path(__file__).resolve().parent
V4 = HERE.parents[1]
sys.path.insert(0, str(V4))
from audit_sources import MANIFEST, N as ROWS, WEB, digest  # noqa: E402
from markers import SEED, SIZE, Window  # noqa: E402

electric = dynamics = None  # bound in main() from the RER checkout

RER_COMMIT = "647235b1b38789eafdd6702a1c756e0f64c7e5a5"  # every imported research file must match its blob here
G = pi / 4
DEN = 108
VAC, COL1, COL2, COL3, UP, LOW, DOUBLE = 0, 1, 2, 3, 4, 5, 6
PATH_L, X0 = 241, 120
OFF_COUNTS, ON_COUNTS, LONG_COUNTS = 110, 480, 960
TREE_DEPTH, TREE_COUNTS = 9, 24
RINGS = (16, 32, 64, 128)
CHAINS = (6, 8, 10)
CHAIN_COUNTS = 120
FRONT_P = 1e-3
ZEEMAN = 0.3
TILT_HOP, TILT = 0.25, 1 / 12
PAD = 1 << 16
TOL = 1e-12
SELECT = (0, 1, 2, 4, 10, 20, 40, 60, 80, 120)
TAILS = (19, 25, 30, 38, 45)


def require(ok, message):
    if not ok:
        raise SystemExit("check failed: " + message)


def blob_digest(rer, f):
    """SHA-256 of a research file as committed at RER_COMMIT (a read-only git query)."""
    return sha256(subprocess.check_output(["git", "-C", str(rer), "cat-file", "blob", f"{RER_COMMIT}:{f}"])).hexdigest()


def r12(x):
    return round(float(x), 12) + 0.0  # + 0.0 turns -0.0 into 0.0


def rl(xs):
    return [r12(x) for x in xs]


def wrap(x):
    """Angle in (-pi, pi]."""
    y = (x + pi) % (2 * pi) - pi
    return pi if y == -pi else y


def q3(label):
    return electric.CHARGE_THIRDS[label]


# ------------------------------------------------------------------ geometry
def brickwork(L, ring=False):
    """Supplied priority: links (0,1), (2,3), ... first, then (1,2), (3,4), ..."""
    m = L if ring else L - 1
    return sorted(((j, (j + 1) % L) for j in range(m)), key=lambda e: (e[0] % 2, e[0]))


def tree(depth):
    """Root degree 3, every inner home degree 3; edges listed class by class of a proper 3-edge-colouring."""
    classes = {0: [], 1: [], 2: []}
    colour_up, level, frontier, n = {0: None}, [0], [0], 1
    for d in range(depth):
        nxt = []
        for v in frontier:
            for c in (0, 1, 2):
                if c == colour_up[v]:
                    continue
                classes[c].append((v, n))
                colour_up[n] = c
                level.append(d + 1)
                nxt.append(n)
                n += 1
        frontier = nxt
    return n, classes[0] + classes[1] + classes[2], np.array(level)


def chain_edges(N, ring):
    pairs = [(2 * j, 2 * j + 1) for j in range(N)]
    bridges = [(2 * j + 1, 2 * j + 2) for j in range(N - 1)] + ([(2 * N - 1, 0)] if ring else [])
    return pairs + bridges


def exterior(edges, labels, flux):
    """The fixed exterior of a launch word, by the boundary account of dynamics.Sector."""
    ext = [q3(t) for t in labels]
    for (a, b), e in zip(edges, flux, strict=True):
        ext[a] -= e
        ext[b] += e
    return ext


def far_side(n, edges, x0):
    """side[x, k] = 1 if home x lies beyond edge k as seen from x0 (tree only)."""
    adj = [[] for _ in range(n)]
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    parent = [-1] * n
    tin, tout = [0] * n, [0] * n
    clock, stack, seen = 0, [(x0, 0)], [False] * n
    seen[x0] = True
    while stack:
        v, i = stack.pop()
        if i == 0:
            tin[v] = clock
            clock += 1
        if i < len(adj[v]):
            stack.append((v, i + 1))
            u = adj[v][i]
            if not seen[u]:
                seen[u] = True
                parent[u] = v
                stack.append((u, 0))
        else:
            tout[v] = clock
    tin, tout = np.array(tin), np.array(tout)
    side = np.zeros((n, len(edges)))
    for k, (a, b) in enumerate(edges):
        c = b if parent[b] == a else a
        require(parent[c] in (a, b), "tree edge")
        side[:, k] = (tin >= tin[c]) & (tin < tout[c])
    return side


# ------------------------------------------------------------------ engines
class Flip:
    """One moving label in a uniform medium; the word is the home that holds it.

    Link readings follow the registered exchange (electric.swap_term) word by word. On every
    layer each word is either idle (phase e^{-iP}) or one of the two words of a 2x2 block
    exp(-i[[P_a + g, -g], [-g, P_b + g]]), with P the full price sum E^2/108 of the word.
    """

    def __init__(self, n, edges, medium, flip, x0, flux, rate=G, price=True, zeeman=0.0, track=True):
        self.n, self.edges, self.x0 = n, tuple(edges), x0
        self.layers = dynamics._layers(self.edges)
        rates = list(rate) if isinstance(rate, (list, tuple)) else [rate] * len(self.edges)
        adj = [[] for _ in range(n)]
        for k, (a, b) in enumerate(self.edges):
            adj[a].append(k)
            adj[b].append(k)
        F = np.zeros((n, len(self.edges)), dtype=np.int64)
        F[x0] = flux
        seen = np.zeros(n, bool)
        seen[x0] = True
        queue = deque([x0])
        while queue:
            x = queue.popleft()
            for k in adj[x]:
                a, b = self.edges[k]
                la = flip if a == x else medium
                lb = flip if b == x else medium
                t = electric.swap_term(la, lb, int(F[x, k]))
                require((t.left, t.right) == (lb, la), "registered exchange of labels")
                y = b if a == x else a
                row = F[x].copy()
                row[k] = t.flux
                if not seen[y]:
                    seen[y] = True
                    F[y] = row
                    queue.append(y)
                elif track:
                    require(np.array_equal(F[y], row), "one electric history per word")
        require(seen.all(), "connected medium")
        self.F = F if track else None
        P = (F.astype(float) ** 2).sum(1) / DEN if (price and track) else np.zeros(n)
        self.P = P
        z = complex(cos(zeeman), -sin(zeeman))
        self.steps = []
        for active in self.layers:
            partner = np.arange(n)
            sc = np.exp(-1j * P)
            oc = np.zeros(n, complex)
            for k in active:
                a, b = self.edges[k]
                g = rates[k]
                m = (P[a] + P[b]) / 2 + g
                d = (P[a] - P[b]) / 2
                w = hypot(d, g)
                s = sin(w) / w if w > 0 else 1.0
                ph = complex(cos(m), -sin(m))
                sc[a] = ph * complex(cos(w), -d * s)
                sc[b] = ph * complex(cos(w), d * s)
                oc[a] = oc[b] = ph * 1j * g * s
                partner[a], partner[b] = b, a
            self.steps.append((sc * z, oc * z, partner))

    def launch(self):
        v = np.zeros(self.n, complex)
        v[self.x0] = 1
        return v

    def step(self, psi, c):
        sc, oc, pa = self.steps[c % len(self.steps)]
        return sc * psi + oc * psi[pa]

    def period(self):
        """Matrix of one period (len(layers) counts); column j is the image of word j."""
        U = np.eye(self.n, dtype=complex)
        for c in range(len(self.layers)):
            sc, oc, pa = self.steps[c]
            U = sc[:, None] * U + oc[:, None] * U[pa, :]
        return U


class Bits:
    """Two labels A (bit 0) and B (bit 1) on n homes with exactly k labels B; words are bitmasks.

    price: None (omitted), "gauss" (path: links from the exterior by Gauss) or "fixed" (equal
    charges: links keep their launch values). Gates on the links of one layer commute; each acts
    on the 2x2 block of its own link with its own link price, and the idle links add their phase.
    """

    def __init__(self, n, k, edges, A, B, rates, price, ext=None, field=None):
        self.n, self.k, self.edges = n, k, tuple(edges)
        self.layers = dynamics._layers(self.edges)
        allw = np.arange(1 << n, dtype=np.int64)
        words = allw[np.bitwise_count(allw) == k]
        self.words = words
        self.lookup = np.full(1 << n, -1, np.int64)
        self.lookup[words] = np.arange(len(words))
        bits = ((words[:, None] >> np.arange(n)) & 1).astype(np.int8)
        self.bits = bits
        nE = len(self.edges)
        if price == "gauss":
            require(all(b == a + 1 for a, b in self.edges), "Gauss on a path")
            q = np.where(bits == 1, q3(B), q3(A)).astype(np.int64)
            cum = np.cumsum(q - np.asarray(ext, np.int64)[None, :], axis=1)
            E = np.stack([cum[:, a] for a, _ in self.edges], axis=1)
        elif price == "fixed":
            require(q3(A) == q3(B), "fixed links need equal charges")
            E = np.tile(np.asarray(field, np.int64), (len(words), 1))
        else:
            E = None
        self.E = E
        e2 = (E.astype(float) ** 2) / DEN if E is not None else np.zeros((len(words), nE))
        self.price = e2.sum(1)
        idx = np.arange(len(words))
        self.gates = []
        for kk, (a, b) in enumerate(self.edges):
            diff = bits[:, a] != bits[:, b]
            partner = np.where(diff, self.lookup[words ^ ((1 << a) | (1 << b))], idx)
            require(np.all(partner >= 0), "partner word in the sector")
            own = e2[:, kk]
            other = own[partner]
            g = rates[kk]
            m = (own + other) / 2 + g
            d = (own - other) / 2
            w = np.hypot(d, g)
            s = np.where(w > 0, np.sin(w) / np.where(w > 0, w, 1.0), 1.0)
            ph = np.exp(-1j * m)
            sc = np.where(diff, ph * (np.cos(w) - 1j * d * s), np.exp(-1j * own))
            oc = np.where(diff, ph * 1j * g * s, 0)
            self.gates.append((sc, oc, partner))
        self.idle = []
        for active in self.layers:
            rest = [kk for kk in range(nE) if kk not in active]
            self.idle.append(np.exp(-1j * e2[:, rest].sum(1)) if rest else np.ones(len(words)))

    def step(self, psi, c):
        layer = c % len(self.layers)
        for kk in self.layers[layer]:
            sc, oc, pa = self.gates[kk]
            psi = sc * psi + oc * psi[pa]
        return psi * self.idle[layer]


# ------------------------------------------------------------------ readers
def history(fl, counts, psi=None, side=None):
    """Occupancy H[c, x] for c = 0..counts and the largest Gauss-cut deviation."""
    psi = fl.launch() if psi is None else psi
    H = np.zeros((counts + 1, fl.n))
    H[0] = np.abs(psi) ** 2
    worst = 0.0
    changed = None
    if side is not None and fl.F is not None:
        changed = (fl.F != fl.F[fl.x0][None, :]).astype(float)
    for c in range(counts):
        psi = fl.step(psi, c)
        H[c + 1] = np.abs(psi) ** 2
    if changed is not None:
        worst = float(np.abs(H @ changed - H @ side).max())
    return H, worst, (H @ changed if changed is not None else None)


def fronts(H, x0):
    hit = H >= FRONT_P
    xs = np.arange(H.shape[1])
    right = np.array([xs[h].max() - x0 for h in hit])
    left = np.array([x0 - xs[h].min() for h in hit])
    return right, left


def slope(ys, lo=40, hi=110):
    n = np.arange(lo, hi + 1)
    return float(np.polyfit(n, np.asarray(ys, float)[lo:hi + 1], 1)[0])


def dominant(series):
    """Largest nonzero peak of the zero-padded DFT, parabolic refinement. Returns (omega, period, second)."""
    s = np.asarray(series, float)
    s = s - s.mean()
    spec = np.abs(np.fft.rfft(s, PAD))
    k = 1 + int(np.argmax(spec[1:]))
    a, b, c = spec[k - 1], spec[k], spec[k + 1]
    den = a - 2 * b + c
    delta = 0.5 * (a - c) / den if den != 0 else 0.0
    omega = 2 * pi * (k + delta) / PAD
    # second peak: largest local maximum at least 20% of the bin away
    locmax = [i for i in range(2, len(spec) - 1) if spec[i] >= spec[i - 1] and spec[i] >= spec[i + 1]]
    others = [i for i in locmax if abs(i - k) > 0.2 * k]
    k2 = max(others, key=lambda i: spec[i]) if others else None
    second = None if k2 is None else dict(omega=2 * pi * k2 / PAD, relative_height=float(spec[k2] / spec[k]))
    return omega, 2 * pi / omega, second


# ------------------------------------------------------------------ (a) charged weak flip
def path_flux(prep, F, L=PATH_L, x0=X0, medium=UP):
    """V: all links 0. T_F: links behind the flip at F + 3 (lower among uppers) or F - 3 (upper among lowers)."""
    if prep == "V":
        return [0] * (L - 1)
    shift = 3 if medium == UP else -3
    return [F + shift if a < x0 else F for a, _ in brickwork(L)]


def validate():
    """A1: the vectorized engines against the registered Sector on every small case, counts 1-10."""
    cases = []

    def flip_case(name, n, edges, medium, flip, x0, flux, price):
        fl = Flip(n, edges, medium, flip, x0, flux, price=price)
        labels = {h: medium for h in range(n)}
        labels[x0] = flip
        sec = dynamics.Sector(edges, labels, flux)
        if not price:
            sec.electric = np.zeros(len(sec.words))  # supplied price-off variant on this instance only
        require(len(sec.words) == n, "flip sector size")
        pos = np.array([w.index(flip) for w in sec.words])
        psi, worst = fl.launch(), 0.0
        for c in range(10):
            psi = fl.step(psi, c)
            worst = max(worst, float(np.abs(psi[pos] - sec.evolve(c + 1)).max()))
        cases.append(dict(case=name, price=price, words=n, max_deviation=worst,
                          occupancy_count_10=rl(np.abs(psi) ** 2)))

    def chain_case(N, m, price):
        n, j0 = 2 * N, N // 2
        edges = chain_edges(N, ring=False)
        labels, flux = chain_launch(N, j0, m)
        k = labels.count(UP)
        eng = Bits(n, k, edges, LOW, UP, [G] * len(edges), "gauss" if price else None,
                   ext=exterior(edges, labels, flux))
        sec = dynamics.Sector(edges, dict(enumerate(labels)), flux)
        if not price:
            sec.electric = np.zeros(len(sec.words))
        require(len(sec.words) == len(eng.words), "chain sector size")
        idx = np.array([eng.lookup[sum(1 << i for i, t in enumerate(w) if t == UP)] for w in sec.words])
        psi = chain_state(eng, N, j0, m)
        v0 = psi[idx]
        worst = 0.0
        for c in range(10):
            psi = eng.step(psi, c)
            worst = max(worst, float(np.abs(psi[idx] - sec.evolve(c + 1, initial=v0)).max()))
        cases.append(dict(case="chain of %d strict pairs, %s" % (N, "medium" if m is None else ("m = 0" if m == 0 else "m = %+d" % m)),
                          price=price, words=len(eng.words), max_deviation=worst,
                          probability_count_10_by_bitmask=rl(np.abs(psi) ** 2)))

    L9, x9 = 9, 4
    e9 = brickwork(L9)
    for medium, flip in ((UP, LOW), (LOW, UP)):
        name = "lower among uppers" if medium == UP else "upper among lowers"
        for prep, F in (("V", 0), ("T", 0), ("T", 1)):
            flux = path_flux(prep, F, L9, x9, medium)
            for price in (True, False):
                flip_case("%s, path of 9, %s%s" % (name, prep, "" if prep == "V" else "_%d" % F),
                          L9, e9, medium, flip, x9, flux, price)
    for fname, flux in (("links 0", [0] * 8), ("field (j mod 5) - 2", [(a % 5) - 2 for a, _ in e9])):
        flip_case("colour 2 in colour-1 medium, path of 9, " + fname, L9, e9, COL1, COL2, x9, flux, True)
    for price in (True, False):
        flip_case("lone colour 2 among vacancies, path of 9, V", L9, e9, VAC, COL2, x9, [0] * 8, price)
    nt, et, _ = tree(2)
    for price in (True, False):
        flip_case("lower among uppers, tree of 10, root, V", nt, et, UP, LOW, 0, [0] * len(et), price)
    for N in (3, 4):
        for m in (None, 1, 0, -1):
            for price in (True, False):
                chain_case(N, m, price)
    worst = max(c["max_deviation"] for c in cases)
    for c in cases:
        c["max_deviation"] = float("%.3e" % c["max_deviation"])
    return dict(cases=cases, max_deviation=float("%.3e" % worst), passed=worst <= TOL)


def blank(n, edges, medium, flux, price, counts):
    """A2: a uniform medium with no flip; the registered exchange on identical labels."""
    layers = dynamics._layers(tuple(edges))
    F = list(flux)
    P = sum(f * f for f in F) / DEN if price else 0.0
    amp = 1 + 0j
    for c in range(counts):
        for k in layers[c % len(layers)]:
            t = electric.swap_term(medium, medium, F[k])
            require((t.left, t.right, t.flux) == (medium, medium, F[k]), "identical labels are fixed")
        amp *= complex(cos(P), -sin(P))
    return abs(amp) ** 2


def omega_pm(K, g=G):
    w = acos(cos(g) ** 2 - sin(g) ** 2 * cos(K))
    return (2 * g - w) % (2 * pi), (2 * g + w) % (2 * pi)


def circ(a, b):
    return abs(wrap(a - b))


def ring_spectrum(L, medium, flip, price, flux=None, zeeman=0.0):
    """Eigenphases per period, K-resolved, relative to the medium's own phase per period."""
    edges = brickwork(L, ring=True)
    track = price
    fl = Flip(L, edges, medium, flip, 0, flux if flux is not None else [0] * L, price=price,
              zeeman=zeeman, track=track)
    U = fl.period()
    P_med = 0.0
    if price:
        require(np.allclose(fl.P, fl.P[0], atol=0, rtol=0), "constant price on a colour ring")
        P_med = float(fl.P[0])
    medium_phase = len(fl.layers) * P_med
    full = np.sort([(-np.angle(z) - medium_phase) % (2 * pi) for z in np.linalg.eigvals(U)])
    blocks, raw, worst_pred = [], [], 0.0
    cells = L // 2
    c = np.arange(cells)
    for kk in range(cells):
        K = 2 * pi * kk / cells
        B = np.zeros((L, 2), complex)
        B[2 * c, 0] = np.exp(1j * K * c) / sqrt(cells)
        B[2 * c + 1, 1] = np.exp(1j * K * c) / sqrt(cells)
        UK = B.conj().T @ U @ B
        ph = sorted((-np.angle(z) - medium_phase) % (2 * pi) for z in np.linalg.eigvals(UK))
        pred = omega_pm(K)
        if not zeeman:
            d1 = max(circ(ph[0], pred[0]), circ(ph[1], pred[1]))
            d2 = max(circ(ph[0], pred[1]), circ(ph[1], pred[0]))
            worst_pred = max(worst_pred, min(d1, d2))
        raw += ph
        blocks.append(dict(K=r12(K), phases=rl(ph), predicted=rl(sorted(pred))))
    union = sorted(raw)
    # multiset match on the circle: greedy nearest matching after sorting both
    fu = list(full)
    worst_union = 0.0
    for p in union:
        j = min(range(len(fu)), key=lambda i: circ(fu[i], p))
        worst_union = max(worst_union, circ(fu[j], p))
        fu.pop(j)
    u = np.ones(L, complex) / sqrt(L)
    k0 = wrap(-np.angle(u.conj() @ U @ u) - medium_phase)
    nonzero = [abs(wrap(p)) for p in full if abs(wrap(p)) > 1e-9]
    return dict(L=L, K_zero_relative_quasi_energy=k0, lowest_nonzero=min(nonzero), blocks=blocks,
                max_block_vs_prediction=worst_pred, max_block_vs_full=worst_union,
                full_eigenphases=rl(full))


def exponent(values, sizes):
    sl = np.polyfit(np.log(sizes), np.log(values), 1)[0]
    return -float(sl)


def tilted_chain(counts):
    """Supplied continuous-time tilted chain: hopping 1/4, tilt 1/12 per home, one unit time per count."""
    L, x0 = PATH_L, X0
    x = np.arange(L) - x0
    H = np.diag(TILT * x).astype(complex)
    for j in range(L - 1):
        H[j, j + 1] = H[j + 1, j] = -TILT_HOP
    U = expm(-1j * H)
    psi = np.zeros(L, complex)
    psi[x0] = 1
    s = [0.0]
    for _ in range(counts):
        psi = U @ psi
        s.append(float(np.abs(psi) ** 2 @ (x ** 2)))
    return s


def part_a():
    L, x0 = PATH_L, X0
    edges = brickwork(L)
    disp = np.arange(L) - x0
    side = far_side(L, edges, x0)
    out = {}
    runs = {}

    def run(name, medium, flip, flux, price, counts, rate=G, start=x0):
        fl = Flip(L, edges, medium, flip, start, flux, rate=rate, price=price)
        H, gauss_dev, cross = history(fl, counts, side=side if start == x0 else None)
        runs[name] = H
        sp_ = H @ ((np.arange(L) - start) ** 2)
        right, left = fronts(H, start)
        rec = dict(counts=counts, spread_at=rl(sp_[[c for c in SELECT if c <= counts]]),
                   rms=rl(np.sqrt(sp_)), mean_displacement_at=rl((H @ (np.arange(L) - start))[[c for c in SELECT if c <= counts]]),
                   return_probability=rl(H[:, start]), right_front=right.tolist(), left_front=left.tolist(),
                   gauss_cut_max_deviation=float("%.3e" % gauss_dev))
        if price:
            rec["dragged_price"] = rl(H @ fl.P - fl.P[start])
        return fl, H, sp_, right, left, rec

    # price off: the free band (A4)
    _, H_off, s_off, r_off, l_off, rec = run("off", UP, LOW, [0] * (L - 1), False, OFF_COUNTS)
    rec["spread_speed_110"] = r12(sqrt(s_off[110]) / 110)
    rec["front_speed"] = r12((slope(r_off) + slope(l_off)) / 2)
    out["price_off"] = rec
    # full swap control
    _, _, s_fs, r_fs, _, rec_e = run("full_even", UP, LOW, [0] * (L - 1), False, OFF_COUNTS, rate=pi / 2)
    _, _, _, _, l_fs, rec_o = run("full_odd", UP, LOW, [0] * (L - 1), False, OFF_COUNTS, rate=pi / 2, start=x0 + 1)
    out["full_swap_control"] = mark(dict(
        spread_speed_110=r12(sqrt(s_fs[110]) / 110),
        front_speed=r12((slope(r_fs) + slope(l_fs)) / 2),
        right_front_even_launch=r12(slope(r_fs)), left_front_odd_launch=r12(slope(l_fs))),
        "substrate", PROFILE, "supplied apparatus", ["full swap g = pi/2", "price omitted"])
    # price on: V and T preparations, lower among uppers
    preps = {"V": ("V", 0, ON_COUNTS), "T0": ("T", 0, ON_COUNTS), "T1": ("T", 1, ON_COUNTS),
             "T-1": ("T", -1, LONG_COUNTS)}
    per = {}
    for key, (prep, F, counts) in preps.items():
        fl, H, s, right, left, rec = run("lower_" + key, UP, LOW, path_flux(prep, F), True, counts)
        omega, period, second = dominant(s)
        rec.update(dominant_frequency=r12(omega), period=r12(period),
                   second_peak=None if second is None else dict(omega=r12(second["omega"]),
                                                                  relative_height=r12(second["relative_height"])),
                   max_rms=r12(np.sqrt(s).max()),
                   tail_beyond_25_max=float("%.3e" % (H[:, np.abs(disp) > 25].sum(1).max())),
                   tail_beyond={str(t): dict(max=float("%.3e" % H[:, np.abs(disp) > t].sum(1).max()),
                                             at_count=int(H[:, np.abs(disp) > t].sum(1).argmax()),
                                             last=float("%.3e" % H[-1, np.abs(disp) > t].sum()))
                                for t in TAILS},
                   return_probability_dominant_frequency=r12(dominant(H[:, x0])[0]))
        if prep == "T":
            sigma = (6 * F + 9) / DEN
            rec.update(tilt_per_link=r12(sigma), predicted_period=r12(2 * pi / sigma),
                       half_period=r12(pi / sigma))
        per[key] = rec
    out["price_on_lower_among_uppers"] = per
    # added after the development run (see NOTE): the V preparation over 960 counts, tails only
    _, H_vl, s_vl, _, _, _ = run("lower_V_long", UP, LOW, path_flux("V", 0), True, LONG_COUNTS)
    out["V_long_tails"] = mark(dict(
        counts=LONG_COUNTS, max_rms=r12(np.sqrt(s_vl).max()),
        tail_beyond={str(t): dict(max=float("%.3e" % H_vl[:, np.abs(disp) > t].sum(1).max()),
                                  at_count=int(H_vl[:, np.abs(disp) > t].sum(1).argmax()),
                                  last_100_mean=float("%.3e" % H_vl[-100:, np.abs(disp) > t].sum(1).mean()))
                     for t in TAILS}),
        "substrate", PROFILE, "prepared follow-up", ["path of 241 homes", "brickwork priority", "V preparation"])
    # upper among lowers (A8)
    a8 = {}
    for key, prep in (("V", "V"), ("T0", "T")):
        _, H_u, _, _, _, rec = run("upper_" + key, LOW, UP, path_flux(prep, 0, medium=LOW), True, ON_COUNTS)
        a8[key] = float("%.3e" % np.abs(H_u - runs["lower_" + key]).max())
    _, H_uoff, *_ = run("upper_off", LOW, UP, [0] * (L - 1), False, OFF_COUNTS)
    a8["price_off"] = float("%.3e" % np.abs(H_uoff - runs["off"]).max())
    out["mirror_max_occupancy_difference"] = a8
    # tilted-chain control
    s_t = tilted_chain(ON_COUNTS)
    om_t, per_t, _ = dominant(s_t)
    out["tilted_chain_control"] = mark(dict(period=r12(per_t), exact=r12(2 * pi / TILT),
                                            relative_error=r12(abs(per_t - 2 * pi / TILT) / (2 * pi / TILT))),
                                       "substrate", "no observer", "supplied apparatus",
                                       ["continuous-time tilted chain, hopping 1/4, tilt 1/12"])
    # tree
    nt, et, depth = tree(TREE_DEPTH)
    side_t = far_side(nt, et, 0)
    tree_out = {}
    for price in (True, False):
        fl = Flip(nt, et, UP, LOW, 0, [0] * len(et), price=price)
        H, dev, _ = history(fl, TREE_COUNTS, side=side_t)
        shells = np.stack([H[:, depth == d].sum(1) for d in range(TREE_DEPTH + 1)], axis=1)
        front = [int(max(d for d in range(TREE_DEPTH + 1) if shells[c, d] >= FRONT_P)) for c in range(TREE_COUNTS + 1)]
        tree_out["price_on" if price else "price_off"] = dict(
            homes=nt, layers=len(fl.layers), gauss_cut_max_deviation=float("%.3e" % dev),
            depth_profile_at={str(c): rl(shells[c]) for c in (3, 6, 9, 12, 24)},
            mean_depth=rl(shells @ np.arange(TREE_DEPTH + 1)), depth_front=front,
            return_probability=rl(H[:, 0]),
            dragged_price=rl(H @ fl.P - fl.P[0]) if price else None)
    out["tree"] = mark(tree_out, "substrate", PROFILE, "prepared follow-up",
                       ["tree of 1,534 homes", "three-colour priority", "V preparation", "price omitted in price_off"],
                       exceptions={"return_probability": "one observer (the root)"})
    # blanks (A2)
    out["blank"] = dict(
        path_price_on=r12(blank(L, edges, UP, path_flux("T", 1), True, ON_COUNTS)),
        path_price_off=r12(blank(L, edges, UP, [0] * (L - 1), False, ON_COUNTS)),
        tree_price_on=r12(blank(nt, et, UP, [0] * len(et), True, TREE_COUNTS)),
        tree_price_off=r12(blank(nt, et, UP, [0] * len(et), False, TREE_COUNTS)))
    # rings
    rings = {}
    for Lr in RINGS:
        sp_ = ring_spectrum(Lr, UP, LOW, False)
        zz = ring_spectrum(Lr, UP, LOW, False, zeeman=ZEEMAN)
        rings[str(Lr)] = dict(K_zero_relative_quasi_energy=r12(sp_["K_zero_relative_quasi_energy"]),
                              lowest_nonzero=r12(sp_["lowest_nonzero"]),
                              predicted_lowest_nonzero=r12(asin(sin(2 * pi / Lr) ** 2)),
                              max_block_vs_prediction=float("%.3e" % sp_["max_block_vs_prediction"]),
                              max_block_vs_full=float("%.3e" % sp_["max_block_vs_full"]),
                              zeeman_K_zero=r12(zz["K_zero_relative_quasi_energy"]),
                              blocks=sp_["blocks"] if Lr <= 32 else None,
                              full_eigenphases=sp_["full_eigenphases"])
    big = [r["lowest_nonzero"] for k, r in rings.items() if int(k) >= 32]
    out["rings"] = mark(dict(per_L=rings, exponent_32_64_128=r12(exponent(big, [32, 64, 128]))),
                        "substrate", "no observer", "supplied apparatus", [RING, "price omitted"],
                        note="gapless and quadratic at K = 0 is a finite implication of the declared gate on a supplied ring")
    return out, runs


# ------------------------------------------------------------------ (b) triplets in chains of strict pairs
def strict_pair():
    """The connected singlet from the registered strict write (double at a, vacancy at b, link 0)."""
    terms = electric.repair_terms(DOUBLE, VACANT_LABEL, 0)
    by_coin = {}
    for t in terms:
        by_coin.setdefault(t.collar[0], {})[(t.left, t.right, t.flux)] = complex(t.amplitude)
    coins = sorted(by_coin)
    require(len(coins) == 2 and by_coin[coins[0]] == by_coin[coins[1]], "the collar coin is unentangled")
    amp = by_coin[coins[0]]
    norm = sqrt(sum(abs(a) ** 2 for a in amp.values()))
    state = {k: v / norm for k, v in amp.items()}
    require(set(state) == {(UP, LOW, 3), (LOW, UP, 0)}, "strict pair words")
    return state


VACANT_LABEL = VAC
PAIR = {}


def chain_launch(N, j0, m):
    labels, flux = [], []
    for j in range(N):
        if j == j0 and m == 1:
            labels += [UP, UP]
        elif j == j0 and m == -1:
            labels += [LOW, LOW]
        else:
            labels += [UP, LOW]
    for j in range(N):
        flux.append(3 if labels[2 * j] != labels[2 * j + 1] else 0)
    flux += [0] * (N - 1)
    return labels, flux


def chain_state(eng, N, j0, m):
    bits = eng.bits
    amp = np.ones(len(eng.words))
    s_ul, s_lu = PAIR[(UP, LOW, 3)].real, PAIR[(LOW, UP, 0)].real
    for j in range(N):
        a, b = bits[:, 2 * j], bits[:, 2 * j + 1]
        if j == j0 and m == 1:
            f = ((a == 1) & (b == 1)).astype(float)
        elif j == j0 and m == -1:
            f = ((a == 0) & (b == 0)).astype(float)
        elif j == j0 and m == 0:
            f = np.where(a != b, np.where(a == 1, s_ul, -s_lu), 0.0)  # dressed triplet: + sign
        else:
            f = np.where(a != b, np.where(a == 1, s_ul, s_lu), 0.0)
        amp = amp * f
    return amp.astype(complex)


def distance_matrix(n, ring):
    x = np.arange(n)
    d = np.abs(x[:, None] - x[None, :])
    return np.minimum(d, n - d) if ring else d


def triplet_maps(eng_m, eng_med, N, m):
    """Index maps for (T_j' D)(w') = <s|_j' D, the medium with the singlet at j' replaced by the triplet."""
    maps = []
    bits = eng_m.bits
    w = eng_m.words
    for j in range(N):
        a, b = 2 * j, 2 * j + 1
        if m == 1:
            sel = np.flatnonzero((bits[:, a] == 1) & (bits[:, b] == 1))
            ul = eng_med.lookup[w[sel] ^ (1 << b)]
            lu = eng_med.lookup[w[sel] ^ (1 << a)]
            maps.append((sel, ul, lu, 1 / sqrt(2)))
        elif m == -1:
            sel = np.flatnonzero((bits[:, a] == 0) & (bits[:, b] == 0))
            ul = eng_med.lookup[w[sel] ^ (1 << a)]
            lu = eng_med.lookup[w[sel] ^ (1 << b)]
            maps.append((sel, ul, lu, 1 / sqrt(2)))
        else:
            sel = np.flatnonzero(bits[:, a] != bits[:, b])
            up_first = bits[sel, a] == 1
            ul = np.where(up_first, eng_med.lookup[w[sel]], eng_med.lookup[w[sel] ^ ((1 << a) | (1 << b))])
            lu = np.where(up_first, eng_med.lookup[w[sel] ^ ((1 << a) | (1 << b))], eng_med.lookup[w[sel]])
            maps.append((sel, ul, lu, 0.5))
        require(np.all(maps[-1][1] >= 0) and np.all(maps[-1][2] >= 0), "triplet map")
    return maps


def swap_expect(eng, psi):
    n = eng.n
    M = np.eye(n)
    idx = np.arange(len(eng.words))
    for x in range(n):
        for y in range(x + 1, n):
            diff = eng.bits[:, x] != eng.bits[:, y]
            pa = np.where(diff, eng.lookup[eng.words ^ ((1 << x) | (1 << y))], idx)
            M[x, y] = M[y, x] = float(np.vdot(psi, psi[pa]).real)
    return M


def chain_run(N, ring, price, bridge_rate, vector_counts=()):
    n, j0 = 2 * N, N // 2
    edges = chain_edges(N, ring)
    rates = [G] * N + [bridge_rate] * (len(edges) - N)
    engines, copies = {}, {}
    for name, m in (("medium", None), ("m+1", 1), ("m0", 0), ("m-1", -1)):
        labels, flux = chain_launch(N, j0, m)
        k = labels.count(UP)
        ext = exterior(edges, labels, flux) if price else None
        key = (k, None if ext is None else tuple(ext))
        if key not in engines:
            engines[key] = Bits(n, k, edges, LOW, UP, rates, "gauss" if price else None, ext=ext)
        eng = engines[key]
        copies[name] = dict(eng=eng, psi=chain_state(eng, N, j0, m), m=m,
                            S=eng.bits.astype(float) - 0.5)
    dist = distance_matrix(n, ring)
    rmax = int(dist.max())
    masks = [(dist == r) for r in range(rmax + 1)]
    med = copies["medium"]
    maps = {}
    if ring and not price:
        for name in ("m+1", "m0", "m-1"):
            maps[name] = triplet_maps(copies[name]["eng"], med["eng"], N, copies[name]["m"])
    T = CHAIN_COUNTS
    rec = {name: dict(ws=np.zeros((T + 1, N)), sz=np.zeros((T + 1, n)), price=np.zeros(T + 1),
                      g=np.zeros((T + 1, rmax + 1)), A=np.zeros((T + 1, N), complex)) for name in copies}
    vec = {}
    for c in range(T + 1):
        if c > 0:
            for cp in copies.values():
                cp["psi"] = cp["eng"].step(cp["psi"], c - 1)
        corr = {}
        for name, cp in copies.items():
            eng, psi, S = cp["eng"], cp["psi"], cp["S"]
            p = np.abs(psi) ** 2
            rec[name]["sz"][c] = p @ S
            corr[name] = S.T @ (S * p[:, None])
            rec[name]["price"][c] = p @ eng.price
            for j in range(N):
                rec[name]["ws"][c, j] = (1 - np.vdot(psi, psi[eng.gates[j][2]]).real) / 2
        for name in ("m+1", "m0", "m-1"):
            D = corr[name] - corr["medium"]
            np.fill_diagonal(D, 0.0)
            rec[name]["g"][c] = [D[mk].sum() for mk in masks]
            if name in maps:
                psi, Dm = copies[name]["psi"], med["psi"]
                rec[name]["A"][c] = [np.vdot((Dm[ul] - Dm[lu]) * f, psi[sel]) for sel, ul, lu, f in maps[name]]
        if c in vector_counts:
            ss = {name: (swap_expect(cp["eng"], cp["psi"]) - 0.5) / 2 for name, cp in copies.items()}
            vec[c] = {name: [float((ss[name] - ss["medium"])[mk].sum() / 2) for mk in masks]
                      for name in ("m+1", "m0", "m-1")}
    return rec, vec, dict(edges=len(edges), layers=len(dynamics._layers(tuple(edges))), j0=j0,
                          words={name: len(cp["eng"].words) for name, cp in copies.items()})


def band(A, N, periods):
    """Omega(K) = -arg sum_p A(K, p+1) A(K, p)^*, A(K, n) = sum_j e^{-iKj} A_j(n), sampled every period."""
    Ks = 2 * pi * np.arange(N) / N
    AK = A[::2][: periods + 1] @ np.exp(-1j * np.outer(np.arange(N), Ks))
    return Ks, [wrap(-np.angle(np.sum(AK[1:, i] * AK[:-1, i].conj()))) for i in range(N)], AK


def static_two_walls(N, ring, d):
    """B6: free uppers at 2*j0 and 2*j0 + d, shifted singlets between, original singlets elsewhere."""
    n, j0 = 2 * N, N // 2
    eng = Bits(n, N + 1, chain_edges(N, ring), LOW, UP, [G] * (2 * N), None)
    med = Bits(n, N, chain_edges(N, ring), LOW, UP, [G] * (2 * N), None)
    a = 2 * j0
    free = {a, (a + d) % n}
    pairs = [((a + 1 + 2 * i) % n, (a + 2 + 2 * i) % n) for i in range((d - 1) // 2)]
    used = set(free) | {h for p in pairs for h in p}
    pairs += [(2 * j, 2 * j + 1) for j in range(N) if 2 * j not in used]
    require(len(used | {h for p in pairs for h in p}) == n, "two-wall cover")
    amp = np.ones(len(eng.words))
    for h in free:
        amp = amp * (eng.bits[:, h] == 1)
    for x, y in pairs:
        amp = amp * np.where(eng.bits[:, x] != eng.bits[:, y], np.where(eng.bits[:, x] == 1, 1, -1) / sqrt(2), 0)
    psi = amp.astype(complex)
    require(abs(np.vdot(psi, psi) - 1) < 1e-12, "two-wall norm")
    D0 = chain_state(med, N, j0, None)
    S1, S0 = eng.bits - 0.5, med.bits - 0.5
    C1 = S1.T @ (S1 * (np.abs(psi) ** 2)[:, None])
    C0 = S0.T @ (S0 * (np.abs(D0) ** 2)[:, None])
    D = C1 - C0
    np.fill_diagonal(D, 0)
    dist = distance_matrix(n, ring)
    g = [float(D[dist == r].sum()) for r in range(int(dist.max()) + 1)]
    return g


def part_b():
    out = dict(runs={}, criteria_inputs={})
    variants = (("law", G), ("parked", 0.0), ("weak", G / 8))
    geoms = (("ring_price_off", True, False), ("path_price_off", False, False), ("path_price_on", False, True))
    b1, b3, b4, b4_all, b5, b7 = [], [], {}, {}, [], {}
    NMAX = max(CHAINS)
    for N in CHAINS:
        for gname, ring, price in geoms:
            for vname, rate in variants:
                vc = (0, 10, 20, 40, 60, 120) if (N == NMAX and ring and vname == "law") else ()
                rec, vec, info = chain_run(N, ring, price, rate, vector_counts=vc)
                key = "N%d_%s_%s" % (N, gname, vname)
                ws_med = rec["medium"]["ws"].mean(1)
                entry = dict(info, ws_medium=rl(ws_med))
                wfar = {}
                for name in ("m+1", "m0", "m-1"):
                    g = rec[name]["g"]
                    wfar[name] = g[:, 4:].sum(1)
                    entry[name] = dict(
                        W_far=rl(wfar[name]),
                        sum_rule_max_deviation=(float("%.3e" % np.abs(g[:, 1:].sum(1) - 1).max()) if name != "m0" else None),
                        g_at={str(c): rl(g[c]) for c in SELECT},
                        singlet_deficit_at={str(c): rl(rec["medium"]["ws"][c] - rec[name]["ws"][c]) for c in SELECT})
                    if not ring:
                        dq = 3 * (rec[name]["sz"] - rec["medium"]["sz"])  # thirds of e
                        cuts = [2 * j + 1 for j in range(N - 1)]
                        xc = 2 * info["j0"] + 0.5
                        xs = np.arange(2 * N)
                        tot = dq.sum(1)
                        entry[name]["excess_charge_total"] = rl(tot[[0, 60, 120]])
                        entry[name]["excess_charge_right_of_cuts_at"] = {
                            str(c): rl([dq[c, x + 1:].sum() for x in cuts]) for c in (0, 10, 20, 60, 120)}
                        if name != "m0":
                            w = dq / tot[:, None]
                            entry[name]["excess_charge_second_moment"] = rl((w * (xs - xc) ** 2).sum(1))
                            entry[name]["excess_charge_front"] = [
                                float(np.abs(xs[np.abs(dq[c]) >= 3e-3] - xc).max()) for c in range(CHAIN_COUNTS + 1)]
                    if price:
                        entry[name]["dragged_price"] = rl(rec[name]["price"] - rec[name]["price"][0])
                if price:
                    entry["medium_dragged_price"] = rl(rec["medium"]["price"] - rec["medium"]["price"][0])
                    entry["medium_sz_at_count_1"] = rl(rec["medium"]["sz"][1])
                # the medium's own polarization, which enters g(r) because g is not a connected correlation
                entry["medium_sz_max_abs_at"] = {str(c): r12(np.abs(rec["medium"]["sz"][c]).max())
                                                 for c in (1, 2, 3, 4, 10, 20, 60, 120)}
                # B5 sum rule and price-off symmetry
                sr = max(float(np.abs(rec[nm]["g"][:, 1:].sum(1) - 1).max()) for nm in ("m+1", "m-1"))
                sym = float(np.abs(rec["m+1"]["g"] - rec["m-1"]["g"]).max()) if not price else None
                asym = (float(np.abs(rec["m0"]["A"] - rec["m+1"]["A"]).max()) if (ring and not price) else None)
                b5.append(dict(run=key, sum_rule_max_deviation=float("%.3e" % sr),
                               g_plus_minus_max_difference=None if sym is None else float("%.3e" % sym),
                               A_m0_m1_max_difference=None if asym is None else float("%.3e" % asym)))
                # deficits for B7
                deficits = {nm: rec["medium"]["ws"] - rec[nm]["ws"] for nm in ("m+1", "m0", "m-1")}
                if N == NMAX and not ring and vname == "law":
                    pairs = [("m+1", "m0"), ("m+1", "m-1"), ("m0", "m-1")]
                    b7["price_on" if price else "price_off"] = {
                        "%s vs %s" % pr: float("%.3e" % np.abs(deficits[pr[0]] - deficits[pr[1]]).max()) for pr in pairs}
                if ring and not price:
                    for nm in ("m+1", "m0", "m-1"):
                        A = rec[nm]["A"]
                        Z = (np.abs(A) ** 2).sum(1)
                        Ks, om, AK = band(A, N, CHAIN_COUNTS // 2)
                        entry[nm].update(Z=rl(Z), relative_quasi_energy_by_K=rl(om), K=rl(Ks),
                                         abs_A_K_at={str(c): rl(np.abs(AK[c // 2])) for c in (0, 20, 60, 120)})
                    if vname == "parked":
                        A0 = rec["m+1"]["A"][::2, info["j0"]]
                        ph = [-np.angle(A0[p + 1] / A0[p]) for p in range(len(A0) - 1)]
                        dev = max(circ(x, -2 * G) for x in ph)
                        b1.append(dict(N=N, ws_max_deviation=float("%.3e" % np.abs(rec["medium"]["ws"] - 1).max()),
                                       quasi_energy_max_deviation=float("%.3e" % dev)))
                if vname == "law":
                    b3.append(dict(N=N, geometry=gname, ws_count_2=r12(ws_med[2]), ws_max_2_120=r12(ws_med[2:].max())))
                    b4_all.setdefault(str(N), {})[gname] = dict(
                        first_count_W_far_ge_035=next((int(c) for c in range(CHAIN_COUNTS + 1) if wfar["m+1"][c] >= 0.35), None),
                        W_far_at_first_count=r12(wfar["m+1"][next((c for c in range(CHAIN_COUNTS + 1) if wfar["m+1"][c] >= 0.35), 0)]),
                        W_far_max_first_2N=r12(wfar["m+1"][: 2 * N + 1].max()), W_far_max=r12(wfar["m+1"].max()))
                    if N == NMAX:
                        b4[gname] = dict(W_far_max=r12(wfar["m+1"].max()),
                                         W_far_max_first_2N=r12(wfar["m+1"][: 2 * N + 1].max()),
                                         W_far_max_m_minus=r12(wfar["m-1"].max()),
                                         first_count_W_far_ge_035=next((int(c) for c in range(CHAIN_COUNTS + 1) if wfar["m+1"][c] >= 0.35), None))
                if vname == "weak" and N == NMAX and ring:
                    out["criteria_inputs"]["B2"] = dict(
                        ws_min=r12(ws_med.min()), W_far_max=r12(wfar["m+1"].max()),
                        band=entry["m+1"]["relative_quasi_energy_by_K"],
                        centre=r12(np.mean(entry["m+1"]["relative_quasi_energy_by_K"])),
                        bandwidth=r12(max(entry["m+1"]["relative_quasi_energy_by_K"]) - min(entry["m+1"]["relative_quasi_energy_by_K"])),
                        predicted_centre=r12(-2 * G), predicted_bandwidth=r12(2 * G / 8))
                if vec:
                    entry["vector_form_at"] = {str(c): {nm: rl(v) for nm, v in vv.items()} for c, vv in vec.items()}
                    entry["vector_form_sum_at"] = {str(c): {nm: r12(sum(v[1:])) for nm, v in vv.items()} for c, vv in vec.items()}
                supplied = ["chain of %d strict pairs" % N, "seam reference 0", "bridges launched at 0",
                            "priority: pair links first, bridges second", "triplet copies with their own exterior"]
                if ring:
                    supplied.append(RING)
                if not price:
                    supplied.append("price omitted")
                if vname != "law":
                    supplied.append("parked bridges" if vname == "parked" else "weak bridges g/8")
                two_copies = "no observer (two copies compared)"
                mark(entry, "substrate", PROFILE, "supplied apparatus" if (ring or vname != "law") else "prepared follow-up",
                     supplied,
                     exceptions=dict(Z=two_copies, relative_quasi_energy_by_K=two_copies, abs_A_K_at=two_copies)
                     if (ring and not price) else None,
                     note=("with the price on, g(r) is not a connected correlation and also carries the medium's own "
                           "staggered polarization (medium_sz_max_abs_at)") if price else None)
                out["runs"][key] = entry
    out["criteria_inputs"].update(B1=b1, B3=b3, B4=b4, B4_all_N=b4_all, B5=b5, B7=b7)
    # closed form: <s_z> of the left home after one pair gate on the connected singlet with the registered price
    h2 = np.array([[1 / 12 + G, -G], [-G, G]])  # words |u,l,3> (price 9/108) and |l,u,0> (price 0)
    v2 = expm(-1j * h2) @ np.array([1.0, -1.0]) / sqrt(2)
    out["medium_polarization_closed_form"] = mark(
        dict(sz_left_home_after_one_pair_gate=r12((abs(v2[0]) ** 2 - abs(v2[1]) ** 2) / 2)),
        "substrate", "no observer", "declared code", ["connected singlet with seam reference 0"])
    six = {}
    for ring in (True, False):
        for d in (3, 5, 7):
            g = static_two_walls(NMAX, ring, d)
            six["%s_d%d" % ("ring" if ring else "path", d)] = dict(g=rl(g), W_far=r12(sum(g[4:])))
    out["criteria_inputs"]["B6"] = six
    return out


# ------------------------------------------------------------------ (c) colour flip
def colour_commutation(L, ring):
    """[G, U] on the zero- to one-flip and one- to two-flip sectors, G = sum_x |2><1|_x."""
    edges = brickwork(L, ring=ring)
    field = [(a % 5) - 2 for a, _ in edges]
    engs = [Bits(L, k, edges, COL1, COL2, [G] * len(edges), "fixed", field=field) for k in (0, 1, 2)]

    def period(eng, v):
        for c in range(len(eng.layers)):
            v = eng.step(v, c)
        return v

    def raise_(src, dst, v):
        out = np.zeros(len(dst.words), complex)
        for x in range(L):
            has = dst.bits[:, x] == 1
            out[has] += v[src.lookup[dst.words[has] ^ (1 << x)]]
        return out

    worst = 0.0
    for k in (0, 1):
        src, dst = engs[k], engs[k + 1]
        for i in range(len(src.words)):
            e = np.zeros(len(src.words), complex)
            e[i] = 1
            worst = max(worst, float(np.abs(period(dst, raise_(src, dst, e)) - raise_(src, dst, period(src, e))).max()))
    return worst


def part_c(runs_a):
    L, x0 = PATH_L, X0
    edges = brickwork(L)
    side = far_side(L, edges, x0)
    field = [(a % 5) - 2 for a, _ in edges]
    out = {}
    c1 = {}
    for fname, flux in (("links_0", [0] * (L - 1)), ("field", field)):
        fl = Flip(L, edges, COL1, COL2, x0, flux, price=True)
        H, dev, cross = history(fl, OFF_COUNTS, side=side)
        c1[fname] = dict(max_difference_to_weak_price_off=float("%.3e" % np.abs(H - runs_a["off"]).max()),
                         gauss_cut_crossing_max=float("%.3e" % np.abs(cross).max()),
                         price_constant=r12(fl.P[0]), price_spread=float("%.3e" % (fl.P.max() - fl.P.min())))
        if fname == "links_0":
            H_col = H
    one_cut = "one observer (the home at the cut)"
    out["C1"] = mark(c1, "substrate", PROFILE, "prepared follow-up",
                     ["colour-1 medium", "path of 241 homes", "brickwork priority", "links at 0 or the field (j mod 5) - 2"],
                     exceptions=dict(gauss_cut_crossing_max=one_cut, price_constant="no observer", price_spread="no observer"))
    lone = {}
    for price in (True, False):
        fl = Flip(L, edges, VAC, COL2, x0, [0] * (L - 1), price=price)
        H, dev, cross = history(fl, OFF_COUNTS, side=side)
        lone["price_on" if price else "price_off"] = dict(
            max_difference_to_colour_flip=float("%.3e" % np.abs(H - H_col).max()),
            difference_at_110=float("%.3e" % np.abs(H[110] - H_col[110]).max()),
            gauss_cut_crossing_max=r12(np.abs(cross).max()), gauss_cut_max_deviation=float("%.3e" % dev),
            rms_110=r12(sqrt(H[110] @ ((np.arange(L) - x0) ** 2))),
            dragged_price_110=r12(H[110] @ fl.P - fl.P[x0]) if price else None)
    out["lone_colour"] = mark(lone, "substrate", PROFILE, "prepared follow-up",
                              ["lone colour among vacancies", "path of 241 homes", "brickwork priority",
                               "V preparation", "price omitted in price_off"],
                              exceptions=dict(gauss_cut_crossing_max=one_cut))
    out["charge_relative_to_medium_thirds"] = mark(
        dict(colour_flip=q3(COL2) - q3(COL1), lone_colour=q3(COL2) - q3(VAC), weak_flip_lower_among_uppers=q3(LOW) - q3(UP)),
        "substrate", "no observer", "declared code",
        note="a difference of charge-table entries; the observer reading behind the colour flip's 0 is its Gauss-cut "
             "crossing in C1 (one observer, prepared follow-up)")
    rings = {}
    for Lr in RINGS:
        flux = [(a % 5) - 2 for a, _ in brickwork(Lr, ring=True)]
        sp_ = ring_spectrum(Lr, COL1, COL2, True, flux=flux)
        rings[str(Lr)] = dict(K_zero_relative_quasi_energy=r12(sp_["K_zero_relative_quasi_energy"]),
                              lowest_nonzero=r12(sp_["lowest_nonzero"]),
                              max_block_vs_prediction=float("%.3e" % sp_["max_block_vs_prediction"]),
                              max_block_vs_full=float("%.3e" % sp_["max_block_vs_full"]),
                              price_constant=r12(sum(f * f for f in flux) / DEN))
    out["rings_price_on_field"] = mark(dict(
        per_L=rings,
        exponent_32_64_128=r12(exponent([rings[str(x)]["lowest_nonzero"] for x in (32, 64, 128)], [32, 64, 128])),
        commutation_ring_16=float("%.3e" % colour_commutation(16, True))),
        "substrate", "no observer", "supplied apparatus",
        [RING, "colour-1 medium", "field (j mod 5) - 2: the price is the same constant phase for every word, "
                                  "subtracted as the medium's own phase"])
    out["commutation_path_16"] = mark(dict(max=float("%.3e" % colour_commutation(16, False))),
                                      "substrate", "no observer", "declared code",
                                      ["path of 16 homes", "colour-1 medium", "field (j mod 5) - 2"])
    return out


# ------------------------------------------------------------------ (d) J content
def part_d():
    phi = (1 + sp.sqrt(5)) / 2
    classes = [("1", 1, 0), ("-1", 1, 4), ("3", 20, sp.Rational(8, 3)), ("4", 30, 2), ("5A", 12, sp.Rational(8, 5)),
               ("5B", 12, sp.Rational(16, 5)), ("6", 20, sp.Rational(4, 3)), ("10A", 12, sp.Rational(4, 5)),
               ("10B", 12, sp.Rational(12, 5))]  # SU(2) angle omega in units of pi/2: omega = theta * pi / 2
    table = {
        "1": [1] * 9,
        "2": [2, -2, -1, 0, phi - 1, -phi, 1, phi, 1 - phi],
        "2'": [2, -2, -1, 0, -phi, phi - 1, 1, 1 - phi, phi],
        "3": [3, 3, 0, -1, 1 - phi, phi, 0, phi, 1 - phi],
        "3'": [3, 3, 0, -1, phi, 1 - phi, 0, 1 - phi, phi],
        "4'": [4, 4, 1, 0, -1, -1, 1, -1, -1],
        "4": [4, -4, 1, 0, -1, -1, -1, 1, 1],
        "5": [5, 5, -1, 1, 0, 0, -1, 0, 0],
        "6": [6, -6, 0, 0, 1, 1, 0, -1, -1]}
    table = {k: [sp.nsimplify(v) if not isinstance(v, sp.Expr) else v for v in row] for k, row in table.items()}
    sizes = [c[1] for c in classes]

    def ip(a, b):
        return sp.nsimplify(sp.simplify(sum(s * x * y for s, x, y in zip(sizes, a, b, strict=True)) / 120))

    for a in table:
        for b in table:
            require(ip(table[a], table[b]) == (1 if a == b else 0), "2I orthonormality")
    # power map g -> g^2 from the SU(2) angle (omega in units of pi/2, mod 8, folded to [0, 4])
    ang = [c[2] for c in classes]

    def square(i):
        t = (2 * ang[i]) % 8
        t = 8 - t if t > 4 else t
        return ang.index(t)

    sq = [square(i) for i in range(9)]
    chi2 = table["2"]
    for i in range(9):
        require(sp.simplify(chi2[i] - 2 * sp.cos(ang[i] * sp.pi / 4)) == 0, "class angles")

    def decompose(ch):
        dec = {}
        for k, row in table.items():
            mlt = ip(ch, row)
            require(mlt.is_integer and mlt >= 0, "integer multiplicity")
            if mlt:
                dec[k] = int(mlt)
        return dec

    def spin_j(twoj):
        # chi_j by the Clebsch-Gordan recursion chi_{j+1/2} = chi_{1/2} chi_j - chi_{j-1/2}
        prev, cur = [sp.Integer(1)] * 9, chi2
        if twoj == 0:
            return prev
        for _ in range(twoj - 1):
            prev, cur = cur, [sp.expand(a * b - c) for a, b, c in zip(chi2, cur, prev, strict=True)]
        return cur

    lowest = {}
    for twoj in range(0, 25):
        for k in decompose(spin_j(twoj)):
            lowest.setdefault(k, sp.Rational(twoj, 2))
    require(set(lowest) == set(table), "every irrep appears by j = 12")

    def tensor(a, b):
        return [sp.expand(x * y) for x, y in zip(a, b, strict=True)]

    def traceless(a):
        return [sp.expand(x * x - 1) for x in a]

    def sym2(a):
        return [sp.expand((a[i] ** 2 + a[sq[i]]) / 2) for i in range(9)]

    objects = {
        "weak flip, traceless 2 (x) 2": traceless(table["2"]),
        "weak flip, traceless 2' (x) 2'": traceless(table["2'"]),
        "triplet over the singlet, Sym2(2)": sym2(table["2"]),
        "triplet over the singlet, Sym2(2')": sym2(table["2'"]),
        "colour flip, traceless 3 (x) 3": traceless(table["3"]),
        "colour flip, traceless 3' (x) 3'": traceless(table["3'"]),
        "weak label in a colour medium, 2' (x) 3": tensor(table["2'"], table["3"]),
        "weak label in a colour medium, 2 (x) 3'": tensor(table["2"], table["3'"]),
    }
    res = {}
    for name, ch in objects.items():
        dec = decompose(ch)
        res[name] = dict(irreps=dec, lowest_j={k: str(lowest[k]) for k in dec},
                         z=str(sp.nsimplify(ch[1] / ch[0])))
    premise = {
        "premise (i): weak 2', colour 3": dict(
            weak_flip=res["weak flip, traceless 2' (x) 2'"], triplet=res["triplet over the singlet, Sym2(2')"],
            colour_flip=res["colour flip, traceless 3 (x) 3"],
            weak_label_in_colour_medium=res["weak label in a colour medium, 2' (x) 3"]),
        "premise (ii): weak 2, colour 3'": dict(
            weak_flip=res["weak flip, traceless 2 (x) 2"], triplet=res["triplet over the singlet, Sym2(2)"],
            colour_flip=res["colour flip, traceless 3' (x) 3'"],
            weak_label_in_colour_medium=res["weak label in a colour medium, 2 (x) 3'"]),
    }
    predicted = {
        "premise (i): weak 2', colour 3": dict(weak_flip={"3'": 1}, triplet={"3'": 1}, colour_flip={"3": 1, "5": 1}),
        "premise (ii): weak 2, colour 3'": dict(weak_flip={"3": 1}, triplet={"3": 1}, colour_flip={"3'": 1, "5": 1}),
    }
    ok = all(premise[p][o]["irreps"] == predicted[p][o] for p in predicted for o in predicted[p])
    ok = ok and all(premise[p][o]["z"] == "1" for p in premise for o in ("weak_flip", "triplet", "colour_flip"))
    return mark(dict(lowest_j={k: str(v) for k, v in lowest.items()}, objects=res, by_premise=premise,
                     predicted=predicted, D1=ok),
                "substrate", "no observer", "declared code",
                ["frame premise (i), the slow frame is space (weak 2', colour 3), or (ii), the fast frame is space "
                 "(weak 2, colour 3')",
                 "chart premise for the triplet: the charts of its two homes identify their frames"])


# ------------------------------------------------------------------ (e) archived media
def shot_label(key):
    for trial in range(256):
        msg = b"reciprocal-seam-electric-stock\0" + pack("<QQQQ", SEED, 0, key, trial)
        byte = sha256(msg).digest()[0]
        if byte != 255:
            return 1 + byte % 5
    raise ValueError("sampler retry limit")


def components(nodes, adj):
    comp, out = {}, []
    for v in nodes:
        if v in comp:
            continue
        cid = len(out)
        comp[v] = cid
        members, queue = [v], deque([v])
        while queue:
            x = queue.popleft()
            for y in adj.get(x, ()):
                if y not in comp:
                    comp[y] = cid
                    members.append(y)
                    queue.append(y)
        out.append(members)
    return comp, out


def ecc(v, adj, allowed):
    d = {v: 0}
    queue = deque([v])
    while queue:
        x = queue.popleft()
        for y in adj.get(x, ()):
            if y in allowed and y not in d:
                d[y] = d[x] + 1
                queue.append(y)
    return max(d.values())


def part_e(run, marks):
    windows = []
    for i, start in enumerate((0, ROWS - SIZE)):
        w = Window(run, start)
        hashes = {k: sha256(b.tobytes()).hexdigest() for k, b in w.buffers.items()}
        require(hashes == marks["windows"][i]["input_sha256"] and marks["windows"][i]["first_row"] == start,
                "window inputs")
        core = w.core == 1
        load, charge = w.r[:, 1].astype(int), w.e[:, 6].astype(int)
        joint = Counter(zip(load[core].tolist(), charge[core].tolist()))
        require(set(joint) <= {(0, 0), (1, 1), (1, 0), (1, -3), (2, -3)}, "window load and charge")
        label = np.full(SIZE, -1)
        label[core & (load == 0)] = VAC
        label[core & (load == 1) & (charge == 0)] = UP
        label[core & (load == 1) & (charge == -3)] = LOW
        label[core & (load == 2)] = DOUBLE
        colour_checks = Counter()
        for h in np.flatnonzero(core & (load == 1) & (charge == 1)).tolist():
            lab = shot_label(int(w.keys[h]))
            ok = lab in (COL1, COL2, COL3) and int(w.e[h, 5]) == 1 and int(w.r[h, 0]) == 1
            colour_checks["derived" if ok else "mismatch"] += 1
            label[h] = lab if ok else 9
        held = np.flatnonzero(core & (w.r[:, 0] == 1) & (load == 1))
        settled_equals_shot = int(sum(int(w.e[h, 5]) == int(w.e[h, 6]) for h in held.tolist()))
        adj, strict, quiet = {}, [], []
        open_slots = Counter()
        flagged = set()
        for h in np.flatnonzero(core).tolist():
            for s in range(3):
                j = int(w.g[h, s])
                if not 0 <= j < SIZE:
                    open_slots["outside window"] += 1
                    flagged.add(h)
                    continue
                if not w.core[j]:
                    open_slots["non-core neighbour"] += 1
                    flagged.add(h)
                    continue
                e = w.edge(h, s)
                if e is None:
                    open_slots["abstained"] += 1
                    continue
                j, _ = e
                if h < j:
                    dec = int(w.r[h, 4 + s]) >> 4
                    (strict if dec == 1 else quiet).append((h, j))
                adj.setdefault(h, []).append(j)

        def sub_adj(keep):
            return {h: [j for j in adj.get(h, ()) if j in keep] for h in keep}

        classes = {"upper": {UP}, "lower": {LOW}, "colour (any)": {COL1, COL2, COL3},
                   "colour 1": {COL1}, "colour 2": {COL2}, "colour 3": {COL3}}
        e1, cl_index = {}, {}
        for cname, labs in classes.items():
            keep = set(np.flatnonzero(np.isin(label, list(labs))).tolist())
            sa = sub_adj(keep)
            comp, comps = components(sorted(keep), sa)
            sizes = Counter(len(c) for c in comps)
            diam = [max(ecc(v, sa, set(c)) for v in c) for c in comps]
            edge_flag = [any(v in flagged for v in c) for c in comps]
            big = max(range(len(comps)), key=lambda t: (len(comps[t]), diam[t])) if comps else None
            e1[cname] = dict(homes=len(keep), clusters=len(comps),
                             size_histogram={str(k): v for k, v in sorted(sizes.items())},
                             largest=len(comps[big]) if comps else 0,
                             largest_flagged=bool(edge_flag[big]) if comps else False,
                             longest_shortest_path_links=max(diam) if diam else 0,
                             clusters_with_path_of_19_homes=int(sum(d >= 18 for d in diam)),
                             flagged_clusters=int(sum(edge_flag)))
            cl_index[cname] = (comp, comps, sa)
        # E2: medium available to one flip
        e2 = {}
        for fname, flabs, mname in (("lower among uppers", {LOW}, "upper"), ("upper among lowers", {UP}, "lower")):
            comp, comps, sa = cl_index[mname]
            Ms, eccs = Counter(), []
            for h in np.flatnonzero(np.isin(label, list(flabs))).tolist():
                ids = {comp[j] for j in adj.get(h, ()) if j in comp}
                M = sum(len(comps[t]) for t in ids)
                Ms[M] += 1
                if ids:
                    allowed = {h} | {v for t in ids for v in comps[t]}
                    full = {v: [u for u in adj.get(v, ()) if u in allowed] for v in allowed}
                    eccs.append(ecc(h, full, allowed))
            e2[fname] = dict(flips=sum(Ms.values()), medium_size_histogram={str(k): v for k, v in sorted(Ms.items())},
                             largest_medium=max(Ms) if Ms else 0, largest_free_run_links=max(eccs) if eccs else 0)
        Ms, eccs = Counter(), []
        for c in (COL1, COL2, COL3):
            for h in np.flatnonzero(label == c).tolist():
                best, best_e = 0, 0
                for c2 in (COL1, COL2, COL3):
                    if c2 == c:
                        continue
                    comp, comps, sa = cl_index["colour %d" % c2]
                    ids = {comp[j] for j in adj.get(h, ()) if j in comp}
                    M = sum(len(comps[t]) for t in ids)
                    if ids:
                        allowed = {h} | {v for t in ids for v in comps[t]}
                        full = {v: [u for u in adj.get(v, ()) if u in allowed] for v in allowed}
                        best_e = max(best_e, ecc(h, full, allowed))
                    best = max(best, M)
                Ms[best] += 1
                eccs.append(best_e)
        e2["colour single among one other colour"] = dict(
            flips=sum(Ms.values()), medium_size_histogram={str(k): v for k, v in sorted(Ms.items())},
            largest_medium=max(Ms) if Ms else 0, largest_free_run_links=max(eccs) if eccs else 0)
        # E3, E4: chains of strict pairs
        pair_of, bad = {}, 0
        for pid, (h, j) in enumerate(strict):
            if sorted((int(label[h]), int(label[j]))) != [UP, LOW]:
                bad += 1
            pair_of[h] = pair_of[j] = pid
        padj, multi = {}, Counter()
        for h, j in quiet:
            if h in pair_of and j in pair_of and pair_of[h] != pair_of[j]:
                a, b = pair_of[h], pair_of[j]
                padj.setdefault(a, []).append(b)
                padj.setdefault(b, []).append(a)
                multi[(min(a, b), max(a, b))] += 1
        comp, comps = components(list(range(len(strict))), padj)
        sizes = Counter(len(c) for c in comps)
        paths, longest_path = 0, 1 if comps else 0
        for c in comps:
            edges_c = sum(len(padj.get(v, ())) for v in c) // 2
            simple = all(multi[(min(a, b), max(a, b))] == 1 for v in c for a, b in [(v, u) for u in padj.get(v, ())])
            is_path = edges_c == len(c) - 1 and all(len(padj.get(v, ())) <= 2 for v in c) and simple
            if is_path and len(c) >= 2:
                paths += 1
                longest_path = max(longest_path, len(c))
        windows.append(dict(
            first_row=start, input_sha256=hashes, core_homes=int(core.sum()),
            settled_load_and_charge={"%d,%d" % k: v for k, v in sorted(joint.items())},
            colour_derivation=dict(colour_checks), held_singles=int(len(held)),
            held_singles_settled_equals_shot=settled_equals_shot,
            open_slots=dict(sorted(open_slots.items())), bridges_strict=len(strict), bridges_quiet=len(quiet),
            E1=e1, E2=e2,
            E3=dict(strict_pairs=len(strict), chain_size_histogram={str(k): v for k, v in sorted(sizes.items())},
                    largest_chain=max(sizes) if sizes else 0, path_chains=paths, longest_path_chain=longest_path),
            E4=dict(strict_pairs=len(strict), not_one_upper_one_lower=bad)))
    return windows


# ------------------------------------------------------------------ annotation
LEVELS = {
    "substrate": "1 Substrate: defects of the native screen (labels, links, repairs) and the operations that change them.",
    "effective_field": "2a Observer measurements and effective quantum fields: what named observers distinguish on their own clocks, and the effective field description that accounts for it.",
    "consensus_geometry": "2b Emergent consensus universe: the history the observers agree on and the geometry they reconstruct together.",
}
PROFILE = "several observers on one count"
RING = "ring, outside the declared tree domain"
SCOPES = {
    "one observer": "a home reading its own label or link on its own matched counts",
    PROFILE: ("every home's own label record combined at one common count: a profile, a sum over homes or a "
              "comparison of two profiles; the alignment of matched counts is supplied; neither a shared record "
              "nor a level-2b reading"),
    "several observers": ("a comparison of named homes' records; in the archive each home's settled record and the "
                          "bridge records that both ends hold"),
    "shared record": "an event the records of several homes agree on",
    "no observer": "a calculation no home reads: spectra, two-copy overlaps, closed forms, differences of table entries",
    "description": "a name in the effective description; no observer reads it",
}
PROVENANCE = {
    "archived history": "read from the release",
    "prepared follow-up": ("a prediction for a fresh copy of the registered law on a supplied preparation on the declared "
                           "tree domain; where the entry lists 'price omitted' the copy runs the supplied price-omitted "
                           "variant; predicted, not recorded"),
    "declared code": "fixed by the registered law or a finite implication of it",
    "supplied apparatus": ("a supplied control, reader test or extension outside the declared domain (rings, parked or "
                           "weak bridges); neither the law nor an observer's record"),
    "supplied premise": "a premise supplied by this note (medium, dictionary, frame, chart); neither derived nor measured",
}
RETURN_ONE = {"return_probability": "one observer (the launch home)",
              "return_probability_dominant_frequency": "one observer (the launch home)"}
MEDIUM_PREMISE = ("Medium premise (supplied, neither derived nor measured): the observers' effective vacuum is the "
                  "matter medium (uppers, lowers, one colour or a chain of strict pairs). The vacuum of the "
                  "specification is the vacancy.")
DICTIONARY = ("Dictionary premise (supplied, as in weak_currents): the weak labels upper 4 and lower 5 are the two "
              "components of a weak doublet in the observers' effective description; the colour labels 1-3 a colour triplet.")


def mark(block, level, scope, provenance, supplied=None, exceptions=None, note=None):
    block["level"] = level
    block["scope"] = scope
    block["provenance"] = provenance
    if supplied:
        block["supplied_not_an_observer_record"] = list(supplied)
    if exceptions:
        block["scope_exceptions"] = dict(exceptions)
    if note:
        block["mark_note"] = note
    return block


# level, scope and provenance of the readings each criterion uses, with a note where a part differs
RING_NOTE = "the ring entries are supplied apparatus (ring, outside the declared tree domain)"
CRITERION_MARKS = {
    "A1": ("substrate", "no observer", "supplied apparatus", None),
    "A2": ("substrate", PROFILE, "supplied apparatus", None),
    "A3": ("substrate", "no observer", "supplied apparatus", "ring, outside the declared tree domain; price omitted"),
    "A3c": ("substrate", "no observer", "supplied apparatus", "ring; supplied phase on the flip label"),
    "A4": ("substrate", PROFILE, "prepared follow-up", "price omitted (supplied variant); the full swap is supplied apparatus"),
    "A5": ("substrate", PROFILE, "prepared follow-up", "the tilted chain is supplied apparatus"),
    "A6": ("substrate", PROFILE, "prepared follow-up", "the price-off comparison runs the price-omitted variant"),
    "A7": ("substrate", "one observer", "prepared follow-up", None),
    "A8": ("substrate", PROFILE, "prepared follow-up", None),
    "B1": ("substrate", "no observer", "supplied apparatus", "ring, parked bridges"),
    "B2": ("substrate", PROFILE, "supplied apparatus", "ring, weak bridges; the band compares two copies (no observer)"),
    "B3": ("substrate", PROFILE, "prepared follow-up", RING_NOTE + "; the price-off paths run the price-omitted variant"),
    "B4": ("substrate", PROFILE, "prepared follow-up",
           RING_NOTE + "; with the price on, g(r) also carries the medium's own staggered polarization"),
    "B5": ("substrate", PROFILE, "prepared follow-up", RING_NOTE + "; A compares two copies (no observer)"),
    "B6": ("substrate", PROFILE, "supplied apparatus", "static two-wall state"),
    "B7": ("substrate", PROFILE, "prepared follow-up", "path of 10 pairs; the price-off comparison runs the price-omitted variant"),
    "C1": ("substrate", PROFILE, "prepared follow-up", "supplied field (j mod 5) - 2"),
    "C2": ("substrate", "no observer", "supplied apparatus",
           "ring with the supplied field, whose price is a constant phase; the commutation on the path is declared code"),
    "C3": ("substrate", PROFILE, "prepared follow-up",
           "the price-off comparison runs the price-omitted variant; the charge difference is declared code (no observer)"),
    "C4": ("substrate", "no observer", "supplied apparatus", "ring"),
    "D1": ("substrate", "no observer", "declared code", "under a supplied frame premise and, for the triplet, the chart premise"),
    "E": ("substrate", "several observers", "archived history", "colour labels of singles by supplied derivation"),
}


def criteria(a, b, c, d, e):
    pa = a["price_on_lower_among_uppers"]
    off = a["price_off"]
    fs = a["full_swap_control"]
    rings = a["rings"]["per_L"]
    cr = {}

    def put(key, ok, value, rule):
        level, scope, provenance, note = CRITERION_MARKS[key]
        cr[key] = mark(dict(passed=bool(ok), value=value, rule=rule), level, scope, provenance, note=note)

    put("A1", a["A1"]["passed"], a["A1"]["max_deviation"], "engine = Sector to 1e-12, all small cases, counts 1-10")
    blank_ok = all(abs(v - 1) <= TOL for k, v in a["blank"].items() if k.startswith(("path", "tree")))
    put("A2", blank_ok, a["blank"], "blank medium keeps its word with probability 1")
    a3 = all(r["max_block_vs_prediction"] <= TOL and r["max_block_vs_full"] <= TOL and abs(r["K_zero_relative_quasi_energy"]) <= TOL
             for r in rings.values())
    ex = a["rings"]["exponent_32_64_128"]
    put("A3", a3 and abs(ex - 2) <= 0.1, dict(exponent=ex), "ring eigenphases = Omega(K) to 1e-12, K=0 gap < 1e-12, exponent 2 +- 0.1")
    put("A3c", all(abs(r["zeeman_K_zero"] - 2 * ZEEMAN) <= TOL for r in rings.values()),
        [r["zeeman_K_zero"] for r in rings.values()], "K = 0 reads 2 Delta = 0.6 per period")
    sp_ok = abs(off["spread_speed_110"] / (1 - 1 / sqrt(2)) ** 0.5 - 1) <= 0.03
    fr_ok = abs(off["front_speed"] / (1 / sqrt(2)) - 1) <= 0.08
    ctrl = abs(fs["spread_speed_110"] - 1) < 5e-4 and abs(fs["front_speed"] - 1) < 5e-4
    put("A4", sp_ok and fr_ok and ctrl, dict(spread_speed=off["spread_speed_110"], front_speed=off["front_speed"],
                                            control_spread=fs["spread_speed_110"], control_front=fs["front_speed"]),
        "spread speed within 3% of 0.5412, front within 8% of 0.7071, full-swap control 1.000")
    a5 = {}
    for key in ("T0", "T1", "T-1"):
        r = pa[key]
        tilt = abs(r["period"] / r["predicted_period"] - 1) <= 0.03
        half = abs(r["period"] / r["half_period"] - 1) <= 0.03
        a5[key] = dict(period=r["period"], A_tilt=tilt, A_half=half)
    ctl = a["tilted_chain_control"]["relative_error"] <= 0.01
    put("A5", all(v["A_tilt"] for v in a5.values()) and ctl, dict(a5, control_ok=ctl),
        "period within 3% of 2 pi/|sigma_F| (A-tilt); A-half read if within 3% of pi/|sigma_F|; control within 1%")
    v = pa["V"]
    a6 = v["max_rms"] <= 6 * pi and v["tail_beyond_25_max"] < 1e-6 and max(off["rms"][110:111]) >= 50
    put("A6", a6, dict(max_rms=v["max_rms"], tail=v["tail_beyond_25_max"], off_rms_110=off["rms"][110]),
        "V: max rms <= 18.85, P(|x-x0|>25) < 1e-6; price off rms >= 50 at 110")
    gauss = max([pa[k]["gauss_cut_max_deviation"] for k in pa] + [a["tree"]["price_on"]["gauss_cut_max_deviation"]])
    put("A7", gauss <= TOL, gauss, "Gauss cut = occupancy beyond the link to 1e-12 (path and tree)")
    m8 = a["mirror_max_occupancy_difference"]
    put("A8", m8["V"] <= TOL and m8["T0"] <= TOL, m8, "upper among lowers = lower among uppers to 1e-12, V and T0")
    ci = b["criteria_inputs"]
    put("B1", all(x["ws_max_deviation"] <= TOL and x["quasi_energy_max_deviation"] <= TOL for x in ci["B1"]), ci["B1"],
        "parked bridges: w_s = 1 and -2g per period to 1e-12")
    b2 = ci["B2"]
    b2ok = (b2["ws_min"] >= 0.9 and b2["W_far_max"] <= 0.15 and abs(b2["centre"] - b2["predicted_centre"]) <= 0.05
            and abs(b2["bandwidth"] / b2["predicted_bandwidth"] - 1) <= 0.3)
    put("B2", b2ok, b2, "weak bridges: w_s >= 0.9, W_far <= 0.15, centre within 0.05 of -2g, bandwidth within 30% of 2 g_b")
    put("B3", all(x["ws_count_2"] < 0.75 and x["ws_max_2_120"] < 0.9 for x in ci["B3"]), ci["B3"],
        "law: medium w_s < 0.75 at count 2 and < 0.9 for counts 2-120")
    verdict = {}
    for gname, x in ci["B4"].items():
        verdict[gname] = ("B-whole" if x["W_far_max"] <= 0.15 else "B-walls" if x["W_far_max_first_2N"] >= 0.35
                          else "undecided")
    put("B4", True, dict(verdicts=verdict, readings=ci["B4"], all_N=ci["B4_all_N"]),
        "B-whole if W_far <= 0.15 to 120; B-walls if >= 0.35 by 2N; declared at N = 10, N = 6 and 8 reported")
    b5 = ci["B5"]
    b5ok = all(x["sum_rule_max_deviation"] <= 1e-10 for x in b5) and all(
        x["g_plus_minus_max_difference"] is None or x["g_plus_minus_max_difference"] <= 1e-10 for x in b5) and all(
        x["A_m0_m1_max_difference"] is None or x["A_m0_m1_max_difference"] <= 1e-10 for x in b5)
    put("B5", b5ok, dict(max_sum_rule=max(x["sum_rule_max_deviation"] for x in b5),
                         max_g_symmetry=max(x["g_plus_minus_max_difference"] or 0 for x in b5),
                         max_A_m0_m1=max(x["A_m0_m1_max_difference"] or 0 for x in b5)),
        "sum rule 1e-10; price off g(+1) = g(-1) and A(m0) = A(m+1) to 1e-10")
    six = ci["B6"]
    b6 = all(abs(x["g"][1] - 0.5) <= TOL and abs(x["g"][int(k[-1])] - 0.5) <= TOL for k, x in six.items()) and all(
        abs(x["W_far"] - (0.5 if int(k[-1]) >= 5 else 0.0)) <= TOL for k, x in six.items())
    put("B6", b6, six, "static two walls: g(1) = 1/2, g(d) = 1/2")
    b7 = ci["B7"]
    b7ok = max(b7["price_on"].values()) > 1e-3 and b7["price_off"]["m+1 vs m-1"] <= 1e-10
    put("B7", b7ok, b7, "price on: m-profiles differ > 1e-3; price off: m = +1, -1 agree to 1e-10")
    c1 = c["C1"]
    put("C1", all(c1[k]["max_difference_to_weak_price_off"] <= TOL for k in ("links_0", "field")), c1,
        "colour flip (price on) = weak flip (price off) to 1e-12")
    cr_ = c["rings_price_on_field"]
    comm = dict(ring_16=cr_["commutation_ring_16"], path_16=c["commutation_path_16"]["max"])
    c2 = all(r["max_block_vs_prediction"] <= TOL and r["max_block_vs_full"] <= TOL and abs(r["K_zero_relative_quasi_energy"]) <= TOL
             for r in cr_["per_L"].values()) and max(comm.values()) <= TOL
    put("C2", c2, dict(commutation=comm), "ring eigenphases = Omega(K), K=0 at 0, [G, U] = 0 to 1e-12")
    lo = c["lone_colour"]
    c3 = (lo["price_off"]["max_difference_to_colour_flip"] <= TOL and lo["price_on"]["difference_at_110"] > 1e-6
          and c["charge_relative_to_medium_thirds"]["lone_colour"] != c["charge_relative_to_medium_thirds"]["colour_flip"])
    put("C3", c3, dict(off=lo["price_off"]["max_difference_to_colour_flip"], on_110=lo["price_on"]["difference_at_110"]),
        "price off lone colour = colour flip; price on differ > 1e-6 at 110; charge differs")
    ex_c = c["rings_price_on_field"]["exponent_32_64_128"]
    put("C4", abs(ex_c - 2) <= 0.1, ex_c, "exponent 2 +- 0.1")
    put("D1", d["D1"], None, "decompositions equal the predictions, z = +1")
    one_label = ("upper", "lower", "colour 1", "colour 2", "colour 3")
    largest = max(max(w["E1"][k]["longest_shortest_path_links"] for k in one_label) for w in e)
    largest_size = max(max(w["E1"][k]["largest"] for k in one_label) for w in e)
    mixed = max(w["E1"]["colour (any)"]["longest_shortest_path_links"] for w in e)
    chains = max(w["E3"]["largest_chain"] for w in e)
    e4 = all(w["E4"]["not_one_upper_one_lower"] == 0 for w in e)
    put("E", e4, dict(one_label_longest_path_links=largest, one_label_largest_cluster=largest_size,
                      colour_any_longest_path_links=mixed, largest_chain_pairs=chains,
                      prediction_no_path_of_19_homes_one_label=largest < 18,
                      prediction_no_path_of_19_homes_colour_any=mixed < 18,
                      prediction_no_chain_above_8=chains <= 8,
                      prediction_note=("the one-label and colour (any) classes of the prediction were separated after "
                                       "the development run (NOTE, change 4); in-window sizes of flagged clusters are "
                                       "lower bounds")),
        "E4: every strict pair reads one upper and one lower; predictions reported")
    return cr


def main():
    global electric, dynamics
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--run", type=Path, default=Path(os.environ["SOURCE"]) if os.environ.get("SOURCE") else None,
                    help="the mounted level202-r13952 directory (default: $SOURCE)")
    ap.add_argument("--out", type=Path, default=HERE / "medium_waves.json")
    args = ap.parse_args()
    require(args.run is not None, "give --run or set SOURCE")
    rer = Path(os.environ.get("RER") or Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality").resolve()
    sys.path.insert(0, str(rer))
    from model.candidate_laws.reciprocal_seam import electric as el
    from model.candidate_laws.reciprocal_seam_v4 import dynamics as dy
    electric, dynamics = el, dy
    require(Path(dynamics.__file__).resolve().is_relative_to(rer) and (rer / "model").is_dir(),
            "the research modules must be imported from RER: export RER=/path/to/reverse-engineering-reality")
    require(dynamics.RATE == G and dynamics.PHASE_DENOMINATOR == DEN, "registered rate and price")
    require(tuple(electric.CHARGE_THIRDS[:6]) == (0, 1, 1, 1, 0, -3), "charge table")
    require(digest(args.run / "manifest.json") == MANIFEST, "manifest")
    marks_path = WEB / "markers.json"
    marks = json.loads(marks_path.read_bytes())
    PAIR.update(strict_pair())

    a, runs_a = part_a()
    a["A1"] = validate()
    b = part_b()
    c = part_c(runs_a)
    d = part_d()
    e = part_e(args.run, marks)

    mark(a["price_off"], "substrate", PROFILE, "prepared follow-up",
         ["lower among uppers", "path of 241 homes", "brickwork priority", "price omitted"], exceptions=RETURN_ONE)
    for k, v in a["price_on_lower_among_uppers"].items():
        mark(v, "substrate", PROFILE, "prepared follow-up",
             ["lower among uppers (charge -e relative to the medium)", "path of 241 homes", "brickwork priority",
              "%s preparation of the links" % k], exceptions=RETURN_ONE)
    a["gauss_cut"] = mark(dict(reading="the home at a link reads whether the link differs from its launch value",
                               max_deviation_from_occupancy=max(v["gauss_cut_max_deviation"] for v in a["price_on_lower_among_uppers"].values())),
                          "substrate", "one observer", "prepared follow-up")
    a["dragged_price_note"] = mark(dict(reading="<sum E^2>/108 minus its launch value, rad per count"),
                                   "substrate", PROFILE, "prepared follow-up")
    mark(a["mirror_max_occupancy_difference"], "substrate", PROFILE, "prepared follow-up",
         ["upper among lowers, links behind at F - 3", "price omitted in price_off"])
    mark(a["blank"], "substrate", PROFILE, "supplied apparatus", ["blank medium", "price omitted in the price_off entries"])
    mark(a["A1"], "substrate", "no observer", "supplied apparatus", ["small paths, trees and chains"])
    mark(b["criteria_inputs"], "substrate", PROFILE, "prepared follow-up",
         ["chains of strict pairs", "seam reference 0", "bridges launched at 0", "static two-wall state (B6)"],
         note="each run in b.runs carries its own marks; ring runs and parked or weak bridges are supplied apparatus")
    b["triplet_amplitude_scope"] = mark(dict(reading="A, Z and the relative quasi-energy compare two copies"),
                                        "substrate", "no observer", "supplied apparatus", [RING, "two copies"])
    e_block = mark(dict(windows=e, edge_note=(
        "E1 counts the clusters that touch a slot outside the window or a non-core neighbour as flagged; their "
        "in-window sizes are lower bounds. E3 flags no chain. This script follows no cluster or chain outside the "
        "window. The media next to a flip (E2) are limited to the window.")),
        "substrate", "several observers", "archived history",
        ["colour labels of singles from the shot-0 sampler (supplied derivation)"])
    names = mark(dict(
        status="description, not measured", medium_premise=MEDIUM_PREMISE, dictionary_premise=DICTIONARY,
        weak_flip="A lower among uppers carries charge -e and weak isospin component -1 relative to the medium: "
                  "W- quantum numbers under the medium premise; the upper among lowers W+.",
        triplet="Triplets replacing one strict singlet carry +e, 0, -e relative to the medium (m = +1, 0, -1): "
                "W+, Z and W- quantum numbers under the medium premise.",
        colour_flip="Colour c' in a colour-c medium is created by the off-diagonal generator |c'><c|, one of the eight "
                    "traceless generators of u(3) on the colour block: gluon quantum numbers under the medium premise."),
        "effective_field", "description", "supplied premise", ["medium premise", "dictionary premise"])
    cr = criteria(a, b, c, d, e)
    imported = {
        str(Path(m.__file__).resolve().relative_to(rer))
        for m in list(sys.modules.values())
        if getattr(m, "__file__", None) and Path(m.__file__).resolve().is_relative_to(rer)
    }
    read = {"model/candidate_laws/reciprocal_seam_v4/SPEC.md"}
    local = {
        str(Path(m.__file__).resolve().relative_to(V4.parents[1]))
        for m in list(sys.modules.values())
        if getattr(m, "__file__", None) and Path(m.__file__).resolve().is_relative_to(V4)
    }
    rer_files = {f: digest(rer / f) for f in sorted(imported | read)}
    require(all(blob_digest(rer, f) == h for f, h in rer_files.items()), "imported research files match the pinned commit")
    result = dict(
        experiment="medium_waves",
        law="reciprocal_seam_v4",
        run=args.run.name,
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=SEED,
        shot=0,
        manifest_sha256=MANIFEST,
        rer_commit=RER_COMMIT,
        rer_commit_note="every imported research file is byte-identical to its blob at this commit",
        rer_sha256=rer_files,
        collider_sha256={f: digest(V4.parents[1] / f) for f in sorted(local | {str(marks_path.relative_to(V4.parents[1]))})},
        environment=dict(numpy=np.__version__, scipy=scipy.__version__, sympy=sp.__version__, python=sys.version.split()[0]),
        what_this_tests=("Level 1 (substrate): flips and triplets of prepared matter media under the registered v4 "
                         "exchange, read on fresh copies (prepared follow-ups, predicted and not recorded), and the size "
                         "of uniform media and chains of strict pairs in two archived windows (archived history). Level "
                         "2a: only as names under the supplied medium and dictionary premises. Level 2b: not tested."),
        levels=LEVELS, scopes=SCOPES, provenance_classes=PROVENANCE,
        strict_pair=mark(dict(words="label of the left home, label of the right home, link value in thirds",
                              amplitudes={"%d,%d,%d" % k: [r12(v.real), r12(v.imag)] for k, v in PAIR.items()}),
                         "substrate", "no observer", "declared code", ["seam reference 0 (the prepared strict link read as 0)"]),
        a_charged_flip=a, b_triplets=b, c_colour_flip=c, d_j_content=d, e_archived_media=e_block,
        names_under_premises=names, criteria=cr,
        proposed_points=dict(points=0, reason=(
            "Every W-, Z- or gluon-like name rests on the supplied medium premise; no W-, Z- or gluon-like excitation "
            "of the vacancy vacuum is read here. The archived media bound the medium-wave readings to their own sizes. No rubric clause is met.")),
    )
    args.out.write_text(json.dumps(result, indent=1) + "\n")


if __name__ == "__main__":
    main()
