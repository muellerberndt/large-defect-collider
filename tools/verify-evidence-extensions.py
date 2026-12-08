#!/usr/bin/env python3
"""Verify the portable E14--E16 bundles and their nontrivial controls."""
from __future__ import annotations

from copy import deepcopy
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

try:
    import numpy as np
    import scipy  # noqa: F401 -- required by the standalone mesh construction
    import sympy  # noqa: F401 -- required by the exact checkers
except ImportError:
    print("NumPy, SciPy and SymPy are required for the E14--E16 checks.", file=sys.stderr)
    raise SystemExit(77)

ROOT = Path(__file__).resolve().parents[1]
CHECKS = ROOT / "docs/data/evidence/checks"


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def checked_run(path, output):
    run = subprocess.run([sys.executable, str(path), "--output", str(output)],
                         cwd=path.parent, capture_output=True, text=True)
    assert run.returncode == 0, run.stderr or run.stdout
    return json.loads(output.read_text())


def check():
    bundle_members = 0
    with tempfile.TemporaryDirectory(prefix="ldc-finite-evidence-") as temporary:
        temp = Path(temporary)
        results = {}
        for name in ("observer_protocol", "representation_readout", "bulk_dictionary"):
            manifest_path = CHECKS / (name + "_bundle_manifest.json")
            manifest = json.loads(manifest_path.read_text())
            destination = temp / name
            destination.mkdir()
            with zipfile.ZipFile(CHECKS / (name + "_bundle.zip")) as archive:
                names = archive.namelist()
                assert len(names) == len(set(names))
                assert set(names) == set(manifest["files"]) | {manifest_path.name, "README.md"}
                assert all(Path(p).name == p for p in names), "bundle paths must stay local"
                assert archive.read(manifest_path.name) == manifest_path.read_bytes()
                for filename, identity in manifest["files"].items():
                    data = archive.read(filename)
                    assert len(data) == identity["bytes"]
                    assert sha256(data).hexdigest() == identity["sha256"]
                    assert data == (CHECKS / filename).read_bytes()
                    bundle_members += 1
                archive.extractall(destination)
            checker = destination / (name + "_check.py")
            fresh = checked_run(checker, destination / "fresh.json")
            retained = json.loads((destination / (name + "_checks.json")).read_text())
            results[name] = fresh
            if name == "observer_protocol":
                assert fresh["checker_sha256"] == digest(checker)
                for key in ("protocols", "reference_dimensions", "branch_matrices_checked",
                            "positive_coarse_history_cases", "original_vertex_reachability_pairs",
                            "graphs", "input_sha256", "retained_public_bank_gzip_sha256"):
                    assert fresh[key] == retained[key], key
                assert all(v < fresh["tolerance"] for v in fresh["maximum_residuals"].values())
                # A source-bound replay must not accept altered retained inputs.
                changed = destination / "observer_protocol_inputs.json"
                changed.write_bytes(changed.read_bytes() + b" ")
                rejected = subprocess.run([sys.executable, str(checker)], cwd=destination,
                                          capture_output=True, text=True)
                assert rejected.returncode != 0 and "protocol input hash mismatch" in rejected.stderr
            else:
                assert fresh == retained, name

    assembly = load_module("standalone_protocol", CHECKS / "observer_protocol_check.py")
    # Coarse-graining a physical intermediate reading is not deleting it.
    protocol = {"preparation": {"referenceDim": 1, "density": [1,0,0,0,0,0,0,0]},
                "operations": [{"op": "read", "setting": "phase"},
                               {"op": "read", "setting": "flux"}]}
    kept = sum((rho for rho, _ in assembly.replay(protocol)), np.zeros((2,2), complex))
    omitted = deepcopy(protocol)
    omitted["operations"] = omitted["operations"][1:]
    absent = sum((rho for rho, _ in assembly.replay(omitted)), np.zeros((2,2), complex))
    assert np.max(np.abs(kept-absent)) == 0.5
    vertices, edges, required = assembly.compile_graph(protocol)
    try:
        assembly.require_declared_dependencies(vertices, edges | {("gate-1", "prep")}, required)
    except AssertionError:
        pass
    else:
        raise AssertionError("cyclic declared protocol was accepted")

    pointer = results["representation_readout"]["constructed_selective_instrument"]
    assert pointer["joint_basis_states_checked"] == 512
    assert pointer["matrix_units_per_outcome_checked"] == 1024
    assert pointer["exact_lueders_kraus_projectors"]
    assert not pointer["native_pulse_only_synthesis_claimed"]
    bulk = results["bulk_dictionary"]
    assert bulk["witness"]["two_tick_commutator_over_i_kappa"] == "2/45"
    assert bulk["witness"]["one_tick_commutator_over_i_kappa"] == "0"
    assert bulk["metric_decoder"]["maximum_inverse_absolute_row_sum"] == "5"
    assert bulk["metric_decoder"]["error_box_vertices_checked"] == 1024
    print(f"PASS: {bundle_members} SHA-bound bundle members; portable E14/E15/E16 replays; "
          "input-corruption, causal-cycle and disturbing-operation controls; exact pointer and bulk decoder.")


if __name__ == "__main__":
    check()
