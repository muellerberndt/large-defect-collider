"""Read the phase at the relay and again at the sponsor from three local returns."""

import argparse
import json
from pathlib import Path
from runpy import run_path
from openwave_flight import frame
from openwave_paired import FOLDER as EXCHANGE

REV = "897b61fec6815f61f755789055a18a48e3edc796"
FOLDER = f"{EXCHANGE}/blind"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/ADVANCE.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-advance.json"


def export(candidate):
    g = run_path(str(candidate / FOLDER / "advance.py"))
    R = g["R"]
    key = (False, (21, 38), tuple(map(int, "00020101")), 40)
    a = R["collect"]()[key, 23]
    d = R["collect"](g["OUT"], g["SHA"])[key, 23]
    n = R["inspect"](a, 23)
    assert n == 34
    frames = []
    remote = []
    for i in range(2):
        src = key[1][i]
        before, after = a[i, "A"], d[i, "D"]

        def side(row, j):
            return "".join(str(x[j]) for x in row[1][n - 1 : n + 1])

        def issues(row):
            return " + ".join(str(len(x[2])) for x in row[1][n - 1 : n + 1])

        assert side(before, 0) == side(after, 0)
        assert side(before, 1) == "01" and side(after, 1) == "10"
        frames.append(
            frame(
                f"Start the unit at {src}",
                "At 8 give four units after receipt 45 in A or 44 in D. The single grant at 38 stays at receipt 23.",
                "23",
                "Find the first side coincidence from intake 25. Wait seven more intakes. Read 34 and 35.",
                "Each side pays once. Only the order of the two arrival bits from 10 changes.",
                ("From 38 in both", side(before, 0)),
                ("From 10 · A then D", "01 → 10"),
                ("A · issues", issues(before)),
                ("D · issues", issues(after)),
            )
        )
        for rule, row in zip(("A", "D"), (before, after), strict=True):
            w = row[0][1][0]
            start, jumps, hit = g["decide"](w)
            reports = w[start : start + 3]
            assert hit == ("3" in issues(row))
            remote.append(
                frame(
                    f"Remote reading for {src} in {rule}",
                    "Observer 40 receives reports of the latest known receipt number at 19.",
                    "40",
                    "Read the selected reports and look for a repeated number. Each turn is three issues by 40.",
                    "A report repeats. Observer 40 infers a triple at 23."
                    if hit
                    else "Both increments are positive. Observer 40 infers two equal payouts at 23.",
                    ("Local turns", ", ".join(str(t) for t, q in reports)),
                    ("Reports", ", ".join(str(q) for t, q in reports)),
                    ("Increments", ", ".join(map(str, jumps))),
                    ("Check at 23", issues(row)),
                )
            )
    frames.append(
        frame(
            "Find the reports at 40",
            "Hide the setting, the placement and the relay timing. Use gaps between returns in the local book.",
            "40",
            "Start at gap six. Stop at the first gap of two turns or the first pair of one-turn gaps.",
            "For a two-turn gap take the receipt at its end and the next two. For two short gaps take the three receipts bounding them.",
            ("Reports needed", 3),
            ("Signals per side", 1),
        )
    )
    frames += remote
    return [
        dict(
            id="phase-flip",
            title="Can another observer read the reversal of a phase?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Start 40 first with doors 00020101. Advance the grant at 8 and leave both amounts and recipients fixed.",
            scope="The four balanced trials match the individual streams in distribution. This is the relative phase of two paid signals. Classical routing accounts for it.",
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
        assert data == OUT.read_text()
    else:
        OUT.write_text(data)
