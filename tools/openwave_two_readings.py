"""Replay two sponsor readings, a circulation test and five timing coincidences."""

import argparse
from fractions import Fraction as F
import json
from pathlib import Path

from openwave_flight import frame
from openwave_paired import FOLDER
from openwave_reflection import reader

REV = "2d5411bd4ee44ff5a605b0745fad24da015f8750"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-two-readings.json"
)


def series(values):
    return ", ".join(map(str, values))


def two(t):
    rows = t["records"]()
    t["check"](rows)
    direct = {
        (e, f, c): r for r in rows for p, s, a, c, e, f in [r[:6]] if not (p or s or a)
    }

    def pair(e, f):
        return [t["read"](direct[e, f, c]) for c in (0, 1)]

    def odds(samples, i):
        return F(sum(v[i] for v in samples), len(samples))

    first = pair(113, 118)
    second = pair(114, 118)
    opposite, together = zip(first, second, strict=True)
    upper = pair(*t["UPPER"][0])
    lower = pair(*t["LOWER"][0])
    blank = pair(*t["CONTROL"])
    assert all(u[:2] == (1, -1) for u in opposite)
    assert all(u[:2] == (1, 1) for u in together)
    return dict(
        id="two-readings",
        title="Can 19 read a sign change while 40’s odds stay fixed?",
        rows=["OW-03"],
        source=SOURCE + "/TWO_READINGS.md",
        preparation="Bounded Level 202, seed 1486. Give 10 the direct grant. At 8 use receipt 113 or 114 equally often. At 23 use receipt 118. Compare equal worker shares with a transfer of 10’s share to 3.",
        scope="The lab supplies the balanced settings. The odds count recorded outcomes without a Born sampler. Both reports exist on the same run. Matching the two probabilities establishes no isolated qubit.",
        frames=[
            frame(
                "Read both sponsors",
                "First keep equal shares. Change only the purchase threshold at 8.",
                "40 and 19",
                "P is one if 40 sees count 38 on receipt 41. Z is one if 19 sees count 41 on receipt 42.",
                "Moving the purchase changes P. Both trials give Z equal to one.",
                ("P at 113", first[0][2]),
                ("P at 114", second[0][2]),
                ("Z at 113", first[0][3]),
                ("Z at 114", second[0][3]),
            ),
            frame(
                "Change one sign",
                "The upper path passes 38. The lower uses the other ring links. Moving 10’s share to 3 changes their net counts from +1 and −1 to +1 and +1.",
                "40 and 19",
                "Give the two thresholds equal weight for each preparation. Compare the fractions of ones.",
                "At each threshold 40 keeps the same entire journal across the change. The extra count disappears at 19.",
                ("P opposite", odds(opposite, 2)),
                ("P alike", odds(together, 2)),
                ("Z opposite", odds(opposite, 3)),
                ("Z alike", odds(together, 3)),
            ),
            frame(
                "Test one input at a time",
                "Use thresholds 115 and 118 for the upper current alone, then 117 and 117 for the lower alone.",
                "40 and 19",
                "Give each worker split equal weight. Read P and Z on the same two receipts.",
                "P identifies which net current is nonzero. Z is one on half the trials for either input.",
                ("P upper", odds(upper, 2)),
                ("P lower", odds(lower, 2)),
                ("Z upper", odds(upper, 3)),
                ("Z lower", odds(lower, 3)),
            ),
            frame(
                "Blank the detector",
                "Use 114 at 8 and 117 at 23. The same upper current remains.",
                "40 and 19",
                "Compare the two worker splits once more.",
                "The extra count now vanishes on both trials. The current alone cannot specify the measurement.",
                ("Upper", blank[0][0]),
                ("Lower", blank[0][1]),
                ("P blank", odds(blank, 2)),
                ("Z blank", odds(blank, 3)),
            ),
            frame(
                "Pool both answers",
                "Return to the four active preparations. Keep the two settings for each equally weighted.",
                "40 and 19",
                "Read each pair as P followed by Z. Compare the joint results on the very same trials.",
                "The separate odds fit two quantum bases. One fixed joint measurement with no other input needs at least three dimensions. Three suffice here.",
                ("Upper", series(f"{p}{z}" for _, _, p, z in upper)),
                ("Lower", series(f"{p}{z}" for _, _, p, z in lower)),
                ("Alike", series(f"{p}{z}" for _, _, p, z in together)),
                ("Opposite", series(f"{p}{z}" for _, _, p, z in opposite)),
            ),
        ],
    )


