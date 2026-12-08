#!/usr/bin/env python3
"""Supply pinned Collider files to the E17-E22 checks and verify every byte.

A check names a commit of muellerberndt/large-defect-collider and the SHA-256
of every file it executes or reads. All pins are listed below. The bytes come
from the first route that applies:

1. a directory of byte copies, given with --native-dir or --packet-dir;
2. the Git objects of the pinned commit, in the repository given with
   --ldc-root or in the repository that contains the check;
3. the working tree of that repository, when its bytes equal the pin.

A missing file or a different SHA-256 stops the check. The route never
changes a result: every route delivers the same pinned bytes.
"""
from __future__ import annotations

from hashlib import sha1, sha256
import json
from pathlib import Path
import subprocess

REPOSITORY = "muellerberndt/large-defect-collider"
LAW_COMMIT = "1b9758b644a0da8408e3016a0f63827647534f6b"
LAW_MODULES = {
    "docs/LSS/native-preparation.js": "f9237f597def927d38e59119106f3dc833ffd17a07743161613564a35e65fed6",
    "docs/LSS/native-settlement.js": "7bd692b9b90cf0adfe6db1a13e312921e8e8742a1aa9a33de92792a05780b56c",
    "docs/LSS/causal-set.js": "0634517d1292858762860dd4e4392dddc95a2f5d69a20031c44846055a949532",
    "docs/LSS/whole-sphere.js": "6dc15e5caa1d1525ed6de7e2e799b5001f9644f5be9f472c3cc607380afe34c3",
    "docs/LSS/sphere-geometry.js": "6f9fee813ea1e3665991391be7ca8934a71d87e36f6ccf8a54224ab68dc45bdf",
    "docs/LSS/sphere-frame.js": "4a71efb45a73dc566d33c6e50009900f95ee7dc16f7dbeee9fe1f661f537efb0",
}
# The six modules have the same bytes at both commits. The field step first
# appears at FIELD_COMMIT, so the pulse check pins all eight files there.
FIELD_COMMIT = "a8956f09caa3c7cb2e6d4749a9d2a7e202171e27"
FIELD_MODULES = {
    **LAW_MODULES,
    "docs/LSS/electric-field.js": "6ce1b645705dfc526f1aaf113cae019658b14aa7c821b0f57c1e810334f434c6",
    "docs/LSS/sphere-field.js": "f03c0a550c047cdd0fa3a1f424bd6e8b16a0f52a26886147bb3692eb9a023f6e",
}
# The archived packets that the charge camera check reads, keyed by "commit:path":
# SHA-256 and Git blob SHA-1 of each file at its commit.
RIM_COMMIT = "99e95f015a4f9751683e4ab60bfeb6d01fac87b4"
PACKETS = {
    f"{RIM_COMMIT}:docs/LSS/data/excitations/level202-r7904-quark-rims.json":
        ("117c48aaac7bbd20854e5a93f128ac964b126b829e46bb2798e496226f366311", "fec181d7a3226ed7e517ae9ea8ab7e36fe43450b"),
    f"{RIM_COMMIT}:docs/LSS/data/excitations/level202-r7904-rim-transfer.json":
        ("0abde1f0105b666ac84129a22cdb63b3670795d8cbe5b63c1dca825b03175889", "abec2df4010d0a2b57b466138146aff7f5c9f7f5"),
    f"{FIELD_COMMIT}:docs/LSS/data/player-electric/birth-level2.json":
        ("6e8168ffcfda15e036368a0765b8906f05d1feae728cd26b96fcffc0b3f5524d", "828a80b0e6a7d08d8764011706a47828e31c8789"),
    f"{FIELD_COMMIT}:science/bay_census/results.json":
        ("b7d86911727ed966e286da62ead6d7465941b894989c09fc7e9a1d75c4c7418a", "22ce0dec136dbd32edf8561e9aabfe2f4874b512"),
}


def add_arguments(parser, directory_option="--native-dir"):
    parser.add_argument("--ldc-root", type=Path,
                        help="clone of the Collider that holds the pinned commit "
                             "(default: the repository that contains this check)")
    parser.add_argument(directory_option, type=Path, dest="pinned_dir",
                        help="directory of byte copies of the pinned files under their file names")


def repository(ldc_root=None):
    if ldc_root is not None:
        return Path(ldc_root).resolve()
    try:
        top = subprocess.run(["git", "-C", str(Path(__file__).resolve().parent),
                              "rev-parse", "--show-toplevel"], capture_output=True, text=True)
    except FileNotFoundError:
        return None
    return Path(top.stdout.strip()) if top.returncode == 0 else None


def git_blob_sha1(data):
    return sha1(b"blob %d\0" % len(data) + data).hexdigest()


def read_pinned(commit, path, expected, *, ldc_root=None, pinned_dir=None):
    """Return the pinned bytes of one file and the route that supplied them."""
    if pinned_dir is not None:
        candidate = Path(pinned_dir) / Path(path).name
        if not candidate.is_file():
            raise SystemExit(f"{candidate} is missing.")
        data, route = candidate.read_bytes(), "directory"
    else:
        root = repository(ldc_root)
        if root is None:
            raise SystemExit("Run the check inside a clone of " + REPOSITORY +
                             ", or pass --ldc-root PATH or a directory of byte copies.")
        try:
            shown = subprocess.run(["git", "-C", str(root), "show", f"{commit}:{path}"],
                                   capture_output=True)
        except FileNotFoundError:
            shown = None
        if shown is not None and shown.returncode == 0:
            data, route = shown.stdout, "git object"
        elif (root / path).is_file():
            data, route = (root / path).read_bytes(), "working tree"
        else:
            raise SystemExit(f"{path} is neither a Git object of {commit} nor a file in {root}.")
    digest = sha256(data).hexdigest()
    if digest != expected:
        raise SystemExit(f"{path}: SHA-256 {digest} differs from the pin {expected} "
                         f"of commit {commit} ({route}). Fetch the full history "
                         "(git fetch --unshallow) or supply byte copies.")
    return data, route


def materialize(commit, modules, destination, *, ldc_root=None, pinned_dir=None):
    """Write the pinned modules, flat, into an ES module directory."""
    destination = Path(destination)
    destination.mkdir(parents=True, exist_ok=True)
    (destination / "package.json").write_text('{"type":"module"}\n')
    routes = {}
    for path, expected in modules.items():
        data, routes[path] = read_pinned(commit, path, expected,
                                         ldc_root=ldc_root, pinned_dir=pinned_dir)
        (destination / Path(path).name).write_bytes(data)
    return routes


def source_record(commit, modules):
    """The source block that the node exports write for the pinned modules."""
    return {"repository": REPOSITORY, "commit": commit,
            "files": [{"path": path, "sha256": digest} for path, digest in modules.items()]}


def run_node(script, *arguments):
    """Run one node helper of these checks and return its standard output."""
    try:
        done = subprocess.run(["node", str(script), *map(str, arguments)],
                              capture_output=True, text=True)
    except FileNotFoundError:
        raise SystemExit("Node.js 22 or newer is required on PATH.")
    if done.returncode:
        raise SystemExit(f"{Path(script).name} failed:\n{done.stdout}\n{done.stderr}")
    return done.stdout


def canonical_bytes(payload):
    """Deterministic JSON bytes for a record payload, bound by SHA-256."""
    return (json.dumps(payload, sort_keys=True, separators=(",", ":")) + "\n").encode()
