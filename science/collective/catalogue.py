"""Write the catalogue of collective preparations of the Level 202 cut at radius 13,952.

Usage: python catalogue.py WORK OUT WEB

WORK  verified projection of project.py, with ranks.u16
OUT   folder of groups.cpp: seams.bin, bridges.bin, groups.bin and its printed census, census.txt
WEB   docs/LSS/data/reciprocal_seam_v4. Reads weak.json and directory.json. Writes collective.json,
      collective-patterns.json and the compressed group index collective/groups-NN.bin.gz and
      collective/homes-NN.bin.gz.

Every number here is a count of archived records or a reading of the settled cut. Which
groups bind, persist or move is decided only by experiments on new copies.
"""

from collections import Counter, defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import sys
import time

import networkx as nx
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "reciprocal_seam_v4"))
sys.path.insert(0, str(HERE.parent / "electric_catalogue"))
from compact import MANIFEST, N, require  # noqa: E402
from build import graph_class  # noqa: E402
from collective import SEAM, BRIDGE, GROUP, NONE, Classes, home_graph, repair_graph, shape_name, digest  # noqa: E402

RUN = "level202-r13952"
CAMPAIGN = "20261213-v4-r13952-01"
RELEASE = "20261203-electric-seams-v1"
SEED = 2026120202
CHUNK = 8192          # groups per index file
HOME_PAGE = 65536     # member homes per reverse page
UNREAD = -128
UNREAD8 = 255        # a count nobody could read: a member contact leaves the reporting core
# Load before settlement and settled charge in thirds of e of a member home, one letter each.
LABEL = {(2, -3): "A", (2, 0): "B", (0, -3): "C", (0, 0): "D"}


class Rows:
    """A native array restricted to sorted rows, indexed by the original row numbers."""

    def __init__(self, rows, values):
        self.rows, self.values = rows, values

    def where(self, x):
        x = np.asarray(x, np.int64)
        k = np.searchsorted(self.rows, x)
        require(np.all(k < len(self.rows)) and np.array_equal(self.rows[np.minimum(k, len(self.rows) - 1)], x), "row not loaded")
        return k

    def __getitem__(self, index):
        if isinstance(index, tuple):
            x, col = index
            return self.values[self.where(x), col]
        return self.values[self.where(index)]


class Cut:
    def __init__(self, work, rows):
        def load(name, dtype, width):
            shape = (N, width) if width > 1 else (N,)
            return Rows(rows, np.array(np.memmap(work / name, dtype, "r", shape=shape)[rows]))
        self.m = load("rows.u8", "u1", 24)
        self.el = load("electric.i8", "i1", 8)
        self.g = load("neighbors.u32", "<u4", 3)
        self.keys = load("keys.u32", "<u4", 1)
        self.ports = load("ports.u8", "u1", 3)
        self.ranks = load("ranks.u16", "<u2", 3)
        self.core = load("core-mask.u8", "u1", 1)
        self.v = load("reverse.u8", "u1", 3)


def census(path):
    lines = defaultdict(list)
    for line in path.read_text().splitlines():
        name, *values = line.split()
        lines[name].append(list(map(int, values)))
    return lines


def footprint_classes(seams, directory):
    """Class of every complete footprint by the published graph equivalence."""
    ids = {(c["shape"], c["code"]): c["id"] for c in directory["classes"]}
    complete = (seams["flags"] & 16) != 0
    multi = np.flatnonzero(complete & (seams["footprint_seams"] > 1))
    order = multi[np.argsort(seams["footprint"][multi], kind="stable")]
    fp = seams["footprint"][order]
    starts = np.r_[0, np.flatnonzero(fp[1:] != fp[:-1]) + 1, len(order)]
    kind = np.zeros(len(seams), np.int16)           # 0: incomplete footprint
    kind[complete & (seams["footprint_seams"] == 1)] = ids[("single_seam_dipole", "single")]
    cache = {}
    for lo, hi in zip(starts[:-1], starts[1:]):
        part = seams[order[lo:hi]]
        labels, faces, links = {}, {}, []
        for x in part:
            for f, c in ((int(x["left_face"]), int(x["left_curl"])), (int(x["right_face"]), int(x["right_curl"]))):
                faces.setdefault(labels.setdefault(f, len(labels)), c)
            links.append((labels[int(x["left_face"])], labels[int(x["right_face"])]))
        key = (tuple(sorted(faces.items())), tuple(links))
        if key not in cache:
            cache[key] = ids[graph_class(faces, links)]
        kind[order[lo:hi]] = cache[key]
    counts = Counter()
    first = np.flatnonzero(complete)
    _, at = np.unique(seams["footprint"][first], return_index=True)
    counts.update(kind[first[at]].tolist())
    want = {c["id"]: c["count"] for c in directory["classes"]}
    require(dict(counts) == want, "footprint classes differ from directory.json")
    return kind


