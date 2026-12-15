#!/usr/bin/env python3
"""Independent check of the exchange-channel study.

Sources: METHOD.md, the registered specification of the law (sections "The
local comparison" and "Which clock and which order"), the text of the published
fork protocol, published_fork.json and exchange_channels.json.  The engine file
of the study was not opened and no code was taken from anywhere else.

Representation
--------------
A state is a vector of amplitudes over words (one label per holder).  With a
fixed exterior on a tree every word has unique link readings, so a reading is
computed from the word: cut the link and add the charge on the tail side.
One count on a set M of contacts is ONE dense matrix on the whole word basis,

    H_M = diag(sum over all links of E^2/108) + sum_{e in M} g (I - S_e),

and U_M = scipy.linalg.expm(-i H_M).  The engine contains no closed-form
two-by-two block.  The fermion comparison engine is the same construction with
the hop sign taken from canonical creation and annihilation operators acting on
occupation lists, so the sign rule of the method is derived here, not copied.

Run:  python -B check_exchange_channels.py
One line per check (PASS or FAIL with the largest deviation); the exit status
is non-zero if any check fails.  NOTE lines carry context and no verdict.

Order of the output: the engine against the specification, P0, P2, P1, P3 and
P4 against the stored results, the derivations D2 to D5, and the scope of the
junction ratios (two planted rules for a contact between two colours).

With the argument --alternatives the script also prints, as NOTE lines, the
values obtained under the other readings of the method text that were tried
and set aside.  The checks and the exit status are the same in both modes.
"""
import cmath
import hashlib
import itertools
import json
import math
import os
import sys
import time

import numpy as np
import scipy.sparse as sp
from scipy.linalg import expm

HERE = os.path.dirname(os.path.abspath(__file__))
G = math.pi / 4
VACANCY, UPPER, LOWER, FERMION = 0, 4, 5, 6
COLOURS, NEUTRALS = (1, 2, 3), (0, 4)
CHARGE = (0, 1, 1, 1, 0, -3, 1)   # thirds; label 6 is one spinless fermion with a colour's charge


# --------------------------------------------------------------------------- engine

class Tree:
    """Holders and oriented links.  A link (x, y) carries the reading outward at x."""

    def __init__(self, holders, links):
        self.holders = list(holders)
        self.seat = {h: i for i, h in enumerate(self.holders)}
        self.links = [tuple(link) for link in links]
        self.tail_side = [self._tail_side(link) for link in self.links]

    def _tail_side(self, cut):
        """Seats still connected to the tail of `cut` after that link is removed."""
        reached, frontier = {cut[0]}, [cut[0]]
        while frontier:
            here = frontier.pop()
            for x, y in self.links:
                if (x, y) == cut or here not in (x, y):
                    continue
                other = y if here == x else x
                if other not in reached:
                    reached.add(other)
                    frontier.append(other)
        assert cut[1] not in reached, "not a tree"
        return sorted(self.seat[h] for h in reached)


class WordSpace:
    """A set of words on a tree with the readings each word fixes.

    `readings` are the link readings while the holders hold `reference`.  The
    reading of a link in another word is that value plus the change of the
    charge on the tail side of the link (fixed exterior, no cycles).
    """

    def __init__(self, tree, words, reference, readings, electric=True):
        self.tree, self.words = tree, list(words)
        self.index = {w: i for i, w in enumerate(self.words)}
        charge = np.array([[CHARGE[label] for label in w] for w in self.words], dtype=float)
        ref = np.array([CHARGE[label] for label in reference], dtype=float)
        self.readings = np.column_stack([
            readings[k] + charge[:, side].sum(axis=1) - ref[side].sum()
            for k, side in enumerate(tree.tail_side)])
        self.energy = (self.readings ** 2).sum(axis=1) / 108.0
        if not electric:
            self.energy = np.zeros(len(self.words))

    def swapped(self, link):
        """Index of the word obtained from each word by exchanging the two ends of `link`."""
        a, b = self.tree.seat[link[0]], self.tree.seat[link[1]]
        out = np.empty(len(self.words), dtype=int)
        for j, w in enumerate(self.words):
            v = list(w)
            v[a], v[b] = v[b], v[a]
            out[j] = self.index[tuple(v)]
        return out

    def generator(self, active, rule=None, rate=None):
        """H_M as a sparse real symmetric matrix.

        rule(word, a, b) is a sign on the exchange (fermion comparison engines),
        rate(word, a, b) replaces g (changed laws and half-rate controls).
        """
        n = len(self.words)
        cols = np.arange(n)
        H = sp.diags(self.energy).tocsr()
        for link in active:
            a, b = self.tree.seat[link[0]], self.tree.seat[link[1]]
            g = np.array([G if rate is None else rate(w, a, b) for w in self.words])
            sign = np.array([1.0 if rule is None else rule(w, a, b) for w in self.words])
            H = H + sp.diags(g) - sp.csr_matrix((g * sign, (self.swapped(link), cols)), shape=(n, n))
        assert abs(H - H.T).max() < 1e-13, "generator is not Hermitian"
        return H

    def count(self, active, rule=None, rate=None):
        """One count: the dense exponential of the whole generator."""
        return expm(-1j * self.generator(active, rule, rate).toarray())

    def state(self, preparation):
        v = np.zeros(len(self.words), dtype=complex)
        for amplitude, word in preparation:
            v[self.index[tuple(word)]] += amplitude
        return v

    def whole_exchange(self, vector, link):
        out = np.empty_like(vector)
        out[self.swapped(link)] = vector
        return out


def arrangements(word):
    """All distinct words that hold the same labels as `word`."""
    n, stocks = len(word), [label for label in word if label != VACANCY]
    found = set()
    for seats in itertools.permutations(range(n), len(stocks)):
        w = [VACANCY] * n
        for seat, label in zip(seats, stocks):
            w[seat] = label
        found.add(tuple(w))
    return sorted(found)


def words_by_class(n, colours, neutrals, lowers, pinned=None):
    """All words on n holders with that many colours (1-3), neutrals (0, 4) and lowers (5)."""
    out = []
    for w in itertools.product(range(6), repeat=n):
        if pinned and any(w[seat] != label for seat, label in pinned.items()):
            continue
        k = sum(label in COLOURS for label in w)
        low = sum(label == LOWER for label in w)
        if (k, n - k - low, low) == (colours, neutrals, lowers):
            out.append(w)
    return out


def permutation_sign(p):
    p, sign = list(p), 1
    for i in range(len(p)):
        for j in range(i + 1, len(p)):
            if p[i] > p[j]:
                sign = -sign
    return sign


# --------------------------------------------------------------------------- canonical fermions

def annihilate(occupation, mode):
    """c_mode on an occupation list: (sign, new list), or None if the mode is empty."""
    if not occupation[mode]:
        return None
    new = list(occupation)
    new[mode] = 0
    return (-1) ** sum(occupation[:mode]), new


def create(occupation, mode):
    """c_mode^dagger on an occupation list: (sign, new list), or None if the mode is full."""
    if occupation[mode]:
        return None
    new = list(occupation)
    new[mode] = 1
    return (-1) ** sum(occupation[:mode]), new


def fermion_rule(is_fermion, contact_phase=True, order=None):
    """Signed exchange that lets the stocks selected by `is_fermion` move as identical fermions.

    one end a fermion   sign of <new| c_target^dagger c_source |old>, modes listed in `order`
    both ends fermions  -1 with the contact phase (generator g(n_a + n_b) = 2g), +1 without
    neither             +1: the other stocks keep their registered exchange
    """
    def rule(word, a, b):
        fa, fb = is_fermion(word[a]), is_fermion(word[b])
        if fa and fb:
            return -1.0 if contact_phase else 1.0
        if fa == fb:
            return 1.0
        modes = list(range(len(word))) if order is None else list(order)
        occupation = [1 if is_fermion(word[seat]) else 0 for seat in modes]
        source, target = (a, b) if fa else (b, a)
        s1, mid = annihilate(occupation, modes.index(source))
        s2, _ = create(mid, modes.index(target))
        return float(s1 * s2)
    return rule


# --------------------------------------------------------------------------- fork protocol

C, A, B, D, E = 1951, 1950, 1948, 1949, 1938
STAR = Tree([C, A, B, D, E], [(C, A), (C, B), (C, D), (A, E)])
CONTACTS = [A, B, D, A, B, D, B, A]
PULSES = {1: C, 4: A, 5: C}
ROOTS = [cmath.exp(2j * math.pi * k / 7) for k in range(7)]
SEATS = {"AB": [], "AE": [(C, B), (C, A), (A, E), (C, A), (C, B)], "BE": [(A, E)]}
S2 = 1 / math.sqrt(2)


_FORK = {}


def fork_setup(reference, readings, rule=None, rate=None):
    """Word space of one preparation and its three single-contact counts (kept for reuse)."""
    key = (tuple(sorted(reference)), tuple(CHARGE[label] for label in reference), tuple(readings), rule, rate)
    if key not in _FORK:
        space = WordSpace(STAR, arrangements(reference), reference, readings)
        _FORK[key] = (space, {leaf: space.count([(C, leaf)], rule, rate) for leaf in (A, B, D)})
    return _FORK[key]


def fly(space, U, vector, mover_charge, mark=False):
    """The eight counts with their three pulses: R(z) at the seven seventh roots of unity."""
    mover = {h: np.array([CHARGE[w[STAR.seat[h]]] == mover_charge for w in space.words]) for h in (C, A, D)}
    bank = []
    for z in ROOTS:
        branches = [vector]
        for n, leaf in enumerate(CONTACTS, start=1):
            branches = [U[leaf] @ v for v in branches]
            if n in PULSES:
                branches = [np.where(mover[PULSES[n]], z, 1.0) * v for v in branches]
            if mark and n == 1:   # C's first charge report is copied into a bit that nobody reads
                branches = [np.where(keep, v, 0.0) for v in branches for keep in (mover[C], ~mover[C])]
        bank.append(sum(float(np.sum(np.abs(v[mover[C] & mover[D]]) ** 2)) for v in branches))
    return np.array(bank)


def fork_bank(preparation, readings, mover_charge, before=(), rule=None, rate=None, mark=False):
    """R(z) for one preparation.

    preparation  list of (amplitude, word); all words hold the same labels on the same charge pattern
    readings     outward at C on CA, CB, CD and outward at A on AE, at the charges of the preparation
    before       whole exchanges applied before release
    """
    space, U = fork_setup(preparation[0][1], readings, rule, rate)
    vector = space.state(preparation)
    for link in before:
        vector = space.whole_exchange(vector, link)
    return fly(space, U, vector, mover_charge, mark)


def third_harmonic(bank):
    return sum(r * z ** -3 for r, z in zip(bank, ROOTS)) / 7


