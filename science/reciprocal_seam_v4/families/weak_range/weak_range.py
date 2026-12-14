"""Weak range: the long-count exchange of two probes across r homes under the v4 layered update.

See NOTE.md for the predeclared method, readers and criteria. Run from any directory:

    export RER=/path/to/reverse-engineering-reality
    export SOURCE=/path/to/level202-r13952   # the observation folder of run 20261213-v4-r13952-01
    D=<collider>/science/reciprocal_seam_v4/families/weak_range
    PYTHONPATH=$RER OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B $D/weak_range.py --out $D/weak_range.json

RER defaults to the folder reverse-engineering-reality beside the Collider checkout; --rer and --source override
the environment.

The registered `dynamics.Sector` builds every word, link reading, swap, layer and generator. Supplied real
link readings enter through Sector's price array (the declared E^2/108 at those readings). No random numbers
are drawn. Two runs on the same inputs write byte-identical JSON.
"""

import argparse
from fractions import Fraction
from hashlib import sha256
import itertools
import json
import math
from math import pi
import os
from pathlib import Path
from struct import pack
import subprocess
import sys

import numpy as np
import scipy
from scipy.linalg import expm, schur

HERE = Path(__file__).resolve().parent
V4 = HERE.parents[1]  # science/reciprocal_seam_v4
COLLIDER = HERE.parents[3]
WEB = COLLIDER / "docs/LSS/data/reciprocal_seam_v4"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
RER_COMMIT = "647235b1b38789eafdd6702a1c756e0f64c7e5a5"  # every imported research file must match this commit
SEED = 2026120202

G = pi / 4
VAC, COL, UP, LOW, DOUBLE = 0, 1, 4, 5, 6
Q = (0, 1, 1, 1, 0, -3)
NAMES = {0: "vacancy", 1: "colour", 2: "colour", 3: "colour", 4: "upper", 5: "lower"}
MEDIA = ("vacancy", "upper", "lower", "colour", "singlet")
ORDERS = ("brickwork", "sequential")
MEDIUM_LABEL = {"vacancy": VAC, "upper": UP, "lower": LOW, "colour": COL}
RS = tuple(range(1, 9))
KS = tuple(range(-64, 257))  # Delta = k pi / 64, from -pi to 4 pi
TS = (0, 24, 56, 88, 152)  # time-series set: 0, 3pi/8, 7pi/8, 11pi/8, 19pi/8
GAP_CENTRES = (24, 88, 152)
TS_NAMES = {0: "0", 24: "3pi/8", 56: "7pi/8", 88: "11pi/8", 152: "19pi/8"}
CAP = 1 << 20  # largest window in counts
MIN_WINDOW = 4096
RESOLVED = 0.9
FLOOR = 1e-9  # W1: smallest J_eff counted as nonzero
LADDER_M = (2.0, 3.0)
KAPPA_MAX = math.log(1 + math.sqrt(2))
F0 = Fraction(-3, 2)  # singlet pair link: both components pay the same price on their own link
NEUTRAL_LONG = 1 << 14
CURVE_POINTS = 64


def require(ok, message):
    if not ok:
        raise SystemExit("check failed: " + message)


