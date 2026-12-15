#!/usr/bin/env python3
"""Exchange channels at a junction on the registered v4 release.

A count operator written from the v4 specification (words on a tree with fixed exterior,
one count = every electric term plus the exchanges of one set of disjoint contacts), a
protocol driver that follows the published fork script (pulses, joint report, harmonic,
routes, neutral preparation), a validation against the published fork receipts, and the
readings of the study: theorem checks, junction signs by channel, pair retention and the
bound for references.

    python3 exchange_channels.py            # recompute and print the summary
    python3 exchange_channels.py --write    # also write exchange_channels.json
    python3 exchange_channels.py --check    # recompute and compare with the stored file
    python3 exchange_channels.py --against-research <checkout>
                                            # count-by-count comparison with the research
                                            # repository's own update class (optional)

--check compares the recomputed result with the stored file entry by entry: the same key
paths, every text, integer and pass flag equal, and every number within 2e-9 (absolute).
Entries at the level of rounding error (deviations of 1e-17 to 1e-12) depend on the
linear-algebra build. They are held to their criteria by the pass flags, which have to
be equal. The check also prints the SHA-256 of the stored file and of the recomputed
text, which are equal on the build that wrote the file, and the SHA-256 of this engine
file beside the one that the stored file names. The exit status is 0 when every
compared entry agrees.

The comparison with the research update class needs a checkout of the research repository
at the pinned commit (or an export of the six files listed in RESEARCH_FILES) and is not
part of a plain run. Its result is the entry `research_comparison` of the stored file:
--write computes it when --against-research <checkout> is given with it and otherwise
keeps the entry of the stored file unchanged. --check recomputes it only when the option
is given and otherwise reports that the entry was kept.

Entries added after the independent audit and the independent check of 15 December 2026
are marked `added_after_audit`. Entries that the method file does not define are listed
under `outside_the_method`.

Needs NumPy and SciPy (SciPy only for the independent matrix-exponential cross-check;
the research comparison also needs NetworkX, which the research class imports).
Every number is an exact amplitude calculation on prepared copies. No archived record
holds any of these readings.
"""
import hashlib
import json
import sys
from itertools import combinations, permutations, product
from math import comb, cos, factorial, hypot, pi, sin, sqrt
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE / "exchange_channels.json"
PUBLISHED = HERE / "published_fork.json"
METHOD = HERE / "METHOD.md"
FIRST_RUN = HERE / "first_run_with_T3_defect.json"
# The method file. Its SHA-256 was recorded at 02:39:11 UTC on 15 December 2026. The file
# record shows that it was created and last written at 02:39:00 UTC, which bounds the
# writing from above. A file time is a record of the working folder and no proof.
METHOD_SHA256 = "7bccf8cef26d62b665ab834a21f75a0cc53e9cd304cf9c83fd8ea0681161e0bc"
METHOD_FILE_TIME_UTC = "2026-12-15T02:39:00Z"
METHOD_HASH_RECORDED_UTC = "2026-12-15T02:39:11Z"
TOLERANCE = 2e-9                           # --check: absolute tolerance on stored numbers

# Declared code: vacancy, three colours, upper, lower. Charges in thirds.
Q = (0, 1, 1, 1, 0, -3)
CLASS = ("N", "K", "K", "K", "N", "L")
ALPHABET = {"K": (1, 2, 3), "N": (0, 4), "L": (5,)}
G = pi / 4
DEN = 108.0

# Archived Level 4 companion sphere: the star of the published fork experiment.
C, A, B, D, E = 1951, 1950, 1948, 1949, 1938
PRIORITY = {(C, A): 7, (C, B): 21, (C, D): 28, (A, E): 9}
STAR = ((C, A), (C, B), (C, D))
JOINT = STAR + ((A, E),)
WEDGE = (C, A, B, D, E)
ORDER = (A, B, D, A, B, D, B, A)          # the eight contacts C counts
PULSES = {1: C, 4: A, 5: C}               # after this count, phase z on a mover here
PHASES = np.exp(2j * pi * np.arange(7) / 7)
SETTINGS = (                               # outward at C on CA, CB, CD; outward at A on AE
    dict(field=-1, bridge=-1, outward=(-1, -3, 1), outer=-1),
    dict(field=0, bridge=-1, outward=(-1, -2, 0), outer=0),
    dict(field=-2, bridge=-1, outward=(-1, -4, 2), outer=-2),
    dict(field=-3, bridge=-1, outward=(-1, -5, 3), outer=-3),
    dict(field=-1, bridge=-2, outward=(-2, -2, 1), outer=-1),
)
# A 16-holder line cut from the archived wiring through the same star, with its archived
# priorities. The archived contents of the holders are replaced by the preparation.
PATH = (2004, 2036, 2024, 1940, 1943, 1941, 1949, 1951, 1950, 1938, 4129, 4131, 4130, 4142, 4137, 4139)
PATH_PRIORITY = (9, 24, 23, 27, 25, 33, 28, 7, 9, 11, 10, 19, 7, 8, 2)
SOURCE = dict(
    release="20261203-electric-seams-v1", level=4, seed=2026120113,
    manifest_sha256="c2a013ac6c3938ee4dbab0f85574ebc0a70fc56f27e40c41aec6dae0c574fae6",
    archive_sha256="bcb6e3a640ca2d4214c754f6d02720a0b0754006203deb0b2831d1982c1e9593",
    research_commit="35d5b84948b85dd95ccd85b81b62833a73de490d",
    published_receipt="model/candidate_laws/reciprocal_seam_v4/openwave/row_02/charged_pair/fork.json",
)
# The files that the research update class loads, with their SHA-256 at the pinned commit.
RESEARCH_CLASS = "model.candidate_laws.reciprocal_seam_v4.dynamics.Sector"
RESEARCH_FILES = {
    "model/__init__.py": "eff7e4cc748c51d89ef0dd1626dbe42a9bd453a2d6933eb26eb96cbc36113078",
    "model/candidate_laws/__init__.py": "bbd25238833740b44970f281287117808a3a54417dd2b98b229d5ffc6d2a7d21",
    "model/candidate_laws/reciprocal_seam/__init__.py": "54d9bd0345576ae2ede151ee126f3e8ecf5fba75a872a772ee5361bf36f0e404",
    "model/candidate_laws/reciprocal_seam/electric.py": "990a421bad592d30eed5459e770b384b2e7720faafda13c3e87ad98f4c3de76d",
    "model/candidate_laws/reciprocal_seam_v4/__init__.py": "d69eef55029b3c6f3ea889e147c9e8ea6609185923c84c399fff25f7fca7f178",
    "model/candidate_laws/reciprocal_seam_v4/dynamics.py": "23e1387e6a95dd451222821df3fa17fb4aacb36c1f1f78fa3013ef4d74098e0a",
}


def layers(edges, priority):
    """Contacts in priority order, each in the earliest layer after all earlier contacts sharing an end."""
    ready, groups = {}, []
    for k in sorted(range(len(edges)), key=lambda k: (priority[k], k)):
        a, b = edges[k]
        layer = max(ready.get(a, 0), ready.get(b, 0))
        if layer == len(groups):
            groups.append([])
        groups[layer].append(k)
        ready[a] = ready[b] = layer + 1
    return [tuple(g) for g in groups]


class Tree:
    """All words with the class counts of the start word, on a tree with fixed exterior.

    edges are oriented (a, b); flux is the outward reading at a on each edge for the
    start word. With the exterior fixed, the reading on an edge is the charge on a's
    side of the edge minus the exterior account of that side.
    """

    def __init__(self, edges, start, flux, alphabet=None, electric=True):
        self.holders = tuple(sorted(start))
        self.at = {h: i for i, h in enumerate(self.holders)}
        self.edges = tuple((self.at[a], self.at[b]) for a, b in edges)
        n = len(self.holders)
        if len(self.edges) != n - 1:
            raise ValueError("expected a tree")
        near = {i: [] for i in range(n)}
        for k, (a, b) in enumerate(self.edges):
            near[a].append((b, k))
            near[b].append((a, k))
        self.side = []
        for k, (a, _) in enumerate(self.edges):
            seen, stack = {a}, [a]
            while stack:
                x = stack.pop()
                for y, kk in near[x]:
                    if kk != k and y not in seen:
                        seen.add(y)
                        stack.append(y)
            self.side.append(sorted(seen))
        if any(len(s) == n for s in self.side):
            raise ValueError("expected a tree")
        self.start = tuple(start[h] for h in self.holders)
        ext = [Q[t] for t in self.start]
        for (a, b), f in zip(self.edges, flux, strict=True):
            ext[a] -= f
            ext[b] += f
        self.exterior = tuple(ext)
        alphabet = {**ALPHABET, **(alphabet or {})}
        counts = {c: sum(CLASS[t] == c for t in self.start) for c in "KNL"}
        self.words = [
            w for w in product(*[sorted(set(sum(alphabet.values(), ())))] * n)
            if all(sum(CLASS[t] == c for t in w) == counts[c] for c in "KNL")
        ] if n <= 6 else self._patterned(alphabet, counts, n)
        self.lookup = {w: i for i, w in enumerate(self.words)}
        if self.start not in self.lookup:
            raise ValueError("start word outside the alphabet")
        charge = np.array([[Q[t] for t in w] for w in self.words])
        ext = np.array(self.exterior)
        self.flux = np.stack([(charge[:, s] - ext[s]).sum(axis=1) for s in self.side], axis=1)
        if tuple(self.flux[self.lookup[self.start]]) != tuple(flux):
            raise AssertionError("the start word does not return the supplied readings")
        self.price = self.flux**2 / DEN if electric else np.zeros(self.flux.shape)
        swaps = []
        for a, b in self.edges:
            row = []
            for w in self.words:
                v = list(w)
                v[a], v[b] = v[b], v[a]
                row.append(self.lookup[tuple(v)])
            swaps.append(np.array(row))
        self.swaps = swaps
        self.labels = np.array(self.words)

    @staticmethod
    def _patterned(alphabet, counts, n):
        """Word list for longer paths: choose the places of each class, then the labels."""
        words = []
        for k_at in combinations(range(n), counts["K"]):
            rest = [i for i in range(n) if i not in k_at]
            for l_at in combinations(rest, counts["L"]):
                n_at = [i for i in rest if i not in l_at]
                for kl in product(alphabet["K"], repeat=len(k_at)):
                    for nl in product(alphabet["N"], repeat=len(n_at)):
                        w = [None] * n
                        for i, t in zip(k_at, kl):
                            w[i] = t
                        for i in l_at:
                            w[i] = 5
                        for i, t in zip(n_at, nl):
                            w[i] = t
                        words.append(tuple(w))
        return words

    def state(self, amplitudes):
        """A normalized vector from {word as dict holder -> label: amplitude}."""
        v = np.zeros(len(self.words), complex)
        for word, amp in amplitudes:
            v[self.lookup[tuple(word[h] for h in self.holders)]] += amp
        return v / np.linalg.norm(v)

    def has(self, holder, cls):
        """Words whose label at this holder lies in the class (a charge report)."""
        return np.array([CLASS[t] == cls for t in self.labels[:, self.at[holder]]])

    def count(self, active, rate=None, fermion=None, order=None, contact=True, equal=1.0, swap_sign=None):
        """One count: every electric term and the exchanges of the disjoint contacts in `active`.

        rate(la, lb) scales g on a contact between two different labels (changed-law
        controls). A rate of 0 leaves that contact idle.
        swap_sign(la, lb) multiplies the exchange term of a contact between two different
        labels (a changed-law control, added after the audit).
        fermion plants a hop sign in `order` (a tuple of holders), one string per entry.
        A class name ("K", "N" or "L") plants one string for the whole class: a stock of
        the class that hops past k stocks of the class lying strictly between the two ends
        takes the factor (-1)^k. A tuple of labels, such as (5,), (4,) or (5, 4), plants
        one string per label (added after the audit); the factors of the strings multiply.
        `contact` adds the phase exp(-2ig) when both ends hold the same label of a string.
        In the class mode a contact between two different labels of the class follows the
        registered rule. The class mode is therefore a planted hop sign and no complete
        model of fermions with a hidden label. No such contact enters H of protocol F.
        equal multiplies every word with equal labels at both ends (a published control).
        """
        dim = len(self.words)
        idle = [k for k in range(len(self.edges)) if k not in active]
        u = np.diag(np.exp(-1j * self.price[:, idle].sum(axis=1))).astype(complex)
        place = None if order is None else {self.at[h]: p for p, h in enumerate(order)}
        strings = ()
        if fermion:
            strings = (tuple(t for t in range(len(Q)) if CLASS[t] == fermion),) if isinstance(fermion, str) \
                else tuple((t,) for t in fermion)
        for k in active:
            a, b = self.edges[k]
            block = np.zeros((dim, dim), complex)
            partner = self.swaps[k]
            for i in range(dim):
                j = int(partner[i])
                la, lb = self.words[i][a], self.words[i][b]
                if j == i:
                    phase = np.exp(-1j * self.price[i, k]) * equal
                    if contact and any(la in string for string in strings):
                        phase *= np.exp(-2j * G)
                    block[i, i] = phase
                    continue
                if j < i:
                    continue
                g = G * (rate(la, lb) if rate else 1.0)
                sign = float(swap_sign(la, lb)) if swap_sign else 1.0
                for string in strings:
                    if (la in string) != (lb in string):
                        lo, hi = sorted((place[a], place[b]))
                        between = sum(self.words[i][x] in string for x, p in place.items() if lo < p < hi)
                        if between % 2:
                            sign = -sign
                top, low, off = self.price[i, k] + g, self.price[j, k] + g, -g * sign
                mean, half = (top + low) / 2, (top - low) / 2
                w = hypot(half, off)
                s = sin(w) / w if w else 1.0       # w = 0 only for an idle contact between equal prices
                e = np.exp(-1j * mean)
                block[i, i] = e * (cos(w) - 1j * half * s)
                block[j, j] = e * (cos(w) + 1j * half * s)
                block[i, j] = block[j, i] = e * (-1j * off * s)
            u = block @ u
        return u

    def generator(self, active):
        """The Hermitian generator of one count, for the independent cross-check."""
        h = np.diag(self.price.sum(axis=1)).astype(complex)
        i = np.arange(len(self.words))
        for k in active:
            h[i, i] += G
            h[i, self.swaps[k]] -= G
        return h


