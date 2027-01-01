"""Replay a forecast from 18's paid probe against 8's independent receipt clock."""

from gzip import decompress
from hashlib import sha256
import json
from runpy import run_path

from openwave_flight import frame

PATH = "experiments/tidal_shape/reply_area/three/echo/branch/response/signal/"


def arrivals(word, payers):
    """At each intake close, did 3 pay 8 alongside its steady payer?"""
    reply = 3 + payers.index(3)
    sponsor = 3 + payers.index(19 if 19 in payers else 21)
    pending, marks = [], []
    for op in bytes.fromhex(word):
        if op >= 3:
            pending.append(op)
        elif pending:
            assert pending.count(sponsor) == 1 and pending.count(reply) <= 1
            marks.append(pending.count(reply))
            pending.clear()
            if len(marks) == 1000:
                return bytes(marks)
    raise AssertionError("Observer 8 has too few marks")


def signal(candidate, source) -> dict:
    """Score every opening and illustrate four with payer 19 and ordinary priority."""
    folder = candidate / PATH
    for name, digest in (
        (
            "predict.py",
            "c465982957be443afbfa3d1492489855fe9ad08d058112d2cf280e21ea1c5e50",
        ),
        (
            "books.json.gz",
            "5351e111ac4d1fd16abb592c81cc52bf97afd6d932e28df401b7ccd7357cfefb",
        ),
        (
            "../books.json.gz",
            "8216e82937d1173e88a901be08f57efc2a434ca35654f72108cb383958bee975",
        ),
    ):
        assert sha256((folder / name).read_bytes()).hexdigest() == digest
    test = run_path(str(folder / "predict.py"))
    books = json.loads(decompress((folder / "books.json.gz").read_bytes()))
    charts = json.loads(decompress((folder.parent / "books.json.gz").read_bytes()))
    assert len(books) == 160 and len(charts) == 16
    probes, predictions, measured, errors = [], [], [], []
    for j, book in enumerate(books):
        plain = charts[4 * (j // 40)]
        issued, bits = test["local"](
            bytes.fromhex(book["words"][8]),
            [bytes.fromhex(w[8]) for w in book["probe"]],
        )
        core = test["fixed"](plain)
        expected = test["predict"](core, issued, bits)[0]
        short = test["predict"](core, issued, bits, True)[0]
        actual = arrivals(book["signal"][12], plain["incoming"][12])
        assert expected == actual
        errors.append(short != actual)
        if j in (0, 1, 2, 4):
            assert (
                plain["sites"][12:] == [8, 19]
                and book["journal"] == books[0]["journal"]
            )
            probes.append("".join(map(str, bits[:6])))
            predictions.append(expected)
            measured.append(actual)
            control = short

    def first(a, b):
        return next(i for i, (x, y) in enumerate(zip(a, b, strict=True), 1) if x != y)

    late, early = [first(predictions[0], trial) for trial in predictions[1:3]]
    wrong = first(control, measured[3])
    right = measured[3].index(1, wrong - 1) + 1
    assert (late, early, wrong, right, sum(errors)) == (137, 64, 241, 242, 20)
    clock = "8 counts receipts from 19 through intake close"
    frames = [
        frame(
            "Local probe",
            "Vary the first door at 35. Give 18 one unit at a time on settled copies.",
            "Observer 18",
            "First six dispatches towards 35",
            "Write 1 for a return and 0 for an exit. The order changes even at the same return fraction.",
            ("Door 0", probes[1]),
            ("Door 1", probes[2]),
            ("Probe grants", len(books[1]["probe"])),
        ),
        frame(
            "Forecast",
            "Use the fixed contacts and 18’s probe order to predict the first change from a branch with no worker.",
            "Observer 18",
            "Forecast in marks at 8",
            "18 predicts when 8 first hears a different answer from 3.",
            ("Door 0", late),
            ("Door 1", early),
        ),
        frame(
            "First change",
            "On fresh copies give 19 another 3,000 units together. Let ordinary payments continue.",
            "Observer 8",
            clock,
            f"At mark {early}, only the copy with door 1 brings a payment from 3.",
            ("No worker", measured[0][early - 1]),
            ("Door 0", measured[1][early - 1]),
            ("Door 1", measured[2][early - 1]),
        ),
        frame(
            "Second change",
            "Keep the same copies running.",
            "Observer 8",
            clock,
            f"At mark {late}, door 0 first differs from the empty branch.",
            ("No worker", measured[0][late - 1]),
            ("Door 0", measured[1][late - 1]),
            ("Door 1", measured[2][late - 1]),
        ),
        frame(
            "Delay control",
            "Add 56 beyond 35. Both start at door 0. The control allows one mark for every return.",
            "Observer 8",
            clock,
            "The control keeps the probe answers but brings a reply one mark too soon.",
            ("Control", wrong),
            ("Forecast", predictions[3].index(1, wrong - 1) + 1),
            ("Recorded", right),
        ),
        frame(
            "All settings",
            "Repeat with payer 21, both intake priorities and every opening choice on up to three branch workers.",
            "Observers 18 and 8",
            "One mark per payer receipt at 8",
            "The forecast matches every reply. The control misses a reply date in 20 trials.",
            ("Trials", len(books)),
            ("Marks per trial", len(measured[0])),
            ("Control misses", sum(errors)),
        ),
    ]
    return dict(
        id="probe-delay",
        title="Can observer 18 predict when a change reaches 8?",
        rows=["OW-27"],
        preparation="On a bounded Level 202 patch, payer 19 starts with 300 extra units. After settlement the probe and signal use separate copies. The four examples match on the earlier books at 8, 3, 0 and 7.",
        scope="OW-27 tests signal timing. This forecast uses known contacts and separated probe grants. Calibrating physical time and predicting bending remain open.",
        source=source + PATH + "README.md",
        frames=frames,
    )
