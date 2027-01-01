"""Replay a reversal at 10 and compare the two local timing controls."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

REV = "3a4a16bfca755021b189b8fa6de21a098c57e314"
FOLDER = "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/twins/exchange"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/CROSSED.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-crossed.json"


def export(candidate):
    reader = run_path(str(candidate / FOLDER / "crossed.py"))
    run = reader["check"]()
    assert run["first"] == 40 and run["doors"] == ("00100000", "00100200")
    assert run["early"] == (4, 3) and run["choice"] == 1
    select = run["choice"]
    h, u, v = run["entries"]
    assert (h, u, v) == (92, 192, 94)
    anchors = run["anchors"]
    assert anchors == {23: ((180, 86), (185, 90)), 3: ((82, 81), (88, 87))}
    frames = [
        frame(
            "Choose between two openings",
            "Start 40 first. On separate copies, register 23 with 10 and compare the reports received at 23.",
            "23",
            f"At receipt {run['n']}, 23 first hears different counts from 10. Choose the opening with the smaller count.",
            "On this opening the senders will have identical signed entries through their two competing payments.",
            (run["doors"][0], run["early"][0]),
            (run["doors"][1], run["early"][1]),
            ("Choice", run["doors"][select]),
        ),
        frame(
            "Match four earlier payments",
            "Start two fresh copies with 19 and 40 registered. In one copy, give 8 an extra unit when its intake reaches receipt 93.",
            "10",
            "Use signed entry numbers. Match directed payments by ordinal. Each arrow goes from the issue to its receipt at 10.",
            "At 10, both books agree through entry 91. Compare the next issue from each sender.",
            *(
                (f"From {sender}", f"{i} → {j}")
                for sender in (23, 3)
                for i, j in anchors[sender]
            ),
        ),
        frame(
            "The arrivals reverse",
            "Both senders have the same signed entries through payment with and without the grant.",
            "10, 23 and 3",
            "Read the two new receipt positions at 10.",
            "If each observer repeats interval ratios on matching prefixes and each link repeats its delay for three payments, arrival order cannot reverse.",
            (f"23 at {u} · ordinary", h),
            (f"3 at {v} · ordinary", h + 1),
            (f"23 at {u} · grant", h + 2),
            (f"3 at {v} · grant", h),
        ),
        frame(
            "Keep the local dates",
            "Hold all sender dates through payment and 10’s earlier dates fixed across copies.",
            "23 to 10",
            "One compatible assignment gives every delivery one unit except the last payment from 23 in the grant copy.",
            "A single extra wait fits the full books. The units are illustrative and the delay can include booking.",
            ("Ordinary delay", run["delays"][0]),
            ("Grant delay", run["delays"][1]),
        ),
        frame(
            "Keep the deliveries fixed instead",
            "Repeat on copies with 3 registered with 8. The first different report at 3 comes one entry before it pays.",
            "3",
            f"At signed entry {v - 1}, read the latest receipt number heard from 8.",
            "A local response to that difference permits every delivery to take one unit. The records alone leave the timing explanation open.",
            ("Ordinary report", run["marks"][0]),
            ("Grant report", run["marks"][1]),
            ("Next issue", v),
        ),
    ]
    return [
        dict(
            id="crossed-arrivals",
            title="Why do the same two payments arrive in reverse order?",
            rows=["OW-03", "OW-27"],
            source=SOURCE,
            preparation="Bounded Level 202, seed 1486. Start 40 first with reversed intake priority. Compare the two initial doors at 10 and then vary the grant at 8.",
            scope="Retrospective selector on 190 preparation pairs, 95 per arm. The two timing assignments are controls. Neither supplies physical travel time.",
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
