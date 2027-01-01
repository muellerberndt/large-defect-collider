"""Render the signed receipt comparisons and the hidden-pace forecast."""

import argparse
import json
from pathlib import Path
from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "6e5d501db5c57e3fd072fca22a77b48868b7e395"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/complement/"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-pace.json"


def matching(here):
    g = reader(here / "peer.py")
    name, ix, pr, _, _, _, b = next(g["releases"]())
    assert (name, ix) == ("offset", 0)
    a, z = (g["windows"](w) for w in g["received"](b, pr))
    group = a[5]
    partner, _, _, width = list(g["match"](a, z[::-1]))[5]
    assert partner == z[5]
    hit = group[4]
    peer = next(v for v in partner if v[1] == hit[2])
    last = group[-1]
    via = next(v for v in partner if v[1] == last[2])
    prior = next(v for v in group if v[1] == via[2])
    assert width == last[0] - prior[0]
    return dict(
        id="paired-excerpts",
        title="Which receipt identifies the matching excerpt?",
        rows=["OW-03", "OW-27"],
        source=SOURCE + "PEER.md",
        preparation="On the bounded Level 202 patch, shuffle the excerpts from 40. Each observer keeps ten receipts per excerpt with their own identifiers and the reports from the other sponsor.",
        scope="The turns start over in each excerpt. Matching uses shared receipt identities. The chosen cuts are given and a physical duration remains open.",
        frames=[
            frame(
                "Read the fifth receipt",
                "Keep the fifth receipt in the sixth excerpt at 19.",
                "19",
                "Count three issues per turn. Read the latest report from 40.",
                "Find that credit in the shuffled excerpts.",
                ("Own credit", hit[1]),
                ("From 40", hit[2]),
            ),
            frame(
                "Find the same credit",
                "Only one excerpt of 40 contains that credit.",
                "40",
                "Read the local turn on the matching receipt.",
                "The fifth receipt in this excerpt also points back to the same excerpt at 19.",
                ("Own credit", peer[1]),
                ("Turn", peer[0]),
                ("Reports 19", partner[4][2]),
            ),
            frame(
                "Follow one report back",
                "At the tenth receipt find the remote credit and read the earlier local credit it carries.",
                "19 and 40",
                "Read the two endpoints only on 19’s clock.",
                "The remote receipt must lie between these local events.",
                ("Earlier at 19", prior[1]),
                ("At 40", via[1]),
                ("Later at 19", last[1]),
                ("Local turns", width),
            ),
        ],
    )


def reflection(here):
    g = reader(here / "independent.py")
    t = g["measured"]()
    x, y = [g["paths"](t, i) for i in (True, False)]
    g["gap"](x)
    g["gap"](y)
    g["shorter"](x + y)
    cards = []
    for label, q in (("One first", x), ("Five first", y)):
        v = [0, 0, 0]
        for codes, n in q.items():
            a, b, c, d = map(g["C"]["z"], codes)
            v[1 + (b - a) * (c - d)] += n
        cards.append(
            frame(
                label,
                "Use every opening and all three successive choices of workers at equal weight.",
                "19 and 40",
                "Read four comparisons. Multiply the first change by the last change read backwards.",
                "A positive reversible transfer requires the average product to be nonnegative.",
                ("Positive", v[2]),
                ("Negative", v[0]),
                ("Zero", v[1]),
            )
        )
    cards.append(
        frame(
            "Hide the starting order",
            "Pool both possible starts. Three successive agreement readings admit a positive reversible model.",
            "19 and 40",
            "Keep the fourth agreement reading as a test.",
            "The product has the same negative mean for either start. Averaging cannot repair it.",
            ("Mean", "−47/2880"),
            ("Readings", 4),
        )
    )
    return dict(
        id="hidden-order",
        title="Does hiding the round order restore reflection positivity?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + "INDEPENDENT.md",
        preparation="Start with the measured period table. Alternate funding one worker and five. Choose a worker independently and uniformly each time. Write one when the periods differ.",
        scope="These are predictions for the stated sampling law from the measured table. The contradiction applies at half rounds. Full rounds still pass.",
        frames=cards,
    )


def forecast(here):
    g = reader(here / "cadence.py")
    t, keys = g["dictionary"]()
    cards = []
    for m in (59, 83):
        pr, k, d = next(g["load"](m))
        frames, w = g["compare"](*d[:2])
        lag, p, q, a, b = frames
        assert (pr, k) == (False, (2, 6)) and keys[w] == k and p == q == m
        path = g["path"](k, g["V"]["PULSES"])
        cards.append(
            frame(
                "Find the first pace" if m == 59 else "Change the pace",
                "Fit the lag and spacing to 900 local return bits. Match the first and last early reports at 40.",
                "19 and 40",
                "A turn contains three local issues. Use fourteen comparisons of the two periods.",
                "Keep this calibration for all subsequent predictions.",
                ("Lag at 19", lag),
                ("Stride at 19", p),
                ("Stride at 40", q),
                ("Comparisons", len(w)),
            )
        )
        for j in (27, 28):
            z, trips, x, y = t[path[j]]
            assert (z, trips, x, y) == g["reading"](d, frames, j)
            cards.append(
                frame(
                    f"Step {j} at stride {p}",
                    f"Read 19 at turn {a + j * p} and 40 at its turn {b + j * q}.",
                    "19 and 40",
                    "Check both periods and time the next two returned reports on 19’s own clock.",
                    f"At 8 the two job counts are {x[0]} and {x[1]}. At 23 they are {y[0]} and {y[1]}. Both match the forecast.",
                    ("Period at 19", 2 if z & 1 else 4),
                    ("Period at 40", 2 if z & 2 else 4),
                    ("Trip A", trips[0]),
                    ("Trip B", trips[1]),
                )
            )
    a, b = t[6, 0], t[7, 1]
    assert a[1:] == b[1:] and a[0] == 0 and b[0] == 2
    cards.append(
        frame(
            "Can work identify frequency?",
            "Compare two cases with the same home period, both trips and both job counts at each relay.",
            "40",
            "Read the shortest period of the returns.",
            "The frequency doubles even with all these other readings held fixed.",
            ("Home period", 4),
            ("Trips", "5, 7"),
            ("Period A", 4),
            ("Period B", 2),
        )
    )
    return dict(
        id="hidden-pace",
        title="Can two clocks predict periods, travel and work together?",
        rows=["OW-02", "OW-03", "OW-27"],
        source=SOURCE + "CADENCE.md",
        preparation="On the Level 202 patch keep the 64-turn calibration table. Hide the new grant times and starting labels. Reverse the order of the 36 test commands.",
        scope="The command order and early quiet stretch are given. Trip times include waiting. Job counts do not establish excitation energy.",
        frames=cards,
    )


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    here = args.candidate.resolve() / FOLDER / "complement"
    data = (
        json.dumps(
            [forecast(here), matching(here), reflection(here)],
            indent=2,
            ensure_ascii=False,
        )
        + "\n"
    )
    if args.check:
        assert data == OUT.read_text()
    else:
        OUT.write_text(data)
