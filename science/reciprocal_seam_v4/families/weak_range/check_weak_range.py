"""Independent check of weak_range.json.

This script does not import weak_range.py, the registered Sector or the Collider readers. It types the law from
the RER note reciprocal_seam_v4/SPEC.md (labels, charges, the swap S_e|a,b,E> = |b,a,E+q(b)-q(a)>,
H = sum E^2/108 + g sum (I - S_e), g = pi/4, the layer rule), enumerates words by its own breadth-first search,
builds each layer's unitary from a Hermitian eigendecomposition, takes the probe pair's quasi-energies from a
rotated Cayley transform and the spectra compared in K4 and K5 from a general eigenvalue routine, propagates
directly instead of summing over eigenvectors, fits by closed-form least squares, and enumerates the archived
paths of window 0 itself.

    export RER=/path/to/reverse-engineering-reality
    export SOURCE=/path/to/level202-r13952   # the observation folder of run 20261213-v4-r13952-01
    PYTHONPATH=$RER OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B check_weak_range.py --json weak_range.json

RER defaults to the folder reverse-engineering-reality beside the Collider checkout; --rer and --source override
the environment.
"""

import argparse
from hashlib import sha256
import itertools
import json
import math
from math import pi
import os
from pathlib import Path
from struct import pack
import subprocess

import numpy as np

HERE = Path(__file__).resolve().parent
COLLIDER = HERE.parents[3]
WEB = COLLIDER / "docs/LSS/data/reciprocal_seam_v4"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
SEED = 2026120202
SIZE = 65536
WIDTHS = {"keys.u64": 8, "rows.u8": 48, "electric.i8": 8, "neighbors.u32": 12, "ports.u8": 3, "reverse.u8": 3,
          "core-mask.u8": 1}

G = pi / 4
Q = {0: 0, 1: 1, 2: 1, 3: 1, 4: 0, 5: -3}
VAC, COL, UP, LOW = 0, 1, 4, 5
MEDIA = ("vacancy", "upper", "lower", "colour", "singlet")
ORDERS = ("brickwork", "sequential")
FILL = {"vacancy": VAC, "upper": UP, "lower": LOW, "colour": COL}
KS = list(range(-64, 257))
TS = {0: "0", 24: "3pi/8", 56: "7pi/8", 88: "11pi/8", 152: "19pi/8"}
GAPS = (24, 88, 152)
KAPPA_MAX = math.log(1 + math.sqrt(2))
CLUSTER = 1e-12

FAILS = []
NOTES = []


def check(ok, name, detail=""):
    if not ok:
        FAILS.append(f"{name}: {detail}")


def close(a, b, atol, rtol=0.0):
    if a is None or b is None:
        return a is None and b is None
    return abs(a - b) <= atol + rtol * abs(b)


def digest(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 23):
            h.update(chunk)
    return h.hexdigest()


def fold(x):
    return (np.asarray(x, float) + pi) % (2 * pi) - pi


def bits(s, i):
    c = s[i]
    return None if c == "-" else c == "1"


# ---------------------------------------------------------------- the law, typed from the RER note SPEC.md
class Line:
    """Homes 0..r on a path; links k = (k, k+1); priority is a list of link indices."""

    def __init__(self, word0, readings0, priority, price_on=True):
        r = len(word0) - 1
        self.r = r
        seen = {tuple(word0): (0,) * r}
        queue = [tuple(word0)]
        for w in queue:  # breadth-first over the swap of every link
            d = seen[w]
            for k in range(r):
                a, b = w[k], w[k + 1]
                nw = w[:k] + (b, a) + w[k + 2:]
                nd = d[:k] + (d[k] + Q[b] - Q[a],) + d[k + 1:]
                if nw in seen:
                    if seen[nw] != nd:
                        raise SystemExit("two readings for one word")
                else:
                    seen[nw] = nd
                    queue.append(nw)
        self.words = queue
        self.index = {w: i for i, w in enumerate(queue)}
        self.delta = np.array([seen[w] for w in queue], float).reshape(len(queue), r)
        n = len(queue)
        self.swap = np.array([[self.index[w[:k] + (w[k + 1], w[k]) + w[k + 2:]] for w in queue] for k in range(r)],
                             int).reshape(r, n)
        level = {}
        for pos, k in enumerate(priority):  # each contact after every earlier contact sharing a home
            earlier = [level[j] for j in priority[:pos] if abs(j - k) == 1]
            level[k] = 1 + max(earlier) if earlier else 0
        self.layers = [[k for k in priority if level[k] == x] for x in range(max(level.values()) + 1)]
        self.T = len(self.layers)
        self.price_on = price_on
        self.set(readings0)

    def set(self, readings0, shift=None):
        self.E = self.delta + np.array(readings0, float)
        self.price = (self.E**2).sum(axis=1) / 108
        if shift is None:
            shift = float(np.round((self.price.min() + self.price.max()) / 2)) if self.price_on else 0.0
        # A common phase per count, removed before exponentiating to keep the layer exponentials well conditioned at
        # large readings. It leaves every probability and every difference of quasi-energies unchanged; quasi-energies
        # are measured from T times (price - shift).
        self.shift = shift
        diag = self.price - shift if self.price_on else np.zeros(len(self.words))
        n = len(self.words)
        ar = np.arange(n)
        self.ops = []
        for layer in self.layers:
            H = np.diag(diag).astype(complex)
            for k in layer:
                H[ar, ar] += G
                H[ar, self.swap[k]] -= G
            lam, V = np.linalg.eigh(H)
            self.ops.append((V * np.exp(-1j * lam)) @ V.conj().T)
        U = np.eye(n, dtype=complex)
        for op in self.ops:
            U = op @ U
        self.U = U
        self._spec = None

    def spectrum(self):
        """Quasi-energies eps (U v = e^{-i eps} v) and orthonormal eigenvectors, by a rotated Cayley transform."""
        if self._spec is None:
            n = len(self.U)
            ang = np.sort(np.angle(np.linalg.eigvals(self.U)))
            gaps = np.diff(np.concatenate([ang, [ang[0] + 2 * pi]]))
            j = int(np.argmax(gaps))
            theta = pi - (ang[j] + gaps[j] / 2)
            Up = np.exp(1j * theta) * self.U
            K = 1j * np.linalg.solve(np.eye(n) + Up, np.eye(n) - Up)
            K = (K + K.conj().T) / 2
            lam, V = np.linalg.eigh(K)
            eps = fold(theta - 2 * np.arctan(lam))
            if np.max(abs(self.U @ V - V * np.exp(-1j * eps))) > 1e-9:
                raise SystemExit("Cayley spectrum")
            self._spec = (eps, V)
        return self._spec


