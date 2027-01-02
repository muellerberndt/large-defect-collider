"""Check both suppliers, each buyer's replies and the paired grant bills."""

import argparse
from collections import Counter
from functools import cache
from gzip import decompress
from hashlib import sha256
from itertools import product
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

PLAN_REV = "1e6c107d75563062619bf4dd07a6f49d53225a6b"
REV = "aba6e25a04461cff21cc60e981d13c4f6368a532"
DIGEST = "87590b19fa711ab90c446b2d58aa548eba7993b1a9c4c394210dd57465600c16"
MORE = "5f6ba23c2b80d7003ef5d4c0327c7260264b9182d0b6b082c1c1dab24fb02983"
FOLDER = Path(PASSIVE).parent / "spatial/alias/capital"
ROOT = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-joint-bill.json"
TITLE = "Can a buyer tell when two launches disagree?"


@cache
def minimum(stock, queues):
    """Try each possible next payer. Earlier grants can wait until needed."""
    costs = []
    for i, queue in enumerate(queues):
        if not queue:
            continue
        funds = list(stock)
        grant = int(funds[i] == 0)
        funds[i] += grant - 1
        if queue[0] >= 0:
            funds[queue[0]] += 1
        more = list(queues)
        more[i] = queue[1:]
        costs.append(grant + minimum(tuple(funds), tuple(more)))
    return min(costs, default=0)


def check_jobs(chart, before, initial, group, bonus, sample):
    """Reproduce all replies and match both journal entries of each payment."""
    log, changes = sample
    a, b, w = group
    stock, doors = {}, {}
    for p in group:
        n, first = initial[p]
        debits = [t % 8 for t in before[p] if t % 8 < 3]
        assert all(d == (first + i) % 3 for i, d in enumerate(debits))
        stock[p] = n - 1 + len(before[p]) - 2 * len(debits)
        assert stock[p] >= 0
        doors[p] = (first + len(debits)) % 3

    records = before.copy()
    start = tuple(stock[p] for p in group)
    jobs = iter(log)
    trail = []
    paid = Counter()

    def act(p, grant=0):
        failed = not grant and not stock[p]
        assert next(jobs) == [p, grant, 8 * failed]
        if grant:
            stock[p] += grant
            paid[p] += grant
        elif not failed:
            d = doors[p]
            q = chart[p][0][d]
            stock[p] -= 1
            doors[p] = (d + 1) % 3
            if q in stock:
                stock[q] += 1
            records[p] += bytes([d])
            records[q] += bytes([3 + chart[q][1].index(p)])
            ordinal = sum(t % 8 == d for t in records[p])
            ticket = payment(chart, records, p, q, ordinal)
            assert ticket["sendEntry"] == len(records[p])
            assert ticket["receiveEntry"] == len(records[q])
            trail.append(ticket)
        return failed

    def buy(p):
        if act(p):
            act(p, 1)
            assert not act(p)

    if bonus is not None:
        act(a, 1)
        act(b, 2 + bonus)
    for p in (a, a, b, b, b):
        buy(p)
    if bonus is not None:
        assert paid == {a: 1, b: 2 + bonus}
    pending = act(b)
    assert not act(w)
    buy(w)
    two = paid[w]
    if pending:
        assert not act(b)
    cost = paid.total()
    buy(w)
    assert next(jobs, None) is None
    assert len(trail) == 9
    assert changes == {
        str(v): page[len(before[v]) :].hex()
        for v, page in records.items()
        if page != before[v]
    }
    if bonus is None:
        assert pending and paid.total() == cost
        for length in (8, 9):
            # Every successful order has the same per-sender recipient lists.
            queues = tuple(
                tuple(
                    group.index(t["to"]) if t["to"] in group else -1
                    for t in trail[:length]
                    if t["from"] == p
                )
                for p in group
            )
            assert minimum(start, queues) == cost
        return tuple(paid[p] for p in group)
    return two, paid[w], trail


