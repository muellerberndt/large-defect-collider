"""Replay D's final request and compare two pairs of launches on fresh copies."""

import argparse
from collections import Counter
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader

REV = "5bc4c15e48554c910b2221b3e2ad09742f541a14"
FOLDER = PASSIVE + "/price_current"
ROOT = (
    f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/"
    f"model/candidate_laws/level_indexed_repair/{FOLDER}"
)
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-relative-jobs.json"
)
DIGEST = "db5ec5b54267764c43914412740ec41a543573f7b50dd48849adc1af9f6ae20e"
ARMS = ("-", "34", "3", "4")
LABELS = ("Neither", "Both", "Early", "Late")
NAMES = {65183: "C", 65163: "Y", 65176: "X", 65178: "D", 65180: "U"}


def observe(candidate):
    here = candidate / FOLDER
    lab = reader(here / "relative/check.py")
    bills = lab["B"]
    assert lab["DIGEST"] == DIGEST
    assert lab["R"]["PLANS"] == ("DCDXDCD", "DD", "DDCXDCD", "DDCXCDD")
    bills["main"]()  # Verify the separate purchases on the 96 passive starts.
    lab["main"]()  # Match tickets, denials, stop positions and recipients.
    measurements = bills["load"](lab["R"]["FILE"], DIGEST)
    prices = {
        (rev, flip, i): tuple(sum(stop[2][0]) for stop in stops)
        for rev, flip, i, stops in bills["load"](
            here / "portable/turns.json.gz", bills["DIGEST"]
        )
    }
    examples, recipients = {}, {}
    outcomes, missed, controls = Counter(), Counter(), Counter()
    for rev, flip, i, launch, stops in measurements:
        for j, (_, probes) in enumerate(stops):
            tickets = [p[0] for p in probes]
            result = tuple(int(bool(t[-1])) for t in tickets)
            first, second, final, swap = result
            outcomes[bool(launch), final] += 1
            controls[swap] += 1
            if launch in ARMS:
                assert examples.setdefault((launch, j), result) == result
                route = tuple(t[1] if t else None for t in tickets[2])
                assert recipients.setdefault((launch, j), route) == route
            if not launch:
                pair = prices[rev, flip, i]
                assert final == int(pair[0] != pair[1])
                if final:
                    expected = lab["C"] if pair[j] == 5 else lab["Y"]
                    assert tickets[2][-1][1] == expected
                missed[rev, flip, j] += (first, second) != (
                    6 - pair[j],
                    6 - pair[1 - j],
                )
    assert len(missed) == 8 and set(missed.values()) == {63}
    assert controls == {0: 864}
    assert outcomes == {(True, 1): 48, (True, 0): 48, (False, 1): 40, (False, 0): 728}
    assert Counter(prices.values()) == {(6, 6): 148, (5, 6): 12, (6, 5): 8, (5, 5): 216}
    return examples, recipients, outcomes, controls, prices, missed[False, False, 0]


