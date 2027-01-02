"""Follow H's two reports and compare a sign with its square on command records."""

import argparse
from fractions import Fraction
from gzip import decompress
from hashlib import sha256
from itertools import pairwise
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "00870c51b87e9aafa203f651e908bcb73ca348d4"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-upstream.json"


def track(chart, pages, route, ordinals):
    legs = [
        payment(chart, pages, a, b, n)
        for (a, b), n in zip(pairwise(route), ordinals, strict=True)
    ]
    for a, b in pairwise(legs):
        assert a["receiveEntry"] < b["sendEntry"]
        assert a["receiveCredit"] <= b["sendCredit"]
    return legs


def upstream(here):
    g = reader(here / "upstream.py")
    total = g["summary"]()
    # Use the first Level 202 placement and ordinary receiving priority.
    records = json.loads(decompress((here / "upstream.json.gz").read_bytes()))
    [data] = [d for key, d in records if key == [202, False, 4, False, "ff-"]]
    pages = {int(i): bytes.fromhex(w) for i, w in data.items()}
    left, h, chart = g["charts"](202)
    early = track(chart, pages, (left, 65277, 65252, 65163, 65166, h), (1, 1, 1, 1, 2))
    late = track(chart, pages, (left, 65173, 65178, 65183, 65176, h), (2, 2, 3, 2, 3))
    marks = {
        s: front
        for lev, rev, j, flip, s, front, *_ in g["P"]["load"]()
        if (lev, rev, j, flip) == (202, False, 4, False)
    }
    first, second = marks["ff-"][5], marks["ff-"][7]
    assert early[0]["sendCredit"] == first and early[-1]["receiveCredit"] == 6
    assert late[0]["sendCredit"] == second and late[-1]["receiveCredit"] == 7
    assert marks["ff-"][6] == second

    def span(s):
        return f"{marks[s][5]} → {marks[s][7]}"

    return dict(
        id="upstream",
        title="Which two reports does H subtract?",
        rows=["OW-03", "OW-27"],
        source=f"{SOURCE}/UPSTREAM.md",
        preparation="Follow 65266’s receipt count to H on a bounded Level 202 patch. Keep the middle launch fixed and the right quiet. Try two left launches and a quiet left. Repeat the checks on a second patch and a complete Level 5 sphere.",
        scope="The books establish which counts reached H. With variable local waiting they allow different elapsed times. An independent clock at H could distinguish the two timing fits.",
        paymentsLabel="The second route on table 4 with ordinary priority and two f launches. Five matched payments bring 65266’s count of three to H at receipt seven.",
        payments=late,
        frames=[
            frame(
                "Find the first mark",
                "Launch f at both left and middle. Match each payment to its receipt by the two neighbours and its number on that link.",
                "H · 65165",
                "At H’s sixth receipt, trace the latest delivered count back to the left reader, 65266.",
                "The shortest route carrying a positive count ends through 65166. The left reader had received one payment before sending.",
                ("Count at H6", first),
                ("Last payer", early[-1]["from"]),
                ("Payments", len(early)),
            ),
            frame(
                "Follow a different route",
                "Trace the highest left count known at H’s eighth receipt. The last payer on the winning route is now 65176.",
                "H · 65165",
                "Check the seventh receipt too. H keeps the highest count already delivered.",
                "The later count arrived one receipt earlier. H’s subtraction compares reports that came by different routes.",
                ("H7", marks["ff-"][6]),
                ("H8", second),
                ("Advance", second - first),
                ("Last payer", late[-1]["from"]),
            ),
            frame(
                "Vary the left launch",
                "Compare the same two readings with the left quiet and with the other left launch o.",
                "H · 65165",
                "Read the left count at H6 and H8. Zero means no positive count has arrived.",
                "The advance changes from two to three to four. The route calculation reproduces every delivered count across the full test.",
                ("Left f", span("ff-")),
                ("Left quiet", span("-f-")),
                ("Left o", span("of-")),
                ("Counts checked", total["stamps"]),
            ),
            frame(
                "Check arrival order",
                "Compare all preparations and receiving priorities on the three placements. Each run retains 166 local records.",
                "65165 and its Level 5 counterpart 1995",
                "Locate the receipt that first brought the count retained at receipt eight.",
                "Half the runs need the eighth receipt. The others already have the answer at seven.",
                ("At seven", total["late_slots"][7]),
                ("At eight", total["late_slots"][8]),
                ("Runs", total["histories"]),
            ),
            frame(
                "Change the flight times",
                "Fit a unit flight on every link. In a second fit double the flight in both directions on the two H links other than the one used at H6.",
                "65165 and 1995",
                "Hold issue dates fixed. Allow local waiting to vary. Check all orders and all matched payments again.",
                "Both fits retain the same records. H6 stays fixed and H8 moves one trial unit later. The count alone leaves the duration open.",
                ("Matched payments", f"{total['matched']:,}"),
                ("Changed intervals", total["changed_gaps"]),
                ("H6 shift", 0),
                ("H8 shift", "+1"),
            ),
        ],
    )


