"""Write the settled records that the v4 player replays.

The v4 law keeps the primary repair and the versioned home journal of v3. The records below are read from the
v4 campaign 20261213-v4-r13952-01 and checked against its manifests before anything is written:

  journal.json    the Level 202 camera of radius 82 around observer 0 of run level202-r13952, in the packet
                  format that docs/LSS/player-camera.js decodes, with each owner's first arrival at observer 0
  central.json    observer 0's journal through version 13,952 in bins of 32 of its own versions
  spheres.json    the complete spheres of Levels 1-4 and 8 (seed 2026120113): material ports, gateway readings,
                  the digests of the primary rows and of observer 0's journal, and the run counts
  complete.json   the 48 prepared triples on the complete Level 8, 10 and 13 spheres, with their release panels

The browser settles every sphere again from its seed and requires the digests below.

    python3 player.py OBSERVATIONS LEVEL8 RER_SLICE202 OUT
"""

import hashlib
import json
import sys
import urllib.request
from pathlib import Path

import numpy as np

from compact import MANIFEST, require

RADIUS = 82
WIDTH = 32
SEED = 2026120113
RUN = "level202-r13952"
RELEASE = "20261203-electric-seams-v1"
ARCHIVE = "https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261213-v4-r13952-01/observations/"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    h = hashlib.sha256()
    with open(path, "rb") as stream:
        for block in iter(lambda: stream.read(1 << 24), b""):
            h.update(block)
    return h.hexdigest()


def primary_digest(rows):
    """Home load, settled load, the three gateway words and their ranks of every owner, in owner order."""
    a = np.empty((len(rows), 11), "u1")
    a[:, 0:2] = rows[:, 0:2]
    a[:, 2:5] = rows[:, 4:7]
    a[:, 5:11] = rows[:, 8:14]
    return digest(a.tobytes())


def journal_words(n, keys, versions, slots, loads):
    """Observer 0's first receipt of every owner as version << 4 | load << 2 | slot, 65535 where it never arrives."""
    words = np.full(n, 65535, "<u2")
    require(int(versions.max()) < 4096, "version range")
    words[keys] = (versions.astype("<u2") << 4) | (loads.astype("<u2") << 2) | slots.astype("<u2")
    return words


def camera(source, journal):
    """The Level 202 cut of radius 82 around observer 0, in the ten columns of docs/LSS/player-camera.js."""
    material = source / RUN / "material"
    geometry = json.loads((material / "geometry.json").read_text())
    count = geometry["owners"]
    keys = np.memmap(material / "keys.u64", "<u8", "r")
    peers = np.memmap(material / "neighbors.u32", "<u4", "r").reshape(-1, 3)
    reverse = np.memmap(material / "reverse.u8", "u1", "r").reshape(-1, 3)
    ports = np.memmap(material / "ports.u8", "u1", "r").reshape(-1, 3)
    rows = np.memmap(material / "rows.u8", "u1", "r").reshape(-1, 48)
    electric = np.memmap(material / "electric.i8", "i1", "r").reshape(-1, 8)
    core = np.memmap(material / "core-mask.u8", "u1", "r")
    require(len(keys) == count and len(rows) == count, "material size")
    centre = geometry["center_index"]
    base = int(geometry["address_base"])
    require(int(geometry["center"]) - base == int(keys[centre]), "centre key")
    ring = {centre: 0}
    layer = [centre]
    for step in range(1, RADIUS + 1):
        following = []
        for i in layer:
            for j in peers[i]:
                j = int(j)
                if j not in ring:
                    ring[j] = step
                    following.append(j)
        layer = following
    index = sorted(ring, key=lambda i: int(keys[i]))
    inside = set(index)
    nodes = []
    found = journal.find(np.asarray([int(keys[i]) for i in index], "<u8"))
    for i, arrival in zip(index, found):
        require(core[i] == 1, "core owner")
        word = rows[i]
        nodes.append([
            int(keys[i]), ring[i], i, [int(x) for x in ports[i]],
            [int(keys[j]) if int(j) in inside else None for j in peers[i]],
            [int(x) for x in reverse[i]], [int(x) for x in word[4:7]],
            [int(word[8 + 2 * s]) | int(word[9 + 2 * s]) << 8 for s in range(3)],
            [int(x) for x in electric[i]], arrival,
        ])
    return {"release": RELEASE, "run": RUN, "center": int(keys[centre]), "key_offset_base": str(base),
            "columns": 10, "radius": RADIUS, "nodes": nodes}


