"""Replay two oriented currents from the same observer's receipt history."""

import argparse
from collections import Counter
from fractions import Fraction
from gzip import decompress
from hashlib import sha256
from itertools import groupby, pairwise
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "4acebdf40a046a60a10a96039f53155c8b26f533"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}/JOINT_CURRENT.md"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-joint-current.json"
)


def track(g, chart, books):
    route = (65173, 65266, 65173, 65178, 65183, 65180)
    legs = [
        payment(chart, books, a, b, n)
        for (a, b), n in zip(pairwise(route), (4, 5, 5, 5, 5), strict=True)
    ]
    for left, right in pairwise(legs):
        assert left["receiveEntry"] < right["sendEntry"]
        assert left["receiveCredit"] <= right["sendCredit"]
    # Check which endpoint issues enter each signed past on U's book.
    weights = g["R"]["WEIGHT"]
    assert (5, -1) in weights[route[:2]]
    assert (1, 1) in weights[route[-2:]]
    ends = Counter()

    def trace(v, k):
        for j in range(ends[v], k):
            op = books[v][j] % 8
            if op >= 3:
                a = chart[v][1][op - 3]
                if a in books:
                    n = sum(t % 8 == op for t in books[v][: j + 1])
                    leg = payment(chart, books, a, v, n)
                    assert leg["receiveEntry"] == j + 1
                    trace(a, leg["sendEntry"])
            ends[v] += 1

    u = g["U"]
    memberships = []
    for incoming, block in groupby(enumerate(books[u], 1), lambda x: x[1] % 8 >= 3):
        if not incoming:
            continue
        rows = list(block)
        senders = {chart[u][1][op % 8 - 3] for _, op in rows}
        marks = senders & {g["PAYER"], g["S"]}
        if not marks:
            continue
        assert marks == [{g["PAYER"]}, {g["S"]}][len(memberships) % 2]
        trace(u, rows[-1][0])
        memberships.append(
            tuple(ends[leg["from"]] >= leg["sendEntry"] for leg in (legs[0], legs[-1]))
        )
        if len(memberships) == 11:
            break
    assert memberships[8:] == [(False, False), (True, False), (True, True)]
    return legs


def pulse_counts(g):
    data = decompress(g["FILE"].read_bytes())
    assert sha256(data).hexdigest() == g["DIGEST"]
    archive = g["T"]["archive"](2) | g["T"]["archive"](3)
    counts = Counter()
    for level, rev, flip, plan, extra in json.loads(data):
        chart, address = g["layout"](level, flip)
        old = archive.pop((level, rev, flip, plan))[2]
        assert not old.keys() & extra.keys() and len(extra) == 9
        pages = old | extra
        books = {v: bytes.fromhex(pages[str(k)]) for v, k in address.items()}
        bits, flow = g["measure"](chart, books, 10)
        prediction = int(plan in ("1", "2", "3", "4", "13", "24"))
        turns = tuple(g["wedge"](a, b) for a, b in pairwise(flow))
        counts[level, turns == (prediction,) * 11] += 1
        if level == 202:
            assert prediction == int(bits[8] != bits[10])
            if plan == "4":
                assert (flow[0][1], flow[0][5]) == (1, 1)
    assert not archive and counts == {(202, True): 48, (5, False): 24}
    return counts


