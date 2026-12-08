#!/usr/bin/env python3
"""Package the E14--E22 standalone checks with byte manifests and instructions.

python3 tools/build-evidence-bundles.py                    package every bundle from the files as they are
python3 tools/build-evidence-bundles.py --refresh-replays  first rerun the E17--E22 checks from this repository
                                                            and rewrite their receipts, figure and record downloads
"""
import argparse
from hashlib import sha256
import gzip
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
CHECKS = ROOT / "docs/data/evidence/checks"
BUNDLES = {
    "observer_protocol": {
        "evidence_id": "E14",
        "title": "Observer conditioning and a declared causal protocol",
        "dependencies": ["numpy"],
        "command": "python3 observer_protocol_check.py --output replay.json",
        "files": ["observer_protocol_check.py", "observer_protocol_checks.json",
                  "observer_protocol_inputs.json", "observer_protocol_public_records.json.gz"],
        "scope": "Independent replay against retained public JS/WASM outputs. The added DAG records declared quantum carrier, control and receipt dependencies. This is not a fresh acquisition, a metric calculation or a continuum certificate.",
        "source_urls": [
            "https://github.com/muellerberndt/large-defect-collider/blob/9b9ea648126c0ec42031e9d9d0f43612c84000c2/docs/LSS/work-bay.js",
            "https://github.com/muellerberndt/large-defect-collider/blob/9b9ea648126c0ec42031e9d9d0f43612c84000c2/science/unified_instrument/REPORT.md",
        ],
        "notes": "The original input and gzip bytes are preserved. Their hashes are enforced by the checker. The gzip retains the historical source hashes, JS/WASM branch matrices and other public outputs from the same run; E14 replays the 24 protocols only. The source code and WASM are not executed by this Python checker. It spells out P=diag(1,0), E=[[1,-1],[-1,1]]/2 and X=[[0,1],[1,0]] without any private import. Observer conditioning groups terminal histories without deleting intervening physical operations. Identity subdivisions preserve all original reachability relations. A deliberately omitted quantum carrier dependency is rejected.",
    },
    "representation_readout": {
        "evidence_id": "E15",
        "title": "Finite exterior charge sectors and a selective pointer",
        "dependencies": ["sympy"],
        "command": "python3 representation_readout_check.py --output replay.json",
        "files": ["representation_readout_check.py", "representation_readout_checks.json"],
        "scope": "Exact finite representation and apparatus construction on the declared 32-state exterior register. Coherent occupation controls and the four-bit pointer are added apparatus. No new native acquisition or particle identification is claimed.",
        "source_urls": ["https://ldc.floatingpragma.ai/evidence.html#E12"],
        "notes": "The Python checker independently constructs fermionic operators, current Casimirs, irreducible sectors and charge projectors. Five controlled additions implement the selective reader. All 512 joint basis states and all 1024 density matrix units for each of 16 outcomes are checked exactly. The q=0 outcome retains two neutral singlets. The integer label is q=6Y, not the seam electric charge. The selected 15-state representation packet is a construction within this exterior menu. Gauge-current directions transform in adjoint representations; they are distinct from these matter sectors.",
    },
    "bulk_dictionary": {
        "evidence_id": "E16",
        "title": "A null-depth counterexample and conditional metric decoder",
        "dependencies": ["numpy", "scipy", "sympy"],
        "command": "python3 bulk_dictionary_check.py --output replay.json",
        "files": ["bulk_dictionary_check.py", "bulk_dictionary_checks.json", "field_refinement_check.py"],
        "scope": "Exact finite declared-field diagnostic and conditional metric algebra. The ten-direction decoder assumes a calibrated four-dimensional Hadamard correlation limit; this bundle does not establish that limit for the native screen.",
        "source_urls": ["https://ldc.floatingpragma.ai/evidence.html#E10"],
        "notes": "The regular mesh is independently constructed with the same public helper used by E10. A disjoint-edge commutator is zero after one tick and 2/45 in units of i*kappa after two, whereas the proposed pointwise null-cone image has zero pairing. This rejects that dictionary without excluding a nonlocal map. The separate conditional metric calculation constructs ten spacelike directions, inverts the quadratic reading map exactly, checks all 1024 error-box corners and verifies a symbolic state-independent leading reciprocal correlation limit. Its largest inverse absolute row sum is 5. No numerical finite-separation Hadamard remainder is supplied.",
    },
}

