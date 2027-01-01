"""Three repeated issues at 19 span one extra receipt at 8."""

from gzip import decompress
import json
from runpy import run_path
from pathlib import Path
import argparse

from openwave_flight import frame
from openwave_earlier import FOLDER

REV = "7608ebead9d8afa1d706068c697be8263a0d8694"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/ALTERNATING.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-prices.json"


def export(candidate):
    here = candidate / FOLDER
    a = run_path(str(here / "alternating.py"))
    a["check"]()
    rows = json.loads(decompress((here / "one.json.gz").read_bytes()))
    recs = []
    for pr, _, doors, first, src, dose, m, cut, words, marks in rows:
        if (
            pr
            or doors != [0, 0, 0, 2, 0, 1, 0, 1]
            or src != 21
            or m != 60
            or first != 40
        ):
            continue
        b = tuple(map(bytes.fromhex, words))
        data = a["segments"](b, a["D"]["routes"](pr, b), 0, 1)
        recs.append((data[2], data[4]))
    assert len(recs) == 2 and recs[0] == recs[1]
    frames = []
    for n, (sender, recipient) in zip((3, 5), recs[0], strict=True):
        hits = sum(x >= 3 for x in recipient)
        frames.append(
            frame(
                f"Payment {n} to payment {n + 1}",
                "Match 19’s issues to 8’s receipts by counting payments from 19 to 8.",
                "19 and 8",
                "Exclude the first endpoint and include the second. Digits 0–2 are issues and 3–5 are receipts.",
                "Observer 8 also receives through slot 3."
                if hits == 2
                else "The same three issues at 19 now span one fewer receipt at 8.",
                ("At 19", " ".join(map(str, sender))),
                ("At 8", " ".join(map(str, recipient))),
                ("Receipts at 8", hits),
            )
        )
    frames.append(
        frame(
            "Test a constant delay",
            "Suppose 19’s repeated word takes equal time and every transfer takes the same time.",
            "8",
            "The two intervals at 8 would be equal. Slot 3 adds one positive tick under a fixed price per receipt.",
            "A counter can still order events. Either the elapsed time rule or the delay assumption must change.",
            ("First count", 2),
            ("Second count", 1),
        )
    )
    return [
        dict(
            id="clock-prices",
            title="Can one price per receipt time this transfer?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Start at 21 with 40 paying first. Count the early receipts at 8 from 19 on the bounded Level 202 patch.",
            scope="All 160 records have a repeated sender word with one extra receipt at 8. Variable delays and other clock readings remain possible.",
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
