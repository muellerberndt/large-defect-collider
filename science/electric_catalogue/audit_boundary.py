"""Test why each additional station was excluded, independently of the component builder."""

import argparse
from collections import defaultdict
from contextlib import closing
from hashlib import sha256
import json
from pathlib import Path
import sqlite3

import numpy as np
from audit_nested import attach, OUTPUT, RUNS
from profiles import ARCHIVE, source, require


def array(path, name, dtype, width, n, digests, select=None, inspect=None):
    """Read the disk sequentially. Keep only selected rows of the wide records."""
    h = sha256()
    size = n if select is None else len(select)
    result = np.empty((size, width), dtype=dtype)
    with (path / name).open("rb") as stream:
        for i in range(0, n, 2**18):
            j = min(n, i + 2**18)
            data = np.fromfile(stream, dtype, (j - i) * width).reshape(j - i, width)
            h.update(data)
            if inspect:
                inspect(i, j, data)
            if select is None:
                result[i:j] = data
            else:
                a, b = select.searchsorted([i, j])
                result[a:b] = data[select[a:b] - i]
        require(
            not stream.read(1) and h.hexdigest() == digests[name],
            "Bad native input: " + name,
        )
    return result


def components(faces, outside):
    """Each vertex is a strict seam. Common incident faces are the adjacencies."""
    owners = defaultdict(set)
    for edge, sides in faces.items():
        for side in sides:
            owners[side].add(edge)
    todo = set(faces)
    groups = 0
    while todo:
        groups += 1
        queue = [todo.pop()]
        for edge in queue:
            for side in faces[edge]:
                neighbours = todo & owners[side]
                queue.extend(neighbours)
                todo.difference_update(neighbours)
        require(any(e in outside for e in queue), "A complete component was excluded")
    return groups


