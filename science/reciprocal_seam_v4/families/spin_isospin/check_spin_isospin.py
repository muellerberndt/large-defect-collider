"""Independent check of spin_isospin.json.

Shares no code with spin_isospin.py. From RER it imports only the declared generators, Sector, swap_term and the
atomic chart table, and it reads the declared detector table coupled/tables.bin.gz as data. Frames come from the
generators by trace formulas, the port maps from rotations of the slow frame, 2I from the standard list of 120 unit
quaternions (icosians), tensor contents from explicit projectors, lifts from matrix exponentials, the archive through
its own key search and face walker (plus manifest.json and material/summary.json, checked against the manifest), and
the interferometer from closed few-level formulas and from the Sector generator.

Regression checks added after the audit of 14 December 2026 cover the points that could not fail or were not
tested: the contact round trip is I for every map and either lift under any rule whose reverse step is the inverse,
and that rule stays inside the deposited lifts; the archived face holonomy equals z^(d + n/2) = z^(d+3) on every
triple and window face; the registered-only readings depend on the label only through its charge, and each charge
value of a single occurs in one J class; S1 holds for unitary maps only, and the antiunitary (I3 + sigma_y)K
realises the antipodal map and squares to z for any block phases; the commutator step of the non-split argument;
the declared swap fixes identical labels for every label and flux; the release generator equals the SPEC formula;
byte 31 is reproduced from the declared table at the booked slot (table parsed here from its C++ layout, draws
reimplemented here); the two lifts of the booked map are not separated by angle; the control family a = 1, b = 1/2
and the port-permuting angles of every family; the level, scope and status tags; the clock, schedule and copy count
of the 2a design; the slot totals and the run summary; and the hash of the Method section of NOTE.md.

Run from the Collider root, with RER and SOURCE exported as for the experiment (--rer and --run override them):
    PYTHONPATH="$RER" OPENBLAS_NUM_THREADS=1 python3 -B science/reciprocal_seam_v4/families/spin_isospin/check_spin_isospin.py \
        [--literature PATH | --no-literature]
"""

import argparse
from collections import Counter
import contextlib
from fractions import Fraction
import gzip
from hashlib import sha256
import io
from itertools import permutations, product
import json
from math import acos, ceil, degrees, log, pi
import os
from pathlib import Path
import re
import runpy
import sys

import numpy as np
from scipy.linalg import expm, null_space

HERE = Path(__file__).resolve().parent
PHI = (1 + 5 ** 0.5) / 2
SIG = np.array([[[0, 1], [1, 0]], [[0, -1j], [1j, 0]], [[1, 0], [0, -1]]], complex)
Z = np.diag([1, 1, 1, -1, -1]).astype(complex)
TOL = 1e-9
FAILS = []
COUNT = [0]


def same(name, exp, got):
    COUNT[0] += 1
    if exp != got:
        FAILS.append(f"{name}: experiment {exp!r}, check {got!r}")


def close(name, exp, got, tol=1e-9):
    COUNT[0] += 1
    if abs(float(exp) - float(got)) > tol:
        FAILS.append(f"{name}: experiment {exp!r}, check {got!r}")


def q5(text):
    """Parse the experiment's exact strings a, b*sqrt5, a+b*sqrt5, a-b*sqrt5."""
    m = re.fullmatch(r"(-?[\d/]+)?(?:([+-]?)([\d/]+)\*sqrt5)?", text)
    a = Fraction(m.group(1)) if m.group(1) else Fraction(0)
    b = Fraction(m.group(3)) * (-1 if m.group(2) == "-" else 1) if m.group(3) else Fraction(0)
    if text.startswith("-") and not m.group(1):
        b = -b
    return float(a) + float(b) * 5 ** 0.5


def cross(v):
    return np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])


def rodrigues(n, ang):
    n = n / np.linalg.norm(n)
    k = cross(n)
    return np.eye(3) + np.sin(ang) * k + (1 - np.cos(ang)) * k @ k


def spinor(n, half):
    n = n / np.linalg.norm(n)
    return np.cos(half) * np.eye(2) - 1j * np.sin(half) * np.einsum("i,ijk->jk", n, SIG)


def block(c, w):
    u = np.zeros((5, 5), complex)
    u[:3, :3], u[3:, 3:] = c, w
    return u


def kind(u):
    if np.allclose(u, np.eye(5), atol=1e-8):
        return "I"
    if np.allclose(u, Z, atol=1e-8):
        return "z"
    return "other"


# ----------------------------------------------------------------------------- geometry from the generators


def frames(H):
    slow, fast = [], []
    for h in H:
        k = -2 * h[:3, :3].imag  # P = (I - v v^T - v.S)/2 and v.S = i [v]_x
        slow.append(np.array([k[2, 1], k[0, 2], k[1, 0]]))
        q = -h[3:, 3:]
        fast.append(np.array([np.trace(s @ q).real for s in SIG]))
    return np.array(slow), np.array(fast)


def geometric_maps(slow):
    """Every orthogonal map of the slow frame onto itself, as port permutations with determinant."""
    dots = slow @ slow.T
    adj = np.isclose(dots, 1 / 5 ** 0.5, atol=1e-9)
    p0, p1 = 0, int(np.flatnonzero(adj[0])[0])
    base = np.column_stack([slow[p0], slow[p1], np.cross(slow[p0], slow[p1])])
    out = {}
    for a in range(12):
        for b in np.flatnonzero(adj[a]):
            for sgn in (1, -1):
                img = np.column_stack([slow[a], slow[b], sgn * np.cross(slow[a], slow[b])])
                o = img @ np.linalg.inv(base)
                if not np.allclose(o @ o.T, np.eye(3), atol=1e-9):
                    continue
                moved = slow @ o.T
                perm = []
                for v in moved:
                    hit = np.flatnonzero(np.all(np.isclose(slow, v, atol=1e-9), axis=1))
                    perm.append(int(hit[0]) if len(hit) == 1 else -1)
                if -1 not in perm:
                    out[tuple(perm)] = (o, int(round(np.linalg.det(o))))
    return out


def icosians():
    q = set()
    for k in range(4):
        for s in (1, -1):
            v = [0.0] * 4
            v[k] = s
            q.add(tuple(v))
    for s in product((0.5, -0.5), repeat=4):
        q.add(s)
    base = (0.0, 0.5, 0.5 / PHI, 0.5 * PHI)
    for perm in permutations(range(4)):
        inv = sum(perm[i] > perm[j] for i in range(4) for j in range(i + 1, 4))
        if inv % 2:
            continue
        for s in product((1, -1), repeat=3):
            v = [0.0] * 4
            signs = iter(s)
            for pos, src in enumerate(perm):
                v[pos] = base[src] * (next(signs) if base[src] else 1)
            q.add(tuple(round(x, 12) + 0.0 for x in v))
    q = sorted(q)
    assert len(q) == 120
    return [x[0] * np.eye(2) - 1j * sum(x[k + 1] * SIG[k] for k in range(3)) for x in q]


# Elements each hedgehog family passes at 72 and 144 degrees (NOTE section 3); the control has no prediction.
PREDICTED = {
    (1, -1.5): {1: lambda v: Z @ v, 2: lambda v: v @ v},
    (1, 3.5): {1: lambda v: Z @ v, 2: lambda v: v @ v},
    (-2, 0.5): {1: lambda v: Z @ v @ v @ v, 2: lambda v: v},
    (3, 0.5): {1: lambda v: Z @ v @ v @ v, 2: lambda v: v},
    (1, 1): {1: lambda v: v, 2: lambda v: v @ v},
}

GALOIS = {round(a, 9): b for a, b in [(1, 1), (-1, -1), (0.5, 0.5), (-0.5, -0.5), (0, 0), (PHI / 2, -0.5 / PHI),
                                      (-0.5 / PHI, PHI / 2), (-PHI / 2, 0.5 / PHI), (0.5 / PHI, -PHI / 2)]}


def antisym(n, k):
    dim = n ** k
    out = np.zeros((dim, dim))
    for perm in permutations(range(k)):
        sign = np.linalg.det(np.eye(k)[list(perm)])
        p = np.zeros((dim, dim))
        for idx in product(range(n), repeat=k):
            src = sum(idx[perm[i]] * n ** (k - 1 - i) for i in range(k))
            dst = sum(idx[i] * n ** (k - 1 - i) for i in range(k))
            p[dst, src] = 1
        out += sign * p
    return out / len(list(permutations(range(k))))


