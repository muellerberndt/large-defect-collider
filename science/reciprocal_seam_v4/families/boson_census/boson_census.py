#!/usr/bin/env python3
"""Census of archived regions whose label content has the quantum numbers of a minimal
Standard Model boson content, with independent-label nulls, medium excitations, chains of
linked repairs and the J content under both frame premises. See NOTE.md. Level 1 throughout.

    PYTHONPATH=$RER OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 \\
        python3 -B boson_census.py --rer "$RER" --run "$SOURCE" --out boson_census.json

--rer defaults to the environment variable RER, then to reverse-engineering-reality beside
the Collider checkout. --run defaults to the environment variable SOURCE.
"""

import argparse
import hashlib
import json
import os
import struct
import subprocess
import sys
from collections import Counter
from fractions import Fraction as Fr
from math import pi, sqrt
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
V4 = HERE.parents[1]
FAM = V4 / "families"
ROOT = HERE.parents[3]
WEB = ROOT / "docs/LSS/data/reciprocal_seam_v4"
for _p in (FAM / "group_release", FAM / "sm_sort", V4):
    sys.path.insert(0, str(_p))

from audit_sources import MANIFEST, N, check, digest  # noqa: E402
from markers import SEED, SIZE, Window, shot_charge  # noqa: E402
from regions import paths  # noqa: E402
from group_release import shot_label  # noqa: E402
from sm_sort import IRREPS_2I, NAMES_2I, Q5, colour_weights, content_2i, inner, spin_chars, syt  # noqa: E402

CAMPAIGN = "20261213-v4-r13952-01"
RELEASE = "20261203-electric-seams-v1"
CUT = "level202-r13952"
STARTS = (0, N - SIZE)
SEEDS = list(range(20261214000, 20261214256))
NULLS = {"P": 1, "S": 2, "C": 3}
PLANT_W, PLANT_M = 2026121401, 2026121402
FRACTIONS = (0.01, 0.03, 0.10)
# Added after the audit: the plant at 2 % and the planted W- (two lowers), at every fraction.
FRACTIONS_AFTER_AUDIT = (0.01, 0.02, 0.03, 0.10)
PLANT_BALLS = (50, 25)
VAC, UP, LO, DBL, OUT = 0, 4, 5, 6, 7
LABEL = {0: "vacancy", 1: "colour 1", 2: "colour 2", 3: "colour 3", 4: "upper", 5: "lower",
         6: "double", 7: "outside"}
PATTERNS = ("distinct", "two equal", "all equal")
KINDS = ("a lower among uppers", "b upper among lowers", "c colour among another colour",
         "d upper among vacancies", "d lower among vacancies", "e upper among uppers",
         "e lower among lowers", "e colour among the same colour", "e colour among colours")

L1, L2A, L2B = "1", "2a", "2b"
MEDIUM_PROVENANCE = ("archived history read with declared code; colours supplied (kind c and the colour "
                     "references)")
SUPPLIED = [
    "Derived colour of a +1 single (1 + byte mod 5 of the sampler draw; bytes 1 and 2 as controls)",
    "Frame premise (i) or (ii) of the J content",
    "Colour weights 1/27, 16/27, 10/27 of the declared preparation (declared, read as weights, not records)",
    "Nulls P, S and C: label permutations and coins",
    "Planted controls PC2 and PC3: relabelled copies of the archived labels",
    "Region, ball, chain and content definitions of this census (our tallies)",
]


def lsp(level, scope, provenance):
    return dict(level=level, scope=scope, provenance=provenance)


def fl(x, d=6):
    return float(round(float(x), d))


def sha_file(path):
    return digest(Path(path))


# ---------------------------------------------------------------- enumeration (ESU)
def esu(adj, k):
    """Every connected induced k-set once (Wernicke 2006), members ascending."""
    out = []
    for v in sorted(adj):
        ext = sorted(u for u in adj[v] if u > v)
        stack = [((v,), frozenset(adj[v]) | {v}, tuple(ext))]
        while stack:
            sub, closed, ext = stack.pop()
            if len(sub) == k:
                out.append(tuple(sorted(sub)))
                continue
            ext = list(ext)
            while ext:
                w = ext.pop()
                new = [u for u in adj[w] if u > v and u not in closed]
                stack.append((sub + (w,), closed | adj[w] | {w}, tuple(ext + new)))
    out.sort()
    check(len(out) == len(set(out)), "ESU duplicate")
    return np.array(out, np.int64).reshape(-1, k)


def rows_sha(R, start):
    return hashlib.sha256(np.ascontiguousarray(R + start, "<i8").tobytes()).hexdigest()


# ---------------------------------------------------------------- declared code
def declared(dyn, el):
    Q = tuple(int(x) for x in el.CHARGE_THIRDS)
    check(Q == (0, 1, 1, 1, 0, -3, -3), "charge table")
    check(dyn.RATE == pi / 4 and dyn.PHASE_DENOMINATOR == 108, "rate and denominator")
    n_terms = 0
    for a in range(7):
        for b in range(7):
            for E in (-6, -3, 0, 3, 6):
                t = el.swap_term(a, b, E)
                check(t.left == b and t.right == a and t.flux == E + Q[b] - Q[a]
                      and t.amplitude == 1, "exchange")
                n_terms += 1

    def swap_matrix(labels):
        n = len(labels)
        M = np.zeros((n * n, n * n))
        for x, a in enumerate(labels):
            for y, b in enumerate(labels):
                t = el.swap_term(a, b, 0)
                M[labels.index(t.left) * n + labels.index(t.right), x * n + y] = 1
        return M

    S2 = swap_matrix([UP, LO])
    ev = np.sort(np.linalg.eigvalsh(dyn.RATE * (np.eye(4) - S2)))
    check(np.allclose(ev, [0, 0, 0, 2 * dyn.RATE], atol=1e-12), "weak pair spectrum")
    S6 = swap_matrix([0, 1, 2, 3, 4, 5])
    lam = []
    for j in range(6):
        for k in range(j + 1, 6):
            m = np.zeros((6, 6), complex)
            m[j, k] = m[k, j] = 1
            lam.append(m)
            m = np.zeros((6, 6), complex)
            m[j, k], m[k, j] = -1j, 1j
            lam.append(m)
    for l in range(1, 6):
        m = np.zeros((6, 6), complex)
        m[:l, :l] = np.eye(l)
        m[l, l] = -l
        lam.append(m * sqrt(2 / (l * (l + 1))))
    check(len(lam) == 35 and all(abs(np.trace(a @ b) - 2 * (x == y)) < 1e-12
                                 for x, a in enumerate(lam) for y, b in enumerate(lam)), "Gell-Mann")
    F = np.eye(36) / 6 + 0.5 * sum(np.kron(m, m) for m in lam)
    fierz = float(np.abs(F - S6).max())
    check(fierz < 1e-12, "Fierz")
    first = {}
    for r in (1, 2, 3):
        sec = dyn.Sector([(h, h + 1) for h in range(r)], {0: LO, **{h: UP for h in range(1, r + 1)}},
                         [0] * r)
        probs = [sum(p for word, p in sec.distribution(n).items() if word[r] == LO) for n in range(r + 1)]
        check(all(p < 1e-20 for p in probs[:r]) and probs[r] > 1e-6, "first appearance")
        first[str(r)] = dict(layers=[list(x) for x in sec.layers],
                             lower_at_far_end_by_count=[fl(p, 9) for p in probs])
    strict = {}
    for a, b in ((VAC, DBL), (DBL, VAC)):
        ts = el.repair_terms(a, b, 0)
        check({(t.left, t.right) for t in ts} == {(UP, LO), (LO, UP)}, "strict outcomes")
        check(all(complex(t.amplitude) == (0.5 if (t.left, t.right) == (UP, LO) else -0.5) for t in ts),
              "strict amplitudes")
        strict[f"{LABEL[a]}, {LABEL[b]}"] = [
            dict(left=LABEL[t.left], right=LABEL[t.right], flux=str(t.flux), amplitude=str(t.amplitude),
                 collar=[int(x) for x in t.collar]) for t in ts]
    return Q, dict(
        **lsp(L1, "declared code", "declared code"),
        charge_thirds=list(Q),
        rate=fl(dyn.RATE, 12), phase_denominator=dyn.PHASE_DENOMINATOR,
        exchange_terms_checked=n_terms,
        weak_pair_g_I_minus_swap_eigenvalues=[fl(x, 12) for x in ev],
        six_label_fierz_max_error=float(f"{fierz:.3e}"),
        layered_first_appearance=first,
        strict_write=strict,
    )


# ---------------------------------------------------------------- one window
def accepted_digest(key):
    for trial in range(256):
        d = hashlib.sha256(b"reciprocal-seam-electric-stock\0"
                           + struct.pack("<QQQQ", SEED, 0, key, trial)).digest()
        if d[0] != 255:
            return d
    raise ValueError("sampler retry limit")


