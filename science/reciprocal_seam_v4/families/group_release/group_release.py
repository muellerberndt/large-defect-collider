"""Release archived regional groups under the v4 exchange and read joint arrival. See NOTE.md."""

import argparse
import json
import sys
from collections import Counter, deque
from hashlib import sha256
from itertools import product
from math import pi
from pathlib import Path
from struct import pack

import networkx as nx
import numpy as np
from scipy.linalg import expm, schur

HERE = Path(__file__).resolve().parent
V4 = HERE.parents[1]
sys.path.insert(0, str(V4))

from audit_sources import MANIFEST, N, WEB, WIDTHS, check, digest  # noqa: E402
from markers import SEED, SIZE, Window  # noqa: E402
from regions import paths  # noqa: E402

G = pi / 4
Q = (0, 1, 1, 1, 0, -3)  # vacancy, three colours, weak upper, weak lower; thirds of e
COUNTS = 12
WINDOW = list(range(2, 9))
LATE = list(range(9, COUNTS + 1))
MARGIN = 14
FIELD = 18
LEADS = ("up", "down", "antiup", "positive")
CHARGE = {"up": 2, "down": -1, "antiup": -2, "positive": 3}
# Added after the audit (NOTE.md, Changes after the audit). No criterion uses them.
POOL = (12, 6)  # eligible groups kept per window: placements and the extended sample
SWEEP = tuple(range(-54, 55))  # supplied uniform fields, thirds of e, oriented toward R
RANDOM_FIELDS = 40  # supplied random integer link fields in [-27, 27], generator seeded with SEED
BINDING = (pi / 4, pi / 2, pi, 2 * pi)  # supplied attraction per adjacent member pair, per count
MARGINS = (0.005, 0.01, 0.02, 0.05)  # rad, distance from the two-member continuum
RINGS = (40, 60, 80)
FINE = 1 << 16  # grid for the continuum arcs
DYNAMIC = dict(ring=120, counts=60, average=list(range(20, 61)))


def shot_label(key):
    """Label of the shot-0 basis read. The archive stores only its charge."""
    for trial in range(256):
        msg = b"reciprocal-seam-electric-stock\0" + pack("<QQQQ", SEED, 0, key, trial)
        byte = sha256(msg).digest()[0]
        if byte != 255:
            return 1 + byte % 5
    raise ValueError("sampler retry limit")


def layers(edges):
    """Registered rule: each contact takes the earliest layer after earlier contacts at either end."""
    ready, groups = {}, []
    for k, (a, b) in enumerate(edges):
        layer = max(ready.get(a, 0), ready.get(b, 0))
        if layer == len(groups):
            groups.append([])
        groups[layer].append(k)
        ready[a] = ready[b] = layer + 1
    return [tuple(x) for x in groups]


class Release:
    """Words on a tree, fluxes from the exchange history, local two-by-two blocks per layer."""

    def __init__(self, edges, start, flux, schedule=None):
        self.edges = [tuple(e) for e in edges]
        self.layers = layers(self.edges) if schedule is None else [tuple(x) for x in schedule]
        fields = {start: tuple(flux)}
        queue = deque([start])
        rows = []
        while queue:
            word = queue.popleft()
            f = fields[word]
            row = []
            for k, (i, j) in enumerate(self.edges):
                a, b = word[i], word[j]
                out = list(word)
                out[i], out[j] = b, a
                out = tuple(out)
                link = list(f)
                link[k] = f[k] + Q[b] - Q[a]
                link = tuple(link)
                if out not in fields:
                    fields[out] = link
                    queue.append(out)
                check(fields[out] == link, "one electric history per word")
                row.append(out)
            rows.append(row)
        self.words = list(fields)
        index = {w: n for n, w in enumerate(self.words)}
        self.flux = np.array([fields[w] for w in self.words], float).reshape(len(self.words), -1)
        self.perm = np.array([[index[w] for w in row] for row in rows]).T
        self.price = (self.flux**2).sum(axis=1) / 108
        self.launch = index[start]

    def steps(self, parked=False, price_on=True):
        """price_on=False omits the electric price: a supplied change, used only as a background."""
        e2 = self.flux**2 if price_on else np.zeros_like(self.flux)
        ops = []
        for active in self.layers:
            act = [] if parked else list(active)
            idle = [k for k in range(len(self.edges)) if k not in act]
            phase = np.exp(-1j * e2[:, idle].sum(axis=1) / 108)
            blocks = []
            for k in act:
                p = self.perm[k]
                own, other = e2[:, k], e2[p, k]
                m = (own + other) / 216 + G
                d = (own - other) / 216
                w = np.sqrt(G * G + d * d)
                s = np.sin(w) / w
                z = np.exp(-1j * m)
                blocks.append((p, z * (np.cos(w) - 1j * d * s), z * 1j * G * s))
            ops.append((blocks, phase))
        return ops

    def run(self, n=COUNTS, parked=False, price_on=True):
        ops = self.steps(parked, price_on)
        psi = np.zeros(len(self.words), complex)
        psi[self.launch] = 1
        out = [abs(psi) ** 2]
        for c in range(n):
            blocks, phase = ops[c % len(ops)]
            for p, a, b in blocks:
                psi = a * psi + b * psi[p]
            psi = psi * phase
            out.append(abs(psi) ** 2)
        out = np.array(out)
        check(np.max(abs(out.sum(axis=1) - 1)) < 1e-12, "norm")
        return out


# ---------------------------------------------------------------- archive selection


def vacant(w, j):
    return 0 <= j < SIZE and w.core[j] == 1 and w.r[j, 0] == 0 and w.r[j, 1] == 0


def complete(w, i):
    return all(0 <= int(w.g[i, s]) < SIZE and w.core[int(w.g[i, s])] == 1 for s in range(3))


def bridges(w, i):
    for s in range(3):
        end = w.edge(i, s)
        if end is not None and w.r[i, 4 + s] >> 4 == 0:
            yield s, end[0]


class Outside:
    """Single rows outside a window, read through memory maps of the full native files."""

    def __init__(self, run):
        m = run / "material"
        self.rows = np.memmap(m / "rows.u8", "u1", "r", shape=(N, WIDTHS["rows.u8"]))
        self.core = np.memmap(m / "core-mask.u8", "u1", "r", shape=(N,))
        self.nb = np.memmap(m / "neighbors.u32", "<u4", "r", shape=(N, 3))

    def vacant_bridges(self, w, group):
        """Enrolled quiet bridges from members to vacant homes outside the window."""
        found = []
        for i in group:
            for s in range(3):
                j = int(w.g[i, s])
                if 0 <= j < SIZE:
                    continue
                J, t = w.start + j, int(w.v[i, s])
                if not (0 <= J < N and w.core[i] and self.core[J]):
                    continue
                check(int(self.nb[J, t]) == w.start + i, "reciprocal slot outside the window")
                mine, theirs = int(w.r[i, 4 + s]) >> 4, int(self.rows[J, 4 + t]) >> 4
                check(mine == theirs, "one decision per contact")
                enrolled = (int(w.r[i, 7]) >> s) & (int(self.rows[J, 7]) >> t) & 1
                if mine == 0 and enrolled and self.rows[J, 0] == 0 and self.rows[J, 1] == 0:
                    found.append([w.start + i, J])
        return found


def eligibility(w, group, outside):
    members = set(group)
    nodes, edges, queue = set(group), {}, deque(group)
    while queue:
        i = queue.popleft()
        for s, j in bridges(w, i):
            if j in members or vacant(w, j):
                edges[(min(i, j), max(i, j))] = (int(w.ranks[i, s]), i, s)
                if j not in nodes:
                    nodes.add(j)
                    queue.append(j)
    cluster = sorted(nodes - members)
    if not cluster:
        # Audit m5: a vacant neighbour outside the window makes the neighbourhood incomplete.
        far = outside.vacant_bridges(w, group)
        if far:
            return "incomplete neighbourhood", dict(outside_vacant=far)
        return "no enrolled vacant neighbour", None
    graph = nx.Graph(list(edges))
    graph.add_nodes_from(nodes)
    if not nx.is_tree(graph):
        return "cycle", None
    if not all(complete(w, i) for i in nodes):
        return "incomplete neighbourhood", None
    parts = nx.connected_components(graph.subgraph(cluster))
    branches = sorted((sorted(c) for c in parts), key=lambda b: (-len(b), b[0]))
    if len(branches[0]) < len(group):
        return "receiver branch smaller than the group", None
    return "eligible", dict(nodes=sorted(nodes), edges=edges, R=branches[0], branches=branches)


