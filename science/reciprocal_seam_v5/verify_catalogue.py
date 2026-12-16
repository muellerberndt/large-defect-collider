"""Read a v5 catalogue independently. Complete sphere reconstruction or bounded Level 202 check."""

import argparse
import hashlib
import json
from collections import Counter, defaultdict
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from struct import Struct, pack, unpack_from

HERE = Path(__file__).resolve().parent
LAW = "reciprocal_seam_v5"
RELEASE = "20261216-recorded-seam-v5"
GROUPS = (
    "strict_electric",
    "strict_silent",
    "tie_exchange",
    "tie_stay",
    "quiet",
    "abstain",
)
LOAD = (0, 1, 1, 1, 1, 1, 2)
CHARGE = (0, 1, 1, 1, 0, -3, -3)
PAIR = Struct("<IIIH5Bb4B")
BIRTH = Struct("<QQQII8b")
FORM = Struct("<QIIIIQ")
MAX = (1 << 64) - 1
CENTRE = 1597151118


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def mix(x):
    x &= MAX
    x = ((x ^ (x >> 30)) * 0xBF58476D1CE4E5B9) & MAX
    x = ((x ^ (x >> 27)) * 0x94D049BB133111EB) & MAX
    return x ^ (x >> 31)


def home(seed, shot, key):
    def roll(stream, n):
        while True:
            w = mix(
                seed ^ mix(key + 0x9E3779B97F4A7C15) ^ mix(stream + 0xD1B54A32D192ED03)
            )
            if w >= (1 << 64) % n:
                return w % n
            stream += 4096

    basis = roll(1, 7)
    mask = sum((roll(2 + s, 16) > 0) << s for s in range(3))
    if 1 <= basis <= 5:
        trial = 0
        while True:
            x = hashlib.sha256(
                b"reciprocal-seam-electric-stock\0"
                + pack("<4Q", seed, shot, key, trial)
            ).digest()[0]
            if x < 255:
                basis = x % 5 + 1
                break
            trial += 1
    return basis, mask, mix(key + seed)


@dataclass(frozen=True)
class Visit:
    before: int
    after: int
    status: int
    coin: int
    flux: int
    depth: int


def replay(graph, edges, seed, shot):
    """Rebuild sealed offers from native keys. Each edge is lower key first."""
    init = {i: home(seed, shot, i) for i in graph}

    def priority(edge):
        return sorted((init[i][2] for i in (edge[0], edge[2])), reverse=True)

    stock = {i: z[0] for i, z in init.items()}
    ref = {i: int(LOAD[a] == 1) for i, a in stock.items()}
    mate = {}
    last = Counter()
    visits = {}
    for i, s, j, t in sorted(edges, key=priority, reverse=True):
        a, b = stock[i], stock[j]
        x, y = LOAD[a], LOAD[b]
        active = (init[i][1] >> s) & (init[j][1] >> t) & 1
        tag = (0, 2, 1)[abs(x - y)] if active else 3
        c = d = 255
        rank = 0
        if active:
            fp = {i, j, *graph[i], *graph[j]}
            rank = max(last[k] for k in fp) + 1
            for k in fp:
                last[k] = rank
        if tag == 1:
            h = hashlib.sha256(
                b"reciprocal-seam-electric\0" + pack("<4Q", seed, shot, i, j)
            ).digest()
            c = d = h[1] & 1
            stock[i], stock[j] = 5 - (h[0] & 1), 4 + (h[0] & 1)
            ref[i] = ref[j] = 2
            mate[i], mate[j] = j, i
        if tag == 2:
            c = (
                hashlib.sha256(
                    b"reciprocal-seam-v5-odd\0" + pack("<4Q", seed, shot, i, j)
                ).digest()[0]
                & 1
            )
            d = 1 - c
            if (x > y) != bool(c):
                stock[i], stock[j] = b, a
                moved = (0, 3, 4, 3, 4)
                ref[i], ref[j] = moved[ref[j]], moved[ref[i]]
                mate.pop(i, None)
                mate.pop(j, None)
        for u, v, p, q in ((i, s, a, c), (j, t, b, d)):
            flux = CHARGE[stock[u]] - CHARGE[p] if active else -128
            visits[u, v] = Visit(p, stock[u], tag, q, flux, rank)
        check(LOAD[stock[i]] + LOAD[stock[j]] == x + y, "nonconserving placement")
        check(
            not active or visits[i, s].flux + visits[j, t].flux == 0,
            "unpaired charge transfer",
        )
    for i, j in mate.items():
        if mate.get(j) != i:
            ref[i] = 5
    return init, stock, ref, visits


