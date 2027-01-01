"""Replay source comparisons, relative timing and the change of sponsor alignment."""

import argparse
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-exchange.json"

FOLDER = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange/"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/ef43ab142254b6eb66431d61c8956b4a42b26d55/model/candidate_laws/level_indexed_repair/experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange/"
CASES = [
    ["outside-books", ["02", "03", "27"], "What can six outside observers predict?"],
    ["split-lead", ["03"], "Which stream arrives one intake earlier?"],
    [
        "start-offset",
        ["03", "27"],
        "Can the clocks keep their offset when the start changes?",
    ],
]


def case(i, doc, prep, scope, frames):
    key, rows, title = CASES[i]
    return dict(
        id=key,
        title=title,
        rows=["OW-" + n for n in rows],
        source=SOURCE + doc,
        preparation=prep,
        scope=scope,
        frames=frames,
    )


def show(values):
    return ", ".join(str(x) for x in values)


def select(path):
    d = run_path(str(path / "check.py"))
    D = d["D"]
    selected = D["singles"]()
    assert len(selected) == 20
    n = len(selected) // 2
    hand = d["C"]["FIRST"]
    key = False, (21, 38), hand, 40
    assert key in selected
    sample = []
    counts = 0
    for pr, pair, h, i, _, bills, tests in D["records"]():
        if pr:
            continue
        if i == 0:
            counts += len(tests)
        if tuple(pair) != key[1] or tuple(h) != hand:
            continue
        raw, r = tests[0]
        assert i == len(sample)
        b = tuple(map(bytes.fromhex, raw))
        sample.append((sum(bills[0][0]), *d["read"](key[1], b, r)))
    assert counts == 324 and len(sample) == 5
    frames = [
        frame(
            "Compare the singles",
            "Try each source alone. Keep the same register and starting order.",
            "Six outside workers",
            "Read their 160-turn books and the marks at 19 and 40.",
            "Keep only settings where all eight lists agree between sources.",
            ("Settings", counts),
            ("Selected", n),
            ("Beyond pilot", n - 2),
        )
    ]
    for label, (bill, a, b, trips) in zip(
        ("Neither", "Only 21", "Only 38", "Both direct", "Both via 21"),
        sample,
        strict=True,
    ):
        frames.append(
            frame(
                label,
                "On a copy buy three issues at each source, one block at a time.",
                "19 and 40",
                "Each counts one turn for every three issues.",
                "Read returns over turns 41–60. Follow each of the first two reports back to 19.",
                ("Grant bill", bill),
                ("40’s pattern", b),
                ("Period", d["C"]["period"](b)),
                ("Trips at 19", show(trips)),
            )
        )
    frames.append(
        frame(
            "A different register",
            "Register 8 and 23 under reversed receipt priority on this arm.",
            "23",
            "Count incoming reports, without adding a pulse.",
            "At 23 the mark from 8 differs by receipt eight. The preparations agree on a limited set of readings.",
            ("By receipt", 8),
        )
    )
    return case(
        0,
        "README.md",
        "Compare a unit at 21 with one at 38 on a funded Level 202 ring. Repeat on 10 and 3, changing the start.",
        "Only ten settings match the complete predictions. Grant savings measure the cost of a job. Rest energy remains open.",
        frames,
    )


