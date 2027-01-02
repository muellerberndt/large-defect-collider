"""Replay anonymous purchases, matched payer clocks and a four-answer forecast."""

import argparse
from collections import Counter
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "e69967b7e38cf59f65a069fb59325464faaf88ce"
ROOT = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}/"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-blind-jobs.json"


def export(candidate):
    model = reader(candidate / PASSIVE / "job_ladder.py")
    data = model["E"]
    runs = data["load"]()
    answers = data["compare"](runs)
    base = 202, False, 0
    first = runs[*base, 1, "base", 1]
    chart, m, _ = data["panel"](202, 0)
    u, p = data["U"], data["PAY"]
    ticket = payment(chart, first, p, u, 5)
    j = ticket["receiveEntry"] + 1
    door = first[u][j]
    assert door < 3 and first[u][j - 1] < 3
    target = chart[u][0][door]
    out = payment(chart, first, u, target, first[u][: j + 1].count(door))
    assert out["sendEntry"] == j + 1 and target == data["S"]
    ref = data["paths"](202, 0, first)
    records = data["forecasts"](data["load"](True), ref)
    basis, yes = model["operator"]()
    counts = Counter()
    for (_, _, occ), (status, grid, timing, seq) in records.items():
        pred = model["predict"](basis, yes, occ, seq[:4])
        assert status == (
            "outside" if pred is None else "hit" if pred == seq[4:] else "miss"
        )
        counts[status] += 1
        if grid and timing:
            assert status == "hit"
            counts["both"] += 1
    held = records[3, 4, 1][3]
    sphere = data["word"](5, 0, runs[5, False, 0, 1, "base", 1])
    q = [
        model["observe"](model["evolve"](basis[1, "1100"], model[k], 0.25), yes)
        for k in ("LADDER", "ALIAS")
    ]

    fit = reader(candidate / PASSIVE / "purchase_clock.py")
    fresh, follow, _ = fit["check"]()
    paid = fresh[*base, 1, "base", 1]
    blank = fresh[*base, 1, "base", 0]
    spent = Counter(
        x for word in [*fresh.values(), *follow.values()] for x in word[1::2]
    )
    assert spent == {"0": 1632}
    next_ticket = payment(chart, first, data["S"], u, 5)
    labels, receipts = reader(candidate / PASSIVE / "choice_price.py")["check"]()
    bare = receipts[False, 3, 0]
    five = receipts[False, 5, 1]
    assert bare[0] == five[0] and bare[1][:2] == five[1][:2]
    assert labels[False, 3, 0] == labels[False, 5, 1]

    def arm(c, setting="base", occ=1):
        return answers[*base, c, setting, occ]

    frames = [
        frame(
            "Ask for a second payment",
            "U tries to pay twice on a fresh copy after each intake. It sees no payer names in this test.",
            "U · 65180",
            "Count groups of receipts from release. Read intakes 9 through 12. A second success gives 1.",
            "Every probe agrees with the outgoing jobs on the untouched release. The blank already alternates.",
            ("Probe copies", len(answers) * 4),
            ("Blank", arm(1, occ=0)),
            ("Occupied 1", arm(1)),
            ("Occupied 2", arm(2)),
        ),
        frame(
            "Align the two clocks",
            "Compare 17 receipts using responses outside the seven buyers, including both deliveries at U. Add forward durations and subtract backward ones.",
            "P · 65157 and S · 65171",
            "On occupied 1, U receives P5 and then pays twice. Follow the second payment to S.",
            "Equal durations for matching passages fix a common S position across the original openings. Several positions fit. The quantum example uses the midpoint.",
            ("Passages", len(ref[1][5])),
            ("P5 at U", ticket["receiveEntry"]),
            ("Second issue", out["sendEntry"]),
            ("Receipt at S", out["receiveEntry"]),
        ),
        frame(
            "Change the exterior",
            "Move the ready door at 65153 forward or back. On another copy withhold one release grant at 65158.",
            "U · 65180",
            "Keep opening 1 with its resting capture. Read the same four intakes.",
            "Turning the door forward changes the answers. With one grant withheld P5 and S5 arrive in the same intake, breaking the original timing comparison.",
            ("Original", arm(1)),
            ("Forward", arm(1, "turn")),
            ("Back", arm(1, "back")),
            ("Less funding", arm(1, "less")),
        ),
        frame(
            "Price the working blank",
            "One grant buys the first job at occupied Y. A vacancy needs two. Interpret the saving as an energy difference.",
            "Y · 65163 and U · 65180",
            "Use equally spaced marks. Fit one autonomous quantum detector to both rhythms.",
            "At the lowest blank energy this fit needs eight levels. Four answers must then repeat. The energy conversion and the midpoint are assumptions.",
            ("Blank mean", "1 grant"),
            ("Paid mean", "2 grants"),
            ("Levels", len(basis)),
            ("Quiet 3", arm(3)),
        ),
        frame(
            "Predict four more answers",
            "Change one outside door at each of three sites in turn, in both directions. Use five openings with and without the capture.",
            "U · 65180",
            "Read intakes 9 through 12 and predict the answers at 13 through 16 before opening that part of the book.",
            "All 35 trials retaining both the clock comparison and intake alignment agree. The last count is a subset of the 58 exact forecasts. A classical cycle gives the same forecast.",
            ("Exact", counts["hit"]),
            ("Miss", counts["miss"]),
            ("No fit", counts["outside"]),
            ("Clocks match", counts["both"]),
        ),
        frame(
            "Watch the repeat break",
            "Try 3 with the door at 65173 turned back. Separately, use the original occupied 1 on a complete Level 5 sphere.",
            "U · 65180 and 2034",
            "Compare the next four answers on the patch and the first two of the next block on the sphere.",
            "The patch misses after a clock change. The sphere breaks the repeat by S7 while the clock comparison still holds.",
            ("Patch expects", held[:4]),
            ("Patch reads", held[4:]),
            ("Sphere expects", sphere[8:10]),
            ("Sphere reads", sphere[12:14]),
        ),
        frame(
            "Forecast between receipts",
            "Two choices of energy levels preserve all the intake answers and the same difference in mean energy.",
            "U · 65180",
            "Ask a quarter of a P interval after P5 on occupied 1.",
            "These are the smallest chances of paying twice anywhere between P5 and S5 in the two examples. Each reaches its minimum at the quarter mark.",
            ("First fit", f"{q[0]:.1%}"),
            ("Second fit", f"{q[1]:.1%}"),
        ),
        frame(
            "Try again after spending",
            "On copies of occupied 1, U tries two jobs after each intake and again after paying out. Add a grant for each refusal and check the new ticket.",
            "U · 65180",
            "Follow the same release between P5 and S5. Count successes before adding funds.",
            "No funds remain at entry 29. Both forecasts fail here for the fixed question, even though the exact date of entry 29 is unknown.",
            (f"Entry {ticket['receiveEntry']}", paid[0]),
            (f"Entry {out['sendEntry']}", paid[1]),
            (f"Entry {next_ticket['receiveEntry']}", paid[2]),
            ("Empty checks", spent["0"]),
        ),
        frame(
            "What the blank costs",
            "Repeat on blank 1 from P5 through P6. Record zero, one or two jobs available at each mark.",
            "U · 65180",
            "Assume a single passive quantum detector and certain answers. Use one P interval as the time unit.",
            "The least mean energy forces four equal gaps. Translating that cost into grants assumes the proposed conversion. This includes the clock apparatus.",
            ("Blank", blank[:5]),
            ("Occupied", paid[:5]),
            ("Blank minimum", "3 grants"),
            ("Short fit", f"{fit['dimension']()} dimensions"),
        ),
        frame(
            "Make a second choice",
            "At P5 offer one job to U and then one to C. In test X repeat at S5, P6 and S6. In test Y skip S5 and ask U and S at P6.",
            "U · 65180 and C · 65183",
            "X asks whether C’s presence changes between S5 and S6. Y asks whether C joins P7. Use a separate release for each test.",
            "The same passive rhythm gives four different answer pairs. One proposed phase model predicts X always gives 1 on the blank.",
            *((f"Paid {i}", labels[False, i, 1]) for i in (0, 3, 5, 6)),
        ),
        frame(
            "Check the recipient’s copy",
            "Blank 3 gives X equal to zero. Both bits now match paid 5. The first two payment tickets agree too.",
            f"Recipient · {bare[1][0]}",
            "Continue test X through P6. Find the receipt for C’s issue 17 in each copy.",
            "The recipient separates a fifth preparation. A model predicting the full tickets needs more memory. A classical record can still explain the difference.",
            ("Both tests", labels[False, 3, 0]),
            ("C issue", bare[1][1]),
            ("Blank receipt", bare[1][2]),
            ("Paid receipt", five[1][2]),
        ),
    ]
    for f in frames[7:9]:
        f["source"] = ROOT + "BETWEEN_JOBS.md"
    frames[9]["source"] = ROOT + "JOINT_CHOICES.md"
    frames[10]["source"] = ROOT + "CHOICE_PRICE.md"
    for f in frames[:3]:
        f["source"] = ROOT + "EXTERIOR_CHANGE.md"
    return [
        dict(
            id="blind-jobs",
            title="Can one detector predict both rhythms?",
            rows=["OW-03", "OW-30"],
            source=ROOT + "JOB_LADDER.md",
            preparation="Test the same purchase on separate copies. Compare the answers against the actual release and predict four more on changed preparations.",
            scope="The time comparison assumes repeatable passage durations. The first fit works at intake and fails after spending. The readings leave the physical origin of a material frequency open.",
            paymentsLabel="Opening 1 on the first Level 202 patch. Follow P’s fifth payment to U and the second job U pays afterwards on the untouched release, then S’s fifth payment to U.",
            payments=[ticket, out, next_ticket],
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
    data = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert OUT.read_text() == data
    else:
        OUT.write_text(data)
