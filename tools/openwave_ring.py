"""Replay the work and clock comparison on the free six-observer ring."""

from contextlib import redirect_stdout
from hashlib import sha256
from io import StringIO
from pathlib import Path
from runpy import run_path

import numpy as np

from openwave_flight import frame

PATH = (
    "experiments/particle_identification/joint/field_probe_x/reversible_command/"
    "continuation/lattice/same_clock/real_time/free/"
)
LOOP = "openRSI/community/loop/"
FILES = {
    PATH
    + "check.py": "462a2df76211a36f5cf88c411391af49841c1febf3c8aadd79ebd8a20283b221",
    LOOP
    + "read.py": "9ff57665f71d555c3e573e80903b73a09d1467df966f16b582934ac1a1fcec8d",
    LOOP
    + "orders.json": "8de7e3c042607f423379c412a4ae099a5b8edeb41add80557cf1884c20add4e1",
    LOOP
    + "reports.gz": "a09fe8b570ef7f5bb6139a6367756b4474edea4ca71824c6252f8d3ce946ae67",
}


def ring(candidate: Path, source: str) -> dict:
    """Check the archived predictions before presenting the two clock readings."""
    for name, digest in FILES.items():
        assert sha256((candidate / name).read_bytes()).hexdigest() == digest, name
    test = run_path(str(candidate / PATH / "check.py"))
    doors, slots, records = test["R"]["chart"]()
    work = test["work"](doors, records)
    n, m = test["N"], 3 * work[0]
    with redirect_stdout(StringIO()):
        inlet, local = test["compare"](doors, slots, records, work)
        _, peaks = test["dynamics"](inlet, n)
        _, other = test["dynamics"](local, m)
    edges = {abs(work[i] - work[(i + 1) % 6]) for i in range(6)}
    assert len(edges) == 6 and set(peaks[:6]) == edges
    main = abs(work[1] - work[2])
    moving = abs(work[0] - work[5])
    assert main == peaks[0] == other[0]
    assert set(other[:6]) == (edges - {moving}) | {work[0] + work[1]}
    before, after = [int(np.flatnonzero(p == moving)[0]) + 1 for p in (peaks, other)]
    x, y = inlet[:n], inlet[1 : n + 1]
    forward = int(np.count_nonzero((x == 9) & (y == 4)))
    backward = int(np.count_nonzero((x == 4) & (y == 9)))
    assert forward != backward
    clock = "Observer 0 · receipts from 7"
    return dict(
        id="work-ring",
        title="Can observer 0 predict a rhythm from work measurements?",
        rows=["OW-02", "OW-03"],
        preparation="On bounded Level 202, observer 2 starts with 76 million extra units. The contact map, door orders and one report of 15 last doors fix the sequence. The laboratory buys work on separate copies.",
        scope="OW-02 and OW-03 concern rest energy and a stable clock signal. The same map fixes the turn counts. The peak ranks change with the clock. No excitation energy follows from this periodic signal.",
        source=source + PATH + "README.md",
        frames=[
            frame(
                "Read the ring",
                "Follow the ring through 0, 3, 10, 25, 12 and 5. Each scores its last payment +1 forward, −1 backward or 0 off the ring.",
                "Six observers",
                f"From receipt {test['R']['SKIP'] + 1} at 0 from 7",
                "The observers add their six scores and square the sum at each mark.",
                ("First six readings", ", ".join(map(str, inlet[:6]))),
            ),
            frame(
                "Measure work",
                "On two settled copies the laboratory buys different amounts of work at 0. Each observer counts the extra payments through one door.",
                "Observers 3 and 10",
                "After both purchases clear",
                "Subtract the two neighbours’ counts. Look for that many cycles in one repeat of the ring record.",
                ("At 3", f"{work[1]:,}"),
                ("At 10", f"{work[2]:,}"),
                ("Difference", f"{main:,}"),
            ),
            frame(
                "Find the rhythm",
                "The original release continues without the purchases.",
                "Observer 0",
                clock,
                "The strongest rhythm matches that difference. All six leading peaks match the six neighbouring work differences.",
                ("Marks per repeat", f"{n:,}"),
                ("Strongest · cycles", f"{peaks[0]:,}"),
                ("Matching peaks", f"{len(edges)} of 6"),
            ),
            frame(
                "Count every receipt",
                "Keep the same payments. Include returns to 0 from both sides of the ring.",
                "Observer 0",
                "All receipts at 0",
                "The strongest rhythm keeps its place. The difference between 0 and 5 falls down the ranking.",
                ("Marks per repeat", f"{m:,}"),
                ("Cycles at 0 and 5", f"{moving:,}"),
                ("Rank using 7", before),
                ("Rank using all", after),
            ),
            frame(
                "Check the order",
                "Compare consecutive squared scores through one full repeat.",
                "Observer 0",
                clock,
                "A fall from 9 to 4 occurs more often than the reverse. This repeating record has a detectable time direction.",
                ("9 then 4", f"{forward:,}"),
                ("4 then 9", f"{backward:,}"),
            ),
        ],
    )
