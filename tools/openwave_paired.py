"""Compare two sponsors on the same local credit and follow the later report."""

import argparse
from gzip import decompress
import json
from pathlib import Path
from runpy import run_path

from openwave_earlier import FOLDER as VISITS
from openwave_flight import frame

REV = "aaf024db744111af3782441491ca535b2f60403c"
FOLDER = Path(VISITS).parent.as_posix()
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/PAIRED.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-paired.json"


def export(candidate):
    path = candidate / FOLDER
    reader = run_path(str(path / "paired.py"))
    reader["check"]()
    rows = json.loads(decompress((path / "paired.json.gz").read_bytes()))
    cases = {}
    for pr, _, h, first, n, src, op, _, words, marks, _ in rows:
        if pr or h != [0, 0, 0, 2, 0, 1, 0, 1] or first != 40 or n not in (1, 16):
            continue
        pair = []
        for i, j in ((0, 1), (7, 0)):
            credits = [pos for pos, x in enumerate(bytes.fromhex(words[i])) if x >= 3]
            pair.append(
                [((pos - k) // 3, marks[j][k]) for k, pos in enumerate(credits)]
            )
        cases[n, src, op] = pair
    assert len(cases) == 8

    def comparisons(src):
        for op in (0, 1):
            home, far = cases[16, src, op]
            yield (
                home[32][0] - home[31][0],
                far[34][0] - far[33][0],
                home[35][1] - home[31][1],
                reader["rhythm"](far, 152),
            )

    results = {src: list(comparisons(src)) for src in (21, 38)}
    assert results == {
        21: [(2, 1, 5, 4), (1, 2, 2, 2)],
        38: [(2, 2, 4, 4), (1, 1, 4, 4)],
    }
    frames = [
        frame(
            "Two operations",
            "A gives two units to 21 and one each to 38 and 10. B gives two to 8 and one each to 21 and 10.",
            "19 and 40",
            "Each recipient takes its grant at 48 receipts, except 8 at 96. Three issues make one sponsor turn.",
            "Use A and B equally often for each placement. Each sponsor keeps every entry through its own receipt 35.",
            ("Units in A", 4),
            ("Units in B", 4),
            ("Stop at receipt", 35),
        )
    ]
    for src in (21, 38):
        a, b = results[src]
        frames.append(
            frame(
                f"One unit at {src}",
                "Compare the gaps in local turns for A and B, listing 19 first.",
                "19 and 40",
                "At 19 use receipts 32 and 33. At 40 use receipts 34 and 35.",
                "The gaps differ under both operations."
                if src == 21
                else "The gaps agree. Each sponsor alone has the same two full journal prefixes as before.",
                ("Gaps in A", f"{a[0]}, {a[1]}"),
                ("Gaps in B", f"{b[0]}, {b[1]}"),
                ("Period at 40 in A", a[3]),
                ("Period at 40 in B", b[3]),
            )
        )
    frames.append(
        frame(
            "One later report",
            "Packets carry the latest receipt count known from 40.",
            "19",
            "Subtract the mark at receipt 32 from the mark at receipt 36.",
            "Four identifies 38. Two or five identifies 21. The order below is A then B.",
            *(
                (f"Advance for {src}", f"{a[2]}, {b[2]}")
                for src, (a, b) in results.items()
            ),
        )
    )
    frames.append(
        frame(
            "Pay too early",
            "Repeat with grants at three receipts, except 8 at six.",
            "40",
            "At receipt five, pair the local turn with the mark from 19.",
            "Turn alone still gives 9 and 10. Keeping the mark too reveals the placement.",
            *(
                (f"{src} · {'AB'[op]}", ", ".join(map(str, cases[1, src, op][1][4])))
                for src in (21, 38)
                for op in (0, 1)
            ),
        )
    )
    return [
        dict(
            id="paired-phase",
            title="What do the two clocks reveal together?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Place one unit at 21 or 38 on the bounded Level 202 patch. Start 40 first. Read later periods on turns 152–159.",
            scope="The paired gaps identify the placement in 400 runs. Equal exposure to A and B is supplied. Classical routing explains these readings.",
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
