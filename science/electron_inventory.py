"""Reconcile original weak-branch observations and source-specific assays across the released collider."""

import argparse
import csv
import gzip
import hashlib
import json
import sys
from collections import Counter

import numpy as np

from archive_campaign import AXES, DEFAULT_DATA, Release, check_sql, read_traces, require


def branch(axis, bit):
    if axis != AXES.index("Z") or bit not in (0, 1):
        return "not_measured_in_Z"
    return "lower" if bit == 0 else "upper"


def geometry_rows(release, board, manifest):
    spec = manifest["boards"][board]
    raw = gzip.decompress(release.read(spec["descriptorDownload"]["file"]))
    require(hashlib.sha256(raw).hexdigest() == spec["descriptorsSHA256"], "Descriptor digest differs")
    dtype = np.dtype([tuple(v) for v in manifest["descriptorFields"]])
    rows = np.frombuffer(raw, dtype=dtype)
    require(len(rows) == spec["indexed"] and np.all(np.diff(rows["source"].astype(np.int64)) > 0),
            "Canonical source index differs")
    require(rows["predicate_mask"] == 2**len(manifest["predicateBits"]) - 1,
            "Source does not discharge the certified geometry predicate")
    return rows


def meter_rows(release, meta, board, traces):
    panels = {}
    statuses = {key: Counter() for key in ("candidate_interpretation", "physical_spin", "physical_colour")}
    for spec in meta["parts"]:
        if spec["board"] != board:
            continue
        with release.database(spec) as db:
            for field, histogram in statuses.items():
                for label, n in db.execute(f"SELECT {field}, count(*) FROM footprints GROUP BY {field}"):
                    histogram[str(label) if label is not None else "no_entry"] += n
            sql = """SELECT component_id, matched_meter_preparation, weak_angular_assay, meter_lower_Q, meter_lower_95_low,
                            meter_lower_95_high, meter_upper_Q, meter_upper_95_low, meter_upper_95_high,
                            triplet_upper_lower_branch, triplet_upper_upper_branch
                     FROM footprints WHERE matched_meter_preparation IS NOT NULL"""
            for component, mode, angle_assay, *values in db.execute(sql):
                [tag] = meta["panels"][f"{board}/{component}"]["metered_sources"]
                source, partner, receiver = tag["source_partner_receiver_offsets"]
                i = int(np.searchsorted(traces["source_offset"], source))
                row = traces[i]
                require((row["source_offset"], row["partner_offset"], row["receiver_offset"], row["record_id"])
                        == (source, partner, receiver, component), "Property meter keyed to another source")
                require(tag["archived_receiver_copy"] == row["incoming_byte"], "Property meter receipt differs")
                setting = tag["archived_command_and_analyzers"]
                require(setting[1:] == [AXES[row["active_axis"]], AXES[row["partner_axis"]]],
                        "Tagged readout axes differ")
                require(tag["archived_corrected_joint_word"] == row["corrected_active"] + 2*row["corrected_partner"],
                        "Tagged corrected joint record differs")
                require(source not in panels, "Duplicate matched property meter")
                panels[source] = {"component":component, "source":source, "partner":partner, "receiver":receiver,
                                  "archive":{"chart":tag["chart"], "trial":setting[0], "active_axis":setting[1],
                                             "partner_axis":setting[2], "corrected_active_bit":int(row["corrected_active"]),
                                             "corrected_partner_bit":int(row["corrected_partner"]),
                                             "active_Z_branch":branch(row["active_axis"], row["corrected_active"]),
                                             "partner_Z_branch":branch(row["partner_axis"], row["corrected_partner"]),
                                             "incoming_receiver_byte":int(row["incoming_byte"])},
                                  "weak_angular_assay":angle_assay,
                                  "preparation":mode, "lower_charge_and_95_interval":values[:3],
                                  "upper_charge_and_95_interval":values[3:6],
                                  "colour_triplet_limits_lower_and_upper":values[6:]}
    require(len(panels) == sum(p.startswith(board+"/") for p in meta["panels"]), "Tagged meter coverage differs")
    return panels, {field:dict(sorted(c.items())) for field,c in statuses.items()}


