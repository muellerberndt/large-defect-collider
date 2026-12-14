"""Colour channels of the v4 quark leads on the Level 202 radius 13,952 cut.

(a) weights of the declared colour state on every regional lead,
(b) the registered v4 release on the trees that join the members,
(c) a Ramsey reading of the swap eigenvalue against an untreated copy,
(d) colour transmission over the archived booked +e/3 delivery.

See NOTE.md for the protocol. Usage, from any directory:

    python -B colour_symmetry.py RER SOURCE OUTPUT

RER is the research root (read only). SOURCE is the observation directory
level202-r13952. Nothing is written except OUTPUT.
"""

import argparse
from collections import Counter
from hashlib import sha256
from itertools import permutations, product
import json
from math import pi, sqrt
from pathlib import Path
import subprocess
import sys

import numpy as np

HERE = Path(__file__).resolve().parent
V4 = HERE.parents[1]
COLLIDER = HERE.parents[3]
sys.path.insert(0, str(V4))

from audit_sources import MANIFEST, N, WEB, check, digest  # noqa: E402
from markers import SEED, SIZE, Window, shot_charge  # noqa: E402
from regions import paths  # noqa: E402

COUNTS = tuple(range(13))
COLOURS = (1, 2, 3)
LOWER, UPPER, VACANT = 5, 4, 0
TOL = 1e-12
STOCK_READ = (
    "sharp charge on matched maximally entangled singles; "
    "both strict endpoints share one joint outcome"
)


def rounded(x):
    return np.round(np.asarray(x, dtype=float), 12).tolist()


def sign(perm):
    s, seen = 1, set()
    for i in range(len(perm)):
        if i in seen:
            continue
        j, length = i, 0
        while j not in seen:
            seen.add(j)
            j = perm[j]
            length += 1
        s *= -1 if length % 2 == 0 else 1
    return s


# ---------------------------------------------------------------- (a) leads


def leads(run):
    """Enumerate every Regions path, verify the declared-state premises, tabulate priorities."""
    marks = json.loads((WEB / "markers.json").read_bytes())
    regions = json.loads((WEB / "regions.json").read_bytes())
    windows = []
    for start, marker, reg in zip(
        (0, N - SIZE), marks["windows"], regions["windows"], strict=True
    ):
        w = Window(run, start)
        hashes = {k: sha256(b.tobytes()).hexdigest() for k, b in w.buffers.items()}
        check(hashes == marker["input_sha256"] == reg["input_sha256"], "window inputs")
        r, e, q = w.r, w.e, w.e[:, 6]
        n_paths = Counter()
        pattern = {k: Counter() for k in ("down", "neutral_arm", "positive", "positive_A")}
        distinct = {k: set() for k in ("up", "down", "neutral_arm", "anti_up", "positive")}
        members = set()
        for route, homes in paths(w):
            h, a, b, c, *more = homes
            check(r[a, 0] in (0, 2) and r[a, 1] == 1 and r[a, 2] == 2, "formed weak single")
            for j in homes[2:]:
                check(
                    r[j, 0] == r[j, 1] == r[j, 2] == 1
                    and all(r[j, 4 + s] >> 4 != 1 for s in range(3)),
                    "held single",
                )
                check(e[j, 5] == q[j] == shot_charge(int(w.keys[j])), "seed draw")
            for j, s in route[1:]:
                check(r[j, 4 + s] >> 4 == 0 and e[j, s] == 0, "quiet member contact")
            ranks = [int(w.ranks[j, s]) for j, s in route]
            g = [start + x for x in homes]
            ch = tuple(int(x) for x in q[homes[1:]])
            if not more:
                n_paths["base"] += 1
                if ch[1:] == (1, 1):
                    n_paths["up"] += 1
                    distinct["up"].add(frozenset(g[2:4]))
                    members.update(g[2:4])
                    arm = "down" if ch[0] == -3 else "neutral_arm"
                    check(ch[0] in (-3, 0), "weak arm")
                    n_paths[arm] += 1
                    distinct[arm].add(tuple(g[1:4]))
                    pattern[arm]["AB first" if ranks[1] < ranks[2] else "BC first"] += 1
                    check(ranks[1] != ranks[2], "priority tie")
                if ch[0] == -3 and ch[1] == 1:
                    n_paths["anti_up"] += 1
                    distinct["anti_up"].add(tuple(g[1:3]))
            else:
                n_paths["extension"] += 1
                if ch[1:] == (1, 1, 1):
                    n_paths["positive"] += 1
                    distinct["positive"].add(frozenset(g[2:5]))
                    members.update(g[2:5])
                    pattern["positive"]["BC first" if ranks[2] < ranks[3] else "CD first"] += 1
                    order = tuple(sorted(range(3), key=lambda k: ranks[1 + k]))
                    check(len(set(ranks[1:])) == 3, "priority tie")
                    pattern["positive_A"][(ch[0], order)] += 1
        obs = reg["observed"]
        three = [p for p in obs["patterns"] if len(p["charges"]) == 3]
        check(sum(p["count"] for p in three) == obs["paths"], "three-home patterns")
        check(
            n_paths["base"] == obs["paths"]
            and n_paths["down"] == obs["lower"]
            and n_paths["neutral_arm"] == obs["upper"]
            and n_paths["extension"] == obs["extensions"]
            and n_paths["positive"] == obs["positive"]
            and n_paths["up"] == sum(p["count"] for p in three if p["charges"][1:] == [1, 1])
            and n_paths["anti_up"]
            == sum(p["count"] for p in three if p["charges"][0] == -3 and p["charges"][1] == 1),
            "counts differ from regions.json",
        )
        # Every booked delivery of the window, rechecked by the existing reader.
        booked = w.bookings()
        check(
            booked["rows_slots_charge_sha256"] == marker["bookings"]["rows_slots_charge_sha256"]
            and {str(k): v for k, v in booked["by_charge"].items()} == marker["bookings"]["by_charge"],
            "bookings differ from markers.json",
        )
        windows.append(
            dict(
                first_row=start,
                input_sha256=hashes,
                booked_deliveries={str(k): v for k, v in booked["by_charge"].items()},
                paths=dict(n_paths),
                distinct_leads={k: len(v) for k, v in distinct.items()},
                distinct_colour_members=len(members),
                priority_patterns={
                    "down": dict(pattern["down"]),
                    "neutral_arm": dict(pattern["neutral_arm"]),
                    "positive": dict(pattern["positive"]),
                    "positive_with_A": {
                        f"A={k[0]} order={'-'.join(('AB', 'BC', 'CD')[i] for i in k[1])}": v
                        for k, v in sorted(pattern["positive_A"].items())
                    },
                },
            )
        )
    return windows, marks, regions


def triality():
    """3Q mod 3 read from the charge records that define each lead class."""
    rows = []
    for name, charges in (
        ("anti-down single", (1,)),
        ("up pair B,C", (1, 1)),
        ("down trio A,B,C", (-3, 1, 1)),
        ("anti-up pair A,B", (-3, 1)),
        ("positive triple B,C,D", (1, 1, 1)),
    ):
        thirds = sum(charges)
        singles = sum(1 for x in charges if x == 1)
        check(thirds % 3 == singles % 3, "triality")
        rows.append(
            dict(lead=name, homes=len(charges), charge_thirds=thirds, triality=thirds % 3, colour_singles=singles)
        )
    return rows


# ---------------------------------------------------- representation theory


