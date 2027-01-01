"""Rebuild the overlapping return and paired-command replays from the public books."""

import argparse
from contextlib import redirect_stdout
from gzip import decompress
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-overlap.json"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/7c0bed1f8c35a62c0169a90a9393a944d7542599/model/candidate_laws/level_indexed_repair/"
TREE = "experiments/particle_identification/joint/field_probe_x/reversible_command/continuation/lattice/same_clock/peer/choice/trine/quarter/four/stream/local/late/overlap/"
PAIR = "experiments/particle_identification/joint/field_probe_x/reversible_command/continuation/lattice/same_clock/half_step/"
CASES = [
    [
        "returned-phase",
        ["03"],
        "Can 0 undo a shift while both return rates stay fixed?",
    ],
    [
        "clock-forecast",
        ["02", "03", "27"],
        "Can 0 forecast two periods and a distant signal?",
    ],
    [
        "leaf-overlap",
        ["03"],
        "Can 0 distinguish two preparations that agree on every isolated payment?",
    ],
    ["variable-interval", ["03", "30"], "Do all 729 triples determine the clock at N?"],
]
ZERO = "Observer 0"


def card(index, source, prep, scope, frames):
    key, rows, title = CASES[index]
    return dict(
        id=key,
        title=title,
        rows=["OW-" + s for s in rows],
        source=SOURCE + source,
        preparation=prep,
        scope=scope,
        frames=frames,
    )


def phase(answers, series):
    def window(label, act, clock, why, point):
        shift, both = point
        return frame(
            label,
            act,
            ZERO,
            clock,
            why,
            ("From 5", "2,144"),
            ("From 7", "1,815"),
            ("Both", both),
            ("Advance", f"{shift:,}"),
        )

    return card(
        0,
        TREE + "README.md",
        "On bounded Level 202, preparation B at seed 1479, give 0 a single grant of 60,000 units. Count replies between groups of three outward payments.",
        "OW-03 timing comparison on one continuing history. Both service orders and both priorities agree. Cyclic returns explain this phase change. A quantum interpretation remains open.",
        [
            window(
                "Hear both rhythms",
                "Watch 5 and 7 for 5,445 groups. Keep both ordered return lists.",
                "Start at group 3,000",
                "Only the receiver’s own payment order defines a group.",
                series[0][0],
            ),
            window(
                "Shift one rhythm",
                "At 75’s 285th new receipt give 75 one unit.",
                "Start at group 16,000",
                "One complete pattern moves forward. The individual counts stay fixed and five more returns coincide.",
                series[0][1],
            ),
            window(
                "Apply the inverse",
                "Supply the remaining eleven units at each station’s own receipt trigger.",
                "Start at group 26,000",
                "The entire original pattern returns. The earlier entries are still in the book.",
                series[0][2],
            ),
            window(
                "Move one grant",
                "In a control run move 75’s final unit to 29. Keep the total fixed.",
                "Start at group 26,000",
                "Counting coincidences alone misses the difference between this shift and the first one.",
                series[1][2],
            ),
            frame(
                "Try other stations",
                "In fresh trials start 0 with 48,000. Change the station that receives one unit.",
                ZERO,
                "Groups 16,001 through 21,445",
                "A single grant at 27 changes the shape. No shift of the earlier pattern fits it.",
                *[(f"Both with grant at {u}", t) for u, n, _, t in answers if n == 1],
            ),
        ],
    )


def clocks(folder):
    base, test = json.loads(decompress((folder / "held.json.gz").read_bytes()))[0]
    goal = json.loads((folder / "forecast.json").read_bytes())[0]
    changes = goal["change"]
    cut = changes["direct_mark"] - 1
    x, y = [d["reported"][cut] for d in (base, test)]
    return card(
        1,
        TREE + "README.md#a-signal-forecast-using-the-same-calibration",
        "Use seed 1479 B, 48,000 units at 0 and the known contacts. Withhold the seed from the reader. Compare the original purchase with an extra unit at 27 on its own 190th new receipt.",
        "OW-02, OW-03 and OW-27 calibration. Work is measured in payments. Signal response includes handling. A physical energy scale and a flight time still require independent measurements.",
        [
            frame(
                "Freeze the forecast",
                "Retain 0’s own entries and, early on, one parity bit per direct return from 5.",
                ZERO,
                "First issue of group 1,925",
                "Predict the complete words, marks and collection bills before running the remaining payments.",
                ("Complete groups", 1924),
                ("With clock parity", 375),
            ),
            frame(
                "Match two periods",
                "Compare matched contacts on each sender’s own receipt clock.",
                "Observers 0, 3 and 5",
                "Baseline with ordinary priority",
                "The first interval at 3 takes 2,582 receipts. Every later matched span takes 2,583.",
                ("Groups for 3", "1,919"),
                ("Receipts at 3", "2,583"),
                ("Groups for 5", "5,445"),
                ("Receipts at 5", "6,432"),
            ),
            frame(
                "Follow the pulse",
                "Let 27 receive the extra unit. Compare the first change in the sequence of returns from 5.",
                ZERO,
                "First changed group 5,548",
                "The return moves one group earlier. The first changed entry at 0 survives the priority reversal.",
                ("First change at 5", f"{changes['first_entries'][11]:,}"),
                ("First change at 0", f"{changes['first_entries'][0]:,}"),
            ),
            frame(
                "Read 5’s clock",
                "Check the corresponding credit carried by the changed payment.",
                ZERO,
                f"Direct return {cut + 1:,} from 5",
                "The report shows one additional receipt at 5 on the earlier arrival.",
                ("Original", f"{x:,}"),
                ("With pulse", f"{y:,}"),
            ),
            frame(
                "Check the bills",
                "Count payments to collection across all stations in each trial.",
                "All 22 stations",
                "End of both purchases",
                "The extra payment exits at 27. The order effect reached 0 without changing its final delivery totals.",
                ("Baseline", f"{sum(base['bill']):,}"),
                ("With pulse", f"{sum(test['bill']):,}"),
                ("Books matched", 4 * len(base["words"])),
            ),
        ],
    )