def combined(i, s, j, t, visits, stock, ref, ports):
    a, b = visits[i, s], visits[j, t]
    if a.status == 3:
        group = "abstain"
        before = after = 255
    else:
        before = a.before + 16 * b.before
        after = a.after + 16 * b.after
        if a.status == 1:
            group = "strict_electric" if a.flux else "strict_silent"
        elif a.status == 2:
            group = "tie_stay" if a.before == a.after else "tie_exchange"
        else:
            group = "quiet"
    residual = int(a.status != 3 and abs(LOAD[stock[i]] - LOAD[stock[j]]) == 2)
    return group, (
        i,
        j,
        3 * i + s,
        a.depth,
        t,
        ports[i][s],
        ports[j][t],
        before,
        after,
        a.flux,
        residual,
        ref[i],
        ref[j],
        stock[i] + 16 * stock[j],
    )


def faces(graph, visits, core=None):
    """Trace faces backwards. A core plus one ring reaches both sides of each strict contact."""
    lookup = {}
    targets = graph if core is None else core.union(*(graph[k] for k in core))
    for i in targets:
        for s in range(3):
            if (i, s) in lookup:
                continue
            cycle = []
            u, k = i, s
            while not cycle or (u, k) != (i, s):
                check(len(cycle) < 6 and (u, k) not in lookup, "bad oriented face")
                cycle.append((u, k))
                a = graph[u][(k - 1) % 3]
                u, k = a, graph[a].index(u)
            check(len(cycle) in (5, 6), "unexpected face length")
            records = [visits[z] for z in cycle]
            sign = sum(LOAD[v.before] - LOAD[v.after] for v in records if v.status == 1)
            field = (
                -128
                if any(v.status == 3 for v in records)
                else sum(v.flux for v in records)
            )
            word = (
                min(3 * k + t for k, t in cycle),
                sign,
                field,
                core is None or all(k in core for k, _ in cycle),
            )
            for z in cycle:
                lookup[z] = word
    if core is None:
        check(
            sum({value[0]: value[1] for value in lookup.values()}.values()) == 0,
            "oriented strict signs do not cancel on a sphere",
        )
    return lookup


