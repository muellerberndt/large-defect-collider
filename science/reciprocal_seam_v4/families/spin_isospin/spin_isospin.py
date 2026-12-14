"""Spin from isospin on the declared port generator of Reciprocal Seam v4.

Symmetry group of the twelve port generators (exact over Q(sqrt 5)), J content under the locked group,
the continuous question, chart holonomies of the archived bookings and a native interferometer design.

Run from the Collider root, with RER the reverse-engineering-reality checkout and SOURCE the archived run directory
observations/level202-r13952 of campaign 20261213-v4-r13952-01:
    export RER=/path/to/reverse-engineering-reality SOURCE=/path/to/observations/level202-r13952
    PYTHONPATH="$RER" OPENBLAS_NUM_THREADS=1 python3 -B science/reciprocal_seam_v4/families/spin_isospin/spin_isospin.py \
        --out science/reciprocal_seam_v4/families/spin_isospin/spin_isospin.json
--rer and --run override RER and SOURCE. Without either, the checkout is the sibling reverse-engineering-reality
of the Collider root.
"""

import argparse
from collections import Counter, defaultdict, deque
from fractions import Fraction
import gzip
from hashlib import sha256
import json
from math import acos, ceil, cos, degrees, log, log1p, pi, sin
import os
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.linalg import expm

HERE = Path(__file__).resolve().parent
V4DIR = HERE.parents[1]
ROOT = HERE.parents[3]
WEB = ROOT / "docs/LSS/data/reciprocal_seam_v4"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
OWNERS = 296040529
SIZE = 65536
SEED = 2026120202
G = pi / 4
PAULI = np.array([[[0, 1], [1, 0]], [[0, -1j], [1j, 0]], [[1, 0], [0, -1]]], complex)
CODE_Q = (1, 1, 1, 0, -3)  # thirds of e for labels 1..5

LEVEL1, LEVEL2A = "1", "2a"
ONE, SHARED = "one observer", "shared record"
DECLARED_SCOPE, SUPPLIED_SCOPE = "no observer (declared code)", "no observer (supplied)"
ARCHIVED, FOLLOW_UP = "archived history", "prepared follow-up"
FOLLOW_UP_SUPPLIED = "prepared follow-up with supplied apparatus"
DECLARED, SUPPLIED, SUPPLIED_RULE = "declared code", "supplied", "supplied alternative rule"
LEVELS = dict(
    definitions={
        "1": "substrate: protected defects, the declared code, allowed operations and their invariants",
        "2a": "observer measurements: named detectors, clocks and the effective quantum field description",
        "2b": "emergent consensus universe: agreed events, causal order and any calibrated 3+1D geometry",
    },
    tested=["1"],
    designed_not_run=["2a"],
    not_tested=["2b"],
    open_link=(
        "Every result is level 1 except the section 5 design, a 2a prediction for B. An effective spin at 2a needs "
        "the observers' spatial rotation of the candidate to be identified with an element of the locked group, so "
        "that their 2pi rotation acts as the centre element z. Which frame of the cell, if either, observers rotate as "
        "space is a frame question that a separate experiment tests. Until that link is measured, half-integer J here "
        "is a property of the declared code under a premise."
    ),
    scope_definitions={
        ONE: "a named home reading its own records on its own matched counts",
        SHARED: (
            "archived records of several named owners read together, not observer 0: for each triple A's row bytes "
            "22-26 and the incidence of A and B (ports, neighbours, reverse slots, keys); for each face the gateway "
            "records of its six owners; for the census two windows of 65,536 rows. B's charge change enters only as a "
            "label (the branch of a triple from long_13952.json and the q column of the census); no lift or holonomy "
            "uses it"
        ),
        DECLARED_SCOPE: "fixed by the declared code of the law; no observer's record",
        SUPPLIED_SCOPE: "a supplied object, schedule, rule or analysis; no observer's record",
    },
    status_definitions={
        ARCHIVED: "recorded in the archive of the run",
        FOLLOW_UP: "a prediction for a fresh copy; not part of what happened",
        FOLLOW_UP_SUPPLIED: "a prediction for a fresh copy read through supplied apparatus; not part of what happened",
        DECLARED: "fixed by the declared code of the law",
        SUPPLIED: "supplied by this study",
        SUPPLIED_RULE: "a rule supplied by this study for comparison; neither the archive nor the declared code uses it",
    },
    references=dict(
        interpretation="the RER note INTERPRETATION_AND_TERMS.md, section 'What an experiment tests'",
        manual="docs/LSS/manual.js (served as /v4/help.html): a detector reading belongs to the observer who made it",
    ),
)
CITATIONS = [
    dict(authors="R. Jackiw, C. Rebbi", title="Spin from Isospin in a Gauge Theory", journal="Physical Review Letters",
         volume=36, issue=19, pages="1116-1119", year=1976, doi="10.1103/PhysRevLett.36.1116"),
    dict(authors="P. Hasenfratz, G. 't Hooft", title="Fermion-Boson Puzzle in a Gauge Theory",
         journal="Physical Review Letters", volume=36, issue=19, pages="1119-1122", year=1976,
         doi="10.1103/PhysRevLett.36.1119"),
    dict(authors="A. S. Goldhaber", title="Connection of Spin and Statistics for Charge-Monopole Composites",
         journal="Physical Review Letters", volume=36, issue=19, pages="1122-1125", year=1976,
         doi="10.1103/PhysRevLett.36.1122"),
    dict(authors="D. Finkelstein, J. Rubinstein", title="Connection between Spin, Statistics, and Kinks",
         journal="Journal of Mathematical Physics", volume=9, issue=11, pages="1762-1779", year=1968,
         doi="10.1063/1.1664510"),
    dict(authors="F. Wilczek", title="Magnetic Flux, Angular Momentum, and Statistics", journal="Physical Review Letters",
         volume=48, issue=17, pages="1144-1146", year=1982, doi="10.1103/PhysRevLett.48.1144"),
]


def tag(level, scope, status, **extra):
    return dict(level=level, scope=scope, status=status, **extra)


def need(ok, what):
    if not ok:
        raise SystemExit(f"check failed: {what}")


