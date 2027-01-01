"""Two arrival orders, then a timing comparison with unequal worker spacings."""

import argparse
from gzip import decompress
import json
from pathlib import Path
from runpy import run_path

from openwave_earlier import FOLDER
from openwave_flight import frame

REV = "aaf024db744111af3782441491ca535b2f60403c"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/ORDERS.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-spacing.json"


def export(candidate):
    here = candidate / FOLDER
    orders = run_path(str(here / "orders.py"))
    c = orders["C"]
    orders["check"]()
    c["check"]()
    routes = c["S"]["D"]["routes"]

    # Use the three incoming pairs in the short witness, release 58.
    row = json.loads(decompress((here.parent / "split.json.gz").read_bytes()))[57]
    books = tuple(map(bytes.fromhex, row[-2]))
    paid = routes(row[0], books)
    witness = [(8, 191, 195), (10, 97, 95), (38, 98, 97)]
    assert witness in orders["compare"](books, paid)
    ticks = [
        sum(t >= 3 for t in books[c["IDS"].index(u)][min(i, j) : max(i, j)])
        for u, i, j in witness
    ]
    assert ticks == [1, 1, 1]
    frames = [
        frame(
            "Two comparisons",
            "Match the issues of 3, 23 and 21 to the receipts at 10 and 38 in split trial 58.",
            "10 and 38",
            "At 10, 3 arrives before 23. At 38, 23 arrives before 21.",
            "The senders use one priority order. Their paired issues predict that 3 reaches 8 before 21.",
            ("At 10", "95 then 97"),
            ("At 38", "97 then 98"),
        ),
        frame(
            "Open the third book",
            "At 8, find the matched payment from 3 and the one from 21.",
            "8",
            "Journal entries count every issue and receipt. Each of the three intervals contains one receipt tick.",
            "The order holds. With equal incoming delays at each receiver, 8’s interval must exceed the other two combined.",
            ("From 3", witness[0][1]),
            ("From 21", witness[0][2]),
            ("Ticks at 8", ticks[0]),
        ),
    ]

    # In deposit trial 6 a second selection can be made from distinct issues.
    rows = json.loads(decompress((here / "spacings.json.gz").read_bytes()))
    pr, pair, _, first, src, start, dose, _, words, _ = rows[5]
    assert (pr, pair, first, src, start, dose) == (False, [10, 3], 19, 3, 25, 5)
    books = tuple(map(bytes.fromhex, words))
    paid = routes(pr, books)
    pos = c["local_positions"](books)
    path = tuple(c["IDS"].index(i) for i in c["A"]["PATHS"][1])
    base, repeat = [c["groups"](paid, pos, path, n) for n in (0, 1)]
    assert base and repeat
    covered = sum(bool(r[6]) for r in rows)
    frames.append(
        frame(
            "Reverse the order",
            "In a new trial, 10 and 3 each get three units at 25 receipts and five at 49.",
            "8, 3, 10 and 23",
            "Find two issues through different doors. Find them in the opposite order with one issue between.",
            "All four workers supply both orders. Omitting the second deposit breaks the comparison in every control.",
            ("With both deposits", covered),
            ("Controls", len(rows) - covered),
            ("Complete controls", 0),
        )
    )

    fixed = c["S"]["appointments"](books, paid, pr, first)
    groups = c["G"]["groups"](books)
    recovered = []
    for d in (100, 200):
        t = c["G"]["fit"](books, paid, fixed, *groups, d)
        dates = c["unequal"](t, paid, pos, d)
        values = []
        for width in (1, 2):
            sponsors, arrivals, _ = c["local_terms"](dates, paid, path, base, width)
            values.append(sponsors - sum(arrivals))
        x, y = values
        assert (2 * x + y) == 6 * 32 * d and (x + y) != 4 * 32 * d
        recovered.append((2 * x + y) // 6)
        if d == 100:
            frames.append(
                frame(
                    "Cancel four spacings",
                    "Assign unequal worker spacings and a common delay. Subtract four signed arrival intervals from two sponsor intervals.",
                    "19 and 40 with the four workers",
                    "Call this difference X for adjacent issues and Y for the opposite order. Assume each reversed span is twice as long.",
                    "Twice X plus Y, divided by six, recovers the assigned delay. Equal weighting misses it.",
                    ("X", x),
                    ("Y", y),
                    ("Recovered", recovered[-1]),
                    ("Equal weights", (x + y) / 4),
                )
            )
            s1, r1, _ = c["local_terms"](dates, paid, path, repeat, 1, 1)
            s2, r2, _ = c["local_terms"](dates, paid, path, repeat, 2, 1)
            predicted = 2 * (s1 - sum(r1)) + s2 - sum(r2[1:]) - (2 * x + y)
            assert predicted == r2[0]
            frames.append(
                frame(
                    "Withhold an interval",
                    "Use different issues at all four workers. Hide the second reversed interval at 8.",
                    "8",
                    "Use the first delay estimate and the remaining intervals to predict the hidden one.",
                    "All 80 eligible records agree under both assigned delays and both spacing conventions.",
                    ("Predicted", f"{predicted:,}"),
                    ("Assigned", f"{r2[0]:,}"),
                )
            )
    frames.append(
        frame(
            "Change the clock assignment",
            "Keep all original books and change the dates assigned to their entries.",
            "19 and 40",
            "Repeat the calculation on the same scale with the second delay.",
            "Both choices preserve the recorded order. Independent interval measurements are still needed.",
            ("First delay", recovered[0]),
            ("Second delay", recovered[1]),
        )
    )
    return [
        dict(
            id="two-orders",
            title="Can two payment orders cancel four unknown spacings?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Compare three receiving books on the bounded Level 202 ring. Then make two deposits at each of two workers.",
            scope="The arrival order follows from the recorded payments and shared priority. The delay comparison uses constructed dates and a common duration scale.",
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
