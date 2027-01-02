"""Recount the two relay currents, a second clock and a local midpoint."""

import argparse
from pathlib import Path
import json

from openwave_flight import frame
from openwave_paired import FOLDER
from openwave_reflection import reader

REV = "9c4122526e17473baabda84fb1f8e42dd26bbd03"
ROOT = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair"
INDEPENDENT = "experiments/particle_identification/energy/rest_pair/outlet_calibration/reciprocal_bonds/extended_pickup/clock/free_return/recurrence/independent_clock"
PASSIVE = "experiments/collective_current/phase_transport/half_rate/independent_time"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-clock-prices.json"
)


def series(xs):
    return ", ".join(map(str, xs))


def bits(xs):
    return "".join(map(str, xs))


def release_transfer(candidate):
    g = reader(candidate / FOLDER / "release_transfer.py")
    g["check"]()

    def sample(name):
        p, s, log, books = next(
            r for r in g["records"](name, match=True) if not any(r[:2])
        )
        cuts = g["C"]["capture"](p, s, books)
        u, v = g["C"]["window"](cuts, 174, 24)
        ends = [i for i, op in enumerate(books[7]) if op == 2]
        returns = [ends[k] - ends[k - 1] - 3 for k in range(174, 198)]
        predicted = []
        for i in range(12, 24):
            q = -u[i - 8] if name == "six" else u[i - 9] + u[i - 8]
            assert q == 2 * v[i]
            predicted.append(1 - (q // 2) ** 2)
        assert predicted == returns[12:]
        costs = g["cost"](books[7])
        return u, v, returns, predicted, costs

    old = sample("six")
    new = sample("paired_probe")
    assert old[0] == new[0]
    return dict(
        id="release-transfer",
        title="Can 40’s return rate double at the same cost?",
        rows=["OW-02", "OW-03"],
        source=f"{ROOT}/{FOLDER}/RELEASE_TRANSFER.md",
        preparation="Bounded Level 202, seed 1486. Give 10 the direct grant and all six workers equal shares. Give 8 one more unit at receipt 114. Repeat with a unit at 23 on receipt 118.",
        scope="The sponsors keep paying after the workers stop buying. This comparison uses archived trials and measures spending on driven rhythms. A cost per period supplies no independent rest energy.",
        frames=[
            frame(
                "Compare four turns",
                "Use the same initial payments on both copies. Only the second copy gets the extra unit at 23.",
                "40",
                "Three issues make one turn. From turn 174 write one for a return before the next turn and zero otherwise.",
                "Each four-mark pattern repeats six times. The second needs only two turns to repeat.",
                ("8 only", bits(old[2][:4])),
                ("8 and 23", bits(new[2][:4])),
                ("Turns checked", len(new[2])),
            ),
            frame(
                "Read an earlier current",
                "Pool signed payments around the ring. At 8 count the change in the net total between consecutive sponsor receipts.",
                "8 and 23",
                "Read changes 177 to 181 at 8. With both purchases, halve each adjacent sum to predict changes 186 to 189 at 23.",
                "The two copies give the same early sequence at 8. With only the first purchase, use minus half the later value in each pair.",
                ("8 earlier", series(new[0][3:8])),
                ("23 with one", series(old[1][12:16])),
                ("23 with both", series(new[1][12:16])),
            ),
            frame(
                "Check the next twelve returns",
                "For the two purchases predict one return whenever the current at 23 vanishes.",
                "40",
                "Compare the turns from 186 through 197 with the prediction from 8.",
                "Each predicted return agrees. This test uses the preparation where 10 measures a gap of one.",
                ("Forecast", bits(new[3])),
                ("Observed", bits(new[2][12:])),
            ),
            frame(
                "Compare spending",
                "Keep the same four turns on both copies. Subtract receipts from issues.",
                "40",
                "Read the spending over four turns, then over a single repeat of each word.",
                "Both copies cost ten units over four turns. The faster rhythm costs half as much per repeat.",
                ("First four", old[4][0] + old[4][2]),
                ("Second four", new[4][0] + new[4][2]),
                ("First repeat", old[4][0] + old[4][2]),
                ("Second repeat", new[4][0]),
            ),
        ],
    )


def minimal_clock(candidate):
    path = candidate / INDEPENDENT
    g = reader(path / "minimal_clock.py")
    archive = g["load"](path.parent / "books.json.gz")
    mesh = g["load"](path.parents[1] / "books.json.gz")
    assert len(archive) == 8
    for key, data in archive.items():
        chart = {int(u): r for u, r in mesh[key]["chart"].items()}
        row = data["flight/both"]
        joint, motor = (
            g["motor_words"](block, int(key[2])) for block in (g["BOTH"], g["MOTOR"])
        )
        g["check"](chart, row, joint, motor)
        if key == "3/0/0":
            chosen = chart, row["books"], motor, joint
    chart, bare, motor, joint = chosen
    a, b, c = (g["CLOCK"]["counts"](book, chart) for book in (bare, motor, joint))
    n, k, r, i, x, y, z = (g[key] for key in ("N", "K", "B", "REMOTE", "X", "Y", "Z"))
    letters = {k: "K", r: "B", z: "Z"}

    def payers(book, u):
        return [chart[u][1][op - 3] for op in bytes.fromhex(book[str(u)]) if op >= 3]

    def credits(u, j):
        return sum(op >= 3 for op in bytes.fromhex(joint[str(u)])[:j])

    _, pairs = g["tickets"](joint, chart)
    path = [n, r, i, x, i, r, y, r, n]
    payments = []
    for u, v in zip(path, path[1:]):
        ordinal = 2 if (u, v) in ((n, r), (r, n)) else 1
        (_, send), (_, receive) = pairs[u, v][ordinal - 1]
        payments.append(
            {
                "from": u,
                "to": v,
                "sendEntry": send,
                "sendCredit": credits(u, send),
                "receiveEntry": receive,
                "receiveCredit": credits(v, receive),
                "door": chart[u][0].index(v),
                "ordinal": ordinal,
            }
        )
    assert payments[0]["sendCredit"] == 4 and payments[-1]["receiveCredit"] == 5
    assert all(
        p["receiveEntry"] < q["sendEntry"] for p, q in zip(payments, payments[1:])
    )
    distance = len(payments)
    return dict(
        id="minimal-clock",
        title="Can one extra grant time a flight without changing it?",
        rows=["OW-03"],
        source=f"{ROOT}/{INDEPENDENT}/MINIMAL_CLOCK.md",
        preparation="Bounded Level 202. Start a free flight at N (32674335). Compare a grant at I (32674315) alone and both together. No commands follow release.",
        scope="The payments fix contact order. The two timing assignments use one unit per flight and one to respond, with an optional wait. The extra exchanges change the flight and give no independent frequency.",
        paymentsLabel="Eight transfers from N’s fourth receipt to its fifth on the joint release. Entry and receipt counts start at release.",
        payments=payments,
        frames=[
            frame(
                "Compare three releases",
                "Read N’s incoming payments. K is 32674328, B is 32674330 and Z is 32674332.",
                "N",
                "List the payers in local receipt order, starting at release.",
                "The first nine entries at N match the original flight. The joint release adds one reply from B.",
                ("Flight alone", series(letters[v] for v in payers(bare, n))),
                ("I alone", series(letters[v] for v in payers(motor, n))),
                ("Together", series(letters[v] for v in payers(joint, n))),
            ),
            frame(
                "Check a neighbour’s book",
                "Compare the sum of the separate transfers with the joint run. Match each payment at both ends.",
                "K",
                "Identify the second payer at K on the original and joint flights.",
                "K sees a different payer. Nine payments disappear and eight enter on other links.",
                ("Original payer", payers(bare, k)[1]),
                ("Joint payer", payers(joint, k)[1]),
                ("Separate total", a.total() + b.total()),
                ("Joint total", c.total()),
            ),
            frame(
                "Follow two new exchanges",
                "Trace the matched payments from N through B and I. I receives a reply from X, then B receives one from Y.",
                "N, I and B",
                "Start at N’s fourth receipt and stop at the fifth. Count transfers on the chain.",
                "Neither separate run has either exchange. The joint run contains both.",
                ("Transfers", distance),
                ("I to X", c[i, x]),
                ("B to Y", c[r, y]),
            ),
            frame(
                "Insert a wait at X",
                "Allow either an immediate response after handling or four extra units of waiting at X.",
                "N",
                "Compare each interval from a K reply to the next B reply. Each advances N by one receipt.",
                "The second interval lasts four or five times the first under these two assignments. Both reproduce the signed order.",
                ("First span", 4),
                ("Prompt second", 2 * distance),
                ("With wait", 2 * distance + 4),
            ),
        ],
    )


def midpoint(candidate):
    g = reader(candidate / PASSIVE / "midpoint.py")
    panels = g["summary"]()
    patch = panels["202/0"]
    sphere = panels["5/0"]

    def length(word):
        return next(i for i, b in enumerate(word) if b != word[i % 4])

    assert all(patch[i] == panels["202/1"][i] for i in patch)
    return dict(
        id="midpoint",
        title="Does the second signal mark half the first clock’s interval?",
        rows=["OW-03", "OW-27"],
        source=f"{ROOT}/{PASSIVE}/MIDPOINT.md",
        preparation="Two bounded Level 202 patches and a complete Level 5 sphere. Release the prepared observers without further commands. Compare both receiving priorities on nine selected openings.",
        scope="Assume a fixed duration for each directed passage within one run, including handling. Reversing priority must identify simultaneous arrivals. This fixes relative timing on seven books. The tested rhythm eventually changes.",
        frames=[
            frame(
                "Read two local clocks",
                "At 65180 mark alternating intakes from 65157 and 65171. An intake groups consecutive receipts.",
                "65180",
                "Write one if 65183 also pays in that intake. Otherwise write zero.",
                "Two openings start with the same four-mark rhythm at opposite phases. The marks alone leave the interval lengths open.",
                ("Opening 1", patch[1][:8]),
                ("Opening 54", patch[54][:8]),
            ),
            frame(
                "Match the return paths",
                "On opening 1, follow payments starting at intake 9. Compare arrivals that trade places when priority reverses.",
                "65180 and six neighbours",
                "Match repeated routes by sender, receiver and payment number. Include later comparisons through the 22nd primary signal.",
                "Four route comparisons cancel the unknown passage times. The two gaps are equal. The same argument works even on two releases with a different rhythm.",
                ("Books", len(g["HIGH"])),
                ("Switching cases", len(g["SWITCHES"])),
                ("Other midpoints", len(g["TRANSIENTS"])),
                ("Second mark", "1/2"),
            ),
            frame(
                "Check how long the rhythm lasts",
                "On each mounting count individual marks until the four-mark prediction first fails.",
                "65180 and 2034",
                "Compare opening 1 and opening 54 at each receiver. Count from release using each receiver’s own intakes.",
                "The four-mark repetition ends earlier on the small sphere. Later the same detector repeats every two marks.",
                ("Patch 1", length(patch[1])),
                ("Patch 54", length(patch[54])),
                ("Sphere 1", length(sphere[1])),
                ("Sphere 54", length(sphere[54])),
            ),
            frame(
                "Move the second signal",
                "Use opening 0. Give the first clock a period of eight units. Shift every second intake one unit earlier.",
                "65180",
                "Check both assignments against the signed payments on all seven books.",
                "Both timings fit this control. On opening 1 the shift would change a repeated passage’s duration.",
                ("Control marks", patch[0][:8]),
                ("Equal gaps", "4, 4"),
                ("Shifted gaps", "3, 5"),
            ),
        ],
    )


def prices(candidate):
    g = reader(candidate / PASSIVE / "clock_bills.py")
    center, even, orbit, bills, stats = g["summary"]()

    def entry(i, t):
        return bills[202, False, False, i][t]

    def other(i, t):
        return series(entry(i, t)[2::2])

    def next_bids(i):
        return series(entry(i, t)[0] for t in range(3, 8))

    held = sum(5 for i in range(96) if i not in g["WORD"])
    return dict(
        id="price-rotation",
        title="Can three buyers predict a fourth observer’s rhythm?",
        rows=["OW-03", "OW-30"],
        source=f"{ROOT}/{PASSIVE}/CLOCK_BILLS.md",
        preparation="Release seven neighbours on bounded Level 202. On copies, each orders twelve jobs in turn. Supply one grant after each refusal. On the untouched run 65180 hears alternately from P and S.",
        scope="Two components of the price can be harmonics of one phase. Timing needs fixed directed delays and true coincidences. The work total does not identify a rest energy. The forecast eventually fails.",
        frames=[
            frame(
                "Take a first quote",
                "Stop copies after the intake containing S’s third payment to 65180. Compare openings 1 and 2.",
                "65176, 65166 and 65178",
                "Report the grants needed for twelve jobs at each station.",
                "The first prices agree everywhere. They cannot tell these two preparations apart.",
                ("Opening 1", other(1, 1)),
                ("Opening 2", other(2, 1)),
                ("Full bill", sum(entry(1, 1))),
            ),
            frame(
                "Ask the same three buyers again",
                "On fresh copies stop after the next mark, P’s fourth payment. Keep the order and the job fixed.",
                "65176, 65166 and 65178",
                "Compare the next three prices with the earlier quotes.",
                "Two quotes each pick out one sequence among fourteen. The first buyer here needs a different number of grants.",
                ("Opening 1", other(1, 2)),
                ("Opening 2", other(2, 2)),
                ("Full bill", sum(entry(1, 2))),
            ),
            frame(
                "Open the fourth observer’s book",
                "Use only the three other buyers to predict the next five prices at 65180, then compare its actual issues.",
                "65180",
                "From S’s fourth payment to its sixth, a bill of ten predicts two issues. Eleven predicts one.",
                "All forecasts on 89 further openings passed. Those openings all gave the shorter rhythm.",
                ("Opening 1", next_bids(1)),
                ("Opening 2", next_bids(2)),
                ("Held bills", held),
            ),
            frame(
                "Separate two rhythms",
                "Compare 1 with opposite opening 54. Take half the difference and half the sum of the centred prices.",
                "Seven buyers",
                "The difference turns in four marks. The sum changes sign every mark.",
                "Their squared amplitudes have the frequency ratio on these openings. But the seven buyers pay the same total in both phases.",
                ("Four marks", g["norm"](orbit[0]) // 4),
                ("Two marks", g["norm"](even) // 4),
                ("Full bill", sum(entry(54, 1))),
            ),
            frame(
                "Check where the fit ends",
                "Predict all seven prices outside the first window. Require agreement at every buyer.",
                "65180 and 2034",
                "Test other clock marks on both patches, then repeat on the complete Level 5 sphere.",
                "The first price pattern ends. At deliberately later times every seven-price list misses.",
                ("Patch", f"{stats['202 test', 'match']} / {stats['202 test', 'all']}"),
                ("Sphere", f"{stats['5 test', 'match']} / {stats['5 test', 'all']}"),
                ("Late", f"0 / {stats['202 late', 'all'] + stats['5 late', 'all']}"),
            ),
        ],
    )


def export(candidate):
    return [
        prices(candidate),
        midpoint(candidate),
        release_transfer(candidate),
        minimal_clock(candidate),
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
