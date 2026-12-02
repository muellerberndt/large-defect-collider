"""Read the internal current induced by a received sharp stock on a blank native contact."""

import argparse
from fractions import Fraction as F
from hashlib import sha256
import gzip
import json
from math import log, sqrt

import numpy as np
from scipy.linalg import expm

from like_stock_validation import CELL_SEAMS, DATA, DOUBLE, KAPPA, LOADS, VACANT, WEAK_DOWN, WEAK_UP, birth, matched_geometry


NAMES = ["vacancy", "colour_1", "colour_2", "colour_3", "weak_upper", "weak_lower", "double"]
Q = [F(0), F(1, 3), F(1, 3), F(1, 3), F(0), F(-1), F(-1)]
T3 = [F(0), F(0), F(0), F(0), F(1, 2), F(-1, 2), F(0)]


def contrasts(weights, response):
    """Difference of source banks at each probe, referenced to the same vacancy probe."""
    return [sum(w * (row[r] - row[VACANT]) for w, row in zip(weights, response, strict=True))
            for r in range(len(NAMES))]


def source_designs():
    """Compute the two disjoint source distributions from the registered current operator."""
    # Subtracting a common phase makes n-mean(n) the relevant load vector.
    u = [F(n) - F(sum(LOADS), len(LOADS)) for n in LOADS]
    q = [x - sum(Q) / len(Q) for x in Q]
    correction = 4*KAPPA * sum(a*b for a, b in zip(u, q)) / (1 + 4*KAPPA*sum(a*a for a in u))
    delta = [b - correction*a for a, b in zip(u, q)]
    norm = sum(x for x in delta if x > 0)
    full = [x / norm for x in delta]
    assert sum(full) == 0 and sum(x for x in full if x > 0) == 1
    def indicator(i):
        return [F(j == i) for j in range(len(Q))]

    def diff(left, right):
        return [a-b for a,b in zip(left, right, strict=True)]
    return {
        "strict_upper_minus_lower": diff(indicator(WEAK_UP), indicator(WEAK_DOWN)),
        "strict_upper_minus_parked": diff(indicator(WEAK_UP), indicator(VACANT)),
        "colour_average_minus_lower": diff([F(0), *[F(1, 3)]*3, F(0), F(0), F(0)], indicator(WEAK_DOWN)),
        "full_code_electric_control": full,
    }


def operators():
    n = len(LOADS)
    swap = np.eye(n*n).reshape(n, n, n*n).swapaxes(0, 1).reshape(n*n, n*n)
    penalty = np.subtract.outer(LOADS, LOADS)**2
    h = (np.eye(n*n) - swap) / 2 + KAPPA*np.diag(penalty.ravel())
    exchange = (np.eye(n*n) - swap) / 2
    assert np.allclose(exchange @ exchange, exchange)
    np.testing.assert_allclose(expm(-1j*np.pi*h), swap, atol=5e-14)
    exact = [[KAPPA*(a-b)**2 + F(i != j, 2) for j,b in enumerate(LOADS)] for i,a in enumerate(LOADS)]
    np.testing.assert_allclose(h.diagonal(), np.asarray(exact, dtype=float).ravel(), atol=0)
    # Independent finite dwell. Before the first amplitude zero the phase
    # of the sharp return gives exactly its mean energy on these contacts.
    for t in (1/64, 1/32):
        unitary = expm(-1j*t*h)
        reads = -np.angle(unitary.diagonal()) / t
        np.testing.assert_allclose(reads, h.diagonal(), atol=2e-13)
    return exact, exchange.diagonal().reshape(n, n)


def flight():
    h = np.zeros((4, 4))
    for i in range(3):
        h[i:i+2, i:i+2] += np.array([[KAPPA+0.5, -0.5], [-0.5, KAPPA+0.5]])
    t = 128
    amp = expm(-1j*t*h)[-1,0]
    energy, vectors = np.linalg.eigh(h)
    spectral = (vectors[-1]*vectors[0]) @ np.exp(-1j*t*energy)
    np.testing.assert_allclose(amp, spectral, atol=5e-12)
    return float(abs(amp)**2), t


