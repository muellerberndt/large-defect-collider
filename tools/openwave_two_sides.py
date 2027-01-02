"""Compare two isolated responses with a joint payment and the free continuation."""

import argparse
from collections import Counter
from gzip import decompress
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "7c529aa0fafe052170a090aead569bbad973a5eb"
FOLDER = f"{PASSIVE}/price_current/resting_pair/rim/probe"
ROOT = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-two-sides.json"
U, C, X, Y, D = 65180, 65183, 65176, 65163, 65178
CASES = (54, 71, 84)
KEYS = ("I · a", "I · b", "II · a", "II · b")


def track(chart, prior, job):
    """Match all successful transfers of the joint test on I · b, opening 54."""
    offers, edits = job
    books = prior.copy()
    records = []
    assert [i for i, ticket in enumerate(offers, 1) if ticket is None] == [5]
    for ticket in offers:
        if ticket is None:
            continue
        a, b, door, slot, debit, credit = ticket
        books[a] += bytes([door])
        books[b] += bytes([slot])
        record = payment(chart, books, a, b, books[a].count(door))
        assert record["sendEntry"] == len(books[a]) and record["receiveEntry"] == len(
            books[b]
        )
        assert debit == len(books[a]) - record["sendCredit"]
        assert credit == record["receiveCredit"]
        records.append(record)
    assert {
        str(w): books[w][len(prior[w]) :].hex() for w in books if books[w] != prior[w]
    } == edits
    assert [t["from"] for t in records] == [D, D, C, X, C, D]
    assert [t["to"] for t in records] == [65173, C, X, C, D, Y]
    # Only requests 2–7 form a continuous route. The first goes off the route.
    return records[1:]


def observe(candidate):
    lab = reader(candidate / FOLDER / "sides.py")
    lab["check"]()
    assert lab["PLANS"] == ("XXC", "DD", "DDCXDCD", "DDCXCDD")
    assert lab["SETS"] == ((62094, 1, 9), (64844, 1, 8), (64844, 1, 9), (64844, 0, 8))
    chart = lab["F"]["layout"]()[0]
    keys, cases = json.loads(decompress(lab["FILE"].read_bytes()))
    values = {}
    for opening, site, arm, n, _, lengths, pages, tests in cases:
        j = lab["SETS"].index((site, arm, n))
        books = {w: bytes.fromhex(b) for w, b in zip(keys, pages, strict=True)}
        pre = {w: books[w][:i] for w, i in zip(keys, lengths, strict=True)}
        incomes = lab["Q"]["intakes"]
        current = list(incomes(chart, pre[U]))[-1]
        assert lab["P"] in current
        next_s = next(
            group
            for group in incomes(chart, books[U][len(pre[U]) :])
            if lab["S"] in group
        )
        free = (C in current, C in next_s)
        left, right, final, swap = [
            jobs[-1][1] if jobs[-1] else None for jobs, _ in tests
        ]
        isolated = (left == D, right == C)
        assert swap is None
        assert (
            (free[0] == free[1]) == (final is not None) == (isolated[0] != isolated[1])
        )
        values[opening, j] = (free, isolated, final)
        if opening == 54 and j == 1:
            payments = track(chart, pre, tests[2])
    table = [values[54, j] for j in range(4)]
    assert [row[2] for row in table] == [C, Y, None, None]
    for side in (0, 1):
        for index in (0, 1):
            for group in (table[:2], table[2:]):
                assert Counter(r[side][index] for r in group) == {False: 1, True: 1}
    transfers = {k: sum(values[k, j] == table[j] for j in range(4)) for k in CASES[1:]}
    assert transfers == {71: 4, 84: 4}
    return table, transfers, payments