REPOSITORY_URL = "https://github.com/muellerberndt/large-defect-collider"
# The E17--E22 replays read pinned Collider files. Each bundle carries byte copies of them, so that it also
# runs outside a clone. "receipt_bindings" names the receipt fields that hold the SHA-256 of a bundled file.
REPLAY_BUNDLES = {
    "strict_pair_protocol": {
        "evidence_id": "E17",
        "title": "Observer protocol on every strict pair",
        "dependencies": ["Python 3.10+", "SymPy", "Node.js 22+"],
        "check": "strict_pair_protocol_check.py",
        "receipt": "strict_pair_protocol_checks.json",
        "pinned": "law",
        "files": ["strict_pair_protocol_check.py", "strict_pair_protocol_checks.json",
                  "pinned_modules.py", "native_cohort_export.mjs"],
        "receipt_bindings": {"script_sha256": "strict_pair_protocol_check.py",
                             "export_script_sha256": "native_cohort_export.mjs"},
        "scope": "Exact enumeration in rational arithmetic of the declared stock and link readers on every strict pair of 51 native preparations. No outcome is sampled. The readers, the pointer and the modular phase gate are declared apparatus; the native settlement supplies the pairs.",
        "notes": "native_cohort_export.mjs settles Levels 1, 3 and 4 at seed 2026120113 and at the sixteen seeds 2026120800 to 2026120815 with the six pinned modules. The check reconstructs every peer address from the icosahedral face table, executes the three-read protocol on each strict pair and replays both charge histories of each pair with peer receipts. Add --records DIR to write the branch and charge record payloads. Their SHA-256 digests equal branch_records_sha256 and charge_records_sha256 in the receipt.",
    },
    "field_cohort": {
        "evidence_id": "E18",
        "title": "Native field cohort",
        "dependencies": ["Python 3.10+", "NumPy", "SciPy", "Node.js 22+"],
        "check": "field_cohort_check.py",
        "receipt": "field_cohort_checks.json",
        "pinned": "law",
        "files": ["field_cohort_check.py", "field_cohort_checks.json",
                  "pinned_modules.py", "native_cohort_export.mjs"],
        "receipt_bindings": {"script_sha256": "field_cohort_check.py",
                             "export_script_sha256": "native_cohort_export.mjs"},
        "scope": "Fresh native preparation and settlement replay with independently reconstructed field charts. The step h = 1/3 and the 250-step trajectories are declared. The summary statistics describe the 16 fresh seeds of each level and carry no confidence intervals.",
        "notes": "Every chart is rebuilt from the exported topology and offer masks. The check reads no simulator field matrix, stored eigenvalue or field trajectory. Largest eigenvalues come from SciPy and can differ in their last bits between builds. Add --figure-dir DIR with Matplotlib installed to draw the cohort figure.",
    },
    "order_intervals": {
        "evidence_id": "E19",
        "title": "Journal order intervals",
        "dependencies": ["Python 3.10+", "SciPy", "Node.js 22+"],
        "check": "order_intervals_check.py",
        "receipt": "order_intervals_checks.json",
        "pinned": "law",
        "files": ["order_intervals_check.py", "order_intervals_checks.json", "pinned_modules.py",
                  "order_intervals_export.mjs", "order_intervals_matched.mjs",
                  "registered_manifest_level1.json", "registered_manifest_level3.json",
                  "registered_manifest_level4.json"],
        "receipt_bindings": {"script_sha256": "order_intervals_check.py",
                             "export_script_sha256": "order_intervals_export.mjs",
                             "matched_script_sha256": "order_intervals_matched.mjs"},
        "scope": "Exact interval counts on the finite agreed orders of the registered preparation and of eight seeds. Deterministic journals are no Poisson sprinklings. The Myrheim-Meyer value is the flat-sprinkling reference statistic and estimates no dimension here.",
        "notes": "order_intervals_export.mjs exports the 30 registered intervals and the check counts them with its own code. order_intervals_matched.mjs compares the credited-supplier and all-consultation rules on 240 matched endpoint pairs and checks the 20 shared registered intervals against the Python counts. The registered release manifests of Levels 1, 3 and 4 are inputs bound by SHA-256. Add --matched-output FILE to keep the complete comparison.",
    },
    "signed_pulses": {
        "evidence_id": "E20",
        "title": "Signed field pulses",
        "dependencies": ["Python 3.10+", "NumPy", "SciPy", "Node.js 22+"],
        "check": "signed_pulses_check.py",
        "receipt": "signed_pulses_checks.json",
        "pinned": "field",
        "files": ["signed_pulses_check.py", "signed_pulses_checks.json",
                  "pinned_modules.py", "signed_pulses_probe.mjs"],
        "receipt_bindings": {"script_sha256": "signed_pulses_check.py",
                             "probe_script_sha256": "signed_pulses_probe.mjs"},
        "scope": "Fresh native replay of the pinned field step with an exact rational comparison. The kick, its location rule and the receiver choice are declared.",
        "notes": "signed_pulses_probe.mjs builds each chart with the eight pinned modules and reads both receiver owners after one step, with the kick and without it, on the zero background and with the receiver loaded by one unit. The check requires the difference -h^2 (C A^-1 C^T)_js with h = 1/3 in exact rationals on both backgrounds and opposite readings at the two owners. Spectra are rounded to eight decimals for storage.",
    },
    "source_phase": {
        "evidence_id": "E21",
        "title": "Source-dependent phase protocol",
        "dependencies": ["Python 3.10+", "NumPy", "Node.js 22+"],
        "check": "source_phase_check.py",
        "receipt": "source_phase_checks.json",
        "pinned": "law",
        "files": ["source_phase_check.py", "source_phase_checks.json",
                  "pinned_modules.py", "native_cohort_export.mjs"],
        "receipt_bindings": {"script_sha256": "source_phase_check.py",
                             "export_script_sha256": "native_cohort_export.mjs"},
        "scope": "Declared extension on native carriers. The source mass word, the radial addresses, the coupling G, Omega h and the phase law are declared design inputs. The outcome streams are seeded simulator trials under the declared instrument law.",
        "notes": "Native wiring, enrollment and receiver locations of the registered preparations come from native_cohort_export.mjs. One committed local record write is one observer tick. Readers A and B count equal ticks, and the source changes the phase per recorded ADVANCE write. The exact witness and the finite-precision error contract are computed with the trials.",
    },
    "charge_camera": {
        "evidence_id": "E22",
        "title": "Sharp charge camera and finite control menus",
        "dependencies": ["Python 3.10+", "SymPy"],
        "check": "charge_camera_check.py",
        "receipt": "charge_camera_checks.json",
        "pinned": "packets",
        "files": ["charge_camera_check.py", "charge_camera_checks.json",
                  "pinned_modules.py", "gauge_route_check.py"],
        "receipt_bindings": {"script_sha256": "charge_camera_check.py",
                             "current_algebra_helper_sha256": "gauge_route_check.py"},
        "scope": "Archived native records at their pinned commits and exact finite algebra. The closure of the control menus to G_12 and G_60 follows from a Lie-ideal argument. The check tests its finite matrix and number-theoretic inputs exactly and infers no density from a finite list of group elements.",
        "notes": "The four packets are read from the Git objects of their commits, or from byte copies, and checked by SHA-256 and Git blob SHA-1. gauge_route_check.py is the exact current-algebra helper of E12.",
    },
}


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def pinned_files(pins, kind):
    """The pinned Collider files of one replay as (commit, path, SHA-256) triples."""
    if kind == "law":
        return [(pins.LAW_COMMIT, path, digest) for path, digest in pins.LAW_MODULES.items()]
    if kind == "field":
        return [(pins.FIELD_COMMIT, path, digest) for path, digest in pins.FIELD_MODULES.items()]
    return [(*key.split(":", 1), digest) for key, (digest, _) in pins.PACKETS.items()]