def sym2(n):
    swap = np.zeros((n * n, n * n))
    for a in range(n):
        for b in range(n):
            swap[a * n + b, b * n + a] = 1
    return (np.eye(n * n) + swap) / 2


# ----------------------------------------------------------------------------- runner draws and table


U64 = np.uint64


def splitmix(x):
    """The 64-bit mixer of coupled_run.cpp, vectorised over unsigned arrays (wrap-around arithmetic)."""
    with np.errstate(over="ignore"):
        x = (x ^ (x >> U64(30))) * U64(0xBF58476D1CE4E5B9)
        x = (x ^ (x >> U64(27))) * U64(0x94D049BB133111EB)
    return x ^ (x >> U64(31))


def draws(seed, keys, stream):
    with np.errstate(over="ignore"):
        return splitmix(U64(seed) ^ splitmix(keys + U64(0x9E3779B97F4A7C15))
                        ^ splitmix(np.full(keys.shape, stream, dtype=U64) + U64(0xD1B54A32D192ED03)))


def bounded(seed, keys, stream, bound):
    """Rejection sampling of coupled_run.cpp choice(): accept a word at least 2^64 mod bound, else move the stream."""
    floor = U64((2 ** 64 - bound) % bound)
    out = np.zeros(keys.shape, dtype=np.int64)
    todo = np.ones(keys.shape, dtype=bool)
    k = 0
    while todo.any():
        w = draws(seed, keys, stream + 4096 * k)
        take = todo & (w >= floor)
        out[take] = (w[take] % U64(bound)).astype(np.int64)
        todo &= ~take
        k += 1
    return out


def bernoulli(seed, keys, stream, probability):
    uniform = (draws(seed, keys, stream) >> U64(11)).astype(np.float64) * 2.0 ** -53
    return (uniform < np.clip(probability, 0.0, 1.0)).astype(np.int64)


def detector_table(path):
    """Plus probabilities of tables.bin.gz in the layout read by coupled_run.cpp: magic, five byte tables, doubles."""
    raw = gzip.decompress(Path(path).read_bytes())
    assert raw[:8] == b"RSCPv2\0\0"
    offset = 8 + 20736 + 3600 + 60 + 120 + 1440
    return np.frombuffer(raw, "<f8", count=120 * 157 * 24 * 2, offset=offset).reshape(120, 157, 24, 2)


def method_text_sha256(note):
    text = Path(note).read_text(encoding="utf-8")
    m = re.search(r"^## Method\n.*?(?=^## )", text, flags=re.S | re.M)
    return sha256(m.group(0).encode("utf-8")).hexdigest()


def level_tags(x, path=""):
    if isinstance(x, dict):
        if isinstance(x.get("level"), str):
            yield path, x["level"]
        for k, v in x.items():
            yield from level_tags(v, f"{path}/{k}")
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from level_tags(v, f"{path}[{i}]")


# ----------------------------------------------------------------------------- archive


class Reader:
    def __init__(self, run, owners):
        self.material = Path(run) / "material"
        self.f = {n: open(self.material / n, "rb") for n in
                  ("keys.u64", "rows.u8", "ports.u8", "neighbors.u32", "reverse.u8", "electric.i8", "core-mask.u8")}
        self.owners = owners

    def read(self, name, width, i, count=1):
        f = self.f[name]
        f.seek(width * i)
        return f.read(width * count)

    def key(self, i):
        return int.from_bytes(self.read("keys.u64", 8, i), "little")

    def find(self, key):
        lo, hi = 0, self.owners
        while lo < hi:
            mid = (lo + hi) // 2
            if self.key(mid) < key:
                lo = mid + 1
            else:
                hi = mid
        assert lo < self.owners and self.key(lo) == key
        return lo

    def owner(self, i):
        return dict(key=self.key(i), ports=list(self.read("ports.u8", 3, i)),
                    nb=[int.from_bytes(self.read("neighbors.u32", 12, i)[4 * k: 4 * k + 4], "little") for k in range(3)],
                    rv=list(self.read("reverse.u8", 3, i)))

    def window(self, start, size):
        out = {}
        for name, w in (("keys.u64", 8), ("rows.u8", 48), ("ports.u8", 3), ("neighbors.u32", 12), ("reverse.u8", 3),
                        ("electric.i8", 8), ("core-mask.u8", 1)):
            out[name] = np.frombuffer(self.read(name, w, start, size), "u1").reshape(size, w)
        return out


class Pointed:
    def __init__(self, table_maps, proper_geom):
        self.maps = table_maps
        self.index = {m: k for k, m in enumerate(table_maps)}
        assert set(table_maps) == set(proper_geom)
        self.cache = {}

    def frame(self, mouths, pointer):
        mouths = tuple(sorted(int(m) for m in mouths))
        if max(mouths) >= 12 or pointer >= 12:
            return None
        key = (mouths, int(pointer))
        if key not in self.cache:
            best, hits = None, []
            for g in self.maps:
                if g[pointer] != 0:
                    continue
                label = tuple(sorted(g[p] for p in mouths))
                if best is None or label < best:
                    best, hits = label, [g]
                elif label == best:
                    hits.append(g)
            self.cache[key] = hits[0] if len(hits) == 1 else None
        return self.cache[key]

    def transport(self, fa, fb):
        inv_b = [fb.index(x) for x in range(12)]
        return self.index[tuple(inv_b[fa[p]] for p in range(12))]

    def slot(self, ka, fa, kb, fb):
        return 2 * self.transport(fa, fb) if ka < kb else 2 * self.transport(fb, fa) + 1


