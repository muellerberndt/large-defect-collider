"""Compare the kernel with the reference Janus law, record for record.

Run from the root of reverse-engineering-reality with assertions enabled:

    PYTHONPATH=. .venv/bin/python /path/to/parity.py /path/to/janus_kernel [--levels 0,1,2]

Levels 0 and 1 use the unmodified reference (law.run on the 20- and 80-home atlas).
Higher levels have no atlas in the law. There the reference loop network.run, the
service and the relay run unmodified on Screen(L), and a pulse is required to be
carried by the reference actuator in every ordered frame pair, as in the kernel.

Compared: every opening, every page, every collection of every home at every version,
every last version, every seal rebuilt from one copy per author, and the reference
digest network.digest computed from both sides.
"""

import functools
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

if not __debug__:
    raise RuntimeError("Run with assertions enabled")

from model.candidate_laws.hinge.screen import Screen  # noqa: E402
from model.candidate_laws.janus import law, network  # noqa: E402

HERE = Path(__file__).resolve().parent
TABLES = json.loads((HERE / "build/tables.json").read_text())


def page(b):
    b = int(b)
    return law.Page(1 if b & 1 else -1, (b >> 3) & 15, 1 if b & 2 else -1, 1 if b & 4 else -1)


def kernel(binary, level, seed, extra=()):
    d = Path(tempfile.mkdtemp(prefix="janus-parity-"))
    cmd = [str(binary), "--mode", "sphere", "--level", str(level), "--seeds", str(seed)]
    cmd += ["--named", "all", "--full", "--out", str(d), *extra]
    subprocess.run(cmd, check=True, capture_output=True)
    pages = np.fromfile(d / f"pages-{seed}.bin", np.uint8).reshape(-1, 3)
    opening = np.fromfile(d / f"opening-{seed}.bin", np.uint8).reshape(-1, 4)
    last = np.fromfile(d / "last_version.u32", np.uint32)
    raw = np.fromfile(d / "journals-all.u32", np.uint32).tolist()
    journals, i = {}, 0
    while i < len(raw):
        home, n = raw[i], raw[i + 1]
        body, i = raw[i + 2 : i + 2 + n], i + 2 + n
        versions, k = [], 0
        while k < len(body):
            v, runs = body[k], body[k + 1]
            new = set()
            for a, b in zip(body[k + 2 : k + 2 + 2 * runs : 2], body[k + 3 : k + 3 + 2 * runs : 2]):
                new.update(range(a, b))
            versions.append((v, new))
            k += 2 + 2 * runs
        journals[home] = versions
    return pages, opening, last, journals, json.loads((d / "kernel.json").read_text())


def reference(level, seed, order):
    n = 20 * 4**level
    start = law.opening(n, seed)
    pages, balls, _, versions = law.run(level, start, order)
    return start, pages, balls, versions


def patch_screens(top):
    """Screens above 80 homes for the reference loop: contacts of Screen(L), pulses certified in every frame pair."""
    carried = TABLES["pulse_carried"]

    @functools.cache
    def levels():
        return tuple((Screen(level), None, None) for level in range(top + 1))

    def transmit(level, a, b, word):
        p, w = word
        assert carried[2 * p + (w > 0)]
        return word

    network.levels = levels
    network.transmit = transmit


def compare(binary, level, seed, orders, extra=()):
    kp, ko, klast, kj, info = kernel(binary, level, seed, extra)
    screen = Screen(level)
    near, back = screen.across.tolist(), screen.back.tolist()
    n = len(near)
    out = None
    for order in orders:
        start, pages, balls, versions = reference(level, seed, order)
        # private inputs
        for h, (p0, slots) in enumerate(start):
            assert int(ko[h][0]) == p0
            for k, (q, u) in enumerate(slots):
                assert int(ko[h][1 + k]) == u and page(kp[h][k]).q == q
        # every page
        assert len(pages) == 3 * n
        for (h, j), ref in pages.items():
            assert page(kp[h][near[h].index(j)]) == ref
        # one copy per author rebuilds every seal
        seals = {}
        for h in range(n):
            own = tuple(page(b) for b in kp[h])
            receipts = tuple(
                tuple(page(b) for b in kp[j][: back[h][s] + 1]) for s, j in enumerate(near[h])
            )
            seals[h] = (own, receipts)
        # every collection of every home, version by version
        kballs = []
        for h in range(n):
            have, log = set(), []
            assert [v for v, _ in kj[h]] == list(range(4, 4 + len(kj[h])))
            for (v, new), ball in zip(kj[h], balls[h], strict=True):
                assert not (new & have)
                have |= new
                assert have == set(ball)
                assert all(ball[o] == seals[o] for o in ball)
                log.append({o: seals[o] for o in have})
            assert versions[h][-1] == int(klast[h]) == 3 + len(balls[h])
            assert versions[h] == list(range(1, int(klast[h]) + 1))
            kballs.append(log)
        kpages = {(h, near[h][k]): page(kp[h][k]) for h in range(n) for k in range(3)}
        ref_digest = network.digest(pages, balls)
        assert network.digest(kpages, kballs) == ref_digest
        dis = sum(p.w < 0 for p in pages.values())
        assert dis == info["seeds"][0]["disagreements"]
        assert info["seeds"][0]["pulses"] == 21 * n
        out = dict(level=level, homes=n, seed=seed, disagreements=dis, last_version=int(klast.max()), digest=ref_digest)
    return out


def main():
    binary = Path(sys.argv[1]).resolve()
    levels = [0, 1, 2]
    if "--levels" in sys.argv:
        levels = [int(x) for x in sys.argv[sys.argv.index("--levels") + 1].split(",")]
    results = []
    for level in [x for x in levels if x <= 1]:
        for seed in (321, 881, 20261224):
            r = compare(binary, level, seed, (0, 1, 2))
            r["reference"] = "unmodified law.run, atlas frames, three orders of work"
            results.append(r)
            # the same records with every pulse required in all frame pairs
            assert compare(binary, level, seed, (0,), ("--no-atlas",))["digest"] == r["digest"]
            print(json.dumps(r), flush=True)
    higher = [x for x in levels if x >= 2]
    if higher:
        patch_screens(max(higher))
        for level in higher:
            for seed in (321, 881, 20261224):
                r = compare(binary, level, seed, (0, 2))
                r["reference"] = "network.run on Screen(L), pulses certified in every frame pair, two orders of work"
                results.append(r)
                print(json.dumps(r), flush=True)
    print(json.dumps(dict(compared=len(results), ok=True)))


if __name__ == "__main__":
    main()
