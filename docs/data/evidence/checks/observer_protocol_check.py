#!/usr/bin/env python3
"""Finite same-protocol check against retained public JS/WASM branch states.

This is a retained-data replay, not a fresh browser run, a smooth-metric
computation, or a continuum-field certificate. The three logical matrices
are spelled out independently of the public runner; no private import is used.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
from collections import defaultdict, deque
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
TOL = 5e-10
PROJECTORS = {"flux": np.array([[1, 0], [0, 0]], dtype=complex),
              "phase": np.array([[1, -1], [-1, 1]], dtype=complex)/2}
SWAP = np.array([[0, 1], [1, 0]], dtype=complex)
INPUT_SHA256 = "6d4273fbe56264e6993b48fe5e83cdd70ffe3e810334f2641c907d5858578e4d"
BANK_SHA256 = "37aa886ef045f5e4d13226e84f2d7e7f3b9cee9e036ca4c1b2779853dc0f9903"


def matrix(values, d):
    a = np.asarray(values, dtype=float)
    return (a[0::2] + 1j*a[1::2]).reshape(d, d)


def outcomes(journal):
    return tuple(str(x["outcome"]) for x in journal)


def setting(spec, journal):
    if isinstance(spec, str):
        return spec
    return spec["cases"][str(journal[spec["record"]]["outcome"])]


def replay(protocol):
    r = protocol["preparation"]["referenceDim"]
    d = 2*r
    branches = [(matrix(protocol["preparation"]["density"], d), [])]
    for operation in protocol["operations"]:
        nxt = []
        for rho, journal in branches:
            name = operation["op"]
            if name == "swap":
                u = np.kron(SWAP, np.eye(r))
                nxt.append((u@rho@u.conj().T, journal))
                continue
            s = setting(operation["setting"], journal)
            q = np.kron(PROJECTORS[s], np.eye(r))
            if name == "phase":
                u = np.eye(d)+(np.exp(-1j*operation["theta"])-1)*q
                nxt.append((u@rho@u.conj().T, journal))
                continue
            assert name == "read", name
            admitted = operation.get("admitted", True)
            maps = (q, np.eye(d)-q, np.zeros((d, d))) if admitted else (
                np.zeros((d, d)), np.zeros((d, d)), np.eye(d))
            for label, k in zip((0, 1, "refused"), maps):
                out = k@rho@k.conj().T
                entry = {"setting": s, "outcome": label,
                         "probability": float(np.trace(out).real)}
                nxt.append((out, journal+[entry]))
        branches = nxt
    return branches


def closure(vertices, edges):
    children = {v: set() for v in vertices}
    indegree = {v: 0 for v in vertices}
    for a, b in edges:
        if b not in children[a]:
            children[a].add(b)
            indegree[b] += 1
    todo = deque(sorted(v for v, n in indegree.items() if n == 0))
    order = []
    while todo:
        v = todo.popleft()
        order.append(v)
        for w in sorted(children[v]):
            indegree[w] -= 1
            if indegree[w] == 0:
                todo.append(w)
    assert len(order) == len(vertices), "causal cycle"
    rank = {v: 0 for v in vertices}
    reach = {v: set() for v in vertices}
    for v in order:
        for w in children[v]:
            rank[w] = max(rank[w], rank[v]+1)
    for v in reversed(order):
        for w in children[v]:
            reach[v].add(w)
            reach[v].update(reach[w])
    return rank, reach


def compile_graph(protocol):
    """Add transport/copy operations explicitly; these are not measured data."""
    vertices = {"prep", "reference-output"}
    edges = {("prep", "reference-output")}
    required = set(edges)
    previous = "prep"
    reads = []
    receipts = []
    for n, op in enumerate(protocol["operations"]):
        gate = f"gate-{n}"
        vertices.add(gate)
        # Every operation touches the same pair carrier; all are dependencies,
        # including coherent phases and swap operations with no journal entry.
        edges.add((previous, gate))
        required.add((previous, gate))
        previous = gate
        if isinstance(op.get("setting"), dict):
            source = reads[op["setting"]["record"]]
            edges.add((source, gate))
            required.add((source, gate))
        if op["op"] == "read":
            reads.append(gate)
            receipt = f"receipt-{len(reads)-1}"
            vertices.add(receipt)
            edges.add((gate, receipt))
            required.add((gate, receipt))
            if receipts:
                edges.add((receipts[-1], receipt))
                required.add((receipts[-1], receipt))
            receipts.append(receipt)
    return vertices, edges, required


def require_declared_dependencies(vertices, edges, required):
    assert required <= edges, "missing declared quantum/control/record dependency"
    return closure(vertices, edges)


def grade(vertices, edges):
    rank, reach = closure(vertices, edges)
    expanded = set(vertices)
    subdivided = set()
    for n, (a, b) in enumerate(sorted(edges)):
        last = a
        for t in range(rank[a]+1, rank[b]):
            v = f"identity-{n}-{t}"
            expanded.add(v)
            rank[v] = t
            subdivided.add((last, v))
            last = v
        subdivided.add((last, b))
    assert all(rank[b] == rank[a]+1 for a, b in subdivided)
    _, after = closure(expanded, subdivided)
    for a in vertices:
        assert after[a] & vertices == reach[a]
    return len(expanded)-len(vertices), len(vertices)**2


def coarse_states(branches, length):
    groups = defaultdict(lambda: np.zeros_like(branches[0][0]))
    for rho, journal in branches:
        groups[outcomes(journal)[:length]] += rho
    return groups


def tower_residual(branches):
    # At the same terminal cut, forgetting labels is a convex mixture.
    # No intermediate disturbing operation is inserted or deleted here.
    levels = {n: coarse_states(branches, n) for n in (0, 1, 3)}
    residual = 0.0
    positive = 0
    for coarse, fine in ((0, 1), (1, 3), (0, 3)):
        for h, numerator in levels[coarse].items():
            p = np.trace(numerator).real
            if p <= TOL:
                continue
            state = numerator/p
            assert np.linalg.eigvalsh((state+state.conj().T)/2).min() > -TOL
            mixture = np.zeros_like(state)
            for hh, substate in levels[fine].items():
                if hh[:coarse] == h:
                    # (p(hh)/p(h))*rho_hh = substate/p(h), including zero arms.
                    mixture += substate/p
            residual = max(residual, float(np.max(np.abs(state-mixture))))
            positive += 1
    return residual, positive


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path,
                        help="Write the complete receipt here; omit for a read-only verification run")
    args = parser.parse_args()
    input_path = HERE/"observer_protocol_inputs.json"
    bank_path = HERE/"observer_protocol_public_records.json.gz"
    assert digest(input_path) == INPUT_SHA256, "protocol input hash mismatch"
    assert digest(bank_path) == BANK_SHA256, "retained public bank hash mismatch"
    for projector in PROJECTORS.values():
        assert np.array_equal(projector, projector.conj().T)
        assert np.array_equal(projector@projector, projector)
    assert np.array_equal(SWAP@SWAP, np.eye(2))
    inputs = json.loads(input_path.read_text())
    bank = json.loads(gzip.decompress(bank_path.read_bytes()))
    records = {row["id"]: row for row in bank["protocols"]}
    maximum = {"branch_matrix": 0.0, "branch_probability": 0.0,
               "prefix_probability": 0.0, "coarse_history_tower": 0.0}
    branches_checked = 0
    tower_cases = 0
    reachability_pairs = 0
    graph_summaries = []
    for row in inputs["protocols"]:
        protocol = row["protocol"]
        expected = replay(protocol)
        d = 2*protocol["preparation"]["referenceDim"]
        for backend in ("js", "wasm"):
            actual = records[row["id"]][backend]
            assert actual["protocol"] == protocol
            observed = {outcomes(b["journal"]): b for b in actual["branches"]}
            assert len(observed) == len(expected) == 27
            for rho, journal in expected:
                b = observed[outcomes(journal)]
                maximum["branch_matrix"] = max(maximum["branch_matrix"],
                    float(np.max(np.abs(rho-matrix(b["density"], d)))))
                maximum["branch_probability"] = max(maximum["branch_probability"],
                    abs(np.trace(rho).real-b["probability"]))
                for e, a in zip(journal, b["journal"]):
                    assert e["setting"] == a["setting"]
                    maximum["prefix_probability"] = max(maximum["prefix_probability"],
                        abs(e["probability"]-a["probability"]))
                branches_checked += 1
            retained_branches = [(matrix(b["density"], d), b["journal"])
                                 for b in actual["branches"]]
            residual, count = tower_residual(retained_branches)
            maximum["coarse_history_tower"] = max(maximum["coarse_history_tower"], residual)
            tower_cases += count
        vertices, edges, required = compile_graph(protocol)
        require_declared_dependencies(vertices, edges, required)
        extra, pairs = grade(vertices, edges)
        reachability_pairs += pairs
        # A graph that retains only journal causation would lose this quantum
        # dependency despite leaving some terminal ordering paths in place.
        broken = edges-{("gate-1", "gate-2")}
        rejected = False
        try:
            require_declared_dependencies(vertices, broken, required)
        except AssertionError:
            rejected = True
        assert rejected
        graph_summaries.append({"id": row["id"], "operation_vertices": len(vertices),
                                "identity_subdivisions": extra,
                                "omitted_carrier_edge_rejected": rejected})
    assert all(value < TOL for value in maximum.values()), maximum
    receipt = {
        "schema": "ldc.observer-operational-assembly.v1",
        "status": "passed",
        "scope": "independent logical replay against retained public JS/WASM matrices; finite declared-operation DAG and observer conditioning",
        "exclusions": ["fresh public execution", "smooth metric computation", "universal instrument access", "continuum QFT", "sourced gravity"],
        "retained_ldc_commit": bank["ldcCommit"],
        "retained_electric_law_pin": bank["electricLawPin"],
        "input_sha256": digest(input_path),
        "retained_public_bank_gzip_sha256": digest(bank_path),
        "logical_oracle": "P=diag(1,0), E=[[1,-1],[-1,1]]/2, X=[[0,1],[1,0]]",
        "retained_source_hashes": bank["sources"],
        "retained_node_version": bank["nodeVersion"],
        "retained_coherent_abi": bank["coherentAbi"],
        "retained_source_custody": bank["custody"],
        "source_custody_scope": "Source hashes are retained provenance; no source checkout or WASM binary is executed by this replay.",
        "checker_sha256": digest(Path(__file__)),
        "protocols": len(inputs["protocols"]),
        "reference_dimensions": sorted({p["protocol"]["preparation"]["referenceDim"] for p in inputs["protocols"]}),
        "branch_matrices_checked": branches_checked,
        "positive_coarse_history_cases": tower_cases,
        "original_vertex_reachability_pairs": reachability_pairs,
        "tolerance": TOL,
        "maximum_residuals": maximum,
        "graphs": graph_summaries,
    }
    if args.output:
        args.output.write_text(json.dumps(receipt, indent=2)+"\n")
    print(json.dumps(receipt, indent=2))


if __name__ == "__main__":
    main()
