"""Build the replay of the two-clock single-grant trials from native books."""

import argparse
from base64 import b64encode
from collections import deque
from hashlib import sha256
import json
from pathlib import Path
from law_dir import LAW_DIR
from struct import unpack_from
from zipfile import ZipFile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ATLAS = LAW_DIR / "experiments/current/unlabelled_survey/paired_currents/measured_atlas"
STUDY = ATLAS / "volume_field/release"
OUTPUT = ROOT / "docs/player/level-clocks-data.js"
SITES = (31, 28)


def books(archive, path):
    raw = archive.read(path)
    lengths = unpack_from("<38I", raw)
    offset = 4 * len(lengths)
    result = []
    for length in lengths:
        result.append(np.frombuffer(raw, dtype="u1", count=length, offset=offset))
        offset += length
    assert offset == len(raw)
    return result


def last_ancestors(site, index, incoming_edges):
    """Latest possible ancestor at each station, inclusive, from local/paid order."""
    last = [-1] * len(incoming_edges)
    last[site] = index
    todo = deque([site])
    while todo:
        v = todo.popleft()
        for u, debits, credits in incoming_edges[v]:
            number = np.searchsorted(credits, last[v], side="right")
            if number and debits[number - 1] > last[u]:
                last[u] = debits[number - 1]
                todo.append(u)
    return last


def case(archive, row, tail):
    seed, source = row["seed"], row["source"]
    tag = f"{seed}-{source}"
    meta = json.loads(archive.read(tag + ".json"))
    assert meta["seed"] == seed and meta["source"] == source and meta["dose"] == 64800
    assert (
        meta["bank"] == row["bank"]
        and meta["receiverPriorityReversed"] == row["receiverPriorityReversed"]
    )
    opened = books(archive, tag + "-opening.bin")
    raw = books(archive, tag + "-release.bin")
    ops = [w & 7 for w in raw]
    assert all(np.max(o) < 6 for o in ops)
    incoming_edges = [[] for _ in raw]
    for u, choices in enumerate(meta["outgoing"][: len(raw)]):
        for side, v in enumerate(choices):
            if v >= len(raw):
                continue
            sent = np.flatnonzero(ops[u] == side)
            accepted = np.flatnonzero(ops[v] == 3 + meta["incoming"][v].index(u))
            assert len(sent) == len(accepted)
            incoming_edges[v].append((u, sent, accepted))

    last = np.flatnonzero(ops[source] < 3)[-1]
    payee = meta["outgoing"][source][ops[source][last]]
    assert (
        last + 1 == tail["sourceFinalDebitRelativeVersion"] and payee == tail["payee"]
    )
    source_credit = np.count_nonzero((opened[source] & 7) >= 3) + np.count_nonzero(
        ops[source][: last + 1] >= 3
    )
    readers = {}
    for u in SITES:
        key = str(u)
        clock = row["clocks"][key]
        open_credit = int(np.count_nonzero((opened[u] & 7) >= 3))
        ticks = ops[u] >= 3
        arrivals = ops[u][ticks]
        assert len(arrivals) == clock["receipts"]
        lag = clock["prediction"]
        middle = arrivals[lag:-lag]
        for prefix, shift in (("central", lag), ("rival", clock["rivalLag"])):
            assert len(middle) - shift == clock[prefix + "Comparisons"]
            assert (
                int(np.count_nonzero(middle[shift:] != middle[:-shift]))
                == clock[prefix + "Mismatches"]
            )
        code = (
            meta["outgoing"][u].index(28)
            if u == 31
            else 3 + meta["incoming"][u].index(31)
        )
        entries = np.flatnonzero(ops[u] == code)
        assert len(entries) == row["sharedTickets"]
        selected = entries[np.array(row["oneBasedTicketNumbers"]) - 1]
        assert (open_credit + np.cumsum(ticks)[selected]).tolist() == row[
            "creditsAtMatchedTickets"
        ][key]
        cross = tail["readers"][key]
        cut = cross["firstVersionRelativeToRelease"]
        edge = len(ops[u]) - 1 if cut is None else cut - 2
        if edge >= 0:
            assert last_ancestors(u, edge, incoming_edges)[source] < last
        if cut is not None:
            assert (
                ticks[cut - 1]
                and last_ancestors(u, cut - 1, incoming_edges)[source] >= last
            )
            assert np.count_nonzero(ticks[cut - 1 :]) == cross["receiptsIncludingCut"]
        assert cross["reached"] == (cut is not None) and cross["period"] == lag
        readers[key] = dict(
            openBook=len(opened[u]),
            openCredit=open_credit,
            ticketCode=code,
            words=b64encode(raw[u]).decode(),
            clock=clock,
            cut=cut,
            receiptsFromCut=cross["receiptsIncludingCut"],
        )
    return dict(
        seed=seed,
        source=source,
        dose=meta["dose"],
        reversed=meta["receiverPriorityReversed"],
        bank=meta["bank"],
        tickets=row["sharedTickets"],
        enrolled=row["oneBasedTicketNumbers"],
        sourceLast=dict(
            entry=int(len(opened[source]) + last + 1),
            credit=int(source_credit),
            releaseEntry=int(last + 1),
            payee=payee,
        ),
        readers=readers,
    )


def build():
    held = json.loads((STUDY / "two-clocks.json").read_text())
    tails = json.loads((STUDY / "tail.json").read_text())
    path = STUDY / "two-books.zip"
    assert sha256(path.read_bytes()).hexdigest() == held["booksSha256"]
    prior = ATLAS / "transfer-period-books.zip"
    calibration_hash = json.loads((ATLAS / "transfer-period.json").read_text())[
        "packetSha256"
    ]
    assert sha256(prior.read_bytes()).hexdigest() == calibration_hash
    forecasts = {
        s: {k: row[k] for k in ("dose", "periods", "shared")}
        for s, row in held["calibration"].items()
    }
    with ZipFile(prior) as archive:
        for s, forecast in forecasts.items():
            old = [w & 7 for w in books(archive, f"6480/{s}.bin")]
            divisor = 6480 // forecast["dose"]
            assert all(np.ptp(np.bincount(o, minlength=6)[:3]) == 0 for o in old)
            for u in SITES:
                assert (
                    np.count_nonzero(old[u] >= 3)
                    == divisor * forecast["periods"][str(u)]
                )
            assert np.count_nonzero(old[31] == 0) == divisor * forecast["shared"]
    with ZipFile(path) as archive:
        cases = [
            case(archive, row, tails[f"{row['seed']}-{row['source']}"])
            for row in held["held"]
        ]
    assert {(c["seed"], c["source"]) for c in cases} == {
        (a, b) for a in (1541, 1542) for b in (0, 2)
    }
    return dict(
        archive=held["booksSha256"],
        calibrationArchive=calibration_hash,
        forecasts=forecasts,
        cases=cases,
    )


if __name__ == "__main__":
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument("--verify", action="store_true")
    args = arg.parse_args()
    if not __debug__:
        raise RuntimeError("Assertions required")
    js = (
        "const levelClockEvidence = "
        + json.dumps(build(), separators=(",", ":"))
        + ";\n"
    )
    if args.verify:
        assert OUTPUT.read_text() == js
    else:
        OUTPUT.write_text(js)
    print(
        "Verified both endpoint books, the independent calibration and causal cuts on four single-grant releases."
    )