def colour_algebra(port_service, charge_thirds):
    """Orthonormal su(3) basis from the colour blocks of the supplied port service."""
    h = np.asarray(port_service())
    blocks = h[:, :3, :3] - np.einsum("p,ij->pij", np.trace(h[:, :3, :3], axis1=1, axis2=2), np.eye(3)) / 3
    basis = []
    for m in blocks:
        v = m.copy()
        for t in basis:
            v = v - 2 * np.trace(t @ v).real * t
        nrm = sqrt(2 * np.trace(v @ v).real)
        if nrm > 1e-9:
            basis.append(v / nrm)
    T = np.asarray(basis)
    check(len(T) == 8, "su(3) rank")
    check(np.allclose(np.einsum("aij,bji->ab", T, T), np.eye(8) / 2, atol=TOL), "normalisation")
    centre = h.mean(axis=0)
    hyper = np.diag([1 / 3] * 3 + [-1 / 2] * 2)
    # The registered charge of labels 1-5 (three colours, upper, lower) minus the
    # port-service mean must vanish on colour and be a weak generator with
    # eigenvalues +-1/2 inside the span of the port service's weak blocks.
    q = np.diag([charge_thirds[label] / 3 for label in range(1, 6)]).astype(complex)
    rest = q - centre
    weak = np.array([(m[3:, 3:] - np.trace(m[3:, 3:]) * np.eye(2) / 2).ravel() for m in h]).T
    coef, *_ = np.linalg.lstsq(weak, rest[3:, 3:].ravel(), rcond=None)
    return T, dict(
        port_mean_is_hypercharge=bool(np.allclose(centre, hyper, atol=TOL)),
        charge_minus_port_mean=dict(
            colour_block_norm=float(np.linalg.norm(rest[:3, :3])),
            off_diagonal_norm=float(np.linalg.norm(rest[:3, 3:]) + np.linalg.norm(rest[3:, :3])),
            weak_eigenvalues=rounded(np.linalg.eigvalsh(rest[3:, 3:])),
            residual_outside_port_weak_span=float(np.linalg.norm(weak @ coef - rest[3:, 3:].ravel())),
            reading="q/3 from CHARGE_THIRDS equals the port-service mean Y plus a weak generator T3 "
            "of the port service with eigenvalues +-1/2",
        ),
        weak_block_of_mean=rounded(np.diag(centre).real[3:]),
    )


def tensor_ops(T, k):
    """Total generators on (C^3)^k and the S_k permutation matrices."""
    eye = np.eye(3)
    gens = []
    for t in T:
        g = 0
        for slot in range(k):
            factors = [eye] * k
            factors[slot] = t
            m = factors[0]
            for f in factors[1:]:
                m = np.kron(m, f)
            g = g + m
        gens.append(g)
    perms = {}
    for p in permutations(range(k)):
        m = np.zeros((3**k, 3**k))
        for idx in product(range(3), repeat=k):
            new = tuple(idx[p[t]] for t in range(k))
            m[np.ravel_multi_index(new, (3,) * k), np.ravel_multi_index(idx, (3,) * k)] = 1
        perms[p] = m
    return np.asarray(gens), perms


def representation(T):
    d = np.einsum("aij,bjk,cki->abc", T, T, T)
    d = 2 * (d + np.einsum("bij,ajk,cki->abc", T, T, T)).real

    def casimirs(gens, proj):
        c2 = np.einsum("aij,ajk->ik", gens, gens)
        c3 = np.einsum("abc,aij,bjk,ckl->il", d, gens, gens, gens)
        r = int(round(np.trace(proj).real))
        return dict(
            dimension=r,
            C2=float(np.trace(proj @ c2).real / r),
            C3=float(np.trace(proj @ c3).real / r),
        )

    out = {"single": casimirs(T, np.eye(3))}
    gens2, perm2 = tensor_ops(T, 2)
    swap = perm2[(1, 0)]
    pa, ps = (np.eye(9) - swap) / 2, (np.eye(9) + swap) / 2
    out["pair_antisymmetric"] = casimirs(gens2, pa)
    out["pair_symmetric"] = casimirs(gens2, ps)
    t1t2 = sum(np.kron(t, t) for t in T)
    check(np.allclose(swap, np.eye(9) / 3 + 2 * t1t2, atol=TOL), "Fierz")
    out["T1.T2"] = dict(
        antisymmetric=float(np.trace(pa @ t1t2).real / 3),
        symmetric=float(np.trace(ps @ t1t2).real / 6),
    )
    out["exchange_term_identity"] = "I - S = 2/3 - 2 T1.T2 (checked on the port-service basis)"
    gens3, perm3 = tensor_ops(T, 3)
    triv = sum(perm3.values()) / 6
    sgn = sum(sign(p) * m for p, m in perm3.items()) / 6
    mix = np.eye(27) - triv - sgn
    out["triple_sign"] = casimirs(gens3, sgn)
    out["triple_symmetric"] = casimirs(gens3, triv)
    out["triple_mixed"] = casimirs(gens3, mix)
    # A single with its own held reference: Sum_c |c,c>/sqrt(3). The reference is given
    # the conjugate action t -> -t^T (declared). Every generator then annihilates the
    # pair, so it is colour neutral. Premise: the charge read is a Lueders read that
    # restores the colour-reference pair (row 04 material flight). If the five-outcome
    # read resolves the label, the pair is classically correlated instead.
    phi = np.eye(3).reshape(9) / sqrt(3)
    conj = [np.kron(t, np.eye(3)) - np.kron(np.eye(3), t.T) for t in T]
    check(max(np.linalg.norm(g @ phi) for g in conj) < TOL, "reference singlet")
    singlet = np.outer(phi, phi.conj())
    coherent = singlet
    resolved = sum(np.kron(np.diag(e), np.diag(e)) for e in np.eye(3)) / 3
    out["single_with_own_reference"] = dict(
        C2=float((phi.conj() @ sum(g @ g for g in conj) @ phi).real),
        colour_neutral_weight=float(np.trace(singlet @ coherent).real),
        colour_neutral_weight_if_read_resolves_label=float(np.trace(singlet @ resolved).real),
        reference_action="declared: t acts on the reference as -t^T",
        premise="the charge read restores the colour-reference pair (Lueders read, row 04 material flight)",
    )
    out["colour_neutral_weight_of_clusters"] = dict(
        single_with_own_reference=1.0,
        two_singles=0.0,
        three_singles_declared_state=float(np.trace(sgn).real / 27),
    )
    out["C3_naming"] = (
        "C3 is computed with the port-service generators as the defining basis. There the single reads "
        "+10/9, the sign the Gell-Mann convention gives a 3. NOTE.md names the single 3-bar; in that "
        "naming every C3 changes sign (single -10/9, antisymmetric pair +10/9). Only the relative sign "
        "is a reading: the antisymmetric pair is the conjugate of the single."
    )
    return out


# ----------------------------------------------------------- (b) release


