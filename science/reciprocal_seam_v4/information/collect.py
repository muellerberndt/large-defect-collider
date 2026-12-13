"""Count the paired v4 records of the Level 202 cut in the tables of the v3 catalogue.

Usage: python collect.py SOURCE [OUTPUT]

SOURCE is the mounted level202-r13952 directory of campaign 20261213-v4-r13952-01.
The script checks the manifest and the SHA-256 of every array it reads, then counts
each internal pair once, every booked exchange once at its issuer and every arrival
in observer 0's journal once. The tables have the layout of the v3 collector
(observer_census/information/collect.py in RER), so one catalogue reader serves both laws.
"""

import hashlib
import json
import sys
from pathlib import Path
from zipfile import ZipFile
from contextlib import ExitStack

import numpy as np

MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
RUN = "level202-r13952"
CAMPAIGN = "20261213-v4-r13952-01"
RELEASE = "20261203-electric-seams-v1"
N = 296040529
NA = -128
CHUNK = 1 << 20
# Columns kept from each 48-byte row: home load, settled load, formed flag,
# the three slot codes, the issuer flag and the core certification.
ROW = (0, 1, 2, 4, 5, 6, 22, 47)
HOME, SETTLED, FORMED, CODE, ISSUER, CERT = 0, 1, 2, 3, 6, 7
ROUTES = ["formed_to_partner", "formed_to_third", "held_to_held", "held_to_nonsingle"]


def require(ok, what):
    if not ok:
        raise ValueError(what)


def add(tab, *keys):
    flat = np.ravel_multi_index(keys, tab.shape)
    tab += np.bincount(flat, minlength=tab.size).reshape(tab.shape)


def stream(path, spec, width, keep=None):
    """Hash the whole file once and hand each block of rows to keep."""
    h = hashlib.sha256()
    done = 0
    with path.open("rb") as f:
        while raw := f.read(width * CHUNK):
            h.update(raw)
            if keep:
                keep(raw, done)
            done += len(raw) // width
    require(done == N and spec["bytes"] == N * width, path.name + " size")
    require(h.hexdigest() == spec["sha256"], path.name + " digest")
    print(path.name, "verified", flush=True)


def load(source):
    data = (source / "manifest.json").read_bytes()
    require(hashlib.sha256(data).hexdigest() == MANIFEST, "manifest")
    m = json.loads(data)
    require(m["run"] == RUN and m["job"] == CAMPAIGN and m["release"] == RELEASE, "campaign")
    require(m["owners"] == N, "owners")
    files = m["files"]
    spec = lambda name: files[RUN + "/material/" + name]  # noqa: E731
    material = source / "material"
    R = np.empty((N, len(ROW)), "u1")
    E = np.empty((N, 8), "i1")
    core = np.empty(N, "u1")
    keys = np.empty(N, "<u4")

    def rows(raw, at):
        r = np.frombuffer(raw, "u1").reshape(-1, 48)
        R[at : at + len(r)] = r[:, ROW]

    def electric(raw, at):
        e = np.frombuffer(raw, "i1").reshape(-1, 8)
        E[at : at + len(e)] = e

    def mask(raw, at):
        c = np.frombuffer(raw, "u1")
        core[at : at + len(c)] = c

    def offsets(raw, at):
        k = np.frombuffer(raw, "<u8")
        require(int(k.max()) < 2**32, "offset width")
        keys[at : at + len(k)] = k

    stream(material / "rows.u8", spec("rows.u8"), 48, rows)
    stream(material / "electric.i8", spec("electric.i8"), 8, electric)
    stream(material / "core-mask.u8", spec("core-mask.u8"), 1, mask)
    stream(material / "keys.u64", spec("keys.u64"), 8, offsets)
    stream(material / "neighbors.u32", spec("neighbors.u32"), 12)
    stream(material / "reverse.u8", spec("reverse.u8"), 3)
    require(np.all(keys[1:] > keys[:-1]), "offset order")
    peer = np.memmap(material / "neighbors.u32", mode="r", dtype="<u4", shape=(N, 3))
    back = np.memmap(material / "reverse.u8", mode="r", dtype="u1", shape=(N, 3))
    journal = source / "level202-central-journal.npz"
    jspec = files[RUN + "/level202-central-journal.npz"]
    h = hashlib.sha256(journal.read_bytes()).hexdigest()
    require(h == jspec["sha256"], "journal digest")
    return m, R, E, core, keys, peer, back, journal, h


