"""Replay the paid pair on two clocks with the corresponding direct transfers."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "3c95763c681958392c71d3f18e73848d82200de5"
PATH = "openwave/anchor_test/full_opening/exits/rhythm/frequency"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PATH}/"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-two-rates.json"


def export(candidate):
    folder = candidate / PATH
    lab = reader(folder / "read.py")
    results = lab["check"]()
    reader(folder / "proof.py")["verify"]()
    reader(folder / "controls.py")["check"]()
    reader(folder / "domain/read.py")["check"]()
    flip, cold, panel = lab["archive"]()[0]
    slots, _, _ = lab["X"]["initial"](1744, flip, cold)
    chart = {v: (lab["D"][v], slots[v]) for v in (11, 18)}
    (_, _, pages, _), reports = next(
        (run, live) for key, run, live in panel if key == [[34, 37], 240, 240]
    )
    books = {v: bytes.fromhex(pages[str(v)]) for v in chart}
    # Local credits, link ordinals and entries all start anew at discharge.
    tickets = [payment(chart, books, 11, 18, n) for n in range(51, 61)]
    assert [a["sendCredit"] for a in tickets[:5]] == [155, 156, 160, 163, 165]
    for j, a in enumerate(tickets, 50):
        assert reports[j] == [a["receiveEntry"] - a["receiveCredit"], a["sendCredit"]]
    price, src, dst, _ = results[(34, 37), 240, 240]
    assert (
        price == 2
        and src[:2] == [(308, 51), (323, 54)]
        and dst[:2] == [(121, 51), (127, 54)]
    )
    steps = [
        frame(
            "Price the later job",
            "Settle opening 1744 on Level 0. Clear one grant at 34 for A, one at 37 for B, both or neither.",
            "13 and 16 · receipts from the final probe",
            "Measure the fewest extra grants needed before a single release at 26 gives both listeners at least three receipts each. Use fresh copies for bids.",
            "The pair saves two grants. Paying the same worker twice saves only one.",
            ("Blank", "Spend 2"),
            ("A or B", "Spend 1"),
            ("A and B", "Spend 0"),
        ),
        frame(
            "Stop funding and listen",
            "Load 240 grants at 1. When 0 receives its second payment, give it 240 too. Count from the first load. Let the payments run.",
            "11 · local postings",
            "Use + for a receipt and 0, 1 or 2 for the outgoing door. Mark the end of ++12+++ or +20+++1. Both patterns were chosen on earlier records.",
            "In the repeating stretch A and B each give one pulse per 30 postings. They arrive half a period apart. The blank stays quiet here.",
            ("A", "23 of 30"),
            ("B", "8 of 30"),
            ("A and B", "8 and 23"),
        ),
        frame(
            "Read five payments at 18",
            "Every direct payment from 11 carries 11’s latest receipt count. The pulse decision itself stays at 11.",
            "18 · credit reports from 11",
            "Compare payments 51–55. On the blank they carry 154, 156, 160, 162 and 165 above launch. With A the fourth rises by one. With B the first rises by one.",
            "The pair carries both changes. Open the payment ledger to see these five reports and the next five.",
            ("51 · B arrives", 155),
            ("52 and 53", "156 and 160"),
            ("54 · A arrives", 163),
            ("55", 165),
        ),
        frame(
            "Count on a second clock",
            "At 18 mark a jump of five in the reports from 11, or a jump of four followed by three. Count only 18’s own outgoing payments to date the marks.",
            "18 · issues since launch",
            "Source postings 308 and 323 correspond to direct payments 51 and 54. Observer 18 detects them after 121 and 127 issues.",
            "Both observers identify the same payments. From one saving to two the frequency doubles on both local clocks.",
            ("A or B", "Every 12 issues"),
            ("A and B", "Every 6 issues"),
            ("Matched runs", "42 of 42"),
        ),
        frame(
            "Try the wrong preparation",
            "Replace 34 with 20. Keep 37. The later probe still needs no extra bids. Even the eight marked payments at 11 stay the same.",
            "18 · intervals between signals",
            "The second signal now reaches 18 after 128 issues. The next arrives at 133. Equal work can come with unequal gaps.",
            "Only 52 of 140 comparable controls pass both rates and identify the same payments. Two interleaved pulse trains can mimic a doubled frequency.",
            ("34 and 37", "6 then 6"),
            ("20 and 37", "7 then 5"),
        ),
        frame(
            "Hide the steady interval",
            "Try all 38 one-grant starts and all ordered two-grant starts at this budget. Watch 18 from launch to clearance.",
            "18 · four successive pulses",
            "Look for four consecutive pulses six issues apart. Three can mislead. After 25 then 16, pulses at 24, 30 and 36 are followed by 48.",
            "Only the original pair in either order passes. Another 66 starts also save two grants. An independent rest frequency is still open.",
            ("Starts checked", "1,482"),
            ("Four-pulse matches", 2),
            ("False positives", 0),
        ),
    ]
    steps[1]["source"] = SOURCE + "PLAN.md"
    steps[-1]["source"] = SOURCE + "domain/README.md"
    return [
        dict(
            id="two-rates",
            rows=["OW-02", "OW-03", "OW-30"],
            title="Do two observers hear the frequency double?",
            source=SOURCE + "README.md",
            preparation="Measure the grants a preparation saves on a later job. Compare the pulses at 11 and 18 on the very same payments.",
            scope="Opening 1744. The two observers use different local counts. The detector calibration was chosen on earlier trials.",
            frames=steps,
            payments=tickets,
            paymentsLayout="ledger",
            paymentsLabel="Direct payments 51–60 from 11 to 18 after preparing 34 then 37. All entries, credits and payment numbers count from launch. Subtract the receiving credit from its entry to find 18’s issue count.",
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
