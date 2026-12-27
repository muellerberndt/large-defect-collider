"""Journals and reports of the law's own engine.py over stored native-1 archives.

Usage:
    python3 -B make_fixture.py LAWDIR ARCHIVEDIR journals.json.gz

LAWDIR holds byte-identical copies of engine.py, opening.py, screen.py, ports.py
and three_phase.py of the law. ARCHIVEDIR holds the published archives in the
layout runs/<RUN-ID>/<file>.npz. Nothing is settled and no C code is compiled:
the engine's Settlement.journal, Settlement.report and Settlement.fingerprint
read the stored arrays of each archive. The fingerprint must equal the one the
archive states, so the journals belong to the stored history.
"""

import gzip
import hashlib
import json
import sys
from pathlib import Path

import numpy as np

LAW, ARCHIVES, OUT = map(Path, sys.argv[1:4])
sys.path.insert(0, str(LAW))
from engine import FIELDS, VERSION, Settlement  # noqa: E402
from opening import Opening  # noqa: E402

# Archive, run identifier and the registers whose complete journals are kept.
CASES = [
    ("LIR-01-WHOLE-L0", "level-0.npz", "working"),
    ("LIR-01-WHOLE-L0-PLACEMENT-12", "level-0-placement-12.npz", "readers+sources"),
    ("LIR-01-WHOLE-L1", "level-1.npz", "readers"),
    ("LIR-01-PATCH-202", "level-202.npz", "readers"),
    ("LIR-01-PATCH-202-MUTE-FIFTH", "level-202-mute-fifth.npz", "ada"),
    ("LIR-01-WHOLE-L4-REVERSE-PRIORITY", "level-4-reverse-priority.npz", "ada"),
]


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def settled(path):
    with np.load(path, allow_pickle=False) as z:
        d = {k: z[k] for k in z.files}
    meta = json.loads(str(d["metadata"].item()))
    a = Opening(
        level=meta["level"],
        placement=meta["placement"],
        seed=meta["seed"],
        names=[str(n) for n in d["names"]],
        sources=[int(h) for h in d["sources"]],
        bea=meta["bea"],
        near=d["near"],
        sink=meta["sink"],
        stock=d["opening_stock"],
        hand=d["opening_hand"],
        active=d["active"],
        mask=d["opening_mask"],
        priority=d["priority"],
        fallback_collector=meta["fallbackCollector"],
    )
    z = Settlement.__new__(Settlement)
    z.a = a
    for k in FIELDS:
        setattr(z, k, d[k])
    assert z.fingerprint() == meta["history"], path
    return z, meta


def main():
    out = dict(
        law=VERSION,
        made="engine.py Settlement.journal, report and fingerprint over the stored arrays",
        sources={p: digest(LAW / p) for p in
                 ["engine.py", "opening.py", "screen.py", "ports.py", "three_phase.py"]},
        archives={},
    )
    for run, file, which in CASES:
        path = ARCHIVES / "runs" / run / file
        z, meta = settled(path)
        a = z.a
        working = [int(h) for h in np.flatnonzero(a.active[: a.sink])]
        registers = {
            "working": working,
            "readers": [0, a.bea],
            "ada": [0],
            "readers+sources": [0, a.bea, *a.sources],
        }[which]
        out["archives"][file] = dict(
            run=run,
            sha256=digest(path),
            history=meta["history"],
            report=z.report(),
            journals={str(h): list(z.journal(h)) for h in registers},
        )
        print(run, len(registers), "journals", flush=True)
    raw = json.dumps(out, sort_keys=True, separators=(",", ":")).encode()
    with gzip.GzipFile(OUT, "wb", mtime=0) as f:
        f.write(raw)
    print(OUT, len(raw), "bytes before compression")


if __name__ == "__main__":
    main()
