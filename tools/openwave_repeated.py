"""Replay late reports, circulation, linked probes and one chart for eight observers."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_paired import FOLDER
from openwave_reflection import reader

REV = "d4bdb2f6a389a687fd4ed148391bbcf7e000736f"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-repeated.json"


def series(xs):
    return ", ".join(map(str, xs))


def marks(g, rows):
    panel = g["check"](rows)
    hold = panel[False, 0, 0, 0, 115]
    switch = panel[False, 0, 0, 1, 115]
    other = panel[False, 0, 1, 1, 115]
    quiet = panel[False, 0, 0, 0, 0]
    x, y = g["share"](hold["issues"]), g["share"](hold["turns"])
    return dict(
        id="later-marks",
        title="Can 19 recover a rhythm that has already changed?",
        rows=["OW-03", "OW-27"],
        source=SOURCE + "/LATER_MARKS.md",
        preparation="Bounded Level 202, seed 1486. Pay 10 directly. Share six units equally or switch the split. Give 8 one more at receipt 115. Observer 19 monitors 40.",
        scope="These are driven rhythms. A turn counts three issues. The wait bound assumes equal turn durations locally and the same ordering of route flight times on both copies.",
        frames=[
            frame(
                "Check the old and new gaps",
                "At 10 count receipts between paying 23 and paying 3.",
                "10",
                "Compare the last four gaps at receipts 54 and 78.",
                "Both rhythms now show the same gap. Can a distant observer still tell them apart?",
                ("Hold at 54", hold["early"]),
                ("Switch at 54", switch["early"]),
                ("Hold at 78", hold["late"]),
                ("Switch at 78", switch["late"]),
            ),
            frame(
                "Read the three reports",
                "Keep the extra purchase. Start 33 receipts after the first one-turn return gap.",
                "19",
                "Read 40’s reported count on three consecutive returns.",
                "Two rises of one identify the earlier gap of one. A rise of two followed by zero identifies three.",
                ("Returns", series(hold["returns"])),
                ("Hold", series(hold["reports"])),
                ("Switch", series(switch["reports"])),
                ("Paid tests", sum(bool(k[-1]) for k in panel)),
            ),
            frame(
                "Omit the extra unit",
                "Repeat the first preparation without the payment at 8.",
                "19 and 10",
                "Read the same three reports and compare with 10’s first gap.",
                "Two then zero now occurs even for gap one. The observers need to know which test ran.",
                ("Reports", series(quiet["reports"])),
                ("Earlier gap", quiet["early"]),
                ("Omissions", sum(not k[-1] for k in panel)),
            ),
            frame(
                "Compare the two paths",
                "Restore the payment. Compare direct hold with a switch via 3. Route A passes 38 and 21. Route B passes 10 and 3.",
                "40 and 19",
                "Measure the first interval as a fraction of the full span at each end of the matched chains.",
                "Under the timing assumptions, one outer chain needs at least a quarter of 19’s span in extra waiting. Counting receipts at 40 removes this bound.",
                ("Direct", hold["arms"]),
                ("Via 3", other["arms"]),
                ("40’s fraction", x),
                ("19’s fraction", y),
            ),
        ],
    )


def currents(g, rows):
    _, ratios = g["check"](rows)

    def sample(n):
        row = next(r for r in rows if r[:5] == [False, 0, 0, 0, n])
        return g["capture"](False, 0, tuple(map(bytes.fromhex, row[6])))

    paid = sample(115)
    key = g["moments"](g["window"](paid, 49, 4))[:2]
    late = g["moments"](g["window"](paid, 85, 20))
    absent = g["moments"](g["window"](sample(0), 85, 20))
    return dict(
        id="two-currents",
        title="Can four early changes predict two later currents?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + "/CONTINUING.md",
        preparation="Bounded Level 202, seed 1486. Use direct hold and pool all eight books. Each relay counts sponsor receipts. Count signed payments around the ring in each receipt’s past.",
        scope="The clocks count payments. The repeated correlations fail a necessary test for extracting an energy spectrum from a positive transfer at this spacing.",
        frames=[
            frame(
                "Take four differences",
                "Count forward issues around the ring as positive and backward issues as negative. Count each only once.",
                "8 and 23",
                "Compare successive totals from sponsor receipts 49 through 53. Average the squared changes separately.",
                "The pair selects a prediction for the later mean product if 8 buys one more unit.",
                ("Square at 8", key[0]),
                ("Square at 23", key[1]),
                ("Forecast", g["POST"][key][2]),
            ),
            frame(
                "Test twenty later changes",
                "Give 8 the unit at local receipt 115. Then compare a matched copy with no extra purchase.",
                "8 and 23",
                "Pair changes by sponsor count, from 85 through 104.",
                "The mean product changes sign. The two individual mean squares stay fixed on this preparation.",
                ("Square at 8", late[0]),
                ("Square at 23", late[1]),
                ("Paid product", late[2]),
                ("Omitted", absent[2]),
            ),
            frame(
                "Check the return after four",
                "Compare each varying current with itself one to four readings later.",
                "8 and 23",
                "Use sixteen starting positions in each twenty-entry window.",
                "The covariance dips then recovers. Even the best positive self-adjoint contraction misses a lag by at least three quarters of the variance in every varying window tested.",
                ("Varying windows", sum(ratios.values())),
                ("Smallest error", min(ratios)),
                ("Largest error", max(ratios)),
            ),
        ],
    )


def paired(g):
    rows = g["records"]()
    g["check"](rows)
    panel = {
        (a, n): (b, u, v)
        for p, s, a, c, n, _, b, _, u, v, _ in rows
        if not (p or s or c)
    }

    def count(n):
        return len({(panel[a, n][1][1], panel[a, n][2][1]) for a in (0, 1)})

    direct, via = [panel[a, 118][1][0] for a in (0, 1)]
    changed = [i for i, (x, y) in enumerate(zip(direct, via, strict=True), 1) if x != y]

    def date(a, n):
        return g["S"]["turns"](bytes.fromhex(panel[a, n][0][7]))[40]

    return dict(
        id="paired-probe",
        title="Can one report change while both sponsors keep the same dates?",
        rows=["OW-03"],
        source=SOURCE + "/PAIRED_PROBE.md",
        preparation="Bounded Level 202, seed 1486. Send a unit to 10 directly or via 3. Give each worker one unit, then give 8 another at receipt 114. Choose when 23 buys its extra unit.",
        scope="Dates here count the two sponsors’ own issues. A timing bit suffices for these readings. The driven test establishes no independent quantum phase.",
        frames=[
            frame(
                "Keep the probe quiet",
                "Give 23 the extra unit at receipt 117. Register 19 with 40.",
                "19 and 40",
                "Compare both complete journals across the two routes.",
                "The original gap at 10 differs. Neither sponsor sees a difference.",
                ("Routes", 2),
                ("Journal pairs", count(117)),
            ),
            frame(
                "Move the purchase by one",
                "Let 23 wait for receipt 118. Compare the report from 40 on each return to 19.",
                "19",
                "Count the returns on which the two routes give different reports.",
                "Exactly one report tells the routes apart. Every signed payment at both sponsors stays fixed.",
                ("Changed reports", len(changed)),
                ("Receipt", changed[0]),
                ("Direct", direct[changed[0] - 1]),
                ("Via 3", via[changed[0] - 1]),
            ),
            frame(
                "Delay the purchase again",
                "Raise the threshold to 120 and check 40’s own payments.",
                "40",
                "Read the turn of receipt 41. A turn is three issues.",
                "On the route via 3 this return now arrives a turn later. The unchanged dates depended on the probe setting.",
                ("Via 3 at 118", date(1, 118)),
                ("Via 3 at 120", date(1, 120)),
                ("Direct at 120", date(0, 120)),
            ),
        ],
    )


def probes(clocks):
    g = clocks["T"]
    rows, controls = g["records"](), g["records"](True)
    g["check"](rows, controls)
    fresh = clocks["records"]()
    clocks["check"](rows, fresh)
    first, other = [
        next(r for r in rows if r[:6] == [False, 0, a, 0, 2, "101"]) for a in (0, 1)
    ]
    visible, limits = g["read"](first, False)
    matched = clocks["compare"](first)

    def cost(bits):
        trial = next(r for r in controls if r[:6] == [False, 0, 0, 0, 2, bits])
        _, (start, end) = g["read"](trial, True)
        return start - end

    return dict(
        id="three-probes",
        title="Can 19 read the first and third reports while skipping the second?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + "/THREE_PROBES.md",
        preparation="Bounded Level 202, seed 1486. Buy three pairs of pulses at 8 and 23. Use the later threshold at 23 for the first and last pair only.",
        scope="The repeat rate is supplied by the purchases. One extra receipt accounts for the saving. These limits measure spending capacity and give no independent rest energy.",
        frames=[
            frame(
                "Read, skip, read",
                "Compare a direct grant to 10 and one via 3. Give all six workers equal shares.",
                "19",
                "At each selected return subtract the receipt number minus two from 40’s report.",
                "A one marks an extra count. The middle probe hides the answer without erasing the third.",
                ("Returns", series(x[1] for x in matched)),
                ("Direct", visible),
                ("Via 3", g["read"](other, False)[0]),
            ),
            frame(
                "Match the source and relay",
                "Trace the latest issue from 40 in each return’s past through 23.",
                "40, 23 and 19",
                "Compare 40’s issue turns, the receipt numbers at 23 and the arrival turns at 19.",
                "The same translation also predicts the matches on two further schedules.",
                ("40’s turns", series(x[5] for x in matched)),
                ("23’s receipts", series(x[4] for x in matched)),
                ("19’s turns", series(x[0] for x in matched)),
                ("Further tests", len(fresh)),
            ),
            frame(
                "Test the purchase limit",
                "Stop separate copies on the three returns. Only 19 may keep paying.",
                "19",
                "Count successful issues before the first refusal.",
                "The same amount is spent between each pair of stops, including the skipped reading.",
                ("First", limits[0]),
                ("Second", limits[1]),
                ("Third", limits[2]),
            ),
            frame(
                "Omit all three pairs",
                "Compare no pulses, three blank probes and three active probes.",
                "19",
                "Measure the drop in affordable issues between turns 83 and 97, just after sending.",
                "Even the blank probes save one unit over the quiet copy. Revealing the gap adds no further saving.",
                ("No pulses", cost("")),
                ("Blank", cost("000")),
                ("Active", cost("111")),
            ),
        ],
    )


def chart(g, clocks):
    t = clocks["T"]
    expected = g["H"]["predicted"]()
    rows = g["records"](t)
    g["check"](rows, expected, t)
    i = next(i for i, r in enumerate(rows) if r[:6] == [False, 3, 0, 0, 1, "101"])
    key, raw, x, _, _, bills = g["measured"](rows[i])
    agenda = g["H"]["orders"](*key[1:])
    stops = [g["H"]["stop_at"](key[1], key[4], j) for j in range(3)]
    counts = [x[k - 1] for k in stops]
    predicted = [expected[i][2][k - 1] for k in stops]

    field = clocks["FIELD"]
    mode, z = field["detect"](rows[i], clocks["G"]["ROUTES"], clocks["A"]["FIRST"], {})
    predicted_z = field["projection"](mode)
    assert predicted_z == z

    def prices(words):
        return series(len(bytes.fromhex(w)) for _, w, _ in words)

    contacts = sum(len(w) // 2 for r in rows for w in r[7])
    reports = sum(len(r[8][0]) + len(r[9][0]) for r in rows)
    return dict(
        id="one-chart",
        title="Can one chart predict eight observers’ records?",
        rows=["OW-03", "OW-27"],
        source=SOURCE + "/FIT.md",
        preparation="Bounded Level 202, seed 1486. Place six laboratories on a regular hexagon, 19 above 8 and 40 below 23. Each link takes one flight unit. Give each receiver one unit to respond.",
        scope="A conditional fit on one opening. The stationary chart, relative starts and timing rule are supplied. This tests the shared signal calibration. Curvature and an undriven frequency remain open.",
        frames=[
            frame(
                "Fix the timing before the test",
                "Set the minimum separation of a sender’s batches to four units. Start 40 two units after 19.",
                "19 and 40",
                "Use the forecast published before the uneven pulses. Each sponsor counts three issues per turn.",
                "Keep one conversion for every path. Change when each relay buys its three extra units.",
                ("Observers", len(raw)),
                ("Turns each", 200),
                ("Forecasts", len(expected)),
            ),
            frame(
                "Predict the staggered trial",
                "Send the opening unit directly to 10. Give the six workers equal shares. Stagger the extra purchases at 8 and 23.",
                "8, 23 and 19",
                "Each relay buys on its own receipt count. Predict the reports at 19 and the issues it can still afford.",
                "The chart supplies both forecasts from the opening and instructions alone.",
                ("8 buys at", series(k for k, _ in agenda[8][1:])),
                ("23 buys at", series(k for k, _ in agenda[23][1:])),
                ("Reports", series(predicted)),
                ("Can afford", prices(expected[i][5])),
            ),
            frame(
                "Check the three returns",
                "Stop a separate copy at each return to 19. Let only 19 keep paying.",
                "19",
                "Read 40’s latest reported count. Count further issues until the first refusal.",
                "The three reports and all three spending limits match. No timing or price is adjusted between returns.",
                ("Returns", series(stops)),
                ("Reports", series(counts)),
                ("Can afford", prices(bills)),
            ),
            frame(
                "Read the same pulse three ways",
                "At 10 measure the offset between two trains. At 23 look for a payment to 40 followed by three arrivals.",
                "10, 23 and 19",
                "At 19 subtract the usual count from the first report. Compare with the earlier readings.",
                "A three-mode quantum description and the signal paths give the same answer. A tidal effect would require a separate measurement.",
                ("Offset at 10", mode[1]),
                ("Mode prediction", predicted_z),
                ("Signal at 23", z),
                ("Excess at 19", counts[0] - (stops[0] - 2)),
            ),
            frame(
                "Compare every entry",
                "Pool the signed books and both sponsor report streams. Keep the same rule across all settings.",
                "Eight observers",
                "Match each issue and receipt in local order. On separate copies count issues to refusal.",
                "All entries, reports, purchases and stopped payments agree with the frozen forecast.",
                ("Entries", f"{contacts:,}"),
                ("Reports", f"{reports:,}"),
                ("Stops", sum(len(r[10]) for r in rows)),
            ),
            frame(
                "Triple the flight time",
                "Leave all other timings fixed. Run the altered forecast on the same preparations.",
                "Eight observers",
                "Check for any discrepancy in the signed books or either report stream.",
                "The slower prediction misses at least one reading on every setting.",
                ("Original misses", 0),
                ("Altered misses", len(rows)),
            ),
        ],
    )


def export(candidate):
    folder = candidate / FOLDER
    clocks = reader(folder / "three_clocks.py")
    later = clocks["A"]
    t = clocks["T"]
    rows = later["records"]()
    return [
        marks(later, rows),
        currents(reader(folder / "continuing.py"), rows),
        paired(t["D"]),
        probes(clocks),
        chart(reader(folder / "check_uneven.py"), clocks),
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
