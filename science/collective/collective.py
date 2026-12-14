"""Classify the groups of groups.cpp: shapes, topologies and charge patterns.

Record layouts of groups.cpp, the exact topology classes of every group of two or more
repairs and the labelled patterns within them. The topology of a group is the graph of
its homes: one strict contact per repair and one quiet contact per bridge. Two groups
share a topology when a bijection of homes maps strict contacts to strict contacts and
bridges to bridges. Each bridge is subdivided, so that the order reading at each of its
ends travels with it. The labels of a pattern are, per home, the load before settlement
and the settled charge, and per bridge end whether that home had already become a single
when the bridge was served. A pattern is canonical under all automorphisms of its topology.
"""

from collections import Counter, defaultdict
import hashlib

import networkx as nx
from networkx.algorithms.isomorphism import GraphMatcher
import numpy as np

SEAM = np.dtype([("a", "<u4"), ("b", "<u4"), ("s", "u1"), ("t", "u1"), ("left_curl", "i1"), ("right_curl", "i1"),
                 ("flags", "u1"), ("pad", "u1", 3), ("left_face", "<u8"), ("right_face", "<u8"),
                 ("footprint", "<u8"), ("group", "<u4"), ("footprint_seams", "<u4")])
BRIDGE = np.dtype([("i", "<u4"), ("j", "<u4"), ("si", "u1"), ("sj", "u1"), ("pad", "u1", 2),
                   ("seam_i", "<u4"), ("seam_j", "<u4"), ("group", "<u4")])
GROUP = np.dtype([("first_seam", "<u4"), ("repairs", "<u4"), ("bridges", "<u4"), ("flags", "u1"), ("pad", "u1", 3)])
assert (SEAM.itemsize, BRIDGE.itemsize, GROUP.itemsize) == (48, 24, 16)
NONE = 0xFFFFFFFF

same_kind = lambda x, y: x["kind"] == y["kind"]  # noqa: E731


def home_graph(seams, bridges):
    """Homes as nodes, strict contacts and subdivided bridges as edges. seams: (a, b) pairs."""
    g = nx.Graph()
    for a, b in seams:
        g.add_node(a, kind="home")
        g.add_node(b, kind="home")
        g.add_edge(a, b, kind="strict")
    for i, j in bridges:
        middle = ("bridge", i, j)
        g.add_node(middle, kind="bridge")
        g.add_edge(i, middle, kind="half")
        g.add_edge(middle, j, kind="half")
    return g


def repair_graph(n, links):
    g = nx.Graph()
    g.add_nodes_from(range(n))
    g.add_edges_from(links)
    return g


def shape_name(g):
    """A plain name for the graph of repairs joined by bridges."""
    n, e = g.number_of_nodes(), g.number_of_edges()
    degrees = sorted((d for _, d in g.degree()), reverse=True)
    cycles = e - n + 1
    if n == 2:
        return "linked pair"
    if cycles == 0:
        if degrees[0] <= 2:
            return f"chain of {n}"
        if degrees[0] == n - 1:
            return f"star of {n}"
        return f"branched tree of {n}"
    if cycles == 1 and degrees[0] == 2:
        return f"ring of {n}"
    if cycles == 1:
        ring = len(nx.cycle_basis(g)[0])
        return f"ring of {ring} with {n - ring} more"
    return f"{cycles} rings in {n}"


class Classes:
    """Exact isomorphism classes, bucketed by a Weisfeiler-Lehman hash and decided by VF2."""

    def __init__(self):
        self.buckets = defaultdict(list)   # hash -> [class index]
        self.graphs = []                   # representative graphs
        self.automorphisms = []
        self.home_order = []
        self.half_order = []

    def find(self, g):
        h = nx.weisfeiler_lehman_graph_hash(g, node_attr="kind", edge_attr="kind", iterations=4)
        for c in self.buckets[h]:
            m = GraphMatcher(self.graphs[c], g, node_match=same_kind, edge_match=same_kind)
            if m.is_isomorphic():
                return c, m.mapping
        c = len(self.graphs)
        self.buckets[h].append(c)
        self.graphs.append(g)
        self.automorphisms.append(list(GraphMatcher(g, g, node_match=same_kind, edge_match=same_kind).isomorphisms_iter()))
        homes = sorted((v for v, k in g.nodes(data="kind") if k == "home"), key=repr)
        self.home_order.append(homes)
        self.half_order.append(sorted(((u, v) if g.nodes[u]["kind"] == "home" else (v, u)
                                       for u, v, k in g.edges(data="kind") if k == "half"), key=repr))
        return c, {v: v for v in g}

    def pattern(self, c, mapping, home_label, end_label):
        """Canonical labels: the least relabelling over the automorphisms of class c."""
        best = None
        for alpha in self.automorphisms[c]:
            key = (tuple(home_label[mapping[alpha[v]]] for v in self.home_order[c]),
                   tuple(end_label[(mapping[alpha[u]], mapping[alpha[m]])] for u, m in self.half_order[c]))
            if best is None or key < best:
                best = key
        return best


def digest(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def counter(values):
    return {str(k): int(v) for k, v in sorted(Counter(values).items())}
