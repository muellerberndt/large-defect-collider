"""Replay the four-worker purchases, six withheld marks and a delayed return."""

import argparse
from collections import Counter, defaultdict
from gzip import decompress
import json
from pathlib import Path
import sys
from unittest.mock import patch

from openwave_flight import frame
from openwave_next_receipt import PATH as TRANSFER
from openwave_reflection import reader
from openwave_six_receipts import payment

PLAN_REV = "288f1c2a18b5aac881fd1c26048a841afb63ecda"
REV = "580a001a4234db78bccda6c7eaa93442456fb2f8"
RETURN_REV = "7589ef0e39eeebe7b8b0fb22ef78c2c1b925158e"
THIRD_REV = "2386703ba7b620bccc73e81306b2f2e2c2d7ca33"
PATH = TRANSFER / "balance"
ROOT = "https://github.com/FloatingPragma/observer-patch-holography/blob"
OUT = (
    Path(__file__).resolve().parents[1]
    / "docs/player/data/openwave-signal-balance.json"
)
EXAMPLE = (202, 0, "---", 1)
B, C, U, W, V = 65178, 65183, 65180, 65173, 65174


def tickets(lab):
    """Match the relay and every payment in one complete purchase, counting overlaps once."""
    a, q = lab["A"], lab["Q"]
    _, readers, rings, chart, _ = q["LAB"]["layout"](202)
    assert a["roles"](readers, rings, chart) == [(B, U, V), (65158, 64128, 64130)]
    marks = next(m for n, s, t, _, m in a["openings"]() if (n, s, t) == EXAMPLE[:3])
    free, _ = q["validate_release"](chart, rings, "---", q["load"]()["202/0"]["---"])
    before = lab["T"]["CHECK"](chart, free, marks[0][0], readers[1], 1)
    archive = json.loads(decompress(a["FILE"].read_bytes()))
    (branches,) = [row[-1] for row in archive if tuple(row[:4]) == EXAMPLE]
    history, (_, pages) = branches[a["FOUR"].index((1, 0))]
    steps = [lab["frame"](chart, block) for block in [*history[:4], pages]]
    untouched = [lab["frame"](chart, block) for block in branches[0][0][:4]]
    contacts = lab["T"]["contacts"]
    for grant, sample in enumerate((untouched, steps[:4])):
        assert (C in contacts(chart, sample[2], U, False)) == bool(grant)
        assert (W in contacts(chart, sample[2], B, False)) == bool(grant)
        assert sorted(contacts(chart, sample[3], V, True)) == sorted(
            [65171] + [W] * grant
        )
        assert [sum(op < 3 for s in sample for op in s[w]) for w in (U, V)] == [
            3 + grant,
            3,
        ]
    books = {v: before[v] + b"".join(s[v] for s in steps) for v in chart}

    def receipt(w, i):
        slot = books[w][i] % 8
        assert slot < 3
        to = chart[w][0][slot]
        ordinal = sum(op % 8 == slot for op in books[w][: i + 1])
        row = payment(chart, books, w, to, ordinal)
        assert row["sendEntry"] == i + 1 and row["receiveEntry"] > len(before[to])
        return row

    route = []
    for k, w, dest in [(0, B, C), (1, C, U), (2, U, C), (2, B, W), (3, W, V)]:
        start = len(before[w]) + sum(len(s[w]) for s in steps[:k])
        i = steps[k][w].index(chart[w][0].index(dest))
        route.append(receipt(w, start + i))
    for w in (U, V, 64128, 64130):
        jobs = [
            receipt(w, i)
            for i in range(len(before[w]), len(books[w]))
            if books[w][i] % 8 < 3
        ]
        assert Counter(job["door"] for job in jobs) == {0: 2, 1: 2, 2: 2}
        route.extend(job for job in jobs if job not in route)
    assert len(route) == 28
    return route


