"""Check the signed readings at 18 and 31 and replay a delayed grant."""

import argparse
from collections import Counter
from gzip import decompress
from hashlib import sha256
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "d96a9fed69872057e183d091a4ef27be41c33387"
PATH = "openwave/anchor_test/full_opening/exits/rhythm/frequency/gate"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PATH}/"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-pulse-gate.json"


def readings(folder):
    data = decompress((folder / "records.json.gz").read_bytes())
    assert (
        sha256(data).hexdigest()
        == "4cd5a92a3ed62a5ab212c227ce050010f7651268ce97b4c0dcdf387aae0bcdd8"
    )
    panels = json.loads(data)
    counts = Counter()
    for flip, _, rows in panels:
        probes, totals = {}, {}
        for (p, one, zero, k, delay), (_, _, reports, _, pages, finish, probe) in rows:
            assert probes.setdefault(tuple(p), probe) == probe
            directed = [
                Counter(bytes.fromhex(pages[str(v)] + finish.get(str(v), "")))
                for v in range(38)
            ]
            assert totals.setdefault((one, zero), directed) == directed
            counts[flip, delay] += 1
            if delay is not None:
                t, _, size = reports[-1]
                assert t == (127 if p == [34] else 121) + 12 * k + delay
                assert size == (3 if t % 12 == 7 else 1)
            here = bytes.fromhex(pages["18"])
            there = bytes.fromhex(pages["31"])
            for j in (0, 3, 9) if delay is None else (k,):
                expected = delay is not None and ((p == [34]) == (delay == 0))
                assert (here[267 + 24 * j] >= 251) == expected
                signs = tuple(there[i + 18 * j] >= 251 for i in (191, 201))
                assert (signs[0] == signs[1]) == expected
    assert counts == {
        (flip, d): n
        for flip in (False, True)
        for d, n in ((0, 36), (6, 36), (None, 12))
    }
    raw = decompress((folder / "blind.json.gz").read_bytes())
    assert (
        sha256(raw).hexdigest()
        == "f957b3f9bb056bbc637e4c85104f65b3f1229888d222391f9aea5f1a785d0c75"
    )
    blind = Counter()
    for flip, _, rows in json.loads(raw):
        for (p, one, zero, k, j), (_, _, reports, _, pages, _, _) in rows:
            assert reports[-1][0] == 120 + 12 * k + j
            assert (bytes.fromhex(pages["18"])[267 + 24 * k] >= 251) == (j == 7)
            a, b = (bytes.fromhex(pages["31"])[i + 18 * k] >= 251 for i in (191, 201))
            assert (a == b) == (j == 7)
            blind[flip, j] += 1
    assert blind == {(flip, j): 36 for flip in (False, True) for j in (1, 7, 13)}
    return panels[0]


