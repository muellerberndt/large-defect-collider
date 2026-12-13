"""Bind every replay to original two-ended readings and observer 0's actual arrivals."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from struct import pack
from zipfile import ZipFile
import numpy as np

from compact import MANIFEST, N, require

WEB = Path(__file__).resolve().parents[2] / "docs/LSS/data/reciprocal_seam_v4"
OLD = "c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac"
WIDTHS = {
    "keys.u64": 8,
    "rows.u8": 48,
    "electric.i8": 8,
    "neighbors.u32": 12,
    "ports.u8": 3,
    "reverse.u8": 3,
    "core-mask.u8": 1,
}


def check(ok, message):
    require(np.all(ok), message)


def digest(path):
    h = sha256()
    with path.open("rb") as f:
        while chunk := f.read(8 << 20):
            h.update(chunk)
    return h.hexdigest()


def authenticated(run):
    check(digest(run / "manifest.json") == MANIFEST, "wrong cut")
    meta = json.loads((run / "manifest.json").read_bytes())
    for name, rec in meta["files"].items():
        path = run.parent / name
        check(
            path.stat().st_size == rec["bytes"] and digest(path) == rec["sha256"], name
        )
    return meta


def gather(run, a):
    # Stream the native records once in row order, retaining only A and its neighbours.
    out = {}
    for name in ["neighbors.u32", *(n for n in WIDTHS if n != "neighbors.u32")]:
        width = WIDTHS[name]
        if name == "neighbors.u32":
            g = np.memmap(run / "material" / name, "<u4", "r", shape=(N, 3))
            ids = np.unique(np.concatenate([a, g[a].ravel()]))
            check(ids[-1] < N, "missing neighbour")
            out[name] = g[ids].view("u1")
            continue
        rows = np.empty((len(ids), width), "u1")
        with (run / "material" / name).open("rb") as f:
            for start in range(0, N, 1 << 20):
                block = np.frombuffer(f.read(width << 20), "u1").reshape(-1, width)
                lo, hi = ids.searchsorted([start, start + len(block)])
                rows[lo:hi] = block[ids[lo:hi] - start]
        out[name] = rows
    return ids, out


def journal_tags(path, offsets):
    # Independent column-at-a-time join. Locate by native key, never by row ordinal.
    order = offsets.argsort()
    targets = offsets[order]
    check(np.all(np.diff(targets) > 0), "duplicate home")
    indices = np.full(len(targets), -1, dtype="i8")
    result = np.full(len(targets), -1, dtype="<i4")
    hits = found = np.empty(0, dtype="i8")
    with ZipFile(path) as z:
        for name in ("offset_delta", "version_delta", "port_and_load"):
            with z.open(name + ".npy") as f:
                check(np.lib.format.read_magic(f) == (1, 0), "npz header")
                shape, _, dtype = np.lib.format.read_array_header_1_0(f)
                check(shape == (284099809,), name)
                base = 0
                for start in range(0, shape[0], 1 << 20):
                    chunk = np.frombuffer(f.read(dtype.itemsize << 20), dtype)
                    if name != "port_and_load":
                        chunk = np.cumsum(chunk, dtype="i8") + base
                        base = int(chunk[-1])
                    if name == "offset_delta":
                        lo, hi = targets.searchsorted([chunk[0], chunk[-1] + 1])
                        pos = chunk.searchsorted(targets[lo:hi])
                        indices[lo:hi] = np.where(
                            chunk[pos] == targets[lo:hi], pos + start, -1
                        )
                    else:
                        lo, hi = hits.searchsorted([start, start + len(chunk)])
                        j = found[lo:hi]
                        col = chunk[hits[lo:hi] - start]
                        if name == "version_delta":
                            result[j] = 16 * col
                        else:
                            result[j] += col
            if name == "offset_delta":
                found = np.flatnonzero(indices >= 0)
                hits = indices[found]
    tags = np.empty_like(result)
    tags[order] = result
    return tags.reshape(-1, 3)


def old_source(previous, ex):
    root = previous / "material"
    keys = np.memmap(root / "keys.u64", "<u8", "r")
    rows = keys.searchsorted(ex["owners"])
    check(keys[rows].tolist() == ex["owners"], "earlier offsets")
    raw = b"".join(
        np.memmap(root / name, "u1", "r").reshape(-1, w)[rows].tobytes()
        for name, w in WIDTHS.items()
    )
    check(sha256(raw).hexdigest() == ex["source_sha256"], "earlier fingerprint")
    return dict(
        run=previous.name,
        manifest_sha256=OLD,
        rows=rows.tolist(),
        source_sha256=ex["source_sha256"],
    )


def verify(run, previous, a, ids, raw):
    check(digest(previous / "manifest.json") == OLD, "reference cut")
    checked = json.loads((WEB / "long_13952.json").read_bytes())
    check(checked["manifest_sha256"] == MANIFEST, "history")
    keys = raw["keys.u64"].view("<u8").ravel()
    r = raw["rows.u8"]
    e = raw["electric.i8"].view("i1")
    g = raw["neighbors.u32"].view("<u4")
    port, back = raw["ports.u8"], raw["reverse.u8"]
    ranks = r[:, 8:14].copy().view("<u2")
    x = ids.searchsorted(a)
    s, t = r[x, 3], r[x, 23]
    check((ids[x] == a) & (s < 3) & (t < 3) & (s != t) & (r[x, 22] == 1), "issuer")
    h, b = ids.searchsorted(g[x, s]), ids.searchsorted(g[x, t])
    homes = np.column_stack((x, h, b))
    check((raw["core-mask.u8"][homes, 0] == 1) & (r[homes, 47] == 1), "coverage")
    check((r[x, 0] + r[h, 0] == 2) & (r[x, 0] != r[h, 0]) & (r[b, 0] == 0), "home")
    check(
        (r[x, 1] == 1)
        & (r[h, 1] == 1)
        & (r[b, 1] == 0)
        & (r[x, 2] == 2)
        & (r[h, 2] == 2),
        "settled",
    )
    check(
        (e[x, 6] + e[h, 6] == -3) & (e[b, 6] == 0) & (keys[x] < keys[h]),
        "settled charges",
    )
    check((ranks[x, s] != ranks[x, t]) & (r[h, 3] == back[x, s]), "priorities")
    for y, i, status in [(h, s, 1), (b, t, 0)]:
        j = back[x, i]
        check((j < 3) & (port[x, i] < 12), "slot or port")
        check((g[y, j] == a) & (back[y, j] == i) & (port[y, j] < 12), "return")
        check(((r[x, 7] >> i) & (r[y, 7] >> j) & 1) == 1, "enrolment")
        check(
            (ranks[x, i] == ranks[y, j]) & (ranks[x, i] > 0) & (ranks[x, i] < 65535),
            "rank",
        )
        before = np.where(
            status == 1, r[x, 0], np.where(ranks[x, s] < ranks[x, t], 1, r[x, 0])
        )
        check(
            (r[x, 4 + i] == 16 * status + before + 4 * r[y, 0])
            & (r[y, 4 + j] == 16 * status + 4 * before + r[y, 0]),
            "loads",
        )
        check(
            (e[x, i] == -e[y, j]) & (e[x, i] == status * (e[x, 6] - e[x, 5])),
            "electric comparison",
        )
    check(
        (e[x, 7] == t)
        & (e[b, 7] == back[x, t])
        & (e[x, 3] == -e[x, 6])
        & (e[b, 3] == e[x, 6])
        & (e[b, 4] == 0)
        & (e[x, 4] == 0),
        "booking",
    )
    # Material terminal probes and sharp idle electric pointers are separate cohorts.
    check(
        (r[b, 37 + back[x, t]] == 16 + 2 * (r[x, 35] & 1) + (r[x, 36] & 1))
        & (r[h, 45] == r[x, 34] // 4)
        & (r[h, 46] == (r[x, 35] >> 1) + 2 * (r[x, 36] >> 1)),
        "terminal copies",
    )
    tag = b"reciprocal-seam-electric\0" + pack("<QQ", 2026120202, 0)
    bit = np.fromiter(
        (
            sha256(tag + pack("<QQ", u, v)).digest()[0] & 1
            for u, v in zip(keys[x], keys[h])
        ),
        dtype="i1",
    )
    check(e[x, 6] == 3 * (bit - 1), "sharp sign")
    panels = []
    for group in json.loads((WEB / "eligible.json").read_bytes())["issuer_index"][
        "groups"
    ]:
        lo = group["byte_offset"] // 4
        k = x[lo : lo + group["count"]]
        for f, key in enumerate(group["panels"]):
            p = checked["panels"][key]
            check(
                (e[k, 6] == p["charge_A"])
                & (e[k, r[k, 3]] == p["write_AH"])
                & ((ranks[k, r[k, 3]] < ranks[k, r[k, 23]]) == p["birth_first"])
                & (p["gate_reference"] == -f),
                "release class",
            )
        panels.extend([group["panels"]] * len(k))
    journal = run / "level202-central-journal.npz"
    check(digest(journal) == checked["journal_sha256"], "journal")
    tags = journal_tags(journal, keys[homes].ravel())
    check(tags.tobytes() == (WEB / "arrivals.bin").read_bytes(), "arrival index")
    check(
        (tags == -1) | ((tags % 4 == r[homes, 0]) & (tags // 16 <= 13952)),
        "arrival loads",
    )
    records = []
    for ex in checked["examples"]:
        hit = np.flatnonzero(keys[x] == ex["owners"][0])
        check(len(hit) == 1, "ambiguous issuer")
        j = int(hit[0])
        ix = homes[j]
        check(
            keys[ix].tolist() == ex["owners"] and ex["panels"] == panels[j],
            "panel identity",
        )
        check([int(e[ix[0], 3]), int(e[ix[2], 3])] == ex["booked"], "signed booking")
        check(
            [16 * n + 4 * slot + load for n, slot, load in ex["arrival"]]
            == tags[j].tolist(),
            "selected arrival",
        )
        for k, (name, slot) in enumerate([("birth", s[j]), ("gate", t[j])]):
            i, y = ix[0], ix[k + 1]
            rev = back[i, slot]
            check(
                ex[name] == [keys[i], slot, port[i, slot], keys[y], rev, port[y, rev]]
                and ranks[i, slot] == ex["priority"][k],
                "selected pair",
            )
        sha = sha256(b"".join(raw[name][ix].tobytes() for name in WIDTHS)).hexdigest()
        rec = dict(owners=ex["owners"], rows=ids[ix].tolist(), source_sha256=sha)
        if ex["group"] == "catalogue":
            rec["reference"] = old_source(previous, ex)
        else:
            check(sha == ex["source_sha256"], "selected fingerprint")
        records.append(rec)
    return dict(
        run=run.name,
        manifest_sha256=MANIFEST,
        seed=2026120202,
        shot=0,
        history_sha256=digest(WEB / "long_13952.json"),
        file_order=list(WIDTHS),
        verified_triples=len(a),
        homes=homes.size,
        received=int((tags >= 0).sum()),
        records=records,
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("run", type=Path)
    ap.add_argument("previous", type=Path)
    ap.add_argument("output", type=Path)
    args = ap.parse_args()
    authenticated(args.run)
    a = np.fromfile(WEB / "eligible.bin", "<u4")
    report = verify(args.run, args.previous, a, *gather(args.run, a))
    args.output.write_text(json.dumps(report, indent=2) + "\n")