def groups_of(q, homes):
    h, a, b, c, *more = homes
    out = {}
    if more:
        if q[b] == q[c] == q[more[0]] == 1:
            out["positive"] = (b, c, more[0])
    else:
        if q[b] == q[c] == 1:
            out["up"] = (b, c)
        if q[a] == -3 and q[b] == q[c] == 1:
            out["down"] = (a, b, c)
        if q[a] == -3 and q[b] == 1:
            out["antiup"] = (a, b)
    return out


def preparation(w, lead, group, tree):
    """Self-contained record of one archived group and its release tree."""
    rows = tree["nodes"]
    R = set(tree["R"])
    graph = nx.Graph(list(tree["edges"]))
    cross = [e for e in tree["edges"] if (e[0] in R) != (e[1] in R)]
    check(len(cross) == 1, "one bridge into R")
    g0, r0 = cross[0] if cross[0][1] in R else cross[0][::-1]
    check(g0 in group, "R attaches to a member")
    dr = nx.single_source_shortest_path_length(graph.subgraph(R), r0)
    dg = nx.single_source_shortest_path_length(graph, g0)
    depth = {h: dr[h] + 1 if h in R else -dg[h] for h in rows}
    q = w.e[:, 6]
    labels = {}
    for h in group:
        if q[h] == -3:
            labels[h] = 5
        else:
            check(q[h] == 1 and w.r[h, 0] == w.r[h, 1] == 1, "held positive single")
            labels[h] = shot_label(int(w.keys[h]))
            check(Q[labels[h]] == q[h], "sampler label carries the stored charge")
    edges = []
    for (u, v), (rank, i, s) in sorted(tree["edges"].items(), key=lambda t: (t[1][0], t[0])):
        tail, head = (u, v) if depth[u] < depth[v] else (v, u)
        check(depth[head] == depth[tail] + 1, "depth step")
        flux = int(w.e[i, s]) if i == tail else -int(w.e[i, s])
        check(flux == 0, "quiet bridge reads zero")
        edges.append(dict(rows=[w.start + tail, w.start + head], rank=rank, primary=flux))
    ranks = [e["rank"] for e in edges]
    # Audit m4: the other enrolled contacts of tree homes, for the alternative schedule reading.
    tree_pairs = {frozenset(e) for e in tree["edges"]}
    exterior, seen = [], set()
    for h in rows:
        for s in range(3):
            j = int(w.g[h, s])
            key = frozenset((h, j))
            if key in tree_pairs or key in seen:
                continue
            if w.edge(h, s) is None:
                continue  # abstained; complete neighbourhoods keep every neighbour in the window
            seen.add(key)
            exterior.append(dict(rows=[w.start + h, w.start + j], rank=int(w.ranks[h, s]),
                                 decision=int(w.r[h, 4 + s]) >> 4))
    return dict(
        lead=lead,
        window_start=w.start,
        members=[w.start + h for h in group],
        member_offsets=[int(w.keys[h]) for h in group],
        charges=[int(q[h]) for h in group],
        shot_labels=[labels[h] for h in group],
        homes=[w.start + h for h in rows],
        offsets=[int(w.keys[h]) for h in rows],
        R=[w.start + h for h in sorted(R)],
        branches=[[w.start + h for h in b] for b in tree["branches"]],
        attach=[w.start + g0, w.start + r0],
        depth=[depth[h] for h in rows],
        edges=edges,
        exterior_contacts=exterior,
        ranks_distinct=len(set(ranks)) == len(ranks),
        status="archived history",
        source_sha256=sha256(
            b"".join(buf[rows].tobytes() for buf in w.buffers.values())
        ).hexdigest(),
    )


def select(run, marks, regions):
    listed = {}
    for name, f in regions["windows"][0]["first"].items():
        rows = [c["rows"][0] for c in f["contacts"]] + [f["contacts"][-1]["rows"][1]]
        listed[name] = rows  # H, A, B, C(, D)
    wanted = {
        "up": tuple(listed["upper"][2:4]),
        "down": tuple(listed["lower"][1:4]),
        "antiup": tuple(listed["lower"][1:3]),
        "positive": tuple(listed["positive"][2:5]),
    }
    checked = Counter()
    first_index, first_candidate, witness = {}, {}, {}
    reasons = {lead: [Counter(), Counter()] for lead in LEADS}
    pool = {lead: ([], []) for lead in LEADS}
    reclassified = {lead: ([], []) for lead in LEADS}
    outside = Outside(run)
    windows = []
    for widx, (start, marker, published) in enumerate(
        zip((0, N - SIZE), marks["windows"], regions["windows"], strict=True)
    ):
        w = Window(run, start)
        hashes = {k: sha256(b.tobytes()).hexdigest() for k, b in w.buffers.items()}
        check(hashes == marker["input_sha256"], "window inputs")
        q = w.e[:, 6]
        traces = sha256()
        seen = {lead: set() for lead in LEADS}
        for route, homes in paths(w):
            pattern = q[homes[1:]].tolist()
            traces.update(
                np.array([len(homes), *(w.start + j for j in homes), *pattern], "<i4").tobytes()
            )
            for lead, group in groups_of(q, homes).items():
                key = frozenset(group)
                if key in seen[lead]:
                    continue
                seen[lead].add(key)
                checked[lead] += 1
                verdict, tree = eligibility(w, list(group), outside)
                reasons[lead][widx][verdict] += 1
                absolute = [w.start + h for h in group]
                if lead not in first_candidate:
                    first_candidate[lead] = dict(members=absolute, verdict=verdict)
                if widx == 0 and frozenset(absolute) == frozenset(wanted[lead]):
                    witness[lead] = dict(members=absolute, verdict=verdict, index=checked[lead])
                if verdict == "incomplete neighbourhood" and tree:
                    reclassified[lead][widx].append(
                        dict(members=absolute, index=checked[lead], bridges=tree["outside_vacant"]))
                if verdict != "eligible":
                    continue
                first_index.setdefault(lead, checked[lead])
                if len(pool[lead][widx]) < POOL[widx]:
                    prep = preparation(w, lead, group, tree)
                    prep["candidate_index"] = checked[lead]
                    prep["window"] = widx
                    pool[lead][widx].append(prep)
        check(traces.hexdigest() == published["paths_sha256"], "published path enumeration")
        windows.append(dict(first_row=start, input_sha256=hashes, paths_sha256=traces.hexdigest()))
    check(set(witness) == set(LEADS), "listed witnesses found")
    chosen, extended = {}, {}
    for lead in LEADS:
        first, second = pool[lead]
        check(len(first) == POOL[0] and len(second) == POOL[1], "eligible pools")
        chosen[lead] = first[:3] + second[:1]  # primary and the three placements fixed beforehand
        extended[lead] = first[1:] + second  # audit M2: the next eleven and the first six
    return dict(
        windows=windows,
        candidates_checked=dict(checked),
        first_eligible_index=first_index,
        first_candidate=first_candidate,
        listed_witness=witness,
        reasons={k: [dict(c) for c in v] for k, v in reasons.items()},
        outside_vacant_reclassified={k: [list(c) for c in v] for k, v in reclassified.items()},
    ), chosen, extended


# ---------------------------------------------------------------- releases on fresh copies


