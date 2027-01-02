"""Trace a one-grant change on the two clocks of a free continuation."""

import argparse
from gzip import decompress
from itertools import product
import json
from pathlib import Path

from openwave_flight import frame
from openwave_joint_bill import FOLDER
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "606427927ae2c52fc0e8dfa234a04cac0cff4020"
PATH = FOLDER / "extended/forecast/transfer"
ROOT = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-next-receipt.json"
)
B, C, U, W, P, S = 65178, 65183, 65180, 65173, 65157, 65171
OTHER, RIGHT, V = 65158, 65153, 64128


def export(candidate):
    lab = reader(candidate / PATH / "read.py")
    counts = lab["audit"]()
    assert counts == {
        (label, free, result, 1 - result): 128
        for label in ("free", "funded", "opposite")
        for free in (0, 1)
        for result in (int(free or label == "funded"),)
    }
    calendar = FOLDER.parent / "dates"
    reader(candidate / calendar / "read.py")["dates"]()
    archive = json.loads(decompress(lab["LAB"]["FILE"].read_bytes()))
    assert len(archive) == 128
    assert {row[2] for row in archive} == {
        "-" + x + y for x, y in product("-fob", repeat=2)
    }
    raw = lab["Q"]["load"]()
    _, readers, rings, chart, _ = lab["Q"]["LAB"]["layout"](202)
    cuts = {
        key: marks[0][0]
        for n, scan, key, _, marks in lab["LAB"]["openings"]()
        if n == 202 and scan == 0
    }

    def inspect(key, grant):
        (row,) = [r for r in archive if r[:4] == [202, 0, key, 1]]
        (changes,) = [d for g, _, d in row[-1] if g == grant]
        free, _ = lab["Q"]["validate_release"](chart, rings, key, raw["202/0"][key])
        before = lab["CHECK"](chart, free, cuts[key], readers[1], 1)
        steps = [lab["frame"](chart, block) for block in changes]
        books = {v: before[v] + b"".join(step[v] for step in steps) for v in chart}

        def contact(v, i, incoming=True):
            return lab["contacts"](chart, steps[i], v, incoming)

        def ticket(x, y, i):
            door = chart[x][0].index(y)
            assert y in contact(x, i, False) and x in contact(y, i)
            return payment(chart, books, x, y, before[x].count(door) + 1)

        early = grant == B or key == "-o-"
        assert contact(B, 0, False) == ((W, C) if early else (W,))
        assert contact(U, 1) == ((C, S) if early else (S,))
        assert contact(U, 3) == ((P,) if early else (C, P))
        assert (RIGHT in contact(V, 1)) == (grant == OTHER)
        assert (RIGHT in contact(V, 3)) == (grant != OTHER)
        return [ticket(B, C, 0 if early else 2), ticket(C, U, 1 if early else 3)]

    original = inspect("---", None)
    route = inspect("---", B)
    assert original == inspect("---", OTHER)
    assert all(
        x["ordinal"] == y["ordinal"] for x, y in zip(original, route, strict=True)
    )
    assert original[-1]["receiveEntry"] > route[-1]["receiveEntry"]
    inspect("-o-", None)  # An early relay in the unmodified clock archive.

    frames = [
        frame(
            "Watch two receipts",
            "On the bounded Level 202 patch, use no launch and the first scan. Take three copies after U’s first intake with a payment from P. Buy no jobs.",
            "U · 65180",
            "U next hears S (65171), then P (65157). Its own payments separate these intakes. When does companion C (65183) also pay?",
            "On the untouched copy C misses the first intake and joins the second.",
            ("Next intake", "S alone"),
            ("Following intake", "C and P"),
            ("C’s receipt at U · entry", original[-1]["receiveEntry"]),
        ),
        frame(
            "Give B one grant",
            "Give station B one additional grant and resume ordinary service. B pays 65173 as before. It can now pay C as well.",
            "B · 65178 and C · 65183",
            "C receives the extra payment and can reach U in its next issues. Open Matched payments to follow both transfers.",
            "U now hears C with S. P arrives alone. U records the same numbered payment from C one intake earlier.",
            ("B pays C · entry", route[0]["sendEntry"]),
            ("C receives · entry", route[0]["receiveEntry"]),
            ("C pays U · entry", route[1]["sendEntry"]),
            ("U receives · entry", route[1]["receiveEntry"]),
        ),
        frame(
            "Move the grant",
            "On the third copy fund 65158 instead. Its second payment reaches 65153, the companion of reader 64128.",
            "U · 65180 and reader 64128",
            "Compare which intake includes each companion. Each reader hears its companion once across the two marks.",
            "Changing the funded station changes which reader gets the earlier payment. Counting both intakes together hides the difference.",
            ("Fund B · U", "First"),
            ("Fund B · 64128", "Second"),
            ("Fund 65158 · U", "Second"),
            ("Fund 65158 · 64128", "First"),
        ),
        frame(
            "Repeat on both levels",
            "Vary the centre and right launches across 16 settings. Test first and last stops on the bounded patch and whole Level 5 sphere, with both scans.",
            "Two readers · 128 stops",
            "At each stop compare each funded reader with its untouched copy. Check the other reader on the same trial.",
            "All 128 late payments move forward. All 128 early ones stay early. The next intake was forecast. The following one was checked afterwards.",
            ("Next · absent to present", 128),
            ("Following · present to absent", 128),
            ("Other reader unchanged", "256 of 256"),
            ("Copies", 384),
        ),
        frame(
            "Which route is timed?",
            "Use a different, untouched Level 202 release with only the centre launched in the opposite phase. B already pays C early here.",
            "B → C → U · free copy only",
            "Let T be the interval between U’s primary marks. Use the blank calibration with a shared date per intake, repeatable handling and flight, and fixed station offsets.",
            "The two corrected intake gaps each span a quarter period, including handling. No independent timing check dates the copy with the added grant.",
            ("B’s intake", "0"),
            ("C’s intake", "T/4"),
            ("U’s intake", "T/2"),
        ),
    ]
    source = f"{ROOT}/{PATH}"
    frames[0]["source"] = source + "/PLAN.md"
    frames[-1]["source"] = f"{ROOT}/{calendar}/README.md"
    return [
        dict(
            id="next-receipt",
            rows=["OW-03", "OW-30"],
            title="Can one grant move a payment to the earlier intake?",
            source=source + "/README.md",
            preparation="Stop on a local receipt. Give one supplier one grant, then let ordinary payments resume without further instructions.",
            scope="OW-03 and OW-30 need a way to follow a phase change. This test identifies a controllable payment route. It does not establish a free matter frequency or wave speed.",
            frames=frames,
            payments=route,
            paymentsLabel="No launch, bounded Level 202, first stop. Fund 65178 and follow its payment to 65183 and the reply to 65180.",
        )
    ]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    raw = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert OUT.read_text() == raw
    else:
        OUT.write_text(raw)
