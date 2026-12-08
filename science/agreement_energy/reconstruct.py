#!/usr/bin/env python3
"""Independent exact reconstruction of science/agreement_energy/results.json with SymPy.

    python3 science/agreement_energy/reconstruct.py            writes reconstruction.json
    python3 science/agreement_energy/reconstruct.py --check    recomputes and compares with the saved file

This file shares no code with the runtime. It rebuilds the code operators from their definitions in
docs/LSS/work-bay.js and docs/LSS/work-bay-runtime.js, which were read and are not imported:

    P = diag(1, 0), the flux projector            E = (1/2) [[1, -1], [-1, 1]], the phase projector
    S = X = I - 2E, the booked exchange           phase(q, theta) = I + (exp(-i theta) - 1) q
    read:  outcome 0 keeps q rho q, outcome 1 keeps (I - q) rho (I - q), `refused` keeps nothing
    refused read:  `refused` keeps rho, the outcomes 0 and 1 keep nothing

Symbols. chi is a real symbol. The three booked exposures are real symbols s1, s2, s3. Each of the
six phase angles a_k of the tapes enters through the unit complex number z_k = exp(-i a_k). z_k is
a symbol and its conjugate is 1/z_k, so every statement holds for all real angles.

A terminal branch of a tape is one composed operator K on the pair code and one operator W on the
word register. Its density is (K x W) rho (K x W)*.
"""
from __future__ import annotations

import argparse
import functools
import itertools
import json
import math
import sys
from fractions import Fraction
from hashlib import sha256
from pathlib import Path

import mpmath as mp
import sympy as sp

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TOLERANCE = 1e-12
mp.mp.dps = 40

# ---------------------------------------------------------------------------------------------
# The protocol, stated a second time. It must equal the protocol of the stored record.
# ---------------------------------------------------------------------------------------------
WORDS = ["00", "01", "10", "11"]
AGREE = [1, 0, 0, 1]
CHI = [-1, 0, 1]
T1, T2, T3 = 0.37, 1.1, math.pi
ANGLES = [0.7310585786300049, 1.2020569031595942, 2.2360679774997896, 0.5772156649015329,
          1.6180339887498949, 2.718281828459045]
ENSEMBLES = {
    "p0": ["1/4", "1/4", "1/4", "1/4"], "p1": ["3/8", "1/8", "1/8", "3/8"],
    "w00": ["1", "0", "0", "0"], "w01": ["0", "1", "0", "0"],
    "w10": ["0", "0", "1", "0"], "w11": ["0", "0", "0", "1"],
}
QUBIT = {"strict": 1, "flux0": 1, "bell": 2}
# The matched control: the flux preparation in the words of equal signs, the strict one in the others.
MATCHED = ["flux0" if c else "strict" for c in AGREE]


def X(t):
    return {"op": "exposure", "t": t}


def R(setting, **extra):
    return {"op": "read", "setting": setting, **extra}


def PH(setting, theta):
    return {"op": "phase", "setting": setting, "theta": theta}


SW = {"op": "swap"}
MIX = {"op": "mix"}


def first(cases):
    return {"read": 0, "cases": cases}


TAPES = {
    "tree": [X(T1), R("flux"), X(T2), R(first({"0": "flux", "1": "phase", "refused": "flux"})), X(T3), R("flux")],
    "phases": [X(T1), R("flux"), X(T2), PH("phase", ANGLES[0]), X(T3), PH("flux", ANGLES[1]), R("phase"),
               X(T1), PH("flux", ANGLES[2]), PH("phase", ANGLES[3]), X(T2), R("flux")],
    "swap": [X(T1), R("flux"), X(T2), SW, PH("phase", ANGLES[4]), X(T3), R("flux")],
    "refusal": [X(T1), R("flux"), X(T2), R("phase", admitted=False, reason="reader withheld"), X(T3), R("phase")],
    "adaptive_exposure": [R("flux"), X(first({"0": T1, "1": T2, "refused": T3})), PH("phase", ANGLES[5]), R("phase")],
}
# The three arms of the mixing control: where the declared mixing stands around the exposure 1.1.
MIXING_ARMS = {"none": (False, False), "before": (True, False), "both": (True, True)}

# ---------------------------------------------------------------------------------------------
# Exact operators
# ---------------------------------------------------------------------------------------------
chi = sp.Symbol("chi", real=True)
S_SYM = sp.symbols("s1 s2 s3", real=True)       # the booked exposures 0.37, 1.1 and pi
Z_SYM = sp.symbols("z1:7")                       # z_k = exp(-i a_k) for the six phase angles
EXPOSURE = dict(zip((T1, T2, T3), S_SYM))
UNIT = dict(zip(ANGLES, Z_SYM))
CONJUGATE = {sp.conjugate(z): 1 / z for z in Z_SYM}
FAMILY = {chi, *S_SYM}                           # what a recorded word must not show

I2 = sp.eye(2)
P = sp.diag(1, 0)
E = sp.Matrix([[1, -1], [-1, 1]]) / 2
S = sp.Matrix([[0, 1], [1, 0]])
PROJECTOR = {"flux": P, "phase": E}
ROOT_HALF = 1 / sp.sqrt(2)
MIXING = sp.Matrix([[ROOT_HALF, ROOT_HALF, 0, 0], [ROOT_HALF, -ROOT_HALF, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]])
TAU = {
    "strict": E,
    "flux0": P,
    # (|0,0> + |1,1>)/sqrt(2) on pair x reference qubit, index = 2 * pair + qubit.
    "bell": sp.Matrix(4, 4, lambda i, j: sp.Rational(1, 2) if i in (0, 3) and j in (0, 3) else 0),
}
READERS = {
    "signs": [sp.Matrix(4, 1, lambda i, _: 1 if i == k else 0) for k in range(4)],
    "interferometric": [sp.Matrix([1, 1, 0, 0]) * ROOT_HALF, sp.Matrix([1, -1, 0, 0]) * ROOT_HALF],
    "quadrature": [sp.Matrix([1, sp.I, 0, 0]) * ROOT_HALF, sp.Matrix([1, -sp.I, 0, 0]) * ROOT_HALF],
}
OUTSIDE = sp.diag(0, 0, 1, 1)


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def unit_of(angle):
    """exp(-i angle) for a stored decimal angle, in forty digits."""
    return sp.N(sp.exp(-sp.I * sp.Float(mp.mpf(angle), 40)), 40)


NUMBERS = {**{symbol: sp.Float(mp.mpf(t), 40) for t, symbol in EXPOSURE.items()},
           **{z: unit_of(angle) for angle, z in UNIT.items()}}


def turn(setting, unit):
    """I + (unit - 1) q, the phase operator of the runtime with unit = exp(-i theta)."""
    return I2 + (unit - 1) * PROJECTOR[setting]


def phase(setting, theta):
    return turn(setting, sp.exp(-sp.I * theta))


def dagger(matrix):
    """The adjoint. The conjugate of a unit z_k is 1/z_k."""
    return matrix.H.subs(CONJUGATE)


def sector_phases(t):
    """U_chi(t) = exp(-i chi t C) on the word register."""
    return sp.diag(*[sp.exp(-sp.I * chi * t * c) for c in AGREE])


def coherent_word(i, j):
    """The density of (|i> + |j>)/sqrt(2) on the word register."""
    return sp.Matrix(4, 4, lambda a, b: sp.Rational(1, 2) if a in (i, j) and b in (i, j) else 0)


def expand(matrix):
    return matrix.applyfunc(sp.expand)


def is_zero(expression):
    expanded = sp.expand(expression)
    return expanded == 0 or sp.simplify(expanded) == 0


def zero_matrix(matrix):
    return all(is_zero(value) for value in matrix)


def resolve(spec, outcomes):
    if not isinstance(spec, dict):
        return spec
    return spec["cases"][str(outcomes[spec["read"]])]