class Geometry:
    """Index form of a preparation: homes, oriented edges in priority order, depth, R."""

    def __init__(self, homes, edges, depth, R, members, distance):
        self.homes = list(homes)
        self.index = {h: n for n, h in enumerate(self.homes)}
        self.edges = [(self.index[a], self.index[b]) for a, b in edges]
        self.depth = np.array(depth, float)
        self.inR = np.array([h in set(R) for h in self.homes])
        self.members = [self.index[m] for m in members]
        self.distance = distance

    def release(self, labels, keep=None, field=0, schedule=None):
        word = [0] * len(self.homes)
        for m, lab, on in zip(self.members, labels, keep or [True] * len(labels)):
            if on:
                word[m] = lab
        flux = [int(f) for f in field] if np.ndim(field) else [field] * len(self.edges)
        return Release(self.edges, tuple(word), flux, schedule)


def tree_geometry(prep):
    graph = nx.Graph([tuple(e["rows"]) for e in prep["edges"]])
    dist = dict(nx.all_pairs_shortest_path_length(graph))
    homes = prep["homes"]
    D = np.array([[dist[a][b] for b in homes] for a in homes], float)
    return Geometry(homes, [e["rows"] for e in prep["edges"]], prep["depth"], prep["R"], prep["members"], D)


def chain_order(prep):
    """Members in chain order with the member attached to R last."""
    order = list(prep["members"])
    if order[0] == prep["attach"][0] and order[-1] != prep["attach"][0]:
        order.reverse()
    return order


def path_geometry(prep, shift=0, margin=MARGIN):
    order = chain_order(prep)
    k = len(order)
    L = 2 * margin + k + 1
    pos = {m: margin + shift + j for j, m in enumerate(order)}
    links = [(i, i + 1) for i in range(L - 1)]
    links = sorted(links, key=lambda e: (e[0] % 2, e[0]))  # supplied brickwork
    homes = list(range(L))
    R = [h for h in homes if h > margin + shift + k - 1]
    members = [pos[m] for m in prep["members"]]
    D = abs(np.subtract.outer(homes, homes)).astype(float)
    geo = Geometry(homes, links, homes, R, members, D)
    return geo, order


def occupied(words):
    return np.array([[lab != 0 for lab in w] for w in words])


def readings(geo, dist, n_members):
    """Joint arrival, span and centre distributions for one joint release."""
    occ = occupied(dist["words"])
    allin = (occ & geo.inR).sum(axis=1) == n_members
    span = np.zeros(len(occ))
    centre = np.zeros(len(occ))
    for n, row in enumerate(occ):
        at = np.flatnonzero(row)
        span[n] = geo.distance[np.ix_(at, at)].max()
        centre[n] = geo.depth[at].mean()
    return allin, span, centre


def distribution(prob, values):
    out = {}
    for v in np.unique(np.round(values, 9)):
        out[repr(float(v))] = float(prob[np.isclose(values, v, atol=1e-9)].sum())
    return out


def analyse(geo, labels, charges, field=0, full=True, price_on=True, schedule=None):
    """Joint release, independent members and the parked blank on one geometry."""
    k = len(labels)
    joint = geo.release(labels, field=field, schedule=schedule)
    pj = joint.run(price_on=price_on)
    allin, span, centre = readings(geo, dict(words=joint.words), k)
    PJ = pj @ allin
    singles = []
    for i in range(k):
        keep = [j == i for j in range(k)]
        rel = geo.release(labels, keep=keep, field=field, schedule=schedule)
        prob = rel.run(price_on=price_on)
        where = np.array([next(n for n, lab in enumerate(w) if lab) for w in rel.words])
        pos = np.zeros((COUNTS + 1, len(geo.homes)))
        for n in range(COUNTS + 1):
            np.add.at(pos[n], where, prob[n])
        singles.append(dict(pos=pos, price=prob @ rel.price, rel=rel, prob=prob))
    Pi = np.array([s["pos"] @ geo.inR for s in singles])
    PI = Pi.prod(axis=0)
    parked = joint.run(parked=True, price_on=price_on)
    out = dict(
        PJ=PJ,
        PI=PI,
        Pi=Pi,
        delta=PJ - PI,
        parked_PJ=parked @ allin,
        parked_launch=parked[:, joint.launch],
        words=len(joint.words),
        layers=[list(x) for x in joint.layers],
        price_joint=pj @ joint.price,
        price_independent=sum(s["price"] for s in singles),
        price_parked=parked @ joint.price,
    )
    if not full:
        return out, joint, singles
    r0 = span[joint.launch]
    x0 = centre[joint.launch]
    rho_j = np.sqrt(pj @ (span - r0) ** 2)
    # Independent members: product of single-member positions, coincidences allowed.
    homes = range(len(geo.homes))
    rho_i, sig_i, span_i, centre_i = [], [], [], []
    for n in range(COUNTS + 1):
        acc_s, acc_c = Counter(), Counter()
        for combo in product(homes, repeat=k):
            p = np.prod([singles[i]["pos"][n][h] for i, h in enumerate(combo)])
            if p < 1e-15:
                continue
            at = list(combo)
            acc_s[float(geo.distance[np.ix_(at, at)].max())] += p
            acc_c[round(float(geo.depth[at].mean()), 9)] += p
        rho_i.append(np.sqrt(sum(p * (r - r0) ** 2 for r, p in acc_s.items())))
        sig_i.append(np.sqrt(sum(p * (c - x0) ** 2 for c, p in acc_c.items())))
        span_i.append({repr(r): p for r, p in sorted(acc_s.items())})
        centre_i.append({repr(c - x0): p for c, p in sorted(acc_c.items())})
    out.update(
        r0=float(r0),
        rho_joint=rho_j,
        rho_independent=np.array(rho_i),
        centre_rms_joint=np.sqrt(pj @ (centre - x0) ** 2),
        centre_rms_independent=np.array(sig_i),
        span_joint=[distribution(pj[n], span) for n in range(COUNTS + 1)],
        span_independent=span_i,
        centre_joint=[distribution(pj[n], centre - x0) for n in range(COUNTS + 1)],
        centre_independent=centre_i,
        compact_joint=pj @ (span <= r0),
    )
    return out, joint, singles


def mean_window(x):
    return float(np.mean([x[n] for n in WINDOW]))


def colour_patterns(labels, charges):
    """Representatives of each colour-sharing pattern and their multiplicities."""
    colours = [i for i, q in enumerate(charges) if q == 1]
    counts = Counter()
    for assign in product((1, 2, 3), repeat=len(colours)):
        seen, canon = {}, []
        for a in assign:
            seen.setdefault(a, len(seen) + 1)
            canon.append(seen[a])
        counts[tuple(canon)] += 1
    out = []
    for canon, mult in sorted(counts.items()):
        lab = list(labels)
        for i, c in zip(colours, canon):
            lab[i] = c
        out.append((canon, mult, lab))
    total = 3 ** len(colours)
    return out, total


def first_contact(geo, member_index, label, field):
    """First isolated contact of a lone member with a vacancy and the registered closed form."""
    labels = [label]
    rel = Release(
        geo.edges,
        tuple(label if h == geo.members[member_index] else 0 for h in range(len(geo.homes))),
        [field] * len(geo.edges),
    )
    home = geo.members[member_index]
    for l, layer in enumerate(rel.layers):
        hit = [k for k in layer if home in geo.edges[k]]
        if hit:
            break
    k = hit[0]
    tail, head = geo.edges[k]
    other = head if tail == home else tail
    q = Q[label]
    after = field - q if tail == home else field + q
    d = (after**2 - field**2) / 216
    w = np.sqrt(G * G + d * d)
    closed = float((G * np.sin(w) / w) ** 2)
    prob = rel.run(n=l + 1)[l + 1]
    engine = float(sum(p for word, p in zip(rel.words, prob) if word[other] == label))
    del labels
    return dict(count=l + 1, edge=[int(tail), int(head)], engine=engine, closed=closed)


def summarize(res):
    keep = ("PJ", "PI", "delta", "parked_PJ", "parked_launch")
    out = {k: np.round(res[k], 12).tolist() for k in keep if k in res}
    out["Pi"] = np.round(res["Pi"], 12).tolist()
    out["window_mean_delta"] = round(mean_window(res["delta"]), 12)
    out["window_mean_PJ"] = round(mean_window(res["PJ"]), 12)
    out["window_mean_PI"] = round(mean_window(res["PI"]), 12)
    out["late_max_delta"] = round(float(max(res["delta"][n] for n in LATE)), 12)
    if "rho_joint" in res:
        out["rho_joint"] = np.round(res["rho_joint"], 12).tolist()
        out["rho_independent"] = np.round(res["rho_independent"], 12).tolist()
        out["window_mean_rho_joint"] = round(mean_window(res["rho_joint"]), 12)
        out["window_mean_rho_independent"] = round(mean_window(res["rho_independent"]), 12)
    return out