def add_assays(release, board, traces, panels):
    assay = {source:{"branch_conditioned_charge_colour"} for source in panels}
    def attach(source, partner, label):
        i = np.searchsorted(traces["source_offset"], source)
        require((traces[i]["source_offset"], traces[i]["partner_offset"]) == (source, partner),
                "Instrument source / partner does not match original formation")
        assay.setdefault(int(source), set()).add(label)
    for c in release.manifest("compact-cells.json")["cases"]:
        if c["board"] == board:
            f = c["formation"]
            attach(f["source_offset"], f["partner_offset"], "six_fixture_birth_energy_recoil_and_compact_conversion")
    for c in release.manifest("birth-herald-strata.json")["cases"]:
        if c["board"] == board:
            attach(c["source"], c["partner"], "stratified_birth_compact_conversion")
    if board == "l202":
        for name in ("birth-zero-exchange", "birth-vacancy-recoil", "birth-impulse"):
            result = release.manifest(name+".json")
            selected = traces[(traces["record_id"] == result["fixture"]) & (traces["class_id"] != 0)]
            source = release.manifest("compact-cells.json")
            fixture = next(c["formation"] for c in source["cases"]
                           if c["board"] == board and c["id"] == result["fixture"])
            require(np.count_nonzero(selected["source_offset"] == fixture["source_offset"]) == 1,
                    "Moving-source fixture differs")
            attach(fixture["source_offset"], fixture["partner_offset"], name)
    return assay


def outcome_summary(t, dispositions):
    result = {}
    for name in ("original_partner", "third_in_core", "exterior_participant", "unacquired", "passive_partner"):
        group = t[t["disposition"] == dispositions.index(name)]
        z = AXES.index("Z")
        left = (group["active_axis"] == z) & (group["corrected_active"] == 0)
        right = (group["partner_axis"] == z) & (group["corrected_partner"] == 0)
        known = (group["active_axis"] == z) | (group["partner_axis"] == z)
        upper = (group["active_axis"] == z) & (group["corrected_active"] == 1)
        upper_partner = (group["partner_axis"] == z) & (group["corrected_partner"] == 1)
        result[name] = {"sources":len(group), "active_lower":int(left.sum()), "active_upper":int(upper.sum()),
                        "partner_lower":int(right.sum()), "partner_upper":int(upper_partner.sum()),
                        "lower_at_either_endpoint":int((left|right).sum()),
                        "lower_at_both_endpoints":int((left&right).sum()),
                        "any_Z_endpoint_reading":int(known.sum()), "neither_endpoint_read_in_Z":int((~known).sum())}
    return result


