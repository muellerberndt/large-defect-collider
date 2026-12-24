"""Turn Janus run folders into replays for the Collider's Janus viewer.

    python3 tools/replay/export_janus.py OUTDIR RUNDIR [RUNDIR ...]
        [--seeds 321,881] [--observers home0,centre,last] [--near 80] [--cells 20480]
        [--source-url URL_OF_THE_RELEASE] [--release-page URL_OF_THE_DOWNLOAD_PAGE]

A run folder is what the Janus kernel writes (tools/janus.mjs run, or the native kernel):
kernel.json, pages-<seed>.bin and journal-<home>.u32. For every seed and named observer
this writes OUTDIR/<id>.json and OUTDIR/<id>.npz, and OUTDIR/index.json, one line per replay.

Everything in a replay is read from the seals a named observer holds at its own versions:
which seals arrived at which version (its journal) and the three pages of each of those
seals. A home's private input (opening direction, poles) is never read.

The .npz of a replay holds what the left panel draws, one row per drawn cell:

    cell     uint32   number of the cell at the drawn level (absent: every cell, in order)
    version  uint16   the observer's version at which the seal of this home arrived
    pages    uint8    (rows, 3) the author's pages: bit 0 x>0, bit 1 y>0, bit 2 w>0, bits 3..6 q

A screen of more than --cells homes is drawn in cells that each stand for 4^s homes (the
homes 4^s * c .. 4^s * (c+1) - 1 of cell c). Such a replay holds instead

    first    uint16   version at which the first seal of the cell arrived (0: none)
    last     uint16   version at which its last seal arrived (0: not all of them by the end)

and a second replay <id>-near holds every home within --near contacts of the observer.
"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent


def tables():
    for p in (HERE / "../../docs/data/janus/screen.json", HERE / "janus_tables.json", HERE / "build/viewer_tables.json"):
        if p.exists():
            return json.loads(p.read_text())
    raise FileNotFoundError("screen.json")


def read_journal(path):
    """Versions and the runs of home numbers whose seals are new at each of them."""
    raw = np.fromfile(path, np.uint32)
    versions, starts, ends, k = [], [], [], 0
    while k < len(raw):
        v, runs = int(raw[k]), int(raw[k + 1])
        body = raw[k + 2 : k + 2 + 2 * runs]
        versions.append(v)
        starts.append(body[0::2].astype(np.int64))
        ends.append(body[1::2].astype(np.int64))
        k += 2 + 2 * runs
    return versions, starts, ends


def expand(starts, ends):
    counts = ends - starts
    out = np.ones(int(counts.sum()), np.int64)
    at = np.concatenate(([0], np.cumsum(counts)[:-1]))
    out[at] = starts - np.concatenate(([0], ends[:-1] - 1))
    return np.cumsum(out)


def unpack(pages):
    x = np.where(pages & 1, 1, -1).astype(np.int8)
    y = np.where(pages & 2, 1, -1).astype(np.int8)
    w = np.where(pages & 4, 1, -1).astype(np.int8)
    q = ((pages >> 3) & 15).astype(np.int8)
    return x, q, y, w


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 22), b""):
            h.update(block)
    return h.hexdigest()


def export_one(t, run, info, seed, entry, name, out, cap, near, source_url):
    level, face, n = info["level"], info["mode"] == "face", info["homes"]
    label, home = info["label_level"], entry["home"]
    full = info["delivery"] == "full"
    versions, starts, ends = read_journal(run / f"journal-{home}.u32")
    assert versions[0] == 4 and versions == list(range(4, 4 + len(versions))), "journal versions are not consecutive"
    assert versions[-1] < 65535
    pages = np.memmap(run / f"pages-{seed}.bin", np.uint8, "r").reshape(-1, 3)
    side, opp = np.array(t["side"]), np.array(t["opp"])
    cls = np.full((12, 12), 2)  # requests: 0 same, 1 neighbouring, 2 far, 3 opposite direction
    cls[side == 1] = 1
    cls[np.arange(12), np.arange(12)] = 0
    cls[np.arange(12), opp] = 3

    arrival = np.zeros(n, np.uint16)
    seals, sums, dis, cmp_rows = [], [], [], []
    cum = np.zeros(4, np.int64)  # distinct axes, more likely decision, repeated axes, repeated as predicted
    near_homes, near_versions = [], []
    for v, s, e in zip(versions, starts, ends):
        homes = expand(s, e)
        arrival[homes] = v
        pg = np.asarray(pages[homes])
        assert (pg != 0xFF).all(), "a delivered seal has no pages"
        _, q, _, w = unpack(pg)
        seals.append(int(len(homes)))
        sums.append(int(w.sum()))
        dis.append(int((w < 0).sum()))
        for k in (1, 2):
            c = cls[q[:, k - 1], q[:, k]]
            changed = w[:, k - 1] != w[:, k]
            cum[0] += int(((c == 1) | (c == 2)).sum())
            cum[1] += int(((c == 1) & ~changed).sum() + ((c == 2) & changed).sum())
            cum[2] += int(((c == 0) | (c == 3)).sum())
            cum[3] += int(((c == 0) & ~changed).sum() + ((c == 3) & changed).sum())
        cmp_rows.append([int(x) for x in cum])
        if v - 4 <= near:
            near_homes.append(homes)
            near_versions.append(np.full(len(homes), v, np.uint16))

    held = int(sum(seals))
    # the drawn cells: every home, or cells of 4^s homes when there are more than `cap`
    shift = 0
    while (np.count_nonzero(arrival.reshape(-1, 4**shift).max(axis=1)) if shift else np.count_nonzero(arrival)) > cap:
        shift += 1
    block = 4**shift
    offset = int(info["index_offset"])
    obs_name = "observer 0" if face and name == "centre" else f"home {home}"
    ident = f"janus-L{label}" + ("" if full else f"-R{info['radius']}") + f"-{seed}-" + ("observer0" if face and name == "centre" else name)
    own = [[int(v) for v in col] for col in zip(*unpack(np.asarray(pages[home])))]
    files = {f: sha256(run / f) for f in (f"pages-{seed}.bin", f"journal-{home}.u32", "kernel.json")}
    base = dict(
        law="janus",
        kind="slice" if face else "sphere",
        level=label,
        depth=level if face else None,
        seed=int(seed),
        homes=str(20 * 4**label),
        screen_homes=int(n),
        index_offset=str(offset),
        observer=dict(name=name, label=obs_name, home=str(offset + home), local=int(home)),
        delivery="complete" if full else f"to {info['radius']} contacts",
        radius=None if full else int(info["radius"]),
        settled=bool(full and entry["finished"]),
        last_version=int(versions[-1]),
        seals_held=held,
        own=own,
        series=dict(first_version=4, seals=seals, sum=sums, disagreements=dis, comparison=cmp_rows),
        predicted=dict(more_likely=(1 + 5**-0.5) / 2),
        pulses=info["pulses"],
        source=dict(run=run.name, url=(source_url.rstrip("/") + "/" + run.name + "/") if source_url else None, files=files),
    )

    written = []

    def write(ident, meta, arrays):
        np.savez_compressed(out / f"{ident}.npz", **arrays)
        meta = dict(id=ident, **meta, bytes=(out / f"{ident}.npz").stat().st_size)
        (out / f"{ident}.json").write_text(json.dumps(meta, separators=(",", ":")) + "\n")
        written.append(ident)

    if shift == 0:
        if np.count_nonzero(arrival) == n:
            arrays = dict(version=arrival, pages=np.asarray(pages))
            mesh = dict(level=level, shift=0, flat=face, cells=int(n), complete=True)
        else:
            cell = np.nonzero(arrival)[0].astype(np.uint32)
            arrays = dict(cell=cell, version=arrival[cell], pages=np.asarray(pages[cell]))
            mesh = dict(level=level, shift=0, flat=face, cells=int(len(cell)), complete=False)
        write(ident, dict(base, mesh=mesh, view="every home"), arrays)
    else:
        a = arrival.reshape(-1, block)
        last = a.max(axis=1)
        first = np.where(a == 0, 65535, a).min(axis=1)
        first[first == 65535] = 0
        last[(a == 0).any(axis=1)] = 0
        cells = len(first)
        if np.count_nonzero(first) == cells:
            arrays = dict(first=first.astype(np.uint16), last=last.astype(np.uint16))
            mesh = dict(level=level - shift, shift=shift, flat=face, cells=int(cells), complete=True)
        else:
            cell = np.nonzero(first)[0].astype(np.uint32)
            arrays = dict(cell=cell, first=first[cell].astype(np.uint16), last=last[cell].astype(np.uint16))
            mesh = dict(level=level - shift, shift=shift, flat=face, cells=int(len(cell)), complete=False)
        write(ident, dict(base, mesh=mesh, view=f"cells of {block:,} homes", near=ident + "-near"), arrays)
        nh = np.concatenate(near_homes)
        arrays = dict(cell=nh.astype(np.uint32), version=np.concatenate(near_versions), pages=np.asarray(pages[nh]))
        mesh = dict(level=level, shift=0, flat=face, cells=int(len(nh)), complete=False, near=int(near))
        write(ident + "-near", dict(base, mesh=mesh, view=f"every home within {near} contacts", whole=ident), arrays)
    return written


def main(argv):
    cap, near, only, seeds, source_url, release = 20480, 80, None, None, None, None
    args, i = [], 0
    while i < len(argv):
        a = argv[i]
        if a == "--cells":
            cap, i = int(argv[i + 1]), i + 2
        elif a == "--near":
            near, i = int(argv[i + 1]), i + 2
        elif a == "--observers":
            only, i = set(argv[i + 1].split(",")), i + 2
        elif a == "--seeds":
            seeds, i = set(int(s) for s in argv[i + 1].split(",")), i + 2
        elif a == "--source-url":
            source_url, i = argv[i + 1], i + 2
        elif a == "--release-page":
            release, i = argv[i + 1], i + 2
        else:
            args.append(a)
            i += 1
    out = Path(args[0])
    out.mkdir(parents=True, exist_ok=True)
    t = tables()
    for run in map(Path, args[1:]):
        info = json.loads((run / "kernel.json").read_text())
        n = info["homes"]
        centre = (n if info["mode"] == "face" else n // 20) - 1
        for entry in info["named"]:
            if not entry["primary"]:
                continue
            h = entry["home"]
            name = "home0" if h == 0 else "centre" if h == centre else "last" if h == n - 1 else f"home{h}"
            if only and name not in only:
                continue
            for s in info["seeds"]:
                if seeds and s["seed"] not in seeds:
                    continue
                for ident in export_one(t, run, info, s["seed"], entry, name, out, cap, near, source_url):
                    print(ident, flush=True)
    index = []
    for p in sorted(out.glob("janus-*.json")):
        m = json.loads(p.read_text())
        keep = ("id", "law", "kind", "level", "seed", "homes", "screen_homes", "observer", "delivery", "radius", "settled", "last_version", "seals_held", "view", "mesh", "bytes", "near", "whole")
        index.append({k: m[k] for k in keep if k in m} | dict(source=dict(run=m["source"]["run"], url=m["source"]["url"])))
    # settled spheres by size, then the slice by reach, then named observers on larger spheres
    index.sort(key=lambda m: (m["kind"] == "slice", not m["settled"], m["level"], m["radius"] or 0, m["seed"], m["observer"]["local"], m["id"]))
    (out / "index.json").write_text(json.dumps(dict(release=release, experiments=index), indent=0) + "\n")


if __name__ == "__main__":
    main(sys.argv[1:])
