"""Test the two lowest positive modes against the same-stock stationary vacancy energy."""
import json

import numpy as np
import sympy as sp
from scipy.linalg import expm

from birth_exchange_audit import DATA
from birth_vacancy_pattern import prepare_profile
from birth_vacancy_recoil import KAPPA, binomial_bounds, local_generator, vacancy_selector
from birth_zero_exchange import measure


def speed_scale(v, k_energy, rest):
    """Squared light speed required by this kinetic energy and speed."""
    return v**2 * (rest + k_energy)**2 / (k_energy * (2 * rest + k_energy))


def read_mode(cycle, h, j, arrival_probability, rng):
    n = len(cycle)
    index = np.arange(n)
    phase = 2 * np.pi * j / n
    kinetic = 1 - np.cos(phase)
    exact_phase = 2 * sp.pi * j / n
    sine_sum = sum(i * sp.sin(i * exact_phase) for i in range(n))
    assert sp.simplify(-2 * (1 - sp.cos(exact_phase)) * sine_sum / n - sp.sin(exact_phase)) == 0
    rest = 2 * KAPPA
    energy_mode = prepare_profile(cycle, np.exp(1j * phase * index) / np.sqrt(n),
                                  vacancy_selector)
    np.testing.assert_allclose(h @ energy_mode, (rest + kinetic) * energy_mode, atol=2e-13)
    shots = 2**26
    alpha_read = 0.01 / 12
    edges = list(zip(cycle, cycle[1:] + cycle[:1]))
    energy = 0.0
    energy_bounds = np.zeros(2)
    work = []
    for matching in (0, 1):
        probability = sum(abs(energy_mode[a] - energy_mode[b])**2 / 2
                          for a, b in edges[matching::2])
        np.testing.assert_allclose(probability, kinetic / 2, atol=2e-13)
        arrivals = int(rng.binomial(shots, arrival_probability))
        clicks = int(rng.binomial(arrivals, kinetic / 2))
        energy += clicks / arrivals
        energy_bounds += binomial_bounds(clicks, arrivals, alpha_read)
        work.append({"matching": matching, "arrivals": arrivals, "exchange_clicks": clicks})

    dwell = 3
    frames = {}
    for direction in (1, -1):
        # The node at index zero removes the cut current at launch. Each arm
        # retains one stock. Terminal positions are read on fresh arrivals.
        target = (1 - np.exp(1j * direction * phase * index)) / np.sqrt(2 * n)
        stock = prepare_profile(cycle, target, vacancy_selector)
        for t in (0, dwell):
            final = expm(-1j * t * h) @ stock
            probabilities = abs(final[cycle])**2
            analytic = abs(1 - np.exp(1j * (direction * phase * index - kinetic * t)))**2 / (2*n)
            np.testing.assert_allclose(probabilities, analytic, atol=3e-13)
            arrivals = int(rng.binomial(shots, arrival_probability))
            counts = rng.multinomial(arrivals, analytic)
            mean = float(counts @ index / arrivals)
            radius = (n - 1) * np.sqrt(np.log(2 / alpha_read) / (2 * arrivals))
            frames[direction, t] = dict(direction=direction, exposure=t, arrivals=arrivals,
                                        position_counts_in_cycle_order=counts.tolist(),
                                        mean_position=mean, confidence_radius=radius)

    def difference(t):
        a, b = frames[1, t], frames[-1, t]
        return a["mean_position"] - b["mean_position"], a["confidence_radius"] + b["confidence_radius"]

    initial_difference, initial_error = difference(0)
    assert abs(initial_difference) <= initial_error
    displacement, error = difference(dwell)
    # The two starting densities agree exactly by preparation. The time-zero
    # cohorts test this identity independently. sin(x)/x decreases on (0,π).
    def time_factor(k_energy):
        return dwell * np.sinc(k_energy * dwell / np.pi)

    k_low, k_high = energy_bounds
    assert 0 < k_low < k_high < np.pi/dwell and displacement > error
    v = displacement / time_factor(energy)
    v_low = (displacement - error) / time_factor(k_low)
    v_high = (displacement + error) / time_factor(k_high)
    assert v_low < np.sin(phase) < v_high
    # At fixed v the required squared speed scale decreases as K increases.
    return dict(mode=j, wavelength_ports=n/j, energy=energy, energy_interval=energy_bounds.tolist(),
                signed_mode_speed=v, speed_interval=[v_low, v_high], initial_difference=initial_difference,
                centroid_difference_after_dwell=displacement, exact_mode_speed=float(np.sin(phase)),
                required_squared_speed_scale=speed_scale(v, energy, rest),
                scale_interval=[speed_scale(v_low, k_high, rest), speed_scale(v_high, k_low, rest)],
                frames=list(frames.values()), energy_banks=work)


def experiment():
    previous = json.loads((DATA / "birth-vacancy-recoil.json").read_bytes())
    release = measure()
    assert previous["release_geometry_sha256"] == release["geometry_sha256"]
    assert previous["receiver_port"] == release["pulse_and_pointer"]
    cycle = previous["custody"]["cycle"]
    edges = list(zip(cycle, cycle[1:] + cycle[:1]))
    h = local_generator(edges)
    seed = 2026120218
    rng = np.random.default_rng(seed)
    modes = [read_mode(cycle, h, j, release["receiver_port_probability_before_pulse"], rng)
             for j in (1, 2)]
    assert modes[1]["scale_interval"][1] < modes[0]["scale_interval"][0]
    return dict(fixture=release["fixture"], chamber=previous["custody"]["outside_station"],
                cycle=cycle, stationary_energy_above_empty=previous["uniform_energy_cycle"],
                seed=seed, releases_per_register=2**26,
                confidence="At least 99% jointly for the twelve energy and mean-position registers.",
                modes=modes)


if __name__ == "__main__":
    print(json.dumps(experiment(), indent=2))