def directory_option(kind):
    return "--packet-dir" if kind == "packets" else "--native-dir"


def bundle_command(definition):
    return f"python3 {definition['check']} {directory_option(definition['pinned'])} . --output replay.json"


def repository_command(definition):
    return f"python3 docs/data/evidence/checks/{definition['check']} --output replay.json"


def write_zip(path, members):
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for filename, content in sorted(members.items()):
            entry = zipfile.ZipInfo(filename, (1980, 1, 1, 0, 0, 0))
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, content)


def write_bundle(name, definition):
    files = {}
    for filename in definition["files"]:
        content = (CHECKS / filename).read_bytes()
        files[filename] = {"bytes": len(content), "sha256": sha256(content).hexdigest()}
    manifest = {"schema": "ldc.standalone-evidence-bundle.v1",
                **{key: value for key, value in definition.items() if key not in ("files", "notes")},
                "files": files}
    manifest_bytes = (json.dumps(manifest, indent=2) + "\n").encode()
    manifest_name = name + "_bundle_manifest.json"
    (CHECKS / manifest_name).write_bytes(manifest_bytes)
    readme = (f"# {definition['evidence_id']}: {definition['title']}\n\n"
              "Unzip this archive and run the command from its directory.\n\n"
              f"Dependencies: {', '.join(definition['dependencies'])}.\n\n"
              f"```sh\n{definition['command']}\n```\n\n"
              f"{definition['scope']}\n\n{definition['notes']}\n\n"
              "The neighbouring manifest binds every source, input and retained receipt by SHA-256. "
              "The evidence catalogue separately binds the ZIP and manifest. Pin both to the same repository commit when citing the result.\n")
    members = {filename: (CHECKS / filename).read_bytes() for filename in definition["files"]}
    members[manifest_name] = manifest_bytes
    members["README.md"] = readme.encode()
    write_zip(CHECKS / (name + "_bundle.zip"), members)
    print(f"{definition['evidence_id']}: {len(files)} source/input/receipt files bound and packaged.")