def split(path):
    from gzip import decompress

    s = run_path(str(path / "split.py"))
    s["read"]()
    trials = json.loads(decompress(s["OUT"].read_bytes()))
    frames = [
        frame(
            "Set zero",
            "Use the common slot of the side payments at relay 23.",
            "23",
            "Group incoming payments by the payment from 40.",
            "At intakes 25–28 both sides arrive together. Count from that slot modulo four.",
            ("Side payers", "38, 10"),
            ("Offset", 0),
        )
    ]
    sample = []
    for pr, pair, h, start, u, g, _, raw, r in trials:
        if pr or pair != [21, 38] or tuple(h) != s["C"]["FIRST"] or start != 40:
            continue
        words = tuple(map(bytes.fromhex, raw))
        sides, _, trips = s["decode"]((pr, tuple(pair), tuple(h), start), words, r)
        zero = sides[0][24:28].index(1)
        a, b = [(x[124:128].index(1) - zero) % 4 for x in sides]
        sample.append((a, b))
        frames.append(
            frame(
                "Unit at " + str(u),
                "Give 38 and 10 their grants as they reach 48 receipts.",
                "23 and 19",
                "Read 23’s intakes 125–144 and 19’s two round trips.",
                "Each side pays once per four intakes. Read the second slot relative to the first.",
                ("Grants", show(g)),
                ("Slots", show((a, b))),
                ("Offset", "+1" if (b - a) % 4 == 1 else "−1"),
                ("Trips at 19", show(trips)),
            )
        )
    assert sample == [(1, 2), (3, 0), (3, 2), (1, 0)]
    frames.extend(
        [
            frame(
                "Hide the split",
                "Use both grant splits equally often at each source.",
                "23",
                "Compare every side arrival over intakes 70–160.",
                "Either side alone has the same timing distribution between sources. Together they identify which side leads.",
                ("38’s slots", "1 or 3"),
                ("10’s slots", "2 or 0"),
                ("Native trials", len(trials)),
            ),
            frame(
                "Restore the past",
                "Keep the first 70 intakes as well.",
                "23 or 8",
                "Read both channels from the first intake.",
                "The early arrivals already reveal the source. Unequal split weights also break the late equality.",
                ("Known by", 70),
            ),
        ]
    )
    return case(
        1,
        "SPLIT.md",
        "Give three grants in either of two splits. At 23 compare the arrivals from 38 and 10. Repeat on the other side at 8.",
        "This measures relative timing under supplied equal weights. The full histories remain distinguishable and classical routing explains the result.",
        frames,
    )


def align(path):
    d = run_path(str(path / "alignment.py"))
    d["audit"]("split", 80)
    frames = [
        frame(
            "Match issues",
            "Keep the working payment third at 19 and second at 40.",
            "19 and 40",
            "Assume three equally spaced issues per turn.",
            "Allow a single positive delay for every matched payment. Put all dates in comparison units.",
            ("Turn", 3000),
            ("Issue step", 1000),
            ("Delay", 100),
        ),
        frame(
            "40 starts",
            "Use strict order in each signed book.",
            "19 and 40",
            "Compare the working issues in corresponding turns.",
            "The 40 split trials put the lead of 40 strictly between these bounds.",
            ("Lower", 100),
            ("Upper", 2900),
            ("Example", 2500),
        ),
        frame(
            "19 starts",
            "Reverse the start and keep both working doors.",
            "19 and 40",
            "Use the same spacing and delay.",
            "The other 40 trials force the opposite sign. A shared fractional phase requires a shift of exactly one turn.",
            ("Lower", "−2900"),
            ("Upper", "−100"),
            ("Example", "−500"),
        ),
        frame(
            "Check the blank",
            "Reuse the original lead of 2500 after changing the start.",
            "19 and 40",
            "Read both matching and empty source settings.",
            "All selected occupied cases accept that lead in the passive experiment. Two empty cases rule it out.",
            ("Failures", 2),
            ("Source pair", "10, 3"),
        ),
        frame(
            "Delay control",
            "Apply the one-turn shift across all preparations.",
            "19 and 40",
            "Keep the turn length and the fractional phase fixed.",
            "Both delays still fit every book. Timing one matched transfer independently could separate them.",
            ("Delay A", 100),
            ("Delay B", 200),
        ),
    ]
    return case(
        2,
        "SPACING.md#what-the-phase-measurement-adds",
        "Use the signed books of the 80 three-grant trials on the same bounded chart and compare the passive controls.",
        "The shift follows under a shared fractional phase, equally spaced issues and common delay. Physical travel time is unresolved.",
        frames,
    )


def export(candidate):
    path = candidate / FOLDER
    with redirect_stdout(StringIO()):
        run_path(str(path / "second.py"))["check"]()
        return [select(path), split(path), align(path)]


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
