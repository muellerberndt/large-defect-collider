"""Build OpenWave clock comparisons from the published observer books."""

import argparse
from gzip import decompress
from hashlib import sha256
from itertools import product
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_ring import ring
from openwave_signal import signal

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-phases.json"
REV = "bbfb4552008d473c0ab5c41c53bb7c193d4f15e9"
SOURCE = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/"
    f"{REV}/model/candidate_laws/level_indexed_repair/"
)
SAME_CLOCK = (
    "experiments/particle_identification/joint/field_probe_x/reversible_command/"
    "continuation/lattice/same_clock/"
)
ARMS = SAME_CLOCK + "peer/two_returns/orbit/source/rails/cycle/arms/"


def leaf_order(candidate):
    """Verify all 64 runs, then show the bounded 202 default-priority copies."""
    path = ARMS + "leaf_order/"
    reader = candidate / path / "check.py"
    assert sha256(reader.read_bytes()).hexdigest() == (
        "3945ad2aa9c5e6c1475c1b8b39c747f50da12c7c34411f60f8325c8da870c359"
    )
    test = run_path(str(reader))
    raw = decompress(test["RECORD"].read_bytes())
    assert sha256(raw).hexdigest() == test["SHA256"]
    charts = json.loads(raw)
    assert len(charts) == 4
    for chart in charts:
        test["check"](chart)
    (lab,) = [c for c in charts if c["level"] == 202 and not c["reversed_priority"]]
    assert lab["ids"][:4] == [0, 3, 8, 10]
    trials = lab["trials"]
    rows = {(r["setting"], r["x"], r["y"], r["funding"]): r for r in trials}
    swaps = list(product((0, 1), repeat=2))

    def cells(values):
        return zip(("No swap", "D only", "C only", "Both"), values, strict=True)

    def dates(setting, funding=7):
        return [rows[setting, x, y, funding]["front"][0][-1] for x, y in swaps]

    (prefix,) = {tuple(r["front"][0][:-1]) for r in trials}
    (word,) = {bytes.fromhex(r["words"][0]) for r in trials}
    entry = [i for i, op in enumerate(word, 1) if op >= 3][len(prefix)]
    assert len(prefix) == 7 and entry == 16
    lengths = set()
    for x in (0, 1):
        a, b = (rows["single", x, y, 7] for y in (0, 1))
        assert a["words"][:2] == b["words"][:2]
        assert all(a[k] == b[k] for k in ("front", "direct", "first"))
        lengths.add(len(bytes.fromhex(a["words"][1])))
    (h_entries,) = lengths

    replies = []
    for x, y in swaps:
        h = bytes.fromhex(rows["pair", x, y, 7]["words"][1])
        payments = [i for i, op in enumerate(h) if op < 3 and lab["near"][1][op] == 0]
        start, stop = payments[6:8]
        replies.append(sum(op >= 3 for op in h[start:stop]))
    assert [prefix[-1] + n for n in replies] == dates("pair")
    assert dates("pair", 6) == dates("single", 6)
    clock = f"Receipt 8 · entry {entry} · H’s date"
    p = "P · observer 0"
    frames = [
        frame(
            "Seven payments",
            "On fresh copies swap the opening supplies of the two leaves at C, at D, at both or at neither.",
            p,
            "Receipts 1 through 7",
            "P receives the same seven dates from H in every trial.",
            ("H’s dates", ", ".join(map(str, prefix))),
        ),
        frame(
            "Reference",
            "D pays its second leaf first. H starts with seven extra units.",
            p,
            clock,
            "The eighth date tells P whether C’s leaves exchanged supplies. Swapping D’s leaves has no effect.",
            *cells(dates("single")),
        ),
        frame(
            "Both books",
            "Keep C fixed. Compare each reference copy with the copy that swaps D’s supplies.",
            "P and H · observers 0 and 3",
            "Complete books after settlement",
            "All issues, receipts, dates and first-door reports match for each pair. D can tell the difference from its own book.",
            ("P entries", len(word)),
            ("H entries", h_entries),
            ("Matching pairs", "2 of 2"),
        ),
        frame(
            "Change one door",
            "On fresh copies let D pay its first leaf first. Keep every opening supply the same as in the corresponding reference trial.",
            "H · observer 3",
            "Receipts between payments 7 and 8 to P",
            "H counts one or two new receipts. Add this count to 14 to predict P’s next date.",
            *cells(replies),
        ),
        frame(
            "First difference",
            "H sends its current receipt count with its eighth payment to P.",
            p,
            clock,
            "P first sees the D swap here. The date is 15 when the swaps agree and 16 when they differ.",
            *cells(dates("pair")),
        ),
        frame(
            "One unit less",
            "Repeat both settings with six extra units at H.",
            p,
            clock,
            "P still sees the same seven earlier dates. Now all four preparations give 16 in either setting.",
            *cells(dates("pair", 6)),
        ),
    ]
    return dict(
        id="leaf-order",
        title="Can one payment reveal a swap that both observers missed?",
        rows=["OW-03"],
        preparation="On a bounded Level 202 patch, P (0) reads the receipt count of H (3). C (8) and D (10) each have two leaves. The laboratory sets their supplies and first doors before release.",
        scope="OW-03 tests a clock signal. Two classical choices explain every date here. A quantum phase and a self-starting, stable frequency remain open.",
        source=SOURCE + path + "README.md",
        frames=frames,
    )