def command_transfer(here):
    g = reader(here / "command_transfer.py")
    panels = list(g["read"]())
    assert len(panels) == 6
    for panel in panels:
        g["link"](panel)
        g["test"](panel, "JG")
        g["test"](panel, "FG")

    # Check the illustrated JJ path from the two local records on opening 3.
    m = g["M"]
    key = "202/0/0"
    labels, starts = m["load"]("orders.json.gz", m["BASE"]["DIGEST"])[key]
    _, records, _ = starts["3"][1]["JJ"]
    clocks = m["load"]("marks.json.gz", g["STAMPS"])[key]["3"]["JJ"]
    chart, at = m["LAB"]["layout"](202, 0)
    u, c, b = labels[:3]
    pages = {v: bytes.fromhex(w) for v, w in zip(labels, records, strict=True)}
    book = m["decode"](chart, labels, records)["C"]
    path = tuple(m["forecast"](book, clocks, k) for k in (2, 3, 4))
    tail = m["BASE"]["analyze"](pages[u], chart[u][1], c, at[2045], at[1941], 4)
    assert path == ((0, 1), (1, 0), (0, 1)) and tail == (1, 0)
    legs = track(chart, pages, (b, c, b, c, u), (2, 2, 3, 4))
    assert pages[u][legs[-1]["receiveEntry"]] == chart[u][1].index(at[2045]) + 3

    singles = [w for op in ("J", "G") for w in panels[0][op]]
    doubles = [w for op in ("JJ", "JG", "GJ", "GG") for w in panels[0][op]]

    def value(point):
        x, y = point
        return (1 - 2 * x) * y

    def product(paths, k, power):
        return Fraction(
            sum((value(w[0]) * value(w[k])) ** power for w in paths), len(paths)
        )

    initial, once = (product(singles, k, 1) for k in (0, 1))
    assert (initial, once) == tuple(product(singles, k, 2) for k in (0, 1))
    expected = once**2 / initial
    sign = product(doubles, 2, 1)
    square = product(doubles, 2, 2)
    assert sign == expected and square > once

    # Repeat the two-command walk. The connected component has weight 3/4
    # and mean square 2/3. Its contrasts shrink by 1/4 per two commands.
    baseline = Fraction(3, 4) * Fraction(2, 3) ** 2
    forecast = baseline + (square - baseline) / 4
    f = reader(here / "command_four.py")
    assert f["PANEL"] == key and f["DATABOOK"][0] == labels
    raw = decompress(f["FILE"].read_bytes())
    assert sha256(raw).hexdigest() == f["DIGEST"]
    results = json.loads(raw)
    f["check"](results)
    paths = [
        f["measured"](chart, at, labels, row)
        for cases in results.values()
        for row in cases.values()
    ]
    hits = sum(w[0][1] * w[4][1] for w in paths)
    assert forecast == product(paths, 4, 2) == Fraction(hits, len(paths))

    def bits(pair):
        return "".join(map(str, pair))

    return dict(
        id="command-transfer",
        title="Does a sign decay at the same rate as its square?",
        rows=["OW-03", "OW-30"],
        source=f"{SOURCE}/COMMAND_TRANSFER.md",
        preparation="Use four openings and two laboratory instructions J and G. Weight the openings equally and choose each command independently with equal weight. These are separate trials from the passive releases.",
        scope="The laboratory supplies the permissions and weights. The first comparison used archived paths retrospectively. The four-command test used new records on one patch. A reversible random walk fits both readings. This decay gives no rest energy.",
        paymentsLabel="Opening 3 with J twice. Follow B’s second payment to C, the reply, B’s third payment and C’s payment to U in the fourth primary intake.",
        payments=legs,
        frames=[
            frame(
                "Check one return",
                "C reads a pair of bits from its payments with 65176 and the count delivered from 65166. Run J twice on opening 3.",
                "C · 65183 and U · 65180",
                "Read C at receipts 2, 3 and 4 from 65176. U independently checks whether C paid in its fourth primary and secondary intakes.",
                "C returns to its initial pair. U’s two answers complement C’s final bits, as predicted.",
                ("C at 2", bits(path[0])),
                ("C at 3", bits(path[1])),
                ("C at 4", bits(path[2])),
                ("U", bits(tail)),
            ),
            frame(
                "Read two signals",
                "Call the bits x and y. Set the sign to zero when y is zero. Otherwise take +1 for x zero and −1 for x one.",
                "C · 65183",
                "Read the sign and its square on the same receipts. Squaring keeps only y.",
                "Multiply each reading by its starting value. Average those products over the four openings and both one-command choices. Both signals give the same averages.",
                ("One-command paths", len(singles)),
                ("At start", initial),
                ("After one", once),
            ),
            frame(
                "Forecast a second step",
                "A single decay rate would halve both averages again. Check the separate JJ, JG, GJ and GG records.",
                "C · 65183",
                "Compare the product of the initial and final signs with the product of their squares.",
                "The sign follows the forecast. Its square rises. The two readings distinguish the models on exactly the same records.",
                ("Paths", len(doubles)),
                ("Forecast", expected),
                ("Sign", sign),
                ("Square", square),
            ),
            frame(
                "Keep the middle reading",
                "J swaps 01 and 10. G swaps 10 and 11. Each leaves the other two pairs unchanged.",
                "65183 and its Level 5 counterpart 2039",
                "Compose the measured one-command moves. Check the entire three-point record for each pair of instructions.",
                "This reversible walk fits all six panels. A diffusion fitted only at even steps would miss the intermediate reading of the square.",
                ("Panels", len(panels)),
                ("After one, diffusion", Fraction(5, 12)),
                ("After one, measured", once),
                ("After two, both", square),
            ),
            frame(
                "Test four commands",
                "Repeating the two-command walk predicts 11/32 for the square. Run all 16 sequences of four J or G commands on each opening on one Level 202 patch.",
                "C · 65183 and U · 65180",
                "Count paths where C’s second bit is one at both receipts 2 and 6. Check U’s sixth primary intake and extend a passive copy through its sixth secondary intake.",
                "The square matches the forecast. U confirms both final bits by reading their complements on every path.",
                ("Forecast", forecast),
                ("Both ends one", f"{hits}/{len(paths)}"),
                ("Square", product(paths, 4, 2)),
                ("Sign", product(paths, 4, 1)),
            )
            | {"source": f"{SOURCE}/COMMAND_FOUR.md"},
        ],
    )


def export(candidate):
    here = candidate / PASSIVE
    return [upstream(here), command_transfer(here)]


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
