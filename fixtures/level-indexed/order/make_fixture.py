"""Reference records for the order view, made with the law's own code.

Run on a scratch copy of the law's sources, never inside the law's folder:

    python3 -B make_fixture.py LAW_COPY [STORED_RUN]

LAW_COPY holds engine.py, opening.py, screen.py, ports.py, three_phase.py,
service.c, rotor.c, verify.py, data/L202-321-equal-stock-original.npz,
evidence/verification.json, experiments/diamonds/{intervals.py,measurements.json}
and experiments/order/ack_readout/{read.py,capture.py,readings.json,
ordinary.json.gz,reversed.json.gz,writer.json.gz}, in the layout of the law.
STORED_RUN is the folder R50 of the stored bounded run with Ada.jsonl.gz and
Bea.jsonl.gz. Without it the two journal copies in this folder are kept.

Everything in reference.json comes from the law's code (engine.Settlement,
engine.dial, three_phase.bright, intervals.Books, read.View, capture.capture,
verify.agreements) or from an explicit search over the law's journal entries
(the order statistics). Nothing is taken from the browser code.
"""

import ast
import gzip
import hashlib
import json
import shutil
import sys
from collections import deque
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
LAW = Path(sys.argv[1]).resolve()
STORED = Path(sys.argv[2]) if len(sys.argv) > 2 else None
for folder in ("experiments/order/ack_readout", "experiments/diamonds", "."):
    sys.path.insert(0, str(LAW / folder))

from engine import Settlement, dial, VERSION  # noqa: E402
from opening import prepare  # noqa: E402
from three_phase import bright  # noqa: E402
from intervals import Books  # noqa: E402
import read as ack_read  # noqa: E402
import capture as ack_capture  # noqa: E402

SOURCES = [
    "engine.py", "opening.py", "screen.py", "ports.py", "three_phase.py", "service.c", "rotor.c",
    "verify.py", "data/L202-321-equal-stock-original.npz", "evidence/verification.json",
    "experiments/diamonds/intervals.py",
    "experiments/diamonds/measurements.json", "experiments/order/ack_readout/read.py",
    "experiments/order/ack_readout/capture.py", "experiments/order/ack_readout/readings.json",
    "experiments/order/ack_readout/ordinary.json.gz", "experiments/order/ack_readout/reversed.json.gz",
    "experiments/order/ack_readout/writer.json.gz",
]
COPIES = {
    "experiments/order/ack_readout/readings.json": "readings.json",
    "experiments/order/ack_readout/ordinary.json.gz": "ordinary.json.gz",
    "experiments/order/ack_readout/reversed.json.gz": "reversed.json.gz",
    "experiments/order/ack_readout/writer.json.gz": "writer.json.gz",
    "experiments/diamonds/measurements.json": "measurements.json",
    "evidence/verification.json": "verification.json",
}
SCREENS = {
    # key in inputs.json: level, placement, tracked pair (index among the ten pairs), entries drawn per book
    "neighbours": dict(level=0, placement=12, pair=6, nominal=None),
    "deadline": dict(level=4, placement=1, pair=0, nominal=200),
    "receipt": dict(level=202, placement=1, pair=3, nominal=200),
}
PAIRS = [(i, j) for i in range(5) for j in range(i + 1, 5)]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def compact(value):
    return json.dumps(value, separators=(",", ":"))


def canonical(entries):
    """The text of a stored journal: one entry per line, keys sorted."""
    return "".join(json.dumps(e, sort_keys=True, separators=(",", ":")) + "\n" for e in entries).encode()


def law_agreements():
    """verify.agreements, taken unchanged from the law's verify.py."""
    tree = ast.parse((LAW / "verify.py").read_text())
    node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "agreements")
    scope = {"np": np, "json": json}
    exec(compile(ast.Module([node], []), "verify.py", "exec"), scope)
    return scope["agreements"]


def settle(level, placement, reverse=False):
    a = prepare(level, placement, reverse_priority=reverse)
    b = Settlement(a).advance()
    assert b.settled
    return a, b


def pages(b, h):
    out = []
    for k in range(10):
        stamp, writer = divmod(int(b.page[h, k]), 1 << 32)
        out.append([writer - 1, stamp] if writer else None)
    return out


