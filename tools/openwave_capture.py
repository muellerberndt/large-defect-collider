"""Replay three buyers completing one witnessed payment at different grant prices."""

import argparse
from collections import Counter
from functools import cache
from gzip import decompress
from hashlib import sha256
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "e7e72e3fb37ed2ea09f8d4e1a420804d2d74e384"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}/CAPTURE.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-capture.json"
DIGEST = "91ea389f8cf1d8dd523b89828445dcea7526c93e23ed41a4ed4b254df80e47ed"
PLANS = ("-", "3", "4", "34")


def check_sale(chart, roles, stock, settled, trial):
    u, c, x, _, v, _, d, p = roles[:8]
    k, lengths, (tickets, words), (extended, longer) = trial
    assert extended[: len(tickets)] == tickets
    assert [t[0] for _, t in extended[len(tickets) :]] == [u] * 3 + [v] * 3
    pages = {r: bytes.fromhex(w) for r, w in zip(roles, words, strict=True)}
    starts = {
        r: bytes.fromhex(w)[:n] for r, w, n in zip(roles, settled, lengths, strict=True)
    }
    assert starts[u].count(3 + chart[u][1].index(p)) == k
    # Replay each request on the signed books. A grant is needed only at one resident.
    work = starts.copy()
    prices = Counter()
    last = {}
    for i, (extra, (a, b, door, slot, debit, credit)) in enumerate(extended, 1):
        page = work[a]
        balance = stock[a] + prices[a] + sum(1 if q >= 3 else -1 for q in page)
        assert balance >= 1 and extra == (balance == 1)
        prices[a] += extra
        assert chart[a][0][door] == b and sum(q < 3 for q in page) + 1 == debit
        work[a] += bytes([door])
        last[a] = door
        if b in work:
            assert (
                chart[b][1][slot - 3] == a
                and sum(q >= 3 for q in work[b]) + 1 == credit
            )
            assert page.count(door) == work[b].count(slot)
            work[b] += bytes([slot])
        if i == len(tickets):
            assert work == pages
            for buyer in (x, d, c):
                assert (
                    stock[buyer]
                    + prices[buyer]
                    + sum(1 if q >= 3 else -1 for q in work[buyer])
                    == 1
                )
    assert [work[w].hex() for w in roles] == longer
    [witness] = [t for _, t in tickets if t[:2] == [c, u]]
    assert witness[4:] == [3 * k + 1, 3 * k]
    assert [t[0] for _, t in tickets] == [x, d, d] + [c] * (len(tickets) - 6) + [
        x,
        x,
        d,
    ]
    assert prices[x] == 0 and sum(prices.values()) == 4
    return (
        (prices[c], prices[d]),
        tuple(last[a] for a in (x, d, c)),
        (last[u], last[v]),
        pages,
        witness,
    )