def branches_of(operations, coupling=None, at=None):
    """Every terminal branch of a tape, the refusals and the branches without weight included.

    K is the composed operator on the pair code and W the operator on the word register.
    `prefixes` holds K after each read and `steps` holds K at each word-register operation.
    `coupling` belongs to the sensitivity control: at an exposure the pair code is also turned,
    on the phase setting and then on the flux setting, by the angle chi t coupling.
    `at` is one value of chi. With it every angle is its stored number and K is a matrix of numbers.
    """
    def angle_unit(value):
        return UNIT[value] if at is None else unit_of(value)

    def exposure_unit(t):
        if at is None:
            return sp.exp(-sp.I * chi * EXPOSURE[t] * coupling)
        return sp.Integer(1) if at * coupling == 0 else unit_of(at * coupling * t)

    branches = [{"outcomes": [], "settings": [], "reasons": [], "K": I2, "W": sp.eye(4), "prefixes": [], "steps": [],
                 "exposures": []}]
    for op in operations:
        grown = []
        for b in branches:
            if op["op"] == "exposure":
                t = resolve(op["t"], b["outcomes"])
                nxt = {**b, "W": sector_phases(EXPOSURE[t]) * b["W"], "steps": b["steps"] + [b["K"]],
                       "exposures": b["exposures"] + [t]}
                if coupling is not None:
                    unit = exposure_unit(t)
                    nxt["K"] = expand(turn("flux", unit) * turn("phase", unit) * b["K"])
                grown.append(nxt)
            elif op["op"] == "mix":
                grown.append({**b, "W": MIXING * b["W"], "steps": b["steps"] + [b["K"]]})
            elif op["op"] == "phase":
                grown.append({**b, "K": expand(turn(op["setting"], angle_unit(op["theta"])) * b["K"])})
            elif op["op"] == "swap":
                grown.append({**b, "K": S * b["K"]})
            elif op["op"] == "read":
                setting = resolve(op["setting"], b["outcomes"])
                q = PROJECTOR[setting]
                admitted = op.get("admitted", True)
                for outcome, effect in ((0, q), (1, I2 - q), ("refused", None)):
                    if admitted:
                        K = sp.zeros(2) if effect is None else expand(effect * b["K"])
                    else:
                        K = b["K"] if effect is None else sp.zeros(2)
                    grown.append({**b, "outcomes": b["outcomes"] + [outcome], "settings": b["settings"] + [setting],
                                  "reasons": b["reasons"] + [op.get("reason") if outcome == "refused" and not admitted else None],
                                  "K": K, "prefixes": b["prefixes"] + [K]})
            else:
                raise AssertionError("Unknown tape command")
        branches = grown
    return branches


def after(K, tau, qubit):
    """(K x 1) tau (K x 1)* on pair code and reference qubit."""
    Kq = sp.kronecker_product(K, sp.eye(qubit))
    return expand(Kq * tau * dagger(Kq))


def numeric(expression, chi_value=None):
    """Evaluate an exact expression at the stored exposures and angles to forty digits."""
    values = dict(NUMBERS)
    if chi_value is not None:
        values[chi] = sp.Integer(chi_value)
    return complex(sp.N(sp.sympify(expression).subs(values), 30))


def numeric_matrix(matrix, chi_value=None):
    return [[numeric(matrix[i, j], chi_value) for j in range(matrix.cols)] for i in range(matrix.rows)]


class Tally:
    """Counts numerical comparisons with the stored record and keeps the largest discrepancy."""

    def __init__(self):
        self.count = 0
        self.maximum = 0.0

    def compare(self, stored, exact, what):
        error = abs(stored - exact)
        self.count += 1
        self.maximum = max(self.maximum, error)
        require(error < TOLERANCE, f"{what}: stored {stored!r} against reconstructed {exact!r}")

    def block(self, stored, exact, scale, what):
        """A stored interleaved block against scale * (exact complex matrix)."""
        side = len(exact)
        require(len(stored) == 2 * side * side, what + ": wrong block shape")
        for i in range(side):
            for j in range(side):
                value = scale * exact[i][j]
                self.compare(stored[2 * (i * side + j)], value.real, what)
                self.compare(stored[2 * (i * side + j) + 1], value.imag, what)

    def report(self):
        return {"comparisons": self.count, "maximumDiscrepancy": self.maximum}


# ---------------------------------------------------------------------------------------------
# 1. Custody
# ---------------------------------------------------------------------------------------------
def custody(result):
    for relative, expected in result["inputs"].items():
        data = (ROOT / relative).read_bytes()
        require(len(data) == expected["bytes"] and sha256(data).hexdigest() == expected["sha256"], "Changed input: " + relative)
    protocol = result["protocol"]
    require(protocol["words"] == WORDS and protocol["agreementProjector"] == AGREE and protocol["chi"] == CHI,
            "The stored protocol has other words or chi values")
    require(protocol["exposures"] == [T1, T2, T3], "The stored protocol has other exposures")
    require({name: e["weights"] for name, e in protocol["ensembles"].items()} == ENSEMBLES, "Other ensembles")
    require({name: p["referenceQubit"] for name, p in protocol["preparations"].items()} == QUBIT, "Other preparations")
    require({name: t["operations"] for name, t in protocol["tapes"].items()} == TAPES, "The stored tapes differ from the tapes here")
    runtime = result["runtime"]
    flat = lambda matrix: [float(x) for i in range(2) for j in range(2) for x in (sp.re(matrix[i, j]), sp.im(matrix[i, j]))]
    require(runtime["projectors"]["flux"] == flat(P) and runtime["projectors"]["phase"] == flat(E)
            and runtime["exchange"] == flat(S), "The stored code operators differ from P, E and X")
    return len(result["inputs"])


# ---------------------------------------------------------------------------------------------
# 2. Symbolic statements
# ---------------------------------------------------------------------------------------------
def identities():
    z, w = sp.symbols("z w", nonzero=True)
    a, b = sp.symbols("alpha beta", real=True)
    found = {
        "P and E are projectors": zero_matrix(P * P - P) and zero_matrix(E * E - E),
        "the exchange is X = I - 2E": zero_matrix(S - (I2 - 2 * E)) and zero_matrix(S * S - I2),
        "phases about one projector compose": all(zero_matrix(turn(s, z) * turn(s, w) - turn(s, z * w)) for s in PROJECTOR),
        "a phase is unitary": all(zero_matrix(expand(phase(s, a) * phase(s, a).H) - I2) for s in PROJECTOR),
        "a phase with a unit z and conjugate 1/z is unitary": all(
            zero_matrix(expand(turn(s, u) * dagger(turn(s, u))) - I2) for s in PROJECTOR for u in Z_SYM),
        "a phase is exp(-i theta q)": all(zero_matrix(sp.simplify(sp.exp(-sp.I * a * q) - phase(s, a))) for s, q in PROJECTOR.items()),
        "a read is complete": all(zero_matrix(q * q + (I2 - q) * (I2 - q) - I2) for q in (P, E)),
        "an exposure is unitary and diagonal": zero_matrix(sector_phases(a) * sector_phases(a).H - sp.eye(4)) and sector_phases(a).is_diagonal(),
        "exposures add": zero_matrix(sp.simplify(sector_phases(a) * sector_phases(b) - sector_phases(a + b))),
        "the mixing is its own inverse and leaves the sectors": zero_matrix(MIXING * MIXING - sp.eye(4)) and not MIXING.is_diagonal(),
    }
    require(all(found.values()), "An exact identity failed: " + str(found))
    return found


