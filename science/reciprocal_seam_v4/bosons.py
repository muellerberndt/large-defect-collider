"""Paired observer tests for the six boson assignments. See BOSONS_PLAN.md."""

import argparse
from hashlib import sha256
import json
from math import pi, sin, sqrt
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.linalg import expm
import sympy as sp

from audit_sources import check, digest, WEB, WIDTHS, MANIFEST


def light(trial):
    from model.candidate_laws.reciprocal_seam.electric import ElectricField

    cycles = trial["faces"]
    signed = [list(zip(face, face[1:] + face[:1])) for face in cycles]
    key = lambda pair: tuple(sorted(pair))
    edges = sorted({key(p) for face in signed for p in face})
    C = sp.zeros(len(cycles), len(edges))
    for i, face in enumerate(signed):
        for p in face:
            C[i, edges.index(key(p))] = 1 if p == key(p) else -1
    receiver = tuple(trial["receiver"]["offsets"])
    source = tuple(trial["source"]["offsets"])
    q = trial["source"]["primary"][0]

    def column(p):
        return C[:, edges.index(key(p))] * (1 if p == key(p) else -1)

    # One circulation per face. Cayley-Hamilton decides permanent silence.
    k = C * C.T
    b = column(receiver)
    v = original = column(source) * q
    check(len(cycles) == 10 and len(edges) == trial["distinct_edges"], "patch")
    moments = []
    for n in range(19):
        moments.append(int(b.dot(v)))
        v = k * v
    rank = sp.Matrix(10, 10, lambda i, j: moments[i + j]).rank()
    check((rank == 0) == (not any(moments[:10])), "moment rank")
    if rank:
        check(
            rank == 3
            and all(
                moments[i + 3]
                == 216 * moments[i] - 115 * moments[i + 1] + 19 * moments[i + 2]
                for i in range(10)
            ),
            "visible recurrence",
        )
    h = sp.Rational(1, 3)
    curl, magnetic = original, sp.zeros(10, 1)
    y = 0
    predicted = []
    for n in range(12):
        magnetic -= h * curl
        curl += h * k * magnetic
        y += h * b.dot(magnetic)
        predicted.append(str(y))

    def read(sign):
        f = ElectricField(edges, initial={source: sign * q}, faces=cycles)
        start = f.divergence()
        ys = []
        for _ in range(12):
            f.step()
            x = f.read(*receiver)
            check(
                x == -f.read(*receiver[::-1]) and start == f.divergence(),
                "electric balance",
            )
            ys.append(str(sign * x))
        for _ in range(12):
            f.step(inverse=True)
        check(
            f.read(*source) == sign * q
            and all(f.read(*p) == 0 for p in edges if p != key(source)),
            "inverse",
        )
        return ys

    check(
        read(1) == read(-1) == predicted
        and predicted[:2] == ["0", trial["second_in_thirds"][0]],
        "field comparison",
    )
    return dict(
        source=source,
        receiver=receiver,
        write_thirds=q,
        first_ten_moments=moments[:10],
        distinct_visible_eigenvalues=rank,
        receiver_thirds=predicted,
    )


def colour(w):
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector

    pair = w["first"]["lower"]
    b, c = pair["contacts"][2]["offsets"]
    check(pair["charges_HABC_D"][2:] == [1, 1], "positive neighbours")
    # Nine calibrated source vectors and nine local yes/no tests on separate copies.
    eye = np.eye(3, dtype=complex)
    probes = list(eye) + [
        (eye[i] + phase * eye[j]) / sqrt(2)
        for i, j in ((0, 1), (0, 2), (1, 2))
        for phase in (1, 1j)
    ]
    results = []
    for n in (0, 1, 2):
        readings = []
        for x in probes:
            joint = np.zeros((3, 3), complex)
            for i in range(3):
                sector = Sector([(b, c)], {b: i + 1, c: 1}, [0])
                check(all(f == (0,) for f in sector.fluxes), "no electric transfer")
                for word, amp in zip(sector.words, sector.evolve(n), strict=True):
                    left, right = [word[sector.owners.index(j)] - 1 for j in (b, c)]
                    joint[left, right] += x[i] * amp
            # Independent matter-only prediction. A partial swap plus an overall phase.
            theta = n * pi / 4
            ref = np.cos(theta) * np.outer(x, eye[0]) + 1j * np.sin(theta) * np.outer(
                eye[0], x
            )
            check(
                np.max(abs(joint - np.exp(-1j * theta) * ref)) < 1e-12, "matter rival"
            )
            readings.append(
                [float(np.linalg.norm(joint @ y.conj()) ** 2) for y in probes]
            )
        r = np.array(readings)
        if n == 2:
            check(
                np.max(abs(r - abs(np.array(probes) @ np.array(probes).conj().T) ** 2))
                < 1e-12,
                "full arrival",
            )
        results.append(
            dict(
                count=n,
                contrast_rank=int(np.linalg.matrix_rank(r[1:] - r[0], tol=1e-10)),
                yes=np.round(r, 12).tolist(),
            )
        )
    return dict(pair=[b, c], tests=results)