def default_lanes(a):
    """Ada, Bea and their neighbours: Ada's others, Ada, Bea, Bea's others."""
    others = lambda h, skip: [int(v) for v in a.near[h] if v != a.sink and v != skip]
    lanes = [*others(0, a.bea), 0, int(a.bea), *others(a.bea, 0)]
    assert len(set(lanes)) == len(lanes)
    return lanes


class Pool:
    """The books of a few registers as the law's journal entries, and their contacts."""

    def __init__(self, b, registers):
        self.b, self.a = b, b.a
        self.registers = list(registers)
        self.book = {h: list(b.journal(h)) for h in self.registers}
        self.owner = {compact(self.a.address(h)): h for h in self.registers}
        self.debit, self.credit = {}, {}
        for h, entries in self.book.items():
            for e in entries[1:]:
                side = self.debit if e["kind"] == "debit" else self.credit
                key = compact(e["contact"])
                assert key not in side
                side[key] = (h, e["version"])

    def length(self, h):
        return len(self.book[h]) - 1

    def before(self, h, v):
        """Direct predecessors of entry (h, v) inside the pool."""
        out = [(h, v - 1)] if v > 1 else []
        e = self.book[h][v]
        if e["kind"] == "credit":
            sender = self.debit.get(compact(e["contact"]))
            if sender:
                out.append(sender)
        return out

    def down(self, tops):
        """Everything in the pool that precedes or equals the given entries."""
        seen, todo = set(tops), deque(tops)
        while todo:
            for p in self.before(*todo.popleft()):
                if p not in seen:
                    seen.add(p)
                    todo.append(p)
        return seen

    def frontier(self, tops):
        last = {}
        for h, v in self.down(tops):
            last[h] = max(last.get(h, 0), v)
        return last

    def cut(self, nominal):
        """The first `nominal` entries of each book and all that precedes them in the pool."""
        tops = [(h, min(self.length(h), nominal or self.length(h))) for h in self.registers]
        last = self.frontier([t for t in tops if t[1]])
        return [last.get(h, 0) for h in self.registers]


def closure(nodes, before):
    """Ancestor sets as integers, by an explicit pass in an order that respects `before`."""
    number = {node: i for i, node in enumerate(nodes)}
    pending = {node: [p for p in before(node)] for node in nodes}
    for node, preds in pending.items():
        assert all(p in number for p in preds), "The set is not closed under predecessors"
    after = {node: [] for node in nodes}
    waits = {}
    for node, preds in pending.items():
        waits[node] = len(preds)
        for p in preds:
            after[p].append(node)
    ready = deque(node for node in nodes if not waits[node])
    ancestors, depth, done = {}, {}, 0
    while ready:
        node = ready.popleft()
        bits, deep = 0, 0
        for p in pending[node]:
            bits |= ancestors[p] | (1 << number[p])
            deep = max(deep, depth[p])
        ancestors[node], depth[node] = bits, deep + 1
        done += 1
        for nxt in after[node]:
            waits[nxt] -= 1
            if not waits[nxt]:
                ready.append(nxt)
    return dict(acyclic=done == len(nodes), ancestors=ancestors, depth=depth, number=number)


def window(pool, limits):
    """Counts and order statistics of the drawn part of a pool."""
    lanes = pool.registers
    limit = dict(zip(lanes, limits))
    nodes = [(h, v) for h in lanes for v in range(1, limit[h] + 1)]
    debits = credits = to_collector = to_outside = from_outside = beyond = matched = 0
    for h, v in nodes:
        e = pool.book[h][v]
        key = compact(e["contact"])
        if e["kind"] == "debit":
            debits += 1
            if e["peer"] is None:
                to_collector += 1
            elif compact(e["peer"]) not in pool.owner:
                to_outside += 1
            elif pool.credit[key][1] > limit[pool.credit[key][0]]:
                beyond += 1
            else:
                matched += 1
        else:
            credits += 1
            if compact(e["peer"]) not in pool.owner:
                from_outside += 1
            elif pool.debit[key][1] > limit[pool.debit[key][0]]:
                beyond += 1
    c = closure(nodes, lambda node: pool.before(*node))
    assert c["acyclic"]
    related = sum(bits.bit_count() for bits in c["ancestors"].values())
    events = len(nodes)
    return dict(registers=lanes, limits=limits, entries=events, debits=debits, credits=credits, matched=matched,
                toCollector=to_collector, toOutside=to_outside, fromOutside=from_outside, beyond=beyond,
                pairs=events * (events - 1) // 2, related=related, unrelated=events * (events - 1) // 2 - related,
                longest=max(c["depth"].values()) if nodes else 0), c


