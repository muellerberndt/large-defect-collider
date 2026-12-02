"""Check the native cut and the isolated Level 202 stock transfer in released aperture records."""
from argparse import ArgumentParser
from collections import Counter
from hashlib import sha256
import json
from math import log2
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/LSS/data"
TAG = 4791453344


def require(condition, message):
    if not condition:
        raise ValueError(message)


def entropy(counts):
    total = sum(counts)
    return -sum(v / total * log2(v / total) for v in counts if v)


def source_board(name, aperture):
    center = aperture["stations"][aperture["center_index"]]["offset"]
    with TemporaryDirectory() as temp:
        destination = Path(temp) / "local.json"
        subprocess.run(["node", "tools/slice.mjs", "--board", name, "--mode", "archive",
                        "--station", str(center), "--radius", "11", "--budget", "512", "--output", str(destination)],
                       cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
        native = destination.read_bytes()
    rows = {int(n["offset"]): n for n in json.loads(native)["nodes"]}
    stations = aperture["stations"]
    by_key = {n["offset"]: n for n in stations}
    cuts = []
    for k in range(1, 7):
        region = sorted(n["offset"] for n in stations if n["ring"] <= k)
        inside = set(region)
        links = []
        degree = Counter()
        for a, sa, b, sb in aperture["edges"]:
            oa, ob = stations[a]["offset"], stations[b]["offset"]
            degree.update((oa, ob))
            if (oa in inside) == (ob in inside):
                continue
            if oa not in inside:
                oa, ob, sa, sb = ob, oa, sb, sa
            link = {"inner": oa, "outer": ob, "slots": [sa, sb], "local_receipts": None}
            if oa in rows and ob in rows:
                u, v = rows[oa]["neighbors"][sa], rows[ob]["neighbors"][sb]
                require(int(u["offset"]) == ob and int(v["offset"]) == oa and u["verified"] and v["verified"],
                        "Independent local material read missed its geometric neighbor")
                word, opposite = u["service_receipt"], v["service_receipt"]
                require(word >> 4 == opposite >> 4 and
                        (word & 3, (word >> 2) & 3) == ((opposite >> 2) & 3, opposite & 3),
                        "The two native service words differ")
                require(u["service_rank"] == v["service_rank"], "Mismatched appointment")
                link["local_receipts"] = {"inner": word, "outer": opposite, "rank": u["service_rank"],
                                          "enrolled": [u["enrolled"], v["enrolled"]]}
            links.append(link)
        require(all(degree[i] == 3 for i in region), "Region excludes an exterior gateway")
        count = Counter((by_key[i]["report"][1], by_key[i]["report"][2]) for i in region)
        initial = [by_key[i]["report"][2] for i in region]
        for j, i in enumerate(region):
            if i in rows:
                require(initial[j] == rows[i]["initial_load"], "Central and source origin load differ")
        final = [rows[i]["settled_load"] if i in rows else None for i in region]
        strict_incident = []
        for origin in region:
            if origin not in rows:
                continue
            initial_stock = rows[origin]["initial_load"]
            current = initial_stock
            steps = sorted([g for g in rows[origin]["neighbors"] if g["service_rank"] is not None],
                           key=lambda g: g["service_rank"])
            for event in steps:
                word = event["service_receipt"]
                require(word & 3 == current, "Booked service disagrees with its observer's running stock")
                if word >> 4 == 1:
                    require(sorted([current, (word >> 2) & 3]) == [0, 2], "Strict exchange requires a vacant and doubled slot")
                    current = 1
                    strict_incident.append([origin, int(event["offset"]), event["service_rank"], word])
            require(current == rows[origin]["settled_load"], "Local application differs from the measured settled stock")
        seen = [v["local_receipts"] for v in links if v["local_receipts"] is not None]
        balance = None
        if len(seen) == len(links) and None not in final:
            outward = sum((r["inner"] & 3) - 1 for r in seen if r["inner"] >> 4 == 1)
            balance = {"outward_stock_units": outward, "observed_regional_change": sum(final) - sum(initial)}
            require(balance["observed_regional_change"] == -outward, "Outward contact and regional stock disagree")
        cuts.append({"hops": k, "region": region, "central_origin_word": initial, "settled_word": final,
                     "origin_class_entropy_bits": entropy(count.values()), "cut": links, "fully_read_cut_links": len(seen),
                     "mutually_enrolled_read": sum(all(v["enrolled"]) for v in seen),
                     "strict_read": sum(r["inner"] >> 4 == 1 for r in seen), "strict_incident_local_reads": strict_incident, "balance": balance})
    material = [[key, row["initial_load"], row["settled_load"], row["enrollment_mask"], row["service_ranks"],
                 row["service_receipts"], [[g["offset"], g["reverse_slot"], g["enrolled"], g["peer_enrolled"]]
                                            for g in row["neighbors"]]]
                for key, row in sorted(rows.items())]
    packed = json.dumps(material, separators=(",", ":"), allow_nan=False).encode()
    return {"native_material_and_gateway_rows_sha256": sha256(packed).hexdigest(), "cuts": cuts}, rows


def observe_transfer(cut, rows, rer):
    sys.path.insert(0, str(rer.resolve()))
    from model.candidate_laws.reciprocal_seam.v3.thermal_probes.work.work_probe import instrument, trial, exhaust

    raw = subprocess.check_output(["node", "tools/replay.mjs", "--board", "l202", "--id", str(TAG), "--contacts"], cwd=ROOT)
    events = [json.loads(line) for line in raw.splitlines()]
    footprint = next(v for v in events if v["event"] == "footprint")
    trace = next(v for v in events if v["event"] == "ordinary_services_by_endpoint")
    link = next(v for v in cut["cut"] if v["local_receipts"]["inner"] >> 4 == 1)
    evidence = link["local_receipts"]
    require(trace["coverage"] == "complete" and trace["later"] == [] and cut["strict_read"] == 1 and len(cut["strict_incident_local_reads"]) == 1 and
            evidence["inner"] == 18 and evidence["outer"] == 24, "Formation lacks an isolated complete terminal read")
    require(trace["formation"]["reciprocal"] and
            {r["endpoint_offset"] for r in trace["formation"]["endpoint_records"]} == {link["inner"], link["outer"]},
            "Catalogued formation differs from the boundary crossing")
    held, passed = cut["central_origin_word"], cut["settled_word"]
    differences = [i for i, (a, b) in enumerate(zip(held, passed, strict=True)) if a != b]
    require(len(differences) == 1 and cut["region"][differences[0]] == link["inner"] and
            held[differences[0]] == 2 and passed[differences[0]] == 1, "The inside endpoints change by more than the isolated crossing")
    require(footprint["readings"]["site_work_gaps"] == footprint["readings"]["bond_work_half_gaps"] == 1,
            "The catalogue's two local repair-work words changed")
    def journal(owner):
        row = rows[owner]
        measured = []
        for g in row["neighbors"]:
            if g["service_rank"] is None:
                continue
            peer = rows[int(g["offset"])]["neighbors"][g["reverse_slot"]]
            word, other = g["service_receipt"], peer["service_receipt"]
            require(g["enrolled"] and peer["enrolled"] and g["verified"] and g["service_rank"] == peer["service_rank"]
                    and (word & 3, word >> 2 & 3, word >> 4) == (other >> 2 & 3, other & 3, other >> 4),
                    "An incident weighed bond lacks a reciprocal local record")
            measured.append((g["service_rank"], int(g["offset"]), word & 3, word >> 2 & 3, word >> 4))
        return row["initial_load"], row["settled_load"], sorted(measured)

    energy = instrument(journal, (link["outer"], link["inner"]), evidence["rank"])
    result_folder = rer / "model/candidate_laws/reciprocal_seam/v3/thermal_probes/work"
    calibration = json.loads((result_folder / "results.json").read_bytes())["level202"]["early_trials"]["reference"]
    require(calibration["site"]["secondary_load_excited"] == calibration["bond"]["secondary_load_excited"] == 1,
            "Ordinary external work reference differs")
    meter = {m: {"executed": trial((0, 2), ["repair"], energy, m, initial=0),
                 "held": trial((0, 2), [], energy, m, initial=0)} for m in ("site", "bond")}
    require(meter["site"]["executed"]["net_gap_units"] == 1 and meter["bond"]["executed"]["net_gap_units"] == .5
            and meter["site"]["executed"]["secondary_load_excited"] == 1 and meter["bond"]["executed"]["secondary_load_excited"] == 0,
            "The separate secondary one-gap balance no longer distinguishes these two couplings")
    exact_checks = exhaust(energy, 2, ["repair"])
    word = lambda sequence: [sequence.count(i) for i in range(3)]
    return {"component_id": TAG, "rank": evidence["rank"], "sender_inside": link["inner"], "receiver_outside": link["outer"],
            "native_gateway_words": [evidence["inner"], evidence["outer"]], "later_appointments": trace["later"],
            "region_offsets": cut["region"], "held_preparation_word": held, "archived_repaired_word": passed,
            "held_counts": word(held), "repaired_counts": word(passed),
            "held_random_origin_entropy_bits": entropy(word(held)), "repaired_random_origin_entropy_bits": entropy(word(passed)),
            "site_work_gaps": footprint["readings"]["site_work_gaps"], "bond_work_half_gaps": footprint["readings"]["bond_work_half_gaps"],
            "work_apparatus": {"external_reference": calibration, "weight_on_this_appointment": meter,
                               "elementary_involution_energy_and_stock_checks": exact_checks,
                               "reference_sha256": sha256((result_folder / "results.json").read_bytes()).hexdigest(),
                               "instrument_sha256": sha256((result_folder / "work_probe.py").read_bytes()).hexdigest()},
            "catalogue_source_sha256": footprint["expanded_shard_sha256"], "replay_sha256": sha256(raw).hexdigest(),
            "physical_energy_transfer": None, "native_proper_volume": None, "native_proper_area": None}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--rer", type=Path, default=ROOT.parent / "reverse-engineering-reality")
    args = parser.parse_args()
    refs = (DATA / "volume-apertures.json").read_bytes()
    assembled = {key: source_board(key, value) for key, value in json.loads(refs)["boards"].items()}
    boards = {key: result[0] for key, result in assembled.items()}
    transfer = observe_transfer(boards["l202"]["cuts"][1], assembled["l202"][1], args.rer)
    out = {"schema": 1, "aperture_sha256": sha256(refs).hexdigest(), "boards": boards, "isolated_transfer": transfer}
    blob = (json.dumps(out, separators=(",", ":"), allow_nan=False) + "\n").encode()
    path = DATA / "volume-boundary-native.json"
    if args.verify:
        require(path.read_bytes() == blob, "Boundary archive differs from registered local recordings")
    else:
        path.write_bytes(blob)
    print(json.dumps({"sha256": sha256(blob).hexdigest(), "isolated": transfer}, indent=2))


if __name__ == "__main__":
    main()
