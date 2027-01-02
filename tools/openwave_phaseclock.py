"""Replay the linked phase comparison and the timing test on nine schedules."""

import argparse
import json
from fractions import Fraction
from pathlib import Path

from openwave_flight import frame
from openwave_paired import FOLDER
from openwave_reflection import reader

REV = "e0f96d8cb78121347be4e46473e5658f54f1e60a"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/PHASE_CLOCK.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-phaseclock.json"


def export(candidate):
    g = reader(candidate / FOLDER / "phase_clock.py")
    panel = g["records"]()
    S = g["S"]
    g["compare"](panel)

    def reports(n):
        return panel[False, 0, 0, 1, n][1][2][0]

    active = reports(131)
    blank = reports(0)
    assert active == reports(132)
    m, x = g["decode"](active)
    assert (m, x) == (30, 1)

    def temporary(n):
        books = panel[False, 0, 0, 1, n][0]
        return S["gaps"](books[5][: S["receipt"](books[5], m + 3)], 10, True)[-1][1]

    def gap(a, c, n):
        t = S["turns"](panel[False, 0, a, c, n][0][0])
        return t[43] - t[42]

    assert active[: m + 40] == blank[: m + 40]
    timing = g["table"](panel)
    dates = g["ENTRIES"]
    R = Fraction(28, 25)
    left, right = g["fractions"](timing, R)
    assert left + right > 1

    def row(s):
        k = [timing[s][j] for j in dates]
        return " ".join(str(b - a) for a, b in zip(k, k[1:]))

    return [
        dict(
            id="phase-at-38",
            title="Can 38 predict the phase before 10 checks it?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Fund 10 directly and switch. Register 38 with 23. Compare relay 8 waiting 68 or 69 receipts with omitting the purchase.",
            scope="The phase is a gap between payments. The same reading survives without a probe at 8. A classical controller with memory can explain the comparison.",
            frames=[
                frame(
                    "Find the first excess",
                    "Use ordinary priority and the unshifted preparation. Keep 38’s local book.",
                    "38",
                    "Every third receipt, compare the count from 23 with twice the receipt number.",
                    "The first excess starts the test. No worker purchase date is needed.",
                    ("Receipt", m),
                    ("Twice the count", 2 * m),
                    ("Report", active[m - 1]),
                ),
                frame(
                    "Read the phase",
                    "Take the report two receipts later. Subtract it from twice the starting count plus five.",
                    "38",
                    "Keep the probe setting hidden. All three settings return the same bit.",
                    "One predicts a temporary gap of two at 10 and then four gaps of three. The bit alone leaves two possible preparations.",
                    ("Receipt", m + 2),
                    ("With probe", active[m + 1]),
                    ("Without", blank[m + 1]),
                    ("Bit", x),
                ),
                frame(
                    "Check four gaps at 10",
                    "Count own receipts between paying 23 and paying 3. Compare with 38 after both readings.",
                    "10",
                    "Read the last gap at receipt 33. At receipt 54 check the last four.",
                    "The sample at 33 and the phase report at 38 have no established order. The later check follows both.",
                    ("First gap", temporary(131)),
                    ("No probe", temporary(0)),
                    ("Predicted", 1 + 2 * x),
                    (
                        "Four agree",
                        S["sample"](panel[False, 0, 0, 1, 131][0][5], 10, m + 24),
                    ),
                ),
                frame(
                    "Ask 19 to compare",
                    "Check the gap ending at return 44. Now also try holding the original phase.",
                    "19",
                    "Count one turn per three issues. Keep the same probe while comparing commands.",
                    "With wait 68, the phase changes the gap. With wait 69, the two commands agree.",
                    ("68 · hold", gap(0, 0, 131)),
                    ("68 · switch", gap(0, 1, 131)),
                    ("69 · hold", gap(0, 0, 132)),
                    ("69 · switch", gap(0, 1, 132)),
                ),
                frame(
                    "Find the first difference",
                    "Check which of the original forecasts required paying 8. The report histories at 38 match through receipt 70.",
                    "38",
                    "At receipt 71 compare the report from 23 with the no-purchase control.",
                    "38 can now tell the purchase was omitted. It could not have known this when it read the phase.",
                    ("Receipt", m + 41),
                    ("With probe", active[m + 40]),
                    ("Omitted", blank[m + 40]),
                ),
            ],
        ),
        dict(
            id="nine-schedules",
            title="How steady can 40’s clock be across nine schedules?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Keep 38 registered with 21. Use nine even worker shifts from 0 through 16. Match ten receipts from 23 by ordinal.",
            scope="Assume the ratios at 38 transfer across identical journals and total delay on each link stays constant within each trial. The test allows different rates and delays across trials.",
            frames=[
                frame(
                    "Match ten receipts",
                    "In each schedule, 38 has the same complete journal. Match the ten payments with 23’s issues.",
                    "38 and 23",
                    "Count payments from 40 that 23 had received before each issue to 38.",
                    "Both endpoints have the same counts in every schedule. Intermediate counts change.",
                    ("First entry", dates[0]),
                    ("Last entry", dates[-1]),
                    ("First count", timing[0][dates[0]]),
                    ("Last count", timing[0][dates[-1]]),
                ),
                frame(
                    "Follow the shorter gap",
                    "Subtract consecutive counts at 23. Each new schedule moves the reduction to the next gap.",
                    "23",
                    "Compare the first, middle and last schedules. The proof uses all nine.",
                    "The smaller count gives an upper bound on that interval if 40’s turns stay within a given range.",
                    ("Shift 0", row(0)),
                    ("Shift 8", row(8)),
                    ("Shift 16", row(16)),
                ),
                frame(
                    "Split at entry 189",
                    "Allow each test its own turn lengths. Try a longest turn at most 1.12 times the shortest.",
                    "38",
                    "Bound the fractions before and after entry 189 using all nine schedules.",
                    "The lower bounds alone add to more than one. At least one schedule needs a larger ratio, or a timing assumption must fail.",
                    ("Before", f"{float(left):.6f}"),
                    ("After", f"{float(right):.6f}"),
                    ("Sum", f"{float(left + right):.6f}"),
                ),
            ],
        ),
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
