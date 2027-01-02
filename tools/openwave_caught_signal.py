"""Replay the cost of a captured payment at rest and the later readings at U."""

import argparse
from functools import cache
from gzip import decompress
from hashlib import sha256
from itertools import pairwise
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader
from openwave_six_receipts import payment

REV = "7ed13c4cda3ec8dd37193d7608cac885bb358d90"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{PASSIVE}/CAUGHT_SIGNAL.md"
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-caught-signal.json"
)
DIGEST = "202ffeef23d26096f710d8ba56025aaaa46c22ea38862ca8672f8d20ca7e3bb6"


def issues(page):
    return bytes(q for q in page if q < 3)


def counts(chart, books, p, u):
    """Count U's issues between its third through seventh receipts from P."""
    marks = [payment(chart, books, p, u, n) for n in range(3, 8)]
    stops = [t["receiveEntry"] for t in marks]
    return "".join(
        str(len(issues(books[u][a : b - 1]))) for a, b in pairwise(stops)
    ), books[p][: marks[-1]["sendEntry"]]


def inspect(chart, roles, arms):
    u, _, _, _, v, y, _, p, _, _, _, g, j, k, *_ = roles

    def pages(words):
        return dict(zip(roles, map(bytes.fromhex, words), strict=True))

    (
        (start0, empty_price, probe0, free0, _, late),
        (start1, full_price, probe1, free1, _, unused),
    ) = arms
    assert unused is None and not any(pages(start0).values())
    before = pages(start1)
    assert before[g] == bytes([1, 2, 0]) and sum(map(len, before.values())) == 6
    assert tuple(chart[g][0][q] for q in before[g]) == (j, k, y)
    turn = [payment(chart, before, g, w, 1) for w in (j, k, y)]
    for i, leg in enumerate(turn, 1):
        assert leg["sendEntry"] == i and leg["receiveEntry"] == 1

    # On copies of the two settled preparations, the first new job is identical.
    plain = pages(probe0)
    paid = pages(probe1)
    assert (empty_price, full_price) == (2, 1)
    assert all(paid[w] == before[w] + plain[w] for w in roles)
    assert sum(map(len, plain.values())) == 2
    recipient = chart[y][0][plain[y][0]]
    back = payment(chart, paid, y, recipient, 1)
    assert back["sendEntry"] == 2

    blank, full, delayed = map(pages, (free0, free1, late))
    no_signal, clock = counts(chart, blank, p, u)
    reading, other = counts(chart, full, p, u)
    assert clock == other and no_signal == "3333"
    # Delay one grant until clearance. Compare outgoing jobs, excluding preparation.
    for w in roles:
        assert delayed[w].startswith(blank[w]) and full[w].startswith(before[w])
        assert issues(delayed[w]) == issues(full[w][len(before[w]) :])
    missing = len(issues(blank[y])) + 1
    assert delayed[y][len(blank[y])] == chart[y][0].index(g)
    assert issues(full[y])[missing - 1] == chart[y][0].index(g)
    return dict(
        empty=empty_price,
        full=full_price,
        recipient=recipient,
        blank=no_signal,
        reading=reading,
        path=[turn[-1], back],
        missing=missing,
        total=len(issues(full[y])),
        v=v,
    )


def phase(here, apparatus):
    raw = decompress((here / "caught_pairs.json.gz").read_bytes())
    assert (
        sha256(raw).hexdigest()
        == "dc6b646c9dd67211a5be1546221bffabb6094b295945b81d50c7df181b5b3afa"
    )
    outcomes = {}
    for level, rev, pr, case, arms in json.loads(raw):
        assert case == 3
        chart, roles = apparatus(level, pr)
        u, p = roles[0], roles[7]
        for occupied, (_, _, _, trials) in enumerate(arms):
            for plan, acts, words in trials:
                if len(acts) != 2:
                    continue
                pages = dict(zip(roles, map(bytes.fromhex, words), strict=True))
                marks = [
                    payment(chart, pages, p, u, n)["receiveEntry"] for n in (6, 7, 8)
                ]
                jobs = tuple(
                    len(issues(pages[u][a : b - 1])) for a, b in pairwise(marks)
                )
                assert (acts[1][1][1] is not None) == bool(
                    occupied and plan in ("25", "34")
                )
                assert outcomes.setdefault((level, occupied, plan), jobs) == jobs
    plans = ("24", "35", "25", "34")
    assert [outcomes[202, 1, q] for q in plans] == [(2, 4), (4, 2), (3, 3), (3, 3)]
    assert all(outcomes[202, 0, q] == (3, 3) for q in plans)
    assert [outcomes[5, 1, q] for q in plans] == [(2, 3), (4, 2), (3, 2), (3, 2)]
    return [
        frame(
            "Compare the two phases",
            "Use opening 3 with the capture. Offer X and H one job each at two of X’s receipt counts. Then stop giving instructions.",
            "U · 65180",
            "Split the jobs at U into two intervals, P6 to P7 and P7 to P8. Each row names the two dates at X.",
            "Every pair totals six. The first two pairs repeat a phase. The last two combine opposite phases and H pays again.",
            *(
                (
                    f"X {3 * int(q[0])}, {3 * int(q[1])}",
                    " / ".join(map(str, outcomes[202, 1, q])),
                )
                for q in plans
            ),
        ),
        frame(
            "Check the vacancy and the sphere",
            "Repeat the four pairs without the capture. Then put it back and try a complete Level 5 sphere.",
            "U and H",
            "Compare how often U splits the jobs equally. Check how often the total is six on the smaller sphere.",
            "The vacancy gives four equal splits on the patch. The sphere keeps H’s decision but loses the common total. A classical response to earlier payments can explain the comparison.",
            ("Equal, captured", sum(len(set(outcomes[202, 1, q])) == 1 for q in plans)),
            ("Equal, vacant", sum(len(set(outcomes[202, 0, q])) == 1 for q in plans)),
            ("Six on sphere", sum(sum(outcomes[5, 1, q]) == 6 for q in plans)),
            ("Trials each", 4),
        ),
    ]


