#!/usr/bin/env python3
"""Package the E14--E16 standalone checks with byte manifests and instructions."""
from hashlib import sha256
import json
from pathlib import Path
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
    with zipfile.ZipFile(CHECKS / (name + "_bundle.zip"), "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for filename, content in sorted(members.items()):
            entry = zipfile.ZipInfo(filename, (1980, 1, 1, 0, 0, 0))
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, content)
    print(f"{definition['evidence_id']}: {len(files)} source/input/receipt files bound and packaged.")


if __name__ == "__main__":
    for name, definition in BUNDLES.items():
        write_bundle(name, definition)