# ---------------------------------------------------------------------------------------
# Protocol F: the published fork reading

def fork_gates(tree, **law):
    return {leaf: tree.count([k], order=WEDGE[: len(tree.holders)], **law) for k, leaf in enumerate((A, B, D))}


def bank(tree, gates, source, mover, mark=False):
    """R(z) at the seven phases: both C and D report a mover at count 8."""
    v = np.tile(source[:, None], (1, len(PHASES)))
    for n, leaf in enumerate(ORDER, 1):
        v = gates[leaf] @ v
        if n in PULSES:
            hit = tree.has(PULSES[n], mover)
            v[hit] *= np.tile(PHASES, v.shape[1] // len(PHASES))
            if n == 1 and mark:
                v = np.hstack((v * hit[:, None], v * ~hit[:, None]))
    back = tree.has(C, mover) & tree.has(D, mover)
    return (abs(v[back]) ** 2).reshape(-1, len(PHASES)).sum(axis=0)


def harmonic(r):
    return complex(np.mean(np.asarray(r) * PHASES**-3))


def reference_amplitude(outward, dq):
    """D5: product of calibrated local contacts for the two extreme routes."""
    a, b, d = outward
    shifts = [((t - dq) ** 2 - t * t) / DEN for t in (a, b, d + dq)]

    def contact(delta):
        w = hypot(G, delta / 2)
        return (G * sin(w) / w) ** 2, cos(w) + 1j * (delta / 2) * sin(w) / w

    (pa, _), (pb, _), (pd, stay) = map(contact, shifts)
    return complex(-pa**2 * (1 - pa) * pb**2 * pd * stay**2 * np.exp(-1j * (shifts[0] + shifts[1] - 2 * shifts[2])))


def star(setting, labels, alphabet=None):
    return Tree(STAR, labels, setting["outward"], alphabet)


def joint(setting, labels, alphabet=None):
    return Tree(JOINT, labels, (*setting["outward"], setting["outer"]), alphabet)


def whole(tree, v, edges):
    """Booked whole exchanges before release: permute the contents, no phase."""
    for k in edges:
        v = v[tree.swaps[k]]
    return v


ROUTES = {"ab": (), "ae": (1, 0, 3, 0, 1), "be": (3,)}   # which original seat pair the fork sees


def cz(z):
    return [round(float(z.real), 12) + 0.0, round(float(z.imag), 12) + 0.0]


def rl(x, digits=12):
    return [round(float(t), digits) + 0.0 for t in x]


# ---------------------------------------------------------------------------------------
# P0 · validation against the published receipts and an independent exponential

def validation():
    from scipy.linalg import expm

    published = json.loads(PUBLISHED.read_text())
    worst = dict(registered=0.0, odd=0.0, disguised=0.0, marked=0.0, half_exchange=0.0,
                 neutral=0.0, neutral_half=0.0, expected=0.0, ratio=0.0, expm=0.0)
    rows = []
    for setting, panel in zip(SETTINGS, published["panels"], strict=True):
        assert (panel["field"], panel["bridge"]) == (setting["field"], setting["bridge"])
        assert tuple(panel["outward"]) == setting["outward"]
        s = star(setting, {C: 5, D: 5, A: 0, B: 0})
        src = s.state([({C: 5, D: 5, A: 0, B: 0}, 1)])
        native = fork_gates(s)
        for k in range(3):
            worst["expm"] = max(worst["expm"], float(abs(s.count([k]) - expm(-1j * s.generator([k]))).max()))
        got = dict(
            registered=bank(s, native, src, "L"),
            odd=bank(s, fork_gates(s, fermion="L", contact=False), src, "L"),
            disguised=bank(s, fork_gates(s, fermion="L", contact=False, equal=1j), src, "L"),
            marked=bank(s, native, src, "L", mark=True),
            half_exchange=bank(s, fork_gates(s, rate=lambda x, y: 0.5), src, "L"),
        )
        for key, value in got.items():
            worst[key] = max(worst[key], float(abs(value - np.array(panel[key])).max()))
        h = harmonic(got["registered"])
        plus = reference_amplitude(setting["outward"], -3)
        worst["expected"] = max(worst["expected"], abs(plus - complex(*panel["expected"])))
        worst["ratio"] = max(worst["ratio"], abs(h / plus - 1))
        # The published neutral preparation: whole CA, one isolated CB count, whole CA, pulse on an upper at A.
        j = joint(setting, {C: 5, D: 5, B: 4, A: 0, E: 0})
        flight = fork_gates(j)
        half = fork_gates(j, rate=lambda x, y: 0.5)
        for k in range(4):
            worst["expm"] = max(worst["expm"], float(abs(j.count([k]) - expm(-1j * j.generator([k]))).max()))

        def neutral_source(pulse):
            v = j.state([({C: 5, D: 5, B: 4, A: 0, E: 0}, 1)])
            v = whole(j, j.count([1]) @ whole(j, v, [0]), [0])
            v[j.labels[:, j.at[A]] == 4] *= pulse
            return v

        minus = neutral_source(1j)
        mine = {name: bank(j, flight, whole(j, minus, route), "L") for name, route in ROUTES.items()}
        mine["even"] = bank(j, flight, neutral_source(-1j), "L")
        mine["quarter"] = bank(j, flight, neutral_source(1), "L")
        for key, value in mine.items():
            worst["neutral"] = max(worst["neutral"], float(abs(value - np.array(panel["neutral"][key])).max()))
        worst["neutral_half"] = max(
            worst["neutral_half"], float(abs(bank(j, half, minus, "L") - np.array(panel["neutral_half"])).max()))
        rows.append(dict(field=setting["field"], bridge=setting["bridge"], H=cz(h), H_plus=cz(plus)))
    ok = all(v < 2e-10 for k, v in worst.items() if k not in ("neutral", "neutral_half", "ratio")) \
        and worst["neutral"] < 2e-9 and worst["neutral_half"] < 2e-9 and worst["ratio"] < 1e-7
    return dict(passed=bool(ok), largest_deviation={k: float(f"{v:.3e}") for k, v in worst.items()},
                published_sha256=hashlib.sha256(PUBLISHED.read_bytes()).hexdigest(), panels=rows)


# ---------------------------------------------------------------------------------------
# P1 · theorem checks on the five-holder tree

def haar(rng, n):
    z = rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n))
    q, r = np.linalg.qr(z)
    return q * (np.diag(r) / abs(np.diag(r)))


def class_rotation(tree, u, v):
    """W = the same label rotation at every holder: u on colours, v on {vacancy, upper}."""
    one = np.zeros((6, 6), complex)
    one[np.ix_((1, 2, 3), (1, 2, 3))] = u
    one[np.ix_((0, 4), (0, 4))] = v
    one[5, 5] = 1
    lab = tree.labels
    w = np.ones((len(lab), len(lab)), complex)
    for h in range(lab.shape[1]):
        w *= one[lab[:, h][:, None], lab[:, h][None, :]]
    return w


def place_permutations(tree, cls):
    """The place permutations of the labels of one class, each as an index map on words."""
    maps = {}
    for w in tree.words:
        at = [h for h, t in enumerate(w) if CLASS[t] == cls]
        for sigma in permutations(range(len(at))):
            v = list(w)
            for src, dst in zip(at, [at[s] for s in sigma]):
                v[dst] = w[src]
            maps.setdefault(sigma, []).append(tree.lookup[tuple(v)])
    return {s: np.array(m) for s, m in maps.items()}


