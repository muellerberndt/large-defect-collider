"""Compare two round trips on 0's receipt clock after a late grant."""

from contextlib import redirect_stdout
from gzip import decompress
from hashlib import sha256
from io import StringIO
from itertools import accumulate
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

PATH = (
    "experiments/particle_identification/joint/field_probe_x/reversible_command/"
    "continuation/lattice/same_clock/peer/choice/trine/quarter/four/stream/local/late/"
)
FILES = {
    "clock/check.py": "52e8050c205350ec6916dce3dea6ba5ea2073da87f3a5028e063008eaca59779",
    "late.json.gz": "cdb88e434738bc61c8583d8ba9f4c539d87f4c7bb2286cefbb1666e57d91ce98",
}


def trip(candidate: Path, source: str) -> dict:
    """Audit both preparations and compare 0's first trips through 3 and 5."""
    folder = candidate / PATH
    for name, digest in FILES.items():
        assert sha256((folder / name).read_bytes()).hexdigest() == digest, name
    test = run_path(str(folder / "clock/check.py"))
    rows = json.loads(decompress((folder / "late.json.gz").read_bytes()))
    panels = {}
    for row in rows:
        if row["key"] not in ("B", "C"):
            continue
        with redirect_stdout(StringIO()):
            test["audit"](row)
        paths = {}
        for choice in row["choices"]:
            ref, changed = choice["trials"]
            detour = test["word"](row, changed, 3)[1] == ("-", 10)
            paths[detour] = choice
        trials = [ref, paths[True]["trials"][1], paths[False]["trials"][1]]
        books = [test["word"](row, trial, 0) for trial in trials]
        dates = [list(accumulate(int(s == "+") for s, _ in w)) for w in books]
        readings = [
            tuple(t[w.index(("+", i))] - t[w.index(("-", i))] for i in (3, 5))
            for w, t in zip(books, dates, strict=True)
        ]
        changes, gap, direct_gap = test["compare"](books, dates)
        assert readings[0] == (1, 1)
        assert tuple(v - 1 for pair in readings[1:] for v in pair) == changes
        marks = [trial["report"]["direct"][2] for trial in trials]
        assert marks[1] == marks[2]
        sites = (paths[True]["site"], paths[False]["site"])
        panels[row["key"], row["reverse"]] = readings, gap, direct_gap, marks, sites

    readings, gap, direct_gap, marks, sites = panels["B", False]
    for rev in (False, True):
        assert panels["C", rev][:3] == panels["B", rev][:3]
        assert panels["C", rev][-1] == sites[::-1]
    ref, detour, direct = readings
    who, clock = "Observer 0", "Receipt ticks from first issue to reply"
    return dict(
        id="trip-change",
        title="Do both return times survive a change of question?",
        rows=["OW-03", "OW-27"],
        source=source + PATH + "clock/README.md",
        preparation="On bounded Level 202, seed 1478, prepare B and give 0 four units. After clearing, give one unit to 8 or 10. Let it clear and ask each question on a separate copy.",
        scope="OW-03 and OW-27 clock control. The laboratory supplies the grants. Fixed contact delays and fixed rates with handling determined by payment order alone fail on 0’s receipt clock. Waiting and travel remain unresolved.",
        frames=[
            frame(
                "Two then one",
                "Give 0 two units, then one after the sixth entry.",
                who,
                clock,
                "Each receipt adds one tick. Observer 0 hears from 3 before paying 5. Both late sites give the same readings.",
                ("Through 3", ref[0]),
                ("Through 5", ref[1]),
            ),
            frame(
                "One then two",
                f"Use the late grant at {sites[0]}. Give 0 one unit, then two after its first issue.",
                who,
                clock,
                "Observer 3 pays 10 before replying. Observer 0 hears from 5, pays 7 and then hears from 3.",
                ("Through 3", detour[0]),
                ("Through 5", detour[1]),
            ),
            frame(
                "Take the direct path",
                f"Repeat one then two with the late grant at {sites[1]}.",
                who,
                clock,
                "Observer 3 replies directly. Both payments reach 0 in one intake. Ordinary priority records 3 first.",
                ("Through 3", direct[0]),
                ("Through 5", direct[1]),
            ),
            frame(
                "Compare the changes",
                "Keep the late site fixed while switching questions. The payment order at 3 and 5 stays fixed.",
                who,
                "Extra receipt ticks on the second question",
                "A rule that keeps every round trip fixed predicts four zeros. One trip changes on each path.",
                ("Detour · 3", detour[0] - ref[0]),
                ("Detour · 5", detour[1] - ref[1]),
                ("Direct · 3", direct[0] - ref[0]),
                ("Direct · 5", direct[1] - ref[1]),
            ),
            frame(
                "Check the extra mark",
                "Read the credit that 5 receives from 0 on the two questions.",
                "Observer 5",
                "Credit of 0 on its payment to 5",
                "The mark changes the same way at both sites. Only the direct path gains a tick through 5.",
                ("Two then one", f"{marks[0]:,}"),
                ("One then two", f"{marks[1]:,}"),
            ),
            frame(
                "Reverse priority",
                "Read 5 first when both replies share an intake. Repeat on C, where the two sites exchange roles.",
                who,
                "Return from 3 minus return from 5 · one then two",
                "Only the direct gap changes sign. Under reversed priority the gap alone misses the payment to 7 between the detour replies.",
                ("Detour · ordinary", gap),
                ("Direct · ordinary", direct_gap),
                ("Detour · reversed", panels["B", True][1]),
                ("Direct · reversed", panels["B", True][2]),
            ),
        ],
    )
