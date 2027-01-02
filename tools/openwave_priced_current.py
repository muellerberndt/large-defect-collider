"""Replay the split purchase, two signed loops and timing checks on U's records."""

import argparse
from collections import Counter
from gzip import decompress
from hashlib import sha256
from itertools import pairwise
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader

REV = "f61b06afcbe3098e8b0893f71c5e7f510cd3005f"
ROOT = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/"
    + REV
    + "/model/candidate_laws/level_indexed_repair/"
    + PASSIVE
)
OUT = (
    Path(__file__).resolve().parents[1]
    / "docs/player/data/openwave-priced-current.json"
)
PHASE = {(1, 0): 0, (0, 1): 1, (-1, 0): 2, (0, -1): 3, (1, 1): 0, (-1, -1): 0}


def observe(here):
    lab = reader(here / "price_current/paired_time/read.py")
    j = lab["J"]
    lab["M"]["algebra"]()
    sales = lab["purchases"]()
    base = j["T"]["archive"](2) | j["T"]["archive"](3)
    raw = decompress(j["FILE"].read_bytes())
    assert sha256(raw).hexdigest() == j["DIGEST"]
    cases, clocks, priorities = {}, {}, {}
    turns, matched, raw_misses, phase_misses = (
        Counter(),
        Counter(),
        Counter(),
        Counter(),
    )
    for level, rev, flip, plan, extra in json.loads(raw):
        if level != 202:
            continue
        key = level, rev, flip, plan
        original = base[key][2]
        assert not original.keys() & extra.keys()
        books = {int(v): bytes.fromhex(w) for v, w in (original | extra).items()}
        pages, grants = sales.pop(key)
        assert len(books) == 24 and len(pages) == 11 and pages.items() <= books.items()
        chart, address = j["layout"](level, flip)
        assert set(books) == set(address) and all(k == v for k, v in address.items())
        c, d = grants[0]
        g = 2 - c - d
        lab["payers"](chart, books, clocks, (rev, flip))
        timing = lab["times"](chart, books, g)
        seven = {v: books[v] for v in lab["M"]["HIGH"]}
        priorities.setdefault((rev, plan), {})[flip] = timing, seven

        # Apply the bill before comparing any phase or count on the free arm.
        angles = [((0 if c else 2) + g * n) % 4 for n in range(16)]
        predicted = [(1, -1, -1, 1)[a] if g else 0 for a in angles]
        _, dates, flow, _ = lab["L"]["compare"](chart, books, 12)
        actual = [a - b for a, b in flow]
        measured = [PHASE.get(pair) for pair in flow]
        if g:
            assert {b - a for a, b in pairwise(dates[1:13])} == {1, 2}
        for i, (x, y) in enumerate(zip(actual, predicted, strict=True)):
            if x != y:
                raw_misses[i] += 1
            if measured[i] != angles[i]:
                phase_misses[i] += 1
        for a, b in pairwise(measured[:12]):
            assert a is not None and b is not None
            turns[g] += 1
            matched[g] += (b - a) % 4 == g
        if not rev and not flip:
            cases[plan] = (c, d), dates[1:], flow, predicted, actual

    for pair in priorities.values():
        (a, x), (b, y) = pair[0], pair[1]
        assert a == b and all(
            lab["M"]["LAB"]["reverse_intakes"](x[v]) == y[v] for v in x
        )
    assert not sales and len(priorities) == 24 and len(cases) == 12
    assert matched == turns == {0: 132, 1: 264, 2: 132}
    assert raw_misses == {0: 4, 14: 24, 15: 12}
    assert phase_misses == {14: 12, 15: 24}
    return cases, turns, raw_misses, phase_misses