def parity(sigma):
    sigma, sign = list(sigma), 1
    for i in range(len(sigma)):
        while sigma[i] != i:
            j = sigma[i]
            sigma[i], sigma[j] = sigma[j], sigma[i]
            sign = -sign
    return sign


def channel_weights(tree, v, cls):
    """Weights of the symmetric, alternating and remaining channels of one class."""
    maps = place_permutations(tree, cls)
    n = len(next(iter(maps)))
    sym = sum(v[m] for m in maps.values()) / factorial(n)
    alt = sum(parity(s) * v[m] for s, m in maps.items()) / factorial(n)
    ws, wa = float(np.vdot(v, sym).real), float(np.vdot(v, alt).real)
    return ws, wa, 1 - ws - wa


def alternating(tree, pattern, cls="K"):
    """The epsilon tensor in holder order on the colour places of a sharp class pattern."""
    at = [h for h in tree.holders if CLASS[pattern[h]] == cls]
    labels = sorted(pattern[h] for h in at)
    terms = []
    for sigma in permutations(range(len(at))):
        word = dict(pattern)
        for h, s in zip(at, sigma):
            word[h] = labels[s]
        terms.append((word, parity(sigma)))
    return tree.state(terms)


def theorem_checks():
    rng = np.random.default_rng(20261215)
    out = dict(T1=0.0, T2=0.0, T3=0.0, T3_without_contact_phase=0.0)
    more = dict(whole_exchanges=0.0, charge_pulses=0.0)     # added after the audit, no random draw
    literal = []                                            # added after the audit, no random draw
    star_layers = layers(JOINT, [PRIORITY[e] for e in JOINT])
    schedules = {
        "fork": [[STAR.index((C, x))] for x in ORDER],
        "registered": [list(m) for m in star_layers],
    }
    cases = [
        ({C: 1, D: 2, A: 0, B: 4, E: 5}, "two colours, two neutrals, one lower"),
        ({C: 1, D: 2, A: 3, B: 0, E: 5}, "three colours, one neutral, one lower"),
    ]
    detail = []
    for setting in (SETTINGS[0], SETTINGS[3]):
        for pattern, name in cases:
            t = joint(setting, pattern)
            u, v = haar(rng, 3), haar(rng, 2)
            w = class_rotation(t, u, v)
            gates = [t.count([k]) for k in range(4)] + [t.count(list(m)) for m in star_layers]
            c1 = max(float(abs(w @ g - g @ w).max()) for g in gates)
            out["T1"] = max(out["T1"], c1)
            # Added after the audit: D1 also names whole exchanges (the permutation of the
            # contents of one link) and charge pulses (a phase on every word with a stock of
            # one class at one holder). The same W, the same norm, no random draw.
            for m in t.swaps:
                more["whole_exchanges"] = max(more["whole_exchanges"], float(abs(w[m] - w[:, m]).max()))
            for h in t.holders:
                for cls in "KNL":
                    d = np.where(t.has(h, cls), PHASES[1], 1.0)
                    more["charge_pulses"] = max(
                        more["charge_pulses"], float(abs((d[:, None] - d[None, :]) * w).max()))
            # T2: channel weights of a random state over 24 counts of each schedule.
            psi = rng.normal(size=len(t.words)) + 1j * rng.normal(size=len(t.words))
            psi /= np.linalg.norm(psi)
            c2 = 0.0
            steps = {key: [t.count(m) for m in sched] for key, sched in schedules.items()}
            for key, sched in schedules.items():
                x, first = psi.copy(), None
                for n in range(24):
                    x = steps[key][n % len(sched)] @ x
                    now = channel_weights(t, x, "K") + channel_weights(t, x, "N")
                    first = first or now
                    c2 = max(c2, max(abs(p - q) for p, q in zip(now, first)))
            out["T2"] = max(out["T2"], c2)
            # T3: the alternating preparation against identical fermions with the same electric term.
            f_pattern = {h: (1 if CLASS[x] == "K" else x) for h, x in pattern.items()}
            f = joint(setting, f_pattern, {"K": (1,)})
            eps = alternating(t, pattern)
            nk = sum(CLASS[x] == "K" for x in pattern.values())
            image = np.array([f.lookup[tuple(1 if CLASS[x] == "K" else x for x in w)] for w in t.words])
            sign = eps_signs(t, [x for x in pattern.values() if CLASS[x] == "K"])
            c3 = c3c = 0.0
            for key, sched in schedules.items():
                x = eps.copy()
                y = f.state([(f_pattern, 1)])
                z = y.copy()
                fsteps = [f.count(m, fermion="K", order=f.holders) for m in sched]
                plain = [f.count(m, fermion="K", order=f.holders, contact=False) for m in sched]
                for n in range(24):
                    x = steps[key][n % len(sched)] @ x
                    y = fsteps[n % len(sched)] @ y
                    z = plain[n % len(sched)] @ z
                    c3 = max(c3, float(abs(x - sign * y[image] / sqrt(factorial(nk))).max()))
                    px = np.bincount(image, abs(x) ** 2, minlength=len(f.words))
                    c3c = max(c3c, float(abs(px - abs(z) ** 2).max()))
            out["T3"] = max(out["T3"], c3)
            out["T3_without_contact_phase"] = max(out["T3_without_contact_phase"], c3c)
            detail.append(dict(setting=[setting["field"], setting["bridge"]], sector=name, words=len(t.words),
                               T1=float(f"{c1:.3e}"), T2=float(f"{c2:.3e}"), T3=float(f"{c3:.3e}"),
                               T3_without_contact_phase=float(f"{c3c:.6f}")))
            # Added after the audit: the generator of D3 read literally names the colour modes only.
            # Here the fermion engine leaves every contact between two other stocks idle.
            others_idle = lambda la, lb: 0.0 if CLASS[la] != "K" and CLASS[lb] != "K" else 1.0
            for key, sched in schedules.items():
                x, y, gap = eps.copy(), f.state([(f_pattern, 1)]), 0.0
                lone = [f.count(m, fermion="K", order=f.holders, rate=others_idle) for m in sched]
                for n in range(24):
                    x = steps[key][n % len(sched)] @ x
                    y = lone[n % len(sched)] @ y
                    gap = max(gap, float(abs(x - sign * y[image] / sqrt(factorial(nk))).max()))
                literal.append(dict(setting=[setting["field"], setting["bridge"]], sector=name, schedule=key,
                                    largest_departure=float(f"{gap:.3e}")))
    return dict(
        registered_layers=[[list(JOINT[k]) for k in m] for m in star_layers],
        largest={k: float(f"{v:.3e}") for k, v in out.items()},
        passed=dict(T1=out["T1"] < 1e-10, T2=out["T2"] < 1e-12, T3=out["T3"] < 1e-10,
                    T3c_control_differs=out["T3_without_contact_phase"] > 1e-3),
        cases=detail,
        added_after_audit=dict(
            T1_whole_exchanges_and_charge_pulses=dict(
                what="largest absolute entry of the commutator of W with the whole exchange of each of the "
                     "four links and with a phase exp(2πi/7) on every word that holds a stock of one class "
                     "at one holder (every holder, every class), on the four cases of T1",
                largest={k: float(f"{v:.3e}") for k, v in more.items()},
                criterion=1e-10,
                passed=bool(max(more.values()) < 1e-10),
            ),
            T3_with_contacts_between_two_other_stocks_idle=dict(
                what="T3 with a fermion engine that leaves every contact between two stocks that are no colours "
                     "idle: the generator g(n_a + n_b - c_a†c_b - c_b†c_a) of D3 read literally. The identity "
                     "of T3 needs the other stocks to keep their registered exchange. On the fork schedule of "
                     "the three-colour case no two other stocks meet, and the departure stays at rounding level.",
                rows=literal,
            ),
            electric_term_for_two_colours=electric_pair_part(),
        ),
    )


def electric_pair_part():
    """The two-body part of the electric term for two colours among vacancies.

    Added after the independent check. The fermions of D3 are free only where this part
    vanishes. For seats p, q, r, s the second difference of the price,
    price(p, r) - price(p, s) - price(q, r) + price(q, s), is zero for every choice of
    four seats exactly when the price is a sum of one-body terms.
    """
    one = {"N": (0,), "K": (1,)}

    def prices(tree, seats):
        total = tree.price.sum(axis=1)
        out = {}
        for a, b in combinations(seats, 2):
            word = {h: 0 for h in tree.holders} | {a: 1, b: 1}
            out[frozenset((a, b))] = float(total[tree.lookup[tuple(word[h] for h in tree.holders)]])
        return out

    fork, reach = 0.0, []
    for setting in SETTINGS:
        f = prices(Tree(STAR, {C: 1, D: 1, A: 0, B: 0}, setting["outward"], one), (C, A, B, D))
        for p, q, r, s in permutations((C, A, B, D), 4):
            fork = max(fork, abs(f[frozenset((p, r))] - f[frozenset((p, s))] - f[frozenset((q, r))] + f[frozenset((q, s))]))
        f = prices(Tree(JOINT, {C: 1, D: 1, A: 0, B: 0, E: 0}, (*setting["outward"], setting["outer"]), one),
                   (C, A, B, D, E))
        reach.append((f[frozenset((A, E))] - f[frozenset((A, B))] - f[frozenset((E, D))] + f[frozenset((B, D))]) * DEN)
    edges = tuple(zip(PATH, PATH[1:]))
    left = PATH.index(1951)
    flux = tuple(-1 if k < left else 0 if k == left else 1 for k in range(len(edges)))
    line = Tree(edges, {h: 0 for h in PATH} | {1951: 1, 1950: 1}, flux, one)
    where = np.array([[PATH.index(line.holders[i]) for i, x in enumerate(w) if x] for w in line.words])
    apart = abs(where[:, 0] - where[:, 1])
    return dict(
        what="price of two colours among vacancies, in units of 1/108. Fork (the star C, A, B, D, where every "
             "link ends at a leaf): largest second difference over all choices of four seats, zero for a "
             "one-body term. Five-holder tree (E joined to A): second difference of the seats A, E against "
             "B, D, the pair part carried by the link C-A. "
             "Line of P3 with its readings: largest |price - (15 - separation in links)| over the 120 placements.",
        fork_largest_second_difference=float(f"{fork * DEN:.3e}"),
        five_holder_tree_pair_part_of_A_and_E=[round(v, 9) for v in reach],
        line_largest_departure_from_15_minus_separation=float(f"{float(abs(line.price.sum(axis=1) * DEN - (15 - apart)).max()):.3e}"),
    )


def eps_signs(tree, prepared, cls="K"):
    """Sign of the colour labels of each word read in holder order, on the prepared set of labels.

    Zero for a word whose colours are not exactly the prepared ones: the release only
    permutes labels, so the alternating preparation never reaches such a word.
    """
    out = np.zeros(len(tree.words))
    order = sorted(prepared)
    for i, w in enumerate(tree.words):
        labels = [t for t in w if CLASS[t] == cls]
        if sorted(labels) == order:
            out[i] = parity([order.index(t) for t in labels])
    return out


# ---------------------------------------------------------------------------------------
# P2 · junction readings

