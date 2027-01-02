"""Predict a solitary handoff from cleared totals and compare the original tickets."""

import argparse
import json
from pathlib import Path

from openwave_flight import frame
from openwave_free_persistence import tickets
from openwave_reflection import reader

REV = "9cc1338253f21358a95134d43ef8ad57a65ef3e0"
FOLDER = "openwave/free_persistence"
ROOT = (
    f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/"
    f"model/candidate_laws/level_indexed_repair/{FOLDER}"
)
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-batch-test.json"


def export(candidate):
    r = reader(candidate / FOLDER / "batches/read.py")
    trials = r["invoices"]()
    doors, priority = r["target"](trials)
    r["check"](trials, doors, priority)
    r["force"]()
    assert r["ARMS"] == ((4,), (2, 2), (3,), (3, 1))

    def payees(mode, g):
        return tuple(
            doors[0][op % 8] for op in trials[False, 0, 1, mode, g][0] if op % 8 < 3
        )

    full, split, three, last = [payees(0, g) for g in r["ARMS"]]
    assert full == split == last == (11, 5, 3) and three == full[:2]
    assert payees(1, (4,)) == full and payees(1, (2, 2)) == full + (11,)
    assert all(payees(2, g) == payees(0, g) for g in r["ARMS"][:3])
    extra = payees(2, (3, 1))
    assert extra == full + (11,)
    unique = {
        (u, d) for flip, u, d, m, g in trials if not flip and m == 0 and g == (3, 1)
    }
    assert len(unique) == 114
    assert all(
        len(trials[False, u, d, 0, (3,)][u]) == 2
        and len(trials[False, u, d, 0, (3, 1)][u]) == 3
        for u, d in unique
    )

    # Opening credits and debits set the starting hands. Forecast from the
    # grant experiments' recipient table before reading the flight pages.
    h = r["H"]
    data = h["read"](
        "arrival/books.json.gz",
        "fcc5b232301ad7cf4b86bbcc6f33ee2ad089d4d7f54be82483309b15abbd6ac7",
    )
    hands = []
    for rows in data["opening"]:
        paid = sum(t["kind"] == "debit" for t in rows)
        assert rows[0]["stock"] + len(rows) - 1 - 2 * paid == 1
        hands.append((rows[0]["hand"] + paid) % 3)
    assert len(hands) == r["N"] and hands[0] == 0
    routes = []
    for u in r["U"]:
        ready = hands.copy()
        route = [u]
        while u != r["N"]:
            assert len(route) < 10000
            v = doors[u][ready[u]]
            ready[u] = (ready[u] + 1) % 3
            route.append(v)
            u = v
        routes.append(route)
    flights = []
    for route, (words, records, _) in zip(routes, data["flights"], strict=True):
        pages = [bytes.fromhex(words[str(u)]) for u in r["U"]]
        assert h["positions"](pages, route[0], doors, priority) == route
        flights.append(tickets(records, route, r["N"]))
    payments = flights[0]
    first, second = payments[:2]
    assert (
        routes[0][:3] == [0, 3, 12]
        and len(payments) == 41
        and payments[-1]["from"] == 34
    )
    assert len(flights) == 38 and sum(map(len, flights)) == 1879

    def order(q):
        return " → ".join(map(str, q))

    frames = [
        frame(
            "Split four grants",
            "Give worker 0 four grants at once. On a fresh copy give two, wait until payments stop, then give two more.",
            "Worker 0 and its neighbours",
            "Read 0’s payments in book order. The doors cycle from 1 to 2 to 0.",
            "Both trials give the same three payments. The neighbours’ receipt books agree too. No payment returns to 0.",
            ("Four · payees", order(full)),
            ("Two then two", order(split)),
        ),
        frame(
            "Change the rule",
            "Try spending both units whenever the balance is two. Then try spending both only when door 0 is next. Leave every other response unchanged.",
            "Worker 0",
            "Count payments by 0 at clearance. Compare the same two funding plans.",
            "The first change adds a fourth payment on the split. The door-specific change passes both tests.",
            ("Always · 4", len(payees(1, (4,)))),
            ("Always · 2 + 2", len(payees(1, (2, 2)))),
            ("Door 0 · 4", len(payees(2, (4,)))),
            ("Door 0 · 2 + 2", len(payees(2, (2, 2)))),
        ),
        frame(
            "Stop after three",
            "Give three grants on each of two copies. On the second copy add one grant after clearance.",
            "Worker 0 and its neighbours",
            "Compare the original rule with the door-specific change. Three grants pay 11 and 5, leaving one unit with door 0 ready.",
            "At balance two the original rule pays 3 once. The changed rule pays 3 and then 11. Only the first gives three payments in total.",
            ("Original · 3", order(three)),
            ("Original · 3 + 1", order(last)),
            ("Changed · 3", order(payees(2, (3,)))),
            ("Changed · 3 + 1", order(extra)),
        ),
        frame(
            "Test every door",
            "Repeat three and three plus one from every starting door at each worker. Use only the totals at clearance.",
            "All 38 workers",
            "Two payments leave the third door ready. Varying the start tests every possible next door.",
            "If each worker uses the same response to balance and next door across trials, one unit stays quiet and two give one payment in every case.",
            ("Workers", len(doors)),
            ("Doors per worker", 3),
            ("Cases matched", len(unique)),
        ),
        frame(
            "Make a free prediction",
            "Switch to the original settled sphere. Each worker has one unit. Give 0 one extra unit once. Follow the next door in each worker’s book.",
            "Workers 0 and 3",
            f"0 pays at its credit {first['sendCredit']}. Worker 3 receives at its own credit {first['receiveCredit']}.",
            f"Door 0 sends the extra payment to 3. Both record ticket {first['ordinal']}. Worker 3 then pays {second['to']}. Open Matched payments to follow the entire release.",
            ("0’s entry", first["sendEntry"]),
            ("3’s entry", first["receiveEntry"]),
            ("3’s next entry", second["sendEntry"]),
        ),
        frame(
            "Follow one job",
            "Predict a route from every starting worker on a fresh copy. After each receipt only the recipient can make the extra payment.",
            "All 38 workers",
            "Match each issue to its receipt until a worker pays the collector. Only the sender records that last payment.",
            "All 38 routes agree. The release from 0 ends when worker 34 pays the collector. The number of payments varies with the start.",
            ("Routes matched", len(flights)),
            ("Issues from 0’s run", len(payments)),
            ("All issues", f"{sum(map(len, flights)):,}"),
            ("Range", f"{min(map(len, flights))}–{max(map(len, flights))}"),
        ),
    ]
    frames[0]["source"] = ROOT + "/batches/PLAN.md"
    frames[3]["source"] = ROOT + "/batches/Batches.lean"
    frames[4]["source"] = frames[5]["source"] = ROOT + "/README.md"
    return [
        dict(
            id="batch-test",
            title="Can split grants predict a single handoff?",
            rows=["OW-04"],
            source=ROOT + "/batches/README.md",
            preparation="Whole Level 0 sphere, seed 5007, ordinary receipt order. Begin with all balances zero and worker 0 ready at door 1. Fund only 0.",
            scope="OW-04 tests whether one extra job can travel without splitting. This replay checks known routes. Local payment counts set no lifetime or particle identity.",
            payments=payments,
            paymentsLabel="Follow the separate release from worker 0. Match each ticket by sender, door and ordinal. Each credit count belongs to its own worker. 38 denotes the collector.",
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