def tree_study(prep):
    geo = tree_geometry(prep)
    labels, charges = prep["shot_labels"], prep["charges"]
    res, joint, singles = analyse(geo, labels, charges)
    patterns, total = colour_patterns(labels, charges)
    classes, mix_delta, mix_PJ = [], np.zeros(COUNTS + 1), np.zeros(COUNTS + 1)
    mix_off_delta, mix_off_PJ = np.zeros(COUNTS + 1), np.zeros(COUNTS + 1)
    shot_canon = None
    for canon, mult, lab in patterns:
        r, _, _ = analyse(geo, lab, charges, full=False)
        r_off, _, _ = analyse(geo, lab, charges, full=False, price_on=False)
        classes.append(dict(pattern=list(canon), weight=mult / total, labels=lab,
                            PJ=np.round(r["PJ"], 12).tolist(),
                            window_mean_delta=round(mean_window(r["delta"]), 12),
                            price_off_PJ=np.round(r_off["PJ"], 12).tolist()))
        mix_delta += mult / total * r["delta"]
        mix_PJ += mult / total * r["PJ"]
        mix_off_delta += mult / total * r_off["delta"]
        mix_off_PJ += mult / total * r_off["PJ"]
        if np.allclose(r["PJ"], res["PJ"], atol=1e-12, rtol=0) and shot_canon is None:
            shot_canon = list(canon)
    check(shot_canon is not None, "shot labels fall in one colour pattern")
    # Audit M1: the same release with the electric price omitted (supplied background).
    off, _, _ = analyse(geo, labels, charges, full=False, price_on=False)
    electric = res["delta"] - off["delta"]
    excess = res["PJ"] - off["PJ"]
    mix_excess = mix_PJ - mix_off_PJ
    price_off = dict(
        PJ=np.round(off["PJ"], 12).tolist(),
        PI=np.round(off["PI"], 12).tolist(),
        delta=np.round(off["delta"], 12).tolist(),
        window_mean_PJ=round(mean_window(off["PJ"]), 12),
        window_mean_PI=round(mean_window(off["PI"]), 12),
        window_mean_delta=round(mean_window(off["delta"]), 12),
        late_max_delta=round(float(max(off["delta"][n] for n in LATE)), 12),
        mixture_delta=np.round(mix_off_delta, 12).tolist(),
        mixture_window_mean_delta=round(mean_window(mix_off_delta), 12),
        electric_part=np.round(electric, 12).tolist(),
        electric_part_window_mean=round(mean_window(electric), 12),
        background=dict(
            definition="P_J - P_J,off: the joint release against the same joint release with "
            "the electric price omitted, which keeps exchange, exclusion and schedule.",
            excess=np.round(excess, 12).tolist(),
            window_mean=round(mean_window(excess), 12),
            mixture_window_mean=round(mean_window(mix_excess), 12),
            C1_statistic_reaches_threshold=bool(
                mean_window(excess) >= 0.05 and mean_window(mix_excess) >= 0.05),
        ),
    )
    control = {}
    for F in (FIELD, -FIELD):
        rF, _, _ = analyse(geo, labels, charges, field=F, full=False)
        contacts = [first_contact(geo, i, labels[i], F) for i in range(len(labels))]
        control[str(F)] = dict(
            window_mean_delta=round(mean_window(rF["delta"]), 12),
            PJ=np.round(rF["PJ"], 12).tolist(),
            PI=np.round(rF["PI"], 12).tolist(),
            first_contacts=contacts,
        )
    zero_contacts = [first_contact(geo, i, labels[i], 0) for i in range(len(labels))]
    summary = summarize(res)
    summary.update(
        words=res["words"],
        layers=res["layers"],
        r0=res["r0"],
        compact_joint=np.round(res["compact_joint"], 12).tolist(),
        centre_rms_joint=np.round(res["centre_rms_joint"], 12).tolist(),
        centre_rms_independent=np.round(res["centre_rms_independent"], 12).tolist(),
        span_joint=res["span_joint"],
        span_independent=res["span_independent"],
        centre_joint=res["centre_joint"],
        centre_independent=res["centre_independent"],
        colour_classes=classes,
        shot_pattern=shot_canon,
        mixture=dict(PJ=np.round(mix_PJ, 12).tolist(), delta=np.round(mix_delta, 12).tolist(),
                     window_mean_delta=round(mean_window(mix_delta), 12)),
        positive_control=control,
        zero_field_first_contacts=zero_contacts,
        price_joint=np.round(res["price_joint"], 12).tolist(),
        price_independent=np.round(res["price_independent"], 12).tolist(),
        price_parked=np.round(res["price_parked"], 12).tolist(),
        price_off=price_off,
    )
    return summary


def placement_study(prep):
    """Joint arrival on a further archived placement, with the price-off background."""
    geo = tree_geometry(prep)
    res, _, _ = analyse(geo, prep["shot_labels"], prep["charges"])
    off, _, _ = analyse(geo, prep["shot_labels"], prep["charges"], full=False, price_on=False)
    out = summarize(res)
    out.update(
        candidate_index=prep["candidate_index"],
        window=prep["window"],
        words=res["words"],
        price_off_delta=np.round(off["delta"], 12).tolist(),
        price_off_window_mean_delta=round(mean_window(off["delta"]), 12),
        price_off_late_max_delta=round(float(max(off["delta"][n] for n in LATE)), 12),
    )
    return out


def extended_study(prep):
    """Audit M2: joint arrival at every count on a further eligible group (no criterion)."""
    geo = tree_geometry(prep)
    res, _, _ = analyse(geo, prep["shot_labels"], prep["charges"], full=False)
    off, _, _ = analyse(geo, prep["shot_labels"], prep["charges"], full=False, price_on=False)
    return dict(
        candidate_index=prep["candidate_index"],
        window=prep["window"],
        members=prep["members"],
        homes=len(prep["homes"]),
        receiver_homes=len(prep["R"]),
        words=res["words"],
        PJ=np.round(res["PJ"], 12).tolist(),
        PI=np.round(res["PI"], 12).tolist(),
        delta=np.round(res["delta"], 12).tolist(),
        window_mean_delta=round(mean_window(res["delta"]), 12),
        late_max_delta=round(float(max(res["delta"][n] for n in LATE)), 12),
        price_off_delta=np.round(off["delta"], 12).tolist(),
        price_off_window_mean_delta=round(mean_window(off["delta"]), 12),
        price_off_late_max_delta=round(float(max(off["delta"][n] for n in LATE)), 12),
    )


# ---------------------------------------------------------------- supplied fields and schedule


def field_sweep(prep):
    """Audit m3: window-mean excess under supplied uniform and random link fields."""
    geo = tree_geometry(prep)
    labels, charges = prep["shot_labels"], prep["charges"]
    uniform = {}
    for F in SWEEP:
        r, _, _ = analyse(geo, labels, charges, field=F, full=False)
        uniform[str(F)] = round(mean_window(r["delta"]), 12)
    rng = np.random.default_rng(SEED)
    rand = []
    for _ in range(RANDOM_FIELDS):
        f = rng.integers(-27, 28, size=len(geo.edges)).tolist()
        r, _, _ = analyse(geo, labels, charges, field=f, full=False)
        rand.append(dict(field=f, window_mean_delta=round(mean_window(r["delta"]), 12)))
    values = list(uniform.values())
    rvals = [x["window_mean_delta"] for x in rand]
    top = max(uniform, key=lambda F: (uniform[F], -abs(int(F))))
    return dict(
        uniform=uniform,
        uniform_min=min(values),
        uniform_max=max(values),
        uniform_argmax=int(top),
        random=rand,
        random_min=min(rvals),
        random_max=max(rvals),
        all_below_threshold=bool(max(values + rvals) < 0.05),
    )


