"""Expected values for the Janus readers of the Collider (docs/kernel/janus-readers.js).

Run from the root of the observer-patch-holography repository, the folder that holds model/,
in the model environment, with assertions on (no -O):

    PYTHONPATH=. python -B /path/to/large-defect-collider/tools/janus-reader-fixtures.py

From any other folder, give that root in PYTHONPATH. -B keeps Python from writing byte code
into the law's folders. Nothing is written there: the fixtures go to fixtures/janus/readers/
of the Collider (or to --out DIR). Name parts to redo only those, for example
`... janus-reader-fixtures.py pair control`. The part entropy settles 8,640 screens and takes
about a minute.

The script imports the readers of model/candidate_laws/janus unchanged and calls them as their
own command lines do. For every record file of the law it compares what the code returns with
the stored record, byte for byte, and says so in the fixture (`record.equal`). A record that
the code does not reproduce is listed at the end and the script exits with code 1.

sources.json holds the SHA-256 of every law source file imported and every record file read.
`node tools/janus-readers.mjs check` compares the JavaScript readers, fed by fresh runs of the
JavaScript kernel, with these files.
"""

import argparse
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import platform
import sys
import time

if not __debug__:
    raise RuntimeError("Assertions required")

from model.candidate_laws.janus import law, network
from model.candidate_laws.janus.fields import causal, collect, control, cores, geometry, pair, readings, stencil

LAW = Path(law.__file__).resolve().parent
ROOT = LAW.parents[2]  # the repository of the law: the folder that holds model/
RECORDS = LAW / "records"
PARTS = ("law", "screen", "books", "readings", "geometry", "causal", "pair", "control", "stencil", "hand", "hierarchy", "modular", "entropy")
COMPACT = dict(separators=(",", ":"))
PRETTY = dict(indent=2)
SORTED = dict(separators=(",", ":"), sort_keys=True)
SORTED_PRETTY = dict(indent=2, sort_keys=True)
STYLES = ((COMPACT, "compact"), (SORTED, "compact, keys in order"), (PRETTY, "indent 2"), (SORTED_PRETTY, "indent 2, keys in order"))

used_records = {}
problems = []


def sha(data):
    if isinstance(data, str):
        data = data.encode()
    return hashlib.sha256(data).hexdigest()


def canon(value):
    """Compact JSON, the text every `*_sha256` of a large structure is taken over."""
    return json.dumps(value, **COMPACT)


def plain(value):
    return json.loads(json.dumps(value))


def record(name):
    """Text of a record file of the law; remembered for sources.json."""
    path = RECORDS / name
    text = path.read_text()
    used_records[str(path.relative_to(ROOT))] = sha(text)
    return text


def first_difference(a, b, path="$"):
    if type(a) is not type(b):
        return f"{path}: {type(a).__name__} against {type(b).__name__}"
    if isinstance(a, dict):
        if list(a) != list(b):
            return f"{path}: keys {list(a)[:8]} against {list(b)[:8]}"
        for k in a:
            d = first_difference(a[k], b[k], f"{path}.{k}")
            if d:
                return d
        return None
    if isinstance(a, list):
        if len(a) != len(b):
            return f"{path}: length {len(a)} against {len(b)}"
        for i, (x, y) in enumerate(zip(a, b)):
            d = first_difference(x, y, f"{path}[{i}]")
            if d:
                return d
        return None
    return None if a == b else f"{path}: {a!r} against {b!r}"


def against_record(name, value, style):
    """Does the law's own code return the stored record, byte for byte?"""
    stored = record(name)
    text = json.dumps(value, **style) + "\n"
    equal = text == stored
    out = dict(file=f"records/{name}", sha256=sha(stored), code_sha256=sha(text), equal=equal,
               style=next(label for known, label in STYLES if style is known))
    if not equal:
        out["first_difference"] = first_difference(plain(value), json.loads(stored)) or "same values, other text"
        problems.append(f"records/{name}: {out['first_difference']}")
    return out


def timed(label, start):
    print(f"  {label}: {time.process_time() - start:.1f} s CPU", flush=True)


# ---- parts ------------------------------------------------------------------------------------