class Census:
    def __init__(self, run, widx, marker, region_paths, Q):
        start = STARTS[widx]
        self.widx, self.start, self.Q = widx, start, Q
        w = self.w = Window(run, start)
        self.hashes = {k: hashlib.sha256(b.tobytes()).hexdigest() for k, b in w.buffers.items()}
        check(start == marker["first_row"] and self.hashes == marker["input_sha256"], "window inputs")
        r, e = w.r, w.e
        core = w.core == 1
        load = r[:, 1].astype(int)
        status = r[:, 2].astype(int)
        check(np.all(np.isin(load[core], (0, 1, 2))), "settled load")
        single = core & (load == 1)
        check(np.all(np.isin(status[single], (1, 2))), "single status")
        held = single & (status == 1)
        formed = single & (status == 2)
        check(np.all(r[held, 0] == 1) and np.all(np.isin(r[formed, 0], (0, 2))), "initial loads")
        vac, dbl = core & (load == 0), core & (load == 2)
        check(np.all(e[vac, 6] == Q[VAC]) and np.all(e[dbl, 6] == Q[DBL]), "vacancy and double charge")
        lab = np.full(SIZE + 1, OUT, np.int8)
        lab[np.flatnonzero(vac)] = VAC
        lab[np.flatnonzero(dbl)] = DBL
        fi = np.flatnonzero(formed)
        fq = e[fi, 6].astype(int)
        check(np.all(np.isin(fq, (Q[UP], Q[LO]))), "formed charge")
        lab[fi] = np.where(fq == Q[UP], UP, LO)
        b1 = np.zeros(SIZE, np.int64)
        b2 = np.zeros(SIZE, np.int64)
        for i in np.flatnonzero(held).tolist():
            key = int(w.keys[i])
            d = accepted_digest(key)
            label = 1 + d[0] % 5
            check(label == shot_label(key) and Q[label] == shot_charge(key), "label readers")
            check(int(e[i, 5]) == int(e[i, 6]) == Q[label], "A4 held charge")
            lab[i] = label
            b1[i], b2[i] = d[1], d[2]
        self.core, self.single, self.held, self.formed, self.vac, self.dbl = core, single, held, formed, vac, dbl
        colour = np.flatnonzero((lab[:SIZE] >= 1) & (lab[:SIZE] <= 3))
        self.labels = {0: lab}
        for b, arr in ((1, b1), (2, b2)):
            x = lab.copy()
            x[colour] = 1 + arr[colour] % 3
            self.labels[b] = x
        self.colour_idx = colour
        # edges: Window.edge decides every contact
        nbr = np.full((SIZE, 3), -1, np.int64)
        dec = np.full((SIZE, 3), -1, np.int64)
        layout = Counter()
        names = {0: "quiet", 1: "strict", 3: "abstained"}
        for i in np.flatnonzero(core).tolist():
            for s in range(3):
                j = int(w.g[i, s])
                if not 0 <= j < SIZE:
                    layout["outside the window"] += 1
                elif not core[j]:
                    layout["to a non-core home"] += 1
                else:
                    x = int(r[i, 4 + s]) >> 4
                    check(x in names, "decision")
                    layout[names[x]] += 1
                res = w.edge(i, s)
                if res is not None:
                    nbr[i, s] = res[0]
                    dec[i, s] = int(r[i, 4 + s]) >> 4
        self.nbr, self.dec, self.layout = nbr, dec, dict(sorted(layout.items()))
        # strict pairs inside the window, orphans
        partner = np.full(SIZE + 1, -1, np.int64)
        pairs = []
        for i in np.flatnonzero(formed).tolist():
            s = int(r[i, 3])
            check(s < 3 and int(r[i, 4 + s]) >> 4 == 1, "strict slot")
            j = int(nbr[i, s])
            if j >= 0:
                check(dec[i, s] == 1 and formed[j], "strict partner")
                partner[i] = j
                if i < j:
                    pairs.append((i, j))
        si, ss = np.nonzero(dec == 1)
        check(all(formed[i] and int(r[i, 3]) == s for i, s in zip(si.tolist(), ss.tolist())),
              "strict contacts join formed halves")
        self.partner = partner
        self.pairs = np.array(pairs, np.int64).reshape(-1, 2)
        self.orphans = np.flatnonzero(formed & (partner[:SIZE] < 0))
        self.pair_labels = dict(Counter(f"{LABEL[int(lab[i])]}, {LABEL[int(lab[j])]}" for i, j in pairs))
        # booked partner: the contact is the booked slot of both rows
        booked = np.full(SIZE + 1, -1, np.int64)
        for i in np.flatnonzero(core).tolist():
            s = int(e[i, 7])
            if 0 <= s < 3 and nbr[i, s] >= 0:
                j = int(nbr[i, s])
                if int(e[j, 7]) == int(w.v[i, s]):
                    booked[i] = j
        self.booked = booked
        # regions
        self.single_idx = np.flatnonzero(single)
        self.held_idx = np.flatnonzero(held)
        adj = {i: set() for i in self.single_idx.tolist()}
        for i in adj:
            for s in range(3):
                j = int(nbr[i, s])
                if j >= 0 and single[j]:
                    adj[i].add(j)
        self.R = {k: esu(adj, k) for k in (4, 5)}
        self.inside = {}
        for k, R in self.R.items():
            Pm = partner[R]
            self.inside[k] = ((Pm[:, :, None] == R[:, None, :]).any(2) & (R < Pm), np.where(Pm >= 0, Pm, SIZE))
        # A2: one double and three singles
        adj2 = {i: set() for i in np.flatnonzero(single | dbl).tolist()}
        for i in adj2:
            for s in range(3):
                j = int(nbr[i, s])
                if j >= 0 and j in adj2:
                    adj2[i].add(j)
        F4 = esu(adj2, 4)
        nd = dbl[F4].sum(1)
        self.A2full = F4[nd == 1]
        m = ~dbl[self.A2full]
        self.A2 = self.A2full[m].reshape(-1, 3)
        # balls around single centres in the graph of all core homes
        complete1 = (nbr >= 0).all(1)
        centres = self.single_idx
        B1 = nbr[centres]
        B2 = np.full((len(centres), 9), -1, np.int64)
        for n, x in enumerate(centres.tolist()):
            ball = {int(j) for j in nbr[x] if j >= 0}
            for y in list(ball):
                ball |= {int(j) for j in nbr[y] if j >= 0}
            ball.discard(x)
            ball = sorted(ball)
            check(len(ball) <= 9, "ball size")
            B2[n, :len(ball)] = ball
        comp2 = complete1[centres] & np.where(B1 >= 0, complete1[np.where(B1 >= 0, B1, 0)], True).all(1)
        self.centres = centres
        self.balls = {1: (np.where(B1 >= 0, B1, SIZE), (B1 >= 0).sum(1), complete1[centres]),
                      2: (np.where(B2 >= 0, B2, SIZE), (B2 >= 0).sum(1), comp2)}
        self.region_paths = region_paths

    # ------------------------------------------------------------ counts for one label array
    def tally(self, L, parts=("regions", "a2", "medium")):
        out = {}
        if "regions" in parts:
            for k in (4, 5):
                R = self.R[k]
                Lr = L[R]
                c = ((Lr >= 1) & (Lr <= 3)).sum(1)
                u = (Lr == UP).sum(1)
                lo = (Lr == LO).sum(1)
                n1, n2, n3 = (Lr == 1).sum(1), (Lr == 2).sum(1), (Lr == 3).sum(1)
                pat = np.where((n1 == 1) & (n2 == 1) & (n3 == 1), 0,
                               np.where((n1 == 3) | (n2 == 3) | (n3 == 3), 2, 1))
                code = c * 36 + u * 6 + lo
                bc = np.bincount(code, minlength=216)
                for cc in range(k + 1):
                    for uu in range(k + 1 - cc):
                        out[f"regions{k}/c{cc}u{uu}l{k - cc - uu}"] = int(bc[cc * 36 + uu * 6 + k - cc - uu])
                three = c == 3
                pc = np.bincount((code * 3 + pat)[three], minlength=216 * 3)
                for uu in range(k - 2):
                    ll = k - 3 - uu
                    for p, name in enumerate(PATTERNS):
                        out[f"regions{k}/c3u{uu}l{ll}/{name}"] = int(pc[(3 * 36 + uu * 6 + ll) * 3 + p])
                inside, Pidx = self.inside[k]
                Lp = L[Pidx]
                sp = (inside & (((Lr == UP) & (Lp == LO)) | ((Lr == LO) & (Lp == UP)))).any(1)
                out[f"regions{k}/strict pair inside, u>=1 and l>=1"] = int((inside.any(1) & (u >= 1) & (lo >= 1)).sum())
                if k == 5:
                    neutral = three & (u == 1) & (lo == 1)
                    out["regions5/c3u1l1/not all equal"] = int((neutral & (pat != 2)).sum())
                    for flag, tag in ((True, "strict pair inside"), (False, "isospin not recorded")):
                        sel = neutral & (sp == flag)
                        out[f"regions5/c3u1l1/{tag}"] = int(sel.sum())
                        out[f"regions5/c3u1l1/{tag}/not all equal"] = int((sel & (pat != 2)).sum())
                        for p, name in enumerate(PATTERNS):
                            out[f"regions5/c3u1l1/{tag}/{name}"] = int((sel & (pat == p)).sum())
        if "a2" in parts:
            Lr = L[self.A2]
            c = ((Lr >= 1) & (Lr <= 3)).sum(1)
            u = (Lr == UP).sum(1)
            lo = (Lr == LO).sum(1)
            bc = np.bincount(c * 36 + u * 6 + lo, minlength=216)
            for cc in range(4):
                for uu in range(4 - cc):
                    out[f"a2/c{cc}u{uu}l{3 - cc - uu}"] = int(bc[cc * 36 + uu * 6 + 3 - cc - uu])
            n1, n2, n3 = (Lr == 1).sum(1), (Lr == 2).sum(1), (Lr == 3).sum(1)
            pat = np.where((n1 == 1) & (n2 == 1) & (n3 == 1), 0, np.where((n1 == 3) | (n2 == 3) | (n3 == 3), 2, 1))
            for p, name in enumerate(PATTERNS):
                out[f"a2/c3u0l0/{name}"] = int(((c == 3) & (pat == p)).sum())
        if "medium" in parts:
            Lx = L[self.centres]
            col_x = (Lx >= 1) & (Lx <= 3)
            for r in (1, 2):
                B, sz, comp = self.balls[r]
                Lb = L[B]
                cnt = {v: (Lb == v).sum(1) for v in range(7)}
                ne = sz > 0
                kinds = {
                    KINDS[0]: (Lx == LO) & (cnt[UP] == sz),
                    KINDS[1]: (Lx == UP) & (cnt[LO] == sz),
                    KINDS[2]: col_x & (((cnt[1] == sz) & (Lx != 1)) | ((cnt[2] == sz) & (Lx != 2))
                                       | ((cnt[3] == sz) & (Lx != 3))),
                    KINDS[3]: (Lx == UP) & (cnt[VAC] == sz),
                    KINDS[4]: (Lx == LO) & (cnt[VAC] == sz),
                    KINDS[5]: (Lx == UP) & (cnt[UP] == sz),
                    KINDS[6]: (Lx == LO) & (cnt[LO] == sz),
                    KINDS[7]: col_x & ((Lb == Lx[:, None]).sum(1) == sz),
                    KINDS[8]: col_x & ((cnt[1] + cnt[2] + cnt[3]) == sz),
                }
                for name, m in kinds.items():
                    m = m & ne
                    out[f"medium/r{r}/complete/{name}"] = int((m & comp).sum())
                    out[f"medium/r{r}/any/{name}"] = int(m.sum())
        return out

    def null(self, L, kind, seed):
        rng = np.random.default_rng([seed, self.widx, NULLS[kind]])
        x = L.copy()
        if kind == "P":
            idx = self.single_idx
            x[idx] = L[idx][rng.permutation(len(idx))]
        elif kind == "S":
            idx = self.held_idx
            x[idx] = L[idx][rng.permutation(len(idx))]
            coins = rng.integers(0, 2, len(self.pairs))
            x[self.pairs[:, 0]] = np.where(coins == 0, UP, LO)
            x[self.pairs[:, 1]] = np.where(coins == 0, LO, UP)
            oc = rng.integers(0, 2, len(self.orphans))
            x[self.orphans] = np.where(oc == 0, UP, LO)
        else:
            idx = self.colour_idx
            x[idx] = L[idx][rng.permutation(len(idx))]
        return x

    # ------------------------------------------------------------ sub-counts of the archive
    def subcounts(self):
        L = self.labels[0]
        out = {}
        for k in (4, 5):
            R = self.R[k]
            inside, _ = self.inside[k]
            Lr = L[R]
            u = (Lr == UP).sum(1)
            lo = (Lr == LO).sum(1)
            c = ((Lr >= 1) & (Lr <= 3)).sum(1)
            weak2 = (u + lo == 2) & (c == k - 2)
            shared = 0
            per = Counter()
            recs = Counter()
            diff = 0
            e = self.w.e
            for n in np.flatnonzero(weak2).tolist():
                mem = R[n]
                wk = [int(m) for m in mem if L[m] in (UP, LO)]
                if self.booked[wk[0]] == wk[1] and self.booked[wk[1]] == wk[0]:
                    shared += 1
                    per[f"c{int(c[n])}u{int(u[n])}l{int(lo[n])}"] += 1
                    a, b = wk
                    s, t = int(e[a, 7]), int(e[b, 7])
                    da, db = int(e[a, 3]) - int(e[a, s]), int(e[b, 3]) - int(e[b, t])
                    diff += da == self.Q[int(L[b])] - self.Q[int(L[a])] and db == -da
                    recs[f"{LABEL[int(L[a])]} (smaller row), {LABEL[int(L[b])]}: delivery {da}, {db}; "
                         f"returned {int(e[a, 4])}, {int(e[b, 4])}"] += 1
            out[f"regions{k}"] = dict(
                regions=int(len(R)),
                with_strict_pair_inside=int(inside.any(1).sum()),
                with_two_strict_pairs_inside=int((inside.sum(1) == 2).sum()),
                with_formed_half=int(self.formed[R].any(1).sum()),
                only_held_singles=int(self.held[R].all(1).sum()),
                weak_pair_sharing_a_booked_exchange=shared,
                weak_pair_sharing_a_booked_exchange_by_content=dict(sorted(per.items())),
                weak_pair_booking_records=dict(sorted(recs.items())),
                weak_pair_bookings_whose_delivery_is_the_charge_difference=int(diff),
                member_rows_sha256=rows_sha(R, self.start),
            )
        out["a2"] = dict(four_sets_with_one_double=int(len(self.A2full)),
                         member_rows_sha256=rows_sha(self.A2full, self.start))
        booked_pairs = int(sum(1 for i in range(SIZE) if self.booked[i] > i and self.booked[self.booked[i]] == i))
        kinds = Counter()
        for i in range(SIZE):
            j = int(self.booked[i])
            if j > i and self.booked[j] == i:
                kinds[", ".join(sorted((LABEL[int(L[i])], LABEL[int(L[j])])))] += 1
        out["booked_exchanges_inside_window"] = dict(pairs=booked_pairs, by_labels=dict(sorted(kinds.items())))
        return out

    # ------------------------------------------------------------ A3 cross-check with the published paths
    def paths_check(self):
        w = self.w
        q = w.e[:, 6]
        traces = hashlib.sha256()
        sets4, sets5 = set(), set()
        n = Counter()
        for route, homes in paths(w):
            pattern = tuple(q[homes[1:]].tolist())
            traces.update(np.array([len(homes), *(w.start + j for j in homes), *pattern], "<i4").tobytes())
            (sets4 if len(homes) == 4 else sets5).add(tuple(sorted(homes)))
            n[len(homes)] += 1
        ok_hash = traces.hexdigest() == self.region_paths["paths_sha256"]
        ok_counts = (n[4] == self.region_paths["observed"]["paths"]
                     and n[5] == self.region_paths["observed"]["extensions"])
        have4 = set(map(tuple, self.R[4].tolist()))
        have5 = set(map(tuple, self.R[5].tolist()))
        missing = len(sets4 - have4) + len(sets5 - have5)
        return dict(paths=n[4], extensions=n[5], distinct_member_sets=[len(sets4), len(sets5)],
                    paths_sha256_matches_regions_json=ok_hash, counts_match_regions_json=ok_counts,
                    member_sets_not_regions=missing, passed=bool(ok_hash and ok_counts and missing == 0))

    # ------------------------------------------------------------ C2 chains of linked repairs
    def chains(self):
        pairs = [tuple(p) for p in self.pairs.tolist()]
        rep = {}
        for k, (i, j) in enumerate(pairs):
            rep[i] = rep[j] = k
        g, core = self.w.g, self.core
        bridges = []
        for k, (i, j) in enumerate(pairs):
            for x in (i, j):
                for s in range(3):
                    y = int(self.nbr[x, s])
                    if y >= 0 and self.dec[x, s] == 0 and y in rep and rep[y] != k and x < y:
                        bridges.append((x, s, y))
        deg = Counter()
        links = {k: [] for k in range(len(pairs))}
        for x, s, y in bridges:
            a, b = rep[x], rep[y]
            deg[a] += 1
            deg[b] += 1
            links[a].append(b)
            links[b].append(a)

        def cut_home(x):
            for s in range(3):
                y = int(g[x, s])
                if not 0 <= y < SIZE or not core[y]:
                    return True
                if self.dec[x, s] == 0 and self.formed[y] and self.partner[y] < 0:
                    return True
            return False

        seen = set()
        groups = []
        for k in range(len(pairs)):
            if k in seen:
                continue
            comp, stack = [], [k]
            seen.add(k)
            while stack:
                a = stack.pop()
                comp.append(a)
                for b in links[a]:
                    if b not in seen:
                        seen.add(b)
                        stack.append(b)
            comp.sort()
            n = len(comp)
            nb = sum(deg[a] for a in comp) // 2
            degs = sorted((deg[a] for a in comp), reverse=True)
            if nb == n - 1:
                shape = "chain" if degs[0] <= 2 else "branched tree"
            elif nb == n and n >= 3 and all(d == 2 for d in degs):
                shape = "ring"
            else:
                shape = "other cyclic"
            cut = any(cut_home(x) for a in comp for x in pairs[a])
            groups.append(dict(repairs=comp, n=n, bridges=nb, degrees=degs, shape=shape, cut=cut))
        return pairs, bridges, deg, groups

    def report_region(self, members, extra=None):
        w = self.w
        L = self.labels[0]
        mem = sorted(int(m) for m in members)
        S = set(mem)
        edges = []
        for i in mem:
            for s in range(3):
                j = int(self.nbr[i, s])
                if j >= 0 and j in S and i < j:
                    edges.append(w.report(i, s))
        out = dict(window=self.widx, rows=[self.start + i for i in mem],
                   offsets=[int(w.keys[i]) for i in mem],
                   labels=[LABEL[int(L[i])] for i in mem],
                   status=["held" if self.held[i] else "formed" if self.formed[i] else LABEL[int(L[i])]
                           for i in mem],
                   colours_byte1=[int(self.labels[1][i]) if 1 <= L[i] <= 3 else None for i in mem],
                   colours_byte2=[int(self.labels[2][i]) if 1 <= L[i] <= 3 else None for i in mem],
                   edges=edges)
        if extra:
            out.update(extra)
        return out