def phase_readings(candidate):
    """Run the independent readers before extracting the two matched examples."""
    path = ARMS + "phase_table/"
    folder = candidate / path
    for name, digest in (
        ("read.py", "0b26ab5b7ed381c26942d8ac7f6367b57eb6005b3a4f6fe4a114ed408e24099d"),
        (
            "bench.py",
            "f242dae9d8484759bf423755ab4f4eb06ef953680d5efd4d48bd60fdcaf852c4",
        ),
    ):
        assert sha256((folder / name).read_bytes()).hexdigest() == digest
    bench = run_path(str(folder / "bench.py"))
    read = bench["PHASE"]
    read["main"]()
    bench["main"]()
    lab = json.loads(decompress((folder / "books.json.gz").read_bytes()))[4]
    prices = json.loads(decompress((folder / "prices.json.gz").read_bytes()))[2]
    assert (lab["level"], lab["side"], lab["priority_reversed"]) == (202, 1, False)
    rows = lab["rows"]

    def book(key, who):
        return read["BASE"]["buyer"](lab, rows[key], who, 448)

    def signs(key, cut):
        streams = book(key, 0)[1] + book(key, 1)[1]
        return read["ticket"](streams, cut)

    def total(block, right):
        return sum(v[0] == v[right] for v in block)

    def table(axis):
        key = axis + "01"
        return read["counts"](read["readings"](signs(key, 64), signs(key, 96)))

    def balanced(axis):
        return sum(total(signs(axis + pole + "1", 96), 1) for pole in "01")

    before, pulse, inverse = (signs("T01", cut) for cut in (64, 96, 160))
    control = signs("T00", 96)
    fixed = sum(
        (a, c) == (x, z)
        for (a, b, c, d), (x, y, z, w) in zip(before, pulse, strict=True)
    )
    assert before == inverse == control
    assert fixed == 8 and balanced("T") == 16 and balanced("L") == 0
    left, right, t = map(table, "LRT")
    mix = [(a + 2 * b) for a, b in zip(left, right, strict=True)]
    assert mix[:3] == [3 * n for n in t[:3]]
    assert mix[3] == 16 and t[3] == 8
    both = "P and H · observers 0 and 3"
    phase = dict(
        id="phase-table",
        title="Can the neighbours change one comparison while preserving another?",
        rows=["OW-03"],
        preparation="On bounded Level 202, P pays A and B. H pays C and D. The laboratory funds P and H and sets a payment sequence. Each branch gives a plus for one reply in four groups and a minus for two.",
        scope="OW-03’s self-starting frequency remains open. The grants shift two repeating signals. A single qubit fits five comparisons and fails when P pairs two signs already in its book.",
        source=SOURCE + path + "README.md",
        frames=[
            frame(
                "Before the turn",
                "Pay B and D to prepare T after exchange 64. Count sign agreements at eight consecutive starts.",
                both,
                "Starts 77 to 84 · read through 87",
                "Comparing their books, P and H use A with C as a reference and A with D as a second reading.",
                ("A with C", f"{total(before, 2)} of 8"),
                ("A with D", f"{total(before, 3)} of 8"),
            ),
            frame(
                "Turn two branches",
                "At exchange 96 give two units to B’s near station and two to D’s outer station.",
                both,
                "Starts 109 to 116 · read through 119",
                "Every A and C sign stays fixed at its matching start. A and D now agree throughout.",
                ("Fixed A and C pairs", f"{fixed} of 8"),
                ("A with C", f"{total(pulse, 2)} of 8"),
                ("A with D", f"{total(pulse, 3)} of 8"),
            ),
            frame(
                "Undo the turn",
                "At 160 put two units outside B and two near D. On a second copy pay the same totals in a different order.",
                both,
                "Starts 173 to 180 after reversal and 109 to 116 on the control",
                "All four signals return to their earlier signs. The control leaves them unchanged.",
                ("A with D after reversal", f"{total(inverse, 3)} of 8"),
                ("A with D on control", f"{total(control, 3)} of 8"),
            ),
            frame(
                "Try a mixture",
                "Prepare one L and two R cycles. Compare them with three T cycles.",
                both,
                "Agreements over 24 starts",
                "The mixture reproduces all three earlier comparisons. It misses the A and D reading after the turn.",
                ("A–C, A–D, B–C in both", ", ".join(map(str, mix[:3]))),
                ("Mixture", f"{mix[3]} of 24"),
                ("T", f"{3 * t[3]} of 24"),
            ),
            frame(
                "P checks locally",
                "Combine each preparation equally with its opposite. Keep the same turn.",
                "P · observer 0",
                "Eight starts per sign after exchange 96",
                "Both mixtures give equal odds on each of the five selected comparisons. P can still tell them apart by comparing A and B.",
                ("A with B on balanced T", f"{balanced('T')} of 16"),
                ("A with B on balanced L", f"{balanced('L')} of 16"),
            ),
        ],
    )
    hold, turn = [book(key, 1)[0] for key in ("T00", "T01")]
    assert hold[:97] == turn[:97]
    side, lead, jump, prediction = bench["forecast"](turn[:97])
    assert side == 1 and [hold[97:161], turn[97:161]] == prediction
    assert jump == 102 and hold[:jump] == turn[:jump]

    def saved(key, where="outer"):
        return [q[""]["fresh"] - q[where]["fresh"] for q in prices[key]]

    sign = bench["OLD"]["sign"]
    expected = sign(112) + sign(112 + lead + 2)
    savings = saved("T01")
    assert expected == savings[0]
    difference = turn[117] - turn[113]
    assert difference == 6 + savings[0]
    ones = [saved(k).count(1) for k in ("L01", "R01", "T01")]
    h = "H · observer 3"
    job = dict(
        id="phase-job",
        title="Can H predict a change in P’s clock and work bill?",
        rows=["OW-02", "OW-03"],
        preparation="On bounded Level 202, H (3) reads dates from P (0). H knows the branches, both reply patterns, the initial lead and both programs. Two copies of T split at exchange 96. Jobs run on separate copies.",
        scope="OW-02 and OW-03 compare a measured cost and a driven clock. This replay uses a rule developed after seeing the histories. The cost has no established conversion to rest energy.",
        source=SOURCE + path + "BENCH.md",
        frames=[
            frame(
                "Read P’s dates",
                "Keep the dates P sends on direct receipts 16 to 24 and 88 to 96.",
                h,
                "Through direct receipt 96",
                "The changes between consecutive dates tell H how far branch B leads A in their eight positions.",
                ("P’s last date", turn[96]),
                ("B’s lead", lead),
            ),
            frame(
                "Forecast first change",
                "Advance the two branches for each payment choice using the lead H finds.",
                h,
                "Forecast at receipt 96",
                "H predicts the first different dates and how much P saves with extra funds at the two outer stations.",
                ("First difference", jump),
                ("Control", prediction[0][jump - 97]),
                ("Turn", prediction[1][jump - 97]),
                ("Saving after turn at cut 112", expected),
            ),
            frame(
                "Read the payment",
                "Compare P’s next 64 dates under the two choices.",
                h,
                f"Direct receipt {jump}",
                "Both dates match their forecasts. The response time includes waiting for a branch to pay.",
                ("Control", hold[jump]),
                ("Turn", turn[jump]),
                ("Dates matched so far", 2 * (jump - 96)),
            ),
            frame(
                "Measure the cost",
                "After exchange 112 stop both buyers and clear A and B. Compare a blank with four extra units at each outer station.",
                "P · observer 0",
                "1,026 issues with refunds held",
                "P adds funds only when necessary. Moving the extra units to the near stations changes the saving.",
                ("Blank cost", prices["T01"][0][""]["fresh"]),
                ("Outer cost", prices["T01"][0]["outer"]["fresh"]),
                ("Outer saving", savings[0]),
                ("Near saving", saved("T01", "near")[0]),
            ),
            frame(
                "Compare the clocks",
                "Keep one original running. Subtract P’s date at H’s receipt 113 from its date at 117.",
                h,
                "Direct receipts 113 to 117",
                "For this orientation the difference equals six plus the saving on the job copy.",
                ("Earlier date", turn[113]),
                ("Later date", turn[117]),
                ("Difference", difference),
                ("Six plus saving", 6 + savings[0]),
            ),
            frame(
                "Repeat the purchase",
                "Buy on copies from each exchange from 112 to 119. Compare T with one L and two R cycles.",
                "P · observer 0",
                "Three cycles of eight job copies each",
                "The average saving is one in either preparation. Only the mixture sometimes saves exactly one.",
                ("T savings", ", ".join(map(str, savings))),
                ("One saved on mixture", f"{ones[0] + 2 * ones[1]} of 24"),
                ("One saved on T", f"{3 * ones[2]} of 24"),
            ),
        ],
    )
    return phase, job


