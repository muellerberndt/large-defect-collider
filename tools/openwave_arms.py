"""Produce phase, transfer and work comparisons from validated Level 202 books."""

import argparse
from collections import Counter
import sys
from unittest.mock import patch
from gzip import decompress
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-arms.json"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/37c88b621d143b9f9368a4f35edf86da77cef643/model/candidate_laws/level_indexed_repair/"
CLICK = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/"
MID = "experiments/particle_identification/joint/field_probe_x/reversible_command/continuation/lattice/same_clock/half_step/blind/local/"
CASES = [
    ["quarter-phase", ["02", "03"], "Can equal pulse rates produce different work?"],
    ["four-periods", ["02", "03", "27"], "What do four periods at 19 predict?"],
    ["which-dispatch", ["03", "27"], "Which payment starts the journey?"],
    ["one-batch", ["03"], "Can W tell when two replies coincide?"],
    ["repeat-pair", ["02", "03"], "Can 19 buy a comparison of two arrivals?"],
    ["joint-clicks", ["02", "03"], "Can two reversible detectors reveal an order?"],
]


def card(i, folder, prep, scope, frames):
    key, rows, title = CASES[i]
    return dict(
        id=key,
        title=title,
        rows=["OW-" + r for r in rows],
        source=SOURCE + folder + "README.md",
        preparation=prep,
        scope=scope,
        frames=frames,
    )


