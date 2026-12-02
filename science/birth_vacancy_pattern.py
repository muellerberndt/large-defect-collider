"""Read the speed of a moving load-density pattern with sharp port detectors."""

import numpy as np
from scipy.linalg import expm

from birth_zero_exchange import operate


def prepare_profile(cycle, target, selector):
    """Synthesize the requested cycle-ordered profile from the original located stock."""
    size = len(cycle)
    magnitudes = np.abs(target)
    np.testing.assert_allclose(np.linalg.norm(magnitudes), 1, atol=2e-13)
    gates = []
    for index in range(size - 1):
        remaining = np.linalg.norm(magnitudes[index:])
        if remaining == 0:
            break
        cosine = magnitudes[index] / remaining
        sine = np.linalg.norm(magnitudes[index + 1:]) / remaining
        gates.append((cycle[index], cycle[index + 1], cosine, -sine))

    located = np.zeros(size, dtype=complex)
    located[cycle[0]] = 1
    packet = selector(located, gates)
    np.testing.assert_allclose(packet[cycle], magnitudes, atol=1e-14)
    phases = np.ones(size, dtype=complex)
    phases[cycle] = np.exp(1j * np.angle(target))
    packet *= phases
    np.testing.assert_allclose(packet[cycle], target, atol=1e-14)
    np.testing.assert_allclose(selector(packet * phases.conj(), gates, inverse=True),
                               located, atol=2e-13)
    return packet


def prepare_packet(cycle, first_mode, selector):
    size = len(cycle)
    angles = 2 * np.pi * np.arange(size) / size
    modes = np.exp(1j * np.outer(angles, [first_mode, first_mode + 1])) / np.sqrt(size)
    target = np.sum(modes, axis=1) / np.sqrt(2)
    return prepare_profile(cycle, target, selector), modes, angles


def read_patterns(cycle, ring_h, p_arrival, *, selector=operate):
    """Return independent position and seam-energy banks for two travelling patterns.

    The cycle starts at the original stock's entry port. Hamiltonian indices and
    the returned histogram indices are physical port labels. Each terminal frame
    uses fresh releases, conditional on a yes from the original arrival reader.
    Pass the chamber's native pulse synthesis as selector to replay all splitters.
    """
    cycle = list(cycle)
    size = len(cycle)
    assert sorted(cycle) == list(range(12))
    assert 0 < p_arrival <= 1
    ring_h = np.asarray(ring_h)
    edges = list(zip(cycle, cycle[1:] + cycle[:1]))
    ring_basis = np.eye(size)[:, cycle]
    h = ring_basis.T @ ring_h @ ring_basis
    # One stock on a degree-two cycle has the same contrast energy at every port.
    uniform_energy = float(np.real(h.sum(axis=1)[0]))
    expected = (uniform_energy + 1) * np.eye(size)
    expected -= (np.roll(np.eye(size), 1, axis=0) + np.roll(np.eye(size), -1, axis=0)) / 2
    np.testing.assert_allclose(h, expected, atol=1e-13)

    releases = 2**22
    seed = 2026120209
    rng = np.random.default_rng(seed)
    times = np.arange(5)
    propagators = [expm(-1j * t * ring_h) for t in times]
    # Ten terminal frames each give two bounded means in [-1,1]. Four more
    # matched banks give a Bernoulli energy read. A union bound needs no
    # independence between sine and cosine from the same position histogram.
    log_factor = np.log(2 * 24 / 0.01)
    results = []
    for lo in (2, 4):
        packet, modes, angles = prepare_packet(cycle, lo, selector)
        wave_step = angles[1]
        spectrum = uniform_energy + 1 - np.cos(wave_step * np.array([lo, lo + 1]))
        np.testing.assert_allclose(h @ modes, modes * spectrum, atol=1e-13)
        exact_energy = float(np.vdot(packet, ring_h @ packet).real)
        np.testing.assert_allclose(exact_energy, np.mean(spectrum), atol=1e-13)
        frames = []
        observed_angles = []
        angle_errors = []
        for time, propagator in zip(times, propagators):
            arrivals = int(rng.binomial(releases, p_arrival))
            assert arrivals > 0
            probabilities = np.abs(propagator @ packet)**2
            counts = rng.multinomial(arrivals, probabilities)
            harmonic = counts[cycle] @ np.exp(1j * angles) / arrivals
            expected_harmonic = probabilities[cycle] @ np.exp(1j * angles)
            np.testing.assert_allclose(expected_harmonic, np.exp(1j * np.diff(spectrum)[0] * time) / 2,
                                       atol=1e-12)
            error = np.sqrt(2 * log_factor / arrivals)
            radius = np.sqrt(2) * error
            assert abs(harmonic) > radius
            angle_error = float(np.arcsin(radius / abs(harmonic)))
            observed_angles.append(float(np.angle(harmonic)))
            angle_errors.append(angle_error)
            frames.append(dict(exposure=int(time), arrivals=arrivals,
                               position_counts_by_port=counts.tolist(),
                               cosine=float(harmonic.real), sine=float(harmonic.imag),
                               angle_error=angle_error))

        # The exchange band is two radians wide. Adjacent readings one exposure
        # apart therefore have a unique wrap on the joint confidence event.
        errors = np.array(angle_errors)
        band_width = 2.0
        assert np.all(band_width + errors[:-1] + errors[1:] < np.pi)
        phases = np.unwrap(observed_angles)
        assert np.all(abs(np.diff(phases)) <= band_width + errors[:-1] + errors[1:])
        for frame, phase in zip(frames, phases):
            frame["unwrapped_angle"] = float(phase)
        centered_times = times - times.mean()
        weights = centered_times / (centered_times @ centered_times)
        speed = float(weights @ phases / wave_step)
        speed_error = float(np.abs(weights) @ errors / wave_step)

        energy_banks = []
        energy = uniform_energy
        energy_error = 0.0
        for matching in (0, 1):
            arrivals = int(rng.binomial(releases, p_arrival))
            assert arrivals > 0
            click_probability = sum(abs(packet[a] - packet[b])**2 / 2
                                    for a, b in edges[matching::2])
            clicks = int(rng.binomial(arrivals, click_probability))
            energy += clicks / arrivals
            energy_error += np.sqrt(log_factor / (2 * arrivals))
            energy_banks.append(dict(matching=matching, arrivals=arrivals, exchange_clicks=clicks))
        results.append(dict(modes=[lo, lo + 1], cycle=cycle, seed=seed,
                            releases_per_bank=releases, frames=frames, energy_banks=energy_banks,
                            confidence="99% simultaneous across both packets and all 24 registers",
                            energy_above_empty=float(energy), exact_energy_above_empty=exact_energy,
                            energy_interval=[float(energy - energy_error), float(energy + energy_error)],
                            speed_ports_per_exposure=speed,
                            speed_interval=[speed - speed_error, speed + speed_error],
                            predicted_beat_speed=float(np.diff(spectrum)[0] / wave_step)))

    low, high = results
    assert low["energy_interval"][1] < high["energy_interval"][0]
    assert high["speed_interval"][1] < low["speed_interval"][0]
    assert 0 < high["speed_interval"][0]
    return results
