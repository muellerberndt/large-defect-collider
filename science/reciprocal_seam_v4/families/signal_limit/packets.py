"""Part B.2: speeds of released packets under the v4 local comparison on paths (level 1).

One count applies one layer of disjoint contacts, U_M = exp(-i H_M), H_M = sum_e E_e^2/108 + g sum_{e in M} (I - S_e),
g = pi/4, S_e |a,b,E> = |b,a,E+q(b)-q(a)>. Charges in thirds: vacancy 0, colours +1, upper 0, lower -3.
"""

import math
import time

import numpy as np
from scipy.linalg import expm

G = math.pi / 4
Q = {0: 0, 1: 1, 2: 1, 3: 1, 4: 0, 5: -3}


# ------------------------------------------------------------------ K1 dispersion of one neutral stock

def bloch_period(g, K):
    """Two-layer period on a path with unit cell (A=2j, B=2j+1), quasi-momentum K per cell; global phases dropped."""
    c, s = math.cos(g), math.sin(g)
    U1 = np.array([[c, 1j * s], [1j * s, c]])
    U2 = np.array([[c, 1j * s * np.exp(-1j * K)], [1j * s * np.exp(1j * K), c]])
    return U2 @ U1


def k1(g_values=(G, math.pi / 6, math.pi / 3), grid=4096):
    """Exact Floquet eigenphases against cos Omega = cos^2 g - sin^2 g cos K (K per two-home cell, Omega per two counts).
    Group speed in homes per count = dOmega/dK. Closed form (stable): v^2 = sin^2 g sin^2(K/2) / (1 - sin^2 g cos^2(K/2)),
    decreasing in cos^2(K/2), so the largest value is sin g at K = pi (a linear crossing). The numerical check takes
    central differences of the computed eigenphases, independent of the closed form."""
    out = []
    for g in g_values:
        Ks = np.linspace(-math.pi, math.pi, grid, endpoint=False)
        err = 0.0
        for K in Ks:
            w = np.linalg.eigvals(bloch_period(g, K))
            om = np.sort(np.abs(np.angle(w)))
            pred = math.acos(max(-1.0, min(1.0, math.cos(g) ** 2 - math.sin(g) ** 2 * math.cos(K))))
            err = max(err, float(np.max(np.abs(om - pred))), abs(abs(w[0] * w[1]) - 1))
        Kf = np.linspace(0, math.pi, 20001)
        s2 = math.sin(g) ** 2
        v_closed = np.sqrt(s2 * np.sin(Kf / 2) ** 2 / (1 - s2 * np.cos(Kf / 2) ** 2))
        dK = 1e-5
        Kn = np.linspace(0.05, math.pi - 1e-3, 3001)
        def phase(K):
            return float(np.max(np.abs(np.angle(np.linalg.eigvals(bloch_period(g, K))))))
        v_num = np.array([(phase(K + dK) - phase(K - dK)) / (2 * dK) for K in Kn])
        out.append(dict(g=g, sin_g=math.sin(g), max_eigenphase_error=err,
                        largest_group_speed_closed_form=float(v_closed.max()),
                        at_K=float(Kf[np.argmax(v_closed)]),
                        largest_group_speed_numerical=float(np.abs(v_num).max()),
                        numerical_minus_sin_g=float(np.abs(v_num).max() - math.sin(g))))
    return out


# ------------------------------------------------------------------ path propagators (single stock)

def layers_rule(prios):
    m = len(prios)
    order = sorted(range(m), key=lambda k: prios[k])
    ready, lay = {}, [0] * m
    for k in order:
        l = max(ready.get(k, 0), ready.get(k + 1, 0))
        lay[k] = l + 1
        ready[k] = ready[k + 1] = l + 1
    return lay, max(lay)


def single_layer_matrix(n, active, potential=None, charge=0):
    """Exact layer unitary on the one-stock sector of a path of n homes, stock charge `charge` on vacancies.
    potential[x] = sum_j E_j(x)^2 / 108 for stock position x (with fixed exterior)."""
    Hm = np.zeros((n, n), complex)
    if potential is not None:
        Hm += np.diag(potential)
    for j in active:
        Hm[j, j] += G
        Hm[j + 1, j + 1] += G
        Hm[j, j + 1] -= G
        Hm[j + 1, j] -= G
    return expm(-1j * Hm)


def k2(rng, n=60, trials=6):
    """Registered layering: a sweep is conjugate to one alternating period; compare spectra exactly."""
    out = []
    for t in range(trials):
        prios = list(rng.permutation(10 * n)[: n - 1])
        lay, L = layers_rule(prios)
        U = np.eye(n, dtype=complex)
        for l in range(1, L + 1):
            U = single_layer_matrix(n, [k for k in range(n - 1) if lay[k] == l]) @ U
        V = single_layer_matrix(n, list(range(1, n - 1, 2))) @ single_layer_matrix(n, list(range(0, n - 1, 2)))
        eu = np.sort(np.angle(np.linalg.eigvals(U)))
        ev = np.sort(np.angle(np.linalg.eigvals(V)))
        # compare as multisets on the circle
        du = np.max(np.abs(np.exp(1j * eu) - np.exp(1j * ev)))
        out.append(dict(homes=n, layers_per_sweep=L, spectrum_difference=float(du)))
    return out


