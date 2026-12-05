"""Check resolved colour directions and conditioned readouts from the deposited records."""
from fractions import Fraction
import hashlib
import json
from pathlib import Path

import numpy as np

DATA = Path(__file__).resolve().parents[2] / "docs" / "LSS" / "data"


def load(name, digests):
    raw = (DATA / name).read_bytes()
    digests[name] = hashlib.sha256(raw).hexdigest()
    return json.loads(raw)


def run():
    digests = {}
    gate = load("colour-resonance-gate.json", digests)
    custody = load("colour-link-custody.json", digests)
    assert gate["archive"] == custody["archive"]
    # The Frobenius error bound for an 8-by-8 matrix is also a spectral norm bound.
    entry_radius = gate["acquisition"]["joint_99_scalar_difference_radius"]
    spectral_radius = 8*entry_radius
    runs = {}
    for name, pair in gate["paired_runs"].items():
        runs[name] = {}
        for prep, record in pair["matrix"].items():
            block = np.asarray(record["signed_probability_differences"])[:8, :8]
            assert block.shape == (8, 8)
            singular = np.linalg.svd(block, compute_uv=False)
            assert np.allclose(singular, record["colour_singular_values"], atol=1e-12, rtol=1e-7)
            resolved = int(np.count_nonzero(singular > spectral_radius))
            assert resolved == record["resolved_colour_rank_lower_bound"]
            runs[name][prep] = {"resolved_directions": resolved,
                                "smallest_singular_value": float(singular[-1]),
                                "largest_singular_value": float(singular[0])}

    outcomes = {}
    for order, record in custody["exact_observer_outcomes"].items():
        arms = {}
        for arm, field in (("native", "native_tagged_joint_probabilities"),
                           ("supplied_twist", "supplied_twist_joint_probabilities")):
            locations = {key: {k: Fraction(v) for k, v in reads.items()}
                         for key, reads in record[field].items()}
            assert sum(p for reads in locations.values() for p in reads.values()) == 1
            returned = locations["receiver"]
            at_receiver = sum(returned.values())
            arms[arm] = {
                "singlet_at_address": str(sum(read["singlet"] for read in locations.values())),
                "original_tag_at_receiver": str(at_receiver),
                "singlet_given_original_tag_at_receiver": str(returned["singlet"]/at_receiver),
            }
        native = record["native_marginal_and_conditioned"]
        assert arms["native"]["singlet_at_address"] == native["address_singlet_return"]
        assert arms["native"]["original_tag_at_receiver"] == native["original_tag_at_receiver"]
        assert arms["native"]["singlet_given_original_tag_at_receiver"] == native["singlet_given_original_tag"]
        outcomes[order] = arms
    return {"scope": "Independent calculation from the deposited colour matrices and exact joint records.",
            "footprint": gate["footprint"], "input_sha256": digests,
            "simultaneous_99_spectral_error_bound": spectral_radius,
            "matrix_audit": runs, "custody_audit": outcomes}


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