class Journal:
    """Observer 0's central journal of run level202-r13952: every origin with its first arrival."""

    def __init__(self, path):
        data = np.load(path)
        self.keys = np.cumsum(data["offset_delta"], dtype="<u8")
        self.versions = np.cumsum(data["version_delta"], dtype=np.int64)
        pal = data["port_and_load"]
        self.slots = pal // 4
        self.loads = pal % 4
        require(np.all(self.keys[1:] > self.keys[:-1]), "journal order")

    def find(self, keys):
        at = np.searchsorted(self.keys, keys)
        out = []
        for key, i in zip(keys, at):
            if i < len(self.keys) and self.keys[i] == key:
                out.append([int(self.versions[i]), int(self.slots[i]), int(self.loads[i])])
            else:
                out.append(None)
        return out

    def bins(self, last):
        require(int(self.versions.max()) == last, "last version")
        counts = np.bincount(self.versions * 3 + self.loads, minlength=3 * (last + 1)).reshape(-1, 3)
        out = []
        for first in range(0, last + 1, WIDTH):
            block = counts[first:first + WIDTH]
            out.append({"first_version": first, "last_version": min(last, first + WIDTH - 1),
                        "count": int(block.sum()), "loads": [int(x) for x in block.sum(axis=0)]})
        return out


def spheres(source, level8, slice202):
    manifest = json.loads((source / "spheres" / "manifest.json").read_text())
    reference = json.loads((slice202 / "receipts" / "spheres" / "manifest.json").read_text())
    require(manifest == reference, "sphere manifest differs from the RER receipt")
    out = {"seed": SEED, "release": RELEASE, "manifest_sha256": file_digest(source / "spheres" / "manifest.json"), "levels": []}
    for run in manifest["runs"]:
        level = run["level"]
        path = source / "spheres" / run["archive"]
        require(file_digest(path) == run["archive_sha256"], "sphere archive " + str(level))
        z = np.load(path)
        require(int(z["seed"]) == SEED and int(z["level"]) == level, "sphere seed")
        rows = z["primary_rows"]
        n = len(rows)
        summary = run["material_summary"]
        strict = (rows[:, 4:7] >> 4 == 1).sum() // 2
        quiet = (rows[:, 4:7] >> 4 == 0).sum() // 2
        abstained = (rows[:, 4:7] >> 4 == 3).sum() // 2
        require([strict, quiet, abstained] == [summary["strict_all_owners"], summary["quiet_all_owners"], summary["abstained_all_owners"]], "counts")
        receipts = z["first_receipts"][0].astype("<u2")
        heard = receipts != 65535
        out["levels"].append({
            "level": level, "owners": n, "archive": run["archive"], "archive_sha256": run["archive_sha256"],
            "primary_sha256": primary_digest(rows), "journal_sha256": digest(receipts.tobytes()),
            "strict": int(strict), "quiet": int(quiet), "abstained": int(abstained),
            "origins": int(heard.sum()), "last_version": int((receipts[heard] >> 4).max()),
            "mouths": [int(x) for x in z["mouths"].reshape(-1)],
            "readings": [int(x) for x in z["electric"][:, 0:3].reshape(-1)],
        })
    out["levels"].append(sphere8(level8, slice202))
    return out