class Tree:
    """Union of registered Sector orbits over every colour assignment on one tree."""

    def __init__(self, Sector, path, weak, ranks, flux=None):
        pairs = list(zip(path, path[1:]))
        order = sorted(range(len(pairs)), key=lambda k: ranks[k])
        self.edges = [pairs[k] for k in order]
        flux = [0] * len(pairs) if flux is None else list(flux)
        flux = [flux[k] for k in order]
        self.weak = dict(weak)
        self.colour_homes = [h for h in path if h not in self.weak]
        self.k = len(self.colour_homes)
        words, index, blocks, launch = [], {}, [], []
        for assign in product(COLOURS, repeat=self.k):
            labels = {**self.weak, **dict(zip(self.colour_homes, assign))}
            s = Sector(self.edges, labels, flux)
            if s.initial in index:
                launch.append(index[s.initial])
                continue
            ids = []
            for w in s.words:
                check(w not in index, "orbits overlap")
                index[w] = len(words)
                words.append(w)
                ids.append(index[w])
            blocks.append((s, ids))
            launch.append(index[s.initial])
        first = blocks[0][0]
        for s, _ in blocks:
            check(
                s.owners == first.owners
                and s.layers == first.layers
                and s.exterior == first.exterior,
                "orbits disagree",
            )
        self.owners, self.layers, self.exterior = first.owners, first.layers, first.exterior
        self.words, self.index, self.launch = words, index, sorted(set(launch))
        check(len(self.launch) == 3**self.k, "launch words")
        dim = len(words)
        self.U = np.zeros((len(COUNTS), dim, dim), complex)
        self.blocks = blocks
        for s, ids in blocks:
            eye = np.eye(len(ids))
            for col in range(len(ids)):
                for n in COUNTS:
                    self.U[n][ids, ids[col]] = s.evolve(n, eye[col])
        for n in COUNTS:
            check(np.allclose(self.U[n].conj().T @ self.U[n], np.eye(dim), atol=TOL), "unitary")

    def permutation(self, sigma):
        """Move colour contents among the colour-holding slots (sorted owner order)."""
        m = np.zeros((len(self.words),) * 2)
        for i, w in enumerate(self.words):
            slots = [p for p, x in enumerate(w) if x in COLOURS]
            new = list(w)
            for t, p in enumerate(slots):
                new[p] = w[slots[sigma[t]]]
            m[self.index[tuple(new)], i] = 1
        return m

    def channels(self):
        group = list(permutations(range(self.k)))
        mats = {p: self.permutation(p) for p in group}
        triv = sum(mats.values()) / len(group)
        sgn = sum(sign(p) * m for p, m in mats.items()) / len(group)
        if self.k == 1:
            return {"single": np.eye(len(self.words))}, mats
        if self.k == 2:
            return {"antisymmetric": sgn, "symmetric": triv}, mats
        return {"sign": sgn, "symmetric": triv, "mixed": np.eye(len(self.words)) - triv - sgn}, mats

    def states(self, proj):
        launch = np.zeros(len(self.words))
        launch[self.launch] = 1 / len(self.launch)
        archived = np.diag(launch).astype(complex)
        out = {"archived": archived}
        for name, p in proj.items():
            rho = p @ archived @ p
            out[name] = rho / np.trace(rho).real
        return out

    def turn(self, home, matrix):
        """Apply a 3 x 3 colour turn to whatever colour content sits at one home."""
        pos = self.owners.index(home)
        m = np.zeros((len(self.words),) * 2, complex)
        for i, w in enumerate(self.words):
            if w[pos] not in COLOURS:
                m[i, i] = 1
                continue
            for c in COLOURS:
                new = list(w)
                new[pos] = c
                m[self.index[tuple(new)], i] += matrix[c - 1, w[pos] - 1]
        return m

    def weak_at(self, label):
        """Projector diagonals: the weak stock recorded at each home."""
        return {
            h: np.array([1.0 if w[p] == label else 0.0 for w in self.words])
            for p, h in enumerate(self.owners)
        }


def evolve_readings(tree, proj, mats, rhos):
    """Weights, pair swaps, weak-stock reader and Ramsey overlap at every count."""
    pairs = [p for p in mats if sum(1 for i, j in enumerate(p) if i != j) == 2]
    readers = {}
    for label in set(tree.weak.values()):
        readers[label] = tree.weak_at(label)
    out = {}
    for name, rho in rhos.items():
        rows = []
        for n in COUNTS:
            u = tree.U[n]
            r = u @ rho @ u.conj().T
            row = dict(
                count=n,
                weights={k: float(np.trace(p @ r).real) for k, p in proj.items()},
                pair_swaps={
                    f"{p}": float(np.trace(mats[p] @ r).real) for p in pairs
                },
                ramsey=[float(np.trace(rho @ u).real), float(np.trace(rho @ u).imag)],
            )
            if readers:
                diag = np.diag(r).real
                row["weak_at"] = {
                    str(h): float(diag @ v) for label in readers for h, v in readers[label].items()
                }
            rows.append(row)
        out[name] = rows
    return out


def conservation(readings):
    worst = 0.0
    for name, rows in readings.items():
        start = rows[0]["weights"]
        for row in rows:
            for k, v in row["weights"].items():
                worst = max(worst, abs(v - start[k]))
    return worst


def ramsey_decomposition(readings, channels):
    """Consistency check, not an outcome: the archived state is the weighted sum of the
    channel states, so its fringe is the weighted sum of theirs by linearity."""
    basis = np.array(
        [[complex(*row["ramsey"]) for row in readings[c]] for c in channels]
    ).T
    target = np.array([complex(*row["ramsey"]) for row in readings["archived"]])
    a = np.vstack([basis.real, basis.imag])
    b = np.concatenate([target.real, target.imag])
    w, *_ = np.linalg.lstsq(a, b, rcond=None)
    sv = np.linalg.svd(a, compute_uv=False)
    return dict(
        kind="identity by linearity (consistency check)",
        channels=list(channels),
        recovered_weights=rounded(w),
        residual=float(np.max(abs(a @ w - b))),
        smallest_singular_value=float(sv[-1]),
    )


def weak_contrast(readings, bound, archived="archived"):
    best = dict(difference=0.0)
    if "weak_at" not in readings[archived][0]:
        return None
    for rb, ra in zip(readings[bound], readings[archived], strict=True):
        for h, v in rb["weak_at"].items():
            diff = abs(v - ra["weak_at"][h])
            if diff > best["difference"]:
                best = {"difference": diff, "count": rb["count"], "home": h, bound: v, archived: ra["weak_at"][h]}
    return best


def heralded(readings, channel, prior):
    """Posterior channel weight given where the weak stock is recorded (not scored)."""
    best = dict(posterior=prior)
    for rc, ra in zip(readings[channel], readings["archived"], strict=True):
        if "weak_at" not in ra:
            return None
        for h, p in ra["weak_at"].items():
            if p < 1e-9:
                continue
            post = prior * rc["weak_at"][h] / p
            if post > best["posterior"] + 1e-12:
                best = dict(posterior=post, count=ra["count"], home=h, probability=p)
    return best


