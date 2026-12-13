"""Reuse the reference graph equivalence on every complete repair footprint."""

from functools import lru_cache
import json
from pathlib import Path
import sys

import numpy as np

from compact import MANIFEST, N, require
from directory import Writer

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "electric_catalogue"))
from build import EDGE, graph_class  # noqa: E402


@lru_cache(maxsize=32768)
def signature(pattern):
    faces = {}
    links = []
    for a, b, x, y in pattern:
        require(
            faces.setdefault(a, x) == x and faces.setdefault(b, y) == y,
            "face disagreement",
        )
        links.append((a, b))
    require(sum(faces.values()) == 0, "uncancelled face sum")
    return graph_class(faces, links)


def classify(edges, starts, sizes, good):
    definitions = {("single_seam_dipole", "single"): 1}
    kinds = good.astype(np.uint32)
    for idx in np.flatnonzero(good & (sizes > 1)):
        labels = {}
        part = edges[starts[idx] : starts[idx + 1]]
        pattern = tuple(
            (labels.setdefault(a, len(labels)), labels.setdefault(b, len(labels)), x, y)
            for a, b, x, y in zip(
                *(part[k].tolist() for k in ("left", "right", "ca", "cb"))
            )
        )
        key = signature(pattern)
        kinds[idx] = definitions.setdefault(key, len(definitions) + 1)
    return definitions, kinds


def build(work):
    require((work / "verified").read_text().strip() == MANIFEST, "unverified input")
    edges = np.memmap(work / "edges.bin", EDGE, "r")
    start = np.r_[
        0,
        np.flatnonzero(edges["component"][1:] != edges["component"][:-1]) + 1,
        len(edges),
    ]
    size = np.diff(start)
    valid = edges["complete"][start[:-1]] == 1
    print(len(edges), len(size), int(valid.sum()), int(size.max()), flush=True)
    single = (size == 1) & valid
    first = start[:-1][single]
    require(np.all(edges["ca"][first] + edges["cb"][first] == 0), "single disagreement")
    definitions, classes = classify(edges, start, size, valid)
    print("classified", len(definitions), signature.cache_info(), flush=True)
    keys = np.memmap(work / "keys.u32", "<u4", "r")
    flux = np.memmap(work / "electric.i8", "i1", "r", shape=(N, 8))
    rows = np.memmap(work / "compact.u8", "u1", "r", shape=(N, 18))
    core = np.memmap(work / "core-mask.u8", "u1", "r")
    peer = np.memmap(work / "neighbors.u32", "<u4", "r", shape=(N, 3))
    a, b, s = edges["a"], edges["b"], edges["sa"]
    complete = edges["complete"] == 1
    ids = keys[a].astype(np.uint64) * 3 + s.astype(np.uint64)
    require(
        np.all(np.minimum.reduceat(ids, start[:-1]) == edges["component"][start[:-1]]),
        "component keys",
    )
    transfer = (flux[a, s] != 0) & complete
    keep = np.flatnonzero(complete & (rows[a, 10] == 1))
    source = a[keep]
    y = peer[source, rows[source, 11]]
    keep = keep[(y != b[keep]) & (core[y] == 1)]
    third = np.zeros(len(edges), dtype=np.uint8)
    third[keep] = 1
    z = (rows[a, 13] & 3) == 2
    upper = (rows[a, 15] & 1) == 1
    stats = dict(
        complete_seams=int(complete.sum()),
        complete_components=int(valid.sum()),
        boundary_components=int((~valid).sum()),
        boundary_seams=int((~complete).sum()),
        z_lower=int((third & z & ~upper).sum()),
        z_upper=int((third & z & upper).sum()),
        max_size=int(size[valid].max()),
    )

    def totals(values):
        return np.bincount(classes, weights=np.add.reduceat(values, start[:-1])).astype(
            int
        )

    signed, count, repairs, work_units, deliveries = (
        totals(x)
        for x in (
            transfer,
            np.ones(len(edges), np.uint8),
            rows[a, 0] == 2,
            edges["work"],
            third,
        )
    )
    stats["third"] = int(len(keep))
    stats["moving"] = int(transfer.sum())
    freq = np.bincount(classes)
    order = np.argsort(classes, kind="stable")
    ends = np.cumsum(freq)
    profiles = []
    with (work / "footprints.bin").open("wb") as stream:
        writer = Writer(stream)
        for (shape, key), i in definitions.items():
            hits = order[ends[i - 1] : ends[i]]
            first = start[hits]
            codes = ids[first]
            require(np.all(codes == edges["component"][first]), "anchor ordering")
            # The same booking and repair reader opens these lower-address anchors.
            writer.add(str(i), a[first] * 3 + s[first].astype(np.uint32))
            profiles.append(
                dict(
                    shape=shape,
                    code=key,
                    size=int(size[hits[0]]),
                    seams=int(count[i]),
                    positive_marks=int(repairs[i]),
                    work_half_gaps=int(work_units[i]),
                    moving=int(signed[i]),
                    third=int(deliveries[i]),
                    id=i,
                )
            )
        directory = writer.finish()
    for p in profiles:
        p.update(directory[str(p["id"])])
        require(p["size"] * p["count"] == p["seams"], "mixed size profile")
    print(stats, flush=True)
    (work / "footprints.json").write_text(
        json.dumps(
            dict(manifest_sha256=MANIFEST, stats=stats, classes=profiles),
            separators=(",", ":"),
        )
        + "\n"
    )


if __name__ == "__main__":
    build(Path(sys.argv[1]))