def other_starts(here):
    job = reader(here / "price_current/portable/check.py")
    job["main"]()  # Check all contacts, bills and raw pairs on each of four panels.
    rows = job["load"](job["HERE"] / "turns.json.gz", job["DIGEST"])
    rates, quotes = Counter(), {}
    legacy = 0
    for rev, flip, i, sales in rows:
        if rev or flip:
            continue
        bids = [turn[0] for _, _, turn, _, _ in sales]
        g = 12 - sum(map(sum, bids))
        rates[g] += 1
        legacy += 2 - sum(sales[0][1][0]) == g
        if i in (63, 94):
            assert all(
                [sum(t[k : k + 3]) for k in (0, 3, 6)] == [1, 2, 0] for t in bids
            )
            quotes[i] = " / ".join(str(sum(t[-3:])) for t in bids)
    assert rates == {0: 37, 1: 5, 2: 54} and legacy == 18
    assert quotes == {63: "3 / 3", 94: "2 / 2"}
    frames = [
        frame(
            "Change the starting payments",
            "Use 96 starts without pulses. The original job now predicts only 18 turn rates. On fresh copies at P5 and P6 ask X, C, D and V for three payments each.",
            "Four buyers compared with U",
            "Subtract both bills from 12. Each unit left over predicts a quarter turn per mark.",
            "The new purchase predicts all 96 rates. The counts repeat on both patches at both priorities. Each purchase uses a separate copy.",
            ("Old job · matches", f"{legacy} / {rates.total()}"),
            ("No turn", rates[0]),
            ("Quarter turn", rates[1]),
            ("Half turn", rates[2]),
        ),
        frame(
            "Leave out buyer V",
            "On starts 63 and 94, X, C and D need 1, 2 and 0 grants at both stops. Compare V’s bills to tell the starts apart.",
            "V · 65166",
            "Each pair gives V’s bill at P5 then P6.",
            "The four buyers spend twelve grants across the copies on start 63 and ten on start 94. The first arrow stays fixed. The second reverses at every mark.",
            ("V on 63", quotes[63]),
            ("V on 94", quotes[94]),
            ("Turn on 63", "None"),
            ("Turn on 94", "Half"),
        ),
    ]
    for step in frames:
        step["source"] = ROOT + "/price_current/portable/README.md"
    return frames


