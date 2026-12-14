"""Independent check of colour_symmetry.json by different constructions.

* Leads: a raw struct walk that starts at B, not at A, with its own rank reader.
* Channel weights: exact rational Young symmetrizers (sympy).
* Representation: Gell-Mann basis instead of the port service.
* Release: a first-quantized build (weak position x colour tensor) with fluxes
  from Gauss's law along the path and exponentials from eigh, not Sector/expm.
* Transmission: closed forms for the arrival, the fidelities, the native blanks and the
  comparator bounds; the rank certificate at 24 x .001.
* Field sensitivity, the B2 field scan and the colour-turn control: the same
  first-quantized build with Gauss fluxes, the turn in a different eigenbasis.
* Witness replay: keys, charges and ranks re-read from the raw arrays.
* Levels: every reading names level, scope and status.

Usage: python -B check_colour_symmetry.py RER SOURCE RESULT_JSON
Imports nothing from the research root or from colour_symmetry.py.
"""

import argparse
from collections import Counter
from hashlib import sha256
from itertools import permutations, product
import json
from math import pi, sqrt
from pathlib import Path
from struct import unpack_from

import numpy as np
import sympy as sp

MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
N = 296040529
SIZE = 65536
WIDTHS = {"rows.u8": 48, "electric.i8": 8, "neighbors.u32": 12, "core-mask.u8": 1}
G = pi / 4
TOL = 1e-10
HERE = Path(__file__).resolve().parent
COLLIDER = HERE.parents[3]


def ok(cond, what):
    if not cond:
        raise AssertionError(what)


