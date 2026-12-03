"""Verify the Level 202 field panel with separate native reverse walks and seam-space recurrences."""

import argparse
import hashlib
import json
from collections import deque
from fractions import Fraction
from pathlib import Path

import numpy as np


def require(ok, error):
    if not ok:
        raise ValueError(error)


def reverse_archive(archive, receipt):
    registry = (archive / "manifest.json").read_bytes()
    require(
        hashlib.sha256(registry).hexdigest() == receipt["native_manifest_sha256"], "Registry digest mismatch"
    )
    manifest = json.loads(registry)
    require(
        manifest["run"] == receipt["run"] and manifest["release"] == receipt["release"],
        "Registry scope mismatch",
    )
    shape = {
        "keys.u64": ("<u8", 1),
        "neighbors.u32": ("<u4", 3),
        "reverse.u8": ("u1", 3),
        "core-mask.u8": ("u1", 1),
        "ports.u8": ("u1", 3),
        "rows.u8": ("u1", 48),
        "electric.i8": ("i1", 8),
    }
    arrays = {}
    for name, (dtype, width) in shape.items():
        desc = manifest["files"][receipt["run"] + "/material/" + name]
        require(desc["sha256"] == receipt["chart"]["native_array_sha256"][name], "Array provenance mismatch")
        arrays[name] = np.memmap(
            archive / "material" / name, dtype=dtype, mode="r", shape=(manifest["owners"], width)
        )
    graph, back, field = [arrays[k] for k in ("neighbors.u32", "reverse.u8", "electric.i8")]

    def reverse(row, out):
        result = []
        while (row, out) not in result:
            result.append((row, out))
            require(len(result) <= 6, "Native rim failed to close")
            entering = (out - 1) % 3
            row, out = int(graph[row, entering]), int(back[row, entering])
        require((row, out) == result[0] and len(result) in (5, 6), "Native closure mismatch")
        anchor = min(3 * int(arrays["keys.u64"][i, 0]) + s for i, s in result)
        complete = all(arrays["core-mask.u8"][i, 0] and field[i, s] != -128 for i, s in result)
        return anchor, result, complete

    faces = receipt["chart"]["faces"]
    queue = deque([(faces[0]["path"][0], 0)])
    examined, accepted, rejected = set(), {}, set()
    while queue:
        start, depth = queue.popleft()
        fid, rim, complete = reverse(*start)
        if fid in examined:
            continue
        examined.add(fid)
        if not complete:
            rejected.add(fid)
            continue
        accepted[fid] = (depth, set(rim))
        if depth < 3:
            queue.extend((((int(graph[i, s]), int(back[i, s])), depth + 1) for i, s in rim))
    require(
        accepted == {f["id"]: (f["depth"], {tuple(e) for e in f["path"]}) for f in faces},
        "Native aperture mismatch",
    )
    require(rejected == set(receipt["chart"]["examined_incomplete_face_ids"]), "Refused exposure mismatch")
    for o in receipt["chart"]["owners"]:
        i = o["row"]
        require(
            o["offset"] == arrays["keys.u64"][i, 0]
            and o["core"] == arrays["core-mask.u8"][i, 0]
            and o["neighbors"] == graph[i].tolist()
            and o["reverse"] == back[i].tolist()
            and o["material_ports"] == arrays["ports.u8"][i].tolist()
            and o["gateways"] == arrays["rows.u8"][i, 4:7].tolist()
            and o["primary_thirds"] == field[i, :3].tolist()
            and o["settled_charge_thirds"] == field[i, 6]
            and o["settled_load"] == arrays["rows.u8"][i, 1],
            "Native owner or field pointer mismatch",
        )


def check_response(receipt):
    # The independent solver works directly with electric contrasts on unoriented seams.
    # With G=C Cᵀ and h=1/k, electric contrast after the first tick is (I-G/k²)E₀.
    # Store the exact numerator with denominator k^(2t). The subsequent wave update
    # is second order while the calibrated diffusion retains only one time slice.
    total = {m: 0 for m in ("reversible", "diffusion", "static")}
    for aperture in receipt["apertures"]:
        faces = [f for f in receipt["chart"]["faces"] if f["depth"] <= aperture["max_admitted_face_distance"]]
        edges = sorted(
            {
                tuple(sorted((p[0], f["path"][(j + 1) % len(f["path"])][0])))
                for f in faces
                for j, p in enumerate(f["path"])
            }
        )
        positions = {e: i for i, e in enumerate(edges)}
        c = np.zeros((len(edges), len(faces)), dtype=object)
        for n, face in enumerate(faces):
            rows = [r for r, s in face["path"]]
            for u, v in zip(rows, rows[1:] + rows[:1]):
                c[positions[tuple(sorted((u, v)))], n] = 1 if u < v else -1
        source = c[:, 0].copy()
        g = c @ c.T
        ids = [f["id"] for f in faces]
        for panel in aperture["settings"]:
            h = Fraction(panel["step"])
            k = h.denominator
            require(h.numerator == 1 and panel["held_out_tick"] == k, "Held-out time mismatch")
            meters = [ids.index(m) for m in panel["meters"]]
            wave = source.copy()
            diffusive = wave.copy()
            prior = np.zeros_like(wave)
            for tick in range(k):
                now = (k * k if tick == 0 else 2 * k * k) * wave - g @ wave - k**4 * prior
                prior, wave = wave, now
                diffusive = k * k * diffusive - g @ diffusive
            arrays = {"reversible": wave, "static": source * k ** (2 * k), "diffusion": diffusive}
            observed = panel["readings_thirds"]["observed"]
            for name, prediction in arrays.items():
                expected = [str(Fraction(int(c[:, m] @ prediction), k ** (2 * k))) for m in meters]
                require(panel["readings_thirds"][name] == expected, "Independent prediction mismatch")
                total[name] += int(expected == observed)
            require(
                observed == panel["readings_thirds"]["reversible"],
                "LDC measurements differ from reference solver",
            )
    require(total == receipt["exact_held_out_matches_out_of_nine"], "Score mismatch")
    print("Independent seam-space panels:", total)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("receipt", type=Path)
    cli.add_argument("--archive", type=Path, help="Native Level 202 radius-7,904 run directory")
    args = cli.parse_args()
    data = json.loads(args.receipt.read_bytes())
    check_response(data)
    if args.archive:
        reverse_archive(args.archive, data)
        print(
            "Native reverse walks recovered the enrolled and refused faces and the addressed owner records."
        )
