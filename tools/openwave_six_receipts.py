"""Replay a six-receipt phase forecast and two returns on the same route."""

import argparse
from itertools import pairwise
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader

REV = "4c31107d5775b25e736e6553ede38aa15a43a07a"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-six-receipts.json"
)


def issued(page, code):
    return [j for j, q in enumerate(page, 1) if q % 8 == code]


def payment(chart, books, u, v, n):
    door = chart[u][0].index(v)
    slot = 3 + chart[v][1].index(u)
    send = issued(books[u], door)[n - 1]
    receive = issued(books[v], slot)[n - 1]
    assert books[u][send - 1] // 8 == books[v][receive - 1] // 8
    return {
        "from": u,
        "to": v,
        "door": door,
        "ordinal": n,
        "sendEntry": send,
        "receiveEntry": receive,
        "sendCredit": sum(q % 8 >= 3 for q in books[u][:send]),
        "receiveCredit": sum(q % 8 >= 3 for q in books[v][:receive]),
    }


def options(flags):
    a, b = flags
    if a == b:
        return ("1010", "0101")
    return ("0011" if a else "1100",)


def six_receipts(g):
    results = g["summary"]()
    panel = {
        (level, rev): [results[(level, rev, False), i] for i in range(96)]
        for level, rev in g["T"]["PANELS"]
    }
    patch = panel[202, False]
    first, second = patch[54], patch[1]
    counts = {
        key: sum(row[-1] in options(row[1]) for row in rows)
        for key, rows in panel.items()
    }
    misses = sum(row[0].count("3") == 0 and row[3] == "0101" for row in patch)
    assert misses == 27
    active = results[(202, False, False), "34"]
    assert active[3] == patch[2][3] == "0101"
    assert active[0].count("3") == 2 and patch[2][0].count("3") == 0
    # Match two real payments in the forecast's past. Clock numbers start at release.
    chart, at = g["P"]["layout"](202, False)
    x, c, u, p, s = (at[j] for j in (2036, 2039, 2034, 2045, 1941))
    books = list(g["P"]["trials"](g["P"]["load"]()["202/0/0"]))[54]
    _, pos = g["six"](books[x])
    track = []
    for a, b in ((x, c), (c, u)):
        end = g["match"](chart, books, a, pos, b)
        arrivals = issued(books[b], 3 + chart[b][1].index(a))
        leg = payment(chart, books, a, b, arrivals.index(end + 1) + 1)
        assert leg["sendEntry"] > pos and leg["receiveEntry"] == end + 1
        track.append(leg)
        pos = end + 1
    assert pos < issued(books[u], 3 + chart[u][1].index(p))[8]
    assert first[-1] == options(first[1])[0] and second[-1] == options(second[1])[0]
    return dict(
        id="six-receipts",
        title="Can six receipts predict a distant rhythm?",
        rows=["OW-03", "OW-30"],
        source=SOURCE + "/SIX_RECEIPTS.md",
        preparation="Compare 96 passive openings on two bounded Level 202 patches and a complete Level 5 sphere. Let payments run without further commands. Count receipts from release.",
        scope="An archived comparison. The flags predict the slower phase or the faster rhythm on this interval. They give no absolute frequency, energy or wavelength.",
        payments=track,
        paymentsLabel="Opening 54. Follow two matched payments after 65176 reads its flags. They precede the ninth arrival from 65157 at 65180.",
        frames=[
            frame(
                "Read two flags",
                "On opening 54 take receipts 13 through 18. Check the pairs 14 and 15, then 17 and 18.",
                str(x),
                "Write one if no payment goes out between the two receipts. Otherwise write zero.",
                "Only the first pair stays together. Predict the four marks at the distant receiver before comparing books.",
                ("14 and 15", int(first[1][0])),
                ("17 and 18", int(first[1][1])),
                ("Forecast", options(first[1])[0]),
            ),
            frame(
                "Check the distant marks",
                f"Call arrivals from {p} and {s} P and S. Read P9, S9, P10 and S10.",
                str(u),
                f"Write one when {c} also pays in that intake. Otherwise write zero.",
                "Opening 54 agrees. On opening 1 only the second pair stays together and the receiver sees the opposite phase.",
                ("54 observed", first[-1]),
                ("1 forecast", options(second[1])[0]),
                ("1 observed", second[-1]),
            ),
            frame(
                "Try matching flags",
                "Compare openings 0 and 2. Both have two zero flags and no group of three receipts at the sender.",
                f"{x} and {u}",
                "Read the four marks from P5 to S6. Matching flags allow either alternating word.",
                "The same flags allow opposite fast phases. Both repeat after two marks.",
                ("Opening 0", patch[0][3]),
                ("Opening 2", patch[2][3]),
            ),
            frame(
                "Test the later window",
                "Use the same flags again on every passive opening. Score the slower phase exactly and accept either fast phase for matching flags.",
                "65180 and 2034",
                "Check P9 through S10 on each patch and on the complete sphere.",
                "The rule holds on both patches. Ten late tests miss on Level 5 as the signal changes.",
                ("Openings", len(patch)),
                ("Patch A", counts[202, False]),
                ("Patch B", counts[202, True]),
                ("Level 5", counts[5, False]),
            ),
            frame(
                "Can a burst count weigh the rhythm?",
                "Compare passive opening 2 with a separate test on opening 3 using two launch pulses.",
                f"{x} and {u}",
                "At the sender count bursts of three issues in the six-receipt window. At the receiver compare P5 through S6.",
                "The same fast rhythm comes with two full bursts or none. On each patch 27 passive openings give 0101 with none. The count gives no universal energy scale.",
                ("Shared marks", active[3]),
                ("Two pulses", active[0].count("3")),
                ("Passive", patch[2][0].count("3")),
                ("Such openings", misses),
            ),
        ],
    )