def transfer(here):
    """Read the opening panel and then remove the six pilot blanks."""
    data = reader(here / "transfer_price.py")
    lib, passive = data["C"], data["P"]
    chart, roles = lib["panel"](202, 0)
    y = roles[5]
    assert y == 65163
    clocks = None
    counts, words_y, marks = [], [], []
    raw_panel = passive["load"]()
    follow = data["second_start"](raw_panel)
    for row in passive["trials"](raw_panel["202/0/0"]):
        books = {w: row[w].translate(passive["STRIP"]) for w in roles}
        pair = lib["clock"](chart, roles, books, 11)
        if clocks is None:
            clocks = pair
        assert pair == clocks
        code = data["flag"](books[y])
        jobs = lib["marks"](chart, roles, books, 11)[1][4:10]
        assert jobs == data["forecast"](code, True)
        counts.append(jobs)
        words_y.append(books[y])
        marks.append(lib["marks"](chart, roles, books, 11)[0][8:20])
        assert data["detector"](books[roles[0]]) * 3 == marks[-1]
    assert len(counts) == 96
    raw = decompress((here / "empty_y.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == data["DIGEST"]
    pilots, held, changed = [], {}, []
    blanks = {}
    for rev, i, words in json.loads(raw):
        if rev:
            continue
        books = lib["pages"](roles, words)
        jobs = lib["marks"](chart, roles, books, 11)[1][4:10]
        assert jobs not in ("242424", "424242")
        blanks[i] = lib["marks"](chart, roles, books, 11)[0][8:20]
        if lib["clock"](chart, roles, books, 11) != clocks:
            changed.append(i)
        elif i in lib["CASES"]:
            assert jobs == "333333"
            pilots.append(i)
        else:
            held[i] = jobs
    misses = {i: w for i, w in held.items() if w != "333333"}
    assert (len(pilots), len(held), len(changed)) == (6, 23, 67)
    assert misses == dict.fromkeys((38, 78, 86, 93), "333323")
    assert words_y[29] == words_y[93] and marks[29] != marks[93]
    assert follow[202, False, 0, 0] == (2, blanks[2])
    assert follow[202, False, 0, 1] == (1, marks[2])
    assert all(blanks[i] == "1010" * 3 for i in (1, 2, 3))
    switches = sum(
        blanks[i] == "10" * 6 and marks[i] == "01" * 6 for i in [*pilots, *held]
    )
    assert switches == 11
    return [
        frame(
            "Try all 96 openings",
            "Keep one resident at Y. Read Y’s entries 6, 10 and 16 after release. Write 1 for an issue and 0 for a receipt.",
            "Y · 65163 and U · 65180",
            "U counts its jobs in six intervals from P5 through P11. P and S keep the same clock records across all 96 starts.",
            "Code 101 picks out 42 repeats. Codes 001 and 110 pick out 24 repeats. We chose these questions after seeing the panel. The same price gives 91 flat readings.",
            ("424242", counts.count("424242")),
            ("242424", counts.count("242424")),
            ("333333", counts.count("333333")),
        ),
        frame(
            "Test the withheld vacancies",
            "Empty Y and repeat the 96 starts. Keep matching P and S records and set aside the six earlier blank tests.",
            "U · 65180",
            "Predict three jobs per interval from P5 through P11. Compare the 23 new starts with both clock records intact.",
            "Openings 38, 78, 86 and 93 lose one job in the fifth interval. None of the 96 vacancies gives three alternating pairs.",
            ("Clocks differ", len(changed)),
            ("Pilots", len(pilots)),
            ("333333", len(held) - len(misses)),
            ("333323", len(misses)),
        ),
        frame(
            "Listen to both payers",
            "Compare openings 1, 2 and 3. On each, a separate purchase saves one grant. At U write 1 when C joins a payment from P or S.",
            "U · 65180",
            "Start with P5, S5, P6 and S6. Each four-mark block repeats three times. Each blank gives 1010.",
            f"On {switches} matched pairs, including opening 2, C switches from P to S without changing the job counts. One price can give two different rhythms or no change.",
            ("Blank", blanks[2][:4]),
            *((f"Opening {i}", marks[i][:4]) for i in (1, 2, 3)),
        ),
        frame(
            "Can Y tell the difference?",
            "Compare occupied openings 29 and 93. Y has the same entire record after release in both.",
            "Y · 65163 and U · 65180",
            "U reads P5, S5, P6 and S6 again. Each run still gives three jobs per interval.",
            "U can tell the two patterns apart. On the occupied panel, U’s own entries 2, 7 and 13 classify the later pattern. We found this rule after seeing the data.",
            ("Entries at Y", len(words_y[29])),
            ("Opening 29", marks[29][:4]),
            ("Opening 93", marks[93][:4]),
        ),
    ]


def export(candidate):
    here = candidate / PASSIVE
    apparatus = cache(reader(here / "caught_signal.py")["apparatus"])
    raw = decompress((here / "caught_signal.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == DIGEST
    records = {}
    for lev, rev, pr, case, arms in json.loads(raw):
        result = inspect(*apparatus(lev, pr), arms)
        assert result["reading"] == (
            "4242" if case in (1, 12) else "3333" if case == 3 else "2424"
        )
        if case in (3, 54):
            assert result["recipient"] == result["v"]
        records[lev, rev, pr, case] = result
    assert len(records) == 36
    first, opposite, control = (records[202, False, 0, case] for case in (1, 54, 3))
    path = first["path"]
    assert [(t["from"], t["to"]) for t in path] == [(65252, 65163), (65163, 65252)]
    assert path[0]["receiveEntry"] < path[1]["sendEntry"]
    assert opposite["recipient"] == control["recipient"] == 65166
    return [
        dict(
            id="caught-signal",
            title="Can observers weigh a captured payment at rest?",
            rows=["OW-02", "OW-03", "OW-30"],
            source=SOURCE,
            preparation="Compare two settled preparations on a bounded Level 202 patch. Test the first payment on copies. Release the same surrounding activity on untouched copies and read U’s own clock.",
            scope="A grant measures local work here. The preparations, release and probe are supplied. The price alone leaves the later rhythm open and does not establish a universal rest energy.",
            paymentsLabel="Opening 1. G’s third payment reaches Y. On a copy after settlement, one grant lets Y pay G back. The release uses a separate copy.",
            payments=path,
            frames=[
                frame(
                    "Catch the third payment",
                    "Start with J, K and Y empty. Give G three grants. Its three issues fill J, K and Y in order and bring its door back to the start.",
                    "G · 65252 and Y · 65163",
                    "Wait until payments stop. On the blank, fill only J and K directly. Y has no receipt there.",
                    "Y has received one payment on the first preparation. It has yet to issue any payment on either preparation.",
                    ("To J", 65255),
                    ("To K", 65277),
                    ("To Y", path[0]["to"]),
                    ("G issue", path[0]["sendEntry"]),
                ),
                frame(
                    "Price Y’s first job",
                    "On a copy of each preparation, add grants to Y one at a time. Stop at its first payment.",
                    "Y · 65163",
                    "On opening 1, check the payment to G at both ends.",
                    "The capture saves one grant on the same first job. Both prices repeat on six openings, two receiving priorities and three placements.",
                    ("Blank price", first["empty"]),
                    ("Capture price", first["full"]),
                    ("Saved", first["empty"] - first["full"]),
                    ("Paired tests", len(records)),
                ),
                frame(
                    "Release without the probe",
                    "Use the untouched copies. Let the surrounding circuit run without another trigger. U calls receipts from 65157 its P marks.",
                    "U · 65180",
                    "Count U’s own outgoing jobs between P3 and P4, then between each successive pair through P7.",
                    "Opening 1 alternates. Opening 54 starts in the opposite phase. Each blank stays at three. The payer has the same record through its seventh payment to U within each pair.",
                    ("Blank", first["blank"]),
                    ("Opening 1", first["reading"]),
                    ("Opening 54", opposite["reading"]),
                ),
                frame(
                    "Try the same price again",
                    "On openings 54 and 3 the capture also changes the price from two grants to one. In both, Y’s first payment on the probe copy goes to V.",
                    "U · 65180 and V · 65166",
                    "Compare the same four intervals on the unprobed releases.",
                    "Opening 3 stays flat. Even knowing where the first payment goes and what it costs leaves the alternating response undecided.",
                    ("Recipient", control["recipient"]),
                    ("Price", control["full"]),
                    ("Opening 54", opposite["reading"]),
                    ("Opening 3", control["reading"]),
                ),
                frame(
                    "Pay after clearance",
                    "Return to the blank on opening 1. Let the release finish. Only then give Y one grant and let payments clear again.",
                    "Y · 65163",
                    "Count Y’s outgoing jobs from release and identify the first one missing from the blank.",
                    f"Job {first['missing']} goes to G. The late grant recovers that job and the final outgoing sequence. It leaves U’s earlier flat reading in the book.",
                    ("Blank jobs", first["missing"] - 1),
                    ("First missing", first["missing"]),
                    ("With capture", first["total"]),
                    ("Late grant", first["total"]),
                ),
                *phase(here, apparatus),
                *transfer(here),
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
