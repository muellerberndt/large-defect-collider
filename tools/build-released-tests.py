"""Joint birth, finite supply, released positions and the spatial charge comparison."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

PIN = "36cdfaf8fbcf3c15ec2efeecdbbe7a8e08fb60e3"
ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
BASE = "model/candidate_laws/reciprocal_seam/openwave/"
OUT = ROOT / "docs/LSS/data/observer-readings/released-tests.json"
TESTS = {
    "station": "row_04/joint_birth/comparison.json",
    "window": "row_04/joint_birth/paired/guarantee.json",
    "array": "row_04/joint_birth/outside.json",
    "delivery": "row_13/work_record/energy_reference/delivery/receipt.json",
    "ranks": "row_14/released_ranks/receipt.json",
    "radius": "row_23/released_radius/comparison.json",
}


def build():
    result = dict(
        schema="oph.released-tests.v1", archived=False, revision=PIN, inputs={}
    )
    for key, path in TESTS.items():
        raw = subprocess.check_output(["git", "show", PIN + ":" + BASE + path], cwd=RER)
        result["inputs"][key] = dict(
            sha256=sha256(raw).hexdigest(),
            file=Path(path).name,
            url=f"https://github.com/FloatingPragma/observer-patch-holography/tree/{PIN}/{BASE}{path.rsplit('/', 1)[0]}",
        )
        result[key] = json.loads(raw)
    assert (
        result["station"]["manifest_sha256"]
        == result["array"]["manifest_sha256"]
        == result["delivery"]["manifest_sha256"]
    )
    assert (
        result["ranks"]["release"]
        == result["station"]["release"]
        == result["delivery"]["release"]
    )
    assert len({result[key]["manifest_sha256"] for key in TESTS}) == 3
    assert result["window"]["source_sha256"][2] == result["inputs"]["array"]["sha256"]
    return result


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify", action="store_true")
    raw = json.dumps(build(), indent=2, ensure_ascii=False) + "\n"
    if p.parse_args().verify:
        if raw != OUT.read_text():
            raise SystemExit("Follow-up data differ from their pinned inputs")
    else:
        OUT.write_text(raw)
