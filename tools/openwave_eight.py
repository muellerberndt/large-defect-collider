"""Compare two calibrated delays on the same eight signed books."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_paired import FOLDER
from openwave_reflection import reader

REV = "0de25f95b85a592d96d2ca50fa699b0898664356"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/EIGHT.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-eight.json"


def export(candidate):
    g = reader(candidate / FOLDER / "eight.py")
    r = g["Q"]["records"]()[False, 0, 0, 0, 131]
    books = tuple(map(bytes.fromhex, r[6]))
    assert g["REPORTS"](False, books) == r[7]
    a, b = g["eight"](False, books)
    paid = g["ROUTES"](False, books)

    def pair(offset):
        return [g["local"](False, 19, books, d, offset) for d in (1, 2)]

    clocks = pair(None)
    assert g["extend"](books, paid, *clocks)
    assert not g["extend"](books, paid, *pair(50))

    def reading(t, i, code, n):
        return t[i][g["positions"](books[i], code)[n - 1]]

    frames = [
        frame(
            "Follow the second reply",
            "19 sends every third payment to 8. Count those tickets and match replies by order.",
            "19 and 8",
            "Start after ticket 4. Each digit is one entry. Codes 0 to 2 are issues. Larger codes are receipts.",
            "Between tickets 5 and 6, 8 pays 19 through door 0. The same reply appears at 19 as code 3.",
            ("19 · 4 to 5", a[2]),
            ("8 · 4 to 5", b[2]),
            ("19 · 5 to 6", a[3]),
            ("8 · 5 to 6", b[3]),
        ),
        frame(
            "Try one price per entry",
            "Keep a fixed time cost per door and direction at each observer. Assume the same delay on each ticket to 8.",
            "19 and 8",
            "From each of tickets 2, 3 and 4, count four tickets ahead. Each reader repeats its own door totals.",
            "Every entry after the reply at 8 occurs in its earlier interval. Matching dates would put the reply at 19 too early for a positive round trip.",
            ("Starting tickets", "2 3 4"),
            ("Ending tickets", "6 7 8"),
            ("8 · after reply", b[3][1:]),
        ),
    ]
    for d, t in enumerate(clocks, 1):
        sent = reading(t, 0, 2, 5)
        end = reading(t, 0, 3, 2)
        turn = reading(t, 0, 2, 6) - sent
        assert turn == 100 and end - sent == 8 + 2 * d
        frames.append(
            frame(
                f"Try a delay of {d}",
                "Let the time cost depend on where an entry falls in its group. Keep each working turn at 100.",
                "19 and 8",
                "Use trial dates for every payment. Compare both ends of ticket 5 and the second reply.",
                f"19 waits {end - sent} units for this reply. All eight books allow this assignment. An independent clock could test that fraction of a turn.",
                ("19 · sends", sent),
                ("8 · receives", reading(t, 1, 4, 5)),
                ("8 · replies", reading(t, 1, 0, 2)),
                ("19 · receives", end),
            )
        )
    frames.append(
        frame(
            "Shift just one pair",
            "Move 40 and 23 together. Let the other four workers keep any dates consistent with payment order.",
            "All eight observers",
            "Compare a separation of 97 units between the two sponsor origins with a separation of 50.",
            "With 50 the two assignments no longer both fit. Agreement within each pair is insufficient to establish agreement across the ring.",
            ("97 · both fit", "yes"),
            ("50 · both fit", "no"),
            ("Payments", sum(map(len, paid))),
        )
    )
    return [
        dict(
            id="eight-payments",
            title="How long does 19 wait for a reply from 8?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Start 19 first, use ordinary priority, fund 10 directly, hold and let 8 wait 68 receipts. Compare the first eight tickets before the probe.",
            scope="The exclusion covers fixed prices with affine or fixed-interval modular clocks. The two alternative dates are supplied interpretations. Neither elapsed time nor distance is independently measured.",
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
