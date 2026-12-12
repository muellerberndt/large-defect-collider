"""Compact replay inputs for the complete Level 1 electric count."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

PIN = "9c5ee53f09551b5fa3a8e4ded6e51b1c8e49b1ec"
ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
OUT = ROOT / "docs/LSS/data/observer-readings/electric-count.json"
PATH = (
    "model/candidate_laws/reciprocal_seam/openwave/row_04/charge_release/electric_count"
)


def build():
    inputs = {}

    def get(path):
        blob = subprocess.check_output(["git", "show", PIN + ":" + path], cwd=RER)
        inputs[path] = sha256(blob).hexdigest()
        return json.loads(blob)

    r = get(PATH + "/readings.json")
    result = get(PATH + "/result.json")
    price = get(PATH + "/price-check.json")
    source = PATH.split("row_04/")[0] + "row_23/price_spectrum/records.json"
    other = get(source)
    assert price["source"] == inputs[source]
    assert r["manifest_sha256"] == other["manifest_sha256"]
    assert other["pairs"] == [c["owners"] for c in r["contacts"]]
    assert len(other["ages"]) == price["appointments"]
    return dict(
        schema="oph.electric-count.v1",
        revision=PIN,
        inputs=inputs,
        source=f"https://github.com/FloatingPragma/observer-patch-holography/tree/{PIN}/{PATH}",
        release=r["release"],
        seed=r["seed"],
        manifest_sha256=r["manifest_sha256"],
        level=1,
        archived=False,
        field="all 26 radiative modes",
        material_motion=None,
        intrinsic_onset=None,
        launches=other["pairs"],
        array=r["array"],
        prices=price,
        receiver=other["receiver"],
        bridge=[12, 16],
        blank_unit=r["unit"],
        blank={name: row["blank"] for name, row in r["banks"].items()},
        result=result,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify", action="store_true")
    raw = json.dumps(build(), indent=2, ensure_ascii=False) + "\n"
    if p.parse_args().verify:
        if OUT.read_text() != raw:
            raise SystemExit("Electric count differs from pinned inputs")
    else:
        OUT.write_text(raw)
