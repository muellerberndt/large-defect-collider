"""Package two complete paid flights and their forecasts for the scattering view.

It reads the flight records in the folder of the law (tools/law_dir.py) and writes
docs/player/level-tree-flight-data.js; --verify compares that file with the records."""

import argparse
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
from struct import unpack_from
from zipfile import ZipFile

from law_dir import LAW_DIR

ROOT = Path(__file__).resolve().parents[1]
STUDY = LAW_DIR / "experiments/current/one_unit_field/scattering/tree_field"
TARGET = ROOT / "docs/player/level-tree-flight-data.js"


def books(packet, name, stations):
    raw = packet.read(name)
    lengths = unpack_from(f"<{stations}I", raw)
    offset = 4 * stations
    records = []
    for size in lengths:
        records.append(raw[offset : offset + size])
        offset += size
    assert offset == len(raw)
    return records


def witness_pages(packet, seed, witness):
    fixture = json.loads(packet.read(f"{seed}/fixture.json"))
    near, sink = fixture["near"], fixture["sink"]
    count = len(near)
    trial = witness["trial"]
    cold = books(packet, f"{seed}/cold.bin", count)
    prep = books(packet, f"{seed}/{trial}-prepare.bin", count)
    flight = books(packet, f"{seed}/{trial}-flight21.bin", count)
    credit = [sum((w & 7) >= 3 for w in book) for book in cold]
    assert credit == fixture["openedCredits"]
    credit = [
        c + sum((w & 7) >= 3 for w in book)
        for c, book in zip(credit, prep, strict=True)
    ]
    offset = [len(b) + len(p) for b, p in zip(cold, prep, strict=True)]
    cursor = [0] * count

    def take(station):
        word = flight[station][cursor[station]]
        cursor[station] += 1
        return word, offset[station] + cursor[station]

    u = 21
    trace = []
    survivors = [u]
    while u != sink:
        paid, entry = take(u)
        side = paid & 7
        assert side < 3
        v = near[u][side]
        leg = dict(payer=u, recipient=v, side=side, ownCredit=credit[u], entry=entry)
        if v != sink:
            got, receipt_entry = take(v)
            assert got & 7 == 3 + fixture["incoming"][v].index(u)
            assert got >> 3 == paid >> 3
            credit[v] += 1
            leg.update(receiptEntry=receipt_entry, receiptCredit=credit[v])
        trace.append(leg)
        if v in survivors:
            survivors = survivors[: survivors.index(v) + 1]
        else:
            survivors.append(v)
        u = v
    assert cursor == [len(b) for b in flight]
    assert [21] + [r["recipient"] for r in trace] == witness["completeRoute"]
    assert survivors == witness["remaining"]
    for issue in witness["lastIssues"]:
        last = next(r for r in reversed(trace) if r["payer"] == issue["payer"])
        assert all(last[k] == v for k, v in issue.items())
    return dict(
        trial=trial,
        reversed=fixture["reversePriority"],
        legs=trace,
        lastIssues=witness["lastIssues"],
        remaining=survivors,
    )


def clocks(packet, seed, arm, timing):
    assert timing["trial"] == arm["trial"]
    assert timing["path"] == [21] + [leg["recipient"] for leg in arm["legs"]]
    fixture = json.loads(packet.read(f"{seed}/fixture.json"))
    scan = books(packet, f"{seed}/{arm['trial']}-scan21.bin", len(fixture["near"]))
    after = timing["firstScanPaymentFrom32To21"]
    assert scan[32][0] == after["rawIssue"] and scan[21][0] == after["rawReceipt"]
    assert fixture["near"][32][after["rawIssue"] & 7] == 21
    assert fixture["incoming"][21][(after["rawReceipt"] & 7) - 3] == 32
    assert after["rawIssue"] >> 3 == after["rawReceipt"] >> 3
    before = {}
    for u in (21, 32):
        register = timing["byClock"][str(u)]
        before[u] = register["priorCredit"]
        receipts = [i for i, leg in enumerate(arm["legs"], 1) if leg["recipient"] == u]
        assert receipts == register["receiptSteps"]
        assert [arm["legs"][i - 1]["receiptCredit"] for i in receipts] == list(
            range(before[u] + 1, before[u] + len(receipts) + 1)
        )
        assert timing["nextScanCredit"][str(u)] == before[u] + len(receipts) + 1
    chart = timing["unrestrictedRate"]
    return dict(
        before=before,
        scan21Credit=after["receiptCredit"],
        scan32Credit=after["issueCredit"],
        admitsTwoRates=chart is not None,
        chartRates=[
            chart["speed21PerOwnTick"],
            float(Fraction(chart["speed32PerOwnTick"])),
        ]
        if chart
        else None,
    )


def build():
    readings = json.loads((STUDY / "readings.json").read_text())
    forecast = json.loads((STUDY / "forecast.json").read_text())
    orbit = json.loads((STUDY / "orbit.json").read_text())
    literal = json.loads((STUDY / "literal.json").read_text())
    timing = json.loads((STUDY / "flight-time.json").read_text())
    assert timing["booksSha256"] == readings["booksSha256"]
    for name, digest in [
        ("books", readings["booksSha256"]),
        ("orbit-books", orbit["booksSha256"]),
        ("literal-books", literal["booksSha256"]),
    ]:
        assert sha256((STUDY / (name + ".zip")).read_bytes()).hexdigest() == digest
    arms = {}
    with ZipFile(STUDY / "books.zip") as packet:
        for seed, arm in readings["arms"].items():
            info = witness_pages(packet, seed, arm["witness"])
            info.update(hits=arm["sources"]["21"]["stats"]["both"], shots=arm["shots"])
            info["clocks"] = clocks(packet, seed, info, timing["witness"][seed])
            arms[seed] = info
    orbits = {
        seed: dict(
            appointments=a["appointments"],
            rows=a["rows"],
            perRow=a["perRow"],
            hits=a["counts"]["erasedPath"]["all"],
            firstRow=a["counts"]["erasedPath"]["firstRow"],
        )
        for seed, a in orbit["arms"].items()
    }
    for rows in literal["counts"].values():
        for k, n in rows.items():
            assert n == literal["shots"] * Fraction(literal["forecast"][k])
    return dict(
        literal=literal,
        arms=arms,
        orbits=orbits,
        forecast=forecast["source21"],
        treeCount=forecast["treeCount"],
        booksSha256=readings["booksSha256"],
        orbitBooksSha256=orbit["booksSha256"],
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    data = (
        "const treeFlightEvidence = "
        + json.dumps(build(), separators=(",", ":"))
        + "\n"
    )
    if args.verify:
        assert data == TARGET.read_text()
    else:
        TARGET.write_text(data)
    print(f"{TARGET.name} verified against all three evidence archives")
