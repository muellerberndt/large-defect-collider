"""Fixtures for the view `dimension`, made with the law's own code.

Run with python3 -B on a copy of the law folder (never inside it):

    python3 -B make_fixture.py --law LAWCOPY --record RECORD --inputs INPUTS \
        --fixture reference.json --data dimension-data.json

LAWCOPY holds copies of the law files listed in README.md at their relative
paths. RECORD is the stored run LIR-01-UNLABELLED-SURVEY (survey.json,
panels.json, cover/check.json). INPUTS is docs/kernel/level-indexed/inputs.json.
"""

import argparse
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

PAIRS = [f"{i}{j}" for i, j in combinations(range(5), 2)]
DOMAINS = [
    ("sphere1", 1, "level-1.npz", "LIR-01-WHOLE-L1"),
    ("sphere2", 2, "level-2.npz", "LIR-01-WHOLE-L2"),
    ("region", 202, "level-202.npz", "LIR-01-PATCH-202"),
]


def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()


def opening_of(archive):
    with np.load(archive, allow_pickle=False) as z:
        md = json.loads(str(z["metadata"]))
        sink = md["sink"]
        active = z["active"]
        stock = sorted(set(z["opening_stock"][:sink][active[:sink]].tolist()))
        assert len(stock) == 1
        return dict(
            level=md["level"], placement=md["placement"], seed=md["seed"], stock=stock[0],
            near=z["near"].ravel().tolist(), hand=z["opening_hand"].tolist(),
            sources=z["sources"].tolist(), inactive=np.flatnonzero(~active[:sink]).tolist(),
            bea=md["bea"], names=z["names"].tolist(),
        ), md["history"]


def spacing(b):
    """audit.py Books.spread, keeping the count of contacts at each choice."""
    from collections import deque

    def hops(u):
        dist = {u: 0}
        q = deque([u])
        while q:
            v = q.popleft()
            for w in b.near[v]:
                w = int(w)
                if w != b.vcount - 1 and w not in dist:
                    dist[w] = dist[v] + 1
                    q.append(w)
        return dist

    near = hops(0)
    sites, counts = [0], [0]
    while len(sites) < 5:
        u = min(near, key=lambda v: (-near[v], v))
        sites.append(u)
        counts.append(near[u])
        new = hops(u)
        near = {v: min(d, new[v]) for v, d in near.items()}
    return [dict(site=s, spacing=c) for s, c in zip(sites, counts, strict=True)]


def summary(b, state):
    sink = b.vcount - 1
    reach = state[:sink]
    homes = reach.reshape(-1, 2)
    return dict(
        registers=int(np.count_nonzero(reach)),
        entries=int(reach.sum()),
        homes=int(np.count_nonzero(homes.any(axis=1))),
    )


def solid_check(panels, test):
    """panels.py fit with the tetrahedral panel for whatever pairs were found."""
    order = test["order"]
    names = order["names"]
    observed = list(test["witnesses"])
    points = panels.tetrahedral_panel(observed)
    i, j = names.index("Ada"), names.index("Bea")
    points["Ada"] = [1000 + 100 * int(bool(order["ancestors"][i] & (1 << j))), 0, 0, 0]
    points["Bea"] = [1000 + 100 * int(bool(order["ancestors"][j] & (1 << i))), 1, 0, 0]
    comparisons = agree = 0
    for p in points:
        for q in points:
            if p == q:
                continue
            u, v = points[p], points[q]
            dt = v[0] - u[0]
            norm = sum((x - y) ** 2 for x, y in zip(u[1:], v[1:], strict=True))
            cone = dt > 0 and dt**2 >= norm
            past = bool(order["ancestors"][names.index(q)] & (1 << names.index(p)))
            comparisons += 1
            agree += cone == past
    return dict(events=len(points), comparisons=comparisons, agree=agree, coordinates=points)


