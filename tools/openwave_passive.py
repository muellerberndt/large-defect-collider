"""Produce the four local comparisons from validated Level 202 books."""

import argparse
from collections import Counter
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-passive.json"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/a5aee220a6f4d3b71316f237ad8096ef1b170b9e/model/candidate_laws/level_indexed_repair/"
CLICK = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/"
MID = "experiments/particle_identification/joint/field_probe_x/reversible_command/continuation/lattice/same_clock/half_step/blind/local/"
CASES = [
    ["three-receipts", ["03", "27"], "Can three observers predict two intervals?"],
    ["opposite-prices", ["02", "03"], "Can a purchase distinguish opposite phases?"],
    ["local-inquiry", ["03"], "Can N ask on its own clock?"],
    ["missing-mark", ["03", "30"], "Can all seven books miss a phase?"],
]


def card(i, folder, prep, scope, frames):
    key, rows, title = CASES[i]
    return dict(
        id=key,
        title=title,
        rows=["OW-" + r for r in rows],
        source=SOURCE + folder + "README.md",
        preparation=prep,
        scope=scope,
        frames=frames,
    )


def three(root):
    folder = CLICK + "passive/"
    d = run_path(str(root / folder / "check.py"))
    c = d["C"]
    code = c["decoder"]()
    tables = [c["tables"](pr) for pr in (0, 1)]
    pooled = d["pool"](code, tables)
    plus = [c["tables"](pr, True) for pr in (0, 1)]
    examples = {}
    extra = Counter()
    for trial in d["load"]():
        pr, hand, grant, words, reports = trial
        group, events = d["test"](trial, code, tables, pooled)
        extra.update(d["surplus"](trial, events, code, plus))
        if not pr and not grant and hand == d["ROWS"][pr]["first"]:
            examples = {
                t: (i, ell, k, r, p, reports[0][r - 1]) for t, i, ell, k, r, p in events
            }
    assert sum(extra.values()) == 14682 and extra[0] == 4920
    frames = [
        frame(
            "Set the readers",
            "19 deposits once. Wait for a transfer from 8 that raises 21’s report of 10.",
            "8, 21 and 10",
            "Each counts its own receipts.",
            "Predict the dial at 8 and both elapsed counts from each local book separately. These clocks have different rates.",
            ("Intakes at 8", 40),
            ("Receipts at 21", 21),
            ("Receipts at 10", 9),
        )
    ]
    for t in [226, 237]:
        i, ell, k, r, p, last = examples[t]
        assert last == ell + 2
        frames.append(
            frame(
                f"Intake {t}",
                "Match 8’s issue to 21’s receipt by payment number.",
                "21 and 10",
                f"21 counts {i} to {ell}. 10 counts {k} to {r}.",
                f"All three forecasts agree. At receipt {r}, 10 already knows about receipt {last} at 21. This is the first report covering {ell}.",
                ("Dial", p[0]),
                ("At 21", p[1]),
                ("At 10", p[2]),
                ("Extra receipts", last - ell),
            )
        )
    t = 266
    i, ell, k, r, p, last = examples[t]
    assert examples[t - 40][4] == p
    frames.extend(
        [
            frame(
                "A cycle earlier",
                "Cut off each book before the starting report.",
                "8, 21 and 10",
                f"Predict intake {t} and receipts {ell} and {k}.",
                "The three earlier predictions survive on every pulse in the last two scored cycles.",
                ("Through intake", t - 41),
                ("Through at 21", ell - 22),
                ("Through at 10", k - 10),
                ("Pulses", 9788),
            ),
            frame(
                "First coverage",
                "Check the latest count carried by the first qualifying reply.",
                "10",
                "All three scored cycles",
                "A single reply can carry several later receipts. Handling remains part of both elapsed counts.",
                ("Exact", extra[0]),
                ("Later", sum(extra.values()) - extra[0]),
                ("Largest excess", max(extra)),
            ),
        ]
    )
    return card(
        0,
        folder,
        "Seven workers at Level 202, seed 1486. Change the starting doors and both priorities. Include 320 trials with one extra grant before the quiet test.",
        "Three clocks on one funded ring. This measures first coverage of a report. Transit alone, a physical mass and a metric remain open.",
        frames,
    )


