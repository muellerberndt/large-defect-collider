"""Extract calibrated instrument geometries and named formations from the shipped atlas."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/LSS/data/probe-fixtures.json"
SELECTION = {"l202": [4293383343, 4290841757, 4391485517, 4290827250],
             "l13": [1719147, 161780]}
RADIUS = 5


def graph_modes(laplacian, center):
    """Project a point source into a full degenerate eigenspace to fix the basis convention."""
    values, vectors = np.linalg.eigh(laplacian)
    modes = []
    for target in (0, .32, 1.15, 2.4, 4.1):
        value = values[np.argmin(np.abs(values-target))]
        block = vectors[:, np.abs(values-value) < 1e-9]
        diagonal = (block*block).sum(axis=1)
        pivot = center if diagonal[center] > 1e-5 else int(np.argmax(diagonal))
        shape = block @ block[pivot]
        shape /= np.max(np.abs(shape))
        shape = np.round(shape, 11) + 0.
        error = np.max(np.abs(laplacian @ shape-value*shape))
        assert error < 1e-9 and all(abs(float(value)-m["lambda"]) > 1e-6 for m in modes)
        modes.append({"lambda": round(max(0., float(value)), 11), "profile": shape.tolist()})
    return modes


def extract(board, component, dest):
    cmd = ["node", "tools/slice.mjs", "--board", board, "--footprint", str(component),
           "--radius", str(RADIUS), "--output", str(dest)]
    subprocess.run(cmd, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    patch = json.loads(dest.read_bytes())
    assert patch["completed_radius"] == RADIUS and patch["mode"] == "archive"
    raw = subprocess.check_output(["node", "tools/replay.mjs", "--board", board, "--id", str(component)], cwd=ROOT)
    events = list(map(json.loads, raw.splitlines()))
    footprint = events[0]["readings"]
    selected = patch["selected_formation"]
    assert selected["source_offset"] == patch["center"]
    nodes = patch["nodes"]
    index = {n["offset"]: i for i, n in enumerate(nodes)}
    ports = []
    lap = np.zeros((len(nodes), len(nodes)))
    for i, node in enumerate(nodes):
        for gate in node["neighbors"]:
            other = index.get(gate["offset"])
            if other is None or other <= i:
                continue
            assert gate["verified"]
            ports.append([i, gate["slot"], other, gate["reverse_slot"]])
            lap[i, i] += 1
            lap[other, other] += 1
            lap[i, other] = lap[other, i] = -1
    assert len(ports) == len(patch["edges"])
    read = {k: footprint[k] for k in ("shape", "edges", "site_work_gaps", "bond_work_half_gaps",
            "endpoint_load_entropy_change_nats", "ordered_seam_load_entropy_change_nats",
            "lower_z", "upper_z", "third_receipts", "meter_lower_Q", "meter_upper_Q")}
    return {"board": board, "id": component, "radius": RADIUS,
            "shard_sha256": events[0]["expanded_shard_sha256"],
            "nodes": [n["offset"] for n in nodes], "rings": [n["ring"] for n in nodes],
            "positions": [[round(p, 6) for p in n["tangent"][:2]] for n in nodes], "ports": ports,
            "formation": selected, "records": read, "recoil_mass": None,
            "modes": graph_modes(lap, index[patch["center"]])}


def build():
    with TemporaryDirectory() as tmp:
        cases = [extract(board, k, Path(tmp)/"case.json") for board, ids in SELECTION.items() for k in ids]
    return {"version": 1, "cases": cases}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    payload = (json.dumps(build(), separators=(",", ":"), allow_nan=False)+"\n").encode()
    if args.verify:
        assert OUT.read_bytes() == payload, "The exported native graph or mode calibration has changed."
    else:
        OUT.write_bytes(payload)
    print(len(SELECTION["l202"]), "Level 202 and", len(SELECTION["l13"]), "Level 13 patches:",
          hashlib.sha256(payload).hexdigest())
