"""One local vacancy comparison for equal-charge inputs on two enrolled bridges."""

import argparse
from cmath import exp
from collections import Counter, defaultdict
from hashlib import sha256
from itertools import permutations, product
import json
from math import cos, hypot, pi, sin
from pathlib import Path
import sys
import numpy as np
from scipy.linalg import expm
from audit_sources import WEB, MANIFEST, N, check, digest
from markers import Window, SIZE

G = pi / 4
COUNTS = range(9)
LABELS = {-3: [5], 0: [4], 1: [1, 2, 3]}


def price(word, q, u, v):
    # A and X are leaves. The signed links point A to B and B to X.
    return ((u - q * (word[0] == 0)) ** 2 + (v + q * (word[2] == 0)) ** 2) / 108


def swap(word, edge):
    row = list(word)
    row[edge], row[edge + 1] = row[edge + 1], row[edge]
    return tuple(row)


def direct(q, u, v, first, same):
    start = (1, 0, 1 if same else 2)
    psi = {start: 1}
    marked = {start: 1}
    result = []
    for n in COUNTS:
        result.append(
            [
                sum(abs(a) ** 2 for w, a in psi.items() if w[1] == 0),
                sum(a for w, a in marked.items() if w[1] == 0),
            ]
        )
        nxt, blank = defaultdict(complex), defaultdict(float)
        for w, a in psi.items():
            x = swap(w, (first + n) % 2)
            p = price(w, q, u, v)
            if x == w:
                nxt[w] += a * exp(-1j * p)
                blank[w] += marked[w]
                continue
            d = (price(x, q, u, v) - p) / 2
            h = hypot(G, d)
            z = exp(-1j * (p + G + d))
            for y, amp in [(w, cos(h) + 1j * d * sin(h) / h), (x, 1j * G * sin(h) / h)]:
                nxt[y] += a * z * amp
                blank[y] += marked[w] * abs(amp) ** 2
        psi, marked = nxt, blank
        check(abs(sum(abs(a) ** 2 for a in psi.values()) - 1) < 2e-12, "norm")
    return np.array(result)


def tagged(q, u, v, first):
    # Rival with distinct tags, independently exponentiated in the six histories.
    states = list(permutations((1, 0, 2)))
    steps = []
    for edge in (0, 1):
        h = np.diag([price(w, q, u, v) + G for w in states])
        for k, w in enumerate(states):
            h[k, states.index(swap(w, edge))] -= G
        steps.append(expm(-1j * h))
    state = np.eye(6)[0]
    result = []
    for n in COUNTS:
        result.append(sum(abs(z) ** 2 for w, z in zip(states, state) if w[1] == 0))
        state = steps[(first + n) % 2] @ state
    return result


def cases(folder):
    book = json.loads((WEB / "markers.json").read_bytes())
    history = json.loads((WEB / "long_13952.json").read_bytes())
    probes = json.loads((WEB / "probe.json").read_bytes())
    check(
        probes["audit_sha256"]
        == digest(WEB / "observer-audit.json")
        == book["observer_audit_sha256"],
        "audit",
    )
    out = []

    def append(q, owners, rank, aux, abslot):
        a, b = owners
        if aux:
            x = aux["offsets"][1]
            check(
                b == aux["offsets"][0] and x not in owners and rank != aux["rank"],
                "unique rank",
            )
            first = "AB" if rank < aux["rank"] else "BX"
        else:
            first = None
        out.append(
            [
                q,
                a,
                abslot,
                b,
                rank,
                aux["slots"][0] if aux else None,
                aux["offsets"][1] if aux else None,
                aux["rank"] if aux else None,
                first,
            ]
        )

    for ex, probe in zip(history["examples"], probes["cases"], strict=True):
        a, h, b = ex["owners"]
        q = ex["booked"][1]
        check(
            probe["owners"] == [a, h, b]
            and probe["branch"] == ("negative" if q else "neutral"),
            "source",
        )
        append(q, (a, b), ex["priority"][1], probe["auxiliary"], ex["gate"][1])
    for saved, start in zip(book["windows"], [0, N - SIZE], strict=True):
        w = Window(folder, start)
        check(
            {f: sha256(m.tobytes()).hexdigest() for f, m in w.buffers.items()}
            == saved["input_sha256"],
            "window",
        )
        check(
            w.bookings()["rows_slots_charge_sha256"]
            == saved["bookings"]["rows_slots_charge_sha256"],
            "issuers",
        )
        # Work back from B's material receipt. Keep the address even when there is no X.
        k = len(out)
        for j, t in np.argwhere(
            ((w.r[:, 37:40] >> 2) == 2)
            & (w.core[:, None] == 1)
            & (w.r[:, 1, None] == 0)
        ):
            i = int(w.g[j, t])
            if not (0 <= i < SIZE and w.core[i] and w.e[i, 6] == 1):
                continue
            j, t = int(j), int(t)
            s = int(w.v[j, t])
            check(
                w.edge(i, s) == (j, t) and w.e[j, 3] == 1 and w.e[i, 3] == -1,
                "positive",
            )
            aux = None
            for p in range(3):
                if p == t or w.r[j, 4 + p] >> 4 != 0 or w.edge(j, p) is None:
                    continue
                aux = w.report(j, p)
                break
            append(1, (int(w.keys[i]), int(w.keys[j])), int(w.ranks[i, s]), aux, s)
        check(len(out) - k == saved["bookings"]["by_charge"]["1"], "positive coverage")
    return out


