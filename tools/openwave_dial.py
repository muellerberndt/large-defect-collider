"""Produce the four local comparisons from validated Level 202 books."""

import argparse
from collections import Counter
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-dial.json"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/f10089185f74f35a05c98a560b96f34e3a4cb012/model/candidate_laws/level_indexed_repair/"
CLICK = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/"
BIDS = "experiments/particle_identification/joint/field_probe_x/reversible_command/continuation/lattice/same_clock/peer/choice/trine/quarter/four/stream/local/late/overlap/bids/"
MID = "experiments/particle_identification/joint/field_probe_x/reversible_command/continuation/lattice/same_clock/half_step/blind/"
CASES = [
    ["middle-inquiry", ["03"], "Can ten observers lose a path distinction?"],
    ["phase-scan", ["03", "30"], "Can 8 read a phase and forecast two harmonics?"],
    ["return-click", ["03", "30"], "Which replies pass the longer positivity test?"],
    ["pulse-price", ["02", "03"], "Do equal work savings imply equal frequencies?"],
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


def middle(root):
    reader = run_path(str(root / MID / "read.py"))
    diffs = reader["check"]()
    names = {reader[k]: k for k in ("N", "W", "P", "Z")}

    def who(key):
        return ", ".join(sorted(names[u] for u in diffs[key])) or "Nobody"

    def comparison(key, label, op, clock, text):
        return frame(
            label,
            op,
            "N, P, Z and seven peers",
            clock,
            text,
            ("Distinct books", len(diffs[key])),
            ("Who can tell", who(key)),
            ("Final at N", "(2, 2)"),
        )

    return card(
        0,
        MID,
        "On two bounded Level 202 placements run PZ then PN or ZP then ZN from (1,1). Each command normally takes 14 receipts at N. Compare ten books across paths.",
        "24 runs with 4,368 payments. The controller knows the path. Changing the order and purchasing an inquiry are real interventions. Whether the same quantum evolution survives them is open.",
        [
            comparison(
                "original",
                "Take the ordinary reading",
                "Give N the usual six probes after each donor choice.",
                "Through receipt 7",
                "The two answers are (1,0) and (1,2). The final answer is the same.",
            ),
            comparison(
                "1",
                "Move the probes",
                "Leave one N grant between the last donor and the next command. Keep grant counts per worker and command.",
                "14 then 28 receipts",
                "Even pooling all ten complete books and the local grant positions reveals no difference.",
            ),
            comparison(
                "2",
                "Move just one unit",
                "Leave two N grants after the last donor instead of one.",
                "Z’s 13th receipt",
                "Z pays a buyer just before or just after this receipt. Z alone can tell.",
            ),
            comparison(
                "3",
                "Leave three grants",
                "Delay one more unit until after the last donor.",
                "At the same endpoint",
                "The two observers can compare the change in order.",
            ),
            comparison(
                "4",
                "Leave four grants",
                "Give N one more of the same units after that donor.",
                "N’s 12th receipt",
                "The identity of the sender now distinguishes the paths at N.",
            ),
            comparison(
                "probe",
                "Ask in the middle",
                "Return to the hidden pair and insert six new grants at N after the first 28 grants.",
                "Read at 17 and 34",
                "N recovers (1,0) or (1,2). The extra inquiry costs three receipts. Both terminal inquiries still agree.",
            ),
        ],
    )


def scans(root):
    tour, counts, estimates, delays, shared = run_path(
        str(root / CLICK / "scan/check.py")
    )["verify"]()
    a, b = estimates
    return card(
        1,
        CLICK + "scan/",
        "On the seven-worker 1486 release, 8 clicks when it receives from 3 and pays 3 first. Alternate grant and skip at 23. Score the even intake in each pair.",
        "A driven phase measurement. The two rates are harmonics of the same reading. The shift predicts their decay under fair grants. Independent physical energy is open.",
        [
            frame(
                "Read one phase",
                "Find the one pair that clicks in each scan. Move back 19 dial positions for every pair before it.",
                "Observer 8",
                "80 intakes per scan",
                "All scans return a single answer. Each scan restores the phase and leaves a record.",
                ("Pairs", 40),
                ("Scans", f"{sum(counts.values()):,}"),
                ("First reading", tour[0]),
            ),
            frame(
                "Advance and undo",
                "Leave 23 unfunded for 29 intakes. Scan twice. Then leave it unfunded for 11.",
                "Observer 8",
                "Count receipts from 19",
                "Every starting position gives the same relative shifts. Each individual histogram remains uniform.",
                ("Start", tour[0]),
                ("Advance", tour[1]),
                ("Repeat", tour[2]),
                ("Reverse", tour[3]),
            ),
            frame(
                "Send one unit",
                "With 87 warm-up marks, put one grant into the first opportunity after the initial scan.",
                "23 to 10 to 3 to 8",
                "8’s intake 169",
                "The first changed entries trace three matching payments. The last receipt triggers a click.",
                ("23 entry", 117),
                ("10 entry", 117),
                ("3 entry", 193),
                ("8 entry", 465),
            ),
            frame(
                "Check the response",
                "Compare a grant at the beginning or end of an 80-intake gap to a blank across 40 starts.",
                "Observers 8 and 3",
                "Earliest changed click",
                "These delays include handling. Observer 3 can check the same clicks from its own book.",
                ("Early delay", f"1–{max(delays['early'])}"),
                ("Late delay", f"1–{max(delays['late'])}"),
                ("Matched payments", f"{shared[0]:,}"),
                ("Clicks", f"{shared[1]:,}"),
            ),
            frame(
                "Forecast the decay",
                "Use a fresh fair chance of a grant on each of 80 intakes between scans. Measure cosines of phase changes over 1,280 gaps.",
                "Observer 8",
                "160 intakes per interval",
                "The measured shift predicts two distinct correlations. Errors use variation across the 40 lists.",
                ("First forecast", f"{a[2]:.5f}"),
                ("First measured", f"{a[0]:.5f}"),
                ("Second forecast", f"{b[2]:.5f}"),
                ("Second measured", f"{b[0]:.5f}"),
            ),
            frame(
                "Test the conversion",
                "Use the first logarithmic decay rate to predict the second phase advance.",
                "Observer 8",
                "Same measured shift",
                "A single conversion misses the second harmonic. The exact argument also covers extra full turns.",
                ("Phase ratio", 2),
                ("Log rate ratio", f"{b[3] / a[3]:.5f}"),
            ),
        ],
    )


def clicks(root):
    results = run_path(str(root / CLICK / "held.py"))["verify"]()
    strides = run_path(str(root / CLICK / "stride.py"))["strides"]
    h, q = results[2], results[4]
    return card(
        2,
        CLICK,
        "Observer 8 uses its own signed book. A click means a receipt from 3 and a first issue back to 3. Count one intake per payment from 19.",
        "A positive binary transfer on the stationary half-chance preparation. The laboratory supplies grants. A discrete walk explains the results. No physical time unit is assumed.",
        [
            frame(
                "Withhold the lists",
                "Choose 128 fresh lists per grant chance at 23. Keep the lists from 8.",
                "Observer 8",
                "Intakes 66 to 4,400",
                "Each predicted click and miss matched the signed book. The list gives a deterministic forecast.",
                ("Lists", 256),
                ("Predicted bits", "1,109,760"),
            ),
            frame(
                "Half chance",
                "Given a click, count later clicks at three gaps using the same starts.",
                "Observer 8",
                "Starts through intake 4,080",
                "The return fraction at 80 exceeds the one at 160. The dip at 40 rules out using that interval for positive transfer.",
                ("Starts", f"{h[80][1]:,}"),
                ("40", h[40][0]),
                ("80", h[80][0]),
                ("160", h[160][0]),
            ),
            frame(
                "Quarter chance",
                "Reduce the chance per grant and repeat on fresh lists.",
                "Observer 8",
                "Same gaps",
                "Now the order of the two longer counts reverses. Zero observed hits still allows rare returns.",
                ("Starts", f"{q[80][1]:,}"),
                ("40", q[40][0]),
                ("80", q[80][0]),
                ("160", q[160][0]),
            ),
            frame(
                "Test the spacing",
                "Compute exact centred correlations with a uniform starting phase for independent grants.",
                "Observer 8",
                "Test gaps 1 to 80",
                "At half chance the 80-intake schedule gives a positive transfer for every binary word. At quarter chance every tested schedule fails.",
                ("Half excluded", len(strides(2))),
                ("Quarter excluded", len(strides(4))),
            ),
            frame(
                "Check the other end",
                "In the earlier original opening, 3 checks whether its last intake came only from 10 and funded a payment to 8.",
                "Observer 3",
                "Each new receipt from 8",
                "Both observers mark the same clicks. Another opening gives a disagreement on the sixth intake.",
                ("Shared payments", "560,870"),
                ("Agreed clicks", "11,426"),
            ),
        ],
    )


def prices(root):
    reader = run_path(str(root / BIDS / "read.py"))
    reader["main"]()
    data = json.loads((root / BIDS / "bills.json").read_text())
    counts = Counter(sum(p["bids"]) for p in data[0])
    assert counts == {0: 1, 1: 19, 2: 2, 3: 2}
    return card(
        3,
        BIDS,
        "On bounded Level 202, 1479 B, give 0 one deposit of 48,000. Observers 3 and 5 each recognize a pulse from recent intake sizes. Match their original issues to receipts at 0.",
        "The work test uses copies stopped at a local reading. The next three jobs can have different destinations. A saving alone cannot give both received rates with the same conversion. A physical energy remains open.",
        [
            frame(
                "Locate two pulses",
                "Mark each match to the two patterns chosen on these releases.",
                "Observers 3 and 5",
                "Own receipt counts",
                "Each pulse ends with two receipts and two outgoing jobs. The second goes to 0.",
                ("Pulses at 3", 14),
                ("Pulses at 5", 5),
                ("3 period", "2,583"),
                ("5 period", "6,432"),
            ),
            frame(
                "Compare at 0",
                "Take the first and last pulses from 5 and the second and thirteenth from 3.",
                "Observer 0",
                "Ordinary priority",
                "Eleven full cycles from 3 fit strictly inside four from 5. Reversal changes the inner start to 3,749.",
                ("5 start", "3,740"),
                ("3 start", "3,748"),
                ("3 end", "28,568"),
                ("5 end", "29,348"),
            ),
            frame(
                "Buy three jobs",
                "Stop a copy just after intake. Supply a unit only if a payment cannot proceed.",
                "Observers 3 and 5",
                "Each of the 19 pulses",
                "Every pulse saves two grants relative to a blank. The original run continues without these purchases.",
                ("Pulses needing one", counts[1]),
                ("Blank cost", 3),
                ("Saved per pulse", 2),
            ),
            frame(
                "Move the purchase",
                "Compare the next intake and a full intake at 3.",
                "Observers 3 and 5",
                "One intake later or intake 445 at 3",
                "The meter can return other prices. Equal measured savings at the pulses cannot explain the unequal received rates by themselves.",
                ("One later", 2),
                ("Full intake", 0),
            ),
        ],
    )


def export(candidate):
    with redirect_stdout(StringIO()):
        return [
            middle(candidate),
            scans(candidate),
            clicks(candidate),
            prices(candidate),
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