def groups(graph, edges, visits, ref, core=None):
    """Rebuild the dual graph directly and follow incident faces by flood fill."""
    face = faces(graph, visits, core)
    ordinal = {key: i for i, key in enumerate(sorted(graph))}
    both = rim = 0
    incidence = defaultdict(set)
    births = {}
    for i, s, j, t in edges:
        if visits[i, s].status != 1 or (
            core is not None and i not in core and j not in core
        ):
            continue
        a, b = face[i, s], face[j, t]
        mark = 3 * i + s
        check(a[0] != b[0], "adjacent faces must be different")
        for side in (a, b):
            incidence[side[0]].add(mark)
        held = int(ref[i] == ref[j] == 2)
        # A previous strict could have moved both stocks. Compare the last strict
        # at each owner before crediting this pair with an intact reference.
        if held:
            held = int(
                all(
                    v.depth <= visits[i, s].depth or v.status != 1
                    for h in (i, j)
                    for v in (visits[h, p] for p in range(3))
                )
            )
        both += held and (core is None or (i in core and j in core))
        births[mark] = (
            a[0],
            b[0],
            ordinal[i],
            ordinal[j],
            s,
            t,
            a[1],
            b[1],
            a[2],
            b[2],
            a[3] and b[3],
            held,
        )
    index = []
    footprints = []
    todo = set(births)
    sizes = Counter()
    for root in sorted(births):
        if root not in todo:
            continue
        members = set()
        visible = set()
        frontier = {root}
        while frontier:
            k = frontier.pop()
            if k in members:
                continue
            members.add(k)
            for endpoint in births[k][:2]:
                visible.add(endpoint)
                frontier.update(incidence[endpoint] - members)
        todo -= members
        data = [births[k] for k in sorted(members)]
        measured = all(-128 not in v[8:10] for v in data)
        held = all(v[-1] for v in data)
        complete = all(v[-2] for v in data)
        flags = int(complete) + 2 * int(measured) + 4 * int(held)
        energy = sum(visits[divmod(k, 3)].flux ** 2 for k in members)
        index.append((root, len(footprints), len(data), len(visible), flags, energy))
        footprints.extend((root, *v[:-2], int(complete), v[-1]) for v in data)
        if complete:
            sizes[len(data)] += 1
        else:
            rim += 1
    check(not todo and len(footprints) == len(births), "unassigned strict incidence")
    complete_rows = [v for v in index if v[4] & 1]
    return (
        footprints,
        index,
        {
            "footprint_edges": len(births),
            "complete_footprints": len(complete_rows),
            "rim_footprints": rim,
            "complete_with_unread_field": sum(
                not bool(v[4] & 2) for v in complete_rows
            ),
            "all_members_retained": sum(bool(v[4] & 4) for v in complete_rows),
            "with_cycle": sum(v[3] <= v[2] for v in complete_rows),
            "size_counts": {str(s): n for s, n in sizes.items()},
            "both_retained": both,
        },
    )


def owner_records(n, graph, init, stock, ref, visits, material):
    rows = material["rows.u8"]
    tape = material["visits.u8"]
    fields = material["electric.i8"]
    issued = 0
    for i in range(n):
        r = rows[48 * i : 48 * i + 48]
        v = tape[12 * i : 12 * i + 12]
        f = unpack_from("<8b", fields, 8 * i)
        original, mask, ballot = init[i]
        check(
            (v[0], v[1], v[11]) == (original, stock[i], ref[i]),
            "stock or reference class",
        )
        check(
            r[0] == LOAD[original]
            and r[1] == LOAD[stock[i]]
            and r[7] == mask
            and r[47] == 1
            and unpack_from("<Q", r, 14)[0] == ballot,
            "preparation or certification",
        )
        check(
            f[5:7] == (CHARGE[original], CHARGE[stock[i]])
            and sum(z for z in f[:3] if z != -128) == f[6] - f[5],
            "owner Gauss balance",
        )
        for s, j in enumerate(graph[i]):
            t = graph[j].index(i)
            a, b = visits[i, s], visits[j, t]
            check(f[s] == a.flux, "owner signed charge flux")
            check(
                r[4 + s] == LOAD[a.before] + 4 * LOAD[b.before] + 16 * a.status
                and unpack_from("<H", r, 8 + 2 * s)[0] == a.depth,
                "offer or appointment depth",
            )
            check(
                (v[2 + s], v[5 + s], v[8 + s])
                == ((255, 255, 255) if a.status == 3 else (a.before, a.after, a.coin)),
                "material input, placement or collar",
            )
        if r[22] == 1:
            issued += 1
            check(
                ref[i] in (1, 2) and r[23] == f[7] and f[7] in range(3),
                "unavailable reference",
            )
        if f[7] != -128:
            s = f[7]
            j = graph[i][s]
            t = graph[j].index(i)
            other = unpack_from("<8b", fields, 8 * j)
            check(
                other[7] == t
                and f[s] != -128
                and f[3] == f[s] + other[6] - f[6]
                and f[3] == -other[3]
                and f[4] == f[s]
                and (r[22] == 1) != (rows[48 * j + 22] == 1),
                "booked return is not reciprocal",
            )
        else:
            check(f[3] == f[4] == -128, "spurious booked fields")
    return issued