def sym2(x, y, t):
    return [({**t, x: 1, y: 2}, 1), ({**t, x: 2, y: 1}, 1)]


def alt2(x, y, t):
    return [({**t, x: 1, y: 2}, 1), ({**t, x: 2, y: 1}, -1)]


def mix2(x, y, t, th):
    return [({**t, x: 1, y: 2}, cos(th) + sin(th)), ({**t, x: 2, y: 1}, cos(th) - sin(th))]


# Two planted rules for a contact between two stocks of equal charge (added after the
# independent check). They replace the registered rule for a contact between two colours.
PLANTED_CONTACT_RULES = {
    "no exchange between two colours":
        dict(rate=lambda x, y: 0.0 if CLASS[x] == CLASS[y] == "K" else 1.0),
    "exchange of two different colours reversed in sign":
        dict(swap_sign=lambda x, y: -1.0 if CLASS[x] == CLASS[y] == "K" else 1.0),
}


def junction_readings(setting, record, **law):
    """The 26 readings J1 to J6 on one setting, in the order of the stored rows.

    `law` plants a changed rule in every count of the flight (none: the registered law).
    The whole exchanges that present a seat pair at the fork stay permutations. Returns
    the pieces that the controls and the rows added after the audit reuse.
    """
    # J1 lowers among vacancies, on the star and on the five-holder tree.
    s = star(setting, {C: 5, D: 5, A: 0, B: 0})
    g = fork_gates(s, **law)
    r1 = bank(s, g, s.state([({C: 5, D: 5, A: 0, B: 0}, 1)]), "L")
    record("J1 lowers, vacancies", setting, harmonic(r1) / reference_amplitude(setting["outward"], -3), 1.0)
    # J2 lowers in an upper-filled reference.
    j = joint(setting, {C: 5, D: 5, A: 0, B: 0, E: 0})
    gj = fork_gates(j, **law)
    r1j = bank(j, gj, j.state([({C: 5, D: 5, A: 0, B: 0, E: 0}, 1)]), "L")
    r2 = bank(j, gj, j.state([({C: 5, D: 5, A: 4, B: 4, E: 4}, 1)]), "L")
    bank_equal = max(float(abs(r2 - r1j).max()), float(abs(r1j - r1).max()))
    record("J2 lowers, uppers at A, B, E", setting,
           harmonic(r2) / reference_amplitude(setting["outward"], -3), 1.0)
    # J3 two colours among vacancies.
    k = star(setting, {C: 1, D: 1, A: 0, B: 0})
    gk = fork_gates(k, **law)
    base = {A: 0, B: 0}
    same = bank(k, gk, k.state([({**base, C: 1, D: 1}, 1)]), "K")
    h_same = harmonic(same)
    record("J3 same colour against the local-contact product", setting,
           h_same / reference_amplitude(setting["outward"], 1), 1.0, dict(bank=rl(same)))
    record("J3 symmetric colour pair", setting, harmonic(bank(k, gk, k.state(sym2(C, D, base)), "K")) / h_same, 1.0)
    alt_bank = bank(k, gk, k.state(alt2(C, D, base)), "K")
    record("J3 alternating colour pair", setting, harmonic(alt_bank) / h_same, -1.0, dict(bank=rl(alt_bank)))
    record("J3 sharp product of two colours", setting,
           harmonic(bank(k, gk, k.state([({**base, C: 1, D: 2}, 1)]), "K")) / h_same, 0.0)
    # The stored prediction is rounded to twelve digits; `exact` is cos 2θ itself.
    for th, exact in ((pi / 8, sqrt(0.5)), (pi / 3, -0.5)):
        record(f"J3 cos θ sym + sin θ alt, θ = π/{round(pi / th)}", setting,
               harmonic(bank(k, gk, k.state(mix2(C, D, base, th)), "K")) / h_same, round(cos(2 * th), 12),
               exact=exact)
    mixed = np.mean([harmonic(bank(k, gk, k.state([({**base, C: x, D: y}, 1)]), "K"))
                     for x in (1, 2, 3) for y in (1, 2, 3)])
    record("J3 independent maximally mixed colours", setting, mixed / h_same, round(1 / 3, 12), exact=1 / 3)
    # J4 lowers with colours at A, B.
    c = star(setting, {C: 5, D: 5, A: 1, B: 1})
    gc = fork_gates(c, **law)
    low = {C: 5, D: 5}
    ref = bank(c, gc, c.state([({**low, A: 1, B: 1}, 1)]), "L")
    h_ref = harmonic(ref)
    record("J4 same-colour reference against the local-contact product", setting,
           h_ref / reference_amplitude(setting["outward"], -4), 1.0, dict(bank=rl(ref)))
    record("J4 symmetric colour reference", setting, harmonic(bank(c, gc, c.state(sym2(A, B, low)), "L")) / h_ref, 1.0)
    record("J4 alternating colour reference", setting, harmonic(bank(c, gc, c.state(alt2(A, B, low)), "L")) / h_ref, -1.0)
    record("J4 sharp product reference", setting,
           harmonic(bank(c, gc, c.state([({**low, A: 1, B: 2}, 1)]), "L")) / h_ref, 0.0)
    # J5 three reference seats on the three published routes.
    t = joint(setting, {C: 5, D: 5, A: 1, B: 1, E: 1})
    gt = fork_gates(t, **law)
    h3 = harmonic(bank(t, gt, t.state([({**low, A: 1, B: 1, E: 1}, 1)]), "L"))
    preps = {
        "three-colour determinant": (alternating(t, {**low, A: 1, B: 2, E: 3}), (-1.0, -1.0, -1.0)),
        "alternating pair on A, B, third colour at E": (t.state(
            [({**low, A: 1, B: 2, E: 3}, 1), ({**low, A: 2, B: 1, E: 3}, -1)]), (-1.0, 0.0, 0.0)),
        "three sharp different colours": (t.state([({**low, A: 1, B: 2, E: 3}, 1)]), (0.0, 0.0, 0.0)),
    }
    for name, (v, predicted) in preps.items():
        for (route, moves), p in zip(ROUTES.items(), predicted):
            record(f"J5 {name}, seats {route.upper()}", setting, harmonic(bank(t, gt, whole(t, v, moves), "L")) / h3, p)
    n = joint(setting, {C: 5, D: 5, A: 0, B: 4, E: 0})
    gn = fork_gates(n, **law)
    h3n = harmonic(bank(n, gn, n.state([({**low, A: 0, B: 0, E: 0}, 1)]), "L"))
    odd = n.state([({**low, A: 0, B: 4, E: 0}, 1), ({**low, A: 4, B: 0, E: 0}, -1)])
    for (route, moves), p in zip(ROUTES.items(), (-1.0, 0.5, 0.5)):
        record(f"J5 one upper odd on A, B, seats {route.upper()}", setting,
               harmonic(bank(n, gn, whole(n, odd, moves), "L")) / h3n, p)
    # J6 alternating movers on an odd neutral reference.
    b = star(setting, {C: 1, D: 2, A: 0, B: 4})
    gb = fork_gates(b, **law)
    h_both = harmonic(bank(b, gb, b.state([({C: 1, D: 1, A: 0, B: 0}, 1)]), "K"))
    both = b.state([({C: x, D: y, A: p, B: q}, sx * sp)
                    for (x, y, sx) in ((1, 2, 1), (2, 1, -1)) for (p, q, sp) in ((0, 4, 1), (4, 0, -1))])
    record("J6 alternating colours on an odd neutral pair", setting, harmonic(bank(b, gb, both, "K")) / h_both, 1.0)
    return dict(bank_equal=bank_equal, tree=k, gates=gk, h_same=h_same,
                banks=dict(same_colour=same, alternating_pair=alt_bank, same_colour_reference=ref),
                three_seats=dict(colour_tree=t, colour_pair_with_a_third=preps["alternating pair on A, B, third colour at E"][0],
                                 determinant=preps["three-colour determinant"][0], neutral_tree=n, odd_upper_pair=odd))


def junction():
    rows, worst = [], 0.0
    crit, departures = {}, dict(worst=0.0, rounded={})

    def record(name, setting, ratio, predicted, extra=None, exact=None):
        nonlocal worst
        dev = abs(ratio - predicted)
        worst = max(worst, dev)
        crit[name] = max(crit.get(name, 0.0), dev)
        row = dict(reading=name, setting=[setting["field"], setting["bridge"]], ratio=cz(ratio), predicted=predicted)
        if extra:
            row.update(extra)
        rows.append(row)
        # Added after the audit: the departure from the exact prediction, beside the stored one.
        target = predicted if exact is None else exact
        departures["worst"] = max(departures["worst"], abs(ratio - target))
        if target != predicted:
            entry = departures["rounded"].setdefault(
                name, dict(stored_prediction=predicted, exact_prediction=target, largest=0.0))
            entry["largest"] = max(entry["largest"], abs(ratio - target))

    bank_equal = 0.0
    controls = dict(K1=[], K2=0.0, K3_ratio=[], K3_drift=[])
    registered, k1_mixed = [], []
    for setting in SETTINGS:
        got = junction_readings(setting, record)
        registered.append(got)
        bank_equal = max(bank_equal, got["bank_equal"])
        k, gk, h_same, base = got["tree"], got["gates"], got["h_same"], {A: 0, B: 0}
        # Controls on the same-colour movers.
        k1 = harmonic(bank(k, fork_gates(k, fermion="K", contact=False), k.state([({**base, C: 1, D: 1}, 1)]), "K"))
        k1c = harmonic(bank(k, fork_gates(k, fermion="K", contact=True), k.state([({**base, C: 1, D: 1}, 1)]), "K"))
        planted = fork_gates(k, fermion="K", contact=False)
        k1_alt = harmonic(bank(k, planted, k.state(alt2(C, D, base)), "K"))
        k1_product = harmonic(bank(k, planted, k.state([({**base, C: 1, D: 2}, 1)]), "K"))
        controls["K1"].append(dict(setting=[setting["field"], setting["bridge"]],
                                   string_sign=cz(k1 / h_same), string_sign_with_contact_phase=cz(k1c / h_same),
                                   added_after_results=dict(alternating=cz(k1_alt / h_same),
                                                            sharp_product=cz(k1_product / h_same))))
        controls["K2"] = max(controls["K2"], abs(harmonic(bank(k, gk, k.state([({**base, C: 1, D: 1}, 1)]), "K", mark=True))))
        slow = lambda x, y: 0.5 if (x == 2) != (y == 2) else 1.0
        gs = fork_gates(k, rate=slow)
        h_slow_same = harmonic(bank(k, gs, k.state([({**base, C: 1, D: 1}, 1)]), "K"))
        h_slow_alt = harmonic(bank(k, gs, k.state(alt2(C, D, base)), "K"))
        x, drift = k.state(alt2(C, D, base)), 0.0
        for leaf in ORDER:
            x = gs[leaf] @ x
            drift = max(drift, abs(channel_weights(k, x, "K")[1] - 1))
        controls["K3_ratio"].append(cz(h_slow_alt / h_slow_same))
        controls["K3_drift"].append(round(float(drift), 9))
        # Added after the audit: the planted rule of K1 on independent maximally mixed colours.
        k1_mixed.append(np.mean([harmonic(bank(k, planted, k.state([({**base, C: x, D: y}, 1)]), "K"))
                                 for x in (1, 2, 3) for y in (1, 2, 3)]) / h_same)
    sums = {}
    for row in rows:
        if row["reading"].startswith("J5"):
            key = (row["reading"].rsplit(", seats", 1)[0], tuple(row["setting"]))
            sums[key] = sums.get(key, 0.0) + row["ratio"][0]
    k1_dev = max(abs(complex(*r["string_sign"]) + 1) for r in controls["K1"])
    k3_dev = min(abs(complex(*r) + 1) for r in controls["K3_ratio"])
    return dict(
        largest_departure_from_prediction=float(f"{worst:.3e}"),
        by_reading={k: float(f"{v:.3e}") for k, v in crit.items()},
        J2_bank_minus_J1_bank=float(f"{bank_equal:.3e}"),
        three_seat_sums=[dict(preparation=k[0], setting=list(k[1]), sum=round(v, 9)) for k, v in sums.items()],
        controls=dict(
            K1_planted_fermion_rule=controls["K1"],
            K2_marked_H=float(f"{controls['K2']:.3e}"),
            K3_changed_law_alternating_over_same=controls["K3_ratio"],
            K3_changed_law_weight_drift=controls["K3_drift"],
        ),
        passed=dict(junction=worst < 1e-7, J2_bank=bank_equal < 1e-12, K1=k1_dev < 1e-7,
                    K2=controls["K2"] < 1e-12, K3=bool(k3_dev > 1e-3 and min(controls["K3_drift"]) > 1e-3)),
        readings=rows,
        added_after_audit=junction_additions(registered, departures, k1_mixed),
    )