def blind_beams(weights, exchange, rng):
    """Pool terminal readings without seeing an individual source label.

    Every input level follows the same three complete pi swaps in this
    calibration. The commuting squared-load and exchange meters give the
    terminal energy bin. No source-dependent acceptance enters these banks.
    """
    trials = 2**27
    means = []
    banks = []
    for sign in (1, -1):
        mix = [float(max(0, sign*w)) for w in weights]
        assert abs(sum(mix)-1) < 1e-14
        arm = []
        for j in range(len(Q)):
            rates = np.zeros(4*KAPPA+2)
            for i, fraction in enumerate(mix):
                cost = KAPPA*(LOADS[i]-LOADS[j])**2
                p = exchange[i,j]
                rates[cost:cost+2] += fraction*np.array([1-p, p])
            counts = rng.multinomial(trials, rates)
            arm.append(float(counts @ np.arange(len(rates)) / trials))
            banks.append({"source_bank": sign, "probe":j, "terminal_energy_counts":
                          {str(i):int(counts[i]) for i in np.flatnonzero(counts)}})
        means.append(arm)
    output = np.subtract(*means)
    output -= output[VACANT]
    # Fourteen mean readings on each of two boards. Each calibrated energy
    # lies between 0 and 33, and four means enter a nonvacuum contrast.
    radius = 4*(4*KAPPA+1)*sqrt(log(2*28/.01)/(2*trials))
    assert max(abs(output + 7*np.array(Q,dtype=float)/22)) < radius
    return {"original_starts_per_bank": trials, "banks":banks, "contrasts":output.tolist(),
            "simultaneous_99_radius_across_two_boards":radius}


