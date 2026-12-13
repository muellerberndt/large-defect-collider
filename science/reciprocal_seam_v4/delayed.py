"""Two inherited field comparisons with complete support at the target seam."""

import argparse
from collections import Counter
from fractions import Fraction
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
import sys
import numpy as np
from audit_sources import WEB, MANIFEST, N, check, digest
from markers import Window, SIZE


def measure(w):
    from model.candidate_laws.reciprocal_seam.electric import ElectricField

    @lru_cache(None)
    def contour(i, s):
        path = w.face(i, s)
        if path is None:
            return None
        return tuple(path)

    def back(i, s):
        return int(w.g[i, s]), int(w.v[i, s])

    def strict(path):
        return any(w.r[i, 4 + s] >> 4 == 1 for i, s in path)

    def name(path):
        a = path.index(min(path))
        return path[a:] + path[:a]

    counts = Counter()
    examples = {}
    lines = []
    for a, s in np.argwhere(
        (w.core[:, None] == 1)
        & (w.r[:, 4:7] >> 4 == 0)
        & (w.g > np.arange(SIZE)[:, None])
    ):
        a, s = int(a), int(s)
        left = contour(a, s)
        if not left or strict(left):
            continue
        b, t = back(a, s)
        right = contour(b, t)
        if not right or strict(right):
            continue
        check(len(set(i for i, _ in left + right)) == 10, "central faces")
        ring = [contour(*back(i, p)) for i, p in left + right]
        if not all(ring):
            continue
        faces = list(dict.fromkeys(map(name, [left, right] + ring)))
        if len(faces) != 10:
            continue
        counts["complete_quiet_centres"] += 1
        # Single strict edge, counted only once even on a shared face.
        stricts = {
            (i, p) if i < back(i, p)[0] else back(i, p)
            for path in faces
            for i, p in path
            if w.r[i, 4 + p] >> 4 == 1
        }
        if len(stricts) != 1:
            continue
        i, p = next(iter(stricts))
        z = [sum(int(w.e[k, v]) for k, v in path) for path in ring]
        check(not z[0] and not z[6], "quiet")
        # Each neighbouring face contributes once to the central circulation at step one.
        response = Fraction(sum(z[6:]) - sum(z[:6]), 81)
        mode = (
            "strict_zero"
            if not w.e[i, p]
            else ("cancel" if response == 0 else "signal")
        )
        counts[mode] += 1

        def key(k):
            return int(w.keys[k])

        target = key(a), key(b)
        cycles = [tuple(key(j) for j, _ in path) for path in faces]
        electric = {}
        seen = set()
        for path in faces:
            for j, v in path:
                k, u = back(j, v)
                edge = key(j), key(k)
                check(edge not in seen, "duplicate directed edge")
                seen.add(edge)
                if j < k:
                    electric[edge] = int(w.e[j, v])
                else:
                    electric[edge[::-1]] = -int(w.e[j, v])
        # Both central faces must close with the reverse edge on every neighbour.
        check(
            all((key(back(j, v)[0]), key(j)) in seen for j, v in left + right), "ring"
        )

        def observe(values, park=False):
            field = ElectricField(electric, initial=values, faces=cycles)
            start = field.read(*target)
            boundary = field.divergence()
            stamps = []
            for _ in range(2):
                if not park:
                    field.step()
                val = field.read(*target)
                check(
                    val == -field.read(*target[::-1])
                    and field.divergence() == boundary,
                    "both ends",
                )
                stamps.append(val - start)
            if not park:
                field.step(inverse=True)
                field.step(inverse=True)
                check(
                    all(field.read(*edge) == v for edge, v in values.items()), "inverse"
                )
            return stamps

        check(observe(electric) == [0, response], "scalar prediction")
        check(
            observe({k: -v for k, v in electric.items()}) == [0, -response], "reverse"
        )
        check(observe(electric, True) == [0, 0], "park")
        check(
            observe({(j, k): j % 7 - k % 7 for j, k in electric}) == [0, 0], "gradient"
        )
        lines.append([*target, s, key(i), p, int(w.e[i, p]), str(response), mode])
        if mode not in examples:
            examples[mode] = dict(
                receiver=w.report(a, s),
                source=w.report(i, p),
                neighbour_curls=z,
                faces=cycles,
                second_in_thirds=[str(response), str(-response)],
                distinct_edges=len(electric),
            )
    contour.cache_clear()
    return dict(
        first_row=w.start, counts=dict(counts), first=examples, comparisons=lines
    )


def run(source):
    check(digest(source / "manifest.json") == MANIFEST, "manifest")
    windows = []
    for d, start in zip(
        json.loads((WEB / "markers.json").read_bytes())["windows"],
        [0, N - SIZE],
        strict=True,
    ):
        w = Window(source, start)
        check(
            d["first_row"] == start
            and d["input_sha256"]
            == {f: sha256(m.tobytes()).hexdigest() for f, m in w.buffers.items()},
            "same windows",
        )
        result = measure(w)
        print(result["counts"], flush=True)
        windows.append(result)
    return dict(
        run="level202-r13952",
        manifest_sha256=MANIFEST,
        seed=2026120202,
        shot=0,
        markers_sha256=digest(WEB / "markers.json"),
        windows=windows,
        columns=[
            "receiver",
            "peer",
            "receiver_slot",
            "source",
            "source_slot",
            "source_thirds",
            "step_two_thirds",
            "class",
        ],
        protocol="Measured primary changes. Calculated response differences from step zero on matched copies. Step one, parked control and gradient control all zero. Reversed input gives the opposite signal. Step two uses only the ten certified faces. No third step inferred.",
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    for name in ["research", "run", "output"]:
        ap.add_argument(name, type=Path)
    args = ap.parse_args()
    sys.path.insert(0, str(args.research.resolve()))
    args.output.write_text(json.dumps(run(args.run), indent=2, allow_nan=False) + "\n")
