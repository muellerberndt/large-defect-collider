"""Local, disposable Level 202 test on a 16-ring core with 96 halo rings.

Pass the directory with the v5 worker's primary, catalogue and tables.bin.
No release data are read from or written to that directory.
"""

import argparse
import json
import subprocess
from pathlib import Path
from struct import pack
from tempfile import TemporaryDirectory

import verify_catalogue as v


def chart(folder):
    rings = {v.CENTRE: 0}
    band = set(rings)
    for depth in range(1, 113):
        band = {v.peer(i, s)[0] for i in band for s in range(3)} - rings.keys()
        rings.update(dict.fromkeys(band, depth))
    keys = sorted(rings)
    index = {i: k for k, i in enumerate(keys)}
    core = {i for i in keys if rings[i] <= 16}
    neighbours = {i: [v.peer(i, s)[0] for s in range(3)] for i in keys}
    ports = {i: [v.port(i, s) for s in range(3)] for i in keys}
    (folder / "keys.u64").write_bytes(b"".join(pack("<Q", i) for i in keys))
    (folder / "core-mask.u8").write_bytes(bytes(i in core for i in keys))
    (folder / "ports.u8").write_bytes(bytes(z for i in keys for z in ports[i]))
    (folder / "neighbors.u32").write_bytes(
        b"".join(
            pack("<I", index.get(j, 0xFFFFFFFF)) for i in keys for j in neighbours[i]
        )
    )
    (folder / "reverse.u8").write_bytes(
        bytes(v.peer(i, s)[1] for i in keys for s in range(3))
    )
    return rings, index, core, neighbours, ports


def compare(folder, worker):
    rings, index, core, graph, ports = chart(folder)
    n = str(len(index))
    seed = 2026120202
    cmd = [
        worker / "primary",
        "--geometry",
        folder,
        "--owners",
        n,
        "--seed",
        str(seed),
        "--shot",
        "0",
        "--keys",
        folder / "keys.u64",
        "--core",
        folder / "core-mask.u8",
        "--tables",
        worker / "tables.bin",
        "--rows",
        folder / "rows.u8",
        "--visits",
        folder / "visits.u8",
        "--electric",
        folder / "electric.i8",
        "--summary",
        folder / "summary.json",
        "--electric-summary",
        folder / "electric-summary.json",
    ]
    subprocess.run(cmd, check=True)
    c = json.loads(
        subprocess.check_output([worker / "catalogue", folder, folder, n, "slice"])
    )
    v.consistency(c)
    v.check_counts(
        c,
        json.loads((folder / "summary.json").read_bytes()),
        json.loads((folder / "electric-summary.json").read_bytes()),
    )
    # The outermost incomplete support has no appointment with missing neighbours.
    # Drop outside addresses only at that outer boundary when reconstructing ranks.
    bounded = {i: [j for j in graph[i] if j in index] for i in index}
    edges = [
        (i, s, j, graph[j].index(i))
        for i in index
        for s, j in enumerate(graph[i])
        if i < j and j in index
    ]
    init, stock, ref, visits = v.replay(bounded, edges, seed, 0)
    out = {g: [] for g in v.GROUPS}
    for edge in edges:
        i, s, j, t = edge
        if i in core and j in core:
            group, words = v.combined(i, s, j, t, visits, stock, ref, ports)
            out[group].append((*words[:2], 3 * index[i] + s, *words[3:]))
    v.matching("slice contacts", c["group_counts"], {g: len(a) for g, a in out.items()})
    out["footprints"], out["formations"], counts = v.groups(
        graph, edges, visits, ref, core
    )
    v.matching("slice formations", counts, {k: c[k] for k in counts})
    for k in ("complete_footprints", "rim_footprints"):
        v.check(counts[k] > 0, "missing coverage " + k)
    v.check(counts["footprint_edges"] > c["strict"], "no crossing incidence")
    matrix = [0] * 49
    for i in core:
        matrix[7 * init[i][0] + stock[i]] += 1
    v.matching("core contingency", c["transitions"], matrix)
    v.matching(
        "core charge",
        c["price_times_18"],
        sum(row[9] ** 2 for g in v.GROUPS[:-1] for row in out[g]),
    )
    # Match the independent, dependency-limited prediction to the binary worker records.
    central, dep = v.central()
    matched = {}
    for name, expected in out.items():
        raw = (folder / (name + ".bin")).read_bytes()
        v.binary(name, raw, expected)
        # Flip a local directed index, the component completeness bit or the first member index.
        pos = {"footprints": 38, "formations": 8}.get(name, 8)
        v.reject(
            lambda name=name, raw=raw, expected=expected, pos=pos: v.binary(
                name, v.altered(raw, pos), expected
            )
        )
        if name in v.GROUPS:
            for row in v.PAIR.iter_unpack(raw):
                a, b, h = row[:3]
                if max(rings[a], rings[b]) <= 3:
                    matched[3 * a + h % 3] = (name, row)
    v.matching("central coverage", sorted(matched), sorted(x["id"] for x in central))
    for x in central:
        name, row = matched[x["id"]]
        a, b, h, rank, t, p, q, src, dst, f, residual = row[:11]
        v.matching(
            "central endpoints",
            [
                [a, b],
                [h % 3, t],
                [p, q],
                [rings[a], rings[b]],
                rank,
                name.split("_")[0],
                bool(residual),
                None if f == -128 else f,
            ],
            [
                x[k]
                for k in (
                    "owners",
                    "slots",
                    "ports",
                    "rings",
                    "depth",
                    "kind",
                    "residual_strict",
                    "flux",
                )
            ],
        )
        for z, load, charge in (
            (src, "incoming", "charges_in"),
            (dst, "outgoing", "charges_out"),
        ):
            for tab, field in ((v.LOAD, load), (v.CHARGE, charge)):
                v.matching(
                    field,
                    [None, None] if z == 255 else [tab[z % 16], tab[z // 16]],
                    x[field],
                )
    return {
        "scope": "local Level 202 simulation, core 16 with halo 96",
        "owners": len(index),
        "core": len(core),
        "offers": c["offers"],
        **counts,
        "negative_controls": len(out),
        "central": len(central),
        "dependency_pairs": dep,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("worker", type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as temp:
        print(json.dumps(compare(Path(temp), args.worker.resolve()), indent=2))
