"""Independent check of medium_waves.json: every criterion recomputed by other constructions.

    export RER=/path/to/reverse-engineering-reality
    export SOURCE=/path/to/level202-r13952
    PYTHONPATH="$RER" OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B check_medium_waves.py --run "$SOURCE"

The constructions differ from medium_waves.py. Single flips: dense layer generators written from
the swap rule of the specification and exponentiated with scipy.linalg.expm; Schur eigenphases.
Chains: the full 2^n label space, local 4x4 gates for the price-off variant and batched 2x2
eigendecompositions for the registered price; readers on the tensor. J content: the 120 unit
quaternions of 2I generated from two generators. Archive: plain file reads of the two windows and
an own bridge rule. A1 is recomputed with the registered Sector and compared with the JSON.
"""

import argparse
from collections import Counter, deque
from hashlib import sha256
import itertools
import json
from math import acos, cos, pi, sin, sqrt
import os
from pathlib import Path
from struct import pack
import subprocess
import sys

import numpy as np
from scipy.linalg import expm, schur

HERE = Path(__file__).resolve().parent
WEBDATA = HERE.parents[3] / "docs/LSS/data/reciprocal_seam_v4"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
ROWS, SIZE, SEED = 296040529, 65536, 2026120202
WIDTHS = {"keys.u64": 8, "rows.u8": 48, "electric.i8": 8, "neighbors.u32": 12, "ports.u8": 3,
          "reverse.u8": 3, "core-mask.u8": 1}
G = pi / 4
UP, LOW, VAC, C1, C2, C3 = 4, 5, 0, 1, 2, 3
FAIL = []
NOTES = []


def agree(name, ok, detail=""):
    (NOTES if ok else FAIL).append("%s %s %s" % ("ok  " if ok else "FAIL", name, detail))


def close(a, b, tol):
    return abs(float(a) - float(b)) <= tol


def wrapang(x):
    return (x + pi) % (2 * pi) - pi


# ------------------------------------------------------------------ the rule, written from SPEC.md
def swap_rule(Q, la, lb, flux):
    """S_e |a, b, E> = |b, a, E + q(b) - q(a)>."""
    return lb, la, flux + Q[lb] - Q[la]


def layer_rule(edges):
    ready, out = {}, []
    for k, (a, b) in enumerate(edges):
        lay = max(ready.get(a, 0), ready.get(b, 0))
        while len(out) <= lay:
            out.append([])
        out[lay].append(k)
        ready[a] = ready[b] = lay + 1
    return out


def brick(L, ring=False):
    links = [(j, (j + 1) % L) for j in range(L if ring else L - 1)]
    return [e for e in links if e[0] % 2 == 0] + [e for e in links if e[0] % 2 == 1]


def ternary_tree(depth):
    edges, col, frontier, n, depth_of = {0: [], 1: [], 2: []}, {0: None}, [0], 1, [0]
    for d in range(depth):
        new = []
        for v in frontier:
            for c in range(3):
                if c != col[v]:
                    edges[c].append((v, n))
                    col[n] = c
                    depth_of.append(d + 1)
                    new.append(n)
                    n += 1
        frontier = new
    return n, edges[0] + edges[1] + edges[2], np.array(depth_of)


class Dense:
    """Single flip: dense generators per layer, exponentiated with expm."""

    def __init__(self, Q, n, edges, medium, flip, x0, flux, rate=G, price=True, zeeman=0.0, consistent=True):
        self.n, self.x0 = n, x0
        F = {x0: list(flux)}
        queue = deque([x0])
        while queue:
            x = queue.popleft()
            for k, (a, b) in enumerate(edges):
                if x not in (a, b):
                    continue
                la = flip if a == x else medium
                lb = flip if b == x else medium
                _, _, f = swap_rule(Q, la, lb, F[x][k])
                y = b if a == x else a
                row = list(F[x])
                row[k] = f
                if y not in F:
                    F[y] = row
                    queue.append(y)
                elif consistent and F[y] != row:
                    raise SystemExit("inconsistent link history")
        self.F = np.array([F[x] for x in range(n)])
        P = (self.F.astype(float) ** 2).sum(1) / 108 if price else np.zeros(n)
        self.P = P
        self.U = []
        for active in layer_rule(edges):
            H = np.diag(P + zeeman).astype(complex)
            for k in active:
                a, b = edges[k]
                H[a, a] += rate
                H[b, b] += rate
                H[a, b] -= rate
                H[b, a] -= rate
            self.U.append(expm(-1j * H))

    def occupancy(self, counts):
        psi = np.zeros(self.n, complex)
        psi[self.x0] = 1
        out = [np.abs(psi) ** 2]
        for c in range(counts):
            psi = self.U[c % len(self.U)] @ psi
            out.append(np.abs(psi) ** 2)
        return np.array(out)

    def period(self):
        M = np.eye(self.n, dtype=complex)
        for U in self.U:
            M = U @ M
        return M


def dtft_peak(series):
    s = np.asarray(series, float)
    s = s - s.mean()
    n = np.arange(len(s))
    grid = np.linspace(1e-4, pi, 40001)
    mags = np.abs(np.exp(-1j * np.outer(grid, n)) @ s)
    w0 = grid[int(np.argmax(mags))]
    lo, hi = w0 - (grid[1] - grid[0]), w0 + (grid[1] - grid[0])
    f = lambda w: -abs(np.exp(-1j * w * n) @ s)  # noqa: E731
    for _ in range(80):
        m1, m2 = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        if f(m1) < f(m2):
            hi = m2
        else:
            lo = m1
    return (lo + hi) / 2


def multiset_gap(xs, ys):
    """Largest circular distance under a greedy nearest matching of two lists of angles."""
    ys = list(ys)
    worst = 0.0
    for x in xs:
        j = min(range(len(ys)), key=lambda i: abs(wrapang(ys[i] - x)))
        worst = max(worst, abs(wrapang(ys[j] - x)))
        ys.pop(j)
    return worst


def fronts(H, x0):
    xs = np.arange(H.shape[1])
    right = [xs[h >= 1e-3].max() - x0 for h in H]
    left = [x0 - xs[h >= 1e-3].min() for h in H]
    return np.array(right, float), np.array(left, float)


def lsq_slope(y, lo=40, hi=110):
    x = np.arange(lo, hi + 1, dtype=float)
    y = np.asarray(y, float)[lo:hi + 1]
    return float(((x - x.mean()) * (y - y.mean())).sum() / ((x - x.mean()) ** 2).sum())


