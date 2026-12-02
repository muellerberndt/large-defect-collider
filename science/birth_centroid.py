"""Clock the signed displacement of the original stock on three surveyed cycles."""

import json
from hashlib import sha256
from math import factorial

import numpy as np
from scipy.linalg import expm
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import laplacian
from scipy.sparse.linalg import expm_multiply

from birth_exchange_audit import DATA, graph
from birth_zero_exchange import operate


def original_arrival(case, internal, receiver):
    """Run the original four-exposure free birth before the first occupancy read."""
    size, edges = graph(case, internal, radius=5)
    u, v = np.asarray(edges).T
    adjacency = coo_matrix((np.ones(2 * len(u)), (np.r_[u, v], np.r_[v, u])),
                           shape=(size, size))
    generator = laplacian(adjacency).tocsr() / 2
    stock = np.zeros(size, dtype=complex)
    first = case["source"]["gateway"]
    second = 12 * case["partner_cell"] + case["partner"]["gateway"]
    stock[[first, second]] = [1 / np.sqrt(2), -1 / np.sqrt(2)]
    lookup = {cell["offset"]: 12 * i for i, cell in enumerate(case["cells"])}
    index = lookup[receiver[0]] + receiver[1]
    assert index // 12 not in (0, case["partner_cell"]) and stock[index] == 0
    evolved = expm_multiply(-4j * generator, stock)
    assert np.isclose(np.vdot(evolved, evolved), 1)
    return float(abs(evolved[index])**2), lookup, {tuple(sorted(edge)) for edge in edges}


def prepare_envelope(size):
    """Use adjacent splitters on the received stock to make a real sine envelope."""
    width = size // 3
    margin = (size - width) // 2
    root = size // 2
    envelope = np.zeros(size)
    envelope[margin:margin + width] = np.sqrt(2 / (width + 1)) * np.sin(
        np.pi * np.arange(1, width + 1) / (width + 1))
    weights = envelope**2
    gates = []
    # Combine each leaf inward, then run all those splitters backwards from
    # the original occupied port. No other weak-down stock enters the circuit.
    for side in (range(margin, root), range(margin + width - 1, root, -1)):
        for child in side:
            parent = child + 1 if child < root else child - 1
            total = weights[parent] + weights[child]
            gates.append((parent, child, np.sqrt(weights[parent] / total),
                          np.sqrt(weights[child] / total)))
            weights[parent] = total
    located = np.zeros(size, dtype=complex)
    located[root] = 1
    prepared = operate(located, gates, inverse=True)
    np.testing.assert_allclose(prepared, envelope, atol=2e-14)
    np.testing.assert_allclose(operate(prepared, gates), located, atol=2e-14)
    overlap = float(envelope @ np.roll(envelope, -1))
    np.testing.assert_allclose(overlap, np.cos(np.pi / (width + 1)), atol=2e-14)
    return prepared, overlap, margin


def cut_bound(size, margin, time):
    """Bound the speed contribution of unobserved current across the index cut."""
    # The hopping operator has norm ≤1. Terms of order below d=margin cannot
    # reach either cut port from the support. For t≤T<d+1 each endpoint
    # amplitude is bounded by t^d/[d! (1-T/(d+1))]. Integrate their product.
    assert time < margin + 1
    return (size * time**(2 * margin) /
            ((2 * margin + 1) * factorial(margin)**2 * (1 - time / (margin + 1))**2))


