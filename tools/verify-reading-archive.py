"""Cross-check the observer catalogue against the mounted Level 202 release.

Python standard library only. Read the manifests, indexes, selected material
rows and the radius 3000 field trace. The large arrays get length and sample
checks. For full array hashes and a new census use science/electric_catalogue/verify.py.
Replay outputs and prepared arms at radius 7904 are outside this archive check.
"""

import argparse
from bisect import bisect_right
from collections import Counter, defaultdict
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
from struct import Struct, error as StructError

DATA = Path(__file__).resolve().parents[1] / "docs/LSS/data"
RELEASE = "20261203-electric-seams-v1"
DEFAULT = Path("/Volumes/My Passport/OPH Universes/Reciprocal Seam") / RELEASE / "observations"
PINS = {
    2582: "51ae4864b4f0fc8c6ad85a5cbd39d03dea83904c1167f4027500914d001621f1",
    3000: "4c394867bb29e6f11a783817708eb7e04e65405d9b2185c72eda04bb01a3bb47",
    7904: "c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac",
}
FORMATS = {
    "keys.u64": "Q",
    "electric.i8": "8b",
    "rows.u8": "48B",
    "neighbors.u32": "3I",
    "ports.u8": "3B",
    "reverse.u8": "3B",
    "core-mask.u8": "B",
}


def short(value):
    # The last trace samples contain thousands of digits.
    text = repr(value)
    return text if len(text) < 120 else text[:116] + " ..."


def check(actual, expected, where):
    if actual != expected:
        raise ValueError(f"{where} expected {short(expected)}, got {short(actual)}")


def load(path, digest=None):
    raw = path.read_bytes()
    if digest is not None:
        check(sha256(raw).hexdigest(), digest, f"{path} SHA-256")
    return json.loads(raw)


class Cut:
    def __init__(self, archive, radius):
        self.archive = archive
        self.run = f"level202-r{radius}"
        self.pin = PINS[radius]
        self.native = load(archive / self.run / "manifest.json", self.pin)
        check(
            (self.native["release"], self.native["run"], self.native["seed"]),
            (RELEASE, self.run, 2026120202),
            self.run,
        )
        self.files = self.native["files"]
        self.index = self.verified(f"api/{self.run}/material-index.json")
        self.count = self.native["owners"]
        check(self.index["owners"], self.count, "material index size")
        check(self.index["reporting"], self.native["reporting_owners"], "reporting count")
        print(f"{self.run} manifest SHA-256 {self.pin}", flush=True)

    def verified(self, name):
        return load(self.archive / name, self.files[name]["sha256"])

    def public(self, name, key="manifest_sha256"):
        doc = load(DATA / (name + ".json"))
        check((doc["release"], doc["run"], doc[key]), (RELEASE, self.run, self.pin), name)
        return doc

    def rows(self, offsets):
        """Resolve native offsets by page. Seek only to the requested material rows."""
        base = f"{self.run}/material/"
        for name, fmt in FORMATS.items():
            path = self.archive / base / name
            size = self.count * Struct("<" + fmt).size
            check(path.stat().st_size, size, str(path))
            check(self.files[base + name]["bytes"], size, name)
        first = self.index["first_keys_by_page"]
        step = self.index["owners_per_page"]
        pages = defaultdict(list)
        for offset in offsets:
            p = bisect_right(first, offset) - 1
            if p < 0:
                raise ValueError(f"{self.run} offset {offset} precedes the first page")
            pages[p].append(offset)
        result = {}
        with (self.archive / base / "keys.u64").open("rb") as f:
            for p in sorted(pages):
                start = p * step
                block = Struct(f"<{min(step, self.count - start)}Q")
                f.seek(8 * start)
                keys = block.unpack(f.read(block.size))
                check(keys[0], first[p], f"{self.run} page {p}")
                for offset in sorted(pages[p]):
                    i = bisect_right(keys, offset) - 1
                    check(keys[i], offset, f"{self.run} page {p} key")
                    result[offset] = {"id": start + i}
        for name, fmt in FORMATS.items():
            if name == "keys.u64":
                continue
            rec = Struct("<" + fmt)
            with (self.archive / base / name).open("rb") as f:
                for row in result.values():
                    f.seek(row["id"] * rec.size)
                    row[name] = rec.unpack(f.read(rec.size))
        return result


