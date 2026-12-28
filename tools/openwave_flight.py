"""Export both original stamps for every uniquely funded payment of the bounded grant-15 excursion."""

import argparse
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/player/data/openwave-flight.json"
REV = "1e1aeb2340d8086e3e62f33cabb8d0579bbfa88e"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/observer_trials/README.md#a-return-to-observer-0"
FILES = {
    "tickets.py": "50b1fc99342f7d3512dd1775ee3d83086d00d844be7bf3b3973e201281b7e363",
    "geometry.py": "49d30c18be44b98f3525832a7769618f72be87869e6fb82add6fe620b90c4730",
    "data/inventory.json": "47f9b5373b9b1aa10a67d662bb0c02c4c1a85a1cc4eaec861d300722ce31ad8d",
}


def source_files(candidate):
    directory = (candidate / "observer_trials").resolve()
    for f, check in FILES.items():
        assert sha256((directory / f).read_bytes()).hexdigest() == check, f
    expected = json.loads((directory / "data/inventory.json").read_bytes())["sha256"]

    def read(name):
        raw = (directory / "data" / name).read_bytes()
        assert sha256(raw).hexdigest() == expected[name], name
        return json.loads(gzip.decompress(raw) if name.endswith(".gz") else raw)

    sys.path.insert(0, str(directory))
    import tickets
    import geometry

    return read, tickets, geometry


def match_books(books, sink):
    """Independently find the two original local stamps and mask for each working ticket."""
    issues, receipts = {}, {}
    for label, book in books.items():
        u = int(label)
        credit = book["credit"]
        version = credit + book["debit"]
        sent = book["sent"][:]
        received = Counter()
        for word in bytes.fromhex(book["words"]):
            side = word & 7
            version += 1
            if side < 3:
                sent[side] += 1
                key = (u, side, sent[side])
                assert key not in issues
                issues[key] = (u, book["near"][side], version, credit, word >> 3)
            else:
                sender = book["priority"][side - 3]
                peer = books[str(sender)]
                door = peer["near"].index(u)
                received[sender, door] += 1
                key = (sender, door, peer["sent"][door] + received[sender, door])
                credit += 1
                assert key not in receipts
                receipts[key] = (u, version, credit, word >> 3)
    assert set(receipts) == {k for k, v in issues.items() if v[1] != sink}
    result = {}
    for key, (v, entry, credit, mask) in receipts.items():
        u, payee, issued, paid, sent_mask = issues[key]
        assert v == payee and mask == sent_mask
        result[key] = {
            "from": u,
            "to": v,
            "sendEntry": issued,
            "receiveEntry": entry,
            "sendCredit": paid,
            "receiveCredit": credit,
            "ordinal": key[2],
            "door": key[1],
        }
    return result


def frame(label, substrate, observer, clock, reading, *pairs):
    assert len(pairs) <= 4
    return dict(
        label=label,
        substrate=substrate,
        observer=observer,
        clock=clock,
        reading=reading,
        values=[dict(label=k, value=str(v)) for k, v in pairs],
    )


def ticket_label(event):
    return f"{event['from']}, side {event['door']}, ordinal {event['ordinal']}"


def leg(label, record, reading):
    u, v = record["from"], record["to"]
    return frame(
        label,
        f"Station {u} issues one unit to {v}. The two signed entries agree on the ticket and its delivered mask.",
        f"Stations {u} and {v}",
        f"{u} credit {record['sendCredit']} · {v} credit {record['receiveCredit']}",
        reading,
        ("Payer ticket", ticket_label(record)),
        ("Debit entry", record["sendEntry"]),
        ("Receipt entry", record["receiveEntry"]),
    )


