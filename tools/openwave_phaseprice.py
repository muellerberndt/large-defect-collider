"""Compare local phase, its disturbance and a withheld longer interval."""

import argparse
import json
from pathlib import Path
from runpy import run_path
from openwave_flight import frame
from openwave_paired import FOLDER

REV = "3a4a16bfca755021b189b8fa6de21a098c57e314"
BASE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-phaseprice.json"


def export(candidate):
    L = run_path(str(candidate / FOLDER / "limit.py"))
    S = L["S"]
    menu, _ = L["D"]["read"]("fresh")
    i = 146
    f, j, _, opts = menu[i]
    hand, bits, order = S["setting"](opts)
    assert f == 19 and order == [3, 10] and "".join(map(str, hand)) == "01100010"

    def take(data):
        result = [row for row in data[1] if row[0] == i and row[2] == "XX"]
        assert [r[1] for r in result] == [0, 1]
        return result

    def series(v):
        return " ".join(map(str, v))

    runs = take(S["read"]("restore"))
    original = []
    stamps = []
    limit = []
    for row, later in zip(runs, take(L["read"]()), strict=True):
        _, _, _, period = S["check_row"](row, opts, True)
        w = bytes.fromhex(row[4][5])
        original.append([S["sample"](w, 10, t) for t in (18, 54, 90, 115, 138)])
        dates = S["turns"](bytes.fromhex(row[4][7]))
        stamps.append((dates[68:73], dates[100:105]))
        limit.append(
            L["observe"](bytes.fromhex(later[4][7]), later[5][0], later[6][:2], period)
        )
    omitted = []
    for row in take(S["read"]("omit")):
        S["check_row"](row, opts, "omit")
        omitted.append(
            [S["sample"](bytes.fromhex(row[4][5]), 10, t) for t in (115, 138)]
        )
    preparation = "Bounded Level 202, seed 1486. Use doors 01100010. Everyone but 10 holds a unit. Give one to 3 or 10. Give 19 then 40 another 900 each."
    phase = dict(
        id="phase-return",
        title="Can 40 read a phase twice?",
        rows=["OW-03"],
        source=BASE + "/SWITCH.md",
        preparation=preparation,
        scope="Payment shares count exclusive destinations on a cycle. A classical memory and supplied instructions explain the results. Restoring a gap leaves other records of the operation.",
        frames=[
            frame(
                "Same shares",
                "Observer 3 forwards the unit to 10 or 10 receives it directly. Both start the run occupied.",
                "10",
                "Count receipts from paying 23 to paying 3. Read the most recent complete gap at receipt 18.",
                "Each live neighbour gets one payment per cycle. The two rhythms repeat after three receipts. Their relative timing differs.",
                ("Unit to 3", original[0][0]),
                ("Unit to 10", original[1][0]),
            ),
            frame(
                "Switch twice",
                "At their receipts 30 and 66, 10 and 3 spend four units between them. Each uses its own earlier records.",
                "10",
                "Read the gap on receipts 18, 54 and 90. The other worker remembers its earlier spending.",
                "The first operation changes the gap. The second restores it. All 2,624 main trials passed for the four combinations of holding and switching.",
                ("Via 3 · gaps", series(original[0][:3])),
                ("Direct · gaps", series(original[1][:3])),
            ),
            frame(
                "Read the phase",
                "Give 8 one unit at receipt 195.",
                "40",
                "Count turns of three issues. Read the dates of receipts 69 through 73.",
                "Two turns between returns means gap three at 10. Alternating one and three turns means gap one. Both rhythms have two returns per four turns.",
                ("Via 3 · dates", series(stamps[0][0])),
                ("Direct · dates", series(stamps[1][0])),
            ),
            frame(
                "Disturb and restore",
                "Give 23 a unit at receipt 237. On controls omit the earlier pulse at 8.",
                "10",
                "Read the gap at receipts 115 and 138. Compare the same cuts on the controls.",
                "A current gap of two can lead to either one or three under the same next operation. The current gap leaves out useful history.",
                ("Via 3", series(original[0][3:])),
                ("Direct", series(original[1][3:])),
                ("Omit · via 3", series(omitted[0])),
                ("Omit · direct", series(omitted[1])),
            ),
            frame(
                "Repeat the readout",
                "Give 8 one more unit at receipt 291.",
                "40",
                "Read the dates of receipts 101 through 105 on the same continuing book.",
                "All 256 predictions of the second rhythm passed. In this example both date lists have shifted by 63 turns.",
                ("Via 3 · dates", series(stamps[0][1])),
                ("Direct · dates", series(stamps[1][1])),
            ),
        ],
    )

    a, b = limit
    test = dict(
        id="notice-limit",
        title="What does the longer wait cost?",
        rows=["OW-02", "OW-03"],
        source=BASE + "/LIMIT.md",
        preparation=preparation
        + " Switch twice. Give one unit at 8 on receipt 195, at 23 on 237 and at 8 on 315.",
        scope="Both sponsors give the same signed change in capacity for different frequencies. That change cannot by itself identify excitation energy. The timing includes waiting.",
        frames=[
            frame(
                "Predict the next five dates",
                "Move the second pulse at 8 from receipt 291 to 315.",
                "40",
                "Count turns of three issues. The shorter test gave 63 turns between matching receipts. Another 24 relay receipts predict 16 more turns.",
                "The new dates should be 79 turns later in both rhythms. Compare receipts 69 through 73 against 109 through 113.",
                ("Via 3 · first", series(a[0])),
                ("Via 3 · later", series(a[1])),
                ("Direct · first", series(b[0])),
                ("Direct · later", series(b[1])),
            ),
            frame(
                "When does the news arrive?",
                "Match reports of 19 reaching receipts 70 and 110.",
                "40",
                "Record the first receipt carrying each report or a later one.",
                "The first news arrives 40 receipts and 79 local turns later in both trials. The reply dates include service along the route.",
                ("Via 3 · receipts", series(a[2:4])),
                ("Direct · receipts", series(b[2:4])),
            ),
            frame(
                "Buy until refusal",
                "At receipts 70 and 110 take copies. Hold all the other workers and buy one issue at a time.",
                "40",
                "Count successful purchases before the first refusal. The clock predicts 237 payments and 40 receipts in between.",
                "The difference of 197 matches. Every one of the 256 histories passed on both clocks. Different rhythms can consume the same number of units.",
                ("Via 3 · purchases", series(a[4:])),
                ("Direct · purchases", series(b[4:])),
                ("Difference", a[4] - a[5]),
            ),
        ],
    )
    return [phase, test]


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