def release_family(Sector, name, path, weak, ranks, turn_matrix=None, flux=None):
    tree = Tree(Sector, path, weak, ranks, flux)
    proj, mats = tree.channels()
    rhos = tree.states(proj)
    readings = evolve_readings(tree, proj, mats, rhos)
    result = dict(
        name=name,
        owners=list(tree.owners),
        weak={str(k): v for k, v in tree.weak.items()},
        edges_in_priority=[list(e) for e in tree.edges],
        layers=[list(x) for x in tree.layers],
        exterior=list(tree.exterior),
        words=len(tree.words),
        max_weight_change=conservation(readings),
        launch_weights={k: v for k, v in readings["archived"][0]["weights"].items()},
    )
    homes = [str(h) for h in tree.owners]
    order = list(proj)
    result["channel_order"], result["home_order"] = order, homes
    result["series"] = {
        state: dict(
            weights=[rounded([row["weights"][c] for c in order]) for row in rows],
            weak_at=(
                [rounded([row["weak_at"][h] for h in homes]) for row in rows]
                if "weak_at" in rows[0]
                else None
            ),
            ramsey=[rounded(row["ramsey"]) for row in rows],
        )
        for state, rows in readings.items()
    }
    if tree.k >= 2:
        chans = [c for c in proj]
        result["ramsey_decomposition"] = ramsey_decomposition(readings, chans)
        bound = "antisymmetric" if tree.k == 2 else "sign"
        result["weak_contrast_bound_vs_archived"] = weak_contrast(readings, bound)
        result["weak_contrast_symmetric_vs_archived"] = weak_contrast(readings, "symmetric")
        prior = readings["archived"][0]["weights"][bound]
        result["heralded_bound_weight"] = heralded(readings, bound, prior)
    if turn_matrix is not None and tree.k >= 2:
        # Supplied colour turn at the second colour home after count 1.
        home = tree.colour_homes[0]
        t = tree.turn(home, turn_matrix)
        check(np.allclose(t.conj().T @ t, np.eye(len(t)), atol=TOL), "turn unitary")
        control = {}
        for nm, rho in rhos.items():
            series = []
            for n in COUNTS[1:]:
                v = tree.U[n] @ tree.U[1].conj().T @ t @ tree.U[1]
                r = v @ rho @ v.conj().T
                series.append({k: float(np.trace(p @ r).real) for k, p in proj.items()})
            first = rhos[nm]
            start = {k: float(np.trace(p @ first).real) for k, p in proj.items()}
            control[nm] = dict(
                start=start,
                max_change=max(abs(s[k] - start[k]) for s in series for k in start),
            )
        result["symmetry_breaking_control"] = dict(home=home, turned_after_count=1, states=control)
    return result, readings


def releases(Sector, port_service, leads_windows):
    h = np.asarray(port_service())
    theta = pi / 6
    w, v = np.linalg.eigh(h[0][:3, :3])
    turn = v @ np.diag(np.exp(1j * theta * w)) @ v.conj().T
    A, B, C, D = 1, 2, 3, 4
    families, store = [], {}

    def run(name, path, weak, ranks, flux=None, control=True):
        res, rd = release_family(Sector, name, path, weak, ranks, turn if control else None, flux)
        families.append(res)
        store[name] = rd
        return res

    run("up B-C", (B, C), {}, (1,))
    for label, arm in ((LOWER, "down"), (UPPER, "neutral arm")):
        for first, ranks in (("AB first", (1, 2)), ("BC first", (2, 1))):
            run(f"{arm} A-B-C {first}", (A, B, C), {A: label}, ranks)
    run("anti-up A-B", (A, B), {A: LOWER}, (1,), control=False)
    for first, ranks in (("BC first", (1, 2)), ("CD first", (2, 1))):
        run(f"positive B-C-D {first}", (B, C, D), {}, ranks)
    for label in (LOWER, UPPER):
        for order in permutations(range(3)):
            ranks = [0, 0, 0]
            for pos, k in enumerate(order):
                ranks[k] = pos + 1
            tag = "-".join(("AB", "BC", "CD")[k] for k in order)
            run(f"positive A-B-C-D A={label} order={tag}", (A, B, C, D), {A: label}, ranks, control=False)
    for f in families:
        if f.get("symmetry_breaking_control"):
            f["symmetry_breaking_control"]["turn"] = dict(
                generator="colour block of port generator 0 (supplied turn)",
                generator_eigenvalues=rounded(w),
                theta=theta,
            )
    # Field sensitivity of the conservation theorem (supplied nonzero link fields).
    # Fluxes are given per link in path order (A-B, B-C, C-D).
    sensitivity = []
    for flux in ((1, -2), (18, -18), (-4, 7)):
        for label in (LOWER, UPPER):
            tree = Tree(Sector, (A, B, C), {A: label}, (1, 2), flux)
            proj, mats = tree.channels()
            rd = evolve_readings(tree, proj, mats, tree.states(proj))
            sensitivity.append(
                dict(path=[A, B, C], ranks=[1, 2], weak=label, flux=list(flux), max_weight_change=conservation(rd))
            )
    for flux in ((3, -5, 1),):
        tree = Tree(Sector, (A, B, C, D), {A: LOWER}, (1, 3, 2), flux)
        proj, mats = tree.channels()
        rd = evolve_readings(tree, proj, mats, tree.states(proj))
        sensitivity.append(
            dict(path=[A, B, C, D], ranks=[1, 3, 2], weak=LOWER, flux=list(flux), max_weight_change=conservation(rd))
        )
    return families, store, sensitivity


def weak_reader_scope(Sector):
    """Scope of B2: the bound-versus-archived contrast at supplied internal link fields."""
    A, B, C = 1, 2, 3
    rows = []
    for label, arm in ((LOWER, "down"), (UPPER, "neutral arm")):
        for first, ranks in (("AB first", (1, 2)), ("BC first", (2, 1))):
            for flux in ((0, 0), (-1, -1), (-2, -2), (18, 18), (-18, -18), (18, -18)):
                tree = Tree(Sector, (A, B, C), {A: label}, ranks, flux)
                proj, mats = tree.channels()
                rd = evolve_readings(tree, proj, mats, tree.states(proj))
                diffs = [
                    max(abs(x["weak_at"][h] - y["weak_at"][h]) for h in x["weak_at"])
                    for x, y in zip(rd["antisymmetric"], rd["archived"], strict=True)
                ]
                rows.append(
                    dict(
                        tree=f"{arm} A-B-C {first}",
                        ranks=list(ranks),
                        weak=label,
                        flux=list(flux),
                        best=float(max(diffs)),
                        best_count=int(np.argmax(diffs)),
                        best_counts_0_to_6=float(max(diffs[:7])),
                    )
                )
    return rows


def witness_replay(Sector, regions, store):
    """Rerun the first Regions witnesses with their real owners and compare by role."""
    out = []
    for win in regions["windows"]:
        for cls, label in (("lower", LOWER), ("upper", UPPER)):
            first = win["first"][cls]
            ch = first["charges_HABC_D"]
            cont = first["contacts"]
            a, b, c = cont[1]["offsets"][0], cont[2]["offsets"][0], cont[2]["offsets"][1]
            check(cont[1]["offsets"][1] == b and ch[1:] == [-3 if label == LOWER else 0, 1, 1], "witness")
            ranks = (cont[1]["rank"], cont[2]["rank"])
            tree = Tree(Sector, (a, b, c), {a: label}, ranks)
            proj, mats = tree.channels()
            rd = evolve_readings(tree, proj, mats, tree.states(proj))
            arm = "down" if label == LOWER else "neutral arm"
            first_edge = "AB first" if ranks[0] < ranks[1] else "BC first"
            ref = store[f"{arm} A-B-C {first_edge}"]
            role = {str(a): "1", str(b): "2", str(c): "3"}
            worst = 0.0
            for state in rd:
                for x, y in zip(rd[state], ref[state], strict=True):
                    for h, v in x["weak_at"].items():
                        worst = max(worst, abs(v - y["weak_at"][role[h]]))
                    for k, v in x["weights"].items():
                        worst = max(worst, abs(v - y["weights"][k]))
            out.append(
                dict(
                    window=win["first_row"],
                    lead=cls,
                    homes_ABC=[a, b, c],
                    ranks_AB_BC=list(ranks),
                    canonical=f"{arm} A-B-C {first_edge}",
                    max_difference=worst,
                )
            )
        first = win["first"]["positive"]
        cont = first["contacts"]
        b, c, d = cont[2]["offsets"][0], cont[2]["offsets"][1], cont[3]["offsets"][1]
        ranks = (cont[2]["rank"], cont[3]["rank"])
        tree = Tree(Sector, (b, c, d), {}, ranks)
        proj, mats = tree.channels()
        rd = evolve_readings(tree, proj, mats, tree.states(proj))
        tag = "BC first" if ranks[0] < ranks[1] else "CD first"
        ref = store[f"positive B-C-D {tag}"]
        worst = max(
            abs(complex(*x["ramsey"]) - complex(*y["ramsey"]))
            for s in rd
            for x, y in zip(rd[s], ref[s], strict=True)
        )
        out.append(
            dict(
                window=win["first_row"],
                lead="positive",
                homes_BCD=[b, c, d],
                ranks_BC_CD=list(ranks),
                canonical=f"positive B-C-D {tag}",
                max_difference=float(worst),
            )
        )
    return out


