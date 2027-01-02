"""Recount U's P6 and S6 answers and compare the sign test with the frozen plan."""

import argparse
from gzip import decompress
from hashlib import sha256
from itertools import groupby
import json
from math import comb
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader

REV = "94dca8b5fdfc689566071e698d01eb017fc431b3"
PLAN = "d9cdde3fe0fbbe15a4ae124e22646bc2e94c1a68"
ROOT = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/{}/model/candidate_laws/level_indexed_repair/"
    + PASSIVE
)
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-relative-sign.json"
)
DIGEST = "6aff6b09db28cd83dc5934d44e68016b488ef06061f62538658e5086f798d01c"
PLAN_DIGEST = "49c753bde06cd58cc32ac67928a864444775c185ca1b120841027c4b92f4ba3d"


def observe(book, incoming, p, s, c):
    """An issue closes a group of consecutive receipts on U's own page."""
    credit = 0
    clocks = {p: [], s: []}
    for received, contacts in groupby(enumerate(book, 1), lambda pair: pair[1] >= 3):
        if received:
            group = [(entry, incoming[slot - 3]) for entry, slot in contacts]
            payers = tuple(sender for _, sender in group)
            for entry, payer in group:
                credit += 1
                if payer in clocks:
                    clocks[payer].append((int(c in payers), credit, entry, payers))
    return tuple(clocks[v][5] for v in (p, s))


