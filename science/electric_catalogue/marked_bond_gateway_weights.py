"""Test the fixed local exchange line against changes in positive gateway weights."""
import hashlib
import json
from collections import Counter

import numpy as np
import sympy as sp
from scipy.sparse.linalg import expm_multiply

from marked_bond_camera import ROOT, camera_inputs, collar_operator, compact_preparation
from marked_bond_receiver_controls import hop_rings

ENERGY = (5 + np.sqrt(5)) / 2
EXPOSURES = (0.25, 1.0, 2.0, 8.0)


def exact_local_projector(home, rows):
    h = sp.Matrix([[sp.Rational(float(entry)) for entry in row] for row in home])
    x = sp.Symbol("x")
    assert h.charpoly(x).as_poly().as_expr() == sp.expand(x*(x-3)**5*(x*x-5*x+5)**3)
    level = (5 + sp.sqrt(5)) / 2
    projector = sp.eye(12)
    for other in (0, 3, (5-sp.sqrt(5))/2):
        projector = projector * (h - other*sp.eye(12)) / (level-other)
    projector = projector.applyfunc(sp.simplify)
    triples = Counter(tuple(sorted(row[3])) for row in rows.values())
    certificate = []
    for ports, count in sorted(triples.items()):
        assert len(ports) == len(set(ports)) == 3
        determinant = sp.simplify(projector.extract(ports, ports).det())
        assert determinant.is_positive
        certificate.append({"ports": ports, "owners": count, "exact_gram_determinant": str(determinant)})
    return np.array(projector, dtype=float), certificate


def test_collar(rows, home, local_projector, site, radius, collar, check_trace):
    source, partner = site["source_offset"], site["partner_offset"]
    cells = set.union(*hop_rings(rows, source)[:radius+1])
    index, original = collar_operator(rows, home, cells)
    local = np.kron(np.eye(len(cells)), home)
    left, right = np.where(np.triu(original-local, k=1) < 0)
    assert len(set(left) | set(right)) == 2*len(left)  # One gateway per used mouth.
    incidence = np.zeros((len(original), len(left)))
    incidence[left, np.arange(len(left))] = 1
    incidence[right, np.arange(len(left))] = -1
    assert np.array_equal(original, local + (incidence @ incidence.T)/2)

    modes, port, weights = compact_preparation(home, rows[source][3])
    assert port == site["preparation_port"]
    launch = modes @ weights
    a, b = site["marked_bond"]
    launch[[a, b]] = launch[[b, a]]
    prepared = np.zeros(len(local))
    prepared[12*index[source]:12*(index[source]+1)] = launch

    # Project first onto the product of local eigenspaces, then onto equal gateway amplitudes.
    product = np.kron(np.eye(len(cells)), local_projector)
    projected_incidence = product @ incidence
    line = product @ prepared
    line -= projected_incidence @ np.linalg.solve(incidence.T @ projected_incidence, incidence.T @ line)
    assert np.linalg.norm(incidence.T @ line) < 1e-12

    held = collar["held_ports_by_hop"]
    detectors = [12*index[partner]+site["partner_port"]]
    detectors.extend(12*index[r["observer_offset"]]+r["port"] for r in held)
    assert np.allclose(abs(line[detectors]), [collar["marked_partner_amplitude"]]
                       + [r["marked_amplitude"] for r in held], atol=1e-11, rtol=0)
    record = {"radius": radius, "owners": len(cells), "gateways": len(left),
              "predicted_line_dimension": 3*len(cells)-len(left),
              "predicted_signed_partner_line": float(line[detectors[0]]),
              "held_lines": [{**{k: r[k] for k in ("observer_offset", "port", "hops")},
                              "signed_amplitude": float(line[detector])}
                             for r, detector in zip(held, detectors[1:])],
              "weight_arms": {}}
    for name, factors in (
        ("original", np.ones(len(left))),
        ("quarter_strength", np.full(len(left), 0.25)),
        ("uneven_positive", np.resize([0.25, 0.5, 1.0, 2.0], len(left))),
    ):
        operator = local + (incidence * factors) @ incidence.T / 2
        energies, vectors = np.linalg.eigh(operator)
        band = abs(energies - ENERGY) < 1e-8
        assert band.sum() == record["predicted_line_dimension"]
        line_from_dynamics = vectors[:, band] @ (vectors[:, band].T @ prepared)
        delta = np.linalg.norm(line_from_dynamics - line)
        assert delta < 1e-10
        residues = vectors[detectors[0]] * (vectors.T @ prepared)
        trace = np.exp(-1j*np.outer(EXPOSURES, energies-3)) @ residues
        if check_trace:
            direct = [expm_multiply(-1j*t*operator, prepared)[detectors[0]] * np.exp(3j*t)
                      for t in EXPOSURES]
            assert np.allclose(trace, direct, atol=1e-10, rtol=0)
        if name == "original":
            reference = trace
        record["weight_arms"][name] = {
            "line_vector_error": float(delta),
            "maximum_quadrature_change_from_original": float(max(abs(trace-reference))),
            "partner_quadratures_re_im": [[float(z.real), float(z.imag)] for z in trace],
        }
    return record


def run():
    packet, rows, _, home, digest = camera_inputs()
    raw = (ROOT / "docs/LSS/data/marked-bond-receiver-controls.json").read_bytes()
    prior = json.loads(raw)
    assert digest == prior["camera_sha256"]
    projector, certificate = exact_local_projector(home, rows)
    sites = [{"source_offset": s["source_offset"], "partner_offset": s["partner_offset"],
              "partner_port": s["partner_port"],
              "collars": [test_collar(rows, home, projector, s, c["radius"], c, i == 0)
                          for c in s["collars"]]}
             for i, s in enumerate(prior["sites"])]
    return {
        "scope": "Commissioned single-excitation exchange on the archived electric camera. "
                 "Hold the source, port map and detector fixed while changing positive gateway weights.",
        "release": packet["release"], "run": packet["run"], "camera_sha256": digest,
        "manifest_sha256": prior["manifest_sha256"],
        "receiver_controls_sha256": hashlib.sha256(raw).hexdigest(),
        "frequency": "(sqrt(5)-1)/2", "exact_mouth_certificates": certificate,
        "uneven_order": "Edges ordered by source and then destination linear port index within the collar.",
        "exposures": EXPOSURES, "sites": sites,
    }


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