def export(candidate):
    lab = reader(candidate / PATH / "read.py")
    totals = defaultdict(Counter)
    single, double, other, timed, forecasts = (Counter() for _ in range(5))
    for case, funding, z, y, u, v, late_u, late_v, word in lab["samples"]():
        stop, arm = case[:-1], case[-1]
        g = funding[arm]
        assert (u, v) == (2 - z, 2 - g)
        assert (late_u, late_v) == (2 - (g | y), 1 + g)
        assert len(word) == 10 and word[:2] == [y | g, 1 - (y | g)]
        totals[stop][funding] += u + v
        if sum(funding) == 1 and g:
            single[tuple(word)] += 1
            timed[y, 6 - late_u - late_v] += 1
            forecasts[word == lab["rhythm"](z, 1)] += 1
        if not any(funding):
            assert word == lab["rhythm"](z, y)
        if sum(funding) == 1 and not g:
            other[arm, word == lab["rhythm"](z, y)] += 1
        if all(funding):
            double[
                arm, next((i for i, b in enumerate(word, 1) if b != i % 2), None)
            ] += 1
        if stop == EXAMPLE and arm == 0:
            assert (z, y, u, v) == (1, 0, 1, 2 - g)
    assert len(totals) == 512
    assert all(
        len(bills) == 4
        and all(bills[0, 0] - value == sum(fund) for fund, value in bills.items())
        for bills in totals.values()
    )
    bills = [totals[EXAMPLE][g] for g in lab["A"]["FOUR"]]
    assert bills == [6, 5, 5, 4]
    assert single == {tuple([1, 0] * 5): 1024}
    assert timed == {(0, 3): 512, (1, 3): 512}
    assert forecasts == {True: 512, False: 512}
    assert other == {(0, False): 384, (0, True): 128, (1, True): 512}
    assert double == {(0, 4): 64, (0, 6): 256, (0, 8): 192, (1, None): 512}

    theory = reader(candidate / PATH / "clock.py")
    theory["proof"]()
    held = Counter()
    for n, _, _, k, arm, own, price, word in theory["cases"]():
        if not own:
            continue
        assert price[1] == 1 and word[:10] == [1, 0] * 5
        if word[10:] != [1, 0] * 3:
            assert (n, k, arm) == (5, 4, 1) and word[10:] == [1, None, None]
            held[n, False] += 1
        else:
            held[n, True] += 1
    assert held == {(202, True): 512, (5, True): 384, (5, False): 128}
    third = candidate / PATH / "third.py"
    with patch.object(sys, "argv", [str(third)]):
        reader(third)["main"]()
    frames = [
        frame(
            "Move one payment",
            "On the bounded Level 202 patch, use no launch and the first scan. At U’s first primary intake, give B (65178) one grant on a copy.",
            "Reader U · 65180",
            "When does companion C (65183) pay U? Read the next two intakes, separated by U’s own payments.",
            "With the grant, C pays at the first intake. U spends that payment back to C before the second intake.",
            ("C pays · untouched", "Second"),
            ("C pays · funded", "First"),
            ("U pays C between · untouched", 0),
            ("U pays C between · funded", 1),
        ),
        frame(
            "Look at V",
            "During the same comparison, B makes an extra payment to W (65173). W can now reach V again.",
            "Witness V · 65174",
            "At V’s second intake, 65171 pays on both copies. Only the funded copy also records W. Open Matched payments to compare both ends.",
            "After the two intakes the pair has three payments left to spend either way. The grant changes which worker can spend them.",
            ("U · untouched", 2),
            ("V · untouched", 1),
            ("U · funded", 1),
            ("V · funded", 2),
        ),
        frame(
            "Finish six each",
            "On purchase copies, count every payment made since release. U has made three without funding and four with it. V has made three either way.",
            "U and V · new grants needed",
            "Ask for the remaining payments. Give one grant only on refusal and retry. Each worker pays each neighbour twice and returns to its starting door.",
            "U’s earlier spending counts toward the job. V saves one grant. Neither worker can pay a seventh time.",
            ("U · untouched", 1),
            ("V · untouched", 2),
            ("U · funded", 1),
            ("V · funded", 1),
        ),
        frame(
            "Fund both sources",
            "Include the second reader (64128) and witness (64130) in the same purchase. Their supplier is 65158. Give each selected supplier one grant.",
            "Four workers · 24 payments",
            "Compare the new grants needed to finish the job. Exclude the initial supplier grants from these bills.",
            "Each source saves one grant. The two savings add. Including the initial grants brings every total back to six.",
            *zip(("Neither", "65178 only", "65158 only", "Both"), bills, strict=True),
        ),
        frame(
            "Check every purchase",
            "Repeat across 64 launch settings, both scans and two stops on the bounded Level 202 patch and the complete Level 5 sphere.",
            "Two arms · 2,048 purchases",
            "Write z = 1 if C paid U at release and g = 1 if the arm’s supplier got a grant. Otherwise use zero. The buyer sees only the replies.",
            "V saves one grant even when C was already due early. Every worker finishes with no spending left and refuses the extra request.",
            ("New grants · U", "2 − z"),
            ("New grants · V", "2 − g"),
            ("Already early · own source only", timed[1, 3]),
            ("Moved earlier · own source only", timed[0, 3]),
        ),
        frame(
            "Leave the clock alone",
            "On separate copies skip the purchases. Fund just the reader’s own supplier. Follow ten intakes after release without further grants.",
            "Both readers tested separately",
            "Write 1 when the companion pays alongside the expected payer and 0 when the payer arrives alone.",
            "All ten readings alternate. Applying the untouched clock rule to the new first reading predicts only half the full sequences.",
            ("Observed", "1010101010"),
            ("Matching sequences", single.total()),
            ("Original forecast right", forecasts[True]),
            ("Original forecast wrong", forecasts[False]),
        ),
        frame(
            "Fund the other side",
            "Compare each reader with its untouched copy. This time fund only the other reader’s supplier.",
            "Two readers · 512 stops each",
            "The first two intakes still agree. Does the full sequence of ten companion readings stay the same?",
            "The first reader often changes later. The second never does in this comparison. Neither reader’s own witness saves a grant when only the other side is funded.",
            ("First · changed", other[0, False]),
            ("First · unchanged", other[0, True]),
            ("Second · changed", other[1, False]),
            ("Second · unchanged", other[1, True]),
        ),
        frame(
            "Add the other grant",
            "Now fund both suppliers and compare with funding each alone. Stop the comparison at the first departure from 1010101010.",
            "First reader · second reader",
            "The first reader departs at intake 4, 6 or 8. The second keeps alternating through all ten. An unexpected payer also counts as a departure.",
            "The bills still add when the clock readings change. An observer can measure the work supplied without identifying it with the energy of a wave.",
            ("First changes at 4", double[0, 4]),
            ("At 6", double[0, 6]),
            ("At 8", double[0, 8]),
            ("Second unchanged", "512 of 512"),
        ),
        frame(
            "Predict six more marks",
            "Return to the copies with just one supplier funded. Read the arm where V saves a grant. The first ten marks were known when the forecast was filed.",
            "Marks 11 through 16",
            "Assume equally spaced readings, a fixed quantum evolution, a passive question and a fixed conversion from savings to mean energy.",
            "At the smallest dimension the first five answers and sharp bills force continued alternation. The clock also needs separate arrivals of the two named payers.",
            ("Minimum dimensions", 14),
            ("Known marks", "1010101010"),
            ("Forecast", "101010"),
            ("Further grants", 0),
        ),
        frame(
            "When three arrive together",
            "Compare all six marks, including the payer identities. Count each scan. All misses occur at reader 2018 after the fourth starting appointment on Level 5.",
            "Reader 2018 · mark 12",
            "The next primary payer was due alone. The reader received all three payers together. A single intake cannot count as two dates.",
            "Keep all 128 misses. A classical counter also fits the successful sequences. This test still leaves the free particle energy and its motion open.",
            ("Bounded 202 · pass", f"{held[202, True]} of 512"),
            ("Complete 5 · pass", f"{held[5, True]} of 512"),
            ("First miss at 12", held[5, False]),
            ("All six correct", held[202, True] + held[5, True]),
        ),
        frame(
            "Watch the payer",
            "On complete Level 5, move the release to appointment three. Give 2046 one grant. The forecast of a delay at reader 2018’s intake 14 fails on all 128 copies.",
            "Primary payer 1973",
            "At its own intake 19, 1973 still hears 1974. At intake 21 it hears only 2018 and pays 1978 instead of replying directly.",
            "With 15 intakes known at 2018, the new forecast uses this detour. It predicts all three payers together at both of the next two intakes.",
            ("Launch settings", 64),
            ("Scans per setting", 2),
            ("Delay at 14", "0 of 128"),
            ("Warning at 1973", "Intake 21"),
        ),
        frame(
            "Count gaps or intakes?",
            "Use half the blank left reader’s first gap as q. Assume the same current payer sets give the same calibrated delays. Date the returns without using companion 2041’s arrival.",
            "Reader 2018 · intakes 16 and 17",
            "Expect the companion at odd multiples of 2q from release. Counting odd intakes instead predicts no companion at intake 16.",
            "All three payers arrive together both times on all 128 copies. The elapsed intervals predict both companion payments under this calibration. No particle energy follows.",
            ("Intake 16", "34q"),
            ("Intake 17", "38q"),
            ("Both triples", "128 of 128"),
            ("Intake count right at 16", "0 of 128"),
        ),
    ]
    source = f"{ROOT}/{REV}/model/candidate_laws/level_indexed_repair/{PATH}"
    frames[0]["source"] = source.replace(REV, PLAN_REV) + "/PLAN.md"
    frames[-4]["source"] = (
        source.replace(REV, "250ac49520a95752c48de892d6f68d8fa27a6981")
        + "/LATER_PLAN.md"
    )
    frames[-3]["source"] = source + "/CLOCK.md"
    frames[-2]["source"] = source.replace(REV, RETURN_REV) + "/RETURN_PLAN.md"
    frames[-1]["source"] = source.replace(REV, THIRD_REV) + "/DETOUR.md"
    reader(candidate / PATH / "ten" / "read.py")["check"]()
    frames.append(
        frame(
            "Can two jobs weigh the same signal?",
            "On the original releases, try two different jobs. At each of the first two primary arrivals use fresh copies for the long and short orders.",
            "P1 and P2 · grants spent",
            "On eight preparations the short job costs 58 grants less. If both bills measure one energy with fixed linear scales and offsets, the difference must hold on every preparation.",
            "The blank and double launches both cost 68 on the long job. The short job costs 12 and 8. Counting the first two readers’ companion payments explains the difference.",
            ("Short job · predicted", 10),
            ("Blank · measured", 12),
            ("All double · measured", 8),
            ("Failed settings", "40 of 64"),
        )
    )
    frames[-1]["source"] = source.replace(REV, THIRD_REV) + "/ten/README.md"
    return [
        dict(
            id="signal-balance",
            rows=["OW-03", "OW-30"],
            title="Who saves a grant when a payment arrives early?",
            source=source + "/README.md",
            preparation="Fund neither supplier, either one or both. Compare the same four workers on copies of each release.",
            scope="OW-03 and OW-30 need an independent work measurement for a timed signal. This test prices the source and follows the response. It leaves the energy and frequency of a free excitation open.",
            frames=frames,
            paymentsLayout="ledger",
            payments=tickets(lab),
            paymentsLabel="Bounded Level 202, no launch, first stop. Fund 65178. First follow five transfers through U and V, then the remaining jobs grouped by worker. Entry counts begin at the original release.",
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
