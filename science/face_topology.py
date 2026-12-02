"""Classify the prepared face flux with matched closed-route phase comparisons."""

import argparse
from itertools import product
import json
from math import log, sqrt

import numpy as np
from scipy.linalg import expm

from face_defect_replay import DATA, OUT as REPLAY_RECEIPT, historical_chart, local_generator

OUT = DATA / "face-topology.json"
SHOTS = 2**16
SEED = 2026120317
ORDER = 6


def gauge_classes():
    # Fix one loop vertex's frame. Rephase the others independently in Z6.
    shifts = np.array(list(product(range(ORDER), repeat=5)))
    shifts = np.column_stack((np.zeros(len(shifts), dtype=int), shifts))
    links = np.roll(shifts, -1, axis=1) - shifts
    sizes = []
    for k in range(ORDER):
        representative = np.array([k, 0, 0, 0, 0, 0])
        orbit = (representative + links) % ORDER
        assert np.all(orbit.sum(axis=1) % ORDER == k)
        sizes.append(len(np.unique(orbit, axis=0)))
    assert sizes == [ORDER**5] * ORDER and sum(sizes) == ORDER**6
    return sizes


def loop_routes(loop):
    # Opposite three-step paths have the same source and receiver.
    return loop[:4], [loop[0], *loop[:2:-1]]


def route_phase(route, labels, charge):
    amplitude = 1 + 0j
    for a, b in zip(route, route[1:]):
        twist = np.exp(2j * np.pi * charge * labels.get((a, b), 0) / ORDER)
        local = np.array([[8.5, -twist.conjugate() / 2], [-twist / 2, 8.5]])
        moved = expm(-1j * np.pi * local)[:, 0]
        assert abs(moved[0]) < 1e-13
        amplitude *= moved[1]
    return amplitude


def sample_controls(loop):
    arm_a, arm_b = loop_routes(loop)
    assert arm_a == [2, 3, 9, 1] and arm_b == [2, 10, 0, 1]
    rng = np.random.default_rng(SEED)
    panels = []
    radius = sqrt(2 * log(2 * (ORDER * 3 * 2) * 2 / 0.01) / SHOTS)
    for k, q, location in product(range(ORDER), (0, 1, 2), (0, 1)):
        # Move the supplied string from the C-type seam to the E-type seam.
        # The label is always given in the same direction around the ring.
        a, b = [(2, 3), (10, 2)][location]
        labels = {(a,b): k, (b,a): -k}
        z = route_phase(arm_a, labels, q) * route_phase(arm_b, labels, q).conjugate()
        root = np.exp(2j * np.pi * ((k*q) % ORDER) / ORDER)
        assert abs(z - root) < 1e-12
        counts = rng.binomial(SHOTS, np.clip((1 + np.array([z.real, z.imag])) / 2, 0, 1))
        read = 2 * counts / SHOTS - 1
        roots = np.exp(2j * np.pi * np.arange(ORDER) / ORDER)
        compatible = [
            i for i, u in enumerate(roots)
            if abs(u.real - read[0]) <= radius and abs(u.imag - read[1]) <= radius
        ]
        assert compatible == [(k*q) % ORDER]
        panels.append({
            "supplied_flux": k, "probe_centre_character": q, "twisted_directed_edge": [a,b],
            "positive_xy_counts": counts.tolist(), "inferred_phase_index_mod_6": compatible[0],
            "compatible_fluxes_mod_6": [i for i in range(ORDER) if (q*i) % ORDER == compatible[0]],
        })
    return {
        "routes": [arm_a, arm_b], "pulse_dwell_pi_per_edge": True,
        "trials_per_quadrature": SHOTS, "seed": SEED, "simultaneous_99_xy_radius": radius,
        "panels": panels,
    }


def run():
    replay = json.loads(REPLAY_RECEIPT.read_bytes())
    chart = historical_chart()
    assert chart == replay["historical_geometry"]
    native = replay["reciprocal_seam"]
    closed = {}
    for name in ("ring", "cell"):
        edges = native[name]["active_edges"]
        h = local_generator(edges)
        # The phases multiply along the diagonal-free hopping. Both booked arms
        # have three hops, and every literal native hop phase is +1 in the pulse.
        for a, b in edges:
            assert h[a,b] == h[b,a] == -0.5
        for route in loop_routes(chart["loop"]):
            assert all(h[a,b] == -0.5 for a, b in zip(route, route[1:]))
        native_pointer = route_phase(loop_routes(chart["loop"])[0], {}, 1)
        native_pointer *= route_phase(loop_routes(chart["loop"])[1], {}, 1).conjugate()
        assert abs(native_pointer - 1) < 1e-12
        closed[name] = {"active_edges": len(edges), "loop_phase": [1, 0], "known_hopping_phase_all_edges": [1, 0]}

    return {
        "face": chart["face"], "ring": chart["loop"], "register_positions": chart["eType"],
        "repair_transfer_seams": chart["cType"], "chart_station": native["station"],
        "gauge_orbit_sizes_by_flux": gauge_classes(),
        "historical": {
            "declared_centre_flux": 3, "loop_sign": -1, "opposite_orientation_same_flux": True,
            "single_unit_probe_three_turn_phase": -1, "paired_probe_three_turn_phase": 1,
            "neutral_register_three_turn_phase": 1, "register_characters": [0, 1, -1],
            "scope": "The original model supplies the class-3 flux and neutral generation register. The signed clock drive changes the frequency split independently of this flux.",
        },
        "native_blank_hopping": closed,
        "phase_calibration": sample_controls(chart["loop"]),
        "scope": "Blank-collar transport and deliberately supplied loop phases on the stated six-link chart. A full hypercharge turn identifying a stock representation and a recorded repair circulation are separate readers. No native class-3 flux is attached to a propagating stock by these measurements.",
    }


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", action="store_true")
    encoded = json.dumps(run(), indent=2, allow_nan=False) + "\n"
    if cli.parse_args().verify:
        assert OUT.read_text() == encoded
        print("Verified six loop classes, matched-path controls, and the native blank-hopping phase.")
    else:
        OUT.write_text(encoded)
