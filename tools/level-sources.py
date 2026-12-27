"""Extract observer notebooks and the independent source calibration for the sources view."""

import argparse
from collections import deque
import gzip
from hashlib import sha256
import json
import subprocess
from pathlib import Path
from law_dir import LAW_DIR

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
STUDY = LAW_DIR / "experiments/current/unlabelled_survey"
PAIR = STUDY / "paired_currents"
OUTPUT = ROOT / "docs/player/level-sources-data.js"
MODES = {
    "Ada": [0, 1, 4],
    "AdaStamp": [0, 1, 4, 5],
    "Bea": [2, 3, 5],
    "BeaStamp": [2, 3, 5, 4],
    "pooled": [0, 1, 2, 3, 4, 5],
}
NAMES = [
    "near12",
    "far37",
    "far82",
    "mixed",
    "blank",
    "near12-alternative-510",
    "near12-harmonic-alternative",
    "collision-first",
    "collision-second",
    "mixed-harmonic-alternative",
    "far37-alternative-381",
    "far37-alternative-382",
    "far37-alternative-384",
    "far82-alternative-639",
    "far82-alternative-640",
    "far82-alternative-642",
]
EXCHANGES = (
    ("1477", "unequal"),
    ("1477", "false-report"),
    ("1477", "quarters"),
    ("1477", "opposite"),
    ("1477", "single-9"),
    ("1478", "unequal"),
)


def build():
    q = json.loads((PAIR / "dose.json").read_text())
    raw = gzip.decompress((PAIR / "dose-books.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == q["scienceSuffixDigest"]
    words = json.loads(raw)
    exact = {m: {} for m in MODES}
    runs = []
    reveal = []
    assert q["channels"] == MODES
    with np.load(PAIR / q["parent"]["file"]) as base:
        near = base["near"]
        readers = {}
        for u in (0, 5):
            readers[str(u)] = dict(
                version=int(base["start"][u + 1] - base["start"][u]),
                credit=int(base["credit"][u]),
                inbound=base["priority"][u].tolist(),
                outbound=near[u].tolist(),
            )
        for key in NAMES:
            r = q["results"].get(key) or q["nativeControls"][key]
            monitors = r.get("stamps") or r["monitors"]
            runs.append(
                {
                    u: dict(
                        science=words[key]["science"].get(u, ""),
                        marker=words[key]["stamps"][u],
                        ticket=m["stamp"]["matchedTicket"],
                    )
                    for u, m in monitors.items()
                }
            )
            reveal.append(
                r["trueFunding"]
                if "trueFunding" in r
                else {str(r["source"]): r["dose"]}
            )
            for mode, certificate in r.get("exactOnKnownHands", {}).items():
                obs = ",".join(str(r["readings"][i]) for i in MODES[mode])
                assert (
                    obs not in exact[mode] or exact[mode][obs] == certificate["matches"]
                )
                exact[mode][obs] = certificate["matches"]
        # Breadth-first on working sites only, with both monitors at distance zero.
        ids = set(int(u) for u in np.flatnonzero(base["stock"] == 1))
        dist = {0: 0, 5: 0}
        todo = deque(dist)
        while todo:
            u = todo.popleft()
            for v in map(int, near[u]):
                if v in ids and v not in dist:
                    dist[v] = dist[u] + 1
                    todo.append(v)
    layout = json.loads(
        gzip.decompress(
            (STUDY / "guided/field_rule/folded/positions.json.gz").read_bytes()
        )
    )
    with np.load(PAIR / "dose-potentials.npz") as f:
        assert [p[0] for p in layout] == f["ids"].tolist() == sorted(dist)
        assert sum(v <= 16 for v in dist.values()) == q["exactAudit"]["sitesInRegion"]
        sites = [
            [
                *p,
                dist[p[0]],
                int(f["b"][p[0]]),
                *[int(f[f"f{i}"][p[0]]) for i in range(6)],
            ]
            for p in layout
        ]
    coefficients = [
        q["harmonicCoefficients"][k]
        for k in ("3>0", "7>0", "12>5", "14>5", "-1>0", "-1>5")
    ]
    e = json.loads((PAIR / "exchange.json").read_text())
    raw = gzip.decompress((PAIR / "exchange-books.json.gz").read_bytes())
    assert sha256(raw).hexdigest() == e["localBookDigest"]
    books = json.loads(raw)
    labels = {
        "unequal": "Unequal shares",
        "quarters": "Equal quarters",
        "opposite": "Two equal shares",
        "single-9": "Outside the four-source menu",
        "false-report": "Changed message",
    }
    messages = []
    for seed, case in EXCHANGES:
        row = e["seeds"][seed][case]
        src = books[seed][case]
        local = {}
        for u, b in src.items():
            stamps = row["readers"][u]["markerReceipts"]
            local[u] = {**b, "clock": [[x["version"], x["credit"]] for x in stamps]}
        messages.append(dict(label=labels[case], seed=seed, readers=local))
    return dict(
        sites=sites,
        readers=readers,
        runs=runs,
        funding=reveal,
        exact=exact,
        coefficients=coefficients,
        modes=MODES,
        messages=messages,
        archive=dict(
            history=q["parent"]["history"],
            doseBooks=q["scienceSuffixDigest"],
            messageBooks=e["localBookDigest"],
        ),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    js = "globalThis.lirSources = " + json.dumps(build(), separators=(",", ":")) + ";\n"
    if args.verify:
        assert OUTPUT.read_text() == js
        subprocess.run(
            [
                "node",
                ROOT / "tools/level-sources-check.mjs",
                PAIR,
                json.dumps(NAMES),
                json.dumps(EXCHANGES),
            ],
            check=True,
        )
        print(
            "Observer words, independent calibration and archive digests match the portable extract."
        )
    else:
        OUTPUT.write_text(js)
