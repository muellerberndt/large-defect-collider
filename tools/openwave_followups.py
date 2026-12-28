"""Export the candidate's verified observer cuts to the public Collider."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REVISION = "d85d7317933cff150c25004e59cf5d56fc70176d"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REVISION}/model/candidate_laws/level_indexed_repair/experiments"
REPLAYS = {
    "radial_origin/replay.json": "e0488494ff349fe97ca28e1f3edc61eba5bb386d8372d2807072f5b36ebc21d6",
    "outlet_bounds/replay.json": "7aec9df145332d42599b33270f3fd48a57ddbfff54bb08a4aa3a15c093a6ef09",
    "moving_response/replay.json": "b1b002fa7d565a6b8b0043bf8ce76e02f31996440a66178d3089e71053cfa70d",
    "matter_clock/replay.json": "494bc335c13ef6d8cb56c8ffb222f4a8e4615526a9f9d41b2470eb4a26656c0e",
    "outer_binding/replay.json": "27d1648146a2cc870eba0b4d743fcd6434d7601454ddbad893b9e7fbfd4e47d1",
    "path_witness/replay.json": "660faec980f9bae6ca97c181448c69406be9c795eb7ffc2fa0b985bda9c75c0a",
    "matter_clock/turn-replay.json": "b27d138905c03019e05632a1562024ac40a3649170e208c417e6fe5a8d5d3b59",
}


def export(candidate):
    result = []
    for filename, fingerprint in REPLAYS.items():
        path = candidate / "experiments" / filename
        data = path.read_bytes()
        if sha256(data).hexdigest() != fingerprint:
            raise ValueError(f"{path} differs from the evidence in {REVISION}")
        record = json.loads(data)
        document = "TURN.md" if path.name == "turn-replay.json" else "README.md"
        record["source"] = f"{SOURCE}/{path.parent.name}/{document}"
        result.append(record)
    return json.dumps(result, ensure_ascii=False, indent=2) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "docs/player/data/openwave-followups.json")
    parser.add_argument("--check", action="store_true", help="Compare the stored replay to the pinned evidence")
    args = parser.parse_args()
    content = export(args.candidate)
    if args.check:
        if content != args.output.read_text():
            parser.exit(1, "Collider replay differs from the pinned observer cuts.\n")
    else:
        args.output.parent.mkdir(exist_ok=True, parents=True)
        args.output.write_text(content)
    print(f"{len(REPLAYS)} follow-up replays match their pinned observer cuts.")
