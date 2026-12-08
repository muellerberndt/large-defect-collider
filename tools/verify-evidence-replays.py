#!/usr/bin/env python3
"""Verify the E17--E22 replay bundles and rerun every replay against its retained receipt.

Each ZIP must hold its manifest, its README, the listed check files with the bytes of the files beside the
catalogue, and byte copies of the pinned Collider files with their pinned SHA-256 and Git blob SHA-1.
Every check then runs twice: from this repository, reading the pinned files from Git objects or from the
working tree, and from its extracted bundle, reading the byte copies. Each fresh receipt must equal the
retained receipt. Integers, strings, rationals and digests must match exactly. Floating-point readings must
agree within a relative tolerance of 5e-9 (absolute 5e-10 near zero), since eigenvalue solvers and math
libraries can differ in their last bits. The E17 record payloads and the E19 matched comparison are
regenerated and compared with the retained compressed downloads.
Controls: a pinned byte copy with one added byte and a missing byte copy each stop a check, and the
comparison rejects a changed count, a changed digest and a reading moved beyond the tolerance.
A shallow clone that lacks a pinned commit, and whose working tree differs from the pin, skips the
repository route of that check and keeps the bundle route.
Exits with status 77 when NumPy, SciPy, SymPy or Node.js is missing.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import copy
import gzip
from hashlib import sha256
import importlib.util
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile

try:
    import numpy  # noqa: F401 -- required by the field, pulse and phase checks
    import scipy  # noqa: F401 -- required by the field, interval and pulse checks
    import sympy  # noqa: F401 -- required by the exact pair and camera checks
except ImportError:
    print("NumPy, SciPy and SymPy are required for the E17--E22 replays.", file=sys.stderr)
    raise SystemExit(77)
if shutil.which("node") is None:
    print("Node.js is required for the E17--E22 replays.", file=sys.stderr)
    raise SystemExit(77)

ROOT = Path(__file__).resolve().parents[1]
CHECKS = ROOT / "docs/data/evidence/checks"
RELATIVE, ABSOLUTE = 5e-9, 5e-10
# A digest of a payload with floating-point readings may differ only if the payload agrees within tolerance.
FLOAT_PAYLOAD_DIGEST = "$.matched_endpoint_comparison.matched_output_sha256"


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


builder = load_module("evidence_bundles", ROOT / "tools/build-evidence-bundles.py")
pins = load_module("pinned_modules", CHECKS / "pinned_modules.py")


def digest(data):
    return sha256(data).hexdigest()


def differences(a, b, path="$"):
    """Paths at which two JSON values differ; floats compare within the tolerance."""
    if isinstance(a, bool) or isinstance(b, bool):
        if a is not b:
            yield path
    elif isinstance(a, float) or isinstance(b, float):
        if not (isinstance(a, (int, float)) and isinstance(b, (int, float))
                and math.isclose(a, b, rel_tol=RELATIVE, abs_tol=ABSOLUTE)):
            yield path
    elif isinstance(a, dict) and isinstance(b, dict):
        if a.keys() != b.keys():
            yield path + " (keys)"
        for key in sorted(a.keys() & b.keys()):
            yield from differences(a[key], b[key], f"{path}.{key}")
    elif isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            yield path + " (length)"
        else:
            for index, (x, y) in enumerate(zip(a, b)):
                yield from differences(x, y, f"{path}[{index}]")
    elif type(a) is not type(b) or a != b:
        yield path


def floats(value):
    if isinstance(value, float):
        return 1
    if isinstance(value, dict):
        return sum(floats(v) for v in value.values())
    if isinstance(value, list):
        return sum(floats(v) for v in value)
    return 0


def check_bundle(name, definition, destination):
    """Every member of one ZIP against its manifest, the loose files and the pins; then extract it."""
    manifest_path = CHECKS / (name + "_bundle_manifest.json")
    manifest = json.loads(manifest_path.read_text())
    assert manifest["schema"] == "ldc.standalone-evidence-bundle.v1"
    assert manifest["evidence_id"] == definition["evidence_id"] and manifest["title"] == definition["title"]
    assert manifest["command"] == builder.bundle_command(definition)
    assert manifest["repository_command"] == builder.repository_command(definition)
    assert list(manifest["files"]) == definition["files"]
    expected = {(Path(path).name, commit, path, sha) for commit, path, sha in builder.pinned_files(pins, definition["pinned"])}
    assert {(n, e["commit"], e["path"], e["sha256"]) for n, e in manifest["pinned_files"].items()} == expected, name
    builder.check_receipt(definition)
    members = 0
    with zipfile.ZipFile(CHECKS / (name + "_bundle.zip")) as archive:
        names = archive.namelist()
        assert len(names) == len(set(names)), name
        assert set(names) == set(manifest["files"]) | set(manifest["pinned_files"]) | {manifest_path.name, "README.md"}, name
        assert all(Path(p).name == p for p in names), "bundle paths must stay local"
        assert archive.read(manifest_path.name) == manifest_path.read_bytes()
        assert manifest["command"] in archive.read("README.md").decode()
        for filename, identity in manifest["files"].items():
            data = archive.read(filename)
            assert len(data) == identity["bytes"] and digest(data) == identity["sha256"], filename
            assert data == (CHECKS / filename).read_bytes(), filename
            members += 1
        for filename, identity in manifest["pinned_files"].items():
            data = archive.read(filename)
            assert len(data) == identity["bytes"] and digest(data) == identity["sha256"], filename
            assert pins.git_blob_sha1(data) == identity["git_blob_sha1"], filename
            members += 1
        archive.extractall(destination)
    return members, len(manifest["pinned_files"])


def repository_route(definition):
    """None when this clone supplies every pinned file, otherwise the reason it cannot."""
    for commit, path, expected in builder.pinned_files(pins, definition["pinned"]):
        try:
            pins.read_pinned(commit, path, expected, ldc_root=ROOT)
        except SystemExit as reason:
            return str(reason)
    return None


def run(job):
    label, command, cwd = job
    started = time.monotonic()
    done = subprocess.run([str(part) for part in command], cwd=cwd, capture_output=True, text=True)
    return label, done, time.monotonic() - started


def compare_receipt(label, fresh, retained, exempt=()):
    problems = [p for p in differences(fresh, retained) if p not in exempt]
    assert not problems, f"{label}: fresh receipt differs from the retained receipt at {problems[:8]}"


def check():
    started = time.monotonic()
    replays = builder.REPLAY_BUNDLES
    with tempfile.TemporaryDirectory(prefix="ldc-evidence-replays-") as temporary:
        temp = Path(temporary)
        members = copies = 0
        jobs, skipped = [], []
        for name, definition in replays.items():
            extracted = temp / "bundle" / name
            extracted.mkdir(parents=True)
            counted = check_bundle(name, definition, extracted)
            members += counted[0]
            copies += counted[1]
            option = builder.directory_option(definition["pinned"])
            for route in ("repository", "bundle"):
                output = temp / route / name / "out"
                output.mkdir(parents=True)
                extra = []
                if name == "strict_pair_protocol":
                    extra = ["--records", output / "records"]
                elif name == "order_intervals":
                    extra = ["--matched-output", output / "matched.json"]
                if route == "repository":
                    reason = repository_route(definition)
                    if reason:
                        skipped.append(f"{definition['evidence_id']} repository route: {reason}")
                        continue
                    command = [sys.executable, CHECKS / definition["check"], "--ldc-root", ROOT]
                    cwd = ROOT
                else:
                    command = [sys.executable, extracted / definition["check"], option, extracted]
                    cwd = extracted
                jobs.append(((name, route), [*command, "--output", output / "receipt.json", *extra], cwd))

        # Controls on copies of two extracted bundles: an altered and a missing pinned copy stop the check.
        altered = temp / "control-altered"
        shutil.copytree(temp / "bundle" / "source_phase", altered)
        with open(altered / "sphere-frame.js", "ab") as stream:
            stream.write(b" ")
        jobs.append((("control", "altered"), [sys.executable, altered / "source_phase_check.py",
                                              "--native-dir", altered, "--output", altered / "receipt.json"], altered))
        missing = temp / "control-missing"
        shutil.copytree(temp / "bundle" / "signed_pulses", missing)
        (missing / "electric-field.js").unlink()
        jobs.append((("control", "missing"), [sys.executable, missing / "signed_pulses_check.py",
                                              "--native-dir", missing, "--output", missing / "receipt.json"], missing))

        workers = max(1, min(len(jobs), os.cpu_count() or 1))
        with ThreadPoolExecutor(max_workers=workers) as pool:
            finished = {label: (done, seconds) for label, done, seconds in pool.map(run, jobs)}

        done, _ = finished[("control", "altered")]
        assert done.returncode != 0 and "differs from the pin" in done.stderr, done.stderr[-400:]
        assert not (altered / "receipt.json").exists()
        done, _ = finished[("control", "missing")]
        assert done.returncode != 0 and "electric-field.js is missing" in done.stderr, done.stderr[-400:]

        timings, compared_floats = {}, 0
        for name, definition in replays.items():
            retained = json.loads((CHECKS / definition["receipt"]).read_text())
            compared_floats += floats(retained)
            for route in ("repository", "bundle"):
                if (name, route) not in finished:
                    continue
                done, seconds = finished[(name, route)]
                label = f"{definition['evidence_id']} {route} route"
                assert done.returncode == 0, f"{label} failed:\n{done.stdout[-1500:]}\n{done.stderr[-1500:]}"
                timings[label] = seconds
                output = temp / route / name / "out"
                fresh = json.loads((output / "receipt.json").read_text())
                for field, filename in definition["receipt_bindings"].items():
                    assert fresh[field] == digest((CHECKS / filename).read_bytes()), f"{label}: {field}"
                exempt = ()
                if name == "strict_pair_protocol":
                    for record, field in (("strict_pair_branch_records", "branch_records_sha256"),
                                          ("strict_pair_charge_records", "charge_records_sha256")):
                        payload = (output / "records" / (record + ".json")).read_bytes()
                        kept = gzip.decompress((CHECKS / (record + ".json.gz")).read_bytes())
                        assert digest(payload) == fresh[field] == retained[field] == digest(kept), f"{label}: {record}"
                elif name == "order_intervals":
                    payload = (output / "matched.json").read_bytes()
                    kept = gzip.decompress((CHECKS / "order_intervals_matched.json.gz").read_bytes())
                    assert digest(kept) == retained["matched_endpoint_comparison"]["matched_output_sha256"]
                    assert digest(payload) == fresh["matched_endpoint_comparison"]["matched_output_sha256"]
                    if payload != kept:
                        problems = list(differences(json.loads(payload), json.loads(kept)))
                        assert not problems, f"{label}: matched comparison differs at {problems[:8]}"
                        exempt = (FLOAT_PAYLOAD_DIGEST,)
                compare_receipt(label, fresh, retained, exempt)

        # The comparison itself rejects a changed count, a changed digest and a reading beyond tolerance.
        camera = json.loads((CHECKS / "charge_camera_checks.json").read_text())
        changed = copy.deepcopy(camera)
        changed["records"]["level2_gateways"]["abstained"] += 1
        assert list(differences(changed, camera)) == ["$.records.level2_gateways.abstained"]
        pairs = json.loads((CHECKS / "strict_pair_protocol_checks.json").read_text())
        changed = copy.deepcopy(pairs)
        changed["branch_records_sha256"] = "0" + changed["branch_records_sha256"][1:]
        assert list(differences(changed, pairs)) == ["$.branch_records_sha256"]
        cohort = json.loads((CHECKS / "field_cohort_checks.json").read_text())
        moved = copy.deepcopy(cohort)
        moved["registered"][2]["lambda_max_unit"] *= 1 + 1e-6
        assert list(differences(moved, cohort)) == ["$.registered[2].lambda_max_unit"]
        moved["registered"][2]["lambda_max_unit"] = cohort["registered"][2]["lambda_max_unit"] * (1 + 1e-12)
        assert not list(differences(moved, cohort))

    for note in skipped:
        print("skipped " + note)
    durations = ", ".join(f"{label} {seconds:.0f}s" for label, seconds in sorted(timings.items()))
    print(f"PASS: {members} SHA-bound bundle members, {copies} of them pinned byte copies; {len(timings)} replays "
          f"from this repository and from the bundles equal their retained receipts ({compared_floats} "
          f"floating-point readings within {RELATIVE:g}, everything else exact); E17 records and the E19 "
          "comparison regenerated; altered and missing pinned copies stop the check; the comparison rejects a "
          f"changed count, digest and reading. {time.monotonic() - started:.0f}s in all ({durations}).")


if __name__ == "__main__":
    check()
