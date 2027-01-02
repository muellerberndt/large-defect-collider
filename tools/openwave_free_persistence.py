"""Replay the 38 single releases and both dated ends of the route from 37."""

import argparse
import json
from itertools import pairwise
from pathlib import Path
from runpy import run_path

from openwave_flight import frame

REV = "f4ef9ef1ab62459e72512c3aae33247c9ddab0c3"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/openwave/free_persistence/README.md"
OUT = (
    Path(__file__).resolve().parents[1]
    / "docs/player/data/openwave-free-persistence.json"
)


def tickets(books, route, sink):
    """Consume each station's entries in its own order along the forecast."""
    entries = [iter(book) for book in books]
    payments = []
    for u, v in pairwise(route):
        send = next(entries[u])
        assert send["kind"] == "debit"
        _, door, ordinal = send["contact"]
        receive = None
        if v != sink:
            receive = next(entries[v])
            assert receive["kind"] == "credit" and send["contact"] == receive["contact"]
            assert send["peer"] == receive["owner"]
        else:
            assert send["peer"] is None
        payments.append(
            {
                "from": u,
                "to": v,
                "door": door,
                "ordinal": ordinal,
                "sendEntry": send["version"],
                "sendCredit": send["clock"]["credit"],
                "receiveEntry": receive["version"] if receive else None,
                "receiveCredit": receive["clock"]["credit"] if receive else None,
            }
        )
    assert all(next(book, None) is None for book in entries)
    return payments


def export(candidate):
    base = candidate / "openwave/free_persistence"
    lab = run_path(str(base / "headline.py"))
    audit = lab["audit"]()
    assert json.loads((base / "RECEIPT.json").read_bytes()) == json.loads(
        json.dumps(audit)
    )
    data = lab["read"](
        "arrival/books.json.gz",
        "fcc5b232301ad7cf4b86bbcc6f33ee2ad089d4d7f54be82483309b15abbd6ac7",
    )
    opening = data["opening"]
    doors, _, examples = lab["local"](opening)
    assert examples[0] == (0, 149, 73)
    assert opening[0][149]["contact"][1] == 1 and doors[0][1] == 11
    assert opening[0][150]["clock"]["credit"] == 74
    table = lab["table"](opening, examples)
    paths = [lab["forecast"](opening, table, u) for u in lab["SITES"]]
    flights = [
        tickets(books, route, lab["N"])
        for (_, books, _), route in zip(data["flights"], paths, strict=True)
    ]
    lengths = list(map(len, flights))
    assert lengths == audit["lengths"]
    payments = flights[37]
    first, last = payments[0], payments[-1]
    assert len(payments) == 42 and first["to"] == 26 and last["from"] == 34

    # The preparation control has compressed outlet entries, not absolute clocks.
    # Extend 37's opening receipt count and book index by those entries.
    trials = lab["read"](
        "../exchanged_sources/mixed/batch/books.json.gz",
        "496b8a4668c31e2c647466f9f9fa1a737c5fd7c6a07cf0683ebf02befed58027",
    )
    control = trials["cold"]["0"]
    prep = bytes.fromhex(control["outletBooks"][0][37 - 32])
    challenge = [bytes.fromhex(w) for w in control["challenges"]["37"]["allNewWords"]]
    assert sum(map(len, challenge)) == len(challenge[37]) == 1
    door = challenge[37][0] % 8
    assert doors[37][door] == lab["N"]
    assert 0 in audit["immediate_from_37_after_triples"]
    credit = opening[37][-1]["clock"]["credit"] + sum(b % 8 >= 3 for b in prep)
    entry = len(opening[37]) + len(prep)
    assert (entry, credit, door) == (114, 55, 1)
    return [
        dict(
            id="free-persistence",
            title="Can 38 stations predict every step of a free release?",
            rows=["OW-04"],
            source=SOURCE,
            preparation="On a complete Level 0 sphere, each trial starts from a copy of the same settled books. One station gets one extra unit. No further grants follow.",
            scope="OW-04 tests whether a single payable job stays localized until collection. The preparation determines how soon it exits. The records do not identify a particle species.",
            payments=payments,
            paymentsLabel="Match each issue and receipt by sender, door and ticket number. In this replay 38 denotes the collector.",
            frames=[
                frame(
                    "Read the opening",
                    "Find cases where a station with two units pays once between two arrivals. Record the destination of each door.",
                    "Station 0",
                    "Entries 148–150 cover local credits 73 and 74.",
                    "At credit 73, station 0 pays 11 through door 1. Such examples cover every door before any trial starts.",
                    ("Examples", len(examples)),
                    ("Doors", len(table)),
                    ("Stations", len(opening)),
                ),
                frame(
                    "Forecast all 38 routes",
                    "Start at each station in turn. Follow the next ready door and advance it after every payment, using only the opening books.",
                    "All 38 stations",
                    "Each station checks the forecast in the order of its own entries.",
                    "Every forecast matches through the exit. Removing a receipt breaks the match on each route.",
                    ("Routes matched", f"{len(flights)} / {len(paths)}"),
                    ("Issues", f"{sum(lengths):,}"),
                    ("Receipts", f"{audit['arrivals']:,}"),
                    ("Issues per route", f"{min(lengths)}–{max(lengths)}"),
                ),
                frame(
                    "Follow 37’s release",
                    "Open Matched payments to trace each transfer. Station 37 starts by paying 26 through door 2.",
                    "Stations 37 and 26",
                    f"37 issues at credit {first['sendCredit']}. Station 26 receives at its credit {first['receiveCredit']}.",
                    f"After 41 matched transfers, station 34 records the exit at its own credit {last['sendCredit']}.",
                    ("37’s entry", first["sendEntry"]),
                    ("26’s entry", first["receiveEntry"]),
                    ("Last payer", last["from"]),
                    ("Issues", len(payments)),
                ),
                frame(
                    "Change the preparation",
                    "First give station 0 three extra units and let the payments finish. Release one unit at 37 as before.",
                    "Station 37",
                    f"After the preparation, 37 issues at entry {entry}, credit {credit}.",
                    "Door 1 now leads straight to the collector. The release still makes a single trail, but it ends on the first issue.",
                    ("Original issues", len(payments)),
                    ("New issues", len(challenge[37])),
                    ("New receipts", 0),
                    ("Exit door", door),
                ),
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
    raw = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert OUT.read_text() == raw
    else:
        OUT.write_text(raw)
