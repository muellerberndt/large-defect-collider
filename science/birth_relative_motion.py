"""Read a tagged Level 202 stock from fixed and translated frames on a surveyed guide."""

import argparse
from hashlib import sha256
import json
from math import asin, log, sqrt

import numpy as np
from scipy.linalg import expm
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import laplacian
from scipy.sparse.linalg import expm_multiply

from birth_centroid import DATA, original_arrival, prepare_envelope
from birth_exchange_audit import graph

OUT = DATA / "birth-relative-motion.json"
TIMES = (0, 2, 4)
SEED = 202612030925
SHOTS = 1 << 28
LOG_FACTOR = log(2 * 50 / 0.01)


def position(probabilities, sites, herald_probability, rng):
    heralds = int(rng.binomial(SHOTS, herald_probability))
    counts = rng.multinomial(heralds, probabilities)
    return {
        "heralds": heralds,
        "tagged_port_counts": counts.tolist(),
        "port_index_of_frame_origin": int(-sites[0]),
        "centre": float(counts @ sites / heralds),
        "centre_radius": float(np.ptp(sites) * sqrt(LOG_FACTOR / (2 * heralds))),
    }


def signed_current(packet, herald_probability, rng):
    observations = []
    for parity in (0, 1):
        # These are disjoint two-port comparisons in the imaginary swap basis.
        first = packet[parity::2]
        second = np.roll(packet, -1)[parity::2]
        plus = np.sum(abs(first - 1j * second) ** 2) / 2
        heralds = int(rng.binomial(SHOTS, herald_probability))
        bright = int(rng.binomial(heralds, np.clip(plus, 0, 1)))
        observations.append({"heralds": heralds, "positive_current": bright})
    velocity = sum(r["positive_current"] / r["heralds"] - 0.5 for r in observations)
    radius = sum(sqrt(LOG_FACTOR / (2 * r["heralds"])) for r in observations)
    return {"banks": observations, "expectation": velocity, "radius": radius}


def open_links(packet, circuit, generator, herald_probability, rng):
    """Read the same launch on a larger chart with the surrounding links open."""
    initial = np.zeros(generator.shape[0], complex)
    initial[circuit] = packet
    samples = expm_multiply(
        -1j * generator, initial, start=0, stop=TIMES[-1], num=len(TIMES)
    )
    other = np.ones(len(initial), dtype=bool)
    other[circuit] = False
    frames = []
    for t, sample in zip(TIMES, samples, strict=True):
        probabilities = abs(sample) ** 2
        assert abs(probabilities.sum() - 1) < 1e-12
        heralds = int(rng.binomial(SHOTS, herald_probability))
        weights = np.r_[probabilities[circuit], probabilities[other].sum()]
        observed = rng.multinomial(heralds, weights / weights.sum())
        count = int(observed[-1])
        fraction = count / heralds
        error = sqrt(LOG_FACTOR / (2 * heralds))
        frames.append(
            {
                "exposure": t,
                "heralds": heralds,
                "counts_by_circuit_port": observed[:-1].tolist(),
                "counts_outside_circuit": count,
                "outside_fraction_interval": [
                    max(0, fraction - error),
                    min(1, fraction + error),
                ],
            }
        )
    assert frames[0]["counts_outside_circuit"] == 0
    return frames