# ----------------------------------------------------------------------------- main


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rer", type=Path, default=None, help="RER checkout (default: $RER, else the sibling checkout)")
    ap.add_argument("--run", type=Path, default=None, help="archived run directory (default: $SOURCE)")
    ap.add_argument("--json", type=Path, default=HERE / "spin_isospin.json")
    ap.add_argument("--literature", type=Path, default=HERE.parent / "literature/scripts/subduction.py")
    ap.add_argument("--no-literature", action="store_true")
    args = ap.parse_args()
    if args.rer is None:
        env = os.environ.get("RER")
        args.rer = Path(env) if env else Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality"
    args.rer = args.rer.resolve()
    if args.run is None:
        if not os.environ.get("SOURCE"):
            raise SystemExit("pass --run or set SOURCE to the observations/level202-r13952 directory of the campaign")
        args.run = Path(os.environ["SOURCE"])
    sys.path.insert(0, str(args.rer))
    from model.candidate_laws.reciprocal_seam.electric import swap_term
    from model.candidate_laws.reciprocal_seam_v4.charts import _entries, booked_generators
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    exp = json.loads(args.json.read_text())
    H = np.asarray(booked_generators())
    slow, fast = frames(H)
    same("slow frame unit", True, bool(np.allclose(np.linalg.norm(slow, axis=1), 1)))
    same("fast frame unit", True, bool(np.allclose(np.linalg.norm(fast, axis=1), 1)))
    opp = [int(np.argmin(slow @ slow[p])) for p in range(12)]

    # ------------------------------------------------------------- symmetry
    geo = geometric_maps(slow)
    same("orthogonal maps of the frame", exp["symmetry"]["automorphisms"], len(geo))
    proper_geo = {m for m, (_, d) in geo.items() if d == 1}
    table = [m for m, _ in _entries()]
    words = [ws for _, ws in _entries()]
    pointed = Pointed(table, proper_geo)
    dots = slow @ slow.T
    dist = np.select([np.isclose(dots, 1), np.isclose(dots, 5 ** -0.5), np.isclose(dots, -(5 ** -0.5))], [0, 1, 2], 3)
    gram = {}
    for p in range(12):
        for q in range(12):
            gram.setdefault(int(dist[p, q]), set()).add(round(np.trace(H[p][:3, :3] @ H[q][:3, :3]).real, 9))
    for d, vals in gram.items():
        same(f"gram class {d} single valued", True, len(vals) == 1)
        close(f"gram value {d}", q5(exp["symmetry"]["gram_tr_PpPq_by_cell_distance"][str(d)][0]), next(iter(vals)))

    def solve(perm):
        rows = [np.kron(np.eye(5), H[p].T) - np.kron(H[perm[p]], np.eye(5)) for p in range(12)]
        return null_space(np.concatenate(rows), rcond=1e-10)

    dims = Counter()
    elements = []
    for perm, (o, det) in sorted(geo.items()):
        ns = solve(perm)
        dims[(det, ns.shape[1])] += 1
        if det == 1:
            # colour and weak parts of the solution space
            cols = [ns[:, k].reshape(5, 5) for k in range(ns.shape[1])]
            c = max(cols, key=lambda m: np.abs(m[:3, :3]).sum())[:3, :3]
            w = max(cols, key=lambda m: np.abs(m[3:, 3:]).sum())[3:, 3:]
            c = c / c.flat[np.argmax(abs(c))] * o.flat[np.argmax(abs(c))]
            w = w / np.sqrt(np.linalg.det(w))
            same("colour solution is the frame rotation", True, bool(np.allclose(c, o, atol=1e-8)))
            elements += [(perm, o, w), (perm, o, -w)]
    same("intertwiner dimensions", {"proper": 2, "improper": 0},
         {"proper" if d == 1 else "improper": n for (d, n) in dims})
    same("experiment numerical dimensions", exp["symmetry"]["numerical_full_5x5_complex_dimensions"],
         {"proper" if d == 1 else "improper": n for (d, n) in dims})
    commutant = solve(tuple(range(12))).shape[1]
    same("commutant dimension", 2, commutant)
    same("experiment commutant", [exp["symmetry"]["commutant"]["colour_real_dim"], exp["symmetry"]["commutant"]["weak_real_dim"]], [1, 1])
    # m1: S1 concerns unitary U. Antiunitary V K with V H_p^* = H_pi(p) V, column-major: ((H_p^*)^T kron I - I kron H_pi(p)).
    anti = Counter()
    for perm, (o, det) in sorted(geo.items()):
        rows = [np.kron(H[p].conj().T, np.eye(5)) - np.kron(np.eye(5), H[perm[p]]) for p in range(12)]
        anti["proper" if det == 1 else "improper"] = max(anti["proper" if det == 1 else "improper"],
                                                         null_space(np.concatenate(rows), rcond=1e-10).shape[1])
        if det == -1:
            same(f"antiunitary intertwiners exist for improper map {perm}", True,
                 null_space(np.concatenate(rows), rcond=1e-10).shape[1] == 2)
    au = exp["symmetry"]["antiunitary"]
    same("antiunitary dimensions", {"proper": 0, "improper": 2}, dict(anti))
    same("experiment antiunitary dimensions", au["numerical_full_5x5_complex_dimensions"], dict(anti))
    kramers = block(np.eye(3), SIG[1])
    same("(I3 + sigma_y)K maps H_p to H_opp(p)", au["kramers_operator_maps_H_p_to_H_opp_p"],
         all(np.allclose(kramers @ H[p].conj() @ kramers.conj().T, H[opp[p]], atol=1e-12) for p in range(12)))
    rng = np.random.default_rng(20261214)
    phases = rng.uniform(-pi, pi, size=(25, 2))
    same("(M K)^2 = M M^* = z for random block phases", au["square_is_z_for_every_tested_pair_of_block_phases"],
         all(np.allclose((block(np.exp(1j * a) * np.eye(3), np.exp(1j * b) * SIG[1])
                          @ block(np.exp(1j * a) * np.eye(3), np.exp(1j * b) * SIG[1]).conj()), Z, atol=1e-12)
             for a, b in phases))
    same("the antipodal map is improper", au["antipodal_map_is_improper"], geo[tuple(opp)][1] == -1)
    mats = [block(o, w) for _, o, w in elements]
    ico = icosians()
    weak_set = [w for _, _, w in elements]

    def mkey(m):
        return tuple(np.round(np.concatenate([np.ravel(m).real, np.ravel(m).imag]), 6) + 0.0)

    pools = {}

    def in_set(m, pool):
        if id(pool) not in pools:
            pools[id(pool)] = {mkey(x) for x in pool}
        return mkey(m) in pools[id(pool)]

    conj = None
    for cand in [np.eye(2)] + [spinor(np.eye(3)[k], pi / 4) for k in range(3)] + [spinor(np.eye(3)[k], -pi / 4) for k in range(3)]:
        if all(in_set(cand @ x @ cand.conj().T, weak_set) for x in ico):
            conj = cand
            break
    same("weak blocks are the standard icosians (up to a fixed octahedral frame turn)", True, conj is not None)
    closed_ok = all(in_set(a @ b, mats) for a in mats[::7] for b in mats)
    same("closure", True, closed_ok)
    q0 = [np.trace(w).real / 2 for _, _, w in elements]
    same("class sizes", exp["symmetry"]["two_i"]["class_sizes"], sorted(Counter(round(x, 9) + 0.0 for x in q0).values()))
    half_turns = [m for m in proper_geo if m != tuple(range(12)) and tuple(m[m[p]] for p in range(12)) == tuple(range(12))]
    nonsplit = all(np.allclose(mats[k] @ mats[k], Z, atol=1e-8) for k, (perm, _, _) in enumerate(elements) if perm in half_turns)
    same("non-split", exp["symmetry"]["non_split"]["every_lift_squares_to_z"], nonsplit)
    same("half-turns", exp["symmetry"]["non_split"]["half_turns"], len(half_turns))
    # m2: S4 holds inside 2I; G has other involutions, and the non-split step goes through [G, G] = [2I, 2I].
    ns = exp["symmetry"]["non_split"]
    where = {mkey(m): k for k, m in enumerate(mats)}
    inverse = [where[mkey(m.conj().T)] for m in mats]
    comm = {where[mkey(mats[a] @ mats[b] @ mats[inverse[a]] @ mats[inverse[b]])] for a in range(120) for b in range(120)}
    grown, frontier = set(comm), list(comm)
    while frontier:
        x = frontier.pop()
        for c in comm:
            y = where[mkey(mats[x] @ mats[c])]
            if y not in grown:
                grown.add(y)
                frontier.append(y)
    same("commutator subgroup of 2I", ns["commutator_subgroup_order"], len(grown))
    invol = [k for k, m in enumerate(mats) if np.allclose(m @ m, np.eye(5), atol=1e-8) and not np.allclose(m, np.eye(5), atol=1e-8)]
    same("involutions in 2I", ns["involutions_in_2I"], len(invol))
    same("the involution of 2I is z", True, len(invol) == 1 and bool(np.allclose(mats[invol[0]], Z, atol=1e-8)))
    same("involutions in A5", ns["involutions_in_A5"], len(half_turns))
    k_half = next(k for k, (perm, _, _) in enumerate(elements) if perm in half_turns)
    twisted = mats[k_half].copy()
    twisted[3:, 3:] *= 1j
    same("G lift with weak phase i squares to I", ns["G_lift_with_weak_phase_i_squares_to_identity"],
         bool(np.allclose(twisted @ twisted, np.eye(5), atol=1e-10))
         and all(np.allclose(twisted @ H[p] @ twisted.conj().T, H[elements[k_half][0][p]], atol=1e-10) for p in range(12)))
    flip = np.diag([-1, -1, -1, 1, 1]).astype(complex)
    same("-I3 + I2 is an involution of G", ns["G_contains_the_involution_minus_I3_plus_I2"],
         bool(np.allclose(flip @ flip, np.eye(5))) and all(np.allclose(flip @ H[p] @ flip, H[p]) for p in range(12)))
    charge = np.diag([1, 1, 1, 0, -3]) / 3
    same("lifts commuting with charge", exp["symmetry"]["two_i"]["elements_commuting_with_charge"],
         sum(np.allclose(m @ charge, charge @ m, atol=1e-9) for m in mats))
    # The weak block rotates the fast frame by the same port permutation as the colour block rotates the slow frame.
    lock = True
    for perm, o, w in elements:
        r_fast = np.array([[np.trace(SIG[a] @ w @ SIG[b] @ w.conj().T).real / 2 for b in range(3)] for a in range(3)])
        lock &= bool(np.allclose(fast @ r_fast.T, fast[list(perm)], atol=1e-8))
        lock &= bool(np.allclose(slow @ o.T, slow[list(perm)], atol=1e-8))
    same("locked through one permutation", exp["symmetry"]["locking"]["both_through_one_permutation"], lock)
    same("Galois locking", exp["symmetry"]["locking"]["R_fast_equals_galois_of_R_slow_on_all_120"], lock)

    # ------------------------------------------------------------- J content
    lit = None
    if not args.no_literature:
        if not args.literature.exists():
            raise SystemExit(f"literature script missing: {args.literature} (pass --no-literature to skip)")
        with contextlib.redirect_stdout(io.StringIO()):
            lit = runpy.run_path(str(args.literature))
    if lit is None:
        raise SystemExit("the J table check needs the literature character table")
    classes, T, chi_j = lit["classes"], lit["T"], lit["chi_j"]
    cls_q0 = [np.cos(c[2] / 2) for c in classes]
    sizes_lit = np.array([c[1] for c in classes])

    def cls(x):
        hit = [k for k, y in enumerate(cls_q0) if abs(x - y) < 1e-7]
        assert len(hit) == 1
        return hit[0]

    lowest = {}
    for name in T:
        for twoj in range(31):
            ch = np.array([chi_j(twoj / 2, c[2]) for c in classes])
            if round((sizes_lit * ch * T[name]).sum() / 120) > 0:
                lowest[name] = twoj
                break
    for prem in ("i_slow_frame_is_space", "ii_fast_frame_is_space"):
        same(f"lowest j {prem}", exp["j_content"]["lowest_j_of_each_irrep"][prem],
             {k: (str(v // 2) if v % 2 == 0 else f"{v}/2") for k, v in lowest.items()})
    a2_3, a3_3, a2_2, s2_2 = antisym(3, 2), antisym(3, 3), antisym(2, 2), sym2(2)
    reps = {
        "vacancy": lambda o, w: np.eye(1),
        "colour single": lambda o, w: o,
        "weak single": lambda o, w: w,
        "up-type pair, Lambda^2(colour)": lambda o, w: a2_3 @ np.kron(o, o),
        "down, weak x Lambda^2(colour)": lambda o, w: np.kron(w, a2_3 @ np.kron(o, o)),
        "anti-up, weak x colour": lambda o, w: np.kron(w, o),
        "three-colour singlet, Lambda^3(colour)": lambda o, w: a3_3 @ np.kron(np.kron(o, o), o),
        "W content, Lambda^3(colour) x Sym^2(weak)": lambda o, w: np.kron(a3_3 @ np.kron(np.kron(o, o), o), s2_2 @ np.kron(w, w)),
        "weak pair singlet, Lambda^2(weak)": lambda o, w: a2_2 @ np.kron(w, w),
        "weak pair triplet, Sym^2(weak)": lambda o, w: s2_2 @ np.kron(w, w),
    }
    zidx = next(k for k, m in enumerate(mats) if np.allclose(m, Z, atol=1e-8))
    z_obj = {}
    for row in exp["j_content"]["objects"]:
        f = reps[row["object"]]
        chars = [np.trace(f(o, w)) for _, o, w in elements]
        dim = chars[next(k for k, m in enumerate(mats) if np.allclose(m, np.eye(5), atol=1e-8))].real
        same(f"dimension {row['object']}", int(row["dimension"]), int(round(dim)))
        z_obj[row["object"]] = int(round(chars[zidx].real / dim))
        same(f"z {row['object']}", row["z"], z_obj[row["object"]])
        for prem in ("i_slow_frame_is_space", "ii_fast_frame_is_space"):
            spin_q0 = [GALOIS[round(x, 9)] if prem.startswith("i_") else x for x in q0]
            per = {}
            for x, c in zip(spin_q0, chars):
                per.setdefault(cls(x), set()).add(round(c.real, 7))
            same(f"class function {row['object']} {prem}", True, all(len(v) == 1 for v in per.values()))
            vec = np.array([next(iter(per[k])) for k in range(len(classes))])
            dec = {k: int(round((sizes_lit * vec * T[k]).sum() / 120)) for k in T}
            same(f"irreps {row['object']} {prem}", row[prem]["irreps"], {k: v for k, v in dec.items() if v})

    # ------------------------------------------------------------- continuous
    V = [expm(-1j * 2 * pi / 5 * H[opp[p]]) @ expm(1j * 2 * pi / 5 * H[p]) for p in range(12)]
    cont = exp["continuous"]
    for p in range(12):
        v, w = slow[p], fast[p]
        row = cont["short_lifts_by_port"][p]
        cands = [m for m in mats if np.allclose(m[:3, :3], rodrigues(v, 2 * pi / 5), atol=1e-8)]
        slow72 = [m for m in cands if abs(GALOIS[round(np.trace(m[3:, 3:]).real / 2, 9)] - np.cos(pi / 5)) < 1e-8]
        same(f"slow 72 short lift port {p}", row["slow_72_short_lift_is_zV"], len(slow72) == 1 and np.allclose(slow72[0], Z @ V[p]))
        f72 = [m for m in mats if np.allclose(m[3:, 3:], spinor(w, pi / 5), atol=1e-8)]
        same(f"fast 72 port {p}", row["fast_72_short_lift_is_zV3"], len(f72) == 1 and np.allclose(f72[0], Z @ V[p] @ V[p] @ V[p]))
        f144 = [m for m in mats if np.allclose(m[3:, 3:], spinor(w, 2 * pi / 5), atol=1e-8)]
        same(f"fast 144 port {p}", row["fast_144_short_lift_is_V"], len(f144) == 1 and np.allclose(f144[0], V[p]))
        same(f"V^5 port {p}", row["V_fifth_power"], kind(np.linalg.matrix_power(V[p], 5)))
        same(f"(zV)^5 port {p}", row["zV_fifth_power"], kind(np.linalg.matrix_power(Z @ V[p], 5)))
    for row in cont["families"]["rows"]:
        c = row["weak_rate_c"]
        at72, end = set(), set()
        for p in range(12):
            m = block(rodrigues(slow[p], 2 * pi / 5), spinor(fast[p], c * 2 * pi / 5))
            at72.add("V_p" if np.allclose(m, V[p], atol=1e-8) else ("zV_p" if np.allclose(m, Z @ V[p], atol=1e-8) else "other"))
            end.add(kind(block(rodrigues(slow[p], 2 * pi), spinor(fast[p], c * 2 * pi))))
        same(f"family c={c} at 72", row["passes_at_72_through"], sorted(at72))
        same(f"family c={c} at 360", row["value_at_full_slow_turn"], sorted(end))
    for name, rows in cont["hedgehog_families"]["rows"].items():
        for row in rows:
            a, b = row["colour_rate"], row["weak_rate"]
            locked, full = True, set()
            for p in range(12):
                for k in range(1, 6):
                    t = k * 2 * pi / 5
                    locked &= in_set(block(rodrigues(slow[p], a * t), spinor(fast[p], b * t)), mats)
                full.add(kind(block(rodrigues(slow[p], a * 2 * pi), spinor(fast[p], b * 2 * pi))))
            same(f"hedgehog {name} {a},{b} locked", row["locked_at_every_multiple_of_72_degrees"], bool(locked))
            same(f"hedgehog {name} {a},{b} full turn", row["full_spatial_turn"], sorted(full))

            def member(t, p):
                return in_set(block(rodrigues(slow[p], a * t), spinor(fast[p], b * t)), mats)

            multiples = [k for k in range(1, 6) if all(member(k * 2 * pi / 5, p) for p in range(12))]
            same(f"hedgehog {name} {a},{b} multiples of 72 in G", row["multiples_of_72_degrees_in_G"], multiples)
            # the colour block permutes the ports only where a t is a multiple of 72 degrees
            same(f"hedgehog {name} {a},{b} port-permuting angles", row["port_permuting_angles_tested"], 5 * abs(a))
            angles = [round(k * 72 / abs(a), 6) for k in range(1, 5 * abs(a) + 1)
                      if any(member(k * 2 * pi / 5 / abs(a), p) for p in range(12))]
            same(f"hedgehog {name} {a},{b} angles in G", row["angles_in_G_on_some_axis_degrees"], angles)
            predicted = PREDICTED.get((a, b))
            got = None
            if predicted is not None:
                got = all(np.allclose(block(rodrigues(slow[p], a * k * 2 * pi / 5), spinor(fast[p], b * k * 2 * pi / 5)),
                                      predicted[k](V[p]), atol=1e-8) for p in range(12) for k in (1, 2))
            same(f"hedgehog {name} {a},{b} predicted elements at 72 and 144", row["passes_through_predicted_elements"], got)
            same(f"hedgehog {name} {a},{b} only multiples of 72", row["in_G_only_at_multiples_of_72_degrees"],
                 all(abs(d / 72 - round(d / 72)) < 1e-9 for d in angles))
            same(f"hedgehog {name} {a},{b} outside G at 36", row["not_a_symmetry_at_36_degrees"],
                 not any(member(pi / 5, p) for p in range(12)))
            same(f"hedgehog {name} {a},{b} full turn z^(2b)", row["full_turn_is_z_to_the_2b"],
                 sorted(full) == ["z" if round(2 * b) % 2 else "I"])
            if name.startswith("control"):
                same("control a = 1, b = 1/2: outside G at 72-288 degrees, z at 360", True,
                     (a, b) == (1, 0.5) and multiples == [5] and sorted(full) == ["z"])
    pair_pi = [block(rodrigues(slow[p], pi), spinor(fast[p], pi)) for p in range(12)]
    same("continuous pair weak -1 at pi", cont["families"]["continuous_pair_at_theta_pi"]["weak_block_minus_one_on_all_axes"],
         all(np.allclose(m[3:, 3:], -np.eye(2)) for m in pair_pi))
    permuted = [all(any(np.allclose(m @ H[q] @ m.conj().T, H[r], atol=1e-8) for r in range(12)) for q in range(12))
                for m in pair_pi]
    same("continuous pair permutes ports at pi", cont["families"]["continuous_pair_at_theta_pi"]["ports_permuted_on_any_axis"],
         any(permuted))

    # ------------------------------------------------------------- statistics
    lift_short = []
    for ws in words:
        sw = min(ws, key=lambda x: (len(x), x))
        u = np.eye(5, dtype=complex)
        for p in sw:
            u = V[p] @ u
        lift_short.append(u)

    def lift_slot(slot):
        u = lift_short[slot // 2]
        return u.conj().T if slot % 2 else u

    st = exp["statistics"]
    for lab in (1, 4, 5):
        t = swap_term(lab, lab, 0)
        s = Sector([(0, 1)], {0: lab, 1: lab}, [0])
        got = dict(label=lab, words=len(s.words), swap_fixes_word=(t.left, t.right, t.flux) == (lab, lab, 0) and len(s.words) == 1,
                   sign=1)
        same(f"swap label {lab}", next(r for r in st["registered_exchange"]["identical_labels"] if r["label"] == lab), got)
    # m4: X1 follows from the declared swap S|a,b,E> = |b,a,E + q(b) - q(a)> for every label; a code defect could fail it.
    same("swap fixes identical labels for every label 0-6 and flux -6..6", True,
         all((t.left, t.right, t.flux) == (lab, lab, f) for lab in range(7) for f in range(-6, 7)
             for t in [swap_term(lab, lab, f)]))
    try:
        Sector([(0, 1), (1, 2), (2, 0)], {0: 4, 1: 0, 2: 0}, [0, 0, 0])
        rejected = False
    except ValueError:
        rejected = True
    same("face cycle rejected", st["registered_exchange"]["face_cycle_rejected_by_sector"], rejected)

    # m5, test (a): the registered generator equals the SPEC formula sum E^2/108 + g sum_{e in M} (I - S_e) with
    # S_e|a,b,E> = |b,a,E + q(b) - q(a)>, built here from the words and fluxes, on single edges and priority layers.
    qthirds = (0, 1, 1, 1, 0, -3)
    rel = [(((0, 1), (1, 2)), {0: lab, 1: 0, 2: 0}, (0, 0)) for lab in (1, 2, 3, 4, 5)] + [
        (((0, 1), (1, 2)), {0: 4, 1: 1, 2: 0}, (0, 0)),
        (((0, 1), (1, 2)), {0: 5, 1: 2, 2: 3}, (1, -2)),
        (((0, 1), (0, 2), (0, 3)), {0: 1, 1: 4, 2: 5, 3: 0}, (0, 1, -1)),
        (((0, 1), (1, 2), (1, 3), (3, 4)), {0: 1, 1: 2, 2: 4, 3: 5, 4: 0}, (2, -1, 0, 3))]
    worst, n_words, shifts_ok, labels_kept = 0.0, 0, True, True
    for edges, labels, flux in rel:
        s = Sector(list(edges), labels, list(flux))
        pos = {w: k for k, w in enumerate(s.words)}
        n = len(s.words)
        perm_mats = []
        for k, (a, b) in enumerate(s.edges):
            i, j = s.owners.index(a), s.owners.index(b)
            pm = np.zeros((n, n))
            for x, (w, f) in enumerate(zip(s.words, s.fluxes)):
                out = list(w)
                out[i], out[j] = w[j], w[i]
                y = pos[tuple(out)]
                want = list(f)
                want[k] = f[k] + qthirds[w[j]] - qthirds[w[i]]
                shifts_ok &= list(s.fluxes[y]) == want
                labels_kept &= sorted(out) == sorted(w)
                pm[y, x] = 1
            perm_mats.append(pm)
        diag = np.diag([sum(e * e for e in f) / 108 for f in s.fluxes])
        for active in [(k,) for k in range(len(s.edges))] + [tuple(layer) for layer in s.layers]:
            spec = diag + pi / 4 * (len(active) * np.eye(n) - sum(perm_mats[k] for k in active))
            worst = max(worst, float(np.abs(spec - s._generator(list(active))).max()))
        n_words += n
    ta = st["lift_status"]["test_a"]
    same("test (a) sectors", ta["sectors"], len(rel))
    same("test (a) words", ta["words"], n_words)
    same("test (a) swap shifts the flux by q(b) - q(a)", True, shifts_ok)
    same("test (a) swap carries label values unchanged", True, labels_kept)
    same("test (a) generator equals the SPEC formula", True, worst < 1e-12 and ta["largest_difference"] < 1e-12)
    uses_chart = not worst < 1e-12
    same("registered term uses a chart", st["lift_status"]["registered_term_uses_chart"], uses_chart)
    m15 = table[15]
    same("map 15", st["booked_chart"]["map_15"], list(m15))
    u15 = lift_short[15]
    same("u15 squared", st["booked_chart"]["shortest_squared"], kind(u15 @ u15))
    same("adjoint is z u15", st["booked_chart"]["adjoint_equals_z_times_shortest"], bool(np.allclose(u15.conj().T, Z @ u15)))
    orders = Counter()
    inv_idx = [table.index(tuple(m.index(x) for x in range(12))) for m in table]
    for g, m in enumerate(table):
        order = next(n for n in range(1, 7) if all(_pw(m, n)[x] == x for x in range(12)))
        arch = kind(lift_slot(2 * g + 1) @ lift_slot(2 * g))
        sw = kind(lift_short[inv_idx[g]] @ lift_short[g])
        orders[f"order {order}: archived rule {arch}, same-word rule {sw if sw != 'other' else '?'}"] += 1
    same("round trips by map order", st["booked_chart"]["round_trip_by_map_order"], dict(sorted(orders.items())))

    # M1: the two deposited words of each map give its two lifts, which differ by z. Under any rule whose reverse step is
    # the inverse the contact round trip is I for every map and either lift, and that rule stays inside the deposited
    # lifts: the inverse of each lift is a lift of the inverse map. The archived rule is such a rule.
    lift_other, two_lifts = [], True
    for g, ws in enumerate(words):
        us = []
        for wd in ws:
            u = np.eye(5, dtype=complex)
            for p in wd:
                u = V[p] @ u
            us.append(u)
        k_short = min(range(len(ws)), key=lambda k: (len(ws[k]), ws[k]))
        lift_other.append(us[1 - k_short])
        two_lifts &= len(ws) == 2 and bool(np.allclose(us[1 - k_short], Z @ lift_short[g], atol=1e-9))
    same("two deposited lifts per map, differing by z", True, two_lifts)
    rules = st["rules"]
    same("archived rule is inverse-consistent on all 60 maps", rules["archived"]["inverse_consistent_on_all_60_maps"],
         all(kind(lift_slot(2 * g + 1) @ lift_slot(2 * g)) == "I" for g in range(60)))
    either = True
    for g in range(60):
        h = inv_idx[g]
        for e in (lift_short[g], lift_other[g]):
            back = np.linalg.inv(e)
            either &= any(np.allclose(back, x, atol=1e-9) for x in (lift_short[h], lift_other[h]))
            either &= kind(back @ e) == "I"
    same("contact round trip I for every map and either lift under an inverse-consistent rule",
         rules["round_trip_is_identity_for_either_lift_under_any_inverse_consistent_rule"], either)
    same("same-word rule: maps whose backtracking path returns z", rules["same_word"]["maps_whose_backtracking_path_returns_z"],
         sum(kind(lift_short[inv_idx[g]] @ lift_short[g]) == "z" for g in range(60)))
    same("same-word rule is a supplied alternative", [rules["same_word"]["scope"], rules["same_word"]["status"]],
         ["no observer (supplied)", "supplied alternative rule"])

    # Test (c): the two lifts of the booked half-turn have equal rotation angles in every frame, both are words of
    # vertex turns, and the weak phase path, which commutes with every H_p, joins them inside G.
    tc = st["lift_status"]["test_c"]
    pair15 = (lift_short[15], lift_other[15])
    q0_15 = [np.trace(e[3:, 3:]).real / 2 for e in pair15]
    fast_angles = [round(degrees(2 * acos(max(-1.0, min(1.0, x)))), 6) for x in q0_15]
    slow_angles = [round(degrees(2 * acos(max(-1.0, min(1.0, GALOIS[round(x, 9)])))), 6) for x in q0_15]
    colour_angles = [round(degrees(acos(max(-1.0, min(1.0, (np.trace(e[:3, :3]).real - 1) / 2)))), 6) for e in pair15]
    same("test (c) SU(2) angle, fast frame", tc["su2_angle_degrees_fast_frame"], fast_angles)
    same("test (c) SU(2) angle, slow frame (premise i)", tc["su2_angle_degrees_slow_frame_premise_i"], slow_angles)
    same("test (c) colour rotation angle", tc["colour_rotation_angle_degrees"], colour_angles)
    both_words = len(words[15]) == 2 and not np.allclose(pair15[0], pair15[1], atol=1e-9)
    same("test (c) both lifts are words of vertex turns", tc["both_lifts_are_words_of_vertex_turns"], both_words)
    phase_path = [block(np.eye(3), np.exp(1j * t) * np.eye(2)) for t in np.linspace(0, pi, 9)]
    joined = (bool(np.allclose(pair15[1], phase_path[-1] @ pair15[0], atol=1e-9)) and kind(phase_path[-1]) == "z"
              and all(np.allclose(m @ H[p], H[p] @ m, atol=1e-12) for m in phase_path for p in range(12)))
    same("test (c) joined inside G by the weak phase path", tc["joined_inside_G_by_the_weak_phase_path"], joined)
    continuity_selects = (len(set(fast_angles)) > 1 or len(set(slow_angles)) > 1 or len(set(colour_angles)) > 1
                          or not both_words or not joined)
    same("continuity selects a lift", st["lift_status"]["continuity_selects_lift"], continuity_selects)

    rd = Reader(args.run, 296040529)
    history = json.loads((HERE.parents[3] / "docs/LSS/data/reciprocal_seam_v4/long_13952.json").read_bytes())
    triple_desc, triple_flux, charts_reproduced = Counter(), Counter(), 0
    for k, ex in enumerate(history["examples"]):
        a, h, b = ex["owners"]
        _, sa, pa, _, tb, pb = ex["gate"]
        ra, rb = rd.find(a), rd.find(b)
        oa, ob = rd.owner(ra), rd.owner(rb)
        chart = rd.read("rows.u8", 48, ra)[24]
        fa, fb = pointed.frame(oa["ports"], pa), pointed.frame(ob["ports"], pb)
        slot = pointed.slot(a, fa, b, fb)
        back = pointed.slot(b, fb, a, fa)
        g = pointed.transport(fa, fb)
        row = st["triples"][k]
        same(f"triple {k} chart", row["chart_archived"], int(chart))
        same(f"triple {k} recomputed", row["chart_recomputed"], slot)
        charts_reproduced += slot == int(chart)
        same(f"triple {k} map", row["map_index"], g)
        same(f"triple {k} round trip archived", row["contact_round_trip"]["archived_rule"], kind(lift_slot(back) @ lift_slot(slot)))
        same(f"triple {k} round trip same word", row["contact_round_trip"]["same_word_rule"],
             kind(lift_short[pointed.transport(fb, fa)] @ lift_short[g]))
        for side, (r0, s0) in enumerate(((ra, sa), (rb, tb))):
            path, i, s = [], r0, s0
            closed = False
            for _ in range(8):
                o = rd.owner(i)
                j, t = o["nb"][s], o["rv"][s]
                oj = rd.owner(j)
                path.append((o, oj, s, t))
                i, s = j, (t + 1) % 3
                if (i, s) == (r0, s0):
                    closed = True
                    break
            face = st["faces"][2 * k + side]
            same(f"face {k}/{side} closed", face["walk"], "closed" if closed else "open")
            hol_a, hol_s, perm, pattern = np.eye(5, dtype=complex), np.eye(5, dtype=complex), list(range(12)), ""
            face_maps = set()
            for o, oj, s, t in path:
                fu, fv = pointed.frame(o["ports"], o["ports"][s]), pointed.frame(oj["ports"], oj["ports"][t])
                g = pointed.transport(fu, fv)
                sl = pointed.slot(o["key"], fu, oj["key"], fv)
                hol_a = lift_slot(sl) @ hol_a
                hol_s = lift_short[g] @ hol_s
                perm = [table[g][x] for x in perm]
                pattern += "+" if o["key"] < oj["key"] else "-"
                face_maps.add(g)
            same(f"face {k}/{side} length", face["length"], len(path))
            same(f"face {k}/{side} pattern", face["key_pattern"], pattern)
            same(f"face {k}/{side} port identity", face["port_map_identity"], perm == list(range(12)))
            same(f"face {k}/{side} archived", face["holonomy_archived"], kind(hol_a))
            same(f"face {k}/{side} same word", face["holonomy_same_word"], kind(hol_s))
            # M1: the archived face holonomy is z^(d + n/2), d the descending key steps, on a face of one half-turn map
            d = pattern.count("-")
            flux = None
            if len(face_maps) == 1 and table[next(iter(face_maps))] in half_turns and len(path) % 2 == 0:
                power = d + len(path) // 2
                flux = dict(power=power, holds=bool(np.allclose(hol_a, np.linalg.matrix_power(Z, power), atol=1e-8)))
            same(f"face {k}/{side} descending steps", face["descending_steps"], d)
            same(f"face {k}/{side} flux z^(d + n/2)", face["face_flux"], flux)
            triple_desc[str(d)] += 1
            triple_flux["holds" if flux and flux["holds"] else ("fails" if flux else "not a face of one half-turn map")] += 1

    same("face summary: descending steps", st["face_summary"]["descending_steps"], dict(sorted(triple_desc.items())))
    same("face summary: flux z^(d + n/2)", st["face_summary"]["face_flux_z_to_d_plus_half_length"], dict(triple_flux))
    lf = st["lift_status"]["face_flux"]
    same("lift status: descending steps on the triple faces", lf["descending_steps_on_the_triple_faces"],
         dict(sorted(triple_desc.items())))
    same("lift status: flux on the triple faces", lf["triple_faces"], dict(triple_flux))

    booked, window_flux = [], []
    slot_tot, map_tot, window_charts = Counter(), Counter(), 0
    for wexp, start in zip(st["window_census"]["windows"], (0, 296040529 - 65536)):
        size = 65536
        win = rd.window(start, size)
        keys = win["keys.u64"].view("<u8").ravel()
        rows, ports, rev = win["rows.u8"], win["ports.u8"], win["reverse.u8"]
        nb = win["neighbors.u32"].view("<u4").astype(np.int64) - start
        el = win["electric.i8"].view("i1")
        core = win["core-mask.u8"].ravel()
        counts, n = Counter(), 0
        for i in np.flatnonzero((rows[:, 2] == 1) & (rows[:, 22] == 1) & (core == 1)):
            i = int(i)
            s = int(rows[i, 23])
            j = int(nb[i, s])
            if not (0 <= j < size and core[j] and rows[j, 0] == rows[j, 1] == 0):
                continue
            t = int(rev[i, s])
            q = int(el[i, 5])
            fa, fb = pointed.frame(ports[i], ports[i, s]), pointed.frame(ports[j], ports[j, t])
            sl = pointed.slot(int(keys[i]), fa, int(keys[j]), fb)
            if sl != int(rows[i, 24]):
                same(f"window {start} chart at row {i}", int(rows[i, 24]), sl)
            window_charts += sl == int(rows[i, 24])
            counts[f"q={q}, map {pointed.transport(fa, fb)}, slot {sl}"] += 1
            slot_tot[sl] += 1
            map_tot[pointed.transport(fa, fb)] += 1
            booked.append((int(keys[i]), sl, *(int(x) for x in rows[i, 29:33])))
            n += 1
        same(f"window {start} bookings", wexp["bookings"], n)
        same(f"window {start} counts", wexp["charge_map_slot_counts"], dict(sorted(counts.items(), key=lambda kv: _ck(kv[0]))))
        walks, faces, wflux = Counter(), Counter(), Counter()
        for i in range(size):
            for s in range(3):
                path, a, b, ok = [], i, s, False
                for _ in range(8):
                    j, t = int(nb[a, b]), int(rev[a, b])
                    if not (0 <= j < size) or t > 2 or int(nb[j, t]) != a or int(rev[j, t]) != b:
                        break
                    path.append((a, b, j, t))
                    a, b = j, (t + 1) % 3
                    if (a, b) == (i, s):
                        ok = True
                        break
                if not ok:
                    walks["open or leaves the window"] += 1
                    continue
                if (i, s) != min((x, y) for x, y, _, _ in path):
                    continue
                hol_a, hol_s, asc, maps = np.eye(5, dtype=complex), np.eye(5, dtype=complex), 0, Counter()
                good = True
                for x, y, j, t in path:
                    fx, fj = pointed.frame(ports[x], ports[x, y]), pointed.frame(ports[j], ports[j, t])
                    if fx is None or fj is None:
                        good = False
                        break
                    g = pointed.transport(fx, fj)
                    sl = pointed.slot(int(keys[x]), fx, int(keys[j]), fj)
                    hol_a = lift_slot(sl) @ hol_a
                    hol_s = lift_short[g] @ hol_s
                    asc += int(keys[x]) < int(keys[j])
                    maps[g] += 1
                if not good:
                    walks["closed, ambiguous or missing pointed frame"] += 1
                    continue
                walks["closed"] += 1
                ka, ks = kind(hol_a), kind(hol_s)
                faces[f"{len(path)} steps, maps {','.join(f'{g}x{c}' for g, c in sorted(maps.items()))}, {asc} ascending: "
                      f"archived rule {ka}, same-word rule {ks}"] += 1
                if len(maps) == 1 and table[next(iter(maps))] in half_turns and len(path) % 2 == 0:
                    power = len(path) - asc + len(path) // 2
                    wflux["holds" if np.allclose(hol_a, np.linalg.matrix_power(Z, power), atol=1e-8) else "fails"] += 1
                else:
                    wflux["not a face of one half-turn map"] += 1
        same(f"window {start} walks", wexp["faces"]["walks"], dict(sorted(walks.items())))
        same(f"window {start} faces", wexp["faces"]["faces"], dict(sorted(faces.items())))
        same(f"window {start} face flux z^(d + n/2)", wexp["faces"]["face_flux_z_to_d_plus_half_length"], dict(wflux))
        window_flux.append(dict(wflux))
    same("lift status: flux on the window faces", lf["window_faces"], window_flux)

    # m10: every window booking carries map 15; the slots split 30 and 31.
    wc = st["window_census"]
    same("all bookings", wc["all_bookings"], dict(bookings=sum(slot_tot.values()),
                                                  maps={str(g): c for g, c in sorted(map_tot.items())},
                                                  slots={str(s): c for s, c in sorted(slot_tot.items())}))
    manifest = json.loads((args.run / "manifest.json").read_bytes())
    recorded = {Path(k).name: v["sha256"] for k, v in manifest["files"].items() if "/material/" in k}
    summary_bytes = (args.run / "material/summary.json").read_bytes()
    same("summary.json matches the manifest", recorded["summary.json"], sha256(summary_bytes).hexdigest())
    summary = json.loads(summary_bytes)
    core_slots = {str(s): c for s, c in enumerate(summary["core_signed_chart_counts"]) if c}
    same("run summary: nonzero core chart counts", wc["run_summary"]["core_signed_chart_counts_nonzero"], core_slots)
    same("run summary: every core booking carries map 15", wc["run_summary"]["every_core_booking_carries_map_15"],
         all(int(s) // 2 == 15 for s in core_slots))

    # M2: byte 24 is written by the slot rule; byte 31 (held_choi_raw_plus) is drawn from the declared table at the
    # booked slot. The draw is reproduced here from coupled_run.cpp (mix, random_word, choice, outcome; streams 32, 33,
    # 50, 51) with the run seed and the table parsed in its C++ layout.
    seed = int(summary["seed"])
    same("run seed", [exp["seed"], manifest["seed"]], [seed, seed])
    tables_path = args.rer / "model/candidate_laws/reciprocal_seam/coupled/tables.bin.gz"
    same("tables.bin.gz digest", exp["inputs"]["model/candidate_laws/reciprocal_seam/coupled/tables.bin.gz"],
         sha256(tables_path.read_bytes()).hexdigest())
    prob = detector_table(tables_path)
    tb = st["lift_status"]["test_b"]
    carried = tb["record_that_carries_the_lift"]
    raw = np.abs(prob[30, :, :, 0] - prob[31, :, :, 0])
    same("table: raw arm, slot 30 against 31", carried["raw_arm_slot_30_against_31"],
         dict(largest_difference=round(float(raw.max()), 6), settings_differing=int((raw > 1e-6).sum()),
              settings=int(raw.size)))
    same("table: corrected arm equal at slots 30 and 31", carried["corrected_arm_slot_30_against_31_largest_difference_below_1e_15"],
         bool(np.abs(prob[30, :, :, 1] - prob[31, :, :, 1]).max() < 1e-15))
    bk = np.array([b[1:] for b in booked], dtype=np.int64)
    kk = np.array([b[0] for b in booked], dtype=np.uint64)
    slot_b, r29, r30, r31, r32 = bk.T
    trial = bounded(seed, kk, 32, 157)
    blade = bounded(seed, kk, 33, 24)
    half = blade >= 22
    p_raw = np.where(half, 0.5, prob[slot_b, trial, blade, 0])
    p_cor = np.where(half, 0.5, prob[slot_b, trial, blade, 1])
    p_oth = np.where(half, 0.5, prob[slot_b ^ 1, trial, blade, 0])
    bit31, bit32, bit_oth = bernoulli(seed, kk, 50, p_raw), bernoulli(seed, kk, 51, p_cor), bernoulli(seed, kk, 50, p_oth)
    lift_bytes = True
    for s in (30, 31):
        m = slot_b == s
        got = dict(bookings=int(m.sum()),
                   trial_and_blade_reproduced=int((m & (trial == r29) & (blade == r30)).sum()),
                   byte_31_reproduced=int((m & (bit31 == r31)).sum()),
                   byte_32_reproduced=int((m & (bit32 == r32)).sum()),
                   byte_31_would_differ_at_the_other_slot=int((m & (bit_oth != bit31)).sum()),
                   booked_settings_where_the_two_slots_differ=int((m & (np.abs(p_oth - p_raw) > 1e-12)).sum()),
                   plus=int(r31[m].sum()))
        want = carried["window_bookings_by_slot"][str(s)]
        same(f"byte 31 at slot {s}", {k: want[k] for k in got}, got)
        for key, val in (("expected_plus_at_the_booked_slot", p_raw[m].sum()),
                         ("standard_deviation_at_the_booked_slot", np.sqrt((p_raw[m] * (1 - p_raw[m])).sum())),
                         ("expected_plus_at_the_other_slot", p_oth[m].sum()),
                         ("standard_deviation_at_the_other_slot", np.sqrt((p_oth[m] * (1 - p_oth[m])).sum()))):
            close(f"byte 31 at slot {s}: {key}", want[key], val, 2e-6)
        lift_bytes &= got["bookings"] == got["trial_and_blade_reproduced"] == got["byte_31_reproduced"] == got["byte_32_reproduced"]
    same("test (b): chart byte reproduced by the slot rule", tb["chart_byte"]["reproduced_by_the_slot_rule"],
         dict(triples=charts_reproduced, window_bookings=window_charts))
    record_fixes = False if lift_bytes and charts_reproduced == len(history["examples"]) and window_charts == len(booked) else None
    same("a record fixes the sign", st["lift_status"]["record_fixes_sign"], record_fixes)
    if uses_chart or continuity_selects:
        verdict = "fixed by the law"
    elif record_fixes is None:
        verdict = "undetermined: a lift-dependent record is not reproduced by the declared rule"
    else:
        verdict = "declared"
    same("lift verdict", st["lift_status"]["verdict"], verdict)
    same("X3 can fail only through (a) or (c)", st["lift_status"]["x3_can_fail_through"], ["(a)", "(c)"])

    # ------------------------------------------------------------- interferometer
    g = pi / 4
    charge = {"weak upper 4": 0, "weak lower 5": -3, "colour 1": 1, "colour 2": 1, "colour 3": 1}

    def hop(n, k, energies):
        h = np.diag(energies).astype(complex)
        h[k, k] += g
        h[k + 1, k + 1] += g
        h[k, k + 1] -= g
        h[k + 1, k] -= g
        return expm(-1j * h)

    reg = exp["interferometer"]["registered_only"]["readings"]
    lock = exp["interferometer"]["locked_variant"]["readings"]
    for name, q in charge.items():
        e3 = [0, q * q / 108, 2 * q * q / 108]
        v = np.array([1, 0, 0], complex)
        for k in (0, 1, 1, 1, 1, 0):
            v = hop(3, k, e3) @ v
        for pos, key in enumerate(("P_A", "P_B", "P_C")):
            close(f"registered {name} {key}", reg[name][key], abs(v[pos]) ** 2, 1e-9)
        u = hop(2, 0, [0, q * q / 108])
        for chi, key in ((1, "W_identity"), (-1 if name.startswith("weak") else 1, "W_z")):
            close(f"locked {name} {key}", lock[name][key], abs(u[1, 0] * u[0, 0] + chi * u[1, 1] * u[1, 0]) ** 2, 1e-9)
    same("blank", [reg["vacancy blank"]["P_B"], lock["vacancy blank"]["W_identity"]], [0.0, 0.0])
    split = np.array([[1 - 1j, 1 + 1j], [1 + 1j, 1 - 1j]]) / 2
    close("ideal half", exp["interferometer"]["locked_variant"]["ideal_controls"]["spin_half_rotated_with_frame_W_minus_one"],
          abs(split[1, 0] * split[0, 0] - split[1, 1] * split[1, 0]) ** 2)

    # M3: the registered-only readings from the registered generator of each sector, grouped by charge. The flag must
    # follow from the readings, and on this code each charge value of a single occurs in one J class.
    ro = exp["interferometer"]["registered_only"]
    labels5 = {"weak upper 4": 4, "weak lower 5": 5, "colour 1": 1, "colour 2": 2, "colour 3": 3}
    sched = [(0, 1), (1, 2), (1, 2), (1, 2), (1, 2), (0, 1)]
    from_sector, by_charge, json_by_charge, z_by_charge = {}, {}, {}, {}
    for name, lab in labels5.items():
        s = Sector([(0, 1), (1, 2)], {0: lab, 1: 0, 2: 0}, [0, 0])
        v = np.zeros(len(s.words), complex)
        v[s.words.index(s.initial)] = 1
        for e in sched:
            v = expm(-1j * s._generator([s.edges.index(e)])) @ v
        reading = [float(sum(abs(x) ** 2 for w, x in zip(s.words, v) if w[h])) for h in range(3)]
        from_sector[name] = reading
        for h, key in enumerate(("P_A", "P_B", "P_C")):
            close(f"registered {name} {key} from the Sector generator", reg[name][key], reading[h], 1e-9)
        same(f"charge thirds {name}", reg[name]["charge_thirds"], charge[name])
        by_charge.setdefault(charge[name], []).append(reading)
        json_by_charge.setdefault(reg[name]["charge_thirds"], set()).add((reg[name]["P_A"], reg[name]["P_B"], reg[name]["P_C"]))
        z_by_charge.setdefault(str(charge[name]), set()).add(z_obj["colour single" if lab <= 3 else "weak single"])
    only_charge = all(max(abs(a - b) for x in xs for a, b in zip(x, xs[0])) < 1e-12 for xs in by_charge.values())
    same("readings depend on the label only through charge (Sector generator)", ro["reading_depends_on_label_only_through_charge"],
         only_charge)
    same("readings depend on the label only through charge (JSON readings)", ro["reading_depends_on_label_only_through_charge"],
         all(len(v) == 1 for v in json_by_charge.values()))
    same("the old flag is gone", False, "separates_half_integer_from_integer_J" in ro)
    same("z of the singles by charge", ro["z_of_the_singles_by_charge_thirds"], {k: sorted(v) for k, v in z_by_charge.items()})
    same("each charge value occurs in one J class", ro["each_charge_value_occurs_in_one_J_class"],
         all(len(v) == 1 for v in z_by_charge.values()))
    same("statement (M3 wording)", True, ro["statement"].startswith(
        "Every registered-only reading is a function of the charge alone; on this code each charge value occurs in one "
        "J class, so these readings cannot show any dependence on J beyond charge."))
    # m8: clock, schedule against the law's layering, copies.
    same("clock: every count involves B", ro["clock"]["every_count_involves_B"], all(1 in e for e in sched))
    names = {(0, 1): "A-B", (1, 2): "B-C"}
    same("supplied schedule", ro["schedule"]["supplied"], [names[e] for e in sched])
    law = Sector([(0, 1), (1, 2)], {0: 4, 1: 0, 2: 0}, [0, 0])
    law_layers = [[names[law.edges[k]] for k in layer] for layer in law.layers]
    same("law priority layers", ro["schedule"]["law_priority_layers"], law_layers)
    same("supplied schedule differs from the law's layering", True,
         [names[e] for e in sched] != [law_layers[c % len(law_layers)][0] for c in range(len(sched))])
    pb_colour = from_sector["colour 1"][1]
    close("colour miss probability per copy", ro["copies"]["miss_probability_per_copy_colour"], 1 - pb_colour, 1e-12)
    copies = ceil(log(0.05) / log(pb_colour))
    same("copies for one miss with probability 0.95", ro["copies"]["copies_needed"], copies)
    same("copies is the smallest count", True, pb_colour ** copies <= 0.05 < pb_colour ** (copies - 1))
    # m7: the locked variant needs supplied apparatus, and W = z is the supplied alternative rule.
    lv = exp["interferometer"]["locked_variant"]
    same("locked variant status", lv["status"], "prepared follow-up with supplied apparatus")
    same("W = z rule", [lv["W_z"]["status"], lv["W_z"]["rule"]], ["prepared follow-up with supplied apparatus",
                                                                  "supplied alternative rule"])
    same("ideal controls scope", lv["ideal_controls"]["scope"], "no observer (supplied)")

    # m6, m7, m9: level, scope and status tags.
    tags = list(level_tags(exp))
    same("2a tags only in the section 5 design", True, all(p.startswith("/interferometer") for p, lv_ in tags if lv_ == "2a"))
    same("every tag outside section 5 is level 1", True, all(lv_ == "1" for p, lv_ in tags if not p.startswith("/interferometer")))
    same("level statement", True, exp["levels"]["open_link"].startswith(
        "Every result is level 1 except the section 5 design, a 2a prediction for B."))

    def values(x, key):
        if isinstance(x, dict):
            if isinstance(x.get(key), str):
                yield x[key]
            for v in x.values():
                yield from values(v, key)
        elif isinstance(x, list):
            for v in x:
                yield from values(v, key)

    same("every scope is a defined scope", True, set(values(exp, "scope")) <= set(exp["levels"]["scope_definitions"]))
    same("every status is a defined status", True, set(values(exp, "status")) <= set(exp["levels"]["status_definitions"]))

    # m12: the hash of the Method section of NOTE.md.
    same("Method section hash", exp["method_section_sha256"], method_text_sha256(HERE / "NOTE.md"))

    if FAILS:
        print("\n".join(FAILS[:60]))
        raise SystemExit(f"{len(FAILS)} mismatches")
    print(f"check passed: {COUNT[0]} comparisons")


def _pw(m, n):
    out = list(range(12))
    for _ in range(n):
        out = [m[x] for x in out]
    return out


def _ck(text):
    q, m, s = re.fullmatch(r"q=(-?\d+), map (\d+), slot (\d+)", text).groups()
    return (int(q), int(m), int(s))


if __name__ == "__main__":
    main()
