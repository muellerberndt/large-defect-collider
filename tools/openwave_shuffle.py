"""Compare five-window period scores under three ways of choosing the same commands."""

import argparse
from fractions import Fraction
import json
from math import perm
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "837b74f9a71a374d6458802cd61407b542a75677"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/complement/SHUFFLE.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-shuffle.json"


def branch(center, near, far):
    return center - 8 * near + 8 * far


def menus(v, moves):
    # Condition on the response at the middle reading. For each pair of preceding
    # cards sum over all following pairs, retaining the identity of every card.
    n = len(moves)
    cards = range(n)
    reverse = [{b: a for a, b in m.items()} for m in moves]
    assert all(len(m) == len(v) for m in reverse)
    scale = sum(x * x for x in v.values())
    shuffled = fresh = once = twice = distinct = 0
    for k in v:

        def scores(steps):
            return [[branch(v[k], v[p[k]], v[q[p[k]]]) for q in steps] for p in steps]

        left, right = scores(reverse), scores(moves)
        fresh += sum(map(sum, left)) * sum(map(sum, right))
        # For a shuffle, exclude equal following cards. Then exclude each
        # preceding card, adding back the two orders subtracted twice.
        totals = [sum(row) - row[j] for j, row in enumerate(right)]
        incident = [totals[j] + sum(col) - col[j] for j, col in enumerate(zip(*right))]
        for_left = sum(totals)
        shuffled += sum(
            left[i][j]
            * (for_left - incident[i] - incident[j] + right[i][j] + right[j][i])
            for i in cards
            for j in cards
            if i != j
        )
        once += sum(v[k] * v[p[k]] for p in moves)
        for i, p in enumerate(moves):
            for j, q in enumerate(moves):
                z = v[k] * v[q[p[k]]]
                twice += z
                if i != j:
                    distinct += z
    first = Fraction(once, scale * n)
    return (
        (
            first,
            Fraction(distinct, scale * perm(n, 2)),
            Fraction(shuffled, scale * perm(n, 4)),
        ),
        (first, Fraction(twice, scale * n**2), Fraction(fresh, scale * n**4)),
    )


def export(candidate):
    h = candidate / FOLDER / "complement"
    check = reader(h / "independent.py")
    c = check["C"]
    m = check["measured"]()
    v = {k: 40 * c["z"](code) - 21 for k, code in m.items()}
    moves = [{k: c["shift"](k, i, j) for k in m} for i, j in c["B"]["TEST"]]
    assert len(moves) == 36 and len(m) == 80 and sum(v.values()) == 0
    scale = sum(x * x for x in v.values())
    assert scale == 80 * 399
    shuffled, fresh = menus(v, moves)
    pairs = [w[::2] for w in reader(h / "even.py")["load"](64)]
    assert len(pairs) == 80 and all(len(w) == 37 and w[-1] == w[0] for w in pairs)
    data = [[40 * c["z"](i) - 21 for i in w] for w in pairs]
    assert all(sum(column) == 0 for column in zip(*data, strict=True))

    def lag(d):
        return Fraction(
            sum(x * y for w in data for x, y in zip(w, w[d:])), scale * (37 - d)
        )

    # The fixed list has different endpoint weights at different lags.
    # Read the product directly on each of its five-window excerpts.
    product = sum(
        branch(c0, b, a) * branch(c0, d, e)
        for w in data
        for a, b, c0, d, e in zip(w, w[1:], w[2:], w[3:], w[4:])
    )
    measured = lag(1), lag(2), Fraction(product, scale * 33)
    assert measured[0] == shuffled[0] == fresh[0] == Fraction(391, 3591)
    assert measured[1:] == (Fraction(-439, 2793), Fraction(-1071, 209))
    assert shuffled[1:] == (Fraction(353, 25137), Fraction(-1263, 174097))
    assert fresh[1:] == (Fraction(649, 32319), Fraction(842599, 2617839))

    def readings(i):
        return ("Recorded", measured[i]), ("Shuffled", shuffled[i]), ("Fresh", fresh[i])

    who = "19 and 40"
    return [
        dict(
            id="shuffle-rounds",
            title="Does shuffling the commands restore a reversible transfer?",
            rows=["OW-02", "OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Use the 80 openings and 36 commands. Compare the recorded order with two predictions from the same responses. Shuffle once or draw afresh with replacement each round.",
            scope="Only the fixed order was recorded. Both random menus are exact calculations. The weights were chosen after inspecting the correlations. These tests establish no energy scale or proper time.",
            frames=[
                frame(
                    "Read both periods",
                    "A command funds one worker, then all workers except one. Keep the six commands with zero net shift distinct.",
                    who,
                    "Count three issues as a turn. Read the periods at full rounds, 128 turns apart on each local clock.",
                    "Score +19 for different periods and −21 for equal periods. The score has zero mean at every full round.",
                    ("Openings", len(data)),
                    ("Readings each", len(data[0])),
                    ("Mean square", scale // len(data)),
                ),
                frame(
                    "Compare adjacent readings",
                    "Each menu uses the same one-round frequencies.",
                    who,
                    "Average products of successive scores and divide by 399.",
                    "The first correlation cannot distinguish the three menus.",
                    *readings(0),
                ),
                frame(
                    "Skip one reading",
                    "A shuffle uses each command once. Fresh draws can repeat a command immediately.",
                    who,
                    "Measure the same correlation two rounds apart.",
                    "The recorded order gives a negative value. Both random menus pass this first sign test.",
                    *readings(1),
                ),
                frame(
                    "Reflect five readings",
                    "Use the middle score minus eight times its neighbor plus eight times the outer score. Do this separately on the left and right.",
                    who,
                    "Multiply the two results. Average over five-reading windows and divide by 399.",
                    "A stationary self-adjoint transfer requires a nonnegative answer. Even the shuffle fails, though a shuffled period sequence and its reverse are equally likely.",
                    *readings(2),
                ),
                frame(
                    "Finish the list",
                    "Each ordered choice has an opposite shift in the same list. The shifts cancel in any ordering.",
                    who,
                    "Compare the first and last full-round periods.",
                    "Every opening returns to its starting pair. A positive stationary transfer giving exact recurrence would keep the reading fixed at every round.",
                    ("Returned pairs", sum(w[0] == w[-1] for w in pairs)),
                    ("Changed en route", sum(len(set(w)) > 1 for w in pairs)),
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
        assert data == OUT.read_text()
    else:
        OUT.write_text(data)
