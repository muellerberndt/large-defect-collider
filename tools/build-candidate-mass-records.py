"""Package the named candidate readings and independent dust calibration for the player."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
RER_SUBDIR = "model/candidate_laws/reciprocal_seam/particles/defect_weighing"
CQG_SUBDIR = "research/hostile_response/source_geometry"
OUTPUT = ROOT / "docs/LSS/data/weighing/candidate-mass-balance.json"


def bundle(research, dust):
    sources = {}

    def load(folder, name, repo, prefix):
        raw = (folder / name).read_bytes()
        sources[name] = dict(repo=repo, path=f"{prefix}/{name}", sha256=hashlib.sha256(raw).hexdigest())
        if name.endswith(".gz"):
            raw = gzip.decompress(raw)
            sources[name]["uncompressed_sha256"] = hashlib.sha256(raw).hexdigest()
        return json.loads(raw)

    def rer(name):
        return load(research, name, "FloatingPragma/observer-patch-holography", RER_SUBDIR)

    law = ROOT.parent / "reverse-engineering-reality/model/candidate_laws/reciprocal_seam"
    def row_record(path):
        return load(law,path,"FloatingPragma/observer-patch-holography","model/candidate_laws/reciprocal_seam")
    recoil = row_record("openwave/row_02/recoil_aperture/readings.json")
    static_field = row_record("openwave/row_02/recoil_aperture/static-field.json")
    arrivals = row_record("openwave/row_26/tagged_mass_response/readings.json")
    rim_optics = row_record("openwave/row_26/tagged_mass_response/rim-optics.json")
    tagged_dir = "openwave/row_26/tagged_mass_response"
    clock_survey = row_record(f"{tagged_dir}/proper_ball/clock-survey.json")
    stress = row_record(f"{tagged_dir}/source_stress/readings.json")
    rim_reference = row_record(f"{tagged_dir}/source_stress/rim-reference.json")
    bystanders = row_record(f"{tagged_dir}/tidal_probe/readings.json")
    annulus = row_record(f"{tagged_dir}/annular_survey/readings.json")
    assert bystanders["manifest_sha256"] == stress["manifest_sha256"] == arrivals["manifest_sha256"]
    assert clock_survey["manifest_sha256"] == rim_reference["manifest_sha256"] == rim_optics["manifest_sha256"]
    census = rer("catalogue/register.json")
    transfer = rer("gravity/transfer.json")
    candidates = rer("catalogue/candidate_replay.json")
    collision = rer("groups/collision-load.json")
    pulse = rer("gravity/same-birth.json")
    gravity = rer("gravity/result.json")
    dust_clock = load(dust, "dust-clocks.json.gz", "muellerberndt/cqg-paper", CQG_SUBDIR)
    assert sources["dust-clocks.json.gz"]["uncompressed_sha256"] == gravity["source_hashes"]["dust-clocks.json.gz"]
    leads = []
    for lead in candidates["selected_lower_sources"]:
        gates = {arm: row["booked_link_flux_thirds"] for arm, row in lead["matched_one_gate"].items()}
        leads.append(dict(component=lead["component_id"], source=lead["source_row"], partner=lead["partner_row"],
                          receiver=lead["receiver_row"], charge=lead["source_settled_thirds"],
                          strictLinks=lead["strict_links"], gateFlux=gates))
    two = next(lead for lead in candidates["selected_lower_sources"] if "matched_two_gate" in lead)
    rim = candidates["selected_quark_rim"]
    assert rim_optics["component"] == rim["component_id"] and rim_optics["manifest_sha256"] == candidates["manifest_sha256"]
    panel = rim["matched_reservation"]
    routed = []
    for cut in collision["cuts"]:
        arms = [dict(phase=r["phase"], before=r["input_counts_receiver_source"], after=r["output_counts_receiver_source"])
                for r in cut["routed_load"] if r["receiver"] == "even" and r["phase"] in ("odd","held_positive","held_negative")]
        routed.append(dict(run=cut["provenance"]["run"], manifest=cut["provenance"]["manifest_sha256"],
                           face=cut["provenance"]["face_id"], enrolled=cut["bridge_enrolled"], arms=arms))
    partner = pulse["same_charge_neutral_partner_material_budget"]
    assert all(r["all_raw_source_and_receiver_traces_identical"] for r in partner["comparisons"].values())
    return dict(schema="ldc.candidate-mass-balance.v1", release=collision["release"], sources=list(sources.values()),
                census=[{k:v for k,v in cut.items() if k != "by_class"} | {"classCount":len(cut["by_class"])}
                        for cut in census],
                staticField=dict(bounds={label:case["surveys"][-1]["normalized_energy_bounds"]
                        for label,case in static_field["charging_contrasts"].items() if label.startswith("weak-")},
                        ratio=static_field["largest_to_smallest_electric_ratio_bounds"]),
                recoil=dict(manifest=recoil["manifest_sha256"], shots=recoil["shotsPerBank"], banks=recoil["banks"],
                            training=recoil["conditionalShell"]["trainingReadings"],
                            heldCounts={case["label"]:case["reads"]["word3"]["counts"][0] for case in recoil["cases"]}),
                arrivals=dict(manifest=arrivals["manifest_sha256"], order=arrivals["aperture_endpoint_order"],
                              shots=arrivals["shots_per_panel"], heldRelative=arrivals["held_relative_weighing"], arms={k:dict(budget=v["complete_material_energy"],
                                  counts=v["chamber"]["measurements"][0]["endpoint_counts"],
                                  exposure=v["chamber"]["measurements"][0]["exposure"]) for k,v in arrivals["variants"].items()}),
                catalogue=dict(run=candidates["run"], manifest=candidates["manifest_sha256"], leads=leads,
                               route=dict(component=two["component_id"], gates=two["matched_two_gate"])),
                rim=dict(component=rim["component_id"], paths=rim["path_charges_thirds"], links=rim["six_rim_edges"],
                         exit=panel["arms"], exitReceiver=panel["booked_receiver_row"]),
                rimOptics=dict(receivers=[ab[0] for ab in rim_optics["receiver_taps"]],
                        materialChange=rim_optics["complete_source_material_change"],
                        arms={k:dict(field=v["field_work_on_three_faces"],
                            traces={name:r["signed_trace_by_mark"] for name,r in v["comparisons"].items()})
                            for k,v in rim_optics["arms"].items()}),
                clockSurvey=dict(arms=clock_survey["arms"], controls=clock_survey["geometric_calibration"]["quadratic_controls"],
                                 shellGrid=[(row["shells"],row["three_disjoint"]) for row in
                                            clock_survey["geometric_calibration"]["monotone_clock_grids"]]),
                rimReference=rim_reference["bookings"],
                sourceStress=dict(owners=stress["energy_order_neutral_owners"], bonds=stress["compared_bonds"],
                                  exposure=stress["exposure"], copies=stress["copies_per_phase"],
                                  controls=stress["coherent_controls"], reference=stress["phase_sensitive_reference"]["comparisons"]),
                bystanders=dict(ports=bystanders["positive_charge_ports"], minus=bystanders["negative_charge_ports"],
                                arms=bystanders["source_arms"], energy=bystanders["complete_material_energy"],
                                held=bystanders["held"], geometry=bystanders["conformal_comparison"]),
                annulus=dict(reducedStations=annulus["reduced_station_labels"],
                             clockOriginsChecked=annulus["independent_clock_origins_tested"],
                             unresolvedStripRejected=annulus["unresolved_radial_strip_rejected"], target=annulus["target_annular_proper_volume_over_4pi"], inner=annulus["inner_areal_radius_standard"],
                             arms={name:dict(stations=record["bracketing_stations"], areas=record["fixed_volume_area_over_4pi"],
                                             volumes=[record["lower_rim_volume_over_4pi"],record["upper_rim_volume_over_4pi"]],
                                             reducedAreas=record["reduced_survey"]["fixed_volume_area_over_4pi"],
                                             rimRecords=[point for point in record["records"] if point["station"] in record["bracketing_stations"]])
                                   for name,record in annulus["arms"].items()}),
                collision=dict(shots=collision["shots_per_bank"], banks=collision["banks"], cuts=routed),
                probe=dict(run=pulse["run"],manifest=pulse["run_manifest_sha256"], chargedOwner=partner["fixed_lower_owner"],
                           partner=partner["neutral_partner_origin"], receiver=pulse["sender_receiver_local_taps"][1][0],
                           completeInitial=partner["complete_initial_contact_budget"], destinations=partner["comparisons"],
                           rawTraces=partner["raw_receiver_no_pulse_positive_opposite_delayed"]),
                dust=dict(gain=gravity["calibration_gain"], ordinary=gravity["ordinary_mass_standard"],
                          held=gravity["counted_mass_standards"]["held"],
                          exterior={name:raw["unequal"] for name,raw in dust_clock["readings"].items()},
                          interior=gravity["arms"]["held"]["interior_source_mass"],
                          increment=transfer["source_increment"],gainFromIncrement=transfer["gain_from_increment"],
                          reconstructedLoaded=transfer["augmented_mass"],externalControl=transfer["exterior"]["held"]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, default=ROOT.parent/"reverse-engineering-reality"/RER_SUBDIR)
    parser.add_argument("--dust-dir", type=Path, default=ROOT.parent/"cqg-paper"/CQG_SUBDIR)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    output = json.dumps(bundle(args.source_dir,args.dust_dir),separators=(",",":"),allow_nan=False)+"\n"
    if args.verify:
        if OUTPUT.read_text() != output:
            raise SystemExit("Packaged detector records differ from the source receipts.")
    else:
        OUTPUT.write_text(output)
    print(f"{len(output)} bytes · {hashlib.sha256(output.encode()).hexdigest()}")