def alternative_schedule(prep):
    """Audit m4: exterior enrolled contacts of tree homes keep their priority slots as waits."""
    contacts = [(e["rank"], 0, k, tuple(e["rows"])) for k, e in enumerate(prep["edges"])]
    contacts += [(c["rank"], 1, k, tuple(c["rows"])) for k, c in enumerate(prep["exterior_contacts"])]
    ready, groups = {}, []
    for rank, kind, k, (a, b) in sorted(contacts):
        layer = max(ready.get(a, 0), ready.get(b, 0))
        while len(groups) <= layer:
            groups.append([])
        if kind == 0:
            groups[layer].append(k)
        ready[a] = ready[b] = layer + 1
    return [tuple(g) for g in groups]


def schedule_study(prep):
    geo = tree_geometry(prep)
    sched = alternative_schedule(prep)
    res, _, _ = analyse(geo, prep["shot_labels"], prep["charges"], full=False, schedule=sched)
    return dict(
        candidate_index=prep["candidate_index"],
        schedule=[list(x) for x in sched],
        exterior_contacts=len(prep["exterior_contacts"]),
        delta=np.round(res["delta"], 12).tolist(),
        window_mean_delta=round(mean_window(res["delta"]), 12),
        max_delta=round(float(np.max(res["delta"])), 12),
    )


# ---------------------------------------------------------------- positive control of the group reader


def tail_sides(geo):
    """Homes on the tail side of every oriented tree edge."""
    out = []
    for a, b in geo.edges:
        graph = nx.Graph(geo.edges)
        graph.add_nodes_from(range(len(geo.homes)))
        graph.remove_edge(a, b)
        out.append(sorted(nx.node_connected_component(graph, a)))
    return out


def carrier_line(prep):
    """Members in chain order, then the longest line inside R from its attaching home."""
    graph = nx.Graph([tuple(e["rows"]) for e in prep["edges"]])
    order = chain_order(prep)
    k = len(order)
    R = set(prep["R"])
    r0 = prep["attach"][1]
    inside = graph.subgraph(R)
    lines = [nx.shortest_path(inside, r0, h) for h in sorted(R)]
    line_R = min(lines, key=lambda p: (-len(p), p))[:k]
    check(len(line_R) == k, "a line of k homes inside R")
    line = order + line_R
    check(all(graph.has_edge(a, b) for a, b in zip(line, line[1:])), "carrier line on tree bridges")
    return order, line


def carrier(prep, PI):
    """Supplied rigid carrier: the whole group moves one home along the line per contact at its
    front, with the exchange amplitude g of the law, and pays the law's electric price."""
    geo = tree_geometry(prep)
    order, line = carrier_line(prep)
    k = len(order)
    labels = dict(zip(prep["members"], prep["shot_labels"]))
    sides = tail_sides(geo)
    layer_of = {e: n for n, layer in enumerate(layers(geo.edges)) for e in layer}
    period = len(layers(geo.edges))

    def charges(j):
        q = np.zeros(len(geo.homes))
        for i, m in enumerate(order):
            q[geo.index[line[j + i]]] = Q[labels[m]]
        return q

    q0 = charges(0)
    price = []
    for j in range(k + 1):
        dq = charges(j) - q0
        flux = np.array([dq[s].sum() for s in sides])
        price.append(float(flux @ flux / 108))
    price = np.array(price)
    moves = []
    for t in range(k):
        a, b = geo.index[line[t + k - 1]], geo.index[line[t + k]]
        e = next(n for n, (u, v) in enumerate(geo.edges) if {u, v} == {a, b})
        moves.append(dict(positions=[t, t + 1], front=[line[t + k - 1], line[t + k]], layer=layer_of[e]))
    steps = []
    for layer in range(period):
        H = np.diag(price).astype(complex)
        for mv in moves:
            if mv["layer"] == layer:
                a, b = mv["positions"]
                H[a, a] += G
                H[b, b] += G
                H[a, b] -= G
                H[b, a] -= G
        steps.append(expm(-1j * H))
    psi = np.zeros(k + 1, complex)
    psi[0] = 1
    P = [0.0]
    for c in range(COUNTS):
        psi = steps[c % period] @ psi
        check(abs(np.vdot(psi, psi) - 1) < 1e-12, "carrier norm")
        P.append(float(abs(psi[k]) ** 2))
    P = np.array(P)
    delta = P - np.asarray(PI)
    return dict(
        line=line,
        moves=moves,
        price=np.round(price, 12).tolist(),
        PJ=np.round(P, 12).tolist(),
        delta=np.round(delta, 12).tolist(),
        window_mean_PJ=round(mean_window(P), 12),
        window_mean_delta=round(mean_window(delta), 12),
        rho_joint="0 by construction",
        reaches_C1_threshold=bool(mean_window(delta) >= 0.05),
    )


def bound_release(prep, U, PI, rho_I):
    """Supplied attraction U per adjacent pair of members, added to the law's generator."""
    geo = tree_geometry(prep)
    labels = prep["shot_labels"]
    k = len(labels)
    joint = geo.release(labels)
    n = len(joint.words)
    occ = occupied(joint.words)
    bonds = np.array([sum(bool(o[a] and o[b]) for a, b in geo.edges) for o in occ], float)
    diag = joint.price - U * bonds
    steps = []
    for layer in joint.layers:
        H = np.diag(diag).astype(complex)
        for e in layer:
            p = joint.perm[e]
            H[np.arange(n), np.arange(n)] += G
            H[p, np.arange(n)] -= G
        steps.append(expm(-1j * H))
    psi = np.zeros(n, complex)
    psi[joint.launch] = 1
    prob = [abs(psi) ** 2]
    for c in range(COUNTS):
        psi = steps[c % len(steps)] @ psi
        prob.append(abs(psi) ** 2)
    prob = np.array(prob)
    check(np.max(abs(prob.sum(axis=1) - 1)) < 1e-12, "bound norm")
    allin, span, _ = readings(geo, dict(words=joint.words), k)
    PJ = prob @ allin
    r0 = span[joint.launch]
    rho = np.sqrt(prob @ (span - r0) ** 2)
    delta = PJ - np.asarray(PI)
    return dict(
        U=U,
        PJ=np.round(PJ, 12).tolist(),
        delta=np.round(delta, 12).tolist(),
        rho_joint=np.round(rho, 12).tolist(),
        window_mean_delta=round(mean_window(delta), 12),
        window_mean_rho_joint=round(mean_window(rho), 12),
        rho_ratio=round(mean_window(rho) / mean_window(rho_I), 12),
        kept_compact=np.round(prob @ (span <= r0), 12).tolist(),
        reaches_C1_threshold=bool(mean_window(delta) >= 0.05),
        reaches_C2_threshold=bool(mean_window(rho) <= 0.9 * mean_window(rho_I)),
    ), prob


def reader_control(prep, primary):
    """Audit M3: could this reader return a pass for a bound group? Supplied groups only."""
    PI, rho_I = primary["PI"], primary["rho_independent"]
    zero, _ = bound_release(prep, 0.0, PI, rho_I)
    check(np.max(abs(np.array(zero["PJ"]) - np.array(primary["PJ"]))) < 1e-11,
          "dense generator reproduces the layered blocks")
    return dict(
        carrier=carrier(prep, PI),
        attraction=[bound_release(prep, U, PI, rho_I)[0] for U in BINDING],
    )


# ---------------------------------------------------------------- supplied path


def slope(y, start=4):
    n = np.arange(start, COUNTS + 1)
    v = np.asarray(y)[start:]
    return float(np.polyfit(n, v, 1)[0])