def main():
    opt = argparse.ArgumentParser(description=__doc__)
    for key in ("law", "record", "inputs", "fixture", "data"):
        opt.add_argument("--" + key, required=True)
    args = opt.parse_args()
    if not __debug__:
        raise SystemExit("Run with assertions enabled")
    law = Path(args.law).resolve()
    record = Path(args.record).resolve()
    here = law / "experiments/current/unlabelled_survey"
    sys.path.insert(0, str(here))
    sys.path.insert(0, str(here / "cover"))
    import audit  # noqa: E402
    import check  # noqa: E402  (cover/check.py)
    import panels  # noqa: E402
    import survey  # noqa: E402
    from screen import Screen  # noqa: E402

    stored = {
        "survey": json.loads((record / "survey.json").read_text()),
        "panels": json.loads((record / "panels.json").read_text()),
        "cover": json.loads((record / "cover/check.json").read_text()),
    }
    canonical = law / "evidence/canonical"
    inputs = json.loads(Path(args.inputs).read_text())
    fixture = dict(
        format="ldc-level-indexed-dimension-fixture-1",
        law="level_indexed_repair/0.1",
        made="make_fixture.py with the law's survey.py, panels.py, audit.py and cover/check.py",
        record=dict(
            run="LIR-01-UNLABELLED-SURVEY",
            files={k: digest(record / k) for k in ("survey.json", "panels.json", "cover/check.json")},
        ),
        domains={},
    )
    data = dict(
        format="ldc-level-indexed-dimension-1",
        law="level_indexed_repair/0.1",
        release="20261227-lir-v1",
        record=fixture["record"],
        domains={},
    )
    with TemporaryDirectory() as tmp:
        lib = survey.compile_reader(tmp)
        for key, level, name, run in DOMAINS:
            archive = canonical / name
            row = survey.run(lib, level, False)
            ref = next(r for r in stored["survey"] if r["file"] == name)
            assert row == ref, f"survey.py differs from the stored survey for {name}"
            panel = {k: panels.fit(row["tests"][k]) for k in ("spread", "installed")}
            assert panel == stored["panels"][name], f"panels.py differs from the stored panels for {name}"
            opening, history = opening_of(archive)
            assert history == ref["fingerprint"]
            with np.load(archive, allow_pickle=False) as z:
                b = audit.Books(z)
            assert sha256(b.op).hexdigest() == ref["strippedSha256"]
            ends = [b.trail(dict(site=u, version=int(b.length[u]))) for u in (0, b.bea)]
            common = np.minimum(*ends)
            receipts = sum(
                int(np.count_nonzero(b.local(u)[: common[u]] >= 3)) for u in range(b.vcount - 1)
            )
            spread = row["tests"]["spread"]
            stations = spacing(b)
            assert [s["site"] for s in stations] == [r["site"] for r in spread["sources"]]
            pasts = {k: summary(b, b.trail(w)) for k, w in spread["witnesses"].items()}
            entry = dict(
                file=name, run=run, archiveSha256=digest(archive), history=history,
                homes=len(opening["names"]), registers=len(opening["hand"]),
                working=len(opening["hand"]) - 1 - len(opening["inactive"]),
                entries=int(len(b.op)), paid=row["paid"],
                stations=stations,
                common=dict(entries=int(common.sum()), receipts=receipts),
                tests=row["tests"],
                panel=panel["spread"],
                solid=solid_check(panels, spread),
                pasts=pasts,
            )
            if level == 1:
                twin, top = check.surface(Screen(1))
                top = json.loads(json.dumps({k: v for k, v in top.items() if k != "facesByDarts"}))
                ref_top = {k: v for k, v in stored["cover"]["surface"].items() if k != "facesByDarts"}
                assert top == ref_top
                a = survey.prepare(1)
                z = survey.Settlement(a).advance()
                assert z.fingerprint() == history
                books = survey.Books(lib, z)
                common_chart = json.loads((here / "radar/common.json").read_text())
                readings = check.route(books, a, common_chart, twin)
                paths = check.ten_paths(books, common_chart)
                assert readings == stored["cover"]["readings"] and paths == stored["cover"]["tenWitnessPaths"]
                support = {
                    k: set().union(*(set(p["stations"]) for p in ends_.values()))
                    for k, ends_ in paths["paths"].items()
                }
                independent = []
                for i, j in paths["independentPairs"]:
                    shared = sorted(support[i] & support[j])
                    homes = sorted({u // 2 for u in support[i]} & {u // 2 for u in support[j]})
                    independent.append(dict(pairs=[i, j], sharedStations=shared, sharedHomes=homes))
                entry["surface"] = top
                entry["contacts"] = {k: readings[k] for k in ("totalWords", "directedDebits", "usedDirectedDoors")}
                entry["routes"] = dict(
                    paths=paths["paths"], paidLinkLengths=paths["paidLinkLengths"], independent=independent,
                )
            fixture["domains"][key] = entry
            # What the browser needs: the stored opening (spheres) or its key in
            # inputs.json (region), and the stored readings it compares with.
            item = dict(
                run=run, file=name, archiveSha256=entry["archiveSha256"], history=history,
                homes=entry["homes"], paid=row["paid"],
                stored=dict(
                    spread={k: spread[k] for k in ("sources", "selectedPast", "pairs", "witnesses")},
                    order={k: spread["order"][k] for k in ("names", "ancestors")},
                    panel=panel["spread"],
                ),
            )
            if level == 202:
                rec = inputs["openings"]["receipt"]
                assert all(rec[k] == opening[k] for k in opening), "inputs.json differs from the region archive"
                item["inputs"] = dict(file="inputs.json", key="receipt", sha256=digest(args.inputs))
            else:
                item["opening"] = opening
            if level == 1:
                item["stored"]["routes"] = dict(
                    paths=paths["paths"], paidLinkLengths=paths["paidLinkLengths"],
                    independentPairs=paths["independentPairs"],
                )
                item["stored"]["surface"] = {k: top[k] for k in (
                    "vertices", "edges", "faces", "connected", "faceLengthCensus", "euler", "orientableGenus")}
                item["stored"]["contacts"] = entry["contacts"]
            data["domains"][key] = item
            print(key, {k: sum(v > 0 for v in t["pairs"].values()) for k, t in row["tests"].items()}, flush=True)
    Path(args.fixture).write_text(json.dumps(fixture, indent=1) + "\n")
    Path(args.data).write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
