"""Receiver-first archive scan, reverse face walks and exact inherited field step."""

import argparse
from collections import Counter
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
import sys
import numpy as np
from audit_sources import check, digest, MANIFEST, N, WIDTHS


def verify_window(run, data):
    from model.candidate_laws.reciprocal_seam.electric import ElectricField, swap_term

    start, n = data["first_row"], data["rows"]
    d = {}
    for file, w in WIDTHS.items():
        block = np.memmap(run / "material" / file, "u1", "r", shape=(N, w))[
            start : start + n
        ].copy()
        check(sha256(block.tobytes()).hexdigest() == data["input_sha256"][file], file)
        d[file] = block
    core = d["core-mask.u8"].ravel()
    a = d["keys.u64"].view("<u8").ravel()
    g = d["neighbors.u32"].view("<u4").astype("i8") - start
    rev = d["reverse.u8"]
    e = d["electric.i8"].view("i1")
    r = d["rows.u8"]

    def check_edge(item, i, s):
        j, t = g[i, s], rev[i, s]
        check(
            item["rows"] == [start + i, start + j]
            and item["offsets"] == [a[i], a[j]]
            and item["slots"] == [s, t]
            and item["ports"] == [d["ports.u8"][i, s], d["ports.u8"][j, t]],
            "gateway",
        )
        check(
            item["primary"] == [e[i, s], e[j, t]]
            and item["decision"] == r[i, 4 + s] >> 4
            and item["rank"] == int.from_bytes(r[i, 8 + 2 * s : 10 + 2 * s], "little"),
            "record",
        )
        check(
            sha256(b"".join(buf[[i, j]].tobytes() for buf in d.values())).hexdigest()
            == item["source_sha256"],
            "fingerprint",
        )

    # Select B first using the held-single material code. No charge cut.
    receivers = (r[:, 37:40] >> 2) == 2
    found = []
    for j, t in np.argwhere(receivers & (core[:, None] == 1) & (r[:, 1, None] == 0)):
        i, s = g[j, t], rev[j, t]
        if not (0 <= i < n and core[i]):
            continue
        q = int(e[j, 3]) - int(e[j, t])
        check(
            q == e[i, 6] and e[j, 6] == 0 and e[i, 3] - e[i, s] == -q, "receiver charge"
        )
        label = {1: 1, 0: 4, -3: 5}[q]
        outward = swap_term(label, 0, int(e[i, s]))
        inverse = swap_term(outward.left, outward.right, outward.flux)
        check(
            outward.flux == e[i, 3] and inverse.flux == e[i, 4] == -e[j, 4],
            "whole exchange",
        )
        found.append([start + i, s, start + j, t, q])
    found.sort()
    b = data["bookings"]
    check(
        len(found) == b["eligible"]
        and Counter(str(x[4]) for x in found) == b["by_charge"],
        "receiver totals",
    )
    check(
        sha256(np.array(found, "<i4").tobytes()).hexdigest()
        == b["rows_slots_charge_sha256"],
        "population",
    )
    for key, ex in b["first"].items():
        row, s, j, t, q = next(hit for hit in found if hit[-1] == int(key))
        check_edge(ex, row - start, s)
        check(
            ex["settled"] == [q, 0]
            and ex["out"] == [-q, q]
            and ex["inverse"] == [0, 0],
            "bookmark",
        )

    def reverse(i, s):
        path = []
        for _ in range(6):
            j, t = g[i, s], rev[i, s]
            if not (0 <= j < n and core[j] and e[i, s] != -128):
                return []
            check(g[j, t] == i and e[j, t] == -e[i, s], "receiver face")
            path.append((i, int(s)))
            i, s = j, (int(t) - 1) % 3
        return path if (i, s) == path[0] and len({k for k, _ in path}) == 6 else []

    # Count eligible quiet receivers without using the issuer search or the
    # forward face order. Compute each trial from both contours, including zeros.
    tally = Counter()
    for i, s in np.argwhere(
        (g > np.arange(n)[:, None]) & (g < n) & (core[:, None] == 1) & (r[:, 4:7] < 16)
    ):
        j, t = g[i, s], rev[i, s]
        if not core[j]:
            continue
        f = reverse(i, s)
        if not f:
            continue
        h = reverse(j, t)
        if not h or len({k for k, _ in f + h}) != 10:
            continue
        if [k for k, (u, v) in enumerate(f + h) if r[u, 4 + v] >> 4 == 1] not in (
            [3],
            [9],
        ):
            continue
        cycles = [tuple(int(a[x]) for x, _ in path) for path in (f, h)]
        edges = {(int(a[x]), int(a[g[x, y]])): int(e[x, y]) for x, y in f + h}
        receiver = int(a[i]), int(a[j])
        expected = Fraction(
            -sum(int(e[x, p]) for x, p in f) + sum(int(e[x, p]) for x, p in h),
            9,
        )
        kind = "signal" if expected else "strict_zero"
        for sign in (1, 0, -1):
            initial = {edge: sign * value for edge, value in edges.items()}
            field = ElectricField(edges, initial, faces=cycles)
            before = field.divergence()
            check(field.read(*receiver) == 0, "parked")
            field.step()
            check(
                field.divergence() == before
                and field.read(*receiver) == sign * expected
                and field.read(*receiver[::-1]) == -sign * expected,
                "field prediction",
            )
            field.step(inverse=True)
            check(
                all(field.read(*edge) == v for edge, v in initial.items()),
                "inverse step",
            )
        if not tally[kind]:
            ref = data["field"]["first"][kind]
            check(
                ref["predicted_outward"] == [str(expected), str(-expected)]
                and ref["reversed"] == [str(-expected), str(expected)]
                and ref["blank"] == ref["parked"] == ["0", "0"],
                "field control",
            )
            for side, path in enumerate((h, f)):
                orig = ref["faces"][side]
                check(
                    ref["circulations"][side] == -sum(int(e[u, v]) for u, v in path),
                    "curl",
                )
                for idx, (u, v) in enumerate(path):
                    check_edge(orig[-idx % 6], g[u, v], rev[u, v])
        tally[kind] += 1
    check(tally == data["field"]["counts"], "receiver census")
    print("Receiver checks", start, len(found), dict(tally), flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("research", type=Path)
    ap.add_argument("run", type=Path)
    ap.add_argument("receipt", type=Path)
    args = ap.parse_args()
    sys.path.insert(0, str(args.research.resolve()))
    doc = json.loads(args.receipt.read_bytes())
    check(
        digest(args.run / "manifest.json") == doc["manifest_sha256"] == MANIFEST, "cut"
    )
    for w in doc["windows"]:
        verify_window(args.run, w)