def packed_blocks(path, size):
    """Native offsets, arrival versions and slot-and-load symbols of observer 0's journal."""
    layout = (("offset_delta", "<u8"), ("version_delta", "<i4"), ("port_and_load", "u1"))
    with ZipFile(path) as archive, ExitStack() as stack:
        streams = []
        for name, dtype in layout:
            handle = stack.enter_context(archive.open(name + ".npy"))
            version = np.lib.format.read_magic(handle)
            read = (np.lib.format.read_array_header_1_0 if version == (1, 0)
                    else np.lib.format.read_array_header_2_0)
            shape, order, actual = read(handle)
            require(shape == (size,) and not order and actual == np.dtype(dtype), name)
            streams.append((handle, actual))
        key = ver = 0
        for start in range(0, size, CHUNK):
            n = min(size - start, CHUNK)
            cols = [np.frombuffer(fp.read(n * t.itemsize), dtype=t) for fp, t in streams]
            require(all(len(c) == n for c in cols), "journal length")
            o, v, s = cols
            k = np.cumsum(o, dtype="<u8") + np.uint64(key)
            w = np.cumsum(v, dtype=np.int64) + ver
            require(np.all(k[1:] > k[:-1]) and (not start or k[0] > key), "journal order")
            key, ver = int(k[-1]), int(w[-1])
            yield k, w, s
        require(not any(fp.read(1) for fp, _ in streams), "journal tail")


