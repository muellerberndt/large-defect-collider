"""Expected values for the Janus readers of the Collider (docs/kernel/janus-readers.js).

Run from the root of the observer-patch-holography repository, the folder that holds model/,
in the model environment, with assertions on (no -O):

    PYTHONPATH=. python -B /path/to/large-defect-collider/tools/janus-reader-fixtures.py

From any other folder, give that root in PYTHONPATH. -B keeps Python from writing byte code
into the law's folders. Nothing is written there: the fixtures go to fixtures/janus/readers/
of the Collider (or to --out DIR). Name parts to redo only those, for example
`... janus-reader-fixtures.py pair control`. The part entropy settles 8,640 screens and takes
about a minute; the part angles settles 6,912, the part survey 9,216 with 32 more in the
law's test of two other schedules, and the part returns 8,640 with 30 more in such a test.

Four files of the law's hierarchy folder write a record when they run: triple.py, operators.py
and encodings.py as commands, and angles.experiment in its last line. The part angles imports
them and calls their functions, never the commands. While angles.experiment runs, angles.HERE
names a folder outside the law's repository (--scratch DIR, or a temporary folder that is
removed afterwards), and the file written there is compared with the law's record.

survey/collect.py writes a record when it is run as a command with --save. The part survey
imports the six files of survey/ and calls their functions, never a command. It also writes
one file for the player: docs/data/janus/survey.json of the Collider (or --site DIR), the text
of records/survey/results.json as the law's code returns it.

modular/collect.py writes a record when it is run as a command with --save. The part returns
imports collect.py and reader.py of modular/ and calls their functions, never a command.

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
PARTS = ("law", "screen", "books", "readings", "geometry", "causal", "pair", "control", "stencil", "hand", "hierarchy", "modular", "entropy", "angles", "survey", "returns")
COMPACT = dict(separators=(",", ":"))
PRETTY = dict(indent=2)
SORTED = dict(separators=(",", ":"), sort_keys=True)
SORTED_PRETTY = dict(indent=2, sort_keys=True)
STYLES = ((COMPACT, "compact"), (SORTED, "compact, keys in order"), (PRETTY, "indent 2"), (SORTED_PRETTY, "indent 2, keys in order"))

used_records = {}
problems = []
scratch = None  # --scratch DIR: where angles.experiment writes its two files in the part angles
site_data = Path(__file__).resolve().parent.parent / "docs" / "data" / "janus"  # --site DIR: where the part survey writes survey.json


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


def against_text(name, text, label):
    """The same for a record that the law's own code wrote as a file: its text against the stored one."""
    stored = record(name)
    equal = text == stored
    out = dict(file=f"records/{name}", sha256=sha(stored), code_sha256=sha(text), equal=equal, style=label)
    if not equal:
        out["first_difference"] = first_difference(json.loads(text), json.loads(stored)) or "same values, other text"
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


