"""Staggered reception, colour identity, conversion work and incident waves."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

PIN = "b954b3263ea7f1cef478d76e3c00c18f620a70dc"
ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
BASE = "model/candidate_laws/reciprocal_seam/openwave/"
OUT = ROOT / "docs/LSS/data/observer-readings/terminal-comparisons.json"
TESTS = {
    "capture": "row_04/capture/comparison.json",
    "ports": "row_04/capture/ports.json",
    "identity": "row_13/released_colours/receipt.json",
    "branch": "row_13/released_colours/branch.json",
    "transfer": "row_14/separated_clock/receipt.json",
    "interaction": "row_14/separated_clock/interaction.json",
    "price": "row_23/crossed_price/comparison.json",
    "wave": "row_23/crossed_price/incident-result.json",
    "incident": "row_23/crossed_price/incident.json",
}


def safe_integer(text):
    value = int(text)
    return value if abs(value) < 2**53 else text


def build():
    result = dict(
        schema="oph.terminal-comparisons.v1", archived=False, revision=PIN, inputs={}
    )
    for key, path in TESTS.items():
        raw = subprocess.check_output(["git", "show", PIN + ":" + BASE + path], cwd=RER)
        result["inputs"][key] = dict(
            sha256=sha256(raw).hexdigest(),
            file=Path(path).name,
            url=f"https://github.com/FloatingPragma/observer-patch-holography/tree/{PIN}/{BASE}{path.rsplit('/', 1)[0]}",
        )
        result[key] = json.loads(raw, parse_int=safe_integer)
    assert result["ports"]["comparison_sha256"] == result["inputs"]["capture"]["sha256"]
    assert (
        result["capture"]["manifest_sha256"]
        == result["transfer"]["level1_manifest_sha256"]
        == result["interaction"]["manifest_sha256"]
    )
    assert (
        result["identity"]["enrollment"]["manifest_sha256"]
        == result["transfer"]["source_manifest_sha256"]
    )
    assert result["branch"]["source_sha256"] == result["inputs"]["identity"]["sha256"]
    assert result["wave"]["sha256"] == result["inputs"]["incident"]["sha256"]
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
