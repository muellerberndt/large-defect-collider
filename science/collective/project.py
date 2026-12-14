"""Stream and authenticate the native rows of one Level 202 run and keep what the group census reads.

Usage: python project.py SOURCE WORK

SOURCE is a mounted run directory of release 20261203-electric-seams-v1 or of the v4 campaign
(level202-rNNNN with manifest.json and material/). WORK is a new directory. Every file is hashed
against the run's manifest while it streams, and the directory must carry the name of the run
that its manifest names. The projection is that of science/reciprocal_seam_v4/weak_inputs.py for any run:
packed material offsets 0-7, 8-9, 10-20, 21-23 are native 0-7, 22-23, 29-39, 45-47, and
keys.u64 becomes keys.u32. In the same pass over rows.u8, WORK/ranks.u16 keeps native bytes
8 + 2s and 9 + 2s of each home as one little-endian number, the rank of the native service at
slot s. A rank orders services. It is no time on any observer's clock.

WORK/run.json names the run, its owners, seed and release and the manifest SHA-256, and
WORK/verified holds the manifest SHA-256, as weak_inputs.py writes it.
"""

from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

FILES = (
    ("rows.u8", 48),
    ("electric.i8", 8),
    ("core-mask.u8", 1),
    ("neighbors.u32", 12),
    ("reverse.u8", 3),
    ("ports.u8", 3),
    ("keys.u64", 8),
)


def require(ok, what):
    if not ok:
        raise ValueError(what)


def main(source, work):
    raw = (source / "manifest.json").read_bytes()
    digest = sha256(raw).hexdigest()
    manifest = json.loads(raw)
    run, n = manifest["run"], manifest["owners"]
    require(run == source.name and isinstance(n, int) and 0 < n < 2**32, "manifest of another run")
    work.mkdir()
    for file, size in FILES:
        entry = manifest["files"][f"{run}/material/{file}"]
        require(entry["bytes"] == n * size, f"{file}: wrong length")
        h = sha256()
        with (source / "material" / file).open("rb") as inp, (work / file).open("xb") as out:
            ranks = (work / "ranks.u16").open("xb") if file == "rows.u8" else None
            while buf := inp.read(524288 * size):
                h.update(buf)
                if file == "rows.u8":
                    a = np.frombuffer(buf, "u1").reshape(-1, 48)
                    ranks.write((a[:, 8:14:2].astype("<u2") | (a[:, 9:14:2].astype("<u2") << 8)).tobytes())
                    buf = np.column_stack((a[:, :8], a[:, 22:24], a[:, 29:40], a[:, 45:])).tobytes()
                elif file == "keys.u64":
                    a = np.frombuffer(buf, "<u8")
                    require(a.max() < 2**32, "offset overflow")
                    buf = a.astype("<u4").tobytes()
                out.write(buf)
            if ranks:
                ranks.close()
            require(inp.tell() == n * size and h.hexdigest() == entry["sha256"], f"{file}: digest")
        print("Verified", file, flush=True)
    (work / "keys.u64").rename(work / "keys.u32")
    (work / "run.json").write_text(json.dumps({"run": run, "owners": n, "reporting": manifest.get("reporting_owners"),
                                               "seed": manifest["seed"], "release": manifest["release"],
                                               "manifest_sha256": digest}, indent=1) + "\n")
    (work / "verified").write_text(digest + "\n")


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:]))
