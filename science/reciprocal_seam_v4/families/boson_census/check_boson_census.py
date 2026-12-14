#!/usr/bin/env python3
"""Independent check of boson_census.json. Imports nothing from the experiment, from the
families or from RER: its own byte reading, label sampler, contact rules, set-growing region
reader, ball search, grouping, exact null-P expectations, shuffles (Python random), quaternion
J table, examples, planted controls and method hash. Exit status 1 on any failure.

    OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B \\
        check_boson_census.py --run "$SOURCE" --json boson_census.json

--run defaults to the environment variable SOURCE. --rer (only hashed, never imported) defaults to
the environment variable RER, then to reverse-engineering-reality beside the Collider checkout.
"""

import argparse
import hashlib
import json
import os
import random
import struct
import sys
from collections import Counter
from fractions import Fraction as Fr
from itertools import permutations, product
from math import comb, factorial, sqrt
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
WEB = ROOT / "docs/LSS/data/reciprocal_seam_v4"
SPIN = HERE.parent / "spin_isospin/spin_isospin.json"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
METHOD_1405 = "c1e3fc62c713d3d0d172b1f8485fa02313cc0ffb1679bfd225818b62ef85b441"
# The edits of the Method after 14:05, (now, at 14:05), as the NOTE lists them under "Changes for public
# release" (the citation) and "Changes after the audit" (four amendments).
EDITS = (
    ('the RER note INTERPRETATION_AND_TERMS (section "What an experiment tests")',
     'RER `docs/INTERPRETATION_AND_TERMS.md` ("What an experiment tests")'),
    ('The vacancy itself has the quantum numbers (1, 0, 0) of h and is the vacuum of the one '
     'dictionary; it is no candidate. *Amended after the audit (M2): (1, 0, 0) names the colour '
     'singlet with T = 0 and Y = 0, so Q = 0; under both frame premises the J content of the vacancy '
     'and of the h content is trivial (j = 0, D2).*',
     'The vacancy itself has the quantum numbers (1, 0, 0) of h and is the vacuum of the one '
     'dictionary; it is no candidate.'),
    ('the fraction of three distinct colours is 0.222206 against 2/9 = 0.222222 for byte 0; *amended '
     'after the audit: 6 · 86 · 85 · 85 / 256³ = 0.222212*)',
     'the fraction of three distinct colours is 0.222206 against 2/9 = 0.222222 for byte 0)'),
    ('| Medium kinds and chains | 1 | several observers | archived history read with declared code; '
     'colours supplied for kind (c) and the colour references (*amended after the audit*) |',
     '| Medium kinds and chains | 1 | several observers | archived history read with declared code |'),
    ('A point needs a recorded colour or isospin reading that separates the content from the vacuum '
     'or a colour singlet. *Amended after the audit (M2): this route applies to the gluon only. The '
     'declared h content is the trivial representation under both frame premises (Q = T = Y = 0, '
     'colour singlet, j = 0), the same as the vacancy, the vacuum of the one dictionary, and a colour '
     'or isospin reading reads singlet on both. Quantum numbers alone therefore cannot source an h '
     'point. Source for h needs a recorded material branch or field signature of the region that the '
     'vacancy medium lacks, such as a line or a response.*',
     'A point needs a recorded colour or isospin reading that separates the content from the vacuum '
     'or a colour singlet.'),
)
TOTAL = 296040529
WIN = 65536
STARTS = (0, TOTAL - WIN)
SEED = 2026120202
CHARGE = (0, 1, 1, 1, 0, -3, -3)
FILES = (("keys.u64", 8), ("rows.u8", 48), ("electric.i8", 8), ("neighbors.u32", 12),
         ("ports.u8", 3), ("reverse.u8", 3), ("core-mask.u8", 1))
NAMES = {0: "vacancy", 1: "colour 1", 2: "colour 2", 3: "colour 3", 4: "upper", 5: "lower", 6: "double"}
PATS = ("distinct", "two equal", "all equal")
KINDS = ("a lower among uppers", "b upper among lowers", "c colour among another colour",
         "d upper among vacancies", "d lower among vacancies", "e upper among uppers",
         "e lower among lowers", "e colour among the same colour", "e colour among colours")
OWN_DRAWS = 512

RESULTS = []


def ok(cond, name, detail=""):
    RESULTS.append((bool(cond), name, detail))
    return bool(cond)


def sha_bytes(b):
    return hashlib.sha256(b).hexdigest()


def sha_path(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 23), b""):
            h.update(chunk)
    return h.hexdigest()


def ff(n, k):
    out = 1
    for x in range(k):
        out *= n - x
    return out