def h_plus(outward, dq):
    """The reference amplitude of the method (D5): a prediction, not part of the engine."""
    def leaf(t):
        delta = ((t - dq) ** 2 - t ** 2) / 108
        w = math.sqrt(G * G + delta * delta / 4)
        return delta, w, (G * math.sin(w) / w) ** 2
    (dA, _, pA), (dB, _, pB), (dD, wD, pD) = leaf(outward[0]), leaf(outward[1]), leaf(outward[2] + dq)
    return (-pA ** 2 * (1 - pA) * pB ** 2 * pD
            * (math.cos(wD) + 1j * dD * math.sin(wD) / (2 * wD)) ** 2
            * cmath.exp(-1j * (dA + dB - 2 * dD)))


def layer_rule(links, priorities):
    """Contacts in priority order, each in the earliest layer after all earlier contacts that share an end."""
    order = sorted(range(len(links)), key=lambda i: (priorities[i], i))
    layer = {}
    for i in order:
        layer[i] = 1 + max([layer[j] for j in layer if set(links[i]) & set(links[j])], default=0)
    return [[links[i] for i in order if layer[i] == k] for k in range(1, max(layer.values()) + 1)]


def same_layers(mine, theirs):
    return [set(map(frozenset, layer)) for layer in mine] == [set(map(frozenset, layer)) for layer in theirs]


# --------------------------------------------------------------------------- bookkeeping

class Checks:
    def __init__(self):
        self.passed = self.failed = 0

    def _line(self, ok, text):
        self.passed += bool(ok)
        self.failed += not ok
        print(("PASS  " if ok else "FAIL  ") + text, flush=True)

    def close(self, name, deviation, tolerance):
        deviation = float(deviation)
        self._line(deviation <= tolerance, f"{name}: largest deviation {deviation:.3e} (tolerance {tolerance:.0e})")

    def exceeds(self, name, value, threshold):
        value = float(value)
        self._line(value > threshold, f"{name}: smallest value {value:.6g} (must exceed {threshold:g}); "
                                      f"largest deviation from the requirement {max(0.0, threshold - value):.3e}")

    def exact(self, name, ok, detail=""):
        self._line(ok, f"{name}: largest deviation {0 if ok else 1} (exact comparison){detail}")


def note(text):
    print("NOTE  " + text, flush=True)


def as_complex(pair):
    return complex(pair[0], pair[1])


