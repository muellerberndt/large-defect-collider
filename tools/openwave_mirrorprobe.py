"""Follow a signed clock difference from one relay experiment to another."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_paired import FOLDER

REV = "ce35abae7603f2c4e9e65bbb315146ac40190f64"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/FRESH.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-mirrorprobe.json"


def export(candidate):
    F = run_path(str(candidate / FOLDER / "fresh.py"))
    menu, rows = F["read"]("fresh")
    labels = F["read"]("registrations")
    prices = F["read"]("purchases")
    i = next(
        i
        for i, (first, j, mode, _) in enumerate(menu)
        if (first, j, mode) == (40, 14, "door")
    )
    first, j, mode, options = menu[i]
    assert ["".join(map(str, h)) for h, _ in options] == ["00100020", "00100010"]
    trial = rows[i][-1]
    arm, far, near, d = F["panel"](False, first, options, prices[i], trial, labels[i])
    assert arm == (10, 3) and d == -1

    def pair(x):
        return " / ".join(map(str, x))

    def result(records, n, field):
        return pair(z[n - 1][field] for z in records)

    def matched(data, relay, n):
        return [
            F["history"](False, first, p, t, relay, n)[1][0][0]
            for p, t in zip(prices[i], data, strict=True)
        ]

    quiet = matched([t[0] for t in trial], 0, 93)
    assert quiet[0] == quiet[1]
    v, n, later = F["read"]("later")[2 * i]
    late = matched(later, v, n)
    assert (v, n) == (23, 141) and F["contrast"](late, 50, 1) == d
    assert F["dates"](late)[0] == F["dates"](late)[1]
    assert [a[0] for a in prices[i][0]] == [a[0] for a in prices[i][1]]
    assert all(
        F["outside"](t, arm) == F["outside"](s, arm)
        for a, b in zip(trial, rows[i + 1][-1], strict=True)
        for t, s in zip(a, b, strict=True)
    )
    frames = [
        frame(
            "Six identical bills",
            "On copies, buy one issue each from 8, 21, 38, 23, 10 and 3. Start the two sponsors on fresh copies with no pulse.",
            "40",
            "Each three issues make a turn. Compare outlet 2 first, then outlet 1. A mark records how many receipts at 19 have become known at 40.",
            "All six bills agree. The full journals of 40 and 19 agree for 160 turns. Workers 10 and 3 can already tell which trial they are in.",
            ("Bills in both", " ".join(str(x) for x, _ in prices[i][0])),
            ("Receipt 33 · turns", result(quiet, 33, 0)),
        ),
        frame(
            "Pulse the far relay",
            "Give 8 one unit at the close of the intake containing its receipt 93.",
            "40",
            "Read the turn numbers at receipts 33 and 34. Add the two in each trial.",
            "The second sum is one lower. Use that signed change to predict a different reading on the next copies.",
            ("Receipt 33 · turns", result(far, 33, 0)),
            ("Receipt 34 · turns", result(far, 34, 0)),
            ("Turn sums", pair(F["amount"](far, 33, 0))),
            ("Change", d),
        ),
        frame(
            "Switch relays",
            "Give 23 one unit at its receipt 93 instead.",
            "40",
            "Compare every receipt date. Now add the marks on receipts 34 and 35.",
            "Every date agrees. The two sums of marks differ by the predicted amount.",
            ("Receipt 34 · turns", result(near, 34, 0)),
            ("Receipt 34 · marks", result(near, 34, 1)),
            ("Mark sums", pair(F["amount"](near, 34, 1))),
            ("Change", F["contrast"](near, 34, 1)),
        ),
        frame(
            "Wait longer",
            "Keep the pulse at 23. Release it at receipt 141.",
            "40",
            "Read the marks at receipts 50 and 51. Keep the signed prediction from the first pulse.",
            "Again the marks change by one in total. The dates still agree. All 190 pairs passed this test at each of seven further thresholds.",
            ("Release at 23", n),
            ("Mark sums", pair(F["amount"](late, 50, 1))),
            ("Change", F["contrast"](late, 50, 1)),
        ),
        frame(
            "Who knew earlier?",
            "On separate copies register 23 with 10. Leave the pulse out.",
            "23",
            "Count receipts at 23 and read the latest reported number from 10.",
            "The seventh receipt gives the distinction early. A classical sequence of payments explains these results.",
            ("Receipt at 23", 7),
            ("Counts from 10", pair(x[6] for x in labels[i])),
        ),
    ]
    return [
        dict(
            id="two-readers",
            title="Can a clock shift predict a second reading?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Start with one unit each at 19, 21, 23, 3 and 40. Set the first outlet at 3 to 2 or 1. Give 40 and then 19 another 600 units each.",
            scope="The six prices stay fixed. Moving a unit in a different preparation can reproduce the outside records. Quantum phase, proper time and energy remain open.",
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
