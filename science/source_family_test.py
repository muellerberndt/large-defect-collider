"""Compare native weak-port switches on the two directions of one received birth."""
import argparse
from hashlib import sha256
import json
from math import ceil, floor, pi

import numpy as np
import sympy as sp
from scipy.linalg import expm

from birth_vacancy_pattern import prepare_profile
from birth_vacancy_recoil import DATA, binomial_bounds, local_generator, vacancy_selector
from birth_zero_exchange import measure
from model.experiments.joined_seam.current_epoch import PAULI, oriented_cell_frames
from model.executable_model.carrier import CELL_SEAMS
from model.candidate_laws.reciprocal_seam.openwave.row_02.defect_comparison.blind_spectroscopy.phase_access import (
    port_pulses,
)


def weak_bank(rng, releases, p_arrival, state, port, drive, conditional, family_alpha):
    """Fresh cohorts retain missed primary arrivals and terminal positions elsewhere."""
    out = state.copy()
    out[port] = drive @ out[port]
    seen = float(np.vdot(out[port], out[port]).real)
    upper = float(abs(out[port, 0])**2 / seen)
    np.testing.assert_allclose([seen, upper], [1/len(out), conditional], atol=3e-13)
    arrived = int(rng.binomial(releases, p_arrival))
    local = int(rng.binomial(arrived, seen))
    changed = int(rng.binomial(local, conditional))
    interval = binomial_bounds(changed, local, family_alpha)
    return {"releases": releases, "original_receiver_yes": arrived,
            "chamber_port_yes": local, "chamber_port_upper": changed,
            "conditional_upper_interval": [floor(interval[0]*1e8)/1e8, ceil(interval[1]*1e8)/1e8]}


def family_commutant(cycle, h, pulses):
    """Find the full complex-linear commutant on the one-load, five-level code."""
    n = len(cycle)
    edges = list(zip(cycle, cycle[1:]+cycle[:1]))
    seams = {frozenset(edge) for edge in CELL_SEAMS}
    assert sorted(cycle) == list(range(12)) and all(frozenset(e) in seams for e in edges)
    incidence = sp.zeros(len(edges), n)
    for row, (a, b) in enumerate(edges):
        assert h[a, b] == h[b, a] == -0.5
        incidence[row, a], incidence[row, b] = 1, -1
    # X commutes with every sharp position if and only if it is site-block
    # diagonal. Each nonzero hopping entry requires X_a=X_b, entry by entry.
    assert incidence.rank() == n-1
    assert incidence.extract([i for i in range(n) if i not in (5, 11)], range(n)).rank() == n-2

    # Sum of the twelve currents is 4 I₃ ⊕ −6 I₂: opposite axes cancel
    # the linear parts and their exact second moments fix the colour sum.
    frame, weak = oriented_cell_frames()
    for f in (frame, weak):
        norm_squared = f[:,0].dot(f[:,0])
        assert sp.simplify(f*f.T - 4*norm_squared*sp.eye(3)) == sp.zeros(3)
        assert f.rank() == 3 and all(sp.simplify(f[:,p].dot(f[:,p])-norm_squared) == 0 for p in range(12))
    for p in range(12):
        (q,) = (q for q in range(12) if frame[:,p]+frame[:,q] == sp.zeros(3, 1))
        assert weak[:,p]+weak[:,q] == sp.zeros(3, 1)
    # The centre separates colour and weak. In each of those blocks the
    # opposite-port differences span the three cross-product or Pauli matrices.
    cross = [sp.Matrix([[0,-z,y],[z,0,-x],[-y,x,0]]) for x,y,z in sp.eye(3).tolist()]
    def constraint_rank(generators):
        size = generators[0].rows
        equations = [sp.kronecker_product(g, sp.eye(size)) -
                     sp.kronecker_product(sp.eye(size), g.T) for g in generators]
        return sp.Matrix.vstack(*equations).rank()
    colour_rank, weak_rank = constraint_rank(cross), constraint_rank(PAULI)
    assert (colour_rank, weak_rank) == (8,3)
    # The only two surviving internal matrices are sector identities.
    # Conversely they commute with every actual port pulse.
    for p in range(12):
        colour_turn, weak_turn = pulses[p,1]
        gate = np.zeros((5,5), complex)
        gate[:3,:3], gate[3:,3:] = colour_turn, weak_turn
        # The three eigenphases are distinct. Thus commuting with the
        # registered finite turn also implies commuting with its generator.
        generator = (gate-gate.conj().T)/(2j*np.sin(pi/6))
        np.testing.assert_allclose(expm(1j*pi/6*generator), gate, atol=1e-13)
        for diagonal in ([1,1,1,0,0], [0,0,0,1,1]):
            proj = np.diag(diagonal)
            np.testing.assert_allclose(gate@proj, proj@gate, atol=1e-13)

    # Same initial sharp-position histograms with opposite neighbouring
    # phases separate a site projector that fails to commute with the hopping.
    site_a, site_b = cycle[:2]
    evolve = expm(-0.25j*h)
    location_reads = []
    for sign in (-1, 1):
        target = np.zeros(n, complex)
        target[:2] = [1/np.sqrt(2), sign*1j/np.sqrt(2)]
        stock = prepare_profile(cycle, target, vacancy_selector)
        location_reads.append(float(abs((evolve@stock)[site_b])**2))
    assert abs(location_reads[1]-location_reads[0]) > 0.1
    # Two weak preparations with the same Z histogram provide an independent
    # native pulse control for losing an internal coherence in a Z-only search.
    polar = [np.array([1, sign*1j])/np.sqrt(2) for sign in (-1, 1)]
    weak_reads = [[float(abs((pulses[p,1][1]@stock)[0])**2) for stock in polar] for p in range(12)]
    best = max(range(n), key=lambda p: abs(weak_reads[p][1]-weak_reads[p][0]))
    assert abs(weak_reads[best][1]-weak_reads[best][0]) > 0.1
    # Extra multiplicity is detectable by this method: all nine matrix units
    # on three independent weak copies commute with every I₃ ⊗ weak current.
    expanded = [sp.kronecker_product(sp.eye(3), g) for g in PAULI]
    assert 36-constraint_rank(expanded) == 9
    return {"registered_cycle": cycle, "connected_incidence_rank": n-1,
            "internal_current_centre": [4,4,4,-6,-6], "opposite_axis_ranks": [3,3],
            "local_colour_weak_commutator_ranks": [colour_rank,weak_rank],
            "full_five_level_operator_dimension": (5*n)**2,
            "commuting_with_all_positions_dimension": n*25,
            "after_connected_hopping_dimension": 25,
            "after_all_registered_local_currents_dimension": 2,
            "restricted_to_one_weak_doublet_commutant_dimension": 1,
            "two_cut_control_position_and_hopping_dimension_before_gauge": 50,
            "two_cut_control_gauge_commutant_dimension_lower_bound": 4,
            "added_three_weak_copies_commutant_dimension": 9,
            "position_superposition_control": {"initial_ports": [site_a,site_b],
                "initial_fraction_at_second_port": 0.5,"exposure": 0.25,
                "predicted_later_fraction_at_second_port": [round(x,9) for x in location_reads]},
            "weak_superposition_control": {"port": best,"both_initial_upper_fractions": 0.5,
                "predicted_upper_fractions_after_pulse": [round(x,9) for x in weak_reads[best]]},
            "scope": "Conserved family projectors on this bare one-stock guide, commuting with each sharp-position effect, the free hopping Hamiltonian and the full native local current actions. Extra internal copies and flavour-changing observables are separate constructions."}


