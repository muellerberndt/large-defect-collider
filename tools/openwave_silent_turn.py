"""Read isolated, connected and reordered replies at one fixed stop."""

import argparse
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

PLAN_REV = "f062d6c966e1eebc3d9ac796fb8c7cf36943b80c"
REV = "d97d3248ff8f584557d4f4289ebcde84d5846b03"
DIGEST = "e79481563d020eaf93e8bb96d8397025e57fde6f212a2eab499189163e71b75f"
FOLDER = f"{PASSIVE}/price_current/resting_pair/rim/probe/crossing"
ROOT = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-silent-turn.json"
U, C, X, H, V, Y, D = 65180, 65183, 65176, 65165, 65166, 65163, 65178
SITES = (62094, 65244)
CASES = (54, 71, 84)
PLAN, SWAP = "CHHVYYDC", "CHVHYYDC"
NAMES = {X: "X", C: "C", 65173: "65173", None: "Refusal"}


def track(chart, prefix, test):
    """Use full pre-stop ordinals to display a transfer on both books."""
    jobs, edits = test
    books = prefix.copy()
    route = []
    for job in jobs:
        assert job is not None
        u, v, door, slot, debit, credit = job
        books[u] += bytes([door])
        books[v] += bytes([slot])
        ticket = payment(chart, books, u, v, books[u].count(door))
        assert ticket["sendEntry"] == len(books[u])
        assert ticket["receiveEntry"] == len(books[v])
        assert debit == len(books[u]) - ticket["sendCredit"]
        assert credit == ticket["receiveCredit"]
        route.append(ticket)
    assert {
        str(w): books[w][len(prefix[w]) :].hex() for w in books if books[w] != prefix[w]
    } == edits
    # 1, 2 and 5 leave this path. They are checked above.
    return [route[j] for j in (2, 3, 5, 6, 7)]


