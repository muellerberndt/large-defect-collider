"""Compare receiver records for a marked bond, an all-bond pulse and a closed birth seam."""
import hashlib
import json

import numpy as np
from scipy.linalg import expm
from scipy.sparse.linalg import expm_multiply

from marked_bond_camera import ROOT, camera_inputs, collar_operator, compact_preparation

FREQUENCY = (np.sqrt(5) - 1) / 2
EXPOSURES = (0.0, 0.25, 1.0, 2.0, 8.0)


def hop_rings(rows, source):
    rings = [{source}]
    seen = {source}
    for _ in range(5):
        ring = {peer for key in rings[-1] for peer in rows[key][4]} - seen
        assert ring and ring <= rows.keys()
        rings.append(ring)
        seen.update(ring)
    return rings


def strongest_port(index, ring, spectral_read):
    ports = [(owner, port) for owner in sorted(ring) for port in range(12)]
    return max(ports, key=lambda pair: round(abs(spectral_read[12*index[pair[0]]+pair[1]]), 12))


def receiver_read(operator, prepared, detector, verify_trace):
    energies, vectors = np.linalg.eigh(operator)
    signed_residues = vectors[detector] * (vectors.T @ prepared)
    signed_line = abs(energies - 3 - FREQUENCY) < 1e-8
    trace = []
    if verify_trace:
        # Independent direct integration cross-checks the receiver quadratures, including phase.
        for time in EXPOSURES:
            spectral = np.exp(-1j*(energies-3)*time) @ signed_residues
            direct = expm_multiply(-1j*time*operator, prepared)[detector] * np.exp(3j*time)
            assert abs(spectral - direct) < 1e-10
            trace.append([time, float(direct.real), float(direct.imag)])
    return float(abs(signed_residues[signed_line].sum())), vectors[:, signed_line] @ (
        vectors[:, signed_line].T @ prepared
    ), trace


def measure(rows, edges, home, source, receiver, verify_trace):
    source_row = rows[source]
    gate = source_row[4].index(receiver)
    mouth = source_row[3][gate]
    receiver_port = rows[receiver][3][source_row[5][gate]]
    modes, prep_port, weights = compact_preparation(home, source_row[3])
    compact = modes @ weights
    # The marked bond is fixed by its action at the source alone before opening any receiver.
    incident = [edge for edge in edges if mouth in edge]
    left, right = max(incident, key=lambda edge: (round(abs(compact[edge[0]]-compact[edge[1]]), 12),
                                                tuple(-port for port in edge)))
    marked = compact.copy()
    marked[[left, right]] = marked[[right, left]]
    uniform = expm(-1j*np.pi*home) @ compact
    assert np.linalg.norm(uniform - np.exp(-3j*np.pi)*compact) < 1e-12
    rings = hop_rings(rows, source)
    result = {"source_offset": source, "partner_offset": receiver, "partner_port": receiver_port,
              "preparation_port": prep_port, "marked_bond": [left, right], "collars": []}
    for radius in (3, 5):
        cells = set.union(*rings[:radius+1])
        index, operator = collar_operator(rows, home, cells)
        _, closed = collar_operator(rows, home, cells, tuple(sorted((source, receiver))))
        launch = slice(12*index[source], 12*(index[source]+1))
        detector = 12*index[receiver]+receiver_port
        prepared = np.zeros(len(operator), dtype=complex)
        prepared[launch] = marked
        partner, spectral_read, marked_trace = receiver_read(operator, prepared, detector, verify_trace)
        closed_partner, _, closed_trace = receiver_read(closed, prepared, detector, verify_trace)
        if radius == 3:
            ports = [strongest_port(index, ring, spectral_read) for ring in rings[1:4]]
        prepared[launch] = uniform
        uniform_partner, uniform_read, uniform_trace = receiver_read(operator, prepared, detector, verify_trace)
        collar = {
            "radius": radius, "cells": len(cells), "marked_partner_amplitude": partner,
            "closed_seam_partner_amplitude": closed_partner,
            "uniform_partner_amplitude": uniform_partner,
            "held_ports_by_hop": [
                {"hops": hop, "observer_offset": owner, "port": port,
                 "marked_amplitude": float(abs(spectral_read[12*index[owner]+port])),
                 "uniform_amplitude": float(abs(uniform_read[12*index[owner]+port]))}
                for hop, (owner, port) in enumerate(ports, start=1)
            ],
        }
        if verify_trace:
            collar["partner_quadratures_time_re_im"] = {
                "marked": marked_trace, "closed_birth_seam": closed_trace, "uniform": uniform_trace,
            }
        result["collars"].append(collar)
    return result


def run():
    packet, rows, edges, home, camera_digest = camera_inputs()
    prior_path = ROOT / "docs/LSS/data/marked-bond-camera.json"
    prior_bytes = prior_path.read_bytes()
    prior = json.loads(prior_bytes)
    assert camera_digest == prior["camera_sha256"] and packet["run"] == prior["run"]
    sites = [measure(rows, edges, home, s["source_offset"], s["receiver_offset"], i == 0)
             for i, s in enumerate(prior["sites"])]
    return {
        "release": packet["release"], "run": packet["run"],
        "camera_sha256": camera_digest, "manifest_sha256": prior["manifest_sha256"],
        "prior_panel_sha256": hashlib.sha256(prior_bytes).hexdigest(),
        "frequency": FREQUENCY,
        "scope": "Calculated local held-reference quadratures in the commissioned single-excitation exchange model. "
                 "Source sites are from the previous panel. Radius-five collars can share observers. "
                 "The all-bond drive is a control for this prepared compact mode.",
        "receiver_selection": "Choose the strongest marked-bond port in each of the first three hop "
                              "rings of the radius-three collar. Reuse its address in the radius-five collar.",
        "sites": sites,
    }


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
