"""Replay observer payments, two work tests and the common timing ambiguity."""

import argparse
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-visits.json"

FOLDER = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange/"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/931a5f242d9e596cf017f98e86cc89ed562d4f24/model/candidate_laws/level_indexed_repair/experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange/"
CASES = [
    ["relay-visits", ["03", "27"], "Do the two sides arrive together?"],
    ["relay-purchases", ["02", "03"], "Which paid job predicts the next rhythm?"],
    ["nine-intakes", ["03"], "Why does the pattern need nine intakes?"],
    [
        "relay-oscillation",
        ["02", "03"],
        "Which correlation rules out positive transfer?",
    ],
    ["same-arrivals", ["03", "27"], "Can all arrival intervals fix the delay?"],
]


def case(n, page, prep, scope, frames):
    k, r, t = CASES[n]
    return dict(
        id=k,
        title=t,
        rows=["OW-" + x for x in r],
        source=SOURCE + page,
        preparation=prep,
        scope=scope,
        frames=frames,
    )


def both(d):
    out = []
    work = []
    for name in ("books", "sales"):
        for pr, pair, h, start, u, n, m, pos, raw, f, *sale in d["load"](name):
            if (
                pr
                or tuple(h) != d["C"]["FIRST"]
                or pair != [21, 38]
                or start != 40
                or n != 5
                or m != (48 if name == "books" else 70)
            ):
                continue
            pair = tuple(pair)
            b = tuple(map(bytes.fromhex, raw))
            rows, turns = d["W"]["arrivals"](raw, pr, pair)
            if name == "books":
                for k in (16, 124) if u == 21 else (124,):
                    v = d["observations"](pair, rows, k)
                    x, y, z = d["samples"](v)
                    out.append(
                        frame(
                            "Before the pulse" if k == 16 else "Unit at " + str(u),
                            "On each issue from 23 to 10, count which sides just paid 23.",
                            "23",
                            "Use intakes "
                            + str(k + 1)
                            + "–"
                            + str(k + 24)
                            + " on 23’s own count.",
                            "Read both side streams. Each alternates over the visits.",
                            ("Visits", len(v)),
                            ("38 present", x),
                            ("10 present", y),
                            ("Both present", z),
                        )
                    )
            else:
                a, w, t = d["price_test"](pair, pr, b, rows, sale[0])
                p = d["period"](turns[140:156])
                work.append(
                    frame(
                        "Unit at " + str(u),
                        "Buy three issues individually. Give a grant only after a refusal.",
                        "23 and 40",
                        "Buy on copies after intakes 121–124. Read returns on 40’s turns 141–156.",
                        "Count the jobs paid without extra grants. Both preparations need six grants to finish all four triples.",
                        ("One issue", a),
                        ("Two issues", w),
                        ("Three issues", t),
                        ("Period at 40", p),
                    )
                )
    assert len(out) == 3 and len(work) == 2
    out.extend(
        [
            frame(
                "Check the next return",
                "After the window, wait for 23 to pay 40.",
                "40",
                "Use 40’s turns 152–159.",
                "Across 360 releases, zero coincidences predict period two, six predict period four. Both home trips still take seven and eight turns.",
                ("First source", 2),
                ("Second source", 4),
            ),
            frame(
                "Restore the index",
                "Compare the first visit in each window.",
                "23",
                "Keep positions on the same continuing record.",
                "For a unit at 21 the bit from 38 repeats. For a unit at 38 it flips. One side now gives the answer.",
                ("21", "Repeats"),
                ("38", "Flips"),
            ),
        ]
    )
    work.append(
        frame(
            "Two counterexamples",
            "Use two earlier openings with 21 occupied and 40 starting.",
            "23 and 40",
            "Compare four consecutive intakes with later returns.",
            "The same ordered capacities give two periods. The relay’s outgoing door matters.",
            ("Capacities", "1, 1, 3, 1"),
            ("Opening 00020101", 4),
            ("Opening 00021011", 2),
            ("Misses", "976 of 3240"),
        )
    )
    return [
        case(
            0,
            "visits/README.md",
            "Fund 38 once with five units. At 23 compare arrivals from 38 and 10 whenever 23 pays 10.",
            "These are visit frequencies. Keeping absolute positions distinguishes the sources without using both sides.",
            out,
        ),
        case(
            1,
            "visits/README.md#what-a-separate-buyer-can-predict",
            "After one pulse, test four copies of the relay. Leave the original return stream untouched.",
            "The two-issue count predicts the rhythm in all 160 new tests. It measures capacity on this apparatus. Stored energy remains open.",
            work,
        ),
    ]


