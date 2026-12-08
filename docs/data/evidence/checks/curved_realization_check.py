#!/usr/bin/env python3
"""Exhaust finite grading/margin checks; this is not a geodesic solver.

All 1,024 directed graphs compatible with one five-vertex topological order
are checked, covering every five-element poset up to relabelling. The smooth
penalty-metric distance approximation requires a separate analytic proof.
"""
from __future__ import annotations

from collections import deque
from fractions import Fraction
import itertools
import json
from pathlib import Path


def closure(n: int, edges: list[tuple[int, int]]) -> list[list[bool]]:
    order = [[False] * n for _ in range(n)]
    for u, v in edges:
        order[u][v] = True
    for k in range(n):
        for i in range(n):
            for j in range(n):
                order[i][j] |= order[i][k] and order[k][j]
    return order


def distances(graph: list[list[int]], start: int) -> list[int]:
    distance = [-1] * len(graph)
    distance[start] = 0
    queue = deque([start])
    while queue:
        u = queue.popleft()
        for v in graph[u]:
            if distance[v] == -1:
                distance[v] = distance[u] + 1
                queue.append(v)
    return distance


def graded_graph(order: list[list[bool]]) -> tuple[list[list[int]], list[int]]:
    n = len(order)
    covers = [(i, j) for i in range(n) for j in range(i + 1, n)
              if order[i][j] and not any(order[i][k] and order[k][j] for k in range(n))]
    rank = [1] * n
    for j in range(n):
        rank[j] = 1 + max([rank[i] for i in range(j) if order[i][j]], default=0)
    bottom = n
    graph = [[] for _ in range(n + 1)]
    rank.append(0)
    edges = covers + [(bottom, j) for j in range(n) if not any(order[i][j] for i in range(n))]
    for start, end in edges:
        previous = start
        for height in range(rank[start] + 1, rank[end]):
            intermediate = len(graph)
            graph.append([])
            rank.append(height)
            graph[previous].append(intermediate)
            graph[intermediate].append(previous)
            previous = intermediate
        graph[previous].append(end)
        graph[end].append(previous)
    return graph, rank


def main() -> dict:
    n = 5
    possible_edges = list(itertools.combinations(range(n), 2))
    unique_orders: set[tuple[bool, ...]] = set()
    pair_checks = 0
    min_comparable_margin = None
    min_incomparable_margin = None
    max_subdivision_vertices = 0
    for mask in range(1 << len(possible_edges)):
        edges = [edge for bit, edge in enumerate(possible_edges) if mask & (1 << bit)]
        order = closure(n, edges)
        unique_orders.add(tuple(value for row in order for value in row))
        graph, rank = graded_graph(order)
        max_subdivision_vertices = max(max_subdivision_vertices, len(graph))
        maximum_rank = max(rank)
        alpha = 1 + Fraction(1, 2 * maximum_rank)
        assert all(abs(rank[u] - rank[v]) == 1 for u in range(len(graph)) for v in graph[u])
        for u in range(n):
            distance = distances(graph, u)
            assert all(value >= 0 for value in distance)
            for v in range(u + 1, n):
                pair_checks += 1
                gap = abs(rank[v] - rank[u])
                time_difference = alpha * gap
                spatial_distance = distance[v]
                assert spatial_distance >= gap and (spatial_distance - gap) % 2 == 0
                if order[u][v]:
                    assert spatial_distance == gap and rank[v] > rank[u]
                    margin = time_difference - spatial_distance
                    assert margin > 0
                    min_comparable_margin = margin if min_comparable_margin is None else min(min_comparable_margin, margin)
                else:
                    assert spatial_distance >= gap + 2
                    # Analytic lemma provides d_h > d_G - 1/4. This is the
                    # guaranteed margin, not a computed geodesic distance.
                    margin = spatial_distance - Fraction(1, 4) - time_difference
                    assert margin > 0
                    min_incomparable_margin = margin if min_incomparable_margin is None else min(min_incomparable_margin, margin)

    # An explicit reason Hasse edges must be subdivided to unit rank steps.
    # a < v5 and v1 < v2 < v3 < v4 < v5; a and v4 are incomparable.
    witness_edges = [(1, 2), (2, 3), (3, 4), (4, 5), (0, 5)]
    witness_order = closure(6, witness_edges)
    raw = [[] for _ in range(6)]
    for u, v in witness_edges:
        raw[u].append(v)
        raw[v].append(u)
    graph, rank = graded_graph(witness_order)
    raw_distance = distances(raw, 0)[4]
    graded_distance = distances(graph, 0)[4]
    rank_gap = abs(rank[4] - rank[0])
    assert not witness_order[0][4] and not witness_order[4][0]
    assert raw_distance == 2 and rank_gap == 3 and graded_distance == 5

    return {
        "status": "pass",
        "scope": "exact combinatorial margin checks conditional on the analytically proved smooth distance approximation; no numerical geodesics or volume-density claim",
        "topologically_ordered_dags": 1 << len(possible_edges),
        "distinct_order_relations": len(unique_orders),
        "original_pair_checks": pair_checks,
        "maximum_auxiliary_graph_vertices": max_subdivision_vertices,
        "minimum_timelike_margin_using_graph_upper_bound": str(min_comparable_margin),
        "minimum_spacelike_margin_using_quarter_unit_lower_bound": str(min_incomparable_margin),
        "subdivision_control": {"rank_gap": rank_gap, "unsubdivided_distance": raw_distance,
                                "subdivided_distance": graded_distance, "incomparable": True},
        "smooth_metric_parameter_k": "existence proved analytically; not numerically evaluated here",
    }


if __name__ == "__main__":
    result = main()
    output = json.dumps(result, indent=2, sort_keys=True) + "\n"
    Path(__file__).with_suffix(".json").write_text(output)
    print(output, end="")
