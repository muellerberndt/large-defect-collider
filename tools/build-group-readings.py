"""Join the observer-facing comparisons to their versioned source measurements."""

from pathlib import Path
from hashlib import sha256
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "reverse-engineering-reality"
TARGET = ROOT / "docs/LSS/data/observer-readings"
PIN = "c8a9860329ebd84cbd48fbabab9e3ec6afc41f3b"
OW = "model/candidate_laws/reciprocal_seam/openwave/"
URL = f"https://github.com/FloatingPragma/observer-patch-holography/tree/{PIN}/{OW}"


def receipt(name, pin=PIN):
    raw = subprocess.check_output(["git", "show", pin + ":" + OW + name], cwd=SOURCE)
    return json.loads(raw), sha256(raw).hexdigest()


def publish(name, data):
    path = TARGET / (name + ".json")
    raw = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    if "--verify" in sys.argv:
        assert path.read_text() == raw, name
    else:
        path.write_text(raw)


if __name__ == "__main__":
    group = "row_14/camera_release/"
    data, primary = receipt(group + "record.json")
    splits, methods = receipt(group + "separation.json")
    assert len(data["layouts"]) == len(splits) == 2
    for row, costs in zip(data["layouts"], splits, strict=True):
        for tag in "NP":
            case = row[tag]
            assert len(case.pop("resolved")) == 36
            case["separation"] = costs[tag]
    data.update(
        schema="oph.observer-census.three-groups.v1",
        source=URL + group,
        inputs={"record.json": primary, "separation.json": methods},
        archived="Two strict encounters and a neutral total in each overlapping layout. The seeded colour lists fail the filter.",
        prepared="Fresh copies, replacement colours, balanced tree, vacant exterior, measured probe. One selected class per 3456 attempts in expectation.",
        scope="Shell sums in e, contact counts within the nine, field work above vacuum. Joint score ceiling 7 on independent fragments with the stated inventory. Splits use separate copies at release.",
        free_rest_mass=None,
        particle_identity=None,
    )
    publish("three-groups", data)
    # Keep the smaller sphere separate. Preserve the integer normalizer as a
    # string so that a JSON reader using binary64 cannot round it.
    pin = "6adcac1ba1f35341502ceaa6ec58dbb17d59900a"
    study = "row_13/coherent_exit/overlap/common/attainable/"
    selected, digest = receipt(study + "receipt.json", pin)
    selected["controller_M"] = str(selected["controller_M"])
    selected.update(
        schema="oph.selected-split.v1",
        source=URL.replace(PIN, pin) + study,
        receipt_sha256=digest,
        level=1,
        seed=2026120113,
        archived=False,
        preparation="Positive release, two booked rounds, coherent controller and no path record. Last occupied entry is the exterior probe.",
        detector="Resolve both quadratures per colour word before summing. Ten further field updates. Detector and controller work excluded.",
        allowance="1/1000000 above each sharp input after either booking round in field units",
        herald_probability="1/108",
        free_binding=None,
        particle_identity=None,
    )
    publish("selected-split", selected)
    witness = "row_09/quiet_witness/"
    joint, digest = receipt(witness + "comparison.json")
    assert joint["manifest_sha256"] == data["manifest_sha256"]
    joint.update(source=URL + witness, receipt_sha256=digest)
    publish("transfer-assumptions", joint)
    print(
        "Checked two overlapping layouts, the separate Level 1 selection and 481 contacts."
    )