def induction_step():
    """One step of the induction, with arbitrary operators that act inside each word sector.

    rho = sum over w of |w><w| x rho_w and K = sum over w of |w><w| x K_w with arbitrary 2 x 2 blocks.
    U K rho K* U* = K rho K* and the result is block diagonal: the exposure leaves no trace.
    A block between 00 and 01 keeps the factor exp(-i chi t). A block between 00 and 11 keeps none.
    """
    t = sp.Symbol("t", real=True)
    blocks = [sp.Matrix(2, 2, sp.symbols(f"r{w}_0:4")) for w in range(4)]
    kraus = [sp.Matrix(2, 2, sp.symbols(f"k{w}_0:4")) for w in range(4)]
    rho, K = sp.diag(*blocks), sp.diag(*kraus)                      # order: word, then pair
    U = sp.kronecker_product(sector_phases(t), I2)
    sandwich = expand(K * rho * K.H)
    recorded = zero_matrix(expand(U * sandwich * U.H) - sandwich) and zero_matrix(expand(U * K - K * U))
    block_diagonal = all(sandwich[i, j] == 0 for i in range(8) for j in range(8) if i // 2 != j // 2)
    different, equal = sp.zeros(8), sp.zeros(8)
    different[0:2, 2:4] = sp.Matrix(2, 2, sp.symbols("c0:4"))        # between 00 and 01
    equal[0:2, 6:8] = sp.Matrix(2, 2, sp.symbols("d0:4"))            # between 00 and 11
    moved = expand(U * different * U.H)
    factor = zero_matrix(moved[0:2, 2:4] - sp.exp(-sp.I * chi * t) * different[0:2, 2:4])
    unmoved = zero_matrix(expand(U * equal * U.H) - equal)
    require(recorded and block_diagonal and factor and unmoved, "The induction step failed")
    return {"sectorPreservingOperatorCommutesWithExposure": recorded, "blockDiagonalFormIsKept": block_diagonal,
            "blockBetween00And01KeepsTheFactor": factor, "blockBetween00And11KeepsNoFactor": unmoved,
            "scope": "arbitrary 2 x 2 blocks rho_w and K_w in each of the four word sectors, symbolic chi and exposure"}


def sector_multipliers(all_branches):
    """For every branch of every tape: the multiplier of the block between the words w and v.

    It is W[w] conj(W[v]). For two words of equal agreement, and so inside the sector of one word,
    it is exactly 1 for symbolic chi and symbolic exposures. The block is then K rho_wv K*, and K
    holds neither chi nor an exposure. For two words of different agreement it is exp(-+ i chi T)
    with T the booked exposure of the branch.
    """
    inside = equal = different = branch_count = 0
    for tape, branches in all_branches.items():
        for b in branches:
            branch_count += 1
            W = b["W"]
            require(W.is_diagonal(), "An exposure tape has a diagonal word operator")
            require(not (b["K"].free_symbols & FAMILY), "A code operator depends on chi or an exposure")
            require(all(not (K.free_symbols & FAMILY) for K in b["prefixes"] + b["steps"]), "A prefix depends on chi")
            total = sum(EXPOSURE[t] for t in b["exposures"])
            for w, v in itertools.product(range(4), repeat=2):
                multiplier = sp.expand(W[w, w] * sp.conjugate(W[v, v]))
                if AGREE[w] == AGREE[v]:
                    require(multiplier == 1, f"{tape}: the multiplier for equal agreement is {multiplier}")
                    inside += w == v
                    equal += w != v
                else:
                    sign = AGREE[w] - AGREE[v]
                    require(is_zero(multiplier - sp.exp(-sp.I * chi * sign * total)), f"{tape}: wrong multiplier for different agreement")
                    require(chi in multiplier.free_symbols, "A multiplier for different agreement lost chi")
                    different += 1
    return {"tapes": len(all_branches), "branches": branch_count, "multipliersInsideASector": inside,
            "multipliersBetweenTwoWordsOfEqualAgreement": equal, "allOfThemEqualOne": True,
            "multipliersBetweenWordsOfDifferentAgreement": different, "allOfThemEqualExpOfMinusOrPlusIChiT": True,
            "codeOperatorsFreeOfChiAndExposures": True}


def embed(omega, tau, qubit):
    """The density in the row order of the runtime: pair, then word, then reference qubit."""
    R, d = 4 * qubit, 8 * qubit
    rho = sp.zeros(d, d)
    for a, w, x, b, v, y in itertools.product(range(2), range(4), range(qubit), range(2), range(4), range(qubit)):
        rho[a * R + w * qubit + x, b * R + v * qubit + y] = omega[w, v] * tau[a * qubit + x, b * qubit + y]
    return rho


def full_matrix(tape, preparation, terms, label, kind):
    """The tape on the complete density with explicit Kronecker products, branch by branch.

    The density is the sum of the products omega x tau over `terms`. One term is a product
    preparation. Four terms, one for each word, hold a pair preparation that depends on the word.
    Nothing is factored here: every operator is a matrix on pair x word x reference qubit. The
    result must equal the factored form (K x W) rho (K x W)* of branches_of.
    """
    qubit = terms[0][1].rows // 2
    lift = lambda K: sp.kronecker_product(K, sp.eye(4), sp.eye(qubit))
    word = lambda W: sp.kronecker_product(I2, W, sp.eye(qubit))
    total = lambda parts: functools.reduce(lambda a, b: a + b, parts)
    states = [{"outcomes": [], "rho": total([embed(omega, tau, qubit) for omega, tau in terms])}]
    for op in TAPES[tape]:
        grown = []
        for s in states:
            if op["op"] == "exposure":
                U = word(sector_phases(EXPOSURE[resolve(op["t"], s["outcomes"])]))
                grown.append({**s, "rho": expand(U * s["rho"] * dagger(U))})
            elif op["op"] == "phase":
                U = lift(turn(op["setting"], UNIT[op["theta"]]))
                grown.append({**s, "rho": expand(U * s["rho"] * dagger(U))})
            elif op["op"] == "swap":
                grown.append({**s, "rho": lift(S) * s["rho"] * lift(S)})
            else:
                q = lift(PROJECTOR[resolve(op["setting"], s["outcomes"])])
                admitted = op.get("admitted", True)
                kept = [q * s["rho"] * q, (sp.eye(q.rows) - q) * s["rho"] * (sp.eye(q.rows) - q), sp.zeros(q.rows)]
                if not admitted:
                    kept = [sp.zeros(q.rows), sp.zeros(q.rows), s["rho"]]
                for outcome, rho in zip((0, 1, "refused"), kept):
                    grown.append({"outcomes": s["outcomes"] + [outcome], "rho": expand(rho)})
        states = grown
    factored = branches_of(TAPES[tape])
    require(len(states) == len(factored), "Branch counts differ")
    entries, free = 0, True
    for s, b in zip(states, factored):
        require(s["outcomes"] == b["outcomes"], "Branch order differs")
        expected = total([embed(expand(b["W"] * omega * dagger(b["W"])), after(b["K"], tau, qubit), qubit) for omega, tau in terms])
        require(zero_matrix(s["rho"] - expected), f"{tape}/{preparation}/{label}: the factored form differs")
        entries += s["rho"].rows ** 2
        free = free and not (s["rho"].free_symbols & FAMILY)
    return {"tape": tape, "preparation": preparation, "word": label, "kind": kind, "dimension": states[0]["rho"].rows,
            "branches": len(states), "entriesCompared": entries, "equalsFactoredForm": True,
            "freeOfChiAndExposures": free}


def complete_matrices(result):
    """Every tape on the complete density, for recorded and for coherent words."""
    # Symbolic weights of the four words. The six ensembles of the panels are special cases, because
    # every entry of a branch density is linear in the weights.
    weights = sp.symbols("p00 p01 p10 p11", positive=True)
    generic = sp.diag(*weights)
    sharp = lambda w: sp.diag(*[weights[v] if v == w else 0 for v in range(4)])
    rows = [full_matrix(tape, preparation, [(generic, TAU[preparation])], "recorded word with symbolic weights", "recorded")
            for preparation in QUBIT for tape in TAPES]
    rows += [full_matrix(tape, preparation, [(coherent_word(0, 1), TAU[preparation])], "(|00> + |01>)/sqrt(2)", "coherent, different agreement")
             for preparation in ("strict", "bell") for tape in TAPES]
    rows += [full_matrix(tape, "strict", [(coherent_word(i, j), TAU["strict"])], f"(|{WORDS[i]}> + |{WORDS[j]}>)/sqrt(2)", "coherent, equal agreement")
             for i, j in ((0, 3), (1, 2)) for tape in TAPES]
    # The pair preparation of the matched control depends on the word and keeps the density block diagonal.
    rows += [full_matrix(tape, "matched", [(sharp(w), TAU[MATCHED[w]]) for w in range(4)], "recorded word with symbolic weights",
                         "recorded, pair preparation matched to the signs") for tape in TAPES]
    require(all(row["freeOfChiAndExposures"] == (row["kind"] != "coherent, different agreement") for row in rows),
            "A complete density shows chi where it must not, or hides it where it must show")
    recorded = [row for row in rows if row["kind"] == "recorded"]
    require(len(recorded) == len(TAPES) * len(QUBIT)
            and {(p["tape"], p["preparation"]) for p in result["panels"]} == {(row["tape"], row["preparation"]) for row in recorded},
            "A panel class has no complete symbolic density")
    count = lambda kind, key: sum(row[key] for row in rows if row["kind"] == kind)
    names = {"recorded": "recorded", "coherent, different agreement": "coherentDifferentAgreement",
             "coherent, equal agreement": "coherentEqualAgreement",
             "recorded, pair preparation matched to the signs": "recordedMatchedPreparation"}
    coverage = {name: {"classes": sum(row["kind"] == kind for row in rows), "branchDensities": count(kind, "branches"),
                       "complexEntries": count(kind, "entriesCompared"),
                       "freeOfChiAndExposures": kind != "coherent, different agreement"}
                for kind, name in names.items()}
    return rows, coverage


# ---------------------------------------------------------------------------------------------
# 3. Every stored branch of every panel
# ---------------------------------------------------------------------------------------------
def exact_tape(tape, preparation, cache):
    """Numbers of every branch of one tape on one pair preparation. They hold no chi.

    A weight is None when it vanishes identically in the phase angles. The expanded trace is a
    Laurent polynomial in the units z_k, so it vanishes for all angles exactly when its expansion
    is the number zero.
    """
    key = (tape, preparation)
    if key not in cache:
        qubit, tau = QUBIT[preparation], TAU[preparation]

        def weight(K):
            value = sp.expand(sp.trace(after(K, tau, qubit)))
            require(not (value.free_symbols & FAMILY), "A weight depends on chi or an exposure")
            return None if value == 0 else numeric(value).real

        rows = []
        for b in cache["branches"][tape]:
            rows.append({
                "outcomes": b["outcomes"], "settings": b["settings"], "reasons": b["reasons"],
                "density": numeric_matrix(after(b["K"], tau, qubit)),
                "probability": weight(b["K"]) or 0.0,
                "prefixes": [weight(K) for K in b["prefixes"]],
                "steps": [weight(K) for K in b["steps"]],
                "exposure": math.fsum(b["exposures"]),
            })
        cache[key] = rows
    return cache[key]


def panels(result, cache):
    tallies = {name: Tally() for name in ("probability", "uninterrupted", "words", "density", "journal", "carried")}
    branch_count = without_weight = refusals = 0
    for panel in result["panels"]:
        weights = [float(Fraction(text)) for text in ENSEMBLES[panel["ensemble"]]]
        exact = exact_tape(panel["tape"], panel["preparation"], cache)
        require(len(panel["branches"]) == len(exact) == panel["terminalBranches"], panel["id"] + ": a branch is missing")
        require(set(panel["branches"][0]["density"]) == {WORDS[w] + ":" + WORDS[w] for w in range(4) if weights[w] > 0},
                panel["id"] + ": wrong stored blocks")
        total = 0.0
        for stored, row in zip(panel["branches"], exact, strict=True):
            where = panel["id"] + " " + str(row["outcomes"])
            require(stored["outcomes"] == row["outcomes"], where + ": wrong outcome word")
            tallies["probability"].compare(stored["probability"], row["probability"], where + " probability")
            tallies["uninterrupted"].compare(stored["uninterrupted"], row["probability"], where + " uninterrupted")
            require(abs(stored["exposure"] - row["exposure"]) < TOLERANCE, where + ": wrong booked exposure")
            total += stored["probability"]
            without_weight += row["probability"] == 0.0
            refusals += "refused" in row["outcomes"]
            for w in range(4):
                tallies["words"].compare(stored["words"][w], weights[w] * row["probability"], where + " word law")
                if weights[w] > 0:
                    tallies["density"].block(stored["density"][WORDS[w] + ":" + WORDS[w]], row["density"], weights[w], where + " density")
            require(len(stored["journal"]) == len(row["prefixes"]), where + ": journal length")
            before = 1.0
            for k, record in enumerate(stored["journal"]):
                require(record[0] == row["settings"][k] and record[1] == row["outcomes"][k] and record[4] == row["reasons"][k],
                        where + ": wrong read record")
                weight = row["prefixes"][k] or 0.0
                tallies["journal"].compare(record[2], weight, where + " record probability")
                # The runtime records no conditional probability for a read of a state without weight.
                require((record[3] is None) == (before is None), where + ": wrong conditional probability of a read without weight")
                if before is not None:
                    tallies["journal"].compare(record[3], weight / before, where + " conditional probability")
                before = row["prefixes"][k]
            require(len(stored["carried"]) == len(row["steps"]), where + ": carried weights")
            product = 1.0
            for carried, weight in zip(stored["carried"], row["steps"], strict=True):
                require((carried is None) == (weight is None), where + ": a weight was carried for a branch without weight")
                if carried is not None:
                    product *= carried
                    tallies["carried"].compare(product, weight, where + " carried weight")
            branch_count += 1
        require(abs(total - 1) < TOLERANCE and abs(panel["totalWeight"] - 1) < TOLERANCE, panel["id"] + ": incomplete panel")
    summary = result["summary"]
    require(branch_count == summary["terminalBranches"] and len(result["panels"]) == summary["panels"]
            and without_weight == summary["zeroWeightBranches"] and refusals == summary["refusalBranches"], "Wrong counts")
    return {"panels": len(result["panels"]), "branches": branch_count, "branchesWithoutWeight": without_weight,
            "refusalBranches": refusals, **{name: tally.report() for name, tally in tallies.items()}}


def comparisons(result):
    """The comparisons across chi, recomputed from the stored branches.

    The producer compares the complete density array of every branch and asserts that every entry
    outside the stored word blocks is exactly zero. Its density count is therefore checked against
    the size of the complete arrays, and the stored blocks are compared here number by number.
    """
    by_id = {p["id"]: p for p in result["panels"]}
    label = {-1: "-1", 0: "0", 1: "+1"}
    kinds = ("probability", "words", "density", "journal")
    largest = dict.fromkeys(kinds, 0.0)
    compared = dict.fromkeys(kinds, 0)
    producer = dict.fromkeys(kinds, 0)
    pairs = 0
    for family in result["comparisons"]["byFamily"]:
        for pair in family["pairs"]:
            a, b = (by_id[".".join([family["ensemble"], family["preparation"], family["tape"], "chi" + label[x]])] for x in pair["chi"])
            found = dict.fromkeys(kinds, 0.0)
            count = dict.fromkeys(kinds, 0)

            def note(kind, p, q):
                count[kind] += 1
                found[kind] = max(found[kind], abs(p - q))

            def both(p, q):
                require((p is None) == (q is None), "A weight exists for one value of chi alone")
                return p is not None

            for x, y in zip(a["branches"], b["branches"], strict=True):
                require(x["outcomes"] == y["outcomes"] and x["exposure"] == y["exposure"], "Branch order differs across chi")
                note("probability", x["probability"], y["probability"])
                for p, q in zip(x["words"], y["words"], strict=True):
                    note("words", p, q)
                require(list(x["density"]) == list(y["density"]), "The stored blocks differ across chi")
                for key in x["density"]:
                    for p, q in zip(x["density"][key], y["density"][key], strict=True):
                        note("density", p, q)
                for r, s in zip(x["journal"], y["journal"], strict=True):
                    require(r[:2] == s[:2] and r[4] == s[4], "A read record differs across chi")
                    note("journal", r[2], s[2])
                    if both(r[3], s[3]):
                        note("journal", r[3], s[3])
                for p, q in zip(x["carried"], y["carried"], strict=True):
                    if both(p, q):
                        note("journal", p, q)
            complete = len(a["branches"]) * 2 * (2 * a["referenceDimension"]) ** 2
            require(all(pair[kind]["count"] == count[kind] for kind in ("probability", "words", "journal"))
                    and pair["density"]["count"] == complete, "A comparison count of the producer differs")
            for kind in kinds:
                require(abs(found[kind] - pair[kind]["maximum"]) < TOLERANCE, "A stored comparison differs from the stored branches")
                largest[kind] = max(largest[kind], found[kind])
                compared[kind] += count[kind]
                producer[kind] += pair[kind]["count"]
            pairs += 1
    stored = result["comparisons"]
    for kind in kinds:
        require(producer[kind] == stored[kind]["count"], "A comparison count differs: " + kind)
        require(abs(largest[kind] - stored[kind]["maximum"]) < TOLERANCE, "A comparison maximum differs: " + kind)
        for grouping in ("byTape", "byPreparation", "byEnsemble"):
            require(sum(row[kind]["count"] for row in stored[grouping]) == producer[kind]
                    and max(row[kind]["maximum"] for row in stored[grouping]) == stored[kind]["maximum"],
                    "A grouped comparison differs: " + grouping)
    require(max(largest.values()) < TOLERANCE, "The stored record law depends on chi")
    summary = result["summary"]
    require(summary["crossChiComparisons"] == sum(producer.values())
            and summary["crossChiProbabilityComparisons"] == producer["probability"]
            and summary["crossChiDensityComparisons"] == producer["density"], "The summary counts differ")
    return {"families": len(stored["byFamily"]), "pairsOfPanels": pairs, "producerCounts": producer,
            "producerTotal": sum(producer.values()), "storedNumbersComparedHere": compared,
            "largestDifferenceAcrossChi": largest}


# ---------------------------------------------------------------------------------------------
# 4. Controls
# ---------------------------------------------------------------------------------------------
def reader_law(omega, name):
    law = [sp.simplify((v.H * omega * v)[0, 0]) for v in READERS[name]]
    if name != "signs":
        law.append(sp.simplify(sp.trace(OUTSIDE * omega)))
    return law


def coherent_control(result, cache):
    control = result["controls"]["coherent"]
    t = sp.Symbol("t", real=True)
    omega = coherent_word(0, 1)
    moved = sector_phases(t) * omega * sector_phases(t).H
    same = sector_phases(t) * coherent_word(0, 3) * sector_phases(t).H
    formulas = {
        "word density between 00 and 01 is exp(-i chi t)/2": is_zero(moved[0, 1] - sp.exp(-sp.I * chi * t) / 2),
        "its shift from chi = 0 has size |1 - exp(-i chi t)|/2": is_zero(
            sp.expand((moved[0, 1] - sp.Rational(1, 2)) * sp.conjugate(moved[0, 1] - sp.Rational(1, 2)))
            - sp.expand((1 - sp.exp(-sp.I * chi * t)) * (1 - sp.exp(sp.I * chi * t)) / 4)),
        "interferometric reader gives (1 +- cos(chi t))/2": all(
            is_zero(value.rewrite(sp.cos) - target) for value, target in
            zip(reader_law(moved, "interferometric"), [(1 + sp.cos(chi * t)) / 2, (1 - sp.cos(chi * t)) / 2, 0])),
        "quadrature reader gives (1 +- sin(chi t))/2": all(
            is_zero(value.rewrite(sp.cos) - target) for value, target in
            zip(reader_law(moved, "quadrature"), [(1 + sp.sin(chi * t)) / 2, (1 - sp.sin(chi * t)) / 2, 0])),
        "word populations do not move": moved[0, 0] == sp.Rational(1, 2) and moved[1, 1] == sp.Rational(1, 2),
        "word density between 00 and 11 stays 1/2": zero_matrix(same - coherent_word(0, 3)),
    }
    require(all(formulas.values()), "A coherent-control formula failed: " + str(formulas))
    tally = Tally()
    law = lambda signal: [(1 + signal) / 2, (1 - signal) / 2, 0.0]
    shift = lambda angle: abs(1 - complex(math.cos(angle), -math.sin(angle))) / 2
    table = []
    for row in control["singleExposure"]:
        exact = exact_tape("tree", row["preparation"], cache)
        require(row["instrumentRecordLaw"]["maximum"] < TOLERANCE, "The instrument record law of the control depends on chi")
        for r in row["rows"]:
            angle = r["chi"] * row["exposure"]
            for stored, branch in zip(r["probabilities"], exact, strict=True):
                tally.compare(stored, branch["probability"], "coherent control probability")
            tally.compare(r["coherence"]["measured"][0], math.cos(angle) / 2, "coherence")
            tally.compare(r["coherence"]["measured"][1], -math.sin(angle) / 2, "coherence")
            tally.compare(r["shiftFromChiZero"]["measured"], shift(angle), "shift")
            for stored, value in zip(r["interferometric"]["measured"], law(math.cos(angle)), strict=True):
                tally.compare(stored, value, "interferometric reader")
            for stored, value in zip(r["quadrature"]["measured"], law(math.sin(angle)), strict=True):
                tally.compare(stored, value, "quadrature reader")
            require(r["offDiagonalBlockDeviation"] < TOLERANCE and r["diagonalBlockDifference"] < TOLERANCE, "Block identity")
            if row["preparation"] == "strict":
                table.append({"exposure": row["exposure"], "chi": r["chi"],
                              "coherence": [math.cos(angle) / 2, -math.sin(angle) / 2], "shiftFromChiZero": shift(angle),
                              "interferometric": law(math.cos(angle))[:2], "quadrature": law(math.sin(angle))[:2]})
    for row in control["tapes"]:
        exact = exact_tape(row["tape"], row["preparation"], cache)
        booked = sorted({branch["exposure"] for branch in exact})
        require(len(booked) == len(row["bookedExposures"])
                and all(abs(a - b) < TOLERANCE for a, b in zip(booked, row["bookedExposures"])), "Booked exposures differ")
        require(row["instrumentRecordLaw"]["maximum"] < TOLERANCE, "The instrument record law of the control depends on chi")
        for r in row["rows"]:
            expected = {"interferometric": [0.0, 0.0, 0.0], "quadrature": [0.0, 0.0, 0.0]}
            for branch in exact:
                angle = r["chi"] * branch["exposure"]
                for name, signal in (("interferometric", math.cos(angle)), ("quadrature", math.sin(angle))):
                    for k, value in enumerate(law(signal)):
                        expected[name][k] += branch["probability"] * value
            for name in expected:
                for stored, value in zip(r[name]["measured"], expected[name], strict=True):
                    tally.compare(stored, value, "reader on a tape")
            require(r["branchCoherenceDeviation"] < TOLERANCE, "A booked exposure left no phase")
    for row in control["equalAgreement"]:
        require(AGREE[WORDS.index(row["words"][0])] == AGREE[WORDS.index(row["words"][1])], "The two words differ in agreement")
        require(row["completeDensity"]["maximum"] < TOLERANCE
                and row["completeDensity"]["count"] == 3 * row["terminalBranches"] * 2 * 8 ** 2
                and row["terminalBranches"] == len(cache["branches"][row["tape"]]),
                "A superposition of two words of equal agreement depends on chi")
        for r in row["coherence"]:
            tally.compare(r["measured"][0], 0.5, "coherence between two words of equal agreement")
            tally.compare(r["measured"][1], 0.0, "coherence between two words of equal agreement")
    return {"formulas": formulas, **tally.report(), "equalAgreementRows": len(control["equalAgreement"]),
            "strictPreparation": table}


@functools.lru_cache(maxsize=None)
def mixing_law(ensemble, arm, reader):
    """The law of a declared word reader after the tape of the mixing control, with symbols."""
    weights = [sp.Rational(text) for text in ENSEMBLES[ensemble]]
    before, behind = MIXING_ARMS[arm]
    W = (MIXING if behind else sp.eye(4)) * sector_phases(S_SYM[1]) * (MIXING if before else sp.eye(4)) * sector_phases(S_SYM[0])
    omega = (W * sp.diag(*weights) * W.H).applyfunc(sp.simplify)
    law = [sp.Integer(1)] if reader == "none" else reader_law(omega, reader)
    return tuple(sp.simplify(value.rewrite(sp.cos)) for value in law)


def mixing_control(result):
    """The declared mixing around the exposure 1.1 and the declared word readers."""
    control = result["controls"]["mixing"]
    tally = Tally()
    statements = []
    for row in control["rows"]:
        law = mixing_law(row["ensemble"], row["mixing"], row["wordReader"])
        depends = any(chi in value.free_symbols for value in law)
        require(not any(S_SYM[0] in value.free_symbols for value in law), "The exposure before the mixing left a trace")
        require(depends == row["dependsOnChi"], "The mixing control depends on chi in another arm")
        values = {}
        for entry in row["wordReaderLaw"]:
            values[entry["chi"]] = [numeric(value, entry["chi"]).real for value in law]
            for stored, value in zip(entry["measured"], values[entry["chi"]], strict=True):
                tally.compare(stored, value, "word reader after the mixing")
        largest = max(abs(p - q) for x, y in itertools.combinations(CHI, 2) for p, q in zip(values[x], values[y]))
        tally.compare(row["maximumReaderLawDifferenceAcrossChi"], largest, "reader law difference")
        require(row["instrumentOutcomesMaximumDifference"] < TOLERANCE, "The instrument outcomes depend on chi")
        if depends:
            statements.append({"ensemble": row["ensemble"], "mixing": row["mixing"], "wordReader": row["wordReader"],
                               "law": [str(value) for value in law], "largestDifferenceAcrossChi": largest})
    expected = {(e, arm, r) for e in ("w00", "p1")
                for arm, readers in (("before", ("interferometric", "quadrature")), ("both", ("signs", "quadrature"))) for r in readers}
    require({(s["ensemble"], s["mixing"], s["wordReader"]) for s in statements} == expected, "Wrong set of arms that depend on chi")
    require(len(control["rows"]) == len(MIXING_ARMS) * 3 * 4, "Wrong number of arms")
    return {"arms": len(control["rows"]), "armsThatDependOnChi": statements, **tally.report(),
            "exposureBeforeTheMixingLeavesNoTrace": True}


@functools.lru_cache(maxsize=None)
def first_two_hits(coupling):
    """With symbols: the first two reads of the tree both hit with probability (1 + cos(chi c t2))/4."""
    prefix = branches_of(TAPES["tree"][:4], coupling=coupling)
    both = sum(sp.trace(after(b["K"], E, 1)) for b in prefix if b["outcomes"] == [0, 0])
    require(is_zero(both.rewrite(sp.cos) - (1 + sp.cos(chi * coupling * S_SYM[1])) / 4),
            "The closed form of the sensitivity control failed")
    return both


@functools.lru_cache(maxsize=None)
def sensitivity_law(tape, turned):
    """Outcome words and branch densities for chi c = turned, in forty-digit numbers. The sharp word keeps one block."""
    return [(b["outcomes"], numeric_matrix(after(b["K"], E, 1))) for b in branches_of(TAPES[tape], coupling=1, at=turned)]


def sensitivity_control(result):
    """The agreement-dependent turn of the pair code. It is no scalar in a sector."""
    control = result["controls"]["sensitivity"]
    tally = Tally()
    responding = 0
    for row in control["rows"]:
        coupling = AGREE[ENSEMBLES[row["ensemble"]].index("1")]
        require(coupling == row["agreement"], "Wrong agreement of a sharp word")
        laws = {x: sensitivity_law(row["tape"], x * coupling) for x in CHI}
        weight = lambda density: (density[0][0] + density[1][1]).real
        largest = {"probability": 0.0, "density": 0.0}
        for x, y in itertools.combinations(CHI, 2):
            for (_, p), (_, q) in zip(laws[x], laws[y], strict=True):
                largest["probability"] = max(largest["probability"], abs(weight(p) - weight(q)))
                for i, j in itertools.product(range(2), repeat=2):
                    largest["density"] = max(largest["density"], abs(p[i][j].real - q[i][j].real), abs(p[i][j].imag - q[i][j].imag))
        tally.compare(row["maximumProbabilityDifferenceAcrossChi"], largest["probability"], "sensitivity control")
        tally.compare(row["maximumDensityDifferenceAcrossChi"], largest["density"], "sensitivity control")
        require(row["responds"] == (coupling == 1) == (largest["probability"] > 1e-2), "The sensitivity control responds in another row")
        responding += row["responds"]
        if row["tape"] == "tree":
            for entry in row["firstTwoHits"]:
                both = sum(weight(density) for outcomes, density in laws[entry["chi"]] if outcomes[:2] == [0, 0])
                tally.compare(entry["measured"], both, "first two hits")
                tally.compare(entry["measured"], numeric(first_two_hits(coupling), entry["chi"]).real, "first two hits, closed form")
    return {"rows": len(control["rows"]), "rowsThatRespond": responding,
            "firstTwoHitsAre(1 + cos(chi c t2))/4": True, **tally.report()}


def matched_control(result, cache):
    """The pair preparation that depends on the word: flux for equal signs, strict for different signs.

    The density is the sum over the words w of p_w |w><w| x tau_w. A branch keeps the joint
    probability p_w Tr[K tau_w K*] with the word w, and K holds no chi.
    """
    control = result["controls"]["matched"]
    tally = Tally()
    require([(row["ensemble"], row["tape"]) for row in control["rows"]] == [(e, t) for e in ("p0", "p1") for t in TAPES],
            "Wrong rows of the matched control")
    distances = []
    for row in control["rows"]:
        weights = [float(Fraction(text)) for text in ENSEMBLES[row["ensemble"]]]
        exact = [exact_tape(row["tape"], MATCHED[w], cache) for w in range(4)]
        branches = len(exact[0])
        require(row["terminalBranches"] == branches and [entry["chi"] for entry in row["laws"]] == CHI, "The matched control lost a law")
        for entry in row["laws"]:
            require(len(entry["branches"]) == branches, "The matched control lost a branch")
            for k, stored in enumerate(entry["branches"]):
                require(stored["outcomes"] == exact[0][k]["outcomes"], "Wrong outcome word in the matched control")
                joint = [weights[w] * exact[w][k]["probability"] for w in range(4)]
                tally.compare(stored["probability"], math.fsum(joint), "matched control probability")
                for w in range(4):
                    tally.compare(stored["words"][w], joint[w], "matched control word law")
        largest = {"probability": 0.0, "words": 0.0}
        for x, y in itertools.combinations(range(len(CHI)), 2):
            for a, b in zip(row["laws"][x]["branches"], row["laws"][y]["branches"], strict=True):
                largest["probability"] = max(largest["probability"], abs(a["probability"] - b["probability"]))
                largest["words"] = max(largest["words"], *(abs(p - q) for p, q in zip(a["words"], b["words"], strict=True)))
        # The numbers that the producer compares across chi: for a read its absolute probability and,
        # after a state with weight, its conditional probability, and every carried weight.
        journal = 0
        for k in range(branches):
            present = lambda key, i: any(exact[w][k][key][i] is not None for w in range(4))
            before = True
            for i in range(len(exact[0][k]["prefixes"])):
                journal += 1 + before
                before = present("prefixes", i)
            journal += sum(present("steps", i) for i in range(len(exact[0][k]["steps"])))
        counts = {"probability": 3 * branches, "words": 12 * branches, "density": 3 * branches * 2 * 8 ** 2, "journal": 3 * journal}
        for kind, count in counts.items():
            require(row["acrossChi"][kind]["count"] == count and row["acrossChi"][kind]["maximum"] < TOLERANCE,
                    "The matched control depends on chi or counts other numbers: " + kind)
        for kind, value in largest.items():
            require(abs(value - row["acrossChi"][kind]["maximum"]) < TOLERANCE, "A stored comparison of the matched control differs from its laws")
        require(row["mixtureOfSharpWordPanels"]["count"] == 12 * branches and row["mixtureOfSharpWordPanels"]["maximum"] < TOLERANCE
                and row["largestRouteDifference"] < TOLERANCE and row["largestDifferenceFromTapeWithoutExposures"] < TOLERANCE,
                "The matched control differs from the sharp-word panels or between its routes")
        # Words of equal signs hold the flux preparation and words of different signs the strict one.
        equal, different = ([exact[w][k]["probability"] for k in range(branches)] for w in (0, 1))
        distance = math.fsum(abs(p - q) for p, q in zip(equal, different)) / 2
        tally.compare(row["outcomeLawDistance"]["measured"], distance, "distance of the matched control")
        require(row["outcomeLawDistance"]["expected"] == 0.5 and abs(distance - 0.5) < TOLERANCE, "The outcome law distance differs from 1/2")
        distances.append(distance)
    return {"rows": len(control["rows"]), "outcomeLawDistanceBetweenEqualAndDifferentSigns": min(distances), **tally.report()}


def energy_bookkeeping(result):
    control = result["controls"]["energy"]
    F = Fraction
    show = lambda value: str(value.numerator) if value.denominator == 1 else f"{value.numerator}/{value.denominator}"
    additive = lambda hA, hB: [F(hA[i >> 1]) + F(hB[i & 1]) for i in range(4)]
    tables = {
        "zero": [F(0)] * 4,
        "additive": additive(["1/3", "-2/5"], ["7/4", "1/6"]),
        "interacting": [F("2/7"), F("-1/3"), F("5/11"), F("3/2")],
        "additive_and_agreement": [value + F(5, 9) * AGREE[i] for i, value in enumerate(additive(["-5/2", "4/9"], ["1/8", "-3/7"]))],
    }
    require({name: [show(v) for v in table] for name, table in tables.items()} == control["tables"], "Other energy tables")
    p0, p1 = ([F(text) for text in ENSEMBLES[name]] for name in ("p0", "p1"))
    mean = lambda p, table: sum(a * b for a, b in zip(p, table))
    strokes = lambda table: (table[0] - table[1], table[3] - table[2])
    e1, e2, e0 = F(1, 50), F(1, 40), F(1, 100)
    require(control["allowances"] == {"e1": show(e1), "e2": show(e2), "e0": show(e0), "propagated": show((e1 + e2 + e0) / 8),
                                      "rule": "(e1 + e2 + e0)/8"}, "Other allowances")
    rows = iter(control["rows"])
    checked = 0
    for name, H0 in tables.items():
        D0 = sum(strokes(H0))
        for x in CHI:
            table = [value + x * AGREE[i] for i, value in enumerate(H0)]
            W1, W2 = strokes(table)
            contrast = mean(p1, table) - mean(p0, table)
            additional = contrast - (mean(p1, H0) - mean(p0, H0))
            require(additional == F(x, 4) and (W1 + W2 - D0) / 2 == x and (W1 + W2 - D0) / 8 == additional, "An identity failed")
            worst = max(abs((W1 + a * e1 + W2 + b * e2 - D0 - c * e0) / 8 - additional)
                        for a, b, c in itertools.product((-1, 1), repeat=3))
            expected = {"table": name, "chi": x, "energies": [show(v) for v in table], "meanIndependent": show(mean(p0, table)),
                        "meanAgreeing": show(mean(p1, table)), "ensembleContrast": show(contrast),
                        "additionalContrast": show(additional), "W1": show(W1), "W2": show(W2), "D0": show(D0),
                        "chiFromStrokes": show((W1 + W2 - D0) / 2), "additionalContrastFromStrokes": show((W1 + W2 - D0) / 8),
                        "worstCaseAllowance": show(worst)}
            require(next(rows) == expected, f"Stored energy row differs: {name}, chi = {x}")
            checked += 1
    require(next(rows, None) is None, "Extra energy rows")
    cancelled = 0
    for row in control["cancellation"]:
        part = additive(row["hA"], row["hB"])
        base = tables[row["table"]]
        require(sum(strokes(part)) == 0 and show(sum(strokes(base))) == row["strokeSumWithoutPart"]
                and show(sum(strokes([a + b for a, b in zip(base, part)]))) == row["strokeSumWithPart"]
                and row["strokeSumWithoutPart"] == row["strokeSumWithPart"] and row["strokeSumOfPartAlone"] == "0",
                "An additive one-collar part does not cancel")
        cancelled += 1
    # With symbols: any energy table E(w), any additive one-collar part and any chi.
    energies = sp.symbols("E00 E01 E10 E11", real=True)
    a0, a1, b0, b1 = sp.symbols("hA0 hA1 hB0 hB1", real=True)
    part = [a0 + b0, a0 + b1, a1 + b0, a1 + b1]
    family = [energies[i] + part[i] + chi * AGREE[i] for i in range(4)]
    strokes_of = lambda table: (table[0] - table[1]) + (table[3] - table[2])
    ensemble = lambda p, table: sum(sp.Rational(text) * value for text, value in zip(p, table))
    contrast_of = lambda table: ensemble(ENSEMBLES["p1"], table) - ensemble(ENSEMBLES["p0"], table)
    symbolic = {
        "an additive one-collar part cancels in W1 + W2": sp.expand(strokes_of(part)) == 0,
        "chi = (W1 + W2 - D0)/2 for every table": sp.expand((strokes_of(family) - strokes_of(energies)) / 2 - chi) == 0,
        "the additional ensemble contrast is chi/4 for every table": sp.expand(contrast_of(family) - contrast_of([e + q for e, q in zip(energies, part)]) - chi / 4) == 0,
        "the ensemble contrast is (W1 + W2)/8 for every table": sp.expand(contrast_of(family) - strokes_of(family) / 8) == 0,
    }
    require(all(symbolic.values()), "A symbolic energy identity failed: " + str(symbolic))
    require(control["additionalContrast"] == [{"chi": x, "additionalContrast": show(F(x, 4))} for x in CHI], "Other contrast table")
    return {"rows": checked, "cancellations": cancelled, "symbolicIdentities": symbolic,
            "additionalContrast": {str(x): show(F(x, 4)) for x in CHI}, "propagatedAllowance": show((e1 + e2 + e0) / 8)}


# ---------------------------------------------------------------------------------------------
# 5. The reconstruction can fail
# ---------------------------------------------------------------------------------------------
def altered_records(results_text, cache):
    """Each alteration of the stored record must be refused by the check that it names."""
    find = lambda r, name: next(p for p in r["panels"] if p["id"] == name)
    live = lambda panel: next(b for b in panel["branches"] if b["probability"] > 0.05)
    refused_read = lambda panel: next(b for b in panel["branches"] if b["outcomes"][1] == "refused" and b["probability"] > 0.05)

    def move(container, key, amount=1e-9):
        container[key] += amount

    def put(container, key, value):
        container[key] = value

    record = lambda r: panels(r, cache)
    cases = [
        ("a branch probability is moved by 1e-9", record, lambda r: move(live(find(r, "p1.bell.phases.chi+1")), "probability")),
        ("a density entry is moved by 1e-9", record, lambda r: move(live(find(r, "p0.strict.swap.chi0"))["density"]["01:01"], 0)),
        ("a conditional probability is changed", record, lambda r: put(live(find(r, "w00.flux0.tree.chi0"))["journal"][0], 3, 0.25)),
        ("the reason of a refusal is dropped", record, lambda r: put(refused_read(find(r, "p0.strict.refusal.chi0"))["journal"][1], 4, None)),
        ("a terminal branch is dropped", record, lambda r: find(r, "p1.flux0.adaptive_exposure.chi-1")["branches"].pop()),
        ("a branch without weight is given the weight 1e-9", record, lambda r: put(find(r, "w00.strict.tree.chi0")["branches"][-1], "probability", 1e-9)),
        ("a carried weight is changed", record, lambda r: put(live(find(r, "p1.strict.tree.chi+1"))["carried"], 1, 0.75)),
        ("a stored difference across chi is changed", comparisons, lambda r: put(r["comparisons"]["byFamily"][7]["pairs"][1]["density"], "maximum", 1e-9)),
        ("a comparison count is changed", comparisons, lambda r: move(r["comparisons"]["density"], "count", -1)),
        ("a phase angle of a tape is changed", custody, lambda r: put(r["protocol"]["tapes"]["swap"]["operations"][4], "theta", 1.6)),
        ("an ensemble weight is changed", custody, lambda r: put(r["protocol"]["ensembles"]["p1"]["weights"], 0, "1/2")),
        ("an input digest is changed", custody, lambda r: put(r["inputs"]["docs/LSS/work-bay-runtime.js"], "sha256", "0" * 64)),
        ("the coherence of the coherent control changes its sign", lambda r: coherent_control(r, cache),
         lambda r: put(r["controls"]["coherent"]["singleExposure"][1]["rows"][2]["coherence"]["measured"], 1, 0.4456036800307177)),
        ("a stroke estimate of the energy tables is changed", energy_bookkeeping, lambda r: put(r["controls"]["energy"]["rows"][5], "chiFromStrokes", "2")),
        ("a reading of the mixing control is changed", mixing_control, lambda r: put(r["controls"]["mixing"]["rows"][6]["wordReaderLaw"][0]["measured"], 0, 0.7)),
        ("a row of the sensitivity control is changed", sensitivity_control,
         lambda r: put(r["controls"]["sensitivity"]["rows"][0], "maximumProbabilityDifferenceAcrossChi", 0.4)),
        ("a joint probability of the matched control is moved by 1e-9", lambda r: matched_control(r, cache),
         lambda r: move(r["controls"]["matched"]["rows"][5]["laws"][0]["branches"][0]["words"], 0)),
    ]
    refused = []
    for name, check, alter in cases:
        altered = json.loads(results_text)
        alter(altered)
        try:
            check(altered)
        except AssertionError:
            refused.append(name)
    require(len(refused) == len(cases), "An altered record passed: " + ", ".join(name for name, _, _ in cases if name not in refused))
    return {"specified": len(cases), "rejected": len(refused), "names": refused}


# ---------------------------------------------------------------------------------------------
def reconstruct():
    results_bytes = (HERE / "results.json").read_bytes()
    result = json.loads(results_bytes)
    inputs = custody(result)
    cache = {"branches": {name: branches_of(operations) for name, operations in TAPES.items()}}
    full, coverage = complete_matrices(result)
    summary = {
        "schema": "ldc.agreement-energy.reconstruction.v1",
        "passed": True,
        "checkerSha256": sha256(Path(__file__).read_bytes()).hexdigest(),
        "resultsSha256": sha256(results_bytes).hexdigest(),
        "sympyVersion": sp.__version__,
        "inputsChecked": inputs,
        "protocolRestated": True,
        "symbolic": {
            "symbols": "chi and the three booked exposures are real symbols. Each of the six phase angles a_k of the tapes enters through the unit complex number z_k = exp(-i a_k). z_k is a symbol and its conjugate is 1/z_k, so the statements hold for all real angles.",
            "identities": identities(),
            "inductionStep": induction_step(),
            "sectorMultipliers": sector_multipliers(cache["branches"]),
            "statement": "For every terminal branch of the five tapes the block of the density between the words w and v is W[w] conj(W[v]) K rho_wv K*. For two words of equal agreement, and so inside the sector of one word, the multiplier is exactly 1, and K holds neither chi nor an exposure. Every branch probability and every branch density of a recorded word is therefore the same for all real chi, for every density that is block diagonal in the word and every finite reference.",
            "completeMatrices": full,
            "completeMatricesCoverage": coverage,
            "completeMatricesStatement": "Every tape is also run on the complete density with explicit Kronecker products, with chi, the exposures and the units of the phase angles as symbols. For a recorded word with symbolic weights, on each of the three pair preparations, every entry of every terminal branch density is free of chi and of the exposures. The six ensembles of the panels are special cases of the symbolic weights, so this covers every panel. The same holds for the pair preparation of the matched control, which is the flux preparation in the words 00 and 11 and the strict preparation in the words 01 and 10. The same calculation keeps chi for the word (|00> + |01>)/sqrt(2) and is free of chi for the words (|00> + |11>)/sqrt(2) and (|01> + |10>)/sqrt(2). Each complete density equals the factored form.",
        },
        "panels": panels(result, cache),
        "comparisonsAcrossChi": comparisons(result),
        "controls": {
            "coherent": coherent_control(result, cache),
            "energy": energy_bookkeeping(result),
            "mixing": mixing_control(result),
            "sensitivity": sensitivity_control(result),
            "matched": matched_control(result, cache),
        },
        "alteredRecords": altered_records(results_bytes, cache),
        "scope": "Exact symbolic algebra and an independent reconstruction of the stored record. It is no Lean proof and no measurement. The rounding control, the layout check, the backend check and the route comparison of the record are numerical checks of the runtime. They are not reconstructed here.",
    }
    tallies = [summary["panels"][name] for name in ("probability", "uninterrupted", "words", "density", "journal", "carried")]
    tallies += [summary["controls"][name] for name in ("coherent", "mixing", "sensitivity", "matched")]
    summary["numeric"] = {
        "tolerance": TOLERANCE,
        "branchProbabilityComparisons": summary["panels"]["probability"]["comparisons"],
        "largestBranchProbabilityDiscrepancy": summary["panels"]["probability"]["maximumDiscrepancy"],
        "comparisons": sum(t["comparisons"] for t in tallies),
        "maximumDiscrepancy": max(t["maximumDiscrepancy"] for t in tallies),
    }
    return summary


def same(actual, stored, path="record"):
    if isinstance(actual, float) or isinstance(stored, float):
        require(isinstance(stored, (int, float)) and abs(actual - stored) <= TOLERANCE, path + " changed")
    elif isinstance(actual, dict):
        require(isinstance(stored, dict) and list(actual) == list(stored), path + " has other keys")
        for key in actual:
            same(actual[key], stored[key], path + "." + key)
    elif isinstance(actual, list):
        require(isinstance(stored, list) and len(actual) == len(stored), path + " has another length")
        for index, (a, b) in enumerate(zip(actual, stored)):
            same(a, b, f"{path}[{index}]")
    else:
        require(actual == stored, path + " changed")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--check", action="store_true", help="compare with the saved reconstruction.json and write nothing")
    args = parser.parse_args()
    try:
        summary = json.loads(json.dumps(reconstruct()))
        target = HERE / "reconstruction.json"
        if args.check:
            same(summary, json.loads(target.read_text()))
        else:
            target.write_text(json.dumps(summary, indent=1) + "\n")
    except AssertionError as error:
        print("FAILED: " + str(error), file=sys.stderr)
        return 1
    coverage = summary["symbolic"]["completeMatricesCoverage"]
    print(json.dumps({"passed": True, "checked" if args.check else "recorded": "science/agreement_energy/reconstruction.json",
                      "resultsSha256": summary["resultsSha256"],
                      "symbolicBranches": summary["symbolic"]["sectorMultipliers"]["branches"],
                      "completeMatrixClasses": len(summary["symbolic"]["completeMatrices"]),
                      "recordedBranchDensitiesFreeOfChi": coverage["recorded"]["branchDensities"],
                      "recordedComplexEntriesFreeOfChi": coverage["recorded"]["complexEntries"],
                      "panels": summary["panels"]["panels"], "branches": summary["panels"]["branches"],
                      **summary["numeric"],
                      "alteredRecords": {key: summary["alteredRecords"][key] for key in ("specified", "rejected")}}, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
