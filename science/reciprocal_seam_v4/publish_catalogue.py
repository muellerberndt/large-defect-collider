"""Cross-check the independently grouped and enumerated records before publication."""

from hashlib import sha256
import json
from pathlib import Path
import shutil
import sys

from compact import MANIFEST, N, require

WEB = Path(__file__).resolve().parents[2] / "docs/LSS/data/reciprocal_seam_v4"


def read(p):
    return json.loads(p.read_bytes())


def digest(p):
    with p.open("rb") as f:
        h = sha256()
        while block := f.read(1048576):
            h.update(block)
        return h.hexdigest()


def write(file, data):
    file.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n")


def validate(census, index, shapes, manifest, control):
    require(
        census["manifest_sha256"]
        == index["manifest_sha256"]
        == shapes["manifest_sha256"]
        == MANIFEST,
        "pins",
    )
    require(
        manifest["owners"] == N and census["reporting"] == manifest["reporting_owners"],
        "scope",
    )
    ids = {k: v["count"] for k, v in index["groups"].items()}
    p, q, edge = (census[x] for x in ("primary", "booked", "one_reporting_end"))
    for key in ("quiet", "abstained"):
        require(ids.pop(key) == p[key], key)
    require(ids.pop("boundary") == edge["primary_slots"], "boundary")
    require(ids.pop("strict/0") == p["strict"] - p["moving"], "zero")
    require(ids.pop("strict/-3") + ids.pop("strict/3") == p["moving"], "moving")
    require(sum(ids.values()) == q["total"], "number of exchanges")
    for k, series in census["signed_change_from_minus4_to_plus4"].items():
        for delta, n in enumerate(series, -4):
            require(ids.pop(f"{k}/{delta}", 0) == n, "exchange histogram")
    require(not ids, "unclassified readings")
    require(control["core_probe_status_counts"] == census["terminal_status"], "status")
    require(control["core_trial_counts"] == census["acquired_trial_counts"], "trial")
    stats = shapes["stats"]
    require(
        stats["complete_seams"] + p["strict_boundary"] == p["strict"],
        "strict decomposition",
    )
    require(
        stats["boundary_seams"] == p["strict_boundary"] + edge["strict_slots"],
        "coverage",
    )
    require(stats["third"] == q["formed_third_complete"], "receiver")
    require(
        sum(k["seams"] for k in shapes["classes"]) == stats["complete_seams"],
        "complete",
    )
    require(
        sum(k["count"] for k in shapes["classes"]) == stats["complete_components"],
        "footprints",
    )
    require(sum(k["third"] for k in shapes["classes"]) == stats["third"], "third")
    require(sum(k["moving"] for k in shapes["classes"]) == stats["moving"], "transfer")
    require(
        2 * (p["strict"] + p["quiet"] + p["abstained"]) + edge["primary_slots"]
        == 3 * census["reporting"],
        "slot coverage",
    )


def build(work, source, receipts):
    require(digest(source / "manifest.json") == MANIFEST, "manifest")
    manifest = read(source / "manifest.json")
    material = source / "material"
    census, index, shapes = [
        read(work / (f + ".json")) for f in ("census", "directory", "footprints")
    ]
    require(
        digest(material / "summary.json")
        == manifest["files"]["level202-r13952/material/summary.json"]["sha256"],
        "summary",
    )
    validate(census, index, shapes, manifest, read(material / "summary.json"))
    require(
        digest(material / "ports.u8")
        == manifest["files"]["level202-r13952/material/ports.u8"]["sha256"],
        "ports",
    )
    with (material / "ports.u8").open("rb") as ports:
        for pair in [*census["examples"].values(), *census["witnesses"].values()]:
            if pair:
                for name in ("a", "b"):
                    endpoint = pair[name]
                    ports.seek(3 * endpoint["row"] + endpoint["slot"])
                    endpoint["port"] = ports.read(1)[0]
                    require(endpoint["port"] < 12, "port")
    census["address_base"] = read(material / "geometry.json")["address_base"]
    census["rest_energy"] = dict(
        value=None,
        scope="all entries",
        reason="No tracked rest reference and calibrated energy for the same excitation.",
    )
    census["footprints"] = shapes["stats"]
    index["classes"] = shapes["classes"]
    for key in ("contacts", "footprints"):
        path = work / (key + ".bin")
        h = digest(path)
        if key == "contacts":
            require(index[key]["sha256"] == h, "contacts")
        index[key] = dict(
            bytes=path.stat().st_size, sha256=h, path="catalogue/" + h + ".bin"
        )
    print(index["contacts"], index["footprints"])
    shutil.copyfile(work / "anchors.bin", WEB / "anchors.bin")
    write(WEB / "directory.json", index)
    census["index_sha256"] = digest(WEB / "directory.json")
    write(WEB / "census.json", census)
    depth = read(receipts / "depth.json")
    require(depth["manifest_sha256"] == MANIFEST, "journals")
    histories = [
        {
            k: a[k]
            for k in (
                "receiver",
                "origins",
                "productive_ticks",
                "peak",
                "last_arrivals",
            )
        }
        for a in depth["records"]
    ]
    spheres = [
        dict(
            level=a["level"],
            owners=a["observers"],
            strict=a["material_summary"]["strict_all_owners"],
            scope="all",
            ticks=a["local_updates_min_median_max"],
            path="spheres/" + a["archive"],
        )
        for a in read(receipts / "receipts/spheres/manifest.json")["runs"]
    ]
    for level in (8, 10, 13):
        path = f"level{level}/manifest.json"
        data = read(receipts / "receipts" / path)
        spheres.append(
            dict(
                level=level,
                owners=data["owners"],
                scope="central",
                ticks=data["journal"]["last_exact_version"],
                origins=data["journal"]["origin_count"],
                seal=data["seal_version"],
                path=path,
            )
        )
    write(
        WEB / "runs.json",
        dict(histories=histories, spheres=spheres, manifest_sha256=MANIFEST),
    )
    print("Census", digest(WEB / "census.json"))


if __name__ == "__main__":
    build(*map(Path, sys.argv[1:]))
