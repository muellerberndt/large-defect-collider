"""Replay two paid questions, their joint reading and two clock controls."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_trip import trip, PATH
from openwave_transfer import transfer

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-joint.json"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/b8e467db5f426f347c5bc76a68f66bfdc011918b/model/candidate_laws/level_indexed_repair/"
WHO = "Observer 0"


def pair(folder, waits):
    m = run_path(str(folder / "pair" / "check.py"))
    readings = m["check"]()

    def report(index, entries):
        return [
            (
                code,
                "".join(
                    "1" if readings[False, i][index][j - 1] >= 3 else "0"
                    for j in entries
                ),
            )
            for i, code in enumerate(("19 + 19", "19 + 29", "19 + 23", "23 + 14"))
        ]

    joint = report(3, [2, 5])
    assert joint == [
        (a, b + d)
        for (a, b), (_, d) in zip(report(6, [2]), report(5, [4]), strict=True)
    ] and [v for _, v in joint] == ["00", "01", "10", "11"]
    w = readings[False, 0][3]
    a = waits["A0"]
    timing = []
    for d, e in ((0, 0), (0, 2), (2, 0), (2, 4)):
        (trial,) = (
            t for t in a[0]["tests"] if (t["plan"][1][1], t["plan"][2][1]) == (d, e)
        )
        timing.append(
            (f"{d} then {e}", "".join(str(int(trial["word"][j] >= 3)) for j in (1, 4)))
        )
    together = []
    for row, (name, bits) in zip(a, joint, strict=True):
        word = row["single"]["word"]
        code = f"{int(word[3] >= 3)}{int(word[6] < 3)}"
        assert code == bits
        together.append((name, code))
    return dict(
        id="two-bits-local",
        title="Can 0 read two answers in one experiment?",
        rows=["OW-03"],
        source=SOURCE + PATH + "pair/README.md",
        preparation="Use A on bounded Level 202. Before questioning, supply one unit at each listed site and let payments clear. The pair 19 + 19 gives both to 19. Observer 0 counts its own entries. In the split trials a payment out means 0 and a receipt means 1.",
        scope="OW-03 clock control. Three units suffice with immediate grants. Four together work even with unknown waits. With no extra preparation label, a single qubit cannot represent four perfectly distinguishable replies. Classical routing explains this result. No physical frequency is assigned.",
        frames=[
            frame(
                "A common start",
                "Keep the late sites hidden from 0. Give 0 one unit and compare the entire reply, including reports from 5.",
                WHO,
                "After 87,706 earlier entries",
                "The four choices have the same local past. One unit still leaves them indistinguishable.",
                ("New entries", len(readings[False, 0][4])),
                ("Different replies", len({readings[False, i][4] for i in range(4)})),
            ),
            frame(
                "Ask for X",
                "On separate copies, give one unit at 0 and another immediately after its first issue.",
                WHO,
                "New entry 2",
                "Each answer leaves two possible preparations. Even the complete reply gives just this bit.",
                *report(6, [2]),
            ),
            frame(
                "Ask for Y",
                "Give the same two units together.",
                WHO,
                "New entry 4",
                "The four sites now group differently. Either value of X can go with either value of Y.",
                *report(5, [4]),
            ),
            frame(
                "Ask both",
                "Supply single units at the start and immediately after entries one and four. Read the direction of payments two and five.",
                WHO,
                "New entries 2 and 5",
                "All four answers are distinct on one continuing book. The two questions can be read together.",
                *joint,
            ),
            frame(
                "Count the channels",
                "Finish the seven entries and compare the six channel counts across the four copies.",
                WHO,
                "New entry 7",
                "Every channel total agrees. Reversing receipt priority also preserves both answers.",
                ("To 3, 5, 7", ", ".join(str(w.count(i)) for i in range(3))),
                ("From 3, 5, 7", ", ".join(str(w.count(i)) for i in range(3, 6))),
            ),
            frame(
                "Check the cheaper options",
                "With two units, try both together and all five stops after a single unit.",
                WHO,
                "All six schedules",
                "No two-unit schedule identifies all four choices. Three suffice with immediate grants.",
                (
                    "Best two-unit split",
                    max(
                        len({readings[False, i][q] for i in range(4)})
                        for q in range(5, 11)
                    ),
                ),
                ("Three-unit split", len(set(v for _, v in joint))),
            ),
            frame(
                "Keep the same sites",
                "Stay on 19 + 19. Delay the second and third grants by the listed numbers of half-visits with no new entry at 0.",
                WHO,
                "Same grant entries 1 and 4",
                "The same preparation reproduces all four answers. The grant entries alone cannot certify the timing.",
                *timing,
            ),
            frame(
                "Allow feedback",
                "Compare 19 + 19 and 19 + 23. Allow up to two silent half-visits before admitting a grant. Try every next funding decision through three units.",
                WHO,
                "Every affordable local stop",
                "Two possible histories keep every available answer identical, even if 0 adapts the next grant to earlier replies.",
                ("Matched funding logs", len(a[0]["policies"])),
                (
                    "Different replies",
                    sum(
                        x["word"] != y["word"]
                        for x, y in zip(a[0]["policies"], a[2]["policies"], strict=True)
                    ),
                ),
            ),
            frame(
                "Remove the split",
                "Give four units at once. For X record 1 if entry four is a receipt. For Y record 1 if entry seven is a payment out.",
                WHO,
                "New entries 4 and 7",
                "Both answers return without a timing signal. Every channel count still agrees across all four preparations.",
                *together,
            ),
        ],
    )


def repeat(folder, waits):
    m = run_path(str(folder / "again" / "check.py"))
    data = m["check"]()
    b = data["B", False]
    x, y = b
    assert x["follow"][0]["words"][0][:14] == y["follow"][0]["words"][0][:14]

    def outcome(t):
        return (
            "Receives" if bytes.fromhex(t["follow"][0]["words"][0])[11] >= 3 else "Pays"
        )

    block = x["joint"][0]
    before, after = block[0]["begin"], block[1]["begin"]
    delta = [j - i for i, j in zip(before["credit"], after["credit"], strict=True)]
    c = data["C", False]
    detour, direct = waits["B0"]
    delayed = next(t for t in detour if t["plan"][1][1] == 2)
    assert delayed["word"][:7] == direct[0]["word"][:7]

    def direction(t):
        return "Receives" if t["word"][11] >= 3 else "Pays"

    def count(options):
        return len({v["follow"][options]["words"][0] for v in c})

    return dict(
        id="repeat-replies",
        title="Can 0 recover the other answer without a new copy?",
        rows=["OW-03"],
        source=SOURCE + PATH + "again/README.md",
        preparation="On preparation B, give one extra unit to 8 or 10. Give 0 two units, then one after six local entries. Keep the same release and every earlier payment.",
        scope="OW-03 clock control. The local test needs no completion signal between grants. Restoring all routes uses distributed grants and laboratory clearance. Repeating the answers leaves the earlier history intact.",
        frames=[
            frame(
                "Finish the reference",
                "Give the third unit after 0’s sixth entry. Keep the seven new entries.",
                WHO,
                "Entry 7",
                "Neither payment order nor the reports of 5 separate the two sites yet.",
                ("Possible sites", len(b)),
                ("Different replies", 1),
            ),
            frame(
                "Continue at 0",
                "Add three units immediately after entry seven. Compare the direction at twelve.",
                WHO,
                "Entry 12",
                "Reverse this direction to predict entry five on the alternative question, one unit then two.",
                ("Grant at 8", outcome(x)),
                ("Grant at 10", outcome(y)),
            ),
            frame(
                "Move the trigger",
                "On B give the third unit at entry two. Let two silent half-visits pass on the route from 8. Act immediately on the route from 10. Again give three more units at seven.",
                WHO,
                "Identical through entry 7",
                "Entry twelve still separates the two sites. Its direction survives all tested waits at both grants.",
                ("Grant at 8", direction(delayed)),
                ("Grant at 10", direction(direct[0])),
                ("Timing trials on B", len(detour) + len(direct)),
            ),
            frame(
                "Try less",
                "On preparation C try one extra, two together and one followed by one after the next entry.",
                WHO,
                "All local replies after entry 7",
                "With two extra units or fewer these trials at 0 leave both sites possible.",
                ("One unit", f"{count(1)} reply"),
                ("Two together", f"{count(2)} reply"),
                ("One then one", f"{count(3)} reply"),
            ),
            frame(
                "Restore the routes",
                "On a different trial supply one unit at a time at the listed stations. Wait for clearance between grants.",
                WHO,
                "Before asking the second question",
                "The original routes return. Both clocks have advanced. The full second reply matches after these clock shifts.",
                ("Extra units", len(block[1]["turns"])),
                ("Receipts at 0", delta[0]),
                ("Receipts at 5", delta[1]),
            ),
            frame(
                "Move one grant",
                "Keep the total fixed and give 0 its unit sooner in the restoration on B.",
                WHO,
                "Acknowledgment before the second question",
                "The next ordinary payments still agree. One retained acknowledgment changes by a tick.",
                ("Original order", f"{after['direct'][2]:,}"),
                ("Earlier grant", f"{x['control'][1]['begin']['direct'][2]:,}"),
            ),
        ],
    )


def export(candidate):
    folder = candidate / PATH
    names = sorted(
        p
        for d in ("pair", "again")
        for p in (folder / d).iterdir()
        if p.suffix in {".py", ".gz"}
    )
    assert (
        sha256(b"".join(sha256(p.read_bytes()).digest() for p in names)).hexdigest()
        == "06b87b375163b25a2970dfd2100cb0cc26fea34286433e2b4f5fa58f39f01fcd"
    )
    waits = run_path(str(folder / "waits.py"))["check"]()
    return [
        pair(folder, waits),
        repeat(folder, waits),
        trip(candidate, SOURCE),
        transfer(candidate, SOURCE),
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