def nine(d):
    frames = []
    for i in (0, 1):
        x, y = d["target"](i, 0)
        together = sum(a == b == "1" for a, b in zip(x, y, strict=True))
        frames.append(
            frame(
                ("First" if not i else "Second") + " source",
                "Give the far relay 120 units once, just after the first intake following the chosen coincidence.",
                "23 or 8",
                "Use each group containing its sponsor’s payment as one intake.",
                "Each side pays four times in nine intakes. Together they identify the source.",
                ("Source side", x),
                ("Other side", y),
                ("Together", together),
                ("Cost", 10),
            )
        )
    frames.append(
        frame(
            "Read all starts",
            "Count every consecutive word of length one through ten.",
            "23 or 8",
            "Use all first 99 starts.",
            "The word histograms match for each separate side. The joint count changes.",
            ("First source", 44),
            ("Second source", 22),
        )
    )
    a, b = [d["failure"](*d["target"](i, 0), 33) for i in (0, 1)]
    frames.append(
        frame(
            "Reduce the budget",
            "Use 33 units and stop at the first incomplete triple.",
            "23 or 8",
            "Count from the paid intake.",
            "The price sequence predicts when the relay can no longer issue three payments.",
            ("First source", a),
            ("Second source", b),
        )
    )
    return case(
        2,
        "NINE.md",
        "After intake 24, find the first shared side arrival. Start on the next intake. Compare the two sources in separate runs.",
        "A full repeat must be a multiple of nine by balance at the six workers. At a known start, the first side already differs at intake two.",
        frames,
    )


def wave():
    frames = [
        frame(
            "Add the arrivals",
            "Mark +1 when either side pays and −1 otherwise.",
            "23 or 8",
            "Count one sample per intake in the split experiment.",
            "The sign reverses after two steps. Four steps bring it back.",
            ("Lag 0", 1),
            ("Lag 1", 0),
            ("Lag 2", "−1"),
            ("Lag 4", 1),
        ),
        frame(
            "Test the sign",
            "Check whether the lag-two value can be a squared length.",
            "23 or 8",
            "Use the same 64 starting points for every lag.",
            "An instantaneous self-adjoint transfer requires a nonnegative lag-two correlation. All 80 measured cycles fail this test.",
            ("Required", "≥ 0"),
            ("Measured", "−1"),
        ),
        frame(
            "Predict the sponsor",
            "Keep both arrival bits and the first outgoing door. Advance one door per paid issue.",
            "Relay and far sponsor",
            "Use relay intakes 81–84. Check sponsor turns 121–152.",
            "A return occurs when the relay reaches the sponsor door. All 32 bits agree on each held release.",
            ("Releases", 200),
            ("Held bits", 6400),
        ),
        frame(
            "Remove the door",
            "Use only the order of the two side arrivals.",
            "40 or 19",
            "Align the four return bits to the source side.",
            "Forty further releases have the same lead and a different return pattern.",
            ("Earlier", "1100"),
            ("Further", "1010"),
        ),
    ]
    return case(
        3,
        "WAVE.md",
        "Compare the two arrival streams and the sponsor’s return in the split records. Test the rule on further releases.",
        "The exact cyclic correlation rules out this transfer description. It does not establish a particle spectrum.",
        frames,
    )


def times():
    frames = [
        frame(
            "Follow two trips",
            "Match every report to its latest possible dispatch.",
            "19 and 40",
            "Count home turns including waits.",
            "Both five-unit preparations have the same trips even when the far period changes.",
            ("Home trips", "7, 8"),
            ("Periods", "2, 4"),
        ),
        frame(
            "Compare delays",
            "Keep every sponsor date and all gaps between consecutive receipts at each worker.",
            "All eight observers",
            "Use 6,000 comparison units per sponsor turn.",
            "Both assignments respect every local order and directed payment.",
            ("Delay A", 100),
            ("Delay B", 200),
            ("Records", 1400),
        ),
        frame(
            "Test a new gap",
            "On a direct reply within a turn, measure from the receipt at 8 until the return issue.",
            "8",
            "The whole turnaround at 19 spans 1,000 comparison units in this calibration.",
            "Subtract both payment delays. The remaining wait differs. An independent clock reading at 8 could separate them.",
            ("Predicted A", 800),
            ("Predicted B", 600),
        ),
    ]
    return case(
        4,
        "INTERVENTION.md",
        "Apply the sponsor comparison to the split, pulse, visit, work and nine-intake experiments.",
        "These are two compatible assignments under an assumed clock convention. The wait at 8 still needs an independent measurement.",
        frames,
    )


def export(candidate):
    p = candidate / FOLDER
    d = run_path(str(p / "visits/check.py"))
    r = run_path(str(p / "nine.py"))
    with redirect_stdout(StringIO()):
        d["tests"]()
        d["limits"]()
        r["read"]()
        d["W"]["audit"]()
        run_path(str(p / "intervention.py"))["check"]()
        return [*both(d), nine(r), wave(), times()]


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
