"""Trace the exact internal ports connecting successive external mouths of each archived station loop."""
import argparse
import hashlib
import json
from collections import deque
from pathlib import Path
import sys
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/LSS/data"


def chart(table, board, station):
    spec = table["boards"][board]
    end = 0
    covered = False
    spans = spec["coverage_gap_length_pairs"]
    for gap, length in zip(spans[::2], spans[1::2]):
        start = end + gap
        end = start + length
        if start <= station < end:
            covered = True
            break
    assert covered
    frame = spec["root_frame"]
    for shift in range(2 * (spec["chart_depth"] - 1), -1, -2):
        frame = table["child_frames"][frame][station >> shift & 3]
    return table["material_ports_by_slot"][frame]


def trace(source, target, neighbors):
    queue = deque([[source]])
    visited = {source}
    while queue:
        path = queue.popleft()
        if path[-1] == target:
            return path
        for neighbor in neighbors[path[-1]]:
            if neighbor not in visited:
                queue.append(path + [neighbor])
                visited.add(neighbor)
    raise ValueError("Unreachable mouth")


def build(rer):
    sys.path.insert(0, str(rer))
    from model.executable_model.carrier import CELL_SEAMS
    neighbors = [sorted(b if a == i else a for a, b in CELL_SEAMS if i in (a, b)) for i in range(12)]
    assert all(len(adj) == 5 for adj in neighbors)
    table = json.loads((DATA/"material-ports.json").read_bytes())
    fixtures = {f["id"]: f for f in json.loads((DATA/"probe-fixtures.json").read_bytes())["cases"]}
    rings = json.loads((DATA/"guide-rings.json").read_bytes())
    output = []
    for ring in rings:
        fixture = fixtures[ring["id"]]
        with TemporaryDirectory() as tmp:
            path = Path(tmp)/"patch.json"
            subprocess.run(["node","tools/slice.mjs","--board",ring["board"],"--footprint",str(ring["id"]),
                            "--radius",str(fixture["radius"]),"--output",str(path)],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
            patch = json.loads(path.read_bytes())
        stations = [{k:n[k] for k in ("offset","world","tangent")} for n in patch["nodes"] if n["offset"] in patch["path"]]
        geometry = {k:patch["geometry"][k] for k in ("basis_x","basis_y","world_anchor","local_scale")}
        sites = []
        bypasses = []
        for i, ix in enumerate(ring["ring_indices"]):
            station = fixture["nodes"][ix]
            ports = chart(table, ring["board"], station)
            enter = ring["facing_slots"][i-1][1]
            exit_slot = ring["facing_slots"][i][0]
            assert enter != exit_slot
            route = trace(ports[enter], ports[exit_slot], neighbors)
            assert len(route) == 3
            other = sorted(set(neighbors[route[0]]) & set(neighbors[route[-1]]) - {route[1]})
            assert other and other[0] != route[1]
            bypasses.append({"station":station,"port":other[0],
                             "slot":ports.index(other[0]) if other[0] in ports else None,
                             "ends":[len(sites), len(sites)+len(route)-1]})
            for port in route:
                sites.append({"station":station, "port":port, "slot":ports.index(port) if port in ports else None})
        assert len({(x["station"], x["port"]) for x in sites}) == len(sites)
        ext = 0
        for a,b in zip(sites, sites[1:]+sites[:1]):
            if a["station"] == b["station"]:
                assert b["port"] in neighbors[a["port"]]
            else:
                ai, bi = (fixture["nodes"].index(x["station"]) for x in (a,b))
                facing = [ai, a["slot"], bi, b["slot"]]
                assert facing in fixture["ports"] or facing[2:] + facing[:2] in fixture["ports"]
                ext += 1
        assert ext == 6 and len(sites) % 2 == 0
        output.append({"board":ring["board"], "id":ring["id"], "sites":sites, "bypasses":bypasses, "stations":stations, "geometry":geometry, "external_links":ext,
                       "survey_sha256":ring["archive_shard_sha256"]})
    paths = [DATA/"guide-rings.json", DATA/"material-ports.json", rer/"model/executable_model/carrier.py",
             rer/"model/experiments/joined_seam/replay.py", rer/"model/experiments/joined_seam/README.md"]
    return {"schema":1, "rings":output, "inputs":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rer", type=Path, default=ROOT.parent/"reverse-engineering-reality")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    data = build(args.rer)
    payload = (json.dumps(data, separators=(",", ":")) + "\n").encode()
    dest = DATA/"exchange-rings.json"
    if args.verify:
        assert payload == dest.read_bytes()
    else:
        dest.write_bytes(payload)
    print([(r["board"], r["id"], len(r["sites"])) for r in data["rings"]])
