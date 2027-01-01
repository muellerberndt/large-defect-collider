"""Replay the local spatial reflection checks against discharge records."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "0a890668d622053643a72d07f3067a622c7d1d35"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/complement/NEIGHBORHOOD.md"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-neighborhood.json"
)


def export(candidate):
    g = reader(candidate / FOLDER / "complement/neighborhood.py")
    pairs, triples, middle, gap = g["main"]()
    total = sum(map(sum, middle))
    one = sum(middle[1])
    minimum = (one**2 + total - 1) // total
    i, j = 1, 4
    score = gap[i][i] + gap[j][j] - gap[i][j] - gap[j][i]
    assert (total, one, minimum, score) == (110, 47, 21, -4)
    cards = [
        frame(
            "Compare neighbors",
            "Keep all the stopped copies. The cyclic order is 8, 21, 38, 23, 10, 3. Call a last payment to the next worker R.",
            "8, 21, 38 and 23",
            "Each adjacent pair writes one when exactly one member reads R.",
            "This rule and the corresponding rule for the other direction pass the initial tests on products at fixed separations.",
            ("Stopped copies", g["N"]),
            ("Pair rules", pairs[0]),
            ("Passing", pairs[1]),
        ),
        frame(
            "Keep a one in the middle",
            "On the same four workers, keep trials where the pair 21 and 38 writes one.",
            "8 and 21, then 38 and 23",
            "Read each outer pair. Both give one equally often.",
            "A positive transfer needs the joint count to reach the square of the one-sided count divided by the number of trials. The measured count falls short.",
            ("Middle one", total),
            ("Per side", one),
            ("Minimum joint", minimum),
            ("Both one", middle[1][1]),
        ),
        frame(
            "Include both neighbors",
            "Try every nonconstant yes or no question about three consecutive last payments. Count a question and its opposite once.",
            "All six workers",
            "Ask the same question at every worker. Match words on one side to reversed words on the other.",
            "Two rules survive through five answers, including all the initial product checks.",
            ("Rules", f"{triples[0]:,}"),
            ("After three", f"{triples[2]:,}"),
            ("After four", triples[3]),
            ("After five", triples[4]),
        ),
        frame(
            "Use the sixth answer",
            "For the first survivor read the first three answers and the last three in reverse order. For the second also exchange the two bit names.",
            "All six workers",
            "On each side score +1 for 001, −1 for 100 and zero otherwise. Multiply and sum over the copies.",
            "The sum must be nonnegative. Both rules fail. Any richer reading passing every reflection test would also pass after grouping its answers into two classes.",
            ("Matching nonzero", gap[i][i] + gap[j][j]),
            ("Opposite nonzero", gap[i][j] + gap[j][i]),
            ("Sum", score),
            ("Surviving rules", triples[5]),
        ),
    ]
    return [
        dict(
            id="neighbor-reflection",
            title="Can three neighbors recover a positive spatial transfer?",
            rows=["OW-02", "OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. In 80 openings stop both sponsors on copies at four local receipt counts and let the workers finish their payments.",
            scope="This concerns the complete panel and a common scalar reading unchanged by reflection. The successful fixed-end comparisons remain valid. No elapsed time or energy was measured.",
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