def run():
    release = measure()
    work = json.loads((DATA/"birth-vacancy-recoil.json").read_bytes())
    inventory = json.loads((DATA/"electron-inventory.json").read_bytes())
    catalog = inventory["boards"]["l202"]["source_specific_branch_conditioned_meters"]
    (booking,) = (p for p in catalog if p["component"] == 4293383343)
    assert booking["source"] == release["source"][0] and booking["partner"] == release["partner"][0]
    assert booking["receiver"] == release["pulse_and_pointer"][0]
    assert booking["archive"]["active_Z_branch"] == "lower"
    assert work["fixture"] == release["fixture"] == booking["component"]
    assert work["release_geometry_sha256"] == release["geometry_sha256"]
    custody = work["custody"]
    assert custody["path"][0] == release["pulse_and_pointer"]
    assert custody["path"][-1] == [custody["outside_station"], custody["entry_port"]]
    assert custody["swap_count"] == len(custody["path"])-1 and custody["inverse_restores_all_stocks"]
    cycle = custody["cycle"]
    n = len(cycle)
    edges = list(zip(cycle, cycle[1:]+cycle[:1]))
    h = local_generator(edges)
    flight = expm(-1j*0.25*np.kron(h, np.eye(2)))
    empty_comparisons = work["empty_chamber_comparisons"]
    stationary = []
    for geometry, expected in (("cycle", 16), ("full_cell", 40)):
        assert empty_comparisons[geometry]["empty"]["measured_energy"] == 0
        occupied = empty_comparisons[geometry]["occupied"]
        assert occupied["measured_energy"] == expected
        degree = 2*len(occupied["nonzero_contrast_hits_by_seam"])//n
        stationary.append((degree, expected))
    (d1, e1), (d2, e2) = stationary
    assert (d1, d2) == (2, 5)
    per_contact = (e2-e1)/(d2-d1)
    residual = e1-d1*per_contact
    assert per_contact == work["kappa"] and residual == 0

    frames = [np.asarray(v.evalf(), float).T for v in oriented_cell_frames()]
    frames = [v / np.linalg.norm(v, axis=1)[:, None] for v in frames]
    pulses = port_pulses(frames, pi/6)
    protected = family_commutant(cycle, h, pulses)
    predictions = np.sin(pi/12)**2 * (1 - frames[1][:, 2]**2)
    # Break exact-axis ties by native port number before reading the simulated banks.
    ports = [next(i for i, p in enumerate(predictions) if abs(p-a)<1e-13)
             for a in (min(predictions), max(predictions))]
    switches, samples = {}, {}
    seed = 2026120243
    rng = np.random.default_rng(seed)
    shots = 2**20
    alpha = 0.01 / (2*len(ports)*3)
    for mode in (-1, 1):
        target = np.exp(2j*pi*mode*np.arange(n)/n)/np.sqrt(n)
        profile = prepare_profile(cycle, target, vacancy_selector)
        incoming = np.kron(profile, [0., 1.])
        energy = 16 + 1 - np.cos(2*pi/n)
        state = (flight @ incoming).reshape(n, 2)
        np.testing.assert_allclose(state.ravel(), np.exp(-0.25j*energy)*incoming, atol=3e-13)
        current = float(np.imag(sum(np.vdot(state[a], state[b]) for a, b in edges)))
        np.testing.assert_allclose(current, np.sin(2*pi*mode/n), atol=3e-13)
        for port in range(n):
            pulse = pulses[port, 1][1]
            returned = pulses[port, -1][1] @ pulse
            np.testing.assert_allclose(returned, np.eye(2), atol=1e-13)
            outgoing = pulse @ state[port]
            switched = abs(outgoing[0])**2 / np.vdot(outgoing, outgoing).real
            switches[mode, port] = float(switched)
            np.testing.assert_allclose(switched, predictions[port], atol=1e-13)
            if port in ports:
                for label, drive, expected in (("pulse", pulse, predictions[port]),
                                               ("idle", np.eye(2), 0.), ("undo", returned, 0.)):
                    samples[f"{mode}/{port}/{label}"] = weak_bank(rng, shots,
                        release["receiver_port_probability_before_pulse"], state, port,
                        drive, expected, alpha)
    differences = {p: max(abs(switches[m, p]-predictions[p]) for m in (-1,1)) for p in range(n)}
    contrast_bounds = {}
    for p in ports:
        forward = samples[f"1/{p}/pulse"]["conditional_upper_interval"]
        backward = samples[f"-1/{p}/pulse"]["conditional_upper_interval"]
        contrast_bounds[str(p)] = [floor((forward[0]-backward[1])*1e7)/1e7,
                                   ceil((forward[1]-backward[0])*1e7)/1e7]
    return {"fixture": booking["component"], "original_archive_axes": [booking["archive"]["active_axis"],
            booking["archive"]["partner_axis"]], "original_receiver": release["pulse_and_pointer"],
            "added_free_release_exposure": release["free_exposure"],
            "original_receiver_probability_in_added_release": round(release["receiver_port_probability_before_pulse"],12),
            "custody_sha256": sha256(json.dumps(custody,sort_keys=True).encode()).hexdigest(),
            "chamber": custody["outside_station"], "staging_swaps": custody["swap_count"],
            "measured_native_energy_above_vacancy": {"cycle": 16, "full_cell": 40},
            "stationary_affine_contact_fit": {"native_degrees": [d1,d2], "per_open_contact": per_contact,
                "degree_independent_offset_in_measured_seam_energy": residual,
                "scope": "A common constant and a common energy per open contact fitted to the two occupied-minus-empty seam readings. Other physical energy operators were not read."},
            "mode_energies": round(float(energy),10), "oriented_currents": [-0.5,0.5],
            "native_weak_flip_probability_by_port": [round(float(p),10) for p in predictions],
            "max_discrepancy_from_factorized_motion_and_internal_law": round(max(differences.values()),13),
            "protected_family_search": protected,
            "mode_reversal_contrast_intervals_joint_99": contrast_bounds, "simulated_counts": samples,
            "seed": seed, "reader": "Local upper weak Z and stock at the pulsed chamber port. The original experimental lower stock is routed, shaped and released before this internal pulse.",
            "scope": "The measured direction is cyclic translation. No spatial helicity, neutral daughter flight or family-specific weak coupling is supplied."}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    result = run()
    if args.verify:
        assert result == json.loads((DATA/"source-family-test.json").read_bytes())
        print("Verified original source, chamber motion and weak-current observations.")
    else:
        print(json.dumps(result, indent=2))
