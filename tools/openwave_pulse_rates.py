"""Replay the end of a free signal and a separate seven-loop forecast."""

from collections import Counter
from fractions import Fraction
from itertools import pairwise
import argparse
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "55d57c82969fb75f9fb1a81c76e432e046450a25"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-pulse-rates.json"


def series(xs):
    return ", ".join(map(str, xs))


def counts(g, chart, at, books, plan):
    u, p = at[2034], at[2045]
    page = books[u]
    door = 3 + chart[u][1].index(p)
    marks = [j for j, q in enumerate(page) if q == door]
    jobs = [sum(q < 3 for q in page[i + 1 : j]) for i, j in pairwise(marks[:15])]
    start = jobs.index(4)
    stop = jobs.index(3, start)
    cycles = g["lifetime"](at, chart, books, 202, plan)
    assert jobs[start:stop] == [4, 2] * cycles
    return start + 1, stop + 1, cycles, jobs


def pulse_rates(g):
    summary = g["summary"]()
    sample = {
        plan: (chart, at, books)
        for (level, rev, flip, plan), chart, at, books in g["OUT"]["load"]()
        if level == 202 and not rev and not flip and plan in ("1", "3")
    }
    early, late = (counts(g, *sample[plan], plan) for plan in ("1", "3"))
    chart, at, books = sample["1"]
    pairs, waits = g["read"](chart, at, books)
    gaps = g["returns"](at, pairs, waits)
    # Match the four live payments from P12 to P13 after the response ends.
    u, p, s = (at[k] for k in (2034, 2045, 1941))
    i = 2 * early[1] - 1
    track = []
    for a, b in ((u, s), (s, u), (u, p), (p, u)):
        ((n, i),) = (
            (n, t) for (x, y, n), (j, t) in pairs.items() if (x, y, j) == (a, b, i)
        )
        track.append(payment(chart, books, a, b, n))
    assert i == 2 * early[1] + 1 and track[-1]["ordinal"] == early[1] + 1
    assert all(a["receiveEntry"] < b["sendEntry"] for a, b in pairwise(track))
    _, unequal, _, _, short = summary[202, True]
    return dict(
        id="pulse-rates",
        title="Does a later pulse end on the same clock mark?",
        rows=["OW-03", "OW-27"],
        source=SOURCE + "/PULSE_RATES.md",
        preparation="Opening 3 on a bounded Level 202 patch. At receipt 3 or 9, 65176 pays 65165, who pays 65166. Release without further commands. Compare the two recorded histories.",
        scope="The cycle counts use local order alone. The timing fit assumes simultaneous arrivals within an intake, waits set by the payers and fixed travel times per direction. Comparing rates across launches also requires those delays to carry over.",
        paymentsLabel="Early pulse. After the alternating count ends, follow the two returns from P12 to P13 through 65171 and 65157.",
        payments=track,
        frames=[
            frame(
                "Launch on receipt 3",
                "At 65180 label each payment from 65157 by its number, starting at P1.",
                "65180",
                "Count outgoing payments between consecutive P marks. A cycle consists of four jobs followed by two.",
                "The count alternates for five cycles. At P12 the next interval has three jobs again.",
                ("Start", f"P{early[0]}"),
                ("Cycles", early[2]),
                ("Stop", f"P{early[1]}"),
                ("Jobs after stop", early[3][early[1] - 1]),
            ),
            frame(
                "Launch on receipt 9",
                "Keep the same two launch payments. Change when the first sender acts.",
                "65180",
                "After the alternation starts, find the first interval with three jobs.",
                "This run starts two intervals later but ends at the same mark. The observed lifetime drops by one cycle.",
                ("Start", f"P{late[0]}"),
                ("Cycles", late[2]),
                ("Stop", f"P{late[1]}"),
                ("Jobs after stop", late[3][late[1] - 1]),
            ),
            frame(
                "Check the clock beyond P12",
                "Match each payment in fifteen books. Follow the return through 65171 and then the return through 65157.",
                "65180 and fourteen neighbours",
                "Compare each gap to the gap two places later. Allow different waits for different sets of payers.",
                "With these timing assumptions the two gaps keep repeating. The full P interval stays regular after the signal ends.",
                ("Gaps checked", len(gaps)),
                ("P intervals", len(gaps) // 2),
                ("Books", len(books) - len(g["EXCLUDE"])),
            ),
            frame(
                "Keep unequal gaps",
                "On the second patch share the wait and flight durations across four single launches. Use arbitrary time units.",
                "65180",
                "Compare the two parts of each interval under one allowed timing assignment.",
                "The two parts can differ. The oscillation takes two full P intervals in this fit.",
                ("First gap", unequal[0]),
                ("Second gap", unequal[1]),
                ("One cycle", 2 * sum(unequal)),
            ),
            frame(
                "Remove three books",
                "On the second patch use the launch at 9. Omit 64130, 65158 and 64140 from the comparison.",
                "65180 and eleven neighbours",
                "Leave their payments visible. Compare spans from P1 to P3, P2 to P4 and P3 to P5.",
                "The shorter record admits this unequal timing near launch. Equal spans still fit too.",
                ("P1 to P3", short[0]),
                ("P2 to P4", short[1]),
                ("P3 to P5", short[2]),
            ),
        ],
    )


def passive_current(g):
    g["check"]()
    p = g["P"]
    chart, _ = p["layout"](202, False)
    rows = []
    for books in p["trials"](p["load"]()["202/0/0"]):
        panel = {u: books[u] for u in g["PANEL"]}
        rows.append(g["currents"](chart, panel))
        if len(rows) == 2:
            example = panel
    signs = Counter(row[0] for row in rows)
    bare = {row[3][10] for row in rows}
    assert signs == {-1: 3, 0: 91, 1: 2} and len(bare) == 1
    value, streams, _, _ = rows[1]
    assert value == 1
    squares = [sum(q * q for q in stream[0]) for stream in streams]
    (third, second), _ = p["observe"](example[65248], chart[65248][1].index(65161), 0)
    (first, other), stop = p["observe"](example[65157], chart[65157][1].index(65180), 2)
    assert third - second == first - other == value
    track = [
        payment(chart, example, u, v, 3) for u, v in ((65180, 65157), (65157, 65180))
    ]
    assert track[0]["receiveEntry"] == stop + 1 < track[1]["sendEntry"]
    misses = [
        sum(row[1][i][7] != tuple(-row[0] * x for x in shape) for row in rows)
        for i, shape in enumerate(g["SHAPES"])
    ]
    words = [tuple(x[1] for x in row[1][0][:7]) for row in rows]
    g["moments"](words)
    sample = [w[k : k + 5] for w in words for k in (0, 1)]

    def lag(j, power=1):
        return Fraction(sum((w[0] * w[j]) ** power for w in sample), len(sample))

    return dict(
        id="passive-current",
        title="Can two delivered bits predict seven loop currents?",
        rows=["OW-03", "OW-30"],
        source=SOURCE + "/PASSIVE_CURRENT.md",
        preparation="Compare 96 passive openings on each bounded Level 202 patch. Read the marks carried by ordinary payments. Pool 24 local books to check the seven signed currents.",
        scope="A retrospective comparison on each receiver’s own history. Equal weights on two starting positions are supplied. A phase swap also fits the alternating sign. The data give no propagation speed or particle energy.",
        paymentsLabel="Opening 1. Follow the third payment from 65180 to 65157 and the third from 65157 to 65180. The first completes the sign reading at 65157.",
        payments=track,
        frames=[
            frame(
                "Keep the delivered bits",
                "Use opening 1. On payments two and three from 65161, look for marks 64772 and 64768 respectively.",
                "65248",
                "Subtract the second payment’s bit from the third payment’s bit.",
                "A separate pair of bits at 65157 gives the same sign. Without marks, 65248 sees the same payments through the eleventh arrival from 65161 on every opening.",
                ("Second", second),
                ("Third", third),
                ("Sign", value),
                ("Bare records", len(bare)),
            ),
            frame(
                "Check all openings",
                "At 65157 look for marks 65266 and 65268 on payments two and three from 65180.",
                "65157 and 65248",
                "At 65157 subtract the third bit from the second. Compare signs across the two books.",
                "The readers agree every time. Five openings give a nonzero sign.",
                ("Positive", signs[1]),
                ("Zero", signs[0]),
                ("Negative", signs[-1]),
            ),
            frame(
                "Predict the central current",
                "On opening 1 pool the books. Close each interval at the end of an intake from 65161. On the central loop subtract new backward payments from forward payments.",
                "65248",
                "For intervals four through seven use the delivered sign on even intervals and its negative on odd intervals.",
                "All four predictions agree. The same rule with the opposite sign applies to the three negative openings.",
                ("Forecast", series(value * (-1) ** i for i in range(4))),
                ("Measured", series(row[0] for row in streams[1][:4])),
            ),
            frame(
                "Compare the seven loops",
                "Return to opening 1. Count new forward issues minus reverse issues on each loop between the fourth and fifth local marks.",
                "65180, 65248 and 65157",
                "Use payments from 65157, 65161 and 65180 respectively. Sum the seven squared currents in each reader’s recorded past.",
                "The sums differ because each clock collects a different history. The central loop alone is quiet for 65180 and active for 65248.",
                ("65180", squares[0]),
                ("65248", squares[1]),
                ("65157", squares[2]),
            ),
            frame(
                "Check a later correlation",
                "Use the first neighbouring loop at 65180. Start at mark four or five with equal weight on each opening.",
                "65180",
                "Average products at successive lags. Fit the ratio on lags zero and one and predict lag four.",
                "The negative first lag rules out a positive transfer for the signed reading. Squaring leaves only the opening class.",
                ("Lag one", lag(1)),
                ("Lag four forecast", lag(0) * (lag(1) / lag(0)) ** 4),
                ("Lag four", lag(4)),
                ("Squared lag one", lag(1, 2)),
            ),
            frame(
                "Try one more interval",
                "For each clock predict the seven currents by reversing their signs at every successive step.",
                "Three readers",
                "Compare the predictions from the eleventh mark to the twelfth. Count misses across openings.",
                "Through interval ten the rule works for all three. One interval later two readers see departures.",
                ("65180 misses", misses[0]),
                ("65248 misses", misses[1]),
                ("65157 misses", misses[2]),
            ),
        ],
    )


def export(candidate):
    path = candidate / PASSIVE
    return [
        pulse_rates(reader(path / "pulse_rates.py")),
        passive_current(reader(path / "passive_current.py")),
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