def seam(rows, tap):
    """Check enrollment, local port, peer and reverse slot at both ends."""
    x, s, p, y, u, v = tap[:6]
    for offset, slot, port, peer, reverse in [(x, s, p, y, u), (y, u, v, x, s)]:
        r = rows[offset]
        if slot not in range(3) or port not in range(12):
            raise ValueError(f"Invalid gateway {offset}/{slot}, port {port}")
        check(
            (
                r["core-mask.u8"][0],
                r["rows.u8"][7] >> slot & 1,
                r["ports.u8"][slot],
                r["neighbors.u32"][slot],
                r["reverse.u8"][slot],
            ),
            (1, 1, port, rows[peer]["id"], reverse),
            f"gateway {offset}/{slot}",
        )
    left, right = rows[x], rows[y]
    a = left["electric.i8"][s], left["rows.u8"][4 + s] >> 4
    b = -right["electric.i8"][u], right["rows.u8"][4 + u] >> 4
    check(a, b, f"reciprocal transfer and guard {x}/{s} to {y}/{u}")
    return a


def survey(cut):
    """Compare published counts to archived totals and each class example to the raw pair."""
    doc = cut.public("excitations/" + cut.run, "native_manifest_sha256")
    folder = cut.archive / "audits" / (cut.run + "-defect-catalogue")
    audit = load(folder / "catalogue-audit.json", doc["catalogue_audit_sha256"])
    check(audit["registry_sha256"], cut.pin, "catalogue audit")
    check(audit["catalogue_sha256"], doc["catalogue_sha256"], "catalogue digest")
    check(doc["address_base"], cut.index["key_offset_base"], "address base")
    check(doc["reporting_owners"], cut.index["reporting"], "reporting owners")
    check(doc["buffered_owners"], cut.count, "buffered owners")
    for key in ("footprints", "seams", "deliveries"):
        check(doc["totals"][key], audit["counts"][key], key)
    classes = doc["classes"]
    check(sum(c["footprints"] for c in classes), doc["totals"]["footprints"], "class totals")
    base = int(doc["address_base"])
    cases = [c["representative"] for c in classes]
    rows = cut.rows({int(c[key]) - base for c in cases for key in ("station", "partner")})
    for c in cases:
        x, y = (int(c[k]) - base for k in ("station", "partner"))
        s, u = c["first_slot"], c["partner_slot"]
        tap = (x, s, rows[x]["ports.u8"][s], y, u, rows[y]["ports.u8"][u])
        check(seam(rows, tap), (c["primary_flux_thirds"], 1), f"strict pair {x}/{s}")
        for offset, slot, prefix, key in [(x, s, "", "row_index"), (y, u, "partner_", "partner_row")]:
            row = rows[offset]
            e, b = row["electric.i8"], row["rows.u8"]
            rank = b[8 + 2 * slot] + 256 * b[9 + 2 * slot]
            check(
                (row["id"], rank, b[3], e[slot], e[5], e[6]),
                (
                    c[key],
                    c["formation_rank"],
                    slot,
                    c[prefix + "primary_flux_thirds"],
                    c[prefix + "initial_charge_thirds"],
                    c[prefix + "settled_charge_thirds"],
                ),
                f"formation at {offset}/{slot}",
            )
            check(e[6] - e[5], e[slot], f"charge change at {offset}")
    print(
        f"  Archived totals agree for {doc['totals']['footprints']:,} footprints. "
        f"Verified {len(classes)} class representatives.",
        flush=True,
    )


def touched(rows, offset):
    return any(value >> 4 == 1 for value in rows[offset]["rows.u8"][4:7])