def check_receipt(definition):
    """Refuse to package a receipt that another version of its sources wrote."""
    receipt = json.loads((CHECKS / definition["receipt"]).read_text())
    for field, filename in definition["receipt_bindings"].items():
        if receipt.get(field) != sha256((CHECKS / filename).read_bytes()).hexdigest():
            raise SystemExit(f"{definition['receipt']}: {field} does not match {filename}. "
                             "Rerun with --refresh-replays.")


def write_replay_bundle(name, definition, pins):
    check_receipt(definition)
    files, members = {}, {}
    for filename in definition["files"]:
        content = (CHECKS / filename).read_bytes()
        files[filename] = {"bytes": len(content), "sha256": sha256(content).hexdigest()}
        members[filename] = content
    pinned = {}
    for commit, path, digest in pinned_files(pins, definition["pinned"]):
        content, _ = pins.read_pinned(commit, path, digest, ldc_root=ROOT)
        filename = Path(path).name
        assert filename not in members and filename not in pinned, filename
        pinned[filename] = {"repository": pins.REPOSITORY, "commit": commit, "path": path,
                            "bytes": len(content), "sha256": digest,
                            "git_blob_sha1": pins.git_blob_sha1(content)}
        members[filename] = content
    commits = sorted({entry["commit"] for entry in pinned.values()})
    manifest = {"schema": "ldc.standalone-evidence-bundle.v1",
                "evidence_id": definition["evidence_id"], "title": definition["title"],
                "dependencies": definition["dependencies"],
                "command": bundle_command(definition),
                "repository_command": repository_command(definition),
                "scope": definition["scope"],
                "source_urls": [f"{REPOSITORY_URL}/tree/{commit}" for commit in commits],
                "files": files, "pinned_files": pinned}
    manifest_bytes = (json.dumps(manifest, indent=2) + "\n").encode()
    manifest_name = name + "_bundle_manifest.json"
    (CHECKS / manifest_name).write_bytes(manifest_bytes)
    listing = "\n".join(f"- `{filename}`: `{entry['path']}` at commit `{entry['commit']}`"
                        for filename, entry in pinned.items())
    readme = (f"# {definition['evidence_id']}: {definition['title']}\n\n"
              "Unzip this archive and run the command from its directory.\n\n"
              f"Dependencies: {', '.join(definition['dependencies'])}.\n\n"
              f"```sh\n{manifest['command']}\n```\n\n"
              f"From the root of a clone of {pins.REPOSITORY} the same check runs as\n\n"
              f"```sh\n{manifest['repository_command']}\n```\n\n"
              "and reads the pinned files from the Git objects of their commit, or from the working tree when "
              "its bytes equal the pins.\n\n"
              f"{definition['scope']}\n\n{definition['notes']}\n\n"
              f"This archive carries byte copies of {len(pinned)} pinned Collider files:\n\n{listing}\n\n"
              "The check refuses any copy whose SHA-256 differs from its pin. "
              "The neighbouring manifest binds every source, pinned file and retained receipt by SHA-256. "
              "The evidence catalogue separately binds the ZIP and manifest. Pin both to the same repository commit when citing the result.\n")
    members[manifest_name] = manifest_bytes
    members["README.md"] = readme.encode()
    write_zip(CHECKS / (name + "_bundle.zip"), members)
    print(f"{definition['evidence_id']}: {len(files)} source/receipt files and {len(pinned)} pinned files bound and packaged.")