def pulses(root):
    folder = CLICK + "arms/"
    d = run_path(str(root / folder / "echo.py"))
    c = d["C"]
    samples = {}
    count = Counter()
    for pr, plan, _, raw, front, shopping in d["load"]():
        books = tuple(bytes.fromhex(b) for b in raw)
        word = d["word"](books[0])
        h, z = d["propagate"](pr, books)
        assert front == [[q[1] for q in z], [q[2] for q in h]]
        win, p, travel = d["later"](pr, books, h, z)
        charge = d["purchases"](pr, shopping)
        trips = tuple(sorted(q[-1] for q in travel))
        assert (win, p, trips) == d["FORECAST"][word] and charge == d["COST"][p]
        count[pr, word] += 1
        if pr or word in samples:
            continue
        readings = c["read"](pr, books)
        samples[word] = (plan, readings, win, p, trips, [v["price"] for v in shopping])
    assert sum(count.values()) == 282 and all(
        count[0, key] == count[1, key] for key in samples
    )
    plan, obs, *_ = samples["4224"]
    assert plan == [8, 8, 8, 8, 21, 21, 23, 23]
    frames = [
        frame(
            "Two arrivals",
            "Give 8 four extra units, 21 and 23 two each. Fund 19 and 40 separately.",
            "8",
            "One intake per payment from 19.",
            "Count 8’s actual issues. Does a pair of consecutive intakes pay for at least four? Try all four starting positions.",
            ("From 21", "1 in 4"),
            ("From 3", "1 in 4"),
        )
    ]
    for j, (phase, *_) in enumerate(obs[:5]):
        wins = (2, 1, 0, 1)[phase]
        frames.append(
            frame(
                f"Step {j}",
                "Start on the original release."
                if j == 0
                else "Give 21 and 10 one unit each as each reaches its own receipt threshold.",
                "8",
                f"Scan starts at intakes {25 + j * 64} through {40 + j * 64}.",
                "Each side still pays once every four intakes. Both side payments must fit beside the two from 19.",
                ("Position gap", phase),
                ("Wins in 16", 4 * wins),
                ("Win rate", f"{wins * 25}%"),
            )
        )
    frames.append(
        frame(
            "A second question",
            "Compare the two cases with one winning start in four. Apply one more forward operation to each.",
            "8",
            "Same four starting positions.",
            "The tied rates separate. A rotation of two ordinary payment patterns accounts for this cosine response.",
            ("From gap 1", "0 in 4"),
            ("From gap 3", "2 in 4"),
        )
    )
    a = card(
        0,
        folder,
        "Bounded Level 202, seed 1486. Two sponsors drive a six-worker ring. Count work without identifying either side payment.",
        "The single arrival rates stay fixed. Their relative timing changes. The equal weights come from scanning starts. A quantum phase remains open.",
        frames,
    )
    frames = [
        frame(
            "Freeze the rule",
            "Calibrate on four and six extra units. Test eight units across the designated preparations.",
            "19",
            "One turn is three issues. Stop after turn 236.",
            "Use the four periods of returning payments to predict the later comparisons. Each word recurs on several openings.",
            ("Words", len(samples)),
            ("New plans", sum(count[0, k] for k in samples)),
            ("Priorities", 2),
        )
    ]
    for key in ("4224", "2224"):
        _, _, wins, p, trips, prices = samples[key]
        frames.extend(
            [
                frame(
                    f"Periods {key}",
                    "After four forward operations, keep both sources running.",
                    "8, 19 and 40",
                    "Read each book from local mark 281.",
                    "8 counts two-intake successes. 19 times each report through 40 and back. 40 measures its return period.",
                    ("8 wins", f"{wins} in 4"),
                    ("19 turns", f"{trips[0]} and {trips[1]}"),
                    ("40 period", p),
                    ("Plans", count[0, key]),
                ),
                frame(
                    f"Buy after {key}",
                    "On separate copies buy 1,500 issues up to denial, then cover the shortfall.",
                    "40",
                    "Branch after receipts 141, 142 and 143.",
                    "One price difference measures the cost between two returns. The two increases together cover four turns.",
                    ("First", prices[0]),
                    ("Second", prices[1]),
                    ("Third", prices[2]),
                    ("Per cycle", (prices[2] - prices[0]) * p // 4),
                ),
            ]
        )
    frames.append(
        frame(
            "Energy test",
            "Compare cycle cost times period in the same units.",
            "40",
            "Use 40’s own repeating turn pattern.",
            "All predicted price differences held. The product would have to stay constant for cycle cost to measure energy proportional to frequency.",
            ("Period 4", 40),
            ("Period 2", 10),
        )
    )
    b = card(
        1,
        folder,
        "One early reading at 19 selects a forecast for work at 8, prices at 40 and returns at 19.",
        "The 282 settings pass. Raw cycle cost fails as an energy reading with a single frequency conversion. Round trips include waiting.",
        frames,
    )
    back = run_path(str(root / folder / "dispatch.py"))
    cases = back["check"]()
    frames = [
        frame(
            "Match reports",
            "Take the preparation with return periods 2, 4, 2, 2. Match directed issues and receipts by ordinal.",
            "19 and 40",
            "Find first coverage through 40 and back.",
            "A report can carry a receipt more than once. Trace which issues can reach the far end in time.",
            ("Plans", count[0, "2422"]),
            ("Priorities", 2),
        )
    ]
    for i, (duration, outbound, inbound, _, _) in enumerate(cases["2422"], 1):
        frames.append(
            frame(
                f"Trip {i}",
                "Follow the arriving payment backwards. Allow relays to retain a report.",
                "19 and 40",
                "Each end counts its own issues through the live door.",
                "Count eligible launch choices after the starting receipt and after the first report at 40.",
                ("19 turns", duration),
                ("Outbound", len(outbound)),
                ("Return", len(inbound)),
                ("Pairs", len(outbound) * len(inbound)),
            )
        )
    frames.extend(
        [
            frame(
                "First or last",
                "Select the last issue that could have reached each report.",
                "19 and 40",
                "X counts 19’s remaining turns. Y counts turns covered at 40.",
                "With first issues the two pairs agree. With last issues the first trip has the greater combined leg duration under every positive constant gain, even allowing unknown positions between issues.",
                ("First issues", "7,1 twice"),
                ("Last on trip 1", "7,1"),
                ("Last on trip 2", "6,2"),
            ),
            frame(
                "Unique starts",
                "Change the periods to 4, 2, 2, 2.",
                "19",
                "Measure between receipts at 19.",
                "Only the first launch can qualify on each leg. The two elapsed counts still differ.",
                ("First", cases["4222"][0][0]),
                ("Second", cases["4222"][1][0]),
                ("Plans", count[0, "4222"]),
            ),
        ]
    )
    return (
        a,
        b,
        card(
            2,
            folder,
            "On two round trips that both take eight turns, is the start of each leg uniquely determined?",
            "The answer depends on the dispatch rule. The ordering uses a fixed duration per working turn at each end and includes service at the relays.",
            frames,
        ),
    )


def batch(root):
    folder = MID + "after/"
    n = run_path(str(root / folder / "check.py"))
    a, b = (n["evidence"](panel) for panel in n["load"]().values())
    assert a == b
    frames = [
        frame(
            "Before inquiry",
            "Give two branches an early or late response. Clear the preparation.",
            "N and W",
            "Pool both books before the inquiry.",
            "Their books agree across all four settings. N issues one batch. No later command is needed.",
            ("Branches", 2),
            ("Batch", 6),
        )
    ]
    for code in ["00", "11", "01", "10"]:
        p, z, mark = a[code][6]
        frames.append(
            frame(
                "Setting " + code,
                "Use a single batch at N. Allow every reply to arrive.",
                "N and W",
                "Count N’s issues before each reply. Read W’s third receipt.",
                "The two replies coincide."
                if p == z
                else "The two replies fall in different groups.",
                ("From P", p),
                ("From Z", z),
                ("Mark at W", mark),
            )
        )
    frames.append(
        frame(
            "Regroup",
            "Mix 00 with 11 equally. Then mix 01 with 10 equally.",
            "W",
            "Compare the third receipt on each run.",
            "Each channel alone is early half the time. W sees a mark different from three exactly when the replies coincide.",
            ("First mix", "100%"),
            ("Second mix", "0%"),
            ("Transfers", 22),
        )
    )
    return card(
        3,
        folder,
        "N sends one batch after settlement. Two equally weighted mixtures give identical individual reply frequencies.",
        "The preparation supplies the pairing. Ordinary routing explains how the joint timing reaches W.",
        frames,
    )


def repeated(root):
    folder = CLICK + "coincidence/"
    c = run_path(str(root / folder / "read.py"))
    c["main"]()

    def load(name):
        return json.loads(
            decompress((root / folder / (name + ".json.gz")).read_bytes())
        )

    start = load("books")[0]
    alternate = load("cross")[0]
    assert start["words"][0] == alternate["words"][0]
    pred, passes = c["forecast"](start["bills"])
    frames = [
        frame(
            "At 8",
            "Let 21 and 3 each send one pulse early or late. Repeat the choices over three passes.",
            "8",
            "Observe neighbouring intakes marked by payments from 19.",
            "Across the aligned and opposite cases, each channel is early half the time. Can 19 tell whether the pulses coincide?",
            ("Early per side", "1 in 2"),
            ("Settings", 4),
        )
    ]
    for j, label in enumerate(start["order"]):
        stage = passes[0][j], passes[1][j], passes[2][j]
        frames.append(
            frame(
                f"Choice {j + 1}",
                "Buy identical lists on copies of 19’s book at three successive cuts per setting.",
                "19",
                "The cuts use 19’s own issue count.",
                "The middle saving minus the first predicts "
                + ("different intakes." if pred[j] else "one shared intake."),
                ("Saving A", stage[0]),
                ("Saving B", stage[1]),
                ("Restored A", stage[2]),
                ("Difference", pred[j]),
            )
        )
    frames.extend(
        [
            frame(
                "New orders",
                "Keep the three passes matched. Permute the four choices.",
                "8 and 19",
                "The senders use local receipt thresholds.",
                "All four predictions hold on each further run.",
                ("Further runs", len(load("held"))),
                ("Correct", 4 * len(load("held"))),
            ),
            frame(
                "Break the match",
                "Exchange two choices on the outside passes only.",
                "8 and 19",
                "Check the same cuts.",
                "Two alignments at 8 change while 19’s whole payment record and every price stay fixed.",
                ("Entries", len(bytes.fromhex(start["words"][0]))),
                ("Prices", len(start["bills"])),
                ("Changed", 2),
            ),
        ]
    )
    return card(
        4,
        folder,
        "Compare the work saved at 19 in two settings. Each pass repeats the earlier choices of two senders.",
        "The control breaks the correspondence between passes. A matching preparation is essential to infer the alignment at 8.",
        frames,
    )


def joint(root):
    folder = CLICK + "joint/"
    d = run_path(str(root / folder / "check.py"))
    d["predictions"]()
    results = d["fresh"]()
    frames = [
        frame(
            "Two clicks",
            "At 8 count a payment from 3 returned to 3 first. At 3 count payments from both 8 and 10 followed by a first issue to 8.",
            "8 and 3",
            "Match 8’s issue to 3’s receipt by ordinal.",
            "Attach each response to its starting mark at 8. The two detectors separately have the same stationary word probabilities.",
            ("Detectors", 2),
            ("New lists", sum(map(len, results.values()))),
        )
    ]
    for gap, index in [(4, 1), (80, 2)]:
        for side, name in enumerate(("8 to 3", "3 to 8")):
            a = results[2]
            n = sum(r[side][0] for r in a)
            m = sum(r[side][index] for r in a)
            chance = d["binomial"](gap - 2 * side, 11 * gap - 1, 2) / 2
            frames.append(
                frame(
                    f"{name} at {gap}",
                    "Use lists with a half chance of a grant at 23.",
                    "8 and 3",
                    "Count marks at 8 from each starting click.",
                    "Count a second click at the stated gap. Intermediate clicks are allowed.",
                    ("Starts", n),
                    ("Hits", m),
                    ("Predicted", f"{float(chance):.5f}"),
                )
            )
    frames.append(
        frame(
            "Joint test",
            "Compare the two orders under stationary independent fair grants.",
            "8 and 3",
            "Sample every 80 marks at 8.",
            "The exact counting proof excludes reversal with names fixed at every integer offset. At 80 the predicted difference is smaller than the paired sampling error.",
            ("Difference", "0.00165"),
            ("Std. error", "0.00490"),
        )
    )
    return card(
        5,
        folder,
        "Compare two different detectors on the same seven-worker releases. Test whether reversing the order preserves their joint readings.",
        "Each detector separately passes the reflection tests at stride 80. Their joint order fails. The independent grant law is supplied.",
        frames,
    )


def export(candidate):
    # The older standalone readers accept an alternate list folder as argv[1].
    with redirect_stdout(StringIO()), patch.object(sys, "argv", ["openwave_arms"]):
        return [
            *pulses(candidate),
            batch(candidate),
            repeated(candidate),
            joint(candidate),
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