# ---------------------------------------------------------------- window reading
class Win:
    def __init__(self, run, idx):
        self.idx = idx
        self.start = start = STARTS[idx]
        raw = {}
        for name, width in FILES:
            with open(run / "material" / name, "rb") as f:
                f.seek(start * width)
                raw[name] = f.read(WIN * width)
            if len(raw[name]) != WIN * width:
                raise SystemExit("short read " + name)
        self.raw = raw
        self.keys = np.frombuffer(raw["keys.u64"], "<u8")
        self.rows = np.frombuffer(raw["rows.u8"], np.uint8).reshape(WIN, 48)
        self.el = np.frombuffer(raw["electric.i8"], np.int8).reshape(WIN, 8).astype(np.int64)
        self.nb = np.frombuffer(raw["neighbors.u32"], "<u4").reshape(WIN, 3).astype(np.int64) - start
        self.ports = np.frombuffer(raw["ports.u8"], np.uint8).reshape(WIN, 3)
        self.rev = np.frombuffer(raw["reverse.u8"], np.uint8).reshape(WIN, 3).astype(np.int64)
        self.core = np.frombuffer(raw["core-mask.u8"], np.uint8).astype(bool)
        rows = self.rows
        rank = rows[:, 8:14].astype(np.int64)
        self.rank = rank[:, 0::2] | (rank[:, 1::2] << 8)
        # contacts, vectorised
        I = np.repeat(np.arange(WIN), 3)
        S = np.tile(np.arange(3), WIN)
        J = self.nb.ravel()
        inside = self.core[I] & (J >= 0) & (J < WIN)
        inside[inside] &= self.core[J[inside]]
        i, s, j = I[inside], S[inside], J[inside]
        t = self.rev[i, s]
        ok(np.all(t < 3), f"w{idx} reverse slot")
        ok(np.all((self.nb[j, t] == i) & (self.rev[j, t] == s)), f"w{idx} reciprocity")
        x = rows[i, 4 + s] >> 4
        y = rows[j, 4 + t] >> 4
        ok(np.all(x == y), f"w{idx} decision at both ends")
        live = x != 3
        i, s, j, t, x = i[live], s[live], j[live], t[live], x[live]
        enrolled = (((rows[i, 7] >> s) & 1) == 1) & (((rows[j, 7] >> t) & 1) == 1)
        ok(np.all(np.isin(x, (0, 1)) & enrolled & (self.rank[i, s] == self.rank[j, t]) & (self.rank[i, s] > 0)),
           f"w{idx} enrolment")
        self.nbr = np.full((WIN, 3), -1, np.int64)
        self.dec = np.full((WIN, 3), -1, np.int64)
        self.nbr[i, s] = j
        self.dec[i, s] = x
        # labels
        load, status, q = rows[:, 1], rows[:, 2], self.el[:, 6]
        self.single = self.core & (load == 1)
        self.held = self.single & (status == 1)
        self.formed = self.single & (status == 2)
        ok(not np.any(self.single & ~self.held & ~self.formed), f"w{idx} single status")
        lab = np.full(WIN + 1, 7, np.int64)
        body = lab[:WIN]  # a view; the last entry is padding
        body[self.core & (load == 0)] = 0
        body[self.core & (load == 2)] = 6
        body[self.formed & (q == 0)] = 4
        body[self.formed & (q == -3)] = 5
        ok(np.all(np.isin(lab[:WIN][self.formed], (4, 5))), f"w{idx} formed labels")
        self.b = {1: np.zeros(WIN, np.int64), 2: np.zeros(WIN, np.int64)}
        bad = 0
        for h in np.flatnonzero(self.held):
            key = int(self.keys[h])
            trial = 0
            while True:
                d = hashlib.sha256(b"reciprocal-seam-electric-stock\x00"
                                   + struct.pack("<4Q", SEED, 0, key, trial)).digest()
                if d[0] < 255:
                    break
                trial += 1
            lab[h] = 1 + d[0] % 5
            bad += not (self.el[h, 5] == self.el[h, 6] == CHARGE[lab[h]])
            self.b[1][h], self.b[2][h] = d[1], d[2]
        ok(bad == 0, f"w{idx} A4 held charges", f"{bad} mismatches")
        self.lab = {0: lab}
        colours = np.flatnonzero((lab[:WIN] >= 1) & (lab[:WIN] <= 3))
        self.colours = colours
        for k in (1, 2):
            x2 = lab.copy()
            x2[colours] = 1 + self.b[k][colours] % 3
            self.lab[k] = x2
        # strict partners
        self.partner = np.full(WIN + 1, -1, np.int64)
        si, ss = np.nonzero(self.dec == 1)
        self.partner[si] = self.nbr[si, ss]
        ok(np.all(self.formed[si]), f"w{idx} strict contacts join formed halves")
        self.pairs = sorted((a, int(self.partner[a])) for a in si.tolist() if a < self.partner[a])
        self.orphans = np.flatnonzero(self.formed & (self.partner[:WIN] < 0))
        # adjacency of singles and of singles plus doubles
        self.adj = {}
        self.adj2 = {}
        dbl = self.core & (load == 2)
        self.dbl = dbl
        for a in np.flatnonzero(self.single | dbl).tolist():
            ns = [int(v) for v in self.nbr[a] if v >= 0]
            if self.single[a]:
                self.adj[a] = {v for v in ns if self.single[v]}
            self.adj2[a] = {v for v in ns if self.single[v] or dbl[v]}

    def window_hashes(self):
        return {name: sha_bytes(self.raw[name]) for name, _ in FILES}


def grow(adj, kmax):
    level = {frozenset([v]) for v in adj}
    out = {}
    for k in range(2, kmax + 1):
        nxt = set()
        for sset in level:
            for x in sset:
                for y in adj[x]:
                    if y not in sset:
                        nxt.add(sset | {y})
        level = nxt
        out[k] = level
    return out


def as_array(sets, k):
    return np.array(sorted(tuple(sorted(x)) for x in sets), np.int64).reshape(-1, k)


def hash_rows(R, start):
    return sha_bytes(np.ascontiguousarray(R + start, "<i8").tobytes())


# ---------------------------------------------------------------- own tallies
def onehot(L, R):
    n, k = R.shape
    oh = np.zeros((n, 8), np.int64)
    idx = np.arange(n)
    for col in range(k):
        oh[idx, L[R[:, col]]] += 1
    return oh


def pattern_of(oh):
    top = np.maximum(np.maximum(oh[:, 1], oh[:, 2]), oh[:, 3])
    return top - 1  # 0 distinct, 1 two equal, 2 all equal (for three colour members)