def sha256(name):
    with open(os.path.join(HERE, name), "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


# --------------------------------------------------------------------------- engine self-checks

def check_engine(checks):
    # the exchange rule of the specification: the reading of the exchanged link changes by q(b) - q(a), others stay
    words = words_by_class(5, 2, 2, 1)
    reference = (1, 0, 4, 2, 5)
    space = WordSpace(STAR, words, reference, [-1, -3, 1, -1])
    charge = np.array([[CHARGE[label] for label in w] for w in words], dtype=float)
    worst = 0.0
    for k, (x, y) in enumerate(STAR.links):
        swapped = space.swapped((x, y))
        expected = space.readings.copy()
        expected[:, k] += charge[:, STAR.seat[y]] - charge[:, STAR.seat[x]]
        worst = max(worst, np.abs(space.readings[swapped] - expected).max())
    checks.close("engine: exchange changes the exchanged link by q(b)-q(a) and no other link", worst, 1e-12)
    checks.close("engine: reference word carries the supplied readings",
                 np.abs(space.readings[space.index[reference]] - np.array([-1, -3, 1, -1])).max(), 1e-12)

    # the isolated-contact formula of the specification, P = (g sin(n w)/w)^2, d = ((E+D)^2 - E^2)/216
    worst = 0.0
    pair = Tree(["a", "b"], [("a", "b")])
    for la, lb in ((5, 0), (1, 5), (4, 2), (0, 4), (3, 0)):
        for reading in (-3, -1, 0, 2):
            space = WordSpace(pair, arrangements((la, lb)), (la, lb), [reading])
            U, v = space.count([("a", "b")]), space.state([(1, (la, lb))])
            delta = CHARGE[lb] - CHARGE[la]
            d = ((reading + delta) ** 2 - reading ** 2) / 216
            w = math.sqrt(G * G + d * d)
            for n in range(1, 5):
                v = U @ v
                worst = max(worst, abs(abs(v[space.index[(lb, la)]]) ** 2 - (G * math.sin(n * w) / w) ** 2))
    checks.close("engine: isolated-contact probability of the specification, counts 1-4", worst, 1e-12)

    # third terminal comparison of the specification: lower at 0, colours at 16 and 12, links (-1, -2);
    # the lower is first reported at 12 with probability .249880716 at count three
    line = Tree([12, 16, 0], [(16, 12), (0, 16)])
    space = WordSpace(line, arrangements((1, 1, 5)), (1, 1, 5), [-1, -2])
    v = space.state([(1, (1, 1, 5))])
    turns = [space.count([(16, 12)]), space.count([(0, 16)])]
    for n in range(3):
        v = turns[n % 2] @ v
    p = sum(abs(v[i]) ** 2 for i, w in enumerate(space.words) if w[0] == LOWER)
    checks.close("engine: third terminal comparison of the specification (.249880716; orientation guessed)",
                 abs(p - 0.249880716), 5e-9)

    # the exponential against an eigendecomposition of the same generator
    space = WordSpace(STAR, arrangements((5, 4, 0, 5, 0)), (5, 4, 0, 5, 0), [-1, -3, 1, -1])
    H = space.generator([(C, B)]).toarray()
    values, vectors = np.linalg.eigh(H)
    checks.close("engine: expm against eigendecomposition of one count",
                 np.abs(expm(-1j * H) - (vectors * np.exp(-1j * values)) @ vectors.conj().T).max(), 1e-12)


# --------------------------------------------------------------------------- P0

def movers_rule(charge, contact_phase):
    """Planted fermion rule for the stocks of one charge, modes in the order C, A, B, D (E last)."""
    return fermion_rule(lambda label: CHARGE[label] == charge, contact_phase)


ODD_LOWERS = movers_rule(-3, False)          # the published odd-hop control
STRING, STRING_AND_PHASE = movers_rule(1, False), movers_rule(1, True)   # K1 on colours


def half_rate(word, a, b):
    return G / 2


def check_p0(checks, stored, published):
    checks.exact("P0 published receipts: digest recorded in the stored results",
                 stored["P0_validation"]["published_sha256"] == sha256("published_fork.json"))
    star = stored["star"]
    checks.exact("P0 star constants: holders, priorities, contacts, pulses and five settings equal the method and the published panels",
                 published["contacts"] == CONTACTS == star["contacts"]
                 and {n: h for n, h in published["after_counts"]} == PULSES
                 == {int(n): h for n, h in star["pulses_after_counts"].items()}
                 and [star[name] for name in "CABDE"] == [C, A, B, D, E]
                 and (published["centre"], published["terminal_lower"], published["neutral_seats"]) == (C, [C, D], [A, B, E])
                 and star["priorities"] == {f"{C}-{A}": 7, f"{C}-{B}": 21, f"{C}-{D}": 28, f"{A}-{E}": 9}
                 and [(s["field"], s["bridge"], s["outward"], s["outer"]) for s in star["settings"]]
                 == [(-1, -1, [-1, -3, 1], -1), (0, -1, [-1, -2, 0], 0), (-2, -1, [-1, -4, 2], -2),
                     (-3, -1, [-1, -5, 3], -3), (-1, -2, [-2, -2, 1], -1)]
                 and [(p["field"], p["bridge"], p["outward"]) for p in published["panels"]]
                 == [(s["field"], s["bridge"], s["outward"]) for s in star["settings"]])
    dev = {key: 0.0 for key in ("registered", "odd", "disguised", "marked", "half_exchange", "neutral_half",
                                "ab", "ae", "be", "even", "quarter", "expected", "ratio", "H", "H_plus",
                                "odd ratio", "marked H")}
    odd, upA, upB = ODD_LOWERS, (5, 4, 0, 5, 0), (5, 0, 4, 5, 0)
    for panel, mine in zip(published["panels"], stored["P0_validation"]["panels"]):
        outward, readings = panel["outward"], panel["outward"] + [panel["field"]]
        plain = [(1, (5, 0, 0, 5, 0))]
        banks = {
            "registered": fork_bank(plain, readings, -3),
            "odd": fork_bank(plain, readings, -3, rule=odd),
            "marked": fork_bank(plain, readings, -3, mark=True),
            "half_exchange": fork_bank(plain, readings, -3, rate=half_rate),
            "neutral_half": fork_bank([(S2, upB), (-S2, upA)], readings, -3, rate=half_rate),
            "even": fork_bank([(S2, upB), (S2, upA)], readings, -3),
            "quarter": fork_bank([(S2, upB), (1j * S2, upA)], readings, -3),
        }
        for seats, links in SEATS.items():
            banks[seats.lower()] = fork_bank([(S2, upB), (-S2, upA)], readings, -3, before=links)
        # the disguised control: odd hop and a factor i on every contact with equal ends
        space, U = fork_setup(plain[0][1], readings, odd)
        lower = {h: np.array([w[STAR.seat[h]] == LOWER for w in space.words]) for h in (C, A, B, D)}
        twisted = {leaf: U[leaf] * np.where(lower[C] == lower[leaf], 1j, 1.0)[None, :] for leaf in (A, B, D)}
        banks["disguised"] = fly(space, twisted, space.state(plain), -3)
        for key, bank in banks.items():
            target = panel["neutral"][key] if key in panel["neutral"] else panel[key]
            dev[key] = max(dev[key], np.abs(bank - np.array(target)).max())
        H, Hp = third_harmonic(banks["registered"]), h_plus(outward, -3)
        dev["ratio"] = max(dev["ratio"], abs(H / Hp - 1), abs(H / Hp - as_complex(panel["ratio"])))
        dev["expected"] = max(dev["expected"], abs(Hp - as_complex(panel["expected"])))
        dev["H"] = max(dev["H"], abs(H - as_complex(mine["H"])))
        dev["H_plus"] = max(dev["H_plus"], abs(Hp - as_complex(mine["H_plus"])))
        dev["odd ratio"] = max(dev["odd ratio"], abs(third_harmonic(banks["odd"]) / Hp + 1),
                               abs(third_harmonic(banks["disguised"]) / Hp + 1))
        dev["marked H"] = max(dev["marked H"], abs(third_harmonic(banks["marked"])))
    checks.close("P0 registered bank R(z), five panels, against the published receipts", dev["registered"], 2e-10)
    checks.close("P0 odd-hop control bank, five panels, against the published receipts", dev["odd"], 2e-10)
    checks.close("P0 H/H+ = 1 and equal to the published ratio, five panels", dev["ratio"], 1e-7)
    checks.close("P0 H+ from the product formula against the published 'expected'", dev["expected"], 1e-12)
    checks.close("P0 H of the five panels against the stored study values", dev["H"], 1e-9)
    checks.close("P0 H+ of the five panels against the stored study values", dev["H_plus"], 1e-9)
    for key, label in (("ab", "odd pair on AB"), ("ae", "odd pair on AE"), ("be", "odd pair on BE"),
                       ("even", "even pair"), ("quarter", "quarter-phase pair")):
        checks.close(f"P0 neutral bank, {label}, against the published receipts", dev[key], 2e-9)
    for key, label in (("disguised", "disguised control (odd hop, i on equal contacts)"),
                       ("marked", "marked control"), ("half_exchange", "half-rate control"),
                       ("neutral_half", "half-rate control on the odd pair")):
        checks.close(f"P0 extra: {label}, against the published receipts", dev[key], 2e-10)
    checks.close("P0 extra: both odd controls give H/H+ = -1", dev["odd ratio"], 1e-7)
    checks.close("P0 extra: marked control gives H = 0", dev["marked H"], 1e-12)
    largest = stored["P0_validation"]["largest_deviation"]
    checks.exact("P0 stored gate: every stored deviation is inside the method's tolerance",
                 stored["P0_validation"]["passed"] is True and all(
                     value <= (2e-9 if key.startswith("neutral") else 1e-7 if key == "ratio" else 2e-10)
                     for key, value in largest.items()))


# --------------------------------------------------------------------------- P2

def changed_law(word, a, b):
    """K3: a contact on which exactly one of the two labels is colour 2 exchanges at g/2."""
    return G / 2 if (word[a] == 2) != (word[b] == 2) else G


def junction_readings(setting, law=None):
    """All ratios, banks and controls of part P2 for one electric setting.

    `law` (rule and rate of the engine) replaces the registered exchange in every reading by a planted
    one; the controls K1-K3 are then left out.
    """
    law = law or {}
    readings, outward = setting["outward"] + [setting["outer"]], setting["outward"]
    R = lambda preparation, charge, **options: fork_bank(preparation, readings, charge, **{**law, **options})
    H = lambda preparation, charge, **options: third_harmonic(R(preparation, charge, **options))
    ratio, bank, sums, control = {}, {}, {}, {}

    # two lowers among vacancies, and among uppers
    bank["J1"] = R([(1, (5, 0, 0, 5, 0))], -3)
    bank["J2"] = R([(1, (5, 4, 4, 5, 4))], -3)
    H1 = third_harmonic(bank["J1"])
    ratio["J1 lowers, vacancies"] = H1 / h_plus(outward, -3)
    ratio["J2 lowers, uppers at A, B, E"] = third_harmonic(bank["J2"]) / h_plus(outward, -3)

    # two colours among vacancies
    same, w12, w21 = [(1, (1, 0, 0, 1, 0))], (1, 0, 0, 2, 0), (2, 0, 0, 1, 0)
    symmetric, alternating = [(S2, w12), (S2, w21)], [(S2, w12), (-S2, w21)]
    bank["J3 same colour against the local-contact product"] = R(same, 1)
    bank["J3 alternating colour pair"] = R(alternating, 1)
    H3 = third_harmonic(bank["J3 same colour against the local-contact product"])
    ratio["J3 same colour against the local-contact product"] = H3 / h_plus(outward, 1)
    ratio["J3 symmetric colour pair"] = H(symmetric, 1) / H3
    ratio["J3 alternating colour pair"] = third_harmonic(bank["J3 alternating colour pair"]) / H3
    ratio["J3 sharp product of two colours"] = H([(1, w12)], 1) / H3
    for name, theta in (("π/8", math.pi / 8), ("π/3", math.pi / 3)):
        plus, minus = math.cos(theta), math.sin(theta)
        ratio["J3 cos θ sym + sin θ alt, θ = " + name] = H([((plus + minus) * S2, w12), ((plus - minus) * S2, w21)], 1) / H3
    mixed = sum(R([(1, (c1, 0, 0, c2, 0))], 1) for c1 in COLOURS for c2 in COLOURS) / 9
    ratio["J3 independent maximally mixed colours"] = third_harmonic(mixed) / H3

    # two lowers, colours at A and B (the label at E cannot matter: both choices are computed)
    bank["J4 same-colour reference against the local-contact product"] = R([(1, (5, 1, 1, 5, 0))], -3)
    bank["J4 with a colour at E"] = R([(1, (5, 1, 1, 5, 1))], -3)
    H4 = third_harmonic(bank["J4 same-colour reference against the local-contact product"])
    ratio["J4 same-colour reference against the local-contact product"] = H4 / h_plus(outward, -4)
    r12, r21 = (5, 1, 2, 5, 0), (5, 2, 1, 5, 0)
    ratio["J4 symmetric colour reference"] = H([(S2, r12), (S2, r21)], -3) / H4
    ratio["J4 alternating colour reference"] = H([(S2, r12), (-S2, r21)], -3) / H4
    ratio["J4 sharp product reference"] = H([(1, r12)], -3) / H4

    # two lowers, three reference seats presented in turn at the fork
    determinant = [(permutation_sign(p) / math.sqrt(6), (5, p[0], p[1], 5, p[2]))
                   for p in itertools.permutations(COLOURS)]
    families = (("J5 three-colour determinant", determinant, H4),
                ("J5 alternating pair on A, B, third colour at E", [(S2, (5, 1, 2, 5, 3)), (-S2, (5, 2, 1, 5, 3))], H4),
                ("J5 three sharp different colours", [(1, (5, 1, 2, 5, 3))], H4),
                ("J5 one upper odd on A, B", [(S2, (5, 4, 0, 5, 0)), (-S2, (5, 0, 4, 5, 0))], H1))
    for name, preparation, reference in families:
        for seats, links in SEATS.items():
            ratio[f"{name}, seats {seats}"] = H(preparation, -3, before=links) / reference
        sums[name] = sum(ratio[f"{name}, seats {seats}"] for seats in SEATS)

    # alternating colours on an odd neutral pair
    both = [(sa * sb, (ca, na, nb, cb, 0)) for sa, (ca, cb) in ((S2, (1, 2)), (-S2, (2, 1)))
            for sb, (na, nb) in ((S2, (4, 0)), (-S2, (0, 4)))]
    ratio["J6 alternating colours on an odd neutral pair"] = H(both, 1) / H3
    if law:
        return ratio, bank, sums, control

    # controls
    control["K1 string"] = H(same, 1, rule=STRING) / H3
    control["K1 string and contact phase"] = H(same, 1, rule=STRING_AND_PHASE) / H3
    control["K1 alternating"] = H(alternating, 1, rule=STRING) / H3
    control["K1 sharp product"] = H([(1, w12)], 1, rule=STRING) / H3
    control["K2"] = max(abs(H([(1, (5, 0, 0, 5, 0))], -3, mark=True)), abs(H(same, 1, mark=True)),
                        abs(H(alternating, 1, mark=True)))
    control["K3 ratio"] = H(alternating, 1, rate=changed_law) / H3
    control["K3 same colour unchanged"] = abs(H(same, 1, rate=changed_law) - H3)
    # weight of the alternating channel of the prepared pair along the eight counts of the changed law
    space, U = fork_setup(w12, readings, None, changed_law)
    relabel = np.array([space.index[tuple({1: 2, 2: 1}.get(label, label) for label in w)] for w in space.words])
    v, weights = space.state(alternating), []
    for leaf in CONTACTS:
        v = U[leaf] @ v
        weights.append(float(np.sum(np.abs(v - v[relabel]) ** 2) / 4))
    control["K3 drift"] = max(abs(1 - w) for w in weights)
    control["K3 drift at count 8"] = abs(1 - weights[-1])
    return ratio, bank, sums, control


PREDICTED = {
    "J1 lowers, vacancies": 1.0,
    "J2 lowers, uppers at A, B, E": 1.0,
    "J3 same colour against the local-contact product": 1.0,
    "J3 symmetric colour pair": 1.0,
    "J3 alternating colour pair": -1.0,
    "J3 sharp product of two colours": 0.0,
    "J3 cos θ sym + sin θ alt, θ = π/8": math.cos(math.pi / 4),
    "J3 cos θ sym + sin θ alt, θ = π/3": math.cos(2 * math.pi / 3),
    "J3 independent maximally mixed colours": 1 / 3,
    "J4 same-colour reference against the local-contact product": 1.0,
    "J4 symmetric colour reference": 1.0,
    "J4 alternating colour reference": -1.0,
    "J4 sharp product reference": 0.0,
    "J5 three-colour determinant, seats AB": -1.0,
    "J5 three-colour determinant, seats AE": -1.0,
    "J5 three-colour determinant, seats BE": -1.0,
    "J5 alternating pair on A, B, third colour at E, seats AB": -1.0,
    "J5 alternating pair on A, B, third colour at E, seats AE": 0.0,
    "J5 alternating pair on A, B, third colour at E, seats BE": 0.0,
    "J5 three sharp different colours, seats AB": 0.0,
    "J5 three sharp different colours, seats AE": 0.0,
    "J5 three sharp different colours, seats BE": 0.0,
    "J5 one upper odd on A, B, seats AB": -1.0,
    "J5 one upper odd on A, B, seats AE": 0.5,
    "J5 one upper odd on A, B, seats BE": 0.5,
    "J6 alternating colours on an odd neutral pair": 1.0,
}   # the table of part P2 of the method


def check_p2(checks, stored):
    P2 = stored["P2_junction"]
    settings = stored["star"]["settings"]
    results = {(s["field"], s["bridge"]): junction_readings(s) for s in settings}
    checks.exact("P2 stored rows: the 26 readings of the method on five settings, stored predictions equal the method's",
                 sorted((row["reading"], tuple(row["setting"])) for row in P2["readings"])
                 == sorted((label, key) for label in PREDICTED for key in results)
                 and all(abs(row["predicted"] - PREDICTED[row["reading"]]) < 1e-9 for row in P2["readings"]))
    for label, prediction in PREDICTED.items():
        rows = [row for row in P2["readings"] if row["reading"] == label]
        mine = [results[tuple(row["setting"])][0][label] for row in rows]
        to_stored = max([abs(m - as_complex(row["ratio"])) for m, row in zip(mine, rows)], default=1.0)
        to_prediction = max(abs(results[key][0][label] - prediction) for key in results)
        checks._line(to_stored <= 1e-9 and to_prediction <= 1e-7,
                     f"P2 {label}: largest deviation {to_stored:.3e} from the stored ratio (tolerance 1e-09), "
                     f"{to_prediction:.3e} from the method's prediction (criterion 1e-07)")
    for label in sorted({row["reading"] for row in P2["readings"] if "bank" in row}):
        rows = [row for row in P2["readings"] if row["reading"] == label and "bank" in row]
        checks.close(f"P2 bank R(z), {label}",
                     max(np.abs(results[tuple(row["setting"])][1][label] - np.array(row["bank"])).max() for row in rows), 1e-9)
    checks.close("P2 J2 bank minus J1 bank (recomputed, and the stored difference)",
                 max([np.abs(r[1]["J2"] - r[1]["J1"]).max() for r in results.values()] + [P2["J2_bank_minus_J1_bank"]]), 1e-12)
    checks.close("P2 J4: the label at E (vacancy or colour) does not change the bank",
                 max(np.abs(r[1]["J4 with a colour at E"] - r[1]["J4 same-colour reference against the local-contact product"]).max()
                     for r in results.values()), 1e-12)
    for name in sorted({row["preparation"] for row in P2["three_seat_sums"]}):
        rows = [row for row in P2["three_seat_sums"] if row["preparation"] == name]
        checks.close(f"P2 three-seat sum, {name}",
                     max(abs(results[tuple(row["setting"])][2][name] - row["sum"]) for row in rows), 1e-9)

    K1 = P2["controls"]["K1_planted_fermion_rule"]
    for key, field in (("K1 string", "string_sign"), ("K1 string and contact phase", "string_sign_with_contact_phase")):
        mine = [results[tuple(row["setting"])][3][key] for row in K1]
        checks.close(f"P2 {key}: planted fermion rule reads -1 (stored value and requirement)",
                     max(max(abs(m - as_complex(row[field])), abs(m + 1)) for m, row in zip(mine, K1)), 1e-7)
    if all("added_after_results" in row for row in K1):
        checks.close("P2 K1 added after results: planted rule on the alternating pair (+1) and the sharp product (0)",
                     max(max(abs(results[tuple(row["setting"])][3]["K1 alternating"] - as_complex(row["added_after_results"]["alternating"])),
                             abs(results[tuple(row["setting"])][3]["K1 sharp product"] - as_complex(row["added_after_results"]["sharp_product"])))
                         for row in K1), 1e-9)
    checks.close("P2 K2: marked H is zero (lowers, same colour, alternating colours; and the stored value)",
                 max([r[3]["K2"] for r in results.values()] + [abs(P2["controls"]["K2_marked_H"])]), 1e-12)
    ordered = [results[(s["field"], s["bridge"])][3] for s in settings]
    checks.close("P2 K3: H(alternating)/H(same colour 1) under the changed law, against the stored ratios",
                 max(abs(c["K3 ratio"] - as_complex(row)) for c, row in zip(ordered, P2["controls"]["K3_changed_law_alternating_over_same"])), 1e-9)
    checks.close("P2 K3: drift of the alternating weight within eight counts, against the stored values",
                 max(abs(c["K3 drift"] - row) for c, row in zip(ordered, P2["controls"]["K3_changed_law_weight_drift"])), 1e-9)
    checks.exceeds("P2 K3 criterion: weight drift within eight counts", min(c["K3 drift"] for c in ordered), 1e-3)
    checks.exceeds("P2 K3 criterion: |H(alternating)/H(same colour 1) + 1|", min(abs(c["K3 ratio"] + 1) for c in ordered), 1e-3)
    checks.close("P2 K3: colour 1 alone is untouched by the changed law", max(c["K3 same colour unchanged"] for c in ordered), 1e-12)
    note("K3 drift: the largest drift over counts 1-8 occurs at count 8 on every setting, so both readings of "
         "'within eight counts' give the stored number (difference "
         f"{max(abs(c['K3 drift'] - c['K3 drift at count 8']) for c in ordered):.1e}).")
    checks.exact("P2 stored verdicts: junction, J2_bank, K1, K2, K3 all true and the stored departure inside 1e-7",
                 all(P2["passed"].values()) and P2["largest_departure_from_prediction"] < 1e-7)
    worst = max(P2["by_reading"], key=P2["by_reading"].get)
    note(f"stored largest departure {P2['largest_departure_from_prediction']:.3e} sits on '{worst}'; rounding the "
         f"prediction 1/sqrt(2) to twelve decimals alone gives {abs(round(S2, 12) - S2):.3e}, and rounding 1/3 gives "
         f"{abs(round(1 / 3, 12) - 1 / 3):.3e} (stored {P2['by_reading']['J3 independent maximally mixed colours']:.3e}).")


# --------------------------------------------------------------------------- P1

def haar_unitary(n, rng):
    q, r = np.linalg.qr(rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n)))
    return q * (np.diag(r) / np.abs(np.diag(r)))


