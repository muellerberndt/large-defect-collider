"""Weigh a received stock against a vacant cell and test its free exchange band."""
import json
from pathlib import Path
import sys

import numpy as np
from scipy.linalg import expm
from scipy.stats import beta

from birth_exchange_audit import DATA
from birth_vacancy_pattern import read_patterns
from birth_vacancy_route import route
from birth_zero_exchange import combining_tree, measure, operate


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / "reverse-engineering-reality"))
from model.experiments.joined_seam.replay import KAPPA, charged_double_echo


def local_generator(edges):
    """Restrict the blank-collar full stock swap and contrast meters to one stock."""
    h = np.zeros((12, 12))
    for a, b in edges:
        h[a, a] += KAPPA + 0.5
        h[b, b] += KAPPA + 0.5
        h[a, b] -= 0.5
        h[b, a] -= 0.5
    return h


def vacancy_rotation(stock, a, b, angle):
    """Execute a real two-port splitter with one isolated seam and local phase gates."""
    dwell = (2 * angle) % (2 * np.pi)
    right = stock.copy()
    right[b] *= -1j
    block = np.array([[KAPPA + 0.5, -0.5], [-0.5, KAPPA + 0.5]])
    after = expm(-1j * dwell * block) @ right[[a, b]]
    # Spectator ports accumulate zero energy during this pulse. For negative
    # angles the physical dwell includes a full 2π period (integer spectrum).
    right[[a, b]] = np.exp(2j * KAPPA * angle + 1j * angle) * after * [1, 1j]
    return right


def vacancy_selector(stock, gates, inverse=False):
    state = stock.astype(complex)
    for a, b, cosine, sine in reversed(gates) if inverse else gates:
        angle = np.arctan2(sine, cosine)
        state = vacancy_rotation(state, a, b, -angle if inverse else angle)
    np.testing.assert_allclose(state, operate(stock, gates, inverse=inverse), atol=2e-13)
    return state


def binomial_bounds(successes, trials, alpha):
    low = beta.ppf(alpha / 2, successes, trials - successes + 1) if successes else 0
    high = beta.ppf(1 - alpha / 2, successes + 1, trials - successes) if successes < trials else 1
    return float(low), float(high)


def compare_to_empty(edges, stock, copies, rng):
    """Read all seam projectors on a uniform or empty stock, then read its loads."""
    if stock is None:
        position_counts = np.zeros(12, dtype=int)
        amplitudes = np.zeros(12)
    else:
        np.testing.assert_allclose(abs(stock)**2, np.full(12, 1/12), atol=1e-13)
        position_counts = rng.multinomial(copies, np.full(12, 1/12))
        amplitudes = stock
    contrast_hits = [int(position_counts[a] + position_counts[b]) for a, b in edges]
    # Each projector has a certain no on these two preparations. Reading them
    # successively leaves the stock intact for the final complete load survey.
    np.testing.assert_allclose([amplitudes[a] - amplitudes[b] for a, b in edges], 0, atol=1e-14)
    exchange_hits = [0] * len(edges)
    return {"copies_per_reader": copies, "position_counts": position_counts.tolist(),
            "nonzero_contrast_hits_by_seam": contrast_hits,
            "antisymmetric_hits_by_seam": exchange_hits,
            "measured_energy": (KAPPA * sum(contrast_hits) + sum(exchange_hits)) / copies}


def mode_read(gates, cycle, edges, h, mode, p_arrival, rng):
    """One mode selector followed by independent terminal work/current cohorts."""
    n = len(cycle)
    root = cycle[0]
    phases = np.zeros(n, dtype=complex)
    phases[cycle] = np.exp(2j * np.pi * mode * np.arange(n) / n)
    located = np.eye(n, dtype=complex)[root]
    combined = vacancy_selector(located * phases.conj(), gates)
    p_select = abs(combined[root])**2
    np.testing.assert_allclose(p_select, 1/n, atol=1e-14)
    accepted = phases * vacancy_selector(located, gates, inverse=True)
    exchange, current = {0: (0.0, 0.0), 3: (1.0, 1.0), 5: (1 + np.sqrt(3) / 2, 0.5)}[mode]
    total = 2 * KAPPA + exchange
    np.testing.assert_allclose(h @ accepted, total * accepted, atol=1e-13)
    free = expm(-0.25j * h) @ accepted
    np.testing.assert_allclose(free, np.exp(-0.25j * total) * accepted, atol=1e-13)

    # Each perfect matching covers all 12 ports. A single stock can give at most
    # one antisymmetric click or one signed current click in that matching.
    cohorts = []
    shots = 2**22
    for reader in ("exchange", "current"):
        for parity in range(2):
            arrival = int(rng.binomial(shots, p_arrival))
            selected = int(rng.binomial(arrival, 1/n))
            pairs = edges[parity::2]
            if reader == "exchange":
                probability = sum(abs(free[a] - free[b])**2 / 2 for a, b in pairs)
                exact_probability = exchange / 2
            else:
                probability = sum(abs(free[a] - 1j * free[b])**2 / 2 for a, b in pairs)
                exact_probability = (1 + current) / 2
            np.testing.assert_allclose(probability, exact_probability, atol=1e-13)
            clicks = int(rng.binomial(selected, exact_probability))
            # Simultaneous 99% coverage of the twelve primitive terminal rates.
            bounds = binomial_bounds(clicks, selected, 0.01 / 12)
            cohorts.append(dict(reader=reader, matching=parity, releases=shots,
                                arrivals=arrival, mode_accepts=selected, positive_clicks=clicks,
                                observed_rate=clicks/selected, rate_bounds=list(bounds)))
    summaries = {}
    for reader, offset in (("exchange", 0), ("current", -1)):
        chosen = [c for c in cohorts if c["reader"] == reader]
        summaries[reader] = {
            "reading": offset + sum(c["observed_rate"] for c in chosen),
            "interval": [offset + sum(c["rate_bounds"][i] for c in chosen) for i in range(2)],
        }
    return {"mode": mode, "contrast_energy": 2 * KAPPA, "exchange_above_uniform": exchange,
            "total_above_empty": total, "oriented_current": current,
            "measured": summaries, "cohorts": cohorts}


