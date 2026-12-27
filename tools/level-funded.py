"""Extract four archived detector comparisons without running another kernel."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from law_dir import LAW_DIR
import re

ROOT = Path(__file__).resolve().parents[1]
CAPTURE = "experiments/current/advance/orbit/recurrence/capture/spending-202.json"
FIXTURE = ROOT / "docs/player/level-funded.json"
TRIALS = [(), (1456,), (1018,), (1456, 1018)]
COLUMNS = "source side ordinal version credit payee arrive received labels".split()


def extract(source):
    raw = source.read_bytes()
    data = json.loads(raw)
    assert data["level"] == 202 and data["reverse"] is False
    rows = []
    for trial in TRIALS:
        row, = (r for r in data["rows"] if r["grants"] == [1460] and tuple(r["starts"]) == trial)
        assert re.fullmatch("[0-9a-f]{64}", row["history"])
        assert row["observed"] == row["expected"] and not row["misses"] and row["firstMiss"] is None
        record = row["receiver"]
        grant, group = record["grant"], record["outgoing"]
        assert grant[:3] == [1843, 0, 4] and grant[5] == 1712
        assert group[-1][:3] == [1712, 1, 5] and group[-1][5] == 1585
        assert all(len(contact) == len(COLUMNS) for contact in [grant, *group])
        # The version gap before the group consists only of credits.
        extra = group[0][4] - grant[7]
        assert extra >= 0 and record["stockAtReceipt"] + extra - len(group) == 1
        for i, contact in enumerate(group, 1):
            assert contact[0] == 1712 and contact[5] in (1843, 1847, 1585)
            assert contact[3:5] == [grant[6] + extra + i, grant[7] + extra]
        rows.append(row)
    assert len({row["history"] for row in rows}) == 4
    return dict(law="level_indexed_repair/0.1", level=data["level"], reverse=data["reverse"],
                source=CAPTURE, sha256=sha256(raw).hexdigest(), contactColumns=COLUMNS, rows=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=LAW_DIR / CAPTURE)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    payload = (json.dumps(extract(args.source), indent=2) + "\n").encode()
    if args.verify:
        if FIXTURE.read_bytes() != payload:
            raise SystemExit("Funded detector fixture differs from the source extract.")
    else:
        FIXTURE.write_bytes(payload)
    print("Checked four detector histories and their matched endpoints.")
