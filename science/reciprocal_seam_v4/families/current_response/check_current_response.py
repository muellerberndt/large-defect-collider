"""Independent check of current_response.json by other constructions.

- The cell frames are read from the declared generators by trace formulas and recognised as exact
  vectors over Q(sqrt5). The vertex turns and the whole group are rebuilt in exact arithmetic: the
  colour block as a 3x3 matrix over Q(sqrt5), the weak block as a unit quaternion over Q(sqrt5).
- The 2I classes come from quaternion real parts and element orders. Characters use the nLab table,
  which is compared entry by entry with the literature script. Spin j uses Chebyshev polynomials.
- The twelve-port patterns are split by isotypic projectors of the 60 cell rotations, not a harmonic fit.
- Currents, outcomes, turn readings and the marked-charge control use closed forms. The arrival
  probability uses the two-level formula (g sin(n w)/w)^2.
- Frames and charts of the archived cases come from the deposited chart table (tables.bin.gz), not
  from the pointed-chart rule. Archive bytes are read again with os.pread.
- The exchange rival is a separate three-state exponential. Both exchange rules are compared exactly with
  second-quantized models built by sign counting on occupation strings (Jordan-Wigner fermions and hard-core
  bosons, with and without a contact term).
- The colourless control is recomputed from exact determinants of the 60 colour blocks.
- The literature script is required. The check stops when it is absent, unless --no-literature is given.

Every reading checked here is a substrate reading.

Run from the Collider root:
    PYTHONPATH="$RER" python3 -B science/reciprocal_seam_v4/families/current_response/check_current_response.py \
        --rer "$RER" --run "$SOURCE" --result science/reciprocal_seam_v4/families/current_response/current_response.json
"""

import argparse
import ast
import bisect
from collections import Counter
import gzip
from fractions import Fraction as F
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import sys

import numpy as np
from scipy.linalg import expm

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
WEB = ROOT / "docs/LSS/data/reciprocal_seam_v4"
LITERATURE = ROOT.parent / "literature/scripts/subduction.py"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
OWNERS = 296040529
SIZE = 65536
G = math.pi / 4
TOL = 1e-9
PAULI = np.array([[[0, 1], [1, 0]], [[0, -1j], [1j, 0]], [[1, 0], [0, -1]]], complex)
CHECKS = []


def need(ok, what):
    if not ok:
        raise SystemExit(f"check failed: {what}")
    CHECKS.append(what)


def close(a, b, what, tol=TOL):
    a = np.asarray(a, complex)
    b = np.asarray(b, complex)
    need(a.shape == b.shape and (a.size == 0 or float(np.max(abs(a - b))) < tol), what)


def cx(v):
    """JSON [re, im] or a real number -> complex."""
    return complex(v[0], v[1]) if isinstance(v, list) else complex(v)