def gzip_bytes(payload):
    buffer = io.BytesIO()
    with gzip.GzipFile(filename="", mode="wb", fileobj=buffer, compresslevel=9, mtime=0) as stream:
        stream.write(payload)
    return buffer.getvalue()


def keep_compressed(payload, target):
    """Write a retained download as gzip unless the file holds exactly these decompressed bytes."""
    if target.exists() and gzip.decompress(target.read_bytes()) == payload:
        return
    target.write_bytes(gzip_bytes(payload))


def run_check(definition, *arguments):
    command = [sys.executable, str(CHECKS / definition["check"]), "--ldc-root", str(ROOT), *map(str, arguments)]
    done = subprocess.run(command, cwd=ROOT, capture_output=True, text=True)
    if done.returncode:
        raise SystemExit(f"{definition['check']} failed:\n{done.stdout}\n{done.stderr}")


def refresh_replays():
    """Rerun every E17--E22 check from this repository and rewrite its retained outputs."""
    with tempfile.TemporaryDirectory(prefix="ldc-evidence-refresh-") as temporary:
        temp = Path(temporary)
        for name, definition in REPLAY_BUNDLES.items():
            receipt = CHECKS / definition["receipt"]
            if name == "strict_pair_protocol":
                run_check(definition, "--output", receipt, "--records", temp / "records")
                for record in ("strict_pair_branch_records", "strict_pair_charge_records"):
                    keep_compressed((temp / "records" / (record + ".json")).read_bytes(),
                                    CHECKS / (record + ".json.gz"))
            elif name == "field_cohort":
                run_check(definition, "--output", receipt, "--figure-dir", CHECKS)
            elif name == "order_intervals":
                run_check(definition, "--output", receipt, "--matched-output", temp / "matched.json")
                keep_compressed((temp / "matched.json").read_bytes(), CHECKS / "order_intervals_matched.json.gz")
            else:
                run_check(definition, "--output", receipt)
            print(f"{definition['evidence_id']}: replayed from this repository.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--refresh-replays", action="store_true",
                        help="rerun the E17-E22 checks and rewrite their receipts, figure and record downloads")
    args = parser.parse_args()
    if args.refresh_replays:
        refresh_replays()
    for name, definition in BUNDLES.items():
        write_bundle(name, definition)
    pins = load_module("pinned_modules", CHECKS / "pinned_modules.py")
    for name, definition in REPLAY_BUNDLES.items():
        write_replay_bundle(name, definition, pins)
