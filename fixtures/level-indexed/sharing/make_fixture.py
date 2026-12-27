#!/usr/bin/env python3
"""Reference outputs for the sharing demonstration, made with the law's own Python.

The law's files are never run in place. Copy them into a scratch tree first:

    TREE/law-search/level_indexed_repair/screen.py
    TREE/law-search/sm_einstein_reference/screen.py
    TREE/law-search/sm_einstein_reference/settle_level3.py
    TREE/records/{settlement.js,full_publication.js,consensus_view.js,level3.js}
    TREE/records/arrivals-{4,5,6}.npz

The sketch's screen.py imports Screen from a module path of an earlier layout
of the workspace. The file at that path has the same bytes as
level_indexed_repair/screen.py, so this script loads level_indexed_repair/screen.py
and registers it under the name that import asks for.

    python3 -B make_fixture.py TREE OUT

writes OUT/reference.json (run of the law's code), OUT/records.json (extracts
of stored records) and OUT/sharing-data.json (digests the page checks itself
against). Nothing else is written.
"""

import argparse
import dataclasses
import hashlib
import importlib.util
import json
import re
import sys
import time
from pathlib import Path
from types import MappingProxyType

import numpy as np

LEVELS_SCREEN = range(0, 7)   # tables of the screen
LEVELS_SHARE = range(0, 5)    # complete spheres with every home an author
BOOK_VERSIONS = {0: 8, 1: 14, 2: 10}   # event books with full views (memory bound)


def file_sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def sha(array, dtype):
    return hashlib.sha256(np.ascontiguousarray(np.asarray(array).astype(dtype)).tobytes()).hexdigest()


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def supply_screen_import(sketch, module):
    """Register the law's screen module under the name the sketch imports Screen from."""
    names = re.findall(r"^from ([\w.]+) import Screen$", Path(sketch).read_text(), re.M)
    if len(names) != 1:
        raise ValueError("The sketch's import of Screen was not found")
    sys.modules[names[0]] = module


def archive(path, symbol):
    text = Path(path).read_text().strip()
    head, _, body = text.partition("=")
    if head.strip() != f"window.{symbol}" or not body.endswith(";"):
        raise ValueError(f"Unrecognized archive {path}")
    return json.loads(body[:-1])