def currents(g, rows):
    # One panel of eight choices. Recompute both signed counts before reading 19.
    patterns = {}
    for row in rows:
        if row[:5] != [False, 0, 0, 0, 2]:
            continue
        books = tuple(map(bytes.fromhex, row[7]))
        cuts = g["C"]["capture"](False, 0, books)
        x = g["C"]["window"](cuts, 72, 1)[0][0] ** 2
        assert x == 4
        squares = []
        for i in range(3):
            a, b = g["paths"](cuts, books, 77 + 7 * i)
            q = (a + b) ** 2
            assert row[8][0][41 + 4 * i] - (40 + 4 * i) == int(q == 0)
            squares.append(q)
        patterns[tuple(map(int, row[5]))] = tuple(squares)
    g["transfer"](patterns, x)
    words = list(patterns.values())
    control = [w for bits, w in patterns.items() if sum(bits) % 2 == 0]

    def fraction(group):
        options = [q2 for q0, q1, q2 in group if q0 == 1 and q1 == 0]
        return F(options.count(0), len(options))

    def reflection(group):
        return F(
            sum(
                (2 * (q0 == 1) - 1) * (2 * (q2 == 1) - 1)
                for q0, q1, q2 in group
                if q1 != 1
            ),
            len(group),
        )

    return dict(
        id="current-gate",
        title="Can two path currents predict a third reading?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + "/CURRENT_GATE.md",
        preparation="Bounded Level 202, seed 1486. Use direct hold and three probes spaced seven sponsor turns apart. Give all eight sequences of blank and active choices equal weight.",
        scope="These comparisons reuse recorded trials. The fluctuating part comes from supplied choices. A positive transfer fits these samples without determining an excitation energy.",
        frames=[
            frame(
                "Predict the extra count",
                "Pool the eight books. Count signed payments on the path through 38 and on the rest of the ring. Square the sum.",
                "8, 23 and 19",
                "Compare changes between successive sponsor receipts, starting at 72 at 8 and 77 at 23.",
                "An active probe makes the two squares sum to four. A zero square at 23 predicts an extra count at 19.",
                ("Early square", x),
                ("Active at 23", patterns[1, 1, 1][0]),
                ("Blank at 23", patterns[0, 0, 0][0]),
            ),
            frame(
                "Keep the third reading hidden",
                "Select a blank followed by an active reading. The first two positions have zero covariance.",
                "23",
                "Read the square again seven sponsor receipts later.",
                "A stationary positive transfer predicts equal chances for the two answers after any pair. The third square is zero half the time after this pair.",
                ("Sequences", len(words)),
                ("Forecast", F(1, 2)),
                ("Observed", fraction(words)),
            ),
            frame(
                "Keep only even numbers of reads",
                "Select four sequences. Every pair of readings keeps its original distribution.",
                "23",
                "Check the third result. To test reflection, score a blank middle as zero. Otherwise score matching outer readings +1 and differing readings −1.",
                "The third answer becomes certain. The negative average violates the nonnegative bound for a reversible Markov process.",
                ("Sequences", len(control)),
                ("Third zero", fraction(control)),
                ("Full average", reflection(words)),
                ("Even only", reflection(control)),
            ),
        ],
    )


def ties(g, rows):
    g["check"](rows)
    pair = [g["read"](r) for r in rows if r[1:6] == [0, 0, 0, 2, "111"]]

    def payers(i, u, k):
        return series([v for v in pair[i][u] if v > 0][k - 1 : k + 1])

    def fit(w):
        return sum(x == 0 for x in g["differences"](4, 4, 2, w))

    return dict(
        id="five-ties",
        title="What do five coincident arrivals tell the clocks?",
        rows=["OW-03", "OW-27"],
        source=SOURCE + "/TIES.md",
        preparation="Bounded Level 202, seed 1486. Start with the direct grant. Reverse the receiving priority on matched copies. Assume only simultaneous arrivals can change order.",
        scope="Assume regular sponsor turns, equal flights, a common handling time and the earliest allowed response. The chart fixes timing ratios. Separating handling from flight needs another reading.",
        frames=[
            frame(
                "Reverse the priority",
                "Keep the payers, grants and timing fixed. Read the first four reversals before any later grants.",
                "23, 10 and 8",
                "At 23 compare payers on receipts 2 and 3. Repeat at 10 on receipts 1 and 2.",
                "Both pairs exchange order. Two further pairs at 23 and 8 do the same.",
                ("23 first", payers(0, 23, 2)),
                ("23 reversed", payers(1, 23, 2)),
                ("10 first", payers(0, 10, 1)),
                ("10 reversed", payers(1, 10, 1)),
            ),
            frame(
                "Compare sponsor periods",
                "Set flight plus handling to two units. Require the four pairs to arrive together.",
                "19 and 40",
                "Count three issues as a sponsor turn. Compare the fitted periods and the offset of the first turns.",
                "The four ties give equal periods without assuming them equal. Workers can still recover in four units or less.",
                ("Period at 19", 4),
                ("Period at 40", 4),
                ("Start offset", 2),
                ("Early ties", fit(4)),
            ),
            frame(
                "Use a fifth reversal",
                "Use equal shares and three active probes. A burst at 23 leaves a fourth unit to send after recovery.",
                "3",
                "Compare the payers on receipts 61 and 62.",
                "The reversal puts the two emissions together at date 318 in this chart. Recovery takes a full sponsor turn.",
                ("First order", payers(0, 3, 61)),
                ("Reversed", payers(1, 3, 61)),
                ("Recovery", 318 - 314),
                ("Sponsor turn", 4),
            ),
            frame(
                "Shorten the recovery",
                "Keep flight and handling at one unit each. Try recovery in three and a half units.",
                "3",
                "Compare the emission dates required for a reversal with equal flights.",
                "The shorter recovery preserves all four early ties but puts 10 half a unit before 8. It misses the fifth.",
                ("Early ties", fit(F(7, 2))),
                ("10 sends", 314 + 3.5),
                ("8 sends", 318),
            ),
        ],
    )


def export(candidate):
    folder = candidate / FOLDER
    t = reader(folder / "two_readings.py")
    rows = t["T"]["records"]()
    return [
        two(t),
        currents(t["J"], rows),
        ties(reader(folder / "ties.py"), rows),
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
