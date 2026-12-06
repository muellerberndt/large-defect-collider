"""Compare the row cameras and observer 0's catalogue with the original release arrays."""
import argparse
from collections import deque
from hashlib import sha256
import json
from pathlib import Path

import numpy as np


DATA = Path(__file__).resolve().parents[1] / "docs/LSS/data"
CAMERAS = DATA / "player-electric"
RELEASE = "20261203-electric-seams-v1"
MANIFESTS = {
    "level2": "1224d7926950ec05890252f9d3f1fd155bd05520b7ec89dd8f98c8635c094594",
    "level202-r3000": "4c394867bb29e6f11a783817708eb7e04e65405d9b2185c72eda04bb01a3bb47",
}


def verified(path, expected):
    digest = sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1 << 20), b""):
            digest.update(chunk)
    if digest.hexdigest() != expected:
        raise ValueError(f"Wrong source SHA-256 for {path}")
    return path


def check_first_receipts(nodes, first):
    """Compare every named observer–origin pair, including unreachable origins."""
    peers = {row[0]: [peer for peer, word in zip(row[4], row[6]) if word >> 4 != 3]
             for row in nodes}
    for observer in range(len(nodes)):
        versions = np.full(len(nodes), -1, dtype=int)
        versions[observer] = 0
        pending = deque([observer])
        while pending:
            current = pending.popleft()
            for peer in peers[current]:
                if versions[peer] < 0:
                    versions[peer] = versions[current] + 1
                    pending.append(peer)
        words = first[observer]
        native = np.where(words == 65535, -1, (words >> 4).astype(int))
        np.testing.assert_array_equal(versions, native, err_msg=f"First receipts of observer {observer}")


def check(archive, run):
    folder = archive / run
    manifest = json.loads(verified(folder / "manifest.json", MANIFESTS[run]).read_bytes())
    if (manifest["run"], manifest["release"]) != (run, RELEASE):
        raise ValueError(f"Wrong acquisition at {folder}")

    def source(name):
        return verified(folder / name, manifest["files"][f"{run}/{name}"]["sha256"])

    if run == "level2":
        with np.load(source("level2-seed2026120113.npz")) as record:
            keys = np.arange(manifest["owners"])
            rows, electric, ports, reverse, neighbors = (record[k] for k in
                ("primary_rows", "electric", "mouths", "reverse", "neighbors"))
            first = record["first_receipts"]
            study = json.loads((DATA / "causal/sphere-study.json").read_bytes())
            if study["observer"] != 0:
                raise ValueError("The sphere study uses a different observer")
            versions = first[0, first[0] != 65535] >> 4
            level = next(entry for entry in study["levels"] if entry["level"] == 2)
            np.testing.assert_array_equal(np.bincount(versions), level["observer_0"]["new_reports_per_version"])
        names = ("birth-level2",)
    else:
        def raw(filename, dtype, width):
            return np.memmap(source("material/" + filename), dtype=dtype, mode="r").reshape(-1, width)

        keys = raw("keys.u64", "<u8", 1).ravel()
        rows, electric = raw("rows.u8", "u1", 48), raw("electric.i8", "i1", 8)
        ports, reverse = raw("ports.u8", "u1", 3), raw("reverse.u8", "u1", 3)
        neighbors = raw("neighbors.u32", "<u4", 3)
        names = ("journal", "row9", "face")

    register = json.loads((CAMERAS / "manifest.json").read_bytes())
    for name in names:
        packet = json.loads(verified(CAMERAS / f"{name}.json", register["cameras"][name]["sha256"]).read_bytes())
        if (packet["run"], packet["release"]) != (run, RELEASE):
            raise ValueError(f"Wrong camera acquisition for {name}")
        nodes = packet["nodes"]
        indices = np.array([r[2] for r in nodes])
        native = rows[indices]
        ranks = native[:, 8:14].copy().view("<u2")
        for column, values in [(0, keys[indices]), (3, ports[indices]), (5, reverse[indices]),
                               (6, native[:, 4:7]), (7, ranks), (8, electric[indices])]:
            np.testing.assert_array_equal(values, [r[column] for r in nodes], err_msg=f"{name}, column {column}")
        inside = {r[0] for r in nodes}
        for r in nodes:
            adjacent = [int(keys[int(i)]) if i < len(keys) else None for i in neighbors[r[2]]]
            expected = [u if u in inside else None for u in adjacent]
            if expected != r[4]:
                raise ValueError(f"Wrong peer address at {name} owner {r[0]}")
        if run == "level2":
            check_first_receipts(nodes, first)
            print(f"{run} {name} · all {first.size} addressed first-receipt versions agree")
        print(f"{run} {name} · {len(nodes)} addressed rows match the original material and electric records")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path, help="The release observations directory")
    args = cli.parse_args()
    for run in MANIFESTS:
        check(args.observations, run)