def tag(setting):
    return [setting["field"], setting["bridge"]]


def junction_additions(registered, exact, k1_mixed):
    """Rows added after the independent audit and the independent check. No stored row changes.

    Every row is an exact amplitude calculation on prepared copies with supplied label
    states, on the five settings, with the published protocol. Ratios that are identities
    of the declared law carry `expected` and are held to the tolerance 1e-7 of the method.
    The rows of the reference that alternates across classes are readings with no
    criterion: they are reported as they fall.
    """
    out = {}
    # The departure of the 130 ratios from their exact predictions. Two stored predictions
    # are rounded to twelve digits, which is what `largest_departure_from_prediction` shows.
    out["departure_from_exact_predictions"] = dict(
        what="largest |ratio - exact prediction| over the 130 stored rows; the stored "
             "largest_departure_from_prediction compares with the stored predictions, two of which "
             "(1/sqrt 2 and 1/3) are rounded to twelve digits",
        largest=float(f"{exact['worst']:.3e}"),
        readings_with_a_rounded_stored_prediction={
            name: dict(stored_prediction=e["stored_prediction"], exact_prediction=e["exact_prediction"],
                       largest_departure_from_exact=float(f"{e['largest']:.3e}"))
            for name, e in exact["rounded"].items()},
        within_tolerance=bool(exact["worst"] < 1e-7),
    )
    # K1 on mixed colours: under the planted colour rule equal colours read -1 and different colours 0.
    dev = max(abs(r + 1 / 3) for r in k1_mixed)
    out["K1_planted_rule_on_independent_mixed_colours"] = dict(
        what="the planted hop sign of K1 (class of colours, order C, A, B, D, no contact phase) on the mean "
             "of the nine sharp colour pairs, against the registered same-colour amplitude",
        expected=-1 / 3,
        rows=[dict(setting=tag(s), ratio=cz(r)) for s, r in zip(SETTINGS, k1_mixed)],
        largest_departure=float(f"{dev:.3e}"),
        within_tolerance=bool(dev < 1e-7),
    )
    # A hop sign planted per species in the upper-filled reference of J2.
    species = (("registered", None), ("lowers", (5,)), ("uppers", (4,)), ("lowers_and_uppers", (5, 4)))
    expected = dict(registered=1.0, lowers=-1.0, uppers=-1.0, lowers_and_uppers=1.0)
    rows, dev = [], 0.0
    for setting in SETTINGS:
        j = joint(setting, {C: 5, D: 5, A: 0, B: 0, E: 0})
        source = j.state([({C: 5, D: 5, A: 4, B: 4, E: 4}, 1)])
        plus = reference_amplitude(setting["outward"], -3)
        row = dict(setting=tag(setting))
        for name, labels in species:
            gates = fork_gates(j, fermion=labels, contact=False) if labels else fork_gates(j)
            ratio = harmonic(bank(j, gates, source, "L")) / plus
            dev = max(dev, abs(ratio - expected[name]))
            row[name] = cz(ratio)
        rows.append(row)
    out["planted_hop_sign_per_species"] = dict(
        what="J2 (two lowers at C and D, uppers at A, B and E) with a hop sign planted per species: a stock "
             "of a planted label that hops past k stocks of the same label lying strictly between the two "
             "ends in the order C, A, B, D, E takes the factor (-1)^k; one string per label, no contact "
             "phase; H against the local-contact product with Δq = -3",
        planted_labels=dict(registered=[], lowers=[5], uppers=[4], lowers_and_uppers=[5, 4]),
        expected=expected, rows=rows,
        largest_departure=float(f"{dev:.3e}"), within_tolerance=bool(dev < 1e-7),
    )
    out["reference_alternating_across_classes"] = cross_class_reference()
    out["planted_rules_for_a_contact_between_two_colours"] = planted_contact_rules(registered)
    out["general_form_of_D4_on_random_label_states"] = random_label_states()
    out["channel_weights_of_the_three_seat_references"] = three_seat_channel_weights(registered)
    return out


def cross_class_reference(colour=3, waits=(0, 8, 24, 48, 96)):
    """A reference whose seats hold labels of different equal-charge classes (movers: two lowers).

    The supplied initial readings belong to the first word named. A word with the colour
    on another seat has other readings, so the words of such a reference differ in price.
    """
    pair, three, wait = [], [], []
    for setting in SETTINGS:
        plus = reference_amplitude(setting["outward"], -3)
        # (a) one colour and one neutral label on A, B.
        for partner, name in ((0, "vacancy"), (4, "upper")):
            t = star(setting, {C: 5, D: 5, A: partner, B: colour})
            g = fork_gates(t)
            first, second = {C: 5, D: 5, A: partner, B: colour}, {C: 5, D: 5, A: colour, B: partner}
            h = {key: harmonic(bank(t, g, t.state(terms), "L")) for key, terms in dict(
                first=[(first, 1)], second=[(second, 1)], even=[(first, 1), (second, 1)],
                odd=[(first, 1), (second, -1)]).items()}
            pair.append(dict(setting=tag(setting), partner=name, odd_over_even=cz(h["odd"] / h["even"]),
                             odd_over_H_plus=cz(h["odd"] / plus),
                             sharp_over_even_modulus=rl([abs(h["first"]) / abs(h["even"]), abs(h["second"]) / abs(h["even"])])))
            if partner:
                continue
            # (c) the same pair after idle counts: a count with no contact enabled pays every electric term.
            total = t.price.sum(axis=1)
            at = [t.lookup[tuple(word[h_] for h_ in t.holders)] for word in (first, second)]
            difference = float(total[at[1]] - total[at[0]]) * DEN
            idle = np.diag(t.count([]))
            odd = t.state([(first, 1), (second, -1)])
            wait.append(dict(
                setting=tag(setting),
                price_of_colour_at_A_minus_colour_at_B_in_units_of_1_over_108=round(difference, 9),
                idle_counts=list(waits),
                odd_after_idle_counts_over_even=[cz(harmonic(bank(t, g, odd * idle**n, "L")) / h["even"]) for n in waits],
                minus_cos_of_idle_counts_times_price_difference=rl([-cos(n * difference / DEN) for n in waits]),
            ))
        # (b) a vacancy, an upper and one colour on A, B, E in the totally alternating state.
        j = joint(setting, {C: 5, D: 5, A: 0, B: 4, E: colour})
        g = fork_gates(j)
        labels = (0, 4, colour)
        words = [({C: 5, D: 5, A: labels[p[0]], B: labels[p[1]], E: labels[p[2]]}, parity(p)) for p in permutations(range(3))]
        anti, even = j.state(words), j.state([(word, 1) for word, _ in words])
        row = dict(setting=tag(setting), routes={})
        for route, moves in ROUTES.items():
            h_anti = harmonic(bank(j, g, whole(j, anti, moves), "L"))
            h_even = harmonic(bank(j, g, whole(j, even, moves), "L"))
            row["routes"][route.upper()] = dict(over_symmetric_state=cz(h_anti / h_even), over_H_plus=cz(h_anti / plus))
        row["sum_of_real_parts_over_symmetric_state"] = round(sum(r["over_symmetric_state"][0] for r in row["routes"].values()), 9)
        row["sum_of_real_parts_over_H_plus"] = round(sum(r["over_H_plus"][0] for r in row["routes"].values()), 9)
        three.append(row)
    return dict(
        what="movers two lowers at C and D, published protocol, five settings; the reference holds one "
             f"colour (colour {colour}; by D1 every colour gives the same) and neutral labels. Readings "
             "with no criterion. P4 bounds label states of one class and does not cover these.",
        pair_on_A_B=dict(
            what="odd and even superposition of (partner at A, colour at B) and (colour at A, partner at B); the "
                 "supplied readings belong to the first word; H_plus is the local-contact product with Δq = -3; "
                 "sharp_over_even_modulus is |H| of each sharp word over |H(even)|",
            rows=pair,
            largest_departure_of_odd_over_even_from_minus_one=round(
                max(abs(complex(*r["odd_over_even"]) + 1) for r in pair), 9),
        ),
        three_seats_A_B_E=dict(
            what="a vacancy, an upper and the colour, one each on A, B, E, totally alternating; on each published "
                 "route the reading against the totally symmetric state of the same labels on that route and "
                 "against H_plus; the supplied readings belong to the word with the colour at E",
            rows=three,
            largest_departure_over_symmetric_state_from_minus_one=round(
                max(abs(complex(*r["over_symmetric_state"]) + 1) for row in three for r in row["routes"].values()), 9),
        ),
        pair_after_idle_counts=dict(
            what="the vacancy and colour pair of pair_on_A_B: the odd superposition after n idle counts (counts "
                 "with no contact enabled, which the published protocol does not include), against the even "
                 "superposition with no idle count; beside it -cos(n × price difference / 108)",
            rows=wait,
            largest_departure_of_the_real_part_from_minus_cos=round(max(
                abs(r[0] - p) for row in wait
                for r, p in zip(row["odd_after_idle_counts_over_even"], row["minus_cos_of_idle_counts_times_price_difference"])), 9),
        ),
    )