def export(candidate):
    assert (
        sha256((candidate / PASSIVE / "SIGN_PLAN.md").read_bytes()).hexdigest()
        == PLAN_DIGEST
    )
    script = reader(candidate / PASSIVE / "sign_test.py")
    raw = decompress(script["FILE"].read_bytes())
    assert sha256(raw).hexdigest() == DIGEST == script["DIGEST"]
    records = json.loads(raw)
    script["check"](records)
    observed = {}
    purchases = paths = pairs = misses = dates_checked = 0
    for key, trials in records.items():
        level, _, flip = map(int, key.split("/"))
        chart, at = script["M"]["LAB"]["layout"](level, flip)
        labels, _ = script["DATA"][key]
        u, c = labels[:2]
        pairs += comb(len(trials), 2) * len(script["WORDS"])
        for opening, choices in trials.items():
            start = script["M"]["BASE"]["OPENING"][int(opening)]
            for word, record in choices.items():
                run, _, _, tail = record
                marks = observe(bytes.fromhex(tail), chart[u][1], at[2045], at[1941], c)
                assert tuple(m[0] for m in marks) == script["forecast"](*start, word)
                path = script["PREV"]["measured"](chart, at, labels, record)
                final, wrong = script["clock_check"](chart, at, labels, record, path)
                assert final == tuple(m[1] for m in marks)
                dates_checked += 2 * len(path)
                misses += wrong
                slots, extra, _, bids = script["MIX"]["split"](run, 4)
                issues = sum(
                    op < 3
                    for block in slots[4:20] + extra
                    for book in block[:7]
                    for op in book
                )
                paths += 1
                purchases += len(bids)
                if key == "202/0/0" and opening in ("54", "1"):
                    assert (u, c, at[2045], at[1941]) == (65180, 65183, 65157, 65171)
                    observed[word, opening] = marks, issues
    assert (paths, purchases, pairs) == (168, 1176, 252)
    assert (dates_checked, misses) == (1680, 114)

    def readings(word):
        return ["".join(str(m[0]) for m in observed[word, i][0]) for i in ("54", "1")]

    def pair(word):
        return " / ".join(readings(word))

    def dates(word, mark):
        return " / ".join(str(observed[word, i][0][mark][1]) for i in ("54", "1"))

    def issues(word):
        a, b = (observed[word, i][1] for i in ("54", "1"))
        assert (a + b) % 2 == 0
        return (a + b) // 2

    assert pair("GGGG") == pair("TJTJ") == "11 / 00"
    assert pair("TJGG") == pair("GGTJ") == "10 / 01"
    assert pair("GGGT") == "01 / 00" and pair("TJGT") == "11 / 10"
    assert pair("GTTJ") == "00 / 01"
    assert dates("GGGT", 0) == dates("TJGT", 0) == "16 / 17"
    assert dates("GGGT", 1) == dates("TJGT", 1) == "18 / 18"
    first = observed["GGGT", "54"][0][0]
    changed = observed["TJGT", "54"][0][0]
    assert first == (0, 16, 33, (65157,))
    assert changed == (1, 16, 32, (65183, 65157))
    assert [issues(w) for w in ("GGGG", "TJGG", "GGGT", "TJGT")] == [84, 84, 85, 83]
    assert [observed[w, i][1] for w in ("GGGG", "TJGG") for i in ("54", "1")] == [
        84,
        84,
        82,
        86,
    ]
    frames = [
        frame(
            "Read two arrivals",
            "Run GG twice. At the sixth payment from P and the sixth from S, U checks whether C also pays in that group of receipts. An issue by U closes the group.",
            "U · 65180",
            "Read P6 first, then S6. Write 1 for C present and 0 for absent.",
            "C joins both groups on start 54 and neither on start 1. The two answers agree on each start.",
            ("Start 54", readings("GGGG")[0]),
            ("Start 1", readings("GGGG")[1]),
            ("P6 credits · 54 / 1", dates("GGGG", 0)),
            ("S6 credits · 54 / 1", dates("GGGG", 1)),
        ),
        frame(
            "Change the first command pair",
            "Replace the first GG with TJ and keep the second GG. Use the same two starts.",
            "U · 65180",
            "Each answer pair lists P6 then S6. The slash separates starts 54 and 1.",
            "Each mark still gives one yes in two. Now the answers disagree on both starts. The S6 dates change too.",
            ("GG then GG", pair("GGGG")),
            ("TJ then GG", pair("TJGG")),
            ("S6 credits before", dates("GGGG", 1)),
            ("S6 credits after", dates("TJGG", 1)),
        ),
        frame(
            "Apply the same probe",
            "Finish both trials with GT. This pair of commands turns the earlier agreement into a prediction about P6 alone.",
            "U · 65180",
            "P6 is receipt 16 on start 54 and receipt 17 on start 1 in both trials.",
            "C goes from absent on both starts to present on both. The S6 answer stays the same on each start.",
            ("GG then GT", pair("GGGT")),
            ("TJ then GT", pair("TJGT")),
            ("P6 credits · 54 / 1", dates("TJGT", 0)),
            ("S6 credits · 54 / 1", dates("TJGT", 1)),
        ),
        frame(
            "Find the changed receipt",
            "Compare start 54 with the same GT probe. Count all entries for the book position, but only incoming payments for the clock.",
            "U · 65180",
            "U records the sixth payment from P at credit 16 in both trials.",
            "After GG, P arrives alone. After TJ, C pays just before P in the same group. The entry number changes even though the credit count agrees.",
            ("GG · P6 entry", first[2]),
            ("TJ · P6 entry", changed[2]),
            ("GG · C present", first[0]),
            ("TJ · C present", changed[0]),
        ),
        frame(
            "Reverse the order",
            "Run GT before TJ. On fresh copies apply TJ twice. Compare with the predictions recorded before the experiment.",
            "U · 65180",
            "Use the same P6 and S6 groups. Starts appear in order 54 / 1.",
            "Reversing the order removes both P6 hits. Repeating TJ restores both original answer pairs.",
            ("TJ then GT", pair("TJGT")),
            ("GT then TJ", pair("GTTJ")),
            ("TJ twice", pair("TJTJ")),
            ("GG twice", pair("GGGG")),
        ),
        frame(
            "Count the payments",
            "Pool the seven stations’ issues during all four commands. Exclude the separate purchase tests. Average the counts on starts 54 and 1.",
            "U and six other stations",
            "Each payer counts issues on its own book. These counts give no elapsed time.",
            "The first two means hide different bills on the two starts, 84 and 84 versus 82 and 86. With the GT probe the means differ by two payments.",
            ("GG then GG", issues("GGGG")),
            ("TJ then GG", issues("TJGG")),
            ("GG then GT", issues("GGGT")),
            ("TJ then GT", issues("TJGT")),
        ),
        frame(
            "Check every start",
            "Run seven sequences on four starts, with two receipt priorities on a whole Level 5 sphere and two bounded Level 202 patches.",
            "U · 2034 on Level 5, 65180 on Level 202",
            "Count C’s presence at the sixth P and S receipts in every run.",
            "Every prediction matches. Pairing the same four starts six ways reuses these records. The weights come from the preparation.",
            ("Runs", paths),
            ("Answers", 2 * paths),
            ("Purchase tests", purchases),
            ("Pair comparisons", pairs),
        ),
        frame(
            "Reconstruct U’s clock",
            "After the runs, compare C’s book and the credit counts it receives from V. Use U’s intake priority and check both payers from the second through the sixth receipt.",
            "C and V compared with U",
            "For the earlier S marks, C checks whether it paid W or received from W just before paying U.",
            "Applying the last mark’s rule throughout misses 114 receipt numbers. The extra check recovers all of them. This is a retrospective comparison.",
            ("Receipt numbers", f"{dates_checked:,}"),
            ("Misses before", misses),
            ("Misses after", 0),
        ),
    ]
    frames[4]["source"] = ROOT.format(PLAN) + "/SIGN_PLAN.md"
    return [
        dict(
            id="relative-sign",
            title="Can U turn a change in agreement into a clear yes or no?",
            rows=["OW-03", "OW-30"],
            source=ROOT.format(REV) + "/SIGN_TEST.md",
            preparation="On a bounded Level 202 patch, give starts 54 and 1 equal weight. Each letter gives selected stations permission to pay. No new grants or resets occur during the four commands.",
            scope="A three-level quantum model fits the paired answer probabilities by reversing a relative sign. Two classical bits also predict the answers. The fit covers these two readings only. A free frequency tied to energy and wavelength remains open.",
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