def one_book(b, books, h, size):
    """What the book of h names, and the order on those entries from one, a few and all books."""
    a = b.a
    sides = [int(v) for v in a.near[h]]
    others = sorted({v for v in sides if v != a.sink})
    pool = Pool(b, [h, *others])
    own = [(h, v) for v in range(1, size + 1)]
    named, links = [], [dict(register=None if v == a.sink else v, sent=0, received=0) for v in sides]
    chains = {}
    for _, v in own:
        e = pool.book[h][v]
        key = compact(e["contact"])
        door = [0, 1, 7].index(e["gateway"])
        if e["kind"] == "debit":
            links[door]["sent"] += 1
            if e["peer"] is None:
                continue
            other = pool.credit[key]
            chains.setdefault(("receipts", door), []).append(other)
            named.append(dict(own=v, kind="receipt", register=other[0], version=other[1]))
        else:
            links[door]["received"] += 1
            other = pool.debit[key]
            chains.setdefault(("payments", door), []).append(other)
            named.append(dict(own=v, kind="payment", register=other[0], version=other[1]))
    remote = [(n["register"], n["version"]) for n in named]
    members = own + remote
    assert len(set(members)) == len(members)
    total = len(members)
    # Alone: own succession, each contact, and the count on each directed contact.
    alone_before = {m: [] for m in members}
    for i in range(1, len(own)):
        alone_before[own[i]].append(own[i - 1])
    for n in named:
        if n["kind"] == "receipt":
            alone_before[(n["register"], n["version"])].append((h, n["own"]))
        else:
            alone_before[(h, n["own"])].append((n["register"], n["version"]))
    for chain in chains.values():
        for x, y in zip(chain, chain[1:]):
            alone_before[y].append(x)
    alone = closure(members, lambda m: alone_before[m])
    assert alone["acyclic"]
    count = lambda c: sum(bits.bit_count() for bits in c["ancestors"].values())
    # With the neighbours' books: the pooled order of the four books, on the same entries.
    closed = sorted(pool.down(members))
    c = closure(closed, lambda node: pool.before(*node))
    mask = sum(1 << c["number"][m] for m in members)
    with_neighbours = sum((c["ancestors"][m] & mask).bit_count() for m in members)
    # With all books: the law's own reader of the causal past.
    in_remote = {}
    for r, v in remote:
        in_remote.setdefault(r, []).append(v)
    for r in in_remote:
        in_remote[r].sort()
    complete = 0
    for r, v in members:
        last = books.past(r, v)
        complete += min(size, last.get(h, 0))
        for other, versions in in_remote.items():
            complete += int(np.searchsorted(versions, last.get(other, 0), side="right"))
        complete -= 1
    entries = [pool.book[h][v] for _, v in own]
    return dict(register=h, entries=size, credits=sum(e["kind"] == "credit" for e in entries),
                debits=sum(e["kind"] == "debit" for e in entries),
                toCollector=sum(e["kind"] == "debit" and e["peer"] is None for e in entries),
                links=links, named=len(named), total=total, pairs=total * (total - 1) // 2,
                alone=count(alone), neighbours=with_neighbours, complete=complete,
                unrelated=total * (total - 1) // 2 - complete,
                namedSHA256=sha(compact([[n["own"], n["kind"], n["register"], n["version"]] for n in named]).encode()))


def clock_pairs(pool, s, r):
    rows = []
    for e in pool.book[s][1:]:
        if e["kind"] == "debit" and e["peer"] == pool.a.address(r):
            other = pool.book[r][pool.credit[compact(e["contact"])][1]]
            assert other["packetLabels"] == e["packetLabels"]
            rows.append([e["contact"][2], e["version"], e["clock"]["credit"], other["version"], other["clock"]["credit"]])
    return rows


def summary(rows):
    return dict(count=len(rows), sha256=sha(compact(rows).encode()), head=rows[:12], last=rows[-1] if rows else None)


