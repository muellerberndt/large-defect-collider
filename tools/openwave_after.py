"""Replay the last opportunity for six observers to recover how a trial began."""

import argparse
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_paired import FOLDER

REV = "3a4a16bfca755021b189b8fa6de21a098c57e314"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/AFTER.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-after.json"


def export(candidate):
    reader = run_path(str(candidate / FOLDER / "after.py"))
    with redirect_stdout(StringIO()):
        reader["check"]()
    pairs, quiet, test = reader["collect"]()

    def early(kind, n):
        return len({reader["signature"](test, pr, q, kind, n) for pr, q in quiet})

    def later(k):
        return len(
            {
                reader["alphabet"](pr, trial[k][1], 210)
                for pr, f, j, mode, tests in reader["R"]["read"]("fresh")[1]
                if (f, j) in pairs
                for trial in tests
            }
        )

    def example(policy):
        for side in pairs[reader["EXAMPLE"]]:
            raw, front, _, events = test[False, side[0], policy]
            w = bytes.fromhex(raw[0])
            turn = ([i for i, c in enumerate(w) if c >= 3][2] - 2) // 3
            mark = front[1][2]
            if policy == "five":
                code = 3 + reader["SLOTS"][False][8].index(3)
                incoming = next(r[2] for r in events[11][1] if r[0] == code)
                yield incoming, mark
            else:
                yield turn, mark

    (t, a), (u, b) = example("four")
    (x, c), (y, d) = example("five")
    assert t == u and c == d
    frames = [
        frame(
            "Probe immediately",
            "Grant three units at 8 on one copy and four at 23 on another. Use the same two probes on every opening.",
            "8 and 23",
            "At each relay compare the direction and local door of the first ten entries, then include one more.",
            "The last two tied pairs separate. The opening and receipt priority are absent from the readings.",
            ("Cases", len(quiet)),
            ("Distinct at ten", early("start", 10)),
            ("Distinct at eleven", early("start", 11)),
        ),
        frame(
            "Wait one receipt",
            "Repeat both probes. This time each relay waits for its first receipt before taking the extra units.",
            "8 and 23",
            "Compare eleven entries per relay on each copy again.",
            "Seven pairs per priority have lost every distinction the six outside observers can recover with these grants or any later ones.",
            ("Distinct", early("receipt", 11)),
            ("Receipt priorities", 2),
        ),
        frame(
            "A difference reaches 19",
            "Start 40 first. Compare 00100020 and 00100210. Give 21 one unit after its first issue and 8 one after its first receipt from 21.",
            "19",
            "Count a turn every three issues. On receipt three read the latest count carried from 40.",
            "Both copies deliver the same payment on the same turn. The carried count reveals which preparation was used.",
            ("Turn on both", t),
            ("First opening", a),
            ("Second opening", b),
        ),
        frame(
            "Spend both units later",
            "Give 8 both units when its receipt count reaches five. Compare the next payment from 3 before the marks merge.",
            "8 and 19",
            "Reconstruct the incoming count from 40 at 8. Read the retained count on receipt three at 19.",
            "Another payment brings the larger count in that intake. The incoming difference disappears from both sponsors’ records.",
            ("8 · first copy", x),
            ("8 · second copy", y),
            ("19 · both copies", c),
        ),
        frame(
            "What survives?",
            "On fresh copies, compare quiet trials with one unit given to 8 at the intake reaching receipt 93.",
            "8 and 23",
            "Read the first 210 signed entries at each relay. Keep 19 and 40 registered throughout.",
            "After five turns each, no grants chosen from the six outside journals can recover more cases. The sponsors’ marks and every future payment obey the same update.",
            ("Quiet", later(0)),
            ("Pulse at 8", later(1)),
            ("Pulse at 23 instead", later(2)),
        ),
    ]
    return [
        dict(
            id="grant-window",
            title="How long can a payment reveal the preparation?",
            rows=["OW-03"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Use 26 matched groups, two receipt priorities and 600 units per sponsor. The two prepared workers keep their books private.",
            scope="The bound covers retained journals and additive grants under fixed service order. A relay can briefly see extra distinctions on arrival before merging marks.",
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
