"""Find the change of total delivery time between equal spans on two clocks."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_paired import FOLDER

REV = "4ae0e478de4d44d4156137d44cc4b210ca35ce42"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/MIDDLE.md"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-noticeoffset.json"
)


def series(v):
    return " ".join(map(str, v))


def export(candidate):
    g = run_path(str(candidate / FOLDER / "middle.py"))
    single = {}
    excluded = {79: set(), 102: set()}
    for n, gap, reader, sent, notices, dates, hi, actual, key, lo in g["crossings"](
        (79, 102)
    ):
        bound = g["best"](sent, dates, (1, 1, 1), hi)
        if bound:
            assert bound == 1 and reader == (gap == 3)
            excluded[n].add(key)
        if n == 102 and key[:4] == (1, 146, 0, "XX"):
            launches = [x + y for x, y in zip(sent, hi)]
            assert actual == ([70, 102, 110] if reader else [71, 103, 111])
            assert g["residual"](launches, dates) == int(reader) == bound
            single[key[4]] = launches, notices, dates
    assert len(excluded[79]) == 200 and len(excluded[102]) == 56
    histories = {k[:-1] for k in excluded[79] | excluded[102]}
    assert len(histories) == 256
    dispatch, receipts, arrival = single[40]
    reverse, _, back = single[19]
    return [
        dict(
            id="middle-notice",
            title="What does the middle report tell 40?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Use doors 01100010 and give the first unit to 3. Start 19 before 40. Switch twice. Pulse 8, 23 and 8 at receipts 195, 237 and 315.",
            scope="Retrospective comparison. Assume constant rates and fixed positions for issues and receipts within a turn. Total delivery includes forwarding and waiting. A fixed flight time remains possible.",
            frames=[
                frame(
                    "Compare endpoints",
                    "Each sponsor counts one turn per three issues. Only the third issue reaches a working neighbour.",
                    "40",
                    "Find the first reports of 19 reaching 70 and 110 receipts. Compare with possible dispatch times in the matched books.",
                    "Both clocks give the same span. With constant delivery this would require equal rates in turn units.",
                    ("19 · dispatches", series(dispatch[::2])),
                    ("40 · arrivals", series(arrival[::2])),
                    ("19 · span", dispatch[2] - dispatch[0]),
                    ("40 · span", arrival[2] - arrival[0]),
                ),
                frame(
                    "Insert the middle report",
                    "Keep the same books. Add the first report of receipt 102. Only one working issue can convey each report in time.",
                    "40",
                    "Compare the gaps between the three dispatches with the gaps between their first notices.",
                    "The middle arrival is a turn early. No constant change of rate or origin can make all three delays equal.",
                    ("40 · receipts", series(receipts)),
                    ("19 · gaps", series(g["span"](dispatch))),
                    ("40 · gaps", series(g["span"](arrival))),
                    ("Minimum range", str(g["residual"](dispatch, arrival)) + " turn"),
                ),
                frame(
                    "Exchange roles",
                    "Use the latest possible dispatches by 40 for the same three thresholds.",
                    "19",
                    "Count turns until the first news of each threshold in the reverse direction.",
                    "The gaps agree for these three reports. That leaves constant delivery possible on this comparison alone.",
                    ("40 · dispatches", series(reverse)),
                    ("19 · arrivals", series(back)),
                    ("40 · gaps", series(g["span"](reverse))),
                    ("19 · gaps", series(g["span"](back))),
                ),
                frame(
                    "Allow earlier dispatches",
                    "Keep only threshold crossings. Try every possible dispatch, then repeat with 79 in the middle instead of 102.",
                    "19 and 40",
                    "For each direction find the smallest variation compatible with the three dates.",
                    "The two tests cover different histories. Together they require at least one turn of variation in one direction of every trial.",
                    ("Middle 102", len(excluded[102])),
                    ("Middle 79", len(excluded[79])),
                    ("Histories", len(histories)),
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
