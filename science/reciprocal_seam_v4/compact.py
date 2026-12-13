"""Verify the release while projecting the columns used by the Level 202 scan."""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
N = 296040529


def require(ok, what):
    if not ok:
        raise ValueError(what)


def project(raw):
    r = np.frombuffer(raw, "u1").reshape(-1, 48)
    incoming = r[:, 37:40] != 255
    issuer = r[:, 22] == 1
    require(np.all(incoming.sum(axis=1) + issuer <= 1), "overlapping bookings")
    formed = r[:, 2] == 2
    strict = r[:, 4:7] >> 4 == 1
    require(np.all(strict.sum(axis=1) <= 1), "multiple strict writes")
    slot = strict.argmax(axis=1)
    rank = 8 + 2 * slot
    i = np.arange(len(r))
    a = np.empty((len(r), 18), "u1")
    a[:, :7] = r[:, :7]
    a[:, 7] = r[:, 47]
    a[:, 8] = r[i, rank]
    a[:, 9] = r[i, rank + 1]
    a[:, 10:13] = r[:, (22, 23, 29)]
    a[:, 13:16] = r[:, 34:37]
    a[:, 16] = np.where(
        issuer, r[:, 23], np.where(incoming.any(axis=1), incoming.argmax(axis=1), 255)
    )
    a[:, 17] = np.where(
        issuer,
        np.where(
            formed,
            16 + 2 * (r[:, 35] & 1) + (r[:, 36] & 1),
            8 + 2 * r[:, 31] + r[:, 32],
        ),
        r[:, 37:40].min(axis=1),
    )
    return a


def compact(source, target):
    data = (source / "manifest.json").read_bytes()
    require(hashlib.sha256(data).hexdigest() == MANIFEST, "manifest")
    files = json.loads(data)["files"]
    target.mkdir(exist_ok=True, parents=True)
    for name, width in (
        ("rows.u8", 48),
        ("keys.u64", 8),
        ("core-mask.u8", 1),
        ("reverse.u8", 3),
        ("electric.i8", 8),
        ("neighbors.u32", 12),
    ):
        spec = files["level202-r13952/material/" + name]
        require(spec["bytes"] == N * width, name)
        output = target / {"rows.u8": "compact.u8", "keys.u64": "keys.u32"}.get(
            name, name
        )
        h = hashlib.sha256()
        with (source / "material" / name).open("rb") as f, output.open("xb") as out:
            while raw := f.read(width * 1048576):
                h.update(raw)
                if name == "rows.u8":
                    out.write(project(raw))
                elif name == "keys.u64":
                    keys = np.frombuffer(raw, "<u8")
                    require(keys.max() < 2**32, "address overflow")
                    out.write(keys.astype("<u4"))
                else:
                    out.write(raw)
            require(f.tell() == spec["bytes"] and h.hexdigest() == spec["sha256"], name)
        print(name, h.hexdigest(), flush=True)
    (target / "verified").write_text(MANIFEST + "\n")


if __name__ == "__main__":
    compact(*map(Path, sys.argv[1:]))
