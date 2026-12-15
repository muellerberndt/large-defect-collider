"""Part D: the density channel under the released exchange alone, on a path (level 1, then 2a: home x reads its own
stock). See METHOD_D.md. Two labels per background; every home holds one of them.

On a path, E_k = E_left + sum_{j<=k} q_j. An exchange on contact k changes only E_k, and E_k is unchanged by exchanges
on other contacts of the same layer (they keep their pair's charge), so H_M splits into commuting terms per contact:
U_M = prod_{e in M} exp(-i (E_e^2/108 + g (I - S_e))) * prod_{e not in M} exp(-i E_e^2/108). Each active contact acts
on pairs of basis states that differ by swapping the two labels; the 2x2 block is exponentiated in closed form.
"""

import math
import time

import numpy as np

from fronts import layers_rule

G = math.pi / 4


class PathSystem:
    def __init__(self, word_bits, qa, qb, price, g=G, E_left=None):
        """word_bits: 0 -> label a (charge qa), 1 -> label b (charge qb), home 0 first. Basis bit j of the index = home j."""
        self.N = N = len(word_bits)
        self.qa, self.qb, self.price, self.g = qa, qb, price, g
        idx = np.arange(1 << N, dtype=np.int64)
        bits = ((idx[:, None] >> np.arange(N)) & 1).astype(np.int8)
        self.bits = bits
        q = np.where(bits == 1, qb, qa).astype(np.int64)
        self.q = q
        self.cum = np.cumsum(q, axis=1)[:, : N - 1]  # sum_{j<=k} q_j for seams k = 0..N-2
        self.idx = idx

    def fields(self, E_left):
        return E_left + self.cum

    def layer(self, psi, active, E_left):
        N, g = self.N, self.g
        E = self.fields(E_left)
        c = self.price / 108.0
        out = psi.copy()
        inactive = [k for k in range(N - 1) if k not in active]
        if c and inactive:
            out = out * np.exp(-1j * c * (E[:, inactive] ** 2).sum(axis=1))
        for k in active:
            bk, bk1 = self.bits[:, k], self.bits[:, k + 1]
            same = bk == bk1
            if c:
                out[same] = out[same] * np.exp(-1j * c * E[same, k] ** 2)
            sel = np.flatnonzero((bk == 0) & (bk1 == 1))
            part = sel ^ (1 << k) ^ (1 << (k + 1))
            al = c * E[sel, k] ** 2
            be = c * E[part, k] ** 2
            m = (al + be) / 2 + g
            d = (al - be) / 2
            w = np.sqrt(d * d + g * g)
            cw, sw = np.cos(w), np.sin(w) / w
            ph = np.exp(-1j * m)
            x, y = out[sel], out[part]
            # exp(-i H), H = m I + d sz - g sx on (sel, part)
            out[sel] = ph * ((cw - 1j * sw * d) * x + 1j * sw * g * y)
            out[part] = ph * (1j * sw * g * x + (cw + 1j * sw * d) * y)
        return out

    def charge_profile(self, psi):
        P = np.abs(psi) ** 2
        return P @ self.q


def word(kind, N):
    if kind == "alternating":
        return [i % 2 for i in range(N)]
    if kind == "quarter":
        return [1 if i % 4 == 0 else 0 for i in range(N)]
    if kind == "neutral_3_1":
        return [1 if i % 4 == 3 else 0 for i in range(N)]
    raise ValueError(kind)


def calendars(N, rng):
    alt = [list(range(0, N - 1, 2)), list(range(1, N - 1, 2))]
    prios = list(rng.permutation(10 * N)[: N - 1])
    lay, L = layers_rule(prios)
    reg = [[k for k in range(N - 1) if lay[k] == l] for l in range(1, L + 1)]
    return {"alternating": alt, "registered": reg}, lay, L


def first_passage_from_0(layers, N):
    """Earliest count a change at home 0 can reach each home (support of the calendar)."""
    L = len(layers)
    reach = np.full(N, -1)
    reach[0] = 0
    front = 0
    t = 0
    while front < N - 1 and t < 50 * N:
        t += 1
        act = layers[(t - 1) % L]
        if front in act:
            front += 1
            reach[front] = t
    return reach


def response(sysA, wbits, layers, counts, EL):
    N = sysA.N
    a = np.zeros(1 << N, complex)
    flipped = list(wbits)
    flipped[0] = 1 - flipped[0]
    ia = sum(b << j for j, b in enumerate(wbits))
    ib = sum(b << j for j, b in enumerate(flipped))
    a[ia] = 1
    bvec = np.zeros_like(a)
    bvec[ib] = 1
    qa0 = sysA.qb if wbits[0] else sysA.qa
    qb0 = sysA.qb if flipped[0] else sysA.qa
    dq = qb0 - qa0
    ELa, ELb = EL, EL - dq
    R = np.zeros((counts + 1, N))
    for t in range(1, counts + 1):
        act = layers[(t - 1) % len(layers)]
        a = sysA.layer(a, act, ELa)
        bvec = sysA.layer(bvec, act, ELb)
        R[t] = np.abs(sysA.charge_profile(a) - sysA.charge_profile(bvec)) / abs(dq)
    return R


