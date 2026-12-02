"""Export the registered weak port turns and the calibrated electric weights for coherent probes."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/LSS/data/probe-port-words.json"


def build(repo):
    sys.path.insert(0, str(repo))
    from model.candidate_laws.reciprocal_seam.openwave.row_01.regional_moments import calibrated_turns
    from model.experiments.joined_seam.current_epoch import oriented_cell_frames
    commands, weights, _ = calibrated_turns()
    _, frame = oriented_cell_frames()
    pairs = [next(j for j in range(12) if frame[:, j] == -frame[:, i]) for i in range(12)]
    eye = np.eye(2)
    for p, back in enumerate(pairs):
        for s in (0, 1):
            u, inverse = commands[2*p+s], commands[2*p+1-s]
            require = lambda a,b: np.testing.assert_allclose(a,b,atol=2e-14)
            require(u.conj().T @ u, eye)
            require(inverse @ u, eye)
            require(commands[2*back+s] @ u, eye*np.exp((2*s-1)*1j*np.pi/6))
    files = ["model/experiments/joined_seam/current_epoch.py",
             "model/candidate_laws/reciprocal_seam/openwave/row_01/regional_moments.py",
             "model/candidate_laws/reciprocal_seam/openwave/row_02/vacancy-interferometer.json"]
    return {"version": 1, "antipodes": pairs, "weights": np.round(weights,12).tolist(),
            "turns": np.round(np.stack((commands.real, commands.imag), axis=-1), 12).tolist(),
            "input_sha256": {f: hashlib.sha256((repo/f).read_bytes()).hexdigest() for f in files}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rer", type=Path, default=ROOT.parent/"reverse-engineering-reality")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    raw = (json.dumps(build(args.rer), separators=(",",":"))+"\n").encode()
    if args.verify:
        assert OUT.read_bytes()==raw
    else:
        OUT.write_bytes(raw)
    print("24 native weak port turns and their antipodal and inverse controls verified.")
