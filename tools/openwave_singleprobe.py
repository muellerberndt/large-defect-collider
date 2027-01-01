"""Read out the relative arrival timing with one extra unit at relay 23."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_paired import FOLDER
from openwave_flight import frame

REV = "6e5d501db5c57e3fd072fca22a77b48868b7e395"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/READOUT.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-singleprobe.json"


def export(candidate):
    reader = run_path(str(candidate / FOLDER / "readout.py"))
    panels = reader["collect"]()
    assert sum(reader["inspect"](p) for p in panels.values()) == 40
    panel = panels[False, (21, 38), tuple(map(int, "00020101")), 40]

    def readings(mask, q, who):
        return [panel[mask, q, i][0][int(who == 40)][0] for i in (0, 1)]

    def first(mask, q):
        return ", ".join(
            str(reader["first_difference"](*readings(mask, q, who))) for who in (19, 40)
        )

    quiet, other = readings(3, 0, 40)
    assert quiet == other and first(3, 0) == "0, 0"
    probe = readings(3, 16, 40)
    home = readings(3, 16, 19)
    trains = [panel[3, 16, i][1][:63] for i in (0, 1)]
    counts = [(sum(x for x, y, _ in t), sum(y for x, y, _ in t)) for t in trains]
    assert counts == [(15, 15)] * 2
    together = [sum(x * y for x, y, _ in t[20:60]) for t in trains]
    assert together == [10, 0]
    turns = [book[32][0] for book in probe]
    assert [b[31] for b in probe] == [(63, 30)] * 2 and turns == [66, 65]
    assert first(3, 16) == "35, 33" and first(0, 16) == "34, 34"
    frames = [
        frame(
            "No probe",
            "Give 8 one unit when its receipts reach 21. Give 38 one when its receipts reach 10. Leave 23 alone.",
            "19 and 40",
            "One turn means three issues by that sponsor. Each compares its own journals across the two placements.",
            "Both journals, including the marks carried from the other sponsor, match through 160 turns apiece.",
            ("40 · receipt 32", f"turn {quiet[31][0]}"),
            ("40 · receipt 33", f"turn {quiet[32][0]}"),
        ),
        frame(
            "Equal counts, different timing",
            "Each group at 23 contains one receipt from 40. The two side arrivals come from 38 and 10.",
            "23",
            "Count groups with both side arrivals from group 21 through 60. Then count all receipts up to group 63.",
            "The relay can already tell the placements apart. Its side totals still agree.",
            ("Together · unit at 21", together[0]),
            ("Together · unit at 38", together[1]),
            ("From each side by 63", counts[0][0]),
            ("All receipts by 63", 63 + sum(counts[0])),
        ),
        frame(
            "One extra unit",
            "Give 23 one unit after its receipt 93, in group 63. Now it issues through doors 2 and 0. Door 0 leads to 40.",
            "40",
            "Read the turn on receipt 32 of this sponsor.",
            "The earlier arrival detects the probe. The journals for the two placements are still identical here.",
            ("No probe", f"turn {quiet[31][0]}"),
            ("Probe · unit at 21", f"turn {probe[0][31][0]}"),
            ("Probe · unit at 38", f"turn {probe[1][31][0]}"),
        ),
        frame(
            "The next return",
            "An extra side arrival in group 64 lets 23 reach door 0 one group sooner when the unit started at 38.",
            "40",
            "Count local turns between receipts 32 and 33.",
            "A gap of three identifies 21. A gap of two identifies 38. No other clock is required.",
            ("Receipt 33 · unit at 21", f"turn {turns[0]}"),
            ("Receipt 33 · unit at 38", f"turn {turns[1]}"),
            ("Gap · unit at 21", turns[0] - probe[0][31][0]),
            ("Gap · unit at 38", turns[1] - probe[1][31][0]),
        ),
        frame(
            "A later mark",
            "A packet brings the latest known receipt count from 40.",
            "19",
            "On its own receipt 35, read the mark carried from 40.",
            "This is the first entry that differs at 19. No common time origin is needed.",
            ("Mark · unit at 21", home[0][34][1]),
            ("Mark · unit at 38", home[1][34][1]),
        ),
        frame(
            "Change the preparation",
            "Try one preparation grant alone without the probe, then the probe alone.",
            "19 and 40",
            "Find each sponsor's first differing receipt across placements. List 19 first, then 40.",
            "One preparation grant alone gives the answer away early. The probe alone changes when the difference appears.",
            ("Only 8", first(1, 0)),
            ("Only 38", first(2, 0)),
            ("Only 23", first(0, 16)),
            ("All three", first(3, 16)),
        ),
    ]
    return [
        dict(
            id="single-probe",
            title="Can one extra unit reveal the timing?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Place one unit at 21 or 38 on the bounded Level 202 patch, seed 1486. Fix opening 00020101 and start 40 first. Give 19 and 40 600 units each.",
            scope="Each of 40 comparisons uses a fixed opening. The preparation and grants are supplied. Classical routing explains the timing. Quantum phase and a physical frequency calibration remain open.",
            frames=frames,
        )
    ]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert OUT.read_text() == data
    else:
        OUT.write_text(data)