def sha_file(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


def method_sha256(note):
    """SHA-256 of the bytes of NOTE.md from the line '## Method' up to the next line that starts with '## '."""
    lines = note.read_bytes().splitlines(keepends=True)
    start = lines.index(b"## Method\n")
    end = next(k for k in range(start + 1, len(lines)) if lines[k].startswith(b"## "))
    return sha256(b"".join(lines[start:end])).hexdigest()


# Declared draws of the coupled runner (coupled_run.cpp lines 30-50): mix, random_word, choice and outcome.
MASK64 = (1 << 64) - 1


def _mix(x):
    x &= MASK64
    x = ((x ^ (x >> 30)) * 0xBF58476D1CE4E5B9) & MASK64
    x = ((x ^ (x >> 27)) * 0x94D049BB133111EB) & MASK64
    return x ^ (x >> 31)


def _word(seed, key, stream):
    return _mix(seed ^ _mix(key + 0x9E3779B97F4A7C15) ^ _mix(stream + 0xD1B54A32D192ED03))


def runner_choice(seed, key, stream, bound):
    floor = ((1 << 64) - bound) % bound
    k = 0
    while True:
        w = _word(seed, key, stream + k * 4096)
        if w >= floor:
            return w % bound
        k += 1


def runner_outcome(seed, key, stream, probability):
    return int((_word(seed, key, stream) >> 11) * 2.0 ** -53 < max(0.0, min(1.0, probability)))


def release_structure(Sector, sectors):
    """Test (a): the registered generator equals the SPEC formula H_M = sum E^2/108 + g sum_{e in M} (I - S_e), with
    S_e |a,b,E> = |b,a,E + q(b) - q(a)> built here from the words and fluxes of each sector, not from Sector.swaps."""
    q = (0,) + CODE_Q
    worst, words = 0.0, 0
    for edges, labels, flux in sectors:
        s = Sector(edges, labels, flux)
        n = len(s.words)
        where = {w: k for k, w in enumerate(s.words)}
        ends = [(s.owners.index(a), s.owners.index(b)) for a, b in s.edges]
        field = np.diag([sum(e * e for e in f) / 108 for f in s.fluxes])
        swaps = []
        for k, (i, j) in enumerate(ends):
            m = np.zeros((n, n))
            for x, (w, f) in enumerate(zip(s.words, s.fluxes)):
                out, link = list(w), list(f)
                out[i], out[j], link[k] = w[j], w[i], f[k] + q[w[j]] - q[w[i]]
                y = where[tuple(out)]
                need(tuple(s.fluxes[y]) == tuple(link), "the swap shifts the flux by q(b) - q(a)")
                need(sorted(out) == sorted(w), "the swap carries label values unchanged")
                m[y, x] = 1
            swaps.append(m)
        for active in [[k] for k in range(len(ends))] + [list(layer) for layer in s.layers]:
            formula = field + G * sum(np.eye(n) - swaps[k] for k in active)
            worst = max(worst, float(np.max(abs(formula - s._generator(active)))))
        words += n
    return dict(sectors=len(sectors), words=words, largest_difference=worst)


def rnd(x, k=12):
    if isinstance(x, dict):
        return {str(a): rnd(b, k) for a, b in x.items()}
    if isinstance(x, (bool, np.bool_)):
        return bool(x)
    if isinstance(x, (int, np.integer)):
        return int(x)
    if isinstance(x, (list, tuple)):
        return [rnd(v, k) for v in x]
    if isinstance(x, np.ndarray):
        return rnd(x.tolist(), k)
    if isinstance(x, complex):
        return [round(x.real, k) + 0.0, round(x.imag, k) + 0.0]
    if isinstance(x, (float, np.floating)):
        return round(float(x), k) + 0.0
    if isinstance(x, Q5):
        return str(x)
    if isinstance(x, Fraction):
        return str(x)
    return x


# ----------------------------------------------------------------------------- exact arithmetic over Q(sqrt 5)


class Q5:
    """a + b*sqrt(5) with rational a and b."""

    __slots__ = ("a", "b")

    def __init__(self, a=0, b=0):
        self.a = a if isinstance(a, Fraction) else Fraction(a)
        self.b = b if isinstance(b, Fraction) else Fraction(b)

    def __add__(self, o):
        o = lift(o)
        return Q5(self.a + o.a, self.b + o.b)

    __radd__ = __add__

    def __sub__(self, o):
        o = lift(o)
        return Q5(self.a - o.a, self.b - o.b)

    def __rsub__(self, o):
        return lift(o) - self

    def __mul__(self, o):
        o = lift(o)
        return Q5(self.a * o.a + 5 * self.b * o.b, self.a * o.b + self.b * o.a)

    __rmul__ = __mul__

    def __neg__(self):
        return Q5(-self.a, -self.b)

    def __truediv__(self, o):
        o = lift(o)
        n = o.a * o.a - 5 * o.b * o.b
        return self * Q5(o.a / n, -o.b / n)

    def conj(self):
        return Q5(self.a, -self.b)

    def zero(self):
        return self.a == 0 and self.b == 0

    def __eq__(self, o):
        o = lift(o)
        return self.a == o.a and self.b == o.b

    def __hash__(self):
        return hash((self.a, self.b))

    def __float__(self):
        return float(self.a) + float(self.b) * 5 ** 0.5

    def sign(self):
        a, b = self.a, self.b
        if a >= 0 and b >= 0:
            return 0 if a == 0 and b == 0 else 1
        if a <= 0 and b <= 0:
            return -1
        big = a * a - 5 * b * b
        return (1 if a > 0 else -1) if big > 0 else (-1 if a > 0 else 1)

    def __str__(self):
        if self.b == 0:
            return str(self.a)
        if self.a == 0:
            return f"{self.b}*sqrt5"
        return f"{self.a}{'+' if self.b > 0 else '-'}{abs(self.b)}*sqrt5"

    def key(self):
        return (self.a, self.b)


def lift(x):
    return x if isinstance(x, Q5) else Q5(x)


Z5, ONE5 = Q5(0), Q5(1)
PHI = Q5(Fraction(1, 2), Fraction(1, 2))
C72 = Q5(Fraction(-1, 4), Fraction(1, 4))  # cos(2 pi/5) = 1/(2 phi)
HALF = Q5(Fraction(1, 2))


def mat_mul(x, y):
    n, m, k = len(x), len(y[0]), len(y)
    return tuple(tuple(sum((x[i][t] * y[t][j] for t in range(k)), Z5) for j in range(m)) for i in range(n))


def mat_vec(x, v):
    return tuple(sum((x[i][t] * v[t] for t in range(len(v))), Z5) for i in range(len(x)))


def transpose(x):
    return tuple(tuple(x[j][i] for j in range(len(x))) for i in range(len(x[0])))


def ident(n):
    return tuple(tuple(ONE5 if i == j else Z5 for j in range(n)) for i in range(n))


def cross_matrix(u):
    x, y, z = u
    return ((Z5, -z, y), (z, Z5, -x), (-y, x, Z5))


def outer(u, v):
    return tuple(tuple(a * b for b in v) for a in u)


def dot(u, v):
    return sum((a * b for a, b in zip(u, v)), Z5)


def mkey(x):
    return tuple(e.key() for row in x for e in row)


def vkey(v):
    return tuple(e.key() for e in v)


def galois_mat(x):
    return tuple(tuple(e.conj() for e in row) for row in x)


def to_float(x):
    return np.array([[float(e) for e in row] for row in x])


# quaternions q = (q0, q1, q2, q3) with weak block q0 I - i q.sigma


def qmul(q, r):
    return (
        q[0] * r[0] - q[1] * r[1] - q[2] * r[2] - q[3] * r[3],
        q[0] * r[1] + r[0] * q[1] + q[2] * r[3] - q[3] * r[2],
        q[0] * r[2] + r[0] * q[2] + q[3] * r[1] - q[1] * r[3],
        q[0] * r[3] + r[0] * q[3] + q[1] * r[2] - q[2] * r[1],
    )


def qconj(q):
    return (q[0], -q[1], -q[2], -q[3])


def qneg(q):
    return tuple(-x for x in q)


def qgal(q):
    return tuple(x.conj() for x in q)


def qrot(q):
    q0, v = q[0], q[1:]
    s = q0 * q0 - dot(v, v)
    k = cross_matrix(v)
    return tuple(tuple((s if i == j else Z5) + 2 * v[i] * v[j] + 2 * q0 * k[i][j] for j in range(3)) for i in range(3))


def qmatrix(q):
    return float(q[0]) * np.eye(2) - 1j * sum(float(q[k + 1]) * PAULI[k] for k in range(3))


class Elem:
    """One locked element: colour rotation R (slow frame) and weak quaternion q (fast frame)."""

    __slots__ = ("R", "q")

    def __init__(self, R, q):
        self.R, self.q = R, q

    def __matmul__(self, o):
        return Elem(mat_mul(self.R, o.R), qmul(self.q, o.q))

    def inv(self):
        return Elem(transpose(self.R), qconj(self.q))

    def key(self):
        return mkey(self.R) + vkey(self.q)

    def matrix(self):
        u = np.zeros((5, 5), complex)
        u[:3, :3] = to_float(self.R)
        u[3:, 3:] = qmatrix(self.q)
        return u


def nullspace(rows, n):
    """Exact null space over Q(sqrt 5). Rows already in the span of earlier pivots are skipped lazily."""
    piv, cols = [], []

    def basis():
        out = []
        for f in range(n):
            if f in cols:
                continue
            v = [Z5] * n
            v[f] = ONE5
            for r, c in zip(piv, cols):
                v[c] = -r[f]
            out.append(v)
        return out

    start = 0
    while True:
        b = basis()
        bad = next(
            (i for i in range(start, len(rows)) if any(not dot(rows[i], v).zero() for v in b)), None
        )
        if bad is None or not b:
            return n - len(cols), b
        r = list(rows[bad])
        for pr, c in zip(piv, cols):
            if not r[c].zero():
                f = r[c]
                r = [a - f * x for a, x in zip(r, pr)]
        c = next(i for i in range(n) if not r[i].zero())
        inv = ONE5 / r[c]
        r = [a * inv for a in r]
        for k in range(len(piv)):
            if not piv[k][c].zero():
                f = piv[k][c]
                piv[k] = [a - f * x for a, x in zip(piv[k], r)]
        piv.append(r)
        cols.append(c)
        start = bad + 1


# ----------------------------------------------------------------------------- declared cell


def exact_frames(oriented_cell_frames):
    import sympy as sp

    frame, conjugate = oriented_cell_frames()
    root = sp.sqrt(5)

    def conv(x):
        x = sp.expand(x)
        b = sp.Rational(x.coeff(root))
        a = sp.Rational(sp.expand(x - b * root))
        return Q5(Fraction(int(a.p), int(a.q)), Fraction(int(b.p), int(b.q)))

    slow = [tuple(conv(frame[k, p]) for k in range(3)) for p in range(12)]
    fast = [tuple(conv(conjugate[k, p]) for k in range(3)) for p in range(12)]
    return slow, fast


def symmetry(slow, fast, autos, proper, cell_seams, H):
    n2s, n2f = dot(slow[0], slow[0]), dot(fast[0], fast[0])
    need(all(dot(u, u) == n2s for u in slow) and all(dot(u, u) == n2f for u in fast), "equal frame norms")
    need(n2s == Q5(Fraction(5, 2), Fraction(1, 2)) and n2f == Q5(Fraction(5, 2), Fraction(-1, 2)), "norms")
    need(all(tuple(x.conj() for x in u) == w for u, w in zip(slow, fast)), "fast frame is the Galois image")
    # Block form: the sum of the generators is invariant under every port permutation.
    total = [[sum((outer(u, u)[i][j] for u in slow), Z5) for j in range(3)] for i in range(3)]
    need(all(total[i][j] == (4 * n2s if i == j else Z5) for i in range(3) for j in range(3)), "sum u u^T")
    need(all(sum((u[k] for u in slow), Z5).zero() for k in range(3)), "sum of slow frame")
    hsum = np.sum(H, axis=0)
    need(np.allclose(hsum, np.diag([4, 4, 4, -6, -6]), atol=1e-12), "sum of generators")

    opp = [next(q for q in range(12) if all((a + b).zero() for a, b in zip(slow[p], slow[q]))) for p in range(12)]
    adjacent = {frozenset(e) for e in cell_seams}

    def distance(p, q):
        if p == q:
            return 0
        if frozenset((p, q)) in adjacent:
            return 1
        return 3 if opp[p] == q else 2

    gram = defaultdict(set)
    for p in range(12):
        for q in range(12):
            c = dot(slow[p], slow[q]) / n2s
            gram[distance(p, q)].add(((ONE5 + c) * HALF * ((ONE5 + c) * HALF)).key())
    gram_values = {d: sorted(v) for d, v in gram.items()}
    need(all(len(v) == 1 for v in gram_values.values()), "Gram value constant on each distance class")
    distinct = len({v[0] for v in gram_values.values()}) == 4
    need(distinct, "Gram values separate the four distances")

    def eqs(perm):
        colour, weak = [], []
        for p in range(12):
            q = perm[p]
            for a, b in ((outer(slow[p], slow[p]), outer(slow[q], slow[q])), (cross_matrix(slow[p]), cross_matrix(slow[q]))):
                for i in range(3):
                    for j in range(3):
                        row = [Z5] * 9
                        for t in range(3):
                            row[3 * i + t] = row[3 * i + t] + a[t][j]
                            row[3 * t + j] = row[3 * t + j] - b[i][t]
                        colour.append(row)
            n, m = fast[p], fast[q]
            d = tuple(x - y for x, y in zip(n, m))
            s = tuple(x + y for x, y in zip(n, m))
            weak.append([Z5, d[0], d[1], d[2]])
            # q0 d + q x s = 0, with (q x s)_x = q_y s_z - q_z s_y and cyclic
            weak.append([d[0], Z5, s[2], -s[1]])
            weak.append([d[1], -s[2], Z5, s[0]])
            weak.append([d[2], s[1], -s[0], Z5])
        return colour, weak

    rows = []
    for perm in autos:
        colour, weak = eqs(perm)
        dc, bc = nullspace(colour, 9)
        dw, bw = nullspace(weak, 4)
        rows.append(dict(perm=perm, proper=perm in proper, colour_dim=dc, weak_dim=dw, colour_basis=bc, weak_basis=bw))
    return dict(opp=opp, n2s=n2s, n2f=n2f, gram=gram_values, rows=rows, distance=distance)


def build_group(slow, fast, n2s, H):
    turns = []
    for p in range(12):
        u = slow[p]
        R = tuple(
            tuple((C72 if i == j else Z5) + HALF * cross_matrix(u)[i][j] + (ONE5 - C72) / n2s * u[i] * u[j] for j in range(3))
            for i in range(3)
        )
        q = (C72,) + tuple(PHI * HALF * x for x in fast[p])
        turns.append(Elem(R, q))
    one = Elem(ident(3), (ONE5, Z5, Z5, Z5))
    elems, words, index = [one], [()], {one.key(): 0}
    queue = deque([0])
    while queue:
        g = queue.popleft()
        for p, v in enumerate(turns):
            h = v @ elems[g]
            k = h.key()
            if k not in index:
                index[k] = len(elems)
                elems.append(h)
                words.append(words[g] + (p,))
                queue.append(index[k])
    return turns, elems, words, index


def port_perm(R, slow, lookup):
    out = []
    for u in slow:
        k = vkey(mat_vec(R, u))
        if k not in lookup:
            return None
        out.append(lookup[k])
    return tuple(out)


# ----------------------------------------------------------------------------- characters


def cheb(x, n):
    a, b = ONE5, 2 * x
    if n == 0:
        return a
    for _ in range(n - 1):
        a, b = b, 2 * x * b - a
    return b


IRREPS = ["1", "2", "2'", "3", "3'", "4", "4'", "5", "6"]


def irrep_table(spin):
    """spin: list of the spatial-spinor quaternion of each element. nLab labels relative to that spinor."""
    out = []
    for q in spin:
        x = q[0]
        c2, c3 = cheb(x, 1), cheb(x, 2)
        out.append(
            {"1": ONE5, "2": c2, "2'": c2.conj(), "3": c3, "3'": c3.conj(), "4": cheb(x, 3), "4'": c2 * c2.conj(),
             "5": cheb(x, 4), "6": cheb(x, 5)}
        )
    return out


def inner(a, b):
    s = sum((x * y for x, y in zip(a, b)), Z5)
    need(s.b == 0, "rational inner product")
    return s.a / len(a)


def decompose(table, chars):
    out = {}
    for name in IRREPS:
        m = inner([t[name] for t in table], chars)
        need(m.denominator == 1 and m >= 0, f"integer multiplicity {name}")
        if m:
            out[name] = int(m)
    return out


def lowest_j(table, spin):
    out = {}
    for name in IRREPS:
        col = [t[name] for t in table]
        for twoj in range(31):
            if inner(col, [cheb(q[0], twoj) for q in spin]) >= 1:
                out[name] = Fraction(twoj, 2)
                break
    return out


def jstr(j):
    return str(j) if j.denominator == 1 else f"{j.numerator}/2"


# ----------------------------------------------------------------------------- archive


class Archive:
    """Bounded reads from the mounted run. Every byte read is logged and hashed."""

    def __init__(self, run):
        self.run = Path(run)
        self.material = self.run / "material"
        self.manifest_sha256 = sha_file(self.run / "manifest.json")
        need(self.manifest_sha256 == MANIFEST, "manifest")
        meta = json.loads((self.run / "manifest.json").read_bytes())
        self.recorded = {Path(k).name: v["sha256"] for k, v in meta["files"].items() if "/material/" in k}
        self.keys = np.memmap(self.material / "keys.u64", "<u8", "r")
        need(len(self.keys) == OWNERS, "owner count")
        self.log = defaultdict(list)
        self.files = {}

    def row_of(self, key):
        i = int(np.searchsorted(self.keys, np.uint64(key)))
        need(i < OWNERS and int(self.keys[i]) == key, f"key {key}")
        self.log["keys.u64"].append(self.keys[i : i + 1].tobytes())
        return i

    def key_of(self, i):
        b = self.keys[i : i + 1].tobytes()
        self.log["keys.u64"].append(b)
        return int(np.frombuffer(b, "<u8")[0])

    def whole_json(self, name):
        """A small material file read whole, checked against its manifest SHA-256."""
        b = (self.material / name).read_bytes()
        need(sha256(b).hexdigest() == self.recorded.get(name), f"{name} matches the manifest")
        self.log[name].append(b)
        return json.loads(b)

    def read(self, name, width, i):
        if name not in self.files:
            self.files[name] = open(self.material / name, "rb")
        f = self.files[name]
        f.seek(width * i)
        b = f.read(width)
        need(len(b) == width, name)
        self.log[name].append(b)
        return b

    def owner(self, i):
        return dict(
            row=i,
            key=self.key_of(i),
            ports=list(self.read("ports.u8", 3, i)),
            neighbors=[int(x) for x in np.frombuffer(self.read("neighbors.u32", 12, i), "<u4")],
            reverse=list(self.read("reverse.u8", 3, i)),
            core=self.read("core-mask.u8", 1, i)[0],
        )

    def receipt(self):
        return {
            n: dict(
                manifest_sha256=self.recorded.get(n),
                reads=len(v),
                bytes=sum(map(len, v)),
                sha256_of_bytes_read_in_order=sha256(b"".join(v)).hexdigest(),
            )
            for n, v in sorted(self.log.items())
        }


class Charts:
    """Pointed frames, chart bytes and their lifts under two rules."""

    def __init__(self, entries, choose, ambiguous, elems, index, turns):
        self.proper = [m for m, _ in entries]
        self.words = [ws for _, ws in entries]
        self.choose, self.ambiguous = choose, ambiguous
        idx = {m: k for k, m in enumerate(self.proper)}
        self.idx = idx
        self.mul = [[idx[tuple(a[p] for p in b)] for b in self.proper] for a in self.proper]
        self.inv = [idx[tuple(a.index(p) for p in range(12))] for a in self.proper]
        self.turns = turns
        self.elems, self.index = elems, index
        self.cache = {}
        self.short = []
        self.other = []
        for ws in self.words:
            s = min(ws, key=lambda w: (len(w), w))
            o = next(w for w in ws if w != s)
            self.short.append(self.word_elem(s))
            self.other.append(self.word_elem(o))

    def word_elem(self, word):
        u = Elem(ident(3), (ONE5, Z5, Z5, Z5))
        for p in word:
            u = self.turns[p] @ u
        return u

    def frame(self, mouths, pointer):
        k = (tuple(sorted(int(m) for m in mouths)), int(pointer))
        if max(k[0]) >= 12 or k[1] >= 12:
            return None
        if k not in self.cache:
            try:
                self.cache[k] = self.proper.index(self.choose(self.proper, k[0], k[1]))
            except self.ambiguous:
                self.cache[k] = None
        return self.cache[k]

    def slot(self, ka, fa, kb, fb):
        return 2 * self.mul[self.inv[fb]][fa] if ka < kb else 2 * self.mul[self.inv[fa]][fb] + 1

    def transport(self, fa, fb):
        return self.mul[self.inv[fb]][fa]

    def lift_archived(self, slot):
        u = self.short[slot // 2]
        return u.inv() if slot % 2 else u

    def lift_same_word(self, g):
        return self.short[g]


def classify(e, zkey, ikey, slow, lookup):
    k = e.key()
    if k == ikey:
        return "I"
    if k == zkey:
        return "z"
    perm = port_perm(e.R, slow, lookup)
    trace = e.R[0][0] + e.R[1][1] + e.R[2][2]
    slow_angle = round(np.degrees(np.arccos(max(-1.0, min(1.0, (float(trace) - 1) / 2)))), 6)
    fast_angle = round(2 * np.degrees(np.arccos(max(-1.0, min(1.0, abs(float(e.q[0])))))), 6)
    return (f"non-central: port map {'identity' if perm == tuple(range(12)) else 'nontrivial'}, slow angle "
            f"{slow_angle:g} deg (colour trace {trace}), fast angle {fast_angle:g} deg (weak q0 {e.q[0]})")


def _power(m, n):
    out = tuple(range(len(m)))
    for _ in range(n):
        out = tuple(m[p] for p in out)
    return out


def walk_face(arch, start_row, start_slot, limit=8):
    path = []
    i, s = start_row, start_slot
    for _ in range(limit):
        o = arch.owner(i)
        j, t = o["neighbors"][s], o["reverse"][s]
        if not (0 <= j < OWNERS) or t > 2:
            return None, "exterior gateway"
        oj = arch.owner(j)
        if oj["neighbors"][t] != i or oj["reverse"][t] != s:
            return None, "reciprocity"
        path.append(dict(u=o, v=oj, s=s, t=t))
        i, s = j, (t + 1) % 3
        if (i, s) == (start_row, start_slot):
            return path, "closed"
    return None, "not closed within eight steps"


def face_holonomy(path, charts, zkey, ikey, slow, lookup):
    steps = []
    hol = {"archived": Elem(ident(3), (ONE5, Z5, Z5, Z5)), "same_word": Elem(ident(3), (ONE5, Z5, Z5, Z5))}
    perm = tuple(range(12))
    ascending = 0
    for st in path:
        u, v = st["u"], st["v"]
        exit_port, entry_port = u["ports"][st["s"]], v["ports"][st["t"]]
        fu, fv = charts.frame(u["ports"], exit_port), charts.frame(v["ports"], entry_port)
        if fu is None or fv is None:
            return None
        g = charts.transport(fu, fv)
        m = charts.proper[g]
        need(m[exit_port] == entry_port, "transport carries the mouth")
        slot = charts.slot(u["key"], fu, v["key"], fv)
        ascending += u["key"] < v["key"]
        la, ls = charts.lift_archived(slot), charts.lift_same_word(g)
        need(port_perm(la.R, slow, lookup) == m and port_perm(ls.R, slow, lookup) == m, "lift covers the map")
        hol["archived"] = la @ hol["archived"]
        hol["same_word"] = ls @ hol["same_word"]
        perm = tuple(m[perm[p]] for p in range(12))
        steps.append(dict(keys=[u["key"], v["key"]], slots=[st["s"], st["t"]], mouths=[exit_port, entry_port],
                          frames=[fu, fv], map_index=g, chart_slot=slot))
    pattern = "".join("+" if a["keys"][0] < a["keys"][1] else "-" for a in steps)
    for k, e in hol.items():
        need(port_perm(e.R, slow, lookup) == perm, f"holonomy covers the composite map ({k})")
    archived = classify(hol["archived"], zkey, ikey, slow, lookup)
    return dict(
        length=len(path),
        steps=steps,
        ascending_steps=ascending,
        descending_steps=len(path) - ascending,
        key_pattern=pattern,
        alternating=all(pattern[k] != pattern[(k + 1) % len(pattern)] for k in range(len(pattern))),
        port_map_identity=perm == tuple(range(12)),
        holonomy_archived=archived,
        holonomy_same_word=classify(hol["same_word"], zkey, ikey, slow, lookup),
        face_flux=face_flux(steps, charts, archived),
    )


def face_flux(steps, charts, archived):
    """Under the slot rule (one lift u_g on every ascending key step, its inverse on every descending step) a face of n
    steps of one half-turn map g has holonomy z^d u_g^n, and u_g^2 = z gives z^(d + n/2): z^(d+3) on a hexagon. An
    inverse-consistent rule that chooses the lift contact by contact gives z^(d + n/2 + f), f the flipped contacts.
    Returns the power and whether the archived holonomy equals it."""
    maps = {st["map_index"] for st in steps}
    n = len(steps)
    if len(maps) != 1 or n % 2:
        return None
    m = charts.proper[next(iter(maps))]
    if m == tuple(range(12)) or tuple(m[m[p]] for p in range(12)) != tuple(range(12)):
        return None
    power = sum(1 for st in steps if st["keys"][0] > st["keys"][1]) + n // 2
    return dict(power=power, holds=archived == ("z" if power % 2 else "I"))


def window_faces(w, ch, index, elems, perms, kz, size=65536):
    """Every closed face of the gateway graph inside one archived window, with both lift rules."""
    short_idx = [index[u.key()] for u in ch.short]
    short_inv = [index[u.inv().key()] for u in ch.short]
    memo = {}

    def gm(a, b):
        if (a, b) not in memo:
            memo[a, b] = index[(elems[a] @ elems[b]).key()]
        return memo[a, b]

    def name(k):
        if k == 0:
            return "I"
        if k == kz:
            return "z"
        return "non-central, port map " + ("identity" if perms[k] == tuple(range(12)) else "nontrivial")

    ident = tuple(range(12))
    half = {g for g, m in enumerate(ch.proper) if m != ident and tuple(m[m[p]] for p in range(12)) == ident}
    census, walks, flux = Counter(), Counter(), Counter()
    for i in range(size):
        for s in range(3):
            path, a, b, closed = [], i, s, False
            for _ in range(8):
                j, t = int(w.g[a, b]), int(w.v[a, b])
                if not (0 <= j < size) or t > 2 or int(w.g[j, t]) != a or int(w.v[j, t]) != b:
                    break
                path.append((a, b, j, t))
                a, b = j, (t + 1) % 3
                if (a, b) == (i, s):
                    closed = True
                    break
            if not closed:
                walks["open or leaves the window"] += 1
                continue
            if (i, s) != min((x, y) for x, y, _, _ in path):
                continue
            hol_a = hol_s = 0
            asc, maps, ok = 0, Counter(), True
            for x, y, j, t in path:
                fx, fj = ch.frame(w.p[x], int(w.p[x, y])), ch.frame(w.p[j], int(w.p[j, t]))
                if fx is None or fj is None:
                    ok = False
                    break
                g = ch.transport(fx, fj)
                kx, kj = int(w.keys[x]), int(w.keys[j])
                slot = ch.slot(kx, fx, kj, fj)
                hol_a = gm(short_inv[slot // 2] if slot % 2 else short_idx[slot // 2], hol_a)
                hol_s = gm(short_idx[g], hol_s)
                asc += kx < kj
                maps[g] += 1
            if not ok:
                walks["closed, ambiguous or missing pointed frame"] += 1
                continue
            walks["closed"] += 1
            census[(len(path), ",".join(f"{g}x{n}" for g, n in sorted(maps.items())), asc, name(hol_a), name(hol_s))] += 1
            if len(maps) == 1 and len(path) % 2 == 0 and next(iter(maps)) in half:
                power = len(path) - asc + len(path) // 2
                flux["holds" if name(hol_a) == ("z" if power % 2 else "I") else "fails"] += 1
            else:
                flux["not a face of one half-turn map"] += 1
    return dict(
        walks=dict(sorted(walks.items())),
        faces={f"{k[0]} steps, maps {k[1]}, {k[2]} ascending: archived rule {k[3]}, same-word rule {k[4]}": v
               for k, v in sorted(census.items())},
        face_flux_z_to_d_plus_half_length=dict(sorted(flux.items())),
    )


# ----------------------------------------------------------------------------- interferometer


def one_count_step(Sector, label):
    """Registered one-count step on an isolated contact A-B with the single at A and a vacancy at B."""
    s = Sector([(0, 1)], {0: label, 1: 0}, [0])
    need(len(s.words) == 2 and s.words[0] == (label, 0) and s.words[1] == (0, label), "two-word sector")
    cols = [s.evolve(1, np.eye(2, dtype=complex)[k]) for k in range(2)]
    return np.array(cols).T


def ramsey_registered(Sector, label):
    """Path A-B-C, supplied schedule AB, BC x4, AB, registered generator per count; returns P(label at B)."""
    s = Sector([(0, 1), (1, 2)], {0: label, 1: 0, 2: 0}, [0, 0])
    steps = [expm(-1j * s._generator([k])) for k in (0, 1, 1, 1, 1, 0)]
    v = s.launch()
    for u in steps:
        v = u @ v
    pb = sum(abs(a) ** 2 for w, a in zip(s.words, v) if w[1] != 0)
    pa = sum(abs(a) ** 2 for w, a in zip(s.words, v) if w[0] != 0)
    pc = sum(abs(a) ** 2 for w, a in zip(s.words, v) if w[2] != 0)
    labels_carried = sorted({x for w in s.words for x in w if x})
    return dict(P_B=pb, P_A=pa, P_C=pc, words=len(s.words), labels_in_any_word=labels_carried)


def ramsey_locked(u, chi):
    amp = u[1, 0] * u[0, 0] + chi * u[1, 1] * u[1, 0]
    return abs(amp) ** 2


# ----------------------------------------------------------------------------- main


def research_checkout(arg):
    """The RER checkout: --rer, else the environment variable RER, else the sibling of the Collider root."""
    if arg is not None:
        return Path(arg).resolve()
    env = os.environ.get("RER")
    return (Path(env) if env else Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality").resolve()


def archived_run(arg):
    """The archived run directory: --run, else the environment variable SOURCE."""
    if arg is not None:
        return Path(arg)
    env = os.environ.get("SOURCE")
    if not env:
        raise SystemExit("pass --run or set SOURCE to the observations/level202-r13952 directory of the campaign")
    return Path(env)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rer", type=Path, default=None, help="RER checkout (default: $RER, else the sibling checkout)")
    ap.add_argument("--run", type=Path, default=None, help="archived run directory (default: $SOURCE)")
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    rer = research_checkout(args.rer)
    args.run = archived_run(args.run)
    sys.path.insert(0, str(rer))
    from model.candidate_laws.reciprocal_seam.coupled.gauge.pointed_chart import AmbiguousFrame, choose_frame, proper_actions
    from model.candidate_laws.reciprocal_seam.coupled.joint_structure import table_probabilities
    from model.candidate_laws.reciprocal_seam.electric import CHARGE_THIRDS, swap_term
    from model.candidate_laws.reciprocal_seam_v4 import charts as rcharts
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector
    from model.executable_model import carrier
    from model.experiments.joined_seam.current_epoch import oriented_cell_frames

    law = rer / "model/candidate_laws"
    rer_files = [
        law / "reciprocal_seam_v4/SPEC.md",
        law / "reciprocal_seam_v4/CHARTS.md",
        law / "reciprocal_seam_v4/charts.py",
        law / "reciprocal_seam_v4/dynamics.py",
        law / "reciprocal_seam/electric.py",
        law / "reciprocal_seam/particles/standard_model/gauge_mass_constraints.py",
        law / "reciprocal_seam/coupled/gauge/pointed_chart.py",
        law / "reciprocal_seam/coupled/gauge/atomic-rechart.json",
        law / "reciprocal_seam/coupled/row_schema.json",
        rer / "model/experiments/joined_seam/current_epoch.py",
        rer / "model/executable_model/carrier.py",
        law / "reciprocal_seam/SPEC.md",
        law / "reciprocal_seam/coupled/coupled_run.cpp",
        law / "reciprocal_seam/coupled/joint_structure.py",
        law / "reciprocal_seam/coupled/spin_test/native.py",
        law / "reciprocal_seam/coupled/tables.bin.gz",
    ]
    receipts = ["long_13952.json", "markers.json"]
    inputs = {str(p.relative_to(rer)): sha_file(p) for p in rer_files}
    inputs.update({f"docs/LSS/data/reciprocal_seam_v4/{n}": sha_file(WEB / n) for n in receipts})
    commit = subprocess.run(["git", "-C", str(rer), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    history, book = (json.loads((WEB / n).read_bytes()) for n in receipts)
    for d in (history, book):
        need(d["manifest_sha256"] == MANIFEST, "receipt cut")

    # ------------------------------------------------------------------ 1. symmetry group
    H = np.asarray(rcharts.booked_generators())
    slow, fast = exact_frames(oriented_cell_frames)
    lookup = {vkey(u): p for p, u in enumerate(slow)}
    entries = rcharts._entries()
    proper = {m for m, _ in entries}
    need(proper == set(proper_actions(carrier)), "atomic table holds the proper maps")
    autos = sorted(carrier.automorphisms(carrier.CELL_SEAMS))
    need(len(autos) == 120 and len(proper) == 60 and proper <= set(autos), "120 automorphisms, 60 proper")
    sym = symmetry(slow, fast, autos, proper, carrier.CELL_SEAMS, H)
    n2s = sym["n2s"]

    turns, elems, words, index = build_group(slow, fast, n2s, H)
    for p in range(12):
        v = rcharts.vertex(p)
        need(np.allclose(turns[p].matrix(), v, atol=1e-12), f"exact vertex turn {p} equals charts.vertex")
    need(len(elems) == 120, "closure has 120 elements")
    ikey = elems[0].key()
    zel = Elem(ident(3), (-ONE5, Z5, Z5, Z5))
    zkey = zel.key()
    need(zkey in index, "z in the group")
    perms = [port_perm(g.R, slow, lookup) for g in elems]
    need(all(x is not None for x in perms), "every element permutes the ports")
    over = defaultdict(list)
    for k, m in enumerate(perms):
        over[m].append(k)
    need(set(over) == proper and all(len(v) == 2 for v in over.values()), "two elements over each proper map")
    need(all(elems[b].key() == (zel @ elems[a]).key() for a, b in over.values()), "the two differ by z")
    locked_fast = all(
        port_perm(qrot(g.q), fast, {vkey(u): p for p, u in enumerate(fast)}) == perms[k] for k, g in enumerate(elems)
    )
    galois_rel = all(mkey(qrot(g.q)) == mkey(galois_mat(g.R)) for g in elems)
    need(locked_fast and galois_rel, "weak block rotates the fast frame by the Galois image of the colour rotation")
    # Each proper map: the group elements solve the exact intertwiner equations.
    solved = 0
    for r in sym["rows"]:
        perm = r["perm"]
        if not r["proper"]:
            need(r["colour_dim"] == 0 and r["weak_dim"] == 0, "improper maps admit no intertwiner")
            continue
        need(r["colour_dim"] == 1 and r["weak_dim"] == 1, "one real direction per block")
        g = elems[over[perm][0]]
        flat = [e for row in g.R for e in row]
        (bc,), (bw,) = r["colour_basis"], r["weak_basis"]
        kc = next(i for i in range(9) if not bc[i].zero())
        kw = next(i for i in range(4) if not bw[i].zero())
        need(all((bc[i] * flat[kc] - flat[i] * bc[kc]).zero() for i in range(9)), "colour solution is R_g")
        need(all((bw[i] * g.q[kw] - g.q[i] * bw[kw]).zero() for i in range(4)), "weak solution is q_g")
        solved += 1
    identity_row = next(r for r in sym["rows"] if r["perm"] == tuple(range(12)))
    commutant = (identity_row["colour_dim"], identity_row["weak_dim"])
    need(commutant == (1, 1), "commutant: one scalar per block")
    need(all(np.max(abs(H[p] - H[q])) > 0.1 for p in range(12) for q in range(p)), "distinct generators")
    # Numerical cross-check on the full 5x5 problem (complex dimension of all solutions).
    num_dims = Counter()
    for r in sym["rows"]:
        perm = r["perm"]
        eq = np.concatenate([np.kron(np.eye(5), H[p].T) - np.kron(H[perm[p]], np.eye(5)) for p in range(12)])
        sv = np.linalg.svd(eq, compute_uv=False)
        num_dims[(r["proper"], int(np.sum(sv < 1e-9)))] += 1
    need(num_dims == Counter({(True, 2): 60, (False, 0): 60}), "numerical intertwiner dimensions")
    # S1 concerns unitary U. Antiunitary covariance V K: V H_p^* V^dagger = H_pi(p), i.e. V H_p^* = H_pi(p) V; in the
    # row-major vectorisation (I kron (H_p^*)^T) = (I kron H_p^dagger).
    anti_dims, anti_gap = Counter(), []
    for r in sym["rows"]:
        perm = r["perm"]
        eq = np.concatenate([np.kron(np.eye(5), H[p].conj().T) - np.kron(H[perm[p]], np.eye(5)) for p in range(12)])
        sv = np.linalg.svd(eq, compute_uv=False)
        anti_dims[(r["proper"], int(np.sum(sv < 1e-9)))] += 1
        anti_gap.append(float(np.min(sv[sv >= 1e-9])))
    need(anti_dims == Counter({(True, 0): 60, (False, 2): 60}), "antiunitary intertwiner dimensions")
    opp_perm = tuple(sym["opp"])
    zmat = np.diag([1, 1, 1, -1, -1]).astype(complex)
    kramers = np.zeros((5, 5), complex)
    kramers[:3, :3], kramers[3:, 3:] = np.eye(3), PAULI[1]
    kramers_maps = max(float(np.max(abs(kramers @ H[p].conj() @ kramers.conj().T - H[opp_perm[p]]))) for p in range(12))

    def phased(a, b):
        return np.diag([np.exp(1j * a)] * 3 + [np.exp(1j * b)] * 2) @ kramers

    # (M K)^2 = M M^*: the square of the antiunitary for every tested pair of block phases
    kramers_square = max(float(np.max(abs(phased(a, b) @ phased(a, b).conj() - zmat)))
                         for a in (0.0, 0.7, 2.1, -1.9) for b in (0.0, 1.3, -2.4, pi / 2))
    need(kramers_maps < 1e-12 and kramers_square < 1e-12, "(I3 + sigma_y) K realises the antipodal map, square z")
    antipodal_improper = opp_perm in set(autos) and opp_perm not in proper
    need(antipodal_improper, "the antipodal map is an improper cell map")
    # Non-split: every lift in 2I of a half-turn squares to z.
    half_turns = [m for m in proper if m != tuple(range(12)) and tuple(m[m[p]] for p in range(12)) == tuple(range(12))]
    need(len(half_turns) == 15, "fifteen half-turns")
    nonsplit = all((elems[k] @ elems[k]).key() == zkey for m in half_turns for k in over[m])
    need(nonsplit, "every lift of a half-turn squares to z")
    # The step from S4 to non-splitting in G: a section of A5 would lie in [G, G] = [2I, 2I] (block phases are central).
    mats = [g.matrix() for g in elems]

    def nkey(m):
        return tuple(np.round(np.concatenate([m.real.ravel(), m.imag.ravel()]), 9) + 0.0)

    at = {nkey(m): k for k, m in enumerate(mats)}
    need(len(at) == 120, "distinct group elements")
    inverse = [at[nkey(m.conj().T)] for m in mats]
    commutators = {at[nkey(mats[a] @ mats[b] @ mats[inverse[a]] @ mats[inverse[b]])] for a in range(120) for b in range(120)}
    derived, frontier = set(commutators), list(commutators)
    while frontier:
        x = frontier.pop()
        for c in commutators:
            y = at[nkey(mats[x] @ mats[c])]
            if y not in derived:
                derived.add(y)
                frontier.append(y)
    twisted = mats[over[half_turns[0]][0]].copy()
    twisted[3:, 3:] *= 1j
    twisted_lift_squares_to_identity = all(
        np.allclose(twisted @ H[p] @ twisted.conj().T, H[half_turns[0][p]], atol=1e-12) for p in range(12)
    ) and bool(np.allclose(twisted @ twisted, np.eye(5), atol=1e-12))
    colour_flip = np.diag([-1, -1, -1, 1, 1]).astype(complex)
    colour_flip_in_G = all(np.allclose(colour_flip @ H[p] @ colour_flip, H[p], atol=1e-12) for p in range(12))
    need(twisted_lift_squares_to_identity and colour_flip_in_G, "G has involutions other than z")
    need(len(derived) == 120, "the closure is perfect")
    # group data from the exact class function q0 (cos of half the fast angle) and orders
    def order(g):
        x, n = g, 1
        while x.key() != ikey:
            x, n = x @ g, n + 1
        return n

    orders = [order(g) for g in elems]
    classes = defaultdict(list)
    for k, g in enumerate(elems):
        classes[g.q[0].key()].append(k)
    class_sizes = sorted(len(v) for v in classes.values())
    involutions = [k for k in range(120) if orders[k] == 2]
    commuting_charge = sum(1 for g in elems if g.q[1].zero() and g.q[2].zero())
    need(class_sizes == [1, 1, 12, 12, 12, 12, 20, 20, 30] and involutions == [index[zkey]], "binary icosahedral group")

    gram_text = {str(d): [str(Q5(*v[0]))] for d, v in sorted(sym["gram"].items())}
    symmetry_out = dict(
        **tag(LEVEL1, DECLARED_SCOPE, DECLARED),
        field="Q(sqrt5); every equation solved by exact Gaussian elimination",
        block_form="sum_p H_p = diag(4,4,4,-6,-6) is invariant under every port permutation, so U is block diagonal",
        gram_tr_PpPq_by_cell_distance=gram_text,
        gram_note=(
            "tr(P_p P_q) = ((1 + v_p.v_q)/2)^2 is preserved by any covariant pair. Its four values separate same, "
            "adjacent, distance-two and antipodal ports, so a covariant permutation preserves the incidence: only the "
            "120 cell automorphisms can occur, out of all 12! permutations"
        ),
        automorphisms=len(autos),
        intertwiner_kind="unitary U with U H_p U^dagger = H_pi(p); S1 concerns unitary covariance",
        intertwiner_dimensions={
            "proper": dict(maps=sum(r["proper"] for r in sym["rows"]),
                           colour_real_dim=sorted({r["colour_dim"] for r in sym["rows"] if r["proper"]}),
                           weak_real_dim=sorted({r["weak_dim"] for r in sym["rows"] if r["proper"]})),
            "improper": dict(maps=sum(not r["proper"] for r in sym["rows"]),
                             colour_real_dim=sorted({r["colour_dim"] for r in sym["rows"] if not r["proper"]}),
                             weak_real_dim=sorted({r["weak_dim"] for r in sym["rows"] if not r["proper"]})),
        },
        numerical_full_5x5_complex_dimensions={f"{'proper' if a else 'improper'}": b for (a, b) in sorted(num_dims)},
        antiunitary=dict(
            definition="V K with K complex conjugation and V H_p^* V^dagger = H_pi(p) for every p",
            numerical_full_5x5_complex_dimensions={f"{'proper' if a else 'improper'}": b
                                                   for (a, b) in sorted(anti_dims)},
            smallest_nonzero_singular_value=round(min(anti_gap), 6),
            antipodal_map_is_improper=antipodal_improper,
            kramers_operator="(I_3 + sigma_y) K",
            kramers_operator_maps_H_p_to_H_opp_p=kramers_maps < 1e-12,
            square_is_z_for_every_tested_pair_of_block_phases=kramers_square < 1e-12,
            block_phase_pairs_tested=16,
            meaning="Improper maps are realised antiunitarily, with two complex dimensions each; proper maps have "
                    "none. The antiunitary (I_3 + sigma_y) K realises the antipodal map p -> opp(p), and its square is "
                    "z for any block phases: -1 on the weak labels, a declared sign of Kramers type.",
        ),
        proper_maps_solved_by_the_group_elements_over_them=solved,
        commutant=dict(colour_real_dim=commutant[0], weak_real_dim=commutant[1],
                       meaning="block phases exp(i alpha) I_3 + exp(i beta) I_2"),
        port_rotation_alone_is_symmetry=False,
        port_rotation_alone_note="U = I needs H_p = H_pi(p) for every p; the twelve generators are distinct",
        label_rotation_alone="only the block phases; no rotation of colour or weak labels commutes with all twelve H_p",
        locking=dict(
            colour="slow frame: U_c = exp(i alpha) R_slow(pi), R_slow(pi) v_p = v_pi(p)",
            weak="fast frame: U_w = exp(i beta) W(pi), W(pi) (w_p.sigma) W(pi)^dagger = w_pi(p).sigma",
            both_through_one_permutation=True,
            R_fast_equals_galois_of_R_slow_on_all_120=galois_rel,
        ),
        group=(
            "G = {(pi_g, exp(i alpha) R_g + exp(i beta) W_g) : g in 2I, alpha, beta real} = (U(1) x U(1) x 2I)/Z2, "
            "with z = diag(1,1,1,-1,-1) identified with the weak phase -1. G/U(1)^2 is the group of the 60 proper maps (A5)"
        ),
        non_split=dict(
            half_turns=len(half_turns), every_lift_squares_to_z=nonsplit,
            lifts_considered="the two lifts in 2I of each half-turn: S4 holds inside 2I",
            G_lift_with_weak_phase_i_squares_to_identity=twisted_lift_squares_to_identity,
            G_contains_the_involution_minus_I3_plus_I2=colour_flip_in_G,
            commutator_subgroup_order=len(derived),
            involutions_in_2I=len(involutions),
            involutions_in_A5=len(half_turns),
            meaning="no homomorphism from the 60 proper maps into G lifts the port action; the weak block carries only "
                    "the double cover. In G a half-turn lift with weak phase i squares to I, and G has other "
                    "involutions, e.g. -I_3 + I_2, so S4 alone does not exclude a section. The 60 proper maps form "
                    "A5, which is perfect, so a homomorphic section would lie in [G, G]; the block phases are central, "
                    "so [G, G] = [2I, 2I], and the commutator subgroup of the closure has order 120: [G, G] = 2I. 2I has "
                    "one involution and A5 has 15, so no section exists.",
        ),
        two_i=dict(order=len(elems), class_sizes=class_sizes, involutions=len(involutions), centre="I and z",
                   elements_commuting_with_charge=commuting_charge,
                   vertex_turns_match_charts_vertex=True),
    )

    # ------------------------------------------------------------------ 2. J content
    fast_spin = [g.q for g in elems]
    slow_spin = [qgal(g.q) for g in elems]
    need(all(mkey(qrot(s)) == mkey(g.R) for s, g in zip(slow_spin, elems)), "premise (i) spinor covers the colour block")
    sq = [index[(g @ g).key()] for g in elems]
    cu = [index[(g @ g @ g).key()] for g in elems]
    chi_c = [g.R[0][0] + g.R[1][1] + g.R[2][2] for g in elems]
    chi_w = [2 * g.q[0] for g in elems]
    objects = {
        "vacancy": [ONE5] * 120,
        "colour single": chi_c,
        "weak single": chi_w,
        "up-type pair, Lambda^2(colour)": [(chi_c[k] * chi_c[k] - chi_c[sq[k]]) * HALF for k in range(120)],
        "down, weak x Lambda^2(colour)": [chi_w[k] * (chi_c[k] * chi_c[k] - chi_c[sq[k]]) * HALF for k in range(120)],
        "anti-up, weak x colour": [chi_w[k] * chi_c[k] for k in range(120)],
        "three-colour singlet, Lambda^3(colour)": [
            (chi_c[k] * chi_c[k] * chi_c[k] - 3 * chi_c[sq[k]] * chi_c[k] + 2 * chi_c[cu[k]]) / 6 for k in range(120)
        ],
        "W content, Lambda^3(colour) x Sym^2(weak)": [
            (chi_c[k] * chi_c[k] * chi_c[k] - 3 * chi_c[sq[k]] * chi_c[k] + 2 * chi_c[cu[k]]) / 6
            * (chi_w[k] * chi_w[k] + chi_w[sq[k]]) * HALF for k in range(120)
        ],
        "weak pair singlet, Lambda^2(weak)": [(chi_w[k] * chi_w[k] - chi_w[sq[k]]) * HALF for k in range(120)],
        "weak pair triplet, Sym^2(weak)": [(chi_w[k] * chi_w[k] + chi_w[sq[k]]) * HALF for k in range(120)],
    }
    weak_labels = {"vacancy": 0, "colour single": 0, "weak single": 1, "up-type pair, Lambda^2(colour)": 0,
                   "down, weak x Lambda^2(colour)": 1, "anti-up, weak x colour": 1,
                   "three-colour singlet, Lambda^3(colour)": 0, "W content, Lambda^3(colour) x Sym^2(weak)": 2,
                   "weak pair singlet, Lambda^2(weak)": 2, "weak pair triplet, Sym^2(weak)": 2}
    kz = index[zkey]
    premises = {"i_slow_frame_is_space": slow_spin, "ii_fast_frame_is_space": fast_spin}
    tables = {name: irrep_table(spin) for name, spin in premises.items()}
    ortho = {}
    for name, t in tables.items():
        ok = all(inner([r[a] for r in t], [r[b] for r in t]) == (1 if a == b else 0) for a in IRREPS for b in IRREPS)
        need(ok, f"orthonormal characters ({name})")
        ortho[name] = ok
    lows = {name: lowest_j(tables[name], premises[name]) for name in premises}
    jrows = []
    for obj, chars in objects.items():
        dim = chars[index[ikey]]
        zsign = chars[kz] / dim
        need(zsign in (ONE5, -ONE5), "z acts as a sign")
        row = dict(object=obj, dimension=str(dim), z=int(zsign.a), weak_labels=weak_labels[obj],
                   z_equals_minus_one_to_weak_labels=int(zsign.a) == (-1) ** weak_labels[obj])
        for name in premises:
            dec = decompose(tables[name], chars)
            row[name] = dict(irreps=dec, lowest_j={k: jstr(lows[name][k]) for k in dec},
                             half_integer=all(lows[name][k].denominator == 2 for k in dec))
        jrows.append(row)
    need(all(r["z_equals_minus_one_to_weak_labels"] for r in jrows), "z = (-1)^(weak labels)")
    class_table = []
    for key in sorted(classes, key=lambda k: (orders[classes[k][0]], float(Q5(*k)))):
        k = classes[key][0]
        class_table.append(dict(size=len(classes[key]), order=orders[k], weak_q0_fast=str(elems[k].q[0]),
                                chi_colour=str(chi_c[k]), chi_weak=str(chi_w[k]), example_word=list(words[k])))
    j_out = dict(
        **tag(LEVEL1, DECLARED_SCOPE, DECLARED),
        labels="nLab table relative to each premise's spatial spinor: 2 is the restriction of j = 1/2, 4 of j = 3/2, "
               "2' and 3' the Galois conjugates of 2 and 3, 4' = 2 x 2'",
        premises={
            "i_slow_frame_is_space": "the spatial spinor is the Galois conjugate of the weak block; it covers the colour block",
            "ii_fast_frame_is_space": "the weak block is the spatial spinor",
        },
        lowest_j_of_each_irrep={name: {k: jstr(v) for k, v in lows[name].items()} for name in premises},
        orthonormal=ortho,
        classes=class_table,
        multi_home_premise=(
            "A content with members at several homes needs one common rotation of all members, i.e. their frames "
            "identified by the charts. The table gives the internal content under the diagonal action of the locked "
            "group; the orbital part is not included."
        ),
        catalogue_names="up-type pair, down, anti-up and W content are Collider catalogue labels for these label "
                        "contents; none carries an identification at 2a",
        sharp_labels="A sharp label is a basis vector of its block. The locked group mixes the labels of a block, so "
                     "the content of label 1, 2 or 3 is the colour block and of label 4 or 5 the weak block. Only "
                     f"{commuting_charge} of the 120 elements commute with the charge.",
        objects=jrows,
    )

    # ------------------------------------------------------------------ 3. continuous question
    V = [rcharts.vertex(p) for p in range(12)]
    opp = sym["opp"]
    slowf = np.array([[float(x) for x in u] for u in slow])
    slowf /= np.linalg.norm(slowf, axis=1)[:, None]
    fastf = np.array([[float(x) for x in u] for u in fast])
    fastf /= np.linalg.norm(fastf, axis=1)[:, None]
    nw = np.diag([0, 0, 0, 1, 1]).astype(complex)
    phase_path_commutes = max(
        float(np.max(abs(expm(1j * t * nw / 2) @ H[p] - H[p] @ expm(1j * t * nw / 2))))
        for t in np.linspace(0, 2 * pi, 9) for p in range(12)
    )
    need(phase_path_commutes < 1e-12 and np.allclose(expm(1j * pi * nw), zmat, atol=1e-12), "weak phase path")
    ident_rows = []
    for p in range(12):
        vp = turns[p]
        zvp = zel @ vp
        s_short = (PHI * HALF, *(C72 * x for x in slow[p]))  # exp(-i pi/5 v.sigma): cos 36 = phi/2, sin 36/|u| = 1/(2 phi)
        f72 = (PHI * HALF, *(HALF * x for x in fast[p]))  # exp(-i pi/5 w.sigma): sin 36/|u'| = 1/2
        f144 = (C72, *(PHI * HALF * x for x in fast[p]))  # exp(-i 2pi/5 w.sigma)
        s144 = (C72, *(HALF * x for x in slow[p]))  # exp(-i 2pi/5 v.sigma): sin 72/|u| = 1/2
        for qq in (s_short, f72, f144, s144):
            need(sum((x * x for x in qq), Z5) == ONE5, "unit quaternion")
        by_slow = {vkey(qgal(g.q)): k for k, g in enumerate(elems)}
        by_fast = {vkey(g.q): k for k, g in enumerate(elems)}
        k_s72, k_f72, k_f144, k_s144 = by_slow[vkey(s_short)], by_fast[vkey(f72)], by_fast[vkey(f144)], by_slow[vkey(s144)]
        vp3 = vp @ vp @ vp
        row = dict(
            port=p,
            slow_72_short_lift_is_zV=elems[k_s72].key() == zvp.key(),
            fast_72_short_lift_is_zV3=elems[k_f72].key() == (zel @ vp3).key(),
            fast_144_short_lift_is_V=elems[k_f144].key() == vp.key(),
            slow_144_short_lift_is_V2=elems[k_s144].key() == (vp @ vp).key(),
            V_fifth_power=classify(vp @ vp @ vp @ vp @ vp, zkey, ikey, slow, lookup),
            zV_fifth_power=classify(zvp @ zvp @ zvp @ zvp @ zvp, zkey, ikey, slow, lookup),
            zV3_fifth_power=classify((zel @ vp3) @ (zel @ vp3) @ (zel @ vp3) @ (zel @ vp3) @ (zel @ vp3), zkey, ikey, slow, lookup),
        )
        ident_rows.append(row)
    need(all(r["slow_72_short_lift_is_zV"] and r["fast_72_short_lift_is_zV3"] and r["fast_144_short_lift_is_V"]
             for r in ident_rows), "short lifts")
    # one-parameter families about each axis, numerically
    def family(p, c, theta):
        v, w = slowf[p], fastf[p]
        k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        u = np.zeros((5, 5), complex)
        u[:3, :3] = cos(theta) * np.eye(3) + sin(theta) * k + (1 - cos(theta)) * np.outer(v, v)
        u[3:, 3:] = expm(-1j * c * theta * np.einsum("i,ijk->jk", w, PAULI))
        return u

    fam_rows = []
    for c in (1.0, 6.0, -4.0, 3.5, -1.5, 8.5):
        hits72, ends = set(), set()
        for p in range(12):
            a = family(p, c, 2 * pi / 5)
            hits72.add("V_p" if np.allclose(a, V[p], atol=1e-10) else ("zV_p" if np.allclose(a, zmat @ V[p], atol=1e-10) else "other"))
            b = family(p, c, 2 * pi)
            ends.add("I" if np.allclose(b, np.eye(5), atol=1e-10) else ("z" if np.allclose(b, zmat, atol=1e-10) else "other"))
        fam_rows.append(dict(weak_rate_c=c, passes_at_72_through=sorted(hits72), value_at_full_slow_turn=sorted(ends)))
    pair_is_c1 = max(
        float(np.max(abs(expm(1j * t * (H[p] - H[opp[p]])) - family(p, 1.0, t))))
        for p in range(12) for t in np.linspace(0, 4 * pi, 13)
    )
    need(pair_is_c1 < 1e-10, "continuous pair equals the c = 1 family")

    def which(m):
        hits = [k for k, x in enumerate(mats) if np.allclose(m, x, atol=1e-10)]
        return hits[0] if len(hits) == 1 else None

    def blocks(p):
        d = H[p] - H[opp[p]]
        dc, dw = np.zeros_like(d), np.zeros_like(d)
        dc[:3, :3], dw[3:, 3:] = d[:3, :3], d[3:, 3:]
        return dc, dw

    hedgehog = {
        "i_slow_frame_is_space": dict(rates=[(1, -1.5), (1, 3.5)], step=2 * pi / 5,
                                      expect={1: "zV", 2: "V2"}),
        "ii_fast_frame_is_space": dict(rates=[(-2, 0.5), (3, 0.5)], step=2 * pi / 5,
                                       expect={1: "zV3", 2: "V"}),
        "declared_continuous_pair": dict(rates=[(1, 1)], step=2 * pi / 5, expect={1: "V", 2: "V2"}),
        # control added after the audit: a half-integer weak rate with no locked points between 0 and 360 degrees
        "control_half_integer_weak_rate_only": dict(rates=[(1, 0.5)], step=2 * pi / 5, expect={}),
    }
    hedgehog_out = {}
    for name, spec in hedgehog.items():
        rows_h = []
        for a, b in spec["rates"]:
            locked_all, expect_ok, full = True, True, set()
            off_lattice = set()
            in_g = {k: True for k in range(1, 6)}
            for p in range(12):
                dc, dw = blocks(p)
                gen = a * dc + b * dw
                vp = turns[p]
                named = {"V": vp, "zV": zel @ vp, "V2": vp @ vp, "zV3": zel @ vp @ vp @ vp}
                for k in range(1, 6):
                    hit = which(expm(1j * k * spec["step"] * gen))
                    locked_all &= hit is not None
                    in_g[k] &= hit is not None
                    if k in spec["expect"]:
                        expect_ok &= hit == index[named[spec["expect"][k]].key()]
                end = expm(1j * 2 * pi * gen)
                full.add("I" if np.allclose(end, np.eye(5), atol=1e-10) else ("z" if np.allclose(end, zmat, atol=1e-10) else "other"))
                off_lattice.add(which(expm(1j * 0.5 * spec["step"] * gen)) is None)
            # The colour block R(v_p, a t) permutes the ports only at a t in 72-degree steps, so these angles are the
            # only candidates for membership in G between 0 and 360 degrees.
            port_angles = [k * 72 / abs(a) for k in range(1, 5 * abs(a) + 1)]
            in_g_angles = [d for d in port_angles if any(
                which(expm(1j * np.radians(d) * (a * blocks(p)[0] + b * blocks(p)[1]))) is not None for p in range(12))]
            rows_h.append(dict(colour_rate=a, weak_rate=b, locked_at_every_multiple_of_72_degrees=locked_all,
                               multiples_of_72_degrees_in_G=[k for k in range(1, 6) if in_g[k]],
                               port_permuting_angles_tested=len(port_angles),
                               angles_in_G_on_some_axis_degrees=[round(d, 6) for d in in_g_angles],
                               in_G_only_at_multiples_of_72_degrees=all(abs(d / 72 - round(d / 72)) < 1e-9
                                                                        for d in in_g_angles),
                               passes_through_predicted_elements=expect_ok if spec["expect"] else None,
                               full_spatial_turn=sorted(full),
                               full_turn_is_z_to_the_2b=sorted(full) == ["z" if round(2 * b) % 2 else "I"],
                               not_a_symmetry_at_36_degrees=all(off_lattice)))
        hedgehog_out[name] = rows_h
    need(all(r["locked_at_every_multiple_of_72_degrees"] and r["passes_through_predicted_elements"]
             for name, rows_h in hedgehog_out.items() if not name.startswith("control") for r in rows_h),
         "hedgehog families")
    control = hedgehog_out["control_half_integer_weak_rate_only"][0]
    need(control["multiples_of_72_degrees_in_G"] == [5] and control["full_spatial_turn"] == ["z"], "control family")
    need(all(r["full_turn_is_z_to_the_2b"] for rows_h in hedgehog_out.values() for r in rows_h),
         "the weak rate alone fixes the full turn")
    need(all(r["in_G_only_at_multiples_of_72_degrees"] for rows_h in hedgehog_out.values() for r in rows_h),
         "the families meet G only at multiples of 72 degrees")
    pair_at_pi = []
    for p in range(12):
        a = expm(1j * pi * (H[p] - H[opp[p]]))
        conj = [a @ H[q] @ a.conj().T for q in range(12)]
        permuted = all(any(np.allclose(x, H[r], atol=1e-9) for r in range(12)) for x in conj)
        pair_at_pi.append(dict(port=p, weak_block_is_minus_one=bool(np.allclose(a[3:, 3:], -np.eye(2), atol=1e-12)),
                               ports_in_place_or_permuted=permuted))
    continuous_out = dict(
        **tag(LEVEL1, DECLARED_SCOPE, DECLARED),
        identity_component=dict(
            tangent_space="commutant of the twelve H_p", colour_real_dim=commutant[0], weak_real_dim=commutant[1],
            meaning="the only continuous one-parameter families of covariant pairs are the block phases; along a "
                    "continuous path the port permutation cannot change, so every continuous path in G from I to z "
                    "lies in the block phases and moves no port and no label",
        ),
        weak_phase_path=dict(path="exp(i theta N_w/2), N_w = diag(0,0,0,1,1)", value_at_two_pi="z",
                             commutes_with_every_H_p=True, rotates_ports=False, rotates_labels=False),
        short_lifts_by_port=ident_rows,
        short_lifts_summary=dict(
            premise_i="the 72 degree slow turn about v_p (short lift) is zV_p; one full slow turn is (zV_p)^5 = z",
            premise_ii="the 72 degree fast turn about w_p is zV_p^3 and the 144 degree fast turn is V_p; one full "
                       "fast turn is (zV_p^3)^5 = z",
            vertex_turn="V_p is the 144 degree short turn of the fast frame, and in premise (i) the 72 degree slow "
                        "turn composed with z",
        ),
        families=dict(
            definition="F_c(theta) = R(v_p, theta) on colour, exp(-i c theta w_p.sigma) on the weak pair",
            continuous_pair="exp(i theta (H_p - H_opp(p))) equals F_1 for every theta (largest difference "
                            f"{pair_is_c1:.1e})",
            rows=fam_rows,
            continuous_pair_at_theta_pi=dict(
                weak_block_minus_one_on_all_axes=all(r["weak_block_is_minus_one"] for r in pair_at_pi),
                ports_permuted_on_any_axis=any(r["ports_in_place_or_permuted"] for r in pair_at_pi),
            ),
        ),
        hedgehog_families=dict(
            definition="exp(i t (a D_c + b D_w)), D_c = P_p - P_opp(p) = -v_p.S, D_w = -(Q_p - Q_opp(p)) = -w_p.sigma; "
                       "t is the spatial angle of the premise; the declared H_p - H_opp(p) is a = b = 1",
            domain="families about one port axis, as built here; every one of them meets G only at multiples of 72 "
                   "degrees and lies outside G at 36 degrees",
            rows=hedgehog_out,
            full_turn=(
                "With an integer colour rate a and an integer or half-integer weak rate b the full turn is z^(2b): "
                "the weak rate b alone fixes its sign. The "
                "control a = 1, b = 1/2 lies outside G at 72, 144, 216 and 288 degrees and still reads z at 360 "
                "degrees. The hedgehog rates add the locked points at every multiple of 72 degrees."
            ),
        ),
        reconciliation=(
            "Five vertex turns, the continuous pair at theta = 2 pi, are one full turn of the slow (port) frame and "
            "two full turns of the fast frame. In premise (ii) they are two spatial turns and read +1 on a spinor. In "
            "premise (i) each vertex turn is the 72 degree turn composed with z, so the five-turn word carries "
            "z^5 z = I. In both premises one spatial turn is z and reads -1 on the weak pair and +1 on colour. The "
            "continuous pair is the fast-frame rotation by 2 theta on the weak block and the slow-frame rotation by "
            "theta on colour; it meets a symmetry of the ports only at theta in (2 pi/5)Z, and at theta = pi, where "
            "its weak block is -1, the colour block is a half-turn about v_p, which is no symmetry of the ports."
        ),
    )

    # ------------------------------------------------------------------ 4. statistics
    ch = Charts(entries, choose_frame, AmbiguousFrame, elems, index, turns)
    for g, (m, ws) in enumerate(entries):
        for w, e in zip(ws, (ch.word_elem(ws[0]), ch.word_elem(ws[1]))):
            need(port_perm(e.R, slow, lookup) == m, "deposited word covers its map")
    lifts_numeric = {(m, w): u for m, w, u in rcharts.lifts()}
    need(all(np.allclose(ch.word_elem(w).matrix(), lifts_numeric[m, w], atol=1e-11) for m, ws in entries for w in ws),
         "exact deposited lifts equal charts.lifts")
    swap_rows = []
    for label in (1, 4, 5):
        s = Sector([(0, 1)], {0: label, 1: label}, [0])
        t = swap_term(label, label, 0)
        fixed = len(s.words) == 1 and int(s.swaps[0][0]) == 0 and (t.left, t.right, t.flux) == (label, label, 0)
        swap_rows.append(dict(label=label, words=len(s.words), swap_fixes_word=fixed, sign=1 if fixed else None))
    need(all(r["swap_fixes_word"] for r in swap_rows), "registered swap fixes identical labels")
    try:
        Sector([(0, 1), (1, 2), (2, 0)], {0: 4, 1: 0, 2: 0}, [0, 0, 0])
        cycle_rejected = False
    except ValueError:
        cycle_rejected = True
    need(cycle_rejected, "release is defined on trees only")
    # Test (a): the release generator is the SPEC formula, whose only action on labels is the swap.
    release_sectors = [((0, 1), (1, 2))] * 5 + [((0, 1), (1, 2)), ((0, 1), (1, 2)), ((0, 1), (0, 2), (0, 3)),
                                                ((0, 1), (1, 2), (1, 3), (3, 4))]
    release_labels = [{0: lab, 1: 0, 2: 0} for lab in (1, 2, 3, 4, 5)] + [
        {0: 4, 1: 1, 2: 0}, {0: 5, 1: 2, 2: 3}, {0: 1, 1: 4, 2: 5, 3: 0}, {0: 1, 1: 2, 2: 4, 3: 5, 4: 0}]
    release_flux = [(0, 0)] * 5 + [(0, 0), (1, -2), (0, 1, -1), (2, -1, 0, 3)]
    test_a = release_structure(Sector, list(zip(release_sectors, release_labels, release_flux)))
    need(test_a["largest_difference"] < 1e-12, "the release generator is the SPEC formula")
    registered_term_uses_chart = not test_a["largest_difference"] < 1e-12

    arch = Archive(args.run)
    triples = []
    face_rows = []
    maps_seen = Counter()
    for ex in history["examples"]:
        a, h, b = ex["owners"]
        ga, sa, pa, gb, tb, pb = ex["gate"]
        need((ga, gb) == (a, b), "gate")
        ra, rb = arch.row_of(a), arch.row_of(b)
        rowa = arch.read("rows.u8", 48, ra)
        oa, ob = arch.owner(ra), arch.owner(rb)
        need(rowa[22] == 1 and rowa[23] == sa and rowa[25] == pa and rowa[26] == pb, "issuer row")
        need(oa["ports"][sa] == pa and ob["ports"][tb] == pb and oa["neighbors"][sa] == rb and oa["reverse"][sa] == tb,
             "gateway A-B")
        fa, fb = ch.frame(oa["ports"], pa), ch.frame(ob["ports"], pb)
        slot = ch.slot(a, fa, b, fb)
        back = ch.slot(b, fb, a, fa)
        g = ch.transport(fa, fb)
        gback = ch.transport(fb, fa)
        maps_seen[g] += 1
        m = ch.proper[g]
        involution = tuple(m[m[p]] for p in range(12)) == tuple(range(12))
        la, lb = ch.lift_archived(slot), ch.lift_archived(back)
        sa_, sb_ = ch.lift_same_word(g), ch.lift_same_word(gback)
        trip = dict(
            **tag(LEVEL1, SHARED, ARCHIVED, observers=["A", "B"]),
            A=a, H=h, B=b, branch="negative" if ex["booked"][1] == -3 else "neutral",
            A_frame=fa, B_frame=fb,
            chart_archived=int(rowa[24]), chart_recomputed=slot, chart_ok=slot == int(rowa[24]),
            reverse_slot=back, map_index=g, reverse_map_index=gback, map_is_involution=involution,
            archived_slot_is_shortest_word=(la.key() == ch.short[g].key()),
            archived_slot_is_other_deposited_lift=(la.key() == ch.other[g].key()),
            contact_round_trip=dict(
                archived_rule=classify(lb @ la, zkey, ikey, slow, lookup),
                same_word_rule=classify(sb_ @ sa_, zkey, ikey, slow, lookup),
            ),
        )
        triples.append(trip)
        for start_row, start_slot, side in ((ra, sa, "A side"), (rb, tb, "B side")):
            path, walk = walk_face(arch, start_row, start_slot)
            row = dict(**tag(LEVEL1, SHARED, ARCHIVED, rule="declared pointed chart rule on archived incidence"),
                       triple=[a, h, b], start=side, walk=walk)
            if path is not None:
                fh = face_holonomy(path, ch, zkey, ikey, slow, lookup)
                if fh is None:
                    row["walk"] = "ambiguous pointed frame"
                else:
                    row.update(fh)
            face_rows.append(row)
    need(all(t["chart_ok"] for t in triples) and len(triples) == 39, "archived charts recomputed")
    u15 = ch.short[15]
    face_ok = [r for r in face_rows if "holonomy_archived" in r]
    face_summary = dict(
        faces_walked=len(face_rows),
        closed_with_frames=len(face_ok),
        walks=dict(Counter(r["walk"] for r in face_rows)),
        lengths=dict(Counter(r["length"] for r in face_ok)),
        maps_on_face_steps=dict(sorted(Counter(st["map_index"] for r in face_ok for st in r["steps"]).items())),
        port_map_identity=dict(Counter(r["port_map_identity"] for r in face_ok)),
        key_order_alternates_around_face=dict(Counter(r["alternating"] for r in face_ok)),
        holonomy_archived=dict(sorted(Counter(r["holonomy_archived"] for r in face_ok).items())),
        holonomy_same_word=dict(sorted(Counter(r["holonomy_same_word"] for r in face_ok).items())),
        archived_z_by_ascending_steps=dict(sorted(Counter(
            (r["length"], r["ascending_steps"], r["holonomy_archived"]) for r in face_ok).items())),
    )
    face_summary["archived_z_by_ascending_steps"] = {f"{k[0]} steps, {k[1]} ascending: {k[2]}": v
                                                     for k, v in face_summary["archived_z_by_ascending_steps"].items()}
    face_summary["descending_steps"] = dict(sorted(Counter(r["descending_steps"] for r in face_ok).items()))
    face_summary["face_flux_z_to_d_plus_half_length"] = dict(sorted(Counter(
        "not a face of one half-turn map" if r["face_flux"] is None else ("holds" if r["face_flux"]["holds"] else "fails")
        for r in face_ok).items()))
    m15 = ch.proper[15]
    round_trips = Counter()
    for g in range(60):
        order_g = next(n for n in range(1, 6) if all(
            p == x for p, x in enumerate(_power(ch.proper[g], n))))
        rt_same = classify(ch.short[ch.inv[g]] @ ch.short[g], zkey, ikey, slow, lookup)
        # ascending A -> B books slot 2g; the return B -> A is descending and books 2g + 1 for the same map
        rt_arch = classify(ch.lift_archived(2 * g + 1) @ ch.lift_archived(2 * g), zkey, ikey, slow, lookup)
        round_trips[(order_g, rt_arch, rt_same)] += 1
    # M1: the archived descending slot is the inverse of the ascending one, so the contact round trip is I for every
    # map whatever the archive holds; the same holds for either lift under any rule whose reverse step is the inverse.
    inverse_consistent_archived = all(
        (ch.lift_archived(2 * g + 1) @ ch.lift_archived(2 * g)).key() == ikey for g in range(60))
    any_lift_inverse_consistent = all((e.inv() @ e).key() == ikey for g in range(60) for e in (ch.short[g], ch.other[g]))
    same_word_returns_z = sum(1 for g in range(60) if (ch.short[ch.inv[g]] @ ch.short[g]).key() == zkey)
    need(inverse_consistent_archived and any_lift_inverse_consistent, "inverse-consistent rules")
    stats_out = dict(
        **tag(LEVEL1, SHARED, ARCHIVED),
        records_read=dict(
            triples="A's row bytes 22-26 and the incidence of A and B (ports, neighbours, reverse slots, keys); B's "
                    "charge change enters only as the branch label from long_13952.json, and no lift or holonomy uses it",
            faces="the gateway records (ports, neighbours, reverse slots, keys) of the six owners around each face",
            census="two windows of 65,536 rows; the q column is the charge label of each booking, and no lift or "
                   "holonomy uses it",
        ),
        rules=dict(
            archived=dict(
                **tag(LEVEL1, DECLARED_SCOPE, DECLARED),
                rule="ascending: the shortest registered word of map g (slot 2g); descending: its adjoint (slot 2g + 1)",
                inverse_consistent_on_all_60_maps=inverse_consistent_archived,
                note="L(B->A) = L(A->B)^dagger = L(A->B)^-1 on every contact, so the contact round trip is I for every "
                     "map, whatever the archive contains",
            ),
            same_word=dict(
                **tag(LEVEL1, SUPPLIED_SCOPE, SUPPLIED_RULE),
                rule="the shortest registered word of the transport map in both directions",
                maps_whose_backtracking_path_returns_z=same_word_returns_z,
                note="a supplied alternative path: on a contact, two half-turns in the same sense, one full turn. On a "
                     "backtracking path A -> B -> A it returns u^2 = z for a half-turn, so it defines no connection on "
                     "the gateway graph and is no second lift of one connection. Its contact value z and face value "
                     "u^6 = z follow from u^2 = z (S4) alone",
            ),
            round_trip_is_identity_for_either_lift_under_any_inverse_consistent_rule=any_lift_inverse_consistent,
        ),
        registered_exchange=dict(
            **tag(LEVEL1, DECLARED_SCOPE, DECLARED),
            identical_labels=swap_rows,
            face_cycle_rejected_by_sector=cycle_rejected,
            note="The registered swap carries label values unchanged and fixes a word of two identical labels, so "
                 "g(I - S) vanishes on it and S|a,a> = +|a,a>. This follows from the declared swap formula "
                 "S|a,b,E> = |b,a,E + q(b) - q(a)> for every label; only a code defect could fail it. The release is "
                 "defined on trees; a face cycle is outside its domain.",
        ),
        booked_chart=dict(
            **tag(LEVEL1, DECLARED_SCOPE, DECLARED),
            map_index_counts_on_triples=dict(maps_seen),
            map_15=list(m15),
            map_15_is_involution=tuple(m15[m15[p]] for p in range(12)) == tuple(range(12)),
            map_15_kind="half-turn of the cell (order two in both frames)",
            shortest_word=list(min(entries[15][1], key=lambda w: (len(w), w))),
            other_word=list(max(entries[15][1], key=lambda w: (len(w), w))),
            shortest_squared=classify(u15 @ u15, zkey, ikey, slow, lookup),
            adjoint_equals_z_times_shortest=(u15.inv().key() == (zel @ u15).key()),
            adjoint_equals_other_deposited_lift=(u15.inv().key() == ch.other[15].key()),
            weak_q0_of_both_lifts=[str(u15.q[0]), str(ch.other[15].q[0])],
            colour_trace_of_both_lifts=[str(sum((u15.R[i][i] for i in range(3)), Z5)),
                                        str(sum((ch.other[15].R[i][i] for i in range(3)), Z5))],
            round_trip_by_map_order={f"order {k[0]}: archived rule {k[1]}, same-word rule {k[2]}": v
                                     for k, v in sorted(round_trips.items())},
            round_trip_note="archived rule: I on every map because the descending slot holds the adjoint, the inverse; "
                            "same-word rule (supplied): u_{g^-1} u_g",
        ),
        triples=triples,
        faces=face_rows,
        face_summary=face_summary,
    )
    need(face_summary["face_flux_z_to_d_plus_half_length"] == {"holds": 78}, "face flux on the triple faces")

    # window census of booked charts (markers.json windows)
    sys.path.insert(0, str(V4DIR))
    from markers import Window, shot_charge

    # Declared detector table of the coupled runner: raw-arm and corrected-arm plus probabilities by slot.
    probs = np.asarray(table_probabilities(gzip.decompress((law / "reciprocal_seam/coupled/tables.bin.gz").read_bytes())))
    need(probs.shape == (120, 157, 24, 2), "table shape")
    raw_diff = np.abs(probs[30, :, :, 0] - probs[31, :, :, 0])
    corrected_diff = float(np.max(np.abs(probs[30, :, :, 1] - probs[31, :, :, 1])))
    windows = []
    slot_totals, map_totals = Counter(), Counter()
    byte31 = {s: Counter() for s in (30, 31)}
    byte31_sums = {s: dict(booked=0.0, booked_variance=0.0, other=0.0, other_variance=0.0) for s in (30, 31)}
    for saved, start in zip(book["windows"], [0, OWNERS - SIZE], strict=True):
        w = Window(Path(args.run), start)
        got = {f: sha256(mm.tobytes()).hexdigest() for f, mm in w.buffers.items()}
        need(got == saved["input_sha256"], "window bytes")
        r = w.r
        pairs, counts = [], Counter()
        for x in np.flatnonzero((r[:, 2] == 1) & (r[:, 22] == 1) & (w.core == 1)):
            i = int(x)
            s = int(r[i, 23])
            j = int(w.g[i, s])
            if not (0 <= j < SIZE and w.core[j] and r[j, 0] == r[j, 1] == 0):
                continue
            j, t = w.edge(i, s)
            q = shot_charge(int(w.keys[i]))
            pairs.append([start + i, s, start + j, t, q])
            pa_, pb_ = int(w.p[i, s]), int(w.p[j, t])
            fa_, fb_ = ch.frame(w.p[i], pa_), ch.frame(w.p[j], pb_)
            sl = ch.slot(int(w.keys[i]), fa_, int(w.keys[j]), fb_)
            need(sl == int(r[i, 24]), "window chart recomputed")
            counts[(q, ch.transport(fa_, fb_), sl)] += 1
            slot_totals[sl] += 1
            map_totals[ch.transport(fa_, fb_)] += 1
            # Byte 31 (held_choi_raw_plus) is drawn from the declared table at the booked slot (coupled_run.cpp lines
            # 226 and 250-251). Reproduce the draw, and the draw the same uniform would give at the other lift's slot.
            key_i = int(w.keys[i])
            trial, blade = runner_choice(SEED, key_i, 32, 157), runner_choice(SEED, key_i, 33, 24)
            other = sl ^ 1
            p_book = [0.5 if blade >= 22 else float(probs[sl, trial, blade, arm]) for arm in (0, 1)]
            p_other = 0.5 if blade >= 22 else float(probs[other, trial, blade, 0])
            bit = runner_outcome(SEED, key_i, 50, p_book[0])
            tally = byte31[sl]
            tally["bookings"] += 1
            tally["trial_and_blade_reproduced"] += trial == r[i, 29] and blade == r[i, 30]
            tally["byte_31_reproduced"] += bit == r[i, 31]
            tally["byte_32_reproduced"] += runner_outcome(SEED, key_i, 51, p_book[1]) == r[i, 32]
            tally["byte_31_would_differ_at_the_other_slot"] += runner_outcome(SEED, key_i, 50, p_other) != bit
            tally["booked_settings_where_the_two_slots_differ"] += abs(p_other - p_book[0]) > 1e-12
            tally["plus"] += int(r[i, 31])
            sums = byte31_sums[sl]
            sums["booked"] += p_book[0]
            sums["booked_variance"] += p_book[0] * (1 - p_book[0])
            sums["other"] += p_other
            sums["other_variance"] += p_other * (1 - p_other)
        need(sha256(np.array(pairs, "<i4").tobytes()).hexdigest() == saved["bookings"]["rows_slots_charge_sha256"],
             "window booking list")
        windows.append(dict(first_row=start, bookings=len(pairs),
                            charge_map_slot_counts={f"q={k[0]}, map {k[1]}, slot {k[2]}": v for k, v in sorted(counts.items())},
                            faces=window_faces(w, ch, index, elems, perms, kz)))
    run_summary = arch.whole_json("summary.json")
    need(run_summary["seed"] == SEED, "run seed")
    core_slots = {s: c for s, c in enumerate(run_summary["core_signed_chart_counts"]) if c}
    arch_receipt = arch.receipt()
    stats_out["window_census"] = dict(
        **tag(LEVEL1, SHARED, ARCHIVED), windows=windows,
        all_bookings=dict(bookings=sum(slot_totals.values()), maps=dict(sorted(map_totals.items())),
                          slots=dict(sorted(slot_totals.items()))),
        run_summary=dict(
            file="material/summary.json, read whole and checked against the manifest",
            core_signed_chart_counts_nonzero=core_slots,
            every_core_booking_carries_map_15=set(core_slots) <= {30, 31},
        ),
    )
    need(stats_out["window_census"]["all_bookings"]["maps"] == {15: 2048}, "all window bookings carry map 15")
    for f in [face_summary["face_flux_z_to_d_plus_half_length"]] + [w["faces"]["face_flux_z_to_d_plus_half_length"]
                                                                   for w in windows]:
        need(set(f) == {"holds"}, "face flux z^(d+3) on every face")
    byte31_out = {}
    for s in (30, 31):
        tally, sums = byte31[s], byte31_sums[s]
        byte31_out[str(s)] = dict(
            **{k: int(tally[k]) for k in ("bookings", "trial_and_blade_reproduced", "byte_31_reproduced", "byte_32_reproduced",
                                     "byte_31_would_differ_at_the_other_slot",
                                     "booked_settings_where_the_two_slots_differ", "plus")},
            expected_plus_at_the_booked_slot=round(sums["booked"], 6),
            standard_deviation_at_the_booked_slot=round(sums["booked_variance"] ** 0.5, 6),
            expected_plus_at_the_other_slot=round(sums["other"], 6),
            standard_deviation_at_the_other_slot=round(sums["other_variance"] ** 0.5, 6),
        )
    lift_bytes_reproduced = all(byte31[s]["bookings"] == byte31[s][k] for s in (30, 31)
                                for k in ("trial_and_blade_reproduced", "byte_31_reproduced", "byte_32_reproduced"))
    chart_bytes_reproduced = all(t["chart_ok"] for t in triples)  # the window charts are required above

    # Test (b) as executed is a consistency check of the declared rule: byte 24 is written by the slot rule and byte 31
    # is drawn from the declared table at the booked slot. A record could fix the sign only if a lift-dependent byte
    # were produced without the slot rule; the value below is None (undetermined) if any of them is not reproduced.
    record_fixes_sign = False if lift_bytes_reproduced and chart_bytes_reproduced else None
    # Test (c): the two lifts of the booked half-turn.
    u15o = ch.other[15]
    su2_fast = [round(degrees(2 * acos(max(-1.0, min(1.0, float(e.q[0]))))), 6) for e in (u15, u15o)]
    su2_slow = [round(degrees(2 * acos(max(-1.0, min(1.0, float(e.q[0].conj()))))), 6) for e in (u15, u15o)]
    colour_angles = [round(degrees(acos(max(-1.0, min(1.0, (float(sum((e.R[i][i] for i in range(3)), Z5)) - 1) / 2)))), 6)
                     for e in (u15, u15o)]
    angles_differ = u15.q[0] != u15o.q[0] or u15.q[0].conj() != u15o.q[0].conj() or colour_angles[0] != colour_angles[1]
    both_words = {ch.word_elem(wd).key() for wd in entries[15][1]} == {u15.key(), u15o.key()}
    joined = (zel @ u15).key() == u15o.key()
    continuity_selects_lift = angles_differ or not both_words or not joined
    if registered_term_uses_chart or continuity_selects_lift:
        verdict = "fixed by the law"
    elif record_fixes_sign is None:
        verdict = "undetermined: a lift-dependent record is not reproduced by the declared rule"
    else:
        verdict = "declared"
    need(verdict == "declared", "lift status")
    lift_status = dict(
        question="whether the law fixes which lift of the booked chart transports the label",
        registered_term_uses_chart=registered_term_uses_chart,
        record_fixes_sign=record_fixes_sign,
        continuity_selects_lift=continuity_selects_lift,
        test_a=dict(
            test="the release generator equals the SPEC formula H_M = sum E^2/108 + g sum_{e in M} (I - S_e), with "
                 "S_e|a,b,E> = |b,a,E + q(b) - q(a)> built from the words and fluxes of each tree sector (single edges "
                 "and the priority layers); the only action of the formula on labels is the swap, which carries label "
                 "values unchanged",
            **test_a,
            face_chart="the declared face chart of the inherited source-free curl step (the RER note "
                       "reciprocal_seam/SPEC.md, line 35 and construction c2; electric.py, ElectricField.step, lines "
                       "128-136) acts on link and face field values, not on labels",
            result="no registered release term uses a chart",
        ),
        test_b=dict(
            kind="consistency check of the declared rule; it can fail only through a code defect",
            chart_byte=dict(byte=24, name="signed_chart_index",
                            written_by="the slot rule, coupled_run.cpp line 223",
                            reproduced_by_the_slot_rule=dict(triples=sum(t["chart_ok"] for t in triples),
                                                             window_bookings=sum(slot_totals.values()))),
            record_that_carries_the_lift=dict(
                byte=31, name="held_choi_raw_plus",
                drawn_from="table.prob(chart, trial, blade, arm) at the booked slot, coupled_run.cpp lines 250-251, "
                           "with trial and blade drawn at line 226; blades 22 and 23 read plus with probability 1/2",
                table="reciprocal_seam/coupled/tables.bin.gz",
                raw_arm_slot_30_against_31=dict(largest_difference=round(float(raw_diff.max()), 6),
                                                settings_differing=int(np.sum(raw_diff > 1e-6)),
                                                settings=int(raw_diff.size)),
                corrected_arm_slot_30_against_31_largest_difference_below_1e_15=corrected_diff < 1e-15,
                window_bookings_by_slot=byte31_out,
            ),
            record_fixes_sign_test="true only if a lift-dependent byte (24 or 31) is produced without the slot rule; "
                                   "every one is reproduced from the slot rule, the declared table and the runner's "
                                   "declared draw at the booked slot",
            reason="Byte 31 records the lift that the declared rule applied: where the slots differ, the same draw "
                   "would read the other bit at the other slot. Its bits are drawn from the declared table at the "
                   "declared slot, so it cannot select the sign. The plus frequencies of the 2,048 bookings do not "
                   "resolve the two slots (window_bookings_by_slot).",
        ),
        test_c=dict(
            test="the two lifts of the booked map: a shortest-rotation rule selects one only if their rotation angles "
                 "differ in a frame; both are words of vertex turns, each the endpoint of a continuous path of declared "
                 "generators from I; and inside G the weak phase path joins them",
            booked_map=15,
            su2_angle_degrees_fast_frame=su2_fast,
            su2_angle_degrees_slow_frame_premise_i=su2_slow,
            colour_rotation_angle_degrees=colour_angles,
            both_lifts_are_words_of_vertex_turns=both_words,
            joined_inside_G_by_the_weak_phase_path=joined,
            result="continuity selects neither lift",
        ),
        face_flux=dict(
            formula="Under the slot rule (one lift on every ascending key step, its inverse on every descending "
                    "step) a face of n steps of one half-turn map has holonomy z^(d + n/2), with d the number of "
                    "descending key steps: z^(d+3) on a hexagon. It combines the slot rule with the archived key order. "
                    "An inverse-consistent rule that chooses the lift contact by contact gives z^(d + n/2 + f), with f "
                    "the number of flipped contacts on the face.",
            descending_steps_on_the_triple_faces=face_summary["descending_steps"],
            triple_faces=face_summary["face_flux_z_to_d_plus_half_length"],
            window_faces=[w["faces"]["face_flux_z_to_d_plus_half_length"] for w in windows],
            result="the archived face holonomy is z^(d+3) on every face, and d = 3 on every face makes it I",
        ),
        contact="Under any rule with L(B->A) = L(A->B)^-1 the contact round trip is I identically, for every map and "
                "either lift; the +1 is a property of the convention and reads nothing from the archive.",
        x3_can_fail_through=["(a)", "(c)"],
        verdict=verdict,
        verdict_rests_on=[
            "the face flux z^(d+3), which combines the slot rule with the archived key order",
            "test (a): no registered release term uses a chart",
            "test (c): continuity selects neither lift of the booked half-turn",
        ],
    )
    stats_out["lift_status"] = lift_status
    stats_out["exchange_phase"] = dict(
        **tag(LEVEL1, DECLARED_SCOPE, DECLARED),
        contact=dict(
            archived_rule=dict(weak=+1, colour=+1, holonomy="I",
                               note="I identically under any rule with L(B->A) = L(A->B)^-1; a property of the "
                                    "convention"),
            same_word_rule=dict(**tag(LEVEL1, SUPPLIED_SCOPE, SUPPLIED_RULE), weak=-1, colour=+1, holonomy="z",
                                note="supplied alternative path, two half-turns in the same sense; z follows from "
                                     "u^2 = z alone"),
            registered_swap_sign=+1,
        ),
        face="the phase on identical composites is the face holonomy on the label when it is central: z^(d+3) under "
             "the archived rule, I on every archived face since d = 3; z under the same-word rule",
        archived_pairing="the archived pairing of the locked full turn z with exchange sign +1 holds on the contact by "
                         "construction and on the faces through d = 3",
        verdict="a declaration of the lift rule, not an outcome of the law",
    )

    # ------------------------------------------------------------------ 5. interferometer
    labels = {"weak upper 4": 4, "weak lower 5": 5, "colour 1": 1, "colour 2": 2, "colour 3": 3}
    registered = {}
    for name, lab in labels.items():
        rr = ramsey_registered(Sector, lab)
        registered[name] = dict(**rr, charge_thirds=CHARGE_THIRDS[lab])
    blank = Sector([(0, 1), (1, 2)], {0: 0, 1: 0, 2: 0}, [0, 0])
    registered["vacancy blank"] = dict(P_B=0.0, P_A=0.0, P_C=0.0, words=len(blank.words), labels_in_any_word=[],
                                       charge_thirds=0)
    need(all(r["labels_in_any_word"] in ([], [labels[n]]) for n, r in registered.items() if n != "vacancy blank"),
         "the release carries one label value unchanged")
    colours_equal = max(abs(registered[f"colour {c}"]["P_B"] - registered["colour 1"]["P_B"]) for c in (2, 3))
    need(colours_equal == 0.0, "equal charge, equal reading")
    # M3: the readings depend on the label only through its charge, and on this code charge and J are confounded.
    readings_by_charge = defaultdict(set)
    for name, lab in labels.items():
        rr = registered[name]
        readings_by_charge[CHARGE_THIRDS[lab]].add((rr["P_A"], rr["P_B"], rr["P_C"]))
    only_through_charge = all(len(v) == 1 for v in readings_by_charge.values())
    z_of = {r["object"]: r["z"] for r in jrows}
    z_by_charge = defaultdict(set)
    for name, lab in labels.items():
        z_by_charge[CHARGE_THIRDS[lab]].add(z_of["colour single" if lab <= 3 else "weak single"])
    one_class_per_charge = all(len(v) == 1 for v in z_by_charge.values())
    need(only_through_charge and one_class_per_charge, "charge-only readings; one J class per charge")
    # m8: copies B needs to record at least one miss with probability 0.95 when the single is a colour.
    colour_miss = 1 - registered["colour 1"]["P_B"]
    copies_needed = ceil(log(0.05) / log1p(-colour_miss))
    schedule = [(0, 1), (1, 2), (1, 2), (1, 2), (1, 2), (0, 1)]
    law_layers = Sector([(0, 1), (1, 2)], {0: 4, 1: 0, 2: 0}, [0, 0]).layers
    locked = {}
    for name, lab in labels.items():
        u = one_count_step(Sector, lab)
        chi_z = -1 if lab in (4, 5) else 1
        locked[name] = dict(W_identity=ramsey_locked(u, 1), W_z=ramsey_locked(u, chi_z), z_eigenvalue=chi_z,
                            two_count_arrival=abs((u @ u)[1, 0]) ** 2)
    locked["vacancy blank"] = dict(W_identity=0.0, W_z=0.0, z_eigenvalue=1, two_count_arrival=0.0)
    splitter = np.array([[1 - 1j, 1 + 1j], [1 + 1j, 1 - 1j]]) / 2
    ideal_half = ramsey_locked(splitter, -1)
    ideal_whole = ramsey_locked(splitter, 1)
    interf_out = dict(
        **tag(LEVEL2A, ONE, FOLLOW_UP, observer="B", apparatus="none supplied; the schedule is supplied"),
        registered_only=dict(
            design="path A-B-C, fields 0, release counts AB, BC, BC, BC, BC, AB with the registered generator; B reads "
                   "whether it holds a single",
            theorem="on a tree sector with one single among vacancies the release generator depends on the label only "
                    "through its charge, because every word is a placement of the same label value and the swap carries "
                    "it unchanged; every occupancy reading is therefore one function for all labels of equal charge",
            readings=registered,
            colours_identical=colours_equal == 0.0,
            reading_depends_on_label_only_through_charge=only_through_charge,
            z_of_the_singles_by_charge_thirds={q: sorted(v) for q, v in sorted(z_by_charge.items())},
            each_charge_value_occurs_in_one_J_class=one_class_per_charge,
            statement="Every registered-only reading is a function of the charge alone; on this code each charge value "
                      "occurs in one J class, so these readings cannot show any dependence on J beyond charge. The "
                      "statement concerns the five singles; the vacancy blank holds no single and reads 0 as a control.",
            chart_round_trip_holonomy_archived_rule="I",
            clock=dict(
                record="B's own count record",
                every_count_involves_B=all(1 in contact for contact in schedule),
                note="all six counts are on the contacts A-B and B-C, so B's own count record serves as the clock",
            ),
            schedule=dict(
                supplied=["A-B", "B-C", "B-C", "B-C", "B-C", "A-B"],
                law_priority_layers=[["A-B" if k == 0 else "B-C" for k in layer] for layer in law_layers],
                note="the supplied schedule differs from the law's priority layering (dynamics._layers), which "
                     "alternates A-B and B-C on this path; the charge-only statement holds for every schedule because "
                     "it is a property of the generator",
            ),
            copies=dict(
                purpose="record at least one miss with probability 0.95 when the single is a colour (reading "
                        "P(B) < 1) rather than a neutral single (reading 1)",
                miss_probability_per_copy_colour=colour_miss,
                copies_needed=copies_needed,
            ),
        ),
        locked_variant=dict(
            **tag(LEVEL2A, ONE, FOLLOW_UP_SUPPLIED, observer="B",
                  apparatus="booked chart transports on the B arm with a supplied charge reference"),
            design="count 1 on A-B, then the B arm makes a booked round trip B -> C -> B that applies W = L(C->B) L(B->C), "
                   "W in {I, z}, then count 2 on A-B; B reads its occupancy. P(B) = |U_BA U_AA + chi U_BB U_BA|^2",
            W_identity="the archived rule; reading it needs a supplied charge reference",
            W_z=dict(**tag(LEVEL2A, ONE, FOLLOW_UP_SUPPLIED), rule=SUPPLIED_RULE,
                     note="the same-word rule, which neither the archive nor the declared code uses"),
            readings=locked,
            ideal_controls=dict(**tag(LEVEL1, SUPPLIED_SCOPE, SUPPLIED),
                                splitter="(I + S)/2 - i (I - S)/2, supplied in closed form",
                                spin_half_rotated_with_frame_W_minus_one=ideal_half,
                                integer_spin_W_plus_one=ideal_whole),
        ),
        controls=dict(
            blank_reads_zero=True,
            colours_equal=colours_equal == 0.0,
            weak_upper_W_identity_reads_one=abs(locked["weak upper 4"]["W_identity"] - 1) < 1e-12,
            ideal_spin_half_reads_zero=ideal_half < 1e-24,
            ideal_integer_spin_reads_one=abs(ideal_whole - 1) < 1e-12,
            weak_upper_equals_ideal=abs(locked["weak upper 4"]["W_z"] - ideal_half) < 1e-12
            and abs(locked["weak upper 4"]["W_identity"] - ideal_whole) < 1e-12,
        ),
        no_registered_label_rotation=(
            "No registered release operation rotates the internal label. The swap moves label values without rotating "
            "them, so the isospin of a transported single stays on the declared charge basis of each home while the "
            "ports are relabelled by the chart. The doublet is then internal isospin, and a spin needs the locked "
            "combination: a port map together with a label rotation, which only the booked chart words apply, with a "
            "declared lift and, for all but 4 of the 120 lifts, a supplied charge reference."
        ),
    )

    out = dict(
        schema="spin-isospin-v1",
        law="reciprocal_seam_v4",
        cut="level202-r13952",
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=SEED,
        shot=0,
        manifest_sha256=MANIFEST,
        rer_commit=commit,
        method_section_sha256=method_sha256(HERE / "NOTE.md"),
        method_section=dict(
            definition="SHA-256 of the bytes of NOTE.md from the line '## Method' up to, not including, the next line "
                       "that starts with '## '",
            order="The folder is untracked in git, so the order of the original Method relative to the readings cannot "
                  "be verified from history. This hash fixes the Method as amended after the audit of 14 December 2026.",
        ),
        inputs=inputs,
        archive_reads=arch_receipt,
        levels=LEVELS,
        citations=dict(checked="Crossref API record of each DOI, 14 December 2026: title, authors, journal, volume, "
                               "issue, pages, year", references=CITATIONS),
        symmetry=symmetry_out,
        j_content=j_out,
        continuous=continuous_out,
        statistics=stats_out,
        interferometer=interf_out,
    )
    text = json.dumps(rnd(out), indent=1, ensure_ascii=False) + "\n"
    args.out.write_text(text)
    print(json.dumps(dict(
        automorphisms=len(autos), proper_solved=solved, commutant=commutant, nonsplit=nonsplit,
        antiunitary=dict(sorted((f"{'proper' if a else 'improper'}", b) for a, b in anti_dims)),
        commutator_subgroup=len(derived),
        triples=len(triples), chart_ok=all(t["chart_ok"] for t in triples),
        contact=Counter((t["contact_round_trip"]["archived_rule"], t["contact_round_trip"]["same_word_rule"]) for t in triples).most_common(),
        faces=face_summary["walks"], hol_archived=face_summary["holonomy_archived"],
        hol_same=face_summary["holonomy_same_word"],
        byte_31=byte31_out, verdict=verdict, copies=copies_needed,
    ), default=str, indent=1))


if __name__ == "__main__":
    main()