# ---------------------------------------------------------------- statistics
def stats(obs, draws):
    draws = np.asarray(draws, float)
    m = float(draws.mean())
    s = float(draws.std(ddof=1))
    p = (1 + int(np.sum(np.abs(draws - m) >= abs(obs - m) - 1e-9))) / (len(draws) + 1)
    out = dict(mean=fl(m, 4), sd=fl(s, 4), p=fl(p, 6))
    if s > 0:
        z = (obs - m) / s
        out.update(z=fl(z, 3), ratio=fl(obs / m, 4) if m > 0 else None,
                   ratio_error=fl(s / m, 4) if m > 0 else None,
                   verdict="enriched" if z > 3 else "depleted" if z < -3 else "within 3 sigma")
    else:
        out.update(z=None, ratio=fl(obs / m, 4) if m > 0 else None, ratio_error=0.0, verdict="s = 0")
    return out


def run_nulls(cz, L_by_window, kinds, parts, keys):
    """Per null kind: combined and per-window draws, arrays (seeds, keys)."""
    res = {}
    for kind in kinds:
        per = []
        for c, L in zip(cz, L_by_window):
            arr = np.zeros((len(SEEDS), len(keys)), np.int64)
            for n, seed in enumerate(SEEDS):
                t = c.tally(c.null(L, kind, seed), parts)
                arr[n] = [t[k] for k in keys]
            per.append(arr)
        res[kind] = per
    return res


