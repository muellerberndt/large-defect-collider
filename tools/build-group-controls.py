"""Export commissioned group comparisons. Use --preview for worktree inputs."""

import argparse
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "reverse-engineering-reality"
TARGET = ROOT / "docs/LSS/data/observer-readings/group-controls.json"
PIN = "9c5ee53f09551b5fa3a8e4ded6e51b1c8e49b1ec"
OW = "model/candidate_laws/reciprocal_seam/openwave/"


def build(preview):
    inputs = {}

    def get(path):
        if preview:
            blob = (SOURCE / OW / path).read_bytes()
        else:
            blob = subprocess.check_output(
                ["git", "show", PIN + ":" + OW + path], cwd=SOURCE
            )
        inputs[path] = sha256(blob).hexdigest()
        return json.loads(blob)

    work_folder = "row_13/work_record/"
    ring_folder = "row_14/integer_balance/"
    work = get(work_folder + "receipt.json")
    ring = get(ring_folder + "receipt.json")
    url = (
        "https://github.com/FloatingPragma/observer-patch-holography/blob/"
        + PIN
        + "/"
        + OW
    )
    selected = work["selected_positive"]
    split = json.loads((TARGET.parent / "selected-split.json").read_bytes())
    assert work["release"] == split["release"] == ring["enrollment"]["release"]
    assert work["level1_manifest_sha256"] == split["level1_manifest_sha256"]
    assert selected["detector_sha256"] == split["receipt_sha256"]
    assert selected["split_including_herald"] == split["including_herald"]
    assert selected["split_given_herald"] == split["given_herald"]
    assert all(work[k]["score_at_most"] == 7 for k in ("neutral", "positive"))
    assert len(selected["gain_after_first_and_second_by_output"]) == 63
    for key in ("neutral", "positive"):
        counts = dict(work[key]["maximum_support_histogram"])
        assert max(counts) == 54 and sum(counts.values()) == work[key]["split_groups"]
    for reading in ring["readings"]:
        leg = Fraction(reading["leg_price"])
        assert 4 * leg == reading["duty_twice"]
        for w, r, shifted in zip(
            reading["whole_x1e12"],
            reading["ring_x1e12"],
            reading["ring_minus_quarter_x1e12"],
            strict=True,
        ):
            assert w == r - leg * 10**12 < 0 < r
            assert shifted == r - 10**12 // 4 < 0
    # Preserve exact residues when read by clients using binary64 numbers.
    for key in ("modulus", "denominator"):
        work[key] = str(work[key])
    work["potential_modulus"] = [str(x) for x in work["potential_modulus"]]
    return dict(
        schema="oph.observer-census.group-controls.v1",
        pin=PIN,
        inputs=inputs,
        archived=False,
        release=work["release"],
        work=dict(
            source=url + work_folder + "README.md",
            level=1,
            seed=2026120113,
            observation="Two launch classes. Retained signed current residue or equal net work on interfering histories. Any finite waits and full exchanges.",
            selection="The finite spread comparison uses only the 63 routes of the positive split in selected-split.json. Keep the herald and all idle copies separately.",
            calibration="Conditional work means on sharp copies, each route at both appointments. Supplied two-level register with blank mean 0.183. Detector work excluded.",
            ceiling_sigma=0.2158,
            register_levels=[0, 0.436],
            blank_mean=0.183,
            free_binding=None,
            autonomous_controller=None,
            record=work,
        ),
        ring=dict(
            source=url + ring_folder + "README.md",
            level=202,
            radius=7904,
            observation="Early and late exchange with a companion. Separate monitored ring preparation. Counters at 256 switching cycles and travel predictions in the averaged limit.",
            calibration="Supplied switching, rank monitor, exposure units, line preparation and coherent detector. Labelled arms lose interference.",
            alternative="A quarter unit per signed charge reverses the free assignment, preserving every total.",
            travel_hand_actions=2**33,
            rest_mass_order=None,
            particle_identity=None,
            record=ring,
        ),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    if not __debug__:
        raise SystemExit("Use Python with assertions enabled")
    text = json.dumps(build(args.preview), ensure_ascii=False, indent=2) + "\n"
    if args.verify:
        assert TARGET.read_text() == text, "group controls changed"
    else:
        TARGET.write_text(text)
    print("Checked both work receipts, the 63 selected routes and both ring duties.")
