"""Compare three reserve operations with a late payment at the same cost."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_paired import FOLDER as EXCHANGE

REV = "564a7c7a155d5a03cc4d73b251c0539706657ef3"
FOLDER = f"{EXCHANGE}/blind"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/RESERVE.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-reserve.json"


def export(candidate):
    g = run_path(str(candidate / FOLDER / "reserve.py"))
    panels = g["group"]()
    table = panels[(False, (21, 38), tuple(map(int, "00020101")), 40), 32]
    totals = g["tally"](table)

    def times(q, k):
        return g["answer"](table[q][k][2])[2]

    def word(q, k):
        t = times(q, k)
        return "".join(str(y - x) for x, y in zip(t, t[1:]))

    def show(q):
        return "   ".join(word(q, k) for k in g["ORDER"])

    def labels(q):
        return [word(q, k) for k in g["ORDER"]]

    def yes(q):
        return tuple(s == "212" for s in labels(q))

    def clock(q, k):
        return ", ".join(map(str, times(q, k)))

    stamps = sorted({v[2] for q in "PZT" for v in table[q].values()})
    assert len(stamps) == 2
    frames = [
        frame(
            "One question for one unit",
            "Start with one unit at 21 or 38. Advance the same grant at 8 to switch from A to D. At 23 reserve one extra unit.",
            "40",
            "Find the first two-turn gap starting at gap six. Read it and the following two gaps on the local clock.",
            "The third return in this group comes one turn earlier or later. Those are the two answers.",
            ("A · unit at 21", clock("P", ("A", 0))),
            ("A · unit at 38", clock("P", ("A", 1))),
            ("Yes", word("P", ("A", 1))),
            ("No", word("P", ("A", 0))),
        ),
        frame(
            "Read relative phase",
            "In the selected pair of intakes, release the reserve when neither side pays. If unused, release at the third intake.",
            "23 and 40",
            "Each side pays once over two intakes. Look for the earlier return at 40.",
            "Advancing the grant reverses which placement gives aligned arrivals.",
            *[
                ("%s · at %d" % (r, (21, 38)[i]), word("P", (r, i)))
                for r, i in g["ORDER"]
            ],
        ),
        frame(
            "Change the question",
            "For placement, use the reserve if the first intake lacks 38. For setting, use it if the first intake lacks 10. Otherwise wait until the third intake.",
            "40",
            "Read each row in order A21, A38, D21, D38. Compare the entire signed payment record as well as the return gaps.",
            "All twelve trials give just two signed records. This comparison leaves out the extra reports from 19.",
            ("Placement", show("Z")),
            ("Setting", show("T")),
            ("Phase", show("P")),
            ("Signed records", len(stamps)),
        ),
        frame(
            "Keep the placement balanced",
            "Take A38 and D21 once each. Then take A21 and D38 once each. Each pair has both placements and both settings.",
            "40",
            "Count yes answers within the aligned pair, then within the opposite pair.",
            "One question separates the pairs with certainty. The other two divide each pair equally.",
            *[
                (
                    name,
                    " and ".join(
                        str(sum(yes(q)[i] for i in group)) for group in ((1, 2), (0, 3))
                    ),
                )
                for q, name in zip(
                    "PZT", ("Phase", "Placement", "Setting"), strict=True
                )
            ],
        ),
        frame(
            "Try a late payment",
            "Always release the reserve at the third intake. The budget is unchanged.",
            "40",
            "Now also watch for two successive one-turn gaps and include the preceding gap.",
            "Only A38 gives 311. No qubit calibrated to all three previous questions can account for this reading.",
            ("Late release", show("L")),
            ("Middle release", show("M")),
            ("Immediate release", show("I")),
        ),
        frame(
            "Count all release rules",
            "For each of four first intakes choose one of three release times. Predict from the fixed-time trials.",
            "23 and 40",
            "Compare frequencies on all six balanced pairs. Check the eigenvalues required of each qubit effect.",
            "The three questions fit a qubit on this restricted menu. The full menu exposes further distinctions.",
            ("Informative fits", sum(totals[g["IDEAL"][q]] for q in "PZT")),
            ("Constant", totals["1111"]),
            ("Outside", totals["outside"]),
            ("Rules", sum(totals.values())),
        ),
    ]
    return [
        dict(
            id="three-questions",
            title="Which questions can one qubit answer?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Level 202, seed 1486. Start 40 first with doors 00020101. Use the new threshold of 32 and read the answers in turns of three issues at 40.",
            scope="The equal pairs and the reserve rules are supplied. The six balanced preparations pass the three qubit tests. A larger menu or the reports from 19 can reveal more information.",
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
        assert data == OUT.read_text()
    else:
        OUT.write_text(data)
