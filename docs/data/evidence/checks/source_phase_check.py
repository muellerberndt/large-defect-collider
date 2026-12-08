#!/usr/bin/env python3
"""E21: the declared source-dependent phase protocol on native enrolled carriers.

Every local record write is one observer tick. This declared extension
changes the phase per recorded ADVANCE write and leaves the number of ticks
in a matched protocol unchanged. Native wiring, enrollment and strict receiver locations of
the registered preparations come from native_cohort_export.mjs and the
pinned Collider modules of commit 1b9758b. The source mass word, radial
addresses, the coupling G and the phase law are declared design inputs.
Density matrices below are conditional predictors for the local outcomes of
named observers; the check assigns no global physical state. The seeded outcome streams are simulator-generated
observations under the declared instrument law.

Run from a clone of the Collider:
    python3 docs/data/evidence/checks/source_phase_check.py --output replay.json
Dependencies: Python 3.10+, NumPy, Node.js 22+.
"""
from __future__ import annotations

import argparse
from collections import deque
from fractions import Fraction
import hashlib
import importlib.util
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

HERE = Path(__file__).resolve().parent
EXPORT = HERE / "native_cohort_export.mjs"
I = np.eye(2, dtype=complex)
X = np.array([[0, 1], [1, 0]], dtype=complex)
Y = np.array([[0, -1j], [1j, 0]], dtype=complex)
RHO_PLUS = (I + X) / 2
OMEGA_H = math.pi / 2
RADII = (Fraction(1), Fraction(25, 12))
SOURCE_MASS = Fraction(3, 8)


