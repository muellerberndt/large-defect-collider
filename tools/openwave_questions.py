"""Replay a local phase reading and two tests of joint records."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_paired import FOLDER as EXCHANGE
from openwave_reflection import FOLDER as LATTICE, reader

BASE = "https://github.com/FloatingPragma/observer-patch-holography/blob/{rev}/model/candidate_laws/level_indexed_repair/"
PHASE = BASE.format(rev="f9bc104fd408642981531d9e0f34af9b6b1c4e68") + EXCHANGE
PAIRS = BASE.format(rev="0550dcd2e1253f828a4becd53eb7bcfcdf0bd6ed") + LATTICE
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-questions.json"


def series(items):
    return " ".join(map(str, items))


def phase(candidate):
    g = reader(candidate / EXCHANGE / "question.py")
    g["check"]()
    panel = g["records"]()

    def read(n):
        rows = [panel[False, 0, a, c, n] for a in (0, 1) for c in (0, 1)]
        result = []
        for row in rows:
            t = g["S"]["turns"](bytes.fromhex(row[6][0]))
            m = row[7][1]
            j = g["short"](t)
            assert j == 20
            result.append(
                (
                    t[j + 23] - t[j + 22],
                    m[j + 28] - m[j + 27],
                    t[j + 23],
                    *g["verify"](row)[-1],
                )
            )
        return list(zip(*result, strict=True)), len({r[8][-1] for r in rows})

    late, lc = read(132)
    early, ec = read(131)
    assert late[1] == early[1] and late[4] == early[4]
    return dict(
        id="one-more-receipt",
        title="Can one more receipt hide a phase change from 19?",
        rows=["OW-02", "OW-03"],
        source=PHASE + "/QUESTION.md",
        preparation="Bounded Level 202, seed 1486. Doors 01100010. Start 19 before 40. Read each row in order, direct hold, direct switch, via 3 hold, via 3 switch.",
        scope="Both questions recover the route on every trial, whatever the source bias. The earlier probe reads two bits. Classical memory suffices. The purchases measure affordable work.",
        frames=[
            frame(
                "Set the phase",
                "Give the first unit to 10 or route it through 3. At receipt 30 the two workers hold or switch. At 66 each spends four minus its own first expenditure.",
                "10",
                "Count receipts from paying 23 to paying 3. Check the gap at receipt 54.",
                "Each live neighbor still gets one payment per cycle. The switch changes the relative timing.",
                ("Direct · gaps", series([1, 3])),
                ("Via 3 · gaps", series([3, 1])),
                ("Total spent", 8),
            ),
            frame(
                "Wait 69 receipts",
                "At 8 find three consecutive groups of two arrivals. After 69 more receipts give 8 one unit at the end of the group.",
                "19",
                "Use the first one-turn gap as a reference. Check the gap 23 receipts later and the increase of the report from 40 after another five.",
                "A report increase of one means direct. At fixed route the entire journal agrees between hold and switch.",
                ("Gaps", series(late[0])),
                ("Report increases", series(late[1])),
                ("Different journals", lc),
            ),
            frame(
                "Wait 68 instead",
                "Use the same unit one receipt earlier in the rule. An intake can cross both thresholds together.",
                "19",
                "Keep the same two readings. The full record through receipt 43 agrees across all eight active preparations.",
                "A two-turn gap followed by a report increase of one identifies direct switch. Each pair of answers now identifies one preparation.",
                ("Gaps", series(early[0])),
                ("Report increases", series(early[1])),
                ("Different journals", ec),
            ),
            frame(
                "Try to buy more",
                "On separate copies stop after each reading. Let 19 keep paying until the first refusal.",
                "19",
                "Compare direct hold with direct switch on the 68-receipt rule.",
                "One earlier turn buys three extra issues. The difference disappears at the second reading. All seven schedules passed.",
                ("First turn dates", series(early[2][:2])),
                ("First purchases", series(early[3][:2])),
                ("Later purchases", series(early[4][:2])),
                ("Active trials", len(panel) // 2),
            ),
        ],
    )


def journals(candidate):
    g = reader(candidate / LATTICE / "journal_pairs.py")
    g["check"]()
    first = g["books"]()[False, 0]
    books = [first[i, 0, 0] for i in range(4)]

    def name(side, j):
        return series(["R" if pair[side][j - 1][0] == 3 else "I" for pair in books])

    marks = [[v for c, v in left if c == 3][31] for left, _ in books]
    counts, hits = g["audit"](first)
    return dict(
        id="two-journals",
        title="When do two journals determine the pair?",
        rows=["OW-03"],
        source=PAIRS + "/JOURNALS.md",
        preparation="Bounded Level 202, seed 1486. Open the first of four settings. The first command is hold, switch 19, switch 40 or switch both. Hold twice more.",
        scope="Fixed opening and priority. A local stop reads an existing record. The conclusion can change with different interventions or registrations.",
        frames=[
            frame(
                "Hide the counts",
                "Compare hold or switch 40 with switch 19 or switch both. Use each member of a pair equally.",
                "19 and 40",
                "At the indicated entry read receipt R or issue I, in preparation order.",
                "Both observers see one of each in either pair. Pool the books and the entries agree only in the first pair.",
                ("19 · entry 236", name(0, 236)),
                ("40 · entry 225", name(1, 225)),
            ),
            frame(
                "Restore the counts",
                "Register the same two observers on copies of all the trials.",
                "19",
                "Read the report from 40 at receipt 32.",
                "The report of 30 is unique to hold. Even before entry 236 this local record separates the distributions.",
                ("Reports", series(marks)),
                ("Hold only", marks[0]),
            ),
            frame(
                "Try every stop",
                "Branch each book at each first difference. At each pair of branches connect next entries seen together.",
                "19 and 40",
                "A cycle would allow two sets of weights with the same individual records and different joint readings.",
                "There is no cycle with the reports retained at any of the four openings. The separate paired experiment gives cycles on all 100 main comparisons.",
                ("19 · branches", counts[0]),
                ("40 · branches", counts[1]),
                ("Cycles", len(hits)),
            ),
        ],
    )


def odds(candidate):
    g = reader(candidate / LATTICE / "complement" / "odds.py")
    tables, control = g["main"]()
    forecast = g["predict"](*tables[:2])
    return dict(
        id="last-odds",
        title="What do two nearby payments predict farther along the ring?",
        rows=["OW-03"],
        source=PAIRS + "/complement/ODDS.md",
        preparation="Bounded Level 202, seed 1486. Stop both sponsors on copies. Let the workers finish. Each writes one for a final payment forward around the ring.",
        scope="These are retrospective spatial comparisons of equally weighted cases. The spacing counts workers. No physical time or energy unit is assumed.",
        frames=[
            frame(
                "Check one payment",
                "Keep the cases in which 8 paid 19 last. Follow 21, 38, 23, 10 and 3.",
                "21",
                "Compare with 38 and 23. Multiply counts 00 and 11 and divide by the product of 01 and 10.",
                "These two odds ratios fix the recurrence for longer comparisons on this path.",
                ("Kept", sum(tables[0])),
                ("With 38", forecast[0]),
                ("With 23", forecast[1]),
            ),
            frame(
                "Go farther",
                "Sum over the intermediate readings. The factors at each end cancel from the odds ratio.",
                "21",
                "Compare the forecasts with the recorded pairs at three and four steps.",
                "Both ratios agree. Fixing the final bit to zero or one also preserves the remaining ratios.",
                ("10 · predicted", forecast[2]),
                ("10 · observed", g["odds"](tables[2])),
                ("3 · predicted", forecast[3]),
                ("3 · observed", g["odds"](tables[3])),
            ),
            frame(
                "Keep every case",
                "Remove the condition on 8. Keep the same worker pair three steps apart.",
                "21 and 10",
                "Use the same four counts and the same ratio.",
                "The ratio falls below one. The earlier sign depended on the measured boundary payment.",
                ("Cases", sum(control)),
                ("With condition", forecast[2]),
                ("Without", g["odds"](control)),
            ),
        ],
    )


def export(candidate):
    return [phase(candidate), journals(candidate), odds(candidate)]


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