def summarise(obs_w, nulls, keys):
    out = {}
    for n, key in enumerate(keys):
        o = [ow[key] for ow in obs_w]
        row = dict(observed=int(sum(o)), windows=o)
        for kind, per in nulls.items():
            comb = per[0][:, n] + per[1][:, n]
            st = stats(sum(o), comb)
            st["windows"] = [dict((x, y) for x, y in stats(o[w], per[w][:, n]).items()
                                  if x in ("mean", "sd", "z")) for w in range(2)]
            row[kind] = st
        out[key] = row
    return out


# ---------------------------------------------------------------- J content
HALF = [Fr(0), Fr(1), Fr(1, 2), Fr(1, 3), Fr(2, 3), Fr(1, 5), Fr(3, 5), Fr(2, 5), Fr(4, 5)]
ONE, ZERO = Q5(1), Q5(0)
PREMISES = {"i_slow_frame_is_space": ("3", "2'"), "ii_fast_frame_is_space": ("3'", "2")}


def power_class(c, m):
    a = (HALF[c] * m) % 2
    return HALF.index(2 - a if a > 1 else a)


def det(M):
    if not M:
        return ONE
    if len(M) == 1:
        return M[0][0]
    t = ZERO
    for j in range(len(M)):
        term = M[0][j] * det([row[:j] + row[j + 1:] for row in M[1:]])
        t = t + term if j % 2 == 0 else t - term
    return t


def schur(chi, lam):
    n = sum(lam)
    out = []
    for c in range(9):
        p = [None] + [chi[power_class(c, m)] for m in range(1, n + 4)]
        h = [ONE]
        for k in range(1, n + 4):
            t = ZERO
            for i in range(1, k + 1):
                t = t + p[i] * h[k - i]
            h.append(Q5(t.a / k, t.b / k))
        out.append(det([[h[lam[i] - i + j] if lam[i] - i + j >= 0 else ZERO for j in range(len(lam))]
                        for i in range(len(lam))]))
    return out


def decompose(chi):
    out = {}
    for name in NAMES_2I:
        m = inner(chi, IRREPS_2I[name])
        check(m.b == 0 and m.a.denominator == 1 and m.a >= 0, "2I multiplicity")
        if m.a:
            out[name] = int(m.a)
    return out


def partitions(n, rows):
    def gen(n, top, rows):
        if n == 0:
            yield ()
            return
        if rows == 0:
            return
        for x in range(min(n, top), 0, -1):
            for rest in gen(n - x, x, rows - 1):
                yield (x,) + rest
    return list(gen(n, n, rows))


def pname(lam):
    return "(" + ",".join(map(str, lam)) + ")" if lam else "()"


def jrow(lam, mu, lowest):
    row = dict(colour_partition=list(lam), weak_partition=list(mu))
    for prem, (cb, wb) in PREMISES.items():
        chi = [x * y for x, y in zip(schur(IRREPS_2I[cb], lam), schur(IRREPS_2I[wb], mu))]
        check(chi[0].b == 0 and chi[0].a.denominator == 1, "dimension")
        dim = int(chi[0].a)
        zz = chi[1].a / dim if dim else None
        check(chi[1].b == 0 and (dim == 0 or zz == (-1) ** sum(mu)), "z")
        irr = decompose(chi)
        lj = {k: str(lowest[k]) for k in irr}
        row["dimension"] = dim
        row["z"] = int(zz) if dim else None
        row[prem] = dict(irreps=irr, lowest_j=lj,
                         lowest=str(min(lowest[k] for k in irr)) if irr else None,
                         j0="1" in irr, j1="3" in irr)
    return row


