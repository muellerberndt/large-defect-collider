"""Certify the single-gateway full-stock permutation cost of transporting an unknown compact code."""
import argparse
from collections import Counter
import json
from pathlib import Path

import networkx as nx
import numpy as np

from compact_exchange_audit import DATA, digest


OUTPUT = "compact-custody-audit.json"


def port_permutations(graph):
    matcher = nx.algorithms.isomorphism.GraphMatcher(graph, graph)
    maps = [tuple(m[v] for v in range(12)) for m in matcher.isomorphisms_iter()]
    assert len(maps) == len(set(maps)) == 120
    return sorted(maps)


def native_path(graph, start, end, offset=0):
    vertices = nx.shortest_path(graph, start, end)
    return [(a + offset, b + offset) for a, b in zip(vertices, vertices[1:])]


def portal_word(graph, source, destination, gate_a, gate_b):
    """Conjugate a single gateway SWAP by internal native moves bringing each endpoint to its mouth."""
    inside = native_path(graph, source, gate_a) + native_path(graph, destination, gate_b, 12)
    return inside + [(gate_a, 12 + gate_b)] + list(reversed(inside))


def run_case(graph, source, target, slot_a, slot_b, maps):
    s_mouths, t_mouths = source["mouths_by_slot"], target["mouths_by_slot"]
    gate_a, gate_b = s_mouths[slot_a], t_mouths[slot_b]
    candidates = [m for m in maps if m[gate_a] == gate_b and {m[p] for p in s_mouths} == set(t_mouths)]
    assert len(candidates) == 2  # once the triangle and its facing corner are fixed, two frame orientations remain
    s_proj = np.array(source["projector_numerators"], dtype=int)
    t_proj = np.array(target["projector_numerators"], dtype=int)
    active = source["compact_support"]
    assert active == [i for i, row in enumerate(s_proj) if np.any(row)]
    assert len(active) == 6 and np.array_equal(s_proj.diagonal()[active], [2]*6)
    assert source["projector_denominator"] == target["projector_denominator"] == 6
    for m in candidates:
        assert np.array_equal(s_proj, t_proj[np.ix_(m,m)])
    mapping = candidates[0]
    # Start with a short-support ray. It passes at four crossings while the whole encoded reference remains incomplete.
    ray = np.array(source["basis_columns"][0])
    small_support = np.flatnonzero(ray)
    order = list(map(int,small_support)) + [s for s in active if s not in small_support]
    assert len(small_support) == 4 and np.dot(ray,ray) == 4
    labels = list(range(24));gates = 0;word = []
    visits = [];ref_visits = []
    for k, s in enumerate(order,1):
        requested = portal_word(graph, s, mapping[s], gate_a, gate_b)
        before = labels.copy()
        for a,b in requested:
            if a//12 != b//12:
                assert (a,b) == (gate_a,12+gate_b);gates += 1
            else:
                assert graph.has_edge(a%12,b%12)
            labels[a],labels[b] = labels[b],labels[a]
            word.append((a,b))
        expected = before.copy()
        expected[s],expected[12+mapping[s]] = expected[12+mapping[s]],expected[s]
        assert expected == labels and gates == k
        target_origins = [p for p in labels[12:] if p<12]
        # Marginal target occupation for a maximally entangled two-mode reference.
        ref_numerator = sum(s_proj[p,p] for p in target_origins)
        assert ref_numerator == 2*k
        selected_ray = sum(ray[p]**2 for p in target_origins)
        visits.append(int(selected_ray));ref_visits.append(int(ref_numerator//2))
    assert visits[3] == 4 and ref_visits[3] == 4
    # Direct induced coordinate map sends the *entire* two-dimensional code to the attached native target.
    permuted = np.zeros((24,24),dtype=int)
    extended = np.zeros_like(permuted);extended[:12,:12] = s_proj
    for i in range(24):
        for j in range(24):
            permuted[i,j] = extended[labels[i],labels[j]]
    wanted = np.zeros_like(permuted);wanted[12:,12:] = t_proj
    assert np.array_equal(permuted,wanted)
    point = active[0];blind = gate_a
    assert labels[12+mapping[point]] == point and blind in labels[:12]
    # An unencoded point source at any active port crosses fully with a single such path alignment.
    first_labels = list(range(24))
    for a,b in portal_word(graph,point,mapping[point],gate_a,gate_b):
        first_labels[a],first_labels[b] = first_labels[b],first_labels[a]
    assert point in first_labels[12:]
    return {"source_frame":source["frame"],"target_frame":target["frame"],
            "facing_slots":[slot_a,slot_b],"facing_ports":[gate_a,gate_b],
            "automorphism":list(mapping),"valid_facing_automorphisms":len(candidates),
            "ordered_source_ports":order,"ordered_target_ports":[mapping[s] for s in order],
            "native_swap_count":len(word),"single_gateway_uses":gates,
            "word_sha256":digest(bytes([24*a+b >> 8 for a,b in word])+bytes([(24*a+b)&255 for a,b in word])),
            "reference_target_sixths_after_each_use":ref_visits,
            "short_ray_target_quarters_after_each_use":visits,
            "point_challenge":{"source_port":point,"target_port":mapping[point],
                               "point_target_occupation_after_one_routed_swap":"1","target_compact_weight":"1/3"}}


def build(data):
    raw=(data/"compact-exchange-audit.json").read_bytes();audit=json.loads(raw)
    graph=nx.Graph();graph.add_nodes_from(range(12));graph.add_edges_from(audit["edges"])
    maps=port_permutations(graph);cases=[]
    for source in audit["frames"]:
        for target in audit["frames"]:
            for slot_a,slot_b in ((a,b) for a in range(3) for b in range(3)):
                cases.append(run_case(graph,source,target,slot_a,slot_b,maps))
    native=(data/"material-ports.json").read_bytes()
    assert digest(native)==audit["material_ports_sha256"]
    # The footprint-driven fixtures verify actual board incidence independently of the combinatorial catalogue.
    from exchange_rings import chart
    case_path=data/"probe-fixtures.json"
    if not case_path.exists():raise ValueError("Missing native gateway fixtures")
    assert digest(case_path.read_bytes())==audit["station_fixtures_sha256"]
    routes=json.loads(case_path.read_bytes())
    ports=json.loads(native);frame_for={tuple(f["mouths_by_slot"]):f["frame"] for f in audit["frames"]}
    counts=Counter()
    for fixture in routes["cases"]:
        nodes=fixture["nodes"];board=fixture["board"]
        fr=[frame_for[tuple(chart(ports,board,p))] for p in nodes]
        for i,a,j,b in fixture["ports"]:
            counts[(board,fr[i],fr[j],a,b)]+=1
    out={b:{"verified_gateway_instances":sum(v for (bo,*_),v in counts.items() if bo==b),
            "observed_frame_slot_combinations":sum(1 for bo,*_ in counts if bo==b)} for b in ("l13","l202")}
    costs=[c["native_swap_count"] for c in cases]
    return {"schema":"oph.ldc.compact-permutation-custody.v1",
            "domain":"One tagged down stock on blank collars, coordinate permutations implemented by full registered SWAPs, exactly one gateway crosses the source/target cut, and exterior/extraneous gateways are held throughout. The encoded comparison requires every vector in the two-dimensional source compact sector to occupy the disjoint target sector.",
            "compact_certificate_sha256":digest(raw),"native_fixture_sha256":digest(case_path.read_bytes()),
            "internal_graph_automorphisms":len(maps),"frame_slot_cases":len(cases),"archived_fixtures":out,
            "support_ports_per_frame":6,"universal_minimum_gateway_swaps":6,
            "target_occupation_reference_bound":"min(1,k/6) after k gateway uses",
            "point_source_challenge":"An unencoded point launched at an active source port can fully reach its mapped coordinate in one gateway use. Its target compact projection then has weight 1/3.",
            "short_ray_challenge":"After transferring its four nonzero coordinates a particular unit source ray occupies the target with certainty. The reference-averaged target occupation is 2/3 at that cut.",
            "independent_internal_schedule_total_swaps_range":[min(costs),max(costs)],"cases":cases}


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--data",type=Path,default=DATA);parser.add_argument("--output",type=Path);parser.add_argument("--verify",action="store_true")
    args=parser.parse_args();result=build(args.data)
    raw=json.dumps(result,sort_keys=True,separators=(",",":")).encode()+b"\n";dest=args.output or args.data/OUTPUT
    if args.verify:assert raw==dest.read_bytes()
    else:dest.write_bytes(raw)
    print(f"{result['frame_slot_cases']} frame/facing cases · six gateway uses · {result['archived_fixtures']} · {digest(raw)}")


if __name__=="__main__":main()