def compare(candidate):
    source = reader(candidate / FOLDER / "acquire.py")
    lab = source["Q"]
    releases = lab["load"]()
    raw = decompress((candidate / FOLDER / "jobs.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == DIGEST
    launches = list(map("".join, product("fo", repeat=3)))
    rows = iter(json.loads(raw))
    extra = decompress((candidate / FOLDER / "minimum.json.gz").read_bytes())
    assert sha256(extra).hexdigest() == MORE
    followups = iter(json.loads(extra))
    totals = Counter()
    receipts = {}
    least = {}
    example = None
    for level, count in ((202, 6), (5, 4)):
        _, stations, rings, chart, _ = lab["LAB"]["layout"](level)
        groups = source["appointments"](stations, rings)
        centre, _, clock, _ = stations[1]
        token = 3 + chart[centre][1].index(clock)
        for scan, key in product((0, 1), launches):
            sphere, order, launch, init, stops = next(rows)
            assert (sphere, order, launch) == (level, scan, key)
            assert len(stops) == count
            books, _ = lab["validate_release"](
                chart, rings, key, releases[f"{level}/{scan}"][key]
            )
            initial = dict(zip(sorted(chart), init, strict=True))
            for k, (cuts, tests) in enumerate(stops, 1):
                before = {
                    v: books[v][:j] for v, j in zip(sorted(chart), cuts, strict=True)
                }
                assert sum(t % 8 == token for t in before[centre]) == k
                assert before[centre][-1] % 8 >= 3
                assert len(tests) == 4
                for index, test in enumerate(tests):
                    side, bonus = divmod(index, 2)
                    two, three, trail = check_jobs(
                        chart, before, initial, groups[side], bonus, test
                    )
                    pair = key[side : side + 2]
                    assert two == (not bonus and pair == ("of" if k % 2 else "fo"))
                    totals[level, bonus, "copies"] += 1
                    totals[level, bonus, "refusals"] += two
                    if (level, scan, key, k, index) == (202, 0, "off", 1, 1):
                        assert (two, three) == (0, 1)
                        assert trail[5]["from"] == 65178 and trail[5]["to"] == 65173
                    if (level, scan, key, k, index) == (202, 0, "off", 1, 0):
                        assert (two, three) == (1, 1)
                        example = trail
                        assert [(t["from"], t["to"]) for t in trail[5:]] == [
                            (65173, 65174),
                            (65173, 65178),
                            (65178, 65173),
                            (65173, 65266),
                        ]
                    if bonus:
                        continue
                    receipts[level, scan, key, k, side] = two, three
                    least[level, scan, key, k, side] = check_jobs(
                        chart, before, initial, groups[side], None, next(followups)
                    )
                    if k % 2 == 0:
                        x, y = receipts[level, scan, key, k - 1, side]
                        assert x + two == (pair[0] != pair[1])
                        assert y + three == 1
                        assert (
                            sum(
                                sum(least[level, scan, key, stop, side])
                                for stop in (k - 1, k)
                            )
                            == 5
                        )
                        totals[level, "pairs"] += 1
    assert next(rows, None) is None and example
    assert next(followups, None) is None and len(least) == 320
    assert least[202, 0, "off", 1, 0] == (0, 2, 1)
    assert least[202, 0, "off", 2, 0] == (1, 1, 0)
    for level, size in ((202, 192), (5, 128)):
        assert totals[level, 0, "copies"] == totals[level, 1, "copies"] == size
        assert totals[level, 0, "refusals"] == size // 4
        assert not totals[level, 1, "refusals"]
        assert totals[level, "pairs"] == size // 2
    print(len(least), "minimum bills checked with and without the third job")
    print("Buyer tests, paired bills and second-job refusals", totals)
    return example, receipts


def longer_jobs(candidate):
    """Match the longer native offers, then recount costs on paired copies."""
    ext = reader(candidate / FOLDER / "extended/read.py")
    ext["sweep"]()
    ext["check"]()
    reader(candidate / FOLDER / "extended/reference/read.py")["check"]()
    raw = decompress((candidate / FOLDER / "extended/orders.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == ext["ORDERS_HASH"]
    bills, sums = {}, {}
    for level, scan, key, k, side, samples in json.loads(raw):
        roles = {
            202: ((65266, 65178, 65173), (65180, 65158, 65157)),
            5: ((1576, 2032, 1937), (2034, 2046, 2045)),
        }[level][side]
        _, b, w = roles
        x, y = (v == ("o" if k % 2 else "f") for v in key[side : side + 2])
        for p, (log, _) in zip((19, 20, 21), samples, strict=True):
            amount = sum(grant for _, grant, _ in log)
            if p == 20:
                assert amount == 17 - x * y
                # W's last attempt succeeds before B finishes only at x=0.
                assert log[-1] == [w if x else b, 0, 0]
                if x:
                    assert [w, 0, 8] in log[-5:] and log[-2] == [b, 0, 0]
                    assert sum(g for v, g, _ in log if v == b) == 1 - y
            bills[level, scan, key, k, side, p] = amount
            if k % 2 == 0:
                total = amount + bills[level, scan, key, k - 1, side, p]
                assert sums.setdefault((p, x != y), total) == total
    assert len(bills) == 960
    assert [(sums[p, False], sums[p, True]) for p in (19, 20, 21)] == [
        (32, 32),
        (33, 34),
        (35, 35),
    ]
    return sums


def export(candidate):
    payments, receipts = compare(candidate)
    sums = longer_jobs(candidate)

    def bill(key, jobs=2):
        return sum(
            receipts[202, 0, key, k, side][jobs - 2] for side in (0, 1) for k in (1, 2)
        )

    frames = [
        frame(
            "Two neighbours supply one buyer",
            "On a bounded Level 202 patch, launch three circuits. Write f for the first phase and o for the opposite phase. Start with off, so only the left launch differs.",
            "Centre · 65180",
            "Stop a copy just after the first intake with a receipt from 65157. Use separate copies for every buyer, appointment and funding choice.",
            "The first buyer W sits between suppliers A on the left and B in the middle. Count grants W needs to finish two payments.",
            ("Supplier A", 65266),
            ("Buyer W", 65173),
            ("Supplier B", 65178),
            ("Launch", "off"),
        ),
        frame(
            "A payment falls short",
            "Give A one grant and B two. Ask A to pay twice, then B four times. Leave B’s fourth job pending if it refuses.",
            "W · 65173",
            "B pays W once. W’s first payment goes to 65174. W now has a job to pay B.",
            "B refused its fourth job. W also refuses its second. One additional grant to W lets it pay B.",
            ("A pays", "2 of 2"),
            ("B pays", "3 of 4"),
            ("W’s first job", "Pays 65174"),
            ("W’s second job", "Refuses"),
        ),
        frame(
            "Follow the grant back",
            "Give W the one grant, retry its second job and return to B’s pending request. Open Matched payments for all nine successful transfers.",
            "W · 65173 and B · 65178",
            "B receives W’s payment and can finish the fourth job. It pays W back. Ask W for one more payment.",
            "W pays A on the third job without another grant. The books show a shortfall that a return payment can clear.",
            ("W pays B · entry", payments[6]["sendEntry"]),
            ("B receives · entry", payments[6]["receiveEntry"]),
            ("W hears B · entry", payments[7]["receiveEntry"]),
            ("W’s third job", "Pays 65266"),
        ),
        frame(
            "Prepay the supplier",
            "Repeat off on a fresh copy at the same stop. Give B three grants in place of two. Count the extra grant even when W pays unaided.",
            "W · 65173",
            "B can finish all four jobs before W starts. W pays twice without help. Its third request now fails until another grant arrives.",
            "Moving one grant to B prevents the refusal at job two. Across both levels none of the 320 prepaid copies needs an extra grant at W for the first two jobs.",
            ("B’s initial grants", 3),
            ("W · first two jobs", 0),
            ("W · all three jobs", 1),
            ("Extra at B", 1),
        ),
        frame(
            "Compare two appointments",
            "Return to the original funding. Repeat on a separate copy stopped at the centre’s second receipt from 65157.",
            "W · 65173",
            "Add W’s grants for the first two jobs at these two stops. Only “of” needs help at the first stop. Only “fo” needs it at the second.",
            "One grant across the two stops tells W the neighbouring launches differ. A single refusal also reveals their order.",
            *[
                (key[:2], sum(receipts[202, 0, key, k, 0][0] for k in (1, 2)))
                for key in ("fff", "oof", "off", "fof")
            ],
        ),
        frame(
            "Count both differences",
            "Test the middle and right circuits on fresh copies with suppliers 65180 and 65158. Buyer 65157 follows the same instructions as W.",
            "Buyers · 65173 and 65157",
            "Add both buyers’ grants for two jobs over the paired appointments. Each change of phase between neighbours costs one.",
            "The combined bill counts zero, one or two differences. Changing every launch to its opposite preserves that count.",
            *[(key, bill(key)) for key in ("fff", "off", "fof", "ofo")],
        ),
        frame(
            "Buy a third job",
            "After finishing B’s fourth job on the ordinary copies, include W’s third payment. Repeat for the other buyer.",
            "Buyers · 65173 and 65157",
            "Count all grants at the buyers across both appointments. Each buyer now needs one, whatever the neighbouring launches.",
            "The combined price no longer separates these patterns. Who needs money first depends on the launches. The longer bill loses that difference.",
            *[(key, bill(key, 3)) for key in ("fff", "off", "fof", "ofo")],
        ),
        frame(
            "Repeat on a whole sphere",
            "The bounded patch informed the design. Repeat the fixed test on the complete Level 5 sphere. Use all eight launch patterns and both service scans.",
            "Level 5 · buyers 1937 and 2045",
            "The centre counts four primary receipts on Level 5 and six on Level 202. Pair consecutive stops without overlap. Each buyer gets a separate bill.",
            "For both levels every ordinary paired bill measures a difference at two jobs and totals one grant at three. The two scans repeat the test.",
            ("Level 5 · paired bills", "64 of 64"),
            ("Level 202 · paired bills", "96 of 96"),
            ("Level 5 · job 2 refusals", "32 of 128"),
            ("Level 202 · job 2 refusals", "48 of 192"),
        ),
        frame(
            "Start without extra grants",
            "On 320 fresh copies, give no grant in advance. Give one grant on refusal and retry, except for B’s fourth job. Let that payment wait until after W’s second.",
            "A, B and W · first buyer on Level 202",
            "Return to off. Count grants for both suppliers as well as the buyer. At the first stop B needs two and W one. At the second A and B each need one.",
            "The three workers need five grants across the two stops. W can make a third payment at both stops without any further help.",
            ("First · A, B, W", "0, 2, 1"),
            ("Second · A, B, W", "1, 1, 0"),
            ("Total · two W jobs", 5),
            ("Total · three W jobs", 5),
        ),
        frame(
            "Could another order cost less?",
            "Try every order of the same successful payments. Keep each worker’s recipient order. Outside recipients cannot pay back during the test.",
            "Both levels · one buyer and its two suppliers",
            "For each possible next payer, add a grant only when needed. Waiting until then preserves its next recipient. Keep the cheapest way to finish.",
            "Five is the minimum for every pair of stops on this short task. The original buyer’s shortfall reveals relative phase even though the least total funding stays constant.",
            ("Pairs checked", 160),
            ("Matching phases", 5),
            ("Opposite phases", 5),
            ("With W’s third job", 5),
        ),
        frame(
            "A longer purchase",
            "Use the same stops. Now require 20 payments from A, four from B and eight from W. Count every extra grant across all three workers.",
            "W and B · last two payments",
            "If W refuses its eighth job, let B pay first. On off at stop one, B needs one grant. Its last payment lets W finish.",
            "Across two stops, opposite launches need one more grant than equal launches. No order of these 32 payments per stop can lower either total.",
            ("Equal · 17 + 16", sums[20, False]),
            ("Opposite · 17 + 17", sums[20, True]),
        ),
        frame(
            "Change A’s quota by one",
            "Keep B at four payments and W at eight. Try 19 and 21 payments at A. Compare the two-stop minima for equal and opposite launches.",
            "All three workers · both levels",
            "All 960 purchases reach the predicted minima. The work counts were selected by calculation before running these purchases.",
            "Of the 7,140 quotas through 33 payments, only 20, 4, 8 keeps this difference. The extra grant depends on the task.",
            ("A pays 19 · equal", sums[19, False]),
            ("A pays 19 · opposite", sums[19, True]),
            ("A pays 21 · equal", sums[21, False]),
            ("A pays 21 · opposite", sums[21, True]),
        ),
    ]
    frames[0]["source"] = ROOT.replace(REV, PLAN_REV) + "/PLAN.md"
    for cut in frames[-2:]:
        cut["source"] = ROOT + "/extended/README.md"
    frames.append(
        frame(
            "Compare two reference bills",
            "Use the 20, 4, 8 job again. Add the bills from both neighbouring pairs over two stops. Try no launch, then both launches at every reader.",
            "Both levels · 80 reference purchases",
            "Each reference costs 17 per pair at each stop. The forecast from the primary marks alone missed all 40 purchases without a launch.",
            "The alternating pattern costs zero extra grants against either reference. This comparison cannot set a physical energy zero.",
            ("No launch", 68),
            ("Both launches", 68),
            ("Uniform · fff", 2 * sums[20, False]),
            ("Alternating · fof", 2 * sums[20, True]),
        )
    )
    frames[-1]["source"] = ROOT + "/extended/reference/README.md"
    return [
        dict(
            id="joint-bill",
            rows=["OW-03", "OW-30"],
            title=TITLE,
            source=ROOT + "/README.md",
            preparation="Two suppliers and one buyer compare phase choices through payments at two stops on a local clock.",
            scope="OW-03 and OW-30 need an independent comparison of phase and energy. These scheduled jobs measure funding for particular tasks. They establish no wave energy, rest frequency or matter dispersion.",
            frames=frames,
            paymentsLayout="ledger",
            payments=payments,
            paymentsLabel="Level 202, off, first stop at 65180. The second W job succeeds after a grant. Payments 7 and 8 show W paying B and B paying W back.",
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
