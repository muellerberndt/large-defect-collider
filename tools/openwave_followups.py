"""Export the candidate's verified observer cuts to the public Collider."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REVISION = "dedbafabe47b55a6c01e0cfd88eb2f71ff6ee34f"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REVISION}/model/candidate_laws/level_indexed_repair/experiments"
REPLAYS = {
    "radial_origin": "e0488494ff349fe97ca28e1f3edc61eba5bb386d8372d2807072f5b36ebc21d6",
    "outlet_bounds": "7aec9df145332d42599b33270f3fd48a57ddbfff54bb08a4aa3a15c093a6ef09",
    "moving_response": "b1b002fa7d565a6b8b0043bf8ce76e02f31996440a66178d3089e71053cfa70d",
    "matter_clock": "494bc335c13ef6d8cb56c8ffb222f4a8e4615526a9f9d41b2470eb4a26656c0e",
}


def export(candidate):
    result = []
    for name, fingerprint in REPLAYS.items():
        path = candidate / "experiments" / name / "replay.json"
        data = path.read_bytes()
        if sha256(data).hexdigest() != fingerprint:
            raise ValueError(f"{path} differs from the evidence in {REVISION}")
        record = json.loads(data)
        record["source"] = f"{SOURCE}/{name}/README.md"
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
    print("Four follow-up replays match their pinned observer cuts.")