class Geo:
    """Geometry the tallies need, built by the check's own readers."""

    def __init__(self, w):
        self.w = w
        sets = grow(w.adj, 5)
        self.R = {4: as_array(sets[4], 4), 5: as_array(sets[5], 5)}
        sets2 = grow(w.adj2, 4)[4]
        F = as_array(sets2, 4)
        self.A2full = F[w.dbl[F].sum(1) == 1]
        self.A2 = np.array([[m for m in row if not w.dbl[m]] for row in self.A2full.tolist()],
                           np.int64).reshape(-1, 3)
        # strict contacts inside each region: hit[m] when member m's partner is another member
        self.hit = {}
        for k, R in self.R.items():
            P = w.partner[R]
            hit = np.zeros(R.shape, bool)
            for m in range(k):
                for q in range(k):
                    if m != q:
                        hit[:, m] |= P[:, m] == R[:, q]
            self.hit[k] = (hit, np.where(P >= 0, P, WIN))
        # balls by breadth-first search over all core homes
        self.centres = np.flatnonzero(w.single)
        full = (w.nbr >= 0).sum(1) == 3
        balls = {1: [], 2: []}
        comp = {1: [], 2: []}
        for x in self.centres.tolist():
            ring1 = [int(v) for v in w.nbr[x] if v >= 0]
            ring2 = set()
            for y in ring1:
                ring2.update(int(v) for v in w.nbr[y] if v >= 0)
            b2 = sorted((set(ring1) | ring2) - {x})
            balls[1].append(ring1)  # slot order, as the planted control lists it
            balls[2].append(b2)
            comp[1].append(bool(full[x]))
            comp[2].append(bool(full[x]) and all(full[y] for y in ring1))
        self.balls = {}
        for r in (1, 2):
            width = max(len(b) for b in balls[r])
            arr = np.full((len(balls[r]), width), WIN, np.int64)
            for n, b in enumerate(balls[r]):
                arr[n, :len(b)] = b
            self.balls[r] = (arr, np.array([len(b) for b in balls[r]]), np.array(comp[r]))

    def tally(self, L):
        out = {}
        for k in (4, 5):
            R = self.R[k]
            oh = onehot(L, R)
            c = oh[:, 1] + oh[:, 2] + oh[:, 3]
            u, lo = oh[:, 4], oh[:, 5]
            pat = pattern_of(oh)
            for cc in range(k + 1):
                for uu in range(k + 1 - cc):
                    ll = k - cc - uu
                    sel = (c == cc) & (u == uu) & (lo == ll)
                    out[f"regions{k}/c{cc}u{uu}l{ll}"] = int(sel.sum())
                    if cc == 3:
                        for p in range(3):
                            out[f"regions{k}/c3u{uu}l{ll}/{PATS[p]}"] = int((sel & (pat == p)).sum())
            hit, Pidx = self.hit[k]
            Lr = L[R]
            Lp = L[Pidx]
            weakpair = hit & (((Lr == 4) & (Lp == 5)) | ((Lr == 5) & (Lp == 4)))
            out[f"regions{k}/strict pair inside, u>=1 and l>=1"] = int((hit.any(1) & (u > 0) & (lo > 0)).sum())
            if k == 5:
                neutral = (c == 3) & (u == 1) & (lo == 1)
                out["regions5/c3u1l1/not all equal"] = int((neutral & (pat < 2)).sum())
                for tag, sel in (("strict pair inside", neutral & weakpair.any(1)),
                                 ("isospin not recorded", neutral & ~weakpair.any(1))):
                    out[f"regions5/c3u1l1/{tag}"] = int(sel.sum())
                    out[f"regions5/c3u1l1/{tag}/not all equal"] = int((sel & (pat < 2)).sum())
                    for p in range(3):
                        out[f"regions5/c3u1l1/{tag}/{PATS[p]}"] = int((sel & (pat == p)).sum())
        oh = onehot(L, self.A2)
        c = oh[:, 1] + oh[:, 2] + oh[:, 3]
        for cc in range(4):
            for uu in range(4 - cc):
                out[f"a2/c{cc}u{uu}l{3 - cc - uu}"] = int(((c == cc) & (oh[:, 4] == uu) & (oh[:, 5] == 3 - cc - uu)).sum())
        pat = pattern_of(oh)
        for p in range(3):
            out[f"a2/c3u0l0/{PATS[p]}"] = int(((c == 3) & (pat == p)).sum())
        Lx = L[self.centres]
        for r in (1, 2):
            B, sz, comp = self.balls[r]
            oh = onehot(L, B)  # padding reads label 7
            colx = (Lx >= 1) & (Lx <= 3)
            same = np.take_along_axis(oh, np.clip(Lx, 0, 7)[:, None], 1)[:, 0]
            other_colour = np.zeros(len(Lx), bool)
            for cprime in (1, 2, 3):
                other_colour |= (oh[:, cprime] == sz) & (Lx != cprime)
            kinds = [(Lx == 5) & (oh[:, 4] == sz), (Lx == 4) & (oh[:, 5] == sz), colx & other_colour,
                     (Lx == 4) & (oh[:, 0] == sz), (Lx == 5) & (oh[:, 0] == sz),
                     (Lx == 4) & (oh[:, 4] == sz), (Lx == 5) & (oh[:, 5] == sz),
                     colx & (same == sz), colx & (oh[:, 1] + oh[:, 2] + oh[:, 3] == sz)]
            for name, m in zip(KINDS, kinds):
                m = m & (sz > 0)
                out[f"medium/r{r}/complete/{name}"] = int((m & comp).sum())
                out[f"medium/r{r}/any/{name}"] = int(m.sum())
        return out

    # exact expectations of the five-member W content (two labels `weak`) under nulls P and S
    def exact_w(self, L, weak):
        w = self.w
        R = self.R[5]
        key = "regions5/c3u2l0" if weak == 4 else "regions5/c3u0l2"
        # null P: the labels of all singles permuted; 10 = 5! / (3! 2!) placements of the colours
        c = Counter(L[np.flatnonzero(w.single)].tolist())
        n = sum(c.values())
        ncol = c[1] + c[2] + c[3]
        eP = {key: Fr(len(R) * 10 * ff(ncol, 3) * ff(c[weak], 2), ff(n, 5)),
              key + "/distinct": Fr(len(R) * 10 * 6 * c[1] * c[2] * c[3] * ff(c[weak], 2), ff(n, 5))}
        # null S: held labels drawn without replacement from the held multiset; a strict pair with both
        # homes in the region gives one upper and one lower (no W); every other formed member is the
        # weak label with probability 1/2
        h = Counter(L[np.flatnonzero(w.held)].tolist())
        H = sum(h.values())
        hc = h[1] + h[2] + h[3]
        formed = 5 - w.held[R].sum(1)
        internal = self.hit[5][0].any(1)
        eS = {key: Fr(0), key + "/distinct": Fr(0)}
        for f in (0, 1, 2):
            regions_f = int(((formed == f) & ~internal).sum())
            base = Fr(comb(h[weak], 2 - f), comb(H, 5 - f) * 2 ** f)
            eS[key] += regions_f * comb(hc, 3) * base
            eS[key + "/distinct"] += regions_f * h[1] * h[2] * h[3] * base
        return {k: float(v) for k, v in eP.items()}, {k: float(v) for k, v in eS.items()}

    # exact expectation of every count under null P
    def exact_p(self, L):
        w = self.w
        lab = L[np.flatnonzero(w.single)]
        n = len(lab)
        cnt = Counter(lab.tolist())
        n1, n2, n3, nu, nl = (cnt[v] for v in (1, 2, 3, 4, 5))
        ncol = n1 + n2 + n3
        nc = {1: n1, 2: n2, 3: n3}
        W = {"distinct": 6 * n1 * n2 * n3,
             "two equal": sum(3 * ff(nc[a], 2) * nc[b] for a in nc for b in nc if a != b),
             "all equal": sum(ff(nc[a], 3) for a in nc)}
        check_sum = W["distinct"] + W["two equal"] + W["all equal"] == ff(ncol, 3)
        ok(check_sum, f"w{w.idx} colour pattern identity")
        out = {}

        def regions(k, R, prefix):
            N = len(R)
            for cc in range(k + 1):
                for uu in range(k + 1 - cc):
                    ll = k - cc - uu
                    mult = factorial(k) // (factorial(cc) * factorial(uu) * factorial(ll))
                    out[f"{prefix}/c{cc}u{uu}l{ll}"] = Fr(N * mult * ff(ncol, cc) * ff(nu, uu) * ff(nl, ll), ff(n, k))
                    if cc == 3:
                        m3 = factorial(k) // (6 * factorial(uu) * factorial(ll))
                        for p in PATS:
                            if prefix == "a2" and (uu, ll) != (0, 0):
                                continue
                            out[f"{prefix}/c3u{uu}l{ll}/{p}"] = Fr(N * m3 * W[p] * ff(nu, uu) * ff(nl, ll), ff(n, k))

        for k in (4, 5):
            regions(k, self.R[k], f"regions{k}")
            hit, _ = self.hit[k]
            ns = int(hit.any(1).sum())
            pu0 = Fr(ff(n - nu, k), ff(n, k))
            pl0 = Fr(ff(n - nl, k), ff(n, k))
            pul0 = Fr(ff(n - nu - nl, k), ff(n, k))
            out[f"regions{k}/strict pair inside, u>=1 and l>=1"] = ns * (1 - pu0 - pl0 + pul0)
            if k == 5:
                s_total = int(hit.sum()) // 2  # strict contacts inside, summed over regions
                for p in PATS:
                    out[f"regions5/c3u1l1/strict pair inside/{p}"] = Fr(s_total * 2 * nu * nl * W[p], ff(n, 5))
                out["regions5/c3u1l1/strict pair inside"] = sum(out[f"regions5/c3u1l1/strict pair inside/{p}"]
                                                                 for p in PATS)
                for p in PATS:
                    out[f"regions5/c3u1l1/isospin not recorded/{p}"] = (out[f"regions5/c3u1l1/{p}"]
                                                                       - out[f"regions5/c3u1l1/strict pair inside/{p}"])
                out["regions5/c3u1l1/isospin not recorded"] = (out["regions5/c3u1l1"]
                                                               - out["regions5/c3u1l1/strict pair inside"])
                for tag in ("strict pair inside", "isospin not recorded"):
                    out[f"regions5/c3u1l1/{tag}/not all equal"] = (out[f"regions5/c3u1l1/{tag}/distinct"]
                                                                   + out[f"regions5/c3u1l1/{tag}/two equal"])
                out["regions5/c3u1l1/not all equal"] = out["regions5/c3u1l1/distinct"] + out["regions5/c3u1l1/two equal"]
        regions(3, self.A2, "a2")
        for r in (1, 2):
            B, sz, comp = self.balls[r]
            fixed = L[B]
            singles_in = w.single[np.minimum(B, WIN - 1)] & (B < WIN)
            nsing = singles_in.sum(1)
            nvac = ((fixed == 0) & (B < WIN)).sum(1)
            acc = {k: [Fr(0), Fr(0)] for k in KINDS}
            for n_, (m, ms, mv, cp) in enumerate(zip(sz.tolist(), nsing.tolist(), nvac.tolist(), comp.tolist())):
                if m == 0:
                    continue
                den = ff(n, m + 1)
                vals = {}
                if ms == m:
                    vals[KINDS[0]] = Fr(nl * ff(nu, m), den)
                    vals[KINDS[1]] = Fr(nu * ff(nl, m), den)
                    vals[KINDS[2]] = Fr(sum(nc[a] * ff(nc[b], m) for a in nc for b in nc if a != b), den)
                    vals[KINDS[5]] = Fr(ff(nu, m + 1), den)
                    vals[KINDS[6]] = Fr(ff(nl, m + 1), den)
                    vals[KINDS[7]] = Fr(sum(ff(nc[a], m + 1) for a in nc), den)
                    vals[KINDS[8]] = Fr(ff(ncol, m + 1), den)
                if mv == m:
                    vals[KINDS[3]] = Fr(nu, n)
                    vals[KINDS[4]] = Fr(nl, n)
                for key, v in vals.items():
                    acc[key][1] += v
                    if cp:
                        acc[key][0] += v
            for key in KINDS:
                out[f"medium/r{r}/complete/{key}"] = acc[key][0]
                out[f"medium/r{r}/any/{key}"] = acc[key][1]
        return {k: float(v) for k, v in out.items()}

    def shuffle(self, L, kind, rnd):
        w = self.w
        x = L.copy()
        if kind == "P":
            idx = np.flatnonzero(w.single)
        elif kind == "C":
            idx = np.flatnonzero((L[:WIN] >= 1) & (L[:WIN] <= 3))
        else:
            idx = np.flatnonzero(w.held)
        vals = L[idx].tolist()
        rnd.shuffle(vals)
        x[idx] = vals
        if kind == "S":
            for a, b in w.pairs:
                if rnd.getrandbits(1):
                    x[a], x[b] = 4, 5
                else:
                    x[a], x[b] = 5, 4
            for a in w.orphans.tolist():
                x[a] = 4 if rnd.getrandbits(1) else 5
        return x


