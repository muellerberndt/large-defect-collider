"""When can two matched period sequences locate a round?"""

import argparse
from gzip import decompress
from hashlib import sha256
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "d2e6b6339df45d7e0d0c9a4588ef1d9d921961fd"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/complement/OFFSET.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-offset.json"


def export(candidate):
    here = candidate / FOLDER / "complement"
    o = reader(here / "offset.py")
    b = o["B"]
    table = o["R"]["U"]["prove"]()
    edges = o["transitions"](table)
    raw = decompress((here / "offset.json.gz").read_bytes())
    assert (
        sha256(raw).hexdigest()
        == "093e09e3d8e3006a5a70a7c18157c26771d81c2bf95180b4858e017858d6b3e1"
    )
    rows = []
    for pr, grants, entries in json.loads(raw):
        words = tuple(map(bytes.fromhex, entries))
        assert b["P"]["triggers"](words, pr, o["PULSES"]) == grants
        rows.append(b["readings"](words))
    assert len(rows) == 2 and rows[0] == rows[1]
    frames = []
    for start, size, title, comment in [
        (
            5,
            4,
            "Read four period pairs",
            "Both orders still fit. Count the possible starting labels and choices of workers together.",
        ),
        (
            5,
            5,
            "Read the fifth pair",
            "Both periods become long. Only funding five first can give this sequence.",
        ),
        (
            0,
            5,
            "Change the last pair",
            "Both periods become short. Each order now has the same number of explanations.",
        ),
        (
            11,
            5,
            "Exchange the short periods",
            "40 becomes short first. The five-worker operation is again the only possible first step.",
        ),
        (
            16,
            5,
            "Try the other control",
            "The same pattern of agreement occurs in all four excerpts. Only the full pairs reveal the difference.",
        ),
    ]:
        excerpt = rows[0][start : start + size]
        key = "".join(map(str, excerpt))
        counts = [o["paths"](table, key, first) for first in (0, 1)]
        result = o["first_decision"](table, edges, excerpt)
        assert result == ((5, 1) if start in (5, 11) and size == 5 else None)
        assert [o["R"]["z"](c) for c in excerpt] == [0, 1, 0, 1, 0][:size]
        sequences = [
            " ".join("2" if c & mask else "4" for c in excerpt) for mask in (1, 2)
        ]
        frames.append(
            frame(
                title,
                "A period of two turns is short. Four is long. Which operation followed the first window?",
                "19 and 40",
                f"19 reads {sequences[0]}. 40 reads {sequences[1]}.",
                comment,
                ("One first", counts[0]),
                ("Five first", counts[1]),
            )
        )
    return [
        dict(
            id="round-start",
            title="Can 19 and 40 locate a round from their periods?",
            rows=["OW-02", "OW-03"],
            source=SOURCE,
            preparation="Alternate funding one worker and funding five on a Level 202 patch. Match the sponsors’ windows every 64 local turns. Hide the grant list and starting indices.",
            scope="These counts measure possible paths. The alternating rule and window alignment are given. The test identifies the order of a drive on selected excerpts.",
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