def panels(cut):
    def read(name):
        return cut.public("observer-readings/" + name)

    dossiers = read("dossiers")
    pairs = dossiers["pairs"]
    witness = read("quiet-witness")
    bookings = read("charged-crosscheck")["cases"]
    layouts = read("three-groups")["layouts"]
    offsets = {t[i] for pair in pairs.values() for t in pair["archive"]["seams"] for i in (0, 3)}
    check(len(offsets), dossiers["observers"], "distinct panel observers")
    for panel in witness["panels"]:
        for _, tap, _, _ in panel["readings"]:
            offsets.update(tap[::3])
    for case in bookings:
        offsets.update(case["gate"][::3])
    for layout in layouts:
        offsets.update(layout["offsets"])
    rows = cut.rows(offsets)
    strict, active, unique = set(), set(), set()
    mentions = 0
    for key, pair in pairs.items():
        opening = 0
        for tap in pair["archive"]["seams"]:
            x, _, _, y, _, _, flux, sign, guard, _, _, left, right, tx, ty = tap
            check(seam(rows, tap), (flux, guard), f"{key} seam {x}-{y}")
            for z, incoming, flag in [(x, left, tx), (y, right, ty)]:
                check(
                    (rows[z]["electric.i8"][5], touched(rows, z)),
                    (incoming, flag),
                    f"{key} incoming charge and strict flag at {z}",
                )
            addr = tuple(sorted((x, y)))
            mentions += 1
            unique.add(addr)
            if guard:
                strict.add(addr)
            if flux:
                active.add(addr)
            opening += sign * flux
        check(opening, pair["archive"]["opening"], key)
        # Shots are sorted by reading, so locate the archived shot by ID.
        check(Fraction(dict(pair["replay"]["shots"])[0][0]), opening, f"{key} shot zero")
    check(
        (len(pairs), mentions, len(unique), len(strict), len(active)),
        (1189, 13220, 12960, 481, 251),
        "panels, mentions, seams, strict, active",
    )
    stages = {}
    check(len(witness["panels"]), 489, "strict witness mentions")
    for panel in witness["panels"]:
        key = panel["key"]
        tap = pairs[panel["pair"]]["archive"]["seams"][panel["index"]]
        check(panel["contact"], tap[:6], key)
        x, s, _, y, _, _ = panel["contact"]
        first, second = rows[x]["electric.i8"], rows[y]["electric.i8"]
        check((panel["incoming"], panel["archived_change"]), (first[5], first[s]), key)
        check(sorted([first[6], second[6]]), [-3, 0], key)
        neutral = x if first[6] == 0 else y
        check(panel["checked_neutral"], neutral, key)
        stage = panel["stage"]
        check(panel["inferred_neutral"], None if stage == "paired" else neutral, key)
        addr = tuple(sorted((x, y)))
        check(stages.setdefault(addr, stage), stage, key)
        for _, tap, _, _ in panel["readings"]:
            check(seam(rows, tap), (0, 0), f"{key} quiet witness")
            for z in tap[::3]:
                check(touched(rows, z), False, f"{key} quiet endpoint {z}")
    if set(stages) != strict:
        raise ValueError(f"Strict witness coverage differs at {min(set(stages) ^ strict)}")
    check(Counter(stages.values()), witness["scope"]["stage_counts"], "witness stages")
    for case in bookings:
        seam(rows, case["birth"])
        seam(rows, case["gate"])
        x, s, _, y, u, _ = case["gate"]
        a, b = rows[x]["electric.i8"], rows[y]["electric.i8"]
        check(
            ([a[7], b[7]], [a[3], b[3]], [a[4], b[4]]),
            ([s, u], case["read"], case["reset"]),
            f"booking {case['key']}",
        )
    for layout in layouts:
        sites = [rows[x] for x in layout["offsets"]]
        check([r["id"] for r in sites], layout["sites"] + [layout["probe"]], "group rows")
        check(sum(r["electric.i8"][6] for r in sites), 0, "group charge")
    check((len(bookings), len(layouts)), (11, 2), "bookings and layouts")
    print(
        f"  {len(rows):,} offsets, {len(pairs):,} openings, {len(unique):,} seams, "
        f"{len(strict)} strict, {len(active)} active. Verified quiet witness endpoints, "
        f"{len(bookings)} bookings and {len(layouts)} layouts."
    )


