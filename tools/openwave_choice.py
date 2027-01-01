"""The first relay issue chooses a local trigger. Read both sponsors and the next mark."""

import argparse
import json
from pathlib import Path
from runpy import run_path
from openwave_flight import frame
from openwave_paired import FOLDER

REV = "aaf024db744111af3782441491ca535b2f60403c"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/OWN.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-choice.json"


def export(candidate):
    a = run_path(str(candidate / FOLDER / "own.py"))
    records = a["collect"]()
    for (_, _, m, rule), panel in records.items():
        a["inspect"](panel, m, rule)
    cells = records[False, (21, 38), 11, "local"]
    k = a["stop"](11)
    frames = [
        frame(
            "Read the first issue at 8",
            "Give 21 and 3 fixed grants when each reaches eleven receipts. The first door at 8 picks its own threshold.",
            "8",
            "Take two units after reaching 17 receipts for door 0, or 21 receipts for door 2.",
            "The two openings are used equally often. Both sponsors count turns of three issues.",
            ("Door 0", 17),
            ("Door 2", 21),
        )
    ]
    for door in (0, 1):
        for start in (0, 1):
            who = (21, 38)[start]
            (x, _), (y, _) = cells[door, start]
            t, c = x[k - 1]
            u = y[k - 1][0]
            assert (t - u) % 2 == start
            assert x[k][1] - c == 2 * start
            frames.append(
                frame(
                    f"Door {2 * door}, single at {who}",
                    "Stop on the tenth receipt at each sponsor. Compare the parity of their turn counts.",
                    "19 and 40",
                    "On the next receipt at 19 check the mark carried back from 40.",
                    "The counts have opposite parity. The mark advances by two."
                    if start
                    else "The counts have equal parity. The mark holds.",
                    ("Turn at 19", t),
                    ("Turn at 40", u),
                    ("Mark at 19", f"{c} → {x[k][1]}"),
                )
            )
    frames.append(
        frame(
            "Change only the timing",
            "Always give 8 its grant at 17 or always at 21. Keep all grant sizes fixed.",
            "40",
            "Compare the complete individual records through the tenth receipt.",
            "Both controls break the match at 40. The later periods stay the same, so periods alone miss the change.",
            ("Local runs", 80),
            ("Control runs", 160),
        )
    )
    return [
        dict(
            id="local-choice",
            title="Can a relay reveal a timing difference with fixed payments?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Use either opening on the Level 202 patch. Start one unit at 21 or 38. Relay 8 uses its own first payment to decide when to act.",
            scope="Equal exposure to both openings balances the individual journals. Classical timing explains this comparison. Quantum coherence remains open.",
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