def export(candidate):
    here = candidate / PASSIVE
    cases, turns, bad, phase_bad = observe(here)
    plans = ("-", "3", "4", "34")
    assert [cases[k][0] for k in plans] == [(1, 1), (0, 1), (1, 0), (0, 0)]

    def bill(key):
        return " / ".join(map(str, cases[key][0]))

    def pair(key, n):
        return ", ".join(str(x).replace("-", "−") for x in cases[key][2][n])

    def signs(key, index):
        return " ".join({1: "+", 0: "0", -1: "−"}[x] for x in cases[key][index][1:5])

    def dates(key):
        return " ".join(map(str, cases[key][1][:4]))

    runs = turns.total() // 11
    frames = [
        frame(
            "Price the same job",
            "On a copy, X, C and D finish the same set of payments. A buyer gets a grant only after a refusal. X needs none.",
            "Buyers C and D",
            "Stop after the group containing U’s fifth receipt from P. Call this mark P5.",
            "Each single launch saves one grant. Which buyer still needs a grant distinguishes the two launches. Read C first, then D.",
            ("No launch · C / D", bill("-")),
            ("Early · C / D", bill("3")),
            ("Late · C / D", bill("4")),
            ("Both · C / D", bill("34")),
        ),
        frame(
            "Make the forecast",
            "Start an arrow pointing right if C needs a grant at P5, left otherwise. At each new mark turn it anticlockwise by one quarter per grant saved.",
            "U · 65180",
            "Alternate between the payments from P and S. Read S5, P6, S6, P7 in order.",
            "Right or down predicts +1. Left or up predicts −1. With no saving predict zero. These are the first four forecasts.",
            ("No launch", signs("-", 3)),
            ("Early", signs("3", 3)),
            ("Late", signs("4", 3)),
            ("Both", signs("34", 3)),
        ),
        frame(
            "Read the two loops",
            "Leave the original release alone. At each mark compare 24 books. Count new payments around each loop in one direction minus those in reverse.",
            "U and the loop observers",
            "S5 closes the first group after P5. Each pair gives loop A then loop B.",
            "Subtract B from A. The early launch gives +1 and the late launch gives −1. Both launches together give +1.",
            ("None · A, B", pair("-", 1)),
            ("Early · A, B", pair("3", 1)),
            ("Late · A, B", pair("4", 1)),
            ("Both · A, B", pair("34", 1)),
        ),
        frame(
            "Check the four signs",
            "Keep counting the difference A minus B on the untouched release. The two singles give opposite readings at all four marks.",
            "U and the loop observers",
            "Read S5, P6, S6, P7 again. Each sign has magnitude one.",
            "All four sequences match the forecast. Launching twice changes the rate. The sign now flips at every mark.",
            ("No launch", signs("-", 4)),
            ("Early", signs("3", 4)),
            ("Late", signs("4", 4)),
            ("Both", signs("34", 4)),
        ),
        frame(
            "Count the turns",
            "Use the four axis directions of the measured pair as arrow positions. Assign both diagonal pairs (1, 1) and (−1, −1) to the right.",
            "U and the loop observers",
            "Compare each neighbouring pair of marks from P5 through S10.",
            "All eleven turns per run match. The supplied arrow rule comes from a reference and one single launch. The totals include those examples.",
            ("No turn", turns[0]),
            ("Quarter turn", turns[1]),
            ("Half turn", turns[2]),
            ("Matching turns", turns.total()),
        ),
        frame(
            "Test U’s receipt clock",
            "U counts all incoming payments. Compare the dates of four successive group endings on the two single launches.",
            "U · 65180",
            "Read P5, S5, P6, S6. The dates count receipts from release.",
            "One quarter turn takes one credit in some gaps and two in others. No constant rate per credit can give the same quarter turn over both gaps.",
            ("Early · credits", dates("3")),
            ("Late · credits", dates("4")),
        ),
        frame(
            "Locate the halfway mark",
            "Seven observers follow matched payments through P22. Assume arrivals that reverse order together are tied and each directed passage takes a fixed time within a run.",
            "U, P, S and four neighbours",
            "Compare a return through S with the next return through P.",
            "With a saving, S falls halfway between P marks. With no saving, gaps of 3 and 5 fit as well as 4 and 4 in example units. Later records enter this check.",
            ("Equal halves forced", (turns[1] + turns[2]) // 11),
            ("Unequal halves fit", turns[0] // 11),
        ),
        frame(
            "Find the first failure",
            "Try all twelve launch instructions on two patches with two intake priorities. Keep the bill and detector fixed.",
            "U and the loop observers",
            "Compare A minus B at all thirteen marks from S5 through S11. Then extend the test at both ends.",
            "All thirteen forecasts hold in every run. Starting one mark earlier gives four misses. At P12 half the raw forecasts fail, while twelve arrow forecasts fail.",
            ("Runs", runs),
            ("Raw matches", f"{13 * runs} / {13 * runs}"),
            ("P5 misses", bad[0]),
            ("P12 · raw / arrow", f"{bad[14]} / {phase_bad[14]}"),
        ),
    ]
    frames[0]["source"] = ROOT + "/CAPTURE.md"
    frames[4]["source"] = ROOT + "/price_current/README.md"
    frames.extend(other_starts(here))
    return [
        dict(
            id="priced-current",
            title="Can one bill predict U’s next thirteen readings?",
            rows=["OW-03"],
            source=ROOT + "/price_current/paired_time/README.md",
            preparation="On a bounded Level 202 patch, start with opening 3. Let X and H try to pay at X’s ninth receipt, its twelfth, both or neither. Use separate copies for the purchases.",
            scope="This retrospective test links a local work saving to a finite rhythm. Counts include repeated preparations. A classical cycle fits too. The bill gives no independent rest energy or frequency in seconds.",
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
    raw = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert OUT.read_text() == raw
    else:
        OUT.write_text(raw)
