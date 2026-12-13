"""Read settled transfers, then test the registered face operator on the same cut."""

import argparse
from collections import Counter
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
from struct import pack

import numpy as np

from audit_sources import WEB, WIDTHS, MANIFEST, N, check, digest

SEED = 2026120202
SIZE = 65536


def shot_charge(key):
    for trial in range(256):
        msg = b"reciprocal-seam-electric-stock\0" + pack("<QQQQ", SEED, 0, key, trial)
        draw = sha256(msg).digest()[0]
        if draw != 255:
            return (1, 1, 1, 0, -3)[draw % 5]
    raise ValueError("sampler retry limit")


class Window:
    def __init__(self, run, start):
        self.start = start
        self.buffers = {}
        for name, w in WIDTHS.items():
            with (run / "material" / name).open("rb") as f:
                f.seek(start * w)
                self.buffers[name] = np.frombuffer(f.read(SIZE * w), "u1").reshape(
                    SIZE, w
                )
        self.keys = self.buffers["keys.u64"].view("<u8").ravel()
        self.r = self.buffers["rows.u8"]
        self.g = self.buffers["neighbors.u32"].view("<u4").astype("i8") - start
        self.v = self.buffers["reverse.u8"]
        self.p = self.buffers["ports.u8"]
        self.e = self.buffers["electric.i8"].view("i1")
        self.core = self.buffers["core-mask.u8"].ravel()
        self.ranks = self.r[:, 8:14].copy().view("<u2")

    def edge(self, i, s):
        j, t = int(self.g[i, s]), int(self.v[i, s])
        if not (0 <= j < SIZE and self.core[i] and self.core[j]):
            return None
        r, e = self.r, self.e
        check(
            i != j and t < 3 and self.g[j, t] == i and self.v[j, t] == s, "reciprocity"
        )
        check(
            r[i, 47] == r[j, 47] == 1 and max(self.p[i, s], self.p[j, t]) < 12,
            "certification",
        )
        x, y = int(r[i, 4 + s]), int(r[j, 4 + t])
        check(
            x >> 4 == y >> 4 and x % 4 == (y >> 2) % 4 and y % 4 == (x >> 2) % 4,
            "local loads",
        )
        if x >> 4 == 3:
            check(e[i, s] == e[j, t] == -128, "abstention")
            return None
        check(
            ((r[i, 7] >> s) & (r[j, 7] >> t) & 1) == 1
            and 0 < self.ranks[i, s] == self.ranks[j, t] < 65535,
            "enrolment",
        )
        check(e[i, s] != -128 and int(e[i, s]) == -int(e[j, t]), "charge")
        if x >> 4 == 1:
            check(
                abs(x % 4 - y % 4) == 2
                and r[i, 1] == r[j, 1] == 1
                and e[i, s] == e[i, 6] - e[i, 5]
                and e[j, t] == e[j, 6] - e[j, 5],
                "strict",
            )
        else:
            check(x >> 4 == 0 and e[i, s] == 0, "quiet")
        return j, t

    def report(self, i, s):
        j, t = self.edge(i, s)
        return dict(
            rows=[self.start + i, self.start + j],
            offsets=[int(self.keys[i]), int(self.keys[j])],
            slots=[s, t],
            ports=[int(self.p[i, s]), int(self.p[j, t])],
            rank=int(self.ranks[i, s]),
            decision=int(self.r[i, 4 + s]) >> 4,
            primary=self.e[[i, j], [s, t]].tolist(),
            source_sha256=sha256(
                b"".join(buf[[i, j]].tobytes() for buf in self.buffers.values())
            ).hexdigest(),
        )

    def bookings(self):
        r, e = self.r, self.e
        marks = {}
        counts = Counter()
        pairs = []
        for x in np.flatnonzero((r[:, 2] == 1) & (r[:, 22] == 1) & (self.core == 1)):
            i = int(x)
            s = int(r[i, 23])
            j = int(self.g[i, s])
            if not (0 <= j < SIZE and self.core[j] and r[j, 0] == r[j, 1] == 0):
                continue
            check(r[i, 0] == r[i, 1] == 1 and r[i, 4 + s] == 1, "settled pair")
            j, t = self.edge(i, s)
            check(
                r[j, 37 + t] == 8 + 2 * r[i, 31] + r[i, 32] and r[j, 22] != 1,
                "material copy",
            )
            q = shot_charge(int(self.keys[i]))
            check(
                e[i, 5] == e[i, 6] == q and e[j, 5] == e[j, 6] == 0, "predicted charge"
            )
            check(
                e[i, 7] == s and e[j, 7] == t and e[i, s] == e[j, t] == 0,
                "reserved quiet",
            )
            check(
                e[i, 3] - e[i, s] == -q
                and e[j, 3] - e[j, t] == q
                and e[i, 4] == e[j, 4] == 0,
                "delivery or inverse",
            )
            counts[q] += 1
            pairs.append([self.start + i, s, self.start + j, t, q])
            if q not in marks:
                marks[q] = dict(
                    **self.report(i, s),
                    settled=[q, 0],
                    out=e[[i, j], 3].tolist(),
                    inverse=e[[i, j], 4].tolist(),
                )
        check(set(counts) == {-3, 0, 1}, "missing control")
        return dict(
            eligible=len(pairs),
            by_charge=dict(sorted(counts.items())),
            first=marks,
            rows_slots_charge_sha256=sha256(
                np.array(pairs, "<i4").tobytes()
            ).hexdigest(),
        )

    def face(self, i, s):
        start = i, s
        path = []
        for _ in range(6):
            other = self.edge(i, s)
            if other is None:
                return None
            path.append((i, s))
            i, t = other
            s = (t + 1) % 3
        if (i, s) != start or len({a for a, _ in path}) != 6:
            return None
        return path

    def field(self):
        # Work outward from strict edges for speed. Sort by the remote receiver.
        seen = {}
        for i, s in zip(*np.where((self.r[:, 4:7] >> 4) == 1)):
            f = self.face(int(i), int(s))
            if not f:
                continue
            a, u = f[3]
            b, v = self.edge(a, u)
            other = self.face(b, v)
            if not other or len({k for k, _ in f + other}) != 10:
                continue
            if sum(self.r[k, 4 + p] >> 4 == 1 for k, p in f + other) != 1:
                continue
            left, right = f[3:] + f[:3], other
            if a > b:
                left, right = right, left
            seen[left[0]] = left, right
        results = {}
        counts = Counter()
        for key, (left, right) in sorted(seen.items()):
            faces = [[self.report(i, s) for i, s in path] for path in (left, right)]
            z = [sum(edge["primary"][0] for edge in path) for path in faces]
            control = "signal" if any(z) else "strict_zero"
            counts[control] += 1
            if control in results:
                continue
            # B' = -h C^T E, E' = E + h C B'. Both adjacent areas are 1.
            h = Fraction(1, 3)
            magnetic = [-h * c for c in z]
            value = h * (magnetic[0] - magnetic[1])
            check(
                left[0] == key and (value != 0) == (control == "signal"),
                "field witness",
            )
            results[control] = dict(
                faces=faces,
                circulations=z,
                predicted_outward=[str(value), str(-value)],
                reversed=[str(-value), str(value)],
                blank=["0", "0"],
                parked=["0", "0"],
            )
        return dict(counts=dict(counts), first=results)


def run_windows(run):
    check(digest(run / "manifest.json") == MANIFEST, "manifest")
    windows = [Window(run, start) for start in (0, N - SIZE)]
    bookings = [w.bookings() for w in windows]
    return [
        dict(
            first_row=w.start,
            rows=SIZE,
            input_sha256={
                name: sha256(buf.tobytes()).hexdigest()
                for name, buf in w.buffers.items()
            },
            bookings=observed,
            field=w.field(),
        )
        for w, observed in zip(windows, bookings, strict=True)
    ]


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("run", type=Path)
    ap.add_argument("output", type=Path)
    args = ap.parse_args()
    cases = run_windows(args.run)
    result = dict(
        run=args.run.name,
        seed=SEED,
        shot=0,
        manifest_sha256=MANIFEST,
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        observer_audit_sha256=digest(WEB / "observer-audit.json"),
        unit="e/3",
        scope="Archived primary and idle bookings. Remote field reports are predictions on matched copies at one field step.",
        windows=cases,
    )
    args.output.write_text(json.dumps(result, indent=2) + "\n")
