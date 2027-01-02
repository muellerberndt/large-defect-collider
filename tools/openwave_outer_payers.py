"""Time a free sequence of jobs by comparing six exterior passages."""

import argparse
from itertools import pairwise
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "2bd3e15dde31e56ced1ff64c49864dc9b4754c5f"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}/OUTER_PAYERS.md"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-outer-payers.json"
)


def exterior(g, chart, at, books):
    path = g["route"](at)
    p, u, _ = path[0]
    trace = g["traces"](chart, at, books)
    # P5 and the route to P6 share the same incoming payment at the payer.
    start, *track = [payment(chart, books, a, b, 5 + j) for a, b, j in path]
    assert track[0]["to"] == start["from"] == p
    assert track[0]["receiveEntry"] < start["sendEntry"]
    assert all(
        a["to"] == b["from"] and a["receiveEntry"] < b["sendEntry"]
        for a, b in pairwise(track)
    )
    assert track[-1]["to"] == start["to"] == u
    assert (start["ordinal"], track[-1]["ordinal"]) == (5, 6)

    def intervals(offset):
        # Example calendar in units of 1/48 of a fitted P interval.
        dates = [
            48 * k + chart[u][1].index(p) + offset * int(k % 3 == 0)
            for k in range(5, 12)
        ]
        return tuple(dates[i + 2] - dates[i] for i in (0, 2, 4))

    signs = [a[0] for a in trace[5]]
    assert signs == [-1, 1, 1, 1, 1, 1]
    assert all(
        g["CLK"]["key"](trace[k], 2) == g["CLK"]["key"](trace[5], 2)
        for k in range(6, 11)
    )
    plain, changed = intervals(0), intervals(1)
    assert plain == (96,) * 3 and set(changed) == {95, 96, 97}
    return track, signs, plain, changed


def export(candidate):
    g = reader(candidate / PASSIVE / "outer_payers.py")
    rows = g["summary"]()
    key = (202, False, False)

    def jobs(plan):
        return rows[(*key, plan)][:6]

    _, chart, at, books = next(r for r in g["load"]() if r[0] == (*key, "3"))
    track, signs, plain, changed = exterior(g, chart, at, books)

    def spans(values):
        return ", ".join(map(str, values))

    early, late = jobs("3"), jobs("4")
    assert early == "242424" and late == "424242"
    totals = {
        sum(map(int, word[:6]))
        for (level, _, _, _), word in rows.items()
        if level == 202
    }
    assert totals == {18}
    assert jobs("34") == jobs("-")
    return [
        dict(
            id="outer-payers",
            title="Can three outside payers time a distant rhythm?",
            rows=["OW-03", "OW-30"],
            source=SOURCE,
            preparation="Opening 3 on two bounded Level 202 patches and a complete Level 5 sphere. On the patch choose receipt 9 or 12 at 65176. Let 65176 pay 65165, who pays 65166. Release without further commands.",
            scope="Equal intervals follow if each exterior delay repeats for the same local payments and previous two turns. No simultaneous arrivals are assumed. The test gives no absolute frequency, wavelength or rest energy.",
            payments=track,
            paymentsLabel="Early launch. The first payment reaches 65157 before it sends P5 to 65180. Follow the longer branch through 65158 and 64130 to P6.",
            frames=[
                frame(
                    "Count the work between arrivals",
                    "Use payments from 65157 as clock marks. Call the fifth arrival P5.",
                    "65180",
                    "From P5 to P11 count outgoing payments between each pair of consecutive marks. Each payment counts as one job.",
                    "The two launch choices give opposite phases. Without a launch the count stays at three throughout these six intervals.",
                    ("Receipt 9", early),
                    ("Receipt 12", late),
                    ("No launch", jobs("-")),
                    ("Both launches", jobs("34")),
                ),
                frame(
                    "Compare the totals",
                    "Add up six intervals on each patch. Then compare the pattern on the smaller sphere.",
                    "65180 and 2034",
                    "Use the same six intervals from the fifth payment of each local payer.",
                    "All patch instructions give the same total. The distribution reveals the phase. On Level 5 the alternation ends sooner.",
                    ("Patch jobs", next(iter(totals))),
                    ("Level 5 early", rows[5, False, False, "3"][:6]),
                    ("Level 5 late", rows[5, False, False, "4"][:6]),
                ),
                frame(
                    "Match two branches",
                    "In the early run 64130 pays 65157. The next group of payments from 65157 reaches both 65180 and 65158.",
                    "65157, 65158 and 64130",
                    "The short branch delivers P5. The longer one returns through 65157 and 64130 before delivering P6.",
                    "Subtract the short delay from the long one to obtain the gap at 65180. No clock at 65180 needs to time its own response.",
                    ("Long passages", signs.count(1)),
                    ("Short passages", signs.count(-1)),
                    ("Matched payments", len(track) + 1),
                ),
                frame(
                    "Advance both branches",
                    "Repeat the comparison at successive payment numbers. Match each local intake, its outgoing group and the previous two turns.",
                    "Three exterior payers",
                    "Assume matching local passages take the same time. The six delays then give the same difference on each step.",
                    "In this calibration the job count repeats every two intervals. Choose 48 units per interval and time the three repeats.",
                    ("P5 to P7", plain[0]),
                    ("P7 to P9", plain[1]),
                    ("P9 to P11", plain[2]),
                ),
                frame(
                    "Give the clock longer memory",
                    "Delay every third delivery from 65157 to 65180 by one unit. Keep the other comparison dates fixed.",
                    "65180",
                    "Read the same three spans. The order of payments is unchanged in both assignments.",
                    "The job pattern survives while the elapsed times now differ. The books alone leave this choice open.",
                    ("Repeating delays", spans(plain)),
                    ("Third delayed", spans(changed)),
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