def file_digest(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(8 << 20):
            h.update(chunk)
    return h.hexdigest()


# ------------------------------------------------------------- inputs


def check_inputs(res, rer, run):
    roots = {"source": run, "collider": COLLIDER, "rer": rer}
    for key, want in res["inputs_sha256"].items():
        root, rel = key.split("/", 1)
        ok(file_digest(roots[root] / rel) == want, f"input changed: {key}")
    ok(res["manifest_sha256"] == MANIFEST == file_digest(run / "manifest.json"), "manifest")
    return len(res["inputs_sha256"])


# ------------------------------------------------- leads, walked from B


def walk(run, start):
    raw = {}
    for name, width in WIDTHS.items():
        with open(run / "material" / name, "rb") as f:
            f.seek(start * width)
            raw[name] = f.read(SIZE * width)
    rows, el, nb, core = raw["rows.u8"], raw["electric.i8"], raw["neighbors.u32"], raw["core-mask.u8"]

    def row(i, k):
        return rows[48 * i + k]

    def peer(i, s):
        j = unpack_from("<I", nb, 12 * i + 4 * s)[0] - start
        return j if 0 <= j < SIZE and core[i] == 1 and core[j] == 1 else None

    def rank(i, s):
        return unpack_from("<H", rows, 48 * i + 8 + 2 * s)[0]

    def charge(i):
        return unpack_from("b", el, 8 * i + 6)[0]

    def held(i):
        return core[i] == 1 and row(i, 2) == 1

    def quiet(i):
        for s in range(3):
            if row(i, 4 + s) >> 4 == 0:
                j = peer(i, s)
                if j is not None:
                    yield s, j

    def strict_partner(a):
        s = row(a, 3)
        return None if s > 2 else peer(a, s)

    counts = Counter()
    patterns = {k: Counter() for k in ("down", "neutral_arm", "positive", "positive_A")}
    for b in range(SIZE):
        if not held(b):
            continue
        for u, a in quiet(b):
            if not (core[a] == 1 and row(a, 2) == 2) or strict_partner(a) is None:
                continue
            ab = rank(b, u)
            for v, c in quiet(b):
                if c == b or not held(c):
                    continue
                bc = rank(b, v)
                qa, qb, qc = charge(a), charge(b), charge(c)
                counts["base"] += 1
                if (qb, qc) == (1, 1):
                    counts["up"] += 1
                    arm = "down" if qa == -3 else "neutral_arm"
                    counts[arm] += 1
                    patterns[arm]["AB first" if ab < bc else "BC first"] += 1
                if qa == -3 and qb == 1:
                    counts["anti_up"] += 1
                for z, d in quiet(c):
                    if d in (b, c) or not held(d):
                        continue
                    counts["extension"] += 1
                    if (qb, qc, charge(d)) == (1, 1, 1):
                        counts["positive"] += 1
                        cd = rank(c, z)
                        patterns["positive"]["BC first" if bc < cd else "CD first"] += 1
                        order = sorted(range(3), key=lambda k: (ab, bc, cd)[k])
                        tag = "-".join(("AB", "BC", "CD")[k] for k in order)
                        patterns["positive_A"][f"A={qa} order={tag}"] += 1
    return counts, patterns


def check_leads(res, run):
    regions = json.loads((COLLIDER / "docs/LSS/data/reciprocal_seam_v4/regions.json").read_bytes())
    for w, reg in zip(res["leads"], regions["windows"], strict=True):
        counts, patterns = walk(run, w["first_row"])
        ok(dict(counts) == w["paths"], f"path counts {w['first_row']}")
        obs = reg["observed"]
        three = [p for p in obs["patterns"] if len(p["charges"]) == 3]
        ok(counts["base"] == obs["paths"] and counts["down"] == obs["lower"]
           and counts["neutral_arm"] == obs["upper"] and counts["extension"] == obs["extensions"]
           and counts["positive"] == obs["positive"], "walk against regions.json")
        ok(counts["up"] == sum(p["count"] for p in three if p["charges"][1:] == [1, 1]), "up against regions.json")
        ok(counts["anti_up"] == sum(p["count"] for p in three if p["charges"][:2] == [-3, 1]),
           "anti-up against regions.json")
        pp = w["priority_patterns"]
        ok(dict(patterns["down"]) == pp["down"], "down priorities")
        ok(dict(patterns["neutral_arm"]) == pp["neutral_arm"], "neutral priorities")
        ok(dict(patterns["positive"]) == pp["positive"], "positive priorities")
        ok(dict(patterns["positive_A"]) == pp["positive_with_A"], "four-home priorities")
    return [w["paths"] for w in res["leads"]]


# ------------------------------------------------ exact channel weights


def perm_matrix(k, p):
    m = sp.zeros(3**k, 3**k)
    for idx in product(range(3), repeat=k):
        new = tuple(idx[p[t]] for t in range(k))
        r = sum(x * 3 ** (k - 1 - t) for t, x in enumerate(new))
        c = sum(x * 3 ** (k - 1 - t) for t, x in enumerate(idx))
        m[r, c] = 1
    return m


def parity(p):
    return sp.Matrix(len(p), len(p), lambda i, j: 1 if p[j] == i else 0).det()


def exact_weights():
    out = {}
    for k in (2, 3):
        group = list(permutations(range(k)))
        mats = {p: perm_matrix(k, p) for p in group}
        n = sp.Integer(len(group))
        sym = sum(mats.values(), sp.zeros(3**k, 3**k)) / n
        sgn = sum((parity(p) * m for p, m in mats.items()), sp.zeros(3**k, 3**k)) / n
        rho = sp.eye(3**k) / 3**k
        w = {"symmetric": (sym * rho).trace(), "sign": (sgn * rho).trace()}
        if k == 3:
            w["mixed"] = 1 - w["symmetric"] - w["sign"]
        swap = mats[(1, 0) + tuple(range(2, k))]
        w["swap"] = (swap * rho).trace()
        ok(sym * sym == sym and sgn * sgn == sgn, "idempotent")
        out[k] = w
    # If B is maximally mixed and uncorrelated, the pair weight is 1/3 for any C.
    pa = (sp.eye(9) - perm_matrix(2, (1, 0))) / 2
    partial = sp.zeros(3, 3)
    for i, j in product(range(3), repeat=2):
        partial[i, j] = sum(pa[3 * b + i, 3 * b + j] for b in range(3))
    ok(partial == sp.eye(3), "tr_B P_A = I")
    ok(out[2] == {"symmetric": sp.Rational(2, 3), "sign": sp.Rational(1, 3), "swap": sp.Rational(1, 3)}, "pair")
    ok(out[3]["sign"] == sp.Rational(1, 27) and out[3]["symmetric"] == sp.Rational(10, 27)
       and out[3]["mixed"] == sp.Rational(16, 27) and out[3]["swap"] == sp.Rational(1, 3), "triple")
    return {k: {a: str(b) for a, b in v.items()} for k, v in out.items()}


# --------------------------------------------- Gell-Mann representation


def gell_mann():
    lam = np.zeros((8, 3, 3), complex)
    lam[0][0, 1] = lam[0][1, 0] = 1
    lam[1][0, 1], lam[1][1, 0] = -1j, 1j
    lam[2][0, 0], lam[2][1, 1] = 1, -1
    lam[3][0, 2] = lam[3][2, 0] = 1
    lam[4][0, 2], lam[4][2, 0] = -1j, 1j
    lam[5][1, 2] = lam[5][2, 1] = 1
    lam[6][1, 2], lam[6][2, 1] = -1j, 1j
    lam[7] = np.diag([1, 1, -2]) / sqrt(3)
    return lam / 2


def check_representation(res):
    T = gell_mann()
    d = np.zeros((8, 8, 8))
    for a, b, c in product(range(8), repeat=3):
        d[a, b, c] = 2 * np.trace((T[a] @ T[b] + T[b] @ T[a]) @ T[c]).real

    def total(k):
        eye = np.eye(3)
        out = []
        for t in T:
            g = 0
            for slot in range(k):
                f = [eye] * k
                f[slot] = t
                m = f[0]
                for x in f[1:]:
                    m = np.kron(m, x)
                g = g + m
            out.append(g)
        return np.asarray(out)

    def values(gens, proj):
        c2 = sum(g @ g for g in gens)
        c3 = sum(d[a, b, c] * gens[a] @ gens[b] @ gens[c] for a, b, c in product(range(8), repeat=3) if d[a, b, c])
        r = np.trace(proj).real
        return np.trace(proj @ c2).real / r, np.trace(proj @ c3).real / r

    rep = res["representation"]
    pm2 = np.array(perm_matrix(2, (1, 0)), dtype=float)
    g2 = total(2)
    for name, proj in (("pair_antisymmetric", (np.eye(9) - pm2) / 2), ("pair_symmetric", (np.eye(9) + pm2) / 2)):
        c2, c3 = values(g2, proj)
        ok(abs(c2 - rep[name]["C2"]) < TOL and abs(c3 - rep[name]["C3"]) < TOL, name)
    c2, c3 = values(T, np.eye(3))
    ok(abs(c2 - 4 / 3) < TOL and abs(c3 - 10 / 9) < TOL, "Gell-Mann single")
    ok(abs(rep["pair_antisymmetric"]["C3"] + rep["single"]["C3"]) < TOL, "antisymmetric pair is conjugate")
    g3 = total(3)
    mats = {p: np.array(perm_matrix(3, p), dtype=float) for p in permutations(range(3))}
    sym = sum(mats.values()) / 6
    sgn = sum(float(parity(p)) * m for p, m in mats.items()) / 6
    for name, proj in (("triple_sign", sgn), ("triple_symmetric", sym), ("triple_mixed", np.eye(27) - sym - sgn)):
        c2, c3 = values(g3, proj)
        ok(abs(c2 - rep[name]["C2"]) < 1e-9 and abs(c3 - rep[name]["C3"]) < 1e-9, name)
    t1t2 = sum(np.kron(t, t) for t in T)
    ok(np.allclose(np.eye(9) - pm2, 2 / 3 * np.eye(9) - 2 * t1t2, atol=TOL), "exchange term in colour form")
    # Singlet weight of a single with its reference: 1 if coherent, 1/3 if the read resolved the label.
    phi = sp.Matrix([1 if i == j else 0 for i in range(3) for j in range(3)]) / sp.sqrt(3)
    resolved = sp.zeros(9, 9)
    for c in range(3):
        resolved[4 * c, 4 * c] = sp.Rational(1, 3)
    ok((phi.T * resolved * phi)[0] == sp.Rational(1, 3), "resolved singlet weight")
    own = rep["single_with_own_reference"]
    ok(abs(own["colour_neutral_weight"] - 1) < TOL and abs(own["colour_neutral_weight_if_read_resolves_label"] - 1 / 3) < TOL,
       "single with reference")
    ok("3-bar" in rep["C3_naming"] and "changes sign" in rep["C3_naming"], "C3 naming stated")
    return dict(C3_single_gell_mann=c3_single(T, d), C3_relation="antisymmetric pair = -single")


def c3_single(T, d):
    return float(np.trace(sum(d[a, b, c] * T[a] @ T[b] @ T[c] for a, b, c in product(range(8), repeat=3))).real / 3)


# -------------------------------------------- first-quantized release


CHARGE = {0: 0, 1: 1, 4: 0, 5: -3}


def layers_from(edges):
    """Earliest layer after all earlier contacts that share either end."""
    layer = []
    for k, (a, b) in enumerate(edges):
        before = [layer[m] for m in range(k) if set(edges[m]) & {a, b}]
        layer.append(1 + max(before) if before else 0)
    return [[k for k in range(len(edges)) if layer[k] == x] for x in range(max(layer) + 1)]


class Path1Q:
    def __init__(self, homes, weak, edges, flux0=None):
        self.homes = list(homes)
        flux0 = [0] * (len(homes) - 1) if flux0 is None else list(flux0)  # per link, path order
        self.weak = weak  # (home, label) or None
        self.k = len(homes) - (1 if weak else 0)
        self.positions = list(range(len(homes))) if weak else [None]
        self.dim = len(self.positions) * 3**self.k
        self.edges = [(self.homes.index(a), self.homes.index(b)) for a, b in edges]
        self.layers = layers_from(self.edges)
        p0 = self.homes.index(weak[0]) if weak else None
        self.p0 = p0
        launch_q = [CHARGE[weak[1]] if i == p0 else 1 for i in range(len(homes))]

        def flux(p):
            # Gauss along the path: the change of a link field is the charge moved across it.
            q = [CHARGE[weak[1]] if (weak and i == p) else 1 for i in range(len(homes))]
            e, out = 0, []
            for i in range(len(homes) - 1):
                e += q[i] - launch_q[i]
                out.append(flux0[i] + e)
            return out

        self.price = np.repeat([sum(x * x for x in flux(p)) / 108 for p in self.positions], 3**self.k)
        self.gens = [self.generator(layer) for layer in self.layers]
        self.steps = []
        for h in self.gens:
            w, v = np.linalg.eigh(h)
            self.steps.append(v @ np.diag(np.exp(-1j * w)) @ v.conj().T)

    def index(self, p, colours):
        pi_ = self.positions.index(p)
        return pi_ * 3**self.k + int(np.ravel_multi_index(colours, (3,) * self.k)) if self.k else pi_

    def exchange(self, e):
        i, j = self.edges[e]
        m = np.zeros((self.dim, self.dim))
        for p in self.positions:
            for cols in product(range(3), repeat=self.k):
                src = self.index(p, cols)
                if p in (i, j):
                    dst = self.index(j if p == i else i, cols)
                else:
                    # Both ends hold colours: their stock indices along the path.
                    order = [x for x in range(len(self.homes)) if x != p]
                    si, sj = order.index(i), order.index(j)
                    new = list(cols)
                    new[si], new[sj] = cols[sj], cols[si]
                    dst = self.index(p, tuple(new))
                m[dst, src] = 1
        return m

    def generator(self, layer):
        h = np.diag(self.price).astype(complex)
        for e in layer:
            h += G * (np.eye(self.dim) - self.exchange(e))
        return h

    def unitary(self, n):
        u = np.eye(self.dim, dtype=complex)
        for t in range(n):
            u = self.steps[t % len(self.steps)] @ u
        return u

    def channel_projectors(self):
        k = self.k
        if k == 1:
            return {"single": np.eye(self.dim)}
        group = list(permutations(range(k)))
        cm = {p: np.array(perm_matrix(k, p), dtype=float) for p in group}
        pos = np.eye(len(self.positions))
        sym = np.kron(pos, sum(cm.values()) / len(group))
        sgn = np.kron(pos, sum(float(parity(p)) * m for p, m in cm.items()) / len(group))
        if k == 2:
            return {"antisymmetric": sgn, "symmetric": sym}
        return {"sign": sgn, "symmetric": sym, "mixed": np.eye(self.dim) - sym - sgn}

    def turn(self, home, u):
        """Apply u to whatever colour content sits at one home (identity if it holds the weak stock)."""
        h = self.homes.index(home)
        m = np.zeros((self.dim, self.dim), complex)
        for p in self.positions:
            for cols in product(range(3), repeat=self.k):
                src = self.index(p, cols)
                if p == h:
                    m[src, src] = 1
                    continue
                slot = [x for x in range(len(self.homes)) if x != p].index(h)
                for c in range(3):
                    new = list(cols)
                    new[slot] = c
                    m[self.index(p, tuple(new)), src] += u[c, cols[slot]]
        return m

    def archived(self):
        rho = np.zeros((self.dim, self.dim), complex)
        for cols in product(range(3), repeat=self.k):
            i = self.index(self.p0, cols)
            rho[i, i] = 1 / 3**self.k
        return rho


def family_tree(f):
    """Rebuild a canonical family from its name: A=1, B=2, C=3, D=4 along the path."""
    homes = [int(h) for h in f["owners"]]
    edges = [tuple(e) for e in f["edges_in_priority"]]
    ok(all(abs(a - b) == 1 for a, b in edges), "path edges")
    weak = None
    if f["weak"]:
        (h, label), = f["weak"].items()
        weak = (int(h), label)
    return Path1Q(homes, weak, edges)


def states_of(t):
    proj = t.channel_projectors()
    rho0 = t.archived()
    states = {"archived": rho0}
    for name, p in proj.items():
        r = p @ rho0 @ p
        states[name] = r / np.trace(r).real
    return proj, states


def check_release(res):
    worst = 0.0
    contrasts = []
    for f in res["release_families"]:
        t = family_tree(f)
        proj = t.channel_projectors()
        order = f["channel_order"]
        ok(set(order) == set(proj), "channels")
        rho0 = t.archived()
        states = {"archived": rho0}
        for name, p in proj.items():
            r = p @ rho0 @ p
            states[name] = r / np.trace(r).real
        for state, rho in states.items():
            ser = f["series"][state]
            for n in range(13):
                u = t.unitary(n)
                r = u @ rho @ u.conj().T
                wts = [np.trace(proj[c] @ r).real for c in order]
                worst = max(worst, max(abs(a - b) for a, b in zip(wts, ser["weights"][n], strict=True)))
                ram = np.trace(rho @ u)
                worst = max(worst, abs(ram.real - ser["ramsey"][n][0]), abs(ram.imag - ser["ramsey"][n][1]))
                if t.weak:
                    diag = np.diag(r).real.reshape(len(t.positions), -1).sum(axis=1)
                    worst = max(worst, max(abs(a - b) for a, b in zip(diag, ser["weak_at"][n], strict=True)))
            if state == "archived":
                ok(max(abs(np.array(ser["weights"]) - ser["weights"][0]).ravel()) < TOL, "conserved")
        if t.weak and t.k >= 2:
            bound = "antisymmetric" if t.k == 2 else "sign"
            diff = max(
                abs(a - b)
                for x, y in zip(f["series"][bound]["weak_at"], f["series"]["archived"]["weak_at"], strict=True)
                for a, b in zip(x, y, strict=True)
            )
            contrasts.append((f["name"], diff))
            ok(abs(diff - f["weak_contrast_bound_vs_archived"]["difference"]) < TOL, "contrast")
    ok(worst < TOL, f"release mismatch {worst}")
    return worst, contrasts


def edges_from(path, ranks):
    pairs = list(zip(path, path[1:]))
    return [pairs[k] for k in sorted(range(len(pairs)), key=lambda k: ranks[k])]


def weight_change(t, proj, states):
    worst = 0.0
    for rho in states.values():
        start = {c: np.trace(p @ rho).real for c, p in proj.items()}
        for n in range(13):
            u = t.unitary(n)
            r = u @ rho @ u.conj().T
            worst = max(worst, max(abs(np.trace(p @ r).real - start[c]) for c, p in proj.items()))
    return worst


def check_sensitivity(res):
    """Conservation with supplied nonzero link fields, rebuilt with Gauss fluxes."""
    worst = 0.0
    for s in res["release_field_sensitivity"]:
        path = s["path"]
        t = Path1Q(path, (path[0], s["weak"]), edges_from(path, s["ranks"]), s["flux"])
        proj, states = states_of(t)
        change = weight_change(t, proj, states)
        ok(change < TOL and s["max_weight_change"] < TOL, f"field sensitivity {s['flux']}")
        worst = max(worst, change)
    return worst


def check_turn(res):
    """Colour turn at B after count 1, in a different eigenbasis (Fourier) than the experiment."""
    fourier = np.exp(2j * pi * np.outer(range(3), range(3)) / 3) / sqrt(3)
    worst, seen = 0.0, 0
    for f in res["release_families"]:
        ctl = f.get("symmetry_breaking_control")
        if not ctl:
            continue
        seen += 1
        ev = np.array(ctl["turn"]["generator_eigenvalues"])
        ok(np.allclose(sorted(ev), [0, 0, 1], atol=1e-9), "port generator colour block eigenvalues")
        u = fourier @ np.diag(np.exp(1j * ctl["turn"]["theta"] * ev)) @ fourier.conj().T
        t = family_tree(f)
        proj, states = states_of(t)
        turn = t.turn(ctl["home"], u)
        u1 = t.unitary(1)
        for name, rho in states.items():
            start = {c: np.trace(p @ rho).real for c, p in proj.items()}
            got = 0.0
            for n in range(1, 13):
                v = t.unitary(n) @ u1.conj().T @ turn @ u1
                r = v @ rho @ v.conj().T
                got = max(got, max(abs(np.trace(p @ r).real - start[c]) for c, p in proj.items()))
            worst = max(worst, abs(got - ctl["states"][name]["max_change"]))
        ok(ctl["states"]["archived"]["max_change"] < TOL, "archived weight unchanged by the turn")
    ok(worst < 1e-9, f"colour turn {worst}")
    # Exact values where the colour sits at B with certainty: |tr u|^2 = 5 + 2 sqrt 3.
    up = next(f for f in res["release_families"] if f["name"] == "up B-C")["symmetry_breaking_control"]["states"]
    pos = next(f for f in res["release_families"] if f["name"] == "positive B-C-D BC first")
    pos = pos["symmetry_breaking_control"]["states"]
    r3 = sqrt(3)
    for got, want in ((up["antisymmetric"]["max_change"], (2 - r3) / 6),
                      (up["symmetric"]["max_change"], (2 - r3) / 12),
                      (pos["sign"]["max_change"], (4 - 2 * r3) / 9)):
        ok(abs(got - want) < 1e-9, "turn closed form")
    return worst, seen


def read_window(run, start, name, width):
    with open(run / "material" / name, "rb") as f:
        f.seek(start * width)
        return f.read(SIZE * width)


def check_witness_replay(res, run):
    """Re-read every replayed witness from the raw arrays: keys, charges, ranks at both ends."""
    regions = json.loads((COLLIDER / "docs/LSS/data/reciprocal_seam_v4/regions.json").read_bytes())
    entries = 0
    for win in regions["windows"]:
        start = win["first_row"]
        rows = read_window(run, start, "rows.u8", 48)
        el = read_window(run, start, "electric.i8", 8)
        keys = read_window(run, start, "keys.u64", 8)
        for lead in ("lower", "upper", "positive"):
            first = win["first"][lead]
            homes, charge = [], {}
            for c in first["contacts"]:
                for row, slot, off in zip(c["rows"], c["slots"], c["offsets"], strict=True):
                    r = row - start  # regions.json gives global row numbers
                    ok(0 <= r < SIZE, "witness row inside the window")
                    ok(unpack_from("<Q", keys, 8 * r)[0] == off, "witness key")
                    ok(unpack_from("<H", rows, 48 * r + 8 + 2 * slot)[0] == c["rank"], "witness rank")
                    charge[off] = unpack_from("b", el, 8 * r + 6)[0]
                    if off not in homes:
                        homes.append(off)
            ok([charge[h] for h in homes] == first["charges_HABC_D"], "witness charges")
            entry = next(e for e in res["witness_replay"] if e["window"] == start and e["lead"] == lead)
            cont = first["contacts"]
            if lead == "positive":
                ranks = [cont[2]["rank"], cont[3]["rank"]]
                ok(entry["homes_BCD"] == homes[2:5] and entry["ranks_BC_CD"] == ranks, "positive witness")
                tag = "BC first" if ranks[0] < ranks[1] else "CD first"
                ok(entry["canonical"] == f"positive B-C-D {tag}", "positive canonical tree")
            else:
                ranks = [cont[1]["rank"], cont[2]["rank"]]
                ok(entry["homes_ABC"] == homes[1:4] and entry["ranks_AB_BC"] == ranks, "trio witness")
                arm = "down" if lead == "lower" else "neutral arm"
                tag = "AB first" if ranks[0] < ranks[1] else "BC first"
                ok(entry["canonical"] == f"{arm} A-B-C {tag}", "trio canonical tree")
            ok(entry["max_difference"] < TOL, "replay difference")
            entries += 1
    ok(entries == len(res["witness_replay"]), "every replay entry checked")
    return entries


def check_scope(res):
    """B2 domain: the bound-versus-archived contrast at supplied link fields."""
    worst = 0.0
    for row in res["weak_reader_scope"]:
        path = [1, 2, 3]
        t = Path1Q(path, (1, row["weak"]), edges_from(path, row["ranks"]), row["flux"])
        proj, states = states_of(t)
        diffs = []
        for n in range(13):
            u = t.unitary(n)
            a = np.diag(u @ states["archived"] @ u.conj().T).real.reshape(len(t.positions), -1).sum(axis=1)
            b = np.diag(u @ states["antisymmetric"] @ u.conj().T).real.reshape(len(t.positions), -1).sum(axis=1)
            diffs.append(float(max(abs(a - b))))
        worst = max(worst, abs(max(diffs) - row["best"]), abs(max(diffs[:7]) - row["best_counts_0_to_6"]))
    ok(worst < 1e-9, f"weak reader scope {worst}")
    rows = res["weak_reader_scope"]
    ok(all(r["best"] < 1e-12 for r in rows if r["tree"].startswith("down") and r["flux"] == [-2, -2]),
       "down trio vanishes at (-2, -2)")
    zero = [r for r in rows if r["flux"] == [0, 0]]
    ok(min(r["best"] for r in zero) > 0.02 and min(r["best_counts_0_to_6"] for r in zero) < 0.02,
       "B2 holds at zero field only from count 7")
    return worst, min(r["best"] for r in zero) - 0.02


# ------------------------------------------------------- transmission


def arrival(n, field):
    d = ((field - 1) ** 2 - field**2) / 216
    w = sqrt(G * G + d * d)
    return (G * np.sin(n * w) / w) ** 2


def mub_rays():
    """Four bases: computational and the three eigenbases of X Z^a (generalized Paulis)."""
    om = np.exp(2j * pi / 3)
    X = np.roll(np.eye(3), 1, axis=0)
    Z = np.diag([1, om, om * om])
    out = [np.eye(3)]
    for a in range(3):
        _, v = np.linalg.eig(X @ np.linalg.matrix_power(Z, a))
        out.append(v.T)
    return np.vstack(out)


def check_transmission(res):
    rays = mub_rays()
    gram = abs(rays.conj() @ rays.T) ** 2
    ok(np.allclose(gram, np.kron(np.eye(4), np.eye(3)) + np.kron(1 - np.eye(4), np.ones((3, 3)) / 3), atol=1e-12), "MUB")
    worst = 0.0
    for wit in res["transmission"]["witnesses"]:
        for field in (0, 18, -18):
            for row in wit[f"release_field_{field}"]:
                p = arrival(row["count"], field)
                for key, want in (
                    ("arrival", p),
                    ("F", (1 + 2 * p) / 3),
                    ("entanglement_fidelity", p + (1 - p) / 9),
                ):
                    worst = max(worst, abs(row[key] - want))
                # Table P(b | x, y) from the closed-form channel, rank at +-.001.
                fix = np.zeros(3)
                fix[0] = 1
                table = np.array(
                    [[p * abs(y.conj() @ x) ** 2 + (1 - p) * abs(y[0]) ** 2 for y in rays] for x in rays]
                )
                sv = np.linalg.svd(table, compute_uv=False)
                ok(int(np.sum(sv > 24e-3)) == row["table_rank_at_precision"], "rank witness")
                # Reference read when the charge read resolved the label: (2 + p)/6.
                worst = max(worst, abs(row["F_via_reference_if_label_resolved"] - (2 + p) / 6))
                # Same channel as whole-stock routing: Choi matrices depend only on |amplitudes|.
                worst = max(worst, row["choi_difference_to_matched_routing"])
        ok(abs(wit["booked"]["F"] - 1) < TOL and wit["booked"]["table_rank_at_precision"] == 9, "booked")
        ok(abs(wit["booked"]["F_via_reference_if_label_resolved"] - 0.5) < TOL, "booked via resolved reference")
    blanks = res["transmission"]["native_blanks"]
    ok(sorted((b["window"], b["count"]) for b in blanks)
       == sorted((w["window"], n) for w in res["transmission"]["witnesses"] for n in (0, 4, 8, 12)), "blank set")
    for b in blanks:
        p = arrival(b["count"], 0)
        ok(p < 3e-8 and abs(b["F"] - (1 + 2 * p) / 3) < TOL and abs(b["F"] - 1 / 3) < 1e-6
           and b["table_rank_at_precision"] == 1, "native blank")
    ok(abs(res["transmission"]["rank_threshold_ideal_table"] - 24e-3) < 1e-15, "rank threshold")
    p_list = [arrival(n, 0) for n in range(13)]
    for n, c in res["transmission"]["comparators_by_count"].items():
        p = p_list[int(n)]
        fair = 0.5 if int(n) else 0.0
        for key, want in (
            ("omitted_link", 1 / 3),
            ("dephasing", (2 + p) / 6),
            ("random_relabelling", (4 + p) / 12),
            ("fair_whole_stock_routing", (1 + 2 * fair) / 3),
            ("matched_whole_stock_routing", (1 + 2 * p) / 3),
        ):
            worst = max(worst, abs(c[key] - want))
    b = res["transmission"]["bounds"]
    # Exact trace formula F = (3 + sum |tr K|^2)/12.
    mp = (3 + sum(1 for _ in range(3))) / sp.Integer(12)
    r2 = (3 + 3 * (sp.Integer(2) / sp.sqrt(2)) ** 2) / 12
    ok(mp == sp.Rational(1, 2) and sp.simplify(r2 - sp.Rational(3, 4)) == 0, "exact bounds")
    worst = max(worst, abs(b["measure_prepare"]["F"] - 0.5), abs(b["rank_two"]["F"] - 0.75), abs(b["identity"]["F"] - 1))
    ok(worst < TOL, f"transmission mismatch {worst}")
    best = max(row["F"] for row in res["transmission"]["witnesses"][0]["release_field_0"])
    return worst, best


def check_ramsey(res):
    worst = 0.0
    for n in range(13):
        z = complex(2 / 3) + (-1j) ** n / 3
        a = complex(*res["ramsey_B_C"]["archived"][n])
        worst = max(worst, abs(z - a))
        worst = max(worst, abs((-1j) ** n - complex(*res["ramsey_B_C"]["antisymmetric"][n])))
        worst = max(worst, abs(1 - complex(*res["ramsey_B_C"]["symmetric"][n])))
    ok(worst < TOL, "Ramsey fringe")
    sw = res["swap_readers"]
    ok(abs(sw["pair_minus_probability"]["archived"] - 1 / 3) < TOL and abs(sw["triple_sign_probability"]["archived"] - 1 / 27) < TOL, "swap")
    return worst


METADATA = {"experiment", "law", "cut", "campaign", "release", "seed", "shot", "manifest_sha256", "rer_commit",
            "inputs_sha256", "levels"}
LEVEL_NAMES = {"substrate", "effective_field", "consensus_geometry"}
SCOPES = {"one observer", "several observers", "declared code"}
STATUSES = {"archived history", "prepared follow-up", "declared code"}


def check_levels(res):
    """Every reading names its level; this experiment claims level 1 only."""
    ok(set(res["levels"]["definitions"]) == LEVEL_NAMES, "level names")
    ok(res["levels"]["tested"] == ["substrate"], "levels tested")
    blocks = []
    for key, value in res.items():
        if key in METADATA:
            continue
        rows = value if isinstance(value, list) else [value]
        if key == "criteria":
            rows = list(value.values())
        if key == "transmission":
            rows = [value] + value["witnesses"] + value["native_blanks"]
        if key in ("release_families", "release_field_sensitivity"):
            rows = list(value)
            for f in value:
                rows += [f[k] for k in ("symmetry_breaking_control", "ramsey_decomposition",
                                        "weak_contrast_bound_vs_archived", "weak_contrast_symmetric_vs_archived",
                                        "heralded_bound_weight") if f.get(k)]
        blocks += rows
    for b in blocks:
        ok(b.get("level") in LEVEL_NAMES and b.get("observer_link"), "a reading without a level")
        ok(b.get("scope") in SCOPES and b.get("status") in STATUSES, "a reading without scope or status")
    ok({b["level"] for b in blocks} == {"substrate"}, "a reading above level 1")
    ok({b["scope"] for b in blocks if b.get("lead") == "anti-down single"} == {"one observer"}, "single-home scope")
    ok(res["ramsey_B_C"]["scope"] == "several observers" and res["transmission"]["scope"] == "several observers",
       "comparisons between homes")
    return len(blocks)


def check_georgi_glashow(res):
    """q/3 from the charge thirds minus the recorded port mean: zero on colour, T3 on the weak pair."""
    gg = res["georgi_glashow"]
    q = [sp.Rational(x, 3) for x in (1, 1, 1, 0, -3)]
    y = [sp.Rational(1, 3)] * 3 + [sp.nsimplify(v) for v in gg["weak_block_of_mean"]]
    rest = [a - b for a, b in zip(q, y, strict=True)]
    ok(rest[:3] == [0, 0, 0] and sorted(rest[3:]) == [sp.Rational(-1, 2), sp.Rational(1, 2)], "q/3 - Y")
    cm = gg["charge_minus_port_mean"]
    ok(gg["port_mean_is_hypercharge"] and cm["colour_block_norm"] < TOL
       and cm["residual_outside_port_weak_span"] < TOL and cm["weak_eigenvalues"] == [-0.5, 0.5], "port weak span")
    return rest


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("rer", type=Path)
    ap.add_argument("run", type=Path)
    ap.add_argument("result", type=Path)
    args = ap.parse_args(argv)
    res = json.loads(args.result.read_bytes())
    n_levels = check_levels(res)
    gg = check_georgi_glashow(res)
    n_inputs = check_inputs(res, args.rer.resolve(), args.run)
    paths = check_leads(res, args.run)
    weights = exact_weights()
    rep = check_representation(res)
    rel, contrasts = check_release(res)
    sens = check_sensitivity(res)
    turn, n_turn = check_turn(res)
    n_replay = check_witness_replay(res, args.run)
    scope, margin = check_scope(res)
    tr, best = check_transmission(res)
    ram = check_ramsey(res)
    crit = res["criteria"]
    ok(all(v["passed"] for v in crit.values()), "criteria")
    ok(min(c for _, c in contrasts) >= 0.02, "B2 at zero field, from the independent build")
    ok(abs(sw_blank := res["swap_readers"]["pair_minus_probability"]["vacancy blank"]) < TOL, "vacancy blank")
    d2 = crit["D2"]
    ok(d2["passed"] and d2["largest_blank_deviation"] < 1e-6, "D2 native blanks")
    print(f"inputs: {n_inputs} files match their recorded SHA-256; manifest {MANIFEST[:12]}")
    print(f"leads walked from B: {paths}")
    print(f"exact weights: pair {weights[2]}, triple {weights[3]}")
    print(f"Gell-Mann C3 on a single {rep['C3_single_gell_mann']:.9f}; antisymmetric pair is its conjugate")
    print(f"release rebuilt (first-quantized, eigh), anti-up included: max difference {rel:.2e}")
    print(f"field sensitivity rebuilt with Gauss fluxes: largest weight change {sens:.1e}")
    print(f"colour turn in the Fourier eigenbasis: {n_turn} trees, max difference {turn:.1e}; closed forms hold")
    print(f"witness replay: {n_replay} witnesses re-read from keys, ranks and charges; canonical trees confirmed")
    print(f"B2 domain: field scan rebuilt (max difference {scope:.1e}); zero-field margin {margin:.6f}; "
          "down trio vanishes at (-2, -2)")
    print(f"q/3 - Y = {[str(x) for x in gg]}; vacancy blank {sw_blank}")
    print(f"weakest bound-vs-archived contrast {min(c for _, c in contrasts):.6f}, largest {max(c for _, c in contrasts):.6f}")
    print(f"transmission closed forms: max difference {tr:.2e}; best F on release {best:.9f}")
    print(f"Ramsey fringe 2/3 + (-i)^n/3: max difference {ram:.2e}")
    print(f"levels: {n_levels} readings, every one names level 1 (substrate), its scope, status and observer link")
    print("all independent checks passed")


if __name__ == "__main__":
    main()
