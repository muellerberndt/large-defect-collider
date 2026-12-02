"""Reconstruct each catalogued excitation history from the shipped finite observer records."""
import argparse
from collections import Counter, defaultdict
from contextlib import contextmanager
import gzip
from hashlib import sha256
import json
from math import log2
from pathlib import Path
import sqlite3
import struct

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = ROOT / "docs/LSS/data"
OUTPUT = "archive-campaign.json"
AXES = ("X", "Y", "Z")


def require(condition, message):
    if not np.all(condition):
        raise ValueError(message)


def histogram(values):
    keys, counts = np.unique(values, return_counts=True)
    return {int(k): int(v) for k, v in zip(keys, counts)}


def ent_bits(counts):
    total = sum(counts)
    if not total:
        return None
    return -sum(n / total * log2(n / total) for n in counts if n)


def orientation_entropy(positive, total):
    return (ent_bits((positive, total - positive)) or 0.0) * np.log(2)


def file_hash(raw):
    return sha256(raw).hexdigest()


class Release:
    """Digest both compressed transport and the expanded scientific payload."""

    def __init__(self, root):
        self.root = root
        self.files = {}

    def read(self, name):
        raw = (self.root / name).read_bytes()
        digest = file_hash(raw)
        if name in self.files:
            require(self.files[name] == digest, "Asset changed during verification")
        self.files[name] = digest
        return raw

    def manifest(self, name):
        return json.loads(self.read(name))

    def tile(self, prefix, board, spec):
        name = f"{prefix}/{board}/{spec[0]}"
        compressed = self.read(name)
        require(self.files[name] == spec[3], f"Invalid compressed checksum on {name}")
        expanded = gzip.decompress(compressed)
        require(file_hash(expanded) == spec[4], f"Invalid expanded checksum on {name}")
        return expanded

    @contextmanager
    def database(self, spec):
        name = "catalogue/" + spec["file"]
        expanded = gzip.decompress(self.read(name))
        require(len(expanded) == spec["expanded"] and file_hash(expanded) == spec["sha256"],
                "Catalogue database differs from the registered shard")
        db = sqlite3.connect(":memory:")
        try:
            db.deserialize(expanded)
            yield db
        finally:
            db.close()


def positions(depth, offsets):
    """Exact native offset → centroid in the release's ancestor triangle."""
    address = np.asarray(offsets, dtype=np.int64).copy()
    a = np.ones_like(address)
    b, c = a.copy(), a.copy()
    for _ in range(depth):
        digit = address % 4
        corner = 2*a+b+c
        a, b, c = (np.choose(digit, [corner, c, b, a+c]),
                   np.choose(digit, [b, corner, c, a+b]),
                   np.choose(digit, [c, b, corner, b+c]))
        address //= 4
    return a, b


def offsets_at(depth, x, y):
    """Inverse for confirmed neighboring centroids used in encounter reconciliation."""
    a, b = x.copy(), y.copy()
    total = 3 * 2**depth
    c = total - a - b
    key = np.zeros_like(a)
    for _ in range(depth):
        total //= 2
        digit = np.select((a > total, b > total, c > total), (0, 1, 2), 3)
        key = key * 4 + digit
        a, b, c = (np.choose(digit, [a-total, b-total, c-total, total-c]),
                   np.choose(digit, [b, c, a, total-a]),
                   np.choose(digit, [c, a, b, total-b]))
    require((a == 1) & (b == 1) & (c == 1), "Invalid inverse native chart coordinate")
    return key