# ---------------------------------------------------------------- chains
def chains(w):
    rep = {}
    for k, (a, b) in enumerate(w.pairs):
        rep[a] = rep[b] = k
    parent = list(range(len(w.pairs)))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    deg = Counter()
    nbridge = 0
    for a in rep:
        for s in range(3):
            v = int(w.nbr[a, s])
            if v > a and w.dec[a, s] == 0 and v in rep and rep[v] != rep[a]:
                nbridge += 1
                deg[rep[a]] += 1
                deg[rep[v]] += 1
                parent[find(rep[a])] = find(rep[v])
    groups = {}
    for k in range(len(w.pairs)):
        groups.setdefault(find(k), []).append(k)

    def cut(h):
        for s in range(3):
            v = int(w.nb[h, s])
            if v < 0 or v >= WIN or not w.core[v]:
                return True
            if w.dec[h, s] == 0 and w.formed[v] and w.partner[v] < 0:
                return True
        return False

    out = []
    for members in groups.values():
        n = len(members)
        nb_ = sum(deg[m] for m in members) // 2
        degs = sorted((deg[m] for m in members), reverse=True)
        if nb_ == n - 1:
            shape = "chain" if degs[0] <= 2 else "branched tree"
        elif nb_ == n and n >= 3 and set(degs) == {2}:
            shape = "ring"
        else:
            shape = "other cyclic"
        out.append(dict(members=sorted(members), n=n, bridges=nb_, degs=degs, shape=shape,
                        cut=any(cut(h) for m in members for h in w.pairs[m])))
    return out, nbridge, deg


# ---------------------------------------------------------------- J content from quaternions
PHI = (1 + sqrt(5)) / 2


def group_2i():
    els = []
    for i in range(4):
        for sgn in (1, -1):
            q = [0.0] * 4
            q[i] = sgn
            els.append(("unit", tuple(q)))
    for signs in product((1, -1), repeat=4):
        els.append(("half", tuple(0.5 * s for s in signs)))
    base = (0.0, 1.0, 1 / PHI, PHI)
    even = [p for p in permutations(range(4))
            if sum(1 for a in range(4) for b in range(a + 1, 4) if p[a] > p[b]) % 2 == 0]
    for p in even:
        for signs in product((1, -1), repeat=3):
            v = [0.0, signs[0] * 1.0, signs[1] / PHI, signs[2] * PHI]
            q = [0.0] * 4
            for a in range(4):
                q[p[a]] = 0.5 * v[a]
            els.append(("icosian", tuple(q)))
    return els


def galois(q):
    # sqrt5 -> -sqrt5 on coordinates in {0, +-1/2, +-1, +-phi/2, +-1/(2 phi)}: phi -> -1/phi, 1/phi -> -phi
    out = []
    for x in q:
        ax = abs(x)
        if abs(ax - PHI / 2) < 1e-9:
            out.append(-np.sign(x) / (2 * PHI))
        elif abs(ax - 1 / (2 * PHI)) < 1e-9:
            out.append(-np.sign(x) * PHI / 2)
        else:
            out.append(x)
    return tuple(out)


def su2(q):
    a, b, c, d = q
    return np.array([[a + 1j * b, c + 1j * d], [-c + 1j * d, a - 1j * b]])


def so3(q):
    a, b, c, d = q
    return np.array([[a * a + b * b - c * c - d * d, 2 * (b * c - a * d), 2 * (b * d + a * c)],
                     [2 * (b * c + a * d), a * a - b * b + c * c - d * d, 2 * (c * d - a * b)],
                     [2 * (b * d - a * c), 2 * (c * d + a * b), a * a - b * b - c * c + d * d]])


def elementary(ev, n):
    e = [1.0 + 0j] + [0j] * n
    for x in ev:
        for k in range(n, 0, -1):
            e[k] += e[k - 1] * x
    return e


def conjugate(lam):
    return [sum(1 for r in lam if r > j) for j in range(lam[0])] if lam else []


def dual_jt(ev, lam):
    if not lam:
        return 1.0 + 0j
    lc = conjugate(lam)
    e = elementary(ev, sum(lam) + len(ev) + 2)

    def E(k):
        return e[k] if 0 <= k < len(e) else 0j

    M = np.array([[E(lc[i] - i + j) for j in range(len(lc))] for i in range(len(lc))])
    return complex(np.linalg.det(M))


