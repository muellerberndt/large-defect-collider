#!/usr/bin/env python3
"""Exact order-embedding hypotheses from retained local observer exports.

This verifies the finite graph margins in the curved-domain existence proof.
It neither constructs physical coordinates nor identifies counts with volume.
No unreported dependence is called physically spacelike.
"""
from __future__ import annotations

import argparse
from collections import deque
from fractions import Fraction as Q
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent


def graph_checks(events, edges):
    n = len(events)
    rank = [e[1] for e in events]
    if n < 2 or any(rank[b] != rank[a] + 1 for a, b in edges):
        raise ValueError('The graph must have an integer rank increasing by one per edge')
    out, adjacent = [[] for _ in events], [[] for _ in events]
    for a, b in sorted(edges):
        out[a].append(b)
        adjacent[a].append(b)
        adjacent[b].append(a)
    order = sorted(range(n), key=lambda a: (rank[a], events[a][0]))
    reach = [0] * n
    for a in reversed(order):
        for b in out[a]:
            reach[a] |= (1 << b) | reach[b]
    D = max(rank) - min(rank)
    if D < 1:
        raise ValueError('Nontrivial rank span is required')
    tick = 1 + Q(1, 2 * D)
    optical_max = 1 + Q(1, 4 * D)
    ancestor_margin, ultrastatic_margin, incomparable_margin = None, None, None
    ordered = incomparable = 0
    for a in range(n):
        distance = [-1] * n
        distance[a] = 0
        queue = deque([a])
        while queue:
            x = queue.popleft()
            for y in adjacent[x]:
                if distance[y] == -1:
                    distance[y] = distance[x] + 1
                    queue.append(y)
        if -1 in distance:
            raise ValueError('This certificate covers one connected component')
        for b in range(a + 1, n):
            gap = abs(rank[a] - rank[b])
            before = bool((reach[a] >> b) & 1 or (reach[b] >> a) & 1)
            if before:
                if distance[b] != gap:
                    raise ValueError('Ancestor graph distance must equal rank gap')
                margin = tick * gap - optical_max * distance[b]
                ancestor_margin = margin if ancestor_margin is None else min(ancestor_margin, margin)
                full_margin = tick * gap - distance[b]
                ultrastatic_margin = full_margin if ultrastatic_margin is None else min(ultrastatic_margin, full_margin)
                ordered += 1
            else:
                if distance[b] < gap + 2:
                    raise ValueError('Incomparable pairs need a backward step')
                # A thin spatial tube is chosen with intrinsic d_tube > d_graph-1/4.
                margin = Q(distance[b]) - Q(1, 4) - tick * gap
                incomparable_margin = margin if incomparable_margin is None else min(incomparable_margin, margin)
                incomparable += 1
            if margin <= 0:
                raise ValueError('No strict optical margin')
    return {
        'events': n,
        'direct_edges': len(edges),
        'rank_span': D,
        'unordered_pairs_checked': n * (n - 1) // 2,
        'ordered_pairs': ordered,
        'incomparable_pairs_of_witness_order': incomparable,
        'coordinate_rank_multiplier': str(tick),
        'schwarzschild_optical_index_upper_bound': str(optical_max),
        'ancestor_margin_lower_bound': str(ancestor_margin),
        'ultrastatic_ancestor_margin_lower_bound': str(ultrastatic_margin),
        'incomparable_margin_strict_lower_bound': str(incomparable_margin),
        'ordering_fraction_exact': str(Q(2 * ordered, n * (n - 1))),
    }


def calculate(archive=None):
    if archive is None:
        archive = ROOT / 'research/observer_histories.zip'
        if not archive.exists():
            archive = HERE / 'observer_histories_l1.zip'
    archive = Path(archive)
    with zipfile.ZipFile(archive) as z:
        local_names = sorted(n for n in z.namelist() if n.startswith('observer_histories/observer-') and n.endswith('.json'))
        if len(local_names) != 80:
            raise ValueError('Expected all 80 retained local exports')
        local_events, local_edges = set(), set()
        for name in local_names:
            record = json.loads(z.read(name))
            ev = [tuple(e) for e in record['events_owner_offset_and_version']]
            local_events.update(ev)
            for a, b in record['covers_earlier_later_indices']:
                if type(a) is not int or type(b) is not int or not (0 <= a < len(ev) and 0 <= b < len(ev)):
                    raise ValueError('Invalid local event reference')
                local_edges.add((ev[a], ev[b]))
        # Open the comparison ledger only after constructing the local union.
        canonical = json.loads(z.read('canonical-l1-consultations.json'))
        ce = [tuple(e) for e in canonical['events_owner_offset_and_version']]
        cc = {(ce[a], ce[b]) for a, b in canonical['covers_earlier_later_indices']}
        if local_events != set(ce) or local_edges != cc:
            raise ValueError('Local union differs from the comparison ledger')
    events = sorted(local_events)
    index = {event: i for i, event in enumerate(events)}
    edges = {(index[a], index[b]) for a, b in local_edges}
    exact = graph_checks(events, edges)
    if exact['ordered_pairs'] != 159908 or exact['incomparable_pairs_of_witness_order'] != 317845:
        raise ValueError('Unexpected archived order')
    # Independent necessary-hypothesis controls.
    rejected = []
    for name, ev, ed in [
        ('rank_skip', [(0, 0), (1, 2)], {(0, 1)}),
        ('cycle', [(0, 0), (1, 1)], {(0, 1), (1, 0)}),
        ('disconnected', [(0, 0), (1, 1), (2, 0)], {(0, 1)}),
    ]:
        try:
            graph_checks(ev, ed)
        except ValueError:
            rejected.append(name)
        else:
            raise ValueError('Invalid control accepted: ' + name)
    diamond = graph_checks([(0, 0), (1, 1), (2, 1), (3, 2)], {(0, 1), (0, 2), (1, 3), (2, 3)})
    return {
        'status': 'passed',
        'scope': 'Order-faithful realization in a full smooth globally hyperbolic curved 3+1 spacetime, and restricted flat/Schwarzschild domains; no native count-volume faithfulness',
        'source_archive_sha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
        'local_exports_used': len(local_names),
        'canonical_consulted_after_local_union': True,
        'level_1': exact,
        'diamond_control': diamond,
        'rejected_controls': rejected,
        'native_physical_coordinates_constructed': False,
        'event_count_to_proper_volume_established': False,
        'physical_spacelike_certificates_supplied': 0,
        'physical_dimension_selected': False,
        'metric_response_to_native_matter_established': False,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    parser.add_argument('--archive', type=Path,
                        help='Local archive containing the 80 observer exports and comparison ledger')
    args = parser.parse_args()
    result = calculate(args.archive)
    receipt = HERE / 'causal_embedding_checks.json'
    if args.write:
        receipt.write_text(json.dumps(result, indent=2) + '\n')
    elif result != json.loads(receipt.read_text()):
        raise SystemExit('FAIL: finite embedding certificate differs from receipt')
    print(json.dumps(result, indent=2))
