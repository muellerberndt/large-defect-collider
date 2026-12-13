"""Receiver-first replication of the weak panel and reverse walk of the quiet bridges."""

import json
from pathlib import Path
import sys
from collections import Counter

import numpy as np

from compact import MANIFEST, N, require


def audit(work, receipt):
    require((work / "verified").read_text().strip() == MANIFEST, "cut")

    def read(name, dtype, *shape):
        return np.memmap(work / name, dtype, "r", shape=(N, *shape))

    g = read("neighbors.u32", "<u4", 3)
    m = read("rows.u8", "u1", 24)
    v = read("reverse.u8", "u1", 3)
    core = read("core-mask.u8", "u1")
    e = read("electric.i8", "i1", 8)
    axes = np.zeros((2, 3, 2, 9, 4), dtype="i8")
    counts = Counter()
    outlets = Counter()

    def open_end(tip):
        end = g[tip, m[tip, 3]]
        # Test the reversed record at the vacant neighbour.
        peer = g[end]
        return np.any(
            (core[peer] == 1)
            & (m[peer, 0] == 0)
            & (m[peer, 1] == 0)
            & (m[peer, 4 + v[end]] == 4),
            axis=1,
        )

    def alone(tip):
        partner = g[tip, m[tip, 3]]
        ok = np.ones(len(tip), bool)
        for first in (tip, partner):
            # Scan the other direction around each face via reverse cyclic order.
            owner = first.copy()
            slot = m[first, 3].copy()
            done = np.zeros(len(tip), bool)
            for step in range(6):
                if step:
                    ok &= done | (m[owner, 4 + slot] >> 4 != 1)
                peer = g[owner, slot]
                safe = peer < N
                ok &= done | safe
                slot = (v[owner, slot].astype(int) + 2) % 3
                owner = np.where(safe, peer, 0)
                ok &= done | (core[owner] == 1)
                done |= (owner == first) & (slot == m[first, 3])
            ok &= done
        return ok

    for start in range(0, N, 1 << 20):
        cut = slice(start, start + (1 << 20))
        b = m[cut]
        rx, t = np.nonzero(
            (core[cut, None] == 1) & (b[:, 18:21] >= 16) & (b[:, 18:21] < 20)
        )
        rx += start
        a = g[rx, t]
        valid = core[a] == 1
        rx, t, a = [z[valid] for z in (rx, t, a)]
        require(np.all(m[a, 3] < 3), "original contact")
        h = g[a, m[a, 3]]
        keep = core[h] == 1
        rx, t, a, h = [z[keep] for z in (rx, t, a, h)]
        require(np.all((m[a, 2] == 2) & (m[a, 8] == 1)), "unmatched weak participant")
        out = (m[rx, 18 + t] & 1) + (m[h, 22] & 2)
        axis = (m[a, 15] % 4) * 3 + m[h, 21]
        arm = np.searchsorted([0, 24, 156], m[a, 10])
        np.add.at(axes, ((rx == h).astype(int), arm, a % 2, axis, out), 1)

        # Start at C (higher offset), select settled load changes instead of class codes.
        c = np.flatnonzero((b[:, 0] != b[:, 1]) & (core[cut] == 1)) + start
        for slot in range(3):
            a = g[c, slot]
            q = (a < c) & (m[c, 4 + slot] < 16)
            i, j = c[q], a[q]
            q = (core[j] == 1) & (m[j, 0] != m[j, 1])
            i, j = i[q], j[q]
            q = (core[g[i, m[i, 3]]] == 1) & (core[g[j, m[j, 3]]] == 1)
            i, j = i[q], j[q]
            if not len(i):
                continue
            x = m[i, 4 + slot]
            columns = (
                alone(i) & alone(j),
                (e[j, 6] - e[j, 5]) // 3,
                (e[i, 6] - e[i, 5]) // 3,
                e[j, 6] // 3,
                e[i, 6] // 3,
                (x >> 2) == 1,
                (x & 3) == 1,
            )
            vals, n = np.unique(
                np.column_stack(columns).astype(int), axis=0, return_counts=True
            )
            counts.update({tuple(t): int(k) for t, k in zip(vals, n)})
            ok = columns[0] & open_end(i) & open_end(j)
            vals, n = np.unique(
                np.column_stack(columns[1:])[ok].astype(int), axis=0, return_counts=True
            )
            outlets.update({tuple(t): int(k) for t, k in zip(vals, n)})
    actual = json.loads(receipt.read_bytes())
    require(np.array_equal(axes, actual["axes"]), "receiver-first counts differ")
    require(
        counts
        == Counter(
            {
                (int(x["isolated_footprints"]), *x["pattern"]): x["count"]
                for x in actual["patterns"]
            }
        ),
        "bridge counts differ",
    )
    require(
        outlets
        == Counter(
            {
                tuple(x["pattern"]): x["outlets"]["count"]
                for x in actual["patterns"]
                if "outlets" in x
            }
        ),
        "outlet counts differ",
    )
    print("Two outlets", sum(outlets.values()), len(outlets))
    print(
        "Independent checks passed",
        axes.sum(),
        "weak bookings,",
        sum(counts.values()),
        "bridges",
    )


if __name__ == "__main__":
    audit(*map(Path, sys.argv[1:]))