def helper():
    spec = importlib.util.spec_from_file_location("pinned_modules", HERE / "pinned_modules.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def graph(topology, row):
    n = topology["owners"]
    peers, back, offered = (topology["peers"], topology["back"], row["offered"])
    adjacency = [[] for _ in range(n)]
    for a in range(n):
        for s in range(3):
            b, t = peers[3 * a + s], back[3 * a + s]
            assert peers[3 * b + t] == a
            if offered[a] & (1 << s) and offered[b] & (1 << t):
                adjacency[a].append(b)
        adjacency[a].sort()
    return adjacency


def distances(adjacency, source):
    """Independent breadth-first reference, not used to dispatch packets."""
    distance = [-1] * len(adjacency)
    distance[source] = 0
    queue = deque([source])
    while queue:
        a = queue.popleft()
        for b in adjacency[a]:
            if distance[b] < 0:
                distance[b] = distance[a] + 1
                queue.append(b)
    return distance


def propagate(adjacency, source, packet):
    """Immutable predecessor rounds; a message traverses at most one edge."""
    memory = [None] * len(adjacency)
    memory[source] = packet
    arrivals = [-1] * len(adjacency)
    arrivals[source] = 0
    parents = [-1] * len(adjacency)
    rounds = 0
    while True:
        old = tuple(memory)
        writes = []
        for a, neighbours in enumerate(adjacency):
            if old[a] is not None:
                continue
            suppliers = [b for b in neighbours if old[b] is not None]
            if suppliers:
                b = min(suppliers)
                writes.append((a, b, old[b]))
        if not writes:
            break
        rounds += 1
        for a, b, word in writes:
            assert old[a] is None and old[b] == packet
            memory[a], arrivals[a], parents[a] = word, rounds, b
    return memory, arrivals, parents, rounds


def shell_lapse(radius, enclosed_mass, coupling=Fraction(1)):
    """Solve the declared vacuum shell balance r(1-f)=2Gm, exactly."""
    radius, enclosed_mass = Fraction(radius), Fraction(enclosed_mass)
    if radius <= 0 or enclosed_mass < 0 or coupling < 0:
        raise ValueError("positive radius and nonnegative source/coupling required")
    f = (radius - 2 * coupling * enclosed_mass) / radius
    if f <= 0:
        raise ValueError("station is outside the specified static exterior")
    return f


def phase_gate(theta):
    # exp(-i theta Z/2): |+> has <X>=cos(theta), <Y>=sin(theta).
    return np.diag([np.exp(-0.5j * theta), np.exp(0.5j * theta)])


def read_pair(rho):
    return [float(np.trace(((I + axis) / 2) @ rho).real) for axis in (X, Y)]


def phase_from_reads(probabilities):
    x, y = (2 * p - 1 for p in probabilities)
    if x == 0 and y == 0:
        raise ValueError("zero contrast")
    return math.atan2(y, x)


def feedback_history(theta):
    """A read selects the next instruction and updates its conditional state."""
    gate = phase_gate(theta)
    rho = gate @ RHO_PLUS @ gate.conj().T
    branches = []
    for sign in (1, -1):
        px = (I + sign * X) / 2
        first = px @ rho @ px
        # A mismatch against the prepared +X reference selects ADVANCE.
        command = "hold" if sign == 1 else "advance"
        correction = I if command == "hold" else gate
        continuation = correction @ first @ correction.conj().T
        for second in (1, -1):
            py = (I + second * Y) / 2
            final = py @ continuation @ py
            weight = float(np.trace(final).real)
            assert weight >= -2e-15
            analytic = ((1 + math.cos(theta)) / 4 if sign == 1 else
                        (1 - math.cos(theta)) * (1 - second*math.sin(theta)) / 4)
            assert abs(weight - analytic) < 2e-14
            branches.append({
                "record": [f"X={sign:+d}", f"controller={command}", f"Y={second:+d}"],
                "local_journal": [
                    {"tick": 1, "write": "prepare_plus"},
                    {"tick": 2, "write": "advance_phase"},
                    {"tick": 3, "write": "X_outcome", "value": sign},
                    {"tick": 4, "write": "controller", "value": command},
                    {"tick": 5, "write": "Y_outcome", "value": second},
                ],
                "probability": max(0.0, weight),
            })
    assert abs(sum(b["probability"] for b in branches) - 1) < 2e-14
    return branches


def local_receipts(delivery, owners):
    memory, arrivals, _, _ = delivery
    return tuple((arrivals[a], memory[a]) for a in owners)


def accepted_mass(receipts, current_round):
    """Only two identical, delivered epoch-1 words can activate the pair."""
    if any(word is None or arrival < 0 or arrival > current_round
           for arrival, word in receipts):
        return None
    left, right = (word for _, word in receipts)
    if left != right or left[0] != 1:
        return None
    return Fraction(left[1])


def clock_trace(receipts, radius, end_round, coupling=Fraction(1)):
    rho = RHO_PLUS.copy()
    trace = [{"round": 0, "local_tick": 1, "committed_record": "prepare_plus",
              "source_received": accepted_mass(receipts, 0) is not None,
              "probabilities_X_Y": read_pair(rho)}]
    for tick in range(1, end_round + 1):
        known_mass = accepted_mass(receipts, tick)
        f = shell_lapse(radius, Fraction(0) if known_mass is None else known_mass, coupling)
        theta = OMEGA_H * math.sqrt(float(f))
        u = phase_gate(theta)
        rho = u @ rho @ u.conj().T
        trace.append({"round": tick, "local_tick": tick + 1,
                      "committed_record": "advance_phase_with_received_epoch",
                      "source_received": known_mass is not None,
                      "accepted_mass": str(known_mass) if known_mass is not None else None,
                      "probabilities_X_Y": read_pair(rho)})
    return trace


def finite_error_control(theta_a, theta_b, error=1e-6):
    beta = math.asin(2 * math.sqrt(2) * error)
    assert all(beta < theta < math.pi - beta for theta in (theta_a, theta_b))
    enclosure = [(theta_b - beta) / (theta_a + beta),
                 (theta_b + beta) / (theta_a - beta)]
    ideals = [read_pair(phase_gate(t) @ RHO_PLUS @ phase_gate(t).conj().T)
              for t in (theta_a, theta_b)]
    checked = 0
    for mask in range(16):
        noisy = [[p + error * (1 if mask & (1 << (2*i+j)) else -1)
                  for j, p in enumerate(probs)] for i, probs in enumerate(ideals)]
        ratio = phase_from_reads(noisy[1]) / phase_from_reads(noisy[0])
        assert enclosure[0] <= ratio <= enclosure[1]
        checked += 1
    return {"assumed_uniform_probability_error": error, "angle_error_bound": beta,
            "ratio_interval": enclosure, "extreme_error_patterns_checked": checked,
            "interpretation": "deterministic error contract, not a shot confidence interval"}


def observed_comparison(adjacency, chosen, source_delivery, level, trial_arm):
    """Local outcome records are exchanged before the comparison is computed.

    Each fresh cohort trial writes PREPARE, ADVANCE and OUTCOME: three
    local ticks. The packet receipt and summary add one write each.
    Packed outcomes plus this fixed grammar retain the full trial journal.
    """
    trials = 25000
    failure_probability = .01
    error = math.sqrt(math.log(8/failure_probability)/(2*trials))
    beta = math.asin(2*math.sqrt(2)*error)
    summaries = []
    records = []
    receiver_angles = []
    for index, (pair, radius) in enumerate(zip(chosen, RADII)):
        receipts = local_receipts(source_delivery, pair["owners"])
        activation = max(arrival for arrival, _ in receipts)
        mass = accepted_mass(receipts, activation)
        if mass is None:
            raise ValueError("Trial preparation requires a matching source receipt at both endpoints")
        theta = OMEGA_H * math.sqrt(float(shell_lapse(radius, mass)))
        receiver_angles.append(theta)
        u = phase_gate(theta)
        predicted = read_pair(u @ RHO_PLUS @ u.conj().T)
        seed = 202612080000 + level*100 + index*10 + trial_arm
        rng = np.random.default_rng(seed)
        outcomes = [rng.random(trials) < p for p in predicted]
        hits = [int(x.sum()) for x in outcomes]
        empirical = [x/trials for x in hits]
        assert max(abs(a-b) for a,b in zip(empirical,predicted)) <= error
        phase = phase_from_reads(empirical)
        summary = {"owner": pair["owners"][0], "radius": str(radius),
                   "trials_per_quadrature": trials, "hits_X_Y": hits,
                   "phase_from_recorded_counts": phase,
                   "local_tick_increment": 6*trials+2,
                   "native_journal_ticks_before_extension":
                       max(distances(adjacency,pair["owners"][0]))+2}
        summary["local_tick_after_summary"] = (summary["native_journal_ticks_before_extension"]
                                                + summary["local_tick_increment"])
        envelope = ("measurement_summary", json.dumps(summary, sort_keys=True))
        received, arrivals, _, _ = propagate(adjacency, summary["owner"], envelope)
        assert received[0] == envelope
        # The comparison process reads only the delivered summary.
        summaries.append(json.loads(received[0][1]))
        records.append({"receiver_owners": pair["owners"], "seed": seed,
                        "source_word": receipts[0][1], "activation_round": activation,
                        "source_receipt_tick": 1,
                        "trial_journal_grammar": ["prepare_plus", "advance_phase", "read_outcome"],
                        "packed_outcome_bits_hex_X_Y": [np.packbits(x).tobytes().hex() for x in outcomes],
                        "summary": summary, "summary_arrival_rounds_at_owner_0": arrivals[0]})
    a, b = (x["phase_from_recorded_counts"] for x in summaries)
    assert all(beta < angle < math.pi - beta for angle in (a, b))
    interval = [(b-beta)/(a+beta), (b+beta)/(a-beta)]
    command = "rephase_B" if not interval[0] <= 1 <= interval[1] else "hold"
    correction = a-b if command == "rephase_B" else 0.0
    theta_a, theta_b = receiver_angles
    correction_packet = ("comparison_command", command, float(correction))
    received, _, _, _ = propagate(adjacency, 0, correction_packet)
    assert received[chosen[1]["owners"][0]] == correction_packet
    rephased_gate = phase_gate(theta_b + received[chosen[1]["owners"][0]][2])
    continuation = read_pair(rephased_gate @ RHO_PLUS @ rephased_gate.conj().T)
    assert command == ("rephase_B" if theta_a != theta_b else "hold")
    if theta_a != theta_b:
        assert abs(theta_b+correction-theta_a) <= 2*beta
    assert summaries[0]["local_tick_increment"] == summaries[1]["local_tick_increment"]
    assert interval[0] <= theta_b/theta_a <= interval[1]
    return {"kind": "seeded simulator outcome records, not external detector acquisition",
            "trials_per_quadrature": trials, "records": records,
            "matched_local_write_count": 6*trials+2,
            "matched_record_tick_increment_ratio_B_over_A": 1.0,
            "phase_per_advance_tick_ratio_from_exchanged_records": b/a,
            "joint_probability_error_contract": {"failure_probability": failure_probability,
                "independent_declared_outcome_law": True, "hoeffding_uniform_error": error,
                "ratio_interval": interval},
            "comparison_journal": [
                {"tick": 1, "write": "receive_A_summary"},
                {"tick": 2, "write": "receive_B_summary"},
                {"tick": 3, "write": "compare_phase_frequencies", "interval": interval},
                {"tick": 4, "write": "choose_next_program", "command": command},
            ],
            "delivered_correction_angle": correction,
            "later_Y_hit_probability_after_chosen_program": continuation[1]}


def execute(topology, row):
    adjacency = graph(topology, row)
    source = 0
    expected = distances(adjacency, source)
    source_on = propagate(adjacency, source, (1, str(SOURCE_MASS)))
    source_off = propagate(adjacency, source, (1, "0"))
    altered = propagate(adjacency, source, (1, "1/8"))
    _, arrivals, _, rounds = source_on
    assert arrivals == expected == source_off[1] == altered[1]
    candidates = [p for p in row["strict_pairs"]
                  if all(arrivals[a] > 0 for a in p["owners"])]
    candidates.sort(key=lambda p: (max(arrivals[a] for a in p["owners"]), p["owners"]))
    assert len(candidates) >= 2, "need two reached strict receiver codes"
    chosen = [candidates[0], next(p for p in candidates[1:]
              if not set(p["owners"]) & set(candidates[0]["owners"]))]
    # A code can change its phase only when both endpoint memories carry the epoch.
    activations = [max(arrivals[a] for a in p["owners"]) for p in chosen]
    end_round = max(activations) + 8
    traces = []
    zero_increments = []
    controls = []
    for index, (pair, activation, radius) in enumerate(zip(chosen, activations, RADII)):
        on = local_receipts(source_on, pair["owners"])
        off = local_receipts(source_off, pair["owners"])
        other = local_receipts(altered, pair["owners"])
        zero = clock_trace(off, radius, end_round)
        sourced = clock_trace(on, radius, end_round)
        uncoupled = clock_trace(on, radius, end_round, coupling=Fraction(0))
        changed = clock_trace(other, radius, end_round)
        # Keep all addresses, schedules and gates fixed. Vary only what arrives.
        missing = clock_trace((on[0], (-1, None)), radius, end_round)
        disagree = clock_trace((on[0], other[1]), radius, end_round)
        wrong_epoch = clock_trace(tuple((t, (2, word[1])) for t, word in on), radius, end_round)
        for trace in (missing, disagree, wrong_epoch):
            assert all(not record["source_received"] for record in trace)
            assert [r["probabilities_X_Y"] for r in trace] == [r["probabilities_X_Y"] for r in zero]
        assert all(r.get("accepted_mass") == "1/8" for r in changed[activation:])
        assert changed[activation]["probabilities_X_Y"] != sourced[activation]["probabilities_X_Y"]
        assert changed[activation]["probabilities_X_Y"] != zero[activation]["probabilities_X_Y"]
        for tick in range(activation):
            assert sourced[tick]["probabilities_X_Y"] == zero[tick]["probabilities_X_Y"]
        for tick in range(end_round + 1):
            assert uncoupled[tick]["probabilities_X_Y"] == zero[tick]["probabilities_X_Y"]
        # Estimate the late increment from two consecutive local quadrature records.
        phases = [complex(2*r["probabilities_X_Y"][0]-1, 2*r["probabilities_X_Y"][1]-1)
                  for r in sourced]
        measured = np.angle(phases[-1] * phases[-2].conjugate())
        zero_phases = [complex(2*r["probabilities_X_Y"][0]-1,
                               2*r["probabilities_X_Y"][1]-1) for r in zero]
        zero_increment = float(np.angle(zero_phases[-1] * zero_phases[-2].conjugate()))
        zero_increments.append(zero_increment)
        assert abs(zero_increment - OMEGA_H) < 3e-14
        theta = OMEGA_H * math.sqrt(float(shell_lapse(radius, accepted_mass(on, end_round))))
        analytic_theta = OMEGA_H * math.sqrt(float(shell_lapse(radius, SOURCE_MASS)))
        assert abs(measured - theta) < 3e-14 and abs(theta - analytic_theta) < 3e-14
        altered_phase = ((activation - 1) * OMEGA_H +
                         OMEGA_H * math.sqrt(1 - 1 / (4 * float(radius))))
        analytic_altered = [(1 + math.cos(altered_phase)) / 2,
                            (1 + math.sin(altered_phase)) / 2]
        assert max(abs(x-y) for x,y in zip(changed[activation]["probabilities_X_Y"],
                                           analytic_altered)) < 3e-14
        assert abs(measured - OMEGA_H) > .1
        traces.append({"clock": index, "owners": pair["owners"],
                       "radius": str(radius), "activation_round": activation,
                       "source_off": zero, "source_on": sourced,
                       "measured_late_phase_increment": float(measured),
                       "feedback_branches_source_off": feedback_history(OMEGA_H),
                       "feedback_branches_source_on": feedback_history(theta)})
        controls.append({"no_response_before_local_receipt": True,
                         "coupling_off_quadratures_equal_source_off": True,
                         "missing_second_receipt_keeps_reference_phase": True,
                         "conflicting_payloads_keep_reference_phase": True,
                         "unexpected_epoch_keeps_reference_phase": True,
                         "altered_source_word": other[0][1],
                         "source_on_X_Y_at_activation": sourced[activation]["probabilities_X_Y"],
                         "source_off_X_Y_at_activation": zero[activation]["probabilities_X_Y"],
                         "altered_source_X_Y_at_activation": changed[activation]["probabilities_X_Y"]})
    ratio = traces[1]["measured_late_phase_increment"] / traces[0]["measured_late_phase_increment"]
    assert abs(ratio - 8/5) < 3e-14
    shuffled_increments = []
    for pair, radius in zip(chosen, reversed(RADII)):
        shuffled_trace = clock_trace(local_receipts(source_on, pair["owners"]), radius, end_round)
        phases = [complex(2*r["probabilities_X_Y"][0]-1,
                          2*r["probabilities_X_Y"][1]-1) for r in shuffled_trace]
        shuffled_increments.append(float(np.angle(phases[-1]*phases[-2].conjugate())))
    shuffled_ratio = shuffled_increments[1] / shuffled_increments[0]
    assert abs(shuffled_ratio - 5/8) < 1e-14 and abs(shuffled_ratio - ratio) > .9
    source_off_ratio = zero_increments[1] / zero_increments[0]
    assert abs(source_off_ratio - 1) < 2e-14
    return {"level": row["level"], "seed": row["seed"], "source_owner": source,
            "owners": topology["owners"], "reached_owners": sum(a >= 0 for a in arrivals),
            "source_message_completion_round": rounds,
            "all_arrivals_equal_independent_graph_distance": True,
            "phase_per_advance_tick_ratio_B_over_A": ratio,
            "source_off_phase_ratio": source_off_ratio,
            "radius_shuffle_ratio": shuffled_ratio,
            "wrong_radius_association_fails_reference_test": True,
            "controls": controls, "clocks": traces,
            "observer_record_comparison_source_off": observed_comparison(adjacency, chosen, source_off, row["level"], 0),
            "observer_record_comparison_source_on": observed_comparison(adjacency, chosen, source_on, row["level"], 1)}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--output", type=Path, help="write the receipt to this file")
    pins = helper()
    pins.add_arguments(parser)
    args = parser.parse_args()
    with TemporaryDirectory(prefix="ldc-source-phase-") as temporary:
        native = Path(temporary) / "native"
        pins.materialize(pins.LAW_COMMIT, pins.LAW_MODULES, native,
                         ldc_root=args.ldc_root, pinned_dir=args.pinned_dir)
        export = Path(temporary) / "native-cohort.json"
        pins.run_node(EXPORT, "--native-dir", native, "--output", export)
        raw = export.read_bytes()
    data = json.loads(raw)
    assert data["source"] == pins.source_record(pins.LAW_COMMIT, pins.LAW_MODULES)
    topology = {t["level"]: t for t in data["topologies"]}
    # Registered principal preparations: the protocol is graph-uniform, and this
    # deterministic witness makes no ensemble statistic or acquired-shot claim.
    selected = [r for r in data["rows"] if str(r["seed"]) == "2026120113"]
    assert sorted(r["level"] for r in selected) == [1, 3, 4]
    results = [execute(topology[r["level"]], r) for r in selected]
    report = {
        "schema": "ldc.evidence.source-phase-protocol.v1",
        "scope": "Local record writes are ticks. Explicit source-memory/radial-balance/phase coupling changes phase per advance tick; matched record-count ratio stays one. Local outcomes are exchanged and select a later program. No global physical clock or global spacetime state is assumed.",
        "export_sha256": hashlib.sha256(raw).hexdigest(),
        "native_source": data["source"],
        "design": {"source_mass": str(SOURCE_MASS), "G": "1", "Lambda": "0",
                   "radial_balance": "r*(1-f)=2*G*M",
                   "receiver_radii": [str(r) for r in RADII],
                   "phase_advance": "theta=Omega*h*sqrt(f)", "Omega_h": OMEGA_H,
                   "tick": "one committed local record write",
                   "scheduler_round": "computational dispatch only, not physical time",
                   "source_word_transport": "one existing enrolled edge per immutable predecessor round",
                   "observer_feedback": "X mismatch selects ADVANCE instead of HOLD before Y read"},
        "exact_reference": {"phase_factors": ["1/2", "4/5"],
                            "phase_per_advance_tick_ratio": "8/5",
                            "matched_record_tick_ratio": "1",
                            "source_off_phase_ratio": "1", "shuffled_phase_ratio": "5/8"},
        "finite_precision": finite_error_control(math.pi/4, 2*math.pi/5),
        "runs": results,
        "all_checks_passed": True,
        "script_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "export_script_sha256": hashlib.sha256(EXPORT.read_bytes()).hexdigest(),
    }
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({"all_checks_passed": True,
                      "runs": [{k: r[k] for k in ("level", "reached_owners", "phase_per_advance_tick_ratio_B_over_A")}
                               for r in results]}, indent=2))


if __name__ == "__main__":
    main()
