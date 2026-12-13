"""Close every outgoing gateway of a strict pair or linked pair of repairs.
Selection uses the material release alone. Read the sharp electric shot last.
"""

from collections import Counter
from pathlib import Path
import json
import sys

import numpy as np
from audit_sources import WEB, MANIFEST, N, check, digest
from markers import shot_charge


def sums(work):
    check((work / "verified").read_text().strip() == MANIFEST, "cut")

    def read(name, dtype, *shape):
        return np.memmap(work / name, dtype, "r", shape=(N, *shape))

    core = read("core-mask.u8", "u1")
    g = read("neighbors.u32", "<u4", 3)
    m = read("rows.u8", "u1", 24)
    v = read("reverse.u8", "u1", 3)
    u = read("ports.u8", "u1", 3)
    key = read("keys.u32", "<u4")
    e = read("electric.i8", "i1", 8)
    shifted = np.zeros(N, dtype="i1")
    last = None

    def cuts():
        for a in range(0, N, 1 << 20):
            yield a, slice(a, a + (1 << 20))

    for start, cut in cuts():
        i = start + np.flatnonzero((core[cut] == 1) & (m[cut, 2] == 1))
        if not len(i):
            continue
        if last is None:
            first = i[0]
        else:
            shifted[i[0]] = last
        shifted[i[1:]] = e[i[:-1], 6]
        last = e[i[-1], 6]
    shifted[first] = last
    hist = [[Counter(), Counter()] for _ in range(2)]
    samples = [{}, {}]

    def record(k, x, y):
        homes = [x, y]
        if k:
            homes = [g[x, m[x, 3]], x, y, g[y, m[y, 3]]]
        # Visit the exterior slots in increasing slot order at each home.
        inner = np.column_stack(homes)
        ends = []
        inside = []
        ok = np.ones(len(x), bool)
        for z, h in enumerate(homes):
            blocked = g[h] == homes[z - 1 if z else 1][:, None]
            if 0 < z < len(homes) - 1:
                blocked |= g[h] == homes[z + 1][:, None]
            slots = np.nonzero(~blocked)[1].reshape(len(x), -1)
            for s in slots.T:
                j = g[h, s]
                ok &= (m[h, 4 + s] < 16) & (core[j] == 1)
                ends.append(j)
                inside.append((h, s))
        outer = np.column_stack(ends)
        held = m[outer, 2] == 1
        empty = (m[outer, 0] == 0) & (m[outer, 1] == 0)
        ok &= (held | empty).all(axis=1) & (empty.sum(axis=1) == 1 - k)
        ok &= (
            np.diff(np.sort(np.column_stack([inner, outer]), axis=1), axis=1) > 0
        ).all(axis=1)
        take = np.flatnonzero(ok)
        if not len(take):
            return
        out = outer[take]
        q = e[out, 6]
        check(
            np.all(e[inner[take], 6].sum(axis=1) == -3 * (k + 1))
            and np.all(q == e[out, 5]),
            "charges",
        )
        for idx, (h, s) in enumerate(inside):
            a, b, t = h[take], out[:, idx], s[take]
            r = v[a, t]
            check(
                np.all(
                    (g[b, r] == a)
                    & (v[b, r] == t)
                    & (m[b, 4 + r] < 16)
                    & (e[b, r] == 0)
                    & (e[a, t] == 0)
                ),
                "outer reciprocal",
            )
        for arm, signs in enumerate((q, shifted[out])):
            values = signs.sum(axis=1) - 3 * (k + 1)
            unique, counts = np.unique(values, return_counts=True)
            hist[k][arm].update({int(a): int(n) for a, n in zip(unique, counts)})
            if arm:
                continue
            for target in [0, -3]:
                if str(target) in samples[k]:
                    continue
                where = np.flatnonzero(values == target)
                if not len(where):
                    continue
                row = take[where[0]]

                def link(a, b):
                    s = int(np.flatnonzero(g[a] == b)[0])
                    t = v[a, s]
                    check(g[b, t] == a and v[b, t] == s, "reverse")
                    return dict(
                        offsets=key[[a, b]].tolist(),
                        slots=[s, int(t)],
                        ports=[int(u[a, s]), int(u[b, t])],
                        primary=int(e[a, s]),
                    )

                line = inner[row]
                for j in outer[row]:
                    if m[j, 2] == 1:
                        check(e[j, 6] == shot_charge(int(key[j])), "shot")
                samples[k][str(target)] = dict(
                    path=[link(a, b) for a, b in zip(line, line[1:])],
                    outward=[link(h[row], j) for (h, s), j in zip(inside, outer[row])],
                    central_thirds=e[line, 6].tolist(),
                    outer_thirds=e[outer[row], 6].tolist(),
                    outer_loads=m[outer[row], 1].tolist(),
                )

    for start, cut in cuts():
        i = start + np.flatnonzero((core[cut] == 1) & (m[cut, 2] == 2))
        h = g[i, m[i, 3]]
        i = i[core[h] == 1]
        h = g[i, m[i, 3]]
        ok = i < h
        record(0, i[ok], h[ok])
        for s in range(3):
            j = g[i, s]
            ok = (i < j) & (core[j] == 1) & (m[i, 4 + s] < 16) & (m[j, 2] == 2)
            x, y = i[ok], j[ok]
            ok = core[g[y, m[y, 3]]] == 1
            if np.any(ok):
                record(1, x[ok], y[ok])
    return [
        dict(
            strict=k + 1,
            observed=dict(sorted(a.items())),
            shifted=dict(sorted(b.items())),
            first=samples[k],
        )
        for k, (a, b) in enumerate(hist)
    ]


if __name__ == "__main__":
    work, output = map(Path, sys.argv[1:])
    weak = WEB / "weak.json"
    d = json.loads(weak.read_bytes())
    check(d["manifest_sha256"] == MANIFEST, "weak input")
    data = {k: d[k] for k in ("run", "manifest_sha256", "release", "seed", "shot")}
    data.update(
        weak_sha256=digest(weak),
        units="settled charge in thirds of e",
        regions=sums(work),
    )
    output.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    for a in data["regions"]:
        print(a["strict"], a["observed"], a["shifted"])
