"""Replay a phase forecast with the last two issues in the signed past."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_paired import FOLDER
from openwave_reflection import reader

REV = "f13e8744faf3f397cb49ff0d90bb015b97b98056"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/LAST_ISSUE.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-lastissue.json"


def export(candidate):
    test = reader(candidate / FOLDER / "last_issue.py")
    fresh = test["records"]()
    test["check"](fresh)
    trials = {r[4]: r for r in test["G"]["records"]() if r[:4] == [False, 0, 0, 0]}
    a, b = trials[114], trials[115]
    (u, v), early, _ = test["read"](a)
    pair, late, _ = test["read"](b)
    gap = test["S"]["sample"](bytes.fromhex(a[6][5]), 10, 54, check_rates=True)
    panel = [r for r in fresh if r[4] in (114, 115)]
    bad = [r for r in fresh if r[4] == 116 and r[2] == r[3] == 1]
    assert pair == (u, v) and early == u and late == v and a[8] == b[8]
    return [
        dict(
            id="last-issue",
            title="Can 19 recover the phase when the report stays flat?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Take direct hold in the six-unit test. At relay 8 compare thresholds 114 and 115. Match signed payments in all eight books.",
            scope="The comparison uses shared local orders. It does not give an elapsed flight time. The pooled reading also fails on some later probes.",
            frames=[
                frame(
                    "Predict one more issue",
                    "Compare paying 23 and paying 3. Count receipts between the two payments.",
                    "10",
                    "At receipt 54, take the last four complete gaps. Subtract the common gap from three and halve the result.",
                    "The second return at 19 should have a later payment from 40 in its past. This prediction uses the phase alone.",
                    ("Gap", gap),
                    ("Increase", (3 - gap) // 2),
                ),
                frame(
                    "Check the two reports",
                    "Keep 40 registered with 19. Change only when 8 buys one more unit.",
                    "19",
                    "Read the counts of receipts at 40 carried on returns 41 and 42.",
                    "The increase disappears at threshold 115. All of 19’s own payments and both measured purchase limits agree.",
                    ("114 first", a[7][0][40]),
                    ("114 next", a[7][0][41]),
                    ("115 first", b[7][0][40]),
                    ("115 next", b[7][0][41]),
                ),
                frame(
                    "Trace both returns",
                    "Follow matched payments backwards in the shared books. A working issue is the third payment of a turn at 40.",
                    "19 and 40",
                    "Find the last working issue from 40 that can reach each return. Count issues from one.",
                    "Both histories gain one working issue. The earlier phase prediction survives.",
                    ("114 first", u),
                    ("114 next", v),
                    ("115 first", pair[0]),
                    ("115 next", pair[1]),
                ),
                frame(
                    "Locate the missing receipt",
                    "At 40 every turn’s issue precedes the receipt on that turn. Check the local position of receipt 41.",
                    "40",
                    "Compare the turn of that receipt with the two working issues.",
                    "Only the earlier probe puts receipt 41 between the issues. The issue prediction passed all fresh central tests. At threshold 116 the eight switches via 3 failed.",
                    ("114 turn", early),
                    ("115 turn", late),
                    ("Fresh tests", len(panel)),
                    ("Misses at 116", len(bad)),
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
