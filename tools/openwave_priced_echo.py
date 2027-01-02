"""Show what worker 1 can forecast from the order of payments during a scan."""

import argparse
from gzip import decompress
from hashlib import sha256
from itertools import pairwise
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import reader

REV = "6e0f974560709695dee055db9eebdb05e50432ec"
PLAN = "db2ca2f18ff446d4b77fe3eb07e9e315b7eb2154"
DIR = "openwave/anchor_test/full_opening"
ROOT = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/{}/model/candidate_laws/level_indexed_repair/"
    + DIR
)
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-priced-echo.json"


def page(records, u):
    return b"".join(bytes.fromhex(row.get(str(u), "")) for _, row in records)


def follow(records, path, doors, slots, credit):
    """Date the probe from the signed opening and every earlier entry."""
    # From four to one at clearance, each worker has issued three more than
    # it has received. Opening version zero precedes the first payment.
    entry = [2 * n + 3 + len(page(records[:-1], u)) for u, n in enumerate(credit)]
    ticks = [
        t + sum(b >= 251 for b in page(records[:-1], u)) for u, t in enumerate(credit)
    ]
    books = [iter(page(records[-1:], u)) for u in range(38)]
    payments = []
    for u, v in pairwise(path):
        door = next(books[u]) - 248
        assert 0 <= door < 3 and doors[u][door] == v
        # Three doors in cyclic order. Each complete turn issued once on this door.
        ordinal = (entry[u] - ticks[u]) // 3 + 1
        entry[u] += 1
        if v != 38:
            assert next(books[v]) == 251 + slots[v].index(u)
            ticks[v] += 1
            entry[v] += 1
        payments.append(
            {
                "from": u,
                "to": v,
                "door": door,
                "ordinal": ordinal,
                "sendEntry": entry[u],
                "sendCredit": ticks[u],
                "receiveEntry": entry[v] if v != 38 else None,
                "receiveCredit": ticks[v] if v != 38 else None,
            }
        )
    assert all(next(book, None) is None for book in books)
    return payments