def board_inventory(release, board, meta, replay, geometry, writer):
    desc = geometry_rows(release, board, geometry)
    complete, supplementary = read_traces(release, board, replay)
    sql = check_sql(release, board, meta, replay, complete, supplementary)
    identity = ["source_offset", "partner_offset", "disposition", "receiver_offset", "incoming_byte",
                "active_axis", "corrected_active", "partner_axis", "corrected_partner"]
    extra = np.sort(supplementary, order=["source_offset","record_id"])
    duplicate = extra["source_offset"][1:] == extra["source_offset"][:-1]
    require(extra[identity][1:][duplicate] == extra[identity][:-1][duplicate], "Supplemental aliases disagree")
    extras = extra[np.r_[True, ~duplicate]]
    joined = np.sort(np.concatenate((complete, extras)), order="source_offset")
    require(len(joined) == len(desc), "Source denominator differs")
    for field, descriptor in [("source_offset","source"), ("partner_offset","partner"),
                              ("formation_rank","rank"), ("seam_sign","birth_sign"), ("class_id","shape")]:
        require(joined[field] == desc[descriptor], "Canonical source identity / rank / shape differs")
    panels, foot_status = meter_rows(release, meta, board, joined)
    assays = add_assays(release, board, joined, panels)
    dispositions = replay["dispositions"]
    weak = {label:outcome_summary(rows, dispositions) for label,rows in
            [("complete_footprint",complete), ("supplemental",extras), ("all",joined)]}
    if writer:
        for row, descriptor in zip(joined, desc):
            s = int(row["source_offset"])
            recv = int(row["receiver_offset"])
            writer.writerow([board, s, int(row["partner_offset"]), int(row["formation_rank"]),
                             int(row["record_id"]) if row["class_id"] else "",
                             int(descriptor["source_core"]), int(descriptor["partner_core"]),
                             dispositions[int(row["disposition"])], recv if recv >= 0 else "",
                             branch(row["active_axis"], row["corrected_active"]),
                             branch(row["partner_axis"], row["corrected_partner"]),
                             ",".join(sorted(assays.get(s,()))), "unresolved"])
    return {"indexed_sources":len(joined), "complete_footprints":sql["footprints"],
            "complete_sources":len(complete), "supplemental_station_rows":len(supplementary),
            "supplemental_sources":len(extras), "source_descriptor_sha256":geometry["boards"][board]["descriptorsSHA256"],
            "weak_readings":weak, "footprint_database_statuses":foot_status,
            "source_specific_branch_conditioned_meters":list(panels.values()),
            "selected_assays_unique_sources":len(assays),
            "source_counts_by_selected_assay":dict(sorted(Counter(a for v in assays.values() for a in v).items()))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-rows", action="store_true",
                        help="emit one TSV row per distinct strict source instead of the JSON summary")
    parser.add_argument("--verify", action="store_true", help="rebuild and compare the saved JSON summary")
    args = parser.parse_args()
    if args.verify and args.source_rows:
        parser.error("Choose either the JSON verification or the per-source TSV.")
    writer = csv.writer(sys.stdout, delimiter="\t", lineterminator="\n") if args.source_rows else None
    if writer:
        writer.writerow(["board","source","partner","formation_rank","complete_footprint","source_in_core",
                         "partner_in_core","terminal_disposition","receiver","active_corrected_Z","partner_corrected_Z",
                         "selected_source_assays","electron_species_identification"])
    release = Release(DEFAULT_DATA)
    meta = release.manifest("catalogue/catalogue.json")
    replay = release.manifest("screen-replay/manifest.json")
    geometry = release.manifest("catalogue-birth-coverage.json")
    summary = {board:board_inventory(release,board,meta,replay,geometry,writer) for board in ("l13","l202")}
    if not writer:
        payload = {"boards":summary, "footprint_database_shards":len(meta["parts"]),
                   "distinct_strict_sources":sum(d["indexed_sources"] for d in summary.values()),
                   "electron_species_identification":"Unresolved for these records. Each native lower/upper refers to one booked analyzer. Eigenvalue of the registered code and an electron species identification are distinct measurements.",
                   "coverage":"original_partner and third_in_core have in-core participants. exterior_participant has an incomplete independent core witness. A source without a Z reading has an unresolved branch.",
                   "selected_assays":"Individually authenticated charge/colour panel, six-fixture and stratified collider birth conversions and the named moving-stock chain. Additional catalogue interventions are reported by their own instruments.",
                   "input_files_sha256":hashlib.sha256(json.dumps(release.files, sort_keys=True,
                                                                    separators=(",",":")).encode()).hexdigest()}
        encoded = json.dumps(payload, indent=2) + "\n"
        if args.verify:
            require((DEFAULT_DATA/"electron-inventory.json").read_bytes() == encoded.encode(),
                    "Saved inventory differs from the reconstructed source data")
            print(f"Verified {payload['distinct_strict_sources']:,} sources in {payload['footprint_database_shards']} footprint shards.")
        else:
            sys.stdout.write(encoded)


if __name__ == "__main__":
    main()
