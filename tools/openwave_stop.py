"""Two bills at one local stop, with a later change of both return times."""

import argparse
import json
from pathlib import Path
from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "71352cd010195046055d2ae9ef8de9b67d85a2e2"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/complement/DISCHARGE.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-stop.json"


def export(candidate):
    g = reader(candidate / FOLDER / "complement/discharge.py")
    rows, initial, table = g["catalog"]()
    G = g["G"]
    m = 59
    cases = {}
    for n, pr, plan, items in g["records"]():
        if n != m or pr:
            continue
        bills = tuple(g["bill"](w, pr) for w in items[0][1])
        cases[tuple(plan)] = bills
    a, b, c = (cases[k] for k in ((21, 21, 10, 10), (8, 21, 21, 10, 10), (8, 8, 10)))
    assert a[0] == b[0] and a[1] != b[1] and rows[c][0] == (7, 8)
    later = G["path"](rows[c][0], G["V"]["PULSES"])
    j = later[1:].index(later[0]) + 1
    assert j == 77
    before, after = initial[c], table[later[j]]
    assert before[0] == after[0] == 1
    assert before[1] == (10, 12) and after[1] == (6, 6)
    wanted = {rows[w][0]: w for w in (a, b, c)}
    # Use the returns only after all forecasts are made.
    observed = {}
    for pr, key, d in G["load"](m):
        if pr or key not in wanted:
            continue
        w = wanted[key]
        assert initial[w] == G["reading"](d, (4, 0, 0, 36, 36), 0)
        if w == c:
            assert after == G["reading"](d, (4, m, m, m // 2, m // 2), j)
        observed[w] = ["".join(map(str, bits[32:40])) for bits in d[0]]
    assert len(observed) == 3

    def counts(w):
        return " ".join(map(str, g["counts"](w)))

    def show(p):
        return ", ".join(str(2 if p & (1 << k) else 4) for k in (0, 1))

    def trips(data):
        return " and ".join(map(str, data[1]))

    frames = [
        frame(
            "Finish the outstanding jobs",
            "A adds two units each at 21 and 10. B adds one more at 8. Hold both sponsors on a copy of each release.",
            "8",
            "Stop after the 24th receipt from 19. Serve the six workers until they all refuse.",
            "In order 8, 21, 38, 23, 10, 3 the counts agree. Even sorting by individual outlet gives the same bill.",
            ("A · issues", counts(a[0])),
            ("B · issues", counts(b[0])),
            ("Total in each", sum(a[0])),
        ),
        frame(
            "Test the same two relays",
            "Give one unit to 8 and one to 23 on each stopped copy. Count until every worker refuses again.",
            "8 and 23",
            "Keep the new issues apart from the first bill. Discard the order within each stage.",
            "Now the worker counts differ. The service rule applied to the two sets of outlet counts predicts both periods.",
            ("A · issues", counts(a[1])),
            ("B · issues", counts(b[1])),
            ("A · periods at 19, 40", show(initial[a][0])),
            ("B · periods at 19, 40", show(initial[b][0])),
        ),
        frame(
            "Read the untouched clocks",
            "Return to both original releases without the extra payments.",
            "19 and 40",
            "Count one turn per three local issues. Write one for a return and zero for its absence over turns 33 to 40.",
            "Only 19 changes period. The readings agree with the prediction.",
            ("A · at 19", observed[a][0]),
            ("B · at 19", observed[b][0]),
            ("A · at 40", observed[a][1]),
            ("B · at 40", observed[b][1]),
        ),
        frame(
            "Predict a change with no period change",
            "In C put two extra units at 8 and one at 10. Read both bills at the same stop. Continue the untouched release.",
            "19",
            "Start with turn 36. Time two returned reports in turns at 19. Use the planned grants to forecast a later comparison.",
            "The two bills distinguish the opening from a later return of the same period label.",
            ("Opening periods", show(before[0])),
            ("First trips", trips(before)),
            ("Later operation", j),
            ("Predicted trips", trips(after)),
        ),
        frame(
            "Check the later reports",
            "Read both sponsor books after the response label has returned to its opening value.",
            "19 and 40",
            "Use local turns at each sponsor. The two trips are counted from the next two receipts at 19.",
            "Both periods persist. The change in report times agrees with the prediction. Waiting and travel are still combined.",
            ("Center turn", m * j + m // 2),
            ("Periods at 19, 40", show(after[0])),
            ("Returned trips", trips(after)),
        ),
    ]
    return [
        dict(
            id="stopped-sources",
            title="Can two untimed bills predict the clocks and return times?",
            rows=["OW-02", "OW-03", "OW-27"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Use three openings with the same 59-turn funding schedule. Make a separate copy at 8’s 24th receipt from 19.",
            scope="The test uses a supplied stop, two test units and the announced schedule. The bills distinguish rhythms but additive outlet prices fail as energy.",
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
        assert data == OUT.read_text()
    else:
        OUT.write_text(data)