class Wiring:
    def __init__(self, release, board, meta):
        self.width, self.side = meta["tile_width"], meta["cells_per_side"]
        cells = 2 * self.side**2
        b = meta["boards"][board]
        self.depth = b["depth"]
        tiles = list(b["tiles"].items())
        coords = [tuple(map(int, key.split(","))) for key, _ in tiles]
        self.tile_coordinates = [(0,0), *coords]
        self.left, self.bottom = np.min(coords, axis=0)
        right, top = np.max(coords, axis=0)
        self.grid = np.zeros((right-self.left+1, top-self.bottom+1), np.int32)
        self.rows = np.zeros((len(tiles)+1, cells, 9), np.uint8)
        for i, ((key, spec), (tx, ty)) in enumerate(zip(tiles, coords), start=1):
            data = release.tile("native-wiring", board, spec)
            rows = np.frombuffer(data, dtype=np.uint8).reshape(9, cells).T
            require((rows[:, 0] >= 128).sum() == spec[1], f"Coverage disagrees at tile {key}")
            self.grid[tx-self.left, ty-self.bottom] = i
            self.rows[i] = rows
        require(sum(spec[1] for _, spec in tiles) == b["summary"]["archived_stations"],
                "Tile station total differs")

    def packed(self, x, y):
        tx, ty = x // self.width - self.left, y // self.width - self.bottom
        inside = (tx >= 0) & (tx < self.grid.shape[0]) & (ty >= 0) & (ty < self.grid.shape[1])
        tile = self.grid[tx.clip(0, self.grid.shape[0]-1), ty.clip(0, self.grid.shape[1]-1)]
        cell = 2 * (self.side * ((y % self.width) // 3) + ((x % self.width) // 3)) + (x % 3 == 2)
        return np.where(inside, tile, 0) * self.rows.shape[1] + cell

    def at(self, x, y):
        return self.rows.reshape(-1, 9)[self.packed(x, y)]

    def read_station(self, offsets):
        x, y = positions(self.depth, offsets)
        local = self.at(x, y)
        require(local[:, 0] >= 128, "A catalogued station is absent from the native wiring")
        slots = np.arange(3)
        directions = (local[:, 2, None] >> (2*slots)) & 3
        orientation = np.where(x % 3 == 1, 1, -1)[:, None]
        nx = x[:, None] + orientation * np.where(directions == 1, -2, 1)
        ny = y[:, None] + orientation * np.where(directions == 2, -2, 1)
        adjacent = self.at(nx, ny)
        back_directions = (adjacent[:, :, 2, None] >> (2*slots)) & 3
        agrees = back_directions == directions[:, :, None]
        covered = (directions != 3) & (adjacent[:, :, 0] >= 128)
        require(~covered | (agrees.sum(axis=2) == 1), "Gateway has no unique reciprocal slot")
        back = np.argmax(agrees, axis=2)
        rank, receipt = local[:, 3:6], local[:, 6:9]
        reverse_rank = np.take_along_axis(adjacent[:, :, 3:6], back[:, :, None], 2)[:, :, 0]
        reverse_byte = np.take_along_axis(adjacent[:, :, 6:9], back[:, :, None], 2)[:, :, 0]
        recorded = (rank > 0) & (rank < 255) & (receipt < 255)
        expected = (receipt & 0xf0) | ((receipt & 3) << 2) | ((receipt >> 2) & 3)
        require(~(recorded & covered) | ((reverse_rank == rank) & (reverse_byte == expected)),
                "Native participants disagree on a primary comparison")
        return dict(x=x, y=y, nx=nx, ny=ny, local=local, adjacent=adjacent, back=back,
                    rank=rank, receipt=receipt, reverse_byte=reverse_byte, covered=covered, recorded=recorded)


TRACE_NAMES = ("source_offset", "partner_offset", "seam_sign", "formation_rank", "bond_work_half_gaps",
               "first_later_quiet_contacts", "second_later_quiet_contacts", "disposition", "receiver_offset",
               "incoming_byte", "active_axis", "corrected_active", "source_star_sum", "receiver_star_sum",
               "outbound_clock_steps", "roundtrip_clock_steps", "raw_active", "partner_axis", "corrected_partner",
               "raw_partner", "source_in_core", "partner_in_core")
TRACE_DTYPE = [("record_id", "<i8"), ("class_id", "<i8")] + [(k, "<i8") for k in TRACE_NAMES]


def read_traces(release, board, meta):
    indexes = [meta["seam_fields"].index(name) for name in TRACE_NAMES]
    parts = []
    for spec in meta["boards"][board]["tiles"].values():
        rows = json.loads(release.tile("screen-replay", board, spec))
        require(len(rows) == spec[1], "Spatial record count differs")
        values = []
        for record, cls, x, y, role, seams in rows:
            require(len(seams) > 0 and (cls != 0 or len(seams) == 1), "Unexpected station/footprint shape")
            for s in seams:
                # A missing face sum can be a valid signed value (-1). Keep its validity separately
                # when comparing these two fields against the SQLite catalogue below.
                values.append((record, cls, *(s[i] if s[i] is not None else -999 for i in indexes)))
        parts.append(np.array(values, dtype=TRACE_DTYPE))
    combined = np.concatenate(parts)
    complete = np.sort(combined[combined["class_id"] != 0], order="source_offset")
    supplemental = np.sort(combined[combined["class_id"] == 0], order="record_id")
    require(len(np.unique(complete["source_offset"])) == len(complete), "One source appears in two complete seams")
    require(len(np.unique(supplemental["record_id"])) == len(supplemental), "Duplicate supplemental station rows")
    return complete, supplemental


def sparse_counts(counter):
    return [{"values": list(key) if isinstance(key, tuple) else [key], "count": value}
            for key, value in sorted(counter.items())]


def bool_stats(counter):
    counts = [counter.get(0, 0), counter.get(1, 0)]
    return {"lower": counts[0], "upper": counts[1], "outcome_entropy_bits": ent_bits(counts)}


def select_records(arr, field, keys):
    indexes = np.searchsorted(arr[field], keys)
    require(np.all(indexes < len(arr)) and np.all(arr[field][indexes] == keys), "Spatial and database keys disagree")
    return arr[indexes]


def check_sql(release, board, meta, replay_meta, complete, supplemental):
    """Footprint, signed-face, disposition, transport and observer-receipt closure for every shard."""
    signed = [replay_meta["dispositions"].index(s) for s in ("original_partner", "third_in_core")]
    labels = replay_meta["dispositions"]
    n_foot = n_seams = n_faces = deliveries = missing_z = 0
    min_endpoint, max_endpoint, largest_shape = 9, -9, None
    max_entropy_error = 0.
    meter = Counter()
    shapes = Counter()
    z = Counter()
    max_edges = -1
    sql = """
      SELECT s.first_offset,s.second_offset,s.component_id,s.formation_rank,s.seam_sign,s.bond_work_half_gaps,
             s.first_later_quiet_contacts,s.second_later_quiet_contacts,d.disposition,d.receiver_offset,
             d.incoming_byte,t.active_axis,t.corrected_active,t.raw_active,t.partner_axis,t.corrected_partner,
             t.raw_partner,c.source_star_sum,c.receiver_star_sum,d.partner_offset,d.receiver_slot,t.receiver_slot,
             t.source_route_slot,t.source_seam_slot,s.first_slot,s.second_slot
        FROM seams s JOIN seam_dispositions d USING (board, component_id)
        LEFT JOIN deliveries t ON t.board=s.board AND t.component_id=s.component_id AND t.source_offset=s.first_offset
        LEFT JOIN transport c ON c.board=t.board AND c.component_id=t.component_id AND c.receiver_offset=t.receiver_offset
       WHERE s.board=? AND d.source_offset=s.first_offset ORDER BY s.first_offset"""
    for spec in (spec for spec in meta["parts"] if spec["board"] == board):
        with release.database(spec) as db:
            sql_seams = db.execute(sql, (board,)).fetchall()
            trace = select_records(complete, "source_offset", [r[0] for r in sql_seams])
            for col, field in enumerate(("source_offset","partner_offset","record_id","formation_rank","seam_sign",
                                         "bond_work_half_gaps","first_later_quiet_contacts","second_later_quiet_contacts")):
                require(trace[field] == [r[col] for r in sql_seams], "Source or meter differs in spatial data: "+field)
            require(trace["disposition"] == [labels.index(r[8]) for r in sql_seams], "Terminal disposition differs")
            for col, field in ((9, "receiver_offset"), (10, "incoming_byte")):
                require(trace[field] == [r[col] if r[col] is not None else -999 for r in sql_seams],
                        "Booked receiver/copy differs")
            third = trace["disposition"] == signed[1]
            require((trace["partner_offset"] == [r[19] for r in sql_seams]), "Terminal held partner differs")
            require(third == [r[11] is not None for r in sql_seams], "Missing or additional third-party reading")
            for col, field in ((11, "active_axis"), (12, "corrected_active"), (13, "raw_active"),
                               (14, "partner_axis"), (15, "corrected_partner"), (16,"raw_partner"),
                               (17,"source_star_sum"), (18,"receiver_star_sum")):
                values = [AXES.index(r[col]) if field.endswith("_axis") else r[col] if r[col] is not None else -999
                          for r in sql_seams if r[11] is not None]
                require(trace[field][third] == values, "Terminal/contour comparison differs: "+field)
            require(all(r[20] == r[21] and r[22] != r[23] and r[23] == r[24] for r in sql_seams if r[11] is not None),
                    "Booked source, partner or receiver gateway disagreement")
            deliveries += int(third.sum())
            n_seams += len(trace)
            # Rebuild every signed face from its incident strict seams.
            faces = Counter()
            for comp, left, right, sign in db.execute("SELECT component_id,left_face_id,right_face_id,seam_sign FROM seams"):
                faces[comp, left] += sign
                faces[comp, right] -= sign
            native_faces = {(c, f): k for c, f, k in db.execute("SELECT component_id,face_id,curl FROM faces")}
            require(dict(faces) == native_faces, "Face curl reconstruction differs")
            n_faces += len(native_faces)
            occupied, first = np.unique(trace["record_id"], return_inverse=True)
            per_edges = np.bincount(first)
            per_work = np.bincount(first, weights=trace["bond_work_half_gaps"])
            per_positive = np.bincount(first, weights=trace["seam_sign"] == 1)
            lower = np.bincount(first, weights=third & (trace["active_axis"] == AXES.index("Z")) & (trace["corrected_active"] == 0))
            upper = np.bincount(first, weights=third & (trace["active_axis"] == AXES.index("Z")) & (trace["corrected_active"] == 1))
            q = """SELECT component_id,shape,edges,faces,curl_sum,site_work_gaps,bond_work_half_gaps,positive_marked_seams,
                   endpoint_load_entropy_change_nats,ordered_seam_load_entropy_change_nats,lower_z,upper_z
                   FROM footprints ORDER BY component_id"""
            fps = db.execute(q).fetchall()
            require(len(fps) == spec["count"] and len(fps) == len(occupied), "Footprint shard incomplete")
            for i, (comp, shape, edges, face_count, curl, site_work, bond_work, positive, ep_s, ordered_s, low, up) in enumerate(fps):
                require(comp == occupied[i] and edges == per_edges[i] == site_work and bond_work == per_work[i]
                        and positive == per_positive[i] and curl == 0 and lower[i] == low and upper[i] == up,
                        "Footprint ledger fails to reproduce from individual formations")
                max_entropy_error = max(max_entropy_error, abs(ordered_s + orientation_entropy(positive, edges)))
                min_endpoint, max_endpoint = min(min_endpoint, ep_s), max(max_endpoint, ep_s)
                shapes[shape] += 1
                meter["site_work_gaps"] += site_work
                meter["bond_work_half_gaps"] += bond_work
                if low+up == 0:
                    missing_z += 1
                z[0] += low
                z[1] += up
                if edges > max_edges:
                    max_edges = edges
                    largest_shape = {"component":comp, "edges":edges, "faces":face_count,
                                     "bond_work_half_gaps":bond_work, "ordered_load_entropy_nats":ordered_s}
            n_foot += len(fps)
    ref = replay_meta["boards"][board]
    require(n_foot == ref["footprints"] and n_seams == len(complete) == ref["formation_seams"], "Incomplete census")
    require(max_entropy_error < 1e-10 and abs(min_endpoint+np.log(2)) < 1e-10
            and abs(max_endpoint+np.log(2)) < 1e-10, "Entropy reading not accounted for")
    with release.database(meta["unmapped"]) as db:
        rows = db.execute("""SELECT station_offset,partner_offset,station_role,disposition,receiver_offset,incoming_byte
                             FROM unlinked_formed_halves WHERE board=? ORDER BY station_offset""", (board,)).fetchall()
        require(len(rows)==len(supplemental)==ref["supplemental_stations"], "Incomplete stations omitted")
        source_rows = {r[0]: r for r in rows if r[2] == "lower_source"}
        for row, trace in zip(rows, supplemental):
            owner, mate, role, disposition, recv, incoming = row
            side = "source_offset" if role == "lower_source" else "partner_offset"
            other = "partner_offset" if role == "lower_source" else "source_offset"
            require(owner == trace["record_id"] == trace[side] and mate == trace[other], "Supplemental station key mismatch")
            if role == "held_partner":
                require(disposition == "passive_partner" and recv is None and incoming is None, "Invalid passive station")
                # Spatial replay attaches an available originating booking to both views of one pair.
                # The SQL station row describes only this held station's role.
                if mate in source_rows:
                    disposition, recv, incoming = source_rows[mate][3:]
            require(disposition == labels[trace["disposition"]]
                    and trace["receiver_offset"] == (recv if recv is not None else -999)
                    and trace["incoming_byte"] == (incoming if incoming is not None else -999), "Supplemental source booking mismatch")
    return {"footprints": n_foot, "seams": n_seams, "faces_reconstructed": n_faces,
            "additional_reporting_stations": len(supplemental), "third_receipts": deliveries, "shapes": dict(shapes),
            "missing_z_footprints": missing_z, "third_observer_z": bool_stats(z), "work": dict(meter),
            "endpoint_entropy_change_nats": [min_endpoint, max_endpoint],
            "maximum_ordered_entropy_residual_nats": max_entropy_error, "largest_footprint": largest_shape}


def reference(row, supplemental=False):
    result = {"source": int(row["source_offset"]), "partner": int(row["partner_offset"]),
              "formation_rank": int(row["formation_rank"])}
    result["station" if supplemental else "component"] = int(row["record_id"])
    if row["receiver_offset"] >= 0:
        result["receiver"] = int(row["receiver_offset"])
    return result


class Monitor:
    def __init__(self, wire, board, replay_meta):
        self.wire, self.board = wire, board
        self.labels = replay_meta["dispositions"]
        self.hist = defaultdict(Counter)
        self.digest = sha256(b"native primary endpoint receipts v1; records ordered by complete source then endpoint side by batch, then supplemental station")
        self.encounter_endpoints = {}
        self.matches = {}
        self.multi_matches = Counter()
        self.twins = {}
        self.examples = {}
        self.ranks = Counter()
        self.routes = defaultdict(Counter)
        self.rankwork = Counter()
        self.terminal_counts = Counter()
        self.extreme = 0

    def endpoint(self, trace, side, complete):
        owner_column, peer_column = (("source_offset", "partner_offset") if side == 0 else
                                     ("partner_offset", "source_offset"))
        owner, partner = trace[owner_column], trace[peer_column]
        birth_rank, sign = trace["formation_rank"], trace["seam_sign"] * (1 if side == 0 else -1)
        native = self.wire.read_station(owner)
        mate_x, mate_y = positions(self.wire.depth, partner)
        same = (native["nx"] == mate_x[:, None]) & (native["ny"] == mate_y[:, None]) & native["covered"]
        require(same.sum(axis=1) == 1, "Forming partner lacks its covered gateway")
        birth_slot = same.argmax(axis=1)
        idx = np.arange(len(trace))
        own = native["local"]
        peer = native["adjacent"]
        rank, receipt = native["rank"], native["receipt"]
        birth_word = (16 | ((1 - sign) << 2) | (1 + sign))
        require((rank[idx, birth_slot] == birth_rank) & (receipt[idx, birth_slot] == birth_word)
                & (own[:, 1] >> 2 == 1) & (own[:, 0] & 64 != 0), "Birth or settled owner differs")
        later = native["recorded"] & (rank > birth_rank[:, None])
        require(~later | (native["covered"] & (receipt >> 4 == 0) & ((receipt & 3) == 1)),
                "A later service did not preserve the single stock or lacks a reciprocal reading")
        counts = later.sum(axis=1)
        expected = trace["first_later_quiet_contacts" if side == 0 else "second_later_quiet_contacts"]
        require((expected < 0) | (counts == expected), "Subsequent contact count differs from independent census")
        prefix = "complete" if complete else "additional"
        self.hist[prefix+"_endpoint_contact_counts"].update(histogram(counts))
        known = same | later
        i, slot = np.nonzero(known)
        peer_offsets = offsets_at(self.wire.depth, native["nx"][i, slot], native["ny"][i, slot])
        keys = trace["record_id"][i] if complete else -np.ones(len(i), dtype=np.int64)
        native_events = np.column_stack((keys, owner[i], partner[i], peer_offsets, slot, native["back"][i,slot],
                                         rank[i,slot], receipt[i,slot], native["reverse_byte"][i,slot]))
        self.digest.update(native_events.astype("<i8", copy=False).tobytes())
        self.hist[prefix+"_quiet_peer_load"].update(histogram((receipt[later] >> 2) & 3))
        peer_had_strict_at_birth = ((peer[:, :, 6:9] >> 4 == 1) & (peer[:, :, 3:6] < birth_rank[:,None,None])).any(axis=2)
        mutual = ((own[:, 0,None] >> np.arange(3)) & (peer[:,:,0] >> native["back"]) & 1).astype(bool)
        opposing = ((own[:, 1,None] & 3) + (peer[:,:,1] & 3) == 2) & ~peer_had_strict_at_birth
        contributes = ~same & native["covered"] & opposing & mutual
        if complete:
            require(~contributes | later, "An extra formation work slot has no corroborated quiet repayment")
        # Independently reconstruct a two-formation encounter from two prior strict receipts.
        peer_prior = ((peer[:, :, 6:9] >> 4 == 1) & (peer[:, :, 3:6] < rank[:,:,None])).any(axis=2)
        observed = later & peer_prior & ((peer[:,:,0] & 64) != 0)
        ec, es = np.nonzero(observed)
        other = offsets_at(self.wire.depth, native["nx"][ec, es], native["ny"][ec, es])
        for j, s, p in zip(ec, es, other):
            a, b = int(owner[j]), int(p)
            key = (min(a,b), max(a,b), int(rank[j,s]))
            witnesses = self.encounter_endpoints.setdefault(key, {})
            require(a not in witnesses, "Repeated encounter side")
            witnesses[a] = (int(partner[j]), int(trace["record_id"][j]) if complete else None,
                            int(birth_rank[j]), int(s), int(birth_slot[j]))
        if complete:
            rank_counts = histogram(rank[later])
            self.ranks.update({("quiet", k): v for k, v in rank_counts.items()})
        return {**native, "birth_slot": birth_slot, "later": later, "count":counts,
                "contributes":contributes.sum(axis=1)}

    def receive(self, trace, source, held, complete):
        label = "complete" if complete else "additional"
        for index, count in histogram(trace["disposition"]).items():
            self.terminal_counts[label, self.labels[index]] += count
        active = np.isin(trace["disposition"], [self.labels.index("original_partner"), self.labels.index("third_in_core")])
        t = trace[active]
        if not len(t):
            return
        require((t["raw_active"] >= 0) & (t["corrected_active"] >= 0)
                & (t["incoming_byte"] == 16 + 2*t["raw_active"] + t["corrected_active"])
                & (t["outbound_clock_steps"] > 0) & (t["roundtrip_clock_steps"] >= t["outbound_clock_steps"]),
                "Booked register or pulse exposure differs from source and receiving copy")
        nx, ny, covered = source["nx"][active], source["ny"][active], source["covered"][active]
        rx, ry = positions(self.wire.depth, t["receiver_offset"])
        route = covered & (nx == rx[:,None]) & (ny == ry[:,None])
        require(route.sum(axis=1) == 1, "No unique source gateway to booked receiver")
        slots, i = route.argmax(axis=1), np.arange(len(t))
        rank = source["rank"][active][i, slots]
        code = source["receipt"][active][i, slots]
        was_recorded = source["recorded"][active][i, slots]
        third = t["disposition"] == self.labels.index("third_in_core")
        role = np.where(~third, "forming_partner", np.where(~was_recorded, "no_primary_service",
                      np.where(rank < t["formation_rank"], "contact_before_birth", "contact_after_birth")))
        require(~third | ~was_recorded | (code>>4 == 0), "Third acquisition route had a strict primary comparison")
        require(third | (rank == t["formation_rank"]), "Partner route differs from the strict birth")
        self.hist[label+"_outbound_exposures"].update(histogram(t["outbound_clock_steps"]))
        self.hist[label+"_roundtrip_exposures"].update(histogram(t["roundtrip_clock_steps"]))
        fixed = np.column_stack((slots, source["back"][active][i,slots], rank, code, t["active_axis"], t["partner_axis"]))
        own = source["local"][active]
        birth_slots = source["birth_slot"][active]
        held_rows = held["local"][active] if held is not None else None
        rx_rows = self.wire.at(rx,ry)
        for j in range(len(t)):
            name = str(role[j])
            table = self.routes[label, name]
            table["acquisitions"] += 1
            table["outbound_exposures"] += int(t["outbound_clock_steps"][j])
            table["roundtrip_exposures"] += int(t["roundtrip_clock_steps"][j])
            if complete:
                table["bond_work_half_gaps"] += int(t["bond_work_half_gaps"][j])
            if t["active_axis"][j] == AXES.index("Z"):
                table["lower_z" if t["corrected_active"][j] == 0 else "upper_z"] += 1
            if not third[j] or t["active_axis"][j] != AXES.index("Z") or not complete:
                continue
            r = t[j]
            terminal_bit = int(r["corrected_active"])
            info = {**reference(r), "source_route_slot":int(slots[j]), "receiver_slot":int(fixed[j,1]),
                    "primary_receipt":int(code[j]) if was_recorded[j] else None,
                    "primary_rank":int(rank[j]) if was_recorded[j] else None, "incoming_byte":int(r["incoming_byte"]),
                    "source_star_sum":int(r["source_star_sum"]) if r["source_star_sum"] != -999 else None,
                    "receiver_star_sum":int(r["receiver_star_sum"]) if r["receiver_star_sum"] != -999 else None,
                    "bond_work_half_gaps":int(r["bond_work_half_gaps"]), "outbound_exposures":int(r["outbound_clock_steps"]),
                    "roundtrip_exposures":int(r["roundtrip_clock_steps"]), "corrected_z":terminal_bit}
            example_key = name+"_lower"
            if terminal_bit == 0 and example_key not in self.examples:
                self.examples[example_key] = info
            basic = struct.pack("<11q", int(r["class_id"]), int(r["formation_rank"]), int(r["bond_work_half_gaps"]),
                                int(r["seam_sign"]), int(slots[j]), int(fixed[j,1]), int(r["active_axis"]),
                                int(r["partner_axis"]), int(r["first_later_quiet_contacts"]),
                                int(r["second_later_quiet_contacts"]), int(birth_slots[j]))
            signatures = {
                "shape_work_and_appointment_counts": basic,
                "both_forming_station_rows": basic + own[j].tobytes() + held_rows[j].tobytes(),
                "all_three_station_rows": basic + own[j].tobytes() + held_rows[j].tobytes() + rx_rows[j].tobytes(),
                "three_rows_and_command_counts": basic + own[j].tobytes() + held_rows[j].tobytes()
                    + rx_rows[j].tobytes() + struct.pack("<qq", info["outbound_exposures"], info["roundtrip_exposures"])
            }
            for precision, signature in signatures.items():
                key = (precision, signature)
                prior = self.matches.get(key)
                if prior is None:
                    self.matches[key] = (terminal_bit, info)
                elif prior[0] != terminal_bit:
                    self.multi_matches[precision] += 1
                    if precision not in self.twins:
                        self.twins[precision] = {"first":prior[1], "second":info, "matched_signature_sha256":file_hash(signature)}
        if complete and len(t):
            # Retain one seed with independently matched source, quiet peer and terminal receiver.
            high = int(np.argmax(t["roundtrip_clock_steps"]))
            if self.examples.get("most_exposures", {}).get("roundtrip_exposures", -1) < t["roundtrip_clock_steps"][high]:
                self.examples["most_exposures"] = {**reference(t[high]),
                    "outbound_exposures":int(t["outbound_clock_steps"][high]),
                    "roundtrip_exposures":int(t["roundtrip_clock_steps"][high])}

    def complete(self, trace):
        first = self.endpoint(trace, 0, True)
        second = self.endpoint(trace, 1, True)
        total = first["count"] + second["count"]
        require(1 + first["contributes"] + second["contributes"] == trace["bond_work_half_gaps"],
                "Formation meter fails independent individual-slot reconstruction")
        self.hist["complete_seam_contact_counts"].update(histogram(total))
        self.hist["per_seam_work_half_gaps"].update(histogram(trace["bond_work_half_gaps"]))
        self.ranks.update({("formed", k):v for k,v in histogram(trace["formation_rank"]).items()})
        last = np.maximum(np.where(first["later"], first["rank"], 0).max(axis=1),
                          np.where(second["later"], second["rank"], 0).max(axis=1))
        gap = np.maximum(0, last - trace["formation_rank"])
        self.hist["last_quiet_rank_gap"].update(histogram(gap[total>0]))
        stage_groups = np.stack((trace["formation_rank"], total, trace["bond_work_half_gaps"]), axis=1)
        keys, counts = np.unique(stage_groups, axis=0, return_counts=True)
        self.rankwork.update({tuple(map(int,key)):int(n) for key,n in zip(keys,counts)})
        if len(gap) and gap.max() > self.extreme:
            k = int(np.argmax(gap))
            self.extreme = int(gap[k])
            pairs = sorted((int(n["rank"][k,s]), int(trace[column][k]), int(s), int(n["receipt"][k,s]))
                           for n,column in [(first,"source_offset"),(second,"partner_offset")]
                           for s in np.flatnonzero(n["later"][k]))
            self.examples["last_quiet"] = {**reference(trace[k]), "last_quiet_rank":int(last[k]), "rank_gap":self.extreme,
                    "contacts":len(pairs), "observer":pairs[-1][1], "gateway":pairs[-1][2],
                    "receipt":pairs[-1][3], "stage":"q"+str(len(pairs)-1)}
        self.receive(trace, first, second, True)

    def supplemental(self, trace):
        for side, col in [(0, "source_offset"), (1, "partner_offset")]:
            t = trace[trace["record_id"] == trace[col]]
            if not len(t):
                continue
            native = self.endpoint(t, side, False)
            if side == 0:
                self.receive(t, native, None, False)
            else:
                self.terminal_counts["additional", "passive_partner"] += len(t)
        require(((trace["record_id"]==trace["source_offset"]) ^ (trace["record_id"]==trace["partner_offset"])).all(),
                "Supplemental event does not identify its reporting station")

    def encounters(self, release):
        ref = release.manifest("encounter-audit.json")["boards"][self.board]
        raw = gzip.decompress(release.read(ref["file"]))
        if file_hash(raw) != ref["sha256"]:
            require(release.files[ref["file"]] == ref["sha256"], "Registered encounter digest differs")
        data = json.loads(raw)
        require(len(self.encounter_endpoints) == len(data["rows"]) == ref["mutual_services"],
                "All-core two-formation contact reconstruction differs")
        kinds = Counter()
        examples = {}
        for index,row in enumerate(data["rows"]):
            r = dict(zip(data["columns"], row))
            a, b, rank = r["offset_a"], r["offset_b"], r["contact_rank"]
            measured = self.encounter_endpoints[(a,b,rank)]
            require(len(measured) == 2, "Two registered encounter endpoint records required")
            for key, station in (("a",a),("b",b)):
                expected = tuple(r[f"{name}_{key}"] for name in ("partner", "component", "rank", "slot", "birth_slot"))
                require(measured[station] == expected, "Encounter event has different station receipts")
            kind = "incomplete" if None in (r["component_a"],r["component_b"]) else "same" if r["component_a"]==r["component_b"] else "different"
            require(kind == r["kind"], "Native encounter class differs")
            kinds[kind] += 1
            if kind not in examples:
                examples[kind] = {"index":index, "first_observer":a, "second_observer":b, "rank":rank,
                                  "component_a":r["component_a"], "component_b":r["component_b"]}
        require(dict(kinds) == ref["by_kind"], "Encounter classes differ")
        return {"unique_services":len(data["rows"]), "corroborating_sides":2*len(data["rows"]),
                "by_kind":dict(kinds), "examples":examples}

    def report(self, encounters):
        ranks = sorted({rank for kind,rank in self.ranks})
        histories = {name:dict(sorted(counts.items())) for name,counts in self.hist.items()}
        probabilities = {}
        for scope in ("complete","additional"):
            loads = self.hist[scope+"_quiet_peer_load"]
            probabilities[scope] = {"quiet_appointments":sum(loads.values()),
                                    "peer_load_entropy_bits":ent_bits(loads.values())}
        return {"event_stream_sha256":self.digest.hexdigest(),
                "rank_occupancy":[{"rank":rank, "formed_seams":self.ranks["formed",rank],
                                   "later_endpoint_readings":self.ranks["quiet",rank]} for rank in ranks],
                "formation_rank_quiet_count_bond_half_gaps":sparse_counts(self.rankwork),
                "histograms":histories, "ordinary_service":probabilities, "encounters":encounters,
                "terminal_dispositions":{scope:{k:v for (s,k),v in self.terminal_counts.items() if s==scope}
                                         for scope in ("complete","additional")},
                "routes":{scope:{kind:dict(counts) for (s,kind),counts in self.routes.items() if s==scope}
                          for scope in ("complete","additional")},
                "examples":self.examples, "charge_twins":self.twins}


def run(root):
    release = Release(root)
    meta = release.manifest("catalogue/catalogue.json")
    replay_meta = release.manifest("screen-replay/manifest.json")
    wire_meta = release.manifest("native-wiring/manifest.json")
    report = {"schema":"oph.ldc.archive-campaign.v1","law":"Reciprocal Seam v3",
              "scope":"One finite archived history per board, with complete-footprint and boundary-station results kept separately.",
              "boards":{}}
    for board in ("l13","l202"):
        complete, supplemental = read_traces(release, board, replay_meta)
        print(f"{board}: {len(complete):,} forming seams. Comparing catalogue and observer rows.", flush=True)
        census = check_sql(release, board, meta, replay_meta, complete, supplemental)
        wire = Wiring(release, board, wire_meta)
        monitor = Monitor(wire, board, replay_meta)
        for start in range(0, len(complete), 8192):
            monitor.complete(complete[start:start+8192])
        monitor.supplemental(supplemental)
        encounters = monitor.encounters(release)
        result = monitor.report(encounters)
        result["census"] = census
        result["domain"] = replay_meta["boards"][board]["domain"]
        result["coverage"] = wire_meta["boards"][board]["summary"]
        report["boards"][board] = result
        print(f"{board}: {encounters['unique_services']:,} two-formation meetings reproduced from both endpoints.", flush=True)
        del monitor, wire, complete, supplemental
    # A canonical digest binds exactly the static files this audit consumed.
    canonical = "".join(f"{name}\0{h}\n" for name,h in sorted(release.files.items()))
    report["input_files"] = len(release.files)
    report["input_sha256"] = file_hash(canonical.encode())
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data",type=Path,default=DEFAULT_DATA)
    parser.add_argument("--output",type=Path)
    parser.add_argument("--verify",action="store_true",help="re-run and compare every published result")
    args = parser.parse_args()
    report = run(args.data)
    output = args.output or args.data / OUTPUT
    payload = json.dumps(report, allow_nan=False, sort_keys=True, separators=(",",":")).encode()+b"\n"
    if args.verify:
        require(output.read_bytes()==payload, "Published archive findings differ")
    else:
        output.write_bytes(payload)
    print(f"{'Verified' if args.verify else 'Wrote'} {output} · SHA-256 {file_hash(payload)}")


if __name__ == "__main__":
    main()