def path_study(prep, shift=0, labels=None):
    geo, order = path_geometry(prep, shift)
    labels = labels or prep["shot_labels"]
    charges = prep["charges"]
    res, joint, singles = analyse(geo, labels, charges, full=False)
    k = len(labels)
    allin, span, centre = readings(geo, dict(words=joint.words), k)
    pj = joint.run()
    r0, x0 = span[joint.launch], centre[joint.launch]
    rho_j = np.sqrt(pj @ (span - r0) ** 2)
    sig_j = np.sqrt(pj @ (centre - x0) ** 2)
    # Separated control: far-apart launches factorize into single-member releases.
    disp = []
    for i, s in enumerate(singles):
        start = geo.members[i]
        disp.append({n: {h - start: s["pos"][n][h] for h in range(len(geo.homes)) if s["pos"][n][h] > 1e-16}
                     for n in range(COUNTS + 1)})
    ends = [order.index(m) for m in prep["members"]]
    first = ends.index(0)
    last = ends.index(k - 1)
    rho_s, sig_s, kept_s, single_rms = [], [], [], []
    for n in range(COUNTS + 1):
        e2 = sum(pa * pb * (b - a) ** 2 for a, pa in disp[first][n].items() for b, pb in disp[last][n].items())
        rho_s.append(np.sqrt(e2))
        kept_s.append(sum(pa * pb for a, pa in disp[first][n].items() for b, pb in disp[last][n].items() if a == b))
        means = [sum(p * d for d, p in disp[i][n].items()) for i in range(k)]
        varis = [sum(p * d * d for d, p in disp[i][n].items()) - means[i] ** 2 for i in range(k)]
        sig_s.append(np.sqrt(sum(varis) / k**2 + (sum(means) / k) ** 2))
        single_rms.append(np.mean([np.sqrt(sum(p * d * d for d, p in disp[i][n].items())) for i in range(k)]))
    rho_s, sig_s = np.array(rho_s), np.array(sig_s)
    out = summarize(res)
    out.update(
        homes=len(geo.homes),
        members_at=[int(x) for x in geo.members],
        order=order,
        receiver_from=int(min(np.flatnonzero(geo.inR))),
        words=res["words"],
        rho_joint=np.round(rho_j, 12).tolist(),
        rho_separated=np.round(rho_s, 12).tolist(),
        window_mean_rho_joint=round(mean_window(rho_j), 12),
        window_mean_rho_separated=round(mean_window(rho_s), 12),
        kept_spacing_joint=np.round(pj @ (span == r0), 12).tolist(),
        kept_spacing_separated=np.round(kept_s, 12).tolist(),
        centre_rms_joint=np.round(sig_j, 12).tolist(),
        centre_rms_separated=np.round(sig_s, 12).tolist(),
        cone=dict(
            centre_joint=slope(sig_j), centre_independent=slope(sig_s),
            relative_joint=slope(rho_j), relative_separated=slope(rho_s),
            single=slope(single_rms),
        ),
        span_joint=[distribution(pj[n], span) for n in range(COUNTS + 1)],
        centre_joint=[distribution(pj[n], centre - x0) for n in range(COUNTS + 1)],
        price_joint=np.round(res["price_joint"], 12).tolist(),
        price_independent=np.round(res["price_independent"], 12).tolist(),
        price_parked=np.round(res["price_parked"], 12).tolist(),
    )
    out["string"] = static_string(geo, labels, charges)
    return out


def static_string(geo, labels, charges):
    """Gauss price with each charge anchored at its launch home: translation and separation."""
    k = len(labels)
    start = list(geo.members)
    order = np.argsort(start)
    q0 = np.zeros(len(geo.homes))
    for m, c in zip(start, charges):
        q0[m] += c

    def price(places):
        q = np.zeros(len(geo.homes))
        for m, c in zip(places, charges):
            q[m] += c
        E = np.cumsum(q - q0)[:-1]
        return float(E @ E / 108)

    trans, sep = [], []
    for d in range(7):
        trans.append(price([m + d for m in start]))
        places = list(start)
        places[order[0]] -= d
        places[order[-1]] += d
        sep.append(price(places))
    # Audit m1: report the exact series. A least-squares slope is no per-link price.
    outer = (charges[order[0]], charges[order[-1]])
    return dict(translate=trans, separate=sep,
                translate_x108=[round(x * 108) for x in trans],
                separate_x108=[round(x * 108) for x in sep],
                translate_last_step=trans[-1] - trans[-2],
                net_charge_squared_per_link=sum(charges) ** 2 / 108,
                separate_step=sep[1] - sep[0],
                outer_charges_squared_per_step=(outer[0] ** 2 + outer[1] ** 2) / 108,
                slope_translate=float(np.polyfit(range(7), trans, 1)[0]),
                slope_separate=float(np.polyfit(range(7), sep, 1)[0]),
                note="Each charge's string runs back to its own launch home by construction of "
                "the supplied fixed exterior. The least-squares slopes are fits over d = 0..6.")


# ---------------------------------------------------------------- spectral check on a ring


def circular(a, b):
    d = np.mod(a - b, 2 * pi)
    return np.minimum(d, 2 * pi - d)


def ring_layer(psi, L, parity):
    """One layer of the exchange term alone on a supplied ring of L homes (L even).
    psi[..., x1, x2] is the amplitude of member 1 at x1 and member 2 at x2. Every home lies on
    one active link. A member beside a vacancy takes the law's two-by-two block; two members on
    one link exchange through the same block. Identical labels are the symmetric sector."""
    c, s, z = np.cos(G), np.sin(G), np.exp(-1j * G)
    a = np.arange(parity, L, 2)
    p = np.arange(L)
    p[a], p[(a + 1) % L] = (a + 1) % L, a
    x = np.arange(L)
    new = z * z * (c * c * psi + 1j * s * c * (psi[..., p, :] + psi[..., :, p])
                   - s * s * psi[..., p, :][..., :, p])
    new[..., x, p] = z * (c * psi[..., x, p] + 1j * s * psi[..., p, x])
    new[..., x, x] = 0
    return new


def ring_distance(L):
    d = abs(np.subtract.outer(np.arange(L), np.arange(L)))
    return np.minimum(d, L - d)


def continuum_arcs(K):
    """Exact arcs of the two-member continuum at total quasimomentum K (per two homes).
    Single-member bands: cos(phi) = cos^2 g - sin^2 g cos k, quasienergy 2g -/+ phi."""
    k = 2 * pi * np.arange(FINE) / FINE
    phi_a = np.arccos(np.cos(G) ** 2 - np.sin(G) ** 2 * np.cos(k))
    phi_b = np.arccos(np.cos(G) ** 2 - np.sin(G) ** 2 * np.cos(K - k))
    arcs = []
    for sa in (-1, 1):
        for sb in (-1, 1):
            f = 4 * G + sa * phi_a + sb * phi_b
            arcs.append((float(f.min()), float(f.max())))
    return arcs


def continuum_gap(eps, arcs):
    best = np.inf
    for lo, hi in arcs:
        if np.mod(eps - lo, 2 * pi) <= hi - lo + 1e-12:
            return 0.0
        best = min(best, float(circular(eps, lo)), float(circular(eps, hi)))
    return best


def ring_launches(L):
    out = {}
    for name, x in (("even", 0), ("odd", 1)):
        one = np.zeros((L, L))
        one[x, x + 1] = 1
        both = np.zeros((L, L))
        both[x, x + 1] = both[x + 1, x] = 1 / np.sqrt(2)
        out[("distinct", name)], out[("identical", name)] = one, both
    return out