def planted_contact_rules(registered):
    """The 26 readings under two planted rules for a contact between two colours (five settings each)."""
    out = {}
    for name, law in PLANTED_CONTACT_RULES.items():
        seen = dict(worst=0.0, rows=0)

        def record(reading, setting, ratio, predicted, extra=None, exact=None):
            seen["worst"] = max(seen["worst"], abs(ratio - (predicted if exact is None else exact)))
            seen["rows"] += 1

        moved, kept = [], 0.0
        for setting, reg in zip(SETTINGS, registered):
            got = junction_readings(setting, record, **law)
            moved.append(float(abs(got["banks"]["alternating_pair"] - reg["banks"]["alternating_pair"]).max()))
            kept = max(kept, *(float(abs(got["banks"][key] - reg["banks"][key]).max())
                               for key in ("same_colour", "same_colour_reference")))
        out[name] = dict(
            ratios=seen["rows"],
            largest_departure_of_a_ratio_from_its_exact_prediction=float(f"{seen['worst']:.3e}"),
            ratios_within_tolerance=bool(seen["worst"] < 1e-7),
            largest_change_of_the_bank_of_the_alternating_colour_pair_by_setting=[round(v, 9) for v in moved],
            largest_change_of_the_two_same_colour_banks=float(f"{kept:.3e}"),
        )
    return dict(
        what="every count of the flight follows the planted rule for a contact between two colours and the "
             "registered rule elsewhere; the whole exchanges before release stay permutations; a bank change "
             "is the largest |R(z) - registered R(z)| over the seven phase settings (J3 alternating colour "
             "pair; J3 same colour and J4 same-colour reference). The retention difference under the same "
             "rules is under P3_retention.",
        rules=out,
    )


def random_label_states(states=4, seed=20261216):
    """D4 in its general form: H/H(reference) = <P_movers x P_AB> for any joint label state."""
    rng = np.random.default_rng(seed)
    labels = [(c, d, a, b) for c in (1, 2, 3) for d in (1, 2, 3) for a in (0, 4) for b in (0, 4)]
    worst = 0.0
    for setting in SETTINGS:
        k = star(setting, {C: 1, D: 1, A: 0, B: 0})
        g = fork_gates(k)
        h_ref = harmonic(bank(k, g, k.state([({C: 1, D: 1, A: 0, B: 0}, 1)]), "K"))
        for _ in range(states):
            amp = rng.normal(size=len(labels)) + 1j * rng.normal(size=len(labels))
            chi = dict(zip(labels, amp / np.linalg.norm(amp)))
            expected = sum(np.conj(chi[c, d, a, b]) * chi[d, c, b, a] for c, d, a, b in labels)
            v = k.state([({C: c, D: d, A: a, B: b}, chi[c, d, a, b]) for c, d, a, b in labels])
            worst = max(worst, abs(harmonic(bank(k, g, v, "K")) / h_ref - expected))
    return dict(
        what="two colours at C and D and two labels of {vacancy, upper} at A and B in a seeded random joint "
             "label state (36 complex amplitudes, entangled between the two pairs); the ratio against the "
             "same colour among vacancies is compared with the expectation of the exchange of the movers' "
             "labels times the exchange of the labels at A and B",
        states_per_setting=states, seed=seed,
        largest_departure=float(f"{worst:.3e}"), within_tolerance=bool(worst < 1e-7),
    )


def three_seat_channel_weights(registered):
    """Channel weights of three reference states of J5 as each published route presents them."""
    expected = dict(colour_pair_with_a_third=(0.0, 1 / 3, 2 / 3), determinant=(0.0, 1.0, 0.0), odd_upper_pair=(0.0, 0.0, 1.0))
    worst = dict.fromkeys(expected, 0.0)
    for got in registered:
        seats = got["three_seats"]
        for name in expected:
            tree, cls = (seats["neutral_tree"], "N") if name == "odd_upper_pair" else (seats["colour_tree"], "K")
            for moves in ROUTES.values():
                weights = channel_weights(tree, whole(tree, seats[name], moves), cls)
                worst[name] = max(worst[name], max(abs(w - e) for w, e in zip(weights, expected[name])))
    return dict(
        what="weights (symmetric, alternating, mixed) of the place permutations of the three reference labels "
             "on A, B, E, on each of the three published routes and five settings. The weights are the same "
             "on the three routes while the stored readings differ by route (-1, 0, 0 and -1, 1/2, 1/2): in "
             "the mixed channel of three stocks a reading depends on the state inside the channel.",
        expected={k: rl(v) for k, v in expected.items()},
        largest_departure={k: float(f"{v:.3e}") for k, v in worst.items()},
        within_tolerance=bool(max(worst.values()) < 1e-12),
    )


# ---------------------------------------------------------------------------------------
# P3 · pair retention on a 16-holder line of the archived wiring

def retention():
    edges = tuple(zip(PATH, PATH[1:]))
    order = layers(edges, PATH_PRIORITY)
    left = PATH.index(1951)
    flux = tuple(-1 if k < left else 0 if k == left else 1 for k in range(len(edges)))
    start = {h: 0 for h in PATH}
    out, runs, added = {}, {}, {}
    for electric in (True, False):
        t = Tree(edges, {**start, 1951: 1, 1950: 2}, flux, {"N": (0,)}, electric)
        f = Tree(edges, {**start, 1951: 1, 1950: 1}, flux, {"N": (0,), "K": (1,)}, electric)
        steps = [t.count(list(m)) for m in order]
        fsteps = [f.count(list(m), fermion="K", order=PATH) for m in order]
        fplain = [f.count(list(m), fermion="K", order=PATH, contact=False) for m in order]
        fat = np.array([[PATH.index(f.holders[i]) for i, x in enumerate(w) if x] for w in f.words])
        fgap = abs(fat[:, 0] - fat[:, 1])
        at_end = (fat.min(axis=1) == 0) | (fat.max(axis=1) == len(PATH) - 1)    # added after the audit
        image = np.array([f.lookup[tuple(1 if x else 0 for x in w)] for w in t.words])
        base = {h: 0 for h in PATH}
        preps = dict(
            same=t.state([({**base, 1951: 1, 1950: 1}, 1)]),
            symmetric=t.state([({**base, 1951: 1, 1950: 2}, 1), ({**base, 1951: 2, 1950: 1}, 1)]),
            alternating=t.state([({**base, 1951: 1, 1950: 2}, 1), ({**base, 1951: 2, 1950: 1}, -1)]),
            product=t.state([({**base, 1951: 1, 1950: 2}, 1)]),
        )
        series = {k: [] for k in preps}
        near = {k: [] for k in preps}
        ends = {k: [] for k in preps}                                           # added after the audit
        same_pattern = same_adjacent = 0.0                                      # added after the audit
        fermi, plain = f.state([({**base, 1951: 1, 1950: 1}, 1)]), f.state([({**base, 1951: 1, 1950: 1}, 1)])
        r1 = r2 = r3 = r6 = 0.0
        for n in range(96):
            for k in preps:
                preps[k] = steps[n % len(steps)] @ preps[k]
            fermi = fsteps[n % len(fsteps)] @ fermi
            plain = fplain[n % len(fplain)] @ plain
            p = {k: np.bincount(image, abs(v) ** 2, minlength=len(f.words)) for k, v in preps.items()}
            r1 = max(r1, float(abs(p["product"] - (p["symmetric"] + p["alternating"]) / 2).max()))
            r2 = max(r2, float(abs(p["same"] - p["symmetric"]).max()))
            r3 = max(r3, float(abs(p["alternating"] - abs(fermi) ** 2).max()))
            r6 = max(r6, float(abs(p["alternating"][fgap == 1].sum() - (abs(plain) ** 2)[fgap == 1].sum())))
            for k in preps:
                series[k].append(float(p[k][fgap == 1].sum()))
                near[k].append(float(p[k][fgap <= 2].sum()))
                ends[k].append(float(p[k][at_end].sum()))
            # Added after the audit: on a line the fermion rule without the contact phase is the same-colour pair.
            same_pattern = max(same_pattern, float(abs(p["same"] - abs(plain) ** 2).max()))
            same_adjacent = max(same_adjacent, float(abs(p["same"][fgap == 1].sum() - (abs(plain) ** 2)[fgap == 1].sum())))
        mean = {k: float(np.mean(v[16:])) for k, v in series.items()}
        mean2 = {k: float(np.mean(v[16:])) for k, v in near.items()}
        key = "electric_on" if electric else "electric_off"
        # Added after the audit: the two channels in two later windows. The evolution goes on to
        # count 960 in lists of its own, after every quantity above has been taken.
        later = {k: [] for k in ("symmetric", "alternating")}
        for n in range(96, 960):
            for k in later:
                preps[k] = steps[n % len(steps)] @ preps[k]
                later[k].append(float(np.bincount(image, abs(preps[k]) ** 2, minlength=len(f.words))[fgap == 1].sum()))
        runs[key] = dict(
            mean_adjacent_counts_17_96={k: round(v, 9) for k, v in mean.items()},
            mean_within_two_links_counts_17_96={k: round(v, 9) for k, v in mean2.items()},
            adjacent_at_counts={str(n): {k: round(series[k][n - 1], 9) for k in series} for n in (8, 16, 32, 64, 96)},
            R1=float(f"{r1:.3e}"), R2=float(f"{r2:.3e}"), R3=float(f"{r3:.3e}"),
            R6_fermions_without_contact_phase=round(r6, 9),
            R4_difference=round(mean["symmetric"] - mean["alternating"], 9),
        )
        if electric:
            out["passed"] = dict(R1=r1 < 1e-12, R2=r2 < 1e-12, R3=r3 < 1e-10,
                                 R4=bool(mean["symmetric"] - mean["alternating"] > 0.05))
        # Added after the audit, from the same run.
        share = [s / (s + a) for s, a in zip(series["symmetric"][16:], series["alternating"][16:])]
        apart = [abs(s - a) for s, a in zip(series["same"], series["alternating"])]
        added[key] = dict(
            symmetric_share_of_a_sharp_product_pair_found_adjacent_at_single_counts_17_96=dict(
                least=round(min(share), 6), largest=round(max(share), 6), mean_of_the_shares=round(float(np.mean(share)), 6)),
            same_colour_pair_against_fermions_without_contact_phase=dict(
                largest_difference_of_a_pattern_probability=float(f"{same_pattern:.3e}"),
                largest_difference_of_the_adjacency=float(f"{same_adjacent:.3e}"),
                equal=bool(same_pattern < 1e-12)),
            largest_adjacency_difference_same_colour_against_alternating=dict(
                value=round(max(apart), 9), at_count=int(np.argmax(apart)) + 1),
            first_count_with_a_report_at_an_end={
                k: next(n + 1 for n, e in enumerate(v) if e > 1e-12) for k, v in ends.items()},
            probability_of_a_report_at_an_end_at_count_16={k: round(v[15], 6) for k, v in ends.items()},
            mean_adjacent_in_later_windows=dict(
                counts_97_480={k: round(float(np.mean(v[:384])), 9) for k, v in later.items()},
                counts_481_960={k: round(float(np.mean(v[384:])), 9) for k, v in later.items()}),
        )
    for key in ("electric_on", "electric_off"):
        m = runs[key]["mean_adjacent_counts_17_96"]
        at16 = runs[key]["adjacent_at_counts"]["16"]
        runs[key]["added_after_results_symmetric_share_of_a_sharp_product_pair_found_adjacent"] = dict(
            counts_17_96=round(m["symmetric"] / (m["symmetric"] + m["alternating"]), 6),
            count_16=round(at16["symmetric"] / (at16["symmetric"] + at16["alternating"]), 6))
    added["planted_rules_for_a_contact_between_two_colours"] = planted_retention(edges, order, flux)
    return dict(layers=[[list(edges[k]) for k in m] for m in order], words=len(t.words), **out, **runs,
                added_after_results_three_colours=triple_retention(edges, order),
                added_after_audit=added)


