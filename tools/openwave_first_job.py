"""Replay a pair of job requests and the change in U's later readings."""

import argparse
from collections import Counter
from gzip import decompress
from hashlib import sha256
from itertools import groupby, pairwise, product
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "55e9224990ab244f09726097dc85631f331ea6fb"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}/FIRST_JOB.md"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-first-job.json"
DIGEST = "ebb47adb563ab4836e28564718ee13366f24edc0d26d5c82a4bfa27b6fd9b078"
SWITCH = "5b645bcad4866650e3340cb31b869791a9c168ca3c20b73c2c8f81cd8dfda57b"
OWN = "2fd95c98a919c99fc74546692ca04a22b4d6a6ba8f3ed8299e21819becd373f2"


def returns(trials):
    free, us, su = trials
    page = bytes.fromhex(us[1][1])
    assert us[2][1].startswith(us[1][1])
    signs = "".join(str(int(page[j - 1] < 3)) for j in (28, 34))
    for i, ((_, copies), (_, [forward]), (_, [backward])) in enumerate(
        zip(free[0], us[0], su[0], strict=True)
    ):
        issued = i % 2 == 0 and signs[i // 2] == "1"
        assert forward[0] and (forward[1] is not None) == issued
        assert backward[0] is None and backward[1]
        assert (copies[0][1] is not None) == issued
    assert free[2][0] == su[2][0]
    return signs


def companion(word, priority, p, s, c):
    # Count actual P and S arrivals. A C-only intake can change the group number.
    contacts = []
    for incoming, ops in groupby(bytes.fromhex(word), lambda q: q >= 3):
        if incoming:
            senders = [priority[q - 3] for q in ops]
            contacts.extend((v, int(c in senders)) for v in senders if v in (p, s))
    assert [v for v, _ in contacts] == [p, s] * 10
    return "".join(str(bit) for _, bit in contacts[12:])


def switch_control(here, priority, u, s, p, c):
    raw = decompress((here / "switch_job.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == SWITCH
    counts = Counter()
    other = 0
    for level, rev, flip, i, plan, arms in json.loads(raw):
        assert (level, rev, flip, i) == (202, False, False, 3)
        passive = companion(arms[0][2][0], priority, p, s, c)
        fast = plan in ("34", "12", "23")
        assert fast == (passive == "01010101")
        for order, (cuts, six, ten) in zip(product("-AB", repeat=4), arms, strict=True):
            hits = []
            for j, (op, (_, [tickets])) in enumerate(zip(order, cuts, strict=True)):
                assert len(tickets) == (0 if op == "-" else 2)
                if any(t and t[0] == s for t in tickets):
                    assert op == "A" and j in (0, 2)
                    assert tickets[0][:2] == [u, s] and tickets[1][:2] == [s, u]
                    hits.append(j)
            page = bytes.fromhex(six[1])
            assert hits == [j for j in (0, 2) if page[27 + 3 * j] < 3]
            word = companion(ten[0], priority, p, s, c)
            assert word == ("10101010" if len(hits) == 2 else passive)
            if fast:
                assert hits == [j for j in (0, 2) if order[j] == "A"]
                counts[tuple(hits)] += 1
            else:
                assert word == passive and len(hits) < 2
                other += 1
    assert counts == {(): 108, (0,): 54, (2,): 54, (0, 2): 27} and other == 729
    return frame(
        "Is one return enough?",
        "On opening 3, vary each of the four requests independently. Skip it, ask U first or ask S first. Run all 81 schedules for each of 12 pulse plans.",
        "S · 65171 and U · 65180",
        "For the three plans starting with 01010101 on the passive copy, sort by which returns S paid. Read U again from P7 through S10.",
        f"Only the {counts[0, 2]} runs with both returns switch to 10101010. Neither return alone changes the pattern. The other nine plans keep their patterns in all {other} runs.",
        ("Neither", counts[()]),
        ("P5 only", counts[0,]),
        ("P6 only", counts[2,]),
        ("Both", counts[0, 2]),
    )


def split_reading(here, g, charts, actors, reference, forecast):
    u, c, p, s = actors
    raw = decompress((here / "own_job.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == OWN
    matches = Counter()
    seen = set()
    for level, rev, flip, i, plan, arms in json.loads(raw):
        if level != 202:
            continue
        key = (rev, flip, i, plan)
        assert key not in seen
        seen.add(key)
        bits, unprobed = reference[key]
        chart = charts[flip]
        # Compare with the number of ordinary jobs U does immediately after P5 and P6.
        bursts = [
            tuple(ops) for _, ops in groupby(bytes.fromhex(unprobed), lambda q: q >= 3)
        ]
        slot = chart[u][1].index(p) + 3
        jobs_at_p = [len(b) for a, b in pairwise(bursts) if slot in a][4:6]
        assert bits == "".join(str(2 - n) for n in jobs_at_p)
        slot_s = chart[u][1].index(s) + 3
        jobs_at_s = [len(b) for a, b in pairwise(bursts) if slot_s in a][4:6]
        assert sum(jobs_at_p) + sum(jobs_at_s) == 6
        for menu, arm in zip(("SU", "US", "UU"), arms, strict=True):
            books, jobs = g["check_arm"](arm, chart, actors, None, menu)
            # A successful second request at U counts as a zero in S's code.
            decoded = "".join(
                str(int(bit) ^ (actor == "U"))
                for bit, actor in zip(jobs, menu, strict=True)
            )
            assert decoded == bits
            later = companion(books[u].hex(), chart[u][1], p, s, c)
            assert forecast[decoded] * 2 == later
            if menu == "UU":
                assert books[u].hex() == unprobed
            matches[menu] += 1
    assert len(seen) == len(reference) == 432
    return frame(
        "Split the two readings",
        "Try only P5 and P6. Ask U first each time. For the second job ask S at P5 and U at P6, or swap those roles.",
        "S · 65171 and U · 65180",
        "Count success at S as one and success at U as zero. Predict P7 through S10 on that same run.",
        "Both orders predict all eight bits. Two requests to U at each stop preserve its whole book. Every missed job after P returns after S, for six jobs in all four classes.",
        ("S then U", matches["SU"]),
        ("U then S", matches["US"]),
        ("U both times", matches["UU"]),
        ("Cases per order", len(seen)),
    )


def export(candidate):
    here = candidate / PASSIVE
    g = reader(here / "first_job.py")
    raw = decompress((here / "outside_job.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == DIGEST
    rows = json.loads(raw)
    assert len(rows) == 648
    chart, at = g["P"]["layout"](202, False)
    u, s, p, c = [at[v] for v in (2034, 1941, 2045, 2039)]
    assert (u, s, p, c) == (65180, 65171, 65157, 65183)
    forecast = {"00": "1010", "10": "0011", "01": "1100", "11": "0101"}
    charts = (chart, g["P"]["layout"](202, True)[0])
    priorities = tuple(x[u][1] for x in charts)
    reference = {}
    compared = changed = 0
    signs = {}
    words = {}
    plans = ("-", "3", "4", "34")
    for level, rev, flip, i, plan, trials in rows:
        result = returns(trials)
        if level != 202:
            continue
        free, us, su = [companion(t[2][0], priorities[flip], p, s, c) for t in trials]
        assert free == su == forecast[result] * 2
        reference[rev, flip, i, plan] = result, trials[0][2][0]
        assert us == (forecast["00"] * 2 if result == "11" else free)
        compared += 1
        changed += us != free
        if (rev, flip, i) != (False, False, 3) or plan not in plans:
            continue
        signs[plan] = result
        words[plan] = (free, us, su)
        if plan == "34":
            both = trials
    assert (compared, changed) == (432, 228)
    assert [signs[q] for q in plans] == ["00", "10", "01", "11"]
    assert words["34"][1] == words["-"][0]

    # Both return loops are paid in one continuing run.
    cuts, _, ten = both[1]
    books = {u: bytes.fromhex(ten[0]), s: bytes.fromhex(ten[1])}
    legs = []
    for n, index in ((5, 0), (6, 2)):
        prefix, [tickets] = cuts[index]
        out = payment(chart, books, u, s, n)
        back = payment(chart, books, s, u, n)
        assert out["sendEntry"] == prefix[0] + 1
        assert out["receiveEntry"] == prefix[1] + 1 == back["sendEntry"] - 1
        assert back["sendEntry"] == 28 + 6 * (n - 5)
        for leg, ticket in zip((out, back), tickets, strict=True):
            a, b, door, slot, debit, credit = ticket
            assert (a, b, door) == (leg["from"], leg["to"], leg["door"])
            assert books[b][leg["receiveEntry"] - 1] == slot
            assert leg["sendEntry"] - leg["sendCredit"] == debit
            assert leg["receiveCredit"] == credit
            legs.append(leg)
    assert all(
        a["receiveEntry"] < b["sendEntry"] and a["receiveCredit"] <= b["sendCredit"]
        for a, b in pairwise(legs)
    )
    free_jobs, paid_jobs = (
        sum(q < 3 for q in bytes.fromhex(t[2][1])) for t in both[:2]
    )
    assert (free_jobs, paid_jobs) == (30, 29)

    return [
        dict(
            id="first-job",
            title="Can two paid returns predict a neighbour’s next eight readings?",
            rows=["OW-03", "OW-30"],
            source=SOURCE,
            preparation="Opening 3 on a bounded Level 202 patch. At its own receipt 9 or 12, 65176 starts a two-payment pulse. Try neither, early, late or both. Use the same four job requests per observer with no extra grants.",
            scope="S’s two returns predict the passive copy and can change the later signal. Splitting the readings between S and U predicts the later signal in the same run. Counting jobs done on request measures gross work.",
            paymentsLabel="With both pulses, U pays S after the fifth and sixth arrivals from P. S returns each payment immediately at its own entries 28 and 34.",
            payments=legs,
            frames=[
                frame(
                    "Ask in a fixed order",
                    "U calls its payers 65157 and 65171 P and S. At the fifth and sixth arrivals from each, ask U for one job, then S for one. Continue even after a refusal.",
                    "U · 65180 and S · 65171",
                    "With both pulses, inspect the two payments from U to S and the immediate replies.",
                    "S completes a job after each P arrival. Each payment comes back to U, leaving zero net transfer on the two loops.",
                    ("U pays S", len(legs) // 2),
                    ("S pays U", len(legs) // 2),
                    ("First reply entry", legs[1]["sendEntry"]),
                    ("Second reply entry", legs[3]["sendEntry"]),
                ),
                frame(
                    "Read S’s two answers",
                    "S checks entries 28 and 34. Write one for an outgoing payment and zero for an arrival.",
                    "S · 65171",
                    "Read those entries on each continuing run. Check the bits against actual job receipts at the two P arrivals.",
                    "The two bits distinguish all four launches. A single total would give the same answer for early and late.",
                    ("Neither", signs["-"]),
                    ("Early", signs["3"]),
                    ("Late", signs["4"]),
                    ("Both", signs["34"]),
                ),
                frame(
                    "Predict the passive copy",
                    "Keep a separate copy running without the job requests. For each payment from P or S, U records one if 65183 pays in the same uninterrupted group of receipts.",
                    "U · 65180",
                    "Read P7, S7 through P10, S10. Compare each eight-bit word with the two earlier answers from S.",
                    f"Each pair of answers identifies a different repeating pattern. This correspondence holds on all {compared} Level 202 trials.",
                    *((signs[q], words[q][0]) for q in plans),
                ),
                frame(
                    "Reverse the requests",
                    "Ask S first, then U. Repeat on two Level 202 patches and the complete Level 5 sphere, including other openings and both receiving priorities.",
                    "S and U on each placement",
                    "Check each requested job against the tickets. Compare U’s record through its tenth S arrival with the passive copy.",
                    "S never completes a requested job when asked first. U’s full payment record then matches the passive copy in every trial.",
                    ("Trials", len(rows)),
                    ("S successes", 0),
                    ("Matching U records", len(rows)),
                ),
                frame(
                    "Keep the payments",
                    "Return to both pulses on the first patch. Leave the observer books running after U pays first and S sends both replies.",
                    "U · 65180",
                    "Count actual arrivals from P and S. An extra group from 65183 alone precedes P6. Read P7 through S10 again.",
                    f"Both pulses now give the same pattern as neither. Collecting the returns changed the pattern in {changed} of {compared} Level 202 trials, exactly those with two successes.",
                    ("Passive", words["34"][0]),
                    ("S first", words["34"][2]),
                    ("U first", words["34"][1]),
                    ("Neither, passive", words["-"][0]),
                ),
                switch_control(here, chart[u][1], u, s, p, c),
                frame(
                    "Count all jobs",
                    "Compare S’s entire book on the two copies with both pulses.",
                    "S · 65171",
                    "Count every outgoing payment through the stop at U’s tenth S arrival.",
                    "S did two jobs on request, yet its total issues at this stop fell by one. The requested jobs do not establish extra energy.",
                    ("Requested jobs done", signs["34"].count("1")),
                    ("Passive total", free_jobs),
                    ("U first total", paid_jobs),
                ),
                split_reading(here, g, charts, (u, c, p, s), reference, forecast),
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
