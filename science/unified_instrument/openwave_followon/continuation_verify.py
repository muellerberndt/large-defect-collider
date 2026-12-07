#!/usr/bin/env python3
"""Independent exact algebra and complete-record oracle for continuation_results.json."""
from __future__ import annotations

import argparse
from hashlib import sha256
import json
from math import lcm
from pathlib import Path

import sympy as sp

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
I = sp.eye(2)
S = sp.Matrix([[0, 1], [1, 0]])
E = (I - S) / 2
P = sp.diag(1, 0)
D = sp.diag(-sp.I, 1)  # Supplied +pi/2 flux phase before the E read.
ZERO = sp.zeros(2)


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def zero(matrix):
    return all(sp.simplify(value) == 0 for value in matrix)


def phase(z):
    return I + (z - 1) * E


def exact_weight(matrix):
    value = sp.simplify(sp.trace(matrix))
    require(sp.simplify(sp.im(value)) == 0, "Probability has an imaginary part")
    return sp.simplify(sp.re(value))


def exact_panel(panel):
    q = int(panel["endpoint"] == "exchange")
    t = sp.Rational(*panel["exposure"])
    if panel["implementation"] == "literal completed native code action":
        require(t.q == 1 and t >= 0, "A literal native booking has an integer count")
        U = S ** int(t) if q else I
    else:
        theta = sp.pi * (q + 2 * panel["aliasIndex"]) * t
        U = phase(sp.cos(theta) - sp.I * sp.sin(theta))
    if panel["readout"] == "Y":
        U = D * U
    effect = P if panel["readout"] == "Z" else E
    if panel["launch"]:
        if panel["launchAdmitted"]:
            starts = [(0, P * E * P), (1, (I - P) * E * (I - P)), ("refused", ZERO)]
        else:
            starts = [(0, ZERO), (1, ZERO), ("refused", E)]
    else:
        starts = [(None, E)]
    result = []
    for first, rho in starts:
        before = exact_weight(rho)
        evolved = (U * rho * U.H).applyfunc(sp.simplify)
        for outcome, query in [(0, effect), (1, I - effect), ("refused", ZERO)]:
            weight = exact_weight(query * evolved * query)
            outcomes = [outcome] if first is None else [first, outcome]
            result.append((outcomes, weight, before))
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--record", action="store_true", help="Save the exact verification summary")
    args = parser.parse_args()
    protocol_bytes = (HERE / "continuation_protocol.json").read_bytes()
    protocol = json.loads(protocol_bytes)
    result = json.loads((HERE / "continuation_results.json").read_text())
    tolerance = protocol["numericalTolerance"]
    require(sha256(protocol_bytes).hexdigest() == result["protocolSha256"], "Protocol changed")
    require(sha256((HERE / "continuation_discriminator.mjs").read_bytes()).hexdigest()
            == result["producerSha256"], "Producer changed")
    for relative, expected in result["inputs"].items():
        require(sha256((ROOT / relative).read_bytes()).hexdigest() == expected, "Changed input: " + relative)
    require(result["source"]["ophRevision"] == protocol["ophRevision"], "Wrong source pin")

    # Identities hold symbolically for every phase, so these checks do not infer a
    # continuous theorem from a finite set of successful samples.
    z, w = sp.symbols("z w", nonzero=True)
    identities = {
        "source_exchange_projector": zero(S - (I - 2 * E)),
        "projector": zero(E * E - E),
        "group_composition": zero(phase(z) * phase(w) - phase(z * w)),
        "inverse": zero(phase(z) * phase(1 / z) - I),
        "exact_exchange_endpoint": zero(phase(-1) - S),
        "exact_quiet_endpoint": zero(phase(1) - I),
        "strict_birth_invariant": zero(phase(z) * E * phase(1 / z) - E),
    }
    r00, r01, r10, r11 = sp.symbols("r00 r01 r10 r11")
    rho = sp.Matrix([[r00, r01], [r10, r11]])
    identities["uncontrolled_common_scalar_cancels"] = zero(
        (w * phase(z)) * rho * (phase(1 / z) / w) - phase(z) * rho * phase(1 / z))
    pz = sp.simplify(sp.trace(P * phase(z) * P * phase(1 / z)))
    py = sp.simplify(sp.trace(E * D * phase(z) * P * phase(1 / z) * D.H))
    identities["flux_quadrature"] = sp.simplify(pz - (2 + z + 1 / z) / 4) == 0
    identities["supplied_y_quadrature"] = sp.simplify(py - (2 + sp.I * (z - 1 / z)) / 4) == 0
    m = sp.symbols("m", integer=True)
    identities["integer_phase_period"] = sp.simplify(sp.exp(-2 * sp.pi * sp.I * m)) == 1
    require(all(identities.values()), "An exact identity failed")

    denominator_lcm = lcm(*(fraction[1] for fraction in protocol["rationalMenu"]["s"]))
    require(denominator_lcm == protocol["rationalMenu"]["denominatorLCM"], "Wrong rational menu period")
    for numerator, denominator in protocol["rationalMenu"]["s"]:
        require((denominator_lcm * numerator) % denominator == 0, "Alias is not exact on the menu")

    branch_count = 0
    maximum_error = 0.0
    exact_tables = {}
    for panel in result["allPanels"]:
        expected = exact_panel(panel)
        actual = panel["allBranches"]
        require(len(actual) == len(expected), "An outcome branch was omitted")
        require(sum(row[1] for row in expected) == 1, "Exact instrument is incomplete")
        weights = []
        for observed, (outcomes, weight, first_weight) in zip(actual, expected, strict=True):
            require(observed["outcomes"] == outcomes, "Wrong branch order or label")
            weights.append(weight)
            error = abs(observed["probability"] - float(weight))
            maximum_error = max(maximum_error, error)
            require(error < tolerance, "Runtime differs from exact native-code oracle")
            journal = observed["journal"]
            require(len(journal) == len(outcomes), "Read journal was truncated")
            for sequence, record in enumerate(journal):
                require(record["sequence"] == sequence and record["operation"] == "read"
                        and record["outcome"] == outcomes[sequence], "Malformed read journal")
                final = sequence == len(journal) - 1
                correct_weight = weight if final else first_weight
                require(abs(record["probability"] - float(correct_weight)) < tolerance,
                        "Record lost absolute probability")
                denominator = first_weight if final and panel["launch"] else sp.Integer(1)
                conditional = record["conditionalProbability"]
                if denominator == 0:
                    require(conditional is None, "Impossible branch has a fabricated conditional probability")
                else:
                    require(abs(conditional - float(correct_weight / denominator)) < tolerance,
                            "Conditional probability differs from branch law")
                expected_setting = "flux" if not final or panel["readout"] == "Z" else "phase"
                require(record["setting"] == expected_setting, "Wrong observed setting")
            branch_count += 1
        exact_tables[panel["id"]] = weights

    def tv(a, b):
        return sp.simplify(sum(abs(x - y) for x, y in zip(exact_tables[a], exact_tables[b], strict=True)) / 2)

    require(tv("half-booking-quadrature-k0", "half-booking-quadrature-k1") == 1,
            "Half-booking quadrature does not distinguish the two declared lifts")
    require(tv("half-booking-flux-blind-control-k0", "half-booking-flux-blind-control-k1") == 0,
            "Flux-only half-booking control should be blind")
    require(tv("quiet-midpoint-k0", "quiet-midpoint-k1") == 1, "Quiet lifts are not separated")
    require(sp.simplify(tv("rational-held-k0", "rational-held-k6")
                        - (sp.sqrt(6) + sp.sqrt(2)) / 4) == 0, "Wrong rational held-out prediction")
    for row in result["rationalMenu"]["comparisons"]:
        require(tv(*row["panels"]) == 0, "Rational-menu aliases differ exactly")
    require(branch_count == result["summary"]["retainedBranches"], "Wrong retained branch count")
    summary = {"schema": "ldc.continuation-discriminator.exact-verification.v1", "passed": True,
               "checkerSha256": sha256(Path(__file__).read_bytes()).hexdigest(),
               "resultsSha256": sha256((HERE / "continuation_results.json").read_bytes()).hexdigest(),
               "sympyVersion": sp.__version__, "symbolicIdentities": identities,
               "panels": len(result["allPanels"]), "completeBranchesChecked": branch_count,
               "maximumRuntimeProbabilityError": maximum_error,
               "halfBookingQuadratureTV": "1", "halfBookingFluxTV": "0",
               "quietMidpointTV": "1", "rationalHeldTV": "(sqrt(6)+sqrt(2))/4",
               "scope": "Exact symbolic algebra and independent complete-record reconstruction; not a Lean proof or a new detector acquisition."}
    if args.record:
        (HERE / "continuation_exact_verification.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
