"""Recognize one balance-clearing payment from the recipient's direct marks."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_blind import FOLDER

REV = "50de691ffe56b4f5fc8767bed647ac0b95585dbd"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/CLEAR.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-clear.json"


def export(candidate):
    reader = run_path(str(candidate / FOLDER / "clear.py"))
    panels = reader["collect"]()
    assert len(panels) == 40
    for group in panels.values():
        reader["inspect"](group)
    key = False, (21, 38), tuple(map(int, "00020101")), 40
    panel = panels[key, 23]
    names = (40, 10, 38)

    def answer(i, rule):
        event, accepted = panel[i, rule, 0][1:3]
        assert len(accepted) == 1 and event[1] == accepted[0][0]
        return f"{names[event[1]]} · receipt {accepted[0][2]}"

    def marks(i):
        return ", ".join(
            str(mark) for _, mark, _ in panel[i, "D", 0][5][0] if 47 < mark <= 51
        )

    frames = [
        frame(
            "One extra unit",
            "Give 38 one unit at receipt 23. Give 8 four units at receipt 45 in A or 44 in D.",
            "23",
            "At the intake bringing 23 above 47 receipts, give it one extra unit before it issues.",
            "Watch the first issue that brings the balance back to zero. Doors 0, 1 and 2 lead to 40, 10 and 38.",
            ("First intake", panel[0, "A", 0][3]),
            ("Payments from each side", sum(panel[0, "A", 0][0][0][33:35])),
            (
                "Issues in two intakes",
                sum(len(e) for _, _, e in panel[0, "A", 0][4][33:35]),
            ),
        ),
    ]
    for i, src in enumerate((21, 38)):
        frames.append(
            frame(
                f"One unit at {src}",
                "Count a credit for each receipt and the extra unit, then subtract one per issue.",
                "23",
                "Use intakes 34 and 35. Compare which customer receives the first payment clearing the balance.",
                "In D all three arrivals come at once. With the grant, one unit must wait until intake 35."
                if i == 0
                else "In A only 40 pays at intake 34. The grant funds one more issue, through door 0.",
                ("A · customer", answer(i, "A")),
                ("D · customer", answer(i, "D")),
                ("A · clears at", panel[i, "A", 0][1][0]),
                ("D · clears at", panel[i, "D", 0][1][0]),
            )
        )
    frames.append(
        frame(
            "Can 40 tell?",
            "With D, both customers have identical payment sequences across placements. Register each with 23 on a separate copy.",
            "40",
            "On payments from 23, subtract 47 from the carried receipt number. Accept 1 or a 4 directly after a 3.",
            "Only the 50 then 51 sequence qualifies here. On its own copy, 10 accepts a difference of 2.",
            ("Unit at 21 · reports", marks(0)),
            ("Unit at 38 · reports", marks(1)),
        )
    )
    late = [v for idx, v in panel.items() if idx[2] == 2]
    assert all(not v[2] and v[1][1] == 2 for v in late)
    frames.append(
        frame(
            "Delay the grant",
            "Give 23 its extra unit only after its receipt count exceeds 51. Keep the other settings.",
            "40 and 10",
            "Apply exactly the same tests to the two direct journals.",
            "Neither accepts. Door 2 clears the grant. The full arrival lists from both sides stay unchanged.",
            ("Clearing customer", names[late[0][1][1]]),
            ("Accepted payments", sum(len(v[2]) for v in late)),
            ("Intakes checked", len(late[0][0][0])),
        )
    )
    return [
        dict(
            id="clearing-payment",
            title="Who receives the clearing payment?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Use opening 00020101 and start 40 first. Place one unit at 21 or 38. Each sponsor gets 600 units.",
            scope="Each active trial has one clearing payment among five issues. The customer registrations use matched copies. Classical timing explains these readings.",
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