def class_symmetry(words, u, v):
    """W = product over holders of (u on colours, v on {vacancy, upper}, 1 on the lower)."""
    single = np.zeros((6, 6), dtype=complex)
    for i, a in enumerate(COLOURS):
        for j, b in enumerate(COLOURS):
            single[a, b] = u[i, j]
    for i, a in enumerate(NEUTRALS):
        for j, b in enumerate(NEUTRALS):
            single[a, b] = v[i, j]
    single[LOWER, LOWER] = 1
    table = np.array(words)
    W = np.ones((len(words), len(words)), dtype=complex)
    for seat in range(table.shape[1]):
        W *= single[table[:, seat][:, None], table[:, seat][None, :]]
    return W


def place_tables(space, labels):
    """For every permutation of the stocks of one class: where each word goes when their labels are permuted in place."""
    count = sum(label in labels for label in space.words[0])
    tables = {}
    for sigma in itertools.permutations(range(count)):
        target = np.empty(len(space.words), dtype=int)
        for j, w in enumerate(space.words):
            seats = [i for i, label in enumerate(w) if label in labels]
            moved = list(w)
            for k, seat in enumerate(seats):
                moved[seat] = w[seats[sigma[k]]]
            target[j] = space.index[tuple(moved)]
        tables[sigma] = target
    return tables


def channel_parts(tables, vector):
    """Central Young projections of a vector: symmetric, alternating and, for three stocks, mixed."""
    if len(tables) == 1:
        return [vector]
    images = {}
    for sigma, target in tables.items():
        images[sigma] = np.empty_like(vector)
        images[sigma][target] = vector
    symmetric = sum(images.values()) / len(images)
    alternating = sum(permutation_sign(sigma) * image for sigma, image in images.items()) / len(images)
    return [symmetric, alternating] + ([vector - symmetric - alternating] if len(tables) == 6 else [])


def channel_weights(colour_tables, neutral_tables, vector):
    return np.array([np.vdot(part, part).real for colour_part in channel_parts(colour_tables, vector)
                     for part in channel_parts(neutral_tables, colour_part)])


FORK_SCHEDULE = [[(C, leaf)] for leaf in CONTACTS] * 3
LAYER_SCHEDULE = [[(C, A)], [(A, E), (C, B)], [(C, D)]] * 8
# arrangements (C, A, B, D, E) that reproduce the stored control values; found by search, see the report
T3_CASES = {"two colours, two neutrals, one lower": (1, 0, 4, 2, 5), "three colours, one neutral, one lower": (1, 2, 0, 3, 5)}


def alternating_against_fermions(initial, readings, schedule, order=None, idle_other_contacts=False, by_charge=False,
                                 tree=STAR):
    """T3.  The registered engine from the alternating colour preparation against identical fermions.

    Returns the largest amplitude deviation from epsilon x (fermion amplitude) over the schedule and the
    largest difference of a pattern probability when the fermions lack the contact phase.  A pattern keeps
    the labels of the other stocks; with by_charge it keeps only the charge at each holder.
    """
    modes = list(range(len(initial))) if order is None else list(order)
    seats = [seat for seat in modes if initial[seat] in COLOURS]
    base = [initial[seat] for seat in seats]
    n = len(seats)
    preparation = []
    for p in itertools.permutations(range(n)):
        w = list(initial)
        for k, seat in enumerate(seats):
            w[seat] = base[p[k]]
        preparation.append((permutation_sign(p) / math.sqrt(math.factorial(n)), tuple(w)))
    registered = WordSpace(tree, arrangements(initial), initial, readings)
    pattern_of = lambda w: tuple(FERMION if label in COLOURS else label for label in w)
    fermions = WordSpace(tree, arrangements(pattern_of(initial)), pattern_of(initial), readings)
    pattern = np.array([fermions.index[pattern_of(w)] for w in registered.words])
    epsilon = np.array([permutation_sign([base.index(w[seat]) for seat in modes if w[seat] in COLOURS])
                        for w in registered.words]) / math.sqrt(math.factorial(n))
    is_fermion = lambda label: label == FERMION
    rate = (lambda w, a, b: G if is_fermion(w[a]) or is_fermion(w[b]) else 0.0) if idle_other_contacts else None
    v = registered.state(preparation)
    f = bare = fermions.state([(1, pattern_of(initial))])
    charges = sorted({tuple(CHARGE[label] for label in w) for w in fermions.words})
    charge_of = np.array([charges.index(tuple(CHARGE[label] for label in w)) for w in fermions.words])
    cache, deviation, difference = {}, 0.0, 0.0
    for active in schedule:
        key = tuple(active)
        if key not in cache:
            cache[key] = (registered.count(active),
                          fermions.count(active, fermion_rule(is_fermion, True, modes), rate),
                          fermions.count(active, fermion_rule(is_fermion, False, modes), rate))
        v, f, bare = cache[key][0] @ v, cache[key][1] @ f, cache[key][2] @ bare
        deviation = max(deviation, np.abs(v - epsilon * f[pattern]).max())
        gap = np.bincount(pattern, weights=np.abs(v) ** 2, minlength=len(fermions.words)) - np.abs(bare) ** 2
        if by_charge:
            gap = np.bincount(charge_of, weights=gap, minlength=len(charges))
        difference = max(difference, np.abs(gap).max())
    return deviation, difference


