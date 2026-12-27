"""Export only the two grant settings at 1456 side 1 payment 408, with native IDs."""

from pathlib import Path
from law_dir import LAW_DIR
import argparse
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "experiments/current/advance/orbit/recurrence/capture/propagation/reserve.json"
TARGET = ROOT / "docs/player/level-reserve-data.js"
ARMS = {"None": [0, 0], "A": [1, 0], "B": [0, 1], "Both": [1, 1]}
COLUMNS = "source side ordinal version credit payee arrive received labels".split()


def check(trial):
    event, group = trial["receipt"], trial["group"]
    assert event[:3] == [1456, 1, 408] and event[5:8] == [1577, 2442, 1221]
    assert trial["earlierDebits"] == [407, 407, 407]
    assert sum(trial["earlierDebits"]) == event[6] - event[7]
    opening = 4 + int(trial["extraAt"] == 1577)
    paid = group["paid"]
    assert len(paid) == 3
    assert group["after"] == group["before"] - len(paid) >= 1
    assert group["before"] == opening + paid[0][4] - sum(trial["earlierDebits"])
    later = group["nextIssue"]
    more = later["newCredits"]
    assert more == later["payment"][4] - paid[-1][4] >= 0
    assert later["payment"][:3] == [1577, 0, 409]
    assert later["payment"][5] == 1704
    assert later["payment"][3] == paid[-1][3] + more + 1
    assert all(len(c) == len(COLUMNS) for c in [event, *paid, later["payment"]])
    for i, (payment, payee) in enumerate(zip(paid, (1704, 1456, 1452), strict=True)):
        assert payment[:3] == [1577, i, 408]
        assert payment[5] == payee
        assert payment[4] == paid[0][4]
        assert payment[3] == event[6] + (paid[0][4] - event[7]) + i + 1
    assert re.fullmatch("[0-9a-f]{64}", trial["history"])


def extract(raw):
    panels = json.loads(raw)
    rows = []
    for grant in (-1, 1577):
        (panel,) = (p for p in panels if p["grant"] == grant)
        blank = None
        selected = []
        for name, arm in ARMS.items():
            if name == "None":
                continue
            (row,) = (r for r in panel["rows"] if r["arm"] == arm)
            (witness,) = (
                r for r in row["readings"] if r["reference"][:3] == [1456, 1, 408]
            )
            extra = None if grant == -1 else grant
            reference = dict(
                extraAt=extra,
                release="None",
                arm=ARMS["None"],
                history=panel["reference"],
                receipt=witness["reference"],
                earlierDebits=witness["beforeCounts"][0],
                group=witness["groups"][0],
            )
            assert blank is None or blank == reference
            blank = reference
            selected.append(
                dict(
                    extraAt=extra,
                    release=name,
                    arm=arm,
                    history=row["history"],
                    receipt=witness["release"],
                    earlierDebits=witness["beforeCounts"][1],
                    group=witness["groups"][1],
                    aligned=witness["aligned"],
                    localAlignment=witness["localAlignment"],
                    flags=witness["flags"],
                )
            )
        for row in [blank, *selected]:
            check(row)
            rows.append(row)
    assert len({row["history"] for row in rows}) == 8
    for base, calibrated in zip(rows[:4], rows[4:], strict=True):
        assert base["receipt"] == calibrated["receipt"]
        assert base["group"]["paid"] == calibrated["group"]["paid"]
        assert base["group"]["nextIssue"] == calibrated["group"]["nextIssue"]
        assert calibrated["group"]["after"] == base["group"]["after"] + 1
    return dict(
        law="level_indexed_repair/0.1",
        level=202,
        source=SOURCE,
        sha256=hashlib.sha256(raw).hexdigest(),
        contactColumns=COLUMNS,
        rows=rows,
    )


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    parser.add_argument(
        "--source",
        type=Path,
        default=LAW_DIR / SOURCE,
    )
    args = parser.parse_args()
    data = extract(args.source.read_bytes())
    payload = (
        "const reserveRecords = " + json.dumps(data, separators=(",", ":")) + ";\n"
    )
    if args.verify:
        if TARGET.read_text() != payload:
            raise SystemExit("Reserve extract differs from the native records")
    else:
        TARGET.write_text(payload)
    print("Verified eight native IDs, 40 contacts and the one-unit calibration.")
