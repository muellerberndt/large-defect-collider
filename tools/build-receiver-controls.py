"""One-copy signs, a bounded supply, recoil and pulse calibration."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

PIN = "28cf213697ed9db67f91db2e2f61148580919755"
ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
BASE = "model/candidate_laws/reciprocal_seam/openwave/"
OUT = ROOT / "docs/LSS/data/observer-readings/receiver-controls.json"
TESTS = {
    "sign": "row_04/charge_release/electric_count/single/guesses.json",
    "supply": "row_13/work_record/energy_reference/receipt.json",
    "recoil": "row_14/invariant_recoil/receipt.json",
    "pulse": "row_23/pulse_scale/comparison.json",
}


def build():
    result = dict(
        schema="oph.receiver-controls.v1", archived=False, revision=PIN, inputs={}
    )
    for key, path in TESTS.items():
        raw = subprocess.check_output(["git", "show", PIN + ":" + BASE + path], cwd=RER)
        result["inputs"][key] = dict(
            sha256=sha256(raw).hexdigest(),
            url=f"https://github.com/FloatingPragma/observer-patch-holography/tree/{PIN}/{BASE}{path.rsplit('/', 1)[0]}",
        )
        result[key] = json.loads(raw)
    assert result["sign"]["source"] == result["pulse"]["source_sha256"][2]
    assert (
        result["sign"]["manifest_sha256"]
        == result["pulse"]["manifest_sha256"]
        == result["supply"]["manifest"]
    )
    assert (
        result["recoil"]["enrollment"]["release"]
        == result["sign"]["release"]
        == result["supply"]["release"]
    )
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