def digest(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(8 << 20):
            h.update(chunk)
    return h.hexdigest()


METHOD_START = "## Method (written at 14:12, before any result was computed)"
METHOD_END = "### Changes after the results (14:58)"


def method_section():
    """SHA-256 of NOTE.md from the start of the Method heading to the start of the first post-result change log."""
    text = (HERE / "NOTE.md").read_text(encoding="utf-8")
    a = text.index("\n" + METHOD_START + "\n") + 1
    b = text.index("\n" + METHOD_END + "\n") + 1
    return sha256(text[a:b].encode("utf-8")).hexdigest()


def blob_digest(rer, f):
    """SHA-256 of a research file as stored at the pinned commit (read-only git)."""
    return sha256(subprocess.check_output(["git", "-C", str(rer), "cat-file", "blob", f"{RER_COMMIT}:{f}"])).hexdigest()


def num(x, digits=12):
    """Round to significant digits so that the JSON does not carry last-bit noise."""
    if x is None:
        return None
    x = float(x)
    if not math.isfinite(x):
        return None
    return float(f"{x:.{digits}g}") + 0.0


def wrap(x):
    """Fold an angle into (-pi, pi]."""
    y = float((x + pi) % (2 * pi) - pi)
    return pi if y == -pi else y


def wrap_array(x):
    y = (np.asarray(x, float) + pi) % (2 * pi) - pi
    return np.where(y == -pi, pi, y)


def delta_of(k):
    return k * pi / 64


def rs_for(medium):
    return (3, 5, 7) if medium == "singlet" else RS


def flags(values):
    return "".join("-" if v is None else ("1" if v else "0") for v in values)


def dumps(obj, level=0):
    """Indented JSON with every list of scalars on one line; deterministic."""
    pad, inner = " " * level, " " * (level + 1)
    if isinstance(obj, dict):
        if not obj:
            return "{}"
        items = [f"{inner}{json.dumps(str(k), ensure_ascii=False)}: {dumps(v, level + 1)}" for k, v in obj.items()]
        return "{\n" + ",\n".join(items) + "\n" + pad + "}"
    if isinstance(obj, (list, tuple)):
        if all(not isinstance(x, (dict, list, tuple)) for x in obj):
            return json.dumps(list(obj), ensure_ascii=False)
        items = [inner + dumps(x, level + 1) for x in obj]
        return "[\n" + ",\n".join(items) + "\n" + pad + "]"
    return json.dumps(obj, ensure_ascii=False)


# ---------------------------------------------------------------- preparations (supplied apparatus)
def edges_for(r, order):
    """Oriented links (k, k+1) in priority order. Brickwork: even links, then odd links."""
    links = list(range(r))
    if order == "brickwork":
        ranked = [k for k in links if k % 2 == 0] + [k for k in links if k % 2 == 1]
    elif order == "sequential":  # toward A first, the order of weak_currents (e)
        ranked = links[::-1]
    else:
        raise ValueError(order)
    return [(k, k + 1) for k in ranked]


def barrier(r, medium, delta):
    """Offsets x_k on the readings 3/2 + x_k: every intermediate placement of the mobile label sits at +Delta."""
    x = np.zeros(r)
    s = -1.0 if medium == "lower" else 1.0
    x[0] += s * 18 * delta
    x[r - 1] -= s * 18 * delta
    return x


def singlet_amplitudes(electric):
    """The connected singlet of the strict write: amplitudes of (upper, lower) and (lower, upper) on one collar."""
    terms = electric.repair_terms(DOUBLE, VAC, F0)
    collars = sorted({t.collar for t in terms})
    first = [t for t in terms if t.collar == collars[0]]
    amp = {(t.left, t.right): complex(t.amplitude) for t in first}
    flux = {(t.left, t.right): Fraction(t.flux) for t in first}
    require(set(amp) == {(UP, LOW), (LOW, UP)}, "strict write labels")
    require(flux[(UP, LOW)] == F0 + 3 and flux[(LOW, UP)] == F0, "strict write link imprint")
    norm = math.sqrt(sum(abs(a) ** 2 for a in amp.values()))
    out = {k: a / norm for k, a in amp.items()}
    require(abs(out[(UP, LOW)] + out[(LOW, UP)]) < 1e-15, "singlet sign")
    return out, {k: str(v) for k, v in flux.items()}


def components(r, medium, delta, singlet, a=UP, b=LOW, reversal=False):
    """Launch components (amplitude, word, readings by link). A is home 0, B is home r."""
    E = 1.5 + barrier(r, medium, delta)
    if medium == "singlet":
        pairs = [(k, k + 1) for k in range(1, r, 2)]
        require(r % 2 == 1 and len(pairs) == (r - 1) // 2, "pairs tile the medium")
        comps = []
        for choice in itertools.product((0, 1), repeat=len(pairs)):
            word, amp, Ec = [a] + [None] * (r - 1) + [b], 1.0 + 0j, E.copy()
            for (h1, h2), c in zip(pairs, choice):
                x, y = (UP, LOW) if c == 0 else (LOW, UP)
                word[h1], word[h2] = x, y
                amp *= singlet[(x, y)]
                Ec[h1] = float(F0 + 3) if c == 0 else float(F0)
            comps.append((amp, tuple(word), tuple(float(e) for e in Ec)))
    else:
        word = (a,) + (MEDIUM_LABEL[medium],) * (r - 1) + (b,)
        comps = [(1.0 + 0j, word, tuple(float(e) for e in E))]
    if reversal:
        comps = [(amp, w[::-1], tuple(-e for e in Ec[::-1])) for amp, w, Ec in comps]
    return comps


def exchanged(comps):
    """The probes exchanged with the medium as prepared; Gauss shifts every link by A's charge change."""
    out = []
    for amp, w, Ec in comps:
        dq = Q[w[-1]] - Q[w[0]]
        out.append((amp, (w[-1],) + w[1:-1] + (w[0],), tuple(e + dq for e in Ec)))
    return out


def adjust(comps, E):
    """Shift every component's readings so that the first component reads E (integer patterns for E2)."""
    shift = np.array(E, float) - np.array(comps[0][2])
    return [(amp, w, tuple(float(e) for e in np.array(Ec) + shift)) for amp, w, Ec in comps]


# ---------------------------------------------------------------- engine: the registered Sector
class Copy:
    """One fresh copy on a path: the registered Sector with supplied real link readings."""

    def __init__(self, dynamics, comps, order="brickwork", price_on=True, edges=None):
        _, word0, E0 = comps[0]
        r = len(word0) - 1
        self.r = r
        self.edges = edges_for(r, order) if edges is None else list(edges)
        self.links = [a for a, _ in self.edges]
        require(all(b == a + 1 for a, b in self.edges) and sorted(self.links) == list(range(r)), "path links")
        F = [math.floor(E0[k]) for k in self.links]
        self.sec = dynamics.Sector(self.edges, dict(enumerate(word0)), F)
        require(self.sec.owners == tuple(range(r + 1)), "owners in home order")
        flux = np.array(self.sec.fluxes, float).reshape(len(self.sec.words), r)
        change = np.empty_like(flux)
        for i, k in enumerate(self.links):
            change[:, k] = flux[:, i] - F[i]
        self.change = change  # every word's readings relative to the launch word; independent of the readings
        self.words = self.sec.words
        self.index = {w: n for n, w in enumerate(self.words)}
        self.sector_price = np.array(self.sec.electric, float)
        self.T = len(self.sec.layers)
        self.price_on = price_on
        self.set_readings(E0)

    def set_readings(self, E0):
        self.E0 = np.array(E0, float)
        self.readings = self.change + self.E0  # by link
        self.price = (self.readings**2).sum(axis=1) / 108
        self.sec.electric = self.price if self.price_on else np.zeros_like(self.price)
        self.ops = [expm(-1j * self.sec._generator(layer)) for layer in self.sec.layers]
        U = np.eye(len(self.words), dtype=complex)
        for op in self.ops:
            U = op @ U
        self.U = U
        self._spec = None

    def vector(self, comps):
        v = np.zeros(len(self.words), complex)
        for amp, w, Ec in comps:
            require(w in self.index, "component reachable")
            n = self.index[w]
            require(np.max(abs(self.readings[n] - np.array(Ec))) < 1e-9, "component readings by Gauss")
            v[n] += amp
        require(abs(np.vdot(v, v) - 1) < 1e-12, "normalized")
        return v

    def step(self, psi, count):
        """Apply the layer of matched count `count` (1-based)."""
        return self.ops[(count - 1) % self.T] @ psi

    def spectrum(self):
        if self._spec is None:
            Tm, Z = schur(self.U, output="complex")
            off = np.max(abs(np.triu(Tm, 1))) if len(Tm) > 1 else 0.0
            require(off < 1e-9, "period operator is normal")
            self._spec = (-np.angle(np.diag(Tm)), Z)
        return self._spec


def probe_pair(copy, psi0, target):
    """The two eigenvectors of the period operator with the largest weight on the launch and the target."""
    eps, Z = copy.spectrum()
    wi = abs(Z.conj().T @ psi0) ** 2
    wf = abs(Z.conj().T @ target) ** 2
    if len(eps) < 2:
        return dict(resolved=False, launch_weight=float(wi.sum()), target_weight=float(wf.sum()), J=0.0, eps_rel=None)
    order = np.argsort(-(wi + wf), kind="stable")
    j1, j2 = sorted(int(j) for j in order[:2])
    di = wrap(eps[j1] - eps[j2])
    mean = wrap(eps[j2] + di / 2)
    launch_price = float(np.real(np.vdot(psi0, copy.sec.electric * psi0)))
    return dict(
        resolved=bool(wi[j1] + wi[j2] >= RESOLVED and wf[j1] + wf[j2] >= RESOLVED),
        launch_weight=float(wi[j1] + wi[j2]),
        target_weight=float(wf[j1] + wf[j2]),
        J=abs(di) / (2 * copy.T),
        eps_rel=wrap(mean - copy.T * launch_price),
    )


def kappa_pred(eps_rel, delta):
    """Evanescent rate per link of the brickwork interior at quasi-energy eps_rel (per period of two counts)."""
    if eps_rel is None:
        return None
    c = math.cos(eps_rel - 2 * delta - 2 * G)
    return 0.5 * math.acosh(1 - 2 * c) if c < 0 else 0.0


def spectral_distance(c1, c2):
    e1 = np.sort(c1.spectrum()[0] % (2 * pi))
    e2 = np.sort(c2.spectrum()[0] % (2 * pi))
    require(len(e1) == len(e2), "same number of words")
    d = abs(wrap_array(e1[:, None] - e2[None, :]))
    return float(max(d.min(axis=1).max(), d.min(axis=0).max()))


# ---------------------------------------------------------------- engine validation (K6)
def validate(dynamics, singlet):
    worst2 = worst3 = 0.0
    cases2 = cases3 = 0
    patterns = ("all 0", "all 1", "all 2", "alternating +1 -1")
    for medium in MEDIA:
        for r in (3, 5) if medium == "singlet" else range(1, 6):
            for order in ORDERS:
                for rev in (False, True):
                    for name in patterns:
                        base = components(r, medium, 0.0, singlet, reversal=rev)
                        E = [(1 if k % 2 == 0 else -1) if name.startswith("alt") else int(name[-1]) for k in range(r)]
                        if medium == "singlet":  # the pair links keep the imprint, on the integer grid (2 and -1)
                            E = [E[k] if k % 2 == 0 else 2 for k in range(r)]
                        comps = adjust(base, E)
                        copy = Copy(dynamics, comps, order)
                        require(np.array_equal(copy.price, copy.sector_price), "E1 price array at integer readings")
                        psi0 = copy.vector(comps)
                        psi = psi0.copy()
                        for n in range(1, 13):
                            psi = copy.step(psi, n)
                            worst2 = max(worst2, float(np.max(abs(psi - copy.sec.evolve(n, psi0)))))
                        cases2 += 1
                    comps = components(r, medium, delta_of(24), singlet, reversal=rev)
                    copy = Copy(dynamics, comps, order)
                    psi0 = copy.vector(comps)
                    psi = psi0.copy()
                    eps, Z = copy.spectrum()
                    a = Z.conj().T @ psi0
                    for n in range(1, 13):
                        psi = copy.step(psi, n)
                        ref = copy.sec.evolve(n, psi0)
                        worst3 = max(worst3, float(np.max(abs(psi - ref))))
                        if n % copy.T == 0:
                            spec = Z @ (np.exp(-1j * eps * (n // copy.T)) * a)
                            worst3 = max(worst3, float(np.max(abs(spec - ref))))
                    cases3 += 1
    require(worst2 < 1e-12 and worst3 < 1e-12, "K6 engine agrees with Sector.evolve")
    return dict(
        E1="with integer readings the replaced price array equals Sector's own array exactly, on every E2 case",
        E2_cases=cases2, E2_patterns=list(patterns),
        E2_singlet_pair_links="the pair links keep the singlet imprint on the integer grid: 2 and -1 (5 when reversed)",
        E2_max_amplitude_difference=num(worst2),
        E3_cases=cases3,
        E3_readings="barrier readings at Delta = 3pi/8 with Sector's price array replaced; layer by layer and spectral",
        E3_max_amplitude_difference=num(worst3),
        domain="media vacancy, upper, lower, colour (r = 1-5) and singlet (r = 3, 5); brickwork and sequential; "
        "original and reversed probes; counts 1-12",
        passed=True,
    )


# ---------------------------------------------------------------- readers
def series(copy, psi0, target, a_words, counts):
    """Stroboscopic P_restored, P_launch and P_A at counts mT, m = 0 .. counts/T."""
    eps, Z = copy.spectrum()
    a = Z.conj().T @ psi0
    rows = [np.conj(Z.conj().T @ target) * a, np.conj(Z.conj().T @ psi0) * a]
    rows += [Z[n] * a for n in a_words]
    coef = np.array(rows)
    M = counts // copy.T + 1
    out = np.empty((len(rows), M))
    step = 1 << 14
    for lo in range(0, M, step):
        m = np.arange(lo, min(M, lo + step))
        out[:, lo : lo + len(m)] = abs(coef @ np.exp(-1j * np.outer(eps, m))) ** 2
    holds = out[2:].sum(axis=0) if a_words else np.zeros(M)
    return out[0], out[1], holds


def fourier_peak(x, T):
    """Largest peak of the zero-padded FFT of x - mean above the first unpadded bin; rad per count."""
    M = len(x)
    if M < 8:
        return None
    L = 1 << int(math.ceil(math.log2(8 * M)))
    spec = abs(np.fft.rfft(x - x.mean(), L))
    freq = 2 * pi * np.arange(len(spec)) / L
    ok = np.flatnonzero(freq >= 2 * pi / M)
    if not len(ok) or spec[ok].max() <= 0:
        return None
    k = int(ok[np.argmax(spec[ok])])
    return dict(omega_per_count=freq[k] / T, resolution_per_count=2 * pi / (M * T))


def fit_forms(rs, J):
    """Exponential and power-law fits of ln J; None if fewer than two points."""
    if len(rs) < 2:
        return None
    rs, y = np.array(rs, float), np.log(np.array(J, float))
    e1, e0 = np.polyfit(rs, y, 1)
    res_e = y - (e0 + e1 * rs)
    p1, p0 = np.polyfit(np.log(rs), y, 1)
    res_p = y - (p0 + p1 * np.log(rs))
    return dict(
        rate=-float(e1),
        rms_e=float(np.sqrt(np.mean(res_e**2))),
        max_rel=float(np.max(abs(np.exp(res_e) - 1))),
        power=-float(p1),
        rms_p=float(np.sqrt(np.mean(res_p**2))),
    )


def window_for(J):
    need = 10 * pi / J if J and J > 0 else None
    counts = MIN_WINDOW if need is None else int(min(CAP, max(MIN_WINDOW, math.ceil(need))))
    return counts, need


def thin(M, points=CURVE_POINTS):
    if M <= points:
        return list(range(M))
    return sorted({int(round(x)) for x in np.linspace(0, M - 1, points)})


# ---------------------------------------------------------------- spectral scan (reader 2)
def scan(dynamics, singlet):
    blocks, reversal = {}, {}
    for medium in MEDIA:
        for order in ORDERS:
            block = {}
            for r in rs_for(medium):
                copy = Copy(dynamics, components(r, medium, 0.0, singlet), order)
                rcopy = Copy(dynamics, components(r, medium, 0.0, singlet, reversal=True), order)
                J, res, eps_rel, weight = [], [], [], []
                worst = 0.0
                for k in KS:
                    comps = components(r, medium, delta_of(k), singlet)
                    copy.set_readings(comps[0][2])
                    pp = probe_pair(copy, copy.vector(comps), copy.vector(exchanged(comps)))
                    J.append(pp["J"])
                    res.append(pp["resolved"])
                    eps_rel.append(pp["eps_rel"])
                    weight.append(min(pp["launch_weight"], pp["target_weight"]))
                    rcomps = components(r, medium, delta_of(k), singlet, reversal=True)
                    rcopy.set_readings(rcomps[0][2])
                    worst = max(worst, spectral_distance(copy, rcopy))
                reversal[f"{medium}/{order}/r={r}"] = worst
                block[r] = dict(words=len(copy.words), period=copy.T, J=J, resolved=res, eps_rel=eps_rel, weight=weight)
            blocks[(medium, order)] = block
    return blocks, reversal


def analyse(blocks):
    """W1, W3, W4 and W5 on every Delta of the grid, as arrays over the grid."""
    out = {}
    for (medium, order), block in blocks.items():
        rs = [r for r in range(2, 9) if r in block]
        even, odd = [r for r in rs if r % 2 == 0], [r for r in rs if r % 2 == 1]
        A = {key: [] for key in ("rate", "rms_e", "max_rel", "power", "rms_p", "even_rate", "even_rms_e",
                                 "even_rms_p", "odd_rate", "odd_rms_e", "odd_rms_p", "range", "ct_range")}
        W1, W3, W5, all_res = [], [], [], []
        W4 = dict(rate_even=[], rate_odd=[], kappa_r8=[], kappa_r7=[], pred_range_r8=[], holds=[])
        for i, k in enumerate(KS):
            d = delta_of(k)
            Js = [block[r]["J"][i] for r in rs]
            ok = all(block[r]["resolved"][i] for r in rs)
            all_res.append(ok)
            W1.append(bool(ok and all(j >= FLOOR for j in Js)))
            fitted = ok and all(j > 0 for j in Js)
            f = fit_forms(rs, Js) if fitted else None
            fe = fit_forms(even, [block[r]["J"][i] for r in even]) if fitted else None
            fo = fit_forms(odd, [block[r]["J"][i] for r in odd]) if fitted else None
            for key, src, name in (("rate", f, "rate"), ("rms_e", f, "rms_e"), ("max_rel", f, "max_rel"),
                                   ("power", f, "power"), ("rms_p", f, "rms_p"), ("even_rate", fe, "rate"),
                                   ("even_rms_e", fe, "rms_e"), ("even_rms_p", fe, "rms_p"), ("odd_rate", fo, "rate"),
                                   ("odd_rms_e", fo, "rms_e"), ("odd_rms_p", fo, "rms_p")):
                A[key].append(None if src is None else src[name])
            pref = None if f is None else f["rms_e"] < f["rms_p"]
            W3.append(pref)
            lam = 1 / f["rate"] if f is not None and pref and f["rate"] > 0 else None
            A["range"].append(lam)
            A["ct_range"].append(1 / math.log(d / G) if d > G else None)
            W5.append(None if not pref else bool(lam is not None and lam >= 1 / KAPPA_MAX - 1e-9))
            if order == "brickwork" and medium in ("upper", "lower"):
                ok48 = all(block[r]["resolved"][i] and block[r]["J"][i] > 0 for r in range(4, 9))
                if ok48:
                    se = fit_forms([4, 6, 8], [block[r]["J"][i] for r in (4, 6, 8)])["rate"]
                    so = fit_forms([5, 7], [block[r]["J"][i] for r in (5, 7)])["rate"]
                    k8 = kappa_pred(block[8]["eps_rel"][i], d)
                    k7 = kappa_pred(block[7]["eps_rel"][i], d)
                    W4["rate_even"].append(se)
                    W4["rate_odd"].append(so)
                    W4["kappa_r8"].append(k8)
                    W4["kappa_r7"].append(k7)
                    W4["pred_range_r8"].append(1 / k8 if k8 else None)
                    W4["holds"].append(bool(k8 > 0 and abs(se - k8) <= 0.1 * k8 and abs(so - k8) <= 0.1 * k8))
                else:
                    for key in ("rate_even", "rate_odd", "kappa_r8", "kappa_r7", "pred_range_r8", "holds"):
                        W4[key].append(None)
        entry = dict(
            r_fitted=rs,
            all_r_resolved=flags(all_res),
            W1_zero_form_excluded=flags(W1),
            W3_exponential_preferred=flags(W3),
            W5_range_bound_holds=flags(W5),
            exponential_rate_per_link=[num(x, 8) for x in A["rate"]],
            exponential_rms_ln=[num(x, 6) for x in A["rms_e"]],
            exponential_max_relative_residual=[num(x, 6) for x in A["max_rel"]],
            power_law_exponent=[num(x, 8) for x in A["power"]],
            power_law_rms_ln=[num(x, 6) for x in A["rms_p"]],
            even_r=dict(r=even, exponential_rate=[num(x, 8) for x in A["even_rate"]],
                        exponential_rms_ln=[num(x, 6) for x in A["even_rms_e"]],
                        power_law_rms_ln=[num(x, 6) for x in A["even_rms_p"]]),
            odd_r=dict(r=odd, exponential_rate=[num(x, 8) for x in A["odd_rate"]],
                       exponential_rms_ln=[num(x, 6) for x in A["odd_rms_e"]],
                       power_law_rms_ln=[num(x, 6) for x in A["odd_rms_p"]]),
            range_links=[num(x, 8) for x in A["range"]],
            continuous_time_range_links=[num(x, 8) for x in A["ct_range"]],
        )
        if order == "brickwork" and medium in ("upper", "lower"):
            entry["W4"] = dict(
                fitted_rate_even_r_4_6_8=[num(x, 8) for x in W4["rate_even"]],
                fitted_rate_odd_r_5_7=[num(x, 8) for x in W4["rate_odd"]],
                predicted_rate_at_r8_pair=[num(x, 8) for x in W4["kappa_r8"]],
                predicted_rate_at_r7_pair=[num(x, 8) for x in W4["kappa_r7"]],
                predicted_range_at_r8_pair=[num(x, 8) for x in W4["pred_range_r8"]],
                within_10_percent=flags(W4["holds"]),
            )
        res = [i for i, x in enumerate(all_res) if x]
        exp_ranges = [A["range"][i] for i in range(len(KS)) if A["range"][i] is not None]
        entry["summary"] = dict(
            Delta_values=len(KS),
            all_r_resolved=len(res),
            W1_zero_form_excluded=sum(W1),
            W3_exponential_preferred=sum(1 for x in W3 if x),
            W3_power_law_preferred=sum(1 for x in W3 if x is False),
            W5_tested=sum(1 for x in W5 if x is not None),
            W5_holds=sum(1 for x in W5 if x),
            smallest_range_links=num(min(exp_ranges), 8) if exp_ranges else None,
            largest_rate_per_link=num(max((A["rate"][i] for i in res if A["rate"][i] is not None), default=None), 8),
        )
        if "W4" in entry:
            entry["summary"]["W4_tested"] = sum(1 for x in W4["holds"] if x is not None)
            entry["summary"]["W4_within_10_percent"] = sum(1 for x in W4["holds"] if x)
        out[f"{medium}/{order}"] = entry
    return out


def scan_json(blocks):
    out = {}
    for (medium, order), block in blocks.items():
        out[f"{medium}/{order}"] = {
            f"r={r}": dict(
                words=b["words"], period_counts=b["period"],
                pair_resolved=flags(b["resolved"]),
                J_eff_per_count=[num(x, 8) for x in b["J"]],
                pair_mean_quasi_energy_from_launch_price=[num(x, 8) for x in b["eps_rel"]],
                pair_min_weight=[num(x, 4) for x in b["weight"]],
            )
            for r, b in block.items()
        }
    return out


def price_off(dynamics, singlet):
    """K4: the price-off variant on every medium and r; Delta enters only through the price."""
    out = {}
    for medium in MEDIA:
        block = {}
        for r in rs_for(medium):
            first, worst, pp = None, 0.0, None
            for k in GAP_CENTRES + (0,):
                comps = components(r, medium, delta_of(k), singlet)
                copy = Copy(dynamics, comps, "brickwork", price_on=False)
                eps = np.sort(copy.spectrum()[0] % (2 * pi))
                if first is None:
                    first = eps
                    psi0, tgt = copy.vector(comps), copy.vector(exchanged(comps))
                    pp = probe_pair(copy, psi0, tgt)
                    a_words = [n for n, w in enumerate(copy.words) if w[0] == comps[0][1][-1]]
                    restored, launch, holds = series(copy, psi0, tgt, a_words, 16384)
                    fp = fourier_peak(restored, copy.T)
                else:
                    worst = max(worst, float(np.max(abs(wrap_array(eps - first)))))
            block[f"r={r}"] = dict(
                pair=dict(resolved=pp["resolved"], launch_weight=num(pp["launch_weight"], 8),
                          target_weight=num(pp["target_weight"], 8), J_eff_per_count=num(pp["J"])),
                max_quasi_energy_change_over_Delta=num(worst),
                window_counts=16384,
                max_P_restored=num(restored.max()), mean_P_displaced=num((holds - restored).mean()),
                mean_P_medium=num((1 - launch - restored).mean()),
                fourier_omega_per_count=None if fp is None else num(fp["omega_per_count"]),
            )
        out[medium] = block
    return out


# ---------------------------------------------------------------- time series (reader 1, reader 2 Fourier)
def time_series(dynamics, singlet, blocks):
    out = {}
    for medium in MEDIA:
        block = {}
        for k in TS:
            d = delta_of(k)
            i = KS.index(k)
            for r in rs_for(medium):
                comps = components(r, medium, d, singlet)
                copy = Copy(dynamics, comps, "brickwork")
                psi0, tgt = copy.vector(comps), copy.vector(exchanged(comps))
                pp = probe_pair(copy, psi0, tgt)
                up = blocks[("upper", "brickwork")][r]
                if pp["resolved"] and pp["J"] > 0:
                    jref, source = pp["J"], "own pair"
                elif up["resolved"][i] and up["J"][i] > 0:
                    jref, source = up["J"][i], "upper-medium pair at the same r and Delta"
                else:
                    jref, source = None, "minimum window"
                counts, need = window_for(jref)
                counts += (-counts) % copy.T
                b_label = comps[0][1][-1]
                a_words = [n for n, w in enumerate(copy.words) if w[0] == b_label]
                restored, launch, holds = series(copy, psi0, tgt, a_words, counts)
                displaced = holds - restored
                medium_off = 1 - launch - restored
                fp = fourier_peak(restored, copy.T)
                pick = thin(len(restored))
                entry = dict(
                    Delta=num(d), window_counts=counts, period_counts=copy.T, samples=len(restored),
                    window_source=source, ten_exchange_periods_in_window=bool(need is not None and need <= counts),
                    pair=dict(resolved=pp["resolved"], launch_weight=num(pp["launch_weight"], 8),
                              target_weight=num(pp["target_weight"], 8), J_eff_per_count=num(pp["J"])),
                    max_P_restored=num(restored.max()), mean_P_restored=num(restored.mean()),
                    mean_P_displaced=num(displaced.mean()), max_P_displaced=num(displaced.max()),
                    mean_P_medium=num(medium_off.mean()), max_P_medium=num(medium_off.max()),
                    mean_P_A=num(holds.mean()), max_P_A=num(holds.max()),
                    fourier=None if fp is None else dict(
                        omega_per_count=num(fp["omega_per_count"]),
                        resolution_per_count=num(fp["resolution_per_count"]),
                        twice_spectral_J=num(2 * pp["J"]),
                    ),
                    W2=bool(pp["resolved"] and restored.max() >= 0.9 and displaced.mean() <= 0.05
                            and medium_off.mean() <= 0.05),
                )
                if medium == "vacancy":  # added after the audit (B1); no criterion, no point
                    interior = [n for n, w in enumerate(copy.words) if LOW in w[1:r]]
                    _, _, lower_in = series(copy, psi0, tgt, interior, counts)
                    entry["P_lower_interior"] = dict(mean=num(lower_in.mean()), max=num(lower_in.max()))
                entry.update(
                    curve=dict(counts=[int(m * copy.T) for m in pick],
                               P_restored=[num(restored[m], 6) for m in pick],
                               P_medium=[num(medium_off[m], 6) for m in pick],
                               P_A=[num(holds[m], 6) for m in pick]),
                )
                block[f"Delta={TS_NAMES[k]}/r={r}"] = entry
        out[medium] = block
    return out


# ---------------------------------------------------------------- reader 3, neutral phase
def coherence_track(dynamics, r, medium, d, singlet, b_label, counts_early, long_counts):
    """A's coherence <vac|rho_A|up> for A in (up + vac)/sqrt 2, B fixed; early every count, then stroboscopic."""
    cu_comps = components(r, medium, d, singlet, a=UP, b=b_label)
    cv_comps = components(r, medium, d, singlet, a=VAC, b=b_label)
    cu, cv = Copy(dynamics, cu_comps, "brickwork"), Copy(dynamics, cv_comps, "brickwork")
    require(cu.T == cv.T, "one period")
    pu, pv = cu.vector(cu_comps), cv.vector(cv_comps)
    pairs = []
    for nv, w in enumerate(cv.words):
        if w[0] != VAC:
            continue
        wu = (UP,) + w[1:]
        if wu in cu.index:
            nu = cu.index[wu]
            require(np.max(abs(cu.readings[nu] - cv.readings[nv])) < 1e-9, "same readings in both branches")
            pairs.append((nu, nv))
    require(pairs, "the branches share a rest")
    iu = np.array([p[0] for p in pairs], int)
    iv = np.array([p[1] for p in pairs], int)
    early = []
    xu, xv = pu.copy(), pv.copy()
    early.append(0.5 * np.sum(xv[iv] * np.conj(xu[iu])))
    for n in range(1, counts_early + 1):
        xu, xv = cu.step(xu, n), cv.step(xv, n)
        early.append(0.5 * np.sum(xv[iv] * np.conj(xu[iu])))
    eu, Zu = cu.spectrum()
    ev, Zv = cv.spectrum()
    au, av = Zu.conj().T @ pu, Zv.conj().T @ pv
    M = long_counts // cu.T + 1
    long = np.empty(M, complex)
    step = 1 << 12
    for lo in range(0, M, step):
        m = np.arange(lo, min(M, lo + step))
        Xu = Zu[iu] @ (au[:, None] * np.exp(-1j * np.outer(eu, m)))
        Xv = Zv[iv] @ (av[:, None] * np.exp(-1j * np.outer(ev, m)))
        long[lo : lo + len(m)] = 0.5 * np.sum(Xv * np.conj(Xu), axis=0)
    return np.array(early), long, cu.T


def neutral(dynamics, singlet):
    out = {}
    for medium in ("vacancy", "lower", "colour", "upper"):
        block = {}
        for k in TS:
            d = delta_of(k)
            for r in RS:
                ep, lp, T = coherence_track(dynamics, r, medium, d, singlet, UP, r + 6, NEUTRAL_LONG)
                ea, la, _ = coherence_track(dynamics, r, medium, d, singlet, MEDIUM_LABEL[medium], r + 6, NEUTRAL_LONG)
                diff_early = abs(ep - ea)
                front = next((n for n, x in enumerate(diff_early) if x > 1e-12), None)
                cone = r if r % 2 == 1 else r + 1
                diff_long = abs(lp - la)
                entry = dict(
                    Delta=num(d), front_count=front, light_cone_count=cone,
                    early_abs_difference=[num(x, 6) for x in diff_early],
                    long_window_counts=NEUTRAL_LONG, mean_abs_difference=num(diff_long.mean()),
                    max_abs_difference=num(diff_long.max()),
                    min_abs_c_absent=num(abs(la).min()), mean_abs_c_absent=num(abs(la).mean()),
                    min_abs_c_present=num(abs(lp).min()), mean_abs_c_present=num(abs(lp).mean()),
                    phase_rate_per_count=None,
                )
                if abs(la).min() > 0.1 and abs(lp).min() > 0.1:
                    phi = np.unwrap(np.angle(lp / la))
                    entry["phase_rate_per_count"] = num(np.polyfit(np.arange(len(phi)) * T, phi, 1)[0])
                    entry["phase_final"] = num(phi[-1])
                block[f"Delta={TS_NAMES[k]}/r={r}"] = entry
        out[medium] = block
    return out


# ---------------------------------------------------------------- reader 4, first arrival
def record_distribution(copy, psi, home):
    """Distribution of a home's own record: its label and its outward reading on its path link."""
    p = abs(psi) ** 2
    out = {}
    for n, w in enumerate(copy.words):
        reading = copy.readings[n][0] if home == 0 else -copy.readings[n][copy.r - 1]
        key = (w[home], round(float(reading), 9))
        out[key] = out.get(key, 0.0) + p[n]
    return out


def tv(p1, p2):
    return 0.5 * sum(abs(p1.get(x, 0.0) - p2.get(x, 0.0)) for x in set(p1) | set(p2))


def first_arrival(dynamics, singlet):
    out = {}
    for medium in MEDIA:
        for order in ORDERS:
            for variant, k, price_on in (("Delta=3pi/8", 24, True), ("Delta=0", 0, True), ("price off", 24, False)):
                rows = {}
                for r in rs_for(medium):
                    pred_b = r if order == "brickwork" else r * r - r + 1
                    pred_a = (r if r % 2 == 1 else r + 1) if order == "brickwork" else r
                    horizon = max(pred_a, pred_b) + 3
                    res = {}
                    for direction, home, which, labs in (("B", r, "a", (UP, VAC)), ("A", 0, "b", (LOW, VAC))):
                        cps = []
                        for lab in labs:
                            comps = components(r, medium, delta_of(k), singlet, **{which: lab})
                            c = Copy(dynamics, comps, order, price_on=price_on)
                            cps.append((c, c.vector(comps)))
                        psis, first = [p for _, p in cps], None
                        for n in range(1, horizon + 1):
                            psis = [c.step(p, n) for (c, _), p in zip(cps, psis)]
                            if tv(record_distribution(cps[0][0], psis[0], home),
                                  record_distribution(cps[1][0], psis[1], home)) > 1e-12:
                                first = n
                                break
                        res[direction] = first
                    rows[f"r={r}"] = dict(B_depends_on_A=res["B"], predicted_B=pred_b,
                                          A_depends_on_B=res["A"], predicted_A=pred_a,
                                          F1=bool(res["B"] == pred_b and res["A"] == pred_a))
                out[f"{medium}/{order}/{variant}"] = rows
    return out


# ---------------------------------------------------------------- controls
def blank(dynamics, singlet):
    """K1 as amended before any result."""
    worst_single, worst_lower, cases = 0.0, 0.0, 0
    for k in TS:
        d = delta_of(k)
        for r in RS:
            for medium, lab in (("upper", UP), ("lower", LOW)):
                comps = components(r, medium, d, singlet, a=lab, b=lab)
                c = Copy(dynamics, comps, "brickwork")
                require(len(c.words) == 1, "one word")
                psi = c.vector(comps)
                for n in range(1, 33):
                    psi = c.step(psi, n)
                    worst_single = max(worst_single, abs(1 - abs(psi[0]) ** 2))
                cases += 1
            for medium in ("vacancy", "colour"):
                comps = components(r, medium, d, singlet, a=UP, b=UP)
                c = Copy(dynamics, comps, "brickwork")
                require(not any(LOW in w for w in c.words), "no lower in the inventory")
                psi = c.vector(comps)
                for n in range(1, 65):
                    psi = c.step(psi, n)
                    p = sum(abs(psi[i]) ** 2 for i, w in enumerate(c.words) if w[0] == LOW)
                    worst_lower = max(worst_lower, p)
                cases += 1
    return dict(cases=cases, one_word_media_max_launch_loss=num(worst_single),
                vacancy_colour_max_P_A_holds_lower=num(worst_lower),
                passed=bool(worst_single <= 1e-12 and worst_lower <= 1e-15))


def ladder():
    """K2: the supplied ladder of weak_currents B3 extended to a chain; one exponential per count."""
    out = {}
    for M in LADDER_M:
        rows, J, eps_end = [], {}, {}
        for r in RS:
            n = r + 1
            H = np.zeros((n, n))
            for i in range(1, n - 1):
                H[i, i] = M
            for i in range(n - 1):
                H[i, i + 1] = H[i + 1, i] = -G
            Tm, Z = schur(expm(-1j * H), output="complex")
            eps = -np.angle(np.diag(Tm))
            e0, ef = np.zeros(n, complex), np.zeros(n, complex)
            e0[-1], ef[0] = 1, 1
            wi, wf = abs(Z.conj().T @ e0) ** 2, abs(Z.conj().T @ ef) ** 2
            j1, j2 = sorted(int(j) for j in np.argsort(-(wi + wf), kind="stable")[:2])
            di = wrap(eps[j1] - eps[j2])
            res = bool(wi[j1] + wi[j2] >= RESOLVED and wf[j1] + wf[j2] >= RESOLVED)
            J[r], eps_end[r] = abs(di) / 2, wrap(eps[j2] + di / 2)
            row = dict(r=r, resolved=res, launch_weight=num(wi[j1] + wi[j2], 8), target_weight=num(wf[j1] + wf[j2], 8),
                       J_eff_per_count=num(J[r]), pair_mean_energy=num(eps_end[r]))
            if r >= 2 and res:
                counts, _ = window_for(J[r])
                a = Z.conj().T @ e0
                coef = np.conj(Z.conj().T @ ef) * a
                restored = np.empty(counts + 1)
                for lo in range(0, counts + 1, 1 << 14):
                    m = np.arange(lo, min(counts + 1, lo + (1 << 14)))
                    restored[lo : lo + len(m)] = abs(coef @ np.exp(-1j * np.outer(eps, m))) ** 2
                fp = fourier_peak(restored, 1)
                row.update(window_counts=counts, max_P_restored=num(restored.max()),
                           fourier_omega_per_count=None if fp is None else num(fp["omega_per_count"]),
                           twice_spectral_J=num(2 * J[r]))
            rows.append(row)
        rr = list(range(2, 9))
        f = fit_forms(rr, [J[r] for r in rr])
        kM = math.acosh((M - eps_end[8]) / (2 * G))
        passed = bool(all(x["resolved"] for x in rows[1:]) and f["max_rel"] <= 0.10
                      and abs(f["rate"] - kM) <= 0.10 * kM and f["rms_e"] < f["rms_p"])
        out[f"M={M}"] = dict(rows=rows, exponential_rate_per_link=num(f["rate"]), exponential_rms_ln=num(f["rms_e"]),
                             exponential_max_relative_residual=num(f["max_rel"]), power_law_rms_ln=num(f["rms_p"]),
                             kappa_M=num(kM), passed=passed)
    out["passed"] = all(v["passed"] for v in out.values())
    return out


def simultaneous(dynamics, singlet):
    """K3: the counterfactual single exponential of overlapping contacts at r = 2, upper medium."""
    out = {}
    for name, k in (("readings 0 (weak_currents)", None), ("barrier at Delta = 3pi/8", 24)):
        if k is None:
            comps = adjust(components(2, "upper", 0.0, singlet), [0, 0])
        else:
            comps = components(2, "upper", delta_of(k), singlet)
        for order in ORDERS:
            c = Copy(dynamics, comps, order)
            tgt = exchanged(comps)[0][1]
            sim = c.sec.simultaneous(1)[tgt]
            psi = c.step(c.vector(comps), 1)
            layered = float(abs(psi[c.index[tgt]]) ** 2)
            out[f"{name}/{order}"] = dict(simultaneous_count_1=num(sim), layered_count_1=num(layered),
                                          passed=bool(sim > 1e-6 and layered == 0.0))
    out["passed"] = all(v["passed"] for v in out.values())
    return out


# ---------------------------------------------------------------- part D, one archived path
def shot_label(key):
    """Label of the shot-0 basis read (the producer's sampler rule); the archive stores only its charge."""
    for trial in range(256):
        msg = b"reciprocal-seam-electric-stock\0" + pack("<QQQQ", SEED, 0, key, trial)
        byte = sha256(msg).digest()[0]
        if byte != 255:
            return 1 + byte % 5
    raise ValueError("sampler retry limit")


def archived(dynamics, run):
    sys.path.insert(0, str(V4))
    import audit_sources  # noqa: E402
    from markers import SIZE, Window, shot_charge  # noqa: E402
    from regions import paths  # noqa: E402

    require(Path(audit_sources.WEB).resolve() == WEB.resolve() and audit_sources.MANIFEST == MANIFEST, "web receipts")
    marks = json.loads((WEB / "markers.json").read_bytes())
    regions = json.loads((WEB / "regions.json").read_bytes())
    require(marks["manifest_sha256"] == MANIFEST and regions["manifest_sha256"] == MANIFEST, "receipt manifests")
    require(regions["markers_sha256"] == digest(WEB / "markers.json"), "regions read these markers")
    w = Window(run, 0)
    hashes = {k: sha256(b.tobytes()).hexdigest() for k, b in w.buffers.items()}
    require(hashes == marks["windows"][0]["input_sha256"], "window 0 inputs")
    q = w.e[:, 6]
    traces = sha256()
    chosen, count = None, 0
    for route, homes in paths(w):
        pattern = q[homes[1:]].tolist()
        traces.update(np.array([len(homes), *(w.start + j for j in homes), *pattern], "<i4").tobytes())
        count += 1
        if chosen is None and sorted([int(q[homes[1]]), int(q[homes[-1]])]) == [-3, 0]:
            chosen = dict(route=route, homes=list(homes), index=count)
    require(traces.hexdigest() == regions["windows"][0]["paths_sha256"], "published path enumeration")
    head = dict(window=dict(first_row=0, rows=SIZE, input_sha256=hashes, paths_sha256=traces.hexdigest()),
                paths_enumerated=count)
    if chosen is None:
        return dict(found=False, **head)
    route, homes = chosen["route"], chosen["homes"]
    partner, line = homes[0], homes[1:]
    links = []
    for i, (x, s) in enumerate(route[1:]):
        require(x == line[i], "route follows the path")
        end = w.edge(x, s)
        require(end is not None and end[0] == line[i + 1], "enrolled path link")
        require(int(w.r[x, 4 + s]) >> 4 == 0 and int(w.e[x, s]) == 0, "quiet bridge reads zero")
        links.append(dict(rows=[w.start + x, w.start + line[i + 1]], rank=int(w.ranks[x, s])))
    if int(q[line[0]]) != 0:  # A is the upper end
        line = line[::-1]
        links = [dict(rows=lk["rows"][::-1], rank=lk["rank"]) for lk in links[::-1]]
    r = len(line) - 1
    labels, kinds = [], []
    for x in line:
        kind, c = int(w.r[x, 2]), int(q[x])
        kinds.append("strict member" if kind == 2 else "held single")
        if kind == 2:
            require(c in (0, -3) and x == homes[1], "strict member charge")
            labels.append(UP if c == 0 else LOW)
        else:
            require(kind == 1 and w.r[x, 0] == w.r[x, 1] == 1, "held single")
            lab = shot_label(int(w.keys[x]))
            require(Q[lab] == c == shot_charge(int(w.keys[x])), "sampler label carries the stored charge")
            labels.append(lab)
    require(labels[0] == UP and labels[-1] == LOW, "upper and lower ends")
    ranked = sorted(range(r), key=lambda i: (links[i]["rank"], i))
    edges = [(i, i + 1) for i in ranked]
    word = tuple(labels)
    result = dict(
        found=True, **head, enumeration_index=chosen["index"], strict_partner_row=w.start + partner,
        rows=[w.start + x for x in line], offsets=[int(w.keys[x]) for x in line], kinds=kinds,
        labels=[NAMES[x] for x in labels], label_codes=list(word), settled_charges_thirds=[int(q[x]) for x in line],
        links=links, priority_links=ranked, separation_r=r,
        source_sha256=sha256(b"".join(buf[line].tobytes() for buf in w.buffers.values())).hexdigest(),
    )
    readings = {}
    variants = [("archived field", np.zeros(r))]
    variants += [(f"barrier Delta={TS_NAMES[k]}", 1.5 + barrier(r, "upper", delta_of(k))) for k in TS]
    for name, E in variants:
        comps = [(1.0 + 0j, word, tuple(float(e) for e in E))]
        c = Copy(dynamics, comps, edges=edges)
        psi0, tgt = c.vector(comps), c.vector(exchanged(comps))
        pp = probe_pair(c, psi0, tgt)
        counts, need = window_for(pp["J"] if pp["resolved"] else None)
        counts += (-counts) % c.T
        a_words = [n for n, x in enumerate(c.words) if x[0] == word[-1]]
        restored, launch, holds = series(c, psi0, tgt, a_words, counts)
        fp = fourier_peak(restored, c.T)
        gap = float(c.price[c.index[exchanged(comps)[0][1]]] - c.price[c.index[word]])
        readings[name] = dict(
            readings=[num(e) for e in E], exchanged_minus_launch_price_per_count=num(gap), period_counts=c.T,
            window_counts=counts, ten_exchange_periods_in_window=bool(need is not None and need <= counts),
            pair=dict(resolved=pp["resolved"], launch_weight=num(pp["launch_weight"], 8),
                      target_weight=num(pp["target_weight"], 8), J_eff_per_count=num(pp["J"])),
            max_P_restored=num(restored.max()), mean_P_displaced=num((holds - restored).mean()),
            mean_P_medium=num((1 - launch - restored).mean()), max_P_A=num(holds.max()),
            fourier_omega_per_count=None if fp is None else num(fp["omega_per_count"]),
            W2_conditions=bool(pp["resolved"] and restored.max() >= 0.9 and (holds - restored).mean() <= 0.05
                               and (1 - launch - restored).mean() <= 0.05),
        )
    result["releases"] = readings
    return result


# ---------------------------------------------------------------- labels
LEVELS = {
    "substrate": "1 Substrate: what survives repair? Defects of the native screen (labels, repairs, links, cells, "
    "face values) and the operations that could change them, read directly or through supplied probes.",
    "effective_field": "2a Effective quantum fields: what can a detector distinguish? Readings of named observers "
    "on their own clocks, and the effective field description that accounts for them.",
    "consensus_geometry": "2b Emergent consensus universe: what do we call objective reality? The history the "
    "observers agree on and the spacetime geometry they can reconstruct together.",
}
LEVEL_SOURCES = ("The three questions of the Collider manual (docs/LSS/manual.js) and the RER note "
                 "INTERPRETATION_AND_TERMS.md, section What an experiment tests.")
SCOPES = {
    "one observer": "a named home reading its own records on its own matched counts",
    "several observers": "a comparison of named observers' records, or of copies that differ in a preparation",
    "shared record": "an event the observers' records agree happened; none is read here",
}
PROVENANCE = {
    "archived history": "read from the release",
    "prepared follow-up": "a prediction for a fresh copy of the law with supplied readings; predicted, not recorded",
    "declared code": "fixed by the registered law, including finite implications of its pieces",
    "supplied apparatus": "a calculation on supplied inputs that tests a reader; neither the law nor an observer's record",
}
DICTIONARY = ("Dictionary premise (supplied, neither derived nor measured here): the weak labels upper 4 and lower 5 "
              "are the two components of a weak-doublet field in the observers' effective description, and the swap "
              "terms are that field's charged and neutral currents.")
SUPPLIED = ["path geometry and separations", "probe labels", "media", "priority order (brickwork or sequential)",
            "link readings 3/2 + x_k and the detuning offsets", "balancing exterior by Gauss",
            "singlet placement on the medium homes"]


def mark(block, level, scope, provenance, supplied=None, **notes):
    block["level"] = level
    block["scope"] = scope
    block["provenance"] = provenance
    if supplied:
        block["supplied_not_an_observer_record"] = supplied
    block.update(notes)
    return block


# ---------------------------------------------------------------- criteria
def criteria(analysis, ts, fa, nt, k4_raw, reversal, engine, k1, k2, k3, part_d):
    w2 = {}
    for medium, block in ts.items():
        for k in GAP_CENTRES:
            keys = [f"Delta={TS_NAMES[k]}/r={r}" for r in rs_for(medium) if r >= 2]
            w2[f"{medium}/Delta={TS_NAMES[k]}"] = dict(
                holds=all(block[x]["W2"] for x in keys),
                failing_r=[int(x.split("/r=")[1]) for x in keys if not block[x]["W2"]],
            )
    f1 = {key: all(v["F1"] for v in rows.values()) for key, rows in fa.items()}
    n1 = {}
    for medium, block in nt.items():
        falloff = {}
        for k in TS:
            rates = [block[f"Delta={TS_NAMES[k]}/r={r}"]["phase_rate_per_count"] for r in range(2, 9)]
            if all(x is not None and x != 0 for x in rates):
                f = fit_forms(list(range(2, 9)), [abs(x) for x in rates])
                falloff[TS_NAMES[k]] = dict(exponential_rate=num(f["rate"]), exponential_rms_ln=num(f["rms_e"]),
                                            power_law_rms_ln=num(f["rms_p"]),
                                            exponential_preferred=bool(f["rms_e"] < f["rms_p"]))
        n1[medium] = dict(
            front_equals_light_cone=all(v["front_count"] == v["light_cone_count"] for v in block.values()
                                        if v["front_count"] is not None),
            front_before_light_cone=[x for x, v in block.items()
                                     if v["front_count"] is not None and v["front_count"] < v["light_cone_count"]],
            no_front_within_r_plus_6=[x for x, v in block.items() if v["front_count"] is None],
            phase_rate_defined=[x for x, v in block.items() if v["phase_rate_per_count"] is not None],
            phase_rate_fall_off_r_2_8=falloff,
        )
    n1["upper"]["built_in_blank_exact_zero"] = all(v["max_abs_difference"] == 0 for v in nt["upper"].values())
    worst_k4 = max(v["max_quasi_energy_change_over_Delta"] for b in k4_raw.values() for v in b.values())
    k4 = dict(
        readings_independent_of_Delta=bool(worst_k4 <= 1e-12),
        max_quasi_energy_change=num(worst_k4),
        prediction_pair_unresolved_r_ge_3={m: all(not v["pair"]["resolved"] for x, v in b.items() if int(x[2:]) >= 3)
                                           for m, b in k4_raw.items()},
        prediction_mean_P_displaced_above_0_05_r_ge_3={
            m: all(v["mean_P_displaced"] > 0.05 for x, v in b.items() if int(x[2:]) >= 3) for m, b in k4_raw.items()},
        mean_P_medium_above_0_05_r_ge_3={
            m: all(v["mean_P_medium"] > 0.05 for x, v in b.items() if int(x[2:]) >= 3) for m, b in k4_raw.items()},
    )
    k4["passed"] = k4["readings_independent_of_Delta"]
    k5 = dict(max_quasi_energy_difference=num(max(reversal.values())),
              passed=bool(max(reversal.values()) <= 1e-12),
              per_case={key: num(v) for key, v in reversal.items()})
    controls_pass = bool(k1["passed"] and k2["passed"] and k3["passed"] and k4["passed"] and k5["passed"]
                         and engine["passed"])
    vac = analysis["vacancy/brickwork"]
    w2_vac = any(w2[f"vacancy/Delta={TS_NAMES[k]}"]["holds"] for k in GAP_CENTRES)
    w3_vac = vac["summary"]["W3_exponential_preferred"] > 0
    arch = part_d.get("releases", {}) if part_d.get("found") else {}
    w2_arch = any(v["W2_conditions"] for v in arch.values())
    nvac = n1["vacancy"]
    z_vac = bool(nvac["front_before_light_cone"]) or any(
        v["exponential_preferred"] for v in nvac["phase_rate_fall_off_r_2_8"].values())
    points = dict(
        W_charged=dict(
            clause="Controlled response",
            vacancy_medium=dict(W2=w2_vac, W3_exponential_somewhere=w3_vac),
            archived_path=dict(W2_conditions_on_any_release=w2_arch,
                               note="one path: W3 needs a fall-off over r and is not available on one path"),
            controls_pass=controls_pass,
            proposed=bool(controls_pass and w2_vac and w3_vac),
        ),
        Z=dict(clause="Controlled response", vacancy_front_before_light_cone=nvac["front_before_light_cone"],
               vacancy_phase_rate_defined=nvac["phase_rate_defined"],
               vacancy_phase_rate_fall_off=nvac["phase_rate_fall_off_r_2_8"],
               archived_path="the neutral reader is not part of part D; not available there",
               proposed=bool(controls_pass and z_vac)),
    )
    return dict(W2=w2, F1=f1, F1_all=all(f1.values()), N1=n1, K4=k4, K5=k5, controls_pass=controls_pass,
                points=points)


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--rer", type=Path,
                    default=Path(os.environ.get("RER") or COLLIDER.parent / "reverse-engineering-reality"),
                    help="research checkout (default: $RER, else reverse-engineering-reality beside the Collider)")
    ap.add_argument("--source", type=Path, default=Path(os.environ["SOURCE"]) if os.environ.get("SOURCE") else None,
                    help="observation folder level202-r13952 of the run (default: $SOURCE)")
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    require(args.source is not None, "set SOURCE or --source to the observation folder")
    rer = args.rer.resolve()
    require((rer / "model/candidate_laws/reciprocal_seam_v4/dynamics.py").is_file(), "research checkout at RER")
    require(digest(args.source / "manifest.json") == MANIFEST, "manifest digest")
    sys.path.insert(0, str(rer))
    from model.candidate_laws.reciprocal_seam import electric
    from model.candidate_laws.reciprocal_seam_v4 import dynamics

    require(tuple(electric.CHARGE_THIRDS[:6]) == Q and dynamics.RATE == G and dynamics.PHASE_DENOMINATOR == 108,
            "declared charges, rate and price")
    singlet, imprint = singlet_amplitudes(electric)

    engine = validate(dynamics, singlet)
    blocks, reversal = scan(dynamics, singlet)
    analysis = analyse(blocks)
    k4_raw = price_off(dynamics, singlet)
    ts = time_series(dynamics, singlet, blocks)
    nt = neutral(dynamics, singlet)
    fa = first_arrival(dynamics, singlet)
    k1 = blank(dynamics, singlet)
    k2 = ladder()
    k3 = simultaneous(dynamics, singlet)
    part_d = archived(dynamics, args.source)
    crit = criteria(analysis, ts, fa, nt, k4_raw, reversal, engine, k1, k2, k3, part_d)

    imported = sorted({
        str(Path(m.__file__).resolve().relative_to(rer))
        for m in list(sys.modules.values())
        if getattr(m, "__file__", None) and Path(m.__file__).resolve().is_relative_to(rer)
    })
    local = sorted({
        str(Path(m.__file__).resolve().relative_to(COLLIDER))
        for m in list(sys.modules.values())
        if getattr(m, "__file__", None) and Path(m.__file__).resolve().is_relative_to(COLLIDER)
        and Path(m.__file__).resolve() != Path(__file__).resolve()
    } | {"docs/LSS/data/reciprocal_seam_v4/markers.json", "docs/LSS/data/reciprocal_seam_v4/regions.json"})
    rer_files = {f: digest(rer / f) for f in imported}
    require(all(blob_digest(rer, f) == h for f, h in rer_files.items()), "imported research files match the pinned commit")
    result = dict(
        experiment="weak_range",
        law="reciprocal_seam_v4",
        run=args.source.name,
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=SEED,
        shot=0,
        manifest_sha256=MANIFEST,
        rer_commit=RER_COMMIT,
        rer_commit_note="every imported research file is byte-identical to its blob at this commit",
        rer_sha256=rer_files,
        collider_sha256={f: digest(COLLIDER / f) for f in local},
        script_sha256=digest(Path(__file__)),
        method_section=f"NOTE.md from the line '{METHOD_START}' up to the line '{METHOD_END}', including the "
        "amendments marked after the audit",
        method_section_sha256=method_section(),
        archive_inputs={"manifest.json": MANIFEST,
                        **{f"material/{name}, rows 0-{part_d['window']['rows'] - 1}": h
                           for name, h in part_d["window"]["input_sha256"].items()}},
        environment=dict(python=".".join(map(str, sys.version_info[:3])), numpy=np.__version__,
                         scipy=scipy.__version__),
        what_this_tests="Level 1 (substrate): the long-count exchange of an upper and a lower probe across r "
        "intermediate homes under the registered layered update, on fresh copies with supplied readings. The vacancy "
        "medium is the vacuum of the specification; the upper, lower, colour and singlet media are matter media. "
        "Amended after the audit (B1): a mediator-like fall-off comes from the supplied barrier readings together with "
        "the brickwork priority, which act on the charged probe in every medium, the vacuum included; it is not a "
        "property of a matter medium. Level 2a only as a description under the dictionary premise. Level 2b is not "
        "tested.",
        levels=LEVELS, level_sources=LEVEL_SOURCES, scopes=SCOPES, provenance_classes=PROVENANCE,
        dictionary_premise=DICTIONARY,
        constants=dict(g=num(G), price_denominator=108, charges_thirds=list(Q), kappa_max_per_link=num(KAPPA_MAX),
                       range_bound_links=num(1 / KAPPA_MAX), Delta_k=list(KS), Delta_rule="Delta = k pi / 64",
                       time_series_Delta={TS_NAMES[k]: num(delta_of(k)) for k in TS}, resolved_weight=RESOLVED,
                       window_cap_counts=CAP, minimum_window_counts=MIN_WINDOW, J_floor=FLOOR,
                       end_coupling_zero_Delta=num(2 * math.sqrt(pi**2 - G**2)),
                       singlet=dict(amplitudes={f"{NAMES[a]},{NAMES[b]}": [num(v.real), num(v.imag)]
                                                for (a, b), v in sorted(singlet.items())},
                                    link_imprint_thirds={f"{NAMES[a]},{NAMES[b]}": v
                                                         for (a, b), v in sorted(imprint.items())},
                                    F0_thirds=str(F0))),
        prediction=mark(dict(
            band="per period of two counts the interior band of one mobile label at price Delta fills "
            "[2 Delta, 2 Delta + pi], half of the zone (g = pi/4)",
            evanescent_rate="kappa(eps) = 1/2 arccosh(1 - 2 cos(eps - 2 Delta - 2 g)) per link outside the band; "
            "largest ln(1 + sqrt 2) = 0.881374 at the gap centre",
            end_coupling="g |sin w| / w with w = sqrt(g^2 + Delta^2/4); zero at Delta = 6.0837",
            gap_condition_far_detuned="end levels in the gap for Delta in (pi/8, 5pi/8) modulo pi",
            first_arrival="B depends on A first at count r (brickwork) and r^2 - r + 1 (sequential toward A); "
            "A depends on B first at r (odd r) or r + 1 (even r) under brickwork and at r under the sequential order",
        ), "substrate", "several observers", "declared code"),
        engine_validation=mark(engine, "substrate", "several observers", "declared code",
                               ["integer link patterns", "barrier readings"]),
        spectral_scan=mark(dict(blocks=scan_json(blocks),
                                note="original probes; J_eff from the probe pair of the period operator; pair mean "
                                "quasi-energy per period measured from T times the launch price"),
                           "substrate", "several observers", "prepared follow-up", SUPPLIED),
        fall_off=mark(dict(by_preparation=analysis), "substrate", "several observers", "prepared follow-up", SUPPLIED,
                      rate_formula_provenance="declared code: the evanescent rate follows from the declared update"),
        time_series=mark(dict(by_medium=ts), "substrate", "several observers", "prepared follow-up", SUPPLIED,
                         scope_note="P_restored, P_displaced, P_launch, P_medium and W2 read the labels of all r + 1 "
                         "homes on one matched count: several observers compared on one count, not a shared record. "
                         "P_A is home A's own record (one observer). Amended after the audit (M3).",
                         P_A_note="P_A is declared in reader 1. No criterion on it was fixed before the results, and "
                         "it carries no point.",
                         P_lower_interior_note="Vacancy medium only, added after the audit (B1): the probability that "
                         "the lower sits on one of homes 1 to r - 1, over the same window. Several observers on one "
                         "count. No criterion, no point."),
        neutral_phase=mark(dict(by_medium=nt), "substrate", "several observers", "prepared follow-up",
                           SUPPLIED + ["the neutral superposition at A"],
                           scope_note="A's own coherence on each copy, compared across copies that differ at B"),
        first_arrival=mark(dict(by_preparation=fa), "substrate", "several observers", "prepared follow-up", SUPPLIED,
                           value_set_by="declared code: the layer rule (dynamics._layers; the RER note "
                           "reciprocal_seam_v4/SPEC.md, line 42)"),
        controls=dict(
            K1_blank=mark(k1, "substrate", "several observers", "prepared follow-up", SUPPLIED,
                          scope_note="the launch-word probability reads all homes on one matched count; P(A holds a "
                          "lower) is home A's own record. Amended after the audit (M3)."),
            K2_ladder_chain=mark(k2, "substrate", "several observers", "supplied apparatus",
                                 ["ladder chain H = diag(0, M, ..., M, 0) with hopping -g; it is not the law"]),
            K3_simultaneous=mark(k3, "substrate", "several observers", "supplied apparatus",
                                 ["simultaneous generator of overlapping contacts; it is not the law"]),
            K4_price_off=mark(dict(readings=k4_raw, evaluation=crit["K4"]), "substrate", "several observers",
                              "supplied apparatus", SUPPLIED + ["electric price removed"]),
            K5_reversal=mark(crit["K5"], "substrate", "several observers", "prepared follow-up",
                             SUPPLIED + ["mirrored readings"]),
            K6_engine=dict(passed=engine["passed"], level="substrate", scope="several observers",
                           provenance="declared code"),
        ),
        archived_path=mark(part_d, "substrate", "several observers", "archived history",
                           ["absolute field: archived values taken as absolute", "fresh-copy release",
                            "barrier readings for the variants", "isolation of the path from its exterior"],
                           release_provenance="prepared follow-up"),
        criteria=mark(dict(W2=crit["W2"], F1=crit["F1"], F1_all=crit["F1_all"], N1=crit["N1"],
                           controls_pass=crit["controls_pass"]),
                      "substrate", "several observers", "prepared follow-up", SUPPLIED),
        proposed_points=mark(crit["points"], "substrate", "several observers", "prepared follow-up", SUPPLIED,
                             note="proposal only; scores change only through RANKING.md after an independent audit"),
        effective_reading=mark(dict(
            status="description, not measured",
            dictionary_premise=DICTIONARY,
            statement="Under the dictionary premise a restored-medium exchange whose frequency falls as exp(-r/lambda) "
            "would read as a short-range coupling of range lambda links. The fall-off comes from the supplied barrier "
            "readings and the brickwork priority, and it is read on a J_eff reader whose positive control fails as "
            "fixed. The separations are homes on a supplied path, not ranges that observers measured.",
        ), "effective_field", "several observers", "prepared follow-up", ["dictionary premise"],
            provenance_note="prepared follow-up under the supplied dictionary premise; amended after the audit "
            "(minor finding 8)"),
        geometry_reading=dict(level="consensus_geometry", scope="several observers", provenance="not tested",
                              status="not tested",
                              statement="Separations are homes on a supplied path, not distances in the observers' "
                              "consensus geometry."),
    )
    args.out.write_text(dumps(result) + "\n")


if __name__ == "__main__":
    main()
