"""Replay two local payment tests and a change of enrolled peer."""

import argparse
from itertools import pairwise
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "596b5d7908845c5baeecbfd25bfd4b8fb8c306f1"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}/PHASE_PAIR.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-phase-pair.json"


def phase_power(p, chart):
    h, w = 65165, 65166
    settings = ("ff-", "-f-", "of-")
    runs = {
        (j, flip, s): (front, hcut, wcut, ordinary, trials)
        for level, rev, j, flip, s, front, hcut, wcut, ordinary, trials in p["load"]()
        if level == 202 and not rev
    }
    # Priority reverses the receiving slots. Outgoing doors keep their order.
    incoming = chart[w][1][::-1]
    intake_chart = {h: (chart[h][0], chart[h][1][::-1]), w: (chart[w][0], incoming)}
    assert len({runs[4, True, s][1:3] for s in settings}) == 1
    senders = {}
    advances = []
    for s in settings:
        front, hcut, wcut, ordinary, trials = runs[4, True, s]
        assert len(front) == 8 and len(bytes.fromhex(wcut)) == 13
        delta = front[7] - front[5]
        advances.append(delta)
        assert p["answers"](front) == ((delta - 3) ** 2 == 1, delta > 3)
        for i, ((ticket, ww, hh), fire) in enumerate(
            zip(trials, p["answers"](front), strict=True)
        ):
            assert hh.startswith(hcut) and ww.startswith(wcut)
            slot = bytes.fromhex(ww)[13]
            assert 3 <= slot <= 5
            senders[s, i] = incoming[slot - 3]
            assert (ticket is not None) == fire == (senders[s, i] == h)
            if not fire:
                assert ww == ordinary[2]
    assert advances == [2, 3, 4]
    # Match H's immediate issue to W's next entry on the strength trial.
    _, hcut, wcut, _, trials = runs[4, True, "ff-"]
    ticket, ww, hh = trials[0]
    _, _, door, slot, debit, credit = ticket
    before = bytes.fromhex(hcut)
    pages = {h: bytes.fromhex(hh), w: bytes.fromhex(ww)}
    leg = payment(intake_chart, pages, h, w, before.count(door) + 1)
    assert ticket[:2] == [h, w] and leg["door"] == door
    assert leg["sendEntry"] == len(before) + 1 == debit + leg["sendCredit"]
    assert leg["receiveEntry"] == 14 and leg["receiveCredit"] == credit
    assert pages[w][13] == slot
    inbound = payment(
        intake_chart, pages, w, h, bytes.fromhex(wcut).count(chart[w][0].index(h))
    )
    assert (
        inbound["receiveEntry"] < leg["sendEntry"]
        and inbound["sendEntry"] < leg["receiveEntry"]
    )

    def strength(j, s):
        return bytes.fromhex(runs[j, True, s][-1][0][1])

    equal = [j for j in range(4, 8) if strength(j, "ff-") == strength(j, "of-")]
    assert equal == [4, 5, 7]
    leak = next(
        k
        for k, (a, b) in enumerate(zip(strength(6, "ff-"), strength(6, "of-")), 1)
        if a != b
    )
    assert leak == 38
    normal = []
    for s in settings:
        front, _, __, ordinary, trials = runs[4, False, s]
        assert p["answers"](front) == p["answers"](runs[4, True, s][0])
        for ticket, ww, _ in trials:
            assert ww == ordinary[2] and bytes.fromhex(ww)[13] == 3 + chart[w][1].index(
                h
            )
            normal.append(ticket is not None)
    assert any(normal) and not all(normal)

    return dict(
        id="phase-power",
        title="Can a neighbour see a signal without learning its sign?",
        rows=["OW-03", "OW-30"],
        source=SOURCE,
        preparation="On a bounded Level 202 patch use table 4 and reverse receipt priority. Keep the middle launch fixed and the right quiet. Try the two left launches f and o, then omit the left launch.",
        scope="The experiment supplies two local instructions on separate copies. Classical relative signs explain these results. No quantum origin follows from separating strength and sign.",
        payments=[inbound, leg],
        paymentsLabel="After a payment from W, H sends its strength answer on the left f launch. W receives it at entry 14, before the other payer.",
        frames=[
            frame(
                "Compare two reports",
                "H follows the receipt count carried from 65266. H and W have the same payment histories across the three settings up to this test.",
                "H · 65165",
                "Subtract the count delivered at H’s sixth receipt from the count at its eighth. Call the difference Δ.",
                "Both launches shift the advance by one from the quiet left reading. They shift it in opposite directions.",
                ("Left f", advances[0]),
                ("Left quiet", advances[1]),
                ("Left o", advances[2]),
            ),
            frame(
                "Send the strength",
                "Tell H to pay W once if (Δ − 3)² equals one. Otherwise leave the run alone.",
                "W · 65166",
                "Read the payer at entry 14, the next entry in W’s own book.",
                "H arrives first for either launch. With the left quiet, a different neighbour arrives first.",
                ("Left f", senders["ff-", 0]),
                ("Left quiet", senders["-f-", 0]),
                ("Left o", senders["of-", 0]),
            ),
            frame(
                "Send the sign",
                "Repeat from the same records. This time tell H to pay only for Δ above three.",
                "W · 65166",
                "Read the payer at the same entry.",
                "W now distinguishes the two launches. Only the o launch brings H first.",
                ("Left f", senders["ff-", 1]),
                ("Left quiet", senders["-f-", 1]),
                ("Left o", senders["of-", 1]),
            ),
            frame(
                "Check every later entry",
                "Return to the strength instruction. Compare W’s whole payment record for f and o across four preparations.",
                "W · 65166",
                "Follow both records through settlement. Look for the first unequal entry.",
                "Three tables hide the sign throughout. On table 6 the signs eventually give different records even though the strength answer agrees.",
                ("Identical tables", ", ".join(map(str, equal))),
                ("Table 4 entries", len(pages[w])),
                ("Table 6 first difference", leak),
            ),
            frame(
                "Restore ordinary priority",
                "Use table 4 again. Keep both instructions and restore the original order for receiving payments.",
                "W · 65166",
                "Compare each run with the corresponding run without an instruction.",
                "H arrives first even when no early payment was ordered. Every full record at W now matches its ordinary run.",
                ("Trials", len(normal)),
                ("Early payments", sum(normal)),
                ("H first", len(normal)),
            ),
        ],
    )


