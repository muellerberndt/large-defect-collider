"""Replay the two questions after a grant outside observer 0's earlier record."""

import argparse
import json
from pathlib import Path
from runpy import run_path
from openwave_flight import frame
from openwave_local import LOCAL

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-late.json"
SOURCE = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/0171420e1db3ee0ea03ad3bc9bbea0967907e51a/model/candidate_laws/level_indexed_repair/"
    + LOCAL
    + "late/README.md"
)


def export(candidate):
    m = run_path(str(candidate / LOCAL / "late/check.py"))
    words = m["check"]()
    rows = json.loads(m["decompress"](m["PATH"].read_bytes()))
    start = rows[0]["before"]["entries"]
    assert start == 87718
    ref = words["B", False, 8, 0]
    marks = rows[0]["choices"][0]["trials"][0]["marks"]
    assert marks == [17270, 17273]

    def reading(k, site, rev=False):
        value = words[k, rev, site, 1][4]
        if value < 3:
            return f"Pays {(3, 5, 7)[value]}"
        return f"Gets from {(7, 5, 3)[value - 3] if rev else (3, 5, 7)[value - 3]}"

    def first_path(site):
        record = next(t for t in rows[0]["choices"] if t["site"] == site)
        word = bytes.fromhex(record["trials"][1]["words"][1])
        return f"Pays {rows[0]['near'][1][word[1]]}"

    who = "Observer 0"
    return [
        dict(
            id="late-choice",
            title="Can 0 detect a late choice with three units?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="On bounded Level 202, prepare B and add four units at 0. Once payments clear, give a unit to either 8 or 10 and let it clear. Start each question from a copy of that preparation.",
            scope="OW-03 clock control. The complete earlier record at 0 is fixed. The laboratory prepares the quiet start. Observer 0 uses local entries for the second grant. A detour explains the order effect. This leaves quantum coherence and physical frequency open.",
            frames=[
                frame(
                    "Make a late choice",
                    "The extra payment starts at 8 or 10. Its route misses 0 and 5.",
                    who,
                    "Through entry 87,718",
                    "Both choices leave the whole earlier book unchanged, including 0’s reports of 5.",
                    ("Earlier entries", f"{start:,}"),
                    ("New entries", 0),
                ),
                frame(
                    "Two then one",
                    "Give two units at 0. Add one after entry six of the question.",
                    who,
                    "Seven new entries",
                    "The complete replies match, including the two marks from 5.",
                    ("Issues", sum(v < 3 for v in ref)),
                    ("Receipts", sum(v >= 3 for v in ref)),
                    ("First mark", f"{marks[0]:,}"),
                    ("Second mark", f"{marks[1]:,}"),
                ),
                frame(
                    "One then two",
                    "On a separate copy give one unit, then two after the first issue. Observe entry five.",
                    who,
                    "Entry 87,723",
                    "The direction of payment tells 0 which site received the late grant. The total cost is unchanged.",
                    ("Grant at 8", reading("B", 8)),
                    ("Grant at 10", reading("B", 10)),
                ),
                frame(
                    "Check every channel",
                    "Finish both questions. Count payments to each neighbour and all replies.",
                    who,
                    "End of question · entry 7",
                    "The six channel counts agree across both sites and both questions. Order carries the difference.",
                    ("To 3, 5, 7", ", ".join(str(ref.count(v)) for v in range(3))),
                    ("From 3, 5, 7", ", ".join(str(ref.count(v)) for v in range(3, 6))),
                ),
                frame(
                    "Follow the return",
                    "After the experiment compare 3’s own entries. One route visits 10 before paying 0.",
                    "Observer 3",
                    "First issue of the question",
                    "The detour lets 0 pay 7 before both replies arrive. Otherwise the two replies arrive together.",
                    ("Grant at 8", first_path(8)),
                    ("Grant at 10", first_path(10)),
                ),
                frame(
                    "Reverse the test",
                    "On B reverse intake priority. Then repeat on preparation C with ten extra units at 0 and ordinary priority.",
                    who,
                    "Question entry 5",
                    "Reversing priority keeps the direction fixed. Changing preparation exchanges the answers for the two sites.",
                    ("B reversed · 8", reading("B", 8, True)),
                    ("B reversed · 10", reading("B", 10, True)),
                    ("C · 8", reading("C", 8)),
                    ("C · 10", reading("C", 10)),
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
