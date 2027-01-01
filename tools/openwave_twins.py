"""Replay three-receipt calibration, paired interventions and timing controls."""

import argparse
from contextlib import redirect_stdout
from fractions import Fraction
from io import StringIO
import json
from pathlib import Path
from runpy import run_path
import sys
from unittest.mock import patch
from openwave_flight import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-twins.json"
ARMS = (
    "experiments/tidal_shape/reply_area/three/echo/ring/pitch/transfer/list/click/arms/"
)
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/1e4fc30e2d6efd6aa81e8f3807ce6ec3f1e7e261/model/candidate_laws/level_indexed_repair/"
CASES = [
    [
        "three-early-receipts",
        ["02", "03", "27"],
        "Can three receipts predict another preparation?",
    ],
    ["issue-at-23", ["03", "27"], "Can a pulse reveal which site was occupied?"],
    ["paired-pulse", ["03"], "What can two payments reveal together?"],
    [
        "two-clock-transfer",
        ["02", "03"],
        "Can separate clocks hide a joint difference?",
    ],
    ["relay-residence", ["03", "27"], "How much of a trip was waiting?"],
]


def card(i, folder, prep, scope, frames):
    key, rows, title = CASES[i]
    return dict(
        id=key,
        title=title,
        rows=["OW-" + r for r in rows],
        source=SOURCE + ARMS + folder + "/README.md",
        preparation=prep,
        scope=scope,
        frames=frames,
    )