def ack_reading(spec, mask, cut, reverse=False):
    """The law's capture and the law's reader, on another opening, pair and cut."""
    ack_capture.CUTOFF = cut
    ack_capture.prepare = lambda level, reverse_priority=False: prepare(
        spec["level"], spec["placement"], reverse_priority=reverse_priority)
    raw = ack_capture.capture(reverse)
    text = compact(raw).encode()
    ack_read.PAIR = mask
    cuts = {}
    for cutoff in range(cut - 4, cut + 1):
        view = ack_read.View(json.loads(text))
        view.demand(cutoff)
        cuts[str(cutoff)] = dict(ack=view.ack is not None, **view.used())
    result = view.result()
    for order in (False, True):
        other = ack_read.View(json.loads(text))
        other.linearize(order)
        assert other.result() == result and other.endpoints == view.endpoints
        assert other.direct == view.direct and other.used() == view.used()
    ack_read.PAIR = 3
    return dict(pairMask=mask, throughAdaCredit=cut, captureSHA256=sha(text), homes=len(raw["homes"]),
                **json.loads(compact(result)), cut=cuts,
                endpointsSHA256=sha(compact({str(k): v for k, v in view.endpoints.items()}).encode()),
                directSHA256=sha(compact({str(k): v for k, v in view.direct.items()}).encode()))


def marks(pool, bea, reading):
    """The entries of Ada's and Bea's books that carry the report, the offer, the return and the acknowledgement."""
    a = pool.a

    def credit_at(h, n):
        return next(e["version"] for e in pool.book[h][1:] if e["kind"] == "credit" and e["clock"]["credit"] == n)

    def sent_at(contact):
        h, side, ordinal = contact
        owner, version = pool.debit[compact([a.address(h), side, ordinal])]
        assert owner == h
        return version

    k = reading["acknowledgement"]
    return [["report", 0, credit_at(0, reading["adaFirst"]["at"])], ["report", bea, credit_at(bea, reading["beaFirst"]["at"])],
            ["offer", 0, sent_at(k["offeredOn"])], ["received", bea, credit_at(bea, k["beaReceiptCredit"])],
            ["return", bea, sent_at(k["returnedOn"])], ["acknowledged", 0, credit_at(0, k["adaReceiptCredit"])]]


def has_loop(nodes, before):
    """Whether the relation on these entries has a loop: read them in any admissible order and see what is left."""
    waits, after = {}, {node: [] for node in nodes}
    for node in nodes:
        preds = before(node)
        waits[node] = len(preds)
        for p in preds:
            after[p].append(node)
    ready, done = deque(node for node in nodes if not waits[node]), 0
    while ready:
        done += 1
        for nxt in after[ready.popleft()]:
            waits[nxt] -= 1
            if not waits[nxt]:
                ready.append(nxt)
    return done != len(nodes)


class Edited:
    """A settled run with one compact journal replaced. The law's journal() expands it."""

    def __init__(self, b, h, words):
        self.b, self.a, self.h, self.changed = b, b.a, h, words
        self.front, self.first = b.front, b.first

    def witnesses(self):
        return self.b.witnesses()

    def words(self, h):
        return self.changed if h == self.h else self.b.words(h)

    def journal(self, h):
        return Settlement.journal(self, h)


class Restated:
    """A settled run in which one entry states another contact ordinal."""

    def __init__(self, b, h, version):
        self.b, self.a, self.h, self.version = b, b.a, h, version

    def journal(self, h):
        for e in self.b.journal(h):
            if h == self.h and e["version"] == self.version:
                e = dict(e, contact=[*e["contact"][:2], e["contact"][2] + 1])
            yield e


def tamper(b, lanes, h, whole):
    """Three edits of one book, a search for a loop, and on a small screen the law's contact check on each."""
    a = b.a
    everyone = [int(x) for x in np.flatnonzero(a.active)]
    pool = Pool(b, lanes)
    book, words = pool.book[h], b.words(h)
    plan = {}
    for i in range(1, len(book) - 1):
        x, y = book[i], book[i + 1]
        if "reply" not in plan and x["kind"] == "debit" and y["kind"] == "credit" and x["peer"] == y["peer"]:
            v = pool.owner[compact(x["peer"])]
            received = pool.credit[compact(x["contact"])][1]
            issued = pool.debit[compact(y["contact"])][1]
            assert pool.credit[compact(x["contact"])][0] == v == pool.debit[compact(y["contact"])][0]
            if received < issued:
                plan["reply"] = [i, i + 1]
        if "arrival" not in plan and x["kind"] == "credit" and y["kind"] == "credit":
            plan["arrival"] = [i, i + 1]
    plan["key"] = next(e["version"] for e in book[1:] if e["kind"] == "credit")
    agreements = law_agreements()

    def check(run):
        if not whole:
            return {}
        try:
            return dict(lawAgreements="pass", matched=agreements(run))
        except AssertionError:
            return dict(lawAgreements="AssertionError")

    def loop(run, registers):
        p = Pool(run, registers)
        nodes = [(r, v) for r in registers for v in range(1, p.length(r) + 1)]
        return has_loop(nodes, lambda node: p.before(*node))

    def loops(run):
        return dict(loopInLanes=loop(run, lanes), **(dict(loop=loop(run, everyone)) if whole else {}))

    out = dict(register=h, intact=dict(**check(b), **loops(b)))
    for name in ("reply", "arrival"):
        i, j = plan[name]
        changed = words.copy()
        changed[i - 1], changed[j - 1] = words[j - 1], words[i - 1]
        run = Edited(b, h, changed)
        out[name] = dict(versions=[i, j], **check(run), **loops(run))
    out["key"] = dict(version=plan["key"], **check(Restated(b, h, plan["key"])))
    return out


