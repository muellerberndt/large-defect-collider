"""Replay two new payer names at C and the offer that changes on a later start."""

import argparse
from collections import Counter
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "7f842d2f1b05d0b1a5b25c93258d38af945928e0"
FOLDER = f"{PASSIVE}/price_current/choice_at_six/return_check"
ROOT = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-two-payers.json"
U, C, X, D = 65180, 65183, 65176, 65178
NAMES = {U: "U", X: "X", D: "D"}


def trace(chart, run):
    """Link five payments, including C's second and fifth new receipts."""
    cuts, _, words = run
    actors = [U, C, *(w for v in (U, C) for w in chart[v][0] if w not in (U, C))]
    pages = {w: bytes.fromhex(b) for w, b in zip(actors, words, strict=True)}
    start = cuts[0][0][1]
    credits = [i for i, k in enumerate(pages[C]) if i >= start and k >= 3]
    track = []
    for j in (credits[0], credits[0] + 1, credits[1], credits[1] + 1, credits[4]):
        op = pages[C][j]
        a, b = (C, chart[C][0][op]) if op < 3 else (chart[C][1][op - 3], C)
        t = payment(chart, pages, a, b, pages[C][: j + 1].count(op))
        assert t["sendEntry" if a == C else "receiveEntry"] == j + 1
        track.append(t)
    assert [t["from"] for t in track] == [U, C, X, C, D]
    return track


def export(candidate):
    lab = reader(candidate / FOLDER / "check.py")
    lab["main"]()
    test = lab["TEST"]
    load = test["read"]
    chart, _, roster = test["E"]["panel"](202, 0)
    runs = load(test["R"]["FILE"], test["DIGEST"])
    data = {(row[3], row[5]): row for row in runs if not row[1]}
    controls = {"U first": set(), "C first": set(), "No offers": set()}
    pairs = {}
    pages = test["C"]
    for key in test["MATCHED"]:
        row = data[key]
        x, _, reverse = row[-1]
        free = pages["after"](roster, pages["pages"](roster, row[6]), row[9])
        for label, run, words in (
            ("U first", x, None),
            ("C first", reverse, None),
            ("No offers", x, free),
        ):
            payers = lab["fresh"](chart, run, "X", words)
            pair = (payers[1], payers[4])
            controls[label].add(pair)
            if label == "U first":
                pairs[key] = " then ".join(NAMES[w] for w in pair)
    assert len(set(pairs.values())) == 5
    track = trace(chart, data[3, 1][-1][0])

    original = lab["OFFERS"]["read"]("first_job", "C")
    delayed = load(lab["HERE"] / "slow.json.gz", lab["SLOW_DIGEST"])
    moves = Counter()
    for rev, flip, i, _, (x, _) in delayed:
        early = original[202, rev, flip, i, ""][1][0]
        (before,) = [j for j, (_, entries) in enumerate(early, 1) if entries[0][1]]
        (after,) = [j for j, entries in enumerate(x[0], 1) if entries[1]]
        assert (before, after) == ((1, 3) if i in (1, 12) else (3, 1))
        moves[before, after] += 1
    assert moves == {(1, 3): 8, (3, 1): 12}
    changed = {row[2] for row in delayed}
    assert changed == lab["SLOW"]
    frames = [
        frame(
            "Count five receipts",
            "On opening 3, offer U then C one payment each at P6, S6, P7 and S7. P6 means U has just received P’s sixth payment.",
            "C · 65183",
            "Count from just before the first offer. C’s neighbours are U (65180), X (65176) and D (65178).",
            "C hears from X second and D fifth. Choose Matched payments to see both ends of each transfer.",
            ("Second payer", NAMES[track[2]["from"]]),
            ("Entry at C", track[2]["receiveEntry"]),
            ("Fifth payer", NAMES[track[4]["from"]]),
            ("Later entry at C", track[4]["receiveEntry"]),
        ),
        frame(
            "Remove one unit",
            "Leave station 65163 empty on another copy of opening 3. Keep the same offers.",
            "C · 65183",
            "Keep only the second and fifth new payers. Ignore earlier ticket numbers.",
            "The second payer agrees. The fifth changes from D to X.",
            ("Occupied 3", pairs[3, 1]),
            ("Blank 3", pairs[3, 0]),
        ),
        frame(
            "Separate five starts",
            "Compare four occupied openings with the blank. On untouched copies U records the same repeating work count on all five.",
            "C · 65183",
            "Read the two names in order. The blank gives X then X.",
            "The four occupied pairs differ from each other and from the blank. Both patches agree.",
            *((f"Occupied {i}", pairs[i, 1]) for i in (0, 3, 5, 6)),
        ),
        frame(
            "Reverse the offers",
            "On fresh copies offer C a payment before U each time. On another set make no offers.",
            "C · 65183",
            "At the same starting mark, count the distinct pairs of payers across the five starts.",
            "Only the original order distinguishes all five. We chose these two receipt numbers after seeing the records.",
            *((label, len(values)) for label, values in controls.items()),
        ),
        frame(
            "Move the start",
            "Check all 96 occupied openings. Compare starting at P’s fifth payment to U with starting at its sixth.",
            "All 166 stations",
            "Count issues and receipts between the two marks. Three of each restore a station’s balance and next door.",
            "In 91 openings all stations repeat their payment conditions. In five openings six stations change.",
            ("Repeat", 96 - len(changed)),
            ("Change", len(changed)),
        ),
        frame(
            "Watch the offer switch",
            "On the five changed openings offer U then C one payment each at four successive marks, alternating P and S.",
            "C · 65183",
            "Record which offer C accepts. Compare starts at P5 and P6 on separate copies.",
            "Each switch agrees with the prediction from the earlier books on both patches and with either receipt order.",
            ("1 and 12 · P5", "First only"),
            ("1 and 12 · P6", "Third only"),
            ("54, 71, 84 · P5", "Third only"),
            ("54, 71, 84 · P6", "First only"),
        ),
    ]
    return [
        dict(
            id="two-payers",
            rows=["OW-03"],
            title="Can C identify five preparations from two receipts?",
            source=ROOT + "/README.md",
            preparation="Two bounded Level 202 patches. U marks payments from P and S. C reads its own receipts. No new funding enters during the test.",
            scope="OW-03 asks about a persistent particle rhythm. C can distinguish earlier preparations at a later mark. A classical circuit can give the same reports. The receipts supply no physical period.",
            frames=frames,
            payments=track,
            paymentsLabel="Occupied 3, first patch. Follow five selected transfers. Payments 3 and 5 reach C at its second and fifth new receipts. Other contacts occur between these transfers.",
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
