"""Fit a local clock on four observers and test the fifth."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

REV = "564a7c7a155d5a03cc4d73b251c0539706657ef3"
FOLDER = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange/blind"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/DURATIONS.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-durations.json"


def word(raw):
    return " ".join(map(str, raw))


def export(candidate):
    d = run_path(str(candidate / FOLDER / "durations.py"))
    trials = d["check"]()
    a, b = (trials[True, tuple(map(int, "00020101")), 40, 23, 4][i] for i in range(2))
    assert a[:2] == b[:2]
    words = (*a[2:], *b[2:])
    prices = [d["clock"](w)[-1] for w in words]
    assert prices == [18, 9, 18, 9]
    frames = [
        frame(
            "Two placements, one sponsor record",
            "Start the single unit at 21 or 38. At 23, watch the arrivals from 40 on intakes 34, 35 and 36.",
            "40",
            "Compare the sponsor’s complete signed book and every carried report through its 36th payment to 23.",
            "Both agree. Any clock reading derived from this prefix alone gives the same ratio of the two dispatch intervals.",
            ("Signed entries", len(a[0])),
            ("Reports", len(a[1])),
            ("Last reported credit", a[1][-1]),
        ),
        frame(
            "Where is the extra entry?",
            "At 23, match the same payments by ordinal. Each interval includes both endpoints.",
            "23",
            "Digits 0–2 are issues and 3–5 are receipts. The longer word contains the shorter with extra entries.",
            "At 21’s placement the first word is longer and the second shorter. A positive duration per entry would change the ratio, contrary to fixed delivery time and the sponsor reading.",
            ("21 · first", word(a[2])),
            ("21 · second", word(a[3])),
            ("38 · first", word(b[2])),
            ("38 · second", word(b[3])),
        ),
        frame(
            "Time each adjacent pair",
            "Charge each step by the two entries it connects. Apply the same table at both sponsors and both relays.",
            "19, 8, 23 and 40",
            "The example units come from one possible timing assignment. Splitting an interval can preserve its total.",
            "Both ratios agree. All first-arm and reflected-arm payments fit stationary delays on each tested history.",
            ("21 · first", prices[0]),
            ("21 · second", prices[1]),
            ("38 · first", prices[2]),
            ("38 · second", prices[3]),
        ),
    ]
    _, _, _, books, p = next(row for row in d["six"]() if row[0] == [40, 38, 10])
    t = d["clock"](bytes([0, 1, 2, 0]))[-1]
    samples = [books[4][11:19], books[4][18:24], books[3][1:6], books[3][5:8]]
    vals = [d["clock"](w)[-1] for w in samples]
    assert vals == [3 * t, 3 * t, 2 * t, t]
    frames.extend(
        [
            frame(
                "Ask a fifth observer",
                "Change preparations. On the six-unit trial, 23’s entries 12, 19 and 24 pay 38’s entries 2, 6 and 8.",
                "23 and 38",
                "The adjacent-pair table stays fixed. Match all three tickets before comparing gaps.",
                "The two departures are equally spaced. The first arrival gap lasts twice as long as the second.",
                ("23 · first", vals[0]),
                ("23 · second", vals[1]),
                ("38 · first", vals[2]),
                ("38 · second", vals[3]),
            ),
            frame(
                "Can another table fix this?",
                "Subtract consecutive transfer times on each direct arm. This yields 130 distinct comparisons from the phase trials.",
                "23 and 38",
                "Exact elimination forces these two ratios for every shared positive adjacent-pair table fitting the sponsor links.",
                "A change of units cannot repair this difference. Booking delays, other delivery times or clocks using more information could account for it.",
                ("Departure ratio", 1),
                ("Arrival ratio", 2),
                ("Intake orders", 6),
                ("Histories", 168),
            ),
        ]
    )
    return [
        dict(
            id="fifth-observer",
            title="Can the same clock time a fifth observer?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Use the advanced grant at 8, reversed priority and a threshold of 23. Then test all six intake orders on a separate preparation.",
            scope="Test of a shared table and fixed delivery times within each history. The example durations are supplied. No independent physical time or propagation speed is inferred.",
            frames=frames,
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