def check_p1(checks, stored):
    P1 = stored["P1_theorem_checks"]
    settings = {(st["field"], st["bridge"]): st["outward"] + [st["outer"]] for st in stored["star"]["settings"]}
    layers = layer_rule(STAR.links, [7, 21, 28, 9])
    checks.exact("P1 registered layers {CA}, {AE, CB}, {CD} from the priorities 7, 9, 21, 28",
                 same_layers(layers, P1["registered_layers"]) and same_layers(layers, LAYER_SCHEDULE[:3]))
    counts = {"CA": [(C, A)], "CB": [(C, B)], "CD": [(C, D)], "AE": [(A, E)], "AE+CB": [(A, E), (C, B)]}

    # T1 on the two full sectors of 1080 words, setting (-1, -1), one seeded random pair u, v per sector
    rng = np.random.default_rng(20261215)
    t1_generator = t1_count = t1_other = 0.0
    for sector, reference, exponentiated in (((2, 2, 1), (1, 0, 4, 2, 5), ("CA", "CB", "CD", "AE")),
                                             ((3, 1, 1), (1, 2, 0, 3, 5), ("CB",))):
        words = words_by_class(5, *sector)
        space = WordSpace(STAR, words, reference, settings[(-1, -1)])
        W = class_symmetry(words, haar_unitary(3, rng), haar_unitary(2, rng))
        assert len(words) == 1080 and np.abs(W @ W.conj().T - np.eye(1080)).max() < 1e-12
        for name, active in counts.items():
            H = space.generator(active)
            t1_generator = max(t1_generator, np.linalg.norm(W @ H - H @ W))
            if name in exponentiated:
                U = expm(-1j * H.toarray())
                t1_count = max(t1_count, np.linalg.norm(W @ U - U @ W))
        permutation = np.zeros((1080, 1080))
        permutation[space.swapped((C, B)), np.arange(1080)] = 1               # a whole exchange
        pulse = np.where([CHARGE[w[0]] == 1 for w in words], ROOTS[1], 1.0)   # a pulse that addresses a charge
        t1_other = max(t1_other, np.linalg.norm(W @ permutation - permutation @ W),
                       np.linalg.norm(W * pulse[None, :] - pulse[:, None] * W))
    checks.close("P1 T1: Frobenius norm of [W, U], single-contact counts CA, CB, CD, AE (sector 2,2,1) and CB "
                 "(sector 3,1,1), seeded random u, v", t1_count, 1e-10)
    checks.close("P1 T1: Frobenius norm of [W, H_M] for CA, CB, CD, AE and the layer {AE, CB}, both sectors", t1_generator, 1e-10)
    checks.close("P1 T1: Frobenius norm of [W, whole exchange] and [W, charge pulse], both sectors", t1_other, 1e-10)

    # T2: channel weights of random states, 24 counts, both schedules, two settings.  The count keeps the set of
    # labels, so a sector splits into blocks of fixed labels; the third block holds two equal colours.
    t2, single = 0.0, {}
    for initial in ((1, 0, 4, 2, 5), (1, 2, 0, 3, 5), (1, 1, 0, 2, 5)):
        for key in ((-1, -1), (-3, -1)):
            space = WordSpace(STAR, arrangements(initial), initial, settings[key])
            colour_tables, neutral_tables = place_tables(space, COLOURS), place_tables(space, NEUTRALS)
            U = {name: space.count(counts[name]) for name in ("CA", "CB", "CD", "AE+CB")}
            # one place transposition (the first two colours in seat order) against the counts
            stocks = sum(label in COLOURS for label in initial)
            first_two = np.zeros((len(space.words), len(space.words)))
            first_two[colour_tables[(1, 0) + tuple(range(2, stocks))], np.arange(len(space.words))] = 1
            single[initial] = max(single.get(initial, 0.0), max(np.abs(first_two @ u - u @ first_two).max() for u in U.values()))
            for trial in range(2):
                x = rng.normal(size=len(space.words)) + 1j * rng.normal(size=len(space.words))
                x /= np.linalg.norm(x)
                start = channel_weights(colour_tables, neutral_tables, x)
                assert abs(start.sum() - 1) < 1e-12 and np.sort(start)[-2] > 1e-3
                for schedule in (["CA", "CB", "CD", "CA", "CB", "CD", "CB", "CA"] * 3, ["CA", "AE+CB", "CD"] * 8):
                    y = x
                    for name in schedule:
                        y = U[name] @ y
                        t2 = max(t2, np.abs(channel_weights(colour_tables, neutral_tables, y) - start).max())
    checks.close("P1 T2: channel weights of random states over 24 counts, both schedules, two settings, "
                 "two and three colours, equal colours included", t2, 1e-12)
    note("T2: the place transposition of the first two colours against the counts, largest entry of the commutator: "
         + ", ".join(f"{value:.3g} (labels {''.join(map(str, initial))})" for initial, value in single.items())
         + ".  With two colours it is central and commutes; with three it does not, and only the central projectors do.")

    # T3: the two arrangements of the stored cases on every setting, and further arrangements and a second
    # mode order on the setting (-1, -1)
    stored_cases = T3_CASES
    t3, control = 0.0, {}
    for key, readings in settings.items():
        for initial in stored_cases.values():
            for name, schedule in (("fork", FORK_SCHEDULE), ("layers", LAYER_SCHEDULE)):
                deviation, control[key, initial, name] = alternating_against_fermions(initial, readings, schedule)
                t3 = max(t3, deviation)
    parked = {}
    for initial in ((1, 2, 5, 0, 4), (5, 4, 1, 0, 2), (5, 1, 2, 3, 0), (1, 4, 2, 5, 3)):
        for name, schedule in (("fork", FORK_SCHEDULE), ("layers", LAYER_SCHEDULE)):
            deviation, parked[initial, name] = alternating_against_fermions(initial, settings[(-1, -1)], schedule)
            t3 = max(t3, deviation)
    for initial in stored_cases.values():
        t3 = max(t3, alternating_against_fermions(initial, settings[(-1, -1)], LAYER_SCHEDULE, order=[4, 2, 0, 3, 1])[0])
    checks.close("P1 T3: alternating two- and three-colour preparations = epsilon x identical fermions, 24 counts, "
                 "fork schedule and registered layers, five settings", t3, 1e-10)
    checks.exceeds("P1 T3c: fermions without the contact phase differ in some pattern probability "
                   "(stored arrangements, both schedules, five settings)", min(control.values()), 1e-3)
    worst = max(abs(control[tuple(case["setting"]), stored_cases[case["sector"]], "fork"] - case["T3_without_contact_phase"])
                for case in P1["cases"])
    checks.close("P1 T3c stored values (six decimals; arrangement and schedule guessed, see report)", worst, 1e-6)
    checks.exact("P1 stored verdicts: T1, T2, T3 inside the method's tolerances and the control differs",
                 all(P1["passed"].values()) and P1["largest"]["T1"] < 1e-10 and P1["largest"]["T2"] < 1e-12
                 and P1["largest"]["T3"] < 1e-10 and all(case["T3_without_contact_phase"] > 1e-3 for case in P1["cases"])
                 and all(case["words"] == 1080 for case in P1["cases"]))
    note("T3c on other arrangements, setting (-1, -1): " + ", ".join(
        f"{''.join(map(str, initial))} {name} {value:.3g}" for (initial, name), value in parked.items())
        + ".  With one of two colours parked at E the fork schedule holds no contact between two colours, and the "
          "control cannot differ there.")
    # the generator of the method names the fermion modes only: with contacts between two other stocks left idle
    idle = {key: [alternating_against_fermions(initial, settings[key], schedule, idle_other_contacts=True)[0]
                  for initial in stored_cases.values() for schedule in (FORK_SCHEDULE, LAYER_SCHEDULE)]
            for key in ((-1, -1), (-3, -1))}
    note("T3 needs the other stocks to keep their registered exchange.  With contacts between two other stocks "
         "left idle the deviation is " + "; ".join(f"setting {key}: " + ", ".join(f"{x:.4f}" for x in values)
                                                   for key, values in idle.items())
         + " (two colours fork, layers; three colours fork, layers).  The fork schedule with three colours holds "
           "no contact between two other stocks.")


# --------------------------------------------------------------------------- P3

PATH = [2004, 2036, 2024, 1940, 1943, 1941, 1949, 1951, 1950, 1938, 4129, 4131, 4130, 4142, 4137, 4139]
PATH_PRIORITIES = [9, 24, 23, 27, 25, 33, 28, 7, 9, 11, 10, 19, 7, 8, 2]
PATH_TREE = Tree(PATH, list(zip(PATH[:-1], PATH[1:])))      # readings outward at the left holder of each link
PATH_LAYERS = layer_rule(PATH_TREE.links, PATH_PRIORITIES)


def path_word(labels, first=7):
    w = [VACANCY] * 16
    for k, label in enumerate(labels):
        w[first + k] = label
    return tuple(w)


def path_run(preparation, readings, electric, rule=None, counts=96, tree=None, layers_per_count=1, rate=None):
    """Probabilities per count that the positive reports span exactly n-1 links and at most 2(n-1) links.

    A count is one layer of the registered order.  `tree` and `layers_per_count` exist for the readings of
    the method text that were tried and set aside.
    """
    reference = preparation[0][1]
    space = WordSpace(PATH_TREE if tree is None else tree, arrangements(reference), reference, readings, electric)
    seats = np.array([[i for i, label in enumerate(w) if label != VACANCY] for w in space.words])
    span, n = seats[:, -1] - seats[:, 0], seats.shape[1]
    U = [space.count(layer, rule, rate) for layer in PATH_LAYERS]
    v, tight, near = space.state(preparation), [], []
    for t in range(counts * layers_per_count):
        v = U[t % len(U)] @ v
        if (t + 1) % layers_per_count:
            continue
        p = np.abs(v) ** 2
        tight.append(p[span == n - 1].sum())
        near.append(p[span <= 2 * (n - 1)].sum())
    return np.array(tight), np.array(near)


def three_colour_alternating(readings, electric, counts=96):
    """The registered generator on labelled words, restricted to the alternating subspace of three colours."""
    labelled = WordSpace(PATH_TREE, arrangements(path_word((1, 2, 3), 6)), path_word((1, 2, 3), 6), readings, electric)
    patterns = arrangements(path_word((1, 1, 1), 6))
    rows, cols, values = [], [], []
    for j, pattern in enumerate(patterns):
        seats = [i for i, label in enumerate(pattern) if label != VACANCY]
        for p in itertools.permutations(COLOURS):
            w = list(pattern)
            for seat, label in zip(seats, p):
                w[seat] = label
            rows.append(labelled.index[tuple(w)])
            cols.append(j)
            values.append(permutation_sign(p) / math.sqrt(6))
    isometry = sp.csr_matrix((values, (rows, cols)), shape=(len(labelled.words), len(patterns)))
    seats = np.array([[i for i, label in enumerate(w) if label != VACANCY] for w in patterns])
    span = seats[:, -1] - seats[:, 0]
    U, leak = [], 0.0
    for layer in PATH_LAYERS:
        HB = labelled.generator(layer) @ isometry
        reduced = (isometry.T @ HB).toarray()
        leak = max(leak, abs(HB - isometry @ sp.csr_matrix(reduced)).max())
        U.append(expm(-1j * reduced))
    v = np.zeros(len(patterns), dtype=complex)
    v[patterns.index(path_word((1, 1, 1), 6))] = 1
    tight, near = [], []
    for t in range(counts):
        v = U[t % 3] @ v
        p = np.abs(v) ** 2
        tight.append(p[span == 2].sum())
        near.append(p[span <= 4].sum())
    return np.array(tight), np.array(near), leak, len(patterns)


