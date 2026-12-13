"""Independent issuer scan and opposite-handed contour scan on both windows."""

from argparse import ArgumentParser
from collections import Counter
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
import numpy as np
from audit_sources import WEB, MANIFEST, N, WIDTHS, check, digest


def inspect(run, encounter, delayed):
    check(digest(run / "manifest.json") == MANIFEST, "manifest")
    markers = json.loads((WEB / "markers.json").read_bytes())
    check(
        encounter["inputs"]["markers.json"]
        == delayed["markers_sha256"]
        == digest(WEB / "markers.json"),
        "launch",
    )
    expected = []
    for mark, record in zip(markers["windows"], delayed["windows"], strict=True):
        start, n = mark["first_row"], mark["rows"]

        def read(name, kind):
            width = WIDTHS[name]
            raw = np.memmap(run / "material" / name, "u1", "r", shape=(N, width))[
                start : start + n
            ].copy()
            check(
                sha256(raw.tobytes()).hexdigest() == mark["input_sha256"][name], "input"
            )
            return raw.view(kind)

        r = read("rows.u8", "u1")
        e = read("electric.i8", "i1")
        keys = read("keys.u64", "<u8").ravel()
        core = read("core-mask.u8", "u1").ravel()
        g = read("neighbors.u32", "<u4").astype(int) - start
        back = read("reverse.u8", "u1")
        status = r[:, 4:7] >> 4
        rank = r[:, 8:14].copy().view("<u2")
        # Check A to B first, independently of material scanning from B.
        for a in np.flatnonzero(
            (core == 1) & (r[:, 2] == 1) & (r[:, 22] == 1) & (e[:, 6] == 1)
        ):
            s = r[a, 23]
            b = g[a, s]
            if not (0 <= b < n and core[b] and r[b, 0] == r[b, 1] == 0):
                continue
            t = back[a, s]
            check(
                g[b, t] == a
                and back[b, t] == s
                and rank[a, s] == rank[b, t]
                and e[a, 7] == s
                and e[b, 7] == t,
                "reservation",
            )
            check(
                e[a, s] == e[b, t] == 0
                and e[a, 3] == -1
                and e[b, 3] == 1
                and e[a, 4] == e[b, 4] == 0,
                "booked or inverse",
            )
            extra = [None] * 4
            for p, x in enumerate(g[b]):
                if x == a or not (0 <= x < n and core[x]) or status[b, p] != 0:
                    continue
                v = back[b, p]
                check(
                    g[x, v] == b
                    and back[x, v] == p
                    and status[x, v] == 0
                    and e[x, v] == e[b, p] == 0
                    and rank[b, p] == rank[x, v]
                    and ((r[x, 7] >> v) & (r[b, 7] >> p) & 1),
                    "probe",
                )
                extra = [
                    p,
                    keys[x],
                    rank[b, p],
                    "AB" if rank[a, s] < rank[b, p] else "BX",
                ]
                break
            expected.append([1, keys[a], s, keys[b], rank[a, s], *extra])

        # Walk every directed edge with turn -1. This exchanges the two faces.
        ids = np.arange(3 * n)
        j = g.ravel()
        opposite = 3 * j + back.ravel()
        inside = (j >= 0) & (j < n) & (back.ravel() < 3)
        valid = (
            inside
            & (core[ids // 3] == 1)
            & (core[np.clip(j, 0, n - 1)] == 1)
            & (status.ravel() != 3)
        )
        opposite[~valid] = 0
        right_turn = 3 * (opposite // 3) + (opposite + 2) % 3
        path = [ids]
        for _ in range(5):
            path.append(right_turn[path[-1]])
        path = np.array(path).T
        full = (
            valid[path].all(axis=1)
            & (right_turn[path[:, -1]] == ids)
            & (np.diff(np.sort(path // 3, axis=1), axis=1) > 0).all(axis=1)
        )
        quiet = full & ((status.ravel()[path] == 0).all(axis=1))
        centers = np.flatnonzero(quiet & quiet[opposite] & (ids < opposite))
        hits = []
        complete = 0
        for k in centers:
            outer = opposite[np.concatenate((path[k], path[opposite[k]]))]
            if not full[outer].all():
                continue
            ring = path[outer]
            if len(set(ring.min(axis=1))) != 10:
                continue
            complete += 1
            union = np.unique(ring)
            strict = union[status.ravel()[union] == 1]
            sources = np.unique(np.minimum(strict, opposite[strict]))
            if len(sources) != 1:
                continue
            source = sources[0]
            a, s = divmod(k, 3)
            c, p = divmod(source, 3)
            z = e[:, :3].ravel()[ring].sum(axis=1)
            # Switching the turn also reverses each circulation, so the
            # signed difference at the same directed target keeps its sign.
            value = Fraction(int(z[6:].sum() - z[:6].sum()), 81)
            mode = "strict_zero" if not e[c, p] else ("signal" if value else "cancel")
            hits.append(
                [keys[a], keys[g[a, s]], s, keys[c], p, e[c, p], str(value), mode]
            )
        check(hits == record["comparisons"], "opposite contour result")
        check(
            dict(Counter((h[-1] for h in hits), complete_quiet_centres=complete))
            == record["counts"],
            "counts",
        )
    check(
        sorted(expected) == sorted(r for r in encounter["cases"] if r[0] == 1),
        "different source set",
    )
    print(
        "Verified fractional bookings, missing contacts and delayed responses in both windows."
    )


if __name__ == "__main__":
    ap = ArgumentParser()
    ap.add_argument("run", type=Path)
    ap.add_argument("results", type=Path)
    args = ap.parse_args()
    inspect(
        args.run,
        *(
            json.loads((args.results / (f + ".json")).read_bytes())
            for f in ["encounter", "delayed"]
        ),
    )
