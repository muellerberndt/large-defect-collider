"""Check a spatial transfer and a new payment on the stopped copies."""

import argparse
from fractions import Fraction
import json
from pathlib import Path
from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "50de691ffe56b4f5fc8767bed647ac0b95585dbd"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/complement/FOREST.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-forest.json"


def export(candidate):
    g = reader(candidate / FOLDER / "complement/forest.py")
    result = g["main"]()
    data = g["forecast"]()
    words = [g["bits"](s) for s in data]
    p = Fraction(sum(x[0] for x in words), len(words))
    q = Fraction(sum(x[0] * x[3] for x in words), len(words))
    assert q - p * p == Fraction(-1, 1600)
    panels = [
        frame(
            "Read the last payment",
            "Stop the sponsors on a copy. Let workers 8, 21, 38, 23, 10 and 3 finish their payments in this ring.",
            "3, 8 and 21",
            "Stop at 8’s 24th through 27th receipts from 19, each on a separate copy.",
            "Write one for a last payment to the next worker and zero otherwise. A last payment to a worker requires a later issue there, so the arrows cannot form a cycle.",
            ("Openings", len(words) // 4),
            ("Cuts each", 4),
            ("Lists", len(words)),
        )
    ]
    for a, (n, outer, middle, both, later) in enumerate(result):
        panels.append(
            frame(
                "Read " + ("010", "101")[a] + " at 3, 8 and 21",
                "Two successive zeros allow two directions for the later payment. Each other bit pair allows one. Count the resulting possibilities across the other side.",
                "38, 23 and 10",
                "Read the first discharge. Then fund 8 and 23 once each and read the new bill.",
                "The counts agree with the spatial prediction. The final count also uses the service rule. Neighboring positions have different frequencies.",
                ("Cases", n),
                ("38 reads one", outer),
                ("23 reads one", middle),
                ("23 then pays 38", later),
            )
        )
    panels.append(
        frame(
            "Remove the condition",
            "Include all the copies. A rule that counts every bit pair independently would accidentally include two directed cycles.",
            "8 and 23",
            "Count three worker steps across the ring.",
            "Each worker has the same frequency. The opposite readings have negative covariance, incompatible with a stationary positive transfer for this bit.",
            ("One at 8", p),
            ("Both one", q),
            ("Covariance", q - p * p),
        )
    )
    return [
        dict(
            id="last-payments",
            title="What do three last payments predict across the ring?",
            rows=["OW-02", "OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Use 80 openings and four cuts of each history. Both receipt priorities and paces repeat the comparison.",
            scope="The positive matrix describes a spatial path with specified ends. The laboratory supplies the copies and two test units. No elapsed time or energy follows.",
            frames=panels,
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