def geometry():
    faces = json.loads(
        subprocess.check_output(
            [
                "node",
                "--input-type=module",
                "-e",
                "import {icosahedron} from './docs/LSS/sphere-geometry.js';console.log(JSON.stringify(icosahedron.faces))",
            ],
            cwd=WEB.parents[3],
        )
    )
    bonds = sorted(
        {tuple(sorted((f[i], f[(i + 1) % 3]))) for f in faces for i in range(3)}
    )
    check(len(bonds) == 30, "bonds")
    eye = np.eye(12)
    home = sum(np.outer(eye[x] - eye[y], eye[x] - eye[y]) / 2 for x, y in bonds)
    return bonds, home


def auxiliary(ports, s, t, home, bonds):
    # This is the earlier ADDED exchange detector. It is absent from native v4 motion.
    from marked_bond_camera import compact_preparation

    modes, port, weights = compact_preparation(home, list(ports))
    launch = modes @ weights
    marked = [(i, j) for i, j in bonds if s in (i, j)]
    check(len(marked) == 5, "mouth degree")
    arms = np.zeros((24, 7), complex)
    arms[:12, :] = launch[:, None]
    arms[:12, 1] = expm(-1j * pi * home / len(bonds)) @ launch
    for col, (i, j) in enumerate(marked, 2):
        arms[[i, j], col] = arms[[j, i], col]
    target = (5 + sqrt(5)) / 2
    base = np.kron(np.eye(2), home)
    # Local polynomial projector, restricted to matching amplitudes at the gateway.
    p = np.eye(24)
    for z in (0, 3, (5 - sqrt(5)) / 2):
        p = p @ (base - z * np.eye(24)) / (target - z)
    bridge = np.eye(24)[s] - np.eye(24)[12 + t]
    v = p @ bridge
    expected = (p - np.outer(v, v) / (bridge @ v)) @ arms

    def read(weight):
        operator = base + weight * np.outer(bridge, bridge) / 2
        vals, modes = np.linalg.eigh(operator)
        mask = abs(vals - target) < 1e-9
        wave = modes[:, mask] @ (modes[:, mask].T @ arms)
        if weight:
            check(np.max(abs(wave - expected)) < 1e-10, "gateway projection")
        line = abs(wave[12 + t])
        traces = []
        for step in (1, 2, 8):
            trace = (modes @ (np.exp(-1j * step * vals)[:, None] * (modes.T @ arms)))[
                12 + t
            ]
            direct = (expm(-1j * step * operator) @ arms)[12 + t]
            check(np.max(abs(trace - direct)) < 1e-10, "direct partner trace")
            traces.append(trace)
        traces = np.array(traces)
        check(
            max(line[:2]) < 1e-10 and np.max(abs(traces[:, :2])) < 1e-10,
            "idle and uniform",
        )
        return line, traces

    line, trace = read(1)
    weak, other = read(0.25)
    cut, dark = read(0)
    check(
        np.max(abs(line - weak)) < 1e-10
        and max(cut) < 1e-10
        and np.max(abs(dark)) < 1e-10,
        "control",
    )
    check(np.max(abs(trace - other)) > 0.4, "working change of coupling")
    return dict(
        preparation_port=port,
        bonds=marked,
        idle_uniform_line_abs=np.round(line[:2], 12).tolist(),
        cut_peak_abs=round(float(np.max(abs(dark))), 12),
        quarter_line_abs=np.round(weak[2:], 12).tolist(),
        marked_line_abs=np.round(line[2:], 12).tolist(),
        partner_at_one_abs=np.round(abs(trace[0, 2:]), 12).tolist(),
        largest_trace_change=round(float(np.max(abs(trace - other))), 12),
    )


