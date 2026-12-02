"""Replay the prepared face register and test an undriven Reciprocal Seam analogue."""

import argparse
from itertools import permutations, product
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.linalg import expm

from birth_vacancy_recoil import DATA, KAPPA, local_generator, vacancy_rotation
from conjugate_energy_bound import geometry
from model.executable_model.carrier import CELL_SEAMS

ROOT = Path(__file__).resolve().parents[2]
OUT = DATA / "face-defect-replay.json"
HISTORICAL = ROOT / "oph-particles-model/site/lepton_round.js"
PRESETS = ("site", "uniform", "forward", "reverse")


def historical_chart():
    code = (
        f'import {{carrier,hexagon}} from {json.dumps(HISTORICAL.as_uri())};'
        'console.log(JSON.stringify({...hexagon(), seams:carrier().seams, xyz:carrier().xyz}));'
    )
    raw = subprocess.run(["node", "--input-type=module", "-e", code], check=True, capture_output=True)
    chart = json.loads(raw.stdout)
    assert chart["seams"] == list(map(list, CELL_SEAMS))
    return chart


def face_turn(chart):
    seams = set(CELL_SEAMS)
    ring = chart["loop"]
    turns = []
    for f, a in product(permutations(chart["face"]), permutations(chart["antipodal"])):
        moved = dict(zip(ring + chart["face"] + chart["antipodal"], ring[2:] + ring[:2] + list(f) + list(a), strict=True))
        if {tuple(sorted((moved[i], moved[j]))) for i, j in seams} == seams:
            turns.append([moved[i] for i in range(12)])
    (turn,) = turns
    assert all(turn[turn[turn[i]]] == i for i in range(12))
    return turn


def historical_rates(phase):
    return (1 + np.sqrt(2) * np.cos(phase + 2 * np.pi * np.arange(3) / 3))**2 / 27


def clock_distribution(energies, weights, levels, step):
    diff = np.arange(levels)[:, None] / levels - step * energies / (2 * np.pi)
    diff -= np.rint(diff)
    return (np.sinc(levels * diff) / np.sinc(diff))**2 @ weights


def projectors(h):
    energies, columns = np.linalg.eigh(h)
    groups = []
    for index, energy in enumerate(energies):
        if not groups or abs(energy - energies[groups[-1][0]]) > 1e-10:
            groups.append([])
        groups[-1].append(index)
    projections = [columns[:, group] @ columns[:, group].T for group in groups]
    return np.array([energies[group[0]] for group in groups]), projections