def part_law():
    """The law's own tables and its three schedules."""
    out = dict(
        ports=list(network.ports),
        opp=list(network.opp),
        side=[[network.side(p, u) for u in network.ports] for p in network.ports],
        near=readings.NEAR,
        reader_opp=readings.OPP,
        weight=[[list(law.weight(q, u)) for u in network.ports] for q in network.ports],
    )
    assert out["opp"] == readings.OPP
    assert all(network.side(p, u) == (1 if u in readings.NEAR[p] else -1) for p in network.ports for u in network.ports)
    schedules = []
    for level, seed in ((0, 321), (0, 1044), (1, 321)):
        n = network.levels()[level][0].n_homes
        start = law.opening(n, seed)
        t = time.process_time()
        runs = [law.run(level, start, order) for order in (0, 1, 2)]
        timed(f"three schedules, {n} homes, seed {seed}", t)
        pages, books, _, clocks = runs[0]
        for other in runs[1:]:
            assert (other[0], other[1], other[3]) == (pages, books, clocks)
        schedules.append(dict(
            homes=n, seed=seed, digest=network.digest(pages, books),
            opening_sha256=sha(canon(start)),
            orders=[dict(order=order, moves=len(run[2]), scheduler_sha256=sha(canon(run[2])),
                         page_order_sha256=sha(canon([list(key) for key in run[0]])))
                    for order, run in enumerate(runs)],
        ))
    out["schedules"] = schedules
    return out


def part_screen():
    """The screens the geometry and stencil readers walk, as the law's Screen class builds them."""
    import numpy as np

    rows = []
    for level in range(0, 8):
        s = geometry.Screen(level)
        rows.append(dict(
            level=level, homes=int(s.n_homes), corners=int(s.n_corners),
            across_sha256=sha(np.ascontiguousarray(s.across, dtype="<u4").tobytes()),
            corners_of_homes_sha256=sha(np.ascontiguousarray(s.homes, dtype="<u4").tobytes()),
        ))
    return dict(note="across and corners as unsigned 32-bit words, least significant byte first, home by home", screens=rows)


def part_books():
    stored = json.loads(record("books.json"))
    archive = json.loads(record("results.json"))["runs"]
    t = time.process_time()
    runs = [collect.read(level, s, archive) for level in (0, 1) for s in (321, 881)]
    runs.append(collect.read(1, 20261224, archive))
    out = {"page": "x,q,y,w", "runs": runs, "intervention": collect.perturb()}
    timed("books", t)
    check = against_record("books.json", out, COMPACT)
    value = plain(out)
    return dict(
        record=check,
        page=value["page"],
        archive=[dict(homes=a["homes"], seed=a["seed"], digest=a["digest"]) for a in archive],
        runs=[dict(n=r["n"], seed=r["seed"], archive=r["archive"], digest=r["digest"], receiver=r["receiver"],
                   ambiguous=r["ambiguous"], last_versions=sorted({3 + len(a) for a in r["arrivals"]}),
                   seals_sha256=sha(canon(r["seals"])), arrivals_sha256=sha(canon(r["arrivals"])),
                   addresses_sha256=sha(canon(r["addresses"]))) for r in value["runs"]],
        intervention=value["intervention"],
    )


def part_readings():
    stored_text = record("readings.json")
    cases = json.loads(record("books.json"))["runs"]
    t = time.process_time()
    out = [readings.read(c) for c in cases]
    for i in (0, 1):
        assert [s[0] for s in cases[i]["seals"]] == [s[0] for s in cases[i + 2]["seals"][:20]]
    for n in (20, 80):
        assert len({a["order"]["order_digest"] for a in out if a["n"] == n}) == 1
    timed("readings", t)
    check = against_record("readings.json", out, PRETTY)
    value = plain(out)
    return dict(
        record=check,
        cases=[dict(
            n=c["n"], seed=c["seed"], order=c["order"],
            field=dict(scalar_predictions=c["field"]["scalar_predictions"],
                       unit_errors_detected=c["field"]["unit_errors_detected"],
                       weighted_predictions=c["field"]["weighted_predictions"],
                       observer_0=c["field"]["observer_0"],
                       shells_of_last_home=c["field"]["shells"][-1],
                       shells_sha256=sha(canon(c["field"]["shells"]))),
            one=dict(readings=c["one"]["readings"], clues_sha256=sha(canon(c["one"]["forecast_oblique_count_observed"]))),
            two=dict(readings=c["two"]["readings"], clues_sha256=sha(canon(c["two"]["forecast_oblique_count_observed"]))),
        ) for c in value],
    )


