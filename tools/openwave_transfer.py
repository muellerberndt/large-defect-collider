"""Replay the positive transfer bound on observer 8’s later receipts."""

from contextlib import redirect_stdout
from gzip import decompress
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame
from openwave_pitch import FILES as PITCH_FILES, PATH as PITCH

PATH = PITCH + "transfer/"
FILES = {
    **PITCH_FILES,
    PATH
    + "check.py": "8cd27af6ab0105b311b620fb63691daf3030b0b88755e9bdec52505250b371b3",
}


def transfer(candidate: Path, source: str) -> dict:
    """Verify all releases and follow the two unmodified seed 1486 settings."""
    for name, digest in FILES.items():
        assert sha256((candidate / name).read_bytes()).hexdigest() == digest, name
    test = run_path(str(candidate / PATH / "check.py"))
    with redirect_stdout(StringIO()):
        test["main"]()
    rows = json.loads(decompress((candidate / PITCH / "free.json.gz").read_bytes()))
    old, new = [
        r
        for r in rows
        if r["level"] == 202
        and r["seed"] == 1486
        and not r["start"]
        and not r["priority"]
    ]
    assert old["sites"][1] == new["sites"][1] == 8
    d = test["signed"](old, 40)
    e = test["signed"](new, 51)

    def sample(first, count):
        left = test["moments"](d, 40, first, count)
        right = test["moments"](e, 51, first, count)
        return [(a + b) / 2 for a, b in zip(left, right, strict=True)]

    def display(value):
        return f"{float(value):.4f}"

    early = sample(65, 4)
    minimum = test["forecast"](early)
    later = sample(609, 39)
    assert early == later[:4] and later[4] < minimum
    assert min(later[17], later[20]) > later[3]
    assert later[1] + later[38] == later[18] + later[21]
    who = "Observer 8"
    return dict(
        id="positive-transfer",
        title="Does a short fit predict the next correlation at 8?",
        rows=["OW-03", "OW-30"],
        preparation="On bounded Level 202 at seed 1486, sponsor 19 funds two copies. Only the second lets 23 exchange payments with 40. Observer 8 counts each intake with one sponsor receipt as a mark.",
        scope="The grouping was chosen after inspecting the cycles. The test rules out positive decay rates for this reading. A self-starting clock (OW-03) and the relation between frequency and wavelength for free matter (OW-30) remain open.",
        source=source + PATH + "README.md",
        frames=[
            frame(
                "Group two marks",
                "Keep the same opening doors on both copies. At each intake subtract right receipts from left.",
                who,
                "Original copy · marks 65 and 66",
                "Add two consecutive differences to get one reading. For the next sample advance six marks.",
                ("Mark 65", d[64]),
                ("Mark 66", d[65]),
                ("Sum", d[64] + d[65]),
            ),
            frame(
                "Fit four readings",
                "Multiply readings separated by zero to three sample steps. Average over one repeat of starting marks per copy and give each copy equal weight.",
                who,
                "Marks 65 to 134",
                "Two decaying signals with positive weights fit these four correlations exactly.",
                *((f"Lag {i}", display(v)) for i, v in enumerate(early)),
            ),
            frame(
                "Set a lower bound",
                "Keep the four correlations fixed. Allow any number of decay rates with positive weights.",
                who,
                "Lag 4 · 24 marks apart",
                "The next correlation must reach this minimum. Adding more rates cannot lower it.",
                ("Minimum", display(minimum)),
            ),
            frame(
                "Open later receipts",
                "Move to a separate stretch of the same books. Keep the grouping and weights fixed.",
                who,
                "Marks 609 to 684",
                "All four earlier correlations repeat exactly. The fifth falls below the bound.",
                ("Minimum", display(minimum)),
                ("Measured", display(later[4])),
                ("Shortfall", display(minimum - later[4])),
            ),
            frame(
                "Watch the return",
                "Sampling every six marks brings the two records back to their starting positions after 20 and 17 steps respectively.",
                who,
                "Marks 609 to 888",
                "Both later correlations rise above lag 3. The same rises occur on all tested pairs across Level 2 and bounded Level 202.",
                ("Lag 3", display(later[3])),
                ("Lag 17", display(later[17])),
                ("Lag 20", display(later[20])),
                ("Pairs checked", len(rows) // 2),
            ),
        ],
    )
