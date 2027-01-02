"""Check W's identical free books and forecasts from workers 12 and 17."""

import argparse
from collections import Counter
from gzip import decompress
from hashlib import sha256
from itertools import groupby
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import reader

REV = "2e6cef6638d2e8cf7561cda5d74d8e7deb58fbc9"
FOLDER = "openwave/anchor_test/full_opening/release/whole"
ROOT = (
    f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/"
    f"model/candidate_laws/level_indexed_repair/{FOLDER}"
)
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-whole-book.json"
DIGEST = "3115c9e662b5b9c972d7f1b0573d2242a24d8556df18144d919641e4170964ae"
W = 35
EXAMPLES = (10, 3, 16, 14)


def receipts(page, order):
    """Read each payer and every companion in its group of receipts."""
    result = []
    for incoming, batch in groupby(bytes.fromhex(page), lambda op: op >= 251):
        if incoming:
            payers = [order[op - 251] for op in batch]
            result.extend((v, tuple(x for x in payers if x != v)) for v in payers)
    return result


def observe(candidate):
    here = candidate / FOLDER
    lab = reader(here / "read.py")
    raw = decompress((here / "books.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == DIGEST == lab["DIGEST"]
    lab["audit"]()  # Check local service and the predecessors of W's receipt 10.
    words, rows = json.loads(raw)
    order = lab["BASE"]["opening"]()[1]
    free, answers, counts, control = {}, {}, Counter(), {}
    for flip, n, bid, tick, dose, cut, before, after in rows:

        def read(v):
            return receipts(words[after[v]], order[v][::-1] if flip else order[v])

        if not dose:
            if not flip and n == 96:
                free[bid] = words[before[W]], words[after[W]]
                if bid in (3, 23):
                    assert len(read(2)[5][1]) == 2
                    control[bid] = [others for v, others in read(28) if v == W][10]
            continue
        x, y = int(bool(read(12)[1][1])), int(bool(read(17)[7][1]))
        window = read(W)[tick : tick + 5]
        actual = tuple(int(bool(window[j][1])) for j in (0, 4))
        assert actual == (x, y if dose == 3 else 0)
        counts[dose] += 1
        names = tuple(v for v, _ in window)
        answers[flip, n, bid, tick, dose] = (names, actual, (x, y))
    assert len(free) == 38 and not free[3][0]
    same = [bid for bid in free if free[bid] == free[3]]
    assert tuple(same) == lab["BIDS"] and len(same) == 12
    bare = receipts(free[3][1], order[W])
    assert bare == [(28, ()), (22, ())] * 48
    assert control == {3: (), 23: (15,)}
    assert counts == {1: 96, 2: 96, 3: 96}
    return answers, counts, len(same), len(bare), control


def export(candidate):
    reports, counts, same, length, control = observe(candidate)

    def read(bid, flip=False, dose=3):
        return reports[flip, 96, bid, 30, dose]

    def bits(pair):
        return "".join(map(str, pair))

    def series(bid, flip=False):
        return " ".join(map(str, read(bid, flip)[0]))

    def pairs(bid):
        payers = read(bid)[0]
        return f"{payers[0]} / {payers[4]}"

    assert [bits(read(b)[1]) for b in EXAMPLES] == ["00", "01", "10", "11"]
    assert {series(b, True) for b in EXAMPLES} == {"28 22 28 22 28"}
    assert [read(b, True)[1] for b in EXAMPLES] == [read(b)[1] for b in EXAMPLES]
    frames = [
        frame(
            "Match the whole book",
            "Try each of the 38 workers as the second recipient, called the bidder. Let each release run to clearance without further grants.",
            "W · worker 35",
            "Start counting receipts when workers 0 and 1 get their grants.",
            "Twelve bids give W the same complete book as bid 3. The payers alternate. Each pays alone. W’s outgoing payments match too.",
            ("Matching bids", same),
            ("Receipts at W", length),
            ("Repeated pair", "28 then 22"),
            ("Pair repeats", length // 2),
        ),
        frame(
            "Ask two earlier witnesses",
            "Consecutive receipts before the next issue form an intake. Write 1 if a receipt shares its intake with another and 0 if it arrives alone.",
            "Workers 12 and 17",
            "Read receipt 2 at worker 12 and receipt 8 at worker 17, in that order.",
            "Both groups already lie in the history leading to W’s tenth receipt. These are predictions for four of the matching bids. W gets no extra message.",
            *((f"Bid {b}", bits(read(b)[2])) for b in EXAMPLES),
        ),
        frame(
            "Give W three units",
            "Run fresh copies. Give W three units just after its 30th receipt. Let it run freely again. Compare the first and fifth payers after the grant.",
            "W · worker 35",
            "Read the payers at receipts 31 and 35, in that order.",
            "The identical free books give way to four different pairs. Under ordinary priority, 28 means a lone payment and 22 means a shared intake at these marks.",
            *((f"Bid {b}", pairs(b)) for b in EXAMPLES),
        ),
        frame(
            "Check the two answers",
            "Count whether each marked receipt at W shares an intake. Compare these two answers with the earlier reports from workers 12 and 17.",
            "W · worker 35",
            "Read the groups containing receipts 31 and 35.",
            "All four answers match. A report that always predicts both answers needs at least four possible values. The two witnesses supply exactly four.",
            *((f"Bid {b}", bits(read(b)[1])) for b in EXAMPLES),
        ),
        frame(
            "Reverse intake priority",
            "Change the order in which workers record payments in each intake. Repeat the three-unit trial.",
            "W · worker 35",
            "Read all five payers from receipt 31 to receipt 35.",
            "The five names now agree across all four bids. The grouping still distinguishes them. On bid 3 receipt 31 arrives alone and receipt 35 shares its intake.",
            ("Bid 3 · ordinary", series(3)),
            ("Bid 3 · reversed", series(3, True)),
            ("Bid 14 · ordinary", series(14)),
            ("Bid 14 · reversed", series(14, True)),
        ),
        frame(
            "Reduce the grant",
            "Keep the same two witnesses. Give W one or two units instead of three at receipt 30.",
            "W · worker 35",
            "Read the same groups at receipts 31 and 35.",
            "The first answer still follows worker 12. The second is always zero. Bids 3 and 10 now agree, as do 14 and 16.",
            *((f"Bid {b} · 1 unit", bits(read(b, dose=1)[1])) for b in EXAMPLES),
        ),
        frame(
            "Try a different witness",
            "Return to the free runs. At worker 2 the sixth receipt belongs to a group of three on bids 3 and 23. Can this group size predict who joins W at worker 28?",
            "Worker 28",
            "Find W’s eleventh payment to 28. Read any other payer in the same group.",
            "Only bid 23 brings a second payer. The same intake size at worker 2 gives two different outcomes.",
            ("Bid 3 · companion", "None"),
            ("Bid 23 · companion", control[23][0]),
        ),
        frame(
            "Move the intervention",
            "Try the grant after W’s receipt 30 or 36. Give workers 0 and 1 either 96 each or 102 each at release. Repeat both priorities on all twelve bids.",
            "W and the two witnesses",
            "Check the first and fifth receipts after the grant, at 31 and 35 or 37 and 41.",
            "Every pair matches its prediction. These trials repeat the same twelve preparations. The comparison uses the completed books.",
            *(
                (
                    f"{dose} unit" + ("s" if dose > 1 else ""),
                    f"{counts[dose]} / {counts[dose]}",
                )
                for dose in (1, 2, 3)
            ),
            ("Total trials", counts.total()),
        ),
    ]
    frames[0]["source"] = ROOT + "/acquire.py"
    frames[-1]["source"] = ROOT + "/read.py"
    return [
        dict(
            id="whole-book",
            title="Can W’s identical books hide four different responses?",
            rows=["OW-03"],
            source=ROOT + "/README.md",
            preparation="On the whole Level 0 sphere, opening 5007, give one unit at 25 and let it clear. Do the same at the chosen bidder. Then release 96 units each at workers 0 and 1 together.",
            scope="This exploratory comparison shows what W’s receipt clock and a local grant can reveal. Ordinary classical payments explain the four responses. The test gives no quantum state dimension, physical period or rest energy.",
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
