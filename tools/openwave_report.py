"""Replay the 131 comparison and the six misses after a change of funding."""

import argparse
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path
from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-report.json"
FOLDER = "experiments/common_readings/first_difference/"
SOURCE = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/7f52ce75937ebf56e12b5e617add94766b284b9d/model/candidate_laws/level_indexed_repair/"
    + FOLDER
    + "README.md"
)


def export(root):
    d = run_path(str(root / FOLDER / "check.py"))
    with redirect_stdout(StringIO()):
        old, new = d["audit"]()
    frames = []
    for u in (27, 31):
        cut, credits, reports, q, truth, book = old[u]
        frames.append(
            frame(
                f"Buyer {u}",
                "One extra unit goes to this buyer and two to 135.",
                "Observer 131",
                "At the 28th payment from 170",
                "Both trials have identical local entries. Even the credit reports from all three immediate neighbours match. A report from 174 now separates the two.",
                ("Signed entries", cut[-1]),
                ("Receipts", credits[-1]),
                ("From 174", reports[174][-1]),
                ("Reached at 135", truth[-1]),
            )
        )
    for k in ("12-50", "0-50"):
        reports, q, n, book, peers = new[k]
        frames.append(
            frame(
                "Buyers " + k.replace("-", " and "),
                "Give the buyers one extra unit each.",
                "Observer 131",
                "At the same numbered payment from 170",
                "Apply the original rule to 174’s report. These two trials have identical 131 entries and identical reports from 174.",
                ("From 174", reports[174][-1]),
                ("Forecast", q),
                ("Reached at 135", n),
            )
        )
    hits = sum(x[1] == x[2] for x in new.values())
    frames.append(
        frame(
            "Compare three reporters",
            "Locate the last payment from 135 that each reported credit covers.",
            "131 with 170, 100 and 174",
            "Compare receipts 10, 17 and 28 from 170.",
            "The latest of the three gives every reached length. It takes separate registrations on copies with matching payments.",
            ("Single hits", hits),
            ("Single misses", len(new) - hits),
            ("Compared", 3 * len(new)),
        )
    )
    return [
        dict(
            id="one-more-mark",
            rows=["OW-03", "OW-27"],
            title="Which report changes the answer at 131?",
            source=SOURCE,
            preparation="Opening B at Level 202. Test the twelve single buyer grants, then all 78 ways of adding two units to the buyers.",
            scope="The records determine how much of 135’s journal reaches 131. Their conversion to physical duration remains open.",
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