def edges(r, order):
    links = list(range(r))
    if order == "brickwork":
        return [k for k in links if k % 2 == 0] + [k for k in links if k % 2 == 1]
    return links[::-1]


def offsets(r, medium, delta):
    x = np.zeros(r)
    s = -1.0 if medium == "lower" else 1.0
    x[0] += 18 * s * delta
    x[r - 1] -= 18 * s * delta
    return x


def prepare(r, medium, delta, a=UP, b=LOW, mirror=False):
    """(amplitude, word, readings) components of the launch state."""
    base = 1.5 + offsets(r, medium, delta)
    out = []
    if medium == "singlet":
        pairs = list(range(1, r, 2))
        for choice in itertools.product((0, 1), repeat=len(pairs)):
            w, E, amp = [a] + [0] * (r - 1) + [b], base.copy(), 1.0
            for h, c in zip(pairs, choice):
                w[h], w[h + 1] = (UP, LOW) if c == 0 else (LOW, UP)
                E[h] = 1.5 if c == 0 else -1.5
                amp *= (1 if c == 0 else -1) / math.sqrt(2)
            out.append((amp, tuple(w), E))
    else:
        out.append((1.0, (a,) + (FILL[medium],) * (r - 1) + (b,), base))
    if mirror:
        out = [(amp, w[::-1], -E[::-1]) for amp, w, E in out]
    return out


def state(line, comps, shift=0):
    v = np.zeros(len(line.words), complex)
    for amp, w, E in comps:
        i = line.index[w]
        if np.max(abs(line.E[i] - (E + shift))) > 1e-9:
            raise SystemExit("readings disagree with Gauss")
        v[i] += amp
    return v


def swapped(comps):
    return [(amp, (w[-1],) + w[1:-1] + (w[0],), E) for amp, w, E in comps], Q[comps[0][1][-1]] - Q[comps[0][1][0]]


def pair(line, psi, tgt):
    """Top two eigenvalue clusters by launch plus target weight; basis independent inside a degenerate cluster."""
    eps, V = line.spectrum()
    wi, wf = abs(V.conj().T @ psi) ** 2, abs(V.conj().T @ tgt) ** 2
    order = np.argsort(eps, kind="stable")
    groups, cur = [], [order[0]]
    for a, b in zip(order[:-1], order[1:]):
        if eps[b] - eps[a] <= CLUSTER:
            cur.append(b)
        else:
            groups.append(cur)
            cur = [b]
    groups.append(cur)
    if len(groups) > 1 and eps[groups[0][0]] + 2 * pi - eps[groups[-1][-1]] <= CLUSTER:
        groups[0] = groups[-1] + groups[0]
        groups.pop()
    launch = float(np.real(np.vdot(psi, (line.price if line.price_on else 0 * line.price) * psi)))
    W = [(float(wi[g].sum() + wf[g].sum()), n) for n, g in enumerate(groups)]
    first = groups[sorted(W, key=lambda t: (-t[0], t[1]))[0][1]]
    if len(first) >= 2 and wi[first].sum() >= 0.9 and wf[first].sum() >= 0.9:
        # the exchange runs inside one degenerate cluster: its splitting is below the cluster tolerance
        spread = float(np.max(abs(fold(eps[first][:, None] - eps[first][None, :]))))
        return dict(resolved=True, J=spread / (2 * line.T),
                    eps_rel=float(fold(eps[first[0]] - line.T * (launch - line.shift))), degenerate=True)
    if len(groups) < 2:
        return dict(resolved=False, J=0.0, eps_rel=None, degenerate=len(order) > 1)
    top = sorted(W, key=lambda t: (-t[0], t[1]))[:2]
    g1, g2 = groups[top[0][1]], groups[top[1][1]]
    e1, e2 = float(eps[g1[0]]), float(eps[g2[0]])
    di = float(fold(e1 - e2))
    mean = float(fold(e2 + di / 2))
    return dict(resolved=bool(wi[g1].sum() + wi[g2].sum() >= 0.9 and wf[g1].sum() + wf[g2].sum() >= 0.9),
                J=abs(di) / (2 * line.T), eps_rel=float(fold(mean - line.T * (launch - line.shift))),
                degenerate=any(len(g) > 1 for g in groups))


def angles(U):
    """Quasi-energies modulo 2 pi from a general eigenvalue solver, for spectrum comparisons."""
    return np.sort((-np.angle(np.linalg.eigvals(U))) % (2 * pi))


def kappa(eps_rel, delta):
    c = math.cos(eps_rel - 2 * delta - 2 * G)
    return 0.5 * math.acosh(1 - 2 * c) if c < 0 else 0.0


