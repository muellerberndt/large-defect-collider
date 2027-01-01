"""Compare the measured sweep with independent worker choices."""

import argparse
from fractions import Fraction
import json
from pathlib import Path
from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "6fdbf95db3373dde786f2d87ead0adbeccd24cb3"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/complement/"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-roundlags.json"


def export(candidate):
    h = candidate / FOLDER / "complement"
    g = reader(h / "even.py")
    rows = g["load"](64)
    g["check"](rows, 64, 0)
    g["check"](rows, 64, 1)
    m = reader(h / "independent.py")["measured"]()
    c = reader(h / "check.py")
    c["transfer"](m)
    fresh = c["B"]["TEST"]
    z = {k: 40 * c["z"](code) - 21 for k, code in m.items()}
    a = z.copy()
    cards = []
    data = [[40 * c["z"](i) - 21 for i in w[::2]] for w in rows]
    for k in (1, 2, 3):
        a = {q: sum(a[c["shift"](q, i, j)] for i, j in fresh) for q in m}
        pred = Fraction(sum(a[q] * z[q] for q in m), 80 * 399 * 36**k)
        meas = Fraction(
            sum(x * y for w in data for x, y in zip(w, w[k:])), 80 * 399 * (37 - k)
        )
        answer = [
            "Both predictions agree over one round.",
            "Only the independent choices give a positive correlation. The recorded value fails the squared norm test.",
            "The sign difference persists at three rounds.",
        ][k - 1]
        cards.append(
            frame(
                f"After {k} " + ("round" if k == 1 else "rounds"),
                "Compare the same period disagreement in two experiments. Use the recorded sweep or independently resample the two operations of each round.",
                "19 and 40",
                "Read the periods at each full round, then center the comparison and normalize its variance.",
                answer,
                ("Fresh choices", pred),
                ("Sweep", meas),
                ("Starts", 37 - k),
            )
        )
    cards.append(
        frame(
            "Pool three even lags",
            "Keep all starts that give a separation of 2, 12 or 14 rounds.",
            "19 and 40",
            "Use either starting alignment. Each even lag would give a nonnegative value under a stationary self-adjoint transfer.",
            "Every nonconstant function of the period pair has a negative pooled value on these records.",
            ("Openings", len(rows)),
            ("Pairs per opening", sum(37 - k for k in g["LAGS"])),
        )
    )
    return [
        dict(
            id="round-lags",
            title="Do full rounds have the predicted correlations?",
            rows=["OW-02", "OW-03"],
            source=SOURCE + "EVEN.md",
            preparation="Use the Level 202 response table for 80 openings. The laboratory applies all 36 commands in order. Compare that sequence with the calculation for independent choices.",
            scope="The three even lags were selected after inspection. The conclusion concerns exact sweep frequencies. The independent menu retains its positive transfer.",
            frames=cards,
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