def part_angles():
    """One mark on three pages, and the angle between two questions that it gives (hierarchy/).

    triple.experiment, angles.experiment, angles.check, operators.enumerate_lifts and
    encodings.count are the law's, called unchanged; none of the four files is run as a command.
    angles.experiment writes its rows itself: the two files it writes outside the law's
    repository are compared with the law's records, and angles.check is run on them. The four
    tests of test_hierarchy.py that read these records are run as they stand; they write
    nothing. Added here: law.run is watched while the two experiments settle their 6,912
    screens, and on every screen the three pages of every home in the last book of home 19 are
    compared with the pages worked out from that home's own input by the law's response
    (law.reports, law.compare, network.pole); the numbers of the Collider's view, in exact
    arithmetic; and one preparation of each block, which the player shows.
    """
    from contextlib import redirect_stdout
    from fractions import Fraction
    import io
    from itertools import product
    import math
    import tempfile

    from model.candidate_laws.janus import test_hierarchy
    from model.candidate_laws.janus.hierarchy import angles, encodings, operators, triple

    def direct(entry):
        """The three pages of a home from its own input: the opening direction and three (request, pole)."""
        p, slots = entry
        rows = []
        for q, u in slots:
            x, y = law.reports(p, q, u)
            rows.append(law.Page(x, q, y, law.compare(x, y)))
            p = network.pole(q, rows[-1].w)
        return tuple(rows)

    watch = {}
    settle = law.run

    def looked(level, start, order=0, half=None):
        result = settle(level, start, order, half)
        pages, books, _, _ = result
        last = books[19][-1]
        watch["screens"] += 1
        watch["homes"] += len(start)
        watch["differ"] += sum(last[h][0] != direct(start[h]) for h in range(len(start)))
        watch["digests"].update(network.digest(pages, books).encode())
        return result

    def watched(function, argument):
        watch.update(screens=0, homes=0, differ=0, digests=hashlib.sha256())
        law.run = looked
        try:
            value = function(argument)
        finally:
            law.run = settle
        return value, dict(settlements=watch["screens"], homes_compared=watch["homes"], direct_differs=watch["differ"],
                           direct_equal=watch["differ"] == 0, digests_sha256=watch["digests"].hexdigest())

    # triple.py: three pages of home 0
    arms = {}
    for arm in ("oblique", "aligned"):
        t = time.process_time()
        data, seen = watched(triple.experiment, arm)
        timed(f"arm {arm}: 1,728 settlements", t)
        arms[arm] = dict(record=against_record(f"hierarchy/{arm}.json", data, SORTED_PRETTY), **seen, value=plain(data))

    # angles.py: the questions a, a, b of every home. Its two files go to a folder outside the law's repository.
    blocks, here = {}, angles.HERE
    holder = None if scratch else tempfile.TemporaryDirectory(prefix="janus-angles-")
    folder = Path(scratch or holder.name).resolve()
    if folder == ROOT or ROOT in folder.parents:
        raise SystemExit("Refusing to let angles.py write into the law's repository")
    folder.mkdir(parents=True, exist_ok=True)
    angles.HERE = folder
    try:
        for block in (0, 1):
            t = time.process_time()
            _, seen = watched(angles.experiment, block)
            timed(f"block {block}: 1,728 settlements", t)
            written = (folder / f"angles{block}.json").read_text()
            blocks[str(block)] = dict(record=against_text(f"hierarchy/angles{block}.json", written, "indent 2, written by angles.experiment"), **seen, rows=json.loads(written))
        printed = io.StringIO()
        with redirect_stdout(printed):
            angles.check()  # on the two files just written
    finally:
        angles.HERE = here
        if holder:
            holder.cleanup()

    # operators.py and encodings.py: algebra over the two-element field, no screen
    t = time.process_time()
    lifts = operators.enumerate_lifts()
    timed("operators", t)
    t = time.process_time()
    recodings = encodings.count()
    timed("encodings", t)

    # The law's own tests on these records. angles.HERE is the law's folder again: they read and write nothing.
    tests = ["test_distinct_bit_completes_xor_on_three_pages", "test_two_equal_parities_different_pairs_on_actual_books",
             "test_measured_angles", "test_verdict_bound_and_mixed_encoding"]
    t = time.process_time()
    told = io.StringIO()
    with redirect_stdout(told):
        for name in tests:
            getattr(test_hierarchy, name)()
    timed("four tests of test_hierarchy.py", t)
    assert told.getvalue() == printed.getvalue()

    # The numbers of the Collider's view, worked out here with exact fractions.
    den, root = triple.DEN, math.sqrt(5)
    rows = blocks["0"]["rows"] + blocks["1"]["rows"]

    class Q5:
        """a + b sqrt(5) with rational a and b."""

        def __init__(self, a, b=0):
            self.a, self.b = Fraction(a), Fraction(b)

        def __add__(self, other):
            return Q5(self.a + other.a, self.b + other.b)

        def __sub__(self, other):
            return Q5(self.a - other.a, self.b - other.b)

        def __mul__(self, other):
            return Q5(self.a * other.a + 5 * self.b * other.b, self.a * other.b + self.b * other.a)

        def __truediv__(self, other):
            norm = other.a * other.a - 5 * other.b * other.b
            return self * Q5(other.a / norm, -other.b / norm)

        def __eq__(self, other):
            return (self.a, self.b) == (other.a, other.b)

        def __bool__(self):
            return bool(self.a or self.b)

        def sign(self):
            a, b = self.a, self.b
            if not a or not b or (a > 0) == (b > 0):
                return (a > 0 or b > 0) - (a < 0 or b < 0)
            return (1 if a > 0 else -1) if a * a > 5 * b * b else (1 if b > 0 else -1)

        def lowest(self):
            d = math.lcm(self.a.denominator, self.b.denominator)
            return [int(self.a * d), int(self.b * d), d]

    def rank(table):
        table, found = [row[:] for row in table], 0
        for col in range(len(table[0])):
            pivot = next((i for i in range(found, len(table)) if table[i][col]), None)
            if pivot is None:
                continue
            table[found], table[pivot] = table[pivot], table[found]
            for i in range(found + 1, len(table)):
                factor = table[i][col] / table[found][col]
                table[i] = [x - factor * y for x, y in zip(table[i], table[found])]
            found += 1
        return found

    def times(x, y):
        return [[sum((x[i][k] * y[k][j] for k in range(len(y))), Q5(0)) for j in range(len(y[0]))] for i in range(len(x))]

    def relation(a, b):
        return "same" if a == b else "opposite" if b == network.opp[a] else "near" if network.side(a, b) == 1 else "far"

    relations = []
    for name in ("same", "near", "far", "opposite"):
        members = [r for r in rows if relation(r["a"], r["b"]) == name]
        first = members[0]
        assert all((r["distinct_tapes"], r["mass"], r["reading"]) == (first["distinct_tapes"], first["mass"], first["reading"]) for r in members)
        equal = Fraction(1728 - 4 * first["distinct_tapes"], 1728)
        relations.append(dict(
            relation=name, pairs=len(members), tapes=first["distinct_tapes"],
            probability=Q5(Fraction(first["mass"][0], den), Fraction(first["mass"][1], den)).lowest(),
            cosine=Q5(Fraction(first["reading"][0], den), Fraction(first["reading"][1], den)).lowest(),
            equal_weight=[equal.numerator, equal.denominator],
            probability_value=(first["mass"][0] + root * first["mass"][1]) / den,
            cosine_value=(first["reading"][0] + root * first["reading"][1]) / den,
            equal_weight_value=(1728 - 4 * first["distinct_tapes"]) / 1728,
        ))
    by_pair = {(r["a"], r["b"]): r for r in rows}
    axes = list(angles.AXES)
    gram = [[by_pair[a, b]["reading"] for b in axes] for a in axes]
    control = [[1728 - 4 * by_pair[a, b]["distinct_tapes"] for b in axes] for a in axes]
    g = [[Q5(Fraction(x, den), Fraction(y, den)) for x, y in row] for row in gram]
    u = [[Q5(Fraction(c, 1728)) for c in row] for row in control]
    six, one, two = range(6), Q5(1), Q5(2)
    unit = [[Q5(int(i == j)) for j in six] for i in six]
    twice = lambda table: [[two * x for x in row] for row in table]
    checks = dict(
        symmetric=all(g[i][j] == g[j][i] for i in six for j in six),
        unit_diagonal=all(g[i][i] == one for i in six),
        square_is_twice=times(g, g) == twice(g),
        trace=sum((g[i][i] for i in six), Q5(0)).lowest(),
        rank=rank(g),
        square_corner=times(g, g)[0][0].lowest(),
        control_same_signs=all(g[i][j].sign() == u[i][j].sign() for i in six for j in six),
        control_square_is_twice=times(u, u) == twice(u),
        control_rank=rank(u),
        control_square_corner=times(u, u)[0][0].lowest(),
        control_is_affine=all(u[i][j] == unit[i][j] + Q5(0, Fraction(1, 3)) * (g[i][j] - unit[i][j]) for i in six for j in six),
    )
    prepared = []
    for arm in ("oblique", "aligned"):
        value = arms[arm]["value"]
        mass = [value["total"].get("a1", 0), value["total"].get("b1", 0)]
        prepared.append(dict(arm=arm, requests=value["requests"], runs=value["runs"], records=value["different_journals"], mixed=value["paired_tapes"],
                             marked=value["tapes_by_distinct"].get("1", 0), probability=Q5(Fraction(mass[0], den), Fraction(mass[1], den)).lowest(),
                             probability_value=(mass[0] + root * mass[1]) / den))

    # The preparation of each block that the player shows: every home with the pole triple (3, 0, 11).
    poles = (3, 0, 11)
    initial = law.opening(20, 321)
    every = list(product(angles.AXES, repeat=2)) + angles.EXTRA
    shown = {}
    for block in (0, 1):
        pairs = every[20 * block:20 * (block + 1)]
        start = tuple((initial[i][0], tuple(zip((a, a, b), poles, strict=True))) for i, (a, b) in enumerate(pairs))
        pages, books, _, clocks = law.run(0, start, order=2)
        last = books[19][-1]
        assert all(log[-1] == last for log in books)
        marks = [d for _, _, d in angles.read([last[h] for h in range(20)])]
        held = []
        for h in range(20):
            came = {}
            for r, book in enumerate(books[h]):
                for origin in book:
                    came.setdefault(origin, 4 + r)
            held.append([[[i, came[i], a, b, d] for i, (a, b, d) in zip(sorted(book), angles.read([book[i] for i in sorted(book)]))] for book in books[h]])
        shown[str(block)] = dict(
            poles=list(poles), setting=144 * poles[0] + 12 * poles[1] + poles[2], pairs=[list(p) for p in pairs],
            digest=network.digest(pages, books), last_versions=sorted({c[-1] for c in clocks}),
            marks="".join(map(str, marks)), marked=sum(marks),
            pages=canon([[list(p) for p in last[h][0]] for h in range(20)]),
            direct_equal=all(last[h][0] == direct(start[h]) for h in range(20)),
            held_sha256=sha(canon(held)), held_by_19=canon(held[19]), held_by_7=canon(held[7]),
        )

    return dict(
        note="20 homes, seed 321, schedule 2. arms: home 0 opens on 0 and is asked 1, 0, 1 (oblique) or 0, 0, 0 (aligned), with each of the 1,728 pole triples; value: what triple.experiment returns. blocks: every home is asked a, a, b of one ordered pair of questions and all homes get one pole triple, each of the 1,728; rows: what angles.experiment wrote. settlements: the screens law.run settled; homes_compared and direct_differs: on each of them, the three pages of every home in the last book of home 19 against the pages worked out from that home's own input; digests_sha256: SHA-256 over the digests (network.digest) of those screens, one after another. study: the numbers of the Collider's view, a number a + b sqrt(5) over d as [a, b, d]; gram: the cosines of the six questions over 64000; control: 1728 - 4 tapes with the mark. shown: per block the screen with the pole triple (3, 0, 11) for every home; marks: the mark of homes 0 to 19; pages: the pages of every home as compact JSON; held_sha256: over the compact JSON of [home][version - 4] rows [author, the version at which its seal came, a, b, mark], authors in order; held_by_19 and held_by_7: those rows for two homes.",
        arms=arms,
        blocks=blocks,
        check=dict(lines=printed.getvalue().splitlines(), note="what angles.check prints on the two files angles.experiment wrote; test_measured_angles prints the same on the law's records"),
        operators=dict(record=against_record("hierarchy/operators.json", lifts, PRETTY), value=plain(lifts)),
        encodings=dict(record=against_record("hierarchy/encodings.json", recodings, PRETTY), value=plain(recodings)),
        study=dict(runs=sum(b["settlements"] for b in blocks.values()), pairs=len(rows), axes=axes, relations=relations, gram=gram, control=control, checks=checks, prepared=prepared),
        tests=dict(file="test_hierarchy.py", passed=tests,
                   not_run=dict(names=["test_membership_rank_and_inclusive_order", "test_independent_record_reading", "test_rank_on_two_individual_pasts"],
                                note="they concern causal_reader.py, verify.py and pasts.py, the files of the part hierarchy")),
        shown=shown,
    )