def audit(archive, run, expected):
    folder, cat = source(archive, run)
    require(
        cat["source_hashes"]["registry_sha256"] == expected["native_manifest_sha256"],
        "Different run",
    )
    directory = archive / run / "material"
    digests = cat["source_hashes"]["files"]
    n = json.loads((directory.parent / "manifest.json").read_bytes())["owners"]
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        attach(db, folder, cat["unmapped"], "main")
        info = list(db.execute("SELECT * FROM unlinked_formed_halves"))
    by_row = {r["row_index"]: r for r in info}
    require(len(by_row) == len(info) == expected["boundary_owners"], "Station coverage")
    ids = np.array(
        sorted(
            {
                r[k]
                for r in info
                for k in ("row_index", "partner_row", "receiver_row")
                if r[k] is not None
            }
        )
    )
    lookup = {v: i for i, v in enumerate(ids)}

    def read(name, dtype, width, subset=False, inspect=None):
        return array(
            directory, name, dtype, width, n, digests, ids if subset else None, inspect
        )

    core = read("core-mask.u8", "u1", 1).ravel()
    peers = read("neighbors.u32", "<u4", 3)
    reverse = read("reverse.u8", "u1", 3)
    keys = read("keys.u64", "<u8", 1, True).ravel()
    flux = read("electric.i8", "i1", 8, True)
    strict = np.full(n, 255, dtype=np.uint8)

    def guards(i, j, rows):
        # Every strict guard in the core must correspond to exactly one formed owner.
        registered = rows[:, 2] == 2
        count = sum((rows[:, k] >> 4 == 1).astype(np.uint8) for k in (4, 5, 6))
        require(
            np.all((core[i:j] == 0) | (count == registered)), "Guard and stock disagree"
        )
        ix = np.flatnonzero(registered & (core[i:j] == 1))
        ports = rows[ix, 3]
        require(
            np.all(ports < 3) and np.all(rows[ix, 4 + ports] >> 4 == 1),
            "Wrong partner slot",
        )
        strict[i + ix] = ports

    stock = read("rows.u8", "u1", 48, True, guards)
    require(
        np.count_nonzero(strict < 3) == 2 * expected["seams"] + len(info),
        "Strict owner count",
    )
    edges = {tuple(sorted((x, r["partner_row"]))) for x, r in by_row.items()}
    for x, r in by_row.items():
        y = r["partner_row"]
        i, j = lookup[x], lookup[y]
        s = int(strict[x])
        require(
            s < 3
            and peers[x, s] == y
            and r["partner_in_core"] == core[y]
            and bool(core[y]) == (y in by_row)
            and (not core[y] or by_row[y]["partner_row"] == x),
            "Partner disagrees",
        )
        require(
            keys[i] == r["station_offset"]
            and keys[j] == r["partner_offset"]
            and r["station_role"] == ("source" if x < y else "partner")
            and r["terminal_status"] == stock[i, 22],
            "Wrong owner",
        )
        t = int(reverse[x, s])
        rank = int(stock[i, 8 + 2 * s]) + 256 * int(stock[i, 9 + 2 * s])
        require(
            rank
            == r["formation_rank"]
            == int(stock[j, 8 + 2 * t]) + 256 * int(stock[j, 9 + 2 * t])
            and r["primary_flux_thirds"] == flux[i, s] == -int(flux[j, t])
            and r["initial_charge_thirds"] == flux[i, 5]
            and r["settled_charge_thirds"] == flux[i, 6]
            and int(flux[i, 6]) - int(flux[i, 5]) == flux[i, s],
            "Boundary reading",
        )
        delivery = ("outside_complete_footprint", None, None, None, None)
        if x < y and stock[i, 22] == 1:
            slot = int(stock[i, 23])
            z = int(peers[x, slot])
            k = lookup[z]
            u = int(reverse[x, slot])
            disposition = (
                "original_partner"
                if y == z
                else "third_in_core"
                if core[z]
                else "receiver_in_halo"
            )
            delivery = (disposition, keys[k], z, u, stock[k, 37 + u])
        require(
            delivery
            == tuple(
                r[k]
                for k in (
                    "disposition",
                    "receiver_offset",
                    "receiver_row",
                    "receiver_slot",
                    "incoming_byte",
                )
            ),
            "Boundary booking",
        )

    def walk(x, y):
        # Invert the face walk and use the whole cycle of directed slots as its key.
        (s,) = np.flatnonzero(peers[x] == y)
        start = x, int(s)
        visited = set()
        inside = True
        for _ in range(6):
            visited.add((x, s))
            inside &= bool(core[x])
            t = (int(s) - 1) % 3
            z = int(peers[x, t])
            if z == 2**32 - 1:
                return ("open", start), False
            s = int(reverse[x, t])
            require(
                z < n and s < 3 and peers[z, s] == x and reverse[z, s] == t,
                "Broken reverse walk",
            )
            if strict[x] == t or strict[z] == s:
                require(
                    tuple(sorted((x, z))) in edges,
                    "Excluded seam meets a catalogued one",
                )
            x = z
            if (x, s) == start:
                require(len(visited) in (5, 6), "Short cycle")
                return frozenset(visited), inside
        raise ValueError("Unclosed cycle")

    sides, outside = {}, set()
    for a, b in edges:
        left, left_inside = walk(a, b)
        right, right_inside = walk(b, a)
        sides[a, b] = left, right
        if not (left_inside and right_inside):
            outside.add((a, b))
    total = components(sides, outside)
    require(
        total == expected["truncated_components"], "Wrong number of boundary components"
    )
    print(
        run,
        len(info),
        "owners,",
        len(edges),
        "seams,",
        len(edges) - len(outside),
        "interior seams joined to a boundary,",
        total,
        "truncated components",
        flush=True,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--archive", type=Path, default=ARCHIVE)
    p.add_argument("--run", choices=RUNS)
    args = p.parse_args()
    receipts = json.loads(OUTPUT.read_text())["cuts"]
    for label in [args.run] if args.run else RUNS:
        audit(args.archive, label, receipts[label])