def export(candidate):
    p = reader(candidate / PASSIVE / "phase_power.py")
    g = p["P"]
    group = g["source"]()["202/0"]
    _, _, rings, chart, _ = g["LAB"]["layout"](202)
    pairs = g["readers"](rings)
    assert pairs == {"LM": (65266, 65165), "RM": (64772, 65165), "LR": (65266, 64775)}
    books = {s: g["books"](group, s, False) for s in g["CASES"] if "-" not in s}
    reports = {}
    marks = {}
    for level, rev, flip, pair, s, digest, _, front in g["load"]():
        if (level, rev, flip) != (202, False, False) or s not in books:
            continue
        assert g["checksum"](books[s]) == digest
        reports[pair, s] = front
        marks[pair, s] = g["closes"](books[s][pairs[pair][1]], front)
    assert len(marks) == 24

    def step(pair, s, j):
        at = marks[pair, s]
        return at[j + 1] - at[j - 1]

    def span(pair, s, j):
        at = marks[pair, s]
        return f"{at[j - 1]} → {at[j + 1]}"

    work = {}
    exact = {}
    measured = {}
    for s, pages in books.items():
        free = g["free_pages"](pages, rings, s)
        work[s] = [g["work"](free[r[0]]) for r in rings]
        left, middle, right = map(g["classify"], work[s])
        assert (left, middle, right) == tuple(1 if q == "f" else -1 for q in s)
        assert step("LM", s, 5) == 2 + 2 * left * middle
        assert step("RM", s, 4) == 3 - middle * right
        exact[s] = 3 + 2 * left * right - middle * right
        measured[s] = step("LR", s, 7)
        assert (measured[s] - 3) * left * right > 0
        other = ("o" if s[0] == "f" else "f") + s[1:]
        assert books[s][65165] == books[other][65165]
        assert reports["RM", s] == reports["RM", other]
    assert {s for s in exact if exact[s] != measured[s]} == {"ofo"}
    assert step("LR", "fff", 5) == 2

    # Witness the arrival of L's count of seven at H on the fff copy.
    path = (65266, 65277, 65252, 65163, 65166, 65165)
    track = [
        payment(chart, books["fff"], u, v, n)
        for (u, v), n in zip(pairwise(path), (3, 3, 3, 3, 4), strict=True)
    ]
    assert all(a["receiveEntry"] < b["sendEntry"] for a, b in pairwise(track))
    assert track[0]["sendCredit"] == marks["LM", "fff"][6] == 7
    assert track[-1]["receiveCredit"] == reports["LM", "fff"].index(7) + 1

    return [
        phase_power(p, chart),
        dict(
            id="phase-pair",
            title="Can a different peer reveal a change of phase?",
            rows=["OW-03", "OW-30"],
            source=SOURCE,
            preparation="Three circuits on one bounded Level 202 patch. Choose one launch on each. Enrol one peer before each run. Copies with different peers have matching payment histories at the same launch setting.",
            scope="These are local counts. The eight settings helped find the later comparison. This test leaves its quantum origin and transfer to new preparations open.",
            paymentsLabel="On fff, five matched payments carry the news of 65266’s seventh receipt to 65165. Each relay pays after receiving.",
            payments=track,
            frames=[
                frame(
                    "Read the three signs",
                    "Read left, middle and right in that order. Change only the left launch from fff to off.",
                    "65266, 65180 and 64128",
                    "After launch, count payments made in response to each of eight receipt groups. Repeating 1122 gives f (+1) and repeating 2211 gives o (−1).",
                    "The left reader’s work changes. The other two start the same way.",
                    ("Left on fff", "".join(map(str, work["fff"][0]))),
                    ("Left on off", "".join(map(str, work["off"][0]))),
                ),
                frame(
                    "Listen to the right",
                    "H enrols 64772 on the right. It records the latest receipt count from that peer delivered by the payments.",
                    "H · 65165",
                    "Read the count on the first payment H sends after each group of receipts. Compare groups 4 and 6.",
                    "H’s entire payment record and every report from this peer agree across the two launches.",
                    ("fff", span("RM", "fff", 4)),
                    ("off", span("RM", "off", 4)),
                    ("Advance in both", step("RM", "fff", 4)),
                ),
                frame(
                    "Listen to the left",
                    "On fresh copies H enrols 65266 on the left. Keep the two launches unchanged.",
                    "H · 65165",
                    "Use the same rule after receipt groups 5 and 7.",
                    "The advance now tells H whether left and middle agree. Equal signs give four and opposite signs give zero on all eight settings.",
                    ("fff", span("LM", "fff", 5)),
                    ("off", span("LM", "off", 5)),
                    ("fff advance", step("LM", "fff", 5)),
                    ("off advance", step("LM", "off", 5)),
                ),
                frame(
                    "Try the right receiver",
                    "Let 64775 enrol 65266. Try the rule that matching signs give an advance above three, and unlike signs below three.",
                    "64775",
                    "Compare groups 5 to 7, then 7 to 9 on this receiver’s own record.",
                    "The early comparison fails even on fff. In the later comparison this threshold separates matching and opposite left and right signs on all eight settings.",
                    ("Early fff", step("LR", "fff", 5)),
                    ("Early off", step("LR", "off", 5)),
                    ("Later fff", measured["fff"]),
                    ("Later off", measured["off"]),
                ),
                frame(
                    "Check the exact count",
                    "Call the three measured signs l, m and r. Try 3 + 2lr − mr for the later advance.",
                    "64775",
                    "Check groups 7 to 9 on all eight settings, including ofo.",
                    "The formula overestimates one count. The sign comparison still works because four and six both exceed three.",
                    ("Exact matches", sum(exact[s] == measured[s] for s in exact)),
                    ("Settings", len(exact)),
                    ("ofo formula", exact["ofo"]),
                    ("ofo measured", measured["ofo"]),
                ),
            ],
        ),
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