def part_survey():
    """The later replies of two authors, and the geometry of a family of their distributions (survey/).

    collect.run, collect.delivered, audit.analyze and everything it calls in fisher.py,
    tensor.py, interval.py and ceiling.py are the law's, called unchanged. No file of survey/
    is run as a command, so the --save of collect.py never applies, and none of them writes
    anything when its functions are called. The three tests of test_survey.py are run as they
    stand; they read the records and write nothing. Added here: law.run is watched while
    collect.run settles its 9,216 screens and while the law's test settles 32 more in the two
    other schedules, and on every screen the three pages of every home in the last book of
    home 19 are compared with the pages worked out from that home's own input by the law's
    response (law.reports, law.compare, network.pole); every argument at which the files take
    an inverse hyperbolic tangent or a logarithm, with the value Python returned and the double
    nearest to the true value, worked out with decimal arithmetic; exact values of the
    curvature and of two polynomials, as text; the numbers of the Collider's view; one
    preparation of each setting, which the player shows; and the text of
    records/survey/results.json as the law's code returns it, written for the player's view.
    """
    from collections import defaultdict
    from decimal import Decimal, localcontext
    from fractions import Fraction as F
    from itertools import product
    import math

    from model.candidate_laws.janus import test_survey
    from model.candidate_laws.janus.entropy.check import plus, pole, scaled, times
    from model.candidate_laws.janus.survey import audit, ceiling, fisher, interval, tensor
    from model.candidate_laws.janus.survey import collect as replies

    def direct(entry):
        """The three pages of a home from its own input: the opening direction and three (request, pole)."""
        p, slots = entry
        rows = []
        for q, u in slots:
            x, y = law.reports(p, q, u)
            rows.append(law.Page(x, q, y, law.compare(x, y)))
            p = network.pole(q, rows[-1].w)
        return tuple(rows)

    watch = {}
    settle = law.run

    def looked(level, start, order=0, half=None):
        result = settle(level, start, order, half)
        pages, books, _, _ = result
        last = books[19][-1]
        watch["screens"] += 1
        watch["homes"] += len(start)
        watch["differ"] += sum(last[h][0] != direct(start[h]) for h in range(len(start)))
        watch["digests"].update(network.digest(pages, books).encode())
        return result

    def watched(function, *arguments):
        watch.update(screens=0, homes=0, differ=0, digests=hashlib.sha256())
        law.run = looked
        try:
            value = function(*arguments)
        finally:
            law.run = settle
        return value, dict(settlements=watch["screens"], homes_compared=watch["homes"], direct_differs=watch["differ"],
                           direct_equal=watch["differ"] == 0, digests_sha256=watch["digests"].hexdigest())

    def word_of(pages):
        return "".join("+" if s == 1 else "-" for p in pages for s in (p.x, p.y, p.w))

    def place(arm, f, g, u, v):
        return (((replies.ARMS.index(arm) * 2 + f - 1) * 2 + g - 1) * 12 + u) * 12 + v

    # collect.py: the 2,304 preparations of each pair of second requests
    docs, settings = {}, {}
    for setting in replies.SETTINGS:
        t = time.process_time()
        data, seen = watched(replies.run, setting)
        timed(f"setting {setting}: 2,304 settlements", t)
        docs[setting] = data
        settings[setting] = dict(
            record=against_record(f"survey/{setting}.json", data, COMPACT),
            **seen,
            head={key: item for key, item in data.items() if key not in ("words", "masks")},
            masks=data["masks"],
            different_words=len(set(data["words"])),
            words_sha256=sha("".join(data["words"])),
        )

    # audit.py, with a look at every inverse hyperbolic tangent and logarithm. The law's code is unchanged.
    taken = {}

    def spy(name, function):
        def looked_at(x):
            y = function(x)
            taken[name, float(x)] = y
            return y
        return looked_at

    spied = [(fisher, "atanh", math.atanh), (ceiling, "atanh", math.atanh), (ceiling, "log", math.log), (tensor, "log", math.log), (audit, "log", math.log)]
    assert all(getattr(module, name) is function for module, name, function in spied)
    for module, name, function in spied:
        setattr(module, name, spy(name, function))
    try:
        t = time.process_time()
        results = audit.analyze()
        timed("audit.analyze", t)
    finally:
        for module, name, function in spied:
            setattr(module, name, function)

    def nearest(name, x):
        exact = F(x)
        with localcontext() as context:
            context.prec = 150

            def ln(value):
                return Decimal(value.numerator).ln() - Decimal(value.denominator).ln()

            return float(ln(exact) if name == "log" else (ln(1 + exact) - ln(1 - exact)) / 2)

    rows = {name: sorted([x, y, nearest(name, x)] for (kind, x), y in taken.items() if kind == name) for name in ("atanh", "log")}
    off = [dict(function=name, argument=x, returned=y, nearest=z) for name, table in rows.items() for x, y, z in table if y != z]

    # The law's own tests: the result, the two formulas of the curvature, the two other schedules.
    t = time.process_time()
    tests = ["test_survey_results", "test_tensor_and_symmetric_formula_agree", "test_later_replies_in_other_schedules"]
    test_survey.test_survey_results()
    test_survey.test_tensor_and_symmetric_formula_agree()
    _, other = watched(test_survey.test_later_replies_in_other_schedules)
    timed("the three tests of test_survey.py", t)
    selection = []
    for setting in replies.SETTINGS:
        for (i, arm), order in product(enumerate(replies.ARMS), (0, 1)):
            f, g = 1 + (i % 2), 1 + (i // 2)
            u, v = (11, 4) if order else (0, 1)
            selection.append(dict(setting=setting, arm=arm, order=order, poles=[f, g, u, v], place=place(arm, f, g, u, v),
                                  word=docs[setting]["words"][place(arm, f, g, u, v)]))
    assert other["settlements"] == len(selection)

    # Exact values, as text: the curvature at the points of the law's test and of its certificates, and two polynomials.
    def curved(h, z):
        r, dr, ddr, metric = fisher.curvature(h, z)
        return dict(h=str(h), z=str(z), scalar=str(r), first=str(dr), second=str(ddr), metric=[str(x) for x in metric])

    points = list(product((F(1, 6), F(1, 2), F(1, 100), F(1)), (F(1, 2), F(1, 3))))
    points += [(ceiling.H, z) for z in (F(0), F(9, 10), ceiling.LO, F(999, 1000), ceiling.HI)]
    numerator, denominator = interval.rational(ceiling.H)
    exact = dict(
        curvature=[curved(h, z) for h, z in points],
        rational=dict(numerator=canon([str(c) for c in numerator]), denominator=canon([str(c) for c in denominator])),
        denominator=canon([str(c) for c in ceiling.denominator()]),
    )

    # The numbers of the Collider's view, worked out here from the law's records with the law's pair arithmetic.
    def lowest(pair, den):
        g = math.gcd(math.gcd(*pair), den)
        return [pair[0] // g, pair[1] // g, den // g]

    def sign(c):
        return 1 if c == "+" else -1

    study = []
    for setting in replies.SETTINGS:
        words = json.loads(record(f"survey/{setting}.json"))["words"]
        q, r = map(int, setting)
        groups = {s: defaultdict(lambda: (0, 0)) for s in replies.ARMS}
        for (s, f, g, u, v), w in zip(product(replies.ARMS, (1, 2), (1, 2), range(12), range(12)), words, strict=True):
            groups[s][w] = plus(groups[s][w], times(pole(q, u), pole(r, v)))

        def mean(arms, reading):
            return lowest(plus(*(scaled(reading(w), x) for s in arms for w, x in groups[s].items())), len(arms) * audit.DEN)

        def classes(reading):
            return dict(match=mean(("11", "22"), reading), mismatch=mean(("12", "21"), reading))

        study.append(dict(
            setting=setting, requests=[q, r], trials=len(words), words_per_arm=len(groups["11"]),
            reliability=[mean(replies.ARMS, lambda w: sign(w[2]) * sign(w[8])), mean(replies.ARMS, lambda w: sign(w[5]) * sign(w[11]))],
            product=lowest(results["channels"][setting]["signed_product_over_6400"], audit.DEN),
            uv=classes(lambda w: sign(w[8]) * sign(w[11])), u=classes(lambda w: sign(w[8])), v=classes(lambda w: sign(w[11])),
        ))

    # The leading model on the symmetric line at the gain of the law's example, as ceiling.example works it out.
    z0 = F(999, 1000)
    gain = -math.atanh(float(z0)) / float(fisher.curvature(ceiling.H, z0)[1])

    def score(z):
        r = fisher.curvature(ceiling.H, z)[0]
        per_match, per_miss = F(1 + z, 4), F(1 - z, 4)
        h = -2 * per_match * math.log(per_match) - 2 * per_miss * math.log(per_miss)
        return [str(z), h, float(r), h - gain * float(r)]

    t = time.process_time()
    line = dict(gain=gain, uniform=score(F(0)), maximum=score(z0), coarse=canon([score(F(k, 100)) for k in range(99)]),
                points=canon([score(F(9900 + k, 10000)) for k in range(100)]))
    timed("the score at 201 points of the symmetric line", t)
    told = results["local_ceiling"]["example"]
    assert (gain, line["maximum"][3], line["uniform"][3]) == (told["gain"], told["score"], told["uniform_score"])
    limits = dict(z=[str(ceiling.LO), str(ceiling.HI)], agreement=[str((1 + z) / 2) for z in (ceiling.LO, ceiling.HI)],
                  example=dict(z=str(z0), agreement=str((1 + z0) / 2), later_agreement=str((1 + z0 / 5) / 2)))

    # The preparation of each setting that the player shows: the openings 1 and 2 as seed 321 draws
    # them, the first poles 1 and 1, the second poles as the seed draws them.
    seeded = law.opening(20, 321)
    contacts = [[int(j) for j in row] for row in network.levels()[0][0].across]
    shown = {}
    for setting in replies.SETTINGS:
        q, r = map(int, setting)
        arm, f, g, u, v = "12", 1, 1, seeded[0][1][1][1], seeded[1][1][1][1]
        assert (seeded[0][0], seeded[1][0]) == (1, 2)
        start = list(seeded)
        start[0] = (int(arm[0]), ((1, f), (q, u), start[0][1][2]))
        start[1] = (int(arm[1]), ((1, g), (r, v), start[1][1][2]))
        pages, books, _, clocks = law.run(0, tuple(start), order=2)
        final = books[19][-1]
        four = replies.delivered(final)
        assert docs[setting]["words"][place(arm, f, g, u, v)] == word_of(four)
        held = []
        for h in range(20):
            row = []
            for version in clocks[h]:
                if version < 4:
                    items = [final[h][0][k] if author == h and k < version else None for author, k in ((0, 0), (1, 0), (0, 1), (1, 1))]
                else:
                    items = replies.delivered(books[h][version - 4])
                assert all(a is None or a == b for a, b in zip(items, four, strict=True))
                row.append("".join(s for s, p in zip("ABUV", items, strict=True) if p) or "-")
            held.append(" ".join(row))
        shown[setting] = dict(
            preparation=[arm, f, g, u, v], place=place(arm, f, g, u, v), word=word_of(four), digest=network.digest(pages, books),
            pages=[list(p) for p in four], to=[contacts[0][0], contacts[1][0], contacts[0][1], contacts[1][1]],
            last_versions=sorted({c[-1] for c in clocks}), held=held,
            direct_equal=all(final[h][0] == direct(start[h]) for h in range(20)),
        )

    # For the player's view: the text of the result as the law's code returns it.
    text = json.dumps(results, **SORTED_PRETTY) + "\n"
    folder = site_data.resolve()
    if folder == ROOT or ROOT in folder.parents:
        raise SystemExit("Refusing to write into the law's repository")
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "survey.json").write_text(text)

    return dict(
        note="20 homes, seed 321, schedule 2. A and B are the first replies of homes 0 and 1, to the request 1; U and V are their second replies, to the two requests of a setting. A preparation is [arm, f, g, u, v]: the opening directions of homes 0 and 1, the poles of A and B (1 or 2) and the poles of U and V; place is its index in the order of the record. A word is the twelve signs xyw of A, B, U, V. settlements: the screens law.run settled; homes_compared and direct_differs: on each of them, the three pages of every home in the last book of home 19 against the pages worked out from that home's own input; digests_sha256: SHA-256 over the digests (network.digest) of those screens, one after another. masks: the pages a reader holds at one of its versions, under home.version. functions: every argument at which the files of survey/ take an inverse hyperbolic tangent or a logarithm while audit.analyze runs, as compact JSON: [argument, the value this Python returned, the double nearest to the true value]; off: the arguments at which the two differ. exact: fisher.curvature at the points of the law's test and of its certificates, the coefficients of the two polynomials of interval.rational(1/6) and of ceiling.denominator(), constant term first, all as str(Fraction). study: the numbers of the Collider's view; a number (a + b sqrt(5))/d is [a, b, d]; the means are over the preparations of the named opening pairs with the law's weights for the poles of U and V; line: [z, H, R, H - gain R] on the symmetric line, with the gain and the formulas of ceiling.example; coarse at z = 0, 0.01, ..., 0.98 and points at z = 0.9900, 0.9901, ..., 0.9999. shown: per setting the screen of one preparation; held: per home, which of A, B, U, V its records hold at its versions 1 to 9 (up to version 3 its own replies, from version 4 on what collect.delivered finds in its book).",
        settings=settings,
        results=dict(record=against_record("survey/results.json", results, SORTED_PRETTY), value=plain(results)),
        site=dict(file="docs/data/janus/survey.json", sha256=sha(text), note="the text of records/survey/results.json as the law's code returns it; the player's view reads this file"),
        functions=dict(arguments=sum(map(len, rows.values())), atanh=canon(rows["atanh"]), log=canon(rows["log"]), off=off),
        exact=exact,
        tests=dict(file="test_survey.py", passed=tests,
                   other_schedules=dict(**other, orders=[0, 1], note="the word of each selected preparation, as the law's test finds it in schedules 0 and 1, in the order of its settlements", selection=selection)),
        study=dict(runs=sum(len(doc["words"]) for doc in docs.values()), settings=study, line=line, limits=limits),
        contacts=contacts,
        shown=shown,
    )


def part_returns():
    """Three pages of one author between two fixed requests, and what two returns predict (modular/collect.py, reader.py).

    collect.read, collect.run, reader.load, reader.analyze and everything it calls are the
    law's, called unchanged. Neither file is run as a command, so the --save of collect.py
    never applies, and neither writes anything when its functions are called. The three tests
    of test_modular.py on these records are run as they stand; they read the records and write
    nothing. Added here: law.run is watched while collect.run settles its 8,640 screens and
    while the law's test settles 30 more in the two other schedules. On every screen the three
    pages of every home in the last book of home 19 are compared with the pages worked out
    from that home's own input by the law's response (law.reports, law.compare, network.pole);
    and what the book of every home holds of the replies of home 0 at each of its versions 4
    to 9, where collect.read requires every copy to agree, is compared with the pages worked
    out from the input of home 0, as is every single copy in those books: the pages under the
    seal of home 0 and the receipt in the seal of each of its contacts. Every argument at
    which reader.py takes a logarithm, with the value Python returned and the double nearest
    to the true value, worked out with decimal arithmetic; the numbers of the Collider's view;
    and one preparation of each menu, which the player shows.
    """
    from decimal import Decimal, localcontext
    from fractions import Fraction as F
    from itertools import product
    import math

    from model.candidate_laws.janus import test_modular
    from model.candidate_laws.janus.entropy.check import plus, times
    from model.candidate_laws.janus.modular import collect as menus
    from model.candidate_laws.janus.modular import reader

    contacts = [[int(j) for j in row] for row in network.levels()[0][0].across]

    def direct(entry):
        """The three pages of a home from its own input: the opening direction and three (request, pole)."""
        p, slots = entry
        rows = []
        for q, u in slots:
            x, y = law.reports(p, q, u)
            rows.append(law.Page(x, q, y, law.compare(x, y)))
            p = network.pole(q, rows[-1].w)
        return tuple(rows)

    watch = {}
    settle = law.run

    def looked(level, start, order=0, half=None):
        result = settle(level, start, order, half)
        pages, books, _, _ = result
        last = books[19][-1]
        mine = direct(start[0])
        watch["screens"] += 1
        watch["homes"] += len(start)
        watch["differ"] += sum(last[h][0] != direct(start[h]) for h in range(len(start)))
        for log in books:
            for seals in log:
                prefix = tuple(menus.read(seals, contacts))
                watch["books"] += 1
                watch["books_differ"] += prefix != mine[: len(prefix)]
                # every copy of the replies of home 0 in this book, one by one: its own seal and the receipts of its contacts
                copies = [seals[0][0]] if 0 in seals else []
                for origin, (_, heard) in seals.items():
                    copies += [row for peer, row in zip(contacts[origin], heard, strict=True) if peer == 0]
                watch["copies"] += len(copies)
                watch["copies_differ"] += sum(tuple(row) != mine[: len(row)] for row in copies)
        watch["digests"].update(network.digest(pages, books).encode())
        return result

    def watched(function, *arguments):
        watch.update(screens=0, homes=0, differ=0, books=0, books_differ=0, copies=0, copies_differ=0, digests=hashlib.sha256())
        law.run = looked
        try:
            value = function(*arguments)
        finally:
            law.run = settle
        return value, dict(settlements=watch["screens"], homes_compared=watch["homes"], direct_differs=watch["differ"],
                           direct_equal=watch["differ"] == 0, books_compared=watch["books"], books_differ=watch["books_differ"],
                           copies_compared=watch["copies"], copies_differ=watch["copies_differ"],
                           digests_sha256=watch["digests"].hexdigest())

    def word_of(pages):
        return "".join("+" if s == 1 else "-" for p in pages for s in (p.x, p.y, p.w))

    # collect.py: the 1,728 preparations of each menu
    docs, receipts = {}, {}
    for name in reader.MENUS:
        first, last = map(int, name)
        t = time.process_time()
        data, seen = watched(menus.run, last, first)
        timed(f"menu {name}: 1,728 settlements", t)
        docs[name] = data
        receipts[name] = dict(
            record=against_record(f"modular/menu{name}.json", data, COMPACT),
            **seen,
            head={key: item for key, item in data.items() if key not in ("words", "prefix_lengths")},
            prefix_lengths=data["prefix_lengths"],
            different_words=len(set(data["words"])),
            words_sha256=sha("".join(data["words"])),
        )

    # reader.py, with a look at every logarithm it takes. The law's code is unchanged.
    taken = {}

    def looked_at(x):
        y = math.log(x)
        taken[float(x)] = y
        return y

    assert reader.log is math.log
    reader.log = looked_at
    try:
        t = time.process_time()
        results = reader.analyze()
        timed("reader.analyze", t)
    finally:
        reader.log = math.log
    for x in (reader.A, reader.B):  # the two logarithms of reader.H, taken when the file was imported
        taken[x] = math.log(x)
    assert reader.H == -reader.A * taken[reader.A] - reader.B * taken[reader.B]

    def nearest(x):
        exact = F(x)
        with localcontext() as context:
            context.prec = 150
            return float(Decimal(exact.numerator).ln() - Decimal(exact.denominator).ln())

    rows = sorted([x, y, nearest(x)] for x, y in taken.items())
    off = [dict(function="log", argument=x, returned=y, nearest=z) for x, y, z in rows if y != z]

    # The law's own tests: the result, the entropy of finite transfers, the two other schedules.
    t = time.process_time()
    tests = ["test_turn_surveys", "test_direct_entropy_and_blind_prediction", "test_receipts_other_schedules"]
    test_modular.test_turn_surveys()
    test_modular.test_direct_entropy_and_blind_prediction()
    _, other = watched(test_modular.test_receipts_other_schedules)
    timed("the three tests of test_modular.py", t)
    selection = [dict(menu=name, order=order, inputs=[q, u, v], place=q * 144 + u * 12 + v, word=docs[name]["words"][q * 144 + u * 12 + v])
                 for name, order, (q, u, v) in product(reader.MENUS, (0, 1), [(0, 2, 4), (7, 5, 11), (1, 8, 0)])]
    assert other["settlements"] == len(selection)

    # The numbers of the Collider's view, worked out here from the law's records with the law's functions and with fractions.
    def over(pair):
        p, q = F(pair[0]), F(pair[1])
        d = math.lcm(p.denominator, q.denominator)
        return [int(p * d), int(q * d), d]

    def exact_contrast(table, e):
        yes = [x for q, x in enumerate(table) if reader.oblique(e, q)]
        no = [x for q, x in enumerate(table) if not reader.oblique(e, q)]
        return tuple(sum(F(x[i]) for x in yes) / len(yes) - sum(F(x[i]) for x in no) / len(no) for i in (0, 1))

    loaded = {name: reader.load(name) for name in reader.MENUS}
    differ = {name: [reader.mismatch(table) for table in loaded[name][0]] for name in reader.MENUS}
    study = []
    for name in reader.MENUS:
        e, f = map(int, name)
        d, ms = results["menus"][name], differ[name]
        words = json.loads(record(f"modular/menu{name}.json"))["words"]
        counts = [sum(w[8] == "-" for w in words[144 * q: 144 * (q + 1)]) for q in reader.PORTS]
        once, again = differ[f"{e}{e}"], differ[f"{f}{f}"]
        me, mf = [reader.real(x) for x in once], [reader.real(x) for x in again]
        small = [2.5 * x for x in me]
        both = [2.5 * (x + y) for x, y in zip(me, mf, strict=True)]

        def predicted(gain, edge):
            dn = reader.contrast(gain, e)
            return [dn * factor for factor in (reader.H, reader.H - edge, edge)]

        row = dict(
            menu=name, first=e, last=f, runs=d["runs"], transfers=d["directions"],
            differ=[over(m) for m in ms],
            equal_weight=counts,
            contrast=over(exact_contrast(ms, e)),
            equal_weight_contrast=over(exact_contrast([(F(c, 144), 0) for c in counts], e)),
            moved=dict(short=over(exact_contrast(once, e)), full=over(exact_contrast([plus(x, y) for x, y in zip(once, again, strict=True)], e))),
            short=dict(words=d["short"], measured=d["short_response"], predicted=predicted(small, math.log(5))),
            full=dict(words=d["full"], measured=d["full_response"], predicted=predicted(both, math.log(5) / 2 if e == f else math.log(4))),
        )
        if e != f:
            # The rates of reader.blind_test, written out again: -1 at the first request and (1 + sqrt 5)/2, (1 - sqrt 5)/2 at the two others.
            blind = d["blind_transfer"]
            rates = [(-1, 0), (F(1, 2), F(1, 2)), (F(1, 2), -F(1, 2))]
            shift = [(0, 0)] * 12
            for q, rate in zip(blind["ports"], rates, strict=True):
                shift[q] = rate
            scores = reader.profile(e, loaded[name][0], 3)["scores"]
            assert plus(*shift) == (0, 0) and plus(*(times(x, m) for x, m in zip(shift, ms, strict=True))) == (0, 0)
            assert [sum(reader.real(x) * value for x, value in zip(shift, line, strict=True)) for line in scores] == blind["derivatives"]
            # The two returns at those rates, and under the move from the second request e to the second request f.
            two = [plus(x, y) for x, y in zip(once, again, strict=True)]
            turned = plus(*(times(x, m) for x, m in zip(shift, two, strict=True)))
            less = lambda x, y: (F(x[0]) - F(y[0]), F(x[1]) - F(y[1]))
            slid = dict(short=less(once[f], once[e]), full=less(two[f], two[e]))
            reader.close(2.5 * reader.real(turned) * reader.H, blind["derivatives"][0])
            reader.close(2.5 * reader.real(slid["short"]) * reader.H, d["relocation"]["short"][0])
            reader.close(2.5 * reader.real(slid["full"]) * reader.H, d["relocation"]["full"][0])
            row["blind"] = dict(ports=blind["ports"], rates=[over(rate) for rate in rates], differ=[over(ms[q]) for q in blind["ports"]],
                                returns=[over(two[q]) for q in blind["ports"]], moved=over(turned),
                                final_mismatch=blind["final_mismatch"], derivatives=blind["derivatives"])
            row["relocation"] = dict(short=d["relocation"]["short"], full=d["relocation"]["full"], moved={key: over(value) for key, value in slid.items()})
        study.append(row)
    mixed = results["menus"]["10"]["relocation"]

    # The preparation of each menu that the player shows: the second request, its pole and the
    # pole of the third reply as seed 321 draws them for home 0.
    seeded = law.opening(20, 321)
    q, u, v = seeded[0][1][1][0], seeded[0][1][1][1], seeded[0][1][2][1]
    index = q * 144 + u * 12 + v
    shown = {}
    for name in reader.MENUS:
        e, f = map(int, name)
        start = list(seeded)
        start[0] = (e, ((e, e), (q, u), (f, v)))
        pages, books, _, clocks = law.run(0, tuple(start), order=2)
        final = books[19][-1]
        three = tuple(menus.read(final, contacts))
        assert docs[name]["words"][index] == word_of(three)
        held = []
        for h in range(20):
            row = []
            for version in clocks[h]:
                if version < 4:
                    prefix = tuple(final[0][0][:version]) if h == 0 else ()
                else:
                    prefix = tuple(menus.read(books[h][version - 4], contacts))
                assert prefix == three[: len(prefix)]
                row.append(len(prefix))
            held.append(row)
        assert [row[3:] for row in held] == docs[name]["prefix_lengths"]
        shown[name] = dict(
            preparation=[q, u, v], place=index, word=word_of(three), digest=network.digest(pages, books),
            pages=[list(p) for p in three], to=contacts[0], last_versions=sorted({c[-1] for c in clocks}), held=held,
            direct_equal=all(final[h][0] == direct(start[h]) for h in range(20)),
        )

    return dict(
        note="20 homes, seed 321, schedule 2. A menu names the first and the last request of home 0: it opens on the first request and is asked it with that pole, then a second request q with the pole u, then the last request with the pole v. A preparation is [q, u, v]; place is its index in the order of the record, 144 q + 12 u + v. A word is the nine signs xyw of the three pages of home 0. settlements: the screens law.run settled; homes_compared and direct_differs: on each of them, the three pages of every home in the last book of home 19 against the pages worked out from that home's own input; books_compared and books_differ: on each of them, what the book of each home holds of the replies of home 0 at each of its versions 4 to 9 (collect.read, which requires every copy to agree) against the start of the pages worked out from the input of home 0; copies_compared and copies_differ: in each of those books, every copy of the replies of home 0, one by one (the pages under its own seal and the receipt in the seal of each of its contacts), against that start; digests_sha256: SHA-256 over the digests (network.digest) of those screens, one after another. prefix_lengths: per home, how many pages of home 0 its book holds at its versions 4 to 9. logarithms: every argument at which reader.py takes a logarithm, as compact JSON: [argument, the value this Python returned, the double nearest to the logarithm]; off: the arguments at which the two differ. study: the numbers of the Collider's view; a number (a + b sqrt(5))/d is [a, b, d]; differ: per second request, the probability that the last decision differs from the first (reader.mismatch); equal_weight: per second request, how many of its 144 pairs of poles give a negative last decision; contrast, equal_weight_contrast and moved: the mean over the ten second requests oblique to the first request less the mean over the two on its axis, with fractions; blind.returns: the sum of the two return probabilities at the three second requests of the blind test, and blind.moved its change at the rates of that test; relocation.moved: the change of the first return probability, and of the sum of the two, when probability moves from the second request equal to the first request to the one equal to the last; predicted: reader.contrast of the gain of reader.analyze times h, h - edge and edge. shown: per menu the screen of one preparation; held: per home, how many pages of home 0 its records hold at its versions 1 to 9 (up to version 3 the replies home 0 has written itself, from version 4 on what collect.read finds in a book).",
        menus=receipts,
        results=dict(record=against_record("modular/results.json", results, SORTED_PRETTY), value=plain(results)),
        logarithms=dict(arguments=len(rows), log=canon(rows), off=off),
        tests=dict(file="test_modular.py", passed=tests,
                   other_schedules=dict(**other, orders=[0, 1], note="the word of each selected preparation, as the law's test finds it in schedules 0 and 1, in the order of its settlements", selection=selection)),
        study=dict(runs=sum(len(doc["words"]) for doc in docs.values()), h=reader.H, a=reader.A, b=reader.B, lengths=docs["00"]["prefix_lengths"], menus=study,
                   bounds=dict(full_record=mixed["full_record_double_radius_error_min"], angular=mixed["reverse_angular_double_radius_error_min"])),
        contacts=contacts,
        shown=shown,
    )


def sources():
    """Every module of the repository that the readers import, whichever parts ran."""
    from model.candidate_laws.janus import test_entropy, test_hierarchy, test_modular, test_survey  # noqa: F401
    from model.candidate_laws.janus.entropy import check, gravity, run_stock, views  # noqa: F401
    from model.candidate_laws.janus.hierarchy import angles, causal_reader, encodings, operators, pasts, triple, verify  # noqa: F401
    from model.candidate_laws.janus.modular import ordinary, reader  # noqa: F401
    from model.candidate_laws.janus.modular import collect as menus  # noqa: F401
    from model.candidate_laws.janus.survey import audit, ceiling, fisher, interval, tensor  # noqa: F401
    from model.candidate_laws.janus.survey import collect as replies  # noqa: F401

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
    parser.add_argument("--scratch", type=Path, help="part angles: the folder where angles.experiment writes angles0.json and angles1.json (default: a temporary folder, removed afterwards)")
    parser.add_argument("--site", type=Path, help="part survey: the folder where the part writes survey.json for the player (default: docs/data/janus of the Collider)")
    args = parser.parse_args()
    target = args.out.resolve()
    if target == ROOT or ROOT in target.parents:
        raise SystemExit("Refusing to write into the law's repository")
    global scratch, site_data
    scratch = args.scratch
    site_data = args.site or site_data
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
