"""Export the two labelled openings and their six ordinary grant controls."""

from argparse import ArgumentParser
from dataclasses import replace
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
from law_dir import LAW_DIR
import sys

import numpy as np

HERE = Path(__file__).resolve().parent
PRESETS = "experiments/collisions/openings.json"


def export(case, prepare, settlement, reference):
    settings = {key: case[key] for key in ("level", "placement", "seed")}
    a = prepare(**settings, stock=1)
    donors = [path[0] for path in case["paths"]]
    if len(donors) != 2 or donors != [a.sources[k] for k in case["labels"]]:
        raise ValueError("Collision donor labels disagree with opening")
    for path, addresses in zip(case["paths"], case["addresses"], strict=True):
        if path[-1] != 0 or [a.address(h) for h in path] != addresses:
            raise ValueError("Collision addresses disagree with opening")
        if any(a.near[h, a.hand[h]] != v for h, v in zip(path, path[1:])):
            raise ValueError("Collision first sides disagree with opening")

    arms = {
        "joint": donors, "first": donors[:1], "second": donors[1:], "blank": [],
        "three": [0, 0, 0], "spread": a.near[0].tolist(),
    }
    references = {}
    for arm, grants in arms.items():
        loads = a.stock.copy()
        for h in grants:
            if not a.active[h]:
                raise ValueError("Grant to a collector")
            loads[h] += 1
        references[arm] = reference(replace(a, stock=loads), settlement)
    return {
        **settings, "stock": 1, "donors": donors, "labels": case["labels"],
        "near": a.near.ravel().tolist(), "hand": a.hand.tolist(), "sources": a.sources,
        "inactive": np.flatnonzero(~a.active[:a.sink]).tolist(), "bea": a.bea,
        "names": [str(n) for n in a.names], "reference": references,
    }


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--law-dir", type=Path,
                        default=LAW_DIR)
    args = parser.parse_args()
    root = args.law_dir.resolve()
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(root))
    from engine import Settlement, VERSION
    from opening import prepare

    spec = importlib.util.spec_from_file_location("inputs", HERE / "level-indexed-inputs.py")
    inputs = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(inputs)
    cases = json.loads((root / PRESETS).read_bytes())["cases"]
    if VERSION != "level_indexed_repair/0.1" or sorted(c["level"] for c in cases) != [4, 202]:
        raise ValueError("Unexpected law version or collision menu")
    data = {
        "law": VERSION,
        "sources": {name: sha256((root / name).read_bytes()).hexdigest()
                    for name in (*inputs.SOURCES, PRESETS)},
        "openings": {str(c["level"]): export(c, prepare, Settlement, inputs.reference)
                     for c in cases},
    }
    path = inputs.OUTPUT.with_name("hands.json")
    raw = (json.dumps(data, separators=(",", ":")) + "\n").encode()
    if args.verify:
        if path.read_bytes() != raw:
            raise SystemExit("Two-hand openings or native references have changed")
    else:
        path.write_bytes(raw)
    print("Verified" if args.verify else "Wrote", path, len(raw), sha256(raw).hexdigest())


if __name__ == "__main__":
    main()
