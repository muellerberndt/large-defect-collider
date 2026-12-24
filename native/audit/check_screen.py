"""Compare the kernel's contact table with the law's own Screen class.

    python3 check_screen.py SCREEN_PY DUMPDIR --sphere 0-12 --face 0-13 --out screens.json

SCREEN_PY is model/archived_laws/hinge/screen.py of the law's repository, loaded
unchanged (its SHA-256 is checked). For every sphere level the whole table is compared:
across and back of every home. For a face of depth k two comparisons are made:

  block   the homes 4^A - 4^k .. 4^A - 1 of Screen(A), for every A given, must have the
          face table as their contacts inside the block, and "outside" everywhere else;
  alone   the law's own _refine applied k times to one triangle, contacts by matching
          shared sides.
"""

import argparse
import hashlib
import importlib.util
import json
import sys
import time
from pathlib import Path

import numpy as np

SCREEN_SHA256 = "9af0c759ec5b0f0c66b99e3c7e288a2dda54fef8f0276452b9dda4c6a7429bed"
OUT = 0xFFFFFFFF


def span(text):
    a, _, b = text.partition("-")
    return list(range(int(a), int(b or a) + 1))


def load(path):
    raw = Path(path).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == SCREEN_SHA256, "screen.py is not the law's file"
    spec = importlib.util.spec_from_file_location("law_screen", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def dump(folder, mode, level):
    ac = np.fromfile(folder / f"{mode}-{level}.across.u32", np.uint32).reshape(-1, 3)
    bk = np.fromfile(folder / f"{mode}-{level}.back.u8", np.uint8).reshape(-1, 3)
    assert len(ac) == len(bk)
    return ac, bk


def alone(module, depth):
    """One triangle refined by the law's _refine; contacts from shared sides."""
    homes = np.array([[0, 1, 2]], dtype=np.int64)
    points = np.eye(3)
    corners = 3
    for _ in range(depth):
        homes, corners, points = module._refine(homes, corners, points)
    del points
    first, second = homes, np.roll(homes, -1, axis=1)
    forward = (first * corners + second).ravel()
    backward = (second * corners + first).ravel()
    del first, second
    order = np.argsort(forward, kind="stable")
    code = forward[order]
    del forward
    at = np.searchsorted(code, backward)
    at[at == len(code)] = 0
    found = code[at] == backward
    twin = order[at]
    across = np.where(found, twin // 3, OUT).astype(np.uint32).reshape(-1, 3)
    back = np.where(found, twin % 3, 0).astype(np.uint8).reshape(-1, 3)
    return across, back


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("screen")
    ap.add_argument("dumps", type=Path)
    ap.add_argument("--sphere", default="0-6")
    ap.add_argument("--face", default="0-6")
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    module = load(a.screen)
    spheres, faces = span(a.sphere), span(a.face)
    rows = dict(screen_py_sha256=SCREEN_SHA256, spheres=[], face_blocks=[], face_alone=[])
    for level in spheres:
        t = time.time()
        s = module.Screen(level)
        ac, bk = dump(a.dumps, "sphere", level)
        assert ac.shape == s.across.shape, (level, ac.shape, s.across.shape)
        same_across = bool(np.array_equal(ac, s.across))
        same_back = bool(np.array_equal(bk, s.back))
        row = dict(level=level, homes=int(s.n_homes), contacts=int(ac.size), across_equal=same_across, back_equal=same_back)
        # every face depth k <= level as the block of the innermost home of face 0
        n = 4**level
        for depth in [k for k in faces if k <= level]:
            lo = n - 4**depth
            fa, fb = dump(a.dumps, "face", depth)
            blk_a, blk_b = s.across[lo:n], s.back[lo:n]
            inside = (blk_a >= lo) & (blk_a < n)
            ok = bool(
                np.array_equal(fa != OUT, inside)
                and np.array_equal(fa[inside].astype(np.int64) + lo, blk_a[inside])
                and np.array_equal(fb[inside], blk_b[inside])
                and not fb[~inside].any()
            )
            rows["face_blocks"].append(dict(screen_level=level, depth=depth, first_home=lo, homes=4**depth, outside_contacts=int((~inside).sum()), equal=ok))
            assert ok, (level, depth)
        row["seconds"] = round(time.time() - t, 1)
        rows["spheres"].append(row)
        print(json.dumps(row), flush=True)
        assert same_across and same_back, level
        del s, ac, bk
    for depth in faces:
        t = time.time()
        ea, eb = alone(module, depth)
        fa, fb = dump(a.dumps, "face", depth)
        ok = bool(np.array_equal(ea, fa) and np.array_equal(eb, fb))
        row = dict(depth=depth, homes=int(len(fa)), outside_contacts=int((fa == OUT).sum()), equal=ok, seconds=round(time.time() - t, 1))
        rows["face_alone"].append(row)
        print(json.dumps(row), flush=True)
        assert ok, depth
    rows["ok"] = True
    if a.out:
        a.out.write_text(json.dumps(rows, indent=1) + "\n")
    print(json.dumps(dict(ok=True, spheres=len(rows["spheres"]), face_blocks=len(rows["face_blocks"]), face_alone=len(rows["face_alone"]))))


if __name__ == "__main__":
    main()
