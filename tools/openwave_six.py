"""Replay the six-unit phase measurement, joint reader and signed circulation."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_paired import FOLDER
from openwave_reflection import FOLDER as LATTICE, reader

REV = "0358363195e1d325b2118adf481863b508c86473"
ROOT = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair"
SOURCE = f"{ROOT}/{FOLDER}/SIX.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-six.json"


def phase(candidate):
    g = reader(candidate / FOLDER / "six.py")
    rows = g["records"]()
    g["check"](rows)
    base = {
        (a, c, n): (books, peer, bills)
        for pr, s, a, c, n, _, books, peer, bills, _ in rows
        if not pr and not s
    }
    books, (marks, _), bills = base[0, 0, 114]
    _, (late, _), later = base[0, 0, 115]
    j = g["Q"]["short"](g["S"]["turns"](bytes.fromhex(books[0]))) + 1
    i = j + 19
    first = g["S"]["sample"](bytes.fromhex(books[5]), 10, 54, check_rates=True)
    other = g["S"]["sample"](
        bytes.fromhex(base[0, 1, 114][0][5]), 10, 54, check_rates=True
    )
    limits = [len(bytes.fromhex(word)) for _, word, _ in bills]
    assert bills == later
    return dict(
        id="six-units",
        title="Can one payment reveal a phase hidden from 19?",
        rows=["OW-03"],
        source=SOURCE,
        preparation="Bounded Level 202, seed 1486. Six workers share six units. Hold gives one to each. Switch gives three to 21, one to 38 and two to 3. Neither instruction reads the initial route.",
        scope="These are driven payments. A third of a cycle and alignment are distinguishable. Classical memory fits this measurement. The work limits give no independent excitation energy.",
        frames=[
            frame(
                "Look for a trace at 19",
                "Route the initial unit directly to 10 or via 3. Hold or switch. Keep 40 registered and omit the later purchase at 8.",
                "19",
                "Count one turn for every three issues. Compare entire journals on the four matched copies.",
                "All four agree, including every report from 40.",
                ("Preparations", 4),
                ("Turns", 200),
                ("Journals", len({v[1][1] for k, v in base.items() if k[2] == 0})),
            ),
            frame(
                "Predict the increase",
                "Take the direct route. Count receipts between paying 23 and paying 3 on each of the last four cycles.",
                "10",
                "Compare hold and switch at receipt 54. Both trains repeat every three receipts.",
                "For a probe at 114, subtract the gap from three and halve the result. This predicts how much 40’s report will rise at 19.",
                ("Hold gap", first),
                ("Switch gap", other),
                ("Hold rise", (3 - first) // 2),
                ("Switch rise", (3 - other) // 2),
            ),
            frame(
                "Check two returns",
                "Use direct hold. Give 8 one unit at the intake reaching receipt 114.",
                "19",
                "From the first one-turn return gap, wait 20 more receipts. Compare this report with the next.",
                "The count rises by one. With the switch it stays level. Both routes obey the prediction across all five schedules and two priorities.",
                ("First short gap", j),
                ("Receipt 41", marks[i]),
                ("Receipt 42", marks[i + 1]),
                ("Rise", marks[i + 1] - marks[i]),
            ),
            frame(
                "Move the probe by one",
                "Stay on direct hold. Give 8 the same unit at threshold 115. Stop copies on each of the two returns and let only 19 issue until refusal.",
                "19",
                "Read 40’s reports again. Count successful issues at each stop.",
                "The rise vanishes. Both purchase limits are unchanged. The ten direct holds account for every missed prediction at the later threshold.",
                ("Receipt 41", late[i]),
                ("Receipt 42", late[i + 1]),
                ("Issues at 41", limits[0]),
                ("Issues at 42", limits[1]),
            ),
        ],
    )


def instruments(candidate):
    g = reader(candidate / FOLDER / "selector.py")
    rows = g["records"]()
    g["check"](rows)
    panel = [row for row in rows if row[4] == 69 and not row[5]]
    trial = next(row for row in panel if row[:4] == [False, 0, 1, 1])
    word = bytes.fromhex(trial[7][0])
    (v, _), (w, _), (z, _) = trial[8]
    translation = list(g["translate"](word, z))
    return dict(
        id="three-registers",
        title="Can one observer recover both report streams?",
        rows=["OW-03"],
        source=SOURCE + "#a-nonconstant-first-reading",
        preparation="Bounded Level 202, seed 1486. This time 10 and 3 use their earlier gaps to set prices. Relay 8 waits 69 receipts. Change which peer 19 monitors on matched copies.",
        scope="Every payment is unchanged by monitoring. The earlier joint reading admits a common classical explanation. No prior odds are needed.",
        frames=[
            frame(
                "Monitor 40",
                "Take the route through 3 and switch. Compare copies with either command on each route.",
                "19",
                "Find the first short return at receipt 21. Read the report 28 receipts later.",
                "A count of 47 means the route went through 3. The complete journal reveals only the route.",
                ("Receipt", 49),
                ("Count", w[48]),
                ("Via 3", 48 - w[48]),
            ),
            frame(
                "Monitor 8",
                "Repeat the same preparation with 8 registered. Keep the entire local journal again.",
                "19",
                "This time read 23 receipts after the first short gap.",
                "The count gives the phase alone. Both routes can produce this value. The gap measured by 10 is one.",
                ("Receipt", 44),
                ("Count", v[43]),
                ("Phase bit", 134 - v[43]),
            ),
            frame(
                "Monitor 10",
                "On a third copy follow the reports from 10 carried through the ring.",
                "19",
                "Read receipt 2 and the return that ends the first short gap.",
                "Zero identifies the route via 3. The later 31 identifies phase zero. Both answers are available before the previous two tests.",
                ("Receipt 2", z[1]),
                ("Receipt 21", z[20]),
                ("Predicted at 44", translation[43][1]),
                ("Predicted at 49", translation[48][2]),
            ),
            frame(
                "Compare the full records",
                "Check every return at both priorities, five schedules, both routes and both instructions.",
                "19",
                "Use only reports already received from 10 and the local issues and returns.",
                "All predicted dates and reports agree. The settings offer different amounts of information about the same payments.",
                ("Settings", len(panel)),
                ("Returns", sum(len(row[8][2][0]) for row in panel)),
                ("Misses", 0),
            ),
        ],
    )


def current(candidate):
    g = reader(candidate / LATTICE / "complement/circulation.py")
    panel = g["read"]()
    c = g["test"](panel)
    x, y, _ = panel[()]
    return dict(
        id="fourth-square",
        title="Can three counts around the ring predict a fourth?",
        rows=["OW-02", "OW-03"],
        source=f"{ROOT}/{LATTICE}/complement/CIRCULATION.md",
        preparation="Bounded Level 202, seed 1486. Stop copies at 8’s sponsor receipts 24 to 27. Finish outstanding payments. Give 8 and 23 one unit each and record the second bill.",
        scope="This is a retrospective comparison on separate stopped copies. Equal weighting of four origins is supplied. A repeatable response alone gives no energy spectrum.",
        frames=[
            frame(
                "Count around the ring",
                "Use the opening without extra units. Count payments along 8, 21, 38, 23, 10, 3 and back to 8 as positive. Count the opposite direction as negative.",
                "Six workers",
                "Read the first three signed totals. Over four tests each worker pays equally through its three doors.",
                "All four totals must add to zero. Negate the sum of the first three to predict the last.",
                ("Cut 24", x[0]),
                ("Cut 25", x[1]),
                ("Cut 26", x[2]),
                ("Forecast", -sum(x[:3])),
            ),
            frame(
                "Check the missing count",
                "Compare the original fourth test with a later copy missing the restoring unit at 23.",
                "8 and 23",
                "Match the opening and the position before squaring each total.",
                "The original forecast passes on every opening. Leaving out the restoration changes 78 of the 80 fourth squares.",
                ("Fourth count", x[3]),
                ("Its square", x[3] ** 2),
                ("Omitted", y[3]),
                ("New square", y[3] ** 2),
            ),
            frame(
                "Test the correlations",
                "Give the four starting positions equal weight. Compare the sequence of squares with its reversal.",
                "Six workers",
                "Read centered correlations at lags one to three, multiplied by 6,400.",
                "Every correlation is positive and the reversed frequencies agree. A positive transfer would also require the first minus twice the second plus the third to be nonnegative.",
                ("Lag 1", 6400 * c[1]),
                ("Lag 2", 6400 * c[2]),
                ("Lag 3", 6400 * c[3]),
            ),
            frame(
                "Compare adjacent changes",
                "Remove the common factor of 6,400 after combining the three correlations.",
                "Six workers",
                "Reflect the first change across the gap and compare it with the last.",
                "The negative result rules out a positive self-adjoint transfer at this spacing. A four-step repetition still describes the counts.",
                ("Required minimum", 0),
                ("Measured", c[1] - 2 * c[2] + c[3]),
            ),
        ],
    )


def export(candidate):
    return [phase(candidate), instruments(candidate), current(candidate)]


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
