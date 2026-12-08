#!/usr/bin/env python3
"""Independent reconstruction of science/reference_clock/results.json.

The reconstruction shares no code with the collider runtime. It restates the two-level problem
and evaluates it with mpmath at 50 digits.

  code         word 0 keeps the incoming link value F, word 1 has moved it by one charge unit
  queries      P = diag(1, 0) (flux) and E = (1/2) [[1, -1], [-1, 1]] (phase)
  generator    H_F = E + lam P with lam = g delta(F) and delta(F) = (F^2 - moved^2)/18
  evolution    exp(-i t H_F) = e^{-i t (1 + lam)/2} [cos(w t/2) I - i sin(w t/2) (lam Z - X)/w],
               w = sqrt(1 + lam^2)
  from word 0  p_P = 1 - sin^2(w t/2)/w^2
               p_E = 1/2 + lam sin^2(w t/2)/w^2
               p_E after a flux pulse of angle a = 1/2 + cos(a) lam sin^2(w t/2)/w^2 + sin(a) sin(w t)/(2 w)
  witness      W = p_E + lam_r p_P with lam_r = g delta(0). Its exact change is d sin^2(w t/2)/w^2
               with d = g (delta(F) - delta(0)).

Two exact references are evaluated for every panel: the continuous evolution above and the
declared Strang circuit as the product of its 3 n pulses. Every stored cohort probability is
compared with the continuous value within one compiler bound of its panel, within the allowance
of two bounds that the operator norm guarantees, and with the circuit value within the declared
numerical tolerance.

  python3 science/reference_clock/reconstruct.py             check results.json and the stored reconstruction.json
  python3 science/reference_clock/reconstruct.py --record    check results.json and write reconstruction.json
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import math
import sys
from fractions import Fraction
from functools import lru_cache
from pathlib import Path

import mpmath as mp

mp.mp.dps = 50
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RESULTS = HERE / "results.json"
OUTPUT = HERE / "reconstruction.json"

# ---- the design, stated here without reading the producer ------------------------------------
ORIENTATIONS = ["double_to_vacancy", "vacancy_to_double"]
STEPS = 512
REFERENCE_EXPOSURE = Fraction(1, 2)  # in units of pi
RATE_EXPOSURES = [Fraction(1, 4), Fraction(1), Fraction(3, 2)]
SOURCE_FLUXES = [-6, -3, 3, 6]
NULL_FLUXES = [-3, 3]
INITIAL_READERS = ["flux", "phase"]
TERMINAL_READERS = ["flux", "phase", "phase_y"]
EXPECTED = {"reference": "conserved", "rate_control": "conserved", "source": "violated",
            "uncoupled_null": "conserved"}
TOLERANCE = 2e-10  # the declared numerical tolerance of the runtime
ARITHMETIC = 1e-15  # double arithmetic repeated on stored doubles
EXACT = mp.mpf(10) ** -40  # agreement of two 50-digit evaluations
# The witness changes and allowances quoted at the head of NOTES.md, to ten decimals.
QUOTED = {"double_to_vacancy:source:F=-3": ("0.4737387430", "0.0000062521"),
          "double_to_vacancy:reference": ("-0.0000001393", "0.0000062521"),
          "double_to_vacancy:source:F=+3": ("-0.3003684656", "0.0000289881")}

# ---- the law of the strict pair, stated here -------------------------------------------------
# Electric charges in thirds of the charge unit. The strict write leaves one weak stock at each
# end. The link value follows the charge of the reading owner: f' = f + q(new) - q(old).
CHARGE = {"vacancy": 0, "upper weak": 0, "lower weak": -3, "double": -3}
HELD = {"double_to_vacancy": "double", "vacancy_to_double": "vacancy"}


class Mismatch(Exception):
    def __init__(self, check, message):
        super().__init__(f"{check}: {message}")
        self.check = check


class Tally:
    """Counts comparisons by check. A comparison with a discrepancy also keeps the largest one."""

    def __init__(self):
        self.count = {}
        self.largest = {}

    def add(self, check, condition, message, discrepancy=None):
        if not condition:
            raise Mismatch(check, message)
        self.count[check] = self.count.get(check, 0) + 1
        if discrepancy is not None:
            self.largest[check] = max(self.largest.get(check, 0.0), abs(float(discrepancy)))


def code_words(orientation, flux):
    """Word 0 keeps the link value. Each word is (stock of the reading owner, stock of the peer, link)."""
    old = CHARGE[HELD[orientation]]
    words = []
    for mine, theirs in (("upper weak", "lower weak"), ("lower weak", "upper weak")):
        words.append((mine, theirs, flux + CHARGE[mine] - old))
    words.sort(key=lambda word: word[2] != flux)
    assert words[0][2] == flux and words[1][2] != flux
    return words


def delta(orientation, flux):
    kept, moved = (word[2] for word in code_words(orientation, flux))
    return Fraction(kept * kept - moved * moved, 18)


def fraction_text(value):
    return str(value.numerator) if value.denominator == 1 else f"{value.numerator}/{value.denominator}"


def close(a, b, relative=1e-12):
    return abs(a - b) <= relative * max(abs(a), abs(b))


# ---- exact two-level algebra at 50 digits ----------------------------------------------------
# A matrix [[a, b], [c, d]] is the tuple (a, b, c, d).
def mul(a, b):
    return (a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
            a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3])


def power(a, n):
    result = (mp.mpc(1), mp.mpc(0), mp.mpc(0), mp.mpc(1))
    while n:
        if n & 1:
            result = mul(result, a)
        a = mul(a, a)
        n >>= 1
    return result


def norm(a):
    """Operator norm of a 2 x 2 matrix: its largest singular value."""
    total = sum(abs(x) ** 2 for x in a)
    det = abs(a[0] * a[3] - a[1] * a[2]) ** 2
    return mp.sqrt((total + mp.sqrt(max(total * total - 4 * det, mp.mpf(0)))) / 2)


def phase_gate(theta):
    """exp(-i theta E)"""
    z = (mp.expj(-theta) - 1) / 2
    return (1 + z, -z, -z, 1 + z)


def flux_gate(theta):
    """exp(-i theta P)"""
    return (mp.expj(-theta), mp.mpc(0), mp.mpc(0), mp.mpc(1))


def readings(unitary, analyzer):
    """Hit probabilities of the three readers on unitary |word 0>."""
    psi0, psi1 = unitary[0], unitary[2]
    return {"flux": abs(psi0) ** 2, "phase": abs(psi0 - psi1) ** 2 / 2,
            "phase_y": abs(mp.expj(-analyzer) * psi0 - psi1) ** 2 / 2}


@lru_cache(maxsize=None)
def exact_panel(lam, exposure, steps, theta_phase, theta_flux, analyzer):
    """Continuous evolution and declared circuit of one panel. lam is a Fraction, the rest are doubles."""
    lam_mp = mp.mpf(lam.numerator) / lam.denominator
    t, a = mp.mpf(exposure), mp.mpf(analyzer)
    w = mp.sqrt(1 + lam_mp ** 2)
    c, s = mp.cos(w * t / 2), mp.sin(w * t / 2)
    common = mp.expj(-t * (1 + lam_mp) / 2)
    evolution = tuple(common * x for x in (c - 1j * s * lam_mp / w, 1j * s / w, 1j * s / w, c + 1j * s * lam_mp / w))
    # The same unitary from the matrix exponential of -i t H_F.
    h = mp.matrix([[mp.mpf(1) / 2 + lam_mp, -mp.mpf(1) / 2], [-mp.mpf(1) / 2, mp.mpf(1) / 2]])
    series = mp.expm(-1j * t * h)
    assert max(abs(series[i, j] - evolution[2 * i + j]) for i in (0, 1) for j in (0, 1)) < EXACT
    continuous = readings(evolution, a)
    # The closed forms of the docstring.
    loss = s * s / (w * w)
    closed = {"flux": 1 - loss, "phase": mp.mpf(1) / 2 + lam_mp * loss,
              "phase_y": mp.mpf(1) / 2 + mp.cos(a) * lam_mp * loss + mp.sin(a) * mp.sin(w * t) / (2 * w)}
    assert max(abs(continuous[k] - closed[k]) for k in closed) < EXACT
    # The declared circuit: n steps of phase(dt/2), flux(g delta dt), phase(dt/2).
    half = phase_gate(mp.mpf(theta_phase))
    circuit = power(mul(half, mul(flux_gate(mp.mpf(theta_flux)), half)), steps)
    adjoint = tuple(mp.conj(x) for x in (circuit[0], circuit[2], circuit[1], circuit[3]))
    assert norm(tuple(x - y for x, y in zip(mul(circuit, adjoint), (1, 0, 0, 1)))) < EXACT
    m = (1 + abs(lam_mp)) / 2
    return {"continuous": continuous, "circuit": readings(circuit, a), "loss": loss, "gap": w,
            "operator_error": norm(tuple(x - y for x, y in zip(circuit, evolution))),
            "bound": (m * abs(t)) ** 3 * mp.exp(m * abs(t) / steps) / (3 * steps * steps)}


# ---- the reconstruction of one record --------------------------------------------------------
def reconstruct(record, custody=True):
    tally = Tally()
    facts = {"operator_error": 0.0, "operator_error_over_bound": 0.0, "probability_error_over_bound": 0.0,
             "largest_conserved_change": 0.0, "largest_conserved_over_allowance": 0.0,
             "smallest_violated_change": math.inf, "smallest_violated_over_allowance": math.inf,
             "smallest_rate_detection": math.inf, "smallest_rate_detection_over_allowance": math.inf, "panels": []}
    protocol = record["protocol"]
    tally.add("design", record["runtime"]["numericalTolerance"] == TOLERANCE, "the record declares another numerical tolerance")
    tally.add("design", protocol["steps"] == STEPS and protocol["orientations"] == ORIENTATIONS,
              "the protocol names other steps or orientations")

    if custody:
        for path, stored in record["inputs"].items():
            data = (ROOT / path).read_bytes()
            tally.add("inputs", len(data) == stored["bytes"], f"{path} has another length")
            tally.add("inputs", hashlib.sha256(data).hexdigest() == stored["sha256"], f"{path} has other bytes")
        receipt = json.loads((ROOT / "docs/LSS/engine/module.json").read_text())
        engine = hashlib.sha256((ROOT / "docs/LSS/engine/lss.wasm").read_bytes()).hexdigest()
        tally.add("inputs", receipt["sha256"] == engine == record["law"]["engineModuleSha256"],
                  "the engine receipt, the engine and the record name different bytes")
        tally.add("inputs", receipt["electric_pin"] == record["law"]["electricPin"], "the record names another electric pin")
        tally.add("inputs", "science/reference_clock/clock_invariant.mjs" in record["inputs"], "the producer is not bound")

    # The mount: the two reading owners are the two ends of one strict birth.
    mounts, birth = record["mounts"], record["birth"]
    tally.add("mount", sorted(mounts) == sorted(ORIENTATIONS), "the mounts name other orientations")
    first, second = (mounts[o] for o in ORIENTATIONS)
    tally.add("mount", record["sphere"]["level"] == protocol["observerMount"]["level"]
              and birth["index"] == protocol["observerMount"]["birth"] == first["birthIndex"] == second["birthIndex"],
              "the mount differs from the protocol")
    tally.add("mount", {first["end"], second["end"]} == {0, 1}, "the mounts are not the two ends of one birth")
    for mount in (first, second):
        end = mount["end"]
        tally.add("mount", birth["owners"][end] == mount["readingOwner"] and birth["owners"][1 - end] == mount["peer"],
                  "a mount names other owners than its birth")
        tally.add("mount", birth["slots"][end] == mount["slot"] and birth["slots"][1 - end] == mount["peerSlot"],
                  "a mount names other gateway slots than its birth")
        tally.add("mount", birth["rank"] == mount["rank"], "a mount names another service rank")
        load = {"double_to_vacancy": 2, "vacancy_to_double": 0}[mount["orientation"]]
        tally.add("mount", birth["loads"][end] == load, "the reading owner held another load")
    tally.add("mount", first["readingOwner"] != second["readingOwner"], "one owner reads both orientations")

    # Admission and the design.
    admitted = {(row["orientation"], row["incomingFluxThirds"]) for row in record["admission"] if row["admitted"]}
    tally.add("design", [(row["orientation"], row["incomingFluxThirds"]) for row in record["admission"]]
              == [(o, f) for o in ORIENTATIONS for f in protocol["requestedFluxThirds"]], "the admission list differs from the request")
    for row in record["admission"]:
        if not row["admitted"]:
            continue
        words = code_words(row["orientation"], row["incomingFluxThirds"])
        tally.add("law", [w["linkThirds"] for w in row["codeWords"]] == [w[2] for w in words]
                  and [label[2] for label in row["codeLabels"]] == [w[2] for w in words], "the code names other link values")
        tally.add("law", [(w["readingOwner"], w["peer"]) for w in row["codeWords"]] == [(w[0], w[1]) for w in words],
                  "the code names other stocks")
    design = []
    for orientation in ORIENTATIONS:
        design.append((orientation, "reference", 0, 1, REFERENCE_EXPOSURE))
        design += [(orientation, "rate_control", 0, 1, e) for e in RATE_EXPOSURES]
        design += [(orientation, "source", f, 1, REFERENCE_EXPOSURE) for f in SOURCE_FLUXES]
        design += [(orientation, "uncoupled_null", f, 0, REFERENCE_EXPOSURE) for f in NULL_FLUXES]
    design = [row for row in design if (row[0], row[2]) in admitted]
    panels = record["panels"]
    tally.add("design", len(panels) == len(design), "the record holds another number of panels")
    tally.add("design", len({p["id"] for p in panels}) == len(panels), "two panels share one name")

    hits = {}
    for panel, (orientation, role, flux, coupling, over_pi) in zip(panels, design, strict=True):
        name = panel["id"]
        exposure = panel["exposure"]
        tally.add("design", (panel["orientation"], panel["role"], panel["incomingFluxThirds"], panel["coupling"])
                  == (orientation, role, flux, coupling), f"{name} differs from the design")
        tally.add("design", Fraction(exposure["piNumerator"], exposure["piDenominator"]) == over_pi
                  and exposure["value"] == math.pi * exposure["piNumerator"] / exposure["piDenominator"],
                  f"{name} books another exposure")
        tally.add("design", panel["steps"] == STEPS, f"{name} runs another number of steps")
        tally.add("mount", panel["readingOwner"] == mounts[orientation]["readingOwner"], f"{name} names another reading owner")

        # The law: link values, detunings and the gap.
        t, g = exposure["value"], coupling
        d_f, d_0 = delta(orientation, flux), delta(orientation, 0)
        lam_r, lam, shift = g * d_0, g * d_f, g * (d_f - d_0)
        tally.add("law", panel["movedFluxThirds"] == code_words(orientation, flux)[1][2], f"{name} names another moved link value")
        for stored, exact in ((panel["delta"], d_f), (panel["referenceDelta"], d_0)):
            tally.add("law", Fraction(int(stored["numerator"]), int(stored["denominator"])) == exact
                      and stored["denominator"] == "18" and Fraction(stored["value"]) == exact, f"{name} stores another delta")
        tally.add("law", Fraction(panel["lambdaR"]) == lam_r, f"{name} stores another lambdaR")
        tally.add("law", Fraction(panel["gDelta"]) == lam, f"{name} stores another g delta")
        tally.add("law", Fraction(panel["d"]) == shift, f"{name} stores another d")
        tally.add("law", panel["gapSquared"] == fraction_text(1 + lam * lam), f"{name} stores another gap")

        # The controller tape in double arithmetic, as the circuit receives it.
        dt = t / STEPS
        tape = [("phase", dt / 2), ("flux", g * float(d_f) * dt), ("phase", dt / 2)]
        tally.add("controller", panel["controller"]["pulses"] == 3 * STEPS
                  and [(pulse["setting"], pulse["theta"]) for pulse in panel["controller"]["step"]] == tape,
                  f"{name} stores another controller tape")
        analyzer = -math.pi / 2
        exact = exact_panel(lam, t, STEPS, tape[0][1], tape[1][1], analyzer)
        tally.add("law", close(panel["gap"], float(exact["gap"])), f"{name} stores another gap value")

        # The compiler bound and the allowances.
        bound = panel["compilerBound"]
        tally.add("allowance", close(bound, float(exact["bound"])), f"{name} stores another compiler bound")
        tally.add("allowance", close(panel["probabilityAllowance"], 2 * bound + TOLERANCE), f"{name} stores another probability allowance")
        allowance = (1 + abs(float(lam_r))) * (2 * bound + TOLERANCE)
        tally.add("allowance", close(panel["witness"]["allowance"], allowance), f"{name} stores another witness allowance")
        identity_allowance = (1 + abs(float(lam))) * (2 * bound + TOLERANCE)
        tally.add("allowance", close(panel["identity"]["allowance"], identity_allowance), f"{name} stores another identity allowance")
        # The circuit lies within the bound of the exact evolution in operator norm.
        ratio = float(exact["operator_error"] / exact["bound"])
        tally.add("compiler bound in operator norm", ratio <= 1, f"{name}: the circuit leaves its compiler bound", exact["operator_error"])
        facts["operator_error"] = max(facts["operator_error"], float(exact["operator_error"]))
        facts["operator_error_over_bound"] = max(facts["operator_error_over_bound"], ratio)

        # The exact evolution keeps Tr[rho H_F]: the change of W is d (1 - p_P(t)), zero for d = 0.
        shift_mp = mp.mpf(shift.numerator) / shift.denominator
        lam_r_mp = mp.mpf(lam_r.numerator) / lam_r.denominator
        lam_mp = mp.mpf(lam.numerator) / lam.denominator
        exact_change = exact["continuous"]["phase"] + lam_r_mp * exact["continuous"]["flux"] - (mp.mpf(1) / 2 + lam_r_mp)
        tally.add("identity in the exact evolution", abs(exact_change - shift_mp * (1 - exact["continuous"]["flux"])) < EXACT
                  and abs(exact_change - shift_mp * exact["loss"]) < EXACT, f"{name}: the exact change of W is not d sin^2(w t/2)/w^2",
                  exact_change - shift_mp * exact["loss"])

        # The cohorts: structure, then every outcome weight.
        prepared = {"flux": mp.mpf(1), "phase": mp.mpf(1) / 2}
        compiler_error = rounding_error = mp.mpf(0)
        stages = (("initial", INITIAL_READERS, prepared, prepared), ("terminal", TERMINAL_READERS, exact["continuous"], exact["circuit"]))
        for stage, readers, continuous, circuit in stages:
            cohorts = panel[stage]["cohorts"]
            tally.add("structure", [c["reader"] for c in cohorts] == readers, f"{name} {stage}: other readers")
            for cohort in cohorts:
                reader, setting = cohort["reader"], "flux" if cohort["reader"] == "flux" else "phase"
                where = f"{name} {stage} {reader}"
                commands = [{"setting": "flux", "theta": analyzer}] if reader == "phase_y" else []
                tally.add("structure", cohort["setting"] == setting and cohort["analysisCommands"] == commands,
                          f"{where}: another setting or analyzer")
                rows = cohort["branches"]
                tally.add("structure", [row.get("outcome") for row in rows] == [0, 1, "refused"], f"{where}: an outcome is missing")
                weights = [row["probability"] for row in rows]
                tally.add("structure", all(isinstance(x, (int, float)) and 0 <= x <= 1 for x in weights), f"{where}: a weight is no probability")
                tally.add("structure", weights[2] == 0, f"{where}: the refusal carries weight")
                total = weights[0] + weights[1]
                tally.add("outcome weights sum to one", abs(total - 1) <= TOLERANCE, f"{where}: the outcome weights sum to {total!r}", total - 1)
                for row in rows:
                    journal = row["journal"]
                    tally.add("structure", len(journal) == 1 and journal[0]["sequence"] == 0 and journal[0]["operation"] == "read"
                              and journal[0]["setting"] == setting and journal[0]["outcome"] == row["outcome"]
                              and journal[0]["probability"] == row["probability"] and journal[0]["reason"] is None,
                              f"{where}: the read record differs from its branch")
                    tally.add("structure", abs(journal[0]["conditionalProbability"] - row["probability"] / total) <= 1e-12,
                              f"{where}: another conditional probability")
                p, q = continuous[reader], circuit[reader]
                for stored, value, circuit_value in zip(weights, (p, 1 - p, mp.mpf(0)), (q, 1 - q, mp.mpf(0))):
                    error = abs(mp.mpf(stored) - value)
                    tally.add("probability against the exact evolution", error <= 2 * exact["bound"] + TOLERANCE,
                              f"{where}: {stored!r} leaves the compiler allowance of {mp.nstr(value, 17)}", error)
                    tally.add("probability within one compiler bound", error <= exact["bound"],
                              f"{where}: {stored!r} leaves one compiler bound of {mp.nstr(value, 17)}", error)
                    error = abs(mp.mpf(stored) - circuit_value)
                    tally.add("probability against the declared circuit", error <= TOLERANCE,
                              f"{where}: {stored!r} differs from the circuit value {mp.nstr(circuit_value, 17)}", error)
                    if stage == "terminal":
                        compiler_error = max(compiler_error, abs(mp.mpf(stored) - value))
                        rounding_error = max(rounding_error, error)
                        # The exact circuit itself stays within the compiler allowance of the exact evolution.
                        tally.add("declared circuit against the exact evolution", abs(circuit_value - value) <= 2 * exact["bound"],
                                  f"{where}: the exact circuit leaves the compiler allowance", circuit_value - value)
                hits[(name, stage, reader)] = weights[0]

        facts["probability_error_over_bound"] = max(facts["probability_error_over_bound"], float(compiler_error / exact["bound"]))

        # The three terminal readings fix the Bloch vector of one pure state.
        p_p0, p_e0 = hits[(name, "initial", "flux")], hits[(name, "initial", "phase")]
        p_p, p_e, p_y = (hits[(name, "terminal", reader)] for reader in TERMINAL_READERS)
        length = (2 * p_p - 1) ** 2 + (1 - 2 * p_e) ** 2 + (1 - 2 * p_y) ** 2
        tally.add("unit Bloch vector of the terminal readings", abs(length - 1) <= 12 * TOLERANCE,
                  f"{name}: the three terminal cohorts do not read one pure state", length - 1)

        # The witness, formed again from the stored cohort weights.
        witness = panel["witness"]
        before, after = p_e0 + float(lam_r) * p_p0, p_e + float(lam_r) * p_p
        change = after - before
        for key, value in (("before", before), ("after", after), ("change", change)):
            tally.add("witness arithmetic", abs(witness[key] - value) <= ARITHMETIC, f"{name}: W {key} is not formed from its cohorts",
                      witness[key] - value)
        verdict = "conserved" if abs(change) <= allowance else "violated"
        tally.add("verdict", witness["verdict"] == verdict, f"{name} is labelled {witness['verdict']} at a change of {change!r}")
        tally.add("verdict", witness["expected"] == EXPECTED[role] == verdict, f"{name} is {verdict}, the design expects {EXPECTED[role]}")
        tally.add("witness against the closed form", abs(mp.mpf(change) - exact_change) <= allowance,
                  f"{name}: the change leaves the allowance of d sin^2(w t/2)/w^2", mp.mpf(change) - exact_change)
        over = abs(change) / allowance
        if EXPECTED[role] == "conserved":
            tally.add("conservation", abs(exact_change) < EXACT and abs(change) <= allowance, f"{name} does not conserve the witness", change)
            facts["largest_conserved_change"] = max(facts["largest_conserved_change"], abs(change))
            facts["largest_conserved_over_allowance"] = max(facts["largest_conserved_over_allowance"], over)
        else:
            # The exact change exceeds twice the allowance, so no error inside the allowance reverses the verdict.
            tally.add("violation", abs(exact_change) > 2 * allowance and abs(change) > allowance, f"{name} does not violate the witness")
            facts["smallest_violated_change"] = min(facts["smallest_violated_change"], abs(change))
            facts["smallest_violated_over_allowance"] = min(facts["smallest_violated_over_allowance"], over)
        # The identity on the stored cohorts: change of W = d (p_P(0) - p_P(t)).
        identity = panel["identity"]
        predicted = float(shift) * (p_p0 - p_p)
        tally.add("identity on the cohorts", abs(identity["predictedChange"] - predicted) <= ARITHMETIC
                  and abs(identity["residual"] - (change - predicted)) <= ARITHMETIC, f"{name}: the identity is not formed from its cohorts")
        tally.add("identity on the cohorts", abs(change - predicted) <= identity_allowance and identity["holds"] is True,
                  f"{name}: the change differs from d (1 - p_P(t))", change - predicted)
        if name in QUOTED:
            tally.add("quoted numbers", (f"{change:.10f}", f"{allowance:.10f}") == QUOTED[name],
                      f"{name}: the notes quote {QUOTED[name]}, the record holds {change:.10f} and {allowance:.10f}")

        facts["panels"].append({
            "id": name,
            "exactChange": 0.0 if abs(exact_change) < EXACT else float(exact_change),
            "storedChange": change,
            "exactProbabilities": {reader: float(exact["continuous"][reader]) for reader in TERMINAL_READERS},
            "compilerBound": float(exact["bound"]),
            "operatorNormError": float(exact["operator_error"]),
            "largestProbabilityError": float(compiler_error),
            "largestDifferenceFromTheDeclaredCircuit": float(rounding_error),
        })

        # The runtime's own response on the same settings.
        response = panel["runtimeResponse"]
        tally.add("runtime response", response["coupledReturn"] == p_p and response["pulses"] == 3 * STEPS
                  and response["recordErrorBound"] == bound, f"{name}: the runtime response differs from the panel")
        tally.add("runtime response", abs(mp.mpf(response["exactCoupledReturn"]) - exact["continuous"]["flux"]) <= 1e-12,
                  f"{name}: another exact return", mp.mpf(response["exactCoupledReturn"]) - exact["continuous"]["flux"])
        free = mp.cos(mp.mpf(t) / 2) ** 2
        tally.add("runtime response", abs(mp.mpf(response["freeReturn"]) - free) <= TOLERANCE, f"{name}: another free return",
                  mp.mpf(response["freeReturn"]) - free)
        # The controller ledger of the runtime books the drift of Tr[rho H_F] as its net work.
        drift = exact["circuit"]["phase"] + lam_mp * exact["circuit"]["flux"] - (mp.mpf(1) / 2 + lam_mp)
        tally.add("net work of the controller ledger", abs(response["netWork"] - identity["residual"]) <= TOLERANCE,
                  f"{name}: the net work differs from the residual of the identity", response["netWork"] - identity["residual"])
        tally.add("net work of the controller ledger", abs(mp.mpf(response["netWork"]) - drift) <= TOLERANCE,
                  f"{name}: the net work differs from the energy drift of the declared circuit", mp.mpf(response["netWork"]) - drift)
        tally.add("kernel sequence path", panel["kernelSequence"]["commands"] == 3 * STEPS
                  and 0 <= panel["kernelSequence"]["maximumProbabilityDifference"] <= TOLERANCE, f"{name}: the kernel sequence path differs",
                  panel["kernelSequence"]["maximumProbabilityDifference"])
    tally.add("quoted numbers", all(name in {p["id"] for p in panels} for name in QUOTED), "a quoted panel is missing")

    # Supplied-rate controls against the reference panel of their orientation.
    controls = [p for p in panels if p["role"] == "rate_control"]
    tally.add("rate controls", [row["panel"] for row in record["rateControls"]] == [p["id"] for p in controls], "other supplied-rate controls")
    for row, control in zip(record["rateControls"], controls, strict=True):
        reference = next(p for p in panels if p["orientation"] == control["orientation"] and p["role"] == "reference")
        factor = Fraction(control["exposure"]["piNumerator"], control["exposure"]["piDenominator"]) / REFERENCE_EXPOSURE
        tally.add("rate controls", row["reference"] == reference["id"] and row["rateFactor"] == fraction_text(factor)
                  and row["readingOwner"] == control["readingOwner"] and row["orientation"] == control["orientation"],
                  f"{row['panel']}: another reference or rate factor")
        tally.add("rate controls", row["witness"]["verdict"] == control["witness"]["verdict"] == "conserved"
                  and row["witness"]["change"] == control["witness"]["change"] and row["witness"]["allowance"] == control["witness"]["allowance"],
                  f"{row['panel']}: the witness of the control differs from its panel")
        allowance = reference["probabilityAllowance"] + control["probabilityAllowance"]
        tally.add("rate controls", [x["reader"] for x in row["detections"]] == TERMINAL_READERS, f"{row['panel']}: other readers")
        for detection in row["detections"]:
            a = hits[(reference["id"], "terminal", detection["reader"])]
            b = hits[(control["id"], "terminal", detection["reader"])]
            tally.add("rate controls", detection["referenceProbability"] == a and detection["controlProbability"] == b
                      and abs(detection["change"] - (b - a)) <= ARITHMETIC and close(detection["allowance"], allowance),
                      f"{row['panel']} {detection['reader']}: the detection is not formed from its cohorts")
            tally.add("rate controls", detection["detected"] is True and abs(b - a) > 2 * allowance,
                      f"{row['panel']} {detection['reader']}: no change beyond the allowance")
            facts["smallest_rate_detection"] = min(facts["smallest_rate_detection"], abs(b - a))
            facts["smallest_rate_detection_over_allowance"] = min(facts["smallest_rate_detection_over_allowance"], abs(b - a) / allowance)

    # Equal-gap pairs: the same gap and exposure, opposite detuning.
    expected_pairs = []
    for i, a in enumerate(panels):
        for b in panels[i + 1:]:
            la, lb = Fraction(a["gDelta"]), Fraction(b["gDelta"])
            if a["orientation"] == b["orientation"] and a["exposure"] == b["exposure"] and la * la == lb * lb and la != lb:
                expected_pairs.append((a, b))
    tally.add("equal gap", [tuple(row["panels"]) for row in record["equalGap"]] == [(a["id"], b["id"]) for a, b in expected_pairs],
              "other equal-gap pairs")
    for row, (a, b) in zip(record["equalGap"], expected_pairs, strict=True):
        where = " and ".join(row["panels"])
        tally.add("equal gap", row["roles"] == [a["role"], b["role"]] and row["gDelta"] == [a["gDelta"], b["gDelta"]]
                  and row["incomingFluxThirds"] == [a["incomingFluxThirds"], b["incomingFluxThirds"]]
                  and row["gapSquared"] == a["gapSquared"] == b["gapSquared"] and row["exposure"] == a["exposure"]
                  and row["orientation"] == a["orientation"] and row["readingOwner"] == a["readingOwner"], f"{where}: other settings")
        allowance = a["probabilityAllowance"] + b["probabilityAllowance"]
        tally.add("equal gap", [x["reader"] for x in row["readers"]] == TERMINAL_READERS, f"{where}: other readers")
        for entry in row["readers"]:
            pa, pb = hits[(a["id"], "terminal", entry["reader"])], hits[(b["id"], "terminal", entry["reader"])]
            tally.add("equal gap", entry["probabilities"] == [pa, pb] and abs(entry["difference"] - (pb - pa)) <= ARITHMETIC
                      and close(entry["allowance"], allowance), f"{where} {entry['reader']}: not formed from its cohorts")
            if entry["reader"] == "phase":
                # Opposite detunings mirror the phase query: p_E(lam) + p_E(-lam) = 1.
                tally.add("equal gap", entry["distinguishes"] is True and abs(pb - pa) > 2 * allowance, f"{where}: the phase query does not separate the pair")
                tally.add("equal gap, equal readings", abs(pa + pb - 1) <= allowance, f"{where}: the phase queries are no mirror pair", pa + pb - 1)
            else:
                tally.add("equal gap, equal readings", entry["distinguishes"] is False and abs(pb - pa) <= allowance,
                          f"{where} {entry['reader']}: the reader separates the pair", pb - pa)
        witness = row["witness"]
        changes = [a["witness"]["change"], b["witness"]["change"]]
        allowances = [a["witness"]["allowance"], b["witness"]["allowance"]]
        tally.add("equal gap", witness["changes"] == changes and witness["allowances"] == allowances
                  and witness["verdicts"] == [a["witness"]["verdict"], b["witness"]["verdict"]]
                  and abs(witness["difference"] - (changes[1] - changes[0])) <= ARITHMETIC
                  and close(witness["allowance"], sum(allowances)), f"{where}: the witness entry is not formed from its panels")
        tally.add("equal gap", witness["distinguishes"] is True and abs(changes[1] - changes[0]) > 2 * sum(allowances),
                  f"{where}: the witness does not separate the pair")
    for orientation in ORIENTATIONS:
        tally.add("equal gap", any(row["orientation"] == orientation and sorted(row["roles"]) == ["reference", "source"]
                                   for row in record["equalGap"]), f"{orientation}: no equal-gap pair of the reference and a source")

    # The two ends of the birth at negated link values.
    def weights_of(panel):
        return [x["probability"] for stage in ("initial", "terminal") for c in panel[stage]["cohorts"] for x in c["branches"]]

    expected_ends = []
    for a in panels:
        if a["orientation"] != ORIENTATIONS[0]:
            continue
        for b in panels:
            if (b["orientation"] == ORIENTATIONS[1] and b["role"] == a["role"] and b["coupling"] == a["coupling"]
                    and b["exposure"] == a["exposure"] and b["incomingFluxThirds"] == -a["incomingFluxThirds"]):
                expected_ends.append((a, b))
    tally.add("other end", [tuple(row["panels"]) for row in record["otherEnd"]] == [(a["id"], b["id"]) for a, b in expected_ends],
              "other pairs of the two ends")
    for row, (a, b) in zip(record["otherEnd"], expected_ends, strict=True):
        wa, wb = weights_of(a), weights_of(b)
        largest = max(abs(x - y) for x, y in zip(wa, wb, strict=True))
        tally.add("other end", row["probabilitiesCompared"] == len(wa) and abs(row["maximumProbabilityDifference"] - largest) <= ARITHMETIC
                  and row["readingOwners"] == [a["readingOwner"], b["readingOwner"]]
                  and row["incomingFluxThirds"] == [a["incomingFluxThirds"], b["incomingFluxThirds"]],
                  f"{row['panels']}: the comparison is not formed from its panels")
        tally.add("other end", largest <= TOLERANCE, f"{row['panels']}: the two ends differ", largest)

    # Counts.
    summary = record["summary"]
    counts = {
        "panels": len(panels),
        "initialCohorts": sum(len(p["initial"]["cohorts"]) for p in panels),
        "initialBranches": sum(len(c["branches"]) for p in panels for c in p["initial"]["cohorts"]),
        "terminalCohorts": sum(len(p["terminal"]["cohorts"]) for p in panels),
        "terminalBranches": sum(len(c["branches"]) for p in panels for c in p["terminal"]["cohorts"]),
        "controllerPulses": sum(p["controller"]["pulses"] for p in panels),
        "analyzerPulses": sum(len(c["analysisCommands"]) for p in panels for c in p["terminal"]["cohorts"]),
        "conserved": sum(p["witness"]["verdict"] == "conserved" for p in panels),
        "violated": sum(p["witness"]["verdict"] == "violated" for p in panels),
        "rateControlComparisons": sum(len(row["detections"]) for row in record["rateControls"]),
        "rateControlDetections": sum(x["detected"] for row in record["rateControls"] for x in row["detections"]),
        "equalGapPairs": len(record["equalGap"]),
        "otherEndPairs": len(record["otherEnd"]),
        "expectations": len(record["expectations"]),
        "expectationsMet": sum(x["met"] == x["cases"] for x in record["expectations"]),
    }
    for key, value in counts.items():
        tally.add("counts", summary[key] == value, f"the summary counts {summary[key]} {key}, the record holds {value}")
    tally.add("counts", summary["expectationsMet"] == summary["expectations"], "an expectation of the producer is unmet")
    facts["counts"] = counts
    return tally, facts


# ---- controls that the reconstruction must reject --------------------------------------------
def panel_of(record, name):
    return next(p for p in record["panels"] if p["id"] == name)


def drop_refusal(record):
    panel_of(record, "double_to_vacancy:source:F=-3")["terminal"]["cohorts"][0]["branches"].pop()


def move_probability(record):
    hit, complement = panel_of(record, "double_to_vacancy:reference")["terminal"]["cohorts"][1]["branches"][:2]
    total = hit["probability"] + complement["probability"]
    for row, step in ((hit, 1e-6), (complement, -1e-6)):
        row["probability"] += step
        row["journal"][0]["probability"] = row["probability"]
        row["journal"][0]["conditionalProbability"] = row["probability"] / total


def relabel_cohort(record):
    cohort = panel_of(record, "vacancy_to_double:source:F=+3")["terminal"]["cohorts"][0]
    cohort["reader"] = cohort["setting"] = "phase"
    for row in cohort["branches"]:
        row["journal"][0]["setting"] = "phase"


def change_lambda(record):
    panel_of(record, "double_to_vacancy:source:F=+3")["lambdaR"] = -0.25


def change_exposure(record):
    panel_of(record, "double_to_vacancy:rate:t=pi/4")["exposure"]["value"] = math.pi / 2


def relabel_source(record):
    panel_of(record, "vacancy_to_double:source:F=-6")["witness"]["verdict"] = "conserved"


def change_owner(record):
    panel_of(record, "vacancy_to_double:reference")["readingOwner"] = 1


def enlarge_allowance(record):
    witness = panel_of(record, "double_to_vacancy:source:F=-6")["witness"]
    witness["allowance"] = 1
    witness["verdict"] = "conserved"


CONTROLS = [
    ("the refusal branch of one terminal cohort dropped", drop_refusal),
    ("one terminal probability moved by 1e-6 with its complement and read records", move_probability),
    ("the flux cohort of one panel labelled phase", relabel_cohort),
    ("the reference detuning lambdaR of one panel changed", change_lambda),
    ("the booked exposure of one supplied-rate control changed", change_exposure),
    ("one source panel relabelled as conserved", relabel_source),
    ("the reading owner of one panel changed", change_owner),
    ("the witness allowance of one source panel enlarged and the panel relabelled", enlarge_allowance),
]


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--record", action="store_true", help="write reconstruction.json")
    args = parser.parse_args()
    data = RESULTS.read_bytes()
    record = json.loads(data)
    try:
        tally, facts = reconstruct(record)
    except Mismatch as error:
        print(f"FAILED  {error}", file=sys.stderr)
        return 1
    controls = []
    for name, mutate in CONTROLS:
        altered = copy.deepcopy(record)
        mutate(altered)
        assert altered != record, name
        try:
            reconstruct(altered, custody=False)
        except Mismatch as error:
            controls.append({"control": name, "rejected": True, "check": error.check})
        else:
            controls.append({"control": name, "rejected": False, "check": None})
    rejected = sum(row["rejected"] for row in controls)
    exact = "probability against the exact evolution"
    widest = max(tally.largest, key=tally.largest.get)
    checks = []
    for name, count in tally.count.items():
        checks.append({"check": name, "comparisons": count})
        if name in tally.largest:
            checks[-1]["largestDiscrepancy"] = tally.largest[name]
    summary = {
        "schema": "ldc.reference-clock.reconstruction.v1",
        "passed": rejected == len(controls),
        "results": {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()},
        "checkerSha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "mpmath": mp.__version__,
        "precisionDigits": mp.mp.dps,
        "comparisons": sum(tally.count.values()),
        "largestAbsoluteDiscrepancy": tally.largest[exact],
        "largestAbsoluteDiscrepancyOf": "A stored cohort probability against the exact value of the continuous evolution.",
        "largestDiscrepancyOfAnyCheck": {"check": widest, "value": tally.largest[widest]},
        "checks": checks,
        "compiler": {
            "largestOperatorNormError": facts["operator_error"],
            "largestOperatorNormErrorOverBound": facts["operator_error_over_bound"],
            "largestProbabilityErrorOverBound": facts["probability_error_over_bound"],
        },
        "numerical": {
            "largestDifferenceFromTheDeclaredCircuit": tally.largest["probability against the declared circuit"],
            "largestDefectOfTheOutcomeWeightSum": tally.largest["outcome weights sum to one"],
            "largestDifferenceOfTheNetWork": tally.largest["net work of the controller ledger"],
            "declaredTolerance": TOLERANCE,
        },
        "witness": {
            "largestConservedChange": facts["largest_conserved_change"],
            "largestConservedChangeOverAllowance": facts["largest_conserved_over_allowance"],
            "smallestViolatedChange": facts["smallest_violated_change"],
            "smallestViolatedChangeOverAllowance": facts["smallest_violated_over_allowance"],
        },
        "rateControls": {
            "smallestDetectedChange": facts["smallest_rate_detection"],
            "smallestDetectedChangeOverAllowance": facts["smallest_rate_detection_over_allowance"],
        },
        "counts": facts["counts"],
        "panels": facts["panels"],
        "negativeControls": {"specified": len(controls), "rejected": rejected, "controls": controls},
        "scope": "Closed forms and the declared circuit of the two-level problem at 50 digits. The mount, the admission of the "
                 "link values and the compiled readers are taken from the record. The reconstruction runs no collider code.",
    }
    text = json.dumps(summary, indent=2, ensure_ascii=False) + "\n"
    print(text, end="")
    if not summary["passed"]:
        print("FAILED  a negative control was accepted", file=sys.stderr)
        return 1
    if args.record:
        OUTPUT.write_text(text, encoding="utf-8")
    elif OUTPUT.exists():
        # The stored reconstruction belongs to these bytes of the record and of this checker.
        stored = json.loads(OUTPUT.read_text(encoding="utf-8"))
        for key in ("results", "checkerSha256", "comparisons", "counts"):
            if stored.get(key) != summary[key]:
                print(f"FAILED  reconstruction.json holds another {key}; write it again with --record", file=sys.stderr)
                return 1
        if abs(stored["largestAbsoluteDiscrepancy"] - summary["largestAbsoluteDiscrepancy"]) > ARITHMETIC:
            print("FAILED  reconstruction.json holds another largest discrepancy; write it again with --record", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