def export(candidate):
    folder = candidate / PATH
    flip, cold, panel = readings(folder)
    lab = reader(folder.parent / "read.py")
    slots, _, _ = lab["X"]["initial"](1744, flip, cold)
    chart = {v: (lab["D"][v], slots[v]) for v in (11, 17, 18, 31, 36)}
    _, _, reports, _, pages, _, _ = next(
        trial for key, trial in panel if key == [[34, 37], 240, 240, 0, 6]
    )
    books = {v: bytes.fromhex(pages[str(v)]) for v in chart}
    tickets = [payment(chart, books, 11, 18, n) for n in range(50, 55)]
    assert [t["sendCredit"] for t in tickets] == [150, 155, 156, 160, 163]
    assert reports[-4:] == [[121, 155, 1], [122, 156, 3], [125, 160, 2], [127, 163, 3]]
    tickets.extend(
        payment(chart, books, *row)
        for row in (
            (17, 18, 44),
            (31, 18, 32),
            (18, 31, 43),
            (11, 18, 56),
            (31, 36, 34),
        )
    )
    assert [t["receiveEntry"] for t in tickets[4:7]] == [255, 256, 257]
    assert [tickets[n]["sendEntry"] for n in (6, 9)] == [192, 202]
    assert tickets[7]["sendEntry"] == 258 and tickets[8]["receiveEntry"] == 268
    # Directly check the opposing setting in frame four, keeping ledgers separate.
    _, _, _, _, other, _, _ = next(
        trial for key, trial in panel if key == [[34, 37], 240, 240, 0, 0]
    )
    assert bytes.fromhex(other["31"])[191] % 8 == 3 + slots[31].index(28)
    assert bytes.fromhex(other["31"])[201] % 8 == chart[31][0].index(36)
    assert bytes.fromhex(other["18"])[267] % 8 == chart[18][0].index(31)

    steps = [
        frame(
            "Choose when to pay",
            "On Level 0 opening 1744, clear a grant at 34 for A and at 37 for B. Try each alone and both orders of the pair.",
            "18 · outgoing payments since launch",
            "Give 240 grants to 1 at launch and 240 to 0 on its second receipt. After 18 has made 120 payments, listen for a pulse from 11.",
            "Choose the switch in advance. Give 18 one grant after the pulse intake, or wait for a direct payment from 11 at least six issues later.",
            ("Now", "First pulse"),
            ("Later", "Wait 6 issues"),
            ("Control", "Wait for clearance"),
        ),
        frame(
            "Hear two different pulses",
            "Follow A then B with the later switch. Watch the receipt count that 11 reports to 18.",
            "18 · payments from 11",
            "Payment 51 carries a jump from 150 to 155. It arrives alone. The next three carry 156, 160 and 163. The jumps of four then three mark the next pulse.",
            "Payment 54 arrives with two others. The pulses are six issues apart, yet 18 can tell them apart by who pays alongside 11.",
            ("121 issues", "11 alone"),
            ("127 issues", "11, 17 and 31"),
        ),
        frame(
            "Give the grant after all three arrive",
            "18 enters the three receipts at 255, 256 and 257. It gets the grant after that intake and pays 31 at entry 258.",
            "31 · entries 192 and 202",
            "At 192, 31 pays 18. That payment is already in the three receipts. At 202, 31 pays 36. Both entries are outgoing.",
            "18 receives from 11 at entry 268. The observers agree on the result using different local entries. The ledger shows ten payments from this trial.",
            ("31 at 192", "Pays 18"),
            ("31 at 202", "Pays 36"),
            ("18 at 268", "Receives"),
        ),
        frame(
            "Flip the switch",
            "Repeat the pair with the same grants. This time 18 gets one grant just after the first pulse, when 11 pays alone.",
            "31 · the same two entries",
            "At 192, 31 receives from 28. At 202 it pays 36. Now the signs differ. At 268, 18 pays 31.",
            "With B alone the pair’s answers repeat. With A alone the first pulse comes after 127 issues and the answers reverse.",
            ("A · signs match", "Now"),
            ("B · signs match", "Later"),
            ("Pair · signs match", "Later"),
        ),
        frame(
            "Move the grant past clearance",
            "Allow one extra grant per worker at 6–9 and 12–19. After the discharge, give the remaining eleven, or all twelve in the control.",
            "18 and 31 · three listening windows",
            "In all 24 control runs 31 sees differing signs and 18 pays. Both readings match the forecast in 144 active runs across three budgets and both receipt priorities.",
            "For fixed loads every directed total agrees after the final grants. The later probe from 26 also agrees for each preparation. Local timing alone can explain the switch.",
            ("Active", "144 of 144"),
            ("Control", "24 of 24"),
            ("Quantum phase", "Open"),
        ),
        frame(
            "Cover the report from 11",
            "Keep the payer visible. Let 18 use only its own issue count to decide when to spend.",
            "31 · matching signs",
            "Test the next payment from 11 at 121, 127 or 133 issues. Shift these dates together in the two later windows. Only the middle date gives matching signs.",
            "All 216 trials agree. At a fixed spending date 31 gets the same answer for A, B and either pair. The pulse switch lets 18 send its phase comparison to 31.",
            ("121 issues", "Differ"),
            ("127 issues", "Match"),
            ("133 issues", "Differ"),
        ),
    ]
    steps[-1]["source"] = SOURCE + "BLIND.md"
    steps[0]["source"] = SOURCE + "PLAN.md"
    return [
        dict(
            id="pulse-gate",
            rows=["OW-03", "OW-30"],
            title="Can 31 tell which pulse 18 tested?",
            source=SOURCE + "README.md",
            preparation="Give 18 one grant on a pulse or six issues later. Read two signs at 31 and one at 18.",
            scope="Opening 1744. The laboratory supplies the switch and reading positions. A rest frequency and matter wavelength remain open.",
            frames=steps,
            payments=tickets,
            paymentsLayout="ledger",
            paymentsLabel="A then B, later grant, 240 at each source. Entries and payment numbers start at launch. The payment from 31 at 192 reaches 18 at 257 before the grant.",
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
