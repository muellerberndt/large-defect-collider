"""Make every paired comparison addressable by kind and ordinal on the Collider."""

from collections import defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

from compact import MANIFEST, N, require

GROUPS = ("held_to_held", "held_to_nonsingle", "formed_to_third", "formed_to_partner")
BLOCK = 65536


class Writer:
    """Each page contains increasing 3*row + slot identifiers within a group."""

    def __init__(self, stream):
        self.stream = stream
        self.pages = defaultdict(list)
        self.pending = defaultdict(lambda: np.empty(0, "<u4"))

    def emit(self, label, chunk):
        if not len(chunk):
            return
        require(np.all(chunk[1:] > chunk[:-1]), "out of order")
        delta = np.diff(chunk, prepend=np.uint32(0)).astype("<u4")
        # Transpose byte lanes for compression, retaining the first absolute id.
        blob = gzip.compress(
            delta.view("u1").reshape(-1, 4).T.tobytes(), compresslevel=1, mtime=0
        )
        # Match the deposited macOS gzip header. Python 3.13 otherwise writes
        # 255 here, changing every page digest even for identical records.
        blob = blob[:9] + b"\x13" + blob[10:]
        self.pages[label].append(
            [self.stream.tell(), len(blob), len(chunk), sha256(blob).hexdigest()]
        )
        self.stream.write(blob)

    def add(self, name, codes):
        if not len(codes):
            return
        data = np.concatenate([self.pending[name], codes.astype("<u4")])
        i = 0
        while i + BLOCK <= len(data):
            self.emit(name, data[i : i + BLOCK])
            i += BLOCK
        self.pending[name] = data[i:].copy()

    def finish(self):
        for name, data in self.pending.items():
            self.emit(name, data)
        return {
            k: {"count": sum(x[2] for x in pages), "pages": pages}
            for k, pages in sorted(self.pages.items())
        }


def contacts(folder, out):
    def native(file, width, dtype):
        return np.memmap(folder / file, dtype, "r", shape=(N, width))

    core = native("core-mask.u8", 1, "u1")[:, 0]
    peer = native("neighbors.u32", 3, "<u4")
    rows = native("compact.u8", 18, "u1")
    e = native("electric.i8", 8, "i1")
    step = 1048576
    for start in range(0, N, step):
        stop = min(start + step, N)
        a = np.arange(start, stop, dtype=np.uint32)
        a = a[core[a] == 1]
        b = peer[a]
        mask = core[b] == 1
        first = mask & (b > a[:, None])
        kind = rows[a, 4:7] >> 4
        code = 3 * a[:, None] + np.arange(3, dtype=np.uint32)
        out.add("quiet", code[first & (kind == 0)])
        out.add("abstained", code[first & (kind == 3)])
        for d in (-3, 0, 3):
            out.add("strict/" + str(d), code[first & (kind == 1) & (e[a, :3] == d)])
        out.add("boundary", code[~mask])
        x = a[rows[a, 10] == 1]
        slot = e[x, 7]
        require((slot >= 0).all() and (slot < 3).all(), "missing issuer slot")
        x = x[core[peer[x, slot]] == 1]
        slot = e[x, 7].astype(np.uint32)
        y = peer[x, slot]
        group = np.where(
            rows[x, 2] == 2,
            np.where(rows[x, 3] == slot, 3, 2),
            np.where(rows[y, 2] == 1, 0, 1),
        )
        d = e[x, 3] - e[x, slot]
        require(np.all(d == e[y, 6] - e[x, 6]), "issuer sign")
        block = group * 9 + d + 4
        codes = 3 * x + slot
        for j in np.unique(block):
            out.add(GROUPS[j // 9] + "/" + str(j % 9 - 4), codes[block == j])


def build(work):
    require((work / "verified").read_text().strip() == MANIFEST, "unverified input")
    path = work / "contacts.bin"
    with path.open("wb") as f:
        w = Writer(f)
        contacts(work, w)
        info = w.finish()
    keys = np.memmap(work / "keys.u32", "<u4", "r")
    require(len(keys) == N, "key length")
    (work / "anchors.bin").write_bytes(keys[::4096].tobytes())
    desc = dict(
        groups=info, page_size=BLOCK, address_step=4096, manifest_sha256=MANIFEST
    )
    for name in ("anchors", "contacts"):
        f = work / (name + ".bin")
        with f.open("rb") as src:
            h = sha256()
            while data := src.read(1024**2):
                h.update(data)
        desc[name] = dict(bytes=f.stat().st_size, sha256=h.hexdigest())
    (work / "directory.json").write_text(json.dumps(desc, separators=(",", ":")) + "\n")
    print({k: v["count"] for k, v in info.items()}, flush=True)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
