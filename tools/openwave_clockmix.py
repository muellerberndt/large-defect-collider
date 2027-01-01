"""Try the same clock in both directions and check the two fractional readings."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_paired import FOLDER

REV = "7886aed9dfad735e4073b0593887dda9888e7e71"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/CLOCK_MIX.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-clockmix.json"


def export(candidate):
    g = run_path(str(candidate / FOLDER / "clock_mix.py"))
    books = dict(g["records"]())[(0, 24, 0, "HX")]
    F = g["F"]
    gap = g["bounds"](books[19])
    assert gap == (F(1, 6), F(3, 11), F(3, 11), F(1, 3))
    k = g["touching"](books[19], books[40])
    assert k == 19
    choices, marks, dates, receipts = g["clocks"](books[19], g["SHORT"])
    back, other, returns, notices = g["clocks"](books[40], g["LONG"])
    pos = g["position"]

    def series(v):
        return " ".join(map(str, v))

    return [
        dict(
            id="two-weights",
            title="Can 19 and 40 keep their clocks on the return trip?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Start 40 first with doors 00111200 and one unit to 38. Hold, then switch. Pulse 23, 8 and 23 at receipts 195, 237 and 315.",
            scope="Each sponsor gives its own fixed nonnegative weights to issues and receipts. The test includes waiting and forwarding. A clock whose rate depends on earlier records remains possible.",
            frames=[
                frame(
                    "Keep the actual reports",
                    "The first news of 103, 105 and 109 receipts can include more than the requested count. Retain those counts.",
                    "19",
                    "Read turns and receipts at each arrival. Compare with possible dispatches on 40’s book.",
                    "Count issues in triples. Either of two middle dispatches could explain the report of 105.",
                    ("40 · reports", series(marks)),
                    ("Middle turns", series([c[1] for c in choices])),
                    ("19 · turns", series(dates)),
                    ("19 · receipts", series(receipts)),
                ),
                frame(
                    "Try counting issues",
                    "Find how far the middle date lies from the first as a fraction of the full interval.",
                    "19",
                    "Use the later dispatch at 40. Compare the fractions on both clocks.",
                    "Counting only issues makes these fractions equal. Any positive weight on receipts moves the two fractions apart.",
                    ("40 · issues", pos(choices[-1])),
                    ("19 · issues", pos(dates)),
                    ("40 · receipts", pos(marks)),
                    ("19 · receipts", pos(receipts)),
                ),
                frame(
                    "Reverse direction",
                    "Leave both clocks alone. Take first reports of 70, 79 and 110 in the other direction.",
                    "40",
                    "Use 19’s actual dispatches and 40’s notices from the same trial.",
                    "The fractions now disagree. Counting only receipts could fix this comparison, but would spoil the first one.",
                    ("19 · issues", pos(back[0])),
                    ("40 · issues", pos(returns)),
                    ("19 · receipts", pos(other)),
                    ("40 · receipts", pos(notices)),
                ),
                frame(
                    "Compare both ways",
                    "Repeat on 256 histories. Allow different rates for 19 and 40. Each observer keeps its choice in both directions.",
                    "19 and 40",
                    "Ask how much total delivery time must change as a fraction of the receiver’s measured interval.",
                    "In every history the range exceeds one percent of at least one interval. A fixed flight time with variable waiting still fits this bound.",
                    ("Short test decides", 224),
                    ("Use both ways", 32),
                    ("Lower bound", F(80, 7937)),
                ),
            ],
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
