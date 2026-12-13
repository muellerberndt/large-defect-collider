"""Terminal readings on isolated copies, cross-checked against registered v4 Sector."""

import argparse
from cmath import exp
from math import cos, hypot, pi, sin
import json
from pathlib import Path
import sys
import numpy as np
from audit_sources import check, digest, WEB, MANIFEST

G = pi / 4
Q = (0, 1, 1, 1, 0, -3)
COUNTS = range(9)


def move(word, leaf):
    other = list(word)
    other[0], other[leaf] = other[leaf], other[0]
    return tuple(other)


def trajectory(start, fields, order, *, offset=0):
    # Explicit two-word propagator. Track the off-duty link price as well.
    def price(word):
        return (
            sum((f + Q[start[i]] - Q[word[i]]) ** 2 for i, f in enumerate(fields, 1))
            / 108
            + offset
        )

    psi = {start: 1}
    copied = {start: 1}
    readings = []
    for n in COUNTS:
        check(abs(sum(abs(x) ** 2 for x in psi.values()) - 1) < 1e-12, "norm")
        check(abs(sum(copied.values()) - 1) < 1e-12, "marked norm")
        readings.append(
            [
                sum(abs(x) ** 2 for w, x in psi.items() if w[2] == 5),
                sum(x for w, x in copied.items() if w[2] == 5),
            ]
        )
        leaf = order[n % 2]
        nxt = {}
        marked = {}
        for word, amp in psi.items():
            other = move(word, leaf)
            a, b = price(word), price(other)
            d = (b - a) / 2
            omega = hypot(G, d)
            scale = exp(-1j * ((a + b) / 2 + G))
            stay = scale * (cos(omega) + 1j * d * sin(omega) / omega)
            hop = scale * 1j * G * sin(omega) / omega
            terms = (
                [(word, stay), (other, hop)]
                if word != other
                else [(word, exp(-1j * a))]
            )
            for final, factor in terms:
                nxt[final] = nxt.get(final, 0) + factor * amp
                marked[final] = marked.get(final, 0) + abs(factor) ** 2 * copied[word]
        psi, copied = nxt, marked
    return np.asarray(readings)


def registered(owners, start, fields, order):
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    edges = [(owners[0], owners[i]) for i in order]
    trial = Sector(edges, dict(zip(owners, start)), [fields[k - 1] for k in order])
    b = trial.owners.index(owners[-1])
    return [
        sum(p for word, p in trial.distribution(n).items() if word[b] == 5)
        for n in COUNTS
    ]


def check_close(x, y):
    check(np.allclose(x, y, atol=2e-12, rtol=0), "independent calculation")


def neutral(history):
    outcomes = {}
    for ex in history["examples"]:
        owners = ex["owners"]
        order = (1, 2) if ex["priority"][0] < ex["priority"][1] else (2, 1)
        word = (5, 4, 0) if ex["booked"][1] == -3 else (4, 5, 0)
        for j, key in enumerate(ex["panels"]):
            fields = (history["panels"][key]["write_AH"], -j)
            blank = tuple(0 if x == 4 else x for x in word)
            swapped = tuple(4 if x == 0 else 0 if x == 4 else x for x in word)
            both = tuple(4 if x == 0 else x for x in word)
            original = trajectory(word, fields, order)
            erased = trajectory(blank, fields, order)
            for start, answers in [
                (word, original),
                (blank, erased),
                (swapped, original),
                (both, erased),
            ]:
                check_close(registered(owners, start, fields, order), answers[:, 0])
                check_close(
                    trajectory(start, fields, order, offset=sum(start) * 0.17), answers
                )
            check_close(original[:, 1], erased[:, 1])
            for stop, row in zip(history["stops"], history["panels"][key]["stops"]):
                if stop in COUNTS:
                    check_close(original[stop], [row[2], row[5]])
            values = (
                np.column_stack((original[:, 0], erased[:, 0], original[:, 1]))
                .round(12)
                .tolist()
            )
            check(outcomes.setdefault(key, values) == values, "same preparation")
    width = np.min(
        [np.abs(np.array(v)[:, 0] - np.array(v)[:, 1]) for v in outcomes.values()],
        axis=0,
    )
    return dict(
        columns=["negative_B", "negative_B_without_upper", "marked_either"],
        panels=outcomes,
        first_common=next((i for i, w in enumerate(width) if w > 0.02), None),
        min_gap=width.round(12).tolist(),
    )


def pair_test(windows):
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    prob = {}
    parked = {}
    for w in windows:
        for key, entry in w["bookings"]["first"].items():
            a, b = entry["offsets"]
            q = int(key)
            values = []
            for f in (0, 18, -18):
                d = ((f - q) ** 2 - f * f) / 216
                omega = hypot(G, d)
                p = (G * sin(2 * omega) / omega) ** 2
                for label in {1: [1, 2, 3], 0: [4], -3: [5]}[q]:
                    sector = Sector([(a, b)], {a: label, b: 0}, [f])
                    pos = sector.owners.index(b)
                    got = sum(
                        p0
                        for word, p0 in sector.distribution(2).items()
                        if word[pos] == label
                    )
                    check_close(got, p)
                    # Explicit rest shift on this conserved single.
                    from scipy.linalg import expm

                    h = sector.hamiltonian
                    frozen = expm(-2j * np.diag(sector.electric)) @ sector.launch()
                    vacant = sum(
                        abs(amp) ** 2
                        for word, amp in zip(sector.words, frozen, strict=True)
                        if word[pos] != 0
                    )
                    check_close(vacant, 0)
                    parked[f] = int(vacant)
                    shifted = expm(-2j * (h + 0.7 * np.eye(len(h)))) @ sector.launch()
                    check_close(abs(shifted) ** 2, abs(sector.evolve(2)) ** 2)
                values.append(round(p, 12))
            check(prob.setdefault(key, values) == values, "pair repeat")
    return dict(
        fields=[0, 18, -18],
        count=2,
        occupied_B=prob,
        stationary_blank=[parked[f] for f in (0, 18, -18)],
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("research", type=Path)
    ap.add_argument("bookings", type=Path)
    ap.add_argument("output", type=Path)
    args = ap.parse_args()
    sys.path.insert(0, str(args.research.resolve()))
    law = args.research / "model/candidate_laws/reciprocal_seam_v4"
    history = json.loads((WEB / "long_13952.json").read_bytes())
    source = json.loads(args.bookings.read_bytes())
    check(source["manifest_sha256"] == history["manifest_sha256"] == MANIFEST, "cut")
    check(
        source["observer_audit_sha256"] == digest(WEB / "observer-audit.json"),
        "source audit",
    )
    out = dict(
        manifest_sha256=MANIFEST,
        run=source["run"],
        shot=0,
        seed=source["seed"],
        history_sha256=digest(WEB / "long_13952.json"),
        markers_sha256=digest(args.bookings),
        dynamics_sha256=digest(law / "dynamics.py"),
        scope="Calculated terminal probabilities on isolated copies, matched continuing counts from release.",
        neutral=neutral(history),
        single=pair_test(source["windows"]),
    )
    args.output.write_text(json.dumps(out, indent=2) + "\n")