def export(candidate):
    lab = reader(candidate / FOLDER / "read.py")
    # Check all 54 native tests, both isolated groups, the untouched returns
    # and the shortest connected distinctions on all three openings.
    lab["verify"]()
    keys, records = lab["load"](lab["LAB"]["FILE"], DIGEST)
    offers, old = {}, {}
    for case, site, start, _, stops, pages, tests in records:
        books = lab["F"]["decode"](keys, pages)
        pre = {w: books[w][:n] for w, n in zip(keys, stops, strict=True)}
        old[case, site] = pre
        offers[case, site] = {
            plan: tuple(t and t[1] for t in jobs) for plan, (jobs, _) in tests.items()
        }
        # Use only the original six releases for this calculated continuation.
        # Compare the first eight answers with the archived swapped trial.
        _, _, state = lab["cut"](keys, start, site, 6, 3, books, stops, case)
        continued = tuple(lab["offer"](state, lab["WHO"][w]) for w in SWAP + "VYD")
        assert continued[:8] == offers[case, site][SWAP]
        assert continued[8:] == (Y, D, offers[case, site][PLAN][-2])
        offers[case, site][SWAP + "VYD"] = continued
        if (case, site) == (54, 65244):
            payments = track(lab["CHART"], pre, tests[PLAN])
    for site in SITES:
        assert all(offers[case, site] == offers[54, site] for case in CASES)
        assert (
            offers[54, site]["+D"][-1]
            == offers[54, site]["HHVYYD"][-1]
            == offers[54, site][PLAN][-2]
        )
    first, books = [old[54, site] for site in SITES]
    assert sum(x < 3 for x in first[D]) + 1 == sum(x < 3 for x in books[D])
    assert [t["from"] for t in payments] == [H, V, Y, D, C]
    assert [t["to"] for t in payments] == [V, Y, D, C, X]

    def answers(probe, j, name):
        return [
            (f"{site} · {name}", NAMES[offers[54, site][probe][j]]) for site in SITES
        ]

    frames = [
        frame(
            "Fix the same stop",
            "Use both captures on opening 54. Give six extra units to 62094 on one copy and to 65244 on another. Let each run freely.",
            "U · 65180",
            "Count nine payments from P (65157). Stop after U’s next payment to S (65171) and the receipts from that service.",
            "U has identical records at both stops. Each test starts on a fresh copy here.",
            ("Extra units", 6),
            ("P receipts", 9),
            ("U’s entry", len(books[U])),
            ("U’s credit", sum(op >= 3 for op in books[U])),
        ),
        frame(
            "Ask each side alone",
            "Offer one job per letter. Keep new payments and refusals. Ask U, X, C and H on one copy or V, Y and D on another. The other side can receive but cannot answer.",
            "C · 65183 and D · 65178",
            "Compare only new replies, without old entries or ticket numbers. Ask X X C on the left. Ask D D on the right.",
            "C pays U and D refuses twice in either preparation. Even comparing both new books gives the same answers.",
            ("62094 · C", "Pays U"),
            ("65244 · C", "Pays U"),
            ("62094 · D", "Refuses twice"),
            ("65244 · D", "Refuses twice"),
        ),
        frame(
            "Can more offers help?",
            "Try Y D V D Y on the right. Y can pay once, to 65252 outside the group. V and D have nothing to spend.",
            "Y · 65163 and D · 65178",
            "After Y pays, no one on this side can pay again. On the left all four stations start with matching funds and next doors.",
            "Every isolated sequence therefore agrees, even if each answer chooses the next request. D’s earlier book can already distinguish the two preparations.",
            ("Y’s first payment", 65252),
            ("V’s payments", 0),
            ("D’s payments", 0),
        ),
        frame(
            "Let H reach V",
            "Now connect the groups. Offer C H H V Y Y D C without adding funds. C first pays U. H’s second payment reaches V.",
            "D · 65178 and C · 65183",
            "V pays Y. Y’s second payment reaches D. Compare where D pays on request seven and whether C can now pay on request eight.",
            "Only a payment from D to C lets C pay X. C’s last answer distinguishes the two preparations.",
            *answers(PLAN, -2, "D pays"),
            *answers(PLAN, -1, "C’s reply"),
        ),
        frame(
            "Follow the receipts",
            "Choose 65244 on opening 54. Open Matched payments to follow H → V → Y → D → C → X. Y’s first payment goes elsewhere.",
            "C · 65183 and X · 65176",
            "C records the receipt from D and then its payment to X. X confirms that payment in its own book.",
            "The entry numbers belong to separate books. Each station counts only its own receipts as credits.",
            ("C receives · entry", payments[-2]["receiveEntry"]),
            ("C pays · entry", payments[-1]["sendEntry"]),
            ("X receives · entry", payments[-1]["receiveEntry"]),
            ("X’s credit", payments[-1]["receiveCredit"]),
        ),
        frame(
            "Ask V one offer earlier",
            "Swap requests three and four. Use C H V H Y Y D C. Continue after every refusal.",
            "V · 65166 and C · 65183",
            "V refuses before H pays it. The first eight requests give V no further chance to pay Y.",
            "Y cannot reach D. Both D and C refuse their final offers on both copies.",
            *answers(SWAP, -2, "D’s reply"),
            *answers(SWAP, -1, "C’s reply"),
        ),
        frame(
            "Continue after the swap",
            "Keep the same copy after request eight. Add no funds. Ask V Y D in that order.",
            "V · 65166 and D · 65178",
            "Calculate the next three replies from the stopped books. V still has H’s payment. V pays Y, then Y pays D.",
            "The swap postpones the difference. On request eleven D again pays different recipients. Only one payment reaches C.",
            *answers(SWAP + "VYD", -1, "D pays"),
        ),
        frame(
            "How short can the test be?",
            "Start again at the same stop. Drop C’s two offers and try H H V Y Y D. No extra grants.",
            "D · 65178",
            "D now pays on request six in both preparations. Only the recipient changes.",
            "Checking all reachable replies on these seven stations gives two minimum lengths. The first difference in recipient needs six requests. The first difference between payment and refusal needs eight.",
            *answers("HHVYYD", -1, "D pays"),
            ("Recipient", "6 offers"),
            ("Success", "8 offers"),
        ),
        frame(
            "Give D one unit",
            "Return to the original stop. On a separate copy grant D one unit and ask D alone to pay once.",
            "D · 65178",
            "Compare D’s recipient with request seven in the connected test. Check D’s earlier payment count in the old book on opening 54.",
            "One earlier payment advances D’s next door. Ordinary local memory explains the difference. The new grant makes it readable without a relay.",
            ("62094 · earlier", sum(op < 3 for op in first[D])),
            ("65244 · earlier", sum(op < 3 for op in books[D])),
            *answers("+D", 0, "D pays"),
        ),
        frame(
            "Let U listen instead",
            "Leave the free copies untouched. Repeat the comparison on openings 71 and 84 with the same stop and requests.",
            "U · 65180",
            "After paying S, U first hears C and S together. Who arrives with P at its tenth payment to U?",
            "All three openings agree. They repeat the same seven local payment conditions. The comparison was chosen on 54 and applies to this pair of preparations.",
            ("62094 · P10", "P alone"),
            ("65244 · P10", "P and S"),
            ("Opening 71", "2 of 2"),
            ("Opening 84", "2 of 2"),
        ),
    ]
    frames[0]["source"] = ROOT.replace(REV, PLAN_REV) + "/PLAN.md"
    frames[6]["source"] = ROOT + "/CONTROL.md"
    return [
        dict(
            id="silent-turn",
            rows=["OW-03", "OW-30"],
            title="Can C tell two preparations apart after both sides answer alike?",
            source=ROOT + "/README.md",
            preparation="On a bounded Level 202 patch, compare fresh replies at the same stop on U’s clock. Connect the two groups, then swap two requests.",
            scope="OW-03 and OW-30 need a way to read phase. A remembered door explains these replies. The test establishes no quantum measurement, free matter clock or frequency–wavelength relation.",
            frames=frames,
            payments=payments,
            paymentsLabel="Opening 54 with six extra units at 65244. Follow requests 3, 4, 6, 7 and 8. Request 5 pays 65252 off this route.",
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