def whole(level, material):
    n = 20 * 4**level
    graph = {i: unpack_from("<3I", material["neighbors.u32"], 12 * i) for i in range(n)}
    ports = [unpack_from("3B", material["ports.u8"], 3 * i) for i in range(n)]
    edges = []
    for i, targets in graph.items():
        check(
            len(set(targets)) == 3 and len(set(ports[i])) == 3 and max(ports[i]) < 12,
            "gateway set",
        )
        for s, j in enumerate(targets):
            t = graph[j].index(i)
            check(t == material["reverse.u8"][3 * i + s], "reverse slot")
            if i < j:
                edges.append((i, s, j, t))
    init, stock, ref, visits = replay(graph, edges, 2026120113, 0)
    issued = owner_records(n, graph, init, stock, ref, visits, material)
    records = {g: [] for g in GROUPS}
    for edge in edges:
        group, data = combined(*edge, visits, stock, ref, ports)
        records[group].append(data)
    counts = {g: len(rows) for g, rows in records.items()}
    strict = counts["strict_electric"] + counts["strict_silent"]
    odd = counts["tie_exchange"] + counts["tie_stay"]
    refs = Counter(ref.values())
    transitions = Counter(7 * init[i][0] + stock[i] for i in graph)
    labels = Counter(stock.values())
    totals = {
        "owners": n,
        "core": n,
        "offers": len(edges),
        "strict": strict,
        "ties": odd,
        "quiet": counts["quiet"],
        "abstained": counts["abstain"],
        "residual_strict": sum(v[10] for group in records.values() for v in group),
        "price_times_18": sum(v[9] ** 2 for g in GROUPS[:-1] for v in records[g]),
        "crossing": 0,
        "all_strict": strict,
        "all_odd": odd,
        "all_exchanges": counts["tie_exchange"],
        "all_quiet": counts["quiet"],
        "all_abstained": counts["abstain"],
        "booked": issued,
        "home_single": refs[1],
        "mobile_home": refs[3],
        "mobile_birth": refs[4],
        "held_birth": refs[2],
        "lost_mate": refs[5],
        "group_counts": counts,
        "terminal": [labels[k] for k in range(7)],
        "transitions": [transitions[k] for k in range(49)],
    }
    footprints, index, extra = groups(graph, edges, visits, ref)
    totals.update(extra)
    return totals, {**records, "footprints": footprints, "formations": index}


@lru_cache(None)
def peer(i, s, depth=16):
    check(depth > 0, "Level 202 ancestry left the certified chart")
    parent, child = divmod(i, 4)
    if child == 3:
        return 4 * parent + (s + 1) % 3, 1
    if s == 1:
        return 4 * parent + 3, (child + 2) % 3
    j, t = peer(parent, (child + s) % 3, depth - 1)
    return (4 * j + (t + 1) % 3, 2) if s == 0 else (4 * j + t, 0)


def port(i, s):
    orientation = 0
    for _ in range(16):
        i, a = divmod(i, 4)
        orientation ^= a == 3
        s += min(a, 2)
    return ((2, 8, 0), (1, 10, 3))[orientation][s % 3]


