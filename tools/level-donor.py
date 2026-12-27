"""Open the seven complete native archives and export a portable comparison of two local books."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from law_dir import LAW_DIR
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
LAW = LAW_DIR
SOURCE = LAW / "experiments/current/advance/orbit/recurrence/capture/propagation"
TARGET = ROOT / "docs/player/level-donor-data.js"


def extract(archive, condition, expected, reciprocal):
    with np.load(archive, allow_pickle=False) as z:
        history = json.loads(str(z["metadata"]))["history"]
        assert history == condition["history"] == expected["history"]
        assert int(z["opening_stock"][1460]) == expected["donor"]
        offsets, words, near, priority = (
            z[k] for k in ("start", "tape", "near", "priority")
        )

    def book(u):
        return words[offsets[u] : offsets[u + 1]]

    def contact(u, side, ordinal):
        v = int(near[u, side])
        send = book(u)
        recv = book(v)
        slot = priority[v].tolist().index(u)
        i = int(np.flatnonzero((send & 7) == side)[ordinal - 1])
        j = int(np.flatnonzero((recv & 7) == 3 + slot)[ordinal - 1])
        assert int(send[i]) >> 3 == int(recv[j]) >> 3
        return [
            u,
            side,
            ordinal,
            i + 1,
            int(((send[: i + 1] & 7) >= 3).sum()),
            v,
            j + 1,
            int(((recv[: j + 1] & 7) >= 3).sum()),
            int(send[i]) >> 3,
        ]

    contacts = [contact(1577, 0, n) for n in range(407, 412)]
    assert contacts == expected["events"]
    reverse = contact(1704, 1, 406)
    intervals = []
    receiver = book(1704) & 7
    for a, b, ref in zip(contacts, contacts[1:], expected["windows"]):
        issues = []
        for i in range(a[6], b[6] - 1):
            side = int(receiver[i])
            if side < 3:
                which = int((receiver[: i + 1] == side).sum())
                event = contact(1704, side, which)
                assert event[3] == i + 1
                issues.append(event)
        assert [b[4] - a[4], b[7] - a[7], len(issues)] == [
            ref["senderCredits"],
            ref["receiverCredits"],
            ref["receiverDebits"],
        ]
        intervals.append(issues)
    if reciprocal is not None:
        assert reverse == reciprocal["reverse"]
        assert intervals[1] == reciprocal["interveningReceiverIssues"]
    return dict(
        stock=expected["donor"],
        history=history,
        archive=str(archive.relative_to(SOURCE)),
        sha256=condition["sha256"],
        contacts=contacts,
        spending=intervals,
        reverse=reverse,
    )


def main():
    rows = json.loads((SOURCE / "components/dose.json").read_text())
    controls = json.loads((SOURCE / "components/return/return.json").read_text())
    by_history = {
        r["history"]: controls["sheets"][r["sheet"]] for r in controls["trials"]
    }
    files = {}
    for parent in [SOURCE / "native", SOURCE / "native/extra"]:
        m = json.loads((parent / "manifest.json").read_text())
        for item in m["files"]:
            files[item["history"]] = (parent / item["file"], item)
    out = []
    for row in sorted(rows, key=lambda r: r["donor"]):
        archive, entry = files[row["history"]]
        assert sha256(archive.read_bytes()).hexdigest() == entry["sha256"]
        out.append(extract(archive, entry, row, by_history.get(row["history"])))
    assert [r["stock"] for r in out] == list(range(1, 8))
    data = dict(
        law="level_indexed_repair/0.1",
        level=202,
        donor=1460,
        settings="Standard bounded patch, grants 4 at other working registers, default hands, no releases.",
        columns="payer side ordinal issueVersion issueCredit payee receiptVersion receiptCredit sourceMask".split(),
        inputs={
            str(q.relative_to(SOURCE)): sha256(q.read_bytes()).hexdigest()
            for q in (
                SOURCE / "components/dose.json",
                SOURCE / "components/return/return.json",
            )
        },
        trials=out,
    )
    return "const donorEvidence = " + json.dumps(data, separators=(",", ":")) + ";\n"


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run with assertions enabled")
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", action="store_true")
    raw = main()
    if cli.parse_args().verify:
        assert raw == TARGET.read_text()
    else:
        TARGET.write_text(raw)
    print("Verified seven native archives and all 28 intervals.")
