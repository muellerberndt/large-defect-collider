"""Route a received weak stock across the measured chart into one vacant cell."""

import json
import subprocess
from collections import deque
from pathlib import Path
from tempfile import TemporaryDirectory

from exchange_rings import chart


ROOT = Path(__file__).resolve().parents[1]


def _slice(board, selection, radius, budget):
    with TemporaryDirectory() as directory:
        output = Path(directory) / "slice.json"
        subprocess.run(
            ["node", "tools/slice.mjs", "--board", board, *selection,
             "--radius", str(radius), "--budget", str(budget), "--output", str(output)],
            cwd=ROOT, check=True, stdout=subprocess.DEVNULL,
        )
        packet = json.loads(output.read_bytes())
    assert packet["completed_radius"] == radius
    return {node["offset"]: node for node in packet["nodes"]}


def _reciprocal(station, gate, nodes):
    back = nodes[gate["offset"]]["neighbors"][gate["reverse_slot"]]
    assert gate["verified"] and back["verified"]
    assert back["offset"] == station and back["reverse_slot"] == gate["slot"]
    assert back["enrolled"] == gate["peer_enrolled"] and back["peer_enrolled"] == gate["enrolled"]
    assert back["service_rank"] == gate["service_rank"]
    return back


def _cycle(internal, start):
    neighbors = [set() for _ in range(12)]
    for a, b in internal:
        neighbors[a].add(b)
        neighbors[b].add(a)
    assert all(len(row) == 5 for row in neighbors)

    def visit(path):
        if len(path) == 12:
            return path if start in neighbors[path[-1]] else None
        for port in sorted(neighbors[path[-1]].difference(path)):
            result = visit([*path, port])
            if result is not None:
                return result
        return None

    result = visit([start])
    assert result is not None
    return result


def route(case, internal):
    """Use a shortest enrolled route. Break ties by the boundary and port addresses."""
    board = case["board"]
    cells = case["cells"]
    by_station = {cell["offset"]: cell for cell in cells}
    assert board == "l202" and case["id"] == 4293383343 and len(cells) == 46
    nodes = _slice(board, ["--footprint", str(case["id"])], 5, len(cells))
    assert set(nodes) == set(by_station)
    frames = json.loads((ROOT / "docs/LSS/data/material-ports.json").read_bytes())
    mouths = {station: chart(frames, board, station) for station in nodes}
    assert all(mouths[s] == cell["mouths"] for s, cell in by_station.items())

    graph = {(s, p): set() for s in nodes for p in range(12)}
    for s in nodes:
        for a, b in internal:
            graph[s, a].add((s, b))
            graph[s, b].add((s, a))
    gateway_records = {}
    for i, p, j, q in case["gateways"]:
        s, t = cells[i]["offset"], cells[j]["offset"]
        gate = nodes[s]["neighbors"][mouths[s].index(p)]
        assert gate["offset"] == t and mouths[t][gate["reverse_slot"]] == q
        back = _reciprocal(s, gate, nodes)
        if gate["enrolled"] and back["enrolled"]:
            graph[s, p].add((t, q))
            graph[t, q].add((s, p))
            gateway_records[(s, p), (t, q)] = gate
            gateway_records[(t, q), (s, p)] = back

    receiver = case["formation"]["receiver_offset"]
    source = case["formation"]["source_offset"]
    [facing] = [g for g in nodes[receiver]["neighbors"] if g["offset"] == source]
    start = (receiver, mouths[receiver][facing["slot"]])
    assert (cells.index(by_station[receiver]) * 12 + start[1]) == 13
    parent = {start: None}
    distance = {start: 0}
    queue = deque([start])
    while queue:
        point = queue.popleft()
        for neighbor in sorted(graph[point]):
            if neighbor not in parent:
                parent[neighbor] = point
                distance[neighbor] = distance[point] + 1
                queue.append(neighbor)

    exits = []
    for s, node in nodes.items():
        for gate in node["neighbors"]:
            p = mouths[s][gate["slot"]]
            if ((s, p) in parent and gate["verified"] and gate["enrolled"] and
                    gate["peer_enrolled"] and gate["offset"] not in nodes):
                exits.append((distance[s, p], s, p, gate["offset"], gate["reverse_slot"]))
    _, s, p, outside, reverse_slot = min(exits)
    outside_record = _slice(board, ["--station", str(outside)], 0, 1)
    assert set(outside_record) == {outside}
    gate = nodes[s]["neighbors"][mouths[s].index(p)]
    _reciprocal(s, gate, outside_record)
    entry = chart(frames, board, outside)[reverse_slot]
    gateway_records[(s, p), (outside, entry)] = gate

    path = [(s, p)]
    while parent[path[-1]] is not None:
        path.append(parent[path[-1]])
    path.reverse()
    path.append((outside, entry))
    crossings = []
    for left, right in zip(path, path[1:]):
        if left[0] != right[0]:
            g = gateway_records[left, right]
            crossings.append({"from": list(left), "to": list(right), "slots": [g["slot"], g["reverse_slot"]],
                              "rank": g["service_rank"], "mutually_enrolled": True})

    # A booked full stock SWAP permutes identities. Every prior chart stock
    # survives. The only vacancy entering the chart comes from the last exchange.
    stocks = {point: point for point in graph}
    stocks.update({(outside, port): None for port in range(12)})
    initial = stocks.copy()
    for a, b in zip(path, path[1:]):
        assert stocks[a] == start
        stocks[a], stocks[b] = stocks[b], stocks[a]
    assert stocks[outside, entry] == start and stocks[s, p] is None
    assert all(stocks[outside, q] is None for q in range(12) if q != entry)
    assert {stock for stock in stocks.values() if stock is not None} == set(graph)
    for a, b in reversed(list(zip(path, path[1:]))):
        stocks[a], stocks[b] = stocks[b], stocks[a]
    assert stocks == initial
    return {
        "path": [list(point) for point in path], "swap_count": len(path) - 1,
        "outside_station": outside, "entry_port": entry, "cycle": _cycle(internal, entry),
        "gateway_crossings": crossings, "occupied_ports_before_and_after": len(graph),
        "chart_vacancy_after": [s, p], "inverse_restores_all_stocks": True,
        "preparation": "Twelve vacancies staged in the adjacent cell while its gateways are held.",
    }