def return_path(g):
    rows = g["summary"]()
    key = 202, False, False, "3"
    first, second = rows[key]
    other = rows[202, False, True, "3"]
    chart, _ = g["LAB"]["P"]["layout"](202, False)
    names = dict(zip(g["NAMES"], g["HIGH"], strict=True))
    launch, _, raw = g["LAB"]["archive"](2)[key]
    books = {int(u): bytes.fromhex(w) for u, w in raw.items()}
    route = [names[q] for q in g["ROUTE"]]

    def trace(row):
        out = [
            payment(chart, books, a, b, n)
            for (a, b), n in zip(pairwise(route), row[0], strict=True)
        ]
        assert all(a["receiveEntry"] < b["sendEntry"] for a, b in pairwise(out))
        return out

    before, after = trace(first), trace(second)
    assert before[2]["sendCredit"] == 9
    assert all(
        (leg["from"], leg["to"], leg["door"], leg["receiveCredit"])
        == (a, b, door, credit)
        for leg, (a, b, door, _, _, credit) in zip(
            before[2:4], launch[0][2], strict=True
        )
    )

    def gap(turn, row):
        return 2 * (row[-1] - turn) + int(row[-2] == "S")

    d1, d2 = gap(3, first), gap(4, second)
    assert (d1, d2) == (3, 4)
    return dict(
        id="return-path",
        title="Can eight payments return in three gaps and then four?",
        rows=["OW-03", "OW-30"],
        source=SOURCE + "/RETURN_PATH.md",
        preparation="Opening 3 on a bounded Level 202 patch. At receipt 9, 65176 pays 65165, who pays 65166. Follow the same eight links twice. Only the first traversal includes the launch.",
        scope="The comparison assumes that priority reversals identify ties. Repeating positive gaps imply a longer second traversal. The books leave the location of the delay open.",
        payments=before,
        paymentsLabel="From P3 to S4. Match each payment to its receipt by link and ordinal. Steps three and four are the two launch payments. The chain need not carry a single unit.",
        frames=[
            frame(
                "Follow the first return",
                "Begin at the third payment from 65157. At each receiver take the payment to the next neighbour in its next block of issues.",
                "65180",
                "Mark arrivals from 65157 as P and from 65171 as S. Count gaps in their alternating sequence.",
                "The fifth payment from 65183 arrives beside S4. The first route spans three gaps.",
                ("Start", "P3"),
                ("Transfers", len(before)),
                ("Return", f"{first[-2]}{first[-1]}"),
                ("Gaps", d1),
            ),
            frame(
                "Follow the next return",
                "Start at P4 and trace the next payment on each of the same eight links. Neither launch payment appears again.",
                "65180",
                "Find the clock mark beside the sixth payment from 65183.",
                "This time it arrives beside P6. Both matched paths are visible across all 24 launches.",
                ("Start", "P4"),
                ("Transfers", len(after)),
                ("Return", f"{second[-2]}{second[-1]}"),
                ("Gaps", d2),
            ),
            frame(
                "Reverse the receiving order",
                "Call the return from 65183 C. Reverse the priority of payments arriving together.",
                "65180",
                "Compare the order of the last two payers at each return on the matched copies.",
                "The payers exchange places both times. If that means a tie, each return can be dated by its neighbouring mark.",
                ("First", first[2]),
                ("First reversed", other[0][2]),
                ("Second", second[2]),
                ("Second reversed", other[1][2]),
            ),
            frame(
                "Test the gap assumption",
                "If each kind of gap repeats, the second traversal takes one extra S-to-P interval. Try a clock whose first two gaps take two units each and the next four take one each.",
                "65180",
                "Add the first three gaps from P3 and the next four starting at P4. The intervals overlap.",
                "The order stays the same but the second route is now shorter. Durations need a clock calibration.",
                ("First gaps", d1),
                ("Second gaps", d2),
                ("Varying first", 2 + 2 + 1),
                ("Varying second", 4),
            ),
        ],
    )


def export(candidate):
    folder = candidate / PASSIVE
    return [
        six_receipts(reader(folder / "six_receipts.py")),
        return_path(reader(folder / "return_path.py")),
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