def work(root):
    folder = CLICK + "scan/work/"
    d = run_path(str(root / folder / "read.py"))
    results = d["verify"]()
    frames = []
    for h, previous, wait, bit, costs, after in (results[0], results[20]):
        frames.append(
            frame(
                f"After {h} turns",
                "Give 23 three units over four turns, early on one copy and late on the other.",
                "Sponsor 19",
                f"Wait {wait} turns after the first scan. Buy the same job on both copies.",
                f"The repeat reply pattern leaves two possible positions. The cost difference of {bit} selects one and predicts the next scan at 8.",
                ("Early price", costs[0]),
                ("Late price", costs[1]),
                ("First dial", previous),
                ("Next dial", (20 * bit - 1) % 40),
            )
        )
        assert previous == (20 * bit - 29 * wait) % 40
    frames.append(
        frame(
            "Try again",
            "Finish the next scan before buying.",
            "19",
            "After 80 further turns",
            "The temporary saving vanished on the first further turn. The final purchase confirms the two prices agree.",
            ("Price gap", 0),
            ("Positions tested", len(results)),
        )
    )
    return card(
        1,
        folder,
        "Compare matched purchases after a scan at 8. The two branches use the same budget and target.",
        "A price at 19 resolves a phase ambiguity. The work saved does not establish the energy of a physical mode.",
        frames,
    )


def inquiry(root):
    d = run_path(str(root / MID / "check.py"))
    d["check"]()
    e = d["PROOF"]
    early, swapped = e["local"](13, 15), e["local"](15, 13)
    short = e["check"]()
    assert len(short[0]) == len(short[1]) == 39
    frames = [
        frame(
            "Start locally",
            "Wait for N’s 14th new receipt, then use the budget reserved for the inquiry.",
            "N",
            "N counts from commissioning.",
            "N will also recognize the issue to W in its own book. All 56 releases have the same first 55 entries at N.",
            ("Receipt", 14),
            ("Issue to W", 42),
        )
    ]
    for src, orders in (("P", early), ("Z", swapped)):
        assert e["first"](orders) == {e[src]}
        frames.append(
            frame(
                f"{src} receives early",
                "One source takes a grant on its 13th receipt. The other waits until its 15th.",
                "P, Z and N",
                "N reads the next sender on receipt 15.",
                f"Only {src} can afford to send the next payment back to N. Every legal service order gives the same sender.",
                ("Sender", src),
                ("Orders", f"{sum(orders.values()):,}"),
                ("Final at N", "(2, 2)"),
            )
        )
    frames.append(
        frame(
            "Shift one trigger",
            "Let the later source take its grant at receipt 14.",
            "N",
            "After clearance",
            "Either assignment now permits the same set of local records. The next sender no longer identifies the early source.",
            ("Shared records", len(short[0])),
        )
    )
    return card(
        2,
        MID,
        "Two Level 202 collars. N asks for a middle reading. Each source releases a preassigned grant on its own clock.",
        "A local question distinguishes a supplied order. Identical end readings and matched budgets still allow a classical account.",
        frames,
    )


def ambiguous(root):
    folder = CLICK + "pair/"
    d = run_path(str(root / folder / "passive.py"))
    d["proof"]()
    d["witness"]()
    d["quiet"]()

    def sample(g):
        row = d["ROW"]
        books = d["OLD"]["model"](row, row["first"], g, 3000)
        state = d["START"]
        for bit in g[:3]:
            state = d["edges"](state)[bit][1]
        return books, d["dial"](state)

    a, x = sample([1, 1, 1, 0])
    b, y = sample([1, 1, 0, 1])
    assert a == b and (x, y) == (7, 6)
    return card(
        3,
        folder,
        "Opening 1486. Compare two schedules with three identical grants at 23. The workers see only their own signed payments.",
        "The two possible readings refer to a scan that could have started at the fourth mark. No scan was made during either history.",
        [
            frame(
                "Pay earlier",
                "Grant on turns one, two and three.",
                "8",
                "Just before intake four",
                "The counting rule predicts the dial position a probe would find.",
                ("Possible phase", x),
            ),
            frame(
                "Pay later",
                "Move the third grant to turn four.",
                "8",
                "Just before intake four",
                "This timing would give a different scan result.",
                ("Possible phase", y),
            ),
            frame(
                "Pool all records",
                "Compare every signed entry after four turns.",
                "All seven workers",
                "End of both schedules",
                "The records and continuation agree. The grant that bought a payment to collection left no record of its exact turn.",
                ("Same books", len(a)),
                ("Different books", 0),
            ),
            frame(
                "Specify a quiet stretch",
                "Stop all additional grants at 23.",
                "8 and 3",
                "Measure from the start of the quiet stretch.",
                "This extra condition lets 8 determine the starting phase. Reports from 3 shorten the wait.",
                ("8 alone", 20),
                ("Together", 19),
            ),
        ],
    )


def export(candidate):
    with redirect_stdout(StringIO()):
        return [
            three(candidate),
            work(candidate),
            inquiry(candidate),
            ambiguous(candidate),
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