def count(m, R, E, core, keys, peer, back, journal, journal_sha):
    z = lambda *shape: np.zeros(shape, dtype=np.int64)  # noqa: E731
    load = z(3, 3)
    initial = z(3, 9)
    settled = z(3, 9)
    primary = z(3, 3, 3, 3)
    booked = z(9, 9, 9)
    route = z(len(ROUTES), 9)
    pair = z(9, 9, 9)
    abstentions = boundary = edges_checked = 0
    for start in range(0, N, CHUNK):
        stop = min(N, start + CHUNK)
        sl = slice(start, stop)
        ids = np.arange(start, stop, dtype=np.int64)
        scope = core[sl] == 1
        require(np.all(R[sl, CERT][scope] == 1), "core certification")
        add(load, R[sl, HOME][scope], R[sl, SETTLED][scope])
        add(initial, R[sl, HOME][scope], E[sl, 5][scope] + 4)
        add(settled, R[sl, SETTLED][scope], E[sl, 6][scope] + 4)
        pk = np.asarray(peer[sl], dtype=np.int64)
        bk = np.asarray(back[sl], dtype=np.int64)
        for s in range(3):
            ix = ids[scope]
            near = pk[scope, s]
            t_all = bk[scope, s]
            require(np.all(near < N) and np.all(t_all < 3), "open edge")
            internal = core[near] == 1
            boundary += int((~internal).sum())
            chosen = internal & (ix < near)
            a, b, t = ix[chosen], near[chosen], t_all[chosen]
            if start % (64 * CHUNK) == 0:
                # Reciprocal edges, read from the stored wiring on a bounded sample.
                u, v, w = a[:65536], b[:65536], t[:65536]
                require(np.all((peer[v, w] == u) & (back[v, w] == s)), "edge mismatch")
                edges_checked += len(u)
            code = R[a, CODE + s]
            rev = R[b, CODE + t]
            x, y, h = code & 3, (code >> 2) & 3, code >> 4
            require(np.all(((rev & 3) == y) & (((rev >> 2) & 3) == x) & (rev >> 4 == h)),
                    "pair records")
            f, g = E[a, s], E[b, t]
            yes = h != 3
            abstentions += int((~yes).sum())
            require(np.array_equal(f == NA, ~yes) and np.array_equal(g == NA, ~yes),
                    "missing readings")
            require(np.all(f[yes] == -g[yes]) and np.all(f[yes] % 3 == 0), "reciprocity")
            require(np.all(h[yes] == ((x[yes] ^ y[yes]) == 2))
                    and np.all((f[yes] == 0) | (h[yes] == 1)), "guard")
            add(primary, x[yes], y[yes], f[yes] // 3 + 1, g[yes] // 3 + 1)
        # Each booked exchange is counted once at its issuer.
        issuing = scope & (R[sl, ISSUER] == 1)
        a = ids[issuing]
        s = E[a, 7].astype(np.int64)
        require(np.all((s >= 0) & (s < 3)), "booking slot")
        local = a - start
        b = pk[local, s]
        t = bk[local, s]
        inside = core[b] == 1
        a, b, s, t = a[inside], b[inside], s[inside], t[inside]
        require(np.all((E[b, 7] == t) & (E[a, 3] == -E[b, 3]) & (E[a, 4] == -E[b, 4])),
                "booked pair")
        primary_a = E[a, s].astype(np.int64)
        require(np.all(primary_a != NA), "booking without primary")
        transfer = E[a, 3].astype(np.int64) - primary_a
        returned = E[a, 4].astype(np.int64) - primary_a
        qa, qb = E[a, 6].astype(np.int64), E[b, 6].astype(np.int64)
        require(np.all((transfer == qb - qa) & (returned == 0)), "booking contrast")
        add(booked, transfer + 4, E[a, 3].astype(np.int64) + 4, returned + 4)
        status = R[a, CODE + s] >> 4
        formed = R[a, FORMED] == 2
        kind = np.where(formed, np.where(status == 1, 0, 1), np.where(R[b, SETTLED] == 1, 2, 3))
        add(route, kind, transfer + 4)
        add(pair, qa + 4, qb + 4, transfer + 4)
        print(f"{stop:,} of {N:,} rows", end="\r", flush=True)
    print()
    inlet = z(4, 3)
    arrived = 0
    for offsets, versions, symbol in packed_blocks(journal, m["origin_count"]):
        require(int(offsets[-1]) < 2**32, "journal offset width")
        rows = keys.searchsorted(offsets.astype("<u4"))
        require(np.all(rows < N), "journal origin outside cut")
        require(np.all((keys[rows] == offsets) & (core[rows] == 1)
                       & (R[rows, HOME] == symbol % 4)), "arrival")
        require(np.all((versions >= 0) & (versions <= m["last_exact_version"])
                       & ((versions == 0) == (symbol // 4 == 3))), "version")
        add(inlet, symbol // 4, symbol % 4)
        arrived += len(rows)
    require(arrived == m["origin_count"], "origins")
    return dict(
        schema="ldc.v4.information-counts.v1",
        run=RUN,
        campaign=CAMPAIGN,
        release=RELEASE,
        manifest_sha256=MANIFEST,
        journal_sha256=journal_sha,
        shot=0,
        charge_offset=4,
        routes=ROUTES,
        load_to_settled=load.tolist(),
        initial_load_charge=initial.tolist(),
        settled_load_charge=settled.tolist(),
        enrolled_load_pair_outward_peer=primary.tolist(),
        booked_transfer_outward_return_delta=booked.tolist(),
        route_transfer=route.tolist(),
        issuer_receiver_transfer=pair.tolist(),
        abstentions=abstentions,
        boundary_slots=boundary,
        reciprocal_edges_checked=edges_checked,
        inlet_load=inlet.tolist(),
        last_exact_version=m["last_exact_version"],
        origin_count=m["origin_count"],
        reporting=int(m["reporting_owners"]),
    )


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    source = Path(sys.argv[1])
    output = Path(sys.argv[2]) if len(sys.argv) == 3 else Path(__file__).with_name("counts.json")
    result = count(*load(source))
    output.write_text(json.dumps(result, separators=(",", ":")) + "\n")
    print("Wrote", output)