def planted_retention(edges, order, flux):
    """R4 under the two planted rules for a contact between two colours (electric term on).

    The same line, start, readings, layer order and window as the registered run.
    """
    start = {h: 0 for h in PATH}
    t = Tree(edges, {**start, 1951: 1, 1950: 2}, flux, {"N": (0,)}, True)
    where = np.array([[PATH.index(t.holders[i]) for i, x in enumerate(w) if x] for w in t.words])
    adjacent = abs(where[:, 0] - where[:, 1]) == 1
    rules = {}
    for name, law in PLANTED_CONTACT_RULES.items():
        steps = [t.count(list(m), **law) for m in order]
        v = dict(symmetric=t.state([({**start, 1951: 1, 1950: 2}, 1), ({**start, 1951: 2, 1950: 1}, 1)]),
                 alternating=t.state([({**start, 1951: 1, 1950: 2}, 1), ({**start, 1951: 2, 1950: 1}, -1)]))
        series = {k: [] for k in v}
        for n in range(96):
            for k in v:
                v[k] = steps[n % len(steps)] @ v[k]
                series[k].append(float((abs(v[k]) ** 2)[adjacent].sum()))
        mean = {k: float(np.mean(s[16:])) for k, s in series.items()}
        rules[name] = dict(mean_adjacent_counts_17_96={k: round(m, 9) for k, m in mean.items()},
                           R4_difference=round(mean["symmetric"] - mean["alternating"], 9))
    return dict(
        what="symmetric minus alternating mean probability that the two positive reports are neighbours, "
             "counts 17 to 96, electric term on, with every count following the planted rule for a contact "
             "between two colours; the registered difference is R4_difference of electric_on",
        rules=rules,
    )


def triple_retention(edges, order):
    """Three colours at 1949, 1951, 1950: the symmetric channel (three equal colours) and the
    alternating channel (the colour singlet, computed as three identical fermions by T3)."""
    first = PATH.index(1949)
    out = {}
    for electric in (True, False):
        flux = tuple(-1 + sum(first <= j <= k for j in range(first, first + 3)) for k in range(len(edges)))
        start = {h: 0 for h in PATH} | {1949: 1, 1951: 1, 1950: 1}
        f = Tree(edges, start, flux, {"N": (0,), "K": (1,)}, electric)
        v = {"symmetric": f.state([(start, 1)]), "alternating": f.state([(start, 1)])}
        steps = {"symmetric": [f.count(list(m)) for m in order],
                 "alternating": [f.count(list(m), fermion="K", order=PATH) for m in order]}
        where = np.array([[PATH.index(f.holders[i]) for i, x in enumerate(w) if x] for w in f.words])
        span = where.max(axis=1) - where.min(axis=1)
        series = {k: [] for k in v}
        wide = {k: [] for k in v}
        for n in range(96):
            for k in v:
                v[k] = steps[k][n % len(order)] @ v[k]
                p = abs(v[k]) ** 2
                series[k].append(float(p[span == 2].sum()))
                wide[k].append(float(p[span <= 4].sum()))
        out["electric_on" if electric else "electric_off"] = dict(
            readings_left_to_right=list(dict.fromkeys(flux)),
            mean_three_consecutive_counts_17_96={k: round(float(np.mean(x[16:])), 9) for k, x in series.items()},
            mean_span_at_most_four_links_counts_17_96={k: round(float(np.mean(x[16:])), 9) for k, x in wide.items()},
            three_consecutive_at_counts={str(n): {k: round(series[k][n - 1], 9) for k in series} for n in (8, 16, 32, 64, 96)},
        )
    return dict(words=len(f.words), **out)


# ---------------------------------------------------------------------------------------
# P4 · bound for references

