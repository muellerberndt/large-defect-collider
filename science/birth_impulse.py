"""Measure the lattice impulse exchanged by an original lower stock and an upper projectile."""

import json

import numpy as np
from scipy.linalg import eigh

from birth_vacancy_recoil import KAPPA, binomial_bounds, vacancy_rotation, vacancy_selector
from birth_vacancy_route import route
from birth_zero_exchange import DATA, combining_tree, measure


N = 12
EXPOSURES = (0, 2, 4, 6)
ATTEMPTS = 2**23
SEED = 2026120210


def endpoint_transfer(board, path):
    """Swap just the two ends and restore even an unknown stock on every intermediate port."""
    forward = list(zip(path, path[1:]))
    steps = forward + list(reversed(forward[:-1]))
    expected = board.copy()
    expected[path[0]], expected[path[-1]] = expected[path[-1]], expected[path[0]]
    for a, b in steps:
        board[a], board[b] = board[b], board[a]
    assert board == expected
    return len(steps)


def custody(internal, transfer):
    """Keep the boundary vacancy available for parking either measured spectator."""
    cycle = transfer["cycle"]
    outside = transfer["outside_station"]
    buffer = tuple(transfer["chart_vacancy_after"])
    neighbors = sorted(b if a == buffer[1] else a for a, b in internal if buffer[1] in (a, b))
    donor = (buffer[0], neighbors[0])
    chamber = [(outside, port) for port in cycle]
    initial = {node: None for node in chamber}
    initial.update({chamber[0]: "original lower", donor: "upper projectile", buffer: None})
    steps = endpoint_transfer(initial, [donor, buffer, *chamber[:7]])
    assert initial[chamber[0]] == "original lower" and initial[chamber[6]] == "upper projectile"
    assert initial[buffer] is None and initial[donor] is None
    parking_counts = []
    for site in range(N):
        # Distinct test labels verify the inverse swaps restore all unknown intermediates.
        board = {node: i for i, node in enumerate(chamber)}
        board[buffer] = None
        parking_counts.append(endpoint_transfer(board, [*reversed(chamber[:site+1]), buffer]))
        assert board[buffer] == site and board[chamber[site]] is None
    return {"original_custody": transfer, "projectile_donor": list(donor),
            "projectile_load_path": [list(p) for p in [donor, buffer, *chamber[:7]]],
            "projectile_loading_swaps": steps, "empty_parking_port": list(buffer),
            "spectator_parking_swap_counts_by_cycle_site": parking_counts}


def packet(center, harmonic):
    """Prepare three occupied-position amplitudes with isolated compensated native splitters."""
    v = np.eye(N, dtype=complex)[center]
    for offset, angle in [(-1, -np.arcsin(0.5)), (1, -np.arcsin(1/np.sqrt(3)))]:
        endpoint = (center + offset) % N
        v = vacancy_rotation(v, center, endpoint, angle)
        v[endpoint] *= np.exp(2j*np.pi*harmonic*offset/N)
    np.testing.assert_allclose(abs(v[[center, (center-1)%N, (center+1)%N]])**2,
                               [0.5, 0.25, 0.25], atol=1e-13)
    return v


def free_generator(placements):
    """Full equal-load stock swap and squared load contrast on every active cycle seam."""
    index = {sites: i for i, sites in enumerate(placements)}
    h = np.zeros((len(index), len(index)))
    for col, sites in enumerate(placements):
        for a in range(N):
            b = (a+1) % N
            contrast = int(a in sites) - int(b in sites)
            swapped = tuple(b if site == a else a if site == b else site for site in sites)
            h[col, col] += KAPPA*contrast**2 + 0.5
            h[index[swapped], col] -= 0.5
    np.testing.assert_array_equal(h, h.T)
    shift = [index[tuple((site + 1) % N for site in sites)] for sites in placements]
    np.testing.assert_array_equal(h[np.ix_(shift, shift)], h)
    return h


def selector_bank():
    """Each row is the YES amplitude of a physically recombined individual mode."""
    sites = np.arange(N)
    edges = [(i, (i+1)%N) for i in sites]
    gates = combining_tree(N, edges, 0)
    # Reverse every compensated splitter to recover the actual collective reader bra.
    uniform = vacancy_selector(np.eye(N)[0], gates, inverse=True)
    bank = np.array([uniform.conj() * np.exp(-2j*np.pi*j*sites/N) for j in sites])
    np.testing.assert_allclose(bank @ bank.conj().T, np.eye(N), atol=9e-14)
    return bank