def run():
    geometry_raw = (DATA / "compact-cells.json").read_bytes()
    routes_raw = (DATA / "colour-routes.json").read_bytes()
    geometry = json.loads(geometry_raw)
    identifier = 4293383343
    case = next(c for c in geometry["cases"] if c["id"] == identifier)
    route = next(
        q
        for q in json.loads(routes_raw)["routes"]
        if q["fixture"] == identifier and q["length"] == 30
    )
    sites = [(p["station"], p["port"]) for p in route["sites"]]
    station_order = list(dict.fromkeys(s for s, _ in sites))
    receiver = next(p for p in sites if p[0] == station_order[2])
    probability, lookup, actual_edges = original_arrival(
        case, geometry["internal"], receiver
    )
    size = len(sites)
    middle = size // 2
    start = sites.index(receiver)
    sites = [sites[(start - middle + j) % size] for j in range(size)]
    ids = [lookup[s] + p for s, p in sites]
    assert all(
        tuple(sorted(edge)) in actual_edges for edge in zip(ids, ids[1:] + ids[:1])
    )
    assert sites[middle] == receiver
    complete_size, complete_edges = graph(case, geometry["internal"], radius=5)
    u, v = np.array(complete_edges).T
    adjacency = coo_matrix(
        (np.ones(2 * len(u)), (np.r_[u, v], np.r_[v, u])),
        shape=(complete_size, complete_size),
    ).tocsr()
    native_generator = laplacian(adjacency).tocsr() / 2
    envelope, overlap, _ = prepare_envelope(size)
    shift = np.roll(np.eye(size), 1, axis=0)
    hopping = (shift + shift.T) / 2
    flights = [expm(1j * t * hopping) for t in TIMES]
    # A positive-term expansion bounds current across the coordinate cut at all
    # intermediate times. The guide energy's identity term does not affect this bound.
    cutting = expm(TIMES[-1] * hopping) @ np.abs(envelope)
    max_cut_correction = float(size * cutting[0] * cutting[-1])
    rng = np.random.default_rng(SEED)
    modes = {}
    coordinates = np.arange(size) - middle
    for direction in (0, 1, -1):
        phase = direction * asin(0.5 / overlap)
        packet = envelope * np.exp(1j * phase * coordinates)
        current = signed_current(packet, probability, rng)
        velocity = current["expectation"]
        error = current["radius"] + max_cut_correction
        assert abs(velocity - 0.5 * direction) <= error
        arms = {}
        for frame_speed in (0.0, 0.5):
            frames = []
            for t, unitary in zip(TIMES, flights, strict=True):
                probabilities = abs(unitary @ packet) ** 2
                assert abs(probabilities.sum() - 1) < 1e-12
                momenta = 2 * np.pi * np.fft.fftfreq(size)
                independent = np.fft.ifft(
                    np.exp(1j * t * np.cos(momenta)) * np.fft.fft(packet)
                )
                np.testing.assert_allclose(
                    probabilities, abs(independent) ** 2, atol=1e-13, rtol=0
                )
                r = position(
                    probabilities / probabilities.sum(),
                    coordinates - frame_speed * t,
                    probability,
                    rng,
                )
                frames.append(
                    {"exposure": t, "calibrated_frame_offset": frame_speed * t, **r}
                )
            first, latest = frames[0], frames[-1]
            v = (latest["centre"] - first["centre"]) / TIMES[-1]
            bound = (latest["centre_radius"] + first["centre_radius"]) / TIMES[-1]
            for r in frames[1:]:
                t = r["exposure"]
                prediction = first["centre"] + (velocity - frame_speed) * t
                prediction_radius = first["centre_radius"] + error * t
                assert (
                    abs(prediction - r["centre"])
                    <= prediction_radius + r["centre_radius"]
                )
                r["centre_forecast_from_current"] = prediction
                r["centre_forecast_radius"] = prediction_radius
            arms[str(frame_speed)] = {
                "frames": frames,
                "velocity_interval": [v - bound, v + bound],
            }
        modes[str(direction)] = {
            "current_before_releasing": current,
            "frames": arms,
            "surrounding_links_open": open_links(
                packet,
                ids,
                native_generator,
                probability,
                np.random.default_rng(SEED + 10 + direction),
            ),
        }
    fixed = modes["1"]["frames"]["0.0"]["velocity_interval"]
    comoving = modes["1"]["frames"]["0.5"]["velocity_interval"]
    assert fixed[0] > 0.45 and comoving[0] <= 0 <= comoving[1]
    return {
        "scope": "The native formation and approved route supply the source and port addresses. A fresh heralded weak-down stock is prepared by splitters and a phase gradient on that route. Its captured port is a detector outcome. Translation coordinates and exchange exposure describe this supplied material guide.",
        "fixture": identifier,
        "receiver": list(receiver),
        "native_port_addresses": sites,
        "geometry_sha256": sha256(geometry_raw).hexdigest(),
        "routes_sha256": sha256(routes_raw).hexdigest(),
        "native_herald_probability": probability,
        "seed": SEED,
        "preparations_per_setting": SHOTS,
        "maximum_velocity_error_from_coordinate_cut": max_cut_correction,
        "motion_arms": modes,
        "opened_neighbourhood_ports": complete_size,
        "opened_neighbourhood_radius_in_gateway_hops": 5,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    d = json.loads(json.dumps(run(), allow_nan=False))
    if args.verify:
        assert d == json.loads(OUT.read_bytes())
        print("Verified signed currents and twelve held tagged-position receipts.")
    else:
        print(json.dumps(d, indent=2))