def part_geometry():
    cases = json.loads(record("books.json"))["runs"]
    t = time.process_time()
    finite = [geometry.embedding(cases[i]) for i in (0, 2)]
    timed("two embeddings", t)
    limits = []
    for level in range(3, 8):
        row = geometry.limit(level)
        assert row["parallelogram_ratio"] == 5 / 4
        assert row["intersection"] == 2 * (row["hops"] // 2) ** 2 + row["hops"] + 1
        limits.append(row)
    timed("with five limits", t)
    out = dict(orders=finite, limits=limits)
    return dict(record=against_record("geometry.json", out, PRETTY), value=plain(out),
                cases=[dict(n=cases[i]["n"], seed=cases[i]["seed"]) for i in (0, 2)])


def part_causal():
    captured = {}
    original = causal.embedding

    def spy(case, *, past=None):
        # Look at the closure the reader hands to its all-pairs check. The law's code is unchanged.
        captured["past"] = past
        return original(case, past=past)

    causal.embedding = spy
    try:
        rows = []
        for n, seed, receiver in ((20, 1044, 19), (20, 321, 7), (80, 2012, 79), (80, 20261224, 79)):
            t = time.process_time()
            data = causal.replay(n, seed, receiver, 0)
            past = captured["past"]
            timed(f"causal {n} homes, seed {seed}, home {receiver}", t)
            T = data["last_version"]
            summary = {k: v for k, v in data.items() if k not in ("seals", "dependencies", "arrivals")}
            summary["arcs"] = len(data["dependencies"])
            export = json.dumps(data, **COMPACT) + "\n"
            row = dict(
                homes=n, seed=seed, receiver=receiver, order=0,
                summary=plain(summary),
                summary_sha256=sha(json.dumps(summary, **PRETTY) + "\n"),
                export_sha256=sha(export), export_bytes=len(export.encode()),
                seals_sha256=sha(canon(data["seals"])),
                arrivals_sha256=sha(canon(data["arrivals"])),
                past_sha256=sha(",".join(format(p, "x") for p in past)),
                pair_decisions=n * T * (n * T - 1) // 2,
                # The induced order on the past of the receiver's record at each of its versions.
                receiver_versions=[
                    dict(version=v, **causal.counts(past, past[receiver * T + v - 1] | (1 << (receiver * T + v - 1))))
                    for v in range(1, T + 1)
                ],
                last_record_of_every_home=[
                    causal.counts(past, past[h * T + T - 1] | (1 << (h * T + T - 1)))["events"] for h in range(n)
                ],
            )
            if n == 20:
                same = []
                for order in (1, 2):
                    other = causal.replay(n, seed, receiver, order)
                    assert {k: v for k, v in other.items() if k != "schedule"} == {k: v for k, v in data.items() if k != "schedule"}
                    same.append(order)
                row["other_orders_equal_apart_from_schedule"] = same
            rows.append(row)
    finally:
        causal.embedding = original

    # The reader fails closed. The five changes of test_causal.py on the archived 20-home book.
    case = next(c for c in json.loads(record("books.json"))["runs"] if c["n"] == 20 and c["seed"] == 321)
    seals = case["seals"]
    errors = []

    def attempt(what, call):
        try:
            call()
        except (ValueError, AssertionError) as exc:
            errors.append(dict(change=what, error=type(exc).__name__, message=str(exc)))
        else:
            raise RuntimeError(f"accepted: {what}")

    attempt("hand reading 8 for home 19", lambda: causal.reconstruct(seals, 19, 8))
    bad = deepcopy(seals)
    bad[0][1][0] = []
    attempt("first receipt of home 0 emptied", lambda: causal.reconstruct(bad, 19, 9))
    bad = deepcopy(seals)
    bad[0][0][0][3] *= -1
    attempt("decision of the first page of home 0 reversed", lambda: causal.reconstruct(bad, 19, 9))
    bad = deepcopy(seals)
    bad[0][1][0][0][1] = 42
    attempt("request 42 in the first receipt of home 0", lambda: causal.reconstruct(bad, 19, 9))
    swapped = deepcopy(case)
    swapped["arrivals"][0][1:3] = reversed(swapped["arrivals"][0][1:3])
    attempt("two delivery records of home 0 exchanged", lambda: geometry.embedding(swapped))
    return dict(book_of_errors=dict(n=20, seed=321), runs=rows, errors=errors)


def part_pair():
    t = time.process_time()
    result = pair.certificate()
    timed("pair certificate", t)
    check = against_record("pair.json", result, COMPACT)
    value = plain(result)
    runs = {}
    for key in ("original", "opposite_pole_author_2_slot_3"):
        run = value[key]
        zeros = {}
        for v in (6, 7, 8):
            row = {
                int(h): pair.commands(page for i in log[v - 6] for page in run["seals"][i][0])
                for h, log in run["patch_collections"].items()
            }
            assert pair.indices(row) == run["measured"][str(v)]
            zeros[str(v)] = [sorted(map(list, cores.possible_counts([row[i] for i in loop]))) for loop in pair.LOOPS]
        runs[key] = dict(
            digest=run["digest"], forecast=run["forecast"], measured=run["measured"],
            certified_contacts_v6_v7=run["certified_contacts_v6_v7"],
            seals_sha256=sha(canon(run["seals"])),
            patch_collections_sha256=sha(canon(run["patch_collections"])),
            simple_zeros_on_every_triangulation=zeros,
        )
    timed("with the zeros of every triangulation", t)
    empty = pair.commands([])
    try:
        pair.crossing(empty, empty)
    except ValueError as exc:
        unresolved = str(exc)
    return dict(
        record=check,
        head={k: value[k] for k in ("law", "seed", "homes", "loops", "observers", "versions", "modular_step", "page")},
        runs=runs,
        crossing_of_two_empty_readings=dict(error="ValueError", message=unresolved),
    )


def part_control():
    t = time.process_time()
    p, a, x = control.sample(False)
    q, b, y = control.sample(True)
    # The lines of the command line of fields/control.py.
    changed = [(h, j) for h, j in p if p[h, j] != q[h, j]]
    assert a == b and x["zero"] == y["zero"] and x["adjacent"] == y["adjacent"]
    assert x["next_zero"] - y["next_zero"] == 2
    assert sorted(changed) == [(5, 14), (6, 24), (22, 36)]
    result = dict(changed=changed, before=x, after=y)
    timed("control", t)
    return dict(record=against_record("control.json", result, PRETTY), value=plain(result),
                changed_pages=dict(before=[list(p[h, j]) for h, j in changed], after=[list(q[h, j]) for h, j in changed]))


def part_stencil():
    t = time.process_time()
    result = stencil.check()
    timed("stencil", t)
    return dict(record=against_record("stencil.json", result, PRETTY), value=plain(result))


def part_hand():
    """The modular parameter of a journal at each version (network.hand)."""
    import math

    return dict(modular_parameter=[network.hand(v)["modular_parameter"] for v in range(16)], ln3=math.log(3), pi=math.pi)


def part_hierarchy():
    """The parity words of causal pasts (hierarchy/causal_reader.py, verify.py, pasts.py).

    Nothing is written: causal_reader.run is called only for the archived books, where it reads;
    the five further books are read from the record and given to causal_reader.analyze.
    """
    from model.candidate_laws.janus.hierarchy import causal_reader, pasts

    t = time.process_time()
    value = pasts.compare()
    timed("pasts", t)
    out = dict(pasts=dict(record=against_record("hierarchy/pasts.json", value, PRETTY), value=plain(value)))
    stored = json.loads(record("hierarchy/results.json"))
    archive = {(r["n"], r["seed"]): r for r in json.loads(record("books.json"))["runs"]}
    freeze = lambda x: tuple(freeze(y) for y in x) if isinstance(x, list) else x
    rows = []
    for row in stored["runs"]:
        t = time.process_time()
        n, seed = row["n"], row["seed"]
        if row["archive"]:
            got = causal_reader.run(n, seed, archive[n, seed])
            how = "run and reader of the law"
        else:
            book = json.loads(record(f"hierarchy/books/{n}-{seed}.json"))
            case = {k: book[k] for k in ("n", "seed", "receiver", "version", "schedule", "digest", "archive")}
            got = dict(**case, **causal_reader.analyze(freeze(book["seals"]), book["arrivals"], book["version"], book["receiver"]))
            how = "reader of the law on its stored book"
        timed(f"{n} homes, seed {seed}", t)
        equal = plain(got) == row
        if not equal:
            problems.append(f"records/hierarchy/results.json, {n} homes, seed {seed}: " + (first_difference(plain(got), row) or "other order of keys"))
        rows.append(dict(equal=equal, recomputed_by=how, value=row))
    out["results"] = dict(record=dict(file="records/hierarchy/results.json", sha256=sha(record("hierarchy/results.json"))), runs=rows)
    return out


def part_modular():
    """The turns of an author's direction (modular/ordinary.py), and the same pages by class of request.

    transition_check and check_views are the law's, called unchanged. The single services of
    the transition table are looked at as the law makes them. The counts by class of request,
    the returns and the words are taken here from the law's stored books with the law's own
    signed, turn and turns; their authors and turns have to be the law's views, home by home
    and version by version.
    """
    from collections import defaultdict

    from model.candidate_laws.janus.entropy.check import plus
    from model.candidate_laws.janus.modular import ordinary

    near, opp, ports = readings.NEAR, readings.OPP, list(ordinary.PORTS)
    calls = []
    original = law.service

    def spy(level, home, peer, p, q, u):
        # Look at every service the law makes for its table. The law's code is unchanged.
        page = original(level, home, peer, p, q, u)
        calls.append((p, q, u, page))
        return page

    law.service = spy
    try:
        t = time.process_time()
        transition = ordinary.transition_check()
    finally:
        law.service = original
    timed("transition table", t)
    assert len(calls) == 12**3 == transition["local_services"]

    def request_class(p, q):
        return "same" if q == p else "opposite" if q == opp[p] else "near" if q in near[p] else "far"

    # Per direction of the author: the pages of its 144 services by their turn.
    steps, first = [], defaultdict(lambda: (0, 0))
    for p in ports:
        table = defaultdict(lambda: (0, 0))
        for d, q, u, page in calls:
            if d == p:
                assert (page.w == -1) == (network.side(p, u) != network.side(q, u))
                table[page] = plus(table[page], law.weight(q, u))
                first[page] = plus(first[page], law.weight(q, u))
        by = {label: [] for label in ordinary.COUNT}
        for page, mass in table.items():
            label = ordinary.turn(p, ordinary.signed(page.q, page.w))
            assert mass == ordinary.MASS[label]
            by[label].append(list(page))
        assert {label: len(pages) for label, pages in by.items()} == ordinary.COUNT
        steps.append({label: canon(sorted(pages)) for label, pages in by.items()})
    assert len(first) == 48 == transition["first_words"] and set(first.values()) == {(120, 0)}

    # The weight of the poles that reverse a request, by the class of the request: the two
    # signs differ where the pole lies on one side of the direction and on the other of the request.
    reversal = {}
    for p in ports:
        for q in ports:
            poles = [u for u in ports if network.side(p, u) != network.side(q, u)]
            value = dict(mass=list(plus((0, 0), *(law.weight(q, u) for u in poles))), poles=len(poles))
            assert reversal.setdefault(request_class(p, q), value) == value

    columns = ["authors", "pages", "complete"]
    columns += [f"{name} {what}" for name in ("same", "near", "far", "opposite") for what in ("held", "reversed")]
    columns += ["S", "A", "B"]
    columns += [f"{name} {what}" for name in ("aligned", "oblique") for what in ("held", "reversed")]
    columns += [a + b for a in "SAB" for b in "SAB"]

    def tally(prefixes):
        row = dict.fromkeys(columns, 0)
        for rows in prefixes:
            row["authors"] += 1
            row["pages"] += len(rows)
            axes = [ordinary.signed(q, w) for x, q, y, w in rows]
            for k in range(1, len(rows)):
                x, q, y, w = rows[k]
                name = request_class(axes[k - 1], q)
                row[f"{name} held"] += 1
                row[f"{name} reversed"] += w == -1
                row[ordinary.turn(axes[k - 1], axes[k])] += 1
            if len(rows) == 3:
                row["complete"] += 1
                row[ordinary.turns(rows)] += 1
                (_, e, _, w1), (_, q, _, _), (_, f, _, w3) = rows
                if f in (e, opp[e]):
                    name = "aligned" if q in (e, opp[e]) else "oblique"
                    row[f"{name} held"] += 1
                    row[f"{name} reversed"] += w1 != w3 * (1 if e == f else -1)
        return [int(row[c]) for c in columns]

    t = time.process_time()
    views = ordinary.check_views()
    timed("views of the five books", t)
    check = against_record("modular/views.json", dict(transition=transition, books=views), SORTED)
    views = plain(views)

    stored = {(r["n"], r["seed"]): r for r in json.loads(record("books.json"))["runs"]}
    at = columns.index
    books, totals = [], defaultdict(int)
    for run in views["runs"]:
        case = stored[run["size"], run["seed"]]
        assert (case["digest"], case["receiver"]) == (run["digest"], run["receiver"])
        seals, contacts = case["seals"], case["addresses"]
        rows = []
        for log in case["arrivals"]:
            held, mine = {}, []
            for batch in log:
                for origin in batch:
                    own, heard = seals[origin]
                    for author, prefix in zip([origin, *contacts[origin]], [own, *heard], strict=True):
                        have = held.get(author, [])
                        assert prefix[: len(have)] == have[: len(prefix)]
                        if len(prefix) > len(have):
                            held[author] = prefix
                mine.append(tally(held.values()))
            rows.append(mine)
        assert [[[r[at("authors")], r[at("S")], r[at("A")], r[at("B")]] for r in mine] for mine in rows] == run["views"]
        whole = tally(own for own, _ in seals)
        assert all(mine[-1] == whole for mine in rows)
        words = {a + b: whole[at(a + b)] for a in "SAB" for b in "SAB"}
        assert {word: count for word, count in words.items() if count} == run["final_turn_pairs"]
        for name in ("aligned held", "aligned reversed", "oblique held", "oblique reversed", "AA", "AB", "BA", "BB"):
            totals[name] += whole[at(name)]
        books.append(dict(
            size=run["size"], seed=run["seed"], digest=run["digest"], receiver=run["receiver"],
            last_version=run["last_version"], seals_and_collections=run["seals_and_collections"],
            final_turn_pairs=run["final_turn_pairs"],
            views=[canon(home) for home in run["views"]],
            whole=dict(zip(columns, whole)),
            rows_of_receiver=[canon(row) for row in rows[run["receiver"]]],
            rows_sha256=sha(canon(rows)),
        ))
    returns = views["ordinary_returns"]
    assert returns.get("aligned_miss", 0) == totals["aligned reversed"] == 0
    assert returns["aligned_match"] == totals["aligned held"]
    assert returns["oblique_miss"] == totals["oblique reversed"]
    assert returns["oblique_match"] == totals["oblique held"] - totals["oblique reversed"]
    assert views["two_oblique_turns"] == {word: totals[word] for word in ("AA", "AB", "BA", "BB")}
    timed("with the counts by class of request", t)
    return dict(
        record=check,
        transition=plain(transition),
        steps=dict(
            note="per direction of the author 0 to 11: the pages [x, q, y, w] of its 144 services by their turn, each list as compact JSON; every page of a turn has the mass given, [a, b] for (a + b sqrt 5)/40",
            count=ordinary.COUNT,
            mass={label: list(mass) for label, mass in ordinary.MASS.items()},
            pages=steps,
            first_words=canon(sorted(list(page) for page in first)),
            first_word_mass=[120, 0],
        ),
        reversal=dict(
            note="by the class of a request against the author's direction: the weight of the poles for which the two signs differ, [a, b] for (a + b sqrt 5)/40 (law.weight), and their number of the twelve",
            classes=reversal,
        ),
        columns=views["columns"],
        total_views=views["total_views"],
        two_oblique_turns=views["two_oblique_turns"],
        ordinary_returns=views["ordinary_returns"],
        count_columns=columns,
        count_note="whole: every author of the book. rows_of_receiver: the count of the receiver at each of its versions from 4 on, each row as compact JSON. rows_sha256: over the compact JSON of the rows of every home, [home][version - 4][column]. views: per home, as compact JSON, the law's [authors, S, A, B] at each version from 4 on.",
        books=books,
    )


def part_entropy():
    """Three pages with fixed questions under every setting of their private poles (entropy/).

    run_stock.run, views.labels, views.receipt, check.analyze, gravity.contrast and
    gravity.comparison are the law's, called unchanged and never with --save; the three tests
    of test_entropy.py are run as they stand. Added here: the same words from the inputs of
    the two authors alone, by the law's own response (law.reports, law.compare, network.pole);
    the run of one preparation that the Collider's player shows; and every argument at which
    check.py and gravity.py take a logarithm, with the value math.log returned and the double
    nearest to the logarithm, worked out with decimal arithmetic.
    """
    from collections import Counter
    from decimal import Decimal, localcontext
    from fractions import Fraction
    from itertools import product
    import math

    from model.candidate_laws.janus import test_entropy
    from model.candidate_laws.janus.entropy import check, gravity, run_stock, views

    def word_of(pages):
        return "".join("+" if s == 1 else "-" for p in pages for s in (p.x, p.y, p.w))

    def page(p, q, u):
        x, y = law.reports(p, q, u)
        return law.Page(x, q, y, law.compare(x, y))

    arms, stock = {}, {}
    for arm in run_stock.ARMS:
        t = time.process_time()
        books = {}
        data = run_stock.run(arm, books)
        timed(f"arm {arm}: 1,728 settlements", t)
        stock[arm] = data["words"]
        # The same words without a screen: home 0 opens on its direction and is asked 1; home 1
        # opens on its direction, is asked 1 and then, from the direction that reply left, 0.
        direct = []
        for u, v, z in product(range(12), repeat=3):
            a, b = page(int(arm[0]), 1, u), page(int(arm[1]), 1, v)
            direct.append(word_of([a, b, page(network.pole(b.q, b.w), 0, z)]))
        value = dict(arm=arm, public=views.receipt(books))
        if arm == "00":
            value["masks"] = views.labels(books)
            value["histogram"] = dict(Counter(label for row in value["masks"] for label in row))
        timed(f"arm {arm}: with the receipts of its books", t)
        first = {}
        for i, w in enumerate(data["words"]):
            first.setdefault(w, [i // 144, i // 12 % 12, i % 12])
        arms[arm] = dict(
            stock=against_record(f"entropy/{arm}.json", data, COMPACT),
            views=against_record(f"entropy/views{arm}.json", value, SORTED_PRETTY),
            head={key: item for key, item in data.items() if key != "words"},
            settlements=len(data["words"]),
            words=dict(sorted(Counter(data["words"]).items())),
            words_sha256=sha("".join(data["words"])),
            first=canon(first),
            direct_equal=direct == data["words"],
            public=value["public"],
        )
        if arm == "00":
            arms[arm]["masks"] = [" ".join(row) for row in value["masks"]]
            arms[arm]["histogram"] = value["histogram"]

    # check.py and gravity.py, with a look at every logarithm they take. The law's code is unchanged.
    seen = {}

    def spy(name, function):
        def looked(x):
            y = function(x)
            seen[name, float(x)] = y
            return y
        return looked

    originals = check.log, gravity.log, gravity.log2
    check.log, gravity.log, gravity.log2 = spy("log", math.log), spy("log", math.log), spy("log2", math.log2)
    try:
        t = time.process_time()
        results = check.portable(check.analyze())
        contrasts, external = gravity.contrast(), gravity.comparison()
        timed("check.py and gravity.py", t)
    finally:
        check.log, gravity.log, gravity.log2 = originals
    for name in ("books.json", "hierarchy/pasts.json"):
        record(name)  # read by the law's code itself

    def nearest(name, x):
        with localcontext() as context:
            context.prec = 150
            value = Decimal(Fraction(x).numerator).ln() - Decimal(Fraction(x).denominator).ln()
            return float(value / Decimal(2).ln() if name == "log2" else value)

    rows = {name: sorted([x, y, nearest(name, x)] for (kind, x), y in seen.items() if kind == name) for name in ("log", "log2")}
    off = [dict(function=name, argument=x, returned=y, nearest=z) for name, table in rows.items() for x, y, z in table if y != z]

    # The law's own tests: the balances, the selection in two other schedules, the contrast.
    t = time.process_time()
    tests = ["test_measured_balances_and_controls", "test_replay_public_words_in_other_schedules", "test_full_observer_signal_and_external_control"]
    for name in tests:
        getattr(test_entropy, name)()
    timed("the three tests of test_entropy.py", t)
    selection = [dict(arm=arm, poles=[u, v, z], word=stock[arm][144 * u + 12 * v + z])
                 for arm, (u, v, z) in product(run_stock.ARMS, [(0, 0, 0), (1, 3, 11), (11, 11, 11)])]

    # The preparation the player shows: arm 00 with the three poles as seed 321 draws them.
    start = list(law.opening(20, 321))
    u, v, z = start[0][1][0][1], start[1][1][0][1], start[1][1][1][1]
    start[0] = (0, ((1, u), *start[0][1][1:]))
    start[1] = (0, ((1, v), (0, z), start[1][1][2]))
    pages, books, _, clocks = law.run(0, tuple(start), order=2)
    shown = dict(arm="00", poles=[u, v, z], word=stock["00"][144 * u + 12 * v + z], digest=network.digest(pages, books),
                 pages=[list(p) for p in (pages[0, 1], pages[1, 3], pages[1, 6])], last_versions=sorted({c[-1] for c in clocks}))
    assert word_of([law.Page(*p) for p in shown["pages"]]) == shown["word"]

    return dict(
        note="20 homes, seed 321, schedule 2. A is the first reply of home 0, to home 1; B and C are the first and second replies of home 1. An arm is the pair of opening directions of homes 0 and 1. A word is the nine signs xyw xyw xyw of A, B, C; words: word -> number of the 1,728 pole settings that give it; first: word -> the first setting [u, v, z] that gives it, as compact JSON; public: word -> SHA-256 of the books of that setting; masks: per home, which of A, B, C its record determines at its versions 1 to 9.",
        arms=arms,
        results=dict(record=against_record("entropy/results.json", results, SORTED_PRETTY), value=plain(results)),
        gravity=dict(record=against_record("entropy/gravity.json", dict(janus=contrasts, external=external), SORTED_PRETTY),
                     value=plain(dict(janus=contrasts, external=external))),
        logarithms=dict(
            note="every argument at which check.py and gravity.py take a logarithm, as compact JSON: [argument, the value this Python returned, the double nearest to the logarithm]. off: the arguments at which the two differ.",
            arguments=sum(map(len, rows.values())),
            log=canon(rows["log"]),
            log2=canon(rows["log2"]),
            off=off,
        ),
        tests=dict(file="test_entropy.py", passed=tests,
                   other_schedules=dict(orders=[0, 1], note="the word of each selected setting, as the law's test finds it in schedules 0 and 1", selection=selection)),
        shown=shown,
    )


def sources():
    """Every module of the repository that the readers import, whichever parts ran."""
    from model.candidate_laws.janus import test_entropy  # noqa: F401
    from model.candidate_laws.janus.entropy import check, gravity, run_stock, views  # noqa: F401
    from model.candidate_laws.janus.hierarchy import causal_reader, pasts, verify  # noqa: F401
    from model.candidate_laws.janus.modular import ordinary  # noqa: F401

    folder = str(LAW.relative_to(ROOT)) + "/"
    files = {}
    for module in list(sys.modules.values()):
        path = getattr(module, "__file__", None)
        if not path:
            continue
        path = Path(path).resolve()
        if ROOT in path.parents and path.suffix == ".py":
            files[str(path.relative_to(ROOT))] = sha(path.read_bytes())
    own = {name: digest for name, digest in sorted(files.items()) if name.startswith(folder)}
    rest = [f"{name} {digest}" for name, digest in sorted(files.items()) if name not in own]
    return dict(
        note="SHA-256 of every source file of the law's folder imported and of every record file read by tools/janus-reader-fixtures.py",
        command="PYTHONPATH=. python -B tools/janus-reader-fixtures.py (from the root of observer-patch-holography)",
        python=platform.python_version(),
        sources=own,
        imported_from_outside_the_folder=dict(
            files=len(rest), sha256=sha("\n".join(rest)), note="modules of the same repository that the folder imports; one digest over the lines `path sha256`, sorted by path"
        ),
        records=dict(sorted(used_records.items())),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("parts", nargs="*", choices=[[], *PARTS], default=[])
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "fixtures" / "janus" / "readers")
    parser.add_argument("--sources-only", action="store_true", help="rewrite sources.json from the imports; no part is run")
    args = parser.parse_args()
    target = args.out.resolve()
    if target == ROOT or ROOT in target.parents:
        raise SystemExit("Refusing to write into the law's repository")
    args.out.mkdir(parents=True, exist_ok=True)
    parts = [] if args.sources_only else args.parts or list(PARTS)
    for name in parts:
        print(name, flush=True)
        value = globals()[f"part_{name}"]()
        (args.out / f"{name}.json").write_text(json.dumps(value, indent=1) + "\n")
    listing = args.out / "sources.json"
    merged = sources()
    if listing.exists() and (args.parts or args.sources_only):
        earlier = json.loads(listing.read_text())
        merged["records"] = dict(sorted({**earlier.get("records", {}), **merged["records"]}.items()))
    listing.write_text(json.dumps(merged, indent=1) + "\n")
    if problems:
        print("NOT REPRODUCED from the law's own code:")
        for line in problems:
            print("  " + line)
        raise SystemExit(1)
    print("every record read is reproduced by the law's own code")


if __name__ == "__main__":
    main()