def j_table(els):
    chi2 = [np.trace(su2(q)) for _, q in els]
    chi2g = [np.trace(su2(galois(q))) for _, q in els]
    ev2 = [np.linalg.eigvals(su2(q)) for _, q in els]

    def spin(n2, ev):
        x = ev[0]
        return sum(x ** (n2 - 2 * m) for m in range(n2 + 1))

    irr = {"1": [1.0 + 0j] * 120, "2": chi2, "2'": chi2g}
    irr["3"] = [spin(2, e) for e in ev2]
    irr["3'"] = [c * c - 1 for c in chi2g]
    irr["4"] = [spin(3, e) for e in ev2]
    irr["4'"] = [a * b for a, b in zip(chi2, chi2g)]
    irr["5"] = [spin(4, e) for e in ev2]
    irr["6"] = [spin(5, e) for e in ev2]

    def inner(x, y):
        return sum(a * np.conj(b) for a, b in zip(x, y)) / 120

    orth = all(abs(inner(irr[a], irr[b]) - (a == b)) < 1e-9 for a in irr for b in irr)

    def dec(ch):
        out = {}
        for name, x in irr.items():
            m = inner(ch, x)
            if abs(m.imag) > 1e-9 or abs(m.real - round(m.real)) > 1e-9 or round(m.real) < 0:
                raise SystemExit("non-integer multiplicity")
            if round(m.real):
                out[name] = int(round(m.real))
        return out

    lowest = {}
    for n2 in range(9):
        for name in dec([spin(n2, e) for e in ev2]):
            lowest.setdefault(name, Fr(n2, 2))
    blocks = {"i_slow_frame_is_space": ([np.linalg.eigvals(so3(q)) for _, q in els],
                                        [np.linalg.eigvals(su2(galois(q))) for _, q in els]),
              "ii_fast_frame_is_space": ([np.linalg.eigvals(so3(galois(q))) for _, q in els], ev2)}

    def content(lam, mu):
        row = {}
        for prem, (evc, evw) in blocks.items():
            ch = [dual_jt(a, lam) * dual_jt(b, mu) for a, b in zip(evc, evw)]
            d = dec(ch)
            row[prem] = d
            row["dimension"] = int(round(ch[0].real))
            minus = [k for k, (_, q) in enumerate(els) if q == (-1.0, 0.0, 0.0, 0.0)][0]
            row["z"] = int(round((ch[minus] / ch[0]).real))
        return row

    return orth, lowest, content


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--run", type=Path, default=os.environ.get("SOURCE"))
    ap.add_argument("--json", type=Path, required=True)
    rer = os.environ.get("RER") or ROOT.parent / "reverse-engineering-reality"
    ap.add_argument("--rer", type=Path, default=Path(rer))
    args = ap.parse_args()
    if args.run is None:
        ap.error("give --run or set SOURCE to the archived cut")
    J = json.loads(args.json.read_text())
    ok(sha_path(args.run / "manifest.json") == MANIFEST == J["manifest_sha256"], "manifest digest")
    note = (HERE / "NOTE.md").read_text()
    a = note.index("\n## Method\n") + 1
    b = note.index("\n## ", a)
    method = note[a:b]
    ok(sha_bytes(method.encode()) == J["method_sha256"], "method hash (as it stands)")
    at_1405 = method
    for now, then in EDITS:
        at_1405 = at_1405.replace(now, then) if at_1405.count(now) == 1 else ""
    ok([list(e) for e in EDITS] == [[d["now"], d["at_1405"]] for d in J["method_edits_after_1405"]]
       and sha_bytes(at_1405.encode()) == METHOD_1405 == J["method_sha256_at_1405"],
       f"method hash at 14:05 (the {len(EDITS)} listed edits reverted)")
    c = note.index("\n## Changes after 14:05")
    d = note.index("\n## ", c + 1)
    ok(sha_bytes(note[c + 1:d].encode()) == J["changes_sha256"], "changes hash")
    raw = {}
    for rel, path in (("docs/LSS/data/reciprocal_seam_v4/markers.json", WEB / "markers.json"),
                      ("docs/LSS/data/reciprocal_seam_v4/regions.json", WEB / "regions.json"),
                      ("docs/LSS/data/reciprocal_seam_v4/collective.json", WEB / "collective.json"),
                      ("science/reciprocal_seam_v4/families/spin_isospin/spin_isospin.json", SPIN)):
        raw[rel] = path.read_bytes()  # read once: the hash and the reading use the same bytes
        ok(sha_bytes(raw[rel]) == J["inputs"][rel], f"input hash {rel}")
    markers, regions_pub, collective, spin_doc = (json.loads(b) for b in raw.values())
    mods = J["inputs"]["imported_modules"]
    for tag, base in (("collider", ROOT), ("rer", args.rer)):
        own = {k: v for k, v in mods.items() if k.startswith(tag + ":")}
        ok(own and all((base / k.split(":", 1)[1]).is_file() and sha_path(base / k.split(":", 1)[1]) == v
                       for k, v in own.items()), f"{tag} module hashes ({len(own)} files) equal the files now")

    ws = [Win(args.run, i) for i in range(2)]
    geos = []
    for w in ws:
        ok(w.window_hashes() == markers["windows"][w.idx]["input_sha256"], f"w{w.idx} buffer hashes vs markers.json")
        ok(w.window_hashes() == J["inputs"]["window_buffers"][w.idx]["sha256"], f"w{w.idx} buffer hashes vs JSON")
        g = Geo(w)
        geos.append(g)
        sub = J["A_regions"]["subcounts"][w.idx]
        for k in (4, 5):
            ok(hash_rows(g.R[k], w.start) == sub[f"regions{k}"]["member_rows_sha256"]
               and len(g.R[k]) == sub[f"regions{k}"]["regions"], f"w{w.idx} A1 regions k={k} (set-growing = ESU)")
            hit, _ = g.hit[k]
            ok(int(hit.any(1).sum()) == sub[f"regions{k}"]["with_strict_pair_inside"]
               and int((hit.sum(1) == 4).sum()) == sub[f"regions{k}"]["with_two_strict_pairs_inside"]
               and int(w.formed[g.R[k]].any(1).sum()) == sub[f"regions{k}"]["with_formed_half"]
               and int(w.held[g.R[k]].all(1).sum()) == sub[f"regions{k}"]["only_held_singles"],
               f"w{w.idx} k={k} geometry sub-counts")
            # booked weak pairs
            L = w.lab[0]
            shared = 0
            diffs = 0
            for row in g.R[k].tolist():
                weak = [m for m in row if L[m] in (4, 5)]
                colour = [m for m in row if 1 <= L[m] <= 3]
                if len(weak) != 2 or len(colour) != k - 2:
                    continue
                x, y = weak
                sx, sy = int(w.el[x, 7]), int(w.el[y, 7])
                if 0 <= sx < 3 and 0 <= sy < 3 and w.nbr[x, sx] == y and w.nbr[y, sy] == x:
                    shared += 1
                    dx = int(w.el[x, 3] - w.el[x, sx])
                    dy = int(w.el[y, 3] - w.el[y, sy])
                    diffs += dx == CHARGE[L[y]] - CHARGE[L[x]] and dy == -dx
            ok(shared == sub[f"regions{k}"]["weak_pair_sharing_a_booked_exchange"]
               and diffs == sub[f"regions{k}"]["weak_pair_bookings_whose_delivery_is_the_charge_difference"],
               f"w{w.idx} k={k} booked weak pairs")
        ok(hash_rows(g.A2full, w.start) == sub["a2"]["member_rows_sha256"], f"w{w.idx} A2 four-sets")
        wj = J["windows"][w.idx]
        ok(wj["singles"] == int(w.single.sum()) and wj["held_singles"] == int(w.held.sum())
           and wj["strict_pairs_inside"] == len(w.pairs)
           and wj["formed_halves_with_partner_outside"] == len(w.orphans)
           and wj["held_labels"] == {NAMES[v]: int((w.lab[0][np.flatnonzero(w.held)] == v).sum()) for v in range(1, 6)}
           and wj["colours_byte1"] == {str(v): int((w.lab[1][w.colours] == v).sum()) for v in (1, 2, 3)}
           and wj["colours_byte2"] == {str(v): int((w.lab[2][w.colours] == v).sum()) for v in (1, 2, 3)},
           f"w{w.idx} window table")
        # A3: own path enumeration
        q = w.el[:, 6]
        tr = hashlib.sha256()
        n4 = n5 = 0
        have4 = set(map(tuple, g.R[4].tolist()))
        have5 = set(map(tuple, g.R[5].tolist()))
        missing = 0

        def quiet_held(i, seen):
            for s in range(3):
                if (w.rows[i, 4 + s] >> 4) != 0 or w.nbr[i, s] < 0:
                    continue
                j = int(w.nbr[i, s])
                if j not in seen and w.held[j]:
                    yield j

        for hA in np.flatnonzero(w.formed).tolist():
            s = int(w.rows[hA, 3])
            hH = int(w.nbr[hA, s])
            if hH < 0:
                continue
            for hB in quiet_held(hA, {hH, hA}):
                for hC in quiet_held(hB, {hH, hA, hB}):
                    homes = [hH, hA, hB, hC]
                    tr.update(np.array([4, *(w.start + x for x in homes), *q[homes[1:]].tolist()], "<i4").tobytes())
                    n4 += 1
                    missing += tuple(sorted(homes)) not in have4
                    for hD in quiet_held(hC, {hH, hA, hB, hC}):
                        homes5 = homes + [hD]
                        tr.update(np.array([5, *(w.start + x for x in homes5), *q[homes5[1:]].tolist()],
                                           "<i4").tobytes())
                        n5 += 1
                        missing += tuple(sorted(homes5)) not in have5
        pub = regions_pub["windows"][w.idx]
        ok(tr.hexdigest() == pub["paths_sha256"] and n4 == pub["observed"]["paths"]
           and n5 == pub["observed"]["extensions"] and missing == 0, f"w{w.idx} A3 published paths are regions")

    # ---------------------------------------------------------------- observed counts
    own_obs = [g.tally(w.lab[0]) for w, g in zip(ws, geos)]
    pub_obs = J["A_regions"]["windows_observed"]
    for w in range(2):
        ok(own_obs[w] == pub_obs[w], f"w{w} observed counts (all keys)",
           str([k for k in own_obs[w] if own_obs[w][k] != pub_obs[w].get(k)][:5]))
    table = J["B_nulls"]["table"]
    keys = list(table)
    ok(set(keys) == set(own_obs[0]), "key set")
    for b in (1, 2):
        own_b = [g.tally(w.lab[b]) for w, g in zip(ws, geos)]
        shift = J["B_nulls"]["colour_shift"]["full"][f"byte {b}"]
        ok(all(shift[k]["observed"] == own_b[0][k] + own_b[1][k] for k in shift), f"byte {b} colour counts")

    # ---------------------------------------------------------------- exact null-P means
    exact = {k: 0.0 for k in keys}
    for w, g in zip(ws, geos):
        for k, v in g.exact_p(w.lab[0]).items():
            exact[k] += v
    worst = 0.0
    bad = []
    for k in keys:
        m, s = table[k]["P"]["mean"], table[k]["P"]["sd"]
        if s > 0:
            dev = abs(m - exact[k]) / (s / sqrt(256))
            worst = max(worst, dev)
            if dev > 4:
                bad.append((k, m, exact[k], dev))
        elif abs(m - exact[k]) > 4 * sqrt(exact[k] / 256) + 1e-9:
            # all draws equal: the sample spread gives no scale; use the Poisson standard error
            bad.append((k, m, exact[k], None))
    ok(not bad, "null-P means within 4 standard errors of the exact expectations",
       f"worst {worst:.2f} SE; {bad[:3]}")

    # ---------------------------------------------------------------- own shuffles
    own = {n: np.zeros((OWN_DRAWS, len(keys))) for n in ("P", "S", "C")}
    for n_i, kind in enumerate(("P", "S", "C")):
        for d_i in range(OWN_DRAWS):
            tot = Counter()
            for w, g in zip(ws, geos):
                rnd = random.Random(f"check-{kind}-{w.idx}-{d_i}")
                t = g.tally(g.shuffle(w.lab[0], kind, rnd))
                tot.update(t)
            own[kind][d_i] = [tot[k] for k in keys]
    sd_bad, mean_bad, compared = [], [], 0
    for kind in ("P", "S", "C"):
        for n_k, k in enumerate(keys):
            m1, s1 = table[k][kind]["mean"], table[k][kind]["sd"]
            m2, s2 = own[kind][:, n_k].mean(), own[kind][:, n_k].std(ddof=1)
            if abs(m1 - m2) > 5 * sqrt(s1 * s1 / 256 + s2 * s2 / OWN_DRAWS) + 0.05:
                mean_bad.append((kind, k, m1, round(m2, 3)))
            if m1 >= 20 and m2 >= 20 and s1 > 0:
                compared += 1
                if not 0.8 <= s2 / s1 <= 1.25:
                    sd_bad.append((kind, k, s1, round(s2, 3)))
    ok(not mean_bad, "null means agree with the check's own shuffles", str(mean_bad[:4]))
    ok(not sd_bad, f"null spreads within 0.8-1.25 ({compared} compared)", str(sd_bad[:4]))

    # ---------------------------------------------------------------- verdicts from published moments
    vbad = []
    obs_comb = {k: own_obs[0][k] + own_obs[1][k] for k in keys}
    for k in keys:
        for kind in ("P", "S", "C"):
            row = table[k][kind]
            if row["sd"] > 0:
                z = (obs_comb[k] - row["mean"]) / row["sd"]
                v = "enriched" if z > 3 else "depleted" if z < -3 else "within 3 sigma"
                if v != row["verdict"] and abs(abs(z) - 3) > 0.01:
                    vbad.append((k, kind, z, row["verdict"]))
            elif row["verdict"] != "s = 0":
                vbad.append((k, kind, None, row["verdict"]))
    ok(not vbad, "verdicts", str(vbad[:4]))
    tests = sum(1 for k in keys for kind in ("P", "S", "C") if table[k][kind]["sd"] > 0)
    ok(tests == J["B_nulls"]["tests"], "number of tests")
    pc1 = table["regions5/strict pair inside, u>=1 and l>=1"]["P"]
    ok(((obs_comb["regions5/strict pair inside, u>=1 and l>=1"] - pc1["mean"]) / pc1["sd"] > 3)
       == J["B_nulls"]["pc1"]["passed"], "PC1 verdict")

    # ---------------------------------------------------------------- planted controls
    # PC2: planted W+ (two uppers; the Method's f = 0.01, 0.03, 0.10 and f = 0.02 added after the audit)
    # and planted W- (two lowers, added after the audit)
    plant_bad = []
    for sign, blkname, weak in (("W+", "pc2", 4), ("W-", "pc2_w_minus", 5)):
        key = "regions5/c3u2l0" if weak == 4 else "regions5/c3u0l2"
        wk = (key, key + "/distinct")
        byf = J["B_nulls"][blkname]["by_fraction"]
        ok(list(byf) == ["0.01", "0.02", "0.03", "0.10"], f"PC2 {sign} fractions")
        for f in ("0.01", "0.02", "0.03", "0.10"):
            blk = byf[f]
            tot, exP, exS = Counter(), Counter(), Counter()
            for w, g in zip(ws, geos):
                R = g.R[5]
                cand = R[w.held[R].all(1)]
                order = np.random.default_rng([2026121401, w.idx]).permutation(len(cand))
                n = int(round(float(f) * int(w.held.sum()) / 5))
                used, pick = set(), []
                for o in order.tolist():
                    mem = cand[o].tolist()
                    if not used.intersection(mem):
                        pick.append(mem)
                        used.update(mem)
                        if len(pick) == n:
                            break
                x = w.lab[0].copy()
                for mem in pick:
                    x[mem] = [1, 2, 3, weak, weak]
                ok(hash_rows(np.array(pick, np.int64), w.start) == blk["windows"][w.idx]["rows_sha256"],
                   f"PC2 {sign} f={f} w{w.idx} planted regions")
                t = g.tally(x)
                tot.update({k: t[k] for k in wk})
                eP, eS = g.exact_w(x, weak)
                exP.update(eP)
                exS.update(eS)
            ok(all(tot[k] == blk["counts"][k]["observed"] for k in wk), f"PC2 {sign} f={f} observed")
            for k in wk:
                for nl, ex in (("P", exP), ("S", exS)):
                    m, s = blk["counts"][k][nl]["mean"], blk["counts"][k][nl]["sd"]
                    if abs(m - ex[k]) > 4 * s / sqrt(256):
                        plant_bad.append((sign, f, k, nl, m, round(ex[k], 2)))
            z = {(k, nl): (tot[k] - blk["counts"][k][nl]["mean"]) / blk["counts"][k][nl]["sd"]
                 for k in wk for nl in ("P", "S")}
            ok(all(v > 3 for v in z.values()) == blk["enriched_under_both"]
               and all(z[(k, "S")] > 3 for k in wk) == blk["enriched_under_S"], f"PC2 {sign} f={f} verdicts")
    ok(not plant_bad, "PC2 null means within 4 standard errors of the exact null-P and null-S expectations",
       str(plant_bad[:3]))
    ok(J["B_nulls"]["pc2"]["passed"] == J["B_nulls"]["pc2"]["by_fraction"]["0.10"]["enriched_under_both"],
       "PC2 criterion (W+ at f = 0.10 under both nulls)")
    ok([[int(g.balls[r][2].sum()) for g in geos] for r in (1, 2)]
       == [J["C1_medium"]["complete_ball_centres"][f"r{r}"] for r in (1, 2)], "complete ball centres, r = 1 and 2")
    blk = J["B_nulls"]["pc3"]
    key = "medium/r1/complete/" + KINDS[0]
    tot = 0
    for w, g, nballs in zip(ws, geos, (50, 25)):
        B, sz, comp = g.balls[1]
        okc = comp & w.held[g.centres] & np.where(B < WIN, w.held[np.minimum(B, WIN - 1)], False).all(1)
        cand = np.flatnonzero(okc)
        order = np.random.default_rng([2026121402, w.idx]).permutation(len(cand))
        used, pick = set(), []
        for o in order.tolist():
            nn = cand[o]
            mem = [int(g.centres[nn])] + [int(v) for v in B[nn]]
            if not used.intersection(mem):
                pick.append(mem)
                used.update(mem)
                if len(pick) == nballs:
                    break
        x = w.lab[0].copy()
        for mem in pick:
            x[mem[0]] = 5
            x[mem[1:]] = 4
        ok(hash_rows(np.array(pick, np.int64), w.start) == blk["windows"][w.idx]["rows_sha256"],
           f"PC3 w{w.idx} planted balls")
        tot += g.tally(x)[key]
    ok(tot == blk["counts"][key]["observed"], "PC3 observed")
    ok(all((tot - blk["counts"][key][n]["mean"]) / blk["counts"][key][n]["sd"] > 3 for n in ("P", "S"))
       == blk["passed"], "PC3 verdict")

    # ---------------------------------------------------------------- chains
    deg_core = collective["census"]["degrees"]
    total = collective["census"]["repairs"]
    shapes = {s["name"]: s["count"] for s in collective["shapes"]}
    groups_core = deg_core[0] + collective["census"]["groups"]
    obs_deg, obs_shape = Counter(), Counter()
    longest = 0
    for w in ws:
        groups, nbridge, deg = chains(w)
        pw = J["C2_chains"]["windows"][w.idx]
        ok(pw["repairs"] == len(w.pairs) and pw["bridges"] == nbridge and pw["groups"] == len(groups)
           and pw["cut_groups"] == sum(gr["cut"] for gr in groups), f"w{w.idx} chains")
        for gr in groups:
            if gr["cut"]:
                continue
            if gr["shape"] == "chain":
                longest = max(longest, gr["n"])
            for m in gr["members"]:
                obs_deg["0" if deg[m] == 0 else "1" if deg[m] == 1 else ">=2"] += 1
            name = ("isolated repair" if gr["n"] == 1 else "linked pair" if gr["n"] == 2 and gr["shape"] == "chain"
                    else "chain of 3" if gr["n"] == 3 and gr["shape"] == "chain" else "all other groups")
            obs_shape[name] += 1
    cmp_ = J["C2_chains"]["comparison"]
    nrep, ngrp = sum(obs_deg.values()), sum(obs_shape.values())
    pdeg = {"0": deg_core[0] / total, "1": deg_core[1] / total, ">=2": sum(deg_core[2:]) / total}
    pshape = {"isolated repair": deg_core[0] / groups_core, "linked pair": shapes["linked pair"] / groups_core,
              "chain of 3": shapes["chain of 3"] / groups_core}
    pshape["all other groups"] = 1 - sum(pshape.values())
    zs = []
    for cls, p in pdeg.items():
        zs.append((obs_deg[cls] - nrep * p) / sqrt(nrep * p * (1 - p)))
        ok(obs_deg[cls] == cmp_["degrees"][cls]["observed"], f"C2 degree class {cls}")
    for cls, p in pshape.items():
        zs.append((obs_shape[cls] - ngrp * p) / sqrt(ngrp * p * (1 - p)))
        ok(obs_shape[cls] == cmp_["shapes"][cls]["observed"], f"C2 shape class {cls}")
    ok((all(abs(z) <= 3 for z in zs) and min(nrep * p for p in pdeg.values()) >= 5
        and min(ngrp * p for p in pshape.values()) >= 5) == cmp_["passed"], "C2 verdict")

    # ---------------------------------------------------------------- J content
    els = group_2i()
    ok(len(els) == 120 and len({tuple(round(x, 9) for x in q) for _, q in els}) == 120
       and all(abs(sum(x * x for x in q) - 1) < 1e-12 for _, q in els), "120 distinct unit quaternions")
    orth, lowest, content = j_table(els)
    ok(orth, "2I irreps orthonormal")
    jb = J["D_j_content"]
    ok({k: str(v) for k, v in lowest.items()} == jb["lowest_j_of_each_irrep"], "lowest j of each irrep")
    rows_ok = True
    for row in jb["rows"]:
        mine = content(row["colour_partition"], row["weak_partition"])
        for prem in ("i_slow_frame_is_space", "ii_fast_frame_is_space"):
            rows_ok &= mine[prem] == row[prem]["irreps"]
        rows_ok &= mine["dimension"] == row["dimension"] and mine["z"] == row["z"]
    ok(rows_ok and len(jb["rows"]) == 58, "J table rows (quaternions, dual Jacobi-Trudi)")
    cands_ok = True
    for name, row in jb["candidates"].items():
        mine = content(row["colour_partition"], row["weak_partition"])
        for prem in ("i_slow_frame_is_space", "ii_fast_frame_is_space"):
            cands_ok &= mine[prem] == row[prem]["irreps"]
            low = min(lowest[k] for k in mine[prem])
            cands_ok &= str(low) == row[prem]["lowest"]
    ok(cands_ok, "J candidates")
    h = content([1, 1, 1], [1, 1])
    ok((h["i_slow_frame_is_space"] == {"1": 1} == h["ii_fast_frame_is_space"])
       == jb["claim_lambda3_x_lambda2_trivial_under_both"] is True, "claim: Lambda3 x Lambda2 trivial")
    wc, gc = content([1, 1, 1], [2]), content([2, 1], [1, 1])
    nb = [p for p in ("i_slow_frame_is_space", "ii_fast_frame_is_space") if not ("3" in wc[p] and "3" in gc[p])]
    ok(nb == jb["premises_where_gluon_and_w_do_not_both_carry_j1"], "premises without j = 1 for both")
    spin_iso = spin_doc["j_content"]["objects"]
    objs = {"vacancy": ([], []), "colour single": ([1], []), "weak single": ([], [1]),
            "up-type pair, Lambda^2(colour)": ([1, 1], []), "down, weak x Lambda^2(colour)": ([1, 1], [1]),
            "anti-up, weak x colour": ([1], [1]), "three-colour singlet, Lambda^3(colour)": ([1, 1, 1], []),
            "W content, Lambda^3(colour) x Sym^2(weak)": ([1, 1, 1], [2]),
            "weak pair singlet, Lambda^2(weak)": ([], [1, 1]), "weak pair triplet, Sym^2(weak)": ([], [2])}
    ok(all(content(*objs[o["object"]])[p] == o[p]["irreps"] for o in spin_iso
           for p in ("i_slow_frame_is_space", "ii_fast_frame_is_space")), "spin_isospin objects")

    # ---------------------------------------------------------------- examples
    ex_ok = True
    detail = []
    for kind, lst in J["E_examples"]["kinds"].items():
        for e in lst:
            w = ws[e["window"]]
            mem = [r - w.start for r in e["rows"]]
            L = w.lab[0]
            good = [NAMES[int(L[m])] for m in mem] == e["labels"]
            good &= [int(w.keys[m]) for m in mem] == e["offsets"]
            S = set(mem)
            mine = sorted((w.start + i, w.start + int(w.nbr[i, s]), s, int(w.rev[i, s]), int(w.dec[i, s]))
                          for i in mem for s in range(3) if w.nbr[i, s] >= 0 and int(w.nbr[i, s]) in S
                          and i < w.nbr[i, s])
            theirs = sorted((x["rows"][0], x["rows"][1], x["slots"][0], x["slots"][1], x["decision"]) for x in e["edges"])
            good &= mine == theirs
            good &= all(x["ports"] == [int(w.ports[x["rows"][0] - w.start, x["slots"][0]]),
                                       int(w.ports[x["rows"][1] - w.start, x["slots"][1]])] for x in e["edges"])
            labs = Counter(int(L[m]) for m in mem)
            col = sorted(int(L[m]) for m in mem if 1 <= L[m] <= 3)
            if kind.startswith("W+"):
                good &= labs[4] == 2 and col == [1, 2, 3] and len(mem) == 5
            elif kind.startswith("W-"):
                good &= labs[5] == 2 and col == [1, 2, 3] and len(mem) == 5
            elif kind.startswith("neutral") or kind.startswith("gluon"):
                good &= labs[4] == 1 and labs[5] == 1 and len(col) == 3
                strict = any(w.partner[m] in S and {L[m], L[w.partner[m]]} == {4, 5} for m in mem)
                if "without" in kind:
                    good &= col == [1, 2, 3] and not strict
                elif "with a strict" in kind:
                    good &= strict
                else:
                    good &= len(set(col)) > 1
            elif kind.startswith("three colours"):
                good &= len(col) == 3 and sum(1 for m in mem if w.dbl[m]) == 1
            elif kind.startswith("medium"):
                x = e["centre_row"] - w.start
                ball = [m for m in mem if m != x]
                good &= sorted(ball) == sorted(int(v) for v in w.nbr[x] if v >= 0) and (w.nbr[x] >= 0).all()
                lb = [int(L[m]) for m in ball]
                if "a lower" in kind:
                    good &= L[x] == 5 and set(lb) == {4}
                elif "b upper" in kind:
                    good &= L[x] == 4 and set(lb) == {5}
                elif "c colour" in kind:
                    good &= 1 <= L[x] <= 3 and len(set(lb)) == 1 and lb[0] in (1, 2, 3) and lb[0] != L[x]
                else:
                    good &= L[x] in (4, 5) and set(lb) == {0}
            elif kind.startswith("longest"):
                reps = [tuple(r - w.start for r in p) for p in e["repairs"]]
                good &= all(w.partner[a] == b for a, b in reps) and e["chain_length"] == longest
            if not good:
                detail.append((kind, e["rows"]))
            ex_ok &= bool(good)
    ok(ex_ok, "examples: membership, labels, edges, kind", str(detail[:3]))

    failed = [r for r in RESULTS if not r[0]]
    for good, name, det in RESULTS:
        print(("PASS " if good else "FAIL ") + name + (f"  [{det}]" if det and not good else ""))
    print(f"{len(RESULTS) - len(failed)} of {len(RESULTS)} checks passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