def export(candidate):
    examples, routes, outcomes, controls, prices, missed = observe(candidate)

    def tests(arm, j=0):
        return "".join(map(str, examples[arm, j][:2]))

    def paid(arms, index):
        return sum(examples[a, 0][index] for a in arms)

    def destination(arm, i, j=0):
        recipient = routes[arm, j][i]
        return "Refusal" if recipient is None else NAMES[recipient]

    assert [tests(a) for a in ARMS] == ["00", "11", "10", "01"]
    assert all(tests(a, 1) == tests(a)[::-1] for a in ARMS)
    assert [destination(a, 6) for a in ARMS] == ["Refusal", "Refusal", "C", "Y"]
    assert [destination(a, 5) for a in ARMS] == ["X", "U", "D", "D"]
    assert all(paid(pair, j) == 1 for pair in (ARMS[:2], ARMS[2:]) for j in (0, 1))
    assert paid(ARMS[:2], 2) == 0 and paid(ARMS[2:], 2) == 2
    assert [a for a in ARMS if routes[a, 0][4]] == ["34"]
    assert destination("34", 4) == "Y"
    panel = Counter(p for (r, f, _), p in prices.items() if not r and not f)
    frames = [
        frame(
            "Read two tests separately",
            "Stop a fresh copy after the group containing U’s fifth receipt from P. Each letter asks one worker to pay once. Try DCDXDCD on one copy and DD on another.",
            "D · worker 65178",
            "At this stop, called P5, record 1 if D pays on the last request and 0 otherwise. Read the longer test first.",
            "The first answer tracks the early launch. The second tracks the late one. No new grants enter either test.",
            *((label, tests(arm)) for label, arm in zip(LABELS, ARMS, strict=True)),
        ),
        frame(
            "Compare two pairs",
            "Pair neither with both. Pair early with late. Count payments for each test separately, giving each member one trial.",
            "D · worker 65178",
            "Use the final request in each test at P5.",
            "Both tests give one payment in two on either pair. The answers agree on the first pair and disagree on the second.",
            ("First pair · DCDXDCD", f"{paid(ARMS[:2], 0)} / 2"),
            ("Singles · DCDXDCD", f"{paid(ARMS[2:], 0)} / 2"),
            ("First pair · DD", f"{paid(ARMS[:2], 1)} / 2"),
            ("Singles · DD", f"{paid(ARMS[2:], 1)} / 2"),
        ),
        frame(
            "Ask seven fixed requests",
            "On fresh copies at P5 offer D D C X D C D in that order. Keep going after any refusal. The last request alone tests whether the two earlier answers differ.",
            "D · worker 65178",
            "Read the recipient of D’s last payment, or record a refusal.",
            "Either launch alone lets D pay. Both together leave D unable to pay. Choosing between the two single responses in any proportions would always produce a payment.",
            *(
                (label, destination(arm, 6))
                for label, arm in zip(LABELS, ARMS, strict=True)
            ),
        ),
        frame(
            "Trace the previous payment",
            "Look back one request. Only with both launches can D pay Y on request five. On request six C pays through its next door.",
            "C · worker 65183",
            "Read the recipient of C’s payment just before D’s final request.",
            "C sends the unit to D only on the two single launches. The available balance and rotating payment order explain the result with classical records.",
            *(
                (label, destination(arm, 5))
                for label, arm in zip(LABELS, ARMS, strict=True)
            ),
        ),
        frame(
            "Move to the next receipt",
            "Stop a fresh copy after the group containing U’s sixth receipt from P. Repeat the seven requests. Compare these answers with P5.",
            "D · worker 65178",
            "Read the final recipient at P5 and P6 for the two single launches.",
            "The recipients exchange places. D still pays only on the two single launches.",
            ("Early · P5", destination("3", 6)),
            ("Early · P6", destination("3", 6, 1)),
            ("Late · P5", destination("4", 6)),
            ("Late · P6", destination("4", 6, 1)),
        ),
        frame(
            "Measure the signs",
            "Try 96 starts without launches. On separate copies at P5 and P6 ask X, C, D and V for three payments each. Count one grant per refusal and retry.",
            "Four buyers compared with D",
            "A six-grant bill gives + and five gives −. Compare the two prices afterwards.",
            "The seven requests end in payment on all five starts with opposite signs and on no others. D pays C at the five-grant stop and Y at the six-grant stop.",
            ("+ + · starts", panel[6, 6]),
            ("− − · starts", panel[5, 5]),
            ("− + · starts", panel[5, 6]),
            ("+ − · starts", panel[6, 5]),
        ),
        frame(
            "Test the limit",
            "Try using the two separate tests DCDXDCD and DD to read both bill signs at each stop, assigning a last payment to the five-grant bill.",
            "D and the four buyers",
            "Compare the current bill first and the other bill second. Count one miss when either answer fails.",
            "At least one answer misses on 63 starts out of 96. The seven-request comparison still reads whether the signs differ at every stop.",
            ("Starts per panel", panel.total()),
            ("Pair misses per stop", missed),
            ("Seven-request misses", 0),
        ),
        frame(
            "Swap two opportunities",
            "Exchange requests five and six. Try D D C X C D D instead. Use the twelve launch instructions and the 96 passive starts on both patches with both priorities.",
            "D · worker 65178",
            "Count final payments across both P5 and P6. Each order gets its own copy.",
            "The swapped order always ends in refusal. The original order lets D pay 88 times. The totals include repeated preparations.",
            (
                "Launch trials · paid",
                f"{outcomes[True, 1]} / {outcomes[True, 0] + outcomes[True, 1]}",
            ),
            (
                "Passive trials · paid",
                f"{outcomes[False, 1]} / {outcomes[False, 0] + outcomes[False, 1]}",
            ),
            ("DDCXDCD · paid", outcomes[True, 1] + outcomes[False, 1]),
            ("DDCXCDD · paid", f"{controls[1]} / {controls.total()}"),
        ),
    ]
    frames[0]["source"] = ROOT + "/relative/PLAN.md"
    frames[5]["source"] = ROOT + "/portable/README.md"
    frames[-1]["source"] = ROOT + "/relative/check.py"
    return [
        dict(
            id="relative-jobs",
            title="Why can D pay after either launch but refuse after both?",
            rows=["OW-03", "OW-30"],
            source=ROOT + "/relative/README.md",
            preparation="On a bounded Level 202 patch, use opening 3. Let X and H try to pay at X’s ninth receipt, its twelfth, both or neither. Keep the launch choices separate.",
            scope="The seven requests measure a relative sign on these preparations. Ordinary payment order reproduces the answers. The comparison establishes neither quantum interference nor a free particle clock.",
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
    raw = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert OUT.read_text() == raw
    else:
        OUT.write_text(raw)
