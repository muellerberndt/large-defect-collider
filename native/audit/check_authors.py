"""Every author's private input and three pages, recomputed by the law's own Python.

Run from the root of the law's repository, with assertions enabled:

    PYTHONPATH=. python3 check_authors.py RUN [RUN ...] [--procs N] [--out FILE]

For each seed of each run folder the stored files are compared with the reference:

  opening-<seed>.bin   opening direction and the three poles of every author
  pages-<seed>.bin     the three pages (x, q, y, w) of every author

The reference is model/candidate_laws/janus: the stream labels of network.tape and
law.opening, law.exact_pole for the pole, law.reports and law.compare for the two
reports and the decision, network.pole for the direction kept. A home's number in the
labels is its number on the screen (kernel.json: index_offset + local number).

Sphere runs up to --whole homes are also compared with law.opening(n, seed) called as
the law's runner calls it, which checks the labels used here.
"""

import argparse
import json
import sys
import time
from multiprocessing import Pool
from pathlib import Path
from random import Random

import numpy as np

if not __debug__:
    raise RuntimeError("Run with assertions enabled")

from model.candidate_laws.janus import law, network  # noqa: E402

NOPAGE = 0xFF
STEP = 1 << 15


def code(x, q, y, w):
    return (x > 0) | ((y > 0) << 1) | ((w > 0) << 2) | (q << 3)


def expect(seed, h):
    """Opening direction, poles and page bytes of home h, by the law's functions."""
    r = Random(f"two reports/{seed}/{h}")
    p0 = r.randrange(12)
    slots = tuple((r.randrange(12), r.randrange(12), r.randrange(12)) for _ in range(3))
    p, poles, pages = p0, [], []
    for k, (q, _, _) in enumerate(slots):
        rng = Random(f"shared probe/{seed}/{h}/{k}")
        u, _ = law.exact_pole(q, iter(lambda: rng.getrandbits(64), None))
        x, y = law.reports(p, q, u)
        w = law.compare(x, y)
        poles.append(u)
        pages.append(code(x, q, y, w))
        p = network.pole(q, w)
    return p0, poles, pages


def part(job):
    folder, seed, offset, lo, hi = job
    pages = np.memmap(Path(folder) / f"pages-{seed}.bin", np.uint8, "r").reshape(-1, 3)[lo:hi]
    opening = np.memmap(Path(folder) / f"opening-{seed}.bin", np.uint8, "r").reshape(-1, 4)[lo:hi]
    pages, opening = np.array(pages), np.array(opening)
    authors = differ = 0
    for i in range(hi - lo):
        if pages[i, 0] == NOPAGE:
            assert (pages[i] == NOPAGE).all() and (opening[i] == NOPAGE).all()
            continue
        authors += 1
        p0, poles, want = expect(seed, offset + lo + i)
        if [int(opening[i, 0]), *map(int, opening[i, 1:])] != [p0, *poles] or list(map(int, pages[i])) != want:
            differ += 1
    return authors, differ


def whole(job):
    """The law's own opening for the whole screen, then the pages by its functions."""
    folder, seed, n = job
    pages = np.fromfile(Path(folder) / f"pages-{seed}.bin", np.uint8).reshape(-1, 3)
    opening = np.fromfile(Path(folder) / f"opening-{seed}.bin", np.uint8).reshape(-1, 4)
    assert len(pages) == len(opening) == n
    differ = 0
    for h, (p0, offers) in enumerate(law.opening(n, seed)):
        p, ok = p0, int(opening[h, 0]) == p0
        for k, (q, u) in enumerate(offers):
            x, y = law.reports(p, q, u)
            w = law.compare(x, y)
            ok &= int(opening[h, 1 + k]) == u and int(pages[h, k]) == code(x, q, y, w)
            p = network.pole(q, w)
        differ += not ok
    return n, differ


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("runs", nargs="+", type=Path)
    ap.add_argument("--procs", type=int, default=8)
    ap.add_argument("--whole", type=int, default=0, help="also call law.opening on spheres up to this many homes")
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    rows = []
    with Pool(a.procs) as pool:
        for folder in a.runs:
            info = json.loads((folder / "kernel.json").read_text())
            n, offset = info["homes"], int(info["index_offset"])
            for entry in info["seeds"]:
                seed, t = entry["seed"], time.time()
                jobs = [(str(folder), seed, offset, lo, min(n, lo + STEP)) for lo in range(0, n, STEP)]
                got = pool.map(part, jobs, chunksize=1)
                authors, differ = sum(g[0] for g in got), sum(g[1] for g in got)
                row = dict(run=folder.name, seed=seed, homes=n, first_home=str(offset), authors=authors, authors_differing=differ)
                assert authors == entry["authors"], (folder.name, seed, authors, entry["authors"])
                if info["mode"] == "sphere" and n <= a.whole:
                    row["law_opening_homes"], row["law_opening_differing"] = pool.apply(whole, ((str(folder), seed, n),))
                row["seconds"] = round(time.time() - t, 1)
                rows.append(row)
                print(json.dumps(row), flush=True)
    ok = all(r["authors_differing"] == 0 and r.get("law_opening_differing", 0) == 0 for r in rows)
    result = dict(ok=ok, reference="model/candidate_laws/janus: network.tape and law.opening labels, law.exact_pole, law.reports, law.compare, network.pole", runs=rows)
    if a.out:
        a.out.write_text(json.dumps(result, indent=1) + "\n")
    print(json.dumps(dict(ok=ok, runs=len(rows), authors=sum(r["authors"] for r in rows))))
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