def overlap(data):
    a, b = data["B0"]

    def answer(r):
        return "Receives" if bytes.fromhex(r["menu"][71]["word"])[163] >= 3 else "Pays"

    return card(
        2,
        TREE + "READOUT.md",
        "After B at seed 1478, give 27 and 71 one unit each or give 71 both. After clearance ask observer 0 to distinguish the two choices.",
        "OW-03. The serial comparison waits for clearance. Each batch is a separate continuation. The theorem for isolated payments includes all later repetitions on this tree.",
        [
            frame(
                "Ask one at a time",
                "Give 0 one unit and wait for clearance before each new grant.",
                "Observer 31",
                "Successive payments to 46",
                "The same seven answers recur forever. Observer 0 receives identical serial replies.",
                ("27 and 71", "1010100"),
                ("71 twice", "1010100"),
            ),
            frame(
                "Overlap the payments",
                "Change the size of a single grant at 0. Compare the signed payment order.",
                ZERO,
                "First 404 purchase sizes",
                "Only one size changes the signed sequence on this preparation. Every channel count still agrees.",
                ("Sizes", len(a["menu"])),
                ("Decisive size", 72),
            ),
            frame(
                "Read a direction",
                "Give 72 at once. Look at the direction of a single entry.",
                ZERO,
                "Entry 164",
                "Both priorities and service traversals preserve the difference.",
                ("27 and 71", answer(a)),
                ("71 twice", answer(b)),
            ),
            frame(
                "Use the clock report",
                "Give 73 instead. The entire signed word agrees again. Keep the dates that 0 hears from 5.",
                ZERO,
                "Receipt 47",
                "This one-unit difference remains through every larger size tested.",
                ("27 and 71", f"{a['menu'][72]['marks'][46]:,}"),
                ("71 twice", f"{b['menu'][72]['marks'][46]:,}"),
            ),
        ],
    )


def variable(folder):
    proof = run_path(str(folder / "paired_generator.py"))
    read = run_path(str(folder / "read.py"))
    records = read["load"]()
    code = read["R"]["table"]()
    rates, same, laws = proof["read"](read, read["observe"](records["5/1"], code)[0])
    assert (rates, same, laws) == proof["read"](
        read, read["observe"](records["6/-1"], code)[0]
    )
    who = "Observer 33358336"
    return card(
        3,
        PAIR + "PAIRED_GENERATOR.md",
        "On each bounded Level 202 collar, supply the paired donor program. Observer N records a pair of three-valued answers every 14 receipts.",
        "OW-03 and OW-30 timing test. The generator, sharp measurements and three duration mixtures are hypotheses. The final comparison is a prediction for a detector operation that remains open.",
        [
            frame(
                "Read three correlations",
                "Compare adjacent reports for each question. Use these three values to fit the timing laws.",
                who,
                "14 receipts apart",
                "A constant duration misses at least one of the measured correlations.",
                *list(zip(("A", "B", "A + B"), rates, strict=True)),
            ),
            frame(
                "Check two steps",
                "With the middle measurement present, count how often A ends where it started.",
                who,
                "28 receipts apart",
                "Three different distributions of time intervals fit every triple count in the same programmed census.",
                ("Windows", "20,736"),
                ("A repeats", f"{same:,}"),
                ("Triple cells", 729),
            ),
            frame(
                "Separate the clocks",
                "Consider a proposed experiment that prevents the middle measurement while preserving both evolutions.",
                who,
                "Forecast for two steps",
                "Predicted A repeat fractions now differ. Hiding a written result would leave the previous fraction unchanged.",
                *[
                    (f"Clock {i}", f"{digits / 100000:.5f}")
                    for i, (_, _, digits) in enumerate(laws, 1)
                ],
            ),
        ],
    )


def export(candidate):
    tree = candidate / TREE
    rates, seq = run_path(str(tree / "periods.py"))["verify"]()
    with redirect_stdout(StringIO()):
        evidence = run_path(str(tree / "check.py"))["check"]()
    return [
        phase(rates, seq),
        clocks(tree),
        overlap(evidence),
        variable(candidate / PAIR),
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
