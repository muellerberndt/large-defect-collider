"""Check the colour-singlet spectroscopy using literal, individually labelled slots.

Run from the collider checkout with the sibling RER Python environment:
../reverse-engineering-reality/.venv/bin/python -B science/quark_spectroscopy_check.py
"""

from itertools import permutations
import json
from math import asin, atan2, ceil, floor, log, pi, sqrt
from pathlib import Path

import numpy as np
from scipy.linalg import eigh
from scipy.sparse import coo_matrix

from conjugate_energy_bound import geometry

RECEIPT = (
    Path(__file__).resolve().parents[2]
    / "reverse-engineering-reality/model/candidate_laws/reciprocal_seam"
    / "v3/particles/standard_model/quark-spectroscopy.json"
)


def relative_addresses(word, length):
    """Select the translate with the red stock on ring slot zero."""
    return tuple((site - word[0]) % length for site in word)


def literal_swaps(length, words, winding, root):
    """Sum actual swaps with the phase from putting the red address back at zero."""
    row_for = {word: row for row, word in enumerate(words)}
    rows, cols, entries = [], [], []
    boundaries = []
    for column, word in enumerate(words):
        occupied = set(word)
        interface_count = 0
        for left in range(length):
            right = (left + 1) % length
            moved = tuple(
                right if site == left else left if site == right else site
                for site in word
            )
            rows.append(row_for[relative_addresses(moved, length)])
            cols.append(column)
            entries.append(root[(-winding * moved[0]) % length])
            interface_count += (left in occupied) != (right in occupied)
        boundaries.append(interface_count)
    swaps = coo_matrix(
        (entries, (rows, cols)), shape=(len(words),) * 2
    ).tocsr()
    assert np.max(np.abs((swaps - swaps.getH()).data), initial=0) < 2e-13
    return swaps, np.array(boundaries), row_for


def parity(permutation):
    inversions = sum(
        left > right
        for slot, left in enumerate(permutation)
        for right in permutation[slot + 1 :]
    )
    return (-1) ** inversions