def aperture(cut):
    """Reconstruct signed receiver numerators directly on the declared hexagons."""
    doc = cut.public("observer-readings/modes")
    folder = f"{cut.run}/face-field/"
    chart = cut.verified(folder + "manifest.json")
    check(doc["chart_sha256"], cut.files[folder + "manifest.json"]["sha256"], "chart")
    check(doc["trace_sha256"], chart["files"]["ticks.ndjson"]["sha256"], "trace digest")
    check((chart["initial_face_field"], chart["denominator"], chart["shot"]), (0, "9^tick", 0), "chart setup")
    source = chart["chart_edges_and_initial_outward_thirds"]
    edges = [(int(x), int(y)) for x, y, _ in source]
    rows = cut.rows({x for edge in edges for x in edge})
    initial = []
    for i, (x, y) in enumerate(edges):
        s = rows[x]["neighbors.u32"].index(rows[y]["id"])
        u = rows[y]["neighbors.u32"].index(rows[x]["id"])
        tap = (x, s, rows[x]["ports.u8"][s], y, u, rows[y]["ports.u8"][u])
        flux, _ = seam(rows, tap)
        check(flux, source[i][2], f"initial field at {x}-{y}")
        initial.append(flux)
    receivers = [list(map(int, e)) for e in chart["receivers_by_offset"]]
    check(receivers, [doc["listeners"][k] for k in ("near", "far")], "listener addresses")
    positions = [edges.index(tuple(e)) for e in receivers]
    rims = []
    for face in chart["declared_faces_by_offset"]:
        f = list(map(int, face))
        check(len(f), 6, "hexagon length")
        rims.append(
            [(edges.index(tuple(sorted((x, y)))), 1 if x < y else -1) for x, y in zip(f, f[1:] + f[:1])]
        )
    check((len(edges), len(rims)), (193, 27), "edges and faces")
    digest = sha256()
    prev = cur = initial
    increments = []
    with (cut.archive / folder / "ticks.ndjson").open("rb") as stream:
        for t, raw in enumerate(stream):
            digest.update(raw)
            row = json.loads(raw)
            check(row["tick"], t, "record index")
            got = [int(x, 16) for x in row["outward_numerators_hex"]]
            check(got, [-int(x, 16) for x in row["peer_numerators_hex"]], f"peer at tick {t}")
            check(got, [cur[j] for j in positions], f"listeners at tick {t}")
            increments.append([cur[j] - 9 * prev[j] for j in positions] if t else [0, 0])
            # Scale the second difference by 9^(t+1). Initial velocity is zero.
            nxt = [18 * x - (9 if t == 0 else 81) * y for x, y in zip(cur, prev)]
            for rim in rims:
                turn = sum(cur[e] * sign for e, sign in rim)
                for e, sign in rim:
                    nxt[e] -= sign * turn
            prev, cur = cur, nxt
    check(len(increments), 3001, "trace length")
    check(digest.hexdigest(), doc["trace_sha256"], "trace SHA-256")
    fit = doc["record_fit"]
    poly = list(map(int, fit["scaled_temporal_recurrence"]))
    check(
        (len(poly), poly[0], fit["increments_per_listener"], fit["held_per_listener"]),
        (51, 1, 54, 2946),
        "recurrence and split",
    )
    check(fit["held_errors"], [0, 0], "reported held errors")
    for listener in range(2):
        for j in range(55, len(increments)):
            residual = sum(coef * increments[j - i][listener] for i, coef in enumerate(poly))
            check(residual, 0, f"held prediction for listener {listener} at tick {j}")
    print("  Reproduced 6,002 signed readings and 5,892 held predictions.", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--archive",
        type=Path,
        default=DEFAULT,
        help="Electric release observations directory (default %(default)s)",
    )
    args = parser.parse_args()
    for radius in PINS:
        try:
            cut = Cut(args.archive, radius)
            survey(cut)
            if radius == 3000:
                aperture(cut)
            if radius == 7904:
                panels(cut)
        except (OSError, ValueError, KeyError, TypeError, IndexError, StructError) as exc:
            parser.exit(1, f"Archive check failed at radius {radius} ({type(exc).__name__}) {exc}\n")


if __name__ == "__main__":
    main()