def ring_spectrum(L):
    """Eigenphases of the one-period exchange unitary per total quasimomentum block, with the
    distance of each level from the continuum, its relative-coordinate weight within distances
    1 and 3, and the weight of the adjacent launches on it."""
    M = L // 2
    reps = [(x, (x + r) % L) for x in (0, 1) for r in range(1, L)]
    jj = np.arange(M)
    dist = ring_distance(L)
    launches = ring_launches(L)
    levels = []
    for m in range(M):
        K = 2 * pi * m / M
        basis = np.zeros((len(reps), L, L), complex)
        for n, (a, b) in enumerate(reps):
            basis[n, (a + 2 * jj) % L, (b + 2 * jj) % L] = np.exp(-1j * K * jj) / np.sqrt(M)
        moved = ring_layer(ring_layer(basis, L, 0), L, 1)
        flat = basis.reshape(len(reps), -1)
        B = flat.conj() @ moved.reshape(len(reps), -1).T
        check(np.allclose(B.conj().T @ B, np.eye(len(reps)), atol=1e-12), "unitary block")
        X = flat.conj() @ basis.transpose(0, 2, 1).reshape(len(reps), -1).T
        arcs = continuum_arcs(K)
        for sector, sign in (("symmetric", 1), ("antisymmetric", -1)):
            P = (np.eye(len(reps)) + sign * X) / 2
            vals, vecs = np.linalg.eigh((P + P.conj().T) / 2)
            S = vecs[:, vals > 0.5]
            T, Z = schur(S.conj().T @ B @ S, output="complex")
            check(np.allclose(T, np.diag(np.diag(T)), atol=1e-10), "normal block")
            eps = np.mod(-np.angle(np.diag(T)), 2 * pi)
            V = ((S @ Z).T @ flat).reshape(-1, L, L)
            for j, e in enumerate(eps):
                p = abs(V[j]) ** 2
                levels.append(dict(
                    m=m, sector=sector, eps=float(e), gap=continuum_gap(e, arcs),
                    near1=float(p[dist <= 1].sum()), near3=float(p[dist <= 3].sum()),
                    weight={f"{kind}_{name}": float(abs(np.vdot(launch, V[j])) ** 2)
                            for (kind, name), launch in launches.items()},
                ))
    return levels


def spectral_summary(levels, kind, sector):
    rows = [r for r in levels if r["sector"] == sector]
    keys = (f"{kind}_even", f"{kind}_odd")

    def weight(sel):
        return {key.split("_")[1]: round(sum(r["weight"][key] for r in sel), 9) for key in keys}

    per_margin = {}
    for margin in MARGINS:
        out = [r for r in rows if r["gap"] > margin]
        loc = [r for r in rows if r["gap"] <= margin and r["near3"] > 0.5]
        per_margin[str(margin)] = dict(
            outside=len(out),
            outside_blocks=sorted({r["m"] for r in out}),
            outside_weight=weight(out),
            localized_inside=len(loc),
            localized_inside_weight=weight(loc),
            bound_weight=weight(out + loc),
        )
    # Degenerate pairs inside one block whose class depends on the basis chosen for them.
    split = 0
    for m in {r["m"] for r in rows}:
        block = sorted((r for r in rows if r["m"] == m), key=lambda r: r["eps"])
        for a, b in zip(block, block[1:]):
            if circular(a["eps"], b["eps"]) < 1e-9 and (a["near3"] > 0.5) != (b["near3"] > 0.5):
                split += 1
    loc_all = [r for r in rows if r["near3"] > 0.5]
    return dict(
        levels=len(rows),
        per_margin=per_margin,
        localized_all=dict(count=len(loc_all), weight=weight(loc_all)),
        degenerate_pairs_split_by_class=split,
    )


def ring_dynamics(L, kind, counts):
    """Adjacent launch at rest on a supplied ring, exchange only: relative distance by count."""
    dist = ring_distance(L)
    out = {}
    for name, launch in ((n, v) for (k, n), v in ring_launches(L).items() if k == kind):
        psi = launch.astype(complex)
        near1, near3 = [], []
        for n in range(counts + 1):
            if n:
                psi = ring_layer(psi, L, (n - 1) % 2)
            p = abs(psi) ** 2
            check(abs(p.sum() - 1) < 1e-12, "ring norm")
            near1.append(float(p[dist <= 1].sum()))
            near3.append(float(p[dist <= 3].sum()))
        out[name] = dict(
            near1=np.round(near1, 12).tolist(),
            near3=np.round(near3, 12).tolist(),
            mean_near1=round(float(np.mean([near1[n] for n in DYNAMIC["average"]])), 12),
            mean_near3=round(float(np.mean([near3[n] for n in DYNAMIC["average"]])), 12),
        )
    return out


def spectral_study():
    rings = {}
    for L in RINGS:
        levels = ring_spectrum(L)
        rings[str(L)] = dict(
            identical=spectral_summary(levels, "identical", "symmetric"),
            distinct_symmetric=spectral_summary(levels, "distinct", "symmetric"),
            distinct_antisymmetric=spectral_summary(levels, "distinct", "antisymmetric"),
        )
        check(rings[str(L)]["identical"]["per_margin"]["0.01"]["outside"]
              == rings[str(L)]["distinct_symmetric"]["per_margin"]["0.01"]["outside"], "same sector")
    dynamic = {kind: ring_dynamics(DYNAMIC["ring"], kind, DYNAMIC["counts"])
               for kind in ("identical", "distinct")}
    return dict(
        rings=rings,
        margins=list(MARGINS),
        localized="relative-coordinate weight within distance 3 above 0.5",
        dynamic=dict(ring=DYNAMIC["ring"], counts=DYNAMIC["counts"],
                     averaged_over_counts=[DYNAMIC["average"][0], DYNAMIC["average"][-1]], **dynamic),
    )


# ---------------------------------------------------------------- criteria


def verdicts(primary, path, blank_ok, control_ok):
    c1 = primary["window_mean_delta"] >= 0.05 and primary["mixture"]["window_mean_delta"] >= 0.05
    c2 = primary["window_mean_rho_joint"] <= 0.9 * primary["window_mean_rho_independent"]
    c3 = path["window_mean_rho_joint"] <= 0.9 * path["window_mean_rho_separated"]
    c4 = blank_ok and control_ok
    return dict(C1=bool(c1), C2=bool(c2), C3=bool(c3), C4=bool(c4),
                receiver=bool(c1 and c2 and c3 and c4), controlled=bool(c1 and c4))


LEVELS = dict(
    substrate="Level 1: protected defects of the simulated screen, its labels, repairs, links and "
    "cells, read directly or through supplied probes.",
    effective_field="Level 2a: an effective field reading that named observers record and compare.",
    consensus_geometry="Level 2b: causal-set geometry and 4D spacetime from observer consensus.",
)


SCOPES = {
    "one observer": "The record of one home.",
    "several observers": "Records of several homes, each read on its own and then compared.",
    "shared record": "Events that the observers' records agree happened.",
}
STATUSES = {
    "archived history": "Read from the archived run.",
    "prepared follow-up": "Calculated on a fresh copy prepared from the archive, with any "
    "supplied piece named beside it. Predicted, not recorded.",
    "declared code": "Fixed by the declared law or a supplied construction, without a release.",
}
SEVERAL = "several observers"


def tag(block, level, scope, status, **notes):
    block.update(level=level, scope=scope, status=status, **notes)
    return block


