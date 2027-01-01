"""Replay the additive work comparison from registered books."""

import argparse
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-balances.json"
FOLDER = (
    "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/"
)
SOURCE = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/8eda4382d5f613b8e7769e65ea7131a289ff8f10/model/candidate_laws/level_indexed_repair/"
    + FOLDER
    + "BALANCES.md"
)


def export(candidate):
    d = run_path(str(candidate / FOLDER / "balances.py"))
    with redirect_stdout(StringIO()):
        d["survey"]()
    panel = {}
    for priority, plan, _, raw, _, shopping in d["E"]["load"]():
        if priority:
            continue
        turns = d["C"]["payer"](bytes.fromhex(raw[7]), 1)
        p = d["C"]["period"](turns[280:284])
        panel[tuple(plan)] = (p, [q["price"] for q in shopping])
    frames = [
        frame(
            "Stop at receipt 141",
            "Collect the issue behind each receipt. Add every earlier entry at each sender until the history is complete.",
            "40 and seven partners",
            "Use 40’s own receipt and each sender’s earlier entries.",
            "Keep each station’s balance, payments awaiting a matching receipt in this history and next door. Record a separate purchase at 40.",
            ("Workers", 8),
            ("Receipt", 141),
        )
    ]
    for label, key in [("First group", "LEFT"), ("Second group", "RIGHT")]:
        items = [panel[plan] for plan, n in d[key].items() for _ in range(n)]
        bills = sum(q[0] for p, q in items)
        fast = sum(p == 2 for p, q in items)
        assert bills == 5556 and len(items) == 8
        frames.append(
            frame(
                label,
                "Use eight records with repeats chosen to make the totals agree.",
                "40",
                "Count the repeating return pattern at turns 281 through 300.",
                "A period of two gives two cycles per four turns. A period of four gives one.",
                ("Bill", f"{bills:,}"),
                ("Period 2", fast),
                ("Period 4", 8 - fast),
                ("Cycles", 8 + fast),
            )
        )
    frames.append(
        frame(
            "Match every total",
            "Compare the balance sums at each station, including the number of times each door comes next.",
            "All eight workers",
            "Use the same record boundaries.",
            "Every fixed additive price for these readings has equal totals. A nonzero conversion from frequency would give unequal totals.",
            ("First cycles", 10),
            ("Second cycles", 11),
            ("Bills", "Equal"),
        )
    )
    for label, plan in [
        ("Period two", (8, 8, 8, 21, 21, 21, 23, 10)),
        ("Period four", (8, 8, 8, 38, 38, 23, 10, 10)),
    ]:
        p, q = panel[plan]
        frames.append(
            frame(
                label,
                "Branch separately to purchase 1,500 issues at each of three receipts.",
                "40",
                "Read the cost at receipts 141, 142 and 143.",
                "The endpoint prices agree across these two preparations. The intermediate price separates them.",
                ("First", q[0]),
                ("Middle", q[1]),
                ("Last", q[2]),
                ("Period", p),
            )
        )
    frames.append(
        frame(
            "Sign control",
            "Compare further pairs with matching endpoint prices, collector total at the first purchase and work rate at 8.",
            "40",
            "Subtract the slow rhythm’s middle bill from the fast one.",
            "The difference takes both signs. The intermediate bill alone cannot order the frequencies.",
            ("One pair", "+3"),
            ("Other pair", "−3"),
        )
    )
    return [
        dict(
            id="matched-balances",
            title="Can equal balances give different frequencies?",
            rows=["OW-02", "OW-03"],
            source=SOURCE,
            preparation="At 40’s receipt 141, compare two collections of signed histories on the same funded eight-worker apparatus.",
            scope="The obstruction applies to fixed additive prices for the measured terms. Stored mode energy and the physical clock remain open.",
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