def measure():
    exact, exchange = operators()
    weights = source_designs()
    predictions = {name: contrasts(w, exact) for name, w in weights.items()}
    assert predictions["strict_upper_minus_lower"] == [-a for a in T3]
    assert predictions["full_code_electric_control"] == [-F(7,22)*x for x in Q]
    assert predictions["colour_average_minus_lower"][1:6] == [-x/2 for x in Q[1:6]]
    assert predictions["colour_average_minus_lower"][DOUBLE] == 0
    assert predictions["strict_upper_minus_parked"][WEAK_UP] == -17

    inventory = json.loads((DATA / "like-stock-exchange.json").read_bytes())
    census = json.loads((DATA / "encounter-swap-sources.json").read_bytes())
    frames = json.loads((DATA / "material-ports.json").read_bytes())
    capture, dwell = flight()
    starts = 2**22
    log_bound = log(2*2*(len(Q)**2 + len(Q))/.01)
    rng = np.random.default_rng(2026120206)
    boards = {}
    for board, cases in inventory["boards"].items():
        [tag] = cases["matched_lower_bookings"]
        spec = census["boards"][board]
        raw = (DATA / spec["file"]).read_bytes()
        assert sha256(raw).hexdigest() == spec["sha256"]
        data = json.loads(gzip.decompress(raw))
        row = dict(zip(data["columns"], data["rows"][tag["encounter"]], strict=True))
        assert row["ordinal"] == tag["encounter"] and row["componentA"] == tag["component"]
        sites = matched_geometry(board, row, frames)
        src, partner = tag["original_source"], tag["original_partner"]
        assert {src, partner} == {row["remoteA"], row["faceA"]}
        prefix = tag["original_emitter_preliminary_swap_if_remote"]
        assert prefix == ([list(sites[0]),list(sites[1])] if src == row["remoteA"] else [])
        before = (DOUBLE, VACANT) if row["gateA"][0][3] == 18 else (VACANT, DOUBLE)
        strict = birth(before)
        np.testing.assert_allclose(abs(strict)**2, [[0,.5],[.5,0]], atol=1e-14)
        banks = []
        readings = np.zeros_like(exchange)
        radius = np.zeros_like(exchange)
        for i,rates in enumerate(exchange):
            for j,p in enumerate(rates):
                tag_bank = i in (WEAK_UP, WEAK_DOWN)
                herald = int(rng.binomial(starts, .5)) if tag_bank else starts
                accepted = int(rng.binomial(herald, capture)) if tag_bank else starts
                clicks = int(rng.binomial(accepted, p))
                readings[i,j] = KAPPA*(LOADS[i]-LOADS[j])**2 + clicks/accepted
                radius[i,j] = sqrt(log_bound/(2*accepted))
                banks.append([i, j, starts, herald, accepted, clicks])
        # Park an actually received upper stock on an unused adjacent port.
        # Only the original receiver/probe contact stays open for its read.
        station, port = sites[4]
        neighbor_ports = {b if a == port else a for a, b in CELL_SEAMS if port in (a, b)}
        occupied_in_cell = {p for s, p in sites if s == station}
        parking_port = min(neighbor_ports - occupied_in_cell)
        parked_banks = []
        parked_read = []
        parked_radius = []
        for j in range(len(Q)):
            herald = int(rng.binomial(starts, .5))
            accepted = int(rng.binomial(herald, capture))
            clicks = int(rng.binomial(accepted, exchange[VACANT,j]))
            parked_banks.append([starts, herald, accepted, clicks])
            parked_read.append(KAPPA*LOADS[j]**2 + clicks/accepted)
            parked_radius.append(sqrt(log_bound/(2*accepted)))
        measured = {}
        for name,w in weights.items():
            if name == "strict_upper_minus_parked":
                energy, errors = readings.copy(), radius.copy()
                energy[VACANT] = parked_read
                errors[VACANT] = parked_radius
            else:
                energy, errors = readings, radius
            observed = contrasts(w, energy)
            bounds = [sum(float(abs(a))*(r[j]+r[VACANT]) for a,r in zip(w, errors)) if j else 0
                      for j in range(len(Q))]
            np.testing.assert_array_less(np.abs(np.array(observed,float)-np.array(predictions[name],float)),
                                         np.array(bounds)+1e-12)
            measured[name] = {"induced_contact_readings": list(map(float, observed)),
                              "simultaneous_99_radii": list(map(float, bounds))}
        boards[board] = {"component":tag["component"], "source_partner_receiver": [src,partner,tag["original_receiver"]],
            "original_pair_preliminary_swap_for_remote_emitter": tag["original_emitter_preliminary_swap_if_remote"],
            "fresh_free_route": [list(x) for x in sites[1:5]], "fresh_probe_port":list(sites[5]),
            "upper_park_port":[station,parking_port], "upper_park_banks":parked_banks,
            "banks":banks, "measured":measured,
            "blind_full_swap_electric_beams": blind_beams(weights["full_code_electric_control"], exchange, rng)}
    return {"levels": NAMES, "contrast_coefficient":KAPPA, "free_dwell":dwell,
            "arrival_probability_given_weak_herald":capture,
            "bank_fields":["source_level","probe_level","original_starts","source_heralds","arrivals","antisymmetric_clicks"],
            "park_bank_fields_in_probe_order":["original_starts","source_heralds","arrivals","antisymmetric_clicks"],
            "scope":"Fresh, blank-collar comparisons. Weak sources use a strict birth and an unsteered three-edge release. Other source standards use scheduled full-stock transport.",
            "source_differences": {k:list(map(str,v)) for k,v in weights.items()},
            "exact_induced_contact_readings": {k:list(map(str,v)) for k,v in predictions.items()},
            "boards": boards}


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", action="store_true")
    args = cli.parse_args()
    result = measure()
    if args.verify:
        assert result == json.loads((DATA / "received-current.json").read_bytes())
        print("Verified the free releases, seven probe levels and four source comparisons on both boards.")
    else:
        print(json.dumps(result, indent=2))