def central():
    """Close the first three native rings under earlier conflicts, including ranks."""
    seed = 2026120202

    @lru_cache(None)
    def neighbours(i):
        return tuple(peer(i, s)[0] for s in range(3))

    @lru_cache(None)
    def incident(i):
        return tuple(
            (i, s, j, t) if i < j else (j, t, i, s)
            for s in range(3)
            for j, t in (peer(i, s),)
        )

    @lru_cache(None)
    def posted(i):
        return home(seed, 0, i)

    @lru_cache(None)
    def priority(e):
        i, s, j, t = e
        a, b = posted(i), posted(j)
        if not (a[1] >> s) & (b[1] >> t) & 1:
            return ()
        return tuple(sorted((a[2], b[2]), reverse=True))

    distance = {CENTRE: 0}
    for r in range(1, 4):
        for x in list(distance):
            for y in neighbours(x):
                distance.setdefault(y, r)
    edges = {e for i in distance for e in incident(i)}
    todo = list(edges)
    while todo:
        edge = todo.pop()
        i, _, j, _ = edge
        if not priority(edge):
            continue
        support = {i, j, *neighbours(i), *neighbours(j)}
        # Every conflicting event has an endpoint within one hop of the support.
        drivers = support.union(*(neighbours(k) for k in support))
        for u in drivers:
            for f in incident(u):
                if f not in edges and priority(f) > priority(edge):
                    edges.add(f)
                    todo.append(f)
    graph = {k: neighbours(k) for e in edges for k in e[::2]}
    _, stock, _, visits = replay(graph, edges, seed, 0)
    sample = []
    for i, s, j, t in sorted(edges):
        if i not in distance or j not in distance:
            continue
        a, b = visits[i, s], visits[j, t]
        active = a.status != 3

        def observe(table, u, v, active=active):
            return [table[u], table[v]] if active else [None, None]

        sample.append(
            {
                "panel": "central",
                "id": 3 * i + s,
                "owners": [i, j],
                "slots": [s, t],
                "ports": [port(i, s), port(j, t)],
                "rings": [distance[i], distance[j]],
                "incoming": observe(LOAD, a.before, b.before),
                "outgoing": observe(LOAD, a.after, b.after),
                "charges_in": observe(CHARGE, a.before, b.before),
                "charges_out": observe(CHARGE, a.after, b.after),
                "depth": a.depth,
                "kind": ("quiet", "strict", "tie", "abstain")[a.status],
                "residual_strict": active and abs(LOAD[stock[i]] - LOAD[stock[j]]) == 2,
                "flux": a.flux if active else None,
            }
        )
    return sample, len(edges)