def exterior_columns(length, stocks, row_for, winding, root):
    """Antisymmetrize the three colour addresses and any weak pair independently."""
    group = [
        (colour + weak, parity(colour) * parity(weak))
        for colour in permutations(range(3))
        for weak in permutations(range(3, stocks))
    ]
    rows, cols, coefficients = [], [], []
    assigned, column_for = set(), {}
    column_count = 0
    for word in row_for:
        if word in assigned:
            continue
        orbit = {}
        for permutation, sign in group:
            permuted = tuple(word[slot] for slot in permutation)
            key = relative_addresses(permuted, length)
            # For even L, an antisymmetric sign is exactly L/2 in root-of-unity units.
            phase = ((length // 2 if sign == -1 else 0) - winding * permuted[0]) % length
            orbit.setdefault(key, set()).add(phase)
        assigned.update(orbit)
        # Inconsistent stabilizer phases cancel this group projection exactly.
        if any(len(phases) > 1 for phases in orbit.values()):
            continue
        for key, phases in orbit.items():
            column_for[key] = column_count
            rows.append(row_for[key])
            cols.append(column_count)
            coefficients.append(root[next(iter(phases))] / np.sqrt(len(orbit)))
        column_count += 1
    lift = coo_matrix(
        (coefficients, (rows, cols)), shape=(len(row_for), column_count)
    ).tocsr()
    np.testing.assert_allclose((lift.getH() @ lift).toarray(), np.eye(column_count), atol=2e-14)
    return lift, column_for


def singlet(length, weak_count, winding=0):
    stocks = 3 + weak_count
    assert length % 2 == 0
    root = np.exp(2j * np.pi * np.arange(length) / length)
    words = [(0, *p) for p in permutations(range(1, length), stocks - 1)]
    swaps, boundaries, row_for = literal_swaps(length, words, winding, root)
    lift, column_for = exterior_columns(length, stocks, row_for, winding, root)
    # Per seam H = 8 times the unequal-load projector + the odd-SWAP projector.
    diagonal = 8 * boundaries + length / 2
    h_lift = lift.multiply(diagonal[:, None]).tocsr() - (swaps @ lift) / 2
    restricted = (lift.getH() @ h_lift).toarray()
    np.testing.assert_allclose(restricted, restricted.conj().T, atol=2e-14)
    energies, vectors = eigh(restricted, subset_by_index=(0, 1))
    ground, next_line = map(float, energies)
    mode = np.asarray(lift @ vectors[:, 0]).ravel()
    residual = np.linalg.norm(diagonal * mode - swaps @ mode / 2 - ground * mode)
    assert residual < 1e-10 and next_line - ground > 0.1
    prob_boundary = float(np.dot(abs(mode) ** 2, boundaries) / length)
    prob_odd = float((1 - np.vdot(mode, swaps @ mode).real / length) / 2)
    assert np.isclose(length * (8 * prob_boundary + prob_odd), ground, atol=1e-11)

    contiguous = tuple(range(stocks))
    translated_supports = {
        frozenset((site + shift) % length for site in contiguous)
        for shift in range(length)
    }
    assert len(translated_supports) == length  # distinct records, orthogonal inputs
    momentum_admission = 1 / length
    prob_given_momentum = float(abs(vectors[column_for[contiguous], 0]) ** 2)
    return {
        "weak_stocks": weak_count,
        "momentum_index": winding,
        "labelled_dimension": len(words),
        "exterior_dimension": lift.shape[1],
        "floor": ground,
        "next_line": next_line,
        "literal_residual": float(residual),
        "unequal_load_probability_per_seam": prob_boundary,
        "odd_swap_probability_per_seam": prob_odd,
        "momentum_probability_from_contiguous_source": momentum_admission,
        "floor_probability_given_momentum": prob_given_momentum,
        "floor_probability_from_contiguous_source": momentum_admission * prob_given_momentum,
    }


def run():
    setup = geometry()
    cycle = setup["arrival_cell_cycle_from_inlet"]
    assert setup["source_and_partner_gateway"] == [[1431127786, 0], [1431127797, 3]]
    assert len(cycle) == len(set(cycle)) == 12
    audit = {
        "geometry_sha256": setup["geometry_sha256"],
        "arrival_cycle_from_inlet": cycle,
        "sectors": [singlet(len(cycle), weak) for weak in (0, 1, 2)],
        "recoil_sectors": {
            j: [singlet(len(cycle), weak, winding=j) for weak in (0, 1, 2)]
            for j in (-1, 1)
        },
    }
    # Two boundary links cost 16 at every single-particle address. Its two
    # allowed hops supply the discrete Laplacian in the same exchange units.
    length = len(cycle)
    identity = np.eye(length)
    one_stock = 17 * identity - (np.roll(identity, 1, axis=0) + np.roll(identity, -1, axis=0)) / 2
    for winding in (-1, 0, 1):
        k = 2 * np.pi * winding / length
        addresses = np.exp(1j * np.arange(length) * k)
        np.testing.assert_allclose(one_stock @ addresses, (17 - np.cos(k)) * addresses,
                                   rtol=0, atol=2e-14)
    reference_increment = float(1 - np.cos(2 * np.pi / length))
    audit["one_stock_finite_momentum_increment"] = reference_increment
    for weak, zero in enumerate(audit["sectors"]):
        negative, positive = (audit["recoil_sectors"][j][weak]["floor"] for j in (-1, 1))
        assert abs(negative - positive) < 1e-10
        zero["finite_momentum_increment"] = (negative + positive) / 2 - zero["floor"]
        zero["one_stock_increment_over_sector_increment"] = reference_increment / zero["finite_momentum_increment"]
    audit["comparisons"] = check_counts(audit, json.loads(RECEIPT.read_bytes()))
    dispersion = json.loads(RECEIPT.with_name("quark-dispersion.json").read_bytes())
    audit["clocked_recoil"] = check_recoil(audit, dispersion)
    return audit


def check_counts(audit, receipt):
    """Rebuild each comparison from the two archived click totals independently."""
    layout = receipt["apparatus"]
    cycle = audit["arrival_cycle_from_inlet"]
    assert (layout["compact_geometry_sha256"], layout["cycle_from_inlet"], layout["kappa"]) == (
        audit["geometry_sha256"], cycle, 8
    )
    length = len(cycle)
    panels = receipt["panels"]
    n = receipt["shots_per_meter"]
    margin = sqrt(log(2 * 2 * len(panels) / 0.01) / (2 * n))
    energy_margin = length * 9 * margin
    assert abs(receipt["simultaneous_99_energy_radius"] - energy_margin) <= 5.1e-9
    readings, floors = {}, {}
    for name, panel in panels.items():
        if name == "vacuum":
            floor, dimension, admission = 0.0, 1, 1.0
            probabilities = [0.0, 0.0]
        elif name == "one_spectator":
            floor, dimension, admission = 16.0, 1, 1.0 / length
            probabilities = [2.0 / length, 0.0]
        else:
            weak = panel["weak_labels"]
            sector = audit["sectors"][len(weak)]
            floor = sector["floor"]
            dimension = sector["exterior_dimension"]
            admission = sector["floor_probability_from_contiguous_source"]
            probabilities = [
                sector["unequal_load_probability_per_seam"],
                sector["odd_swap_probability_per_seam"],
            ]
            assert panel["whole_charge_in_e"] == 1 - int(4 in weak)
        counts = np.array(panel["boundary_and_odd_clicks"])
        np.testing.assert_allclose(counts / n, probabilities, atol=margin, rtol=0)
        readings[name] = float(length * (8 * counts[0] + counts[1]) / n)
        floors[name] = floor
        assert abs(readings[name] - panel["energy_estimate"]) <= 5.1e-8
        assert abs(readings[name] - floor) < energy_margin
        assert abs(floor - panel["K0_line"]) <= 5.1e-10
        assert abs(admission - panel["seed_to_filtered_mode_probability"]) <= 5.1e-11
        assert dimension == panel["K0_dimension"]
    result = {}
    for group in ("singlet", "doublet"):
        low, high = "down_" + group, "up_" + group
        down, up = readings[low], readings[high]
        chart_ratio = [floors[low] / floors[high], down / up]
        ratio_band = [(down - energy_margin) / (up + energy_margin),
                      (down + energy_margin) / (up - energy_margin)]
        gap_band = [down - up - 2 * energy_margin, down - up + 2 * energy_margin]
        saved = receipt["comparison"][group]
        ratio = saved["whole_energy_ratio_down_over_up"]
        np.testing.assert_allclose([ratio["line_ratio"], ratio["read_ratio"]], chart_ratio,
                                   rtol=0, atol=1e-8)
        np.testing.assert_allclose(ratio["joint_99_interval"], ratio_band, rtol=0, atol=1e-8)
        np.testing.assert_allclose(saved["joint_99_interval"], gap_band, rtol=0, atol=2e-7)
        assert ratio_band[0] <= chart_ratio[0] <= ratio_band[1]
        result[group] = {"down_over_up_from_counts": chart_ratio[1],
                         "simultaneous_99_ratio_interval": ratio_band,
                         "simultaneous_99_difference_interval": gap_band}
    return result


def clock_interval(times, counts, trials, radius, maximum):
    """Intersect every admissible phase winding with all earlier raw observations."""
    low, high = -maximum, maximum
    for t, (nx, ny) in zip(times, counts, strict=True):
        angle = atan2(2 * ny / trials - 1, 2 * nx / trials - 1)
        first = ceil((t * low - angle - radius) / (2 * pi))
        last = floor((t * high - angle + radius) / (2 * pi))
        assert first == last, "The raw phase windows do not select one winding"
        centre = (angle + 2 * pi * first) / t
        low, high = max(low, centre - radius / t), min(high, centre + radius / t)
        assert low <= high
    # The clock generator first rounds its frequency to ten decimal places.
    return centre, [low - 5.1e-11, high + 5.1e-11]


def check_recoil(audit, receipt):
    layout = receipt["apparatus"]
    assert layout["compact_geometry_sha256"] == audit["geometry_sha256"]
    assert layout["cycle_from_inlet"] == audit["arrival_cycle_from_inlet"]
    times, trials = receipt["exposures"], receipt["shots_per_quadrature_after_mode_preparation"]
    profiles = receipt["profiles"]
    total_series = 1 + sum(len(row["ramsey_by_mode"]) for row in profiles.values())
    radius = asin(sqrt(4 * log(4 * total_series * len(times) / 0.01) / trials))
    assert abs(radius - receipt["simultaneous_99_phase_radius"]) <= 5.1e-11
    maximum = len(audit["arrival_cycle_from_inlet"]) * 9
    _, control = clock_interval(times, receipt["zero_phase_control"]["xy"], trials, radius, maximum)
    assert control[0] <= 0 <= control[1]
    reference = audit["one_stock_finite_momentum_increment"]
    weak_counts = {"up_singlet": 0, "up_doublet": 1, "down_singlet": 2}
    reads = {}
    for name, panel in profiles.items():
        recovered = []
        for j, ramsey in panel["ramsey_by_mode"].items():
            winding = int(j)
            if name == "one_spectator":
                exact, energy, probability = reference, 16 + reference, 1 / 12
            else:
                weak = weak_counts[name]
                sector = audit["recoil_sectors"][winding][weak]
                energy = sector["floor"]
                probability = sector["floor_probability_from_contiguous_source"]
                exact = energy - audit["sectors"][weak]["floor"]
            assert abs(panel["lines_by_mode"][j] - energy) <= 5.1e-12
            assert abs(panel["source_projection_probability_by_mode"][j] - probability) <= 5.1e-11
            measured, interval = clock_interval(times, ramsey["xy"], trials, radius, maximum)
            assert abs(measured - ramsey["gap_read"]) <= 5.1e-13
            assert interval[0] <= exact <= interval[1]
            assert ramsey["gap_interval"][0] <= interval[0] <= interval[1] <= ramsey["gap_interval"][1]
            recovered.append(measured)
        read = float(np.mean(recovered))
        assert abs(panel["mean_gap_read"] - read) < 1.1e-12
        measured_inverse = reference / read
        expected_inverse = 1.0 if name == "one_spectator" else audit["sectors"][weak_counts[name]]["one_stock_increment_over_sector_increment"]
        interval = panel["inverse_dispersion_joint_99_interval"]
        assert interval[0] <= min(measured_inverse, expected_inverse) <= max(measured_inverse, expected_inverse) <= interval[1]
        reads[name] = read
    ratio = reads["up_singlet"] / reads["down_singlet"]
    reported = receipt["singlet_down_over_up_inverse_dispersion"]
    # The published ratio uses panel means rounded to twelve decimal places.
    published_ratio = profiles["up_singlet"]["mean_gap_read"] / profiles["down_singlet"]["mean_gap_read"]
    assert abs(reported["read_ratio"] - published_ratio) <= 0.00051
    assert reported["joint_99_interval"][0] <= ratio <= reported["joint_99_interval"][1]
    return {"ramsey_series": total_series, "unique_windings": total_series * len(times),
            "singlet_inverse_response_ratio_from_raw_clock_readings": ratio,
            "reported_simultaneous_99_interval": reported["joint_99_interval"]}


if __name__ == "__main__":
    print(json.dumps(run(), indent=2, allow_nan=False))