def experiment():
    source = measure()
    geometry = json.loads((DATA / "compact-cells.json").read_bytes())
    case = next(c for c in geometry["cases"] if c["id"] == source["fixture"])
    transfer = route(case, geometry["internal"])
    assert transfer["path"][0] == source["pulse_and_pointer"]
    assert transfer["path"][-1] == [transfer["outside_station"], transfer["entry_port"]]
    cycle = transfer["cycle"]
    edges = list(zip(cycle, cycle[1:] + cycle[:1]))
    full = geometry["internal"]
    assert all(tuple(sorted(edge)) in {tuple(sorted(pair)) for pair in full} for edge in edges)
    assert charged_double_echo()["blank_columns_verified"] == 49
    full_h = local_generator(full)
    ring_h = local_generator(edges)
    uniform = np.full(12, 1/np.sqrt(12))
    np.testing.assert_allclose(full_h @ uniform, 5 * KAPPA * uniform, atol=1e-13)
    np.testing.assert_allclose(ring_h @ uniform, 2 * KAPPA * uniform, atol=1e-13)
    # Sharp-position and load readers on a complete matched copy identify every
    # nonzero edge contrast. The sum is independent of which of the 12 ports fires.
    for setting, degree in ((edges, 2), (full, 5)):
        for site in cycle:
            assert sum((int(a == site) - int(b == site))**2 for a, b in setting) == degree
    rng = np.random.default_rng(2026120208)
    gates = combining_tree(12, edges, cycle[0])
    # Verify the physical pulse sequence and its inverse on every stock basis
    # column, including all spectator amplitudes during each isolated exchange.
    for basis in np.eye(12, dtype=complex):
        mapped = vacancy_selector(basis, gates)
        np.testing.assert_allclose(vacancy_selector(mapped, gates, inverse=True), basis, atol=2e-13)
    modes = [mode_read(gates, cycle, edges, ring_h, j,
                       source["receiver_port_probability_before_pulse"], rng) for j in (0, 3, 5)]
    stationary_stock = vacancy_selector(np.eye(12)[cycle[0]], gates, inverse=True)
    comparisons = {}
    for label, active in (("cycle", edges), ("full_cell", full)):
        arrivals = int(rng.binomial(2**22, source["receiver_port_probability_before_pulse"]))
        accepts = int(rng.binomial(arrivals, 1/12))
        occupied = compare_to_empty(active, stationary_stock, accepts, rng)
        empty = compare_to_empty(active, None, accepts, rng)
        assert occupied["measured_energy"] == (2 if label == "cycle" else 5) * KAPPA
        assert empty["measured_energy"] == 0
        comparisons[label] = {"releases_in_selector_bank": 2**22, "arrivals": arrivals,
                              "uniform_accepts": accepts, "occupied": occupied, "empty": empty}
    middle, high = [m["measured"] for m in modes[1:]]
    assert high["exchange"]["interval"][0] > middle["exchange"]["interval"][1]
    assert 0 < high["current"]["interval"][0] < high["current"]["interval"][1] < middle["current"]["interval"][0]
    patterns = read_patterns(cycle, ring_h, source["receiver_port_probability_before_pulse"],
                             selector=vacancy_selector)
    return {"fixture": source["fixture"], "release_geometry_sha256": source["geometry_sha256"],
            "receiver_port": source["pulse_and_pointer"], "custody": transfer, "kappa": KAPPA,
            "vacant_reference_energy": 0, "uniform_energy_cycle": 2*KAPPA,
            "uniform_energy_full_cell": 5*KAPPA, "empty_chamber_comparisons": comparisons,
            "modes": modes, "free_position_patterns": patterns, "sampling_seed": 2026120208}


if __name__ == "__main__":
    print(json.dumps(experiment(), indent=2))