def consistency(c):
    g = c["group_counts"]
    check(
        len(c["terminal"]) == 7
        and len(c["transitions"]) == 49
        and all(
            type(z) is int and z >= 0
            for z in (*c["terminal"], *c["transitions"], *g.values())
        ),
        "label dimensions and nonnegative counts",
    )
    check(
        set(g) == set(GROUPS)
        and sum(g.values()) == c["offers"]
        and 2 * c["offers"] + c["crossing"] == 3 * c["core"],
        "contact counts or core cut",
    )
    check(
        g["strict_electric"] + g["strict_silent"] == c["strict"]
        and g["tie_exchange"] + g["tie_stay"] == c["ties"]
        and g["quiet"] == c["quiet"]
        and g["abstain"] == c["abstained"],
        "contact categories",
    )
    check(
        c["strict"] <= c["footprint_edges"] <= c["all_strict"]
        and c["ties"] <= c["all_odd"]
        and c["quiet"] <= c["all_quiet"]
        and c["abstained"] <= c["all_abstained"]
        and g["tie_exchange"] <= c["all_exchanges"] <= c["all_odd"]
        and 0 <= c["residual_strict"] <= c["offers"] - c["abstained"],
        "internal versus all counts",
    )
    # Strict transfers are 0 or 3 thirds. Exchange transfer magnitudes are at most four.
    check(
        0 <= c["price_times_18"] - 9 * g["strict_electric"] <= 16 * g["tie_exchange"],
        "transfer price",
    )
    check(
        sum(c["terminal"]) == sum(c["transitions"]) == c["core"]
        and all(sum(c["transitions"][i::7]) == c["terminal"][i] for i in range(7)),
        "label marginals",
    )
    delta = lambda x: sum(
        z * (x[k % 7] - x[k // 7]) for k, z in enumerate(c["transitions"])
    )
    check(
        abs(delta(CHARGE)) <= 4 * c["crossing"] and abs(delta(LOAD)) <= c["crossing"],
        "net current across the cut",
    )
    check(
        sum(c["terminal"][1:6])
        == sum(
            c[k]
            for k in (
                "home_single",
                "mobile_home",
                "mobile_birth",
                "held_birth",
                "lost_mate",
            )
        )
        and 0 <= c["held_birth"] - 2 * c["both_retained"] <= c["crossing"]
        and c["booked"] <= c["home_single"] + c["held_birth"],
        "retained references",
    )
    sizes = c["size_counts"]
    check(
        sum(sizes.values()) == c["complete_footprints"]
        and sum(int(n) * k for n, k in sizes.items()) + c["rim_footprints"]
        <= c["footprint_edges"]
        and c["strict"] <= c["footprint_edges"] <= c["strict"] + c["crossing"],
        "formation support",
    )


LARGE = {
    8: "49f2d2369357562fcd319ada829a6a6359d554bf5776dfe862eb5e21a02c620c",
    10: "9ef87335ae87a89a657ff5968084293adcce286be23128a61aa5f8033f536028",
    202: "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07",
}


def matching(name, actual, expected):
    check(actual == expected, f"{name} disagrees with independent replay")


def altered(raw, where):
    modified = bytearray(raw)
    modified[where] ^= 1
    return bytes(modified)


def reject(fn):
    try:
        fn()
    except ValueError:
        return
    raise ValueError("negative control accepted")


def check_counts(c, p, e):
    checks = {
        "owners": "owners_including_halo",
        "core": "reported_owners",
        "all_strict": "strict_all_owners",
        "all_odd": "odd_all_owners",
        "all_exchanges": "exchanges_all_owners",
        "all_quiet": "quiet_all_owners",
        "all_abstained": "abstained_all_owners",
        "strict": "strict_both_core",
        "residual_strict": "residual_strict_both_core",
    }
    for k, v in checks.items():
        matching(k, c[k], p[v])
    matching("issued", c["booked"], p["core_probe_status_counts"][1])
    refs = p["core_reference_counts"]
    matching(
        "reference classes",
        refs[1:],
        [
            c[k]
            for k in (
                "home_single",
                "held_birth",
                "mobile_home",
                "mobile_birth",
                "lost_mate",
            )
        ],
    )
    check(
        sum(refs) == sum(p["core_probe_status_counts"]) == c["core"],
        "core appointments",
    )
    check(
        sum(p["core_acquisitions_by_reference"][1:3]) == c["booked"]
        and sum(p["core_acquisitions_by_reference"]) == c["booked"],
        "unavailable reference acquisition",
    )
    for k in ("initial_labels", "terminal_labels"):
        bins = p[k]
        check(len(bins) == 7 and sum(bins) == c["owners"], "full label census")
        for terms, attr in ((LOAD, "total_load"), (CHARGE, "total_charge_thirds")):
            matching(
                attr, sum(a * b for a, b in zip(bins, terms, strict=True)), p[attr]
            )
        matching(
            "squared loads",
            sum(b * a * a for a, b in zip(LOAD, bins, strict=True)),
            p[k.split("_")[0] + "_squares"],
        )
    check(
        p["initial_squares"] - p["terminal_squares"] == 2 * c["all_strict"],
        "strict load potential",
    )
    check(
        p["processed_gateway_opportunities_all_owners"]
        == c["all_strict"] + c["all_quiet"] + c["all_abstained"] + c["all_odd"],
        "total pass counts",
    )
    a = e["counts"]
    check(
        a["gauss_residual_failures"] == 0
        and a["strict_seams"] == c["all_strict"]
        and a["odd_seams"] == c["all_odd"]
        and a["odd_exchanges"] == c["all_exchanges"]
        and a["quiet_seams"] == c["all_quiet"]
        and a["abstained_seams"] == c["all_abstained"],
        "electric census",
    )
    check(
        0 <= a["nonzero_odd_seams"] <= a["odd_exchanges"]
        and 0 <= a["nonzero_strict_seams"] <= a["strict_seams"],
        "nonzero transfers",
    )
    check(
        a["sum_primary_flux_squared"] >= c["price_times_18"]
        and a["nonzero_strict_seams"] >= c["group_counts"]["strict_electric"]
        and a["booked_swaps"] >= c["booked"],
        "internal versus total charge",
    )
    odd_cost = a["sum_primary_flux_squared"] - 9 * a["nonzero_strict_seams"]
    check(
        a["nonzero_odd_seams"] <= odd_cost <= 16 * a["nonzero_odd_seams"],
        "odd transfer price",
    )
    if c["core"] == c["owners"]:
        matching("price", a["sum_primary_flux_squared"], c["price_times_18"])
        matching(
            "strict charged",
            a["nonzero_strict_seams"],
            c["group_counts"]["strict_electric"],
        )
        matching("whole labels", c["terminal"], p["terminal_labels"])
        matching("whole booked", a["booked_swaps"], c["booked"])


def binary(name, raw, entries):
    layout = {"footprints": BIRTH, "formations": FORM}.get(name, PAIR)
    check(len(raw) == len(entries) * layout.size, f"{name} length")
    for i, (a, b) in enumerate(zip(layout.iter_unpack(raw), entries, strict=True)):
        matching(f"{name} row {i}", a, b)


def verify(path, controls=True):
    """Accept one unpacked worker run. Hash the inputs that enter this check."""
    mbytes = (path / "manifest.json").read_bytes()
    meta = json.loads(mbytes)
    run, level = meta["run"], meta["level"]
    check(
        meta["law"] == LAW
        and meta["release"] == RELEASE
        and meta["schema"] == "oph.seam-v5.sharp.v1"
        and meta["shot"] == 0
        and meta["passes"] == 1,
        "wrong law, release, shot or pass",
    )
    check(
        level in (1, 2, 3, 4, *LARGE)
        and run == ("level202-r13952" if level == 202 else f"level{level}"),
        "unexpected run",
    )
    check(
        meta["seed"] == (2026120202 if level == 202 else 2026120113), "unexpected seed"
    )
    full = level < 5
    small = json.loads((HERE / "small.json").read_bytes())
    reference = small["levels"][level - 1] if full else None
    pin = reference["manifest_sha256"] if full else LARGE[level]
    matching("geometry reference", meta["reference_manifest_sha256"], pin)
    for source in ("primary", "catalogue"):
        matching(
            source + " source",
            meta[source + "_sha256"],
            sha((HERE / (source + ".cpp")).read_bytes()),
        )
    campaign = path.parent / "campaign.json"
    if campaign.exists():
        job = json.loads(campaign.read_bytes())
        matching("campaign manifest", job["runs"][run]["sha256"], sha(mbytes))
        matching("job", job["job"], meta["job"])

    def file_info(name):
        return meta["files"][run + "/" + name]

    def take(name):
        item = file_info(name)
        raw = (path / name).read_bytes()
        check(
            len(raw) == item["bytes"] and sha(raw) == item["sha256"], "checksum " + name
        )
        return raw

    c = json.loads(take("catalogue/counts.json"))
    matching("manifest count", c, meta["summary"])
    check(
        meta["owners"] == c["owners"] and meta["reporting_owners"] == c["core"],
        "owner census",
    )
    if level == 202:
        check(
            c["owners"] == 1 + 3 * 14048 * 14049 // 2
            and c["core"] == 1 + 3 * 13952 * 13953 // 2,
            "incorrect radii",
        )
    else:
        check(c["core"] == c["owners"] == 20 * 4**level, "incorrect complete count")
    consistency(c)
    p = json.loads(take("material/summary.json"))
    e = json.loads(take("material/electric-summary.json"))
    check_counts(c, p, e)
    for item in (p, e):
        check(
            item["law"] == LAW and item["seed"] == meta["seed"] and item["shot"] == 0,
            "wrong instrument",
        )
    for g, n in c["group_counts"].items():
        name = f"catalogue/{g}.bin"
        if n:
            matching(g + " length", file_info(name)["bytes"], n * PAIR.size)
        else:
            check(
                run + "/" + name not in meta["files"] and not (path / name).exists(),
                "unexpected empty group",
            )
    nforms = c["complete_footprints"] + c["rim_footprints"]
    matching(
        "footprint length",
        file_info("catalogue/footprints.bin")["bytes"],
        c["footprint_edges"] * BIRTH.size,
    )
    matching(
        "formation length",
        file_info("catalogue/formations.bin")["bytes"],
        nforms * FORM.size,
    )
    result = {
        "run": run,
        "manifest_sha256": sha(mbytes),
        "reference_manifest_sha256": pin,
        "offers": c["offers"],
        "strict": c["strict"],
        "formations": nforms,
        "price_times_18": c["price_times_18"],
        "scope": "aggregate checks and advertised lengths",
        "negative_controls": 0,
    }
    if controls:
        reject(
            lambda: consistency(
                dict(
                    c, price_times_18=0 if c["group_counts"]["strict_electric"] else -1
                )
            )
        )
        reject(lambda: consistency(dict(c, offers=c["offers"] + 1)))
        result["negative_controls"] += 2
    if full:
        material = {
            name: take("material/" + name)
            for name in (
                "neighbors.u32",
                "reverse.u8",
                "ports.u8",
                "rows.u8",
                "visits.u8",
                "electric.i8",
            )
        }
        for name, expected in reference["geometry"].items():
            matching(name, sha(material[name]), expected)
        totals, groups_expected = whole(level, material)
        matching("reconstructed counts", totals, c)
        for name, entries in groups_expected.items():
            if not entries:
                continue
            raw = take("catalogue/" + name + ".bin")
            binary(name, raw, entries)
            if controls:
                pos = {"footprints": 34, "formations": 16}.get(name, 19)
                reject(
                    lambda name=name, raw=raw, entries=entries, pos=pos: binary(
                        name, altered(raw, pos), entries
                    )
                )
                result["negative_controls"] += 1
        if controls:
            bad = {**material, "electric.i8": altered(material["electric.i8"], 5)}
            reject(lambda: whole(level, bad))
            result["negative_controls"] += 1
        result["scope"] = "all catalogue bytes, sharp placements and charge"
    elif level == 202:
        sample, dependencies = central()
        received = json.loads(take("catalogue/central.json"))
        matching("central records", received, sample)
        if controls:
            changed = received.copy()
            changed[0] = {**changed[0], "depth": changed[0]["depth"] + 1}
            reject(lambda: matching("central records", changed, sample))
            result["negative_controls"] += 1
        result.update(
            scope="aggregates and central three rings only",
            central=len(sample),
            dependency_pairs=dependencies,
        )
    return result


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument(
        "runs",
        type=Path,
        nargs="+",
        help="Run directories containing manifest.json or a worker results root",
    )
    opts = args.parse_args()
    paths = []
    for item in opts.runs:
        if (item / "manifest.json").is_file():
            paths.append(item)
        else:
            batch = sorted(p.parent for p in item.glob("level*/manifest.json"))
            check(batch, f"no run manifests under {item}")
            paths.extend(batch)
    print(json.dumps([verify(p) for p in paths], indent=2))


if __name__ == "__main__":
    main()
