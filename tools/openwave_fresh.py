"""Rebuild the fresh payment replay from 8's receipts and exact finite sums."""

import argparse
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-fresh.json"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/bb8e6f500788651bfbe70b52822177082de74aac/model/candidate_laws/level_indexed_repair/"
DIRECTORY = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/"


def export(candidate):
    folder = candidate / DIRECTORY
    with redirect_stdout(StringIO()):
        results = run_path(str(folder / "check.py"))["main"]()
        exclusions = run_path(str(folder / "stationary.py"))["main"]()
    key, rows, title = [
        "fresh-returns",
        ["03", "30"],
        "Can 8 read an energy from the fading returns?",
    ]
    positive = [sum(results["short", i, q][3][1] > 0 for i in range(8)) for q in (2, 4)]
    h, q = [results["long", 0, k] for k in (2, 4)]
    passes = sum(results["short", i, 2][2].startswith("+++++") for i in range(8))
    lags = [lag for lag, _, _ in exclusions]
    who = "Observer 8"
    return [
        dict(
            id=key,
            title=title,
            rows=["OW-" + s for s in rows],
            source=SOURCE + DIRECTORY + "README.md",
            preparation="Bounded Level 202, seed 1486. At each service of 23 the laboratory can supply one extra unit. It keeps that list from 8. Each intake at 8 contains a receipt from 19.",
            scope="A test of the proposed clock and energy reading on seven workers. The laboratory supplies the grants. Exact longer tests use a separate stationary preparation. The exclusion concerns this measurement at this sampling interval.",
            frames=[
                frame(
                    "Count at two doors",
                    "Count receipts from 21 minus receipts from 3. Sum two adjacent differences.",
                    who,
                    "Begin at intake 65",
                    "Multiply readings 80 intakes apart and average. Expect a positive result at half chance and a negative one at quarter chance.",
                    ("Openings", len(exclusions)),
                    ("Lists per setting", 16),
                    ("Intakes per list", "1,100"),
                ),
                frame(
                    "Change the chance",
                    "Use the same eight openings at both chances. Reverse the service traversal as a control.",
                    who,
                    "80 intakes apart",
                    "All eight signs switch as predicted. Five openings at half chance also pass all three small matrix tests. Both receipt priorities agree.",
                    ("Positive at half", f"{positive[0]} of 8"),
                    ("Positive at quarter", f"{positive[1]} of 8"),
                    ("Pass at half", f"{passes} of 8"),
                ),
                frame(
                    "Extend the records",
                    "Repeat the original opening with 64 new lists per chance. Use 4,400 intakes per list.",
                    who,
                    "40 and 80 intakes apart",
                    "At half chance the sign also changes with the sampling interval. A short decay fit depends on how the observer samples the book.",
                    ("Half, 40", h[0].split("(")[0]),
                    ("Half, 80", h[1].split("(")[0]),
                    ("Quarter, 40", q[0].split("(")[0]),
                    ("Quarter, 80", q[1].split("(")[0]),
                ),
                frame(
                    "Reverse the order",
                    "In those half-chance books compare a zero followed by minus one with the reverse pair. Keep the door names fixed.",
                    who,
                    "One intake apart",
                    "The difference is well resolved. The second order is more frequent. This follow-up uses the same records.",
                    ("Difference", h[4].split("(")[0]),
                    ("Standard error", h[4].split("(")[1][:-1]),
                ),
                frame(
                    "Test longer separations",
                    "Start uniformly around each cycle, then use six independent grants or skips at half chance. Count all continuations exactly.",
                    who,
                    "One sample per 80 intakes",
                    "The first four lags pass. Later, a determinant that must stay nonnegative for every positive mixture of decays turns negative in each opening.",
                    ("Openings excluded", len(lags)),
                    ("Earliest witness", f"Lag {min(lags)}"),
                    ("Latest witness", f"Lag {max(lags)}"),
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