def four_marks(candidate):
    path = SAME_CLOCK + "peer/choice/trine/quarter/four/stream/forecast/"
    source = SOURCE.replace(REV, "ca2b5e54f4698a05ffd9fb44b39a8c6112e7fe16")
    file = candidate / path / "spacing.py"
    assert (
        sha256(file.read_bytes()).hexdigest()
        == "bf796944ac7420b17353aa1269b91a1273dbf9aca32e1585c74393dd13f3c5ce"
    )
    test = run_path(str(file))
    counts, control = test["main"]()
    n = counts.total()
    even, fresh = test["parity"](counts)
    observer = "Observer 0 with readers A, B, C and D"

    def positives(*indices):
        return sum(
            number for word, number in counts.items() if all(word[i] for i in indices)
        )

    return dict(
        id="four-marks",
        title="Can a change of spacing make four readings independent?",
        rows=["OW-03"],
        preparation="On Level 2 and bounded Level 202, observer 7 starts with 1,340,000 extra units. Observer 0 counts receipts from 7. The laboratory converts each mark into a positive L trial on separate detector copies. The readers multiply four U signs.",
        scope="This OW-03 control tests how sampling a clock affects repeated readings. The starts overlap. The detector conversion is supplied and a particle frequency remains open.",
        source=source + path + "SPACING.md",
        frames=[
            frame(
                "Four marks",
                "Start once at every receipt from 513 through 524,800. Keep all later receipts in order.",
                observer,
                "Offsets 0, 1, 608 and 609",
                "Each reading gives a positive product one quarter of the time. Each book gives the same counts.",
                ("Starts per book", f"{n:,}"),
                ("First positive", f"{positives(0):,}"),
            ),
            frame(
                "Check the gap",
                "Move the third reading two receipts earlier on a control copy.",
                observer,
                "First and third marks",
                "Count double positives. A gap of 606 fails the independent prediction. At 608 it holds.",
                ("Gap 606", f"{control:,}"),
                ("Gap 608", f"{positives(0, 2):,}"),
                ("Independent", f"{n // 16:,}"),
            ),
            frame(
                "Three signs",
                "Keep the first three marks at the original spacing.",
                observer,
                "Through offset 608",
                "Every ordering has its independent count. On the starts with three positives, fresh trials would give a fourth positive one time in four.",
                ("Three positives", f"{positives(0, 1, 2):,}"),
                ("Expected fourth", f"{positives(0, 1, 2) // 4:,}"),
            ),
            frame(
                "Read the fourth",
                "Advance one more receipt from 7.",
                observer,
                "Offset 609",
                "Every triple still passes. Whenever the first three products are positive the fourth is negative.",
                ("Four positives", positives(0, 1, 2, 3)),
                ("Three then minus", f"{counts[1, 1, 1, 0]:,}"),
            ),
            frame(
                "Count every start",
                "Keep only whether the number of positives is even. Zero counts as even.",
                observer,
                "Four marks per start",
                "Exactly half the starts give an even number. Independent readings with the same individual frequencies predict more.",
                ("Even", f"{even:,}"),
                ("Independent", f"{fresh:,}"),
            ),
            frame(
                "Allow sign errors",
                "In a calculation, flip each product independently with probability one eighth.",
                observer,
                "Expected counts over the same starts",
                "The contrast survives. These are expectations under a supplied error rate.",
                ("Expected even", f"{even:,}"),
                ("Independent", f"{n * (8**4 + 3**4) // (2 * 8**4):,}"),
            ),
        ],
    )


