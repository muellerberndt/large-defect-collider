"""Export three v0.1 openings and independent native results for the Collider.

Run with Python, NumPy and a C compiler. The law's folder comes from LDC_LAW_DIR
(see law_dir.py) or --law-dir. Use --verify to compare without writing.
"""

from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
from law_dir import LAW_DIR
import sys

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs/kernel/level-indexed/inputs.json"
SOURCES = (
    "opening.py", "screen.py", "data/L202-321-equal-stock-original.npz",
    "engine.py", "rotor.c", "service.c", "ports.py", "three_phase.py",
)
FIELDS = (
    "tape stock hand sent credit debit mask page offer known front direct first progress"
).split()


def digest(array):
    """Hash every row and padding cell in the native field's original width."""
    little = np.ascontiguousarray(array, dtype=array.dtype.newbyteorder("<"))
    return sha256(memoryview(little).cast("B")).hexdigest()


def reference(opening, settlement):
    run = settlement(opening).advance()
    if not run.settled:
        raise RuntimeError("The native run did not reach quiescence")
    return {
        "payments": int(run.sent.sum()),
        "credits": run.credit[[0, opening.bea]].tolist(),
        "ack": run.ack.tolist(),
        "hashes": {key: digest(getattr(run, key)) for key in FIELDS},
    }


def export(prepare, settlement, level, placement, **control):
    settings = dict(level=level, placement=placement, seed=1477, stock=4)
    a = prepare(**settings)
    b = prepare(**settings, **control)
    # Both arms use exactly one contact graph, set of issuers and allocation.
    if a.names != b.names or a.sources != b.sources or a.bea != b.bea:
        raise ValueError("Reader or source identities changed in the control")
    for field in ("near", "active", "stock", "hand"):
        np.testing.assert_array_equal(getattr(a, field), getattr(b, field))
    return {
        **settings,
        "near": a.near.ravel().tolist(),
        "hand": a.hand.tolist(),
        "sources": a.sources,
        "inactive": np.flatnonzero(~a.active[:a.sink]).tolist(),
        "bea": a.bea,
        "names": [str(name) for name in a.names],
        "reference": {
            "ordinary": reference(a, settlement),
            "control": reference(b, settlement),
        },
    }


def flight_references(prepare, settlement, level, seed=1477):
    """One resident per working register, with the entire extra grant at Ada."""
    results = {}
    for grant in range(3):
        a = prepare(level, placement=1, seed=seed, stock=1)
        a.stock[0] += grant
        results[str(grant)] = reference(a, settlement)
    if level == 202:
        a = prepare(level, placement=1, seed=seed, stock=1)
        a.stock[0] += 1
        a.stock[max(h for h in range(2, a.sink, 2) if a.active[h])] += 1
        results["remote"] = reference(a, settlement)
    return results


def generate(law_dir):
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(law_dir))
    from engine import Settlement, VERSION
    from opening import prepare

    if VERSION != "level_indexed_repair/0.1":
        raise ValueError(f"Unexpected law version {VERSION}")
    return {
        "law": VERSION,
        "sources": {name: sha256((law_dir / name).read_bytes()).hexdigest()
                    for name in SOURCES},
        "openings": {
            "neighbours": export(prepare, Settlement, 0, 12, mute_fifth=True),
            "deadline": export(prepare, Settlement, 4, 1, reverse_priority=True),
            "receipt": export(prepare, Settlement, 202, 1, mute_fifth=True),
        },
        "held": {
            str(seed): {
                "hand": prepare(202, placement=1, seed=seed, stock=1).hand.tolist(),
                "refs": flight_references(prepare, Settlement, 202, seed),
            } for seed in range(64000, 64096)
        },
        "flightReferences": {
            "receipt": flight_references(prepare, Settlement, 202),
            "deadline": flight_references(prepare, Settlement, 4),
        },
    }


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--law-dir", type=Path,
                        default=LAW_DIR)
    args = parser.parse_args()
    data = generate(args.law_dir.resolve())
    encoded = (json.dumps(data, separators=(",", ":")) + "\n").encode()
    if args.verify:
        if OUTPUT.read_bytes() != encoded:
            raise SystemExit(f"Native results or inputs differ from {OUTPUT}")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_bytes(encoded)
    print("Verified" if args.verify else "Wrote", OUTPUT, sha256(encoded).hexdigest())


if __name__ == "__main__":
    main()