def total_modes(state):
    """Return joint phase probabilities for an added coherent cyclic shift register.

    On label arm m, do m whole-ring shifts before Fourier reading the arm.
    Descending nearest-neighbor full swaps implement one shift. For sharp
    loads zero and one, the finite contrast phase for every booked π swap
    is one, even while an occupied port crosses a vacancy.
    """
    labels = list(range(N))
    for i in range(N-2, -1, -1):
        labels[i], labels[i+1] = labels[i+1], labels[i]
    assert labels == [(site-1) % N for site in range(N)]
    result = []
    for mode in range(N):
        projected = sum(np.exp(2j*np.pi*mode*shift/N)*np.roll(state, (shift, shift), axis=(0, 1))
                        for shift in range(N))/N
        result.append(float(np.vdot(projected, projected).real))
    np.testing.assert_allclose(sum(result), 1, atol=1e-12)
    return np.array(result)


def histogram(p, copies, rng):
    rates = np.maximum(p, 0)
    return rng.multinomial(copies, rates / rates.sum()).tolist()


def acquire_bins(probabilities, arrival_probability, rng):
    """First locate and park the spectator; compare the remaining tag with one chosen mode."""
    records = []
    for j, p in enumerate(probabilities):
        copies = int(rng.binomial(ATTEMPTS, arrival_probability))
        hits = int(rng.binomial(copies, np.clip(p, 0, 1)))
        # Two tags / single-tag controls, two times, twelve independently booked mode bins.
        lo, hi = binomial_bounds(hits, copies, .01/(4*2*N))
        records.append({"j":j, "received":copies, "yes":hits, "rate":hits/copies,
                        "bounds":[lo, hi]})
    return records


def score(bins):
    """Estimate signed principal translation label; retain both endpoints of the Nyquist bin."""
    center = lo = hi = 0.0
    for row in bins:
        j = row["j"]
        lower, upper = row["bounds"]
        if j == N//2:
            lo -= j*upper
            hi += j*upper
        else:
            label = j if j < N//2 else j-N
            center += label*row["rate"]
            lo += min(label*lower, label*upper)
            hi += max(label*lower, label*upper)
    return {"midpoint_score_with_nyquist_split":center, "signed_mean_bounds":[lo, hi]}


def summarize_change(before, after):
    b = score(before)
    a = score(after)
    low = a["signed_mean_bounds"][0] - b["signed_mean_bounds"][1]
    high = a["signed_mean_bounds"][1] - b["signed_mean_bounds"][0]
    return {"before":b, "after":a, "change_bounds_mode_units":[low, high],
            "change_bounds_radians":[2*np.pi*low/N, 2*np.pi*high/N]}