def j_content(spin_isospin):
    subduction, lowest = {}, {}
    for n2 in range(9):
        irr = decompose(spin_chars(n2))
        subduction[str(Fr(n2, 2))] = irr
        for k in irr:
            lowest.setdefault(k, Fr(n2, 2))
    check(set(lowest) == set(NAMES_2I), "every irrep below j = 4")
    rows = []
    for a in range(6):
        for b in range(6 - a):
            for lam in partitions(a, 3):
                for mu in partitions(b, 2):
                    rows.append(jrow(lam, mu, lowest))
    check(len(rows) == 58, "58 rows")
    # full products against sm_sort.content_2i
    full = []
    for prem, (cb, wb) in PREMISES.items():
        for k in range(6):
            for m in range(6 - k):
                tot = Counter()
                for lam in partitions(k, k):
                    sl = schur(IRREPS_2I[cb], lam)
                    if len(lam) > 3:
                        check(all(x == ZERO for x in sl), "vanishing colour functor")
                    for mu in partitions(m, m):
                        sm = schur(IRREPS_2I[wb], mu)
                        if len(mu) > 2:
                            check(all(x == ZERO for x in sm), "vanishing weak functor")
                        for name, mult in decompose([x * y for x, y in zip(sl, sm)]).items():
                            tot[name] += syt(lam) * syt(mu) * mult
                full.append(dict(premise=prem, colour_labels=k, weak_labels=m,
                                 matches_sm_sort=dict(tot) == content_2i(cb, wb, k, m)))
    objects = {
        "vacancy": ((), ()), "colour single": ((1,), ()), "weak single": ((), (1,)),
        "up-type pair, Lambda^2(colour)": ((1, 1), ()), "down, weak x Lambda^2(colour)": ((1, 1), (1,)),
        "anti-up, weak x colour": ((1,), (1,)), "three-colour singlet, Lambda^3(colour)": ((1, 1, 1), ()),
        "W content, Lambda^3(colour) x Sym^2(weak)": ((1, 1, 1), (2,)),
        "weak pair singlet, Lambda^2(weak)": ((), (1, 1)), "weak pair triplet, Sym^2(weak)": ((), (2,)),
    }
    compared = []
    for o in spin_isospin["j_content"]["objects"]:
        lam, mu = objects[o["object"]]
        mine = jrow(lam, mu, lowest)
        ok = (str(mine["dimension"]) == o["dimension"] and mine["z"] == o["z"]
              and sum(mu) == o["weak_labels"]
              and all(mine[p]["irreps"] == o[p]["irreps"] and mine[p]["lowest_j"] == o[p]["lowest_j"]
                      for p in PREMISES))
        compared.append(dict(object=o["object"], matches=ok))
    published = spin_isospin["j_content"]["lowest_j_of_each_irrep"]
    lowest_ok = all(published[p] == {k: str(v) for k, v in lowest.items()} for p in PREMISES)
    cands = {
        "W+": ((1, 1, 1), (2,)), "W-": ((1, 1, 1), (2,)), "W3 / Z": ((1, 1, 1), (2,)),
        "neutral scalar h": ((1, 1, 1), (1, 1)), "gluon": ((2, 1), (1, 1)),
        "double (Lambda^2 of the weak block)": ((), (1, 1)),
        "three colours with a double, Lambda^3 x det": ((1, 1, 1), (1, 1)),
        "octet with a double, (2,1) x det": ((2, 1), (1, 1)),
        "SU(2) adjoint, Sym^2 (T = 1)": ((), (2,)), "SU(3) adjoint, the octet (2,1)": ((2, 1), ()),
    }
    candidates = {name: jrow(lam, mu, lowest) for name, (lam, mu) in cands.items()}
    claim = all(candidates["neutral scalar h"][p]["irreps"] == {"1": 1} for p in PREMISES)
    not_both = [p for p in PREMISES if not (candidates["gluon"][p]["j1"] and candidates["W+"][p]["j1"])]
    weak_single = jrow((), (1,), lowest)
    pc = (weak_single["ii_fast_frame_is_space"]["irreps"] == {"2": 1}
          and weak_single["i_slow_frame_is_space"]["irreps"] == {"2'": 1})
    return dict(
        **lsp(L1, "none (declared code)", "declared code under a supplied frame premise"),
        premises={p: dict(colour_block=cb, weak_block=wb) for p, (cb, wb) in PREMISES.items()},
        subduction_of_spin_j=subduction,
        lowest_j_of_each_irrep={k: str(v) for k, v in lowest.items()},
        lowest_j_matches_spin_isospin=lowest_ok,
        rows=rows,
        candidates=candidates,
        octet_lowest_j={p: dict(octet=candidates["SU(3) adjoint, the octet (2,1)"][p]["lowest"],
                                gluon_content=candidates["gluon"][p]["lowest"]) for p in PREMISES},
        claim_lambda3_x_lambda2_trivial_under_both=claim,
        premises_where_gluon_and_w_do_not_both_carry_j1=not_both,
        full_products_vs_sm_sort=full,
        spin_isospin_objects=compared,
        positive_control_weak_single_separates_premises=pc,
        passed=bool(all(f["matches_sm_sort"] for f in full) and all(c["matches"] for c in compared)
                    and lowest_ok and pc),
    )


