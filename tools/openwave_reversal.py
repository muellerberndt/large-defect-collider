"""Reconstruct a restored bill and an independent temporal sampling check."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "0a890668d622053643a72d07f3067a622c7d1d35"
CLICK = Path(FOLDER).parents[1]
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-reversal.json"


def restored(candidate):
    h = Path(FOLDER) / "complement"
    g = reader(candidate / h / "grant_pair.py")
    a = g["main"]()
    total = sum(map(sum, a))
    who = "8 and 23"
    return dict(
        id="restored-bill",
        title="Can one payment restore an earlier bill?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + str(h) + "/AFTER_GRANT.md",
        preparation="Bounded Level 202, seed 1486. Stop the sponsors on copies of 80 histories at four local receipts, before and after the extra unit at 8. Let the workers finish.",
        scope="Two spacings and both priorities repeat each comparison. The restoration concerns future responses. Earlier bills remain recorded. No conversion to physical time or energy was used.",
        frames=[
            frame(
                "Match the stops",
                "Give 8 one unit on receipt 59 from 19. Also test a spacing of 83 receipts.",
                who,
                "At each stop, 8 and 23 count the payments from sponsors 19 and 40 respectively. Both get the same count.",
                "Every list of six last directions appears once at the early stops and once at the later stops.",
                ("Early receipts", "24–27"),
                ("Later at 59", "83–86"),
                ("Later at 83", "107–110"),
                ("Pairs", total),
            ),
            frame(
                "Read the direction",
                "At each stop let 23 record the destination of its last payment.",
                "23",
                "Compare the earlier and later answers before spending any test units.",
                "The order matters even though the frequencies at the two stops agree. Every nonconstant real score of the direction has negative covariance.",
                ("38 then 10", a[0][1]),
                ("10 then 38", a[1][0]),
                ("40 both times", a[2][2]),
            ),
            frame(
                "Restore the response",
                "Four units apiece at 8 and 23 restore the next doors. The intervening inputs have the same effect as four at 8 and three at 23.",
                who,
                "On a later copy give one unit to 23 and let payments finish. Leave a control unchanged.",
                "Give one unit each to 8 and 23 on every copy. The extra unit at 23 restores the earlier bill at every outlet. The control almost always differs.",
                ("Outlets", 18),
                ("Matches after unit", total),
                ("Control matches", total - 316),
            ),
        ],
    )


def sampling(candidate):
    g = reader(candidate / CLICK / "sampling.py")
    scores, counts = g["main"]()
    who = "Observer 8"
    return dict(
        id="fair-sampling",
        title="Which grant chances allow a positive transfer?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + str(CLICK) + "/SAMPLING.md",
        preparation="Bounded Level 202, seed 1486. In this separate experiment 19 pays 8. The laboratory varies payments to 23. A click requires a payment from 3 at intake and the next issue back to 3.",
        scope="The classification uses a stationary warm-up and independent grants. The signed books use fixed lists and an opening held fixed. They cannot resolve the small negative score.",
        frames=[
            frame(
                "Test the chance",
                "Give 23 a fresh independent chance at each intake. Start with a uniform phase.",
                who,
                "Space readings by a fixed integer number of receipts from 19.",
                "All grant chances strictly between zero and one give reversible click words. Only fair grants at multiples of 80 receipts also give a positive transfer.",
                ("Chance", "1/2"),
                ("Shortest spacing", 80),
                ("Maximum test gaps", 77),
            ),
            frame(
                "Try 160 receipts",
                "At both chances the first seven centered returns are positive and decreasing.",
                who,
                "On either side of a gap, weight four centered clicks by 0, 4, −23 and 25, starting with the nearest.",
                "Multiply the scores and divide their predicted mean by the click rate. The quarter-chance answer is negative. These are exact model calculations shown rounded.",
                ("Half", f"{float(scores[2]):.8f}"),
                ("Quarter", f"{float(scores[4]):.8f}"),
            ),
            frame(
                "Count three clicks",
                "Return to the earlier half-chance follow-up books. Count starts at clicks with at least 320 intakes remaining.",
                who,
                "Look for two more clicks at successive gaps of 80 and 160 receipts, then exchange the gaps.",
                "The model predicts equal rates in either order. The finite counts differ, with few triples and overlapping starts.",
                ("Starts", counts[2, 80, 160][1]),
                ("80 then 160", counts[2, 80, 160][0]),
                ("160 then 80", counts[2, 160, 80][0]),
                (
                    "Prediction each",
                    f"{float(counts[2, 80, 160][2] * counts[2, 80, 160][1]):.2f}",
                ),
            ),
        ],
    )


def export(candidate):
    return [restored(candidate), sampling(candidate)]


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
