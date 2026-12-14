"""Independent check of weak_currents.json.

Every key number is recomputed by a different construction. The swap rule is typed
from SPEC.md, not imported from RER. Amplitudes use exact fractions. Lines use
eigendecompositions and bisection instead of matrix exponentials and grid
interpolation. The census is a second pass through the archive with memory maps
and a different reduction. The once-per-gateway port rule reads the other end's core
flag from a memory map, and the decision at the other end is found through
reverse.u8 instead of a search over the neighbour slots.

    python3 -B check_weak_currents.py weak_currents.json "$SOURCE" --rer "$RER" [--quick]
"""

import argparse
from fractions import Fraction as Fr
import gzip
from hashlib import sha256
import itertools
import json
from math import pi, sqrt
from pathlib import Path
import os
import sys

import numpy as np
from scipy.optimize import brentq, minimize_scalar
from scipy.stats import binomtest, chi2_contingency

Q = (0, 1, 1, 1, 0, -3)  # SPEC.md: thirds of e for vacancy and singles 1-5
VAC, UP, LOW = 0, 4, 5
G = pi / 4
N_OWNERS = 296040529


def ok(cond, msg):
    if not cond:
        raise SystemExit("CHECK FAILED: " + msg)
    print("ok  " + msg)


def spec_swap(a, b, e):
    """SPEC.md: S|a,b,E> = |b,a,E + q(b) - q(a)>."""
    return b, a, e + Q[b] - Q[a]