# ---------------------------------------------------------------- main
# Edits to the Method after 14:05, as (text now, text at 14:05): the citation of the NOTE section
# "Changes for public release" and the four amendments of "Changes after the audit".
METHOD_EDITS = (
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


def imported_modules(rer):
    """SHA-256 of every imported module of the Collider and RER, under repository-relative names."""
    modules = {}
    for m in list(sys.modules.values()):
        f = getattr(m, "__file__", None)
        if not f:
            continue
        p = Path(f).resolve()
        for base, tag in ((ROOT, "collider"), (rer.resolve(), "rer")):
            try:
                rel = p.relative_to(base)
            except ValueError:
                continue
            modules[f"{tag}:{rel}"] = sha_file(p)
    return dict(sorted(modules.items()))


def method_hashes(note):
    t = note.read_text()
    a = t.index("\n## Method\n") + 1
    b = t.index("\n## ", a)
    c = t.index("\n## Changes after 14:05")
    d = t.index("\n## ", c + 1)
    method = t[a:b]
    at_1405 = method
    for now, then in METHOD_EDITS:
        check(at_1405.count(now) == 1, "method edit")
        at_1405 = at_1405.replace(now, then)
    return tuple(hashlib.sha256(s.encode()).hexdigest() for s in (method, at_1405, t[c + 1:d]))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    rer = os.environ.get("RER") or Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality"
    ap.add_argument("--rer", type=Path, default=Path(rer))
    ap.add_argument("--run", type=Path, default=os.environ.get("SOURCE"))
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    if args.run is None:
        ap.error("give --run or set SOURCE to the archived cut")
    sys.path.insert(len(sys.path), str(args.rer))
    from model.candidate_laws.reciprocal_seam import electric as el
    from model.candidate_laws.reciprocal_seam_v4 import dynamics as dyn

    rer_commit = subprocess.run(["git", "-C", str(args.rer), "rev-parse", "HEAD"], capture_output=True,
                                text=True, check=True).stdout.strip()
    manifest_bytes = (args.run / "manifest.json").read_bytes()  # hashed and parsed from one read
    check(hashlib.sha256(manifest_bytes).hexdigest() == MANIFEST, "manifest")
    manifest = json.loads(manifest_bytes)
    method_sha, method_sha_1405, changes_sha = method_hashes(HERE / "NOTE.md")
    # Each input is read once; the JSON records the SHA-256 of the bytes parsed here.
    raw = {rel: (ROOT / rel).read_bytes() for rel in (
        "docs/LSS/data/reciprocal_seam_v4/markers.json", "docs/LSS/data/reciprocal_seam_v4/regions.json",
        "docs/LSS/data/reciprocal_seam_v4/collective.json",
        "science/reciprocal_seam_v4/families/spin_isospin/spin_isospin.json")}
    markers, regions, collective, spin_isospin = (json.loads(b) for b in raw.values())
    modules_at_start = imported_modules(args.rer)
    check(markers["run"] == args.run.name == CUT and markers["seed"] == SEED and markers["shot"] == 0
          and regions["manifest_sha256"] == MANIFEST, "preparation")

    Q, declared_block = declared(dyn, el)
    cz = [Census(args.run, w, markers["windows"][w], regions["windows"][w], Q) for w in range(2)]

    # ------------------------------------------------ A: observed counts
    obs = {b: [c.tally(c.labels[b]) for c in cz] for b in (0, 1, 2)}
    keys = list(obs[0][0])
    colour_keys = [k for k in keys if any(x in k for x in ("/distinct", "/two equal", "/all equal", "/not all equal"))
                   or k.endswith("c colour among another colour") or k.endswith("e colour among the same colour")]
    sub = [c.subcounts() for c in cz]
    a3 = [c.paths_check() for c in cz]

    # ------------------------------------------------ B: nulls
    nulls0 = run_nulls(cz, [c.labels[0] for c in cz], ("P", "S", "C"), ("regions", "a2", "medium"), keys)
    table0 = summarise(obs[0], nulls0, keys)
    shift = {}
    for b in (1, 2):
        nb = run_nulls(cz, [c.labels[b] for c in cz], ("P", "S", "C"), ("regions", "a2", "medium"), colour_keys)
        shift[f"byte {b}"] = summarise(obs[b], nb, colour_keys)
    shift["byte 0"] = {k: table0[k] for k in colour_keys}
    tests = sum(1 for k in keys for n in ("P", "S", "C") if table0[k][n]["sd"] > 0)
    shift_tests = sum(1 for b in (1, 2) for k in colour_keys for n in ("P", "S", "C")
                      if shift[f"byte {b}"][k][n]["sd"] > 0)
    deviations = {n: {k: dict(z=table0[k][n]["z"], verdict=table0[k][n]["verdict"]) for k in keys
                      if table0[k][n]["verdict"] in ("enriched", "depleted")} for n in ("P", "S", "C")}
    distinct_keys = [k for k in colour_keys if k.endswith("/distinct")]
    b2_rows = {k: {f"byte {b}": dict(observed=shift[f"byte {b}"][k]["observed"],
                                     null_C_mean=shift[f"byte {b}"][k]["C"]["mean"],
                                     z=shift[f"byte {b}"][k]["C"]["z"],
                                     verdict=shift[f"byte {b}"][k]["C"]["verdict"]) for b in (0, 1, 2)}
               for k in distinct_keys}
    b2_control = all(b2_rows[k][f"byte {b}"]["verdict"] in ("within 3 sigma", "s = 0")
                     for k in distinct_keys for b in (1, 2))
    b2_byte0 = sorted(k for k in distinct_keys if b2_rows[k]["byte 0"]["verdict"] in ("enriched", "depleted"))
    pc1_key = "regions5/strict pair inside, u>=1 and l>=1"
    pc1 = table0[pc1_key]["P"]["verdict"] == "enriched"

    # PC2: planted W+ (two uppers) and, after the audit, planted W- (two lowers)
    def plant_w(weak, f):
        wkeys = ["regions5/c3u2l0" if weak == UP else "regions5/c3u0l2"]
        wkeys.append(wkeys[0] + "/distinct")
        planted, chosen = [], []
        for c in cz:
            R = c.R[5]
            cand = R[c.held[R].all(1)]
            order = np.random.default_rng([PLANT_W, c.widx]).permutation(len(cand))
            n = int(round(f * len(c.held_idx) / 5))
            used, pick = set(), []
            for o in order.tolist():
                mem = cand[o].tolist()
                if used.isdisjoint(mem):
                    pick.append(mem)
                    used.update(mem)
                    if len(pick) == n:
                        break
            check(len(pick) == n, "planted regions")
            x = c.labels[0].copy()
            for mem in pick:
                x[mem[0]], x[mem[1]], x[mem[2]], x[mem[3]], x[mem[4]] = 1, 2, 3, weak, weak
            planted.append(x)
            chosen.append(dict(window=c.widx, planted=n, first_rows=[c.start + m for m in pick[0]],
                               rows_sha256=rows_sha(np.array(pick, np.int64), c.start)))
        po = [c.tally(x, ("regions",)) for c, x in zip(cz, planted)]
        pn = run_nulls(cz, planted, ("P", "S"), ("regions",), wkeys)
        summ = summarise(po, pn, wkeys)
        return dict(windows=chosen, counts=summ,
                    enriched_under_both=all(summ[k][n]["verdict"] == "enriched" for k in wkeys for n in ("P", "S")),
                    enriched_under_S=all(summ[k]["S"]["verdict"] == "enriched" for k in wkeys))

    pc2 = {f"{f:.2f}": plant_w(UP, f) for f in FRACTIONS_AFTER_AUDIT}
    pc2_minus = {f"{f:.2f}": plant_w(LO, f) for f in FRACTIONS_AFTER_AUDIT}
    pc2_pass = pc2["0.10"]["enriched_under_both"]

    # PC3: planted medium
    mkey = ["medium/r1/complete/" + KINDS[0]]
    planted, chosen = [], []
    for c, nballs in zip(cz, PLANT_BALLS):
        B, sz, comp = c.balls[1]
        ok = comp & c.held[c.centres] & np.where(B < SIZE, c.held[np.minimum(B, SIZE - 1)], False).all(1)
        cand = np.flatnonzero(ok)
        order = np.random.default_rng([PLANT_M, c.widx]).permutation(len(cand))
        used, pick = set(), []
        for o in order.tolist():
            n = cand[o]
            mem = [int(c.centres[n])] + [int(x) for x in B[n]]
            if used.isdisjoint(mem):
                pick.append(mem)
                used.update(mem)
                if len(pick) == nballs:
                    break
        check(len(pick) == nballs, "planted balls")
        x = c.labels[0].copy()
        for mem in pick:
            x[mem[0]] = LO
            x[mem[1:]] = UP
        planted.append(x)
        chosen.append(dict(window=c.widx, planted=nballs, first_rows=[c.start + m for m in pick[0]],
                           rows_sha256=rows_sha(np.array(pick, np.int64), c.start)))
    po = [c.tally(x, ("medium",)) for c, x in zip(cz, planted)]
    pn = run_nulls(cz, planted, ("P", "S"), ("medium",), mkey)
    pc3_counts = summarise(po, pn, mkey)
    pc3_pass = all(pc3_counts[mkey[0]][n]["verdict"] == "enriched" for n in ("P", "S"))

    # ------------------------------------------------ C2: chains
    ch = [c.chains() for c in cz]
    deg_core = collective["census"]["degrees"]
    total_rep = collective["census"]["repairs"]
    check(sum(deg_core) == total_rep and deg_core[0] + collective["census"]["grouped_repairs"] == total_rep
          and sum(collective["census"]["sizes"].values()) == collective["census"]["groups"], "core tally")
    shapes = {(s["repairs"], s["bridges"], tuple(s["degrees"])): s for s in collective["shapes"]}
    pair_core = next(s["count"] for s in collective["shapes"] if s["name"] == "linked pair")
    chain3_core = next(s["count"] for s in collective["shapes"] if s["name"] == "chain of 3")
    groups_core = deg_core[0] + collective["census"]["groups"]
    p_deg = {"0": deg_core[0] / total_rep, "1": deg_core[1] / total_rep, ">=2": sum(deg_core[2:]) / total_rep}
    p_shape = {"isolated repair": deg_core[0] / groups_core, "linked pair": pair_core / groups_core,
               "chain of 3": chain3_core / groups_core,
               "all other groups": 1 - (deg_core[0] + pair_core + chain3_core) / groups_core}
    obs_deg, obs_shape = Counter(), Counter()
    per_window = []
    longest = []
    for c, (pairs, bridges, deg, groups) in zip(cz, ch):
        lengths = Counter()
        for gr in groups:
            lengths[(gr["shape"], gr["n"], "cut" if gr["cut"] else "uncut")] += 1
            if gr["cut"]:
                continue
            for a in gr["repairs"]:
                d = deg[a]
                obs_deg["0" if d == 0 else "1" if d == 1 else ">=2"] += 1
            if gr["n"] == 1:
                obs_shape["isolated repair"] += 1
            elif gr["n"] == 2 and gr["shape"] == "chain":
                obs_shape["linked pair"] += 1
            elif gr["n"] == 3 and gr["shape"] == "chain":
                obs_shape["chain of 3"] += 1
            else:
                obs_shape["all other groups"] += 1
        named = Counter()
        for gr in groups:
            if not gr["cut"]:
                s = shapes.get((gr["n"], gr["bridges"], tuple(gr["degrees"])))
                named[s["name"] if s else ("isolated repair" if gr["n"] == 1 else
                                           f"{gr['shape']} of {gr['n']} (degrees {gr['degrees']})")] += 1
        per_window.append(dict(
            window=c.widx, repairs=len(pairs), bridges=len(bridges), groups=len(groups),
            cut_groups=sum(gr["cut"] for gr in groups),
            by_shape_length_and_cut=[dict(shape=s, n=n, cut=k, groups=v)
                                     for (s, n, k), v in sorted(lengths.items())],
            uncut_named_shapes=dict(sorted(named.items(), key=lambda kv: (-kv[1], kv[0])))))
        for gr in groups:
            if gr["shape"] == "chain" and not gr["cut"]:
                longest.append((gr["n"], c.widx, gr))
    n_rep = sum(obs_deg.values())
    n_grp = sum(obs_shape.values())

    def binom(x, n, p):
        e = n * p
        return dict(observed=int(x), expected=fl(e, 3), core_fraction=fl(p, 6),
                    z=fl((x - e) / sqrt(e * (1 - p)), 3))

    deg_cmp = {k: binom(obs_deg[k], n_rep, p) for k, p in p_deg.items()}
    shape_cmp = {k: binom(obs_shape[k], n_grp, p) for k, p in p_shape.items()}
    min_expected = min([v["expected"] for v in deg_cmp.values()] + [v["expected"] for v in shape_cmp.values()])
    c2_pass = min_expected >= 5 and all(abs(v["z"]) <= 3 for v in list(deg_cmp.values()) + list(shape_cmp.values()))

    # ------------------------------------------------ D: J content
    jblock = j_content(spin_isospin)

    # ------------------------------------------------ E: examples
    def region_examples(k, cond, extra=None):
        out = []
        for c in cz:
            L = c.labels[0]
            R = c.R[k]
            Lr = L[R]
            mask = cond(c, R, Lr)
            for n in np.flatnonzero(mask)[: 5 - len(out)].tolist():
                out.append(c.report_region(R[n], extra(c, R[n]) if extra else None))
            if len(out) == 5:
                break
        return out

    def content(Lr, cc, uu, ll):
        return ((((Lr >= 1) & (Lr <= 3)).sum(1) == cc) & ((Lr == UP).sum(1) == uu) & ((Lr == LO).sum(1) == ll))

    def distinct(Lr):
        return ((Lr == 1).sum(1) == 1) & ((Lr == 2).sum(1) == 1) & ((Lr == 3).sum(1) == 1)

    def alleq(Lr):
        return ((Lr == 1).sum(1) == 3) | ((Lr == 2).sum(1) == 3) | ((Lr == 3).sum(1) == 3)

    def strict_in(c, R, Lr):
        inside, Pidx = c.inside[5]
        Lp = c.labels[0][Pidx]
        return (inside & (((Lr == UP) & (Lp == LO)) | ((Lr == LO) & (Lp == UP)))).any(1)

    def strict_extra(c, mem):
        return dict(strict_pairs_inside=[[c.start + int(i), c.start + int(c.partner[i])] for i in mem
                                         if c.partner[i] in set(mem.tolist()) and i < c.partner[i]])

    ex = {
        "W+ (c3u2l0), three distinct colours": region_examples(5, lambda c, R, Lr: content(Lr, 3, 2, 0) & distinct(Lr)),
        "W- (c3u0l2), three distinct colours": region_examples(5, lambda c, R, Lr: content(Lr, 3, 0, 2) & distinct(Lr)),
        "neutral (c3u1l1) without a strict pair, three distinct colours": region_examples(
            5, lambda c, R, Lr: content(Lr, 3, 1, 1) & distinct(Lr) & ~strict_in(c, R, Lr), strict_extra),
        "neutral (c3u1l1) with a strict pair inside": region_examples(
            5, lambda c, R, Lr: content(Lr, 3, 1, 1) & strict_in(c, R, Lr), strict_extra),
        "gluon-compatible (c3u1l1, colours not all equal)": region_examples(
            5, lambda c, R, Lr: content(Lr, 3, 1, 1) & ~alleq(Lr), strict_extra),
    }
    a2ex = []
    for c in cz:
        L = c.labels[0]
        Lr = L[c.A2]
        mask = ((Lr >= 1) & (Lr <= 3)).all(1)
        for n in np.flatnonzero(mask)[: 5 - len(a2ex)].tolist():
            mem = c.A2full[n]
            a2ex.append(c.report_region(mem, dict(colour_pattern=PATTERNS[0] if distinct(Lr[n:n + 1])[0] else
                                                  PATTERNS[2] if alleq(Lr[n:n + 1])[0] else PATTERNS[1])))
        if len(a2ex) == 5:
            break
    ex["three colours with a double"] = a2ex
    for kind in KINDS[:3] + ("d weak label among vacancies",):
        lst = []
        for c in cz:
            L = c.labels[0]
            B, sz, comp = c.balls[1]
            Lx = L[c.centres]
            Lb = L[B]
            cnt = {v: (Lb == v).sum(1) for v in range(7)}
            col_x = (Lx >= 1) & (Lx <= 3)
            m = {KINDS[0]: (Lx == LO) & (cnt[UP] == sz), KINDS[1]: (Lx == UP) & (cnt[LO] == sz),
                 KINDS[2]: col_x & (((cnt[1] == sz) & (Lx != 1)) | ((cnt[2] == sz) & (Lx != 2))
                                    | ((cnt[3] == sz) & (Lx != 3))),
                 "d weak label among vacancies": ((Lx == UP) | (Lx == LO)) & (cnt[VAC] == sz)}[kind]
            for n in np.flatnonzero(m & comp & (sz > 0))[: 5 - len(lst)].tolist():
                x = int(c.centres[n])
                ball = [int(y) for y in B[n] if y < SIZE]
                lst.append(c.report_region([x] + ball, dict(centre_row=c.start + x, radius=1, complete=True)))
            if len(lst) == 5:
                break
        ex[f"medium r = 1, {kind}"] = lst
    longest.sort(key=lambda t: (-t[0], t[1], t[2]["repairs"][0]))
    chain_ex = []
    for n, widx, gr in longest[:5]:
        c = cz[widx]
        pairs, bridges, deg, groups = ch[widx]
        homes = sorted(h for a in gr["repairs"] for h in pairs[a])
        chain_ex.append(c.report_region(homes, dict(chain_length=n,
                                                    repairs=[[c.start + i, c.start + j] for i, j in
                                                             (pairs[a] for a in gr["repairs"])])))
    ex["longest uncut chains"] = chain_ex

    # ------------------------------------------------ assemble
    def brief(k):
        row = table0[k]
        return dict(observed=row["observed"], windows=row["windows"],
                    **{n: dict(mean=row[n]["mean"], sd=row[n]["sd"], z=row[n]["z"], verdict=row[n]["verdict"])
                       for n in ("P", "S", "C")})

    medium_block = dict(
        **lsp(L1, "several observers compared (centre and ball)", MEDIUM_PROVENANCE),
        relative_content={
            KINDS[0]: "dQ = -e, dT3 = -1, dY = 0, colour singlet: the W- quantum numbers",
            KINDS[1]: "dQ = +e, dT3 = +1, dY = 0, colour singlet: the W+ quantum numbers",
            KINDS[2]: "dQ = dT3 = dY = 0; |c><c'| is an off-diagonal colour generator, the octet: the gluon "
                      "quantum numbers",
            KINDS[3]: "dQ = 0, dT3 = +1/2, dY = -1/2", KINDS[4]: "dQ = -e, dT3 = -1/2, dY = -1/2",
            KINDS[5]: "reference, no excitation", KINDS[6]: "reference, no excitation",
            KINDS[7]: "reference, no excitation", KINDS[8]: "reference (colour-blind)",
        },
        table={k: brief(k) for k in keys if k.startswith("medium/")},
        complete_ball_centres={f"r{r}": [int(c.balls[r][2].sum()) for c in cz] for r in (1, 2)},
    )
    cand_keys = {
        "W+ content (c3u2l0)": "regions5/c3u2l0",
        "W+ content, three distinct colours": "regions5/c3u2l0/distinct",
        "W- content (c3u0l2)": "regions5/c3u0l2",
        "W- content, three distinct colours": "regions5/c3u0l2/distinct",
        "neutral content (c3u1l1)": "regions5/c3u1l1",
        "neutral, isospin not recorded": "regions5/c3u1l1/isospin not recorded",
        "neutral, isospin not recorded, three distinct colours (W3/Z or h site)":
            "regions5/c3u1l1/isospin not recorded/distinct",
        "neutral, strict pair inside": "regions5/c3u1l1/strict pair inside",
        "neutral, strict pair inside, three distinct colours (h-compatible)":
            "regions5/c3u1l1/strict pair inside/distinct",
        "neutral, strict pair inside, colours not all equal (gluon-compatible)":
            "regions5/c3u1l1/strict pair inside/not all equal",
        "neutral, colours not all equal (gluon-compatible, isospin of either account)":
            "regions5/c3u1l1/not all equal",
        "three colours with a double (A2)": "a2/c3u0l0",
        "three colours with a double, three distinct colours": "a2/c3u0l0/distinct",
        "three colours with a double, colours two equal": "a2/c3u0l0/two equal",
    }
    region_block = dict(
        **lsp(L1, "several observers compared (the homes of each region); counts are our tallies",
              "archived history read with declared code; colours supplied"),
        definitions=dict(
            region="A set of k core singles of one window whose induced subgraph over Window.edge contacts "
                   "(quiet or strict, both ends core and inside the window) is connected",
            content="c colour singles, u uppers, l lowers; a formed half is upper at settled charge 0, lower at -3",
            patterns="derived colours of the three colour members: distinct, two equal, all equal",
            strict_pair_inside="the upper and lower of the region are the two homes of one strict contact",
            a2="connected four-sets of core singles and core doubles with exactly one double; content of the three singles",
            medium="balls B_r(x) around a core single x in the graph of all core homes; complete when x and every "
                   "home at distance below r have three contact edges",
        ),
        candidates={name: brief(k) | dict(key=k) for name, k in cand_keys.items()},
        declared_preparation_colour_weights={str(k): str(v) for k, v in colour_weights(3).items()},
        windows_observed=obs[0],
        combined_observed={k: obs[0][0][k] + obs[0][1][k] for k in keys},
        subcounts=sub,
        a3_published_paths=a3,
    )
    null_block = dict(
        **lsp(L1, "several observers compared", "supplied apparatus (label permutations) on archived geometry"),
        seeds=[SEEDS[0], SEEDS[-1]], draws=len(SEEDS), generator="numpy.random.default_rng([seed, window, null])",
        null_codes=NULLS,
        tests=tests, colour_shift_tests=shift_tests,
        expected_false_crossings_at_3_sigma=fl(tests * 0.0027, 2),
        table=table0,
        deviations=deviations,
        colour_shift=dict(rows=b2_rows, bytes_1_and_2_within_3_sigma_under_null_C=b2_control,
                          byte_0_beyond_3_sigma_under_null_C=b2_byte0, full=shift),
        pc1=dict(key=pc1_key, null_P=table0[pc1_key]["P"], passed=pc1),
        pc2=dict(rule="relabel n disjoint five-member regions of held singles as colours 1, 2, 3 and two uppers; "
                      "n = round(f x held singles / 5)", method_fractions=list(FRACTIONS),
                 added_after_the_audit="f = 0.02", by_fraction=pc2, passed=pc2_pass),
        pc2_w_minus=dict(rule="as pc2 with two lowers; added after the audit", by_fraction=pc2_minus,
                         passed_under_both_at_0_10=pc2_minus["0.10"]["enriched_under_both"]),
        pc3=dict(rule="relabel disjoint complete radius-1 balls of held singles: centre lower, neighbours upper; "
                      "50 in window 0, 25 in window 1", windows=chosen, counts=pc3_counts, passed=pc3_pass),
    )
    chain_block = dict(
        **lsp(L1, "shared records (strict repairs and bridges) of several homes", "archived history"),
        definitions=dict(repair="strict contact with both homes in the window core",
                         bridge="enrolled quiet contact between homes of two different repairs",
                         cut="a member has a slot leaving the window or the core, or a quiet contact to a formed "
                             "half whose partner lies outside the window core"),
        windows=per_window,
        comparison=dict(uncut_repairs=n_rep, uncut_groups=n_grp, degrees=deg_cmp, shapes=shape_cmp,
                        min_expected=min_expected, passed=c2_pass),
        content="n uppers and n lowers: Q = -n e, T3 = 0, Y = -n relative to a vacancy medium; "
                "relative to the prepared double-vacancy pairs dQ = dT3 = dY = 0 (declared code)",
    )
    criteria = dict(
        **lsp(L1, "criteria of this census", "computed here"),
        A1=dict(rule="ESU equals the check's set-growing reader", here="member-row hashes recorded for the check",
                passed=None),
        A3=dict(passed=all(x["passed"] for x in a3)),
        A4=dict(passed=True, note="every held single: initial = settled = q(derived label); the run stops otherwise"),
        B1=dict(pc1=pc1, pc2=pc2_pass, null_S_deviations=sorted(deviations["S"]),
                null_P_deviations=sorted(deviations["P"])),
        B2=dict(bytes_1_and_2_within_3_sigma=b2_control, byte_0_beyond_3_sigma=b2_byte0),
        C1=dict(pc3=pc3_pass),
        C2=dict(passed=c2_pass),
        D1=dict(passed=jblock["passed"]),
        D2=dict(passed=jblock["claim_lambda3_x_lambda2_trivial_under_both"]),
    )
    points = dict(
        **lsp(L1, "proposal only", "rubric RANKING.md; scores change only after an independent audit"),
        current_v4_scores={"photon": 2, "gluon": 0, "W+": 0, "W-": 0, "Z": 0, "Higgs": 0},
        proposed={
            "W+": dict(points=0, clause="Source", met=False,
                       reason="The content is a candidate site; T3 = +1 follows from two recorded labels through "
                              "declared code and holds for any two upper singles. No record of the region's weak "
                              "members reads isospin one."),
            "W-": dict(points=0, clause="Source", met=False,
                       reason="As W+, with two lowers."),
            "Z": dict(points=0, clause="Source", met=False,
                      reason="No record reads the triplet m = 0; the strict pairs read the declared singlet."),
            "gluon": dict(points=0, clause="Source", met=False,
                          reason="Q = 0 is not candidate-specific; the octet is not recorded (colours supplied, "
                                 "weights declared); T = 0 of a strict pair or a double is declared."),
            "Higgs": dict(points=0, clause="Source", met=False,
                          reason="The declared h content is the trivial representation under both frame premises "
                                 "(Q = T = Y = 0, colour singlet, j = 0), the same as the vacancy, the vacuum of the "
                                 "one dictionary. Quantum numbers alone (charge, colour, isospin or J) therefore "
                                 "cannot source an h point. Source needs a recorded material branch or field "
                                 "signature of the region that the vacancy medium lacks, such as a line or a "
                                 "response."),
        },
        other_clauses="No intervention, receiver or rotation is applied: no Receiver, Controlled response, "
                      "Spin or Species point is possible from this census.",
    )
    inputs = {
        **lsp("not a reading", "files and modules read by this script", "SHA-256 of their bytes"),
        "manifest.json": MANIFEST,
        "material_files_by_manifest": {k: v["sha256"] for k, v in manifest["files"].items()
                                       if "/material/" in k},
        **{rel: hashlib.sha256(b).hexdigest() for rel, b in raw.items()},
        "window_buffers": [dict(first_row=c.start, sha256=c.hashes) for c in cz],
    }
    modules = imported_modules(args.rer)
    check(all(modules.get(k) == v for k, v in modules_at_start.items()), "imported modules unchanged during the run")
    inputs["imported_modules"] = modules
    windows = [dict(**lsp(L1, "one observer per home (settled load, charge, status); tallied here",
                          "archived history; held labels read with declared code, colours supplied"),
                    window=c.widx, first_row=c.start, rows=SIZE, core_homes=int(c.core.sum()),
                    vacancies=int(c.vac.sum()), doubles=int(c.dbl.sum()), singles=int(c.single.sum()),
                    held_singles=int(c.held.sum()), formed_halves=int(c.formed.sum()),
                    held_labels={LABEL[v]: int((c.labels[0][c.held_idx] == v).sum()) for v in range(1, 6)},
                    formed_labels={LABEL[v]: int((c.labels[0][np.flatnonzero(c.formed)] == v).sum())
                                   for v in (UP, LO)},
                    colours_byte1={str(v): int((c.labels[1][c.colour_idx] == v).sum()) for v in (1, 2, 3)},
                    colours_byte2={str(v): int((c.labels[2][c.colour_idx] == v).sum()) for v in (1, 2, 3)},
                    strict_pairs_inside=int(len(c.pairs)), strict_pair_labels=c.pair_labels,
                    formed_halves_with_partner_outside=int(len(c.orphans)),
                    slots_of_core_homes=c.layout,
                    region_counts={str(k): int(len(c.R[k])) for k in (4, 5)},
                    a2_four_sets=int(len(c.A2full)))
               for c in cz]
    result = dict(
        schema="boson_census/1",
        **lsp(L1, "several observers compared; shared records of two homes", "archived history read with declared code"),
        law="reciprocal_seam_v4", cut=CUT, campaign=CAMPAIGN, release=RELEASE, seed=SEED, shot=0,
        manifest_sha256=MANIFEST, rer_commit=rer_commit, method_sha256=method_sha,
        method_sha256_at_1405=method_sha_1405,
        method_edits_after_1405=[dict(now=now, at_1405=then) for now, then in METHOD_EDITS],
        changes_sha256=changes_sha,
        levels=dict(
            settled_charge_and_load=lsp(L1, "one observer (the home)", "archived history"),
            strict_repair_bridge_booked_exchange=lsp(L1, "shared record of two homes", "archived history"),
            region_content_and_count=lsp(L1, "several observers compared; the count is our tally",
                                         "archived history read with declared code"),
            derived_colour_pattern=lsp(L1, "several observers", "supplied"),
            isospin_of_a_strict_pair=lsp(L1, "shared record", "declared code"),
            nulls_and_planted_controls=lsp(L1, "several observers", "supplied apparatus"),
            medium_kinds_and_chains=lsp(L1, "several observers", MEDIUM_PROVENANCE),
            j_content=lsp(L1, "none (declared code)", "declared code under a supplied frame premise"),
            no_reading_at=[L2A, L2B],
        ),
        supplied_not_an_observer_record=SUPPLIED,
        inputs=inputs,
        citations=[
            dict(doi="10.1109/TCBB.2006.51", use="ESU enumeration of connected induced subgraphs (Wernicke 2006)"),
            dict(doi="10.2202/1544-6115.1585", use="permutation p-values (Phipson and Smyth 2010)"),
            dict(doi="10.1093/oso/9780198534891.001.0001", use="Jacobi-Trudi and Newton identities (Macdonald 1995)"),
            dict(doi="10.1098/rspa.1958.0072", use="SU(3) to SO(3) branching: the octet holds L = 1 and L = 2 (Elliott 1958)"),
        ],
        declared_code=declared_block,
        windows=windows,
        A_regions=region_block,
        B_nulls=null_block,
        C1_medium=medium_block,
        C2_chains=chain_block,
        D_j_content=jblock,
        E_examples=dict(**lsp(L1, "several observers (the listed homes); shared records (the listed contacts)",
                              "archived history; labels read with declared code, colours supplied"),
                        order="window 0 first; regions sorted by ascending member rows", kinds=ex),
        criteria=criteria,
        points=points,
    )
    args.out.write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