def export(candidate):
    read, tickets, geometry = source_files(candidate)
    isolated = read("isolated-trials.json.gz")
    captured = read("reserve-trials.json.gz")
    flight = captured["cases"]["15"]
    sink = captured["sink"]
    assert sink == isolated["sink"]
    _, reports = tickets.source_windows(isolated)
    lo, trigger_index, hi, source_route = reports[15]
    info = tickets.investigate(flight, reports[15], isolated["trials"][14], sink)
    assert json.loads(json.dumps(info)) == read("reserve-readings.json")["cases"]["15"]
    assert trigger_index - lo + 1 == 1976 and hi - lo == 2026
    expected_route = [(e[0], e[3], e[4]) for e, _, _ in source_route[lo:hi]]
    arm_books = {
        k: geometry.concatenate(flight["prefix"], raw)
        for k, raw in flight["arms"].items()
    }
    indices = {k: match_books(books, sink) for k, books in arm_books.items()}

    # The earlier single-unit menu identifies the common prefix to the trigger.
    # Start a second trace for the reserve. Follow each source only on a unique holding.
    funded = dict(local=flight["arms"]["funded"], grants=[8, 19])

    def to_zero(source):
        ray = tickets.follow(funded, sink, source)
        chosen = []
        for leg_ in ray["route"]:
            assert leg_["issue"]["before"] == 1 and leg_["issue"]["after"] == 0
            chosen.append(tuple(leg_["issue"]["ticket"]))
            if leg_["issue"]["peer"] == 0:
                return chosen
        raise ValueError("Source attribution ends before the home receipt.")

    tail, signal = to_zero(8), to_zero(19)
    primary = expected_route[:1976] + tail
    assert (
        len(primary) == 2026
        and primary == expected_route
        and len(signal) == 45
        and not (set(primary) & set(signal))
    )
    dates = indices["funded"]
    payments = [dict(step=i, **dates[t]) for i, t in enumerate(primary, 1)]
    assert all(a["to"] == b["from"] for a, b in zip(payments, payments[1:]))
    assert all(
        p["receiveEntry"] < q["sendEntry"] for p, q in zip(payments, payments[1:])
    )
    reference_start, reference_end = [dates[t] for t in (signal[0], signal[-1])]
    original_end = payments[-1]
    closed = indices["withheld"][expected_route[-1]]
    mixed = info["arms"]["mixed"]
    mt = tuple(mixed["at"]["ticket"])
    assert (
        mixed["openingSurplus"] == 2
        and mixed["certifiedLegs"] == 1976
        and mt == primary[1976]
    )
    assert all(
        indices["withheld"][t]["to"] == p["to"]
        for t, p in zip(primary, payments, strict=True)
    )
    assert reference_end["receiveCredit"] + 1 == original_end["receiveCredit"] == 1955
    # This also verifies the entire causal interval, both competing light-cone fits, and the local clock bracket.
    metric = read("metric.json")
    assert json.loads(json.dumps(geometry.report())) == metric
    bracket = metric["arms"]["funded"]["nativeClockBracket"]["shortest"]
    assert (
        bracket["fromProbeReceipt"] == 1975
        and bracket["toProbeReceipt"] == 2026
        and bracket["credits"] == [1954, 1955]
    )

    frames = [
        leg(
            "0 releases the probe",
            payments[0],
            "Observer 0 starts its own clock comparison at this debit. A single movable unit funds the flight.",
        ),
        leg(
            "The next matched payment",
            payments[1],
            "The unit just received at 3 is the sole surplus that can fund this debit. The route replay follows that test along the original path.",
        ),
        leg(
            "Detection 1,975 at 19",
            payments[1974],
            "Station 19 receives the original. From this detection a causal path leads to an entire later tick on observer 0's clock.",
        ),
        leg(
            "Payment 1,976 triggers the reserve",
            payments[1975],
            "The original moves on to 8. This is 19's first registered payment to 8 during the release. In the funded arm it authorizes a separate external grant at 19.",
        ),
        leg(
            "The reserve departs",
            reference_start,
            "This new transfer is funded at station 19. Its lineage is followed independently of the original now held at 8.",
        ),
        leg(
            "The reserve reaches 0",
            reference_end,
            "After 45 uniquely identified signal transfers, 0 records the extra receipt. Its very next receipt is the original probe.",
        ),
        leg(
            "The original returns",
            original_end,
            "On payment 2,026 the original reaches 0 at credit 1955. Observer 0 counts two receipts between its issue and this recovery.",
        ),
        frame(
            "Withhold the grant at 19",
            "Repeat the registered opening and trigger, with the reserve withheld. The original's ordered 2,026 payer tickets all match the funded arm.",
            "Observer 0",
            f"0 from credit {payments[0]['sendCredit']} to {closed['receiveCredit']}",
            "The same final payer ticket now arrives one tick after issue. The funded run recorded two ticks on that observer's clock.",
            ("Final issue", ticket_label(closed)),
            ("Return entry", closed["receiveEntry"]),
            ("Matched original tickets", len(primary)),
        ),
        frame(
            "Place the reserve beside the original",
            "Move the external grant to 8 when the original reaches it. Station 8's next debit to 21 can now spend either of two available units.",
            "Station 8",
            f"8 at credit {mixed['at']['credit']}, entry {mixed['at']['version']}",
            "The actual outgoing payment still occurs. Its donor cannot be assigned on this record, so the tracked route stops at the preceding detection.",
            ("Outgoing ticket", ticket_label(indices["mixed"][mt])),
            ("Eligible units", mixed["openingSurplus"]),
            ("Unique transfers before mixing", mixed["certifiedLegs"]),
        ),
        frame(
            "What the clocks establish",
            "A causal path from detection 1,975 to 0's separate signal receipt precedes the complete local tick from that receipt to detection 2,026.",
            "Stations 19 and 0",
            "19 credit 1943 · 0 credits 1954 and 1955",
            "A positive proper duration for 0's tick makes the two detections timelike separated. The same books admit an individual timelike-flight fit and a null-relay fit. Rest energy and autonomous particle stability remain open.",
            ("Between detections", "51 transfers"),
            ("Original arrival positions kept in both fits", "2,026"),
        ),
    ]
    return [
        dict(
            id="tracked-return",
            title="Can observer 0 identify the returning probe?",
            rows=["OW-03", "OW-04", "OW-26", "OW-27", "OW-30"],
            preparation="On bounded Level 202, seed 1499, settle and clear the funded shells and fourteen releases. In grant 15 compare withholding the reserve, funding 19, and funding 8 at the same trigger.",
            scope="The same unit is tracked through 2,026 paid handoffs. Both a timelike-flight fit and a null-relay fit preserve the probe receptions and observer clocks. A particle clock or rest mass, long-term stability, gravitational strength and the transverse geometry still require independent readings.",
            source=SOURCE,
            frames=frames,
            payments=payments,
            paymentsLabel="Funded at 19 · all 2,026 original probe payments from 0’s issue to its return. Each endpoint uses its own receipt clock.",
        )
    ]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--output", type=Path, default=OUT, help="Replay JSON path")
    args = parser.parse_args()
    result = export(args.candidate)
    data = json.dumps(result, indent=2, ensure_ascii=False) + "\n"
    if args.check:
        assert args.output.read_text() == data
    else:
        args.output.parent.mkdir(exist_ok=True, parents=True)
        args.output.write_text(data)
    print(
        f"Verified {len(result[0]['frames'])} frames and {len(result[0]['payments']):,} matched payments."
    )
