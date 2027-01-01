"""Compare the sender’s issue order with the receiver’s entire local book."""

import argparse
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-doors.json"

FOLDER = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange/"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/2a09305ec1027c76302a6492222bd68b4aef34bb/model/candidate_laws/level_indexed_repair/experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange/SPACING.md#what-23-can-tell-about-40s-working-issue"


def export(candidate):
    from gzip import decompress

    d = run_path(str(candidate / FOLDER / "door.py"))
    with redirect_stdout(StringIO()):
        d["audit"]()
        frameset = run_path(str(candidate / FOLDER / "frame.py"))
        frameset["audit"]()
        frameset["priorities"]()
    direct = {
        h[-1]: (t["peerFirstGateway"], r["version"], echo)
        for pr, h, fill, t, before, r, echo in json.loads(
            decompress(frameset["OUT"].read_bytes())
        )
        if not pr and h[0] == 0 and fill == [21]
    }
    regs = json.loads(decompress(d["OUT"].read_bytes()))
    books = {}
    for case, row in zip(d["cases"](), regs, strict=True):
        pr, h, pair, fill, m, bills, grant, raw, f = case
        if pr or m or h[0] != 0 or fill != (21,):
            continue
        b = bytes.fromhex(raw[4])
        sponsor = bytes.fromhex(raw[7])
        assert all(x < 3 for x in sponsor[:3])
        books[h[7]] = sponsor[:3].index(2) + 1, b, row[4][1]
    frames = [
        frame(
            "Three issues",
            "Start with 21 occupied and 38 vacant. Leave out the pulse.",
            "40 and 23",
            "Count 40’s issues in triples.",
            "Only one of the three doors sends a payment to 23. The other two payments go to the collector.",
            ("Doors", 3),
            ("Reaching 23", 1),
        )
    ]
    for i in range(3):
        n, b, r = books[i]
        assert (b, r) == books[0][1:]
        label, entry, echo = direct[i]
        assert echo == label and entry == 10
        frames.append(
            frame(
                "Start at door " + str(i),
                "Change only the first door used by 40.",
                "23",
                "Read 23’s first direct receipt, then the echo at 40’s tenth entry.",
                "The receipt counts agree. The first direct payment already tells 23 which door 40 used first.",
                ("At 40", "Issue " + str(n)),
                ("First count", r[0]),
                ("Door at 23", label),
                ("Echo at 40", echo),
            )
        )
    frames.append(
        frame(
            "Hide the door label",
            "Keep only signed transfers and the carried receipt counts.",
            "23 and 40",
            "Check the first triple together.",
            "Now the recordings at 23 agree for all nine choices. Restoring the direct frame reveals the working position.",
            ("Door pairs", 9),
            ("Groups", len(regs) // 9),
            ("Runs", len(regs)),
        )
    )
    frames.append(
        frame(
            "Read the priority",
            "Keep the first direct receipt. Compare both orders for handling incoming payments.",
            "23",
            "Remember who paid first and wait for two or more different payers in one intake.",
            "The first receipt cannot tell the two orders apart. In the first shared intake 40 comes last under ordinary priority and first under reversed priority.",
            ("Releases", 3240),
            ("Earliest intake", 2),
            ("Latest intake", 8),
        )
    )
    return [
        dict(
            id="issue-door",
            rows=["OW-03", "OW-27"],
            title="Can 23 tell which issue reached it?",
            source=SOURCE,
            preparation="Register 40 and 23 on the bounded Level 202 ring. Rotate the starting doors of 19 and 40 independently.",
            scope="At 23 the first direct frame predicts the issue position in 72 opening trials. Its physical time remains open.",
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