def check_p3(checks, stored):
    P3 = stored["P3_retention"]
    # the path has two pairs of equal priorities (7 and 7, 9 and 9); the links of a pair share no end
    other_order = layer_rule(PATH_TREE.links, [p - 1e-6 * i for i, p in enumerate(PATH_PRIORITIES)])
    checks.exact("P3 layers of the 16-holder path from its priorities (equal priorities taken in either order)",
                 same_layers(PATH_LAYERS, P3["layers"]) and same_layers(other_order, P3["layers"]))
    checks.exact("P3 word count: 120 placements times 9 colour pairs", math.comb(16, 2) * 9 == P3["words"])
    readings = [-1] * 7 + [0] + [1] * 7
    is_fermion = lambda label: label == FERMION
    preparations = {"same": [(1, path_word((1, 1)))],
                    "symmetric": [(S2, path_word((1, 2))), (S2, path_word((2, 1)))],
                    "alternating": [(S2, path_word((1, 2))), (-S2, path_word((2, 1)))],
                    "product": [(1, path_word((1, 2)))]}
    window = slice(16, 96)                                  # counts 17 ... 96
    for electric, key in ((True, "electric_on"), (False, "electric_off")):
        S, tag = P3[key], "electric term on" if electric else "extra, electric term off"
        run = {name: path_run(prep, readings, electric) for name, prep in preparations.items()}
        fermi = path_run([(1, path_word((FERMION, FERMION)))], readings, electric, fermion_rule(is_fermion, True))[0]
        bare = path_run([(1, path_word((FERMION, FERMION)))], readings, electric, fermion_rule(is_fermion, False))[0]
        adjacent = {name: values[0] for name, values in run.items()}
        checks.close(f"P3 mean adjacency over counts 17-96, four preparations ({tag})",
                     max(abs(adjacent[name][window].mean() - S["mean_adjacent_counts_17_96"][name]) for name in adjacent), 1e-9)
        checks.close(f"P3 adjacency at counts 8, 16, 32, 64, 96, four preparations ({tag})",
                     max(abs(adjacent[name][int(count) - 1] - values[name])
                         for count, values in S["adjacent_at_counts"].items() for name in adjacent), 1e-9)
        checks.close(f"P3 extra: mean probability of at most two links apart, counts 17-96 ({tag})",
                     max(abs(run[name][1][window].mean() - S["mean_within_two_links_counts_17_96"][name]) for name in run), 1e-9)
        checks.close(f"P3 R1: product = half of symmetric plus alternating, every count ({tag})",
                     max(np.abs(adjacent["product"] - (adjacent["symmetric"] + adjacent["alternating"]) / 2).max(), S["R1"]), 1e-12)
        checks.close(f"P3 R2: same colour = symmetric, every count ({tag})",
                     max(np.abs(adjacent["same"] - adjacent["symmetric"]).max(), S["R2"]), 1e-12)
        checks.close(f"P3 R3: alternating = identical fermions with the contact phase ({tag})",
                     max(np.abs(adjacent["alternating"] - fermi).max(), S["R3"]), 1e-10)
        difference = adjacent["symmetric"][window].mean() - adjacent["alternating"][window].mean()
        checks.close(f"P3 R4/R5 difference symmetric minus alternating against the stored value ({tag})",
                     abs(difference - S["R4_difference"]), 1e-9)
        if electric:
            checks.exceeds("P3 R4 criterion: symmetric minus alternating mean adjacency", difference, 0.05)
        checks.close(f"P3 extra 'R6' (not in the method): largest |adjacency of fermions without contact phase - alternating| ({tag})",
                     abs(np.abs(bare - adjacent["alternating"]).max() - S["R6_fermions_without_contact_phase"]), 1e-9)
        checks.close(f"P3 remark: on a path fermions without the contact phase equal the same-colour pair ({tag})",
                     np.abs(bare - adjacent["same"]).max(), 1e-12)
        added = S.get("added_after_results_symmetric_share_of_a_sharp_product_pair_found_adjacent")
        if added:
            sym, alt = adjacent["symmetric"], adjacent["alternating"]
            checks.close(f"P3 added after results: symmetric share of an adjacent sharp-product pair ({tag}; six decimals)",
                         max(abs(sym[window].mean() / (sym[window].mean() + alt[window].mean()) - added["counts_17_96"]),
                             abs(sym[15] / (sym[15] + alt[15]) - added["count_16"])), 1e-6)
    checks.exact("P3 stored verdicts R1-R4 true", all(P3["passed"].values()))
    space = WordSpace(PATH_TREE, arrangements(path_word((1, 1))), path_word((1, 1)), readings)
    at_end = np.array([w[0] != VACANCY or w[-1] != VACANCY for w in space.words])
    U = [space.count(layer) for layer in PATH_LAYERS]
    v, reached = space.state([(1, path_word((1, 1)))]), []
    for count in range(1, 17):
        v = U[(count - 1) % len(U)] @ v
        reached.append(float(np.sum(np.abs(v[at_end]) ** 2)))
    first = next(count for count, p in enumerate(reached, start=1) if p > 1e-12)
    note(f"P3: a stock of the same-colour pair is first reported at an end holder of the path at count {first} "
         f"(probability {reached[first - 1]:.4f}; {reached[15]:.4f} at count 16), so the window 17-96 lies after the "
         "first reflections.")

    three = P3.get("added_after_results_three_colours")
    if three:
        readings3 = [-1] * 6 + [0, 1] + [2] * 7             # three colours at 1949, 1951, 1950
        worst = leak_worst = fermi_worst = 0.0
        for electric, key in ((True, "electric_on"), (False, "electric_off")):
            S = three[key]
            symmetric = path_run([(1, path_word((1, 1, 1), 6))], readings3, electric)
            tight, near, leak, patterns = three_colour_alternating(readings3, electric)
            runs = {"symmetric": symmetric, "alternating": (tight, near)}
            for name, (a, b) in runs.items():
                worst = max([worst, abs(a[window].mean() - S["mean_three_consecutive_counts_17_96"][name]),
                             abs(b[window].mean() - S["mean_span_at_most_four_links_counts_17_96"][name])]
                            + [abs(a[int(count) - 1] - values[name]) for count, values in S["three_consecutive_at_counts"].items()])
            leak_worst = max(leak_worst, leak)
            fermi = path_run([(1, path_word((FERMION,) * 3, 6))], readings3, electric, fermion_rule(is_fermion, True))[0]
            fermi_worst = max(fermi_worst, np.abs(fermi - tight).max())
            assert S["readings_left_to_right"] == [-1, 0, 1, 2] and patterns == three["words"]
        checks.close("P3 added after results: three colours at 1949, 1951, 1950 (start seats guessed), all stored readings", worst, 1e-9)
        checks.close("P3 added: registered generator leaves the three-colour alternating subspace invariant", leak_worst, 1e-12)
        checks.close("P3 added: three-colour alternating subspace = three identical fermions with the contact phase", fermi_worst, 1e-10)


# --------------------------------------------------------------------------- P4