def compare(folder):
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    check(digest(folder / "manifest.json") == MANIFEST, "run")
    from probe import calibration, controls

    odds = calibration()
    probe = [controls(label, odds) for label in LABELS[1]]
    check(
        all(p == probe[0] for p in probe) and probe[0]["booked"]["AB"] == [-1, 1],
        "positive occupancy",
    )
    rows = cases(folder)
    counts = Counter((q, f) for q, *_, f in rows)
    data = []

    def equal(a, b):
        check(np.allclose(a, b, atol=2e-12, rtol=0), "independent encounter")

    for q, labels in LABELS.items():
        for first, center, du, dv in product(
            range(2), (0, 18, -18), range(-1, 2), range(-1, 2)
        ):
            if q == 0 and center:
                continue
            u, v = center + du, -center + dv
            order = ["AB", "BX"][first]
            if not counts[q, order]:
                continue
            case = next(r for r in rows if r[0] == q and r[-1] == order)
            a, b, x = case[1], case[3], case[6]
            m = direct(q, u, v, first, True)
            d = direct(q, u, v, first, False)
            equal(m[:, 1], d[:, 1])
            equal(d[:, 0], tagged(q, u, v, first))
            for left, right in product(labels, repeat=2):
                sector = Sector(
                    [(a, b), (b, x)][:: 1 - 2 * first],
                    {a: left, b: 0, x: right},
                    [u, v][:: 1 - 2 * first],
                )
                pos = sector.owners.index(b)
                obs = [
                    sum(
                        p
                        for word, p in sector.distribution(n).items()
                        if word[pos] == 0
                    )
                    for n in COUNTS
                ]
                equal(obs, (m if left == right else d)[:, 0])
            data.append(
                dict(
                    q=q,
                    first=order,
                    center=center,
                    fields=[u, v],
                    identical=m[:, 0].round(12).tolist(),
                    distinguishable=d[:, 0].round(12).tolist(),
                    marked=m[:, 1].round(12).tolist(),
                )
            )
    # In the neutral problem the tag-even and tag-odd vacancy walks are
    # related by staggered conjugation after stripping the common phase.
    phases = np.diag([1, -1, 1])
    for edge in (0, 1):
        mats = []
        for sign in (1, -1):
            block = np.eye(3, dtype=complex) * np.exp(1j * sign * G)
            block[edge : edge + 2, edge : edge + 2] = [
                [cos(G), 1j * sin(G)],
                [1j * sin(G), cos(G)],
            ]
            mats.append(block)
        equal(mats[1], phases @ mats[0].conj() @ phases)
    intervals = []
    for charge, center in product((-3, 1), (18, -18)):
        group = [d for d in data if d["q"] == charge and d["center"] == center]
        match, tag, marked = [
            np.array([g[name][3] for g in group])
            for name in ["identical", "distinguishable", "marked"]
        ]

        def span(a):
            return np.array([min(a), max(a)]).round(12).tolist()

        intervals.append(
            dict(
                q=charge,
                center=center,
                n=3,
                identical=span(match),
                distinct=span(tag),
                marked=span(marked),
                reference_bank={
                    str(k): span(tag + (match - tag) / k) for k in range(1, 5)
                }
                if charge == 1
                else None,
            )
        )
    gaps = np.array(
        [
            np.array(row["identical"]) - row["distinguishable"]
            for row in data
            if not row["center"]
        ]
    )
    floor = np.min(abs(gaps), axis=0)
    stop = next((i for i, f in enumerate(floor) if f > 0.02), None)
    return dict(
        run="level202-r13952",
        seed=2026120202,
        shot=0,
        manifest_sha256=MANIFEST,
        inputs={
            n: digest(WEB / n)
            for n in [
                "long_13952.json",
                "observer-audit.json",
                "markers.json",
                "probe.json",
            ]
        },
        preparation="Fresh copies with X supplied, common compensated exterior within each launch. Before booking, fields A to B and B to X in thirds. B reads vacancy at counts 0 through 8. Only the positive branch has distinct equal-charge singles in the registered law.",
        columns=["q", "A", "A_slot", "B", "AB_rank", "B_slot", "X", "BX_rank", "first"],
        coverage={
            str(q): {str(f or "missing"): counts[q, f] for f in ("AB", "BX", None)}
            for q in LABELS
        },
        counts=list(COUNTS),
        min_gap=floor.round(12).tolist(),
        first_stop=stop,
        booked_positive=probe,
        followup=intervals,
        profiles=data,
        cases=rows,
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    for name in ["research", "run", "output"]:
        ap.add_argument(name, type=Path)
    args = ap.parse_args()
    sys.path.insert(0, str(args.research.resolve()))
    result = compare(args.run)
    args.output.write_text(
        json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n"
    )
    print(result["coverage"], result["min_gap"], result["first_stop"])
