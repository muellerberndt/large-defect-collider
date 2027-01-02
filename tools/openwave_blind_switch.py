"""Replay the local switch at 0 and the competing signed entries at 31."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "2eb4a4d4bc64cb509a3c4b31164dede41a2661d6"
PATH = "openwave/anchor_test/full_opening/exits/switch"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PATH}"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-blind-switch.json"
)


def evidence(lab):
    """Use first comparisons only for the display. The lab checks both in each pair."""
    pages = {}
    for flip, cold, rows in lab["archive"]():
        slots, _, _ = lab["X"]["initial"](1744, flip, lab["R"]["compact"](cold))
        chart = {v: (lab["X"]["DOORS"][v], slots[v]) for v in range(38)}
        for choices, (setup, rounds, _) in rows:
            a, b, k = choices[0]
            _, main, close, last = rounds[0]
            word = bytes.fromhex(main[31])
            pages[flip, a, b, k] = word
            if flip or choices != [[2, 1, 2], [2, 1, 2]]:
                continue

            def join(blocks):
                return {v: b"".join(bytes.fromhex(z[v]) for z in blocks) for v in chart}

            # Keep both sides of every payment. Opening counts include clearance
            # and the two preparatory issues before the local comparison starts.
            before = join([cold, *setup])
            books = join([cold, *setup, main, close, last])
            offset = len(before[31])
            assert offset == 157 and sum(x % 8 >= 3 for x in before[31]) == 77
            tickets = []
            for index, op in enumerate(word[:17], offset + 1):
                code = op % 8
                ordinal = sum(x % 8 == code for x in books[31][:index])
                if code < 3:
                    event = payment(chart, books, 31, chart[31][0][code], ordinal)
                    assert event["sendEntry"] == index
                else:
                    event = payment(chart, books, chart[31][1][code - 3], 31, ordinal)
                    assert event["receiveEntry"] == index
                tickets.append(event)
            assert tickets[15]["to"] == 36 and tickets[15]["sendCredit"] == 85
            assert tickets[16]["from"] == 36 and tickets[16]["receiveCredit"] == 86

    assert len(pages) == 16
    for flip, prefix in ((False, 15), (True, 14)):
        same = pages[flip, 2, 1, 2]
        different = pages[flip, 2, 4, 2]
        assert same[:prefix] == different[:prefix] and same[prefix] != different[prefix]
        assert different == pages[flip, 2, 1, 3]
        if flip:
            assert (same[14], different[14]) == (253, 251)
        else:
            assert (same[15:17], different[15:17]) == (
                bytes([249, 253]),
                bytes([253, 249]),
            )
    return tickets


def rhythm(candidate):
    path = (candidate / PATH).parent / "rhythm"
    source = SOURCE.rsplit("/", 1)[0] + "/rhythm/"
    panel = reader(path / "read.py")["check"]()
    assert len(panel) == 198
    assert max(reader(path / "cycles.py")["verify"]().values()) == 77
    comparisons = reader(path / "arrival.py")["check"]()
    assert [comparisons[False, z, 73] for z in ("B", "AB", "BB")] == [
        (73, 150, None),
        (73, 158, None),
        (73, None, 158),
    ]
    assert list(map(len, reader(path / "anywhere.py")["check"]())) == [70, 216, 77]
    rel = reader(path / "relative.py")
    assert rel["check"]() == {0: 8, 1: 88, 2: 54}
    assert {
        val for w, val in rel["dictionary"]().items() if w.startswith("-ab--a-b-a")
    } == {0, 1}
    steps = [
        frame(
            "Make the second reading without time stamps",
            "On a fresh copy of 1744, give 34 one grant, 37 one grant, both or neither. Let each clear. Load 1 with 138 grants and 0 with 138 on its second new receipt.",
            "32 · incoming + and outgoing −",
            "After loading, stop paying. At 32 keep just the signs. In postings 97–144, each twelve-entry period has six of each.",
            "D stands for ++−− and S for +−+−. The order changes. The period stays the same.",
            ("Neither", "DSS"),
            ("Either", "DDS"),
            ("Both", "SDS"),
        ),
        frame(
            "Predict the cost of a later job",
            "After clearance, how many more grants must be spent before a single release at 26 gives both 13 and 16 at least three receipts?",
            "32 · phase from the blank",
            "The first harmonic of those signs advances one sixth of a turn per grant saved. Even two grants at 37 save just one.",
            "The 72 comparisons work at 1744. The joint test fails on opening 519. The price changes phase while the period stays fixed.",
            ("0°", "Spend 2"),
            ("60°", "Spend 1"),
            ("120°", "Spend 0"),
        ),
        frame(
            "Hide the launch",
            "Inside the repeating rhythm, 32 distinguishes two contacts, a and b. Two consecutive receipts make a double.",
            "32 · who paid next",
            "If doubles begin four or eight entries apart, spend one. If twelve apart, take the next four isolated receipts and compare their two pairs.",
            "Each pair uses both contacts. The table needs eleven entries here. With preparation complete before launch, 34 entries anywhere in the discharge suffice.",
            ("a b then a b", "Spend 2"),
            ("a b then b a", "Spend 0"),
            ("Tested releases", 150),
        ),
        frame(
            "Watch for the first change",
            "Now load 576 at each source. Add one grant at 37 after its 73rd new receipt. Compare each detector to a copy without that extra grant.",
            "32 and 33 · postings since launch",
            "The first sign change depends on the preparation. After a prior grant at 37, the extra grant shows up only at 33 through posting 288.",
            "All 72 comparisons match. The shift includes handling. Neither a travel speed nor a frequency tied to rest energy follows.",
            ("Nothing prepared", "32 at 150"),
            ("34 prepared", "32 at 158"),
            ("37 prepared", "33 at 158"),
        ),
    ]
    for step, page in zip(
        steps, ["PLAN.md", "README.md", "RELATIVE.md", "ARRIVAL.md"], strict=True
    ):
        step["source"] = source + page
    return steps


def export(candidate):
    lab = reader(candidate / PATH / "blind.py")
    assert lab["check"]() == 256
    tickets = evidence(lab)
    assert reader(candidate / PATH / "relay.py")["check"]() == 256
    steps = [
        frame(
            "Choose two appointments",
            "On Level 0, opening 1744, let 37 pay once to collection, then 34. Set aside one grant for each as the next round begins.",
            "34 and 37 · local receipts",
            "Each worker gets its last grant early or late on its own receipt counter. Try all four combinations.",
            "Matching means both early or both late. The workers need no shared clock.",
            ("Worker", "Early / late"),
            ("34", "2 / 4"),
            ("37", "1 / 4"),
        ),
        frame(
            "Let 0 set the switch",
            "At worker 0 the operator adds two grants after its second new receipt. Repeat with the same grants one receipt later.",
            "0 · switch operator",
            "At either setting compare every signed entry at 0 through both closing batches. Include the record of its grants.",
            "Worker 0 can tell which setting it used. Its own book reveals neither appointment.",
            ("Settings", "2 or 3"),
            ("Inputs per setting", 4),
            ("Books at 0 per setting", 1),
        ),
        frame(
            "Read both sides of the payment",
            "Use the second receipt at 0 and two early appointments. In Payments, follow 31’s first 17 entries in order.",
            "31 · ordinary payer priority",
            "Count both issues and receipts. The first 15 entries agree across all four choices. Entry 16 reveals whether the appointments match.",
            "On a match, 31 pays 36 before hearing from 36. On a difference the order reverses. Listing only the incoming payers hides the distinction.",
            ("Starting credit", 77),
            ("Entry 16", "To 36"),
            ("Entry 17", "From 36"),
            ("New credit", tickets[16]["receiveCredit"]),
        ),
        frame(
            "Wait one more receipt",
            "Let 0 act at receipt 3. Keep both workers’ appointment choices and the total funding unchanged.",
            "31 · signed payments",
            "Worker 31 now receives from 36 at entry 16 on all four trials. The signed payments stay identical through both closing batches.",
            "Under reversed priority the first distinction comes at entry 15. This compares signed payments only.",
            ("Ordinary · first difference", 16),
            ("Reversed · first difference", 15),
            ("Late setting · distinct books", 1),
        ),
        frame(
            "Check what each side knows",
            "Give both matching choices equal weight. Do the same for the two differing choices. Keep 0’s setting fixed.",
            "7 and 37 · signed payments",
            "Worker 7 can identify 34’s choice. Worker 37 knows its own. Each sees the same two signed pages equally often in both groups.",
            "Together they can compare choices directly. The laboratory supplies the balance between trials.",
            ("Each side · early", "1 in 2"),
            ("Each side · late", "1 in 2"),
            ("Together", "Match or differ"),
        ),
        frame(
            "Check the clock marks too",
            "Each arrival carries the latest credits known for 0 and 11. The journal at 31 omits the history of those two numbers.",
            "31 · a richer instrument",
            "At the later setting, 31 could sample the marks on receipts 6 and 7. They distinguish three cases even though all signed payments agree.",
            "The best guess about agreement improves from one half to three quarters. Observer 0 still has no information about the choices.",
            ("Only signed entries", "2 of 4"),
            ("With marks", "3 of 4"),
        ),
        frame(
            "Ask two questions with one instrument",
            "At 9 the same 42 signed entries occur in every round. Save the latest credit of 0 on receipts 3 and 13. Take the difference.",
            "9 · a difference of 13 or 14",
            "When 0 acts on 2, a difference of 14 means the choices match. When 0 acts on 3, it means 34 chose early. Otherwise the difference is 13.",
            "In the first round, 9 starts this comparison at 102. Workers 24 and 27 receive the same final mark in turn.",
            ("Match, 0 acts on 2", 116),
            ("Differ, 0 acts on 2", 115),
            ("34 early, 0 acts on 3", 116),
            ("34 late, 0 acts on 3", 115),
        ),
        frame(
            "Try every next choice",
            "Run every ordered pair of the eight settings without resetting the workers. Repeat with reversed payer priority.",
            "31 · two successive comparisons",
            "Close each round with grants at 0 and 1, then a final pulse at 1. The original probe at 26 gives the same signed record after every pair.",
            "This tests a paid comparison of local timing. Ordinary transfers explain it. No quantum phase, rest frequency or wave speed is measured.",
            ("Ordered pairs", 128),
            ("Comparisons", 256),
            ("Issues per comparison", 762),
            ("Unchanged probes", 128),
        ),
    ]
    steps[0]["source"] = SOURCE + "/BLIND_PLAN.md"
    steps[5]["source"] = SOURCE + "/FRONTS.md"
    steps[6]["source"] = SOURCE + "/RELAY.md"
    return [
        dict(
            id="blind-switch",
            rows=["OW-03", "OW-30"],
            title="Can 0 switch on a comparison without knowing either choice?",
            source=SOURCE + "/BLIND.md",
            preparation="Workers 34 and 37 each receive an early or late grant. A separate operator at 0 changes when worker 31 can tell whether the choices match.",
            scope="A controlled test on opening 1744. The laboratory supplies the appointments and grants. Each observer counts its own receipts.",
            frames=steps + rhythm(candidate),
            payments=tickets,
            paymentsLayout="ledger",
            paymentsLabel="Worker 31’s first 17 entries with both appointments early and 0 acting at receipt 2. Entries and credits include settlement. Compare payments 16 and 17.",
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
