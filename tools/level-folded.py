"""Package the audited folded chart and four two-ended canonical payments."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from law_dir import LAW_DIR

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
LAW = LAW_DIR
SURVEY = LAW / "experiments/current/unlabelled_survey"
FOLD = SURVEY / "guided/field_rule/folded"
PLAYER = ROOT / "docs/player"


def build():
    windows = json.loads((SURVEY / "transverse/patch/windows.json").read_text())
    summary = json.loads((FOLD / "field.json").read_text())
    distances = json.loads((FOLD / "distances.json").read_text())
    archive = LAW / "evidence/canonical/level-202.npz"
    assert sha256(archive.read_bytes()).hexdigest() == windows["sha256"]
    examples = []
    with np.load(archive, allow_pickle=False) as z:
        assert (
            json.loads(str(z["metadata"]))["history"]
            == windows["native"]
            == summary["nativeFingerprint"]
        )
        tape, starts, near, slots = z["tape"], z["start"], z["near"], z["priority"]
        for branch in ("forward", "reverse"):
            w = windows[branch]
            contacts = [w["outbound"], w["reply"]]
            for src, dst in contacts:
                assert near[src["site"], src["opcode"]] == dst["site"]
                assert slots[dst["site"], dst["opcode"] - 3] == src["site"]
                assert src["mask"] == dst["mask"] and src["ordinal"] == dst["ordinal"]
            for item in [*contacts[0], *contacts[1], w["other"]]:
                start = starts[item["site"]]
                prefix = tape[start : start + item["version"]]
                assert int(prefix[-1]) == 8 * item["mask"] + item["opcode"]
                assert np.count_nonzero((prefix & 7) >= 3) == item["credit"]
                assert (
                    np.count_nonzero((prefix & 7) == item["opcode"]) == item["ordinal"]
                )
            examples.append(
                dict(
                    contacts=contacts,
                    other=w["other"],
                    launchStationInOtherPast=w["launchStationInOtherPast"],
                    otherStationInReturnPast=w["otherStationInReturnPast"],
                )
            )
    image = (FOLD / "chart.png").read_bytes()
    data = dict(
        standardSeed=windows["settings"]["seed"],
        history=windows["native"],
        shifted=summary["changedOpening"],
        canonicalCounts=summary["field"],
        clearance=distances,
        ranges=summary["directRangesFrom0"],
        imageSHA256=sha256(image).hexdigest(),
        windows=examples,
    )
    return (
        "globalThis.lirFolded = " + json.dumps(data, separators=(",", ":")) + ";\n"
    ).encode(), image


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Enable assertions")
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify", action="store_true")
    args = p.parse_args()
    for name, body in zip(
        ("level-folded-data.js", "level-folded.png"), build(), strict=True
    ):
        path = PLAYER / name
        if args.verify:
            assert path.read_bytes() == body
        else:
            path.write_bytes(body)
    print(
        "Verified both settled openings' summaries, the chart image, and four two-ended canonical payments."
    )