def lsq(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    xm, ym = x.mean(), y.mean()
    slope = float(((x - xm) * (y - ym)).sum() / ((x - xm) ** 2).sum())
    res = y - (ym + slope * (x - xm))
    return slope, res


def forms(rs, J):
    y = np.log(J)
    se, re = lsq(rs, y)
    sp, rp = lsq(np.log(rs), y)
    return dict(rate=-se, rms_e=float(np.sqrt((re**2).mean())), max_rel=float(np.max(abs(np.exp(re) - 1))),
                power=-sp, rms_p=float(np.sqrt((rp**2).mean())))


def run(line, psi, counts, readers):
    """Direct propagation at every period up to counts; readers are vectors (projections) or index arrays."""
    M = counts // line.T + 1
    B = 256
    block = np.empty((len(psi), B), complex)
    v = psi.copy()
    for j in range(B):
        block[:, j] = v
        v = line.U @ v
    UB = np.linalg.matrix_power(line.U, B)
    out = [[] for _ in readers]
    done = 0
    while done < M:
        take = min(B, M - done)
        X = block[:, :take]
        for o, rd in zip(out, readers):
            if isinstance(rd, np.ndarray) and rd.dtype == complex:
                o.append(abs(rd.conj() @ X) ** 2)
            else:
                o.append((abs(X[rd]) ** 2).sum(axis=0) if len(rd) else np.zeros(take))
        done += take
        block = UB @ block
    return [np.concatenate(o) for o in out]


def peak(x, T):
    M = len(x)
    L = 1 << int(math.ceil(math.log2(16 * M)))
    s = abs(np.fft.rfft(x - x.mean(), L))
    f = 2 * pi * np.arange(len(s)) / L
    ok = np.flatnonzero(f >= 2 * pi / M)
    return f[ok[np.argmax(s[ok])]] / T, 2 * pi / (M * T)


def window(J):
    if not J or J <= 0:
        return 4096, None
    need = 10 * pi / J
    return int(min(1 << 20, max(4096, math.ceil(need)))), need


# ---------------------------------------------------------------- checks
def check_contact():
    """The engine against the isolated contact of the RER note SPEC.md: P = (g sin(n w)/w)^2, w^2 = g^2 + d^2."""
    worst = 0.0
    for (a, b), E in itertools.product([(UP, LOW), (LOW, UP), (COL, LOW), (UP, VAC), (COL, VAC)], [0, 1.5, -2, 3.25]):
        line = Line((a, b), [E], [0])
        psi = state(line, [(1.0, (a, b), np.array([E]))])
        d = ((E + Q[b] - Q[a]) ** 2 - E**2) / 216
        w = math.sqrt(G * G + d * d)
        other = line.index.get((b, a))
        for n in range(1, 20):
            psi = line.ops[0] @ psi
            p = abs(psi[other]) ** 2 if (b, a) != (a, b) else 0.0
            worst = max(worst, abs(p - (G * math.sin(n * w) / w) ** 2))
    check(worst < 1e-12, "isolated contact against SPEC", worst)
    return worst


def check_scan(data):
    scan = data["spectral_scan"]["blocks"]
    mine, rev_worst, notes = {}, 0.0, []
    for medium in MEDIA:
        for order in ORDERS:
            key = f"{medium}/{order}"
            for r in ((3, 5, 7) if medium == "singlet" else range(1, 9)):
                ref = scan[key][f"r={r}"]
                launch0 = prepare(r, medium, 0.0)
                line = Line(launch0[0][1], launch0[0][2], edges(r, order))
                mirror0 = prepare(r, medium, 0.0, mirror=True)
                mline = Line(mirror0[0][1], mirror0[0][2], edges(r, order))
                check(ref["words"] == len(line.words) and ref["period_counts"] == line.T, f"{key} r={r} size")
                J, res, er = [], [], []
                for i, k in enumerate(KS):
                    d = k * pi / 64
                    comps = prepare(r, medium, d)
                    line.set(comps[0][2])
                    tc, dq = swapped(comps)
                    p = pair(line, state(line, comps), state(line, tc, dq))
                    J.append(p["J"])
                    res.append(p["resolved"])
                    er.append(p["eps_rel"])
                    mc = prepare(r, medium, d, mirror=True)
                    mline.set(mc[0][2], shift=line.shift)
                    e1, e2 = angles(line.U), angles(mline.U)
                    dd = abs(fold(e1[:, None] - e2[None, :]))
                    rev_worst = max(rev_worst, float(dd.min(axis=0).max()), float(dd.min(axis=1).max()))
                    same_flag = bits(ref["pair_resolved"], i) == p["resolved"]
                    if not same_flag:
                        notes.append(f"{key} r={r} k={k}: resolved {ref['pair_resolved'][i]} vs {int(p['resolved'])}"
                                     f" (degenerate={p['degenerate']})")
                    elif p["resolved"]:
                        check(close(ref["J_eff_per_count"][i], p["J"], 1e-11, 1e-7), f"{key} r={r} k={k} J",
                              (ref["J_eff_per_count"][i], p["J"]))
                        check(close(ref["pair_mean_quasi_energy_from_launch_price"][i], p["eps_rel"], 1e-7),
                              f"{key} r={r} k={k} eps", (ref["pair_mean_quasi_energy_from_launch_price"][i], p["eps_rel"]))
                mine[(medium, order, r)] = dict(J=J, res=res, eps=er)
    for n in notes:
        FAILS.append("resolved flag differs: " + n)
    k5 = data["controls"]["K5_reversal"]
    check(rev_worst <= 1e-12 and k5["passed"], "K5 reversal", rev_worst)
    return mine, rev_worst


def check_falloff(data, mine):
    """Recompute W1, W3, W4 and W5 flags; return whether W3 prefers the exponential somewhere on the vacancy."""
    fall = data["fall_off"]["by_preparation"]
    w3_count = {}
    for medium in MEDIA:
        for order in ORDERS:
            key = f"{medium}/{order}"
            ref = fall[key]
            rs = [r for r in range(2, 9) if (medium, order, r) in mine]
            W1, W3, W5, W4 = [], [], [], []
            for i, k in enumerate(KS):
                d = k * pi / 64
                Js = [mine[(medium, order, r)]["J"][i] for r in rs]
                ok = all(mine[(medium, order, r)]["res"][i] for r in rs)
                W1.append(ok and all(j >= 1e-9 for j in Js))
                f = forms(rs, Js) if ok and all(j > 0 for j in Js) else None
                pref = None if f is None else f["rms_e"] < f["rms_p"]
                W3.append(pref)
                lam = 1 / f["rate"] if f and pref and f["rate"] > 0 else None
                W5.append(None if not pref else bool(lam is not None and lam >= 1 / KAPPA_MAX - 1e-9))
                if f is not None:
                    check(close(ref["exponential_rate_per_link"][i], f["rate"], 1e-6, 1e-5), f"{key} k={k} rate",
                          (ref["exponential_rate_per_link"][i], f["rate"]))
                    check(close(ref["power_law_rms_ln"][i], f["rms_p"], 1e-5, 1e-4), f"{key} k={k} power rms")
                if order == "brickwork" and medium in ("upper", "lower"):
                    if all(mine[(medium, order, r)]["res"][i] and mine[(medium, order, r)]["J"][i] > 0
                           for r in range(4, 9)):
                        se = -lsq([4, 6, 8], np.log([mine[(medium, order, r)]["J"][i] for r in (4, 6, 8)]))[0]
                        so = -lsq([5, 7], np.log([mine[(medium, order, r)]["J"][i] for r in (5, 7)]))[0]
                        k8 = kappa(mine[(medium, order, 8)]["eps"][i], d)
                        W4.append(bool(k8 > 0 and abs(se - k8) <= 0.1 * k8 and abs(so - k8) <= 0.1 * k8))
                        check(close(ref["W4"]["predicted_rate_at_r8_pair"][i], k8, 1e-6, 1e-5), f"{key} k={k} kappa")
                    else:
                        W4.append(None)
            for name, mine_flags, ref_flags in (("W1", W1, ref["W1_zero_form_excluded"]),
                                                ("W3", W3, ref["W3_exponential_preferred"]),
                                                ("W5", W5, ref["W5_range_bound_holds"])):
                got = "".join("-" if v is None else ("1" if v else "0") for v in mine_flags)
                check(got == ref_flags, f"{key} {name} flags", sum(a != b for a, b in zip(got, ref_flags)))
            if W4:
                got = "".join("-" if v is None else ("1" if v else "0") for v in W4)
                check(got == ref["W4"]["within_10_percent"], f"{key} W4 flags",
                      sum(a != b for a, b in zip(got, ref["W4"]["within_10_percent"])))
                check(ref["summary"]["W4_within_10_percent"] == sum(1 for v in W4 if v), f"{key} W4 count")
            w3_count[key] = sum(1 for v in W3 if v)
            check(ref["summary"]["W3_exponential_preferred"] == w3_count[key], f"{key} W3 count")
            check(ref["summary"]["W5_holds"] == sum(1 for v in W5 if v), f"{key} W5 count")
    w3_vac = w3_count["vacancy/brickwork"] > 0
    check(w3_vac == data["proposed_points"]["W_charged"]["vacancy_medium"]["W3_exponential_somewhere"],
          "vacancy W3 somewhere")
    return w3_vac


def check_series(data, mine):
    ts = data["time_series"]["by_medium"]
    w2 = {}
    for medium in MEDIA:
        for k, tname in TS.items():
            d = k * pi / 64
            i = KS.index(k)
            for r in ((3, 5, 7) if medium == "singlet" else range(1, 9)):
                ref = ts[medium][f"Delta={tname}/r={r}"]
                comps = prepare(r, medium, d)
                line = Line(comps[0][1], comps[0][2], edges(r, "brickwork"))
                psi = state(line, comps)
                tc, dq = swapped(comps)
                tgt = state(line, tc, dq)
                p = pair(line, psi, tgt)
                up = mine[("upper", "brickwork", r)]
                J = p["J"] if p["resolved"] and p["J"] > 0 else (up["J"][i] if up["res"][i] and up["J"][i] > 0 else None)
                counts, need = window(J)
                counts += (-counts) % line.T
                check(counts == ref["window_counts"], f"{medium} {tname} r={r} window", (counts, ref["window_counts"]))
                a_idx = np.array([n for n, w in enumerate(line.words) if w[0] == comps[0][1][-1]], int)
                readers = [tgt, psi, a_idx]
                if medium == "vacancy":  # the lower on homes 1 .. r - 1, a reading added after the audit
                    readers.append(np.array([n for n, w in enumerate(line.words) if LOW in w[1:r]], int))
                outs = run(line, psi, ref["window_counts"], readers)
                restored, launch, holds = outs[:3]
                if medium == "vacancy":
                    got = ref["P_lower_interior"]
                    check(close(got["mean"], float(outs[3].mean()), 1e-9) and close(got["max"], float(outs[3].max()), 1e-9),
                          f"vacancy {tname} r={r} lower on interior homes", (got, float(outs[3].mean())))
                displaced, medium_off = holds - restored, 1 - launch - restored
                for name, val in (("max_P_restored", restored.max()), ("mean_P_displaced", displaced.mean()),
                                  ("mean_P_medium", medium_off.mean()), ("max_P_A", holds.max()),
                                  ("mean_P_A", holds.mean()), ("mean_P_restored", restored.mean())):
                    check(close(ref[name], float(val), 1e-9), f"{medium} {tname} r={r} {name}", (ref[name], float(val)))
                ok = bool(p["resolved"] and restored.max() >= 0.9 and displaced.mean() <= 0.05
                          and medium_off.mean() <= 0.05)
                check(ok == ref["W2"], f"{medium} {tname} r={r} W2", (ok, ref["W2"]))
                if ref["fourier"] is not None and len(restored) >= 8:
                    om, resol = peak(restored, line.T)
                    if not close(ref["fourier"]["omega_per_count"], om, resol):
                        NOTES.append(f"Fourier peak {medium} {tname} r={r}: {ref['fourier']['omega_per_count']} vs {om}")
                if k in GAPS and r >= 2:
                    w2.setdefault(f"{medium}/Delta={tname}", []).append(ok)
    for key, vals in w2.items():
        check(all(vals) == data["criteria"]["W2"][key]["holds"], f"W2 {key}")
    return {key: all(v) for key, v in w2.items()}


def check_price_off(data):
    ref = data["controls"]["K4_price_off"]["readings"]
    worst, unresolved, displaced, mediumoff = 0.0, {}, {}, {}
    for medium in MEDIA:
        unresolved[medium] = displaced[medium] = mediumoff[medium] = True
        for r in ((3, 5, 7) if medium == "singlet" else range(1, 9)):
            first = None
            for k in GAPS + (0,):
                comps = prepare(r, medium, k * pi / 64)
                line = Line(comps[0][1], comps[0][2], edges(r, "brickwork"), price_on=False)
                e = angles(line.U)
                if first is None:
                    first = e
                    psi = state(line, comps)
                    tc, dq = swapped(comps)
                    tgt = state(line, tc, dq)
                    p = pair(line, psi, tgt)
                    a_idx = np.array([n for n, w in enumerate(line.words) if w[0] == comps[0][1][-1]], int)
                    restored, launch, holds = run(line, psi, 16384, [tgt, psi, a_idx])
                else:
                    worst = max(worst, float(np.max(abs(fold(e - first)))))
            x = ref[medium][f"r={r}"]
            if p["resolved"] != x["pair"]["resolved"]:
                FAILS.append(f"K4 {medium} r={r}: resolved {x['pair']['resolved']} vs {p['resolved']} "
                             f"(degenerate={p['degenerate']})")
            d_mean, m_mean = float((holds - restored).mean()), float((1 - launch - restored).mean())
            check(close(x["max_P_restored"], float(restored.max()), 1e-9), f"K4 {medium} r={r} P_restored")
            check(close(x["mean_P_displaced"], d_mean, 1e-9), f"K4 {medium} r={r} P_disp")
            check(close(x["mean_P_medium"], m_mean, 1e-9), f"K4 {medium} r={r} P_med")
            if r >= 3:
                unresolved[medium] &= not p["resolved"]
                displaced[medium] &= d_mean > 0.05
                mediumoff[medium] &= m_mean > 0.05
    ev = data["controls"]["K4_price_off"]["evaluation"]
    check(ev["prediction_pair_unresolved_r_ge_3"] == unresolved, "K4 prediction, unresolved pair", unresolved)
    check(ev["prediction_mean_P_displaced_above_0_05_r_ge_3"] == displaced, "K4 prediction, P_displaced", displaced)
    check(ev["mean_P_medium_above_0_05_r_ge_3"] == mediumoff, "K4 P_medium", mediumoff)
    own = worst <= 1e-12
    check(own == ev["passed"], "K4 verdict", worst)
    return own, worst


def coherence(r, medium, d, b, early, long):
    cu = prepare(r, medium, d, a=UP, b=b)
    cv = prepare(r, medium, d, a=VAC, b=b)
    lu = Line(cu[0][1], cu[0][2], edges(r, "brickwork"))
    lv = Line(cv[0][1], cv[0][2], edges(r, "brickwork"))
    pu, pv = state(lu, cu), state(lv, cv)
    iu, iv = [], []
    for n, w in enumerate(lv.words):
        if w[0] == VAC and (UP,) + w[1:] in lu.index:
            iu.append(lu.index[(UP,) + w[1:]])
            iv.append(n)
    iu, iv = np.array(iu, int), np.array(iv, int)
    out = [0.5 * np.sum(pv[iv] * np.conj(pu[iu]))]
    xu, xv = pu.copy(), pv.copy()
    for n in range(1, early + 1):
        xu = lu.ops[(n - 1) % lu.T] @ xu
        xv = lv.ops[(n - 1) % lv.T] @ xv
        out.append(0.5 * np.sum(xv[iv] * np.conj(xu[iu])))
    M = long // lu.T + 1
    c = np.empty(M, complex)
    vu, vv = pu.copy(), pv.copy()
    for m in range(M):
        c[m] = 0.5 * np.sum(vv[iv] * np.conj(vu[iu]))
        vu, vv = lu.U @ vu, lv.U @ vv
    return np.array(out), c, lu.T


def check_neutral(data):
    ref = data["neutral_phase"]["by_medium"]
    falloffs = {}
    for medium in ("vacancy", "lower", "colour", "upper"):
        for k, tname in TS.items():
            d = k * pi / 64
            rates = []
            for r in range(1, 9):
                x = ref[medium][f"Delta={tname}/r={r}"]
                ep, lp, T = coherence(r, medium, d, UP, r + 6, x["long_window_counts"])
                ea, la, _ = coherence(r, medium, d, FILL[medium], r + 6, x["long_window_counts"])
                diff = abs(ep - ea)
                front = next((n for n, v in enumerate(diff) if v > 1e-12), None)
                check(front == x["front_count"], f"neutral {medium} {tname} r={r} front", (front, x["front_count"]))
                check(close(x["mean_abs_difference"], float(abs(lp - la).mean()), 1e-9),
                      f"neutral {medium} {tname} r={r} mean difference")
                rate = None
                if abs(la).min() > 0.1 and abs(lp).min() > 0.1:
                    phi = np.unwrap(np.angle(lp * np.conj(la)))
                    rate = lsq(np.arange(len(phi)) * T, phi)[0]
                check((rate is None) == (x["phase_rate_per_count"] is None), f"neutral {medium} {tname} r={r} rate")
                if rate is not None and x["phase_rate_per_count"] is not None:
                    check(close(x["phase_rate_per_count"], rate, 1e-10, 1e-6), f"neutral {medium} {tname} r={r} rate")
                if r >= 2:
                    rates.append(rate)
            if all(v is not None and v != 0 for v in rates):
                f = forms(list(range(2, 9)), [abs(v) for v in rates])
                falloffs[(medium, tname)] = f["rms_e"] < f["rms_p"]
    n1 = data["criteria"]["N1"]
    for medium in ("vacancy", "lower", "colour", "upper"):
        got = {t: v for (m, t), v in falloffs.items() if m == medium}
        refd = {t: v["exponential_preferred"] for t, v in n1[medium]["phase_rate_fall_off_r_2_8"].items()}
        check(got == refd, f"N1 {medium} phase-rate fall-off", (got, refd))
    check(n1["upper"]["built_in_blank_exact_zero"], "neutral built-in blank")
    return falloffs


def check_arrival(data):
    ref = data["first_arrival"]["by_preparation"]
    for medium in MEDIA:
        for order in ORDERS:
            for variant, k, on in (("Delta=3pi/8", 24, True), ("Delta=0", 0, True), ("price off", 24, False)):
                for r in ((3, 5, 7) if medium == "singlet" else range(1, 9)):
                    x = ref[f"{medium}/{order}/{variant}"][f"r={r}"]
                    found = {}
                    for name, home, kw in (("B", r, [dict(a=UP), dict(a=VAC)]), ("A", 0, [dict(b=LOW), dict(b=VAC)])):
                        lines = []
                        for opt in kw:
                            comps = prepare(r, medium, k * pi / 64, **opt)
                            line = Line(comps[0][1], comps[0][2], edges(r, order), price_on=on)
                            lines.append((line, state(line, comps)))
                        horizon = max(x["predicted_A"], x["predicted_B"]) + 3
                        psis = [p for _, p in lines]
                        found[name] = None
                        for n in range(1, horizon + 1):
                            psis = [ln.ops[(n - 1) % ln.T] @ p for (ln, _), p in zip(lines, psis)]
                            dist = []
                            for ln, p in zip([lines[0][0], lines[1][0]], psis):
                                rec = {}
                                for m, w in enumerate(ln.words):
                                    e = ln.E[m][0] if home == 0 else -ln.E[m][r - 1]
                                    key = (w[home], round(float(e), 9))
                                    rec[key] = rec.get(key, 0.0) + abs(p[m]) ** 2
                                dist.append(rec)
                            tvd = 0.5 * sum(abs(dist[0].get(z, 0) - dist[1].get(z, 0)) for z in set(dist[0]) | set(dist[1]))
                            if tvd > 1e-12:
                                found[name] = n
                                break
                    pb = r if order == "brickwork" else r * r - r + 1
                    pa = (r if r % 2 else r + 1) if order == "brickwork" else r
                    check(found["B"] == x["B_depends_on_A"] and found["A"] == x["A_depends_on_B"],
                          f"arrival {medium} {order} {variant} r={r}", (found, x))
                    check((found["B"] == pb and found["A"] == pa) == x["F1"], f"F1 {medium} {order} {variant} r={r}")


def check_controls(data):
    c = data["controls"]
    worst1, worst2 = 0.0, 0.0
    for k in TS:
        for r in range(1, 9):
            for medium, lab in (("upper", UP), ("lower", LOW)):
                comps = prepare(r, medium, k * pi / 64, a=lab, b=lab)
                line = Line(comps[0][1], comps[0][2], edges(r, "brickwork"))
                check(len(line.words) == 1, "K1 one word")
                psi = state(line, comps)
                for n in range(1, 33):
                    psi = line.ops[(n - 1) % line.T] @ psi
                    worst1 = max(worst1, abs(1 - abs(psi[0]) ** 2))
            for medium in ("vacancy", "colour"):
                comps = prepare(r, medium, k * pi / 64, a=UP, b=UP)
                line = Line(comps[0][1], comps[0][2], edges(r, "brickwork"))
                check(not any(LOW in w for w in line.words), "K1 no lower in the inventory")
    # the vacancy and colour blanks hold no lower at all, so P(A holds a lower) is 0 by the inventory
    check(worst1 <= 1e-12 and c["K1_blank"]["passed"], "K1", worst1)
    # K2: energies of the Hermitian ladder chain directly; the pair must hold 0.9 of each end site (rule as fixed)
    k2 = {}
    for M in (2.0, 3.0):
        J, mean, resolved = {}, {}, {}
        for r in range(1, 9):
            n = r + 1
            H = np.diag([0.0] + [M] * (n - 2) + [0.0]) if n > 2 else np.zeros((2, 2))
            for i in range(n - 1):
                H[i, i + 1] = H[i + 1, i] = -G
            lam, V = np.linalg.eigh(H)
            w = abs(V[0]) ** 2 + abs(V[-1]) ** 2
            j1, j2 = np.argsort(-w, kind="stable")[:2]
            J[r], mean[r] = abs(lam[j1] - lam[j2]) / 2, (lam[j1] + lam[j2]) / 2
            launch, target = abs(V[-1, j1]) ** 2 + abs(V[-1, j2]) ** 2, abs(V[0, j1]) ** 2 + abs(V[0, j2]) ** 2
            resolved[r] = bool(launch >= 0.9 and target >= 0.9)
            row = c["K2_ladder_chain"][f"M={M}"]["rows"][r - 1]
            check(row["resolved"] == resolved[r] and close(row["launch_weight"], launch, 1e-7), f"K2 M={M} r={r} pair",
                  (row, launch, target))
        f = forms(list(range(2, 9)), [J[r] for r in range(2, 9)])
        kM = math.acosh((M - mean[8]) / (2 * G))
        ok = (all(resolved[r] for r in range(2, 9)) and f["max_rel"] <= 0.1 and abs(f["rate"] - kM) <= 0.1 * kM
              and f["rms_e"] < f["rms_p"])
        k2[M] = ok
        ref = c["K2_ladder_chain"][f"M={M}"]
        check(ok == ref["passed"] and close(ref["exponential_rate_per_link"], f["rate"], 1e-8, 1e-6)
              and close(ref["kappa_M"], kM, 1e-8, 1e-6), f"K2 M={M}", (f, kM, ref["kappa_M"]))
    check(c["K2_ladder_chain"]["passed"] == all(k2.values()), "K2 verdict")
    # K3: one exponential of every contact at once, by eigendecomposition; layered zero by reachability
    for name, readings in (("readings 0 (weak_currents)", np.zeros(2)),
                           ("barrier at Delta = 3pi/8", 1.5 + offsets(2, "upper", 24 * pi / 64))):
        for order in ORDERS:
            line = Line((UP, UP, LOW), readings, edges(2, order))
            H = np.diag(line.price).astype(complex)
            ar = np.arange(len(line.words))
            for k in range(2):
                H[ar, ar] += G
                H[ar, line.swap[k]] -= G
            lam, V = np.linalg.eigh(H)
            v = (V * np.exp(-1j * lam)) @ V.conj().T[:, line.index[(UP, UP, LOW)]]
            sim = abs(v[line.index[(LOW, UP, UP)]]) ** 2
            first = line.layers[0]
            reach = {line.index[(UP, UP, LOW)]}
            for k in first:
                reach |= {int(line.swap[k][i]) for i in reach}
            layered_zero = line.index[(LOW, UP, UP)] not in reach
            ref = c["K3_simultaneous"][f"{name}/{order}"]
            ok3 = bool(sim > 1e-6 and layered_zero)
            k3 = ok3 if name.startswith("readings") and order == "brickwork" else (k3 and ok3)
            check(close(ref["simultaneous_count_1"], float(sim), 1e-10) and ok3 == ref["passed"],
                  f"K3 {name} {order}", (sim, ref))
    check(k3 == c["K3_simultaneous"]["passed"], "K3 verdict")
    k6 = bool(c["K6_engine"]["passed"] and data["engine_validation"]["E2_max_amplitude_difference"] < 1e-12
              and data["engine_validation"]["E3_max_amplitude_difference"] < 1e-12)
    check(k6, "K6 recorded")
    return dict(K1=bool(worst1 <= 1e-12), K2=all(k2.values()), K3=k3, K6=k6)


def shot_label(key):
    for trial in range(256):
        byte = sha256(b"reciprocal-seam-electric-stock\0" + pack("<QQQQ", SEED, 0, key, trial)).digest()[0]
        if byte != 255:
            return 1 + byte % 5
    raise SystemExit("sampler")


def check_archive(data, source):
    marks = json.loads((WEB / "markers.json").read_bytes())
    regions = json.loads((WEB / "regions.json").read_bytes())
    buf = {}
    for name, width in WIDTHS.items():
        with open(source / "material" / name, "rb") as f:
            buf[name] = np.frombuffer(f.read(SIZE * width), "u1").reshape(SIZE, width)
    check({k: sha256(v.tobytes()).hexdigest() for k, v in buf.items()} == marks["windows"][0]["input_sha256"],
          "window 0 bytes")
    rows, core = buf["rows.u8"], buf["core-mask.u8"].ravel()
    nb = buf["neighbors.u32"].view("<u4").astype(np.int64)
    el = buf["electric.i8"].view("i1")
    keys = buf["keys.u64"].view("<u8").ravel()
    ranks = rows[:, 8:14].copy().view("<u2")
    q = el[:, 6]

    def quiet(i, seen):
        for s in range(3):
            j = int(nb[i, s])
            if rows[i, 4 + s] >> 4 or not (0 <= j < SIZE and core[i] and core[j]):
                continue
            if j not in seen and rows[j, 2] == 1:
                yield s, j

    trace, first, count = sha256(), None, 0
    for a in np.flatnonzero((rows[:, 2] == 2) & (core == 1)).tolist():
        s = int(rows[a, 3])
        h = int(nb[a, s])
        if not (0 <= h < SIZE and core[a] and core[h]) or rows[a, 4 + s] >> 4 == 3:
            continue
        for _, b in quiet(a, {h, a}):
            for _, c in quiet(b, {h, a, b}):
                for homes in [[h, a, b, c]] + [[h, a, b, c, dd] for _, dd in quiet(c, {h, a, b, c})]:
                    count += 1
                    trace.update(np.array([len(homes), *homes, *q[homes[1:]].tolist()], "<i4").tobytes())
                    if first is None and sorted([int(q[homes[1]]), int(q[homes[-1]])]) == [-3, 0]:
                        first = (count, homes)
    check(trace.hexdigest() == regions["windows"][0]["paths_sha256"], "own path enumeration matches the receipt")
    ref = data["archived_path"]
    check(count == ref["paths_enumerated"], "path count", (count, ref["paths_enumerated"]))
    idx, homes = first
    line = homes[1:]
    if int(q[line[0]]) != 0:
        line = line[::-1]
    check(idx == ref["enumeration_index"] and line == ref["rows"], "chosen path", (idx, line, ref["rows"]))
    labels = []
    for x in line:
        if rows[x, 2] == 2:
            labels.append(UP if q[x] == 0 else LOW)
        else:
            lab = shot_label(int(keys[x]))
            check(Q[lab] == int(q[x]), "shot label charge")
            labels.append(lab)
    check(labels == ref["label_codes"], "labels", (labels, ref["label_codes"]))
    rk = []
    for x, y in zip(line, line[1:]):
        s = [t for t in range(3) if nb[x, t] == y]
        check(len(s) == 1 and rows[x, 4 + s[0]] >> 4 == 0 and el[x, s[0]] == 0, "quiet path link reads zero")
        rk.append(int(ranks[x, s[0]]))
    check(rk == [lk["rank"] for lk in ref["links"]], "ranks")
    r = len(line) - 1
    prio = sorted(range(r), key=lambda i: (rk[i], i))
    check(prio == ref["priority_links"], "priority")
    results = {}
    variants = [("archived field", np.zeros(r))] + [(f"barrier Delta={t}", 1.5 + offsets(r, "upper", k * pi / 64))
                                                     for k, t in TS.items()]
    for name, E in variants:
        comps = [(1.0, tuple(labels), E)]
        ln = Line(labels, E, prio)
        psi = state(ln, comps)
        tc, dq = swapped(comps)
        tgt = state(ln, tc, dq)
        p = pair(ln, psi, tgt)
        x = ref["releases"][name]
        check(p["resolved"] == x["pair"]["resolved"], f"archived {name} resolved")
        gap = ln.price[ln.index[tc[0][1]]] - ln.price[ln.index[tuple(labels)]]
        check(close(x["exchanged_minus_launch_price_per_count"], float(gap), 1e-12), f"archived {name} price gap")
        a_idx = np.array([n for n, w in enumerate(ln.words) if w[0] == labels[-1]], int)
        restored, launch, holds = run(ln, psi, x["window_counts"], [tgt, psi, a_idx])
        check(close(x["max_P_restored"], float(restored.max()), 1e-9), f"archived {name} P_restored")
        check(close(x["mean_P_medium"], float((1 - launch - restored).mean()), 1e-9), f"archived {name} P_medium")
        ok = bool(p["resolved"] and restored.max() >= 0.9 and (holds - restored).mean() <= 0.05
                  and (1 - launch - restored).mean() <= 0.05)
        check(ok == x["W2_conditions"], f"archived {name} W2 conditions")
        results[name] = ok
    return results


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rer", type=Path,
                    default=Path(os.environ.get("RER") or COLLIDER.parent / "reverse-engineering-reality"))
    ap.add_argument("--source", type=Path, default=Path(os.environ["SOURCE"]) if os.environ.get("SOURCE") else None)
    ap.add_argument("--json", type=Path, default=HERE / "weak_range.json")
    args = ap.parse_args()
    if args.source is None:
        raise SystemExit("set SOURCE or --source to the observation folder")
    data = json.loads(args.json.read_text())
    check(digest(args.source / "manifest.json") == MANIFEST == data["manifest_sha256"], "manifest")
    for f, h in data["rer_sha256"].items():
        check(digest(args.rer / f) == h, f"RER file {f}")
        blob = subprocess.check_output(["git", "-C", str(args.rer), "cat-file", "blob", f"{data['rer_commit']}:{f}"])
        check(sha256(blob).hexdigest() == h, f"RER file {f} at the recorded commit")
    for f, h in data["collider_sha256"].items():
        check(digest(COLLIDER / f) == h, f"Collider file {f}")
    check(digest(HERE / "weak_range.py") == data["script_sha256"], "script digest")
    note = (HERE / "NOTE.md").read_text(encoding="utf-8")
    a = note.index("\n## Method (written at 14:12, before any result was computed)\n") + 1
    b = note.index("\n### Changes after the results (14:58)\n") + 1
    check(sha256(note[a:b].encode("utf-8")).hexdigest() == data["method_section_sha256"], "Method section hash")
    s = data["constants"]["singlet"]
    check(close(s["amplitudes"]["upper,lower"][0], 1 / math.sqrt(2), 1e-12)
          and close(s["amplitudes"]["lower,upper"][0], -1 / math.sqrt(2), 1e-12)
          and s["link_imprint_thirds"] == {"upper,lower": "3/2", "lower,upper": "-3/2"}, "singlet as typed from SPEC")

    contact = check_contact()
    mine, rev = check_scan(data)
    w3_vac = check_falloff(data, mine)
    w2 = check_series(data, mine)
    k4, k4_worst = check_price_off(data)
    falloffs = check_neutral(data)
    check_arrival(data)
    own = check_controls(data)
    own.update(K4=k4, K5=bool(rev <= 1e-12))
    arch = check_archive(data, args.source)

    controls = all(own.values())
    check(controls == data["criteria"]["controls_pass"], "controls verdict", own)
    w_vac = any(w2[f"vacancy/Delta={TS[k]}"] for k in GAPS)
    vac_w3 = w3_vac
    z_vac = any(v for (m, _), v in falloffs.items() if m == "vacancy") or bool(
        data["criteria"]["N1"]["vacancy"]["front_before_light_cone"])
    pts = data["proposed_points"]
    check(pts["W_charged"]["proposed"] == bool(controls and w_vac and vac_w3), "W point proposal")
    check(pts["Z"]["proposed"] == bool(controls and z_vac), "Z point proposal")
    check(any(arch.values()) == pts["W_charged"]["archived_path"]["W2_conditions_on_any_release"], "archived W2")

    print(f"isolated contact against SPEC: max |P - closed form| = {contact:.2e}")
    print(f"reversal: max quasi-energy difference = {rev:.2e}")
    print(f"W2 by medium and gap centre: {w2}")
    print(f"archived path W2 conditions: {arch}")
    print(f"proposed points: W {pts['W_charged']['proposed']}, Z {pts['Z']['proposed']}")
    for n in NOTES:
        print("note:", n)
    if FAILS:
        print(f"FAIL ({len(FAILS)})")
        for f in FAILS[:60]:
            print("  ", f)
        raise SystemExit(1)
    print("PASS: every criterion recomputed independently agrees with weak_range.json")


if __name__ == "__main__":
    main()