# ------------------------------------------------------- (c) swap readers


def swap_readers(Sector):
    """Ancilla-controlled booked exchange on B-C: P(-) = (1 - Re<S>)/2."""
    tree = Tree(Sector, (2, 3), {}, (1,))
    proj, mats = tree.channels()
    rhos = tree.states(proj)
    # The registered exchange permutation of the B-C edge, from Sector.swaps.
    s_reg = np.zeros((len(tree.words),) * 2)
    for s, ids in tree.blocks:
        for i, j in enumerate(s.swaps[0]):
            s_reg[ids[j], ids[i]] = 1
    check(np.array_equal(s_reg, mats[(1, 0)]), "registered swap is the colour exchange")
    out = {name: float((1 - np.trace(s_reg @ rho).real) / 2) for name, rho in rhos.items()}
    # Blank: the same reader on a vacancy pair, from the registered exchange of that sector.
    blank = Sector(((2, 3),), {2: VACANT, 3: VACANT}, (0,))
    s_blank = np.zeros((len(blank.words),) * 2)
    for i, j in enumerate(blank.swaps[0]):
        s_blank[j, i] = 1
    rho_blank = np.eye(len(blank.words)) / len(blank.words)
    out["vacancy blank"] = float((1 - np.trace(s_blank @ rho_blank).real) / 2)
    # Three singles: sign register over words of registered B-C and C-D exchanges.
    tri = Tree(Sector, (2, 3, 4), {}, (1, 2))
    proj3, mats3 = tri.channels()
    rh3 = tri.states(proj3)
    edge = {}
    for name, k in (("BC", 0), ("CD", 1)):
        m = np.zeros((len(tri.words),) * 2)
        for s, ids in tri.blocks:
            pos = [e for e in s.edges].index(((2, 3), (3, 4))[k])
            for i, j in enumerate(s.swaps[pos]):
                m[ids[j], ids[i]] = 1
        edge[name] = m
    i = np.eye(len(tri.words))
    words = [i, edge["BC"], edge["CD"], edge["BC"] @ edge["CD"], edge["CD"] @ edge["BC"],
             edge["BC"] @ edge["CD"] @ edge["BC"]]
    signs = [1, -1, -1, 1, 1, -1]
    p_sign = sum(s * w for s, w in zip(signs, words, strict=True)) / 6
    check(np.allclose(p_sign, proj3["sign"], atol=TOL), "sign register")
    triple = {name: float(np.trace(p_sign @ rho).real) for name, rho in rh3.items()}
    return dict(
        pair_minus_probability=out,
        triple_sign_probability=triple,
        apparatus="ancilla, its coherent control of the booked exchange words and its readout are supplied; "
        "the booked exchange is registered",
    )


# ------------------------------------------------- (d) colour transmission


def rays():
    j = np.arange(3)
    return np.vstack(
        [np.eye(3)]
        + [
            np.exp((2j * pi / 3) * ((a * j**2 + b * j) % 3)) / sqrt(3)
            for a, b in product(range(3), repeat=2)
        ]
    )


def ray_fidelity(kraus):
    f = rays()
    return float(
        np.mean([sum(abs(x.conj() @ k @ x) ** 2 for k in kraus) for x in f])
    )


def trace_fidelity(kraus):
    return float((3 + sum(abs(np.trace(k)) ** 2 for k in kraus)) / 12)


PRECISION = 1e-3  # absolute error per probability assumed for the rank certificate
RANK_THRESHOLD = 24 * PRECISION


def rank_witness(kraus):
    """Rank of P(outcome | ray, basis). Weyl: an error e per entry moves each
    singular value of the 12 x 12 table by at most 12 e. A measured table certifies
    rank r if its r-th singular value exceeds 12 e, so the ideal table must exceed 24 e."""
    f = rays()
    table = np.array(
        [[sum(abs(y.conj() @ k @ x) ** 2 for k in kraus) for y in f] for x in f]
    )
    sv = np.linalg.svd(table, compute_uv=False)
    return (
        int(np.sum(sv > 1e-10)),
        int(np.sum(sv > RANK_THRESHOLD)),
        float(sv[min(8, len(sv) - 1)]),
    )


def completion(stay):
    """B is vacant: output the fixed colour 1. One Kraus operator per input colour."""
    out = []
    for j in range(3):
        k = np.zeros((3, 3), complex)
        k[0, j] = stay[j]
        out.append(k)
    return out


def steered_fidelity_if_label_resolved(kraus):
    """(d) prepared by reading the held reference, if the charge read resolved the label.
    The pair is then classically correlated: the reference steers A to diag(|x_c|^2)."""
    total = 0.0
    for x in rays():
        sigma = np.diag(abs(x) ** 2).astype(complex)
        total += sum((x.conj() @ k @ sigma @ k.conj().T @ x).real for k in kraus)
    return float(total / 12)


def choi(kraus):
    phi = np.eye(3).reshape(9) / sqrt(3)
    return sum(np.outer(np.kron(k, np.eye(3)) @ phi, (np.kron(k, np.eye(3)) @ phi).conj()) for k in kraus)


def channel_report(kraus):
    fe = sum(abs(np.trace(k)) ** 2 for k in kraus) / 9
    rank, resolved, margin = rank_witness(kraus)
    check(np.allclose(sum(k.conj().T @ k for k in kraus), np.eye(3), atol=TOL), "trace preserving")
    ray, tr = ray_fidelity(kraus), trace_fidelity(kraus)
    check(abs(ray - tr) < TOL, "ray average equals trace formula")
    check(abs(fe - (4 * ray - 1) / 3) < TOL, "entanglement fidelity (4F - 1)/3")
    return dict(
        F=ray,
        F_trace_formula=tr,
        entanglement_fidelity=float(fe),
        F_via_reference_if_label_resolved=steered_fidelity_if_label_resolved(kraus),
        table_rank_numerical=rank,
        table_rank_at_precision=resolved,
        ninth_singular_value=margin,
    )


