"""Export a circular native aperture and its authenticated Observer 0 origin records."""
import argparse
from collections import deque
from hashlib import sha256
import json
from math import hypot
from pathlib import Path
import struct
import subprocess
import tempfile
import zlib

import numpy as np

from observer_volume import BANDS_HASH, fetch

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/LSS/data/volume-apertures.json"


def check(condition, message):
    if not condition:
        raise ValueError(message)


def level13_reports(keys, info, cache):
    """Decode every origin through v255 (including origins across root-face seams)."""
    manifest = json.loads(fetch(cache, "bands.json", BANDS_HASH))
    check(manifest["source_sha256"] == info["journal_sha256"], "Level 13 journal index mismatch")
    names = manifest["files"]
    parts = {}
    for ext in ("json", "idx", "bin"):
        name = "band-00000." + ext
        parts[ext] = fetch(cache, name, names[name]["sha256"])
    meta = json.loads(parts["json"])
    reports = {}
    for version, count in enumerate(meta["counts"]):
        lo, hi = meta["offsets"][version:version+2]
        blocks = struct.iter_unpack("<QII", parts["idx"][16*lo:16*hi])
        total = 0
        for pos, size, length in blocks:
            raw = zlib.decompress(parts["bin"][pos:pos+size])
            check(len(raw) == 5 * length, "Truncated Level 13 journal block")
            keys_in_block = np.cumsum(np.frombuffer(raw, "<u4", length), dtype=np.int64)
            packed = raw[4*length:]
            for idx, offset in enumerate(keys_in_block):
                if int(offset) in keys:
                    check(int(offset) not in reports, "Duplicate origin")
                    reports[int(offset)] = (version, packed[idx] // 4, packed[idx] % 4)
            total += length
        check(total == count, "Level 13 shell count differs")
    return reports, 255, {name: names[name]["sha256"] for name in names if name.startswith("band-00000.")}


def level202_reports(keys, info, directory):
    path = directory / "runs/level202-r3000/level202-central-journal.npz"
    digest = sha256(path.read_bytes()).hexdigest()
    check(digest == info["journal_sha256"], "Level 202 journal checksum mismatch")
    with np.load(path) as data:
        offsets = np.cumsum(data["offset_delta"], dtype=np.int64)
        versions = np.cumsum(data["version_delta"], dtype=np.int32)
        codes = data["port_and_load"]
    check(len(offsets) == info["totals"]["origins"] and (np.diff(offsets) > 0).all(),
          "Level 202 origin registry differs")
    reports = {}
    for offset in keys:
        j = np.searchsorted(offsets, offset)
        if j < len(offsets) and offsets[j] == offset:
            reports[offset] = (int(versions[j]), int(codes[j]) // 4, int(codes[j]) % 4)
    return reports, info["complete_through_version"], {path.name: digest}


def make_board(board, info, rer, cache):
    # At Level 13 the full carrier crosses the first ordinal shard at Observer 0.
    # At Level 202 the central observer and the entire aperture are in the certified core.
    center = int(info["observer_offset"])
    args = (["--address", info["observer_address"]] if board == "l13" else ["--station", str(center)])
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "slice.json"
        subprocess.run(["node", "tools/slice.mjs", "--board", board, *args, "--radius", "11",
                        "--budget", "512", "--output", str(path)], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
        patch = json.loads(path.read_text())
    check(patch["completed_radius"] == 11, "Aperture lacks its bounding ring")
    cutoff = .98 * min(hypot(*n["tangent"][:2]) for n in patch["nodes"] if n["ring"] == 11)
    rows = [n for n in patch["nodes"] if hypot(*n["tangent"][:2]) <= cutoff]
    rows.sort(key=lambda n: int(n["offset"]))
    keys = {int(n["offset"]) for n in rows}
    check(all(n["ring"] < 11 for n in rows), "Aperture includes outer boundary")
    source = rer / "model/candidate_laws/reciprocal_seam/v3"
    reports, until, manifest = (level13_reports(keys, info, cache) if board == "l13"
                                else level202_reports(keys, info, source))
    index = {int(n["offset"]): i for i, n in enumerate(rows)}
    stations = []
    edges = []
    for i, n in enumerate(rows):
        key = int(n["offset"])
        report = reports.get(key)
        if report:
            v, port, load = report
            check(0 <= load <= 2 and 0 <= port <= 3 and (v == 0) == (port == 3), "Invalid journal row")
            if n["initial_load"] is not None:
                check(load == n["initial_load"], "Origin load disagrees with its material archive")
        stations.append({"offset": key, "disk": [round(n["tangent"][j] / cutoff, 9) for j in range(2)],
                         "ring": n["ring"], "report": list(report) if report else None})
        for p in n["neighbors"]:
            peer = int(p["offset"]) if p["offset"] is not None else None
            if peer in index and key < peer:
                other = rows[index[peer]]
                back = other["neighbors"][p["reverse_slot"]]
                check(int(back["offset"]) == key and back["reverse_slot"] == p["slot"], "Nonreciprocal aperture")
                edges.append([i, p["slot"], index[peer], p["reverse_slot"]])
    ingress = {int(x) for x in info["suppliers"] if x is not None}
    check(all(k in keys for k in ingress), "Aperture excludes a central supplier")
    check(center in reports and reports[center][0] == 0, "Missing local reading")
    seen = {index[center]}
    queue = deque(seen)
    neigh = [[] for n in rows]
    for a, _, b, _ in edges:
        neigh[a].append(b)
        neigh[b].append(a)
    while queue:
        for j in neigh[queue.popleft()]:
            if j not in seen:
                seen.add(j)
                queue.append(j)
    check(len(seen) == len(rows), "Circular aperture disconnected")
    tag = None
    if board == "l202":
        footprint = 4791452431
        recorded = subprocess.check_output(["node", "tools/replay.mjs", "--board", board, "--id",
                                            str(footprint), "--observer", "receiver"], cwd=ROOT)
        replay = json.loads(recorded)
        sender, receiver = replay["forming_source_offset"], replay["station_offset"]
        check(sender in keys and receiver in keys, "Tagged native contact lies outside this aperture")
        selected = {s["stage"]: s for s in replay["stages"] if s["stage"] in ("formation", "delivery")}
        birth = next(v for v in selected["formation"]["local"] if v["kind"] == "gateway_receipt")
        incoming = next(v for v in selected["delivery"]["local"] if v["kind"] == "terminal_inbox")
        held = next(v for v in selected["delivery"]["local"] if v["kind"] == "held_partner_register")
        check("forming partner" in replay["roles"] and "booked receiver" in replay["roles"],
              "Tag no longer denotes its original partner booking")
        tag = {"component": footprint, "sender_index": index[sender], "receiver_index": index[receiver],
               "rank": birth["rank"], "forming_receipt": birth["byte"], "terminal_inbox": incoming["byte"],
               "held_register": held["byte"], "gateway_slot": incoming["gateway_slot"],
               "material_port": incoming["material_port"], "replay_sha256": sha256(recorded).hexdigest()}
    return {"center_index": index[center], "address_base": info["address_base"], "until": until,
            "center_address": info["observer_address"], "journal_sha256": info["journal_sha256"],
            "journal_inputs": manifest, "reported": len(reports), "stations": stations, "edges": edges,
            "tag": tag,
            "aperture_radius_local_units": cutoff, "chart_unit_sphere_radii": patch["geometry"]["local_scale"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rer", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    receipt = ROOT / "docs/LSS/data/observer-volume.json"
    journal = json.loads(receipt.read_text())
    data = {"format": 1, "observer_volume_sha256": sha256(receipt.read_bytes()).hexdigest(),
            "boards": {b: make_board(b, journal["boards"][b], args.rer.resolve(), args.cache)
                       for b in ("l13", "l202")}}
    raw = (json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n").encode()
    if args.verify:
        check(OUT.read_bytes() == raw, "Aperture release differs from verified inputs")
    else:
        OUT.write_bytes(raw)
    for name, board in data["boards"].items():
        print(name, len(board["stations"]), "stations;", len(board["edges"]), "gateways;",
              board["reported"], "origin reads through v" + str(board["until"]))
    print("sha256", sha256(raw).hexdigest())


if __name__ == "__main__":
    main()
