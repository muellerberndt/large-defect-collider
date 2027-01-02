"""Export one priced free flight, the failed pilot and the full grant census."""

import argparse
from gzip import decompress
from itertools import pairwise
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "b4a59cc682cd39e47006356ce9d07d952af9a796"
PATH = "openwave/anchor_test/full_opening/exits"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PATH}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-remote-work.json"


def trail(folder, lab):
    x = lab["X"]
    _, first, _, tests = next(
        r
        for r in json.loads(decompress((folder / "remote.json.gz").read_bytes()))
        if r[0] == 374
    )
    _, prep, flights = next(r for r in tests if r[0] == [32, 37])
    slots, hand, _ = x["initial"](374, 0, first)
    chart = {u: (x["DOORS"][u], slots[u]) for u in range(38)}

    def join(rows):
        return {
            u: b"".join(bytes.fromhex(row.get(str(u), "")) for row in rows)
            for u in chart
        }

    before = join([first, *prep])
    books = join([first, *prep, flights[1]])
    route = x["RUN"](x["DOORS"], slots, hand, [32, 37, 1])[2][-1]
    assert len(route) == 111 and route[-1] == 38
    start = route.index(37)
    excerpt = []
    used = {u: len(z) for u, z in before.items()}
    for i, (a, b) in enumerate(pairwise(route[:-1])):
        door = chart[a][0].index(b)
        used[a] += 1
        used[b] += 1
        ordinal = sum(op % 8 == door for op in books[a][: used[a]])
        event = payment(chart, books, a, b, ordinal)
        assert (event["sendEntry"], event["receiveEntry"]) == (used[a], used[b])
        if i >= start:
            excerpt.append(event)
    assert [e["receiveCredit"] for e in excerpt if e["to"] == 16] == [94, 95, 96]
    return excerpt


def export(candidate):
    folder = candidate / PATH
    lab = reader(folder / "remote.py")
    cases = lab["check"]()
    controls, credit, names, bound, length = cases[374, 32, 37, 1]
    assert (
        controls == (0, 0, 0, 3, 0, 0) and credit == 93 and bound == 2 and length == 110
    )
    assert cases[355, 32, 35, 0][0] == (2, 2, 2, 4, 2, 0)
    steps = [
        frame(
            "Choose the job first",
            "On a settled Level 0 sphere, worker 16 asks for three receipts during a single free flight. Each bid must clear before the test pulse.",
            "16 · count new receipts",
            "Open the test window after bidding. Only incoming payments during the probe count. The flight ends at collection.",
            "The earlier changes are at two other workers. The receiver sees neither of their doors.",
            ("Openings tested", 256),
            ("Eligible openings", 12),
            ("Eligible pairs", 19),
        ),
        frame(
            "Try the cheaper route",
            "On the pilot opening 4 give one unit to 34 and one to 36. After settlement release a single pulse from 0.",
            "16 · pilot",
            "The pair gives three receipts. Either single gives at most one. Try paying elsewhere.",
            "A single bid at either 16 or 24 already buys the job. The pilot fails the price test.",
            ("Blank", 0),
            ("34 only", 1),
            ("36 only", 0),
            ("Both", 3),
        ),
        frame(
            "Keep the original launcher",
            "On opening 355 fund 32, 35, both or neither. Each extra unit leaves immediately. Launch from 0.",
            "16 · credits 92–95 on the pair",
            "With both earlier payments the receiver hears from 5, 27, 19 and 5. No one-unit bid cleared in advance can buy the third receipt from the blank.",
            "One of the 19 pairs passes this test. With simultaneous bidding, 13 cheaper offers work here.",
            ("Blank", 2),
            ("32 only", 2),
            ("35 only", 2),
            ("Both", 4),
        ),
        frame(
            "Follow one flight",
            "In the wider survey take opening 374. Give one unit each at 32 and 37. After both have cleared launch at 1. Watch the closing stretch in Payments.",
            "16 · start at credit 93",
            "No receipts on the blank or either single. Two units at the same site also give none. With one at each, the flight continues through both sites.",
            "Even counting every receipt from a competing one-unit bid and the probe together, the most worker 16 could get was two.",
            *[(f"Credit {credit + i}", f"from {v}") for i, v in enumerate(names, 1)],
            ("Total payments", length),
        ),
        frame(
            "Measure what the pair saves",
            "On each copy buy the same three receipts. A missing grant can be supplied at its original site. Try all 38 one-grant alternatives too.",
            "16 · minimum additional grants",
            "Each single saves one grant. Use that as the 511 keV anchor. The pair saves two, equivalent to 1,022 keV for this job.",
            "Of 665 tests, 33 give these prices and 13 survive the extra timing check. The energy scale is supplied. Inertia and identification as an electron remain open.",
            ("Neither", 2),
            ("32 only", 1),
            ("37 only", 1),
            ("Both", 0),
        ),
    ]
    fresh = reader(folder / "two.py")
    (winner,) = fresh["check"]()
    seed, a, b, counts, peak = winner
    assert (seed, a, b, peak) == (1744, 34, 37, (2, 1))
    follow = [
        frame(
            "Fix two listeners before testing",
            "Use 2,048 fresh openings with the same two listeners, 13 and 16, and the same probe from 26. Each needs a third receipt on that one free flight.",
            "13 and 16 · one price for both",
            "Only 96 openings supply any eligible pair. Among 114 pairs, 15 have the required joint prices when bidding finishes before launch.",
            "One pair passes every control, including both duplicate payments and the timing check at both listeners. This is an existence result.",
            ("Openings", "2,048"),
            ("Eligible pairs", 114),
            ("Joint prices", 15),
            ("All controls", 1),
        ),
        frame(
            "Compare two local clocks on 1744",
            "Let 34 and 37 each pay once to collection. With the same pulse from 26, count only arrivals during free flight.",
            "Both start at 93 receipts",
            "At local credits 94–96, worker 13 hears 2, 22, 14. Worker 16 hears 27, 5, 19. The matching numbers do not establish simultaneity.",
            "Even counting arrivals during the bid, a single extra unit anywhere gives at most two receipts at 13 and one at 16. Both can report three when both sites are prepared.",
            *(
                (label, f"{v[0]} at 13, {v[1]} at 16")
                for label, v in zip(
                    ("Blank", "34 only", "37 only", "Both"), counts[:4], strict=True
                )
            ),
        ),
    ]
    for step in follow:
        step["source"] = SOURCE + "/TWO.md"
    steps.extend(follow)
    return [
        dict(
            id="remote-work",
            rows=["OW-02", "OW-04"],
            title="Can two settled changes buy one job at a remote receiver?",
            source=SOURCE + "/README.md",
            preparation="Use ordinary settlement with every working station occupied. Earlier payments change the next doors at two separated sites. Worker 16 counts the arrivals of a later free flight.",
            scope="OW-02 tests anchored work. OW-04 supplies the freely travelling response until collection. The site selection, collector and job are part of the apparatus.",
            frames=steps,
            payments=trail(folder, lab),
            paymentsLabel="Opening 374, probe from 1 after 32 and 37. From 37’s first working payment to the last working receipt before collection. Counts include earlier settlement.",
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