def experiment():
    source = measure()
    geometry = json.loads((DATA/"compact-cells.json").read_bytes())
    case = next(c for c in geometry["cases"] if c["id"] == source["fixture"])
    transfer = route(case, geometry["internal"])
    assert transfer["path"][0] == source["pulse_and_pointer"]
    enrollment = custody(geometry["internal"], transfer)
    received = source["receiver_port_probability_before_pulse"]
    rng = np.random.default_rng(SEED)
    bank = selector_bank()
    lower, upper = packet(0, 1), packet(6, -1)
    initial = np.outer(lower, upper)
    assert max(abs(np.diag(initial))) == 0
    placements = [(i, j) for i in range(N) for j in range(N) if i != j]
    left, right = np.array(placements).T
    h = free_generator(placements)
    energies, vectors = eigh(h)
    amplitudes = vectors.conj().T @ initial[left, right]
    joint_initial = total_modes(initial)
    two_tag = []
    mode_records = {"lower":[], "upper":[]}
    for time in EXPOSURES:
        state = initial.copy()
        if time:
            state[left, right] = vectors @ (np.exp(-1j*time*energies)*amplitudes)
        # Reflection about the midpoint and exchange of the two tags preserve
        # this particular preparation and the native law. They reverse signed
        # translation. Modulo conservation alone would not entail equal recoil.
        mirror = (6 - np.arange(N)) % N
        np.testing.assert_allclose(state, state.T[np.ix_(mirror, mirror)], atol=4e-13)
        joint = total_modes(state)
        np.testing.assert_allclose(joint, joint_initial, atol=4e-13)
        # Conditional upper-location projection j leaves state[:,j]. Momentum
        # of the surviving lower is read after transposing only that upper into
        # the known buffer. Swapping the tag roles gives the independent upper bank.
        lower_p = (abs(bank @ state)**2).sum(axis=1)
        upper_p = (abs(state @ bank.T)**2).sum(axis=0)
        np.testing.assert_allclose(lower_p, upper_p[(-np.arange(N)) % N], atol=2e-13)
        witnesses = {}
        record = {"time":time, "position_bins":{}}
        for tag, pos_p, mode_p in [("lower",(abs(state)**2).sum(axis=1),lower_p),
                                   ("upper",(abs(state)**2).sum(axis=0),upper_p)]:
            copies = int(rng.binomial(ATTEMPTS, received))
            record["position_bins"][tag] = histogram(pos_p, copies, rng)
            if time in (0, 6):
                witnesses[tag] = acquire_bins(mode_p, received, rng)
                mode_records[tag].append(witnesses[tag])
        adjacent = float(sum(abs(state[i,j])**2 for i,j in placements if (i-j)%N in (1,N-1)))
        copies = int(rng.binomial(ATTEMPTS, received))
        record.update({"adjacent_shots":copies, "adjacent_hits":int(rng.binomial(copies, adjacent)),
                       "predicted_adjacent_probability":adjacent, "individual_mode_banks":witnesses})
        if time in (0, 6):
            copies = int(rng.binomial(ATTEMPTS, received))
            record["joint_translation_mode_counts"] = histogram(joint, copies, rng)
        two_tag.append(record)

    single = {}
    hs = free_generator([(i,) for i in range(N)])
    es, vs = eigh(hs)
    for name, packet_input in (("lower",lower), ("upper",upper)):
        initial_freq = abs(bank @ packet_input)**2
        final = vs @ (np.exp(-6j*es)*(vs.conj().T @ packet_input))
        np.testing.assert_allclose(abs(bank @ final)**2, initial_freq, atol=3e-14)
        bins = [acquire_bins(abs(bank @ stock)**2, received, rng) for stock in (packet_input, final)]
        change = summarize_change(*bins)
        assert change["change_bounds_mode_units"][0] < 0 < change["change_bounds_mode_units"][1]
        single[name] = {"mode_banks":bins, "change":change}
    shifts = {tag:summarize_change(*data) for tag, data in mode_records.items()}
    assert shifts["lower"]["change_bounds_mode_units"][1] < 0
    assert shifts["upper"]["change_bounds_mode_units"][0] > 0
    return {"fixture":case["id"], "release_geometry_sha256":source["geometry_sha256"],
            "custody_and_projectile":enrollment, "tag_translation_unit_radians":2*np.pi/N,
            "preparation":"Disjoint three-port packets at cycle positions 0 and 6, phased by +1 and -1 harmonics.",
            "controls":"Retain either packet alone in the chamber and expose it for the same duration. The same arrival herald triggers the matched upper-only preparation on an independent copy.",
            "attempts_per_register":ATTEMPTS, "seed":SEED, "original_arrival_probability":received,
            "two_stock_readings":two_tag, "one_stock_controls":single, "impulse_comparison":shifts,
            "total_translation_distribution_before_and_after":joint_initial.tolist(),
            "individual_mode_coverage":"Simultaneous 99% bounds for all 96 individual bin rates, conditional on the original arrival. The intervals include both signs for principal-zone boundary momentum.",
            "recoil_symmetry":"Reflection about the packet midpoint followed by exchange of the two tag labels preserves the initial preparation and the free generator, giving reversed individual mode distributions.",
            "scope":"Exchange of the periodic guide's translation label. Total translation is conserved modulo 2π. Bounds in the principal zone include either sign of the Nyquist bin. A physical mechanical momentum standard would require additional measurement."}


if __name__ == "__main__":
    print(json.dumps(experiment(), indent=2))