def check_a(Q, J, dynamics):
    a = J["a_charged_flip"]
    cr = J["criteria"]
    L, x0 = 241, 120
    E = brick(L)
    xs = np.arange(L)
    # A1: Sector against the JSON fingerprints
    worst = 0.0
    for case in a["A1"]["cases"]:
        name = case["case"]
        price = case["price"]
        if name.startswith("chain"):
            N = int(name.split()[2])
            m = None if name.endswith("medium") else (0 if name.endswith("m = 0") else int(name.split("m = ")[1]))
            j0 = N // 2
            labels, flux = [], []
            for j in range(N):
                labels += [UP, UP] if (j == j0 and m == 1) else [LOW, LOW] if (j == j0 and m == -1) else [UP, LOW]
            edges = [(2 * j, 2 * j + 1) for j in range(N)] + [(2 * j + 1, 2 * j + 2) for j in range(N - 1)]
            flux = [3 if labels[2 * j] != labels[2 * j + 1] else 0 for j in range(N)] + [0] * (N - 1)
            sec = dynamics.Sector(edges, dict(enumerate(labels)), flux)
            if not price:
                sec.electric = np.zeros(len(sec.words))
            k = labels.count(UP)
            masks = sorted(sum(1 << i for i in c) for c in itertools.combinations(range(2 * N), k))
            where = {w: i for i, w in enumerate(masks)}
            v0 = np.zeros(len(sec.words), complex)
            for i, w in enumerate(sec.words):
                amp = 1.0
                for j in range(N):
                    x, y = w[2 * j], w[2 * j + 1]
                    if j == j0 and m == 1:
                        amp *= float(x == UP and y == UP)
                    elif j == j0 and m == -1:
                        amp *= float(x == LOW and y == LOW)
                    elif j == j0 and m == 0:
                        amp *= (1 / sqrt(2)) if x != y else 0.0
                    else:
                        amp *= ((1 if x == UP else -1) / sqrt(2)) if x != y else 0.0
                v0[i] = amp
            p = np.abs(sec.evolve(10, initial=v0)) ** 2
            mine = np.zeros(len(masks))
            for i, w in enumerate(sec.words):
                mine[where[sum(1 << h for h, t in enumerate(w) if t == UP)]] = p[i]
            worst = max(worst, float(np.abs(mine - np.array(case["probability_count_10_by_bitmask"])).max()))
        else:
            if "tree" in name:
                n, edges, _ = ternary_tree(2)
                medium, flip, x, flux = UP, LOW, 0, [0] * len(edges)
            else:
                n, edges, x = 9, brick(9), 4
                if name.startswith("lower") or name.startswith("upper"):
                    medium, flip = (UP, LOW) if name.startswith("lower") else (LOW, UP)
                    prep = name.split(", ")[-1]
                    if prep == "V":
                        flux = [0] * 8
                    else:
                        F = int(prep.split("_")[1])
                        shift = 3 if medium == UP else -3
                        flux = [F + shift if e[0] < x else F for e in edges]
                elif name.startswith("colour"):
                    medium, flip = C1, C2
                    flux = [0] * 8 if name.endswith("links 0") else [(e[0] % 5) - 2 for e in edges]
                else:
                    medium, flip, flux = VAC, C2, [0] * 8
            labels = {h: medium for h in range(n)}
            labels[x] = flip
            sec = dynamics.Sector(edges, labels, flux)
            if not price:
                sec.electric = np.zeros(len(sec.words))
            p = np.abs(sec.evolve(10)) ** 2
            mine = np.zeros(n)
            for i, w in enumerate(sec.words):
                mine[w.index(flip)] = p[i]
            worst = max(worst, float(np.abs(mine - np.array(case["occupancy_count_10"])).max()))
    agree("A1 fingerprints at count 10 equal Sector", worst <= 1e-10 and cr["A1"]["passed"], "%.1e" % worst)
    # A2
    ok = all(swap_rule(Q, UP, UP, f)[2] == f for f in range(-9, 10))
    agree("A2 blank", ok and all(close(v, 1, 1e-12) for v in a["blank"].values() if isinstance(v, float))
          and cr["A2"]["passed"])
    # A3, A3c: rings with Schur eigenphases
    rings = a["rings"]["per_L"]
    lows = []
    a3 = True
    for Lr in (16, 32, 64, 128):
        d = Dense(Q, Lr, brick(Lr, True), UP, LOW, 0, [0] * Lr, price=False, consistent=False)
        U = d.period()
        T, _ = schur(U, output="complex")
        ph = np.sort([wrapang(-np.angle(z)) for z in np.diag(T)])
        pred = []
        for kk in range(Lr // 2):
            K = 2 * pi * kk / (Lr // 2)
            w = acos(cos(G) ** 2 - sin(G) ** 2 * cos(K))
            pred += [wrapang(2 * G - w), wrapang(2 * G + w)]
        dev = multiset_gap(ph, pred)
        u = np.ones(Lr) / sqrt(Lr)
        k0 = wrapang(-np.angle(u @ U @ u))
        dz = Dense(Q, Lr, brick(Lr, True), UP, LOW, 0, [0] * Lr, price=False, zeeman=0.3, consistent=False)
        kz = wrapang(-np.angle(u @ dz.period() @ u))
        low = min(abs(x) for x in ph if abs(x) > 1e-9)
        lows.append(low)
        a3 = a3 and dev <= 1e-12 and abs(k0) <= 1e-12 and close(kz, 0.6, 1e-12)
        a3 = a3 and close(rings[str(Lr)]["lowest_nonzero"], low, 1e-11) and close(rings[str(Lr)]["zeeman_K_zero"], kz, 1e-11)
    ex = -np.polyfit(np.log([32, 64, 128]), np.log(lows[1:]), 1)[0]
    agree("A3 ring eigenphases, K = 0, exponent", a3 and abs(ex - 2) <= 0.1 and close(ex, a["rings"]["exponent_32_64_128"], 1e-9)
          and cr["A3"]["passed"], "exponent %.6f" % ex)
    agree("A3c Zeeman", a3 and cr["A3c"]["passed"])
    # A4
    d = Dense(Q, L, E, UP, LOW, x0, [0] * (L - 1), price=False)
    H_off = d.occupancy(110)
    s = H_off @ (xs - x0) ** 2
    r, l = fronts(H_off, x0)
    sp_ = sqrt(s[110]) / 110
    fr = (lsq_slope(r) + lsq_slope(l)) / 2
    fe = Dense(Q, L, E, UP, LOW, x0, [0] * (L - 1), rate=pi / 2, price=False).occupancy(110)
    fo = Dense(Q, L, E, UP, LOW, x0 + 1, [0] * (L - 1), rate=pi / 2, price=False).occupancy(110)
    ctrl_s = sqrt(fe[110] @ (xs - x0) ** 2) / 110
    ctrl_f = (lsq_slope(fronts(fe, x0)[0]) + lsq_slope(fronts(fo, x0 + 1)[1])) / 2
    ok = (abs(sp_ / sqrt(1 - 1 / sqrt(2)) - 1) <= 0.03 and abs(fr * sqrt(2) - 1) <= 0.08
          and abs(ctrl_s - 1) < 5e-4 and abs(ctrl_f - 1) < 5e-4)
    agree("A4 spread and front speeds", ok == cr["A4"]["passed"] and close(sp_, a["price_off"]["spread_speed_110"], 1e-9)
          and close(fr, a["price_off"]["front_speed"], 1e-9), "spread %.6f front %.6f" % (sp_, fr))
    # A5, A6, A7, A8: price on, lower among uppers
    side = np.zeros((L, L - 1))
    for k, (u, v) in enumerate(E):
        side[:, k] = xs >= v if u >= x0 else xs <= u
    runs = {}
    for key, prep, F, counts in (("V", "V", 0, 480), ("T0", "T", 0, 480), ("T1", "T", 1, 480), ("T-1", "T", -1, 960)):
        flux = [0] * (L - 1) if prep == "V" else [F + 3 if e[0] < x0 else F for e in E]
        dd = Dense(Q, L, E, UP, LOW, x0, flux)
        H = dd.occupancy(counts)
        changed = (dd.F != dd.F[x0][None, :]).astype(float)
        runs[key] = (H, float(np.abs(H @ changed - H @ side).max()))
    a5 = {}
    for key, F in (("T0", 0), ("T1", 1), ("T-1", -1)):
        H = runs[key][0]
        w = dtft_peak(H @ (xs - x0) ** 2)
        per = 2 * pi / w
        sigma = (6 * F + 9) / 108
        a5[key] = (per, abs(per * sigma / (2 * pi) - 1) <= 0.03, abs(per * sigma / pi - 1) <= 0.03)
        agree("A5 period %s" % key, abs(per / a["price_on_lower_among_uppers"][key]["period"] - 1) <= 2e-3
              and a5[key][1] == cr["A5"]["value"][key]["A_tilt"] and a5[key][2] == cr["A5"]["value"][key]["A_half"],
              "%.4f vs %.4f" % (per, a["price_on_lower_among_uppers"][key]["period"]))
    x = np.arange(L) - x0
    Ht = np.diag(x / 12).astype(complex) - 0.25 * (np.eye(L, k=1) + np.eye(L, k=-1))
    Ut = expm(-1j * Ht)
    psi = np.zeros(L, complex)
    psi[x0] = 1
    st = [0.0]
    for _ in range(480):
        psi = Ut @ psi
        st.append(float(np.abs(psi) ** 2 @ x ** 2))
    pt = 2 * pi / dtft_peak(st)
    ok5 = all(v[1] for v in a5.values()) and abs(pt / (24 * pi) - 1) <= 0.01
    agree("A5 verdict", ok5 == cr["A5"]["passed"], "control period %.4f" % pt)
    Hv = runs["V"][0]
    rms = np.sqrt(Hv @ x ** 2)
    tail = Hv[:, np.abs(x) > 25].sum(1)
    ok6 = rms.max() <= 6 * pi and tail.max() < 1e-6 and sqrt(H_off[110] @ x ** 2) >= 50
    agree("A6 verdict", ok6 == cr["A6"]["passed"] and close(rms.max(), a["price_on_lower_among_uppers"]["V"]["max_rms"], 1e-9),
          "max rms %.4f tail %.3e" % (rms.max(), tail.max()))
    # tree Gauss cut by walking up to the root
    nt, et, depth = ternary_tree(9)
    parent_edge = {}
    for k, (u, v) in enumerate(et):
        parent_edge[v] = (u, k)
    side_t = np.zeros((nt, len(et)))
    for h in range(nt):
        y = h
        while y in parent_edge:
            u, k = parent_edge[y]
            side_t[h, k] = 1
            y = u
    dt = Dense(Q, nt, et, UP, LOW, 0, [0] * len(et))
    Ht_ = dt.occupancy(24)
    ch_t = (dt.F != dt.F[0][None, :]).astype(float)
    gt = float(np.abs(Ht_ @ ch_t - Ht_ @ side_t).max())
    g7 = max([runs[k][1] for k in runs] + [gt])
    agree("A7 Gauss cut", (g7 <= 1e-12) == cr["A7"]["passed"], "%.1e" % g7)
    front_t = [max(dd_ for dd_ in range(10) if Ht_[c][depth == dd_].sum() >= 1e-3) for c in range(25)]
    agree("tree front", front_t == a["tree"]["price_on"]["depth_front"])
    m8 = 0.0
    for key, prep in (("V", "V"), ("T0", "T")):
        flux = [0] * (L - 1) if prep == "V" else [-3 if e[0] < x0 else 0 for e in E]
        Hu = Dense(Q, L, E, LOW, UP, x0, flux).occupancy(480)
        m8 = max(m8, float(np.abs(Hu - runs[key][0]).max()))
    agree("A8 mirror", (m8 <= 1e-12) == cr["A8"]["passed"], "%.1e" % m8)
    return H_off


# ------------------------------------------------------------------ chains in the full label space
def homebits(n):
    flat = np.arange(1 << n, dtype=np.int64)
    return ((flat[:, None] >> (n - 1 - np.arange(n))) & 1).astype(np.int8)


SWAP4 = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)


def gate(psi, a, b, G4):
    t = np.moveaxis(psi, (a, b), (0, 1))
    shp = t.shape
    t = (G4 @ t.reshape(4, -1)).reshape(shp)
    return np.moveaxis(t, (0, 1), (a, b))


def pair_vec(kind):
    v = np.zeros(4, complex)  # index 2 * x_a + x_b, 1 = upper
    if kind == "s":
        v[2], v[1] = 1 / sqrt(2), -1 / sqrt(2)
    elif kind == "t0":
        v[2] = v[1] = 1 / sqrt(2)
    elif kind == "uu":
        v[3] = 1
    else:
        v[0] = 1
    return v


def launch_tensor(N, m):
    j0 = N // 2
    kind = {None: "s", 1: "uu", 0: "t0", -1: "ll"}
    psi = np.ones(1, complex)
    for j in range(N):
        psi = np.kron(psi, pair_vec(kind[m] if j == j0 else "s"))
    return psi.reshape((2,) * (2 * N))


class PricedPath:
    """Registered price on a path in the full space: batched 2x2 eigendecompositions per link."""

    def __init__(self, N, m, hb, rate_b=G):
        n = 2 * N
        j0 = N // 2
        labels = []
        for j in range(N):
            labels += [UP, UP] if (j == j0 and m == 1) else [LOW, LOW] if (j == j0 and m == -1) else [UP, LOW]
        Q = {UP: 0, LOW: -3}
        launch_E = []
        for i in range(n - 1):
            launch_E.append((3 if labels[i] != labels[i + 1] else 0) if i % 2 == 0 else 0)
        ext = [Q[labels[i]] - (launch_E[i] if i < n - 1 else 0) + (launch_E[i - 1] if i > 0 else 0) for i in range(n)]
        q = np.where(hb == 1, 0, -3).astype(np.int16)
        cum = np.cumsum(q - np.array(ext, np.int16)[None, :], axis=1, dtype=np.int16)[:, : n - 1]
        e2 = cum.astype(float) ** 2 / 108
        del q, cum
        self.edges = [(2 * j, 2 * j + 1) for j in range(N)] + [(2 * j + 1, 2 * j + 2) for j in range(N - 1)]
        self.layers = layer_rule(self.edges)
        flat = np.arange(1 << n, dtype=np.int64)
        self.ops = {}
        for k, (a, b) in enumerate(self.edges):
            g = G if k < N else rate_b
            mask = (1 << (n - 1 - a)) | (1 << (n - 1 - b))
            w = flat[(hb[:, a] == 1) & (hb[:, b] == 0)]
            w2 = w ^ mask
            same = flat[hb[:, a] == hb[:, b]]
            Hb = np.zeros((len(w), 2, 2))
            Hb[:, 0, 0] = e2[w, a] + g
            Hb[:, 1, 1] = e2[w2, a] + g
            Hb[:, 0, 1] = Hb[:, 1, 0] = -g
            lam, V = np.linalg.eigh(Hb)
            Ub = np.einsum("mij,mj,mkj->mik", V, np.exp(-1j * lam), V)
            self.ops[k] = (w, w2, Ub, same, np.exp(-1j * e2[same, a]))
        self.idle = []
        for active in self.layers:
            rest = [k for k in range(len(self.edges)) if k not in active]
            self.idle.append(np.exp(-1j * e2[:, [self.edges[k][0] for k in rest]].sum(1)))

    def step(self, psi, c):
        lay = c % len(self.layers)
        out = psi.copy()
        for k in self.layers[lay]:
            w, w2, Ub, same, ph = self.ops[k]
            x, y = out[w], out[w2]
            out[w] = Ub[:, 0, 0] * x + Ub[:, 0, 1] * y
            out[w2] = Ub[:, 1, 0] * x + Ub[:, 1, 1] * y
            out[same] *= ph
        return out * self.idle[lay]


def chain_full(N, ring, price, rate_b, names, want_A=False, hb=None):
    """Evolve the copies in the full 2^n space; one copy at a time unless A needs the medium in lockstep."""
    n = 2 * N
    edges = [(2 * j, 2 * j + 1) for j in range(N)] + [(2 * j + 1, (2 * j + 2) % n) for j in range(N if ring else N - 1)]
    lay = layer_rule(edges)
    gates = [expm(-1j * (G if k < N else rate_b) * (np.eye(4) - SWAP4)) for k in range(len(edges))]
    flat_pop = np.bitwise_count(np.arange(1 << n, dtype=np.int64))
    x = np.arange(n)
    dist = np.abs(x[:, None] - x[None, :])
    if ring:
        dist = np.minimum(dist, n - dist)
    M = {"medium": None, "m+1": 1, "m0": 0, "m-1": -1}

    def advance(psi, c, eng):
        if eng is not None:
            return eng.step(psi.ravel(), c).reshape((2,) * n)
        for k in lay[c % len(lay)]:
            psi = gate(psi, edges[k][0], edges[k][1], gates[k])
        return psi

    def read(psi, sel, S):
        p = np.abs(psi.ravel()[sel]) ** 2
        return (S.T @ (S * p[:, None]),
                [(1 - np.vdot(psi, np.swapaxes(psi, 2 * j, 2 * j + 1)).real) / 2 for j in range(N)], p @ S)

    out = {}
    for name in names:
        sel = np.flatnonzero(flat_pop == N + (M[name] or 0))
        out[name] = dict(sel=sel, S=hb[sel].astype(float) - 0.5, ws=[], C=[], A=[], sz=[])
    if want_A:
        require_off = not price
        assert require_off
        s = pair_vec("s")
        Tops = {nm: np.outer(pair_vec({"m+1": "uu", "m0": "t0", "m-1": "ll"}[nm]), s.conj()) for nm in names if nm != "medium"}
        states = {nm: launch_tensor(N, M[nm]) for nm in names}
        for c in range(121):
            if c > 0:
                for nm in names:
                    states[nm] = advance(states[nm], c - 1, None)
            for nm in names:
                C, ws, sz = read(states[nm], out[nm]["sel"], out[nm]["S"])
                out[nm]["C"].append(C)
                out[nm]["ws"].append(ws)
                out[nm]["sz"].append(sz)
                if nm != "medium":
                    D = states["medium"]
                    out[nm]["A"].append([np.vdot(gate(D, 2 * j, 2 * j + 1, Tops[nm]), states[nm]) for j in range(N)])
    else:
        for nm in names:
            eng = PricedPath(N, M[nm], hb, rate_b) if price else None
            psi = launch_tensor(N, M[nm])
            for c in range(121):
                if c > 0:
                    psi = advance(psi, c - 1, eng)
                C, ws, sz = read(psi, out[nm]["sel"], out[nm]["S"])
                out[nm]["C"].append(C)
                out[nm]["ws"].append(ws)
                out[nm]["sz"].append(sz)
            del eng
    for nm in names:
        for key in ("ws", "C", "A", "sz"):
            out[nm][key] = np.array(out[nm][key])
    gfun = {}
    for nm in names:
        if nm == "medium":
            continue
        Dd = out[nm]["C"] - out["medium"]["C"]
        for c in range(121):
            np.fill_diagonal(Dd[c], 0)
        gfun[nm] = np.array([[Dd[c][dist == r].sum() for r in range(int(dist.max()) + 1)] for c in range(121)])
    return out, gfun


def check_polarization(o, run, label):
    """<s_z> of the medium copy: 0 with the price off; with the price on it matches the JSON at counts 1-4."""
    sz = o["medium"]["sz"]
    for c in (1, 2, 3, 4):
        agree("medium <s_z> %s count %d" % (label, c),
              close(float(np.abs(sz[c]).max()), run["medium_sz_max_abs_at"][str(c)], 1e-10), "%.5f" % np.abs(sz[c]).max())


def check_b(J):
    b = J["b_triplets"]
    cr = J["criteria"]
    runs = b["runs"]
    # one pair gate on the connected singlet with the registered price, from the 4-word pair space
    G4 = expm(-1j * (G * (np.eye(4) - SWAP4)))
    v = pair_vec("s")
    e2 = np.array([0.0, 0.0, 9 / 108, 0.0])  # index 2 x_a + x_b: |u,l> carries link 3 (price 9/108), |l,u> link 0
    lam, V = np.linalg.eigh(np.diag(e2) + G * (np.eye(4) - SWAP4))
    w = V @ (np.exp(-1j * lam) * (V.conj().T @ v))
    sz_left = 0.5 * (abs(w[2]) ** 2 + abs(w[3]) ** 2) - 0.5 * (abs(w[0]) ** 2 + abs(w[1]) ** 2)
    agree("medium polarization closed form", close(sz_left, b["medium_polarization_closed_form"]["sz_left_home_after_one_pair_gate"], 1e-10)
          and close(abs(sz_left), runs["N10_path_price_on_law"]["medium_sz_max_abs_at"]["1"], 1e-10)
          and np.allclose(G4 @ v, np.exp(-2j * G) * v), "%.5f" % sz_left)
    hb = {N: homebits(2 * N) for N in (6, 8, 10)}
    # B3 on all N, every geometry, medium copy
    b3 = True
    for N in (6, 8, 10):
        for gname, ring, price in (("ring_price_off", True, False), ("path_price_off", False, False), ("path_price_on", False, True)):
            if N == 10:
                continue  # N = 10 medium copies are read below with the triplet copies
            o, g = chain_full(N, ring, price, G, ["medium", "m+1"], hb=hb[N])
            ws = o["medium"]["ws"].mean(1)
            b3 = b3 and ws[2] < 0.75 and ws[2:].max() < 0.9
            mine = runs["N%d_%s_law" % (N, gname)]["ws_medium"]
            agree("B3 w_s N=%d %s" % (N, gname), float(np.abs(ws - np.array(mine)).max()) <= 1e-10)
            wfar = g["m+1"][:, 4:].sum(1)
            first = next((c for c in range(121) if wfar[c] >= 0.35), None)
            rec4 = J["criteria"]["B4"]["value"]["all_N"][str(N)][gname]
            agree("B4 N=%d %s" % (N, gname), first == rec4["first_count_W_far_ge_035"]
                  and close(wfar.max(), rec4["W_far_max"], 1e-9) and close(wfar[: 2 * N + 1].max(), rec4["W_far_max_first_2N"], 1e-9),
                  "first count %s, max %.4f" % (first, wfar.max()))
            check_polarization(o, runs["N%d_%s_law" % (N, gname)], "N=%d %s" % (N, gname))
    # N = 10 law: ring price off (all copies, A), path price off, path price on
    res = {}
    for gname, ring, price, names in (("ring_price_off", True, False, ["medium", "m+1", "m0", "m-1"]),
                                      ("path_price_off", False, False, ["medium", "m+1", "m-1"]),
                                      ("path_price_on", False, True, ["medium", "m+1", "m0", "m-1"])):
        o, g = chain_full(10, ring, price, G, names, want_A=ring, hb=hb[10])
        res[gname] = (o, g)
        ws = o["medium"]["ws"].mean(1)
        b3 = b3 and ws[2] < 0.75 and ws[2:].max() < 0.9
        mine = runs["N10_%s_law" % gname]
        agree("B3 w_s N=10 %s" % gname, float(np.abs(ws - np.array(mine["ws_medium"])).max()) <= 1e-10)
        wfar = g["m+1"][:, 4:].sum(1)
        agree("B4 W_far N=10 %s" % gname, float(np.abs(wfar - np.array(mine["m+1"]["W_far"])).max()) <= 1e-10,
              "max %.4f, max by 20 %.4f" % (wfar.max(), wfar[:21].max()))
        verdict = "B-whole" if wfar.max() <= 0.15 else "B-walls" if wfar[:21].max() >= 0.35 else "undecided"
        agree("B4 verdict %s" % gname, verdict == cr["B4"]["value"]["verdicts"][gname], verdict)
        first = next((c for c in range(121) if wfar[c] >= 0.35), None)
        agree("B4 N=10 %s first count" % gname, first == cr["B4"]["value"]["all_N"]["10"][gname]["first_count_W_far_ge_035"],
              "first count %s" % first)
        check_polarization(o, mine, "N=10 %s" % gname)
        sr = max(float(np.abs(g[nm][:, 1:].sum(1) - 1).max()) for nm in ("m+1", "m-1"))
        agree("B5 sum rule %s" % gname, sr <= 1e-10, "%.1e" % sr)
        if not price:
            agree("B5 g(+1) = g(-1) %s" % gname, float(np.abs(g["m+1"] - g["m-1"]).max()) <= 1e-10)
        if ring:
            da = float(np.abs(o["m0"]["A"] - o["m+1"]["A"]).max())
            agree("B5 A(m0) = A(m+1)", da <= 1e-10, "%.1e" % da)
            Z = (np.abs(o["m+1"]["A"]) ** 2).sum(1)
            agree("Z(n) ring law N=10", float(np.abs(Z - np.array(mine["m+1"]["Z"])).max()) <= 1e-10)
    agree("B3 verdict", b3 == cr["B3"]["passed"])
    # B7
    on = res["path_price_on"][0]
    d = {nm: on["medium"]["ws"] - on[nm]["ws"] for nm in ("m+1", "m0", "m-1")}
    on_max = max(float(np.abs(d[p] - d[q]).max()) for p, q in (("m+1", "m0"), ("m+1", "m-1"), ("m0", "m-1")))
    off = res["path_price_off"][0]
    off_d = float(np.abs((off["medium"]["ws"] - off["m+1"]["ws"]) - (off["medium"]["ws"] - off["m-1"]["ws"])).max())
    agree("B7", ((on_max > 1e-3) and off_d <= 1e-10) == cr["B7"]["passed"], "on %.3e off %.1e" % (on_max, off_d))
    # B2 weak bridges on the ring, N = 10
    o, g = chain_full(10, True, False, G / 8, ["medium", "m+1"], want_A=True, hb=hb[10])
    ws_min = float(o["medium"]["ws"].mean(1).min())
    wf = float(g["m+1"][:, 4:].sum(1).max())
    A = o["m+1"]["A"][::2]
    Ks = 2 * pi * np.arange(10) / 10
    AK = A @ np.exp(-1j * np.outer(np.arange(10), Ks))
    om = [wrapang(-np.angle(np.sum(AK[1:, i] * AK[:-1, i].conj()))) for i in range(10)]
    centre, width = float(np.mean(om)), max(om) - min(om)
    ok2 = ws_min >= 0.9 and wf <= 0.15 and abs(centre + 2 * G) <= 0.05 and abs(width / (2 * G / 8) - 1) <= 0.3
    agree("B2", ok2 == cr["B2"]["passed"] and close(centre, cr["B2"]["value"]["centre"], 1e-9)
          and close(width, cr["B2"]["value"]["bandwidth"], 1e-9),
          "ws_min %.4f W_far %.4f centre %.5f width %.5f" % (ws_min, wf, centre, width))
    # B1: parked bridges, closed form and N = 6 numerics
    o, g = chain_full(6, True, False, 0.0, ["medium", "m+1"], want_A=True, hb=hb[6])
    A0 = o["m+1"]["A"][::2, 3]
    dev = max(abs(wrapang(-np.angle(A0[p + 1] / A0[p]) + 2 * G)) for p in range(60))
    ok1 = float(np.abs(o["medium"]["ws"] - 1).max()) <= 1e-12 and dev <= 1e-12
    agree("B1", ok1 and cr["B1"]["passed"], "N=6 numerics %.1e" % dev)
    # B6 static two walls, full space
    six = cr["B6"]["value"]
    ok6 = True
    for ring in (True, False):
        for dsep in (3, 5, 7):
            n, j0 = 20, 5
            hbb = hb[10]
            a0 = 2 * j0
            free = [a0, a0 + dsep]
            prs = [(a0 + 1 + 2 * i, a0 + 2 + 2 * i) for i in range((dsep - 1) // 2)]
            used = set(free) | {h for p in prs for h in p}
            prs += [(2 * j, 2 * j + 1) for j in range(10) if 2 * j not in used and 2 * j + 1 not in used]
            amp = np.ones(1 << n)
            for h in free:
                amp *= hbb[:, h] == 1
            for u, v in prs:
                amp *= np.where(hbb[:, u] != hbb[:, v], np.where(hbb[:, u] == 1, 1, -1) / sqrt(2), 0)
            med = np.ones(1 << n)
            for j in range(10):
                med *= np.where(hbb[:, 2 * j] != hbb[:, 2 * j + 1], np.where(hbb[:, 2 * j] == 1, 1, -1) / sqrt(2), 0)
            sz = hbb.astype(float) - 0.5
            Dm = sz.T @ (sz * (amp ** 2)[:, None]) - sz.T @ (sz * (med ** 2)[:, None])
            np.fill_diagonal(Dm, 0)
            xx = np.arange(n)
            dd = np.abs(xx[:, None] - xx[None, :])
            if ring:
                dd = np.minimum(dd, n - dd)
            gg = [Dm[dd == r].sum() for r in range(int(dd.max()) + 1)]
            key = "%s_d%d" % ("ring" if ring else "path", dsep)
            ok6 = ok6 and np.allclose(gg, six[key]["g"], atol=1e-12, rtol=0)
            ok6 = ok6 and close(gg[1], 0.5, 1e-12) and close(gg[dsep], 0.5, 1e-12)
    agree("B6", ok6 == cr["B6"]["passed"] and ok6)


# ------------------------------------------------------------------ (c) colour flip
def check_c(Q, J, H_off):
    c = J["c_colour_flip"]
    cr = J["criteria"]
    L, x0 = 241, 120
    E = brick(L)
    field = [(e[0] % 5) - 2 for e in E]
    worst = 0.0
    for flux in ([0] * (L - 1), field):
        H = Dense(Q, L, E, C1, C2, x0, flux).occupancy(110)
        worst = max(worst, float(np.abs(H - H_off).max()))
    agree("C1", (worst <= 1e-12) == cr["C1"]["passed"], "%.1e" % worst)
    Hc = Dense(Q, L, E, C1, C2, x0, [0] * (L - 1)).occupancy(110)
    Hl_off = Dense(Q, L, E, VAC, C2, x0, [0] * (L - 1), price=False).occupancy(110)
    Hl_on = Dense(Q, L, E, VAC, C2, x0, [0] * (L - 1)).occupancy(110)
    d_off = float(np.abs(Hl_off - Hc).max())
    d_on = float(np.abs(Hl_on[110] - Hc[110]).max())
    ok3 = d_off <= 1e-12 and d_on > 1e-6 and (Q[C2] - Q[VAC]) != (Q[C2] - Q[C1])
    agree("C3", ok3 == cr["C3"]["passed"], "off %.1e on %.3e" % (d_off, d_on))
    lows, ok2 = [], True
    for Lr in (16, 32, 64, 128):
        Er = brick(Lr, True)
        f = [(e[0] % 5) - 2 for e in Er]
        d = Dense(Q, Lr, Er, C1, C2, 0, f)
        P0 = float(d.P[0])
        U = d.period() * np.exp(2j * P0)  # relative to the medium's own phase per period
        T, _ = schur(U, output="complex")
        ph = np.sort([wrapang(-np.angle(z)) for z in np.diag(T)])
        pred = []
        for kk in range(Lr // 2):
            K = 2 * pi * kk / (Lr // 2)
            w = acos(cos(G) ** 2 - sin(G) ** 2 * cos(K))
            pred += [wrapang(2 * G - w), wrapang(2 * G + w)]
        dev = multiset_gap(ph, pred)
        u = np.ones(Lr) / sqrt(Lr)
        ok2 = ok2 and dev <= 1e-12 and abs(wrapang(-np.angle(u @ U @ u))) <= 1e-12
        lows.append(min(abs(x) for x in ph if abs(x) > 1e-9))
    # commutation in the full 2^16 space of colours 1 and 2
    comm = 0.0
    for ring in (True, False):
        n = 16
        Er = brick(n, ring)
        P0 = sum(((e[0] % 5) - 2) ** 2 for e in Er) / 108
        G4 = expm(-1j * G * (np.eye(4) - SWAP4))
        lay = layer_rule(Er)

        def U(v):
            for li in range(len(lay)):
                for k in lay[li]:
                    v = gate(v, Er[k][0], Er[k][1], G4)
                v = v * np.exp(-1j * P0)
            return v

        def Gop(v):
            out = np.zeros_like(v)
            for h in range(n):
                t = np.moveaxis(v, h, 0)
                o = np.zeros_like(t)
                o[1] = t[0]
                out = out + np.moveaxis(o, 0, h)
            return out

        tests = [np.zeros((2,) * n, complex)]
        tests[0][(0,) * n] = 1
        for h in range(n):
            t = np.zeros((2,) * n, complex)
            idx = [0] * n
            idx[h] = 1
            t[tuple(idx)] = 1
            tests.append(t)
        for t in tests:
            comm = max(comm, float(np.abs(U(Gop(t)) - Gop(U(t))).max()))
    ok2 = ok2 and comm <= 1e-12
    agree("C2", ok2 == cr["C2"]["passed"], "commutation %.1e" % comm)
    ex = -np.polyfit(np.log([32, 64, 128]), np.log(lows[1:]), 1)[0]
    agree("C4", (abs(ex - 2) <= 0.1) == cr["C4"]["passed"] and close(ex, c["rings_price_on_field"]["exponent_32_64_128"], 1e-9),
          "%.6f" % ex)


# ------------------------------------------------------------------ (d) J content from explicit quaternions
def check_d(J):
    phi = (1 + sqrt(5)) / 2
    gens = [np.array([0.5, 0.5, 0.5, 0.5]), np.array([0.5 * phi, 0.5, 0.5 / phi, 0.0])]

    def mul(p, q):
        a1, b1, c1, d1 = p
        a2, b2, c2, d2 = q
        return np.array([a1 * a2 - b1 * b2 - c1 * c2 - d1 * d2, a1 * b2 + b1 * a2 + c1 * d2 - d1 * c2,
                         a1 * c2 - b1 * d2 + c1 * a2 + d1 * b2, a1 * d2 + b1 * c2 - c1 * b2 + d1 * a2])

    group = [np.array([1.0, 0, 0, 0])]
    queue = deque(group)
    while queue:
        g = queue.popleft()
        for h in gens:
            x = mul(g, h)
            if not any(np.abs(x - y).max() < 1e-9 for y in group):
                group.append(x)
                queue.append(x)
    agree("2I has 120 elements", len(group) == 120)
    # the Galois conjugate embedding: sqrt5 -> -sqrt5 on every coordinate
    def conj(v):
        out = []
        for t in v:
            # write t = r + s sqrt5 with r, s in Q/4 (coordinates are in Z[phi]/2)
            s5 = None
            for num in range(-8, 9):
                r = t - num * sqrt(5) / 4
                if abs(r * 4 - round(r * 4)) < 1e-9:
                    s5 = num
                    break
            out.append(t - 2 * s5 * sqrt(5) / 4)
        return np.array(out)

    chi = {"2": np.array([2 * g[0] for g in group])}
    chi["2'"] = np.array([2 * conj(g)[0] for g in group])
    for k in ("2", "2'"):
        pass
    one = np.ones(120)
    chi["1"] = one
    chi["3"] = chi["2"] ** 2 - 1
    chi["3'"] = chi["2'"] ** 2 - 1
    chi["4'"] = chi["2"] * chi["2'"]
    chi["4"] = chi["2"] ** 3 - 2 * chi["2"]
    chi["5"] = chi["2"] ** 4 - 3 * chi["2"] ** 2 + 1
    chi["6"] = chi["2"] * chi["3'"]
    for a in chi:
        for b in chi:
            ip = float(chi[a] @ chi[b]) / 120
            if abs(ip - (1.0 if a == b else 0.0)) > 1e-9:
                agree("2I orthonormality %s %s" % (a, b), False)
    sq = [mul(g, g) for g in group]

    def chi_of(name, elems):
        if name == "2":
            return np.array([2 * e[0] for e in elems])
        return np.array([2 * conj(e)[0] for e in elems])

    def dec(ch):
        return {k: int(round(float(ch @ v) / 120)) for k, v in chi.items() if int(round(float(ch @ v) / 120))}

    d = J["d_j_content"]["by_premise"]
    weak = {"premise (i): weak 2', colour 3": ("2'", "3"), "premise (ii): weak 2, colour 3'": ("2", "3'")}
    ok = True
    for prem, (w, c) in weak.items():
        flip = dec(chi[w] ** 2 - 1)
        trip = dec((chi[w] ** 2 + chi_of(w, sq)) / 2)
        col = dec(chi[c] ** 2 - 1)
        mix = dec(chi[w] * chi[c])
        ok = ok and flip == d[prem]["weak_flip"]["irreps"] and trip == d[prem]["triplet"]["irreps"]
        ok = ok and col == d[prem]["colour_flip"]["irreps"] and mix == d[prem]["weak_label_in_colour_medium"]["irreps"]
    # lowest j by subduction with chi_j(theta) = sin((2j+1) theta) / sin(theta), g = cos(theta) + ...
    lowest = {}
    for twoj in range(25):
        chj = []
        for g in group:
            th = acos(max(-1.0, min(1.0, g[0])))
            chj.append((twoj + 1) * (1 if g[0] > 0 else (-1) ** twoj) if abs(sin(th)) < 1e-12 else sin((twoj + 1) * th) / sin(th))
        for k, v in dec(np.array(chj)).items():
            lowest.setdefault(k, twoj / 2)
    from fractions import Fraction
    ok = ok and all(Fraction(J["d_j_content"]["lowest_j"][k]) == Fraction(v).limit_denominator(2) for k, v in lowest.items())
    agree("D1", ok and J["criteria"]["D1"]["passed"])


# ------------------------------------------------------------------ (e) archive windows, own reads
def shot_label(key):
    for trial in range(256):
        byte = sha256(b"reciprocal-seam-electric-stock\0" + pack("<QQQQ", SEED, 0, key, trial)).digest()[0]
        if byte != 255:
            return 1 + byte % 5
    raise ValueError


def check_e(J, run):
    marks = json.loads((WEBDATA / "markers.json").read_bytes())
    for wi, start in enumerate((0, ROWS - SIZE)):
        buf = {}
        for name, w in WIDTHS.items():
            with open(run / "material" / name, "rb") as f:
                f.seek(start * w)
                buf[name] = f.read(SIZE * w)
        hashes = {k: sha256(v).hexdigest() for k, v in buf.items()}
        agree("window %d hashes" % wi, hashes == marks["windows"][wi]["input_sha256"])
        keys = np.frombuffer(buf["keys.u64"], "<u8")
        r = np.frombuffer(buf["rows.u8"], "u1").reshape(SIZE, 48)
        e = np.frombuffer(buf["electric.i8"], "i1").reshape(SIZE, 8)
        g = np.frombuffer(buf["neighbors.u32"], "<u4").reshape(SIZE, 3).astype(np.int64) - start
        v = np.frombuffer(buf["reverse.u8"], "u1").reshape(SIZE, 3)
        core = np.frombuffer(buf["core-mask.u8"], "u1") == 1
        lab = np.full(SIZE, -1)
        lab[core & (r[:, 1] == 0)] = VAC
        lab[core & (r[:, 1] == 1) & (e[:, 6] == 0)] = UP
        lab[core & (r[:, 1] == 1) & (e[:, 6] == -3)] = LOW
        lab[core & (r[:, 1] == 2)] = 6
        for h in np.flatnonzero(core & (r[:, 1] == 1) & (e[:, 6] == 1)):
            lab[h] = shot_label(int(keys[h]))
        adj = {}
        strict, quiet = [], []
        for h in np.flatnonzero(core):
            for s in range(3):
                j = int(g[h, s])
                if not (0 <= j < SIZE and core[j]):
                    continue
                dec = int(r[h, 4 + s]) >> 4
                if dec == 3:
                    continue
                if g[j, v[h, s]] != h:
                    agree("reciprocity", False)
                adj.setdefault(int(h), []).append(j)
                if h < j:
                    (strict if dec == 1 else quiet).append((int(h), j))
        W = J["e_archived_media"]["windows"][wi]
        agree("window %d bridges" % wi, (len(strict), len(quiet)) == (W["bridges_strict"], W["bridges_quiet"]))
        # union-find clusters
        for cname, labs in (("upper", {UP}), ("lower", {LOW}), ("colour (any)", {1, 2, 3}), ("colour 1", {1}),
                            ("colour 2", {2}), ("colour 3", {3})):
            members = [int(h) for h in np.flatnonzero(np.isin(lab, list(labs)))]
            parent = {h: h for h in members}

            def find(x):
                while parent[x] != x:
                    parent[x] = parent[parent[x]]
                    x = parent[x]
                return x

            for h in members:
                for j in adj.get(h, ()):
                    if j in parent:
                        parent[find(h)] = find(j)
            groups = Counter(find(h) for h in members)
            sizes = Counter(groups.values())
            diam = 0
            byroot = {}
            for h in members:
                byroot.setdefault(find(h), []).append(h)
            for root, ms in byroot.items():
                mset = set(ms)
                for s0 in ms:
                    dist = {s0: 0}
                    dq = deque([s0])
                    while dq:
                        x = dq.popleft()
                        for y in adj.get(x, ()):
                            if y in mset and y not in dist:
                                dist[y] = dist[x] + 1
                                dq.append(y)
                    diam = max(diam, max(dist.values()))
            mine = W["E1"][cname]
            agree("E1 %s window %d" % (cname, wi),
                  {str(k): x for k, x in sorted(sizes.items())} == mine["size_histogram"]
                  and diam == mine["longest_shortest_path_links"], "largest %d diam %d" % (max(sizes) if sizes else 0, diam))
        bad = sum(1 for h, j in strict if sorted((lab[h], lab[j])) != [UP, LOW])
        agree("E4 window %d" % wi, bad == W["E4"]["not_one_upper_one_lower"] == 0)
        pid = {}
        for t, (h, j) in enumerate(strict):
            pid[h] = pid[j] = t
        nb = {}
        for h, j in quiet:
            if h in pid and j in pid and pid[h] != pid[j]:
                nb.setdefault(pid[h], set()).add(pid[j])
                nb.setdefault(pid[j], set()).add(pid[h])
        seen, largest = set(), 0
        for t in range(len(strict)):
            if t in seen:
                continue
            comp, dq = {t}, deque([t])
            while dq:
                x = dq.popleft()
                for y in nb.get(x, ()):
                    if y not in comp:
                        comp.add(y)
                        dq.append(y)
            seen |= comp
            largest = max(largest, len(comp))
        agree("E3 window %d" % wi, largest == W["E3"]["largest_chain"], "largest chain %d" % largest)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--run", type=Path, default=Path(os.environ["SOURCE"]) if os.environ.get("SOURCE") else None)
    ap.add_argument("--json", type=Path, default=HERE / "medium_waves.json")
    args = ap.parse_args()
    rer = Path(os.environ.get("RER") or Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality").resolve()
    sys.path.insert(0, str(rer))
    from model.candidate_laws.reciprocal_seam import electric
    from model.candidate_laws.reciprocal_seam_v4 import dynamics
    if not Path(dynamics.__file__).resolve().is_relative_to(rer):
        raise SystemExit("the research modules must be imported from RER: export RER=/path/to/reverse-engineering-reality")
    Q = tuple(electric.CHARGE_THIRDS[:6])
    J = json.loads(args.json.read_bytes())
    h = sha256()
    with open(args.run / "manifest.json", "rb") as f:
        h.update(f.read())
    agree("manifest", h.hexdigest() == MANIFEST == J["manifest_sha256"])
    for f, d in J["rer_sha256"].items():
        with open(rer / f, "rb") as fh:
            agree("RER file %s" % f, sha256(fh.read()).hexdigest() == d)
        blob = subprocess.check_output(["git", "-C", str(rer), "cat-file", "blob", "%s:%s" % (J["rer_commit"], f)])
        agree("RER file %s at the recorded commit" % f, sha256(blob).hexdigest() == d)
    H_off = check_a(Q, J, dynamics)
    check_c(Q, J, H_off)
    check_d(J)
    check_e(J, args.run)
    check_b(J)
    for line in NOTES + FAIL:
        print(line)
    print("%d checks, %d failed" % (len(NOTES) + len(FAIL), len(FAIL)))
    if FAIL:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
