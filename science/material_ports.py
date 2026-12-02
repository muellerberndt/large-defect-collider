"""Encode the archived three gateway mouth labels, with a check on every station.

Level 13 inputs are manifest.json and records/00000.jlh (save as 00000.jlh) at
https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261201-coupled-v2/level13/
Level 202 inputs are keys.u64, ports.u8, rows.u8, neighbors.u32 and reverse.u8 at
https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261201-versioned-v3/observations/supplementary/level202-r3000/material/
The source checkout supplies the checksummed frame reader and reference digests.
"""
import argparse
from hashlib import file_digest
import json
from pathlib import Path
import sys

import numpy as np


OUTPUT = Path(__file__).resolve().parents[1] / "docs/LSS/data/material-ports.json"
BATCH = 262144


def digest(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def require(ok, message):
    if not np.all(ok):
        raise ValueError(message)


def addressed(keys, mouths, depth, frames, children):
    """Find the ancestor frame, then check its finite substitution on every row."""
    def decode(root, offsets):
        state = np.full(len(offsets), root, np.uint8)
        for order in reversed(range(depth)):
            state = children[state, (offsets >> (2 * order)) & 3]
        return frames[state]

    roots = [r for r in range(len(frames)) if np.array_equal(decode(r, keys[:1]), mouths[:1])]
    require(len(roots) == 1, "The first recorded triple does not select one encoding")
    root = roots[0]
    for start in range(0, len(keys), BATCH):
        section = slice(start, start+BATCH)
        require(decode(root, keys[section]) == mouths[section], "Gateway label differs from the archived mouth")
    require(keys[1:] > keys[:-1], "Station offsets must increase strictly")
    breaks = np.flatnonzero(np.diff(keys) > 1)
    starts = np.r_[keys[0], keys[breaks+1]]
    ends = np.r_[keys[breaks], keys[-1]]
    lengths = ends - starts + 1
    gaps = np.r_[starts[0], starts[1:] - ends[:-1] - 1]
    require(lengths.sum() == len(keys), "Coverage intervals differ from the archive")
    return {"chart_depth": depth, "root_frame": root, "verified_stations": len(keys),
            "coverage_gap_length_pairs": np.column_stack([gaps, lengths]).ravel().tolist()}


def build(rer, l13, l202, l202_ports):
    sys.path.insert(0, str(rer.resolve()))
    from model.candidate_laws.reciprocal_seam.coupled.spin_test.archive import MANIFESTS, shard_frames

    native = rer / "model/candidate_laws/reciprocal_seam/v3"
    manifest = l13 / "manifest.json"
    require(digest(manifest) == MANIFESTS["level13"], "Unexpected Level 13 archive manifest")
    entry = json.loads(manifest.read_bytes())["shards"][0]
    path = l13 / Path(entry["path"]).name
    # The archive's reader checks the shard digest, header, frame lengths and key order.
    packets = np.concatenate(list(shard_frames(path.read_bytes(), entry)))
    k13 = packets["keys"][:, 0].astype(np.uint64)
    m13 = packets["mouths"][:, :3]
    require(np.array_equal(k13, np.arange(len(k13))), "The Level 13 shard has missing offsets")

    # Learn the finite encoding from complete native sibling quartets. Its validity
    # at each depth and on Level 202 is established by the independent full comparison.
    frames, index = np.unique(m13, axis=0, return_inverse=True)
    require((frames < 12) & (np.diff(np.sort(frames.astype(int), axis=1), prepend=-1) > 0),
            "Invalid or repeated material port")
    children = np.unique(index.reshape(-1, 4), axis=0)
    require(np.array_equal(children[:, 0], np.arange(len(frames))), "Ambiguous child expansion")

    source = json.loads((native / "runs/level202-r3000/level202-central.json").read_bytes())
    port_id = json.loads((native / "spacetime/rank-attachment.json").read_bytes())["native_mouth_table_sha256"]
    hashes = source["inputs_sha256"]
    n = source["buffered_owners"]
    require(digest(l202_ports) == port_id, "Unexpected Level 202 material mouth table")
    m202 = np.memmap(l202_ports, dtype="u1", mode="r", shape=(n, 3))
    tables = {}
    for name, dtype, width in (("keys.u64", "<u8", 1), ("rows.u8", "u1", 48),
                               ("neighbors.u32", "<u4", 3), ("reverse.u8", "u1", 3)):
        require(digest(l202/name) == hashes[name], "Unexpected Level 202 " + name)
        tables[name] = np.memmap(l202/name, dtype=dtype, mode="r", shape=(n, width))

    boards = {"l13": addressed(k13, m13, 10, frames, children),
              "l202": addressed(tables["keys.u64"][:, 0], m202, 16, frames, children)}
    boards["l13"]["source_sha256"] = {path.name: entry["sha256"], manifest.name: MANIFESTS["level13"]}
    boards["l202"]["source_sha256"] = {name: hashes[name] for name in tables} | {"ports.u8": port_id}

    # Cross-check each acquired source's selected label and its peer's label
    # against the recorded sending/receiving material mouth fields.
    armed = np.flatnonzero(packets["receipt"][:, 22] == 1)
    rows = packets["receipt"][armed]
    slot = rows[:, 23]
    require(m13[armed, slot] == rows[:, 25], "Level 13 booking source mouth differs")
    require(packets["mouths"][armed, 3 + slot] == rows[:, 26], "Level 13 booking peer mouth differs")
    boards["l13"]["verified_two_mouth_bookings"] = len(armed)

    booked = 0
    for start in range(0, n, BATCH):
        batch = tables["rows.u8"][start:start+BATCH]
        local = np.flatnonzero(batch[:, 22] == 1)
        rows = batch[local]
        ids = start + local
        slot = rows[:, 23]
        peer = tables["neighbors.u32"][ids, slot]
        back = tables["reverse.u8"][ids, slot]
        require((peer < n) & (back < 3), "Level 202 booking lacks its peer chart")
        require(m202[ids, slot] == rows[:, 25], "Level 202 booking source mouth differs")
        require(m202[peer, back] == rows[:, 26], "Level 202 booking peer mouth differs")
        booked += len(ids)
    boards["l202"]["verified_two_mouth_bookings"] = booked
    return {"version": 1, "material_ports_by_slot": frames.tolist(),
            "child_frames": children.tolist(), "boards": boards}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rer", type=Path, required=True, help="reverse-engineering-reality checkout")
    parser.add_argument("--l13", type=Path, required=True, help="manifest.json and first .jlh shard")
    parser.add_argument("--l202", type=Path, required=True, help="registered radius-3000 material directory")
    parser.add_argument("--l202-ports", type=Path, help="override location of ports.u8")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    result = build(args.rer, args.l13, args.l202, args.l202_ports or (args.l202/"ports.u8"))
    raw = (json.dumps(result, separators=(",", ":")) + "\n").encode("ascii")
    if args.verify:
        require(args.output.read_bytes() == raw, "Published chart differs from export")
    else:
        args.output.write_bytes(raw)
    for board, report in result["boards"].items():
        print(board, report["verified_stations"], "stations,", report["verified_two_mouth_bookings"], "booked pairs")


if __name__ == "__main__":
    main()