def screen(key, spec, stored):
    print(key, flush=True)
    a, b = settle(spec["level"], spec["placement"])
    ra, rb = settle(spec["level"], spec["placement"], reverse=True)
    working = [int(x) for x in np.flatnonzero(a.active)]
    lanes = default_lanes(a)
    listed = working if spec["level"] == 0 else lanes
    books = Books(b)
    out = dict(level=spec["level"], placement=spec["placement"], seed=1477, stock=4, homes=len(a.names),
               registers=len(working), bea=int(a.bea), lanes=lanes, pairIndex=spec["pair"],
               pair=list(PAIRS[spec["pair"]]), arms={})
    for name, x in (("ordinary", b), ("reversed", rb)):
        journals = {}
        for h in listed:
            text = canonical(x.journal(h))
            journals[str(h)] = dict(entries=int(x.credit[h] + x.debit[h]), sha256=sha(text))
        out["arms"][name] = dict(
            payments=int(x.sent.sum()), absorbed=int(x.stock[-1]), receipts=int(x.credit.sum()),
            credits=[int(x.credit[0]), int(x.credit[a.bea])], historyDigest=x.fingerprint(),
            ack=[int(v) for v in x.ack], adaPage=pages(x, 0), beaPage=pages(x, a.bea), journals=journals)
    if stored:
        for name, h in (("Ada", 0), ("Bea", a.bea)):
            assert out["arms"]["ordinary"]["journals"][str(h)]["sha256"] == stored[name], name
    same = lambda field: bool(np.array_equal(getattr(b, field), getattr(rb, field)))
    changed = [int(np.count_nonzero(b.words(h) != rb.words(h))) for h in working]
    out["priority"] = dict(
        equal=dict(doorTotals=same("sent"), credits=same("credit"), debits=same("debit"), stock=same("stock"),
                   hands=same("hand"), labels=same("mask"), lengths=same("start")),
        doors=3 * len(working), changedBooks=sum(c > 0 for c in changed), changedEntries=sum(changed),
        entries=int(b.credit.sum() + b.debit.sum()))
    # The pooled order of the default lanes on the drawn part.
    pool = Pool(b, lanes)
    limits = pool.cut(spec["nominal"])
    drawn, c = window(pool, limits)
    # The same entries in the order of all books: the law's reader of the causal past.
    complete = 0
    for lane, h in enumerate(lanes):
        for v in range(1, limits[lane] + 1):
            last = books.past(h, v)
            complete += sum(min(limits[k], last.get(r, 0)) for k, r in enumerate(lanes)) - 1
    drawn["completeRelated"] = complete
    out["pooled"] = drawn
    samples = []
    for lane, h in enumerate(lanes):
        for v in sorted({1, limits[lane] // 3, limits[lane] // 2, limits[lane]}):
            if v < 1:
                continue
            last = books.past(h, v)
            inside = pool.frontier([(h, v)])
            samples.append(dict(
                event=[h, v], books=len(last), entries=sum(last.values()) - 1,
                sha256=sha(compact(sorted([int(r), int(n)] for r, n in last.items())).encode()),
                pooled=[inside.get(r, 0) for r in lanes]))
    out["pasts"] = samples
    rng = np.random.default_rng(20261227)
    nodes = [(h, v) for h, n in zip(lanes, limits) for v in range(1, n + 1)]
    relations = []
    for _ in range(40):
        i, j = (int(x) for x in rng.choice(len(nodes), 2, replace=False))
        x, y = nodes[i], nodes[j]
        if c["ancestors"][y] >> c["number"][x] & 1:
            word = "before"
        elif c["ancestors"][x] >> c["number"][y] & 1:
            word = "after"
        else:
            word = "unrelated"
        whole = books.past(*y).get(x[0], 0) >= x[1]
        back = books.past(*x).get(y[0], 0) >= y[1]
        relations.append([list(x), list(y), word, "before" if whole else "after" if back else "unrelated"])
    out["relations"] = relations
    out["oneBook"] = one_book(b, books, 0, limits[lanes.index(0)])
    forward, backward = clock_pairs(pool, 0, a.bea), clock_pairs(pool, a.bea, 0)
    out["clocks"] = dict(pair=[0, int(a.bea)], forward=summary(forward), backward=summary(backward),
                         ada=dict(entries=pool.length(0), **dial(int(b.credit[0]))),
                         bea=dict(entries=pool.length(a.bea), **dial(int(b.credit[a.bea]))))
    out["intervals"] = []
    for root in (0, int(a.bea)):
        for laps in (1, 2, 3, 8):
            if 3 + 3 * laps <= int(b.credit[root]):
                row, counts = books.measure(root, 3, laps)
                own = int(counts.get(root, 0))
                out["intervals"].append(dict(root=root, ownReceipts=own, **row))
    if spec["level"] == 0:
        everyone = Pool(b, working)
        whole, cw = window(everyone, [everyone.length(h) for h in working])
        out["whole"] = whole
        assert whole["matched"] == law_agreements()(b)
        out["agreedContacts"] = whole["matched"]
        out["clockPairs"] = {}
        for x in lanes:
            for y in lanes:
                if x < y and y in [int(v) for v in a.near[x]]:
                    out["clockPairs"][f"{x}-{y}"] = dict(forward=clock_pairs(pool, x, y), backward=clock_pairs(pool, y, x))
        extra = []
        for _ in range(6):
            chosen = sorted(int(x) for x in rng.choice(working, int(rng.integers(2, 9)), replace=False))
            sub = Pool(b, chosen)
            extra.append(window(sub, [sub.length(h) for h in chosen])[0])
        out["pools"] = extra
    out["tamper"] = tamper(b, lanes, 0, spec["level"] == 0)
    if spec["level"] == 4:
        reading = json.loads((LAW / "experiments/order/ack_readout/readings.json").read_text())["ordinary"]
    else:
        mask = sum(1 << i for i in PAIRS[spec["pair"]])
        reading = out["ack"] = ack_reading(spec, mask, out["arms"]["ordinary"]["ack"][spec["pair"]] + 3)
        out["ackReversed"] = ack_reading(spec, mask, out["arms"]["reversed"]["ack"][spec["pair"]] + 3, reverse=True)
    out["marks"] = marks(pool, int(a.bea), reading)
    return out


def main():
    HERE.mkdir(parents=True, exist_ok=True)
    digests = {name: sha((LAW / name).read_bytes()) for name in SOURCES}
    for source, name in COPIES.items():
        shutil.copyfile(LAW / source, HERE / name)
    stored = {}
    for name in ("Ada", "Bea"):
        target = HERE / f"L202-R50-{name}.jsonl.gz"
        if STORED:
            shutil.copyfile(STORED / f"{name}.jsonl.gz", target)
        stored[name] = sha(gzip.decompress(target.read_bytes()))
    out = dict(
        law=VERSION, sources=digests,
        copies={name: sha((HERE / name).read_bytes()) for name in [*COPIES.values(), "L202-R50-Ada.jsonl.gz", "L202-R50-Bea.jsonl.gz"]},
        storedJournalText=stored,
        dial=[dial(j) for j in range(13)],
        bright=[[int(bright(0, j, 1, k)) for k in range(3)] for j in range(6)],
        # The law's structural check (verify.py): one credit read with orientation 1, 2 and 0.
        sectors=[dial(1, k)["sector"] for k in (1, 2, 0)],
        orientations=[dict(credit=j, orientation=k, dial=dial(j, k)) for k in (0, 1, 2) for j in range(7)],
        screens={key: screen(key, spec, stored if key == "receipt" else None) for key, spec in SCREENS.items()},
    )
    (HERE / "reference.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print(json.dumps({k: v for k, v in out.items() if k in ("sources", "copies", "storedJournalText")}, indent=1))
    print("reference.json", sha((HERE / "reference.json").read_bytes()))


if __name__ == "__main__":
    main()