def export(candidate):
    g = reader(candidate / PASSIVE / "joint_current.py")
    chart, address = g["layout"](202, False)
    raw = g["P"]["load"]()["202/0/0"]
    matches = Counter()
    for i, pages in enumerate(g["P"]["trials"](raw)):
        books = {v: pages[k] for v, k in address.items()}
        bits, flow = g["measure"](chart, books, 10)
        turns = tuple(g["wedge"](a, b) for a, b in pairwise(flow))
        assert turns == (int(bits[8] != bits[10]),) * 11
        matches[turns[0]] += 1
        if i == 54:
            g["rotating"](flow)
            sample = tuple((v[1], v[5]) for v in flow)
            word = "".join(map(str, bits[8:]))
            legs = track(g, chart, books)
        elif i == 3:
            control = tuple((v[1], v[5]) for v in flow)
    assert matches == {1: 5, 0: 91} and word == "0011"
    assert control == ((1, 1), (-1, -1)) * 6

    def corr(channel, partner, k):
        return Fraction(
            sum(sample[j][channel] * sample[j + k][partner] for j in range(4)), 4
        )

    ab, ba = corr(0, 1, 1), corr(1, 0, 1)
    norm, two = corr(0, 0, 0), corr(0, 0, 2)
    floor = -norm / 8
    assert ab == -ba == norm == -two == Fraction(1, 2)
    assert floor - two == Fraction(7, 16)
    counts = pulse_counts(g)

    def point(t):
        return f"({t[0]}, {t[1]})"

    return [
        dict(
            id="joint-current",
            title="Do two loop currents turn together?",
            rows=["OW-03", "OW-30"],
            source=SOURCE,
            preparation="Opening 54 on a bounded Level 202 patch. Let the payments run freely. U counts arrivals from P and S separately. Compare 24 books after the run.",
            scope="The order of two currents tests a diffusion model at matched receipt counts. A directed classical cycle also fits. The test supplies no duration in seconds, energy or wavelength.",
            paymentsLabel="The first issue contributes −1 to loop B at S5. The last contributes +1 to A at P6. These linked entries show causal order. They need not carry the same unit.",
            payments=legs,
            frames=[
                frame(
                    "Read the currents",
                    "U receives payments from P (65157) and S (65171). For each intake, trace new issues in its past through matched receipts.",
                    "U · 65180 and 23 other observers",
                    "P5 is U’s fifth receipt from P. Start the count at the preceding S intake. For loops A and B, subtract reverse issues from forward issues.",
                    "The two numbers turn by a quarter cycle per mark. These four pairs repeat three times.",
                    *(
                        (name, point(pair))
                        for name, pair in zip(
                            ("P5", "S5", "P6", "S6"), sample[:4], strict=True
                        )
                    ),
                ),
                frame(
                    "Reverse the order",
                    "Count four starting positions equally on this one release. The signed words of each loop alone have the same counts in reverse.",
                    "U and the loop observers",
                    "Multiply A by the next B and average. Exchange the two loops and repeat.",
                    "The two averages have opposite signs. Their difference measures the direction of the turn.",
                    ("A then B", ab),
                    ("B then A", ba),
                    ("Difference", ab - ba),
                ),
                frame(
                    "Compare a different opening",
                    "Keep the same two loops and receipt rule. Open case 3 without a launch.",
                    "U · 65180",
                    "Read the first two pairs again. In this control each pair simply changes sign.",
                    "Both openings give repeating readings. The control has no turn.",
                    ("Case 3 · P5", point(control[0])),
                    ("Case 3 · S5", point(control[1])),
                    ("Turns each time", matches[1]),
                    ("Alternates only", matches[0]),
                ),
                frame(
                    "Predict later marks",
                    "U writes one when 65183 also pays in the intake. On opening 54 the first turn predicts a change between P9 and P10.",
                    "U · 65180",
                    "Read P9, S9, P10, S10. Test the turn forecast separately on twelve pulse plans with nine extra books each.",
                    "All eleven turns match the pulse forecast on both patches and both receiving priorities. One plan starts off the circle. On the small sphere the forecast soon fails.",
                    ("U · opening 54", word),
                    ("Patch runs matching", counts[202, True]),
                    ("Level 5 matching", counts[5, True]),
                    ("Level 5 runs", counts[5, False]),
                ),
                frame(
                    "Check diffusion",
                    "Use loop A on opening 54. Allow different positive self-adjoint diffusion steps between P and S and between S and P, with a common inner product.",
                    "U and the loop observers",
                    "Average A times itself two marks later over the four starts. The model requires at least −1/8 of the zero-lag value.",
                    "The measured correlation lies below the bound. A classical cycle still fits the order.",
                    ("Zero lag", norm),
                    ("Two marks", two),
                    ("Lower bound", floor),
                    ("Shortfall", floor - two),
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