def run_cycle(records, receiver, arrival_probability, rng, starts, log_factor):
    size = len(records)
    root = size // 2
    start = records.index(receiver)
    sites = [records[(start - root + j) % size] for j in range(size)]
    assert sites[root] == receiver and len(set(sites)) == size
    x = np.arange(size)
    shift = np.roll(np.eye(size), 1, axis=0)
    h = np.eye(size) - (shift + shift.T) / 2
    times = (0, 1, 2)
    flights = [expm(-1j * t * h) for t in times]
    envelope, overlap, margin = prepare_envelope(size)
    boundary_error = cut_bound(size, margin, times[-1])
    assert sum(abs(envelope[[0, -1]])) == 0
    arms = []
    for half_steps in (0, -1, 1, -2, 2):
        phase = half_steps * np.pi / size
        stock = envelope * np.exp(1j * phase * (x - root))
        drift = overlap * np.sin(phase)
        theory_energy = 1 - overlap * np.cos(phase)
        np.testing.assert_allclose(np.vdot(stock, h @ stock), theory_energy, atol=2e-14)
        quadratures = {}
        for label, value in (("cosine", np.cos(phase)), ("sine", np.sin(phase))):
            count = int(rng.binomial(starts, (1 + value) / 2))
            quadratures[label] = dict(reference_clicks=count, reading=2 * count / starts - 1)
        quadratures["joint_coordinate_error"] = float(np.sqrt(2 * log_factor / starts))

        frames = []
        predicted_means = []
        for time, flight in zip(times, flights):
            arrivals = int(rng.binomial(starts, arrival_probability))
            evolved = flight @ stock
            probabilities = abs(evolved)**2
            counts = rng.multinomial(arrivals, probabilities)
            mean = float(counts @ x / arrivals)
            predicted_means.append(float(probabilities @ x))
            error = (size - 1) * np.sqrt(log_factor / (2 * arrivals))
            # A complete weak-axis survey has one down reading. In each copy
            # its detector reports the original port address listed in sites.
            frames.append(dict(exposure=time, arrivals=arrivals, counts=counts.tolist(),
                               centroid=mean, centroid_error=float(error),
                               cut_port_counts=[int(counts[0]), int(counts[-1])]))
        assert abs((predicted_means[-1] - predicted_means[0]) / times[-1] - drift) <= boundary_error + 1e-13
        velocity = (frames[-1]["centroid"] - frames[0]["centroid"]) / times[-1]
        statistical_error = (frames[0]["centroid_error"] + frames[-1]["centroid_error"]) / times[-1]
        interval = [float(velocity - statistical_error), float(velocity + statistical_error)]
        drift_interval = [interval[0] - boundary_error, interval[1] + boundary_error]
        banks = []
        energy = 0.
        energy_error = 0.
        for parity in (0, 1):
            arrivals = int(rng.binomial(starts, arrival_probability))
            ends = x[parity::2]
            terminal = flights[-1] @ stock
            p_click = np.sum(abs(terminal[ends] - terminal[(ends + 1) % size])**2) / 2
            clicks = int(rng.binomial(arrivals, p_click))
            banks.append(dict(matching=parity, arrivals=arrivals, antisymmetric_clicks=clicks))
            energy += clicks / arrivals
            energy_error += np.sqrt(log_factor / (2 * arrivals))
        arms.append(dict(half_steps=half_steps, nominal_phase=float(phase), phase_meter=quadratures,
                         terminal_positions=frames, measured_centroid_speed=velocity,
                         centroid_speed_interval=interval, signed_drift_interval=drift_interval,
                         expected_drift=float(drift), exact_finite_centroid_speed=(
                             predicted_means[-1] - predicted_means[0]) / times[-1],
                         energy_banks=banks, measured_exchange_energy=float(energy),
                         exchange_energy_interval=[float(energy - energy_error), float(energy + energy_error)],
                         expected_exchange_energy=float(theory_energy)))
    sham, negative1, positive1, negative2, positive2 = arms
    assert sham["centroid_speed_interval"][0] <= 0 <= sham["centroid_speed_interval"][1]
    assert negative1["signed_drift_interval"][1] < 0 < positive1["signed_drift_interval"][0]
    assert negative2["signed_drift_interval"][1] < negative1["signed_drift_interval"][0]
    assert positive2["signed_drift_interval"][0] > positive1["signed_drift_interval"][1]
    response = []
    for lo, hi in ((negative1, positive1), (negative2, positive2)):
        half_difference = (hi["measured_centroid_speed"] - lo["measured_centroid_speed"]) / 2
        a, b = hi["signed_drift_interval"], lo["signed_drift_interval"]
        bounds = [(a[0]-b[1]) / 2, (a[1]-b[0]) / 2]
        response.append(dict(phase=hi["nominal_phase"], measured_half_difference=half_difference,
                             interval=bounds, envelope_corrected_response=half_difference / overlap,
                             corrected_interval=[z / overlap for z in bounds],
                             predicted_corrected_response=float(np.sin(hi["nominal_phase"]))))
    return dict(length=size, sites=[list(s) for s in sites], receiver_index=root,
                support_width=size // 3, amplitude_overlap=overlap, cut_distance=margin,
                speed_error_from_cut=boundary_error, arms=arms, opposed_response=response)


def measure_centroids():
    fixture = 4293383343
    geometry_bytes = (DATA / "compact-cells.json").read_bytes()
    routes_bytes = (DATA / "colour-routes.json").read_bytes()
    geometry = json.loads(geometry_bytes)
    case = next(c for c in geometry["cases"] if c["id"] == fixture)
    routes = sorted((q for q in json.loads(routes_bytes)["routes"] if q["fixture"] == fixture),
                    key=lambda q: q["length"])
    assert [q["length"] for q in routes] == [18, 24, 30]
    sites = [[(p["station"], p["port"]) for p in q["sites"]] for q in routes]
    stations = list(dict.fromkeys(s for s, _ in sites[0]))
    assert len(stations) == 6
    receiver = next(p for p in sites[0] if p[0] == stations[2])
    assert [case["formation"][key] for key in ("source_offset", "partner_offset")] == stations[:2]
    arrival, lookup, actual_edges = original_arrival(case, geometry["internal"], receiver)
    seed = 2026120210
    rng = np.random.default_rng(seed)
    starts = 2**28
    # Three times, two independent seam matchings and two phase-reference
    # quadratures per preparation. Conditional Hoeffding holds for every
    # nonempty herald count; the union covers all routes, signs and shams.
    registers = 3 * 5 * 7
    results = []
    for records in sites:
        assert list(dict.fromkeys(s for s, _ in records)) == stations
        assert receiver in records
        indices = [lookup[s] + p for s, p in records]
        assert all(tuple(sorted(edge)) in actual_edges for edge in zip(indices, indices[1:] + indices[:1]))
        results.append(run_cycle(records, receiver, arrival, rng, starts, np.log(2 * registers / .01)))
    return dict(fixture=fixture, geometry_sha256=sha256(geometry_bytes).hexdigest(),
                routes_sha256=sha256(routes_bytes).hexdigest(), initial_exposures=4,
                receiver=list(receiver), initial_arrival_probability=arrival,
                releases_per_terminal_bank=starts, reference_trials_per_quadrature=starts,
                position_reader="Native port of the sole weak-down reading in a full terminal survey.",
                displacement_unit="One port along the indicated circuit in its declared orientation.",
                time_unit="One homogeneous exchange exposure.",
                energy_reference="All-upper stock on the same occupied circuit.",
                seed=seed, joint_coverage=0.99, bounded_registers=registers, results=results)


if __name__ == "__main__":
    print(json.dumps(measure_centroids(), indent=2, allow_nan=False))