def main(work, out, web):
    t0 = time.time()
    require((work / "verified").read_text().strip() == MANIFEST, "unverified projection")
    seams = np.fromfile(out / "seams.bin", SEAM)
    bridges = np.fromfile(out / "bridges.bin", BRIDGE)
    groups = np.fromfile(out / "groups.bin", GROUP)
    lines = census(out / "census.txt")
    weak = json.loads((web / "weak.json").read_bytes())
    directory = json.loads((web / "directory.json").read_bytes())
    require(weak["manifest_sha256"] == directory["manifest_sha256"] == MANIFEST, "wrong cut")

    # Every row the catalogue reads: the homes of all groups and their native neighbours.
    # One sorted pass per array keeps the page cache sequential.
    grouped = seams[seams["group"] != NONE]
    homes_all = np.unique(np.r_[grouped["a"], grouped["b"]].astype(np.int64))
    peers = np.memmap(work / "neighbors.u32", "<u4", "r", shape=(N, 3))[homes_all].astype(np.int64).ravel()
    rows = np.unique(np.r_[homes_all, peers[peers != NONE]])
    cut = Cut(work, rows)
    m, el, g, keys, ports, ranks, core, v = cut.m, cut.el, cut.g, cut.keys, cut.ports, cut.ranks, cut.core, cut.v
    print("rows", len(rows), round(time.time() - t0), flush=True)

    # Footprint class of every seam, checked against all 104 published classes.
    fclass = footprint_classes(seams, directory)
    single = fclass == 1
    classes_seen = len(np.unique(fclass[fclass > 0]))
    print("footprints", round(time.time() - t0), flush=True)

    # Baseline: every published pair pattern from the bridges.
    i, j = bridges["i"].astype(np.int64), bridges["j"].astype(np.int64)
    si, sj = bridges["si"].astype(np.int64), bridges["sj"].astype(np.int64)
    code_i = m[i, 4 + si]
    write_i, write_j = el[i, m[i, 3]], el[j, m[j, 3]]
    require(np.all(write_i % 3 == 0) & np.all(write_j % 3 == 0), "write in thirds")
    left, right = code_i & 3, (code_i >> 2) & 3
    require(np.all(m[j, 4 + sj] == ((left << 2) | right)), "bridge receipts disagree")
    isolated = single[bridges["seam_i"]] & single[bridges["seam_j"]]
    pattern = np.column_stack([isolated, write_i // 3, write_j // 3, el[i, 6] // 3, el[j, 6] // 3, left == 1, right == 1])
    published = {(int(q["isolated_footprints"]), *q["pattern"]): q["count"] for q in weak["patterns"]}
    seen, pattern_index = np.unique(pattern.astype(np.int64), axis=0, return_inverse=True)
    pattern_index = pattern_index.ravel()
    counts = np.bincount(pattern_index)
    require({tuple(map(int, k)): int(c) for k, c in zip(seen, counts)} == published, "pair patterns differ from weak.json")

    # Openings: an isolated bridge whose two far homes each have a reporting neighbour that was
    # vacant before settlement, stayed vacant and recorded the far home after a quiet service with
    # loads 0 and 1 (the test of science/reciprocal_seam_v4/check_weak.py).
    def open_end(tip):
        far = g[tip, m[tip, 3]].astype(np.int64)
        found = np.zeros(len(tip), bool)
        for k in range(3):
            peer = g[far, k].astype(np.int64)
            safe = np.where(peer == NONE, far, peer)
            found |= (peer != NONE) & (core[safe] == 1) & (m[safe, 0] == 0) & (m[safe, 1] == 0) & (m[safe, 4 + v[far, k]] == 4)
        return found

    opening = isolated & open_end(i) & open_end(j)
    seen_open, counts_open = np.unique(pattern[opening][:, 1:].astype(np.int64), axis=0, return_counts=True)
    require({tuple(map(int, k)): int(c) for k, c in zip(seen_open, counts_open)} ==
            {tuple(q["pattern"]): q["outlets"]["count"] for q in weak["patterns"] if "outlets" in q}, "openings differ from weak.json")
    # Ranks agree at both ends and order the bridge against each repair as the load bits do.
    rank_strict_i, rank_strict_j = ranks[i, m[i, 3]], ranks[j, m[j, 3]]
    rank_bridge = ranks[i, si]
    require(np.all(ranks[j, sj] == rank_bridge), "bridge ranks disagree")
    require(np.all((rank_strict_i < rank_bridge) == (left == 1)) and np.all((rank_strict_j < rank_bridge) == (right == 1)),
            "ranks and load bits disagree")
    print("baseline", round(time.time() - t0), flush=True)

    # Groups and members.
    size = groups["repairs"].astype(np.int64)
    G = len(groups)
    member = np.flatnonzero(seams["group"] != NONE)
    member = member[np.argsort(seams["group"][member], kind="stable")]
    mstart = np.searchsorted(seams["group"][member], np.arange(G + 1))
    border = np.argsort(bridges["group"], kind="stable")
    bstart = np.searchsorted(bridges["group"][border], np.arange(G + 1))
    require(np.array_equal(np.diff(mstart), size) and np.array_equal(np.diff(bstart), groups["bridges"]), "group sizes")
    a, b, s, t = (seams[f][member].astype(np.int64) for f in ("a", "b", "s", "t"))
    rank_repair = ranks[a, s]
    require(np.all(ranks[b, t] == rank_repair), "repair ranks disagree")
    gid = seams["group"][member].astype(np.int64)
    require(np.all(el[a, 6].astype(int) + el[b, 6] == -3) and np.all(el[a, 5].astype(int) + el[b, 5] == -3), "repair charge")

    # Outward contacts of every member home: slots other than the strict contact and the bridges.
    homes = np.r_[a, b]
    hgroup = np.r_[gid, gid]
    order = np.argsort(homes)
    sorted_homes = homes[order]

    def member_group(x):
        k = np.searchsorted(sorted_homes, x)
        k = np.minimum(k, len(sorted_homes) - 1)
        return np.where(sorted_homes[k] == x, hgroup[order[k]], -1)

    out_rows = []
    for slot in range(3):
        own = m[homes, 3] == slot
        peer = g[homes, slot].astype(np.int64)
        inside = member_group(peer) == hgroup
        keep = ~own & ~inside
        out_rows.append(np.column_stack([np.flatnonzero(keep), np.full(keep.sum(), slot), peer[keep]]))
    outward = np.concatenate(out_rows)
    oh, oslot, opeer = outward[:, 0], outward[:, 1], outward[:, 2]
    ogroup = hgroup[oh]
    missing = (opeer == NONE)
    opeer_safe = np.where(missing, homes[oh], opeer)
    reported = ~missing & (core[opeer_safe] == 1)
    okind = m[homes[oh], 4 + oslot] >> 4
    require(np.all(okind[reported] != 1), "strict contact outside its repair")
    vacant = reported & (m[opeer_safe, 0] == 0) & (m[opeer_safe, 1] == 0)
    held = reported & (m[opeer_safe, 2] == 1)
    other_seam = reported & (m[opeer_safe, 2] == 2)
    double = reported & (m[opeer_safe, 2] == 0) & (m[opeer_safe, 1] == 2)
    require(np.all((vacant | held | other_seam | double) == reported), "unclassified neighbour")
    # Distinct outward observers per group, and the charge they settled with. Every contact
    # that leaves the slice counts as its own unread observer.
    opeer_key = np.where(missing, -1 - np.arange(len(opeer)), opeer)
    pair = np.unique(np.column_stack([ogroup, opeer_key]), axis=0)
    p_group, p_peer = pair[:, 0], pair[:, 1]
    p_missing = p_peer < 0
    p_safe = np.where(p_missing, rows[0], p_peer)
    p_report = ~p_missing & (core[p_safe] == 1)
    observers_out = np.bincount(p_group, minlength=G)
    unread_out = np.bincount(p_group[~p_report], minlength=G)
    charge_out = np.bincount(p_group[p_report], weights=el[p_safe[p_report], 6], minlength=G).astype(np.int64)
    neighbourhood = np.where(unread_out == 0, -3 * size + charge_out, UNREAD)
    count_by = lambda mask: np.bincount(ogroup[mask], minlength=G)  # noqa: E731
    out_vacant = np.bincount(p_group[p_report & (m[p_safe, 0] == 0) & (m[p_safe, 1] == 0)], minlength=G)
    out_held = np.bincount(p_group[p_report & (m[p_safe, 2] == 1)], minlength=G)
    out_abstained = count_by(reported & (okind == 3))
    out_quiet = count_by(reported & (okind == 0))
    out_cut = count_by(~reported)
    open_out = unread_out > 0
    require(np.array_equal(open_out, (groups["flags"] & 1) != 0), "unread observers and the open flag disagree")
    require(max(out_vacant.max(), out_held.max(), out_abstained.max()) < UNREAD8, "count too large")
    out_vacant, out_held, out_abstained = (np.where(open_out, UNREAD8, x) for x in (out_vacant, out_held, out_abstained))
    # Repairs with a nonzero primary write on their strict contact, and footprints.
    writes = np.bincount(gid, weights=(el[a, s] != 0).astype(float), minlength=G).astype(np.int64)
    require(np.array_equal(el[a, s] != 0, el[b, t] != 0), "write at one end only")
    fp_pairs = np.unique(np.column_stack([gid, seams["footprint"][member].astype(np.int64)]), axis=0)
    footprints = np.bincount(fp_pairs[:, 0], minlength=G)
    incomplete = np.bincount(gid, weights=((seams["flags"][member] & 16) == 0).astype(float), minlength=G) > 0
    require(footprints.max() < UNREAD8, "count too large")
    footprints = np.where(incomplete, UNREAD8, footprints)
    all_single = np.bincount(gid, weights=(~single[member]).astype(float), minlength=G) == 0
    cross = seams["footprint"][bridges["seam_i"]] != seams["footprint"][bridges["seam_j"]]
    cross_bridges = np.bincount(bridges["group"].astype(np.int64), weights=cross.astype(float), minlength=G).astype(np.int64)
    # Booked comparisons of member homes with observers outside the group.
    issuer = m[homes, 8] == 1
    bslot = m[homes, 9].astype(np.int64)
    receiver = np.where(issuer, g[homes, np.minimum(bslot, 2)], NONE).astype(np.int64)
    book_out = issuer & (member_group(receiver) != hgroup)
    book_in = np.zeros(len(homes), bool)
    for slot in range(3):
        sender = g[homes, slot].astype(np.int64)
        book_in |= (m[homes, 18 + slot] != 255) & (member_group(sender) != hgroup)
    delta = np.where(issuer, el[homes, 3].astype(int) - el[homes, np.minimum(bslot, 2)], 0)
    booked = np.bincount(hgroup, weights=(book_out | book_in).astype(float), minlength=G).astype(np.int64)
    booked_change = np.bincount(hgroup, weights=(book_out & (delta != 0)).astype(float), minlength=G).astype(np.int64)
    # Order of services: the load bits at each bridge end, and the ranks.
    bgroup = bridges["group"].astype(np.int64)
    after_both = np.bincount(bgroup, weights=((left == 1) & (right == 1)).astype(float), minlength=G).astype(np.int64)
    before_both = np.bincount(bgroup, weights=((left != 1) & (right != 1)).astype(float), minlength=G).astype(np.int64)
    print("readings", round(time.time() - t0), flush=True)

    # Topologies of the groups of three or more, and their labelled patterns.
    classes = Classes()
    topo = np.full(G, -1, np.int64)
    labels = [None] * G
    canonical = [None] * G
    big = np.flatnonzero(size >= 3)
    for n_done, q in enumerate(big):
        ms = member[mstart[q]:mstart[q + 1]]
        bs = border[bstart[q]:bstart[q + 1]]
        sa, sb = seams["a"][ms].tolist(), seams["b"][ms].tolist()
        bi, bj = bridges["i"][bs].tolist(), bridges["j"][bs].tolist()
        graph = home_graph(zip(sa, sb), zip(bi, bj))
        c, mapping = classes.find(graph)
        topo[q] = c
        hs = sa + sb
        hl = dict(zip(hs, zip(m[hs, 0].tolist(), el[hs, 6].tolist())))
        ends = {}
        for x, y, lx, ry in zip(bi, bj, (left[bs] == 1).tolist(), (right[bs] == 1).tolist()):
            middle = ("bridge", x, y)
            ends[(x, middle)] = int(lx)
            ends[(y, middle)] = int(ry)
        best, alpha = None, None
        for aut in classes.automorphisms[c]:
            key = (tuple(hl[mapping[aut[v]]] for v in classes.home_order[c]),
                   tuple(ends[(mapping[aut[u]], mapping[aut[w]])] for u, w in classes.half_order[c]))
            if best is None or key < best:
                best, alpha = key, aut
        labels[q] = best
        canonical[q] = [mapping[alpha[v]] for v in classes.home_order[c]]
        if n_done % 20000 == 0:
            print("classified", n_done, "of", len(big), round(time.time() - t0), flush=True)
    # Shapes: the graph of repairs of each topology.
    rep_shape = []
    shapes = []
    for c, graph in enumerate(classes.graphs):
        homes_c = classes.home_order[c]
        index = {}
        for u, v, k in graph.edges(data="kind"):
            if k == "strict":
                r = len(index) // 2
                index[u], index[v] = r, r
        links = []
        for x, d in graph.nodes(data="kind"):
            if d == "bridge":
                u, v = list(graph.neighbors(x))
                links.append((index[u], index[v]))
        rg = repair_graph(len(homes_c) // 2, links)
        for k_shape, other in enumerate(shapes):
            if nx.is_isomorphic(other, rg):
                rep_shape.append(k_shape)
                break
        else:
            rep_shape.append(len(shapes))
            shapes.append(rg)
    # Number topologies by size, then by count, then by first group.
    first_group = {}
    for q in big:
        first_group.setdefault(int(topo[q]), int(q))
    tcount = Counter(topo[big].tolist())
    ranked = sorted(tcount, key=lambda c: (len(classes.home_order[c]), -tcount[c], first_group[c]))
    topo_id = {c: n + 2 for n, c in enumerate(ranked)}      # 1 is the linked pair
    shape_count = Counter()
    for c in ranked:
        shape_count[rep_shape[c]] += tcount[c]
    shape_rank = sorted(range(len(shapes)), key=lambda k: (shapes[k].number_of_nodes(), -shape_count[k]))
    shape_id = {k: n + 2 for n, k in enumerate(shape_rank)}
    print("classes", len(ranked), "shapes", len(shapes), round(time.time() - t0), flush=True)

    # Patterns within each topology, numbered by count then by first group.
    pat_first, pat_count = {}, Counter()
    for q in big:
        key = (int(topo[q]), labels[q])
        pat_count[key] += 1
        pat_first.setdefault(key, int(q))
    pat_id = {}
    for c in ranked:
        keys_c = sorted((k for k in pat_count if k[0] == c), key=lambda k: (-pat_count[k], pat_first[k]))
        for n, k in enumerate(keys_c):
            pat_id[k] = n + 1

    # Connected triples inside every group: chains through a repair, forks at one home, rings.
    triples = Counter()
    adjacency = defaultdict(dict)        # seam -> {other seam: home at this seam}
    for x, y, hx, hy in zip(bridges["seam_i"].tolist(), bridges["seam_j"].tolist(), bridges["i"].tolist(), bridges["j"].tolist()):
        adjacency[x][y] = hx
        adjacency[y][x] = hy
    for centre, nb in adjacency.items():
        others = sorted(nb)
        whole = size[seams["group"][centre]] == 3
        for p in range(len(others)):
            for r in range(p + 1, len(others)):
                u, v = others[p], others[r]
                if v in adjacency[u]:
                    if centre < u:          # count each ring once, at its lowest seam
                        triples[("ring", whole)] += 1
                    continue
                triples[("fork" if nb[u] == nb[v] else "through", whole)] += 1

    # The index files: groups of three or more in topology, pattern and anchor order.
    anchor_row = seams["a"][groups["first_seam"]].astype(np.int64)
    anchor_slot = seams["s"][groups["first_seam"]].astype(np.int64)
    anchor = 3 * keys[anchor_row].astype(np.int64) + anchor_slot
    listing = sorted(big.tolist(), key=lambda q: (topo_id[int(topo[q])], pat_id[(int(topo[q]), labels[q])], int(anchor[q])))
    flags = (groups["flags"].astype(np.int64) & 7) | (all_single.astype(np.int64) << 3)
    folder = web / "collective"
    folder.mkdir(exist_ok=True)
    for old in folder.glob("*.bin.gz"):
        old.unlink()
    files = []
    position = {}

    def clip(x, lo, hi):
        require(lo <= x <= hi, "field out of range")
        return x

    for n_file, lo in enumerate(range(0, len(listing), CHUNK)):
        part = listing[lo:lo + CHUNK]
        fixed = np.zeros(len(part), np.dtype([
            ("row", "<u4"), ("offset", "<u4"), ("slot", "u1"), ("repairs", "u1"), ("bridges", "u1"), ("flags", "u1"),
            ("topology", "<u2"), ("pattern", "<u2"), ("charge", "i1"), ("observers", "u1"), ("vacant", "u1"),
            ("held", "u1"), ("abstained", "u1"), ("writes", "u1"), ("booked", "u1"), ("footprints", "u1")]))
        listed = []
        for k, q in enumerate(part):
            position[q] = lo + k
            fixed[k] = (anchor_row[q], keys[anchor_row[q]], anchor_slot[q], size[q], groups["bridges"][q], flags[q],
                        topo_id[int(topo[q])], pat_id[(int(topo[q]), labels[q])], clip(int(neighbourhood[q]), -128, 127),
                        clip(int(observers_out[q]), 0, 255), out_vacant[q], out_held[q], clip(int(out_abstained[q]), 0, 255),
                        writes[q], clip(int(booked[q]), 0, 255), footprints[q])
            listed.extend(canonical[q])
        require(fixed.itemsize == 24, "record width")
        blob = b"LDCG" + np.array([1, len(part), len(listed)], "<u4").tobytes() + fixed.tobytes() + np.array(listed, "<u4").tobytes()
        name = f"groups-{n_file:02d}.bin.gz"
        data = gzip.compress(blob, compresslevel=9, mtime=0)
        (folder / name).write_bytes(data)
        files.append(dict(path="collective/" + name, first=lo, count=len(part), homes=len(listed),
                          bytes=len(data), sha256=hashlib.sha256(data).hexdigest()))
    # Reverse pages: native offset of every member home -> position of its group in the listing.
    member_rows = np.array([h for q in listing for h in canonical[q]], np.int64)
    member_pos = np.array([position[q] for q in listing for h in canonical[q]], np.int64)
    pairs = np.column_stack([keys[member_rows].astype(np.int64), member_pos])
    pairs = pairs[np.argsort(pairs[:, 0])]
    require(len(np.unique(pairs[:, 0])) == len(pairs), "home in two groups")
    reverse = []
    for n_file, lo in enumerate(range(0, len(pairs), HOME_PAGE)):
        part = pairs[lo:lo + HOME_PAGE]
        blob = b"LDCH" + np.array([1, len(part)], "<u4").tobytes() + part[:, 0].astype("<u4").tobytes() + part[:, 1].astype("<u4").tobytes()
        name = f"homes-{n_file:02d}.bin.gz"
        data = gzip.compress(blob, compresslevel=9, mtime=0)
        (folder / name).write_bytes(data)
        reverse.append(dict(path="collective/" + name, first_offset=int(part[0, 0]), last_offset=int(part[-1, 0]),
                            count=len(part), bytes=len(data), sha256=hashlib.sha256(data).hexdigest()))

    # Summary tables.
    def hist(values, mask):
        return {str(k): int(v) for k, v in sorted(Counter(np.asarray(values)[mask].tolist()).items())}

    def layout(graph):
        pos = nx.kamada_kawai_layout(graph, weight=None)
        xs = np.array([p for p in pos.values()])
        span = max(np.ptp(xs[:, 0]), np.ptp(xs[:, 1]), 1e-9)
        return {v: [round(float((p[0] - xs[:, 0].min()) / span), 3), round(float((p[1] - xs[:, 1].min()) / span), 3)]
                for v, p in pos.items()}

    topologies = []
    pattern_rows = {}
    in_topo = defaultdict(list)
    for q in big:
        in_topo[int(topo[q])].append(q)
    for c in ranked:
        qs = np.array(sorted(in_topo[c], key=lambda q: int(anchor[q])))
        graph = classes.graphs[c]
        order_h = classes.home_order[c]
        hnum = {h: n for n, h in enumerate(order_h)}
        strict = sorted(sorted((hnum[u], hnum[v])) for u, v, k in graph.edges(data="kind") if k == "strict")
        quiet = []
        half = classes.half_order[c]
        for x, d in sorted(graph.nodes(data="kind"), key=lambda z: repr(z[0])):
            if d == "bridge":
                u, v = sorted(hnum[w] for w in graph.neighbors(x))
                quiet.append([u, v])
        ends = [[hnum[u], sorted(hnum[w] for w in graph.neighbors(mid))] for u, mid in half]
        pos = layout(graph)
        repairs_n = len(order_h) // 2
        rep = int(first_group[c])
        reps = canonical[rep]
        by_degree = Counter(dict(graph.degree(order_h)).values())
        pats = sorted((k for k in pat_count if k[0] == c), key=lambda k: pat_id[k])
        topologies.append(dict(
            id=topo_id[c], shape=shape_id[rep_shape[c]], repairs=repairs_n, homes=len(order_h), bridges=len(quiet),
            cycles=len(quiet) - repairs_n + 1, count=len(qs), automorphisms=len(classes.automorphisms[c]),
            through=sum(1 for u, v in strict if graph.degree(order_h[u]) > 1 and graph.degree(order_h[v]) > 1),
            forked=sum(1 for h in order_h if graph.degree(h) == 3),
            strict=strict, quiet=quiet, ends=ends, layout=[pos[h] for h in order_h],
            home_degrees={str(k): v for k, v in sorted(by_degree.items())},
            representative=dict(group=int(anchor[rep]), offsets=[int(keys[h]) for h in reps], rows=[int(h) for h in reps],
                                slot=int(anchor_slot[rep])),
            charge=hist(neighbourhood, qs), charge_open=hist(neighbourhood, qs[(groups["flags"][qs] & 3) != 0]),
            open=int(((groups["flags"][qs] & 3) != 0).sum()),
            vacant_neighbours=hist(out_vacant, qs), writes=hist(writes, qs), booked=hist(np.minimum(booked, 1), qs),
            isolated_footprints=int(all_single[qs].sum()), footprints=hist(footprints, qs),
            bridges_after_both=int(after_both[qs].sum()), bridges_before_both=int(before_both[qs].sum()),
            cross_footprint_bridges=int(cross_bridges[qs].sum()), booked_changes=int(booked_change[qs].sum()),
            patterns=len(pats),
        ))
        require(all(tuple(x) in LABEL for k in pats for x in k[1][0]), "member label outside the strict repair")
        pattern_rows[str(topo_id[c])] = [[pat_count[k], "".join(LABEL[tuple(x)] for x in k[1][0]), "".join(map(str, k[1][1]))]
                                         for k in pats]
    shape_rows = []
    for k in shape_rank:
        rg = shapes[k]
        shape_rows.append(dict(id=shape_id[k], name=shape_name(rg), repairs=rg.number_of_nodes(), bridges=rg.number_of_edges(),
                               cycles=rg.number_of_edges() - rg.number_of_nodes() + 1, count=shape_count[k],
                               degrees=sorted((d for _, d in rg.degree()), reverse=True),
                               topologies=[topo_id[c] for c in ranked if rep_shape[c] == k]))
    # Unique names: where two shapes share a name, add the bridges per repair, then a letter.
    for extra in (lambda row, n: f"{row['name']}, bridges per repair {'·'.join(map(str, row['degrees']))}",
                  lambda row, n: f"{row['name']} ({'abcdefghijklmnopqrstuvwxyz'[n]})"):
        by_name = defaultdict(list)
        for row in shape_rows:
            by_name[row["name"]].append(row)
        for same in by_name.values():
            if len(same) > 1:
                for n, row in enumerate(same):
                    row["name"] = extra(row, n)
    require(len({row["name"] for row in shape_rows}) == len(shape_rows), "shape names")
    # Pairs: the published patterns split into isolated pairs and links inside larger groups.
    in_pair = size[bridges["group"].astype(np.int64)] == 2
    shown = [tuple(q["pattern"]) for q in weak["patterns"] if q["isolated_footprints"]]   # order of #bridges/<n>
    pair_rows = []
    for k, key in enumerate(seen):
        here = pattern_index == k
        values = tuple(int(x) for x in key[1:])
        pair_rows.append(dict(pattern=list(values), isolated_footprints=bool(key[0]), links=int(here.sum()),
                              in_pairs=int((here & in_pair).sum()), in_larger=int((here & ~in_pair).sum()),
                              view=shown.index(values) + 1 if key[0] else None))
    # Footprint classes of the members, by group size.
    fp_rows = defaultdict(lambda: [0, 0, 0])
    for q_size, cls in zip(size[gid].tolist(), fclass[member].tolist()):
        fp_rows[cls][0 if q_size == 2 else 1] += 1
    fp_class_total = Counter(fclass[(seams["flags"] & 3) == 3].tolist())
    for cls, n in fp_class_total.items():
        fp_rows[cls][2] = n

    head = lambda x: [int(v) for v in x]  # noqa: E731
    fp_line = lines["footprints"][0]
    seam_line, bridge_line, group_line = lines["seams"][0], lines["bridges"][0], lines["groups"][0]
    result = dict(
        law="reciprocal_seam_v4", run=RUN, campaign=CAMPAIGN, release=RELEASE, seed=SEED, shot=0, manifest_sha256=MANIFEST,
        inputs={name: digest(web / name) for name in ("weak.json", "directory.json")},
        builders={name: digest(HERE / name) for name in ("project.py", "groups.cpp", "../reciprocal_seam_v4/projection.hpp", "check_groups.py",
                                                         "collective.py", "catalogue.py", "../reciprocal_seam_v4/compact.py",
                                                         "../electric_catalogue/build.py")},
        definitions=dict(
            repair="A strict contact whose two homes both report.",
            bridge="An enrolled quiet contact between homes of two different repairs, both reporting.",
            group="A connected set of repairs and the bridges that join them.",
            topology="The graph of the homes of a group with its strict contacts and bridges, up to relabelling.",
            pattern="A topology with, per home, the load before settlement and the settled charge, and per bridge end whether that home had already repaired.",
            neighbourhood_charge="Settled charge of the members plus all distinct native neighbours, in thirds of e; unread when a neighbour lies outside the reporting core.",
            open="A member has a contact leaving the reporting core, or a quiet contact to a strict contact with one reporting end.",
            observers="Distinct native neighbours of the members outside the group; each contact leaving the slice counts as one unread observer.",
            vacant="Distinct outward neighbours that were vacant before settlement and remain vacant; unread (255) when a member contact leaves the reporting core.",
            held="Distinct outward neighbours that settled as held singles; unread (255) when a member contact leaves the reporting core.",
            abstained="Outward contacts of the members that abstained; unread (255) when a member contact leaves the reporting core.",
            writes="Repairs of the group whose primary write on the strict contact is nonzero.",
            booked="Member homes that issued a booked comparison to a home outside the group or recorded one from it.",
            booked_changes="Booked comparisons that members issued to homes outside the group with a nonzero change.",
            footprints="Distinct footprints of the member repairs; unread (255) when the footprint of a member is incomplete.",
            openings="Isolated bridges whose two far homes each have a reporting neighbour that was vacant before settlement, stayed vacant and recorded the far home after a quiet service.",
            rank="Native service rank. It orders services of the settlement and is no time on any observer's clock.",
        ),
        baseline=dict(strict=int(seam_line[2]), bridges=int(bridge_line[0]), isolated=int(isolated.sum()),
                      isolated_patterns=int(sum(1 for k in seen if k[0])), patterns=len(seen),
                      openings=int(opening.sum()),
                      footprints=dict(complete=fp_line[0], incomplete=fp_line[1], single=fp_line[3], classes=classes_seen)),
        census=dict(seams=seam_line[0], strict_in_slice=seam_line[1], repairs=seam_line[2], one_reporting_end=seam_line[3],
                    quiet_to_one_end=bridge_line[1], abstained_between_seams=bridge_line[2], quiet_to_other_homes=bridge_line[3],
                    abstained_to_other_homes=bridge_line[4], degrees=head(lines["degrees"][0]),
                    groups=group_line[0], grouped_repairs=group_line[1], open_groups=group_line[2],
                    sizes={str(x[0]): x[1] for x in lines["size"]}, cycles={str(x[0]): x[1] for x in lines["cycles"]},
                    larger=int(len(big)), larger_repairs=int(size[big].sum()), larger_bridges=int(groups["bridges"][big].sum())),
        triples={f"{kind}_{'whole' if whole else 'inside'}": n for (kind, whole), n in sorted(triples.items())},
        shapes=[dict(id=1, name="linked pair", repairs=2, bridges=1, cycles=0, count=int((size == 2).sum()), degrees=[1, 1], topologies=[1])] + shape_rows,
        topologies=topologies,
        pairs=pair_rows,
        footprint_classes={str(k): dict(in_pairs=v[0], in_larger=v[1], repairs=v[2]) for k, v in sorted(fp_rows.items())},
        index=dict(record="row u32, offset u32, slot u8, repairs u8, bridges u8, flags u8, topology u16, pattern u16, charge i8, observers u8, vacant u8, held u8, abstained u8, writes u8, booked u8, footprints u8; then 2 x repairs home rows u32 in the order of the topology",
                   reverse="native offset u32 of every member home, sorted, then the position u32 of its group in the listing",
                   flags="1 leaves the reporting core, 2 reaches a strict contact with one reporting end, 4 abstains towards another strict contact, 8 every member is a single complete footprint",
                   groups=files, homes=reverse),
        evidence=dict(connected=int(len(big)), correlated=None, persistent=None, mobile=None, bound=None, identified=None,
                      note="null: no experiment has tested this level"),
    )
    (web / "collective.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")
    patterns = dict(law=result["law"], run=RUN, manifest_sha256=MANIFEST,
                    labels={v: list(k) for k, v in LABEL.items()},
                    row="count, one letter per home in the order of the topology, then per bridge end in the order of the topology 1 if that home had repaired before the bridge was served",
                    topologies=pattern_rows)
    (web / "collective-patterns.json").write_text(json.dumps(patterns, separators=(",", ":")) + "\n")
    print("wrote", len(listing), "groups,", len(files), "index files,", len(reverse), "home pages", round(time.time() - t0), flush=True)


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:]))