def transmission(Sector, marks):
    out = {"witnesses": [], "counts": list(COUNTS)}
    for win in marks["windows"]:
        first = win["bookings"]["first"]["1"]
        a, b = first["offsets"]
        check(
            first["settled"] == [1, 0] and first["out"] == [-1, 1] and first["inverse"] == [0, 0]
            and first["primary"] == [0, 0] and first["decision"] == 0,
            "booked +e/3 delivery",
        )
        rec = dict(window=win["first_row"], A=a, B=b, bookings_positive=win["bookings"]["by_charge"]["1"])
        for field in (0, 18, -18):
            rows = []
            for n in COUNTS:
                arrive, stay = np.zeros(3, complex), np.zeros(3, complex)
                links = set()
                for c in COLOURS:
                    s = Sector(((a, b),), {a: c, b: VACANT}, (field,))
                    v = s.evolve(n)
                    pa, pb = s.owners.index(a), s.owners.index(b)
                    for w, amp, flux in zip(s.words, v, s.fluxes, strict=True):
                        if w[pb] == c and w[pa] == VACANT:
                            arrive[c - 1] = amp
                            links.add(("arrive", flux))
                        elif w[pa] == c and w[pb] == VACANT:
                            stay[c - 1] = amp
                            links.add(("stay", flux))
                check(len(links) == 2, "colour-blind link record")
                check(np.allclose(arrive, arrive[0], atol=TOL), "equal arrival per colour")
                kraus = [np.diag(arrive)] + completion(stay)
                pn = float(abs(arrive[0]) ** 2)
                routing = [sqrt(pn) * np.eye(3)] + completion([sqrt(1 - pn)] * 3)
                row = dict(count=n, arrival=pn, **channel_report(kraus))
                # The release channel against whole-stock routing with the same arrival.
                row["choi_difference_to_matched_routing"] = float(np.max(abs(choi(kraus) - choi(routing))))
                rows.append(row)
            rec[f"release_field_{field}"] = rows
        # The booked full exchange: the registered swap moves the whole stock.
        booked = []
        for c in COLOURS:
            s = Sector(((a, b),), {a: c, b: VACANT}, (0,))
            j = s.swaps[0][0]
            check(s.words[j][s.owners.index(b)] == c, "booked delivery")
            booked.append(1.0)
        rec["booked"] = channel_report([np.diag(np.array(booked, complex))])
        out["witnesses"].append(rec)
    # Native blanks: counts at which the law's own release at link field 0 returns the
    # stock to A. They are runs of the law, read with the same alphabet and detector.
    out["native_blanks"] = [
        dict(
            window=w["window"],
            count=row["count"],
            arrival=row["arrival"],
            F=row["F"],
            table_rank_at_precision=row["table_rank_at_precision"],
        )
        for w in out["witnesses"]
        for row in w["release_field_0"]
        if row["count"] % 4 == 0
    ]
    # Comparators: closed-form channel models built from the release arrival p of
    # witness 1, field 0. They pass by construction once p is known.
    p = [row["arrival"] for row in out["witnesses"][0]["release_field_0"]]
    eye = np.eye(3)
    controls = {}
    for n, pn in zip(COUNTS, p):
        a, s = sqrt(pn), sqrt(1 - pn)
        fair = 0.5 if n else 0.0
        perms = [np.eye(3)[list(q)] for q in permutations(range(3))]
        controls[n] = dict(
            omitted_link=channel_report(completion([1, 1, 1])),
            dephasing=channel_report([a * np.diag(eye[j]) for j in range(3)] + completion([s] * 3)),
            random_relabelling=channel_report([a * m / sqrt(6) for m in perms] + completion([s] * 3)),
            fair_whole_stock_routing=channel_report([sqrt(fair) * eye] + completion([sqrt(1 - fair)] * 3)),
            matched_whole_stock_routing=channel_report([a * eye] + completion([s] * 3)),
        )
    out["comparators_by_count"] = {str(n): {k: v["F"] for k, v in c.items()} for n, c in controls.items()}
    out["comparator_ranks_count_2"] = {k: v["table_rank_at_precision"] for k, v in controls[2].items()}
    out["comparator_note"] = (
        "Closed-form channel models in the release arrival p. They pass by construction once p is "
        "known and are not runs of the law. The scored blank is native_blanks."
    )
    out["rank_precision_per_probability"] = PRECISION
    out["rank_threshold_ideal_table"] = RANK_THRESHOLD
    out["entanglement_fidelity_definition"] = (
        "The channel's entanglement fidelity, sum |tr K|^2 / 9 = (4F - 1)/3. It is the fidelity with the "
        "held reference only if the colour stays coherent with that reference."
    )
    out["bounds"] = dict(
        identity=channel_report([eye.astype(complex)]),
        measure_prepare=channel_report([np.diag(eye[j]).astype(complex) for j in range(3)]),
        rank_two=channel_report([(eye - np.diag(eye[j])) / sqrt(2) for j in range(3)]),
    )
    return out


# -------------------------------------------------------------- criteria


def closed_form_arrival(n, field):
    g = pi / 4
    d = ((field - 1) ** 2 - field**2) / 216
    w = sqrt(g * g + d * d)
    return (g * np.sin(n * w) / w) ** 2


