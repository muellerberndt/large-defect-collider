"""Read primary charge regions on a material-only selection. See REGIONS_PLAN.md."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

import numpy as np

from audit_sources import WEB, MANIFEST, N, check, digest
from markers import SEED, SIZE, Window, shot_charge


def paths(w):
    """Yield H,A,B,C and every H,A,B,C,D extension in row and slot order."""
    r = w.r

    def held(i, seen):
        for s in range(3):
            if r[i, 4 + s] >> 4:
                continue
            end = w.edge(i, s)
            if end is None:
                continue
            j, _ = end
            if j not in seen and r[j, 2] == 1:
                check(r[j, 0] == r[j, 1] == 1, "held single")
                yield s, j

    for a in np.flatnonzero((r[:, 2] == 2) & (w.core == 1)).tolist():
        s = int(r[a, 3])
        check(s < 3 and r[a, 4 + s] >> 4 == 1, "strict slot")
        end = w.edge(a, s)
        if end is None:
            continue
        h, t = end
        check(r[h, 2] == 2 and r[h, 3] == t, "partner")
        for u, b in held(a, {h, a}):
            for v, c in held(b, {h, a, b}):
                route = ((h, t), (a, u), (b, v))
                yield route, [h, a, b, c]
                for z, d in held(c, {h, a, b, c}):
                    yield route + ((c, z),), [h, a, b, c, d]


def panel(w, marker):
    hashes = {k: sha256(b.tobytes()).hexdigest() for k, b in w.buffers.items()}
    check(w.start == marker["first_row"] and hashes == marker["input_sha256"], "inputs")
    # Rotate the electric labels by one held home in dense order. Keep geometry fixed.
    held = np.flatnonzero((w.core == 1) & (w.r[:, 2] == 1))
    q = w.e[:, 6]
    rival = q.copy()
    rival[held] = np.roll(q[held], 1)
    hist = Counter()
    shifted = Counter()
    first = {}
    traces = sha256()
    for route, homes in paths(w):
        h, a, b, c, *more = homes
        check(sorted(q[[a, h]].tolist()) == [-3, 0], "strict pair charge")
        for j in homes[2:]:
            check(w.e[j, 5] == q[j] == shot_charge(int(w.keys[j])), "sharp held charge")
        pattern = tuple(q[homes[1:]].tolist())
        hist[pattern] += 1
        shifted[tuple(rival[homes[1:]].tolist())] += 1
        traces.update(
            np.array(
                [len(homes), *(w.start + j for j in homes), *pattern], "<i4"
            ).tobytes()
        )
        if more:
            name = "positive" if pattern[1:] == (1, 1, 1) else "triple_blank"
        elif pattern[1:] != (1, 1):
            name = "pair_blank"
        else:
            name = "lower" if q[a] == -3 else "upper"
        if name not in first:
            first[name] = dict(
                charges_HABC_D=q[homes].tolist(),
                contacts=[w.report(j, s) for j, s in route],
            )
    check(
        set(first) == {"lower", "upper", "positive", "pair_blank", "triple_blank"},
        "controls",
    )

    def summary(counts):
        rows = [dict(charges=list(k), count=v) for k, v in sorted(counts.items())]
        return dict(
            paths=sum(v for k, v in counts.items() if len(k) == 3),
            lower=counts[-3, 1, 1],
            upper=counts[0, 1, 1],
            extensions=sum(v for k, v in counts.items() if len(k) == 4),
            positive=counts[-3, 1, 1, 1] + counts[0, 1, 1, 1],
            patterns=rows,
        )

    return dict(
        first_row=w.start,
        rows=SIZE,
        input_sha256=hashes,
        paths_sha256=traces.hexdigest(),
        observed=summary(hist),
        rotated=summary(shifted),
        first=first,
    )


def read(run):
    check(digest(run / "manifest.json") == MANIFEST, "manifest")
    source = WEB / "markers.json"
    marks = json.loads(source.read_bytes())
    check(
        run.name == marks["run"]
        and marks["manifest_sha256"] == MANIFEST
        and marks["seed"] == SEED
        and marks["shot"] == 0,
        "preparation",
    )
    return dict(
        **{
            k: marks[k]
            for k in (
                "run",
                "seed",
                "shot",
                "manifest_sha256",
                "campaign",
                "release",
                "unit",
            )
        },
        markers_sha256=digest(source),
        scope="Settled charges on H–A strict, A–B–C(–D) quiet. Patterns start at A. "
        "Rotated shifts all core held labels one place forward in each window. Paths can overlap.",
        windows=[
            panel(Window(run, start), marker)
            for start, marker in zip((0, N - SIZE), marks["windows"], strict=True)
        ],
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = read(args.run)
    for w in result["windows"]:
        for key in ("observed", "rotated"):
            print(
                w["first_row"],
                key,
                {k: v for k, v in w[key].items() if k != "patterns"},
            )
    args.output.write_text(json.dumps(result, indent=2) + "\n")