def sphere8(folder, slice202):
    """The complete Level 8 sphere from its downloaded material, checked against the v4 run manifest."""
    manifest = json.loads((folder / "manifest.json").read_text())
    require(manifest == json.loads((slice202 / "receipts" / "level8" / "manifest.json").read_text()), "Level 8 manifest differs from the RER receipt")
    for name, entry in manifest["files"].items():
        local = folder / Path(name).name
        if local.exists():
            require(file_digest(local) == entry["sha256"], name)
    n = manifest["owners"]
    rows = np.fromfile(folder / "rows.u8", "u1").reshape(n, 48)
    ports = np.fromfile(folder / "ports.u8", "u1").reshape(n, 3)
    electric = np.fromfile(folder / "electric.i8", "i1").reshape(n, 8)
    peers = np.fromfile(folder / "neighbors.u32", "<u4").reshape(n, 3)
    j = np.load(folder / "level8-observer0-journal.npz")
    keys = np.cumsum(j["offset_delta"], dtype="<u8").astype(np.int64)
    versions = np.cumsum(j["version_delta"], dtype=np.int64)
    pal = j["port_and_load"]
    journal = manifest["journal"]
    require(len(keys) == journal["origin_count"] and int(versions.max()) == journal["last_exact_version"], "Level 8 journal")
    words = journal_words(n, keys, versions, pal // 4, pal % 4)
    census = manifest["electric"]
    strict = (rows[:, 4:7] >> 4 == 1).sum() // 2
    require(strict == census["strict_seams"] and (rows[:, 4:7] >> 4 == 0).sum() // 2 == census["quiet_seams"]
            and (rows[:, 4:7] >> 4 == 3).sum() // 2 == census["abstained_seams"], "Level 8 counts")
    # The patch drawn on the screen: every owner within 24 native gateways of observer 0.
    ring = {0: 0}
    layer = [0]
    for step in range(1, 25):
        following = []
        for i in layer:
            for p in peers[i]:
                p = int(p)
                if p not in ring:
                    ring[p] = step
                    following.append(p)
        layer = following
    patch = sorted(ring)
    files = {Path(k).name: v["sha256"] for k, v in manifest["files"].items()}
    return {
        "level": 8, "owners": n, "manifest_sha256": file_digest(folder / "manifest.json"), "files": files,
        "primary_sha256": primary_digest(rows), "journal_sha256": digest(words.tobytes()),
        "strict": int(strict), "quiet": int(census["quiet_seams"]), "abstained": int(census["abstained_seams"]),
        "origins": journal["origin_count"], "last_version": journal["last_exact_version"], "seal": manifest["seal_version"],
        "components": journal["complete_graph_census"]["components"],
        "deepest": [journal["deepest_origin_key_offset"], journal["deepest_origin_load"]],
        "patch": {"radius": 24, "owners": patch, "mouths": [int(x) for o in patch for x in ports[o]],
                  "readings": [int(x) for o in patch for x in electric[o, 0:3]]},
    }


def interval(level, first, stop, name, expected):
    """One interval of a material array of a large sphere, read by range and checked against the RER prefix digest."""
    width = {"ports.u8": 3}[name]
    url = ARCHIVE + "level" + str(level) + "/material/" + name
    request = urllib.request.Request(url, headers={"Range": "bytes=%d-%d" % (first * width, stop * width - 1)})
    data = urllib.request.urlopen(request, timeout=60).read()
    require(len(data) == (stop - first) * width and digest(data) == expected, "interval " + name)
    return np.frombuffer(data, "u1").reshape(-1, 3)


def complete(slice202, spheres8):
    primary = json.loads((slice202 / "complete.json").read_bytes())
    clock_bytes = (slice202 / "complete_clock.json").read_bytes()
    clock = json.loads(clock_bytes)
    require(clock["primary_sha256"] == digest((slice202 / "complete.json").read_bytes()), "clock source")
    examples, summaries = [], []
    for sphere in primary["spheres"]:
        level = sphere["level"]
        summaries.append({k: sphere[k] for k in ("level", "owners", "origins", "components", "last_exact_version", "seal", "manifest_sha256", "journal_sha256")})
        for segment in sphere["segments"]:
            ports = interval(level, segment["first"], segment["stop_exclusive"], "ports.u8", segment["prefix_sha256"]["ports.u8"])
            for case in segment["cases"]:
                a = case["archived"]
                examples.append({"level": level, "first": segment["first"], "owners": a["owners"], "birth": a["birth"], "gate": a["gate"],
                                 "loads": a["loads"], "priority": a["priority"], "booked": a["booked"], "arrival": case["arrival"],
                                 "source_sha256": a["source_sha256"],
                                 "mouths": [[int(x) for x in ports[o - segment["first"]]] for o in a["owners"]]})
    require(len(examples) == len(clock["examples"]), "examples")
    for ex, timed in zip(examples, clock["examples"]):
        require(ex["level"] == timed["level"] and ex["owners"] == timed["owners"] and ex["arrival"] == timed["arrival"] and ex["booked"] == timed["booked"], "example order")
        ex["panels"] = timed["panels"]
        for i, o in enumerate(ex["owners"]):
            for g in (ex["birth"], ex["gate"]):
                for end in (0, 3):
                    if g[end] == o:
                        require(ex["mouths"][i][g[end + 1]] == g[end + 2], "gateway port")
    return {"schema": "ldc.v4-complete-triples.v1", "release": RELEASE, "seed": SEED,
            "primary_sha256": clock["primary_sha256"], "clock_sha256": digest(clock_bytes),
            "local_horizon": clock["local_horizon"], "columns": clock["columns"], "stops": clock["stops"],
            "spheres": summaries, "examples": examples, "panels": clock["panels"]}


def main(observations, level8, slice202, out):
    observations, level8, slice202, out = map(Path, (observations, level8, slice202, out))
    data = (observations / RUN / "manifest.json").read_bytes()
    require(digest(data) == MANIFEST, "run manifest")
    manifest = json.loads(data)
    central_path = observations / RUN / "level202-central-journal.npz"
    require(file_digest(central_path) == manifest["files"][RUN + "/level202-central-journal.npz"]["sha256"], "central journal")
    central = json.loads((observations / RUN / "level202-central.json").read_text())
    journal = Journal(central_path)
    require(len(journal.keys) == central["origin_count"], "origin count")
    out.mkdir(parents=True, exist_ok=True)
    packet = camera(observations, journal)
    centre = next(n for n in packet["nodes"] if n[0] == packet["center"])
    require(centre[9][0] == 0 and centre[9][1] == 3, "observer 0 home record")
    packet["sources"] = {"manifest_sha256": MANIFEST, "journal_sha256": manifest["files"][RUN + "/level202-central-journal.npz"]["sha256"],
                         "material_sha256": {k.split("/")[-1]: v["sha256"] for k, v in manifest["files"].items() if "/material/" in k}}
    write(out / "journal.json", packet)
    write(out / "central.json", {
        "schema": "ldc.v4-central-journal.v1", "release": RELEASE, "run": RUN, "seed": central["base_seed"],
        "observer_offset": packet["center"], "manifest_sha256": MANIFEST, "journal_sha256": packet["sources"]["journal_sha256"],
        "origins": central["origin_count"], "complete_through_version": central["last_exact_version"],
        "first_halo_version": central["first_halo_version"], "closure_certified": central["closure_certified"],
        "deepest": [central["deepest_origin_key_offset"], central["deepest_origin_load"]],
        "suppliers": central["supplier_offsets_by_native_slot"], "origin_shell_width": WIDTH,
        "load_counts": [int(x) for x in np.bincount(journal.loads, minlength=3)],
        "slot_counts": [int(x) for x in np.bincount(journal.slots, minlength=4)],
        "shell_bins": journal.bins(central["last_exact_version"])})
    del journal
    sphere = spheres(observations, level8, slice202)
    write(out / "spheres.json", sphere)
    write(out / "complete.json", complete(slice202, sphere))


def write(path, value):
    path.write_text(json.dumps(value, separators=(",", ":")) + "\n")
    print(path.name, path.stat().st_size, digest(path.read_bytes()))


if __name__ == "__main__":
    main(*sys.argv[1:5])