def export(candidate):
    table, transfers, payments = observe(candidate)

    def pairs(col):
        return [
            (key, "".join("1" if b else "0" for b in row[col]))
            for key, row in zip(KEYS, table, strict=True)
        ]

    names = {C: "C", Y: "Y", None: "Refusal"}
    frames = [
        frame(
            "Prepare two lists",
            "On opening 54, add nine grants at the listed site. Leave A (64784) occupied or empty. Use each row once.",
            "U · 65180",
            "Stop a copy after the group containing P’s eighth or ninth payment to U. Call these marks P8 and P9.",
            "The laboratory gives each row half the weight in its list. The preparations differ.",
            ("I · a", "62094, A, P9"),
            ("I · b", "64844, A, P8"),
            ("II · a", "64844, A, P9"),
            ("II · b", "64844, empty, P8"),
        ),
        frame(
            "Listen on a free copy",
            "Let payments continue without intervention. Listen at the chosen payment from P (65157) and then at the next payment from S (65171).",
            "U · 65180",
            "Write 1 when C pays U alongside the signal and 0 otherwise. Read P first and S second.",
            "C joins each signal half the time in either list. In list I the two answers agree. In list II they differ.",
            *pairs(0),
        ),
        frame(
            "Ask each side alone",
            "On separate copies pause ordinary service at the P mark. Each letter offers one job, with no extra funds. Try X X C on the left and D D on the right.",
            "C · 65183 and D · 65178",
            "Write 1 if C pays D, then 1 if D’s second offer pays C. Write 0 for each no.",
            "Each side says yes once in each list. The two answers differ in list I and agree in list II.",
            *pairs(1),
        ),
        frame(
            "Allow more questions",
            "Start fresh books. Offer jobs only to the four stations on the left or only to the three on the right. The other side can receive but cannot answer.",
            "Observers on one side",
            "Compare the available jobs and next doors. Each side has the same two starting conditions in either list.",
            "Matching conditions give the same first reply and the same update. This holds for any sequence on one side, even if a reply determines the next offer. Earlier records could distinguish the lists.",
            ("Left · U X C H", "½ each"),
            ("Right · V Y D", "½ each"),
        ),
        frame(
            "Ask both sides together",
            "On a new copy at the same P mark, offer jobs in order D D C X D C D. Continue after every refusal.",
            "D · 65178",
            "Keep just the last payment or refusal. Does the seventh request succeed?",
            "D pays exactly when the isolated bits differ. The payment reads the relative sign of U’s two free answers. A payment means agreement (+1). A refusal means disagreement (−1).",
            *((key, names[row[2]]) for key, row in zip(KEYS, table, strict=True)),
        ),
        frame(
            "Compare the two P9 stops",
            "Use row a from each list. U has the same earlier book on both trials. So does C. Only the site receiving nine grants changes.",
            "U · 65180 and D · 65178",
            "On stopped copies, read D’s last answer. On untouched copies, check whether C joins the next payment from S.",
            "The different replies predict what U will hear. U need not learn either test result before S arrives.",
            ("I · D’s reply", names[table[0][2]]),
            ("I · C with S", "Yes" if table[0][0][1] else "No"),
            ("II · D’s reply", names[table[2][2]]),
            ("II · C with S", "Yes" if table[2][0][1] else "No"),
        ),
        frame(
            "Trace a success",
            "Use list I, row b. X pays C on request four. D refuses request five. C then pays D and D can pay Y.",
            "D · 65178 and Y · 65163",
            "Open Matched payments to follow five transfers. D and Y record the last transfer in separate books.",
            "The two entries describe the same payment. Each credit count belongs to its own station.",
            ("D’s entry", payments[-1]["sendEntry"]),
            ("D’s credit", payments[-1]["sendCredit"]),
            ("Y’s entry", payments[-1]["receiveEntry"]),
            ("Y’s credit", payments[-1]["receiveCredit"]),
        ),
        frame(
            "Swap two requests",
            "Exchange requests five and six. The order is now D D C X C D D.",
            "D · 65178",
            "Count successful final payments on opening 54. Each list contains two trials.",
            "D spends any returned payment before the final request. All four trials end in refusal.",
            ("Original · I", "2 of 2"),
            ("Original · II", "0 of 2"),
            ("Swap · I", "0 of 2"),
            ("Swap · II", "0 of 2"),
        ),
        frame(
            "Carry the table forward",
            "Choose the four preparations on opening 54. Before testing 71 and 84, fix the marks, offers and predictions.",
            "U, C and D",
            "Compare the free pair, both isolated replies, the joint payment and the swapped order.",
            "All eight further trials agree. The seven stations repeat their local payment conditions even though V’s earlier book differs. All three openings came from an earlier selection.",
            *((f"Opening {k}", f"{n} of 4") for k, n in transfers.items()),
        ),
    ]
    frames[0]["source"] = ROOT + "/SIDES.md"
    return [
        dict(
            id="two-sides",
            rows=["OW-03", "OW-30"],
            title="Can one payment reveal what neither side can tell?",
            source=ROOT + "/RESULT.md",
            preparation="A bounded Level 202 patch. Two lists give the same odds on either side alone. A joint test reads the difference between them.",
            scope="OW-03 and OW-30 need phase measurements. This is a binary correlation. The laboratory supplies the equal weights. Two classical bits reproduce it. A free matter clock and its frequency–wavelength relation remain open.",
            frames=frames,
            payments=payments,
            paymentsLabel="Opening 54, list I, row b. Follow requests 2, 3, 4, 6 and 7. The first goes to station 65173 outside this route. D refuses the fifth.",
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
