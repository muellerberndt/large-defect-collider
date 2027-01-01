"""Match both period books and test a missing triple and two changes across a gap."""

import argparse
from collections import Counter
from fractions import Fraction
from gzip import decompress
from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path
import sys
from unittest.mock import patch

from openwave_flight import frame

REV = "fc0e08725142eb53974bb4e110a7abcaebf1580b"
FOLDER = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/lattice"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-reflection.json"


def reader(path):
    # The evidence scripts also accept standalone paths on their command line.
    with patch.object(sys, "argv", [str(path)]):
        return run_path(str(path))


def triple(here):
    c = reader(here / "control.py")
    rows = c["archive"]()
    c["ideal"]()
    first = c["law"](rows, 0)
    assert first == c["law"](rows, 7)
    n = first.total()
    words = Counter()
    for z, w in first.items():
        words[z[:3]] += w
    zeros = sum(w for (_, v, _), w in words.items() if not v)
    changes = words[0, 1, 0] + words[0, 1, 1]
    missing = words[1, 0, 1]
    lower = Fraction(changes**2, zeros * n)
    assert (n, zeros, changes, missing, lower) == (128, 64, 16, 0, Fraction(1, 32))
    return dict(
        id="missing-triple",
        title="Can a perfect decay curve miss a three-window reading?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + "/CONTROL.md",
        preparation="On the bounded Level 202 patch, weight 16 funding recipes to test a fit. Read both six-window excerpts from each run.",
        scope="The laboratory supplies the weights. The decay fits every sampled lag but fails a test for a positive transfer. The readings give no energy scale.",
        frames=[
            frame(
                "Compare the periods",
                "Every 64 turns, each sponsor reads 20 turns of returns. Each turn contains three issues.",
                "19 and 40",
                "Match windows by number. Write 1 when the periods differ and 0 when they agree.",
                "Both answers occur equally often at the middle of the first three windows.",
                ("Weighted count", n),
                ("Same", zeros),
                ("Different", n - zeros),
            ),
            frame(
                "Fit the decay",
                "For two windows score +1 for matching answers and −1 for different answers.",
                "19 and 40",
                "Average each score by the number of windows separating the readings.",
                "A model with an independent one-in-four chance of changing at each step fits all six averages.",
                ("Lag zero", 1),
                ("Lag one", "1/2"),
                ("Lag two", "1/4"),
                ("Lag five", "1/32"),
            ),
            frame(
                "Look for 101",
                "A 101 means the two periods disagree, agree and then disagree again.",
                "19 and 40",
                "Count this sequence across the first three windows of each excerpt.",
                "The model predicts one in 32. The observers never record that sequence.",
                ("Pairs 01", changes),
                ("Expected share", lower),
                ("Measured count", missing),
            ),
            frame(
                "Change four weights",
                "Keep the same releases. Change only how often four recipes count.",
                "19 and 40",
                "Compare every sequence up to five windows before checking the first and sixth answers.",
                "Every shorter word keeps its frequency. The last average changes.",
                ("First weighting", "1/32"),
                ("Second weighting", "1/4"),
            ),
        ],
    )


def halves(here):
    g = reader(here / "gap.py")
    raw = decompress((here / "books.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == g["SHA"]
    L = g["L"]
    books = {False: {}, True: {}}
    for pr, opening, log, words in json.loads(raw):
        b = tuple(map(bytes.fromhex, words))
        assert L["P"]["triggers"](b, pr, L["PULSES"]) == log
        row = L["readings"](b)
        assert len(row) == 100 and tuple(opening) not in books[pr]
        books[pr][tuple(opening)] = row
    assert books[False] == books[True] and len(books[False]) == 80
    rows = books[False].values()
    assert all(
        Counter(a) == {0: 12, 1: 21, 2: 21, 3: 26} for a in zip(*rows, strict=True)
    )
    all_starts = range(26, 97)
    even = all_starts[::2]
    g["gap"](rows, all_starts, (29, 46, 271, 331, 64, 25))
    g["gap"](rows, even, (32, 54, 134, 165, 69, 21))

    def score(starts):
        counts = Counter()
        example = None
        for row in rows:
            for j in starts:
                u, v, w, x = (int(k in (1, 2)) for k in row[j : j + 4])
                z = (v - u) * (w - x)
                if z < 0 and example is None:
                    example = f"{u}{v}{w}{x}"
                counts[z] += 1
        assert example in ("0101", "1010")
        return counts, example

    a, example = score(all_starts)
    e, _ = score(even)
    assert a == {-1: 597, 0: 4568, 1: 515} and e == {-1: 365, 0: 2238, 1: 277}
    return dict(
        id="half-rounds",
        title="What do 19 and 40 see halfway through each round?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + "/complement/GAP.md",
        preparation="Use 80 openings on the bounded Level 202 patch. Fund one worker in the first half of each round and all but one in the second.",
        scope="The negative total rules out reflection positivity for these half-round readings. A model for complete rounds has a different sampling interval. No energy is inferred.",
        frames=[
            frame(
                "Keep the middle reading",
                "Each sponsor reads 20 turns of returns every 64 turns, including the midpoint of each round.",
                "19 and 40",
                "Match windows by number. Write 1 for different periods and 0 for equal periods.",
                "Each window has the same counts across the 80 openings. Reversing receipt priority preserves both records of periods.",
                ("Different", 42),
                ("Same", 38),
                ("Windows", 100),
            ),
            frame(
                "Compare two changes",
                "Take four consecutive answers. Read the left pair forward and the right pair backward.",
                "19 and 40",
                "For each pair score +1 for a rise, −1 for a fall and zero for no change. Multiply the two scores.",
                "These changes have opposite signs, so their product is negative.",
                ("Answers", example),
                ("Left", int(example[1]) - int(example[0])),
                ("Right", int(example[2]) - int(example[3])),
                ("Product", "−1"),
            ),
            frame(
                "Count the products",
                "Start at each window from 26 through 96, numbering from zero.",
                "19 and 40",
                "Count all four-window comparisons once on each opening.",
                "A positive reflection test requires a nonnegative total. The negative products outnumber the positive ones.",
                ("Comparisons", a.total()),
                ("Positive", a[1]),
                ("Negative", a[-1]),
                ("Zero", a[0]),
            ),
            frame(
                "Check the alignment",
                "Repeat using just the 36 even starts. Every comparison now starts at a round boundary.",
                "19 and 40",
                "Subtract the number of negative products from the positive count.",
                "The total stays negative with either choice of starting windows.",
                ("All starts", a[1] - a[-1]),
                ("Even starts", e[1] - e[-1]),
                ("Even comparisons", e.total()),
            ),
        ],
    )


def export(candidate):
    here = candidate / FOLDER
    return [triple(here), halves(here / "complement")]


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