def weak(a, h, labels, field):
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector
    from model.candidate_laws.reciprocal_seam.electric import CHARGE_THIRDS

    def moved(initial):
        sec = Sector([(a, h)], {a: initial[0], h: initial[1]}, [field])
        probs = []
        for n in range(1, 9):
            flip = 0
            for word, p, f in zip(
                sec.words, abs(sec.evolve(n)) ** 2, sec.fluxes, strict=True
            ):
                left = word[sec.owners.index(a)]
                right = word[sec.owners.index(h)]
                delta = CHARGE_THIRDS[left] - CHARGE_THIRDS[initial[0]]
                check(
                    delta
                    == f[0] - field
                    == CHARGE_THIRDS[initial[1]] - CHARGE_THIRDS[right],
                    "current balance",
                )
                if left != initial[0]:
                    flip += p
            probs.append(float(flip))
        return probs

    q = CHARGE_THIRDS[labels[1]] - CHARGE_THIRDS[labels[0]]
    d = ((field + q) ** 2 - field**2) / 216
    g = pi / 4
    w = sqrt(g * g + d * d)
    outcome = moved(labels)
    check(
        max(abs(p - (g * sin(n * w) / w) ** 2) for n, p in enumerate(outcome, 1))
        < 1e-12,
        "analytic transfer",
    )
    control = moved([4, 4])
    check(max(control) == 0, "identical neutral control")
    return dict(
        write_thirds=field,
        exchange_change_thirds=q,
        neutral_control_max=max(control),
        flip=np.round(outcome, 12).tolist(),
        phase_gap_per_count=round(2 * w, 12),
    )


def sites(run, audit, history):
    # Read only the 117 audited homes, file by file.
    from contextlib import ExitStack

    bonds, home = geometry()
    result = []
    with ExitStack() as stack:
        streams = {
            k: stack.enter_context((run / "material" / k).open("rb")) for k in WIDTHS
        }

        def block(name, row):
            streams[name].seek(row * WIDTHS[name])
            return streams[name].read(WIDTHS[name])

        for row, example in zip(audit["records"], history["examples"], strict=True):
            a, h, b = row["owners"]
            i, j, k = row["rows"]
            check(
                sha256(
                    b"".join(
                        block(f, x) for f in audit["file_order"] for x in (i, j, k)
                    )
                ).hexdigest()
                == row["source_sha256"],
                "native records",
            )
            ports = list(block("ports.u8", i))
            _, s, u, _, t, v = example["birth"]
            check(
                example["owners"] == [a, h, b]
                and ports[s] == u
                and block("ports.u8", j)[t] == v,
                "gateways",
            )
            e, f = [
                np.frombuffer(block("electric.i8", x), "i1").astype(int).tolist()
                for x in (i, j)
            ]
            check(e[s] == -f[t] and sorted([e[6], f[6]]) == [-3, 0], "pair charge")
            labels = [5 if q == -3 else 4 for q in (e[6], f[6])]
            result.append(
                dict(
                    owners=[a, h],
                    source_sha256=row["source_sha256"],
                    source_ports=ports,
                    auxiliary=auxiliary(ports, u, v, home, bonds),
                    native=weak(a, h, labels, e[s]),
                )
            )
    return result


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    for arg in ("rer", "run", "output"):
        ap.add_argument(arg, type=Path)
    args = ap.parse_args()
    sys.path[:0] = [
        str(args.rer.resolve()),
        str(WEB.parents[3] / "science/electric_catalogue"),
    ]
    check(digest(args.run / "manifest.json") == MANIFEST, "release")
    names = ["delayed", "regions", "observer-audit", "long_13952"]
    delayed, regions, audit, history = [
        json.loads((WEB / (n + ".json")).read_bytes()) for n in names
    ]
    check(
        all(
            x["manifest_sha256"] == MANIFEST and x["run"] == args.run.name
            for x in (delayed, regions, audit, history)
        ),
        "mixed runs",
    )
    check(
        audit["history_sha256"] == digest(WEB / "long_13952.json")
        and len(audit["records"]) == 39,
        "history",
    )
    data = dict(
        manifest_sha256=MANIFEST,
        run=args.run.name,
        shot=0,
        seed=2026120202,
        release=regions["release"],
        inputs={n + ".json": digest(WEB / (n + ".json")) for n in names},
        scope="Calculated copies. Ten-face field, calibrated colour tests, native pair and separate marked-bond apparatus. No assigned masses or species.",
        field=[
            {name: light(trial) for name, trial in w["first"].items()}
            for w in delayed["windows"]
        ],
        colour=[colour(w) for w in regions["windows"]],
        auxiliary_exchange_gap=round((sqrt(5) - 1) / 2, 12),
        pairs=sites(args.run, audit, history),
    )
    args.output.write_text(json.dumps(data, indent=2) + "\n")
