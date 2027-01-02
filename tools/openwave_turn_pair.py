"""Replay a two-payment choice, the distant response and the next bid."""

import argparse
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader

REV = "12f03f01c8206a6c06d9e6ce261a5397f8c82d64"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}/TURN_PAIR.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-turn-pair.json"


def pulse(g, shots, books):
    """Match the two issues on the unmarked early copy with their actual receipts."""
    [(k, before, actions)] = shots
    payments = []
    for u, v, door, slot, debit, credit in actions:
        send = next(
            i
            for i, q in enumerate(books[u], 1)
            if q == door and i - g["received"](books[u][:i]) == debit
        )
        receive = next(
            i
            for i, q in enumerate(books[v], 1)
            if q == slot and g["received"](books[v][:i]) == credit
        )
        n = books[u][:send].count(door)
        assert n == books[v][:receive].count(slot)
        payments.append(
            {
                "from": u,
                "to": v,
                "sendEntry": send,
                "receiveEntry": receive,
                "sendCredit": send - debit,
                "receiveCredit": credit,
                "door": door,
                "ordinal": n,
            }
        )
    assert payments[0]["sendEntry"] == before[3] + 1
    assert payments[0]["sendCredit"] == 3 * k
    assert payments[0]["to"] == payments[1]["from"]
    assert payments[0]["receiveEntry"] + 1 == payments[1]["sendEntry"]
    return payments


def export(candidate):
    g = reader(candidate / PASSIVE / "turn_pair.py")
    panels = g["summary"]()
    case = 202, False, False
    selected = panels[case]
    early, late = selected["3"], selected["4"]
    shots = g["archive"](2)
    track = pulse(g, shots[(*case, "3")][0], early["books"])
    other = pulse(g, shots[(*case, "4")][0], late["books"])
    u, p, s, c = g["M"]["HIGH"][:4]
    assert all(early["books"][v] == late["books"][v] for v in (p, s))

    def quote(row):
        return row["primary"][0] + row["secondary"][0]

    def next_bid(row):
        return 10 - int(row["bits"][9])

    held = [
        (10 - int(panel[d]["bits"][2 * i - 1]), price)
        for panel in panels.values()
        for d in g["OTHER"]
        for i, price in enumerate(panel[d]["primary"][1:], 5)
    ]
    assert len(held) == 108 and all(x == y for x, y in held)
    return [
        dict(
            id="turn-pair",
            title="Can two payments switch a distant rhythm and predict the next price?",
            rows=["OW-03", "OW-30"],
            source=SOURCE,
            preparation="Opening 3 on two bounded Level 202 patches and a complete Level 5 sphere. On the patch, 65176 chooses when to pay 65165, who immediately pays 65166. No extra grants or further drive.",
            scope="The clocks count local arrivals. Separate copies measure the prices. A free response follows the timed preparation. Its phase and costs alone give neither a rest energy nor a matter dispersion law.",
            paymentsLabel="The early pulse on the first Level 202 patch. Both observers use funds already available. Counts start at the opening.",
            payments=track,
            frames=[
                frame(
                    "Choose the launch",
                    "Run the same two payments once, early or late. Then leave the system to settle.",
                    "65176 and 65165",
                    "Trigger on 65176’s own receipt count. Check both ends of each payment.",
                    "The same two neighbours receive the payments in the same order. Only the launch count is chosen.",
                    ("Early receipt", track[0]["sendCredit"]),
                    ("Late receipt", other[0]["sendCredit"]),
                    ("First receiver", track[0]["to"]),
                    ("Second receiver", track[1]["to"]),
                ),
                frame(
                    "Read four marks",
                    f"At {u} label payments from {p} as P and from {s} as S. The two payers keep identical payment histories across the early and late copies.",
                    str(u),
                    f"Read P5, S5, P6 and S6. Write one if {c} also pays in the same intake.",
                    "The early and late shots give opposite phases. Omitting the pulse or firing twice gives different words.",
                    ("Early", early["bits"][8:12]),
                    ("Late", late["bits"][8:12]),
                    ("No pulse", selected["-"]["bits"][8:12]),
                    ("Both", selected["34"]["bits"][8:12]),
                ),
                frame(
                    "Price the two marks",
                    "Stop separate copies after the fifth P and S intakes. At 65176 buy twelve jobs on each copy.",
                    "65176",
                    "Count the grants needed to finish each purchase.",
                    f"The early shot saves one at P5 and costs one more at S5. The two prices sum to {quote(early)} on either schedule.",
                    ("Early P5", early["primary"][0]),
                    ("Late P5", late["primary"][0]),
                    ("Early S5", early["secondary"][0]),
                    ("Late S5", late["secondary"][0]),
                ),
                frame(
                    "Predict the next price",
                    "Use the fifth S mark to predict what twelve jobs will cost after the sixth P mark.",
                    "65180 and 65176",
                    "Subtract the S5 bit at 65180 from ten. Compare with the next P purchase at 65176.",
                    "A one predicts a saving of one grant. A zero predicts the full ten.",
                    ("Early forecast", next_bid(early)),
                    ("Early paid", early["primary"][1]),
                    ("Late forecast", next_bid(late)),
                    ("Late paid", late["primary"][1]),
                ),
                frame(
                    "Move the trigger earlier",
                    "Include launches at receipts 3 and 6. Repeat the comparison at both receiving priorities on all three placements.",
                    "65180 and its Level 5 counterpart 2034",
                    "Use each S mark from the fifth onward to predict the next P price wherever both were tested.",
                    "Every held comparison agrees. These settings reuse one opening.",
                    ("Held tests", len(held)),
                    ("Matches", sum(a == b for a, b in held)),
                ),
            ],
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
