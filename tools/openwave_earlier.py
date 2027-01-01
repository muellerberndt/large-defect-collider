"""Replay two runs with matching earlier payments and different funding at 38."""

import argparse
from gzip import decompress
from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-earlier.json"
REV = "2774857a6807a7d2eb038c6371b3bd5e7013f0ae"
FOLDER = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange/visits"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/EARLIER.md"


def export(candidate):
    path = candidate / FOLDER
    d = run_path(str(path / "earlier.py"))
    raw = decompress((path / "one.json.gz").read_bytes())
    assert (
        sha256(raw).hexdigest()
        == "3ca0675c9e330f70d6e72447247088206da092379b8585283078a6ed1123def7"
    )
    rows = json.loads(raw)
    d["follow"](rows)
    pair = {}
    for row in rows:
        pr, _, h, first, src, dose, m = row[:7]
        if pr or src != 21 or h != [0, 0, 0, 2, 0, 1, 0, 1] or first != 40 or m != 60:
            continue
        for key, gap, w, b, paid, u, c, j in d["visits"](row):
            if w != 119 or c or j:
                continue
            v = key[3]
            f = d["IDS"].index(40)
            assert (d["IDS"][v], d["IDS"][u]) == (23, 38)
            books = d["prefixes"](b, paid, v, len(key[-2]) - 1, f, len(key[-1]) - 1)
            assert dose not in pair and len(books[u]) == w
            pair[dose] = (key[4], books, "Issue" if b[u][w] < 3 else "Receipt", gap)
    assert pair[0][:2] == pair[1][:2]
    intake, books = pair[0][:2]
    frames = [
        frame(
            "One local choice",
            "After 38 receives its 60th payment, give it one extra unit in just one run.",
            "38",
            "Count receipts at 38. Its next two entries are issues in both runs.",
            "The second issue pays 23. The grant appears in 38’s local record.",
            ("Receipts", sum(t >= 3 for t in books[u])),
            ("Payment entry", len(books[u])),
        ),
        frame(
            "Match the visit",
            "At the second payment from 23 to 10 since that arrival, trace earlier contacts.",
            "23 and 40",
            "Match 23’s visit and 40’s preceding receipt from 23.",
            "All eight earlier payment histories match. The extra grant is absent from the comparison.",
            ("Intake at 23", intake),
            ("Entries at 23", len(books[v])),
            ("Entries at 40", len(books[f])),
        ),
    ]
    for dose, (_, _, action, gap) in sorted(pair.items()):
        frames.append(
            frame(
                "One extra unit" if dose else "No extra unit",
                "Read 38’s next entry and match the payments to 40 on either side of the visit.",
                "38 and 40",
                "At 40 count working issues between these two receipts.",
                "The grant predicts an issue at 38 and a shorter gap at 40."
                if dose
                else "Without a grant, 38 receives next and 40 counts three issues.",
                ("Next at 38", action),
                ("Predicted at 40", 3 - dose),
                ("Measured at 40", gap),
            )
        )
    return [
        dict(
            id="earlier-grant",
            title="Can earlier payments predict the gap at 40?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Start with a unit at 21 and let 40 pay first. Compare two runs on the same bounded Level 202 patch.",
            scope=f"All {len(rows) // 2} pairs confirm the count. The relay receives no extra report. Elapsed time and travel delay remain open.",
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