def criteria(families, sensitivity, swaps, trans, ramsey, scope):
    pairs = [f for f in families if "antisymmetric" in f["launch_weights"]]
    triples = [f for f in families if "sign" in f["launch_weights"]]
    a2 = all(
        abs(f["launch_weights"]["antisymmetric"] - 1 / 3) < TOL for f in pairs
    ) and all(abs(f["launch_weights"]["sign"] - 1 / 27) < TOL for f in triples)
    b1_worst = max([f["max_weight_change"] for f in families] + [s["max_weight_change"] for s in sensitivity])
    contrasts = [
        (f["name"], f["weak_contrast_bound_vs_archived"])
        for f in families
        if f.get("weak_contrast_bound_vs_archived")
    ]
    best = max(contrasts, key=lambda x: x[1]["difference"])
    worst_contrast = min(contrasts, key=lambda x: x[1]["difference"])
    sp, st = swaps["pair_minus_probability"], swaps["triple_sign_probability"]
    c1 = (
        abs(sp["antisymmetric"] - 1) < TOL
        and abs(sp["symmetric"]) < TOL
        and abs(sp["archived"] - 1 / 3) < TOL
        and abs(sp["vacancy blank"]) < TOL
        and abs(st["sign"] - 1) < TOL
        and abs(st["archived"] - 1 / 27) < TOL
        and abs(st["symmetric"]) < TOL
        and abs(ramsey["archived"][1][1] + 1 / 3) < TOL
        and abs(ramsey["antisymmetric"][1][1] + 1) < TOL
        and abs(ramsey["symmetric"][1][1]) < TOL
    )
    w1 = trans["witnesses"]
    f_release = [r["F"] for w in w1 for r in w["release_field_0"]]
    d1 = max(f_release) > 0.75 and all(abs(w["booked"]["F"] - 1) < TOL for w in w1)
    ctrl = trans["comparators_by_count"]
    blanks = trans["native_blanks"]
    d2 = len(blanks) == 4 * len(w1) and all(
        abs(b["F"] - 1 / 3) < 1e-6 and b["table_rank_at_precision"] == 1 for b in blanks
    )
    comparators_hold = (
        all(abs(c["omitted_link"] - 1 / 3) < TOL for c in ctrl.values())
        and all(c["dephasing"] <= 0.5 + TOL for c in ctrl.values())
        and all(c["random_relabelling"] <= 5 / 12 + TOL for c in ctrl.values())
        and all(abs(c["fair_whole_stock_routing"] - 2 / 3) < TOL for n, c in ctrl.items() if n != "0")
        and abs(trans["bounds"]["measure_prepare"]["F"] - 0.5) < TOL
        and abs(trans["bounds"]["rank_two"]["F"] - 0.75) < TOL
    )
    check(comparators_hold, "comparator bounds")
    tie = max(
        abs(c["matched_whole_stock_routing"] - r["F"])
        for c, r in zip(ctrl.values(), w1[0]["release_field_0"], strict=True)
    )
    closed = max(
        abs(r["arrival"] - closed_form_arrival(r["count"], f))
        for w in w1
        for f in (0, 18, -18)
        for r in w[f"release_field_{f}"]
    )
    d3 = closed < TOL and all(
        abs(r["F"] - r["F_trace_formula"]) < TOL
        and abs(r["F"] - (1 + 2 * r["arrival"]) / 3) < TOL
        for w in w1
        for f in (0, 18, -18)
        for r in w[f"release_field_{f}"]
    )
    return dict(
        A1=dict(passed=True, reading="every member is a held single with charge equal to its seed draw; "
                "path counts equal regions.json in both windows"),
        A2=dict(passed=bool(a2), reading="pair 1/3, triple 1/27, swap 1/3 on every tree at launch"),
        B1=dict(passed=bool(b1_worst <= TOL), max_weight_change=b1_worst),
        B2=dict(
            passed=bool(best[1]["difference"] >= 0.02),
            best=dict(family=best[0], **best[1]),
            weakest=dict(family=worst_contrast[0], **worst_contrast[1]),
            weakest_margin=float(worst_contrast[1]["difference"] - 0.02),
            domain="Holds at zero internal link field (supplied) and counts >= 7. See weak_reader_scope.",
            down_trio_at_flux_minus2=max(
                r["best"] for r in scope if r["tree"].startswith("down") and r["flux"] == [-2, -2]
            ),
            weakest_tree_best_counts_0_to_6=min(
                r["best_counts_0_to_6"] for r in scope if r["flux"] == [0, 0]
            ),
        ),
        C1=dict(passed=bool(c1)),
        D1=dict(passed=bool(d1), max_F_release_field_0=max(f_release)),
        D2=dict(
            passed=bool(d2),
            reading="native blanks: counts 0, 4, 8 and 12 at link field 0, both witnesses, F = 1/3 within 1e-6 "
            "and rank 1",
            largest_blank_deviation=max(abs(b["F"] - 1 / 3) for b in blanks),
            comparator_bounds_hold_by_construction=bool(comparators_hold),
            matched_routing_tie_max_difference=tie,
        ),
        D3=dict(passed=bool(d3), closed_form_max_difference=closed),
    )


# ------------------------------------------------------------------ main


def inputs(rer, run):
    files = {
        "source/manifest.json": run / "manifest.json",
        "source/material/electric-summary.json": run / "material/electric-summary.json",
        "collider/docs/LSS/data/reciprocal_seam_v4/markers.json": WEB / "markers.json",
        "collider/docs/LSS/data/reciprocal_seam_v4/regions.json": WEB / "regions.json",
    }
    for name in ("markers.py", "regions.py", "audit_sources.py", "compact.py"):
        files[f"collider/science/reciprocal_seam_v4/{name}"] = V4 / name
    for rel in (
        "model/candidate_laws/reciprocal_seam_v4/SPEC.md",
        "model/candidate_laws/reciprocal_seam_v4/dynamics.py",
        "model/candidate_laws/reciprocal_seam_v4/CELL.md",
        "model/candidate_laws/reciprocal_seam_v4/CHARTS.md",
        "model/candidate_laws/reciprocal_seam/SPEC.md",
        "model/candidate_laws/reciprocal_seam/electric.py",
        "model/candidate_laws/reciprocal_seam/openwave/row_04/material_flight/README.md",
        "model/candidate_laws/reciprocal_seam/particles/standard_model/gauge_mass_constraints.py",
        "model/experiments/joined_seam/current_epoch.py",
        "model/experiments/joined_seam/replay.py",
        "model/executable_model/carrier.py",
        "model/candidate_laws/reciprocal_seam_v4/openwave/slice202/bosons/colour.md",
    ):
        files[f"rer/{rel}"] = rer / rel
    return {k: digest(v) for k, v in files.items()}


SUBSTRATE, FIELD, GEOMETRY = "substrate", "effective_field", "consensus_geometry"
ONE, SEVERAL, CODE = "one observer", "several observers", "declared code"
ARCHIVED, FOLLOW_UP = "archived history", "prepared follow-up"
LEVELS = dict(
    definitions={
        SUBSTRATE: "Level 1. Protected defects in the substrate: labels, repairs, links, cells and face "
        "values of the simulated screen, read directly or through supplied probes.",
        FIELD: "Level 2a. The effective 3+1D quantum field measurements that one or more observers make "
        "from their records.",
        GEOMETRY: "Level 2b. The geometry of the causal set and the 4D spacetime that emerge from "
        "observer consensus.",
    },
    reference="RER docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests; Collider manual docs/help.html",
    tested=[SUBSTRATE],
    observers="The homes A, B, C and D of each lead. A home reading its own charge record is one observer. "
    "The Ramsey, swap and transmission comparisons join two or three homes with a supplied alignment "
    "(several observers). Channel weights, Casimirs and the Georgi-Glashow identification are properties "
    "of the declared code.",
    scopes=[ONE, SEVERAL, CODE],
    statuses=[ARCHIVED, FOLLOW_UP, CODE],
    effective_field="Not tested. The colour representation that observers would assign a quark in their "
    "effective field description needs the observers' own comparisons. Every colour-resolving comparison "
    "here (Ramsey overlap, swap ancilla, twelve-ray alphabet) is supplied. The registered records are "
    "electric readings and release counts. Each colour label gives the same electric reading. The channel "
    "reaches the electric records only through the statistics of a weak stock after release, and reading "
    "it there needs a supplied ensemble and alignment. A particle interpretation needs a demonstrated link "
    "to level 2a readings. No conclusion here is carried to level 2a.",
    consensus_geometry="Not tested. No reading here concerns causal order or emergent geometry.",
    added="Level labels were added after the results were computed, on the coordinator's instruction; "
    "scope and status after the audit. No number changed.",
)
LINKS = dict(
    charge=("Read directly from the archived electric bytes. The homes' own electric readings record the "
            "same charges. No electric reading resolves colour.", SEVERAL, ARCHIVED),
    declared=("Declared code and declared preparation. The archive records no colour.", CODE, CODE),
    weights=("Calculated on the labels of the declared state. No observer record holds a channel weight.",
             CODE, CODE),
    released_weights=("Calculated on the labels of fresh copies of the declared state under the registered "
                      "release. No observer record holds a channel weight.", CODE, FOLLOW_UP),
    weak_reader=("Calculated on the labels of fresh copies. The outcome is a home's own endpoint electric "
                 "reading after its own count from release, as in the SPEC's prediction for observer 0. The "
                 "alignment, record horizon, endpoint comparisons and the ensemble of prepared copies are "
                 "supplied. The step from these records to a colour representation in an effective field "
                 "description is not made here.", ONE, FOLLOW_UP),
    ramsey=("Supplied coherent comparison of the released copy with an untreated copy, with matched counts "
            "and every mark of the choice erased, as in the SPEC's own instrument test. It joins the homes "
            "of the pair. No registered record holds this comparison. It would be a level 2a reading only if "
            "observers' own records held it; that link is open.", SEVERAL, FOLLOW_UP),
    swap=("Supplied ancilla or six-level register controlling the booked exchange words of two or three "
          "homes.", SEVERAL, FOLLOW_UP),
    replay=("Calculated on fresh copies built from the archived homes, ranks and offsets, and compared with "
            "the canonical tree. No observer record is read.", CODE, FOLLOW_UP),
    transmission=("Supplied twelve-ray alphabet, access to the held reference, vacancy completion and "
                  "detector. A prepares, B reads. The archive records only the +e/3 arrival and its "
                  "inverse.", SEVERAL, FOLLOW_UP),
)


