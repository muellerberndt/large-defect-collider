"""Export the measured four-contact window and the two allowed path assignments."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from law_dir import LAW_DIR

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
BASE = LAW_DIR / "experiments/current/advance/orbit/recurrence/capture/propagation"
STUDY = BASE / "components/occupation"
NATIVE = BASE / "native"
DEST = ROOT / "docs/player/level-occupation-data.js"
OBS = 1230


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def extract(entry, keys):
    path = NATIVE / entry["file"]
    assert digest(path) == entry["sha256"]
    with np.load(path, allow_pickle=False) as f:
        near, priority, tape, start = [
            f[k] for k in ("near", "priority", "tape", "start")
        ]
        initial = int(f["opening_stock"][OBS])
        assert json.loads(f["metadata"].item())["history"] == entry["history"]

    def words(site):
        return tape[start[site] : start[site + 1]]

    def endpoint(site, code, ordinal):
        book = words(site)
        version = int(np.flatnonzero((book & 7) == code)[ordinal - 1]) + 1
        credit = int(np.count_nonzero((book[:version] & 7) >= 3))
        return version, credit, int(book[version - 1]) >> 3

    totals = np.bincount(words(OBS) & 7, minlength=6).tolist()
    result = []
    for sender, side, ordinal in keys:
        receiver = int(near[sender, side])
        slot = priority[receiver].tolist().index(sender)
        v, c, mask = endpoint(sender, side, ordinal)
        w, t, other = endpoint(receiver, slot + 3, ordinal)
        assert mask == other == 31
        local, tick = (w, t) if receiver == OBS else (v, c)
        result.append(
            dict(
                sender=sender,
                side=side,
                ordinal=ordinal,
                recipient=receiver,
                issueVersion=v,
                issueCredit=c,
                receiptVersion=w,
                receiptCredit=t,
                sourceMask=mask,
                localVersion=local,
                credit=tick,
                stock=initial + 2 * tick - local,
            )
        )
    result.sort(key=lambda e: e["localVersion"])
    if result:
        assert [e["localVersion"] for e in result] == list(range(4038, 4042))
    return dict(
        totals=totals,
        contacts=result,
        history=entry["history"],
        archive=entry["file"],
        sha256=entry["sha256"],
    )


def build():
    manifest = json.loads((NATIVE / "manifest.json").read_text())
    archives = {e["file"]: e for e in manifest["files"]}
    readings = json.loads((STUDY / "readings.json").read_text())
    charts = json.loads((STUDY / "chart/charts.json").read_text())
    panels = []
    for r in readings:
        if r["grant"] != 1121:
            continue
        a = r["A"]
        arms = r["variants"]
        job = arms["both"]
        native = job["meeting"]["incoming"] + job["meeting"]["outgoing"]
        keys = [w[:3] for w in native]
        prepared = {}
        for arm, d, p in [
            ("reference", 3, 4),
            ("donor", 4, 4),
            ("payee", 3, 5),
            ("both", 4, 5),
        ]:
            entry = archives[f"g1121-a{a}-d{d}-p{p}-r0.npz"]
            local = extract(entry, keys if arm != "reference" else [])
            assert local["history"] == (
                job["reference"] if arm == "reference" else arms[arm]["live"]
            )
            if arm == "both":
                rows = [
                    [
                        v[k]
                        for k in [
                            "sender",
                            "side",
                            "ordinal",
                            "issueVersion",
                            "issueCredit",
                            "recipient",
                            "receiptVersion",
                            "receiptCredit",
                            "sourceMask",
                        ]
                    ]
                    for v in local["contacts"]
                ]
                assert rows == native and [v["stock"] for v in local["contacts"]] == [
                    2,
                    3,
                    2,
                    1,
                ]
            elif arm != "reference":
                assert [v["stock"] for v in local["contacts"]] == [2, 1, 2, 1]
                assert local["totals"] == [675, 676, 675, 683, 675, 665]
            prepared[arm] = dict(donorStock=d, payeeStock=p, **local)
        assert (
            prepared["both"]["totals"]
            == prepared["donor"]["totals"]
            == prepared["payee"]["totals"]
        )
        if not a:
            assert charts["history"] == prepared["both"]["history"]
        panels.append(
            dict(
                A=a,
                trials=prepared,
                firstArrival=job["routes"],
                switched=job["alternative"]["routes"],
                markedIssues=job["markedDebits"],
                markedReceipts=job["markedReceipts"],
            )
        )
    assert len(panels) == 2
    return dict(
        observer=OBS,
        grant=1121,
        panels=panels,
        chart=charts,
        receiptsSHA256=digest(STUDY / "readings.json"),
        chartSHA256=digest(STUDY / "chart/charts.json"),
    )


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions.")
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify", action="store_true")
    args = p.parse_args()
    out = "const meetingRecords = " + json.dumps(build(), separators=(",", ":")) + ";\n"
    if args.verify:
        assert DEST.read_text() == out
    else:
        DEST.write_text(out)
    print(
        "Verified six four-contact trials, two references, and their exit and chart evidence."
    )