def export(candidate):
    folder = candidate / DIR
    plan = (folder / "SCAN_PLAN.md").read_bytes()
    assert (
        sha256(plan).hexdigest()
        == "e55735b650d60ae02bb1738c8a1cb4809470ab4a44f982c7c803a47ab73856da"
    )
    model = reader(folder / "predict.py")
    bids = model["audit"]()
    raw = decompress((folder / "scan.json.gz").read_bytes())
    assert (
        sha256(raw).hexdigest()
        == "c6b80dc126781f012c0842e2527d6f50ee84b145fd29a3b85c5dd3e1fad1d910"
    )
    panel = json.loads(raw)[0]
    records = {tuple(k): sample[1] for k, extra, sample in panel if not extra}
    assert len(records) == 43
    lab = model["S"]
    echo = reader(folder / "echo.py")
    doors, slots, _, base = lab["opening"]()
    clocks = lab["credits_at_cut"]
    words = {}
    probe = {}
    for k, run in records.items():
        scan = run[len(k) : -1]
        assert len(scan) == 162
        assert [sum(b >= 251 for b in page(scan, u)) for u in (1, 22, 35)] == [
            147,
            117,
            78,
        ]
        words[k] = [slots[1][b - 251] for b in page(scan, 1) if b >= 251]
        probe[k] = lab["read_w"](run[-1], doors, slots)
    blank, left, right = (25,), (25, 21), (25, 32)
    for p in (blank, left, right):
        prior = clocks(records[p][: len(p)], base)
        assert prior[1] == 102
        after = clocks(records[p][:-1], base)
        assert [after[i] for i in (1, 22, 35)] == [249, 194, 132]
    assert records[right][1][1] == {"32": "f9"} and doors[32][1] == 38
    assert clocks(records[blank][:-1], base) == clocks(records[right][:-1], base)
    assert words[blank][:33] == words[right][:33]
    assert [words[p][33] for p in (blank, left, right)] == [4, 10, 2]
    assert probe[left] == probe[right] == [28, -22, 22, -38]
    assert probe[blank] == [28, -22]
    assert [len(bids[p]) for p in (blank, left, right)] == [1, 0, 0]

    def route(k):
        return echo["ticket_path"](records[k][-1][1], doors, slots)

    short, long = route(left), route(right)
    assert route(blank)[:-1] == long[:31] and route(blank)[-2:] == [32, 38]
    assert long[30:] == [32, 21, 22, 35, 38]
    payments = follow(records[right], long, doors, slots, base)
    assert [t["receiveCredit"] for t in payments if t["to"] == 35] == [133, 134]
    assert [t["receiveCredit"] for t in payments if t["to"] == 22] == [195, 196, 197]
    hops = []
    for path in (short, long):
        i, j, k = [i for i, v in enumerate(path) if v == 22]
        assert path[i : j + 1] == [22, 13, 2, 13, 22]
        assert path[j + 1] == 21
        hops.append((k - j, path[j + 2]))
    assert hops == [(2, 22), (14, 6)]
    for u in (22, 35):
        assert page(records[left][-1:], u) == page(records[right][-1:], u)
        assert page(records[left], u) != page(records[right], u)
    for a, b, n, expected in ((14, 21, 52, (2, 4)), (10, 15, 109, (10, 2))):
        first, second = words[25, a], words[25, b]
        assert (
            first[: n - 1] == second[: n - 1]
            and (first[n - 1], second[n - 1]) == expected
        )
    assert probe[25, 14] == probe[25, 10] == [28, -22] and not probe[25, 15]
    assert len(bids[25, 10]) == 1 and bids[25, 15] is None
    # These four positions were found after the prefix forecasts were tested.
    code = {
        k: tuple(payers[i - 1] for i in (16, 34, 43, 52)) for k, payers in words.items()
    }
    winners = {k: c for k, c in code.items() if tuple(probe[k]) == model["WIN"]}
    assert winners == {
        (2, 34): (2, 10, 10, 10),
        (25, 21): (10, 10, 10, 4),
        (25, 22): (2, 10, 10, 4),
        (25, 32): (10, 2, 2, 2),
    }
    assert {k for k in code if code[k] in winners.values()} == winners.keys()
    frames = [
        frame(
            "Match the receipt counts",
            "Fund 25 on two copies. On one copy also bid one grant at 32. It goes straight to collection. Run the identical scan on both copies.",
            "Workers 1, 22 and W (35)",
            "Each worker counts incoming payments on its own clock.",
            "All 38 receipt counts still agree across copies. Worker 1 hears each of its three neighbours 49 times.",
            ("1 gains", 147),
            ("22 gains", 117),
            ("W gains", 78),
            ("Matching clocks", 38),
        ),
        frame(
            "Compare the 34th receipt",
            "Count receipts at 1 from the start of the scan. Keep the payer on each receipt. Ignore issues and the boundaries between grants.",
            "Worker 1",
            "The scan starts at credit 102. The first 33 payers match.",
            "At credit 136 the two lists separate. On these two preparations, hearing 2 predicts that W will finish the job.",
            ("No bid", words[blank][33]),
            ("Bid at 32", words[right][33]),
            ("Scan receipt", 34),
            ("Local credit", 136),
        ),
        frame(
            "Run the probe",
            "After the scan, release one unit at 18. Both routes reach 32 after 30 payments. Without the bid, 32 pays the collector. With the bid, it pays 21.",
            "W · worker 35",
            "W hears 28 at credit 133. Only the paid route returns from 22 at credit 134.",
            "W pays 22 after the first receipt and the collector after the second. Choose Matched payments to follow the probe after the bid at 32.",
            ("No bid · payers", "28"),
            ("Bid at 32 · payers", "28 then 22"),
            ("Payments shared", 30),
            ("Paid route", len(payments)),
        ),
        frame(
            "Move the bid to 21",
            "One grant at 21 also buys W’s job. Both probes take four payments from 22 back to 22 on the first echo. Compare the next return.",
            "Workers 1, 21 and 22",
            "At 1, scan receipt 34 comes from 10 or 2. At 22, the second echo spans credits 196 to 197 in both trials.",
            "After 22 pays 21, worker 21 sends straight back or detours via 6. Worker 22’s probe entries agree. Its earlier scan entries differ.",
            ("Bid at 21 · payer", words[left][33]),
            ("Bid at 32 · payer", words[right][33]),
            ("21 · second echo", f"{hops[0][0]} payments"),
            ("32 · second echo", f"{hops[1][0]} payments"),
        ),
        frame(
            "Test a longer list",
            "Allow all 43 preparations. After 25, compare one bid at 14 with one at 21. The first 51 scan payers at 1 agree.",
            "Worker 1 and W",
            "Use scan receipt 52 at 1. At W, check for a return from 22 during the probe.",
            "The bid at 14 fails. The bid at 21 succeeds. Across the full list, 52 payers suffice to identify each success.",
            ("14 · payer", words[25, 14][51]),
            ("21 · payer", words[left][51]),
            ("Preparations", len(records)),
            ("Successful", sum(tuple(v) == model["WIN"] for v in probe.values())),
        ),
        frame(
            "Predict the whole response",
            "After 25, bid at 10 or at 15. Both miss the job. Predict W’s probe entries and the cost of an extra bid that leaves W quiet before the probe.",
            "Worker 1 and W",
            "The first 108 scan payers agree. The next one separates these two trials.",
            "After 10, W hears 28 and one further grant would suffice. After 15, W hears nothing and no bid keeping W quiet can win.",
            ("10 · receipt 109", words[25, 10][108]),
            ("15 · receipt 109", words[25, 15][108]),
            ("10 · W receipts", 1),
            ("15 · W receipts", 0),
        ),
        frame(
            "Keep just four names",
            "Revisit all 43 preparations. Which earlier grants let W finish with no further bid?",
            "Worker 1",
            "Read the payers in order at scan receipts 16, 34, 43 and 52.",
            "Each list identifies one success. All other lists in this experiment predict a miss. This shorter test comes from reviewing the records afterward.",
            *[
                (f"{u} then {v}", ", ".join(map(str, winners[u, v])))
                for u, v in sorted(winners)
            ],
        ),
    ]
    frames[4]["source"] = ROOT.format(PLAN) + "/SCAN_PLAN.md"
    return [
        dict(
            id="priced-echo",
            title="Can the order of payers predict a purchase and an echo?",
            rows=["OW-02", "OW-03"],
            source=ROOT.format(REV) + "/SCAN.md",
            preparation="On the settled Level 0 sphere, a scan gives worker 0 one grant at a time, 162 times. During a separate probe, W must hear 28, pay 22, hear 22 and pay the collector.",
            scope="These forecasts use a calibrated list of preparations. The scan and probe have separate budgets. A bid prices one job in grants. Neither a rest energy nor an elapsed echo time follows from the payment counts.",
            paymentsLabel="After 25, the bid at 32 and the scan, worker 18 starts the probe. The collector is marked 38.",
            payments=payments,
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