def limits(g, here):
    rows = g["read"](here / "capture_all.json.gz", g["COMPLETE"], True)
    bills = {}
    seen = 0
    for level, rev, priority, plan, trials, _ in rows:
        for k, _, (added, tickets, _) in trials:
            spent = sum(granted for granted, _ in tickets)
            assert spent + sum(added) == 29
            seen += 1
            if level == 202 and k == 5 and plan in PLANS:
                assert bills.setdefault(plan, sum(added)) == sum(added)
    assert seen == 432
    later = reader(here / "late_capture.py")
    matches = Counter()
    for radius in (23, 25, 26):
        for _, rev, p, plan, trials, *_ in later["rows"](radius):
            if plan == "-":
                continue
            k = 12 if plan.endswith("6") else 11
            test = trials[k - 9]
            assert test[0] == k
            matches[radius] += sum(granted for granted, _ in test[2][0]) == 2 - len(
                plan
            )
    assert matches == {23: 12, 25: 12, 26: 16}
    advance = reader(here / "advance_price.py")
    purchases, v_changes, u_changes = advance["verify"]()
    delayed = json.loads(decompress(advance["FILE"].read_bytes()))
    (example,) = [
        trials
        for level, rev, priority, plan, (_, trials), _ in delayed[0]
        if (level, rev, priority, plan) == (202, False, 0, "56")
    ]
    chart, roles = g["layout"](202, 0)
    u, _, _, _, v, y = roles[:6]
    example_jobs = []
    for _, pos, sale, books in example[:2]:
        cut = advance["unpack"](roles, books, pos)
        (_, at_d), tickets = advance["job"](chart, roles, cut, sale, 12)
        assert next(t for t in tickets if t[1] == u)[5] == 36
        example_jobs.append((g["issues"](cut[v]), g["issues"](cut[y]), at_d))
    assert example_jobs == [(36, 35, 1), (37, 36, 0)]
    return [
        frame(
            "Restore all seven buyers",
            "Continue the three-buyer purchase. Finish a fixed outgoing count at each of the seven buyers. All end at one resident with the same doors across the launches.",
            "The seven buyers",
            "Record the extra grants needed after the first purchase. Add that amount to the original bill.",
            "Every complete bill is 29. The saving at the first three buyers is exactly offset in the rest of the purchase.",
            *(
                (name, bills[q])
                for name, q in zip(
                    ("Extra, neither", "Extra, early", "Extra, late", "Extra, both"),
                    PLANS,
                    strict=True,
                )
            ),
        ),
        frame(
            "Try a later launch",
            "Move the last launch to X’s receipt 15 or 18. Test the three-buyer bill after eight free readings. Keep the same rule and change how far the initial preparation extends.",
            "U and the three buyers",
            "At P11 or P12 expect one grant saved for one launch, two for the double. Count matches in 16 tests at each radius.",
            "The larger preparation recovers four missed prices. Bringing the edge inward fails to move the first error earlier.",
            *((f"Radius {r}", matches[r]) for r in (23, 25, 26)),
            ("Tests each", 16),
        ),
        frame(
            "Move one grant earlier",
            "Launch at receipts 15 and 18 on the radius 25 preparation. Give V one grant at S11 or P12. Both copies have it by P12.",
            "V · 65166 and Y · 65163",
            "Compare the two books just before the purchase. Only the early grant lets V make issue 37 and Y make issue 36 to D.",
            "U’s book is identical through P12. C’s payment reaches U as receipt 36 on both copies. D saves one grant.",
            ("Late V issues", example_jobs[0][0]),
            ("Early V issues", example_jobs[1][0]),
            ("Late D bill", example_jobs[0][2]),
            ("Early D bill", example_jobs[1][2]),
        ),
        frame(
            "Predict both bills",
            "Test 60 preparations. Move V’s grant between two dates. Then give U a grant too and vary both dates independently.",
            "C · 65183 and D · 65178",
            "At S11 count units available at U and V including early grants. C needs help below two at U. D needs help below three at V.",
            "Both rules hold. An extra payment by U can also change U’s own receipt number. A clock reading alone cannot set this price.",
            ("V changes D", v_changes),
            ("U changes C", u_changes),
            ("Pairs each", len(delayed) * len(delayed[0])),
            ("Purchases", purchases),
        ),
    ]


