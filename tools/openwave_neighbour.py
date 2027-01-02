"""Use a first receipt at 38 to forecast five later counts at 23."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_paired import FOLDER
from openwave_reflection import reader

REV = "0b312aca8e0d2d10b47e9c6c98daeca968ce2833"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/NEIGHBOUR.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-neighbour.json"


def export(candidate):
    g = reader(candidate / FOLDER / "neighbour.py")
    panel = g["records"]()
    (w, marks), (later, other) = [panel[False, s, 0, 0, 131] for s in (0, 4)]
    assert marks[:2] == other[:2] and w[3] == later[3]
    reports = marks[2][0]
    (m, extra), (n, again) = g["excesses"](reports)
    assert (m, extra, n, again) == (30, 1, 66, 1)
    ns = g["counts"](False, w)
    after = g["counts"](False, later)
    forecast = g["forecast"](m)
    assert all(ns[j] == v for j, v in forecast.items())

    def string(values):
        return " ".join(map(str, values))

    dates = (131, 141, 161)
    return [
        dict(
            id="which-neighbour",
            title="Which neighbour lets 38 predict the next report?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Fund 10 directly, hold, use ordinary priority and let 8 wait 68 receipts. Compare worker shifts zero and four.",
            scope="Each registration is tested on a copy. The counts are observed. The interval ratios assume equal turns at 40 and constant delivery on both links.",
            frames=[
                frame(
                    "Read the same payments",
                    "Compare both schedules. In each, register 38 with 21 on a copy.",
                    "38",
                    "Keep every signed entry and every report.",
                    "Even the complete journal with 21 agrees. The funding shift is invisible here.",
                    ("Entries", len(w[3])),
                    ("Receipts", len(marks[1][0])),
                    ("Matching books", "yes"),
                ),
                frame(
                    "Switch to neighbour 23",
                    "On copies, register 38 with 23. Keep the payment words unchanged.",
                    "38",
                    "Every third receipt, compare the report with twice the receipt number.",
                    "The earlier schedule gives the first excess of one. Predict the next excess 36 receipts later.",
                    ("Receipt", m),
                    ("Earlier", reports[m - 1]),
                    ("Later", other[2][0][m - 1]),
                    ("Next test", m + 36),
                ),
                frame(
                    "Check the next report",
                    "Keep the same registrations. Advance to receipt 66.",
                    "38",
                    "Count the intervening receipts and check the predicted report.",
                    "The excess of one returns on the earlier schedule. Use the first excess to predict five counts in a different book.",
                    ("Predicted", 2 * (m + 36) + 1),
                    ("Observed", reports[n - 1]),
                    ("Later", other[2][0][n - 1]),
                ),
                frame(
                    "Ask 23 to check",
                    "Match payments by direction and ordinal.",
                    "23",
                    "Before each payment to 38, count the working payments already received from 40.",
                    "All five forecasts agree. No common clock origin enters the test.",
                    ("38 · entries", string(forecast)),
                    ("Forecast", string(forecast.values())),
                    ("23 · count", string(ns[j] for j in forecast)),
                ),
                frame(
                    "Compare three arrivals",
                    "Use the same three entries of 38 on both copies.",
                    "38 and 23",
                    "Divide the first elapsed interval by the second under the stated timing assumptions.",
                    "The ratio must be below 6/13 on the earlier copy and above it on the later copy. Even a small variation in the turns can remove this separation.",
                    ("38 · entries", string(dates)),
                    ("Earlier", string(ns[j] for j in dates)),
                    ("Later", string(after[j] for j in dates)),
                ),
            ],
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