def annotate(result):
    """Name the level, scope and status of every reading. No conclusion crosses levels
    without a stated link."""
    result.update(levels=LEVELS, scopes=SCOPES, statuses=STATUSES)
    tag(result["selection"], "substrate", SEVERAL, "archived history", scope_note=(
        "Loads and charges are each home's own record. Bridge enrolment, decision and rank are "
        "read from both end homes' rows, which agree on every bridge used."))
    spec = result["spectral"]
    tag(spec, "substrate", SEVERAL, "declared code",
        note="Spectrum of the declared exchange term alone on a supplied ring.")
    for ring in spec["rings"].values():
        for block in ring.values():
            tag(block, "substrate", SEVERAL, "declared code")
    tag(spec["dynamic"], "substrate", SEVERAL, "prepared follow-up",
        supplied="ring, launch at rest, electric price omitted")
    for block in result["leads"].values():
        prep = block["preparations"][0]
        primary = block["primary"]
        tag(primary, "substrate", SEVERAL, "prepared follow-up",
            level_note="Occupancy of R, span and centre of the released members on fresh copies.",
            scope_note="P_J needs the records of the R homes; spans and centres need every tree home.")
        tag(primary["mixture"], "substrate", SEVERAL, "prepared follow-up")
        for c in primary["colour_classes"]:
            tag(c, "substrate", SEVERAL, "prepared follow-up")
        for ctl in primary["positive_control"].values():
            tag(ctl, "substrate", SEVERAL, "prepared follow-up", supplied="uniform field")
            for c in ctl["first_contacts"]:
                tag(c, "substrate", "one observer", "prepared follow-up", reference_status="declared code",
                    scope_note="The home that the lone member enters.")
        for c in primary["zero_field_first_contacts"]:
            tag(c, "substrate", "one observer", "prepared follow-up", reference_status="declared code")
        tag(primary["price_off"], "substrate", SEVERAL, "prepared follow-up",
            supplied="electric price omitted; used only as a background")
        primary["cut_reading"] = dict(
            level="effective_field",
            scope=SEVERAL,
            status="prepared follow-up",
            recorded=False,
            values="PJ",
            readers_inside=prep["R"],
            bridge_reader_inside=prep["attach"][1],
            bridge_reader_outside=prep["attach"][0],
            link="Gauss on every word: the outward readings on the cut plus the fixed exterior "
            "equal the charge in R, so the cut reads the group charge exactly when every member is in R.",
            note="The R homes read their outward link values, r0 on the bridge and each R home on its "
            "exterior links; the attaching member holds the reciprocal bridge value. These are "
            "predictions on fresh copies. They become observer records only when those homes "
            "record and compare them. A correlation among several homes' readings is still 2a. "
            "Gauss is a substrate invariant: it links the cut value to the charge in R but does "
            "not by itself identify an observed particle.",
        )
        for sh in block["shifted_placements"]:
            tag(sh, "substrate", SEVERAL, "prepared follow-up")
        for key in ("path", "path_shifted"):
            tag(block[key], "substrate", SEVERAL, "prepared follow-up", supplied="path")
            tag(block[key]["string"], "substrate", SEVERAL, "declared code",
                supplied="path and fixed exterior")
            tag(block[key]["cone"], "substrate", SEVERAL, "prepared follow-up",
                unit="homes per matched count on the supplied path",
                open="Relating a slope to an effective velocity is a consensus-geometry question (2b).")
        for c in block["path_colour_classes"]:
            tag(c, "substrate", SEVERAL, "prepared follow-up", supplied="path")
        tag(block["criteria"], dict(
            C1="substrate, read at the cut as effective_field through the Gauss link",
            C2="substrate", C3="substrate", C4="substrate"), SEVERAL, "prepared follow-up")
        rc = block["reader_control"]
        tag(rc, "substrate", SEVERAL, "prepared follow-up",
            supplied="rigid carrier and attraction are supplied constructions, not the law")
        tag(rc["carrier"], "substrate", SEVERAL, "prepared follow-up", supplied="rigid carrier")
        for a in rc["attraction"]:
            tag(a, "substrate", SEVERAL, "prepared follow-up", supplied="attraction U")
        tag(block["field_sweep"], "substrate", SEVERAL, "prepared follow-up", supplied="link fields")
        for s in block["schedule_reading"]:
            tag(s, "substrate", SEVERAL, "prepared follow-up",
                note="Alternative reading of the declared priority rule.")
        for s in block["extended_sample"]:
            tag(s, "substrate", SEVERAL, "prepared follow-up")


def main(run, output):
    check(digest(run / "manifest.json") == MANIFEST, "manifest")
    marks_path, regions_path = WEB / "markers.json", WEB / "regions.json"
    marks = json.loads(marks_path.read_bytes())
    regions = json.loads(regions_path.read_bytes())
    check(regions["markers_sha256"] == digest(marks_path), "regions read these markers")
    selection, chosen, extended = select(run, marks, regions)
    leads = {}
    for lead in LEADS:
        preps = chosen[lead]
        primary = tree_study(preps[0])
        shifted = [placement_study(p) for p in preps[1:]]
        path = path_study(preps[0])
        path_shift = path_study(preps[0], shift=1)
        patterns, total = colour_patterns(preps[0]["shot_labels"], preps[0]["charges"])
        path_classes = []
        for canon, mult, lab in patterns:
            r = path_study(preps[0], labels=lab)
            path_classes.append(dict(pattern=list(canon), weight=mult / total,
                                     window_mean_delta=r["window_mean_delta"],
                                     window_mean_rho_joint=r["window_mean_rho_joint"],
                                     window_mean_rho_separated=r["window_mean_rho_separated"]))
        blank_ok = max(abs(x) for x in primary["parked_PJ"]) == 0 and min(primary["parked_launch"]) > 1 - 1e-12
        control_ok = all(
            abs(c["engine"] - c["closed"]) < 1e-12
            for F in primary["positive_control"].values() for c in F["first_contacts"]
        ) and all(
            abs(a["engine"] - b["engine"]) > 1e-6
            for a, b in zip(primary["positive_control"][str(FIELD)]["first_contacts"],
                            primary["positive_control"][str(-FIELD)]["first_contacts"])
        )
        leads[lead] = dict(
            group_charge_thirds=CHARGE[lead],
            preparations=preps,
            primary=primary,
            shifted_placements=shifted,
            path=path,
            path_shifted=path_shift,
            path_colour_classes=path_classes,
            criteria=verdicts(primary, path, blank_ok, control_ok),
            reader_control=reader_control(preps[0], primary),
            field_sweep=field_sweep(preps[0]),
            schedule_reading=[schedule_study(p) for p in preps],
            extended_preparations=extended[lead],
            extended_sample=[extended_study(p) for p in extended[lead]],
        )
    spectral = spectral_study()
    result = dict(
        run=run.name,
        law="reciprocal_seam_v4",
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=SEED,
        shot=0,
        manifest_sha256=MANIFEST,
        inputs={"markers.json": digest(marks_path), "regions.json": digest(regions_path),
                "manifest.json": digest(run / "manifest.json")},
        script_sha256=digest(Path(__file__)),
        unit="e/3",
        counts=list(range(COUNTS + 1)),
        window=WINDOW,
        rate=G,
        field_settings=[0, FIELD, -FIELD],
        calculation="Calculated Born probabilities on fresh copies of archived regional groups. "
                    "Absolute field, isolation, alignment and the supplied path and ring are supplied.",
        added_after_audit=dict(
            late_counts=LATE, eligible_pool_per_window=list(POOL), uniform_fields=[SWEEP[0], SWEEP[-1]],
            random_fields=RANDOM_FIELDS, random_field_range=[-27, 27], random_seed=SEED,
            attraction=list(BINDING), margins=list(MARGINS), rings=list(RINGS), dynamic=DYNAMIC,
            continuum_grid=FINE,
            note="Readings added after the independent audit. No criterion changed.",
        ),
        selection=selection,
        leads=leads,
        spectral=spectral,
    )
    annotate(result)
    output.write_text(json.dumps(result, indent=1, allow_nan=False) + "\n")
    for lead in LEADS:
        p = leads[lead]
        off = p["primary"]["price_off"]
        rc = p["reader_control"]
        print(lead, p["preparations"][0]["members"], "delta", p["primary"]["window_mean_delta"],
              "mix", p["primary"]["mixture"]["window_mean_delta"],
              "rho", p["primary"]["window_mean_rho_joint"], p["primary"]["window_mean_rho_independent"],
              "path delta", p["path"]["window_mean_delta"],
              "path rho", p["path"]["window_mean_rho_joint"], p["path"]["window_mean_rho_separated"],
              p["criteria"])
        print("   price off", off["window_mean_delta"], "electric", off["electric_part_window_mean"],
              "background", off["background"]["window_mean"],
              "| carrier", rc["carrier"]["window_mean_delta"],
              "| attraction", [(round(a["U"], 3), a["window_mean_delta"], a["rho_ratio"]) for a in rc["attraction"]],
              "| sweep", p["field_sweep"]["uniform_min"], p["field_sweep"]["uniform_max"],
              p["field_sweep"]["random_max"],
              "| late", [s["late_max_delta"] for s in p["shifted_placements"]],
              "| schedule", [s["window_mean_delta"] for s in p["schedule_reading"]])
    for L, ring in spectral["rings"].items():
        print("ring", L, {k: (v["per_margin"]["0.01"]["outside"], v["per_margin"]["0.01"]["bound_weight"])
                          for k, v in ring.items()})


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("run", type=Path)
    ap.add_argument("output", type=Path)
    args = ap.parse_args()
    main(args.run, args.output)