def observers(screen):
    """The four readers of the demonstration, fixed by rule on every level."""
    q = 4 ** screen.level
    return dict(Ada=0, Bea=int(screen.across[0, 1]), Cal=9 * q, Dee=19 * q + q // 2)


def share(level, lir, sl3, log):
    """settle_level3.settle on the three sides of every home, every home an author."""
    start = time.time()
    screen = lir.Screen(level)
    n = screen.n_homes
    neighbours = screen.across.tolist()
    assert all(len(set(row)) == 3 and all(h in neighbours[p] for p in row) for h, row in enumerate(neighbours))
    distance = np.array([sl3.graph_distances(neighbours, h) for h in range(n)], dtype=np.int32)
    horizons = 1 + distance.max(axis=1)
    horizon = int(horizons.max())
    pages, services = sl3.settle(neighbours, horizon, reverse=False)
    assert (pages, services) == sl3.settle(neighbours, horizon, reverse=True)
    assert services == n * 3 * (horizon - 1)
    width = (n + 7) // 8
    arrival = np.zeros((n, n), dtype=np.int32)
    known = np.zeros((n, horizon), dtype=np.int32)
    for h, book in enumerate(pages):
        previous = 0
        for edition, mask in enumerate(book, 1):
            assert mask & previous == previous
            fresh = mask & ~previous
            if fresh:
                bits = np.unpackbits(np.frombuffer(fresh.to_bytes(width, "little"), dtype=np.uint8), bitorder="little")[:n]
                arrival[h, np.nonzero(bits)[0]] = edition
            known[h, edition - 1] = mask.bit_count()
            previous = mask
        assert previous == (1 << n) - 1
    assert arrival.min() == 1 and arrival.max() == horizon
    # The law's own statement in build(): a page holds exactly the authors within edition - 1 contacts.
    assert np.array_equal(arrival, distance + 1)
    complete = arrival.max(axis=1)
    assert np.array_equal(complete, horizons)
    who = observers(screen)
    row = dict(
        level=level, homes=n, horizon=horizon, services=services, checkedPriorities=2,
        arrivalSha256=sha(arrival, np.uint8), knownSha256=sha(known, "<u2"),
        acrossSha256=sha(screen.across, "<i4"),
        completeSha256=sha(complete, "<u2"),
        completeByEdition=np.bincount(complete, minlength=horizon + 1).cumsum().tolist(),
        firstComplete=int(complete.min()), eccentricity=[int(distance.max(axis=1).min()), int(distance.max())],
        observers={
            name: dict(home=home, contactsFromAda=int(distance[0, home]),
                       known=known[home].tolist(),
                       rings=np.bincount(distance[home]).tolist(),
                       complete=int(complete[home]))
            for name, home in who.items()
        },
    )
    log(f"share level {level}: {n} homes, horizon {horizon}, {services} services, {time.time() - start:.1f} s")
    return row, arrival, known, neighbours


def books(level, versions, lir, smr, log):
    """The sketch's screen.settle with full views, on the three sides of every home."""
    start = time.time()
    screen = lir.Screen(level)
    n = screen.n_homes
    neighbours = screen.across.tolist()
    smr.HOMES = range(n)
    smr.NEIGHBOURS = {h: tuple(neighbours[h]) for h in range(n)}

    def payload(home, version, previous, received):
        return home, version, tuple(parent.id for parent in received)

    first = smr.settle(versions, payload)
    assert first == smr.settle(versions, payload, reverse=True)
    # Strict order from the recorded edges, as audit_embedding computes it.
    past = {}
    for version in range(1, versions + 1):
        for home in range(n):
            page = first[home][version - 1]
            closure = set(page.parents)
            for parent in page.parents:
                closure.update(past[parent])
            if closure != page.past:
                raise ValueError(f"Incomplete delivered event history on {page.id}")
            past[page.id] = closure
    events = [[len(first[h][v].view) for v in range(versions)] for h in range(n)]
    related = [[sum(len(past[key]) for key in first[h][v].view) for v in range(versions)] for h in range(n)]
    parents = np.full((n, versions, 4, 2), -1, dtype=np.int32)
    for h in range(n):
        for v in range(1, versions):
            parents[h, v] = np.array(first[h][v].parents, dtype=np.int32)
        assert first[h][0].parents == ()
    who = observers(screen)
    readers = {}
    for name, home in who.items():
        last = first[home][-1]
        keys = sorted(last.view, key=lambda key: (key[1], key[0]))
        layers = [[sum(1 for key in first[home][v].view if key[1] == f) for f in range(1, v + 2)] for v in range(versions)]
        readers[name] = dict(home=home, events=len(keys), eventsSha256=sha(np.array(keys), "<i4"), layers=layers)
    # Two readers: the pages both hold, and the copies they hold of them.
    common = {}
    names = list(who)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            rows = []
            for v in range(versions):
                va, vb = first[who[a]][v].view, first[who[b]][v].view
                both = va.keys() & vb.keys()
                assert all(va[key] == vb[key] for key in both)
                rows.append([len(both), len(va) - len(both), len(vb) - len(both),
                             sum(len(past[key]) for key in both)])
            common[f"{a}-{b}"] = rows
    # Control of the law's own publication: an altered copy of one event is refused.
    home = 0
    received = tuple(first[peer][1] for peer in smr.NEIGHBOURS[home])
    assert smr._publish(home, 3, first[home][1], received, payload) == first[home][2]
    victim = (smr.NEIGHBOURS[home][0], 1)
    assert victim in first[home][1].view and victim in received[0].view
    changed = dict(received[0].view)
    changed[victim] = dataclasses.replace(changed[victim], payload="altered")
    forged = smr.Page(received[0].id, received[0].parents, received[0].payload, MappingProxyType(changed))
    try:
        smr._publish(home, 3, first[home][1], (forged, *received[1:]), payload)
    except ValueError as error:
        refusal = str(error)
    else:
        raise AssertionError("The altered copy was merged")
    log(f"books level {level}: {n} homes, {versions} versions, {time.time() - start:.1f} s")
    return dict(level=level, homes=n, versions=versions, events=events, related=related,
                parentsSha256=sha(parents, "<i4"), readers=readers, common=common,
                control=dict(home=home, version=3, alteredEvent=list(victim), refusal=refusal))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("tree", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    tree = args.tree.resolve()
    if any(part in ("law-search", "large-defect-collider-lir", "Volumes") for part in tree.parts[:-1]) and "scratchpad" not in tree.parts:
        raise SystemExit("Run on a scratch copy of the law's files")
    lines = []

    def log(text):
        lines.append(text)
        print(text, flush=True)

    sources = {
        "law-search/level_indexed_repair/screen.py": tree / "law-search/level_indexed_repair/screen.py",
        "law-search/sm_einstein_reference/screen.py": tree / "law-search/sm_einstein_reference/screen.py",
        "law-search/sm_einstein_reference/settle_level3.py": tree / "law-search/sm_einstein_reference/settle_level3.py",
    }
    digests = {name: file_sha(path) for name, path in sources.items()}
    lir = load("lir_screen", sources["law-search/level_indexed_repair/screen.py"])
    supply_screen_import(sources["law-search/sm_einstein_reference/screen.py"], lir)
    sl3 = load("settle_level3", sources["law-search/sm_einstein_reference/settle_level3.py"])
    smr = load("smr_screen", sources["law-search/sm_einstein_reference/screen.py"])
    assert smr.Screen is lir.Screen

    # 1. The screen: tables of the refined icosahedron.
    screens = {}
    for level in LEVELS_SCREEN:
        s = lir.Screen(level)
        row = dict(level=level, homes=s.n_homes, corners=s.n_corners, sides=s.n_sides,
                   homesSha256=sha(s.homes, "<i4"), acrossSha256=sha(s.across, "<i4"), backSha256=sha(s.back, "u1"),
                   firstHome=dict(corners=s.homes[0].tolist(), across=s.across[0].tolist(), back=s.back[0].tolist()),
                   observers=observers(s))
        if level <= 2:
            row["points"] = s.points.tolist()
        screens[str(level)] = row
        log(f"screen level {level}: {s.n_homes} homes, {s.n_corners} corners, across {row['acrossSha256'][:12]}")

    # 2. Sharing on complete spheres, every home an author.
    sharing = {}
    kept = {}
    for level in LEVELS_SHARE:
        row, arrival, known, neighbours = share(level, lir, sl3, log)
        sharing[str(level)] = row
        kept[level] = (arrival, known, neighbours)

    # 3. Books of page events with their views.
    event_books = {str(level): books(level, versions, lir, smr, log) for level, versions in BOOK_VERSIONS.items()}

    # 4. Stored records of the law: extracts, and the law's code against them.
    records_dir = tree / "records"
    record_sources = {name: file_sha(records_dir / name) for name in
                      ("settlement.js", "full_publication.js", "consensus_view.js", "level3.js",
                       "arrivals-4.npz", "arrivals-5.npz", "arrivals-6.npz")}
    settlement = archive(records_dir / "settlement.js", "OPH_SETTLEMENT")
    level3 = archive(records_dir / "level3.js", "OPH_LEVEL3")
    publication = archive(records_dir / "full_publication.js", "OPH_PUBLICATION")
    consensus = archive(records_dir / "consensus_view.js", "OPH_CONSENSUS_VIEW")
    arrival3, known3, neighbours3 = kept[3]
    assert [r["neighbors"] for r in level3["homes"]] == neighbours3
    assert [r["parents"] for r in settlement["perHome"]] == neighbours3
    assert [r["known"] for r in settlement["perHome"]] == known3.tolist()
    assert [r["completeEdition"] for r in settlement["perHome"]] == arrival3.max(axis=1).tolist()
    assert [r["reservedSealEdition"] for r in settlement["perHome"]] == arrival3[:, settlement["reservedAuthor"]].tolist()
    assert settlement["serviceCount"] == sharing["3"]["services"] and settlement["editionCount"] == sharing["3"]["horizon"]
    arrival4 = kept[4][0]
    with np.load(records_dir / "arrivals-4.npz") as data:
        assert np.array_equal(data["times"], arrival4[:, data["authors"]])
    log("the law's code on the scratch copies reproduces settlement.js, level3.js and arrivals-4.npz")
    records = dict(
        sources=record_sources,
        level3=dict(level=level3["level"], homeCount=level3["homeCount"], vertices=level3["vertices"],
                    faces=[r["face"] for r in level3["homes"]], neighbors=[r["neighbors"] for r in level3["homes"]]),
        settlement=dict(homeCount=settlement["homeCount"], editionCount=settlement["editionCount"],
                        serviceCount=settlement["serviceCount"], checkedPriorities=settlement["checkedPriorities"],
                        reservedAuthor=settlement["reservedAuthor"],
                        parents=[r["parents"] for r in settlement["perHome"]],
                        known=[r["known"] for r in settlement["perHome"]],
                        completeEdition=[r["completeEdition"] for r in settlement["perHome"]],
                        reservedSealEdition=[r["reservedSealEdition"] for r in settlement["perHome"]]),
        publication=[{key: row[key] for key in ("level", "homes", "complete", "evaluatedUnions", "firstComplete",
                                                "finalReader", "receiver", "halfComplete", "allCompleteByEdition", "mode")}
                     for row in publication["full"] if row["level"] <= 6],
        consensus={level: dict(readers=row["readers"], audit={k: (len(v) if k == "mismatch" else v) for k, v in row["audit"].items()},
                               nodes=[dict(home=node["home"], edition=node["edition"], parents=node["parents"]) for node in row["nodes"]],
                               frames=row["frames"])
                   for level, row in consensus["byLevel"].items()},
    )

    made = dict(python=sys.version.split()[0], numpy=np.__version__, sources=digests,
                sketchScreen="law-search/level_indexed_repair/screen.py", log=lines)
    args.out.mkdir(parents=True, exist_ok=True)
    reference = dict(made=made, screens=screens, sharing=sharing, books=event_books)
    (args.out / "reference.json").write_text(json.dumps(reference, separators=(",", ":")) + "\n")
    (args.out / "records.json").write_text(json.dumps(records, separators=(",", ":"), ensure_ascii=False) + "\n")
    page = dict(
        note="Digests of the reference run made with the law's own code (fixtures/level-indexed/sharing). "
             "arrival: uint8 [home][author]; known: uint16 little-endian [home][edition]; across: int32 little-endian [home][side].",
        levels={level: {key: row[key] for key in ("homes", "horizon", "services", "acrossSha256", "arrivalSha256", "knownSha256")}
                for level, row in sharing.items()},
    )
    (args.out / "sharing-data.json").write_text(json.dumps(page, indent=1) + "\n")
    for name in ("reference.json", "records.json", "sharing-data.json"):
        path = args.out / name
        print(name, path.stat().st_size, file_sha(path))


if __name__ == "__main__":
    main()