def two_bits(candidate):
    path = "experiments/retained_clock_186/"
    source = SOURCE.replace(REV, "b25459a3fbd8c83ef73d375834c522f87ed77dae")
    file = candidate / path / "check.py"
    assert (
        sha256(file.read_bytes()).hexdigest()
        == "3406c0205172a013d7385fe4c4f6a5a4903260879f2a85de217ae1a4c9f9d880"
    )
    table = run_path(str(file))["main"]()
    keys = ("A", "5", "14", "B")
    labels = ("A", "+5", "+14", "B")

    def values(column):
        return [
            (label, table[k][column]) for label, k in zip(labels, keys, strict=True)
        ]

    observer = "Observer 186"
    return dict(
        id="two-clock-bits",
        title="How much must observer 186 remember from one clock report?",
        rows=["OW-26", "OW-27"],
        preparation="On bounded Level 202, observer 186 compares five purchases after receipt 57 at observer 18. In each run it reads just its own credit and the latest report from 131. The laboratory fits dates with credits 7 and 8 at zero and one.",
        scope="OW-26 and OW-27 need calibrated clocks. This test assumes repeatable delays on each directed contact. Equal delays give one fitted example. The physical durations remain open.",
        source=source + path + "README.md",
        frames=[
            frame(
                "Common start",
                "Repeat the five purchases with the same registration.",
                observer,
                "Credits 3, 4 and 5",
                "Every run begins this comparison with the same three reports. A reader starting with the same memory must assign the same dates here.",
                ("From 131", "25, 25, 33"),
                ("Purchases", len(table)),
            ),
            frame(
                "Read once",
                "Take the report at credit 10. Compare the four runs that later share one report.",
                observer,
                "Credit 10",
                "The report distinguishes all four. A fifth purchase, +0, gives 58.",
                *values(0),
            ),
            frame(
                "Save two bits",
                "Save two for a report of 56 or less. Add one for 55 or 59. Otherwise each contribution is zero.",
                observer,
                "Just after credit 10",
                "The four runs keep distinct numbers. Purchase +0 keeps zero like +5.",
                *values(1),
            ),
            frame(
                "Lose the distinction",
                "Keep only the saved number and the newest report.",
                observer,
                "Credit 13",
                "All four live marks coincide. The mark on +0 is 65, so its shared code causes no confusion.",
                *values(2),
            ),
            frame(
                "Compare dates",
                "Use the fitted equal delays. The interval constraints separate these four dates even when each contact has its own repeatable delay.",
                observer,
                "Credit 13 · fitted dates",
                "Two saved bits suffice for these dates. One bit has only two values for four distinct answers.",
                *values(3),
            ),
            frame(
                "Exchange the codes",
                "Exchange only the codes saved on A and +14. Keep the live marks and fitted rule.",
                observer,
                "Credit 13 · control",
                "The dates change places. The current report alone cannot correct the earlier swap.",
                ("A after swap", table["14"][3]),
                ("+14 after swap", table["A"][3]),
            ),
        ],
    )


def export(candidate):
    return [
        leaf_order(candidate),
        *phase_readings(candidate),
        ring(candidate, SOURCE),
        signal(candidate, SOURCE),
        four_marks(candidate),
        two_bits(candidate),
    ]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--output", type=Path, default=OUT)
    args = parser.parse_args()
    data = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert args.output.read_text() == data
    else:
        args.output.write_text(data)
    print("Checked the stored clock comparisons.")