def twins(root):
    c = run_path(str(root / "twins/check.py"))
    records = c["load"]()
    sales = c["sales"]()
    panel = c["predict"]()
    assert c["digest"](panel) == c["FORECAST"]
    raw = {}
    for pr, h, p, f, m, bills, grant, w, front in records:
        if not pr and tuple(h) == c["FIRST"] and tuple(p) == c["PAIR"]:
            b = tuple(bytes.fromhex(x) for x in w)
            raw[tuple(f), m] = (b, front)
    received = {}
    for pr, h, costs, prep, words, front, lane in sales:
        b = tuple(bytes.fromhex(x[len(y) :]) for x, y in zip(words, prep, strict=True))
        assert not lane
        received[pr, tuple(h)] = b, front
        if not pr and tuple(h) == c["FIRST"]:
            prices = [sum(k[0][0]) for k in costs]
            assert prices == [sum(k[-1][0]) for k in costs]
    assert panel == received

    def read(rec, t):
        return c["answers"](*c["stamps"](*rec), t)

    frames = [
        frame(
            "Calibrate",
            "Fill 21 only. Let it settle, then start the two sponsors with one deposit each.",
            "10, 19 and 40",
            "Each stops at its own third receipt.",
            "Compare the signed prefixes and the reports carried between the sponsors. Two receipts each still leave ties. Three identify every opening in the test.",
            ("Openings", len(received) // 2),
            ("Priorities", 2),
        )
    ]
    for title, sample, bill in [
        ("Empty", raw[(), 0], prices[0]),
        ("One at 21", raw[(21,), 0], prices[1]),
        ("Both direct", raw[(21, 38), 0], prices[3]),
        ("Both via 21", received[False, c["FIRST"]], prices[4]),
    ]:
        x, y, times = read(sample, 40)
        frames.append(
            frame(
                title,
                "On a separate copy buy three issues each at 21 and 38. In the main run keep both sponsors paying.",
                "19 and 40",
                "A turn consists of three local issues.",
                "Compare the successive return bits and the two first-report round trips through 40. The trips are measured on 19’s clock.",
                ("Bill", bill),
                ("19 bits", x),
                ("40 bits", y),
                ("19 turns", f"{times[0]} and {times[1]}"),
            )
        )
    frames.extend(
        [
            frame(
                "Forecast check",
                "Change the preparation by having 21 pay 38. Compare every later transfer against the frozen prediction.",
                "All eight observers",
                "Match payments by ordinal.",
                "The predicted payment books and both report lists agree in every new release. The calibration uses a known network and service rule.",
                ("Releases", len(received)),
                ("Books", len(received) * 8),
                ("Reports", len(received) * 2),
            ),
            frame(
                "Price check",
                "Compare each trace at 40 with the empty trace.",
                "40",
                "Measure the repeating difference in local turns.",
                "Here one grant saved gives period four and two give period two. Only six of the 81 openings preserve that relation for both ways of filling the pair.",
                ("Single saving", prices[0] - prices[1]),
                ("Double saving", prices[0] - prices[4]),
                ("Openings", "6 of 81"),
            ),
        ]
    )
    first = card(
        0,
        "twins",
        "On the bounded Level 202 ring, use three local prefixes from one preparation to predict the results of another.",
        "The paid jobs measure useful work. Stored energy, an undriven clock and a universal frequency conversion remain open.",
        frames,
    )
    a, b = raw[(21,), 0], raw[(38,), 0]
    assert a[1] == b[1]
    frames = [
        frame(
            "Before the pulse",
            "Place one unit at 21 or 38. Start both sponsors.",
            "19 and 40",
            "Compare the full unperturbed runs.",
            "The two sponsors see identical payments and reports. All six workers outside the pair see identical signed contacts.",
            ("Turns", 160),
            ("Same books", sum(u == v for u, v in zip(a[0], b[0], strict=True))),
        )
    ]
    for home in (21, 38):
        rec = raw[(home,), 64]
        x, y, trips = read(rec, 104)
        offset, wins = c["position"](False, rec[0][4], 104)
        frames.append(
            frame(
                f"One at {home}",
                "Give 23 one unit after its 64th receipt from 40.",
                "23 and 19",
                "Count two-intake jobs at 23 and inspect receipt 35 at 19.",
                "Each side still pays 23 once in four intakes. Their separation changes what 23 can pay together and which receipt 19 learns about.",
                ("Gap mod 4", offset),
                ("Wins in 16", wins),
                ("Report at 19", rec[1][1][34]),
                ("19 turns", f"{trips[0]} and {trips[1]}"),
            )
        )
    frames.append(
        frame(
            "Timing control",
            "Repeat at the next three trigger positions and rotate the sponsors’ starting doors.",
            "19",
            "Use the two later round trips.",
            "The separation persists. The forecast of 10 and 12 from funding before release fails for the delayed operation on occupied 21.",
            ("Observed", "6 and 6"),
            ("Triggers", 4),
            ("Orientations", 9),
        )
    )
    return first, card(
        1,
        "twins",
        "Two preparations save the same grant. Can a third observer reveal which one was used?",
        "The relative timing is observable. Records at the source already distinguish the alternatives. Ordinary routing explains the result.",
        frames,
    )


def pairing(root):
    c = run_path(str(root / "switch/check.py"))
    data = c["load"]()
    for pr in (False, True):
        c["audit"](data, pr)
    plans = c["OPEN"]
    periods = []
    restored = []
    for p in plans:
        b, _, _ = data[False, p, "F"]
        periods.append(c["forecast"](b[1]))
        pair, _, _ = data[False, p, "FB"]
        restored.append(c["K"]["periods"](pair, False)[-1][0])
    frames = [
        frame(
            "Prepare two pairs",
            "Make two choices. Give one grant to 21 or 38, another to 10 or 3. Add one to 10 in all cases.",
            "8 and 19",
            "Pool the full 448-turn books with no operation.",
            "Compare matched choices against crossed choices with equal weights. The complete pooled books agree before any intervention.",
            ("Openings", len(plans)),
            ("Turns", 448),
        ),
        frame(
            "Try each half",
            "Pay 21 alone, then on another copy pay 10 alone. Use each worker’s own 48th receipt.",
            "8 and 19",
            "Compare the same two mixtures.",
            "Either operation can reveal one choice. Neither distinguishes the two ways of pairing the choices across trials.",
            ("Payments", 1),
            ("Pairings", 2),
        ),
    ]
    for i in (0, 2):
        frames.append(
            frame(
                "Matched choices" if i == 0 else "Crossed choices",
                "Give both workers their grants. The two individual arrival rates at 8 remain fixed.",
                "8",
                "Count starts at intakes 89 through 104.",
                "Ask how often four issues fit in two intakes. Check the resulting prediction for 19’s period on turns 409 through 428.",
                ("Wins in 16", 4 if periods[i] == 4 else 0),
                ("First period", periods[i]),
                ("Second period", periods[i + 1]),
            )
        )
    frames.extend(
        [
            frame(
                "Reverse the operation",
                "Give one grant each to 38 and 3.",
                "8 and 19",
                "Use local receipt thresholds again.",
                "The relative positions and return periods recover. The recurring payment streams match after one turn of shift. Earlier entries stay on record.",
                ("Gap at 8", restored[0]),
                ("Workers", 8),
                ("Matched turns", 256),
            ),
            frame(
                "Change the readers",
                "Register 40 with 19 instead of 8 with 19.",
                "40",
                "Inspect its fourth receipt before any grant.",
                "One opening already differs. Which records can be shared matters to the comparison.",
                ("First pair", "2 and 2"),
                ("Second pair", "2 and 1"),
            ),
        ]
    )
    return card(
        2,
        "switch",
        "Can a joint operation expose a relative timing difference that remains hidden after either half alone?",
        "The two choices and equal weights are supplied. Classical routing works. A single qubit with no outside information cannot explain the full protocol.",
        frames,
    )


def lattice(root):
    c = run_path(str(root / "lattice/check.py"))
    paths = c["audit"](False)
    c["compare"](paths)
    frames = [
        frame(
            "Switch the rhythm",
            "Give four grants per command. Switch neither return period, one or both.",
            "19 and 40",
            "Read the shortest repeat in each local window.",
            "Four openings and every three-command sequence give the predicted four readings under both priorities.",
            ("Runs", len(paths) * 2),
            ("Period pairs", len(paths) * 8),
        )
    ]
    for weights, heading in [
        ((5, 2, 1, 0), "At most one switch"),
        ((21, 7, 3, 1), "Independent switches"),
        ((2, 3, 3, 0), "Negative control"),
    ]:
        x, y, z = [
            sum(
                Fraction(w, sum(weights)) * c["sign"](j, i)
                for i, w in enumerate(weights)
            )
            for j in (1, 2, 3)
        ]
        frames.append(
            frame(
                heading,
                "Weight the four commands in the specified order. Start each opening equally often.",
                "19 and 40",
                "Compare consecutive test windows.",
                "Encode each period as a sign. Measure the correlation of each sign and then the correlation of their product.",
                ("Weights", ", ".join(map(str, weights))),
                ("19", x),
                ("40", y),
                ("Joint", z),
            )
        )
    frames.append(
        frame(
            "Half an interval",
            "Test a continuous reversible Markov model sampled at equal intervals.",
            "19 and 40",
            "Assume instantaneous period readings for this test.",
            "The first drive would need a negative transition probability at half an interval. Independent switches permit continuous flips. The control fails joint reflection despite passing separately.",
            ("First drive", "Excluded"),
            ("Second drive", "Fits"),
        )
    )
    return card(
        3,
        "lattice",
        "Weight exact paths from a complete panel of paid switches. Compare two preparations with identical individual period statistics.",
        "The grant weights are supplied. Actual measurements use windows. The test identifies a joint distinction without inferring a particle spectrum.",
        frames,
    )


def relay(root):
    c = run_path(str(root / "relay/read.py"))
    n = c["check"]()
    frames = [
        frame(
            "Fix both ends",
            "Keep every recorded date at 19 and 40 unchanged. Follow each payment into the next worker’s book.",
            "19 and 40",
            "Use regular turns with the same period and a half-turn offset.",
            "The two journeys take four and six turns excluding the turnaround at 40.",
            ("Settings", n),
            ("First", 4),
            ("Second", 6),
        )
    ]
    for label, shift, diff in [
        ("Equal flights", "0", "0"),
        ("Earlier issue", "−1/128", "+1/128"),
        ("Later issue", "+1/128", "−1/128"),
    ]:
        frames.append(
            frame(
                label,
                "Set each link delay to one eighth of a turn."
                if shift == "0"
                else "Move only 8’s last payment to 19 on the longer journey. Leave the arrival fixed.",
                "8 and 19",
                "Compare transfer alone, excluding time spent waiting.",
                "Every order and every endpoint date survives. The flight difference subtracts the first journey from the second.",
                ("Issue shift", shift),
                ("Flight difference", diff),
                ("Total difference", "+2"),
            )
        )
    frames.append(
        frame(
            "A test for 23",
            "Measure the delay from the receipt at 23 until its reply to 40.",
            "23",
            "Compare with its own mean gap over a specified long interval.",
            "At a fixed clock gain, a delay at least one twenty-eighth of this mean suffices to order the journeys including waiting. This bound has yet to be measured.",
            ("Local fraction", "1/28"),
        )
    )
    return card(
        4,
        "relay",
        "Test whether matching all the endpoint dates in the 4222 cases determines pure flight time.",
        "These are compatible timing assignments. The sign of pure travel can change even though total time, including relay service, stays ordered in these assignments.",
        frames,
    )


def export(candidate):
    with redirect_stdout(StringIO()), patch.object(sys, "argv", ["openwave_twins"]):
        root = candidate / ARMS
        return [*twins(root), pairing(root), lattice(root), relay(root)]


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
