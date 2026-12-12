"""Moving charge, separation, exterior returns and incident-response controls."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

PIN = "d001c88cbb4efe04f7fb34cb604d4a4cc5db1c2e"
ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
BASE = "model/candidate_laws/reciprocal_seam/openwave/"
OUT = ROOT / "docs/LSS/data/observer-readings/charge-and-separation.json"
TESTS = {
    "ends": "row_04/two_fronts/result.json",
    "openings": "row_04/two_fronts/openings.json",
    "panels": "row_04/two_fronts/panels.json",
    "isolation": "row_13/free_threshold/receipt.json",
    "outside": "row_14/balanced_shell/result.json",
    "gain": "row_23/incident_response/comparison.json",
    "prices": "row_23/incident_response/prices.json",
    "powers": "row_23/incident_response/moments.json",
}


def safe_integer(text):
    value = int(text)
    return value if abs(value) < 2**53 else text


def build():
    result = dict(
        schema="oph.charge-and-separation.v1", archived=False, revision=PIN, inputs={}
    )
    for key, path in TESTS.items():
        raw = subprocess.check_output(["git", "show", PIN + ":" + BASE + path], cwd=RER)
        result["inputs"][key] = dict(
            sha256=sha256(raw).hexdigest(),
            file=Path(path).name,
            url=f"https://github.com/FloatingPragma/observer-patch-holography/tree/{PIN}/{BASE}{path.rsplit('/', 1)[0]}",
        )
        result[key] = json.loads(raw, parse_int=safe_integer)
    assert (
        result["ends"]["inputs"]["openings.json"]
        == result["inputs"]["openings"]["sha256"]
    )
    assert (
        result["isolation"]["manifest_sha256"]
        == result["outside"]["level1_manifest_sha256"]
        == result["prices"]["manifest_sha256"]
    )
    assert (
        result["gain"]["prices_sha256"]
        == result["inputs"]["prices"]["sha256"]
        == result["powers"]["first"]
    )
    assert result["gain"]["moments_sha256"] == result["inputs"]["powers"]["sha256"]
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
