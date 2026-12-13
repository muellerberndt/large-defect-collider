"""Stream and authenticate the native rows before the weak-current scan."""

from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

from compact import MANIFEST, N, require

# Packed material offsets 0–7, 8–9, 10–20, 21–23 are native 0–7, 22–23, 29–39, 45–47.


def copy_windows(source, scratch):
    manifest = (source / "manifest.json").read_bytes()
    require(sha256(manifest).hexdigest() == MANIFEST, "wrong run")
    spec = json.loads(manifest)["files"]
    scratch.mkdir()
    for file, size in (
        ("rows.u8", 48),
        ("electric.i8", 8),
        ("core-mask.u8", 1),
        ("neighbors.u32", 12),
        ("reverse.u8", 3),
        ("ports.u8", 3),
        ("keys.u64", 8),
    ):
        entry = spec[f"level202-r13952/material/{file}"]
        require(entry["bytes"] == N * size, "wrong length")
        h = sha256()
        with (source / "material" / file).open("rb") as inp, (scratch / file).open(
            "xb"
        ) as out:
            while buf := inp.read(524288 * size):
                h.update(buf)
                if file == "rows.u8":
                    a = np.frombuffer(buf, "u1").reshape(-1, 48)
                    buf = np.column_stack(
                        (a[:, :8], a[:, 22:24], a[:, 29:40], a[:, 45:])
                    ).tobytes()
                elif file == "keys.u64":
                    a = np.frombuffer(buf, "<u8")
                    require(a.max() < 2**32, "offset overflow")
                    buf = a.astype("<u4").tobytes()
                out.write(buf)
            require(inp.tell() == N * size and h.hexdigest() == entry["sha256"], file)
        print("Verified", file, flush=True)
    (scratch / "keys.u64").rename(scratch / "keys.u32")
    (scratch / "verified").write_text(MANIFEST + "\n")


if __name__ == "__main__":
    copy_windows(*map(Path, sys.argv[1:]))