# ---------------------------------------------------------------- (a)
def check_fierz(res):
    f = res["fierz"]
    # A1 with Gaussian integers in plain Python
    sx = [[0, 1], [1, 0]]
    sy = [[0, -1j], [1j, 0]]
    sz = [[1, 0], [0, -1]]

    def kron(a, b):
        return [[a[i // 2][j // 2] * b[i % 2][j % 2] for j in range(4)] for i in range(4)]

    dot = [[sum(kron(s, s)[i][j] for s in (sx, sy, sz)) for j in range(4)] for i in range(4)]
    swap = [[1 if (i % 2, i // 2) == (j // 2, j % 2) else 0 for j in range(4)] for i in range(4)]
    ok(all((1 if i == j else 0) + dot[i][j] == 2 * swap[i][j] for i in range(4) for j in range(4)),
       "A1 swap = (1 + sigma.sigma)/2 in Gaussian integers")
    ok(f["A1_two_level_identity"], "A1 recorded")
    # Coefficients of I - S in J = sigma/2, in units of g: 2(I - S) = I - 2(J+J- + J-J+) - 4 J3J3 = I - 4 J.J
    sp_ = [[0, 1], [0, 0]]
    sm_ = [[0, 0], [1, 0]]
    lhs = [[2 * ((1 if i == j else 0) - swap[i][j]) for j in range(4)] for i in range(4)]
    ladder = [[(1 if i == j else 0) - 2 * (kron(sp_, sm_)[i][j] + kron(sm_, sp_)[i][j]) - kron(sz, sz)[i][j]
               for j in range(4)] for i in range(4)]
    cart = [[(1 if i == j else 0) - dot[i][j] for j in range(4)] for i in range(4)]
    lad = f["ladder_coefficients_in_units_of_g"]
    car = f["cartesian_coefficients_in_units_of_g"]
    ok(lhs == ladder == cart and lad == {"I": 0.5, "J+_a J-_b": -1.0, "J-_a J+_b": -1.0, "J3_a J3_b": -2.0}
       and car == {"I": 0.5, "J1_a J1_b": -2.0, "J2_a J2_b": -2.0, "J3_a J3_b": -2.0},
       "A1 ladder terms carry g, J3J3 carries 2g; each Cartesian component carries 2g")
    # A2: link shift of the charged terms from the SPEC rule
    ok(spec_swap(LOW, UP, 0)[2] == f["charged_link_shift_thirds"]["sigma+_a sigma-_b"] == 3
       and spec_swap(UP, LOW, 0)[2] == f["charged_link_shift_thirds"]["sigma-_a sigma+_b"] == -3,
       "A2 charged link shifts +3 and -3 from the SPEC rule")
    # A3: singlet and triplets of I - S, exact
    singlet = [0, 1, -1, 0]
    trip = [[1, 0, 0, 0], [0, 1, 1, 0], [0, 0, 0, 1]]
    app = lambda v: [sum(swap[i][j] * v[j] for j in range(4)) for i in range(4)]
    ok(app(singlet) == [-x for x in singlet] and all(app(t) == t for t in trip),
       "A3 S = -1 on the singlet and +1 on the triplet, so g(I-S) = 2g and 0")
    import mpmath as mp
    mp.mp.dps = 40
    pf = 2 * mp.sqrt((mp.pi / 4) ** 2 + mp.mpf(1) / 576)
    ok(abs(float(pf) - f["A3_pair_frequency_value"]) < 1e-11 and abs(float(pf) - 1.573005259) < 5e-10,
       f"A3 pair frequency 2 sqrt(g^2 + (1/24)^2) = {mp.nstr(pf, 15)}")
    # A4: a different orthonormal generator basis (seeded random), same identity
    rng = np.random.default_rng(20261214)
    n = 6
    herm = []
    for _ in range(35):
        m = rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n))
        m = m + m.conj().T
        herm.append(m - np.trace(m) / n * np.eye(n))
    vec = np.array([np.concatenate([m.real.ravel(), m.imag.ravel()]) for m in herm]).T
    qmat, _ = np.linalg.qr(vec)
    basis = []
    for k in range(35):
        v = qmat[:, k]
        m = (v[:36] + 1j * v[36:]).reshape(n, n)
        m = (m + m.conj().T) / 2
        basis.append(m)
    # Gram-Schmidt in the trace inner product, normalized to Tr(T T) = 2
    ortho = []
    for m in basis:
        for o in ortho:
            m = m - np.trace(o @ m).real / 2 * o
        m = m * sqrt(2 / np.trace(m @ m).real)
        ortho.append(m)
    gram = np.array([[np.trace(a @ b).real for b in ortho] for a in ortho])
    ok(np.max(abs(gram - 2 * np.eye(35))) < 1e-10, "A4 random generator basis is orthonormal")
    swap6 = np.zeros((36, 36))
    for i, j in itertools.product(range(n), repeat=2):
        swap6[n * i + j, n * j + i] = 1
    err = np.max(abs(swap6 - (np.eye(36) / n + 0.5 * sum(np.kron(m, m) for m in ortho))))
    ok(err < 1e-10 and res["fierz"]["A4_six_level_max_error"] < 1e-12,
       f"A4 six-level Fierz in an independent basis, error {err:.1e}")


# ---------------------------------------------------------------- (b)
def flip_eig(d, counts, g=G):
    h = np.array([[-d, -g], [-g, d]])
    w, v = np.linalg.eigh(h)
    out = []
    for n in counts:
        u = v @ np.diag(np.exp(-1j * n * w)) @ v.T
        out.append(abs(u[1, 0]) ** 2)
    return out


def check_line(res):
    ls = res["line_shape"]
    counts = range(1, 13)
    worst = 0.0
    for key, c in ls["classes"].items():
        for d, y in zip(c["d_grid"], c["line_mean_counts_1_12"]):
            worst = max(worst, abs(np.mean(flip_eig(d, counts)) - y))
    ok(worst < 1e-10, f"B1 every class line by eigendecomposition, max error {worst:.1e}")
    ok(sum(c["pairs"] for c in ls["classes"].values()) == 39, "B1 all 39 pairs in four classes")
    for p, q in zip(res["pairs"], ls["per_pair"], strict=True):
        f, dq = p["write_thirds"], p["exchange_change_thirds"]
        d = Fr(dq * (2 * f + dq), 216)
        assert abs(d) == Fr(1, 24) and abs(float(d) - q["d_if_prepared_seam_reads_0"]) < 1e-12, p["owners"]
        assert abs(2 * sqrt(G * G + float(d) ** 2) - q["pair_frequency_if_prepared_seam_reads_0"]) < 1e-11, p["owners"]
        assert q["centre_in_link_offset_thirds"] == -f - dq / 2, p["owners"]
    ok(True, "B5 all 39 pairs sit at |d| = 1/24 if the prepared seam reads zero, line centre half a charge quantum away")
    ok("no absolute balanced initialization" in res["electric_summary"]["reference"]
       and "prepared seam" in ls["seam_reference_premise"],
       "B5 the seam reference is named as a supplied premise")

    def l12(d):
        return float(np.mean(flip_eig(d, counts)))

    top = l12(0.0)
    hw = brentq(lambda x: l12(x) - top / 2, 0.3, 1.5)
    rd = ls["contact_fine_grid"]["line_mean_counts_1_12"]
    ok(abs(top - 0.5) < 1e-12 and abs(rd["half_width"] - hw) < 0.005 and abs(rd["centre"]) < 1e-9,
       f"B2 count-mean line: centre 0, half-width {hw:.6f} by bisection (grid {rd['half_width']:.6f}), ratio to g {hw / G:.4f}")
    ok(abs(hw / G - 1) < 0.15, "B2 half-width within 15 % of g")
    # long-count line: L = g^2 / (2 (g^2 + d^2)) at half maximum when d = g, exact in fractions for g = 1
    ok(Fr(1, 2 * (1 + 1)) == Fr(1, 4) and abs(ls["contact_fine_grid"]["line_long_counts"]["half_width"] - G) < 1e-4,
       "B2 long-count half-width equals g")
    # mediator ladder by eigendecomposition and a continuous maximum search
    m_ = 2.0

    def ladder(d):
        h = np.array([[-d, -G, 0], [-G, m_, -G], [0, -G, d]])
        w, v = np.linalg.eigh(h)
        a = []
        for n in counts:
            col = v @ (np.exp(-1j * n * w) * v[0])
            a.append(abs(col[1]) ** 2 + abs(col[2]) ** 2)
        return float(np.mean(a))

    side = minimize_scalar(lambda x: -ladder(x), bounds=(-3.0, -1.2), method="bounded")
    centre = minimize_scalar(lambda x: -ladder(x), bounds=(-0.5, 0.5), method="bounded")
    rec = ls["mediator_control"]["shifted_peaks_within_0_25_of_M"]
    ok(abs(abs(side.x) - m_) < 0.25 and -side.fun > ladder(centre.x) / 2 and any(abs(r - side.x) < 1 / 72 + 1e-9 for r in rec),
       f"B3 mediator control: side line at d = {side.x:.4f}, height {-side.fun:.4f}; recorded {rec}")
    # B4 blank from the SPEC rule: identical labels map a word to itself
    ok(all(spec_swap(a, a, e) == (a, a, e) for a in range(6) for e in range(-9, 10)), "B4 identical labels have a one-word orbit")
    ok(ls["B4_blank_max_flip"] == 0.0, "B4 recorded blank is zero")
    # largest per-count transfer: 1 at d = 0 (off the native grid), less on the native grid and at |d| = 1/24
    u = ls["unitarity"]
    native = sorted({abs(Fr(3 * (2 * e + 3), 216)) for e in range(-140, 140)})  # odd multiples of 1/72
    best = max((max(flip_eig(float(x), counts)), x) for x in native)
    ok(max(flip_eig(0.0, counts)) > 1 - 1e-12 and u["largest_transfer_counts_1_12_at_d_0"] == 1.0
       and best[1] == Fr(1, 72) and abs(best[0] - u["largest_transfer_counts_1_12_on_native_grid"]) < 1e-10
       and abs(u["native_grid_abs_d_of_largest_transfer"] - 1 / 72) < 1e-12
       and abs(max(flip_eig(1 / 24, counts)) - u["largest_transfer_counts_1_12_at_abs_d_1_24"]) < 1e-10,
       f"B5 transfer 1 only at d = 0; native grid at most {best[0]:.6f} (|d| = 1/72); "
       f"{max(flip_eig(1 / 24, counts)):.6f} at |d| = 1/24")


# ---------------------------------------------------------------- (c) law
def check_law(res):
    # Hand-built strict write from SPEC text: double at a, vacancy at b, collar coins 0 and 1.
    half = Fr(1, 2)
    f0 = 0
    state = {}
    for coin in (0, 1):
        for x, y, amp in ((UP, LOW, half), (LOW, UP, -half)):
            flux = f0 + (Q[x] - (-3))  # E' = E + Q(a)' - Q(a), the double carries -3
            state[(x, y, flux, coin)] = amp

    def corr(name, connected, st):
        tot = Fr(0)
        for (x, y, e, c), amp in st.items():
            for x2, y2 in itertools.product((UP, LOW), repeat=2):
                if Q[x2] + Q[y2] != Q[x] + Q[y]:
                    continue
                sa, sb = (1 if x == UP else -1), (1 if y == UP else -1)
                if name == "Z":
                    m = sa * sb if (x2, y2) == (x, y) else 0
                else:  # X X and Y Y on the anti-aligned sector both flip with coefficient +1
                    m = 1 if (x2, y2) == (y, x) and x != y else 0
                if not m:
                    continue
                if connected:
                    target = (x2, y2, e + Q[x2] - Q[x], c)
                    tot += st.get(target, 0) * m * amp
                else:
                    # matter only: same link and collar on both sides of the trace
                    target = (x2, y2, e, c)
                    tot += st.get(target, 0) * m * amp
        return tot

    conn = {k: corr(k, True, state) for k in "XYZ"}
    matt = {k: corr(k, False, state) for k in "XYZ"}
    law = res["isospin"]["C2_law_strict_pair"]
    ok(conn == {"X": -1, "Y": -1, "Z": -1} and all(law["connected"][k] == conn[k] for k in "XYZ"),
       "C2 connected reader on the strict write reads the singlet (-1,-1,-1)")
    ok(matt == {"X": 0, "Y": 0, "Z": -1} and all(law["matter_only"][k] == matt[k] for k in "XYZ"),
       "C2 matter-only reader reads (0,0,-1)")
    trip = {k: (v if k[0] != LOW else -v) for k, v in state.items()}
    tc = {k: corr(k, True, trip) for k in "XYZ"}
    ok(tc == {"X": 1, "Y": 1, "Z": -1} and {k: corr(k, False, trip) for k in "XYZ"} == {"X": 0, "Y": 0, "Z": -1},
       "C2 dressed triplet control reads (+1,+1,-1) connected and (0,0,-1) matter-only")
    # after the sharp read: each link outcome holds one word per coin, so X X and Y Y vanish
    outcomes = sorted({k[2] for k in state})
    ok(outcomes == [0, 3] and all(len({(k[0], k[1]) for k in state if k[2] == e}) == 1 for e in outcomes),
       "C2 sharp link read leaves one matter word per outcome: (0,0,-1)")


# ---------------------------------------------------------------- (d) and (e)
def check_reach(res):
    cr = res["charge_reach"]
    names = {0: "vacancy", 1: "colour 1", 2: "colour 2", 3: "colour 3", 4: "weak upper", 5: "weak lower"}
    inv = {v: k for k, v in names.items()}
    for row in cr["table"]:
        a, b = inv[row["a"]], inv[row["b"]]
        assert spec_swap(a, b, 0)[2] == row["link_change_thirds"] and Q[a] - Q[b] == row["charge_moved_a_to_b_thirds"]
    weak = {spec_swap(a, b, 0)[2] for a in (0, 4, 5) for b in (0, 4, 5) if a != b}
    ok(len(cr["table"]) == 30 and sorted(weak) == cr["weak_label_link_changes_thirds"] == [-3, 0, 3],
       "D1 30 ordered pairs; weak labels change the link by 0 or 3 thirds")
    # D2: the contact read from B (word |b, a>, outward reading -E) is the contact read from A.
    cases = 0
    for a, b in itertools.permutations((0, 4, 5), 2):
        for e in range(-9, 10):
            na, nb_, fa = spec_swap(a, b, e)
            mb, ma, fb = spec_swap(b, a, -e)
            assert (na, nb_, fa) == (ma, mb, -fb), (a, b, e)
            cases += 1
    # a broken orientation rule fails this test: a swap that ignored the reading side would differ
    broken = lambda a, b, e: (b, a, e + Q[b] + Q[a])
    assert any(broken(a, b, e) != (broken(b, a, -e)[1], broken(b, a, -e)[0], -broken(b, a, -e)[2])
               for a, b in itertools.permutations((0, 4, 5), 2) for e in range(-9, 10))
    ok(cases == cr["D2_orientation_cases"] == 114 and cr["D2_records_per_contact"] == [1]
       and cr["D2_example"]["-e from A to B, read from A"] == [4, 5, 3]
       and cr["D2_example"]["+e from B to A, read from B"] == [5, 4, -3],
       "D2 one record per contact in both orientations, 114 cases; a broken orientation rule fails the test")


def path_dynamics(r, medium, order, counts):
    owners = list(range(r + 1))
    labels = [UP] + [medium] * (r - 1) + [LOW]
    path = [(k, k + 1) for k in range(r)]
    edges = path[::-1] if order == "toward A first" else path
    # breadth-first orbit with the SPEC swap and outward link readings
    start = (tuple(labels), tuple([0] * r))
    seen = {start: 0}
    queue = [start]
    while queue:
        w, f = queue.pop(0)
        for (i, j) in edges:
            k = path.index((i, j))
            a, b, e = spec_swap(w[i], w[j], f[k])
            w2, f2 = list(w), list(f)
            w2[i], w2[j], f2[k] = a, b, e
            key = (tuple(w2), tuple(f2))
            if key not in seen:
                seen[key] = len(seen)
                queue.append(key)
    states = list(seen)
    dim = len(states)
    price = np.diag([sum(x * x for x in f) / 108 for _, f in states])

    def layer_unitary(active):
        h = price.copy()
        for (i, j) in active:
            k = path.index((i, j))
            for s, (w, f) in enumerate(states):
                a, b, e = spec_swap(w[i], w[j], f[k])
                w2, f2 = list(w), list(f)
                w2[i], w2[j], f2[k] = a, b, e
                t = seen[(tuple(w2), tuple(f2))]
                h[s, s] += G
                h[t, s] -= G
        val, vec = np.linalg.eigh(h)
        return vec @ np.diag(np.exp(-1j * val)) @ vec.conj().T

    # layers: each edge after the latest earlier edge sharing an end
    ready, layers = {}, []
    for (i, j) in edges:
        lay = max(ready.get(i, 0), ready.get(j, 0))
        if lay == len(layers):
            layers.append([])
        layers[lay].append((i, j))
        ready[i] = ready[j] = lay + 1
    units = [layer_unitary(l) for l in layers]
    target = tuple([LOW] + [medium] * (r - 1) + [UP])
    v = np.zeros(dim, complex)
    v[0] = 1
    probs = []
    for n in range(1, max(counts) + 1):
        v = units[(n - 1) % len(units)] @ v
        probs.append(sum(abs(v[s]) ** 2 for s, (w, _) in enumerate(states) if w == target))
    full = price.copy()
    for (i, j) in edges:
        k = path.index((i, j))
        for s, (w, f) in enumerate(states):
            a, b, e = spec_swap(w[i], w[j], f[k])
            w2, f2 = list(w), list(f)
            w2[i], w2[j], f2[k] = a, b, e
            full[s, s] += G
            full[seen[(tuple(w2), tuple(f2))], s] -= G
    val, vec = np.linalg.eigh(full)
    u = vec @ np.diag(np.exp(-1j * val)) @ vec.conj().T
    sim = sum(abs(u[s, 0]) ** 2 for s, (w, _) in enumerate(states) if w == target)
    return probs, sim, dim, states


def check_range(res):
    paths = res["range"]["paths"]
    levels, threefold = {}, {}
    for key, val in paths.items():
        r = int(key.split(",")[0][2:])
        medium = int(key.split(",")[1].split("=")[1])
        order = key.split(",")[2]
        probs, sim, dim, states = path_dynamics(r, medium, order, range(1, 13))
        err = max(abs(a - b) for a, b in zip(probs, val["exchange_probability_counts_1_12"]))
        assert err < 1e-10 and abs(sim - val["simultaneous_counterfactual_count_1"]) < 1e-10 and dim == val["words"], key
        if r > 1:
            assert probs[0] == 0.0, key
        # intermediate words from the check's own orbit; links in path order, recorded links in the order of the edges
        ends = (states[0][0], tuple([LOW] + [medium] * (r - 1) + [UP]))
        mine = {(w, f) for w, f in states if w not in ends}
        rec = {(tuple(x["word"]), tuple(x["links"][::-1] if order == "toward A first" else x["links"]))
               for x in val["intermediate_words"]}
        assert mine == rec and len(rec) == len(val["intermediate_words"]), key
        prices = {tuple(x["word"]): x["price"] for x in val["intermediate_words"]}
        assert all(abs(float(Fr(sum(x * x for x in f), 108)) - prices[w]) < 1e-11 for w, f in mine), key
        counts = {}
        for _, f in mine:
            counts[Fr(sum(x * x for x in f), 108)] = counts.get(Fr(sum(x * x for x in f), 108), 0) + 1
        assert max(counts.values(), default=0) == val["largest_degenerate_level"], key
        levels[key] = val["largest_degenerate_level"]
        if medium == VAC and r == 3:
            threefold[key] = sorted(str(k) for k, n in counts.items() if n == 3)
    ok(True, "R1-R3 all path dynamics rebuilt from the SPEC rule and eigendecompositions agree to 1e-10")
    ok(all(n == (0 if k.startswith("r=1,") else 1) for k, n in levels.items() if ",medium=4," in k) and len(threefold) == 2
       and all(v == ["1/12", "1/6"] for v in threefold.values()),
       f"R3 intermediate words, links and prices rebuilt by the check's own orbit; largest level of equal price "
       f"{levels}; the vacancy path with r = 3 has threefold levels at prices {threefold}")
    ok(paths["r=2,medium=4,toward A first"]["first_count_nonzero"] == 2 and paths["r=3,medium=4,toward A first"]["first_count_nonzero"] == 3,
       "R3 the exchange at separation r appears first at count r")
    one, sims = {}, {}
    for r in (1, 2, 3):
        probs, sim, _, _ = path_dynamics(r, UP, "toward A first", range(1, 13))
        one[r], sims[r] = probs[0], sim
        rec = res["range"]["first_arrival_upper_medium"][f"r={r}"]
        first = next(k for k, x in enumerate(probs, 1) if x > 1e-12)
        assert first == rec["count"] == r and abs(probs[r - 1] - rec["probability"]) < 1e-10, r
        assert abs(max(probs) - rec["largest_in_counts_1_12"]) < 1e-10, r
    ok(True, "R3 first-arrival counts and probabilities in an upper medium agree")
    rat = res["range"]["ratios"]
    for r in (2, 3):
        assert abs(one[r] / one[1] - rat["registered_update"][f"P({r})/P(1)"]) < 1e-12, r
        assert abs(sims[r] / sims[1] - rat["simultaneous_control"][f"P({r})/P(1)"]) < 1e-9, r
    ok(rat["registered_update"]["provenance"] == "declared code"
       and rat["simultaneous_control"]["provenance"] == "supplied apparatus",
       f"R1/R2 count-one probability ratios recomputed: registered {one[2] / one[1]:.3g}, {one[3] / one[1]:.3g}; "
       f"simultaneous {sims[2] / sims[1]:.6f}, {sims[3] / sims[1]:.6f}")


# ---------------------------------------------------------------- levels, scope and provenance
def check_levels(res):
    """Levels follow the Collider manual's three questions (docs/LSS/manual.js) and RER
    docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests."""
    allowed = {"substrate", "effective_field", "consensus_geometry"}
    ok(set(res["levels"]) == allowed and res["what_this_tests"].startswith("Level 1")
       and "manual.js" in res["level_sources"] and "what-an-experiment-tests" in res["level_sources"],
       "level dictionary, its sources and the what-this-tests line")
    ok("no weak mixing angle" in res["what_this_tests"] and "dictionary premise" in res["what_this_tests"]
       and res["dictionary_premise"].startswith("Dictionary premise"),
       "what-this-tests names the dictionary premise and predicts no weak angle")
    for key in ("fierz", "line_shape", "isospin", "charge_reach", "range"):
        assert res[key]["level"] == "substrate", key
        er = res[key]["effective_reading"]
        assert er["level"] == "effective_field" and er["status"] == "description, not measured", key
        assert er["dictionary_premise"] == res["dictionary_premise"], key
        assert "rho = 1" not in er["statement"] and "were 0" not in er["statement"], key
    assert res["range"]["geometry_reading"]["level"] == "consensus_geometry"
    assert all(p["level"] == "substrate" for p in res["pairs"])
    assert all(p["level"] == "substrate" for p in res["line_shape"]["per_pair"])
    if "archive_census" in res["isospin"]:
        assert res["isospin"]["archive_census"]["level"] == "substrate" and res["ports"]["level"] == "substrate"
    ok(True, "every reading carries a level; the five level-2a blocks are descriptions under the dictionary, not measurements")
    scopes = {"one observer", "several observers", "shared record"}
    prov = {"archived history", "prepared follow-up", "declared code", "supplied apparatus"}
    ok(set(res["scopes"]) == scopes and set(res["provenance_classes"]) == prov
       and "observer 0" not in res["observers_and_scope"] and "matched coupled copy" in res["observers_and_scope"],
       "scope and provenance dictionaries and the observers line")
    nodes = []

    def walk(node, path):
        if isinstance(node, dict):
            if "level" in node:
                nodes.append((path, node))
            for k, v in node.items():
                walk(v, f"{path}/{k}")
        elif isinstance(node, list):
            for i, v in enumerate(node):
                walk(v, f"{path}[{i}]")

    walk({k: v for k, v in res.items() if k != "levels"}, "")
    for path, node in nodes:
        assert node["level"] in allowed and node.get("scope") in scopes, path
        if path != "/isospin" and node.get("status") != "not tested":
            assert node.get("provenance") in prov, path
    ls, iso = res["line_shape"], res["isospin"]
    assert all(p["scope"] == "shared record" and p["provenance"] == "archived history"
               and "two matched copies" in p["scope_note"] for p in res["pairs"])
    assert res["fierz"]["provenance"] == res["charge_reach"]["provenance"] == "declared code"
    # M5: the line scan, the pair frequency and the range readings are finite implications of declared pieces
    assert ls["provenance"] == res["range"]["provenance"] == ls["pair_frequency"]["provenance"] == "declared code"
    assert all(c["provenance"] == "declared code" for c in ls["classes"].values())
    assert ls["unitarity"]["provenance"] == "declared code" and ls["unitarity"]["supplied_not_an_observer_record"]
    assert ls["pair_frequency"]["scope"] == ls["unitarity"]["scope"] == "one observer"
    assert any("sharp charge read" in s for s in ls["supplied_not_an_observer_record"])
    assert ls["mediator_control"]["provenance"] == "supplied apparatus"
    assert iso["C1_ideal_inputs"]["provenance"] == iso["C2_supplied_dressed_triplet_control"]["provenance"] == "supplied apparatus"
    assert iso["C2_law_strict_pair"]["provenance"] == "declared code"
    assert all(r["provenance"] == "declared code" for r in iso["C2_all_orientations_and_fields"].values())
    assert iso["C2_law_strict_pair"] == iso["C2_all_orientations_and_fields"]["double_at_a,F0=0"]
    assert "R3_adjoint_criterion" in res["range"] and res["range"]["R3_adjoint_criterion"].startswith("dropped")
    assert "can be met without an adjoint" in res["range"]["R3_adjoint_criterion"]
    if "archive_census" in iso:
        cen = iso["archive_census"]
        rd = cen["readings"]
        assert cen["provenance"] == "archived history"
        assert rd["totals.mirror_ok (C4)"]["scope"] == "shared record" and "could not fail" in rd["totals.mirror_ok (C4)"]["note"]
        assert rd["totals.sharp_ok (C5)"]["scope"] == "shared record"
        assert rd["pinned_table_trial0_corr"]["provenance"] == "declared code"
        assert "declared code" in rd["kappa_fits"]["value_set_by"] and "declared code" in cen["archive_reading"]["value_set_by"]
        assert "both strict endpoints share one joint outcome" in res["electric_summary"]["stock_read"]
        assert res["ports"]["provenance"] == "archived history"
    ok(True, f"{len(nodes)} labelled readings carry a scope and a provenance; supplied pieces are not observer records")


# ---------------------------------------------------------------- census
def kappa_from_cells(cells, where, corr, owns, helds, same, arm):
    """Slope of C on the table value T over the cells with T != 0, from the check's own cell counts."""
    sxy = sxx = 0.0
    n_cells = n_reads = 0
    chis = {1: 0.0, 0: 0.0, -1: 0.0}
    col = 1 if arm == 0 else 2
    for key in sorted(cells):
        ch, tr, ow, he, sa = where[key]
        if ow not in owns or he not in helds or sa != same:
            continue
        t = float(corr[ch, tr, ow, he, arm])
        n, e = cells[key][0], cells[key][col]
        if n == 0 or abs(t) <= 1e-9:
            continue
        c = 2 * e / n - 1
        sxy += n * c * t
        sxx += n * t * t
        n_cells += 1
        n_reads += n
        for k in chis:
            p = min(max((1 + k * t) / 2, 1e-9), 1 - 1e-9)
            chis[k] += (e - n * p) ** 2 / (n * p * (1 - p))
    return n_cells, n_reads, sxy / sxx, 1 / sqrt(sxx), chis


def check_census(res, run, quick, rows_limit=None):
    cen = res["isospin"].get("archive_census")
    ok(cen is not None, "census present")
    meta = json.loads((run / "manifest.json").read_bytes())
    ok(sha256((run / "manifest.json").read_bytes()).hexdigest() == res["manifest_sha256"], "manifest digest")
    if rows_limit is None:
        for name, h in cen["input_sha256"].items():
            rec = meta["files"][f"level202-r13952/material/{name}"]
            ok(rec["sha256"] == h and (run / "material" / name).stat().st_size == rec["bytes"], f"{name} digest and size match the manifest")
    summary = (run / "material/electric-summary.json").read_bytes()
    ok(sha256(summary).hexdigest() == res["electric_summary"]["sha256"]
       == meta["files"]["level202-r13952/material/electric-summary.json"]["sha256"], "electric summary digest")
    # binomial intervals by scipy for every recorded idle cell
    for arm in ("idle_trial_corrected_arm", "idle_trial_raw_arm"):
        for k, c in cen[arm].items():
            if c is None:
                continue
            eq = round((c["C"] + 1) / 2 * c["n"])
            ci = binomtest(eq, c["n"]).proportion_ci(0.95, method="wilson")
            assert abs(2 * ci.low - 1 - c["C_95"][0]) < 1e-9 and abs(2 * ci.high - 1 - c["C_95"][1]) < 1e-9, (arm, k)
    ok(True, "Wilson intervals recomputed with scipy")
    if quick:
        return
    total = N_OWNERS if rows_limit is None else rows_limit
    rows = np.memmap(run / "material/rows.u8", "u1", "r", shape=(N_OWNERS, 48))
    core = np.memmap(run / "material/core-mask.u8", "u1", "r", shape=(N_OWNERS,))
    nbr = np.memmap(run / "material/neighbors.u32", "<u4", "r", shape=(N_OWNERS, 3))
    rev = np.memmap(run / "material/reverse.u8", "u1", "r", shape=(N_OWNERS, 3))
    el = np.memmap(run / "material/electric.i8", "i1", "r", shape=(N_OWNERS, 8))
    pts = np.memmap(run / "material/ports.u8", "u1", "r", shape=(N_OWNERS, 3))
    table_idle = {}
    xy = {"raw": [0, 0], "corrected": [0, 0]}
    tot = dict(formed_core=0, active=0, partners_in_chunk=0, mirror_ok=0, sharp_ok=0)
    hist, once = {}, {}
    ends = same_dec = 0
    cells = {}
    chunk = res["isospin"]["archive_census"]["chunk_rows"]
    for start in range(0, total, chunk):
        stop = min(total, start + chunk)
        r = np.array(rows[start:stop])
        c = np.array(core[start:stop]).astype(bool)
        nb = np.array(nbr[start:stop])
        e6 = np.array(el[start:stop, 6]).astype(np.int16)
        pt = np.array(pts[start:stop])
        formed = c & (r[:, 2] == 2)
        tot["formed_core"] += int(np.count_nonzero(formed))
        sel = np.nonzero(formed & (r[:, 22] == 1) & (r[:, 47] == 1))[0]
        tot["active"] += len(sel)
        a = r[sel]
        own, held = np.divmod(a[:, 34], 4)[1], np.divmod(a[:, 34], 4)[0]
        same = a[:, 23] == a[:, 3]
        key = np.ravel_multi_index((a[:, 24], a[:, 29], own, held, same.astype(int)), (120, 157, 3, 3, 2))
        u, cnt = np.unique(key, return_counts=True)
        for kk, vv in zip(u, cnt):
            cells.setdefault(int(kk), [0, 0, 0])[0] += int(vv)
        for arm, col in (("raw", 35), ("corrected", 36)):
            eq = ((a[:, col] ^ (a[:, col] >> 1)) & 1) == 0
            idle = a[:, 29] == 0
            for x, y in itertools.product(range(3), repeat=2):
                m = idle & (own == x) & (held == y)
                t = table_idle.setdefault((arm, x, y), [0, 0])
                t[0] += int(np.count_nonzero(m))
                t[1] += int(np.count_nonzero(m & eq))
            mxy = own < 2
            xy[arm][0] += int(np.count_nonzero(mxy))
            xy[arm][1] += int(np.count_nonzero(mxy & eq))
            ue, ce = np.unique(key[eq], return_counts=True)
            for kk, vv in zip(ue, ce):
                cells[int(kk)][1 if arm == "raw" else 2] += int(vv)
        partner = nb[sel, a[:, 3]].astype(np.int64)
        inside = (partner >= start) & (partner < stop)
        tot["partners_in_chunk"] += int(np.count_nonzero(inside))
        pr = r[partner[inside] - start]
        ai = a[inside]
        expect_bits = ((ai[:, 35] >> 1) & 1) + 2 * ((ai[:, 36] >> 1) & 1)
        good = (pr[:, 2] == 2) & (pr[:, 45] == ai[:, 34] // 4) & (pr[:, 46] == expect_bits)
        good &= nb[partner[inside] - start, pr[:, 3]].astype(np.int64) == sel[inside] + start
        tot["mirror_ok"] += int(np.count_nonzero(good))
        pair_sum = e6[sel[inside]] + e6[partner[inside] - start]
        prod = e6[sel[inside]] * e6[partner[inside] - start]
        tot["sharp_ok"] += int(np.count_nonzero((pair_sum == -3) & (prod == 0)))
        # ports: every end, and once per gateway with the other end's core flag read from the memory map
        owners = np.nonzero(c)[0]
        g = r[owners, 4:7]
        rv = np.array(rev[start:stop])[owners]
        for s in range(3):
            v = g[:, s] != 255
            i = owners[v] + start
            j = nb[owners[v], s].astype(np.int64)
            dec = g[v, s] >> 4
            prt = pt[owners[v], s]
            code = dec.astype(np.int64) * 12 + prt
            u, cnt = np.unique(code, return_counts=True)
            for kk, vv in zip(u, cnt):
                hist[int(kk)] = hist.get(int(kk), 0) + int(vv)
            count_here = (j > i) | (np.asarray(core[j]) == 0)
            u, cnt = np.unique(code[count_here], return_counts=True)
            for kk, vv in zip(u, cnt):
                once[int(kk)] = once.get(int(kk), 0) + int(vv)
            # other end in this chunk and in the core: its reciprocal slot (reverse.u8) holds the same decision
            loc = j - start
            w = (loc >= 0) & (loc < stop - start)
            w[w] = c[loc[w]]
            back_slot = rv[v, s][w]
            jl = loc[w]
            other = r[jl, 4 + back_slot]
            points = nb[jl, back_slot].astype(np.int64) == i[w]
            ends += int(np.count_nonzero(w))
            same_dec += int(np.count_nonzero(points & (other != 255) & ((other >> 4) == dec[w])))
    for k in tot:
        ok(tot[k] == cen["totals"][k], f"census total {k} = {tot[k]}")
    axes = "XYZ"
    for (arm, x, y), (n, eq) in table_idle.items():
        rec = cen["idle_trial_corrected_arm" if arm == "corrected" else "idle_trial_raw_arm"][axes[x] + axes[y]]
        if rec is None:
            assert n == 0
            continue
        assert rec["n"] == n and abs(rec["C"] - (2 * eq / n - 1)) < 1e-12, (arm, x, y)
    ok(True, "idle 3x3 tables of both arms agree exactly")
    for arm in xy:
        rec = cen["all_trials_active_X_or_Y"][arm]
        ok(rec["n"] == xy[arm][0] and abs(rec["C"] - (2 * xy[arm][1] / xy[arm][0] - 1)) < 1e-12,
           f"all-trial X/Y active {arm}: n = {xy[arm][0]}, C = {2 * xy[arm][1] / xy[arm][0] - 1:+.5f}")
    ports = res["ports"]
    for name, h in (("both_ends", hist), ("once_per_gateway", once)):
        strict = [h.get(12 + k, 0) for k in range(12)]
        quiet = [h.get(k, 0) for k in range(12)]
        abst = [h.get(36 + k, 0) for k in range(12)]
        rec = ports[name]
        ok(strict == rec["strict"] and quiet == rec["quiet"] and abst == rec["abstained"], f"port histogram {name} agrees")
        used = [k for k in range(12) if strict[k] + quiet[k] > 0]
        chi2, pval, _, _ = chi2_contingency(np.array([[strict[k] for k in used], [quiet[k] for k in used]]))
        ok(used == rec["ports_used"] and abs(chi2 - rec["chi_square_strict_vs_quiet"]) < 1e-6 * max(1, chi2),
           f"port chi-square {name} over ports {used}: {chi2:.3f}, p = {pval:.3g}")
    sym = ports["decision_at_both_ends"]
    ok(ends == sym["core_core_gateway_ends_in_chunk"] and same_dec == sym["same_decision_at_the_other_end"] == ends,
       f"both ends of {ends:,} core-core gateway ends inside a chunk record one decision (found by reverse.u8)")
    # producer-rule fit from an independently parsed table
    raw = gzip.decompress(Path(res["_rer"], "model/candidate_laws/reciprocal_seam/coupled/tables.bin.gz").read_bytes())
    ok(sha256(raw).hexdigest() == res["rer_sha256_table_uncompressed"], "table digest")
    head = 8 + 20736 + 3600 + 60 + 120 + 1440
    corr = np.frombuffer(raw[head + 8 * 120 * 157 * 24 * 2:], "<f8").reshape(120, 157, 3, 3, 2)
    for ch in (30, 31):
        for k, arm in enumerate(("raw", "corrected")):
            rec = np.array(cen["pinned_table_trial0_corr"][str(ch)][arm])
            assert np.max(abs(rec - corr[ch, 0, :, :, k])) < 1e-11, (ch, arm)
    ok(np.max(abs(corr[30, 0, :, :, 1] + np.eye(3))) < 1e-12 and np.max(abs(corr[31, 0, :, :, 1] + np.eye(3))) < 1e-12,
       "pinned table, idle trial, corrected arm on core charts 30 and 31 is the singlet matrix -identity")
    for arm, col in (("raw", 1), ("corrected", 2)):
        x2, det_bad = 0.0, 0
        for k, v in cells.items():
            ch, tr, ow, he, sa = np.unravel_index(k, (120, 157, 3, 3, 2))
            c = corr[ch, tr, ow, he, 0 if arm == "raw" else 1] if ow == 2 and (sa == 1 or he == 2) else 0.0
            p = (1 + c) / 2
            if p < 1e-12 or p > 1 - 1e-12:
                det_bad += v[col] != round(p * v[0])
            else:
                x2 += (v[col] - v[0] * p) ** 2 / (v[0] * p * (1 - p))
        rec = cen["producer_rule_fit"][arm]
        ok(det_bad == rec["deterministic_violations"] and abs(x2 - rec["chi_square"]) < 1e-6 * max(1, x2),
           f"producer rule {arm}: chi-square {x2:.2f} over {rec['cells']} cells, deterministic violations {det_bad}")
    # kappa fits from the check's own cell counts
    where = {kk: tuple(int(x) for x in np.unravel_index(kk, (120, 157, 3, 3, 2))) for kk in cells}
    Z, X, Y = 2, 0, 1
    groups = {
        "own Z, held X or Y, route = formation partner": ({Z}, {X, Y}, 1),
        "own Z, held X or Y, other route": ({Z}, {X, Y}, 0),
        "own X or Y, held Z, route = formation partner": ({X, Y}, {Z}, 1),
        "own X or Y, held Z, other route": ({X, Y}, {Z}, 0),
    }
    for name, (owns, helds, s) in groups.items():
        for k_arm, arm in enumerate(("raw", "corrected")):
            n_cells, n_reads, kap, se, chis = kappa_from_cells(cells, where, corr, owns, helds, s, k_arm)
            rec = cen["kappa_fits"][name][arm]
            assert rec["cells"] == n_cells and rec["reads"] == n_reads, (name, arm)
            assert abs(rec["kappa"] - kap) < 1e-9 and abs(rec["kappa_standard_error"] - se) < 1e-9, (name, arm)
            for kk, v in chis.items():
                assert abs(rec["chi_square"][f"kappa = {kk}"]["chi_square"] - v) < 1e-6 * max(1, v), (name, arm, kk)
            print(f"ok  kappa {name}, {arm}: {kap:+.4f} +- {se:.4f} over {n_cells} cells, {n_reads:,} reads; "
                  f"chi-square at kappa 1, 0, -1: {chis[1]:.1f}, {chis[0]:.1f}, {chis[-1]:.1f}")
    # idle Z row by route
    for k_arm, arm in enumerate(("raw", "corrected")):
        col = 1 + k_arm
        for b in range(3):
            for s, route in ((1, "route = formation partner"), (0, "other route")):
                n = sum(v[0] for kk, v in cells.items() if where[kk][1:] == (0, 2, b, s))
                e = sum(v[col] for kk, v in cells.items() if where[kk][1:] == (0, 2, b, s))
                rec = cen["idle_Z_row_by_route"][arm][f"held {axes[b]}, {route}"]
                assert rec.get("n", 0) == n and (n == 0 or abs(rec["C"] - (2 * e / n - 1)) < 1e-12), (arm, b, s)
    ok(True, "idle Z row by route agrees in both arms")


def report_criteria(res):
    """Evaluate the predeclared census criteria of NOTE.md. A failed criterion is a result, not a check failure."""
    cen = res["isospin"]["archive_census"]
    idle = cen["idle_trial_corrected_arm"]
    verdict = lambda c: "pass" if c else "FAIL"
    off = [k for k in idle if k[0] != k[1]]
    print("criterion C3 idle corrected XX, YY within 0.1 of 0:",
          verdict(abs(idle["XX"]["C"]) <= 0.1 and abs(idle["YY"]["C"]) <= 0.1), idle["XX"]["C"], idle["YY"]["C"])
    print("criterion C3 idle corrected ZZ = -1:", verdict(idle["ZZ"]["C"] == -1.0), idle["ZZ"]["n"])
    print("criterion C3 idle corrected off-diagonal within 0.1 of 0:",
          verdict(all(abs(idle[k]["C"]) <= 0.1 for k in off)), {k: idle[k]["C"] for k in off})
    for arm, rec in cen["all_trials_active_X_or_Y"].items():
        print(f"criterion C3 all trials, X or Y active, {arm}: |C| <= 0.02:", verdict(abs(rec["C"]) <= 0.02), rec["n"], rec["C"])
    for ch, rec in cen["idle_raw_ZZ_by_chart"].items():
        se = sqrt((1 - rec["table_corr"] ** 2) / rec["n"])
        z = (rec["C"] - rec["table_corr"]) / se
        print(f"criterion C3 idle raw ZZ chart {ch} within 3 SE of the table:", verdict(abs(z) <= 3), rec["n"], rec["C"], rec["table_corr"], f"z = {z:+.2f}")
    t = cen["totals"]
    print("criterion C4 reciprocal records (a producer copy check that holds by construction):",
          verdict(t["mirror_ok"] == t["partners_in_chunk"]), t["mirror_ok"], "of", t["partners_in_chunk"], "of", t["active"])
    print("criterion C5 sharp read 0 and -3:", verdict(t["sharp_ok"] == t["partners_in_chunk"]), t["sharp_ok"])
    for name, fit in cen["kappa_fits"].items():
        print(f"report kappa {name}:", {arm: (fit[arm]["kappa"], fit[arm]["kappa_standard_error"]) for arm in ("raw", "corrected")},
              "predicted by state", fit["kappa_predicted_by_state"], "written by the producer rule", fit["kappa_written_by_producer_rule"])
    for name in ("once_per_gateway", "both_ends"):
        ph = res["ports"][name]
        print(f"report (f) {name}: strict vs quiet over ports", ph["ports_used"],
              f"chi2 = {ph['chi_square_strict_vs_quiet']:.3f}, dof = {ph['dof']}, p = {ph['p_value']:.3g}")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("result", type=Path)
    ap.add_argument("run", type=Path)
    ap.add_argument("--rer", type=Path, default=Path(os.environ.get("RER") or Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality"))
    ap.add_argument("--quick", action="store_true", help="skip the second pass through the archive")
    ap.add_argument("--rows", type=int, default=None,
                    help="testing only: compare a result made with --census-limit on the same first rows")
    args = ap.parse_args()
    res = json.loads(args.result.read_bytes())
    ok((args.rows is None) == ("partial_test_only" not in res["isospin"].get("archive_census", {})),
       "a partial census is checked only with --rows")
    res["_rer"] = str(args.rer)
    res["rer_sha256_table_uncompressed"] = "7537d4f64fd7e4e39cc2ed1dc9587b0639efaa67f6c8f4ee206e61fcf82be13a"
    for f, h in res["rer_sha256"].items():
        assert sha256((args.rer / f).read_bytes()).hexdigest() == h, f
    ok(len(res["rer_sha256"]) >= 15, f"{len(res['rer_sha256'])} RER files read or imported match their recorded digests")
    check_fierz(res)
    check_line(res)
    check_law(res)
    check_reach(res)
    check_range(res)
    check_levels(res)
    check_census(res, args.run, args.quick, args.rows)
    print("all checks passed")
    report_criteria(res)


if __name__ == "__main__":
    main()
