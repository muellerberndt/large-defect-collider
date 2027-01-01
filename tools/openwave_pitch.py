"""Replay the signed rhythm and its sign-blind control on observer 8's clock."""

from contextlib import redirect_stdout
from gzip import decompress
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

THREE = "experiments/tidal_shape/reply_area/three/"
RING = THREE + "echo/ring/"
PATH = RING + "pitch/"
FILES = {
    THREE
    + "read.py": "5668da3c0f512e9a39a1bc6bea800e7555e49e8e81a1b61e8380667c685c4da2",
    THREE
    + "local.py": "f9be443617c0e4de3fc5e3eea6489325c6f8c39a87d92afab0171c6ca8b09550",
    RING
    + "read.py": "4abc05646e1a526ffcc3c2ef64d2aad74ea2c3a6ea96134dc9fe95916322f292",
    RING
    + "books.json.gz": "2a54f0afd4a8b4095cda0312f7c4fa177a2fac5309ac06a07c52a16164c1e20f",
    PATH
    + "check.py": "3071789bc9e7cda6aa0b2a851570f47775e8f572f14056fff6a3a51a82adc1ed",
    PATH
    + "free.json.gz": "6304cff1bc4c39bf7a3b144baf80889f54bdc6814cdf5dc665f1e20c2b697926",
}


def pitch(candidate: Path, source: str) -> dict:
    """Recheck the books, then compare both detectors on exactly the same marks."""
    for name, digest in FILES.items():
        assert sha256((candidate / name).read_bytes()).hexdigest() == digest, name
    folder = candidate / PATH
    test = run_path(str(folder / "check.py"))
    path = folder / "free.json.gz"
    with redirect_stdout(StringIO()):
        maps = test["all_openings"]()
        test["panel"](folder.parent / "books.json.gz", 256, maps)
        test["panel"](path, 960, maps)
    rows = json.loads(decompress(path.read_bytes()))
    predict = test["predict"]
    trials = {}
    for a, b in zip(rows[::2], rows[1::2], strict=True):
        key = (a["level"], a["priority"], a["seed"], a["start"])
        old, new = (test["native"](row, 960)[0] for row in (a, b))
        assert key not in trials and a["sites"][1] == b["sites"][1] == 8
        trials[key] = old, new, test["modes"](old), test["modes"](new)

    old, new, (k, q), (observed, control) = trials[202, False, 1486, ""]
    _, _, (high, _), (changed, _) = trials[202, False, 1485, "00000110"]
    assert predict(k) == observed and predict(q) != control
    assert predict(high) == changed
    hits = [
        sum(predict(a[i]) == b[i] for _, _, a, b in trials.values()) for i in (0, 1)
    ]
    assert hits == [16, 10]
    who = "Observer 8"
    return dict(
        id="signed-rhythm",
        title="Can 8 predict a new rhythm from the old one?",
        rows=["OW-03", "OW-27"],
        preparation="On bounded Level 202, sponsor 19 starts with 3,000 extra units. Observer 8 counts left and right payments on two paths to 23. Each mark closes an intake with one sponsor receipt.",
        scope="OW-03 and OW-27 clock control. Changing one return path can shift the measured frequency. The laboratory supplies the funding, door orders and repeat lengths. Cycles per intake alone establish neither a particle energy nor gravitational time dilation.",
        source=source + PATH + "README.md",
        frames=[
            frame(
                "Keep the sign",
                "At seed 1486 the spare door at 23 leads to collection.",
                who,
                "Intakes 65 to 72",
                "Subtract right receipts from left. A plus means only the left side paid, a minus only the right. Zero means a tie.",
                ("First eight", " ".join("0+−"[v] for v in old[:8])),
            ),
            frame(
                "Make a forecast",
                "Plan a second copy where 23 and a new worker at 40 can pay each other.",
                who,
                f"Original intakes 65 to {64 + len(old)}",
                "Find the strongest rhythm. For the longer repeat, predict the nearest whole number of cycles at that rate.",
                ("Original marks", len(old)),
                ("Strongest · cycles", k),
                ("New marks", len(new)),
                ("Forecast · cycles", predict(k)),
            ),
            frame(
                "Check the return",
                "Connect 40 and keep every shared worker’s starting door fixed.",
                who,
                f"New intakes 65 to {64 + len(new)}",
                "The strongest rhythm lands on the predicted count. The two rates are close, though unequal.",
                ("Old cycles per mark", f"{k}/{len(old)}"),
                ("New cycles per mark", f"{observed}/{len(new)}"),
            ),
            frame(
                "Erase the sign",
                "Use the very same receipts on both copies. Square each difference.",
                who,
                "First repeat from intake 65",
                "Now either side alone scores one. The strongest original rhythm changes and the same forecast rule misses.",
                ("Original cycles", q),
                ("Predicted cycles", predict(q)),
                ("Observed cycles", control),
            ),
            frame(
                "Try a faster rhythm",
                "Choose a second set of starting doors in advance. Keep that choice across the two copies.",
                who,
                "First repeat from intake 65",
                "Return to signed differences. This faster rhythm was absent from the earlier runs. Its new cycle count also matches.",
                ("Original cycles", high),
                ("Predicted cycles", predict(high)),
                ("Observed cycles", changed),
            ),
            frame(
                "Test both layouts",
                "Compare all new pairs on Level 2 and bounded Level 202. Both receipt priorities give the same answers.",
                who,
                "Intakes 65 to 960",
                "Each channel keeps repeating through the last mark checked. Only the signed forecast succeeds on every pair.",
                ("Signed hits", f"{hits[0]} of {len(trials)}"),
                ("Squared hits", f"{hits[1]} of {len(trials)}"),
            ),
        ],
    )