def sha_file(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


# ----------------------------------------------------------------------------- exact Q(sqrt5)


class Q5:
    """a + b sqrt5 with rational a and b."""

    __slots__ = ("a", "b")

    def __init__(self, a, b=F(0)):
        self.a, self.b = a, b

    def __add__(self, o):
        o = q5(o)
        return Q5(self.a + o.a, self.b + o.b)

    __radd__ = __add__

    def __sub__(self, o):
        o = q5(o)
        return Q5(self.a - o.a, self.b - o.b)

    def __rsub__(self, o):
        return q5(o) - self

    def __neg__(self):
        return Q5(-self.a, -self.b)

    def __mul__(self, o):
        o = q5(o)
        return Q5(self.a * o.a + 5 * self.b * o.b, self.a * o.b + self.b * o.a)

    __rmul__ = __mul__

    def __truediv__(self, o):
        o = q5(o)
        n = o.a * o.a - 5 * o.b * o.b
        return self * Q5(o.a / n, -o.b / n)

    def galois(self):
        return Q5(self.a, -self.b)

    def __eq__(self, o):
        o = q5(o)
        return self.a == o.a and self.b == o.b

    def __hash__(self):
        return hash((self.a, self.b))

    def __float__(self):
        return float(self.a) + float(self.b) * math.sqrt(5)

    def is_integer(self):
        return self.b == 0 and self.a.denominator == 1


def q5(x):
    return x if isinstance(x, Q5) else Q5(F(x), F(0))


ZERO, ONE = q5(0), q5(1)
ROOT5 = Q5(F(0), F(1))
PHI = Q5(F(1, 2), F(1, 2))
HALF = q5(F(1, 2))
COS72 = (ROOT5 - 1) / 4  # cos(2 pi/5)
KAPPA = (3 - ROOT5) / 4  # (1 - cos72)/|u|^2 for |u|^2 = (5 + sqrt5)/2


def m3(a, b):
    return tuple(sum((a[3 * i + k] * b[3 * k + j] for k in range(3)), ZERO) for i in range(3) for j in range(3))


def m3v(a, v):
    return tuple(sum((a[3 * i + k] * v[k] for k in range(3)), ZERO) for i in range(3))


def m3t(a):
    return tuple(a[3 * j + i] for i in range(3) for j in range(3))


I3 = (ONE, ZERO, ZERO, ZERO, ONE, ZERO, ZERO, ZERO, ONE)


def qmul(q, p):
    q0, q1, q2, q3 = q
    p0, p1, p2, p3 = p
    return (
        q0 * p0 - q1 * p1 - q2 * p2 - q3 * p3,
        q0 * p1 + p0 * q1 + q2 * p3 - q3 * p2,
        q0 * p2 + p0 * q2 + q3 * p1 - q1 * p3,
        q0 * p3 + p0 * q3 + q1 * p2 - q2 * p1,
    )


def qinv(q):
    return (q[0], -q[1], -q[2], -q[3])


Q1 = (ONE, ZERO, ZERO, ZERO)
QM1 = (-ONE, ZERO, ZERO, ZERO)


def qrot(q):
    """SO(3) image of U = q0 - i q.sigma: (q0^2 - |q|^2) I + 2 q q^T + 2 q0 [q]x."""
    q0, x, y, z = q
    s = q0 * q0 - x * x - y * y - z * z
    v = (x, y, z)
    cross = (ZERO, -z, y, z, ZERO, -x, -y, x, ZERO)
    return tuple((s if i == j else ZERO) + 2 * v[i] * v[j] + 2 * q0 * cross[3 * i + j] for i in range(3) for j in range(3))


def qmatrix(q):
    q0, x, y, z = (complex(float(c)) for c in q)
    return np.array([[q0 - 1j * z, -1j * x - y], [-1j * x + y, q0 + 1j * z]])


def recognise(x):
    """Small a + b phi equal to x within 1e-9."""
    best = min(((a, b) for a in range(-3, 4) for b in range(-3, 4)), key=lambda ab: abs(ab[0] + ab[1] * (1 + 5**0.5) / 2 - x))
    need(abs(best[0] + best[1] * (1 + 5**0.5) / 2 - x) < 1e-9, f"exact component for {x}")
    return q5(best[0]) + best[1] * PHI


# ----------------------------------------------------------------------------- 2I table (nLab)

COLUMNS = ["1", "-1", "3", "4", "5A", "5B", "6", "10A", "10B"]
COLUMN_SIZES = [1, 1, 20, 30, 12, 12, 20, 12, 12]
REAL_PART = [ONE, -ONE, -HALF, ZERO, (PHI - 1) / 2, -PHI / 2, HALF, PHI / 2, (1 - PHI) / 2]
NLAB = {
    "1": [1, 1, 1, 1, 1, 1, 1, 1, 1],
    "2": [2, -2, -1, 0, PHI - 1, -PHI, 1, PHI, 1 - PHI],
    "2'": [2, -2, -1, 0, -PHI, PHI - 1, 1, 1 - PHI, PHI],
    "3": [3, 3, 0, -1, 1 - PHI, PHI, 0, PHI, 1 - PHI],
    "3'": [3, 3, 0, -1, PHI, 1 - PHI, 0, 1 - PHI, PHI],
    "4'": [4, 4, 1, 0, -1, -1, 1, -1, -1],
    "4": [4, -4, 1, 0, -1, -1, -1, 1, 1],
    "5": [5, 5, -1, 1, 0, 0, -1, 0, 0],
    "6": [6, -6, 0, 0, 1, 1, 0, -1, -1],
}
NLAB = {k: [q5(x) for x in v] for k, v in NLAB.items()}


def chebyshev(n, x):
    """U_n(x) = chi_{n/2} at real part x = cos(theta)."""
    a, b = ONE, 2 * x
    if n == 0:
        return a
    for _ in range(n - 1):
        a, b = b, 2 * x * b - a
    return b


def literature_table(path):
    tree = ast.parse(path.read_text())
    node = next(
        n.value for n in ast.walk(tree) if isinstance(n, ast.Assign) and isinstance(n.value, ast.Dict) and getattr(n.targets[0], "id", "") == "T"
    )

    def ev(e):
        if isinstance(e, ast.Constant):
            return q5(e.value)
        if isinstance(e, ast.Name) and e.id == "phi":
            return PHI
        if isinstance(e, ast.UnaryOp) and isinstance(e.op, ast.USub):
            return -ev(e.operand)
        if isinstance(e, ast.BinOp) and isinstance(e.op, (ast.Add, ast.Sub)):
            return ev(e.left) + ev(e.right) if isinstance(e.op, ast.Add) else ev(e.left) - ev(e.right)
        raise SystemExit("unexpected literature table entry")

    return {k.value: [ev(x) for x in v.elts] for k, v in zip(node.keys, node.values)}


# ----------------------------------------------------------------------------- archive


class Pread:
    def __init__(self, path, width):
        self.fd = os.open(path, os.O_RDONLY)
        self.width = width

    def __call__(self, i):
        b = os.pread(self.fd, self.width, self.width * i)
        need(len(b) == self.width, "full read")
        return b


class KeyView:
    """Sequence view of keys.u64 for bisect between two row bounds."""

    def __init__(self, read):
        self.read = read

    def __len__(self):
        return OWNERS

    def __getitem__(self, i):
        return int.from_bytes(self.read(i), "little")


def tables(rer):
    path = rer / "model/candidate_laws/reciprocal_seam/coupled/tables.bin.gz"
    raw = gzip.decompress(path.read_bytes())
    need(raw[:8] == b"RSCPv2\0\0", "chart table magic")
    o = 8
    out = {}
    for name, n in (("frame", 20736), ("product", 3600), ("inverse", 60), ("length", 120), ("permutation", 1440)):
        out[name] = np.frombuffer(raw[o : o + n], "u1")
        o += n
    contract = json.loads((rer / "model/candidate_laws/reciprocal_seam/coupled/table-contract.json").read_text())
    need(sha256(raw).hexdigest() == contract["tables_sha256"], "chart table matches its contract")
    return out, sha_file(path)


def frame_for(t, mouths, slot):
    m = sorted(int(x) for x in mouths)
    return int(t["frame"][((m[0] * 12 + m[1]) * 12 + m[2]) * 12 + int(mouths[slot])])


def chart_for(t, ka, fa, kb, fb):
    if ka < kb:
        return 2 * int(t["product"][60 * int(t["inverse"][fb]) + fa])
    return 2 * int(t["product"][60 * int(t["inverse"][fa]) + fb]) + 1


# ----------------------------------------------------------------------------- main


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rer", type=Path, required=True)
    ap.add_argument("--run", type=Path, required=True)
    ap.add_argument("--result", type=Path, required=True)
    ap.add_argument("--literature", type=Path, default=LITERATURE)
    ap.add_argument("--no-literature", action="store_true", help="skip the comparison with the literature script")
    args = ap.parse_args()
    rer = args.rer.resolve()
    sys.path.insert(0, str(rer))
    from model.candidate_laws.reciprocal_seam_v4 import charts

    res = json.loads(args.result.read_text())
    need(res["manifest_sha256"] == MANIFEST, "result cut")
    for rel in ("model/candidate_laws/reciprocal_seam_v4/charts.py",):
        need(sha_file(rer / rel) == res["inputs"][rel], f"same {rel}")
    for name in ("markers.json", "encounter.json"):
        need(sha_file(WEB / name) == res["inputs"][f"docs/LSS/data/reciprocal_seam_v4/{name}"], f"same {name}")

    # --- levels
    def levels(x):
        if isinstance(x, dict):
            if "level" in x:
                yield x["level"]
            for v in x.values():
                yield from levels(v)
        elif isinstance(x, list):
            for v in x:
                yield from levels(v)

    need(set(levels(res)) == {"substrate"} and res["levels"]["tested"] == ["substrate"], "every reading is labelled substrate")

    def labelled(x):
        if isinstance(x, dict):
            if "level" in x:
                yield x
            for v in x.values():
                yield from labelled(v)
        elif isinstance(x, list):
            for v in x:
                yield from labelled(v)

    scopes = {"one observer", "several observers", "shared record", "declared code", "supplied"}
    statuses = {"archived history", "prepared follow-up", "declared code", "supplied"}
    need(set(res["levels"]["scope_definitions"]) == scopes and set(res["levels"]["status_definitions"]) == statuses, "scope and status vocabularies")
    need(all(d.get("scope") in scopes and d.get("status") in statuses for d in labelled(res)), "every reading has a scope and a status")
    for g in res["candidates"].values():
        need(all((r["level"], r["scope"], r["status"]) == ("substrate", "one observer", "prepared follow-up") for r in g["readings"]), "readings at B: one observer, prepared follow-up")
    need(all((t["scope"], t["status"], t["observers"]) == ("shared record", "archived history", ["A", "B"]) for t in res["cases"]["triples"]), "archived bookings: shared record of A and B")
    declared = [res[k] for k in ("cell", "group", "characters", "subduction")] + list(res["cases"]["charts_used"].values())
    need(all((d["scope"], d["status"]) == ("declared code", "declared code") and "observer" not in d and "observers" not in d for d in declared), "declared code is no observer's record (m2)")
    supplied = list(res["controls"].values()) + [res["cases"]["frame_invariance"]]
    need(all((d["scope"], d["status"]) == ("supplied", "supplied") for d in supplied), "controls and the frame-invariance check are supplied (m2)")
    shared = res["levels"]["scope_definitions"]["shared record"]
    need("A and B only" in shared and "not observer 0" in shared, "shared record means A and B only (m4)")
    need("not the arrival of label 4" in res["levels"]["observers"], "neutral bookings: the shared record establishes the booking (m3)")

    # --- frames from the declared generators, by trace formulas, recognised as exact vectors
    H = np.asarray(charts.booked_generators())
    need(H.shape == (12, 5, 5), "twelve declared generators")
    Pc, Qw = H[:, :3, :3], -H[:, 3:, 3:]
    need(np.allclose(H[:, :3, 3:], 0) and np.allclose(H[:, 3:, :3], 0), "block-diagonal generators")
    vhat = np.array([[-2 * P.imag[2, 1], -2 * P.imag[0, 2], -2 * P.imag[1, 0]] for P in Pc])
    what = np.array([[np.trace(Q @ s).real for s in PAULI] for Q in Qw])
    need(np.allclose(np.linalg.norm(vhat, axis=1), 1) and np.allclose(np.linalg.norm(what, axis=1), 1), "unit frames")
    slow_norm = math.sqrt((5 + math.sqrt(5)) / 2)
    fast_norm = math.sqrt((5 - math.sqrt(5)) / 2)
    u = [tuple(recognise(x * slow_norm) for x in v) for v in vhat]
    uf = [tuple(recognise(x * fast_norm) for x in w) for w in what]
    for p in range(12):
        need(sum((c * c for c in u[p]), ZERO) == (5 + ROOT5) / 2, "slow length exact")
        need(uf[p] == tuple(c.galois() for c in u[p]), "fast frame is the Galois conjugate of the slow frame")
        v, w = vhat[p], what[p]
        cross = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        close(Pc[p], (np.eye(3) - np.outer(v, v) - 1j * cross) / 2, "helicity projector rebuilt")
        close(Qw[p], (np.eye(2) + np.einsum("i,ijk->jk", w, PAULI)) / 2, "weak projector rebuilt")
    port_of = {vec: p for p, vec in enumerate(u)}
    opp = [port_of[tuple(-c for c in u[p])] for p in range(12)]
    dots = [sum((u[a][k] * u[b][k] for k in range(3)), ZERO) for a in range(12) for b in range(12) if a != b and b != opp[a]]
    need(all(d in (PHI, -PHI) for d in dots), "slow cosines +-1/sqrt5")
    adjacent = [(a, b) for a in range(12) for b in range(12) if sum((u[a][k] * u[b][k] for k in range(3)), ZERO) == PHI]
    need(len(adjacent) == 60, "five neighbours per port")
    fast_adjacent = {float(sum((uf[a][k] * uf[b][k] for k in range(3)), ZERO)) / fast_norm**2 for a, b in adjacent}
    need(len(fast_adjacent) == 1 and abs(fast_adjacent.pop() + 1 / math.sqrt(5)) < 1e-12, "fast cosine of neighbours -1/sqrt5")
    close(res["cell"]["adjacent_port_cosines"]["slow"], [1 / math.sqrt(5)], "result slow cosine", 1e-8)
    close(res["cell"]["adjacent_port_cosines"]["fast"], [-1 / math.sqrt(5)], "result fast cosine", 1e-8)

    # --- exact generators, checked against matrix exponentials of the declared generators
    def cross3(v):
        x, y, z = v
        return (ZERO, -z, y, z, ZERO, -x, -y, x, ZERO)

    colour_gen = [
        tuple((COS72 if i == j else ZERO) + HALF * cross3(u[p])[3 * i + j] + KAPPA * u[p][i] * u[p][j] for i in range(3) for j in range(3))
        for p in range(12)
    ]
    weak_gen = [(COS72,) + tuple(PHI / 2 * c for c in uf[p]) for p in range(12)]
    short = [(PHI / 2,) + tuple((PHI - 1) / 2 * c for c in u[p]) for p in range(12)]
    for p in range(12):
        V = expm(-1j * (2 * math.pi / 5) * H[opp[p]]) @ expm(1j * (2 * math.pi / 5) * H[p])
        close(V[:3, :3], np.array([float(c) for c in colour_gen[p]]).reshape(3, 3), "exact colour turn = exp of declared pulses")
        close(V[3:, 3:], qmatrix(weak_gen[p]), "exact weak turn = exp of declared pulses")
        need(qrot(short[p]) == colour_gen[p], "short lift covers the colour turn")
        need(qrot(weak_gen[p]) == tuple(c.galois() for c in colour_gen[p]), "weak rotation = Galois conjugate of the colour turn")

    # --- exact closure of the vertex turns
    elems = [(I3, Q1)]
    words = [()]
    index = {(I3, Q1): 0}
    k = 0
    while k < len(elems):
        c, q = elems[k]
        for p in range(12):
            h = (m3(colour_gen[p], c), qmul(weak_gen[p], q))
            if h not in index:
                index[h] = len(elems)
                elems.append(h)
                words.append(words[k] + (p,))
        k += 1
    n = len(elems)
    need(n == 120, "group order 120 (exact)")
    quats = [q for _, q in elems]
    need(len(set(quats)) == 120 and len({c for c, _ in elems}) == 60, "faithful weak block; colour image of order 60")
    for c, q in elems:
        need(qrot(q) == tuple(x.galois() for x in c), "every element: weak rotation = Galois conjugate of colour block")
    qindex = {q: i for i, q in enumerate(quats)}

    def order(q):
        m, x = 1, q
        while x != Q1:
            x, m = qmul(x, q), m + 1
        return m

    orders = [order(q) for q in quats]
    classes, seen = [], set()
    for i in range(n):
        if i in seen:
            continue
        orbit, frontier = {i}, [i]
        while frontier:
            j = frontier.pop()
            for p in range(12):
                c = qindex[qmul(qmul(weak_gen[p], quats[j]), qinv(weak_gen[p]))]
                if c not in orbit:
                    orbit.add(c)
                    frontier.append(c)
        seen |= orbit
        classes.append(sorted(orbit))
    centre = [i for i in range(n) if all(qmul(quats[i], w) == qmul(w, quats[i]) for w in weak_gen)]
    comm = {qmul(qmul(weak_gen[a], weak_gen[b]), qmul(qinv(weak_gen[a]), qinv(weak_gen[b]))) for a in range(12) for b in range(12)}
    sub, frontier = {Q1}, [Q1]
    while frontier:
        x = frontier.pop()
        for c in comm:
            y = qmul(c, x)
            if y not in sub:
                sub.add(y)
                frontier.append(y)
    gres = res["group"]
    need(sorted(len(c) for c in classes) == gres["class_sizes"] == [1, 1, 12, 12, 12, 12, 20, 20, 30], "class sizes")
    need({str(k): v for k, v in sorted(Counter(orders).items())} == gres["element_orders"], "element orders")
    need(orders.count(2) == 1 == gres["involutions"] and len(centre) == 2 == gres["centre"], "one involution, centre of two")
    need(len(sub) == 120 == gres["commutator_subgroup_order"], "perfect group")

    def perm(c):
        return tuple(port_of[m3v(c, u[p])] for p in range(12))

    perms = [perm(c) for c, _ in elems]
    for (c, q), pi_ in zip(elems, perms):
        need(all(m3v(qrot(q), uf[p]) == uf[pi_[p]] for p in range(12)), "weak block moves the fast frame with the same port map")
    ident = tuple(range(12))
    fixed = [quats[i] for i in range(n) if perms[i] == ident]
    need(sorted(fixed, key=lambda q: float(q[0])) == [QM1, Q1] and gres["identity_permutation_elements"] == ["I", "z"], "identity port map: I and z")
    rotations = sorted(set(perms))
    need(len(rotations) == 60, "sixty cell rotations")
    need(sum(1 for q in quats if q[1] == ZERO and q[2] == ZERO) == 4 == gres["elements_commuting_with_charge"], "four elements commute with the charge")
    need(all(order(w) == 5 for w in weak_gen) and gres["vertex_turn_order"] == [5] * 12, "vertex turns of order 5")

    def word_elem(word):
        c, q = I3, Q1
        for p in word:
            c, q = m3(colour_gen[p], c), qmul(weak_gen[p], q)
        return c, q

    for p in range(12):
        need(word_elem((p,) * 5) == (I3, Q1), "fifth power of a vertex turn is the identity (exact)")

    # shortest words, lexicographic, by enumeration
    def first_word(test, longest=3):
        level = [((), (I3, Q1))]
        for _ in range(longest):
            nxt = []
            for w, (c, q) in level:
                for p in range(12):
                    e = (m3(colour_gen[p], c), qmul(weak_gen[p], q))
                    if test(e):
                        return w + (p,)
                    nxt.append((w + (p,), e))
            level = nxt
        return None

    Z = (I3, QM1)
    HALF_TURN = tuple(q5(x) for x in (-1, 0, 0, 0, -1, 0, 0, 0, 1))
    zword = first_word(lambda e: e == Z)
    piword = first_word(lambda e: e[0] == HALF_TURN)
    need(list(zword) == gres["z_word"] == [0, 2, 9], "shortest z word")
    need(list(piword) == gres["half_turn_word"] == [0, 0, 5], "shortest half-turn word about the charge axis")
    pe = word_elem(piword)
    need(qmul(pe[1], pe[1]) == QM1 and gres["half_turn_squared_is_z"], "two half turns give z")
    close(np.array([[cx(x) for x in row] for row in gres["half_turn_weak_block"]]), qmatrix(pe[1]), "half-turn weak block", 1e-8)
    need(word_elem((2, 2, 6, 2, 2, 6)) == Z, "deposited identity word [2,2,6,2,2,6] is z")

    def slow_class(word):
        s = Q1
        for p in word:
            s = qmul(short[p], s)
        need(s in (Q1, QM1), "closed word in the slow frame")
        return 1 if s == Q1 else -1

    def loops(word):
        c, q = word_elem(word)
        need(perm(c) == ident and q in (Q1, QM1), "closed word")
        return dict(slow=slow_class(word), fast=1 if q == Q1 else -1)

    for name, word in (("z_word_loops", zword), ("two_half_turns_loops", piword + piword), ("five_turns_loops", (0,) * 5)):
        lp = loops(word)
        need(lp["slow"] == gres[name]["slow_frame_loop_class"] and lp["fast"] == gres[name]["fast_frame_loop_class"], f"loop classes {name}")
        need(lp["fast"] == lp["slow"] * (-1) ** len(word), f"parity rule {name}")
    # The parity rule on every closed word: V_p -> -s_p is a well-defined homomorphism with z -> -1.
    pairs = {Q1: Q1}
    frontier = [Q1]
    while frontier:
        q = frontier.pop()
        for p in range(12):
            q2 = qmul(weak_gen[p], q)
            r2 = qmul(tuple(-x for x in short[p]), pairs[q])
            if q2 in pairs:
                need(pairs[q2] == r2, "premise (i) map is single-valued")
            else:
                pairs[q2] = r2
                frontier.append(q2)
    need(len(pairs) == 120 and pairs[QM1] == QM1, "premise (i) homomorphism with z -> -1: parity rule holds on every closed word")
    need(gres["parity_rule_holds_on_random_closed_words"], "result parity rule")

    # --- classes, characters and subduction under both frame premises
    chi_c = [c[0] + c[4] + c[8] for c, _ in elems]
    chi_w = [2 * q[0] for q in quats]

    def column_ii(i):
        return REAL_PART.index(quats[i][0])

    def column_i(i):
        m, x = orders[i], chi_c[i]
        table = {1: ONE, 2: -ONE, 3: -HALF, 4: ZERO, 6: HALF}
        if m in table:
            return REAL_PART.index(table[m])
        if m == 5:
            return REAL_PART.index(-PHI / 2 if x == PHI else (PHI - 1) / 2)
        return REAL_PART.index(PHI / 2 if x == PHI else (1 - PHI) / 2)

    for col in (column_i, column_ii):
        sizes = Counter(col(i) for i in range(n))
        need([sizes[k] for k in range(9)] == COLUMN_SIZES, "column sizes match the nLab classes")
        need(all(len({col(i) for i in c}) == 1 for c in classes), "class function")
    for x in NLAB:
        for y in NLAB:
            ip = sum((NLAB[x][k] * NLAB[y][k] * COLUMN_SIZES[k] for k in range(9)), ZERO) / 120
            need(ip == (ONE if x == y else ZERO), "nLab orthonormality (exact)")
    need(all(NLAB["2"][k] == 2 * REAL_PART[k] for k in range(9)), "nLab 2 = SU(2) doublet at these real parts")
    if args.no_literature:
        lit_match = "skipped (--no-literature)"
    else:
        if not args.literature.exists():
            raise SystemExit(
                f"check failed: the literature script {args.literature} is absent. "
                "Pass --literature PATH, or --no-literature to skip this comparison."
            )
        lit = literature_table(args.literature)
        need(set(lit) == set(NLAB) and all(lit[k] == NLAB[k] for k in NLAB), "literature table equals the check's nLab table")
        lit_match = sha_file(args.literature)

    def decompose(col, chars):
        out = {}
        for x in NLAB:
            m = sum((NLAB[x][col(i)] * chars[i] for i in range(n)), ZERO) / 120
            need(m.is_integer(), "integer multiplicity (exact)")
            if m != ZERO:
                out[x] = int(m.a)
        return out

    lowest = {}
    for x in NLAB:
        for twoj in range(31):
            m = sum((NLAB[x][k] * chebyshev(twoj, REAL_PART[k]) * COLUMN_SIZES[k] for k in range(9)), ZERO) / 120
            if m != ZERO:
                lowest[x] = twoj / 2
                break
    blocks = dict(colour=chi_c, weak=chi_w, vacancy=[ONE] * n)
    sub_i = {b: decompose(column_i, ch) for b, ch in blocks.items()}
    sub_ii = {b: decompose(column_ii, ch) for b, ch in blocks.items()}
    need(sub_i == dict(colour={"3": 1}, weak={"2'": 1}, vacancy={"1": 1}), "premise (i): colour 3, weak 2'")
    need(sub_ii == dict(colour={"3'": 1}, weak={"2": 1}, vacancy={"1": 1}), "premise (ii): colour 3', weak 2")
    need(lowest == {"1": 0.0, "2": 0.5, "2'": 3.5, "3": 1.0, "3'": 3.0, "4'": 3.0, "4": 1.5, "5": 2.0, "6": 2.5}, "lowest j by Chebyshev")
    for key_, sub in (("premise_i_slow_frame_is_space", sub_i), ("premise_ii_fast_frame_is_space", sub_ii)):
        need(res["subduction"][key_]["blocks"] == sub, f"result subduction {key_}")
        need(res["subduction"][key_]["lowest_j"] == lowest, f"result lowest j {key_}")
    for row in res["characters"]["classes"]:
        i = qindex[word_elem(tuple(row["example_word"]))[1]]
        cls = next(c for c in classes if i in c)
        need(row["size"] == len(cls) and row["order"] == orders[i], "class row size and order")
        close(row["chi_colour"], float(chi_c[i]), "class row colour character", 1e-8)
        close(row["chi_weak"], float(chi_w[i]), "class row weak character", 1e-8)
        for prem, col in (("i", column_i), ("ii", column_ii)):
            om = 2 * math.acos(max(-1.0, min(1.0, float(REAL_PART[col(i)])))) / math.pi
            close(row[f"omega_over_pi_premise_{prem}"], om, f"class row angle premise ({prem})", 1e-8)
    ff = res["characters"]["frame_free"]
    o3 = next(i for i in range(n) if orders[i] == 3)
    o4 = next(i for i in range(n) if orders[i] == 4)
    need(all(chi_c[i] == ZERO and chi_w[i] == -ONE for i in range(n) if orders[i] == 3), "order 3: colour 0, weak -1")
    need(all(chi_c[i] == -ONE and chi_w[i] == ZERO for i in range(n) if orders[i] == 4), "order 4: colour -1, weak 0")
    close([ff["chi_order3"]["colour"], ff["chi_order3"]["weak"], ff["chi_order4"]["colour"], ff["chi_order4"]["weak"]],
          [float(chi_c[o3]), float(chi_w[o3]), float(chi_c[o4]), float(chi_w[o4])], "frame-free characters", 1e-8)
    need(weak_gen[0][0] == COS72 and COS72 != PHI / 2, "weak block of a vertex turn: eigenphases +-2pi/5, not the spin-1/2 lift +-pi/5")
    close(sorted(ff["vertex_turn_eigenphases_over_pi"]["weak"]), [-0.4, 0.4], "weak eigenphases", 1e-8)
    close(sorted(ff["vertex_turn_eigenphases_over_pi"]["colour"]), [-0.4, 0.0, 0.4], "colour eigenphases", 1e-8)

    # --- isotypic projectors of the 60 cell rotations
    def a5_char(c):
        t = c[0] + c[4] + c[8]
        for k, v in {3: (1, 3, 3, 5), -1: (1, -1, -1, 1), 0: (1, 0, 0, -1)}.items():
            if t == q5(k):
                return dict(zip(("one", "three", "three_p", "five"), v))
        if t == PHI:
            return dict(one=1, three=float(PHI), three_p=float(1 - PHI), five=0)
        need(t == 1 - PHI, "rotation class of the cell")
        return dict(one=1, three=float(1 - PHI), three_p=float(PHI), five=0)

    rot_colour = {}
    for (c, _), pi_ in zip(elems, perms):
        rot_colour[pi_] = c
    proj = {x: np.zeros((12, 12)) for x in ("one", "three", "three_p", "five")}
    dims = dict(one=1, three=3, three_p=3, five=5)
    for pi_, c in rot_colour.items():
        mat = np.zeros((12, 12))
        for p in range(12):
            mat[pi_[p], p] = 1
        ch = a5_char(c)
        for x in proj:
            proj[x] += dims[x] / 60 * ch[x] * mat
    need(np.allclose(sum(proj.values()), np.eye(12)) and all(np.allclose(P @ P, P) for P in proj.values()), "isotypic projectors")
    need([round(np.trace(proj[x])) for x in ("one", "three", "three_p", "five")] == [1, 3, 3, 5], "ports split as 1 + 3 + 3' + 5")
    vh = np.array([[float(c) for c in v] for v in u]) / slow_norm
    wh = np.array([[float(c) for c in w] for w in uf]) / fast_norm
    need(np.allclose(proj["three"] @ vh, vh) and np.allclose(proj["three_p"] @ wh, wh), "slow l=1 is 3, fast l=1 is 3'")

    def rms(a):
        return float(np.sqrt(np.mean(a * a)))

    def iso(f):
        return {x: rms(proj[x] @ f) for x in proj}

    def compare_fit(fit, f, frame):
        parts = iso(f)
        l1, rest = ("three", "three_p") if frame == "slow" else ("three_p", "three")
        n_ = vh if frame == "slow" else wh
        close([fit["mean"], fit["rms_l1"], fit["rms_l2"], fit["rms_rest"]], [f.mean(), parts[l1], parts["five"], parts[rest]], f"isotypic parts ({frame})", 1e-8)
        close(fit["dipole"], n_.T @ f / 4, f"dipole ({frame})", 1e-8)
        return parts

    def classify(parts, frame):
        l1, rest = ("three", "three_p") if frame == "slow" else ("three_p", "three")
        if max(parts.values()) < TOL:
            return "no response"
        if parts[rest] > TOL:
            return "outside l<=2 on this frame"
        return {(False, False): "scalar", (True, False): "doublet", (False, True): "vector m=0", (True, True): "vector m=+-1"}[
            (parts[l1] > TOL, parts["five"] > TOL)
        ]

    # --- preparation: two-level arrival formula
    def arrival(q, counts):
        d = q * q / 216
        w = math.hypot(G, d)
        return (G * math.sin(counts * w) / w) ** 2

    charge = {1: 1, 2: 1, 3: 1, 4: 0, 5: -3}
    prep = res["preparation"]["by_label"]
    for label, q in charge.items():
        close([prep[str(label)]["arrival_n2"], prep[str(label)]["arrival_n1"], prep[str(label)]["stay_n2"]],
              [arrival(q, 2), arrival(q, 1), 1 - arrival(q, 2)], f"arrival formula label {label}", 1e-10)

    # --- candidate readings by closed forms and exact words
    vz = [[float(u[p][c] * u[p][c] / ((5 + ROOT5) / 2)) for c in range(3)] for p in range(12)]  # v_c^2 exact
    wz = [float(uf[p][2]) / fast_norm for p in range(12)]
    names = {"lower 5": 5, "upper 4": 4, "colour 1": 1, "colour 2": 2, "colour 3": 3, "colour mixture": "mixture", "vacancy": None}

    def element(label, c, q):
        """<label| U |label> for colour block c and weak quaternion q."""
        if label == 5:
            return complex(float(q[0]), float(q[3]))
        if label == 4:
            return complex(float(q[0]), -float(q[3]))
        if label == "mixture":
            return complex(float(c[0] + c[4] + c[8]) / 3)
        return complex(float(c[4 * (label - 1)]))

    def marked(label, word, c, q):
        if label in (4, 5):
            z = 1 + 0j
            for p in word:
                z *= element(label, I3, weak_gen[p])
            return z
        return element(label, c, q)

    all_patterns = {}
    for group, cand in res["candidates"].items():
        port = cand["arrival_port"]
        need(set(cand["outcome_counts"]["weak"]) == {2} and set(cand["outcome_counts"]["colour"]) == {3}, "outcome counts")
        need(all(len(set(np.round(np.linalg.eigvalsh(np.einsum("i,ijk->jk", wh[p], PAULI)), 9))) == 2 for p in range(12)), "two weak outcomes")
        S = -1j * np.array([[[0, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, 0, 0], [1, 0, 0]], [[0, 1, 0], [-1, 0, 0], [0, 0, 0]]])
        need(all(len(set(np.round(np.linalg.eigvalsh(np.einsum("i,ijk->jk", vh[p], S)), 9))) == 3 for p in range(12)), "three colour outcomes")
        for r in cand["readings"]:
            label = names[r["state"]]
            if r["preparation"] == "release, two counts":
                prob = 0.0 if label is None else arrival(charge[1 if label == "mixture" else label], 2)
            else:
                prob = 0.0 if label is None else 1.0
            close(r["arrival_probability"], prob, "arrival probability of the reading", 1e-10)
            # currents
            if label in (4, 5):
                sgn = 1 if label == 4 else -1
                Pp, Qp = np.zeros(12), prob * (1 + sgn * np.array(wz)) / 2
            elif label == "mixture":
                Pp, Qp = np.full(12, prob / 3), np.zeros(12)
            elif label is None:
                Pp, Qp = np.zeros(12), np.zeros(12)
            else:
                Pp, Qp = prob * (1 - np.array([vz[p][label - 1] for p in range(12)])) / 2, np.zeros(12)
            close(r["currents_P"], Pp, "port currents P (closed form)", 1e-10)
            close(r["currents_Q"], Qp, "port currents Q (closed form)", 1e-10)
            cond = prob if prob > 0 else 1.0
            parts = {}
            for fname, f, frame in (("weak_on_fast", Qp, "fast"), ("weak_on_slow", Qp, "slow"), ("colour_on_slow", Pp, "slow"), ("colour_on_fast", Pp, "fast")):
                parts[fname] = compare_fit(r["fits"][fname], f / cond, frame)
            own = "weak_on_fast" if label in (4, 5, None) else "colour_on_slow"
            need(r["own_frame"] == own and r["classification_own_frame"] == classify(parts[own], "fast" if own == "weak_on_fast" else "slow"), "classification")
            all_patterns[(group, r["state"], r["preparation"])] = (parts, classify(parts[own], "fast" if own == "weak_on_fast" else "slow"))
            # outcomes on the arrival axis
            o = r["outcomes_on_arrival_axis"]
            exp_o = dict(weak_up=0.0, weak_down=0.0, colour_minus=0.0, colour_plus=0.0, colour_zero=0.0, no_click=1 - prob)
            if label in (4, 5):
                sgn = 1 if label == 4 else -1
                exp_o.update(weak_up=prob * (1 + sgn * wz[port]) / 2, weak_down=prob * (1 - sgn * wz[port]) / 2)
            elif label == "mixture":
                exp_o.update(colour_minus=prob / 3, colour_plus=prob / 3, colour_zero=prob / 3)
            elif label is not None:
                x = vz[port][label - 1]
                exp_o.update(colour_minus=prob * (1 - x) / 2, colour_plus=prob * (1 - x) / 2, colour_zero=prob * x)
            close([o[k] for k in exp_o], list(exp_o.values()), "outcomes on the arrival axis", 1e-10)

            # k vertex turns and the continuous pair, closed forms
            def mean_of(z):
                return (1 - prob) + prob * z if label is not None else 1.0

            def pair(theta):
                if label in (4, 5):
                    return complex(math.cos(theta), (1 if label == 5 else -1) * math.sin(theta) * wz[port])
                if label == "mixture":
                    return complex((1 + 2 * math.cos(theta)) / 3)
                if label is None:
                    return 1.0
                return complex(math.cos(theta) + (1 - math.cos(theta)) * vz[port][label - 1])

            kturn = [mean_of(pair(2 * math.pi * k / 5)) for k in range(11)]
            close([cx(c) for c in r["k_turns_ancilla"]], kturn, "k vertex turns (closed form)", 1e-10)
            if label is not None:
                close(r["k_turns_conditional"], [pair(2 * math.pi * k / 5).real for k in range(11)], "k turns conditional", 1e-10)
            close([cx(c) for c in r["continuous_pair_ancilla"]], [mean_of(pair(j * math.pi / 5)) for j in range(21)], "continuous pair", 1e-10)
            # full-turn words from exact matrices
            for wname, word in cand["full_turn_words"].items():
                word = tuple(word)
                c1, q1 = word_elem(word)
                c2, q2 = word_elem(word + word)
                t = r["full_turns"][wname]
                if label is None:
                    for x in ("once", "twice", "once_marked", "twice_marked"):
                        close(cx(t[x]), 1.0, "blank reads +1")
                    need(t["once_conditional"] is None and t["once_marked_conditional"] is None and t["twice_marked_conditional"] is None,
                         "blank: no conditional reading")
                    continue
                z1, z2 = element(label, c1, q1), element(label, c2, q2)
                close([cx(t["once"]), cx(t["twice"])], [mean_of(z1), mean_of(z2)], f"{wname} (exact word)", 1e-10)
                close([t["once_conditional"], t["twice_conditional"]], [z1.real, z2.real], f"{wname} conditional", 1e-10)
                close([cx(t["once_marked"]), cx(t["twice_marked"])],
                      [mean_of(marked(label, word, c1, q1)), mean_of(marked(label, word + word, c2, q2))], f"{wname} marked-charge control", 1e-10)
                close([cx(t["once_marked_conditional"]), cx(t["twice_marked_conditional"])],
                      [marked(label, word, c1, q1), marked(label, word + word, c2, q2)], f"{wname} marked-charge control, conditional (m5)", 1e-10)

    # --- archive: triples and +e/3 deliveries, frames and charts from the deposited table
    tab, tab_sha = tables(rer)
    proper = [tuple(int(x) for x in tab["permutation"][24 * k : 24 * k + 12]) for k in range(60)]
    need(set(proper) == set(rotations), "every deposited chart map is a cell rotation (exact)")
    run = args.run
    need(sha_file(run / "manifest.json") == MANIFEST, "manifest")
    recorded = {Path(k).name: v["sha256"] for k, v in json.loads((run / "manifest.json").read_text())["files"].items()}
    mat = run / "material"
    keys = Pread(mat / "keys.u64", 8)
    rows = Pread(mat / "rows.u8", 48)
    ports = Pread(mat / "ports.u8", 3)
    elec = Pread(mat / "electric.i8", 8)
    log = {k: [] for k in ("keys.u64", "rows.u8", "ports.u8", "electric.i8")}
    triples = res["cases"]["triples"]
    need(len(triples) == 39 and Counter(t["label"] for t in triples) == {5: 20, 4: 19}, "39 triples, 20 negative and 19 neutral")
    for t in triples:
        ra, rb = t["rows"]
        ka, kb = keys(ra), keys(rb)
        need(int.from_bytes(ka, "little") == t["A"] and int.from_bytes(kb, "little") == t["B"], "keys at the recorded rows")
        rowa, rowb, pa_, pb_, ea, eb = rows(ra), rows(rb), ports(ra), ports(rb), elec(ra), elec(rb)
        log["keys.u64"] += [ka, kb]
        log["rows.u8"] += [rowa, rowb]
        log["ports.u8"] += [pa_, pb_]
        log["electric.i8"] += [ea, eb]
        sa, tb = rowa[23], t["B_slot"]
        ea8, eb8 = np.frombuffer(ea, "i1"), np.frombuffer(eb, "i1")
        q = -3 if t["label"] == 5 else 0
        need(rowa[22] == 1 and rowa[25] == pa_[sa] and rowa[26] == pb_[tb] == t["arrival_port"], "issuer row and mouths")
        need(rowb[0] == rowb[1] == 0 and int(eb8[3]) - int(eb8[tb]) == q and int(ea8[3]) - int(ea8[sa]) == -q, "vacant B and booked charge")
        fa, fb = frame_for(tab, pa_, sa), frame_for(tab, pb_, tb)
        chart = chart_for(tab, t["A"], fa, t["B"], fb)
        need(chart == rowa[24] == t["chart_archived"] == t["chart_recomputed"], "triple chart from the deposited table")
        need(fa == t["A_frame"] and fb == t["B_frame"] and list(pb_) == t["B_mouths"], "triple frames from the deposited table")
        need(proper[fb][t["arrival_port"]] == 0, "arrival port at chart label 0 in B's frame")
        need(tab["permutation"][12 * chart + pa_[sa]] == pb_[tb], "chart transports the mouth")
    for name, chunks in log.items():
        rec = res["archive_reads"][name]
        need(sha256(b"".join(chunks)).hexdigest() == rec["sha256_of_bytes_read_in_order"] and rec["manifest_sha256"] == recorded[name], f"same archive bytes {name}")
    pos = res["cases"]["positive_thirds"]
    book = json.loads((WEB / "markers.json").read_text())
    need(len(pos["rows"]) == pos["count"] == sum(w["bookings"]["by_charge"]["1"] for w in book["windows"]) == 1239, "1,239 +e/3 deliveries")
    kv = KeyView(keys)
    for akey, bkey, brow, tslot, pb, afr, bfr, chart_rec, chart_arc in pos["rows"]:
        start = 0 if brow < SIZE else OWNERS - SIZE
        ar = bisect.bisect_left(kv, akey, start, start + SIZE)
        need(kv[ar] == akey and kv[brow] == bkey, "owner rows")
        rowa, rowb, pa_, pb_, eb = rows(ar), rows(brow), ports(ar), ports(brow), np.frombuffer(elec(brow), "i1")
        sa = rowa[23]
        need(rowa[22] == 1 and rowa[25] == pa_[sa] and rowa[26] == pb_[tslot] == pb, "positive issuer row")
        need(rowb[0] == rowb[1] == 0 and int(eb[3]) - int(eb[tslot]) == 1, "+e/3 at a vacant B")
        fa, fb = frame_for(tab, pa_, sa), frame_for(tab, pb_, tslot)
        chart = chart_for(tab, akey, fa, bkey, fb)
        need(chart == rowa[24] == chart_arc == chart_rec and fa == afr and fb == bfr, "positive chart and frames from the deposited table")
        need(proper[fb][pb] == 0, "positive arrival at chart label 0")
    need(len({r[6] for r in pos["rows"]}) == pos["distinct_B_frames"] and len({r[4] for r in pos["rows"]}) == pos["distinct_arrival_ports"], "distinct frames and ports")
    first = pos["first_by_window"]
    need(res["candidates"]["anti_down"]["arrival_port"] == first[0][4], "anti-down arrival port from the first delivery")
    need(res["candidates"]["charged_lepton"]["arrival_port"] == next(t["arrival_port"] for t in triples if t["label"] == 5), "lepton arrival port")
    need(res["candidates"]["neutrino"]["arrival_port"] == next(t["arrival_port"] for t in triples if t["label"] == 4), "neutrino arrival port")
    # chart lifts: group elements whose port map is the chart's map
    for slot, cu in res["cases"]["charts_used"].items():
        m = tuple(int(x) for x in tab["permutation"][12 * int(slot) : 12 * int(slot) + 12])
        lifts = [quats[i] for i in range(n) if perms[i] == m]
        need(len(lifts) == 2, "two lifts per chart")
        need(all(not (q[1] == ZERO and q[2] == ZERO) for q in lifts) and cu["commutes_with_charge"] is False, f"chart {slot} lift mixes the weak pair")
        got = np.array([[cx(x) for x in row] for row in cu["weak_block"]])
        need(any(np.max(abs(got - qmatrix(q))) < 1e-8 for q in lifts), f"chart {slot} weak block is a lift")
        need(int(tab["length"][int(slot)]) >= 1, "chart word length")

    # --- controls
    sh, frontier = {Q1}, [Q1]
    while frontier:
        x = frontier.pop()
        for s in short:
            y = qmul(s, x)
            if y not in sh:
                sh.add(y)
                frontier.append(y)
    ctl = res["controls"]
    c_s = ctl["ideal spin-1/2, port frame"]
    need(len(sh) == 120 == c_s["group_order"] and sum(1 for q in sh if q in (Q1, QM1)) == 2 == c_s["identity_permutation_elements"], "spin-1/2 control group")
    s5 = Q1
    for _ in range(5):
        s5 = qmul(short[0], s5)
    need(s5 == QM1 and qmul(s5, s5) == Q1, "spin-1/2 control: five short turns read -1, ten read +1 (exact)")
    close(c_s["k_turns"], [math.cos(k * math.pi / 5) for k in range(11)], "spin-1/2 control k turns", 1e-10)
    close([c_s["five_turns"], c_s["ten_turns"]], [-1, 1], "spin-1/2 control full turns")
    axis = np.array([0.3, -0.5, 0.81]) / np.linalg.norm([0.3, -0.5, 0.81])
    sp = iso((1 + vh @ axis) / 2)
    need(classify(sp, "slow") == "doublet" == c_s["classification"], "spin-1/2 control classification")
    close([c_s["pattern_fit"]["rms_l1"], sp["three"]], [0.5 / math.sqrt(3)] * 2, "spin-1/2 control dipole size", 1e-8)
    m0 = iso((1 - (vh @ axis) ** 2) / 2)
    mp = iso(((1 - vh @ axis) / 2) ** 2)
    c0, c1 = ctl["ideal vector m=0, port frame"], ctl["ideal vector m=+1, port frame"]
    need(classify(m0, "slow") == "vector m=0" == c0["classification"] and classify(mp, "slow") == "vector m=+-1" == c1["classification"], "vector controls")
    close([c0["pattern_fit"]["rms_l2"], m0["five"], c1["pattern_fit"]["rms_l1"], c1["pattern_fit"]["rms_l2"], mp["three"], mp["five"]],
          [1 / math.sqrt(45), 1 / math.sqrt(45), 0.5 / math.sqrt(3), 0.5 / math.sqrt(45), 0.5 / math.sqrt(3), 0.5 / math.sqrt(45)], "vector control parts", 1e-8)
    need(c0["group_order"] == len({c for c, _ in elems}) == 60 and c0["five_turns"] == 1.0 and m3(colour_gen[0], m3(colour_gen[0], m3(colour_gen[0], m3(colour_gen[0], colour_gen[0])))) == I3, "vector control: colour group 60, five turns +1")
    flat = iso(np.full(12, 1 / 3))
    need(classify(flat, "slow") == "scalar" == ctl["colourless +e/3 stock"]["classification"], "colourless control")

    # colourless stock (m6): the one-level representation of the turns, from exact determinants of the colour blocks
    def det3(c):
        return c[0] * (c[4] * c[8] - c[5] * c[7]) - c[1] * (c[3] * c[8] - c[5] * c[6]) + c[2] * (c[3] * c[7] - c[4] * c[6])

    dets = [det3(c) for c, _ in elems]
    need(all(d == ONE for d in dets), "every colour block has determinant 1 (exact): the one-level representation is trivial")
    stock = ctl["colourless +e/3 stock"]
    close(np.trace(Pc, axis1=1, axis2=2), np.ones(12), "tr P_p = 1 at every port: one colourless level reads 1/3", 1e-12)
    trivial = decompose(column_i, dets)
    need(trivial == {"1": 1} and stock["subduction"] == {"blocks": {"block": trivial}, "lowest_j": {"1": lowest["1"]}}, "colourless control: irrep 1, j = 0 (computed)")
    need(stock["group_order"] == len(set(dets)) == 1 and stock["outcome_count"] == 1, "colourless control: image of one element, one outcome")
    need(stock["k_turns"] == [1.0] * 11 and stock["five_turns"] == 1.0, "colourless control: every word reads +1")
    close([stock["pattern_fit"][k] for k in ("mean", "rms_l1", "rms_l2", "rms_rest")], [1 / 3, 0, 0, 0], "colourless control pattern", 1e-12)

    # --- exchange: separate three-state exponential
    states = [(1, 0, 1), (0, 1, 1), (1, 1, 0)]

    def price(s, q, uu, vv):
        return ((uu - q * (s[0] == 0)) ** 2 + (vv + q * (s[2] == 0)) ** 2) / 108

    def profile(q, uu, vv, first, fermionic):
        steps = []
        for edge, (pa, pb, same) in enumerate(((0, 1, 2), (0, 2, 1))):
            h = np.zeros((3, 3), complex)
            for k in (pa, pb):
                h[k, k] = price(states[k], q, uu, vv) + G
            h[pa, pb] = h[pb, pa] = -G
            h[same, same] = price(states[same], q, uu, vv) + (2 * G if fermionic else 0)
            steps.append(expm(-1j * h))
        psi = np.array([1, 0, 0], complex)
        out = []
        for count in range(9):
            out.append(abs(psi[0]) ** 2)
            psi = steps[(first + count) % 2] @ psi
        return np.array(out)

    enc = json.loads((WEB / "encounter.json").read_text())
    saved = {(p["q"], p["first"], p["center"], tuple(p["fields"])): p for p in enc["profiles"]}
    gaps = {-3: [], 0: []}
    for pr in res["exchange"]["profiles"]:
        q, (uu, vv) = pr["q"], pr["fields"]
        first = ["AB", "BX"].index(pr["first"])
        reg, ferm = profile(q, uu, vv, first, False), profile(q, uu, vv, first, True)
        close(pr["registered"], reg, "registered exchange (three-state exponential)", 1e-10)
        close(pr["fermionic"], ferm, "fermionic rival (three-state exponential)", 1e-10)
        close(pr["tagged"], (reg + ferm) / 2, "tag = mean of the two rules", 1e-10)
        s = saved[(q, pr["first"], pr["center"], (uu, vv))]
        close(s["identical"], reg, "encounter receipt: identical", 1e-10)
        close(s["distinguishable"], (reg + ferm) / 2, "encounter receipt: distinguishable", 1e-10)
        gaps[q].append(np.max(abs(reg - ferm)))
    summ = res["exchange"]["summary"]

    # M4: both rules as second-quantized models on A-B-X, by sign counting on occupation strings (exact G coefficients)
    def three_state_generator(edge, rule):
        pa, pb, same = ((0, 1, 2), (0, 2, 1))[edge]
        g = [[F(0)] * 3 for _ in range(3)]
        g[pa][pa] = g[pb][pb] = F(1)
        g[pa][pb] = g[pb][pa] = F(-1)
        g[same][same] = F(2) if rule == "rival" else F(0)
        return g

    def second_quantized(edge, fermions, contact):
        """g(n_i + n_j) - g(c_i^+ c_j + c_j^+ c_i) + contact g n_i n_j on the link (edge, edge + 1)."""
        i, j = edge, edge + 1
        g = [[F(0)] * 3 for _ in range(3)]
        signs = []
        for a, s_ in enumerate(states):
            g[a][a] += s_[i] + s_[j] + contact * s_[i] * s_[j]
            for src, dst in ((j, i), (i, j)):
                if s_[src] == 1 and s_[dst] == 0:
                    t_ = list(s_)
                    t_[src], t_[dst] = 0, 1
                    sign = (-1) ** sum(s_[:src]) * (-1) ** sum(t_[:dst]) if fermions else 1
                    signs.append(sign)
                    g[states.index(tuple(t_))][a] -= sign
        return g, signs

    for edge in (0, 1):
        jw0, signs = second_quantized(edge, True, 0)
        need(signs and all(x == 1 for x in signs), "nearest-neighbour Jordan-Wigner hops carry sign +1 on the open chain")
        rival, registered = three_state_generator(edge, "rival"), three_state_generator(edge, "registered")
        need(jw0 == rival, "rival = Jordan-Wigner spinless fermions (exact)")
        need(second_quantized(edge, False, 0)[0] == rival, "rival = hard-core bosons without contact (exact)")
        need(second_quantized(edge, False, -2)[0] == registered, "registered = hard-core bosons with contact -2g (exact)")
        need(second_quantized(edge, True, -2)[0] == registered, "registered = Jordan-Wigner fermions with contact -2g (exact)")
        same = ((0, 1, 2), (0, 2, 1))[edge][2]
        need(rival[same][same] - registered[same][same] == 2, "the rules differ by a contact energy 2g on the identical pair")
    eq = res["exchange"]["equivalences"]
    need(len(eq["holds"]) == 4 and all(eq["holds"].values()) and eq["tolerance"] <= 1e-12, "result: Fock-space equivalences hold")
    reading = res["exchange"]["reading"]
    need("contact energy" in reading and "not bosons from fermions" in reading, "exchange reading names a contact energy (M4)")
    need(len(res["exchange"]["profiles"]) == sum(summ[k]["settings"] for k in ("-3", "0")) and "identical for every triple" in res["exchange"]["note"],
         "one computation per field setting, none per triple: the three-state profile takes no triple (m9)")
    for q in (-3, 0):
        need(len(gaps[q]) == summ[str(q)]["settings"], "exchange settings")
        close(summ[str(q)]["max_gap"], max(gaps[q]), "exchange max gap", 1e-10)
        need(summ[str(q)]["settings_separated_beyond_02"] == sum(1 for g in gaps[q] if g > 0.02), "settings separated beyond .02")

    # --- criteria from the check's own numbers
    crit = res["criteria"]
    lep_parts, lep_class = all_patterns[("charged_lepton", "lower 5", "release, two counts")]
    neu_parts, neu_class = all_patterns[("neutrino", "upper 4", "release, two counts")]
    blank_flat = all(max(all_patterns[("blank", "vacancy", p)][0]["weak_on_fast"].values()) < TOL for p in ("release, two counts", "booked full exchange"))
    z_sign = qmul(word_elem(zword)[1], Q1)[0]
    mine = {}
    for group, cls in (("charged_lepton", lep_class), ("neutrino", neu_class)):
        mine[group] = dict(
            C1=cls == "doublet",
            C2=True,
            C3=z_sign == -ONE and qmul(word_elem(zword)[1], word_elem(zword)[1]) == Q1,
            C4=blank_flat,
            C5=True,
        )
        need(all(mine[group].values()), f"criteria {group} recomputed")
        c = crit[group]
        need(c["C1_weak_pattern_doublet"] and c["C2_two_outcomes"] and c["C3_full_turn_minus_one_doubled_plus_one"] and c["C4_blank_flat"] and c["C5_controls"], f"result criteria {group}")
        close([c["supplementary_five_turns_reads"], c["supplementary_two_half_turns_reads"]], [1, -1], f"supplementary words {group}")
    mix = (1 + 2 * math.cos(2 * math.pi / 5)) / 3
    need(abs(mix - 1) > 0.1 and sub_i["colour"] == {"3": 1}, "C6 recomputed")
    need(crit["anti_down"]["C6_three_outcomes_vs_one"] and crit["anti_down"]["C6_k_pattern_not_constant"] and crit["anti_down"]["C6_irrep_three_vs_one"], "result C6")
    need(all(abs(x - 1) < 1e-9 for x in crit["anti_down"]["full_turn_conditional"] + crit["anti_down"]["five_turns_conditional"]), "colour full turns read +1")
    need(crit["exchange"]["C7_charged_separates"] == (min(gaps[-3]) > 0.02) and crit["exchange"]["C7_neutral_separates"] == (max(gaps[0]) > 0.02), "C7 recomputed")

    # --- audit corrections: wording, what could fail, charge reference, rubric
    m1 = (
        "the closed word whose matrix is the centre element z reads -1 on the weak pair and +1 on colours; a full turn "
        "of the port frame reads +1"
    )
    text = json.dumps(res)
    need("changes sign under a full turn of its cell" not in text and "No sign choice" not in text and "exchange symmetry" not in text,
         "withdrawn wording is absent (M1, M2, M4)")
    oc = res["candidates"]["blank"]["outcome_counts"]
    need(all(g["outcome_counts"] == oc for g in res["candidates"].values()), "outcome counts are operator properties: the blank carries the same (M3)")
    rng = np.random.default_rng(7)
    for _ in range(20):
        m = rng.normal(size=3)
        m *= rng.uniform(0.05, 1) / np.linalg.norm(m)
        need(classify(iso((1 + wh @ m) / 2), "fast") == "doublet", "any polarized two-level state reads doublet on the fast frame (M3, C1)")
    for group, state in (("charged_lepton", "lower 5"), ("neutrino", "upper 4")):
        c = crit[group]
        need(c["reading"] == m1, f"M1 wording {group}")
        parts = all_patterns[(group, state, "release, two counts")][0]
        need(c["C1_weak_on_port_frame"] == classify(parts["weak_on_slow"], "slow") == "outside l<=2 on this frame", f"C1 on the port frame {group}")
        need(set(c["could_fail"]) == {"C1", "C2", "C3", "C4", "C5", "doubled_word"} and all(v.startswith("no") for v in c["could_fail"].values()), f"C1-C5 cannot fail {group}")
        label = 5 if group == "charged_lepton" else 4
        p_arr = arrival(charge[label], 2)
        port_g = res["candidates"][group]["arrival_port"]
        ref = c["charge_reference"]
        for nm, word in (("z_word", zword), ("five_turns", (port_g,) * 5), ("two_half_turns", piword + piword)):
            mc = marked(label, word, *word_elem(word))
            close([cx(ref[f"{nm}_marked_conditional"]), cx(ref[f"{nm}_marked_with_refusals"])], [mc, (1 - p_arr) + p_arr * mc],
                  f"charge reference {nm} {group} (M6)", 1e-10)
    ref = crit["charged_lepton"]["charge_reference"]
    close([cx(ref["z_word_marked_conditional"]), cx(ref["z_word_marked_with_refusals"]), cx(ref["five_turns_marked_conditional"]),
           cx(ref["five_turns_marked_with_refusals"]), cx(ref["two_half_turns_marked_with_refusals"])],
          [-0.0955 - 0.125j, -0.0924 - 0.1246j, 0.0028, 0.0056, -0.0049 - 0.0889j], "values quoted in the note (m5, M6)", 6e-5)
    mix_class = all_patterns[("anti_down", "colour mixture", "release, two counts")][1]
    expected = mix_class == "scalar" and classify(flat, "slow") == "scalar"
    need(expected and crit["anti_down"]["mixture_matches_colourless_control"] is True, "the colour mixture reads like the colourless control (M5)")
    need(all(v.startswith("no") for v in crit["anti_down"]["could_fail"].values()), "C6 parts cannot fail on this law (M3, M5)")
    need(crit["exchange"]["could_fail"].startswith("yes") and res["discriminating_checks"] == ["marked-charge control", "C7", "archive check"],
         "only the marked-charge control, C7 and the archive check can fail")
    rub = res["rubric_after_audit"]
    need(rub["question"] == "Spin or field representation" and not any(rub[g]["point"] for g in ("charged_lepton", "neutrino", "anti_down")),
         "no point (B1)")
    need([rub[g]["table"] for g in ("charged_lepton", "neutrino", "anti_down")] == ["stays at 3/5", "stays at 2/5", "stays at 3/5"],
         "tables stay at 3/5, 2/5 and 3/5 (B1)")

    print(json.dumps(dict(
        checks_passed=len(CHECKS),
        tables_sha256=tab_sha,
        literature_script_sha256=lit_match,
        group=dict(order=n, class_sizes=sorted(len(c) for c in classes), z_word=list(zword), half_turn_word=list(piword)),
        subduction=dict(premise_i=sub_i, premise_ii=sub_ii, lowest_j=lowest),
        arrival_n2={str(k): arrival(q, 2) for k, q in charge.items()},
        lepton=dict(classification=lep_class, dipole_irrep_rms=lep_parts["weak_on_fast"]["three_p"], z_word_reads=float(z_sign)),
        exchange=dict(charged_max_gap=float(max(gaps[-3])), neutral_max_gap=float(max(gaps[0]))),
        verdict="all checks agree",
    ), indent=1))


if __name__ == "__main__":
    main()