def native_clock(chart, edges, turn):
    h = local_generator(edges)
    assert KAPPA == 8
    # Independently apply the literal native swap to the single occupied slot.
    identity = np.eye(12)
    explicit = np.zeros_like(h)
    for a, b in edges:
        swap = identity.copy()
        swap[[a, b], :] = swap[[b, a], :]
        explicit += 0.5 * (identity - swap)
        explicit[a, a] += KAPPA
        explicit[b, b] += KAPPA
    np.testing.assert_array_equal(h, explicit)
    np.testing.assert_array_equal(h[np.ix_(turn, turn)], h)
    orbit = chart["orbit"]
    parked = identity[orbit[0]].astype(complex)
    path = chart["loop"][:5]
    dwell_angles = [-np.arctan(np.sqrt(2)), -np.pi / 2, -np.pi / 4, -np.pi / 2]
    distributed = parked
    splitters = []
    for a, b, angle in zip(path[:-1], path[1:], dwell_angles, strict=True):
        assert tuple(sorted((a, b))) in {tuple(sorted(edge)) for edge in edges}
        distributed = vacancy_rotation(distributed, a, b, angle)
        splitters.append([a, b, float(angle)])
    waves = [parked]
    for k in range(3):
        phases = np.exp(-2j * np.pi * k * np.arange(3) / 3)
        psi = distributed.copy()
        psi[orbit] *= phases
        expected = np.zeros(12, dtype=complex)
        expected[orbit] = phases / np.sqrt(3)
        np.testing.assert_allclose(psi, expected, atol=1e-13, rtol=0)
        waves.append(psi)
    energies, projections = projectors(h)
    outside = sorted(set(range(12)) - set(orbit))
    profiles = {}
    for name, wave in zip(PRESETS, waves, strict=True):
        components = np.array([p @ wave for p in projections])
        moving = np.exp(-1j * energies) @ components
        np.testing.assert_allclose(moving, expm(-1j * h) @ wave, atol=1e-12, rtol=0)
        profiles[name] = {
            "spectral_components": np.stack([components.real, components.imag], axis=-1).round(12).tolist(),
            "spectral_weights": np.sum(abs(components)**2, axis=1).round(12).tolist(),
            "probability_outside_launch_ports_at_t1": round(float(np.sum(abs(moving[outside])**2)), 12),
        }
    clock = {"levels": 512, "step": 1 / 16}
    clocks = [
        clock_distribution(energies, np.array(p["spectral_weights"]), **clock)
        for p in profiles.values()
    ]
    np.testing.assert_allclose(np.sum(clocks, axis=1), 1, atol=1e-11, rtol=0)
    np.testing.assert_allclose(clocks[2], clocks[3], atol=1e-11, rtol=0)
    assert np.sum(abs(clocks[1] - clocks[2])) / 2 > 0.10
    return {
        "active_edges": edges, "energy_lines": energies.round(12).tolist(),
        "clock": clock, "preparations": profiles,
        "preparation_splitters_port_pair_and_angle": splitters,
        "uniform_vs_forward_clock_total_variation": round(float(np.sum(abs(clocks[1] - clocks[2])) / 2), 8),
    }


def run():
    chart = historical_chart()
    turn = face_turn(chart)
    station = geometry()
    gateway = station["source_and_partner_gateway"]
    assert gateway == [[1431127786, 0], [1431127797, 3]]
    previous = json.loads((DATA / "historical-lepton-readout.json").read_bytes())
    rates = historical_rates(2 / 9)
    np.testing.assert_allclose(rates, [
        previous["register"]["Y_eigenvalues_per_tick"][tag]
        for tag in ("tau", "electron", "muon")
    ], atol=1e-14, rtol=0)
    historical_clock = {"levels": 4096, "step": 1}
    forward, reverse = [
        clock_distribution(rates, np.eye(3)[k], **historical_clock)
        for k in (1, 2)
    ]
    variation = float(np.sum(abs(forward - reverse)) / 2)
    assert variation > 0.99
    return {
        "historical_geometry": chart,
        "one_third_turn": turn,
        "historical_clock": historical_clock,
        "historical_rates_at_phase_2_over_9": rates.tolist(),
        "historical_opposite_windings_clock_total_variation": round(variation, 8),
        "reciprocal_seam": {
            "board": "l202", "footprint": 4293383343, "station": gateway[1][0],
            "known_inlet_material_port": gateway[1][1],
            "geometry_sha256": station["geometry_sha256"],
            "preparation": "Fresh copies of one lower weak stock on vacant ports with blank collars. Isolated native seam splitters distribute the stock, then local phase commands specify the three-port winding. Preparation ends before the listed internal links are opened for flight. External gateways held. Each historical register position on an E-type seam is compared with the stock at the head of that seam in the oriented ring.",
            "equality": "Every energy projector of the real symmetric free generator is real. The two opposite winding inputs are complex conjugates, so their energy weights and every Fourier clock bin probability coincide.",
            "ring": native_clock(chart, chart["ring"], turn),
            "cell": native_clock(chart, CELL_SEAMS, turn),
        },
    }


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", action="store_true")
    artifact = json.dumps(run(), indent=2, allow_nan=False) + "\n"
    if cli.parse_args().verify:
        assert OUT.read_text() == artifact
        print("Verified historical face register, literal native swaps and paired frequency controls.")
    else:
        OUT.write_text(artifact)