def export(candidate):
    here = candidate / PASSIVE
    g = reader(here / "capture.py")
    raw = decompress((here / "capture.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == DIGEST
    layout = cache(g["layout"])
    amounts, _ = reader(here / "passive_run.py")["openings"]()[3]
    counts = Counter()
    ends = {}
    costs = {}
    for level, rev, priority, plan, trials, settled in json.loads(raw):
        chart, roles = layout(level, priority)
        u, c, x, h, v, y, d, p, s, ox, od = roles
        if priority == 2:
            assert chart[x][1][-1] == ox and chart[d][1][-1] == od
        stock = {
            w: 1 + (amounts[j // 2] if w % 2 == 0 else 0)
            for j, w in enumerate(roles[:7])
        }
        assert [trial[0] for trial in trials] == list(
            range(5, 10 if level == 202 else 7)
        )
        for trial in trials:
            k = trial[0]
            price, doors, extra, pages, witness = check_sale(
                chart, roles, stock, settled, trial
            )
            assert doors == ends.setdefault(level, doors)
            counts[level, priority] += 1
            if (level, rev, priority) == (202, False, 0) and plan in PLANS:
                costs[plan, k] = price, extra
                if (plan, k) == ("34", 5):
                    path = []
                    for a, b in ((d, c), (c, u)):
                        ordinal = pages[a].count(chart[a][0].index(b))
                        path.append(payment(chart, pages, a, b, ordinal))
                    assert path[0]["receiveEntry"] < path[1]["sendEntry"]
                    assert path[1]["sendEntry"] - path[1]["sendCredit"] == witness[4]
                    assert path[1]["receiveCredit"] == witness[5]
            if plan in PLANS:
                assert sum(price) == (2, 1, 1, 0)[PLANS.index(plan)]
                if plan in ("3", "4"):
                    assert price == (
                        (0, 1) if (k % 2 == 1) == (plan == "3") else (1, 0)
                    )
    assert sum(counts.values()) == 432
    prices = [sum(costs[q, 5][0]) for q in PLANS]
    assert len({costs[q, 5][1] for q in PLANS}) == 4

    def pair(plan, k):
        return " / ".join(map(str, costs[plan, k][0]))

    return [
        dict(
            id="capture",
            title="Can three buyers finish the same payment with fewer grants?",
            rows=["OW-03", "OW-30"],
            source=SOURCE,
            preparation="Opening 3 on a bounded Level 202 patch. At 65176’s receipt 9 or 12, launch a two-payment pulse. Try neither, early, late and both. Use a fresh copy at each mark on U’s book.",
            scope="These prices measure the grants needed for a particular purchase. The three buyers finish with matching doors and one resident each. Their savings depend on which jobs are included. No universal rest energy follows.",
            paymentsLabel="At the fifth mark with both pulses, D pays C and C later pays U. Both payments belong to the same purchase. Neither needs a grant.",
            payments=path,
            frames=[
                frame(
                    "Set one finish line",
                    "U stops at its fifth receipt from 65157. X, D and C are buyers 65176, 65178 and 65183. Ask X for one job, D for two, then C until it pays U at the agreed count. Finish with two jobs at X and one at D.",
                    "C · 65183 and U · 65180",
                    "Match the payment at both ends. Count issues at C and receipts at U.",
                    "In all four settings C’s sixteenth issue is U’s fifteenth receipt. Each buyer finishes with one resident and its own door in the same position across settings.",
                    ("C issue", path[1]["sendEntry"] - path[1]["sendCredit"]),
                    ("U receipt", path[1]["receiveCredit"]),
                    ("Buyers", 3),
                ),
                frame(
                    "Count grants",
                    "Run all three buyers on one copy. After a refusal add one grant at that buyer and retry the job.",
                    "65176, 65178 and 65183",
                    "Keep the fifth mark fixed and count grants across the three buyers.",
                    "Either single pulse replaces one grant. With both pulses, the buyers complete the purchase without a grant.",
                    ("Neither", prices[0]),
                    ("Early", prices[1]),
                    ("Late", prices[2]),
                    ("Both", prices[3]),
                ),
                frame(
                    "Which buyer needs help?",
                    "Keep the two single launches separate. Use fresh copies at U’s fifth and sixth receipts from 65157.",
                    "C · 65183 and D · 65178",
                    "Read C’s price first and D’s second. X needs no grants.",
                    "The bill stays at one. The buyer needing the grant switches at the next mark and depends on the launch.",
                    ("Early P5", pair("3", 5)),
                    ("Early P6", pair("3", 6)),
                    ("Late P5", pair("4", 5)),
                    ("Late P6", pair("4", 6)),
                ),
                frame(
                    "Change the order of arrivals",
                    "Check twelve launch plans at three receiving priorities. In the third, X and D each read their outside payer last.",
                    "U · 65180 and its Level 5 counterpart 2034",
                    "Read P5 through P9 on two Level 202 patches, and P5 and P6 on a complete Level 5 sphere.",
                    "The same payment test works throughout. Each mark prices a separate purchase, so the savings cannot simply be added across marks.",
                    ("Level 202", sum(counts[202, i] for i in range(3))),
                    ("Level 5", sum(counts[5, i] for i in range(3))),
                    ("Outside payer last", sum(counts[lev, 2] for lev in (5, 202))),
                    ("Tests", sum(counts.values())),
                ),
                frame(
                    "Add two more buyers",
                    "After the same purchase, ask U and V for three jobs each. Keep the same grant rule.",
                    "U · 65180 and V · 65166",
                    "Count all five buyers’ grants. Compare the additional bill at P5 with each original price.",
                    "The total is four in every test. U and V finish at different doors across the settings, so the extended purchases have different final conditions.",
                    ("Extra, neither", 4 - prices[0]),
                    ("Extra, early", 4 - prices[1]),
                    ("Extra, late", 4 - prices[2]),
                    ("Extra, both", 4 - prices[3]),
                ),
                *limits(g, here),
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