def balanced_content(labels, seats):
    rows = [seats // labels + (1 if i < seats % labels else 0) for i in range(labels)]
    return sum(r * (r - 1) // 2 - i * r for i, r in enumerate(rows))


def check_p4(checks, stored):
    table = {(row["labels"], row["seats"]): row for row in stored["P4_bounds"]["table"]}
    worst, exact = 0.0, set(table) == {(n, m) for n in (2, 3) for m in range(2, 7)}
    for (n, m), row in sorted(table.items()):
        dim = n ** m
        grid = np.arange(dim).reshape([n] * m)
        swap = lambda x, y: np.eye(dim)[grid.swapaxes(x, y).ravel()]
        pairs = list(itertools.combinations(range(m), 2))
        least = np.linalg.eigvalsh(sum(swap(x, y) for x, y in pairs))[0]
        # P = -1 on every adjacent pair  <=>  null vector of the sum of the projectors (1 + P)/2
        odd = int(np.sum(np.linalg.eigvalsh(sum(np.eye(dim) + swap(x, x + 1) for x in range(m - 1))) < 1e-9))
        content = balanced_content(n, m)
        worst = max(worst, abs(least - content), abs(least - row["least_sum_of_pair_signs"]),
                    abs(least / len(pairs) - row["least_mean_pair_sign"]))
        binomial = math.comb(n, m)
        exact = exact and (content == row["balanced_content"] and len(pairs) == row["pairs"]
                           and odd == row["states_with_every_adjacent_pair_odd"] == binomial == row["binomial"])
    checks.close("P4 least eigenvalue of the sum of pair swaps = balanced content sum = stored value, 2-3 labels, 2-6 seats", worst, 1e-9)
    checks.exact("P4 dimension of the space reading -1 on every adjacent pair = C(n, m) = stored value; contents and pair counts",
                 exact and stored["P4_bounds"]["passed"] is True)


# --------------------------------------------------------------------------- the derivations D2-D5

def check_derivations(checks, stored):
    settings = stored["star"]["settings"]

    # D4: routes on charge patterns for the schedule A B D A B D B A
    routes = []

    def walk(n, movers, tags, power, content):
        if n == 8:
            routes.append((" ".join(tags), power, frozenset(movers), dict(content)))
            return
        leaf = CONTACTS[n]
        ends = (C in movers, leaf in movers)
        options = [("1", movers), ("x", movers ^ {C, leaf})] if ends[0] != ends[1] else [("2" if ends[0] else "0", movers)]
        for tag, after in options:
            moved = dict(content)
            if tag == "x":
                moved[C], moved[leaf] = moved[leaf], moved[C]
            found = (n + 1) in PULSES and PULSES[n + 1] in after
            walk(n + 1, after, tags + [tag], power + found, moved)

    walk(0, frozenset({C, D}), [], 0, {C: "m1", A: "r1", B: "r2", D: "m2"})
    home = [r for r in routes if r[2] == frozenset({C, D})]
    top, bottom = [r for r in home if r[1] == 3], [r for r in home if r[1] == 0]
    ok = (len(routes) == 55 and len(home) == 11 and [sum(r[1] == power for r in home) for power in range(5)] == [1, 4, 5, 1, 0]
          and top[0][0] == "1 x x x x x 0 x" and bottom[0][0] == "x 0 1 x x 1 x 1"
          and all(r[0].count("0") == 1 and r[0].count("2") == 0 for r in top + bottom)
          and (top[0][3][C], top[0][3][D]) == ("m2", "m1") and (bottom[0][3][C], bottom[0][3][D]) == ("m1", "m2"))

    def movers_at_reference_contact(tags):
        movers = {C, D}
        for leaf, tag in zip(CONTACTS, tags.split()):
            if tag == "0":
                return movers
            if tag == "x":
                movers = movers ^ {C, leaf}

    ok = ok and CONTACTS[6] == CONTACTS[1] == B and all(movers_at_reference_contact(r[0]) == {A, D} for r in top + bottom)
    checks.exact("D4 routes: 55 routes, eleven return (1, 4, 5, 1 with the powers 0 to 3), the z^3 route with the movers "
                 "exchanged and the z^0 route with the movers in place, each with one contact between two reference "
                 "stocks (count 7 and count 2, on C-B, the movers at A and D both times) and none between the movers", ok)

    # D4 in general: H/H(reference) = expectation of P_movers x P_AB for random entangled label states
    rng = np.random.default_rng(4)
    worst = 0.0
    words = words_by_class(5, 2, 3, 0, pinned={4: VACANCY})
    for setting in settings:
        readings = setting["outward"] + [setting["outer"]]
        space = WordSpace(STAR, words, (1, 0, 0, 1, 0), readings)
        U = {leaf: space.count([(C, leaf)]) for leaf in (A, B, D)}
        harmonic_of = lambda vector: third_harmonic(fly(space, U, vector, 1))
        reference = harmonic_of(space.state([(1, (1, 0, 0, 1, 0))]))
        for trial in range(2):
            amplitude = {}
            for c1, c2 in itertools.product(COLOURS, repeat=2):
                for n1, n2 in itertools.product(NEUTRALS, repeat=2):
                    amplitude[(c1, n1, n2, c2, VACANCY)] = rng.normal() + 1j * rng.normal()
            norm = math.sqrt(sum(abs(a) ** 2 for a in amplitude.values()))
            amplitude = {w: a / norm for w, a in amplitude.items()}
            swap_sign = sum(np.conj(amplitude[(w[3], w[2], w[1], w[0], w[4])]) * a for w, a in amplitude.items())
            worst = max(worst, abs(harmonic_of(space.state([(a, w) for w, a in amplitude.items()])) / reference - swap_sign))
    checks.close("D4 identity: H/H(reference) = expectation of P_movers x P_AB for random entangled label states, "
                 "five settings", worst, 1e-10)

    # D5 at charge differences the study does not use
    worst = 0.0
    for word, charge, dq in (((1, 5, 5, 1, 5), 1, 4), ((4, 1, 1, 4, 1), 0, -1), ((4, 5, 5, 4, 5), 0, 3), ((0, 5, 5, 0, 5), 0, 3)):
        for setting in settings:
            H = third_harmonic(fork_bank([(1, word)], setting["outward"] + [setting["outer"]], charge))
            worst = max(worst, abs(H / h_plus(setting["outward"], dq) - 1))
    checks.close("D5 product formula at charge differences +4, -1, +3 (colours among lowers, uppers among colours, "
                 "neutrals among lowers)", worst, 1e-10)

    # D2: the mixed channel of three stocks is two-dimensional, so its reading is not fixed by the channel weights
    def weights3(state):
        images = {sigma: np.transpose(state, sigma) for sigma in itertools.permutations(range(3))}
        symmetric = sum(images.values()) / 6
        alternating = sum(permutation_sign(sigma) * image for sigma, image in images.items()) / 6
        return np.array([np.sum(np.abs(part) ** 2) for part in (symmetric, state - symmetric - alternating, alternating)])

    def on_three_routes(state):
        """Channel weights and swap sign of the two seats presented at the fork, for seats AB, AE and BE."""
        presented = (state, np.transpose(state, (0, 2, 1)), np.transpose(state, (2, 1, 0)))
        return [weights3(x) for x in presented], [float(np.sum(x * np.transpose(x, (1, 0, 2)))) for x in presented]

    pair_and_third = np.zeros((3, 3, 3))                     # alternating colour pair on A, B, third colour at E
    pair_and_third[0, 1, 2], pair_and_third[1, 0, 2] = S2, -S2
    odd_upper = np.zeros((2, 2, 2))                          # the published odd pair: one upper on A or B, E vacant
    odd_upper[1, 0, 0], odd_upper[0, 1, 0] = S2, -S2
    worst = 0.0
    for state, weights, signs in ((pair_and_third, (0, 2 / 3, 1 / 3), (-1, 0, 0)), (odd_upper, (0, 1, 0), (-1, 0.5, 0.5))):
        found_weights, found_signs = on_three_routes(state)
        worst = max([worst] + [np.abs(w - np.array(weights)).max() for w in found_weights]
                    + [abs(x - y) for x, y in zip(found_signs, signs)])
    checks.close("D2 limit: equal channel weights on the three routes, (0, 2/3, 1/3) for the colour pair with a third "
                 "colour and (0, 1, 0) for the odd upper pair, while the swap signs are -1, 0, 0 and -1, 1/2, 1/2", worst, 1e-12)

    # D2: a charge report that is selected on changes the channel weights (sharp product pair on the path)
    pair = WordSpace(PATH_TREE, arrangements(path_word((1, 2))), path_word((1, 2)), [-1] * 7 + [0] + [1] * 7)
    relabel = np.array([pair.index[tuple({1: 2, 2: 1}.get(label, label) for label in w)] for w in pair.words])
    seats = np.array([[i for i, label in enumerate(w) if label != VACANCY] for w in pair.words])
    adjacent = seats[:, 1] - seats[:, 0] == 1
    symmetric_weight = lambda x: float(np.sum(np.abs(x + x[relabel]) ** 2) / 4 / np.sum(np.abs(x) ** 2))
    U = [pair.count(layer) for layer in PATH_LAYERS]
    v, unselected, selected = pair.state([(1, path_word((1, 2)))]), 0.0, {}
    for count in range(1, 97):
        v = U[(count - 1) % len(U)] @ v
        unselected = max(unselected, abs(symmetric_weight(v) - 0.5))
        selected[count] = symmetric_weight(np.where(adjacent, v, 0.0))
    checks.close("D2 limit: without selection a sharp product pair on the path keeps the symmetric weight 1/2, counts 1-96",
                 unselected, 1e-12)
    checks.exceeds("D2 limit: selected on the report 'adjacent' at count 16, the symmetric weight of that pair departs from 1/2",
                   abs(selected[16] - 0.5), 1e-3)
    added = stored["P3_retention"]["electric_on"].get("added_after_results_symmetric_share_of_a_sharp_product_pair_found_adjacent")
    if added:
        checks.close("D2 limit: that selected weight, computed on the selected state, is the stored share at count 16 (six decimals)",
                     abs(selected[16] - added["count_16"]), 1e-6)
    note(f"D2: symmetric weight of a sharp product pair selected on the report 'adjacent': {selected[16]:.6f} at count 16, "
         f"between {min(selected[c] for c in range(17, 97)):.4f} and {max(selected[c] for c in range(17, 97)):.4f} over counts 17-96; "
         "without selection it is 0.5 at every count.")

    # D3 on a second tree with two junctions (1 and 3), an upper and a lower present, layers from arbitrary priorities
    second = Tree(range(7), [(0, 1), (1, 2), (1, 3), (3, 4), (3, 5), (5, 6)])
    layers = layer_rule(second.links, [5, 3, 8, 1, 9, 4])
    worst, least = 0.0, 1.0
    for initial, order in (((1, 0, 4, 2, 0, 5, 0), None), ((0, 1, 5, 0, 2, 4, 0), [3, 6, 0, 5, 1, 4, 2])):
        deviation, difference = alternating_against_fermions(initial, [-1, 2, 0, -2, 1, 3], layers * 6, order=order, tree=second)
        worst, least = max(worst, deviation), min(least, difference)
    checks.close("D3 on a second tree with two junctions (seven holders, an upper and a lower present, two mode orders): "
                 "alternating = epsilon x identical fermions, 24 counts", worst, 1e-10)
    checks.exceeds("D3 on the second tree: fermions without the contact phase differ in some pattern probability", least, 1e-3)

    # D3: is the electric term one-body for the colours?  e(x,y) + e(u,v) = e(x,u) + e(y,v) holds for one-body terms
    def two_body_part(space, seats):
        energy = {}
        for w, e in zip(space.words, space.energy):
            at = tuple(i for i, label in enumerate(w) if label != VACANCY)
            energy[at] = e
        pair = lambda x, y: energy[tuple(sorted((x, y)))]
        return max(abs(pair(x, y) + pair(u, v) - pair(x, u) - pair(y, v))
                   for x, y, u, v in itertools.permutations(seats, 4))
    star = WordSpace(STAR, arrangements((1, 0, 0, 1, 0)), (1, 0, 0, 1, 0), [-1, -3, 1, -1])
    path = WordSpace(PATH_TREE, arrangements(path_word((1, 1))), path_word((1, 1)), [-1] * 7 + [0] + [1] * 7)
    seats = np.array([[i for i, label in enumerate(w) if label != VACANCY] for w in path.words])
    checks.close("D3 remark: on the fork (seats C, A, B, D) the electric term is one-body for two colours", two_body_part(star, range(4)), 1e-12)
    checks.close("D3 remark: with E in reach the electric term has the pair part 2/108",
                 abs(two_body_part(star, range(5)) - 2 / 108), 1e-12)
    checks.close("D3 remark: on the path the electric term is the pair interaction (15 - separation)/108",
                 np.abs(path.energy - (15 - (seats[:, 1] - seats[:, 0])) / 108).max(), 1e-12)

    # D3 in its free domain: without the electric term the alternating pair on the path is a determinant of the
    # amplitudes of one stock; with the electric term, a pure pair term there, it is not
    one = WordSpace(PATH_TREE, arrangements(path_word((1,))), path_word((1,)), [0] * 15, electric=False)
    seat = np.array([w.index(1) for w in one.words])
    steps = []
    for layer in PATH_LAYERS:
        step = np.zeros((16, 16), dtype=complex)
        step[np.ix_(seat, seat)] = one.count(layer)          # from the word basis to the seat basis
        steps.append(step)
    amplitude, determinant = np.eye(16, dtype=complex), []
    for count in range(96):
        amplitude = steps[count % len(steps)] @ amplitude
        x, y = amplitude[:, 7], amplitude[:, 8]              # the two stocks start at 1951 and 1950
        determinant.append(float(np.sum(np.abs(x[:-1] * y[1:] - y[:-1] * x[1:]) ** 2)))
    alternating = [(S2, path_word((1, 2))), (-S2, path_word((2, 1)))]
    readings = [-1] * 7 + [0] + [1] * 7
    off, on = (path_run(alternating, readings, electric)[0] for electric in (False, True))
    checks.close("D3 free domain: on the path without the electric term the adjacency of the alternating pair is the "
                 "determinant of one-stock amplitudes, counts 1-96", np.abs(off - np.array(determinant)).max(), 1e-12)
    checks.exceeds("D3 limit: with the electric term, a pure pair term on the path, the adjacency of the alternating pair "
                   "departs from that determinant", np.abs(on - np.array(determinant)).max(), 1e-3)


# --------------------------------------------------------------------------- what the junction ratios cannot see

def no_exchange_between_colours(word, a, b):
    """Planted law (a rate): a contact between two colours enables no exchange."""
    return 0.0 if word[a] in COLOURS and word[b] in COLOURS else G


def reversed_between_colours(word, a, b):
    """Planted law (a sign): the exchange of two different colours enters with the opposite sign."""
    return -1.0 if word[a] in COLOURS and word[b] in COLOURS and word[a] != word[b] else 1.0


# name, engine options, whether the law keeps the class symmetry of D1, and R4 as a multiple of the registered R4
PLANTED_LAWS = (("no exchange between two colours", {"rate": no_exchange_between_colours}, True, 0),
                ("exchange of two different colours reversed in sign", {"rule": reversed_between_colours}, False, -1))


def check_scope(checks, stored):
    """D4 lets the rule for a contact between two reference stocks cancel and never lets the movers meet.

    Two planted rules for a contact between two colours are run through every junction reading and through
    the retention on the path.  The first keeps the class symmetry of D1, the second is label-dependent.
    """
    settings = stored["star"]["settings"]
    registered = [junction_readings(setting) for setting in settings]
    readings, window = [-1] * 7 + [0] + [1] * 7, slice(16, 96)
    symmetric = [(S2, path_word((1, 2))), (S2, path_word((2, 1)))]
    alternating = [(S2, path_word((1, 2))), (-S2, path_word((2, 1)))]

    def retention(law):
        mean = lambda preparation: path_run(preparation, readings, True, **law)[0][window].mean()
        return mean(symmetric) - mean(alternating)

    r4 = retention({})
    banks = ("J3 alternating colour pair", "J3 same colour against the local-contact product",
             "J4 same-colour reference against the local-contact product")
    words = words_by_class(5, 2, 2, 1)
    sector = WordSpace(STAR, words, (1, 0, 4, 2, 5), settings[0]["outward"] + [settings[0]["outer"]])
    rng = np.random.default_rng(783)
    W = class_symmetry(words, haar_unitary(3, rng), haar_unitary(2, rng))
    for name, law, symmetric_law, factor in PLANTED_LAWS:
        commutator = max(np.linalg.norm(W @ H - H @ W) for H in
                         (sector.generator([link], law.get("rule"), law.get("rate")) for link in STAR.links))
        if symmetric_law:
            checks.close(f"Scope, {name}: the law keeps the class symmetry of D1, Frobenius norm of [W, H_M], four contacts",
                         commutator, 1e-10)
        else:
            checks.exceeds(f"Scope, {name}: the law breaks the class symmetry of D1, Frobenius norm of [W, H_M]",
                           commutator, 1e-3)
        planted = [junction_readings(setting, law) for setting in settings]
        checks.close(f"Scope, {name}: all 26 junction ratios stay on the method's predictions, five settings",
                     max(abs(run[0][label] - PREDICTED[label]) for run in planted for label in PREDICTED), 1e-7)
        gap = {label: [np.abs(mine[1][label] - theirs[1][label]).max() for mine, theirs in zip(planted, registered)]
               for label in banks}
        checks.exceeds(f"Scope, {name}: the bank R(z) of the alternating colour pair departs from the registered bank, "
                       "every setting", min(gap[banks[0]]), 1e-3)
        checks.close(f"Scope, {name}: the banks of the two same-colour references are the registered ones",
                     max(gap[banks[1]] + gap[banks[2]]), 1e-12)
        checks.close(f"Scope, {name}: symmetric minus alternating mean adjacency on the path (R4) is "
                     + ("minus the registered difference" if factor else "0"),
                     abs(retention(law) - factor * r4), 1e-10)
    note(f"Scope: the registered R4 difference is {r4:+.6f}; with no exchange between two colours it is 0 and with the "
         "exchange of two different colours reversed in sign it is the negative, while every junction ratio stays in place.")


# --------------------------------------------------------------------------- record of the first run

def differences(first, final, path=""):
    """Paths at which two stored result trees differ (numbers beyond 1e-9), entries added later left aside."""
    if isinstance(first, dict) and isinstance(final, dict):
        out = []
        for key in sorted(set(first) | set(final)):
            if "added_after_results" in key:
                continue
            if key not in first or key not in final:
                out.append(f"{path}/{key} (present in one file only)")
            else:
                out += differences(first[key], final[key], f"{path}/{key}")
        return out
    if isinstance(first, list) and isinstance(final, list) and len(first) == len(final):
        return [d for i, (x, y) in enumerate(zip(first, final)) for d in differences(x, y, f"{path}[{i}]")]
    if isinstance(first, (int, float)) and isinstance(final, (int, float)) and not isinstance(first, bool):
        return [] if abs(first - final) <= 1e-9 else [f"{path} ({first} -> {final})"]
    return [] if first == final else [f"{path} ({first} -> {final})"]


def note_first_run(stored):
    name = "first_run_with_T3_defect.json"
    if not os.path.exists(os.path.join(HERE, name)):
        return
    with open(os.path.join(HERE, name)) as handle:
        first = json.load(handle)
    found = differences(first, stored)
    note(f"{name} differs from the stored results (entries added later aside) at {len(found)} places: "
         + "; ".join(found))


# --------------------------------------------------------------------------- readings tried and set aside

def note_alternatives(stored, published):
    """Values under the other readings of the method text (NOTE lines, no verdict)."""
    settings = {(st["field"], st["bridge"]): st["outward"] + [st["outer"]] for st in stored["star"]["settings"]}

    # engine: the specification's third terminal comparison under the other orientations of its two readings
    values = []
    for first_link, second_link in (((16, 12), (16, 0)), ((12, 16), (0, 16)), ((12, 16), (16, 0))):
        for pair in ((-1, -2), (-2, -1)):
            space = WordSpace(Tree([12, 16, 0], [first_link, second_link]), arrangements((1, 1, 5)), (1, 1, 5), list(pair))
            v = space.state([(1, (1, 1, 5))])
            turns = [space.count([first_link]), space.count([second_link])]
            for n in range(3):
                v = turns[n % 2] @ v
            values.append(sum(abs(v[i]) ** 2 for i, w in enumerate(space.words) if w[0] == LOWER))
    note(f"alternative, engine: the third terminal comparison of the specification under the three other orientations "
         f"of its two readings gives {min(values):.9f} to {max(values):.9f} (specification .249880716).")

    # P0: the published odd control with the contact phase added to the hop sign
    with_phase = movers_rule(-3, True)
    gaps, ratios = [], []
    for panel in published["panels"]:
        bank = fork_bank([(1, (5, 0, 0, 5, 0))], panel["outward"] + [panel["field"]], -3, rule=with_phase)
        gaps.append(np.abs(bank - np.array(panel["odd"])).max())
        ratios.append(abs(third_harmonic(bank) / h_plus(panel["outward"], -3) + 1))
    note(f"alternative, P0 odd control with the contact phase added to the hop sign: the bank departs from the "
         f"published one by {min(gaps):.3f} to {max(gaps):.3f} on the five panels; H/H+ stays at -1 (largest "
         f"deviation {max(ratios):.1e}).")

    # P1 T3c: arrangement, schedule and pattern
    cases = stored["P1_theorem_checks"]["cases"]
    shapes = {"two colours, two neutrals, one lower": (2, 2, 1), "three colours, one neutral, one lower": (3, 1, 1)}
    for sector, shape in shapes.items():
        target = {tuple(case["setting"]): case["T3_without_contact_phase"] for case in cases if case["sector"] == sector}
        tried, hits = 0, []
        for word in words_by_class(5, *shape):
            if [label for label in word if label in COLOURS] != list(range(1, shape[0] + 1)):
                continue                                     # one representative per placement of the colours
            tried += 1
            if all(abs(alternating_against_fermions(word, settings[key], FORK_SCHEDULE)[1] - value) < 1e-6
                   for key, value in target.items()):
                hits.append("".join(map(str, word)))
        other = []
        for key, value in target.items():
            layers = alternating_against_fermions(T3_CASES[sector], settings[key], LAYER_SCHEDULE)[1]
            once = alternating_against_fermions(T3_CASES[sector], settings[key], FORK_SCHEDULE[:8])[1]
            coarse = alternating_against_fermions(T3_CASES[sector], settings[key], FORK_SCHEDULE, by_charge=True)[1]
            other.append(f"setting {key}: stored {value:.6f}, registered layers {layers:.6f}, fork schedule once "
                         f"{once:.6f}, patterns by charge only {coarse:.6f}")
        note(f"alternative, P1 T3c, {sector}: of {tried} arrangements (C, A, B, D, E) the fork schedule run three "
             f"times gives the stored values for {', '.join(hits)} only.  " + "; ".join(other) + ".")

    # P3: orientation of the readings and definition of a count
    readings, window = [-1] * 7 + [0] + [1] * 7, slice(16, 96)
    symmetric = [(S2, path_word((1, 2))), (S2, path_word((2, 1)))]
    alternating = [(S2, path_word((1, 2))), (-S2, path_word((2, 1)))]
    mirrored = Tree(PATH, [(y, x) for x, y in PATH_TREE.links])
    S = stored["P3_retention"]["electric_on"]
    lines = [f"stored {S['mean_adjacent_counts_17_96']['symmetric']:.6f}, {S['mean_adjacent_counts_17_96']['alternating']:.6f} "
             f"and at count 8 {S['adjacent_at_counts']['8']['symmetric']:.6f}, {S['adjacent_at_counts']['8']['alternating']:.6f}"]
    for name, tree, per in (("readings outward at the right holder", mirrored, 1), ("a count of three layers", None, 3),
                            ("both", mirrored, 3)):
        a = path_run(symmetric, readings, True, tree=tree, layers_per_count=per)[0]
        b = path_run(alternating, readings, True, tree=tree, layers_per_count=per)[0]
        lines.append(f"{name}: {a[window].mean():.6f}, {b[window].mean():.6f} and at count 8 {a[7]:.6f}, {b[7]:.6f}")
    note("alternative, P3 mean adjacency over counts 17-96 (symmetric, alternating; electric term on): " + "; ".join(lines) + ".")

    # P3: the share added after the results, as the mean of the share per count
    for electric, key in ((True, "electric_on"), (False, "electric_off")):
        added = stored["P3_retention"][key].get("added_after_results_symmetric_share_of_a_sharp_product_pair_found_adjacent")
        if added:
            a, b = path_run(symmetric, readings, electric)[0], path_run(alternating, readings, electric)[0]
            note(f"alternative, P3 symmetric share ({key}): stored {added['counts_17_96']:.6f}; the mean over counts 17-96 "
                 f"of the share per count is {(a[window] / (a[window] + b[window])).mean():.6f}.")

    # P3: three colours started one holder to the right and one to the left
    three = stored["P3_retention"].get("added_after_results_three_colours")
    if three:
        is_fermion = lambda label: label == FERMION
        lines = []
        for first, name in ((7, "1951, 1950, 1938"), (5, "1941, 1949, 1951")):
            readings3 = [-1] * first + [0, 1] + [2] * (13 - first)
            for electric, key in ((True, "electric_on"), (False, "electric_off")):
                s = path_run([(1, path_word((1, 1, 1), first))], readings3, electric)[0][window].mean()
                f = path_run([(1, path_word((FERMION,) * 3, first))], readings3, electric,
                             fermion_rule(is_fermion, True))[0][window].mean()
                kept = three[key]["mean_three_consecutive_counts_17_96"]
                lines.append(f"start {name}, {key}: {s:.6f}, {f:.6f} (stored {kept['symmetric']:.6f}, {kept['alternating']:.6f})")
        note("alternative, P3 three colours, mean probability of three consecutive holders over counts 17-96 "
             "(symmetric, alternating): " + "; ".join(lines) + ".")


# --------------------------------------------------------------------------- main

def main():
    started = time.time()
    with open(os.path.join(HERE, "exchange_channels.json")) as handle:
        stored = json.load(handle)
    with open(os.path.join(HERE, "published_fork.json")) as handle:
        published = json.load(handle)
    note("stored results   sha256 " + sha256("exchange_channels.json"))
    note("published fork   sha256 " + sha256("published_fork.json"))
    note("method           sha256 " + sha256("METHOD.md"))
    checks = Checks()
    check_engine(checks)
    check_p0(checks, stored, published)
    check_p2(checks, stored)
    check_p1(checks, stored)
    check_p3(checks, stored)
    check_p4(checks, stored)
    check_derivations(checks, stored)
    check_scope(checks, stored)
    note_first_run(stored)
    if "--alternatives" in sys.argv[1:]:
        note_alternatives(stored, published)
    print(f"SUMMARY  {checks.passed + checks.failed} checks, {checks.passed} PASS, {checks.failed} FAIL, "
          f"{time.time() - started:.0f} s")
    return 1 if checks.failed else 0


if __name__ == "__main__":
    sys.exit(main())