def balanced_content(n, m):
    rows = [m // n + (1 if i < m % n else 0) for i in range(n)]
    return sum(r * (r - 1) // 2 - i * r for i, r in enumerate(rows))


def bounds():
    table, ok = [], True
    for n in (2, 3):
        for m in range(2, 7):
            words = list(product(range(n), repeat=m))
            look = {w: i for i, w in enumerate(words)}
            dim = len(words)

            def swap(x, y):
                p = np.zeros((dim, dim))
                for w, i in look.items():
                    v = list(w)
                    v[x], v[y] = v[y], v[x]
                    p[i, look[tuple(v)]] = 1
                return p

            total = sum(swap(x, y) for x, y in combinations(range(m), 2))
            least = float(np.linalg.eigvalsh(total)[0])
            # States that read -1 on every adjacent pair: the kernel of sum (I + P_adjacent).
            adj = sum(np.eye(dim) + swap(x, x + 1) for x in range(m - 1))
            kernel = int((np.linalg.eigvalsh(adj) < 1e-9).sum())
            row = dict(labels=n, seats=m, pairs=comb(m, 2), least_sum_of_pair_signs=round(least, 9),
                       balanced_content=balanced_content(n, m), least_mean_pair_sign=round(least / comb(m, 2), 9),
                       states_with_every_adjacent_pair_odd=kernel, binomial=comb(n, m))
            ok &= abs(least - balanced_content(n, m)) < 1e-9 and kernel == comb(n, m)
            table.append(row)
    return dict(passed=bool(ok), table=table)


def against_research(checkout, cases=40, seed=7):
    """Optional: compare with the research repository's Sector on random trees of 3 to 5 holders.

    Run with a checkout of the research repository at the pinned commit, or with an export
    of the six files of RESEARCH_FILES at that commit. Imports its update class read-only
    and compares every single-contact count, every layer and a seven-count evolution, and
    checks that no amplitude leaves the reachable words. All six labels are drawn, so a
    term of the research class that depends on a label and not on its charge would show
    on these trees. The files that the import loads from the checkout are hashed and
    compared with their SHA-256 at the pinned commit.

    Returns the entry `research_comparison` of the stored file and the unrounded deviation.
    """
    sys.dont_write_bytecode = True
    checkout = Path(checkout).resolve()
    sys.path.insert(0, str(checkout))
    from scipy.linalg import expm
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    loaded = {}
    for module in list(sys.modules.values()):
        file = getattr(module, "__file__", None)
        if file and Path(file).resolve().is_relative_to(checkout):
            loaded[Path(file).resolve().relative_to(checkout).as_posix()] = hashlib.sha256(Path(file).read_bytes()).hexdigest()
    rng = np.random.default_rng(seed)
    worst, done, sizes, most = 0.0, 0, set(), 0
    while done < cases:
        n = int(rng.integers(3, 6))
        edges, degree = [], {0: 0}
        for v in range(1, n):
            while True:
                u = int(rng.integers(0, v))
                if degree[u] < 3:
                    break
            edges.append((u, v) if rng.random() < 0.5 else (v, u))
            degree[u] += 1
            degree[v] = 1
        labels = {h: int(rng.integers(0, 6)) for h in range(n)}
        flux = [int(rng.integers(-4, 5)) for _ in edges]
        mine = Tree(edges, labels, flux)
        if len(mine.words) > 400:
            continue
        ref = Sector(edges, labels, flux)
        idx = np.array([mine.lookup[w] for w in ref.words])
        assert all(tuple(mine.flux[i]) == tuple(f) for i, f in zip(idx, ref.fluxes))
        order = layers(edges, list(range(len(edges))))
        assert tuple(order) == ref.layers
        for active in [[k] for k in range(len(edges))] + [list(m) for m in order]:
            worst = max(worst, float(abs(mine.count(active)[np.ix_(idx, idx)] - expm(-1j * ref._generator(active))).max()))
        v = mine.state([(labels, 1)])
        for c in range(7):
            v = mine.count(list(order[c % len(order)])) @ v
        outside = np.ones(len(mine.words), bool)
        outside[idx] = False
        worst = max(worst, float(abs(v[idx] - ref.evolve(7)).max()), float(abs(v[outside]).max()) if outside.any() else 0.0)
        done += 1
        sizes.add(n)
        most = max(most, len(mine.words))
    record = dict(
        added_after_audit=True,
        what="the count operator of this engine against the research update class on seeded random trees: every "
             "single-contact count and every layer against the matrix exponential of the class's generator, a "
             "seven-count evolution against the class's own, and no amplitude outside the words the class reaches; "
             "labels drawn from all six, initial readings from -4 to 4, at most 400 words",
        research_commit=SOURCE["research_commit"],
        research_class=RESEARCH_CLASS,
        files_sha256=dict(sorted(loaded.items())),
        files_equal_the_pinned_commit=loaded == RESEARCH_FILES,
        seed=seed, cases=done, holders=[min(sizes), max(sizes)], largest_number_of_words=most,
        largest_deviation=float(f"{worst:.3e}"),
    )
    return record, worst


def definitions():
    """What a reader needs to recompute the stored numbers from the method file.

    Added after the independent check, which had to settle these points by trial.
    """
    return dict(
        added_after_audit=True,
        P0_validation=dict(
            odd="a lower hops with the factor -1 for every lower strictly between the two ends in the order "
                "C, A, B, D; no phase on a contact between two lowers",
            disguised="the odd rule with every contact between equal labels multiplied by i",
            marked="after count 1 the words with a mover at C are kept apart in a bit that nobody reads; the two "
                   "branches add as probabilities",
            half_exchange="every exchange at half the rate g",
            neutral="the published neutral preparation on the five-holder tree: whole exchange C-A, one isolated "
                    "count on C-B, whole exchange C-A, then a phase on the words with the upper at A: i (odd pair, "
                    "presented on AB, AE, BE), -i (even), 1 (quarter)",
            neutral_half="the odd neutral pair on AB with every exchange at half the rate",
            expected="H_plus of D5 with Δq = -3 against the published value",
            ratio="|H/H_plus - 1| of the registered bank",
            expm="the closed two-by-two blocks of every single-contact count against scipy.linalg.expm of its generator",
        ),
        P1_theorem_checks=dict(
            tree="C with the leaves A, B, D, and E on A",
            settings=[tag(SETTINGS[0]), tag(SETTINGS[3])],
            cases={
                "two colours, two neutrals, one lower": "colours 1 and 2 at C and D, a vacancy at A, an upper at B, the lower at E",
                "three colours, one neutral, one lower": "colours 1, 2 and 3 at C, D and A, a vacancy at B, the lower at E",
            },
            schedules=dict(
                fork="the eight contacts A B D A B D B A, one per count, run three times (24 counts)",
                registered="the three registered layers in order, eight times (24 counts)"),
            random_draws="numpy.random.default_rng(20261215); per case one Haar u in U(3), one Haar v in U(2) and one random state",
            T1="largest absolute entry of W U - U W over the four single-contact counts and the three registered layers",
            T2="the six weights (symmetric, alternating, remaining; colours and {vacancy, upper}) of the random state "
               "after each of 24 counts of each schedule, against their values after the first count; largest change",
            T3="largest absolute difference of an amplitude between the registered evolution of the alternating "
               "preparation and ε times the fermion engine over the square root of n!, both schedules, 24 counts; the "
               "fermion engine plants the hop sign in the sorted order of the holder numbers, adds the contact "
               "phase, and keeps the registered exchange of every other stock",
            T3_without_contact_phase="largest difference of a pattern probability between the alternating preparation "
                                     "and the fermion engine without the contact phase, both schedules, 24 counts; a "
                                     "pattern keeps the labels of the other stocks",
        ),
        P2_junction=dict(
            reference_preparations="J1 and J2: H_plus of D5 with Δq = -3. J3 and J6: the same colour (colour 1) at C "
                                   "and D among vacancies. J4 and the colour rows of J5: the same colour (colour 1) "
                                   "on every reference seat. The upper row of J5: lowers among vacancies on the "
                                   "five-holder tree.",
            mixed_colours="the mean of the nine banks of the sharp colour pairs",
            four_and_five_holders="J1, J3, J4 and J6 run on the star C, A, B, D, which E does not join; J2 and J5 "
                                  "on the five-holder tree",
            whole_exchanges_before_release="seats AB: none; seats AE: C-B, C-A, A-E, C-A, C-B; seats BE: A-E",
            K1="hop sign for the class of colours in the order C, A, B, D on the same colour (colour 1) at C and D "
               "among vacancies, without and with the contact phase, against the registered same-colour amplitude",
            K2="the mark of P0 on the same colour (colour 1) at C and D among vacancies, five settings; the stored "
               "value is the largest |H|",
            K3="g/2 on a contact where exactly one of the two labels is colour 2; drift: largest |1 - alternating "
               "weight| of the alternating pair of colours 1 and 2 at C and D among vacancies over the eight fork "
               "counts; ratio: H(alternating)/H(same colour 1), both under the changed law",
        ),
        P3_retention=dict(
            readings="a reading on a link of the line is taken outward at its left holder in the listed order",
            count="one count is one layer of the registered order; the three layers repeat every three counts",
            pair_start="colours at 1951 and 1950 among vacancies; readings -1 left of the pair, 0 between, +1 to the right",
            three_colours_start="colours at 1949, 1951 and 1950 among vacancies; readings -1, 0, 1, 2 from left to right",
            adjacent="the two positive reports are on neighbouring holders; three consecutive: the three positive "
                     "reports are on three neighbouring holders",
            R1_R2_R3="largest difference of a pattern probability over counts 1 to 96 (a pattern is the pair of "
                     "holders with a positive report)",
            symmetric_share="mean(symmetric)/(mean(symmetric) + mean(alternating)) of the adjacency over counts 17 "
                            "to 96, and the same ratio at count 16",
            R6_fermions_without_contact_phase="largest |adjacency of two identical fermions without the contact "
                                              "phase - adjacency of the alternating pair| over counts 1 to 96",
            mean_within_two_links_counts_17_96="mean probability that the two positive reports are at most two links apart",
            mean_span_at_most_four_links_counts_17_96="mean probability that the outer two of the three positive "
                                                      "reports are at most four links apart",
            three_colours_channels="symmetric: three equal colours under the registered count; alternating: three "
                                   "identical fermions with the hop sign in the order of the line and the contact phase (T3)",
        ),
    )


OUTSIDE_THE_METHOD = dict(
    added_after_audit=True,
    what="stored entries that the method file does not define and that carry no label of their own; each was "
         "computed when the engine was written, before any result, and is in the first run too",
    entries=[
        "P0_validation/largest_deviation/disguised",
        "P0_validation/largest_deviation/marked",
        "P0_validation/largest_deviation/half_exchange",
        "P0_validation/largest_deviation/neutral_half",
        "P0_validation/largest_deviation/expected",
        "P0_validation/largest_deviation/expm",
        "P1_theorem_checks: T1 covers the three registered layers beside the single-contact counts",
        "P2_junction/controls/K1_planted_fermion_rule/string_sign_with_contact_phase",
        "P3_retention/electric_on/R6_fermions_without_contact_phase",
        "P3_retention/electric_off/R6_fermions_without_contact_phase",
        "P3_retention/electric_on/mean_within_two_links_counts_17_96",
        "P3_retention/electric_off/mean_within_two_links_counts_17_96",
    ],
)


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def provenance():
    """The method file and the engine file behind a stored result (added after the independent check)."""
    method = digest(METHOD)
    if method != METHOD_SHA256:
        raise SystemExit(f"METHOD.md beside this engine is not the fixed method file: SHA-256 {method}")
    return dict(
        added_after_audit=True,
        method_file=METHOD.name, method_sha256=method,
        method_file_time_utc=METHOD_FILE_TIME_UTC, method_hash_recorded_utc=METHOD_HASH_RECORDED_UTC,
        engine_file=Path(__file__).name, engine_sha256=digest(__file__),
        first_run_file=FIRST_RUN.name, first_run_sha256=digest(FIRST_RUN) if FIRST_RUN.exists() else None,
    )


def build():
    gate = validation()
    if not gate["passed"]:
        return dict(source=SOURCE, P0_validation=gate, stopped="the validation gate failed")
    return dict(
        study="exchange_channels",
        method_fixed_utc=METHOD_FILE_TIME_UTC,
        source=SOURCE,
        star=dict(C=C, A=A, B=B, D=D, E=E, priorities={f"{a}-{b}": p for (a, b), p in PRIORITY.items()},
                  contacts=list(ORDER), pulses_after_counts={str(n): h for n, h in PULSES.items()},
                  settings=[dict(s, outward=list(s["outward"])) for s in SETTINGS]),
        P0_validation=gate,
        P1_theorem_checks=theorem_checks(),
        P2_junction=junction(),
        P3_retention=retention(),
        P4_bounds=bounds(),
        provenance=provenance(),
        definitions=definitions(),
        outside_the_method=OUTSIDE_THE_METHOD,
    )


def clean(x):
    """No negative zeros in the stored file."""
    if isinstance(x, dict):
        return {k: clean(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [clean(v) for v in x]
    return x + 0.0 if isinstance(x, float) else x


def flatten(x, path=""):
    """Every entry of a nested result with its key path."""
    if isinstance(x, dict):
        for k, v in x.items():
            yield from flatten(v, f"{path}/{k}")
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from flatten(v, f"{path}[{i}]")
    else:
        yield path, x


def compare(stored, fresh, skip=()):
    """--check: the same key paths; texts, integers and flags equal; numbers within TOLERANCE.

    Returns the list of disagreements, the number of numbers and of other entries compared,
    and the largest difference of a number with its key path.
    """
    old, new = dict(flatten(stored)), dict(flatten(fresh))
    problems, numbers, others, largest, where = [], 0, 0, 0.0, ""
    for path in list(old) + [p for p in new if p not in old]:
        if any(path == s or path.startswith((s + "/", s + "[")) for s in skip):
            continue
        if path not in new:
            problems.append(f"stored and not recomputed: {path}")
        elif path not in old:
            problems.append(f"recomputed and not stored: {path}")
        elif isinstance(old[path], float) and isinstance(new[path], float):
            numbers += 1
            gap = abs(old[path] - new[path])
            if gap > largest:
                largest, where = gap, path
            if not gap <= TOLERANCE:
                problems.append(f"{path}: stored {old[path]!r}, recomputed {new[path]!r}")
        else:
            others += 1
            if type(old[path]) is not type(new[path]) or old[path] != new[path]:
                problems.append(f"{path}: stored {old[path]!r}, recomputed {new[path]!r}")
    return problems, numbers, others, largest, where


def main():
    args = sys.argv[1:]
    checkout = Path(args[args.index("--against-research") + 1]) if "--against-research" in args else None
    if checkout and "--write" not in args and "--check" not in args:
        record, worst = against_research(checkout)
        print(json.dumps(dict(record, largest_deviation_unrounded=worst), indent=1, ensure_ascii=False))
        return
    stored = json.loads(OUT.read_text()) if OUT.exists() else {}
    result = build()
    if checkout:
        record, worst = against_research(checkout)
        print(f"research comparison: {record['cases']} cases, largest deviation {worst!r}, "
              f"files equal the pinned commit: {record['files_equal_the_pinned_commit']}")
        if "--write" in args and not record["files_equal_the_pinned_commit"]:
            raise SystemExit("not written: the checkout does not hold the files of the pinned commit")
        result["research_comparison"] = record
    elif "research_comparison" in stored:
        result["research_comparison"] = stored["research_comparison"]      # kept, not recomputed
    result = clean(result)
    text = json.dumps(result, indent=1, ensure_ascii=False) + "\n"
    if "--check" in args:
        kept = () if checkout else ("/research_comparison",)
        problems, numbers, others, largest, where = compare(stored, json.loads(text), ("/provenance/engine_sha256",) + kept)
        print("stored file reproduced" if not problems else "MISMATCH with the stored file")
        print(f" compared: {numbers} numbers within {TOLERANCE:g} (largest difference {largest:.3g}"
              + (f" at {where}" if largest else "") + f"), {others} texts, integers and flags equal")
        for line in problems[:40]:
            print(" " + line)
        if len(problems) > 40:
            print(f" and {len(problems) - 40} more")
        print(" research_comparison: " + ("recomputed and compared" if checkout else
              "kept from the stored file, not recomputed" if "research_comparison" in stored else "not in the stored file"))
        named = stored.get("provenance", {}).get("engine_sha256")
        print(f" engine file: sha256 {digest(__file__)} ({'the engine that wrote the stored file' if named == digest(__file__) else f'the stored file names {named}'})")
        print(f" stored file: sha256 {digest(OUT)}")
        print(f" recomputed text: sha256 {hashlib.sha256(text.encode()).hexdigest()} "
              f"({'byte-identical to the stored file' if text.encode() == OUT.read_bytes() else 'not byte-identical to the stored file'})")
        sys.exit(1 if problems else 0)
    if "--write" in args:
        OUT.write_text(text)
        print(f"wrote {OUT.name}: sha256 {digest(OUT)}")
    summary = {k: (v.get("passed") if isinstance(v, dict) else v) for k, v in result.items() if k.startswith("P")}
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