def spread_front(n, layer_list, counts, start, thr, potential=None):
    """Evolve one stock from `start`; return first count at which P(x) >= thr for each x (right side)."""
    psi = np.zeros(n, complex)
    psi[start] = 1
    mats = [single_layer_matrix(n, act, potential) for act in layer_list]
    first = {t: np.full(n, -1) for t in thr}
    P = []
    for c in range(1, counts + 1):
        psi = mats[(c - 1) % len(mats)] @ psi
        p = np.abs(psi) ** 2
        P.append(p)
        for t in thr:
            hit = (p >= t) & (first[t] < 0)
            first[t][hit] = c
    return first, np.array(P)


def fit_speed(xs, cs):
    xs, cs = np.asarray(xs, float), np.asarray(cs, float)
    ok = cs > 0
    if ok.sum() < 3:
        return None
    a, b = np.polyfit(cs[ok], xs[ok], 1)
    return float(a)


def k2_spreading(rng, n=801, sweeps=(60, 120)):
    """Front speed per count on a path with random registered priorities against 2 sin g / L."""
    prios = list(rng.permutation(10 * n)[: n - 1])
    lay, L = layers_rule(prios)
    layer_list = [[k for k in range(n - 1) if lay[k] == l] for l in range(1, L + 1)]
    start = n // 2
    counts = sweeps[1] * L
    psi = np.zeros(n, complex)
    psi[start] = 1
    mats = [single_layer_matrix(n, a) for a in layer_list]
    pos = {}
    for c in range(1, counts + 1):
        psi = mats[(c - 1) % L] @ psi
        if c % L == 0 and c // L in sweeps:
            p = np.abs(psi) ** 2
            right = np.flatnonzero(p[start:] >= 1e-4)
            pos[c // L] = int(right.max())
    v_sweep = (pos[sweeps[1]] - pos[sweeps[0]]) / (sweeps[1] - sweeps[0])
    return dict(homes=n, layers_per_sweep=L, front_at_1e4={str(k): v for k, v in pos.items()},
                speed_contacts_per_sweep=v_sweep, predicted_per_sweep=2 * math.sin(G),
                speed_contacts_per_count=v_sweep / L, predicted_per_count=2 * math.sin(G) / L,
                relative_deviation=v_sweep / (2 * math.sin(G)) - 1)


def k3(n=401, counts=120):
    """Charged stocks with the electric price on a vacant path, two alternating layers. Compensator held at the start
    home (fixed exterior), so the stock at x pays q^2 |x - x0| / 108 per count (every link pays, SPEC)."""
    start = n // 2
    layer_list = [list(range(0, n - 1, 2)), list(range(1, n - 1, 2))]
    out = {}
    firsts = {}
    for name, q in (("neutral upper", 0), ("colour", 1), ("lower", -3)):
        pot = np.array([q * q * abs(x - start) / 108 for x in range(n)], float)
        first, P = spread_front(n, layer_list, counts, start, (1e-2, 1e-3, 1e-6), pot)
        firsts[name] = first
        res = {f"first_count_{t:g}": [int(c) for c in first[t][start + 1:start + 61]] for t in (1e-2, 1e-3, 1e-6)}
        dmu = (q * q) / 216
        w = math.hypot(G, dmu)
        res["transfer_probability_first_contact"] = (G * math.sin(w) / w) ** 2
        res["mean_displacement_at_end"] = float(np.sum(P[-1] * np.abs(np.arange(n) - start)))
        res["probability_beyond_40_at_end"] = float(P[-1][np.abs(np.arange(n) - start) > 40].sum())
        out[name] = res
    # per-distance domination: a charged stock never reaches a threshold earlier than the neutral one
    dom = {}
    for name in ("colour", "lower"):
        for t in (1e-2, 1e-3, 1e-6):
            a, b = firsts[name][t][start + 1:start + 61], firsts["neutral upper"][t][start + 1:start + 61]
            earlier = int(np.sum((a > 0) & ((b < 0) | (a < b))))
            dom[f"{name}_{t:g}_earlier_than_neutral"] = earlier
    out["domination"] = dom
    return out


# ------------------------------------------------------------------ K4 dense backgrounds (labels 1 and 2)

C0, C1 = (1 - 1j) / 2, (1 + 1j) / 2  # (I+S)/2 - i(I-S)/2 = C0 I + C1 S


def apply_layer(psi, N, parity):
    for j in range(parity, N - 1, 2):
        psi = C0 * psi + C1 * np.swapaxes(psi, j, j + 1)
    return psi


def p_label1(psi, N):
    pr = np.abs(psi) ** 2
    out = np.empty(N)
    for x in range(N):
        out[x] = pr.take(0, axis=x).sum()
    return out


def word_state(word):
    N = len(word)
    psi = np.zeros((2,) * N, complex)
    psi[tuple(0 if w == 1 else 1 for w in word)] = 1
    return psi


def dense_response(word, counts):
    N = len(word)
    flipped = list(word)
    flipped[0] = 3 - flipped[0]
    a, b = word_state(word), word_state(flipped)
    R = np.zeros((counts + 1, N))
    for c in range(1, counts + 1):
        par = (c - 1) % 2
        a = apply_layer(a, N, par)
        b = apply_layer(b, N, par)
        R[c] = np.abs(p_label1(a, N) - p_label1(b, N))
    return R


def fronts_from_response(R, xs, thresholds=(1e-13, 1e-2, 1e-3)):
    out = {}
    for t in thresholds:
        first = []
        for x in xs:
            hit = np.flatnonzero(R[:, x] > t)
            first.append(int(hit[0]) if hit.size else -1)
        key = "strict" if t == 1e-13 else f"{t:g}"
        out[key] = dict(first_count=first, speed=fit_speed(xs, first))
    return out


def k4(rng, N=20, Nr=18, n_random=40, log=print):
    """Fronts in dense backgrounds. A reading at (x, count t) on an open path of N homes is free of the far end only if
    x + t < N - 1 (the end's influence reaches home N-1-t at count t); such points are flagged."""
    t0 = time.time()
    res = {}
    counts = N + 4
    xs = list(range(3, 16))
    for name, word in (("single flip in 1s (one stock)", [1] * N),
                       ("alternating 1212", [1 + (i % 2) for i in range(N)]),
                       ("alternating 2121", [2 - (i % 2) for i in range(N)])):
        R = dense_response(word, counts)
        fr = fronts_from_response(R, xs)
        for key in fr:
            fr[key]["end_free"] = [bool(x + c < N - 1) for x, c in zip(xs, fr[key]["first_count"])]
        res[name] = fr
        res[name]["light_cone_edge_response"] = [float(R[x, x]) for x in range(1, N)]
        log(f"K4 {name}: {time.time() - t0:.0f}s")
    xs_r = list(range(3, 14))
    counts_r = Nr + 4
    allf = {"strict": [], "0.01": [], "0.001": []}
    for k in range(n_random):
        word = list(rng.integers(1, 3, Nr))
        R = dense_response(word, counts_r)
        fr = fronts_from_response(R, xs_r)
        for key in allf:
            allf[key].append(fr[key]["first_count"])
        if k % 10 == 9:
            log(f"K4 random {k + 1}: {time.time() - t0:.0f}s")
    rw = {"homes": Nr, "words": n_random, "x": xs_r}
    for key, rows in allf.items():
        A = np.array(rows)
        rw[key] = dict(first_counts=A.tolist(),
                       earliest_per_x=[int(A[:, i][A[:, i] > 0].min()) if (A[:, i] > 0).any() else -1
                                       for i in range(len(xs_r))],
                       share_at_support_per_x=[float(np.mean(A[:, i] == x)) for i, x in enumerate(xs_r)],
                       never_before_support=bool(np.all((A < 0) | (A >= np.array(xs_r)[None, :]))))
    res["random words"] = rw
    # end-free light-cone edge on a longer path (second test of the dense contrast)
    for name, word in (("alternating 1212, 22 homes", [1 + (i % 2) for i in range(22)]),
                       ("single flip in 1s, 22 homes", [1] * 22)):
        R = dense_response(word, 12)
        res[name] = dict(light_cone_edge_response_end_free=[float(R[x, x]) for x in range(1, 11)],
                         response_two_counts_later=[float(R[x + 2, x]) for x in range(1, 10)])
        log(f"K4 {name}: {time.time() - t0:.0f}s")
    return res


def geometry_table(speeds):
    """Convert contacts per count along a path to Euclidean speed along a zigzag (sqrt3/2) or armchair (3/4) line of
    the regular sheet, in contact lengths per count, against c = 1/sqrt2 (fully enrolled) and 0.513 to 0.522 faces per
    count = 0.889 to 0.904 contact lengths per count (archived chart, photon_field)."""
    c_full = 1 / math.sqrt(2)
    c_arch = (0.513 * math.sqrt(3), 0.522 * math.sqrt(3))
    rows = []
    for name, v in speeds:
        if v is None:
            continue
        z, a = v * math.sqrt(3) / 2, v * 0.75
        rows.append(dict(signal=name, contacts_per_count=v, zigzag=z, armchair=a,
                         zigzag_over_c=z / c_full, armchair_over_c=a / c_full,
                         zigzag_over_c_archived=[z / c_arch[1], z / c_arch[0]]))
    return dict(c_full=c_full, c_archived=list(c_arch), rows=rows)
