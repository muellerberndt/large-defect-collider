"""Compare the complete streams separately and at their first joint difference."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_paired import FOLDER as EXCHANGE

REV = "71352cd010195046055d2ae9ef8de9b67d85a2e2"
FOLDER = f"{EXCHANGE}/blind"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/README.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-blind.json"


def export(candidate):
    reader = run_path(str(candidate / FOLDER / "blind.py"))
    panels = reader["collect"]()
    stops = {idx: reader["inspect"](p, idx[1]) for idx, p in panels.items()}
    assert len(stops) == 40
    key = False, (21, 38), tuple(map(int, "00020101")), 40
    panel = panels[key, 23]
    n = stops[key, 23]
    assert n == 34 and stops[key, 47] == 66

    def streams(i, rule):
        return panel[i, rule][1]

    def count(i, rule):
        x, y, _ = streams(i, rule)[n - 1]
        return x + y

    def arrivals(i, rule):
        x, y, _ = streams(i, rule)[n - 1]
        return ("neither", "10 alone", "38 alone", "both")[2 * x + y]

    def matches(slot):
        words = [
            tuple(b[slot] for b in streams(i, rule)) for i in range(2) for rule in "AB"
        ]
        assert sorted(words[:2]) == sorted(words[2:])
        return sum(a == b for a in words[:2] for b in words[2:])

    frames = [
        frame(
            "The common history",
            "In A, give 8 four units at receipt 45 and 38 one at 23. In B, give 21 four at 23 and 10 one at 21.",
            "23",
            "Each intake includes one payment from 40. Count seven intakes from the first joint arrival of 38 and 10 at or after intake 25.",
            "All earlier intake and issue records at 23 agree. Sponsors 19 and 40 also agree across trials through their own turns 33.",
            ("Reference intake", n - 7),
            ("Read at intake", n),
            ("Units per operation", 5),
        ),
        frame(
            "Read one side",
            "Use A and B once each for both placements. Withhold the operation label.",
            "23",
            "For each payer keep the entire list of arrivals and absences over 160 intakes, including the early entries.",
            "Either side alone gives exactly the same two lists for both placements. The 38 lists match across operations. The 10 lists match within operations.",
            ("Intakes per list", len(streams(0, "A"))),
            ("38 · matched lists", matches(0)),
            ("10 · matched lists", matches(1)),
        ),
    ]
    for i, src in enumerate((21, 38)):
        frames.append(
            frame(
                f"One unit at {src}",
                "Now combine the two payment lists from each trial.",
                "23",
                f"At intake {n}, count how many of 38 and 10 pay, excluding the payment from 40.",
                "Exactly one side pays under either operation."
                if not i
                else "Neither side or both pay. The count identifies the placement even if A and B are used unequally.",
                ("A · arrivals", arrivals(i, "A")),
                ("B · arrivals", arrivals(i, "B")),
                ("A · count", count(i, "A")),
                ("B · count", count(i, "B")),
            )
        )

    def issues(i, rule):
        pair = streams(i, rule)[n - 1 : n + 1]
        assert sum(x for x, y, e in pair) == sum(y for x, y, e in pair) == 1
        return ", ".join(str(len(e)) for x, y, e in pair)

    frames.append(
        frame(
            "Two intakes, four issues",
            "Each side pays once over intakes 34 and 35. The relay can now ignore payer names.",
            "23",
            "Count its own issues after each intake. Keep one bit recording whether it issued a triple.",
            "A triple identifies 38 under either operation. The total stays at four. A single side can still give information if the start and operation are known.",
            ("21 · issues in A", issues(0, "A")),
            ("21 · issues in B", issues(0, "B")),
            ("38 · issues in A", issues(1, "A")),
            ("38 · issues in B", issues(1, "B")),
        )
    )
    frames.append(
        frame(
            "Move the four units",
            "In C, keep B's grant to 10. Move the four units from 21 to 3, paid at its own receipt 23.",
            "23 and 40",
            "Read intake 34 at 23, then compare that relay's records and sponsor 40's journal separately across placements.",
            "The distinction disappears for these observers. Sponsor 19 can still tell later.",
            ("C · unit at 21", arrivals(0, "C")),
            ("C · unit at 38", arrivals(1, "C")),
            ("C · issues for both", issues(0, "C")),
            ("Matching intakes at 23", len(streams(0, "C"))),
        )
    )
    return [
        dict(
            id="blind-intake",
            title="What changes when two payment lists meet?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Place one unit at 21 or 38. Start 40 first with doors 00020101 and give each sponsor 600 units.",
            scope="Equal use of A and B is needed to match the individual distributions. The count works either way. Classical routing explains these data. Quantum phase and physical frequency calibration remain open.",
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