def fronts(R, N, thresholds=(1e-12, 1e-2, 1e-3)):
    out = {}
    for th in thresholds:
        first = []
        for x in range(N):
            hit = np.flatnonzero(R[:, x] > th)
            first.append(int(hit[0]) if hit.size else -1)
        pts = [(x, t) for x, t in enumerate(first) if x >= 2 and t > 0 and x + t < N - 1]
        speed = None
        if len(pts) >= 3:
            xs, ts = np.array(pts, float).T
            a = np.polyfit(ts, xs, 1)[0]
            speed = float(a)
        key = "strict" if th == 1e-12 else f"{th:g}"
        out[key] = dict(first_count=first, end_free_points=len(pts), speed_contacts_per_count=speed)
    return out


BACKGROUNDS = [
    ("lower/upper alternating", -3, 0, "alternating"),
    ("colour/vacancy alternating", 1, 0, "alternating"),
    ("colour/lower alternating", 1, -3, "alternating"),
    ("colour in vacancies, filling 1/4", 0, 1, "quarter"),
    ("neutral colour,colour,colour,lower", 1, -3, "neutral_3_1"),
]


def run(log, N=16, seed=2026121501):
    t0 = time.time()
    rng = np.random.default_rng(seed)
    cals, lay, L = calendars(N, rng)
    res = {"homes": N, "registered_layers_per_sweep": L, "registered_layer_of_contact": lay}
    counts = 3 * N
    for name, qa, qb, kind in BACKGROUNDS:
        wb = word(kind, N)
        Q = sum(qb if b else qa for b in wb)
        EL = -int(round(Q / 2))
        entry = {"charges_thirds": [qa, qb], "word": wb, "E_left": EL, "total_charge": Q}
        for price in (0, 1):
            sysA = PathSystem(wb, qa, qb, price)
            for cal, layers in cals.items():
                R = response(sysA, wb, layers, counts, EL)
                fr = fronts(R, N)
                fp = first_passage_from_0(layers, N)
                viol = int(sum(1 for x in range(1, N) if fr["strict"]["first_count"][x] > 0
                               and fr["strict"]["first_count"][x] < fp[x]))
                entry[f"{'price' if price else 'no price'}, {cal}"] = dict(
                    fronts=fr, support_first_passage=fp.tolist(), before_support=viol)
        res[name] = entry
        log(f"D {name}: {time.time() - t0:.0f}s")
    # D2: price changes the fronts in a charged background
    d2 = {}
    for name, *_ in BACKGROUNDS:
        e = res[name]
        d2[name] = any(e[f"price, {cal}"]["fronts"][k]["first_count"] != e[f"no price, {cal}"]["fronts"][k]["first_count"]
                       for cal in cals for k in ("0.01", "0.001"))
    res["D2_price_changes_fronts"] = d2
    # D3: planted perfect swap (g = pi/2), alternating layers, colour/vacancy alternating, no price
    wb = word("alternating", N)
    sysP = PathSystem(wb, 1, 0, 0, g=math.pi / 2)
    R = response(sysP, wb, cals["alternating"], counts, 0)
    res["D3_planted_perfect_swap"] = fronts(R, N)
    # size check, N = 20, colour/vacancy alternating, price, alternating layers
    N2 = 20
    wb2 = word("alternating", N2)
    sys2 = PathSystem(wb2, 1, 0, 1)
    Q2 = sum(wb2)
    R2 = response(sys2, wb2, [list(range(0, N2 - 1, 2)), list(range(1, N2 - 1, 2))], 30, -int(round(Q2 / 2)))
    res["size_check_N20_colour_vacancy_price_alternating"] = fronts(R2, N2)
    # dilute long-wave reference: one stock, closed form (K1): sin g contacts per count on alternating layers
    res["dilute_group_speed_alternating"] = math.sin(G)
    res["dilute_group_speed_registered"] = 2 * math.sin(G) / L
    res["field"] = dict(strict_contacts_per_count_regular_chart=2.0,
                        c_contact_lengths_per_count=1 / math.sqrt(2),
                        c_zigzag_contacts_per_count=(1 / math.sqrt(2)) / (math.sqrt(3) / 2),
                        c_armchair_contacts_per_count=(1 / math.sqrt(2)) / 0.75)
    res["seconds"] = round(time.time() - t0, 1)
    return res
