"""Replay the first three-issue response predicted by a local purchase at 38."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

FOLDER = "openRSI/switch/transit/intake/dial/radar/inquiry/arrival"
REV = "837b74f9a71a374d6458802cd61407b542a75677"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/INTERRUPTION.md"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-interruption.json"
)


def word(book, start, end):
    return " ".join(map(str, book[start - 1 : end]))


def export(candidate):
    a = run_path(str(candidate / FOLDER / "interruption.py"))
    # Verify both native panels, including the six permutations of intake at 23.
    a["check"]()
    cases = {}
    for n, early, late, _, words, _, (length, bill, _) in a["panel"]():
        if n or early != 2 or late not in (5, 6):
            continue
        books = list(map(bytes.fromhex, words))
        p = a["S"]["D"]["routes"](True, books)
        # Issue count plus receipt count is 38's own signed length.
        assert p[3][7][0] < length <= p[3][8][0]
        assert length == 19 and len(bill) == 6
        cases[sum(bill)] = (books, p, length, bill)
    assert set(cases) == {2, 3}
    b, p, length, bill = cases[2]
    x, y = b[4], b[7]
    control, _, other_length, other_bill = cases[3]
    assert b[3][:length] == control[3][:other_length]
    assert x.find(bytes([1, 2, 0])) == 47 and control[4].find(bytes([1, 2, 0])) != 47
    assert (44, 7, 51) in p[4] and (53, 4, 49) in p[7]
    assert (50, 7, 55) in p[4]
    assert (41, 4, 33) in p[7] and (36, 7, 43) in p[4]
    assert x[33:37] == bytes([0, 1, 2, 3])
    assert y[39:44] == y[51:56] == bytes([2, 0, 3, 1, 2])
    frames = [
        frame(
            "Buy six issues on a copy",
            "At 38 let the service after receipt 8 finish. Pay one unit only when the next issue would be refused.",
            "38",
            "Count signed entries at the cut and keep the six bills on the copy. The original continues undisturbed.",
            "With 19 entries and a bill of two or less, predict that 23 first issues 1, 2, 0 consecutively starting at entry 48.",
            ("Signed entries", length),
            ("Six charges", " ".join(map(str, bill))),
            ("Total", sum(bill)),
        ),
        frame(
            "Read the original",
            "The next receipt at 38 precedes the payment from 40 by a chain of recorded contacts.",
            "40 and 23",
            "0–2 are issues. At 40, 3 is a receipt from 23. At 23, 3 comes from 40, 4 from 38 and 5 from 10.",
            "40 pays at entry 52. At 23 the payment arrives at 45 and the predicted run begins at 48. Issue 0 returns to 40 at entry 54.",
            ("40 · 52–56", word(y, 52, 56)),
            ("23 · 45–51", word(x, 45, 51)),
            ("23 · 48–50", word(x, 48, 50)),
        ),
        frame(
            "Compare the two payments",
            "The time from 40’s 2 to its receipt 3 includes both transfers and the intervening work at 23.",
            "23 and 40",
            "Suppose 23 takes at least as long as 40 to go directly from issue 2 to 0.",
            "Then both transfers plus 23’s step from 1 to 2 fit strictly inside 40’s gap from 0 to 1. The work comparison is an assumption.",
            ("23 · 49–50", word(x, 49, 50)),
            ("40 · 52–53", word(y, 52, 53)),
            ("40 · 53–55", word(y, 53, 55)),
        ),
        frame(
            "Look back at another exchange",
            "40 records the same five entries. At 23 two more issues now follow the return issue 0 before 40’s next payment reaches it.",
            "23 and 40",
            "Try fixed directional delays, the same placement of 3 at 40, and common durations for each uninterrupted pair of issues.",
            "Together the two exchanges force 40’s interrupted 0 to 1 to last longer than 23’s entire 0 to 1 to 2. A placement depending on four recent receipts can remove the extra cost across all 434 records.",
            ("40 · 40–44", word(y, 40, 44)),
            ("23 · 34–37", word(x, 34, 37)),
        ),
        frame(
            "Raise the bill by one",
            "The signed prefix at 38 stays identical. The same purchase on a fresh copy now costs three.",
            "38 and 23",
            "Look at the same three entries of 23 on this second untouched history.",
            "The run changes. The original forecast uses the purchase as well as the journal length. Neither record supplies a duration in seconds.",
            ("Signed entries", other_length),
            ("Total", sum(other_bill)),
            ("23 · 48–50", word(control[4], 48, 50)),
        ),
    ]
    return [
        dict(
            id="interrupted-issue",
            title="Can a local bill predict a return at 23?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Fund 40 first. Read the work bill at 38 on a matched copy with the two grants hidden.",
            scope="Retrospective comparison at the first cut. A second panel checks the shorter 2 to 0 comparison on all 168 records across six intake orders. The clocks leave service and travel times open.",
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