def label_levels(result):
    """Name the level, scope and status of every reading. All readings here are level 1."""

    def mark(block, link, scope=None):
        text, default_scope, status = LINKS[link]
        check(not {"level", "scope", "status", "observer_link"} & set(block), "label clash")
        block["level"] = SUBSTRATE
        block["scope"] = scope or default_scope
        block["status"] = status
        block["observer_link"] = text

    result["levels"] = LEVELS
    mark(result["declared_state"], "declared")
    mark(result["georgi_glashow"], "declared")
    for row in result["triality"]:
        mark(row, "charge", ONE if row["homes"] == 1 else SEVERAL)
    mark(result["representation"], "declared")
    for window in result["leads"]:
        mark(window, "charge")
    mark(result["archived_weights"], "weights")
    for family in result["release_families"] + result["release_field_sensitivity"]:
        mark(family, "released_weights")
        for key, link in (
            ("symmetry_breaking_control", "released_weights"),
            ("ramsey_decomposition", "ramsey"),
            ("weak_contrast_bound_vs_archived", "weak_reader"),
            ("weak_contrast_symmetric_vs_archived", "weak_reader"),
            ("heralded_bound_weight", "weak_reader"),
        ):
            if family.get(key):
                mark(family[key], link)
    for row in result["weak_reader_scope"]:
        mark(row, "weak_reader")
    for row in result["witness_replay"]:
        mark(row, "replay")
    mark(result["ramsey_B_C"], "ramsey")
    mark(result["exchange_price_per_count"], "declared")
    mark(result["swap_readers"], "swap")
    mark(result["transmission"], "transmission")
    for witness in result["transmission"]["witnesses"]:
        mark(witness, "transmission")
    for blank in result["transmission"]["native_blanks"]:
        mark(blank, "transmission")
    links = dict(A1="charge", A2="weights", B1="released_weights", B2="weak_reader", C1="ramsey",
                 D1="transmission", D2="transmission", D3="transmission")
    for key, criterion in result["criteria"].items():
        mark(criterion, links[key])
    return result


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("rer", type=Path)
    ap.add_argument("run", type=Path)
    ap.add_argument("output", type=Path)
    args = ap.parse_args(argv)
    rer, run = args.rer.resolve(), args.run
    sys.path.insert(0, str(rer))
    from model.candidate_laws.reciprocal_seam_v4.dynamics import RATE, Sector
    from model.candidate_laws.reciprocal_seam.electric import CHARGE_THIRDS
    from model.candidate_laws.reciprocal_seam.particles.standard_model.gauge_mass_constraints import (
        port_service,
    )

    check(digest(run / "manifest.json") == MANIFEST, "manifest")
    summary = json.loads((run / "material/electric-summary.json").read_bytes())
    check(summary["stock_read"] == STOCK_READ and summary["seed"] == SEED and summary["shot"] == 0, "stock read")
    check(tuple(CHARGE_THIRDS[:6]) == (0, 1, 1, 1, 0, -3) and abs(RATE - pi / 4) < 1e-15, "law constants")
    commit = subprocess.run(
        ["git", "-C", str(rer), "rev-parse", "HEAD"], capture_output=True, text=True, check=True
    ).stdout.strip()

    windows, marks, regions = leads(run)
    T, gg = colour_algebra(port_service, CHARGE_THIRDS)
    cm = gg["charge_minus_port_mean"]
    check(
        cm["colour_block_norm"] < TOL
        and cm["off_diagonal_norm"] < TOL
        and cm["residual_outside_port_weak_span"] < TOL
        and np.allclose(cm["weak_eigenvalues"], [-0.5, 0.5], atol=TOL),
        "q/3 = Y + T3 on the port service",
    )
    rep = representation(T)
    families, store, sensitivity = releases(Sector, port_service, windows)
    scope = weak_reader_scope(Sector)
    replay = witness_replay(Sector, regions, store)
    swaps = swap_readers(Sector)
    trans = transmission(Sector, marks)

    def series(name, state, key, sub=None):
        rows = store[name][state]
        return [rounded(r[key] if sub is None else r[key][sub]) for r in rows]

    pair = store["up B-C"]
    result = dict(
        experiment="colour_symmetry",
        law="reciprocal_seam_v4",
        cut="level202-r13952",
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=SEED,
        shot=0,
        manifest_sha256=MANIFEST,
        rer_commit=commit,
        inputs_sha256=inputs(rer, run),
        declared_state=dict(
            stock_read=summary["stock_read"],
            statement="Each held +e/3 single is maximally entangled with its own held reference on the "
            "three colour levels and uncorrelated with every other home (parent SPEC step 1; "
            "row 04 material_flight: every primary service restores each stock-reference pair). "
            "The archive records charge only.",
            premise="declared preparation; no colour is recorded in the archive",
        ),
        georgi_glashow=dict(
            **gg,
            statement="The declared code has the charges of the SU(5) 5-bar: d^c x3 (+1/3), nu (0), e- (-1). "
            "Structural identification of the declared code, not a result.",
        ),
        triality=triality(),
        representation=rep,
        leads=windows,
        archived_weights=dict(
            pair=dict(antisymmetric=1 / 3, symmetric=2 / 3, swap=1 / 3),
            triple=dict(sign=1 / 27, symmetric=10 / 27, mixed=16 / 27, swap_each_pair=1 / 3),
            one_single="weight 1 in the single's own representation under every account",
        ),
        release_families=families,
        release_field_sensitivity=sensitivity,
        weak_reader_scope=scope,
        witness_replay=replay,
        ramsey_B_C=dict(
            description="tr(rho U_n) of the released B-C copy against an untreated copy",
            archived=series("up B-C", "archived", "ramsey"),
            antisymmetric=series("up B-C", "antisymmetric", "ramsey"),
            symmetric=series("up B-C", "symmetric", "ramsey"),
            phase_per_count_antisymmetric=float(
                np.angle(complex(*pair["antisymmetric"][1]["ramsey"]) / complex(*pair["symmetric"][1]["ramsey"]))
            ),
        ),
        exchange_price_per_count=dict(
            archived=float(RATE * (1 - 1 / 3)),
            antisymmetric=float(2 * RATE),
            symmetric=0.0,
            sharp_distinct=float(RATE),
            work_units_archived=float(6 * RATE * (1 - 1 / 3)),
        ),
        swap_readers=swaps,
        transmission=trans,
    )
    result["criteria"] = criteria(families, sensitivity, swaps, trans, result["ramsey_B_C"], scope)
    label_levels(result)
    args.output.write_text(json.dumps(result, indent=1, allow_nan=False) + "\n")
    return result


if __name__ == "__main__":
    main()
