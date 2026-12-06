"""Build digest-bound, compact player records from tracked Reciprocal Seam evidence.

Run with the RER numerical environment. JSON inputs are read at their named Git
revisions. The four executable comparisons are rerun against a clean checkout
of that revision. No published source is downloaded.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
LAW = "model/candidate_laws/reciprocal_seam/"
LINK = "https://github.com/FloatingPragma/observer-patch-holography/blob/"
# Number, experiment, actual preparation, interpretation, input, selected source fields.
# Source keys are retained in each export so an independent reader can reproduce it.
STUDIES = """1|Enclose a transferred charge|Level 202 · calibrated cuts and booked transfer|On the prepared lower branch, compare the same unit inside the source and then the receiver. The scope is the registered charge-preserving release.|openwave/row_01/lepton-cut.json|Source cut after formation (e/3)=outcomes.lower.after_formation.0.cut_charge_thirds;Source cut after delivery (e/3)=outcomes.lower.after_delivery.0.cut_charge_thirds;Receiver cut after delivery (e/3)=outcomes.lower.after_delivery.2.cut_charge_thirds;Enlarged receiver cut (e/3)=outcomes.lower.after_delivery.3.cut_charge_thirds|Electric-seam measurement
2|Compare two forward charge itineraries|Level 202 · commissioned charged echo|Two routes return the same charge and field to one owner. Intrinsic rest energy of a freely released electron still needs an independent weighing.|openwave/row_02/energy_exchange/charge-echo.json|Forward field steps=fiveTickEcho.commonForwardTicks;Two path lengths in hops=fiveTickEcho.traveledLinks;Common final station=fiveTickEcho.commonFinalMatterOwner;Terminal field records=fiveTickEcho.finalElectricAndMagneticBoth|Electric-seam measurement
3|Compare an electric clock with its field record|Declared early/late clock and electric field|Read the retained charge and compare early and late bookings on a declared chart. A physical rest-frequency calibration for a released particle remains open.|openwave/row_03/exchange_clock/field-feedback-readout.json|Charge in thirds=controls.lower_neg.charge_thirds;Early-to-late flux differences in thirds=controls.lower_neg.evolving_final_link_records_in_thirds.late_minus_early;Native measured phase rate=controls.lower_neg.deposited_rule_timing_phase.measured_signed_phase_rate;99% interval=controls.lower_neg.deposited_rule_timing_phase.rate_99pct_interval|Electric-seam measurement
4|Read the weak pair and its electric seam|Two native birth orientations · exact electric material law|The connected phase measurement tests persistence of the weak singlet through quiet service. A physical travelling particle and prospective OpenWave credit remain separate questions.|openwave/row_04/flux_phase.py|Joint X opposite probability=double_to_vacancy.joint.X.opposite;Phase-reversed X opposite probability=double_to_vacancy.phase_reversed.X.opposite;Unread-link X opposite probability=double_to_vacancy.material_only.X.opposite;Joint Z opposite probability=double_to_vacancy.joint.Z.opposite|Electric-seam measurement
5|Read a parked charge and its field|One-cell electric chart · fixed step and parked material|The receiver tests a transient magnetic contribution. A persistent intrinsic moment and Larmor response remain open.|openwave/row_05/stationary_source.py|Receiving ports=reader;First remote contrast (e)=first_remote_source_flux_contrast_in_e;Free waits=free_waits;Matter and collar contrast=sharp_material_and_collar_contrast|Electric-seam measurement
6|Compare internal weak axes|Level 202 · current electric acquisition|The original partners report independent terminal material signs. A spatial rotation of the same excitation is needed to identify spin.|runs/level202-r7904/signed-detector-summary.json|X cohort and opposite counts=formed_idle_equal_axis.X;Y cohort and opposite counts=formed_idle_equal_axis.Y;Z cohort and opposite counts=formed_idle_equal_axis.Z|Supporting comparison
7|Distinguish internal exchange from physical rotation|Level 202 · current electric acquisition|An antisymmetric prepared colour pair gives an odd internal exchange reading. A physical 2π rotation and identical-particle exchange under spatial transport need their own comparison.|openwave/row_12/electric-endpoint.json|Internal swap eigenvalue=fresh_delivered_pair.swap_eigenvalue;Odd exchange probability=fresh_delivered_pair.odd_swap_probability_from_delivered_amplitudes|Supporting comparison
8|Compare the signs of a strict transfer|Level 202 · current electric acquisition|First and second endpoints read opposite electric changes on one transfer. Identifying an independently created antiparticle and its annihilation requires additional records.|ldc:LSS/data/excitations/level202-r7904.json|First endpoint gaining 3 thirds=primary_flux.3.seams;First endpoint losing 3 thirds=primary_flux.-3.seams|Supporting comparison
10|Compare the upper weak branch|Level 202 · current electric acquisition|Upper and lower Z labels are recorded by named third receivers. No three-flavour propagation or oscillation phase is enrolled in this acquisition.|ldc:LSS/data/excitations/level202-r7904.json|Upper weak-Z deliveries=weak_branches.upper_z.deliveries;Lower weak-Z deliveries=weak_branches.lower_z.deliveries|Supporting comparison
11|Test whether the recorded face labels fix three generations|Level 202 · current electric acquisition|On an addressed three-formation face, calibrated controls with two or three distinct squared rates admit the same labels and flux. Identifying three masses requires same-carrier rest-energy or flavour measurements.|ldc:LSS/data/excitations/standard-model-map.json|Measured lead=target_groups.0.live_readout;Unresolved alternatives=target_groups.0.alternatives;Required family test=target_groups.0.needed|Supporting comparison
12|Read a delivered colour endpoint|Level 202 · supplied pair and booked separation|Compare the electric turn on two perimeters, its partner and a bypass. The package requests partial credit for a prepared endpoint. Native selection of that endpoint remains open.|openwave/row_12/electric-endpoint.json|Enclosing turn (e)=after_antisymmetric_pair.source_owner.signed_turns;Enlarged turn (e)=after_antisymmetric_pair.deformed_owner_cut.signed_turns;Partner turn (e)=after_antisymmetric_pair.partner_owner.signed_turns;Bypass turn (e)=after_antisymmetric_pair.bypass.signed_turns;Material charge estimate (e)=fresh_delivered_pair.readings.measured_charge;Simultaneous 99% radius (e)=fresh_delivered_pair.readings.charge_simultaneous_99_radius|Electric-seam measurement
13|Check the colour calibration for a trimer|Level 202 · current electric acquisition|The registered apparatus distinguishes an antisymmetric two-colour endpoint. A three-colour bound state and its breakup threshold need a separately prepared three-body measurement.|openwave/row_12/electric-endpoint.json|Prepared colour sites=fresh_delivered_pair.readings.colour_sites;Pair Casimir=fresh_delivered_pair.readings.measured_C2_from_swaps|Supporting comparison
14|Identify the proton–neutron ordering measurement|Level 202 · current electric acquisition|Calibrated rest energies and distinct proton and neutron assignments on the same native preparation remain unmeasured.|ldc:LSS/data/excitations/level202-r7904.json||Open measurement
15|Identify the composite mass measurement|Level 202 · current electric acquisition|A physical rest-energy scale for a freely formed hadron and an independent common-vacuum reference remain unmeasured.|ldc:LSS/data/excitations/level202-r7904.json||Open measurement
16|Identify the fission recoil measurement|Level 202 · current electric acquisition|A parent nucleus, its emitted fragment and a calibrated recoil-energy balance on the electric preparation remain unmeasured.|ldc:LSS/data/excitations/level202-r7904.json||Open measurement
17|Identify the nuclear excitation measurement|Level 202 · current electric acquisition|The reporting cuts have no identified nuclide with a withheld nuclear line and a measured halo radius.|ldc:LSS/data/excitations/level202-r7904.json||Open measurement
18|Compare a prepared colour endpoint|Level 202 · current electric acquisition|Colour centre, charge and internal exchange are measured on the controlled two-colour filling. These readings do not identify a strange meson or its decay.|openwave/row_12/electric-endpoint.json|Independent centre X and Y=fresh_delivered_pair.readings.independent_colour_centre_XY;Measured charge=fresh_delivered_pair.readings.measured_charge;Simultaneous 99% radius=fresh_delivered_pair.readings.charge_simultaneous_99_radius|Supporting comparison
19|Compare charge and breakup energy on a neutral cohort|Level 202 · commissioned three-cell chamber|The three prepared tags give zero net charge. The energy and connected-occupation bounds apply to this chamber. A freely stable neutral excitation with independently calibrated rest energy remains open.|openwave/row_13/tagged-composites.json|Enclosing charge in thirds=udd.total_charge_thirds;Mean chamber energy in exchange units=udd.source_mean;Independent breakup floor=udd.disconnected_or_independent_floor;Below-breakup probability lower bound=udd.subthreshold_spectral_weight_at_least|Supporting comparison
20|Measure the electrostatic probe|One-cell electric chart · time average and material control|The finite voltage readout tests the Green solution. A calibrated physical Coulomb strength and matter-side force remain open.|openwave/row_20/electrostatic.py|Exact static voltage contrast=static_voltage_contrast_in_seam_read_units;Time-averaged contrast=averaged_voltage_contrast_in_seam_read_units;Samples=averaging_samples;Quiet charge-transfer probability=quiet_charge_transfer_probability_both_heralds|Electric-seam measurement
21|Reverse the electric circulation|Level 202 birth chart · signed matched field preparations|The booked matter crossing writes current. Reversing the field alone leaves the ordinary material probe at its starting location. A calibrated inertial-frame comparison remains open.|openwave/row_21/reciprocity.py|Birth offsets=birth;Receiving seam=booked_receiving_seam;Ordinary charges after four steps (+)=records.+1/ordinary.after_four_face_steps.donor_source_receiver_charge_in_e;Booked charges after four steps (+)=records.+1/booked.after_four_face_steps.donor_source_receiver_charge_in_e|Electric-seam measurement
22|Separate endpoint charge from confinement|Level 202 · current electric acquisition|The enlarged and original electric contours agree on the transported charge. Confinement requires prospective work versus separation on identified colour endpoints.|openwave/row_12/electric-endpoint.json|Original enclosing turn=after_antisymmetric_pair.source_owner.signed_turns;Enlarged turn=after_antisymmetric_pair.deformed_owner_cut.signed_turns;Bypass turn=after_antisymmetric_pair.bypass.signed_turns|Supporting comparison
23|Read the signed port response|Level 202 · current electric acquisition|The single-chart raw and corrected responses have directly measured simultaneous lower rank bounds. The running coupling requires independently calibrated scales on the same comparison.|runs/level202-r7904/signed-detector-summary.json|Held signed trials=held_signed_trials;Most sampled chart=most_sampled_chart.chart;Corrected 95% rank lower bound=most_sampled_chart.arms.corrected.rank_lower_95;Raw 95% rank lower bound=most_sampled_chart.arms.raw.rank_lower_95|Supporting comparison
24|Check an occupied neutral product|Level 202 · current electric acquisition|The weak daughter chamber records the occupied neutral product on a registered Level 202 route. Its measurements cannot identify a muon decay or three tagged products.|ldc:LSS/data/openwave-wave/daughter-chamber.json|Charged birth service rank=route.birth_rank;Upper product charge in thirds=upper_charge_thirds;Shots per calibrated bond=shots_per_bond_and_setting|Supporting comparison
25|Identify the beta-decay products|Level 202 · current electric acquisition|The occupied neutral daughter is an available detector calibration. A neutron, proton, electron and handed antineutrino still need matched identity and decay records.|ldc:LSS/data/openwave-wave/daughter-chamber.json|Native chamber route=route.offsets;Upper product charge in thirds=upper_charge_thirds|Supporting comparison
26|Compare matched clock records across a source switch|Complete 80-observer sphere · pre-electric source comparison|The source switch changed nearby material transfers while the matched booked hands agreed. These readings need an independently weighed active source and a timed free probe for the inverse-square test.|openwave/row_26/exterior-source-probe.json|Observers in complete sphere=owners;Changed exterior transfers=experiments.single_source.sums.exterior_transfer_changes;Matched booked clocks=experiments.single_source.sums.exterior_matched_clocks;Changed exposures=experiments.single_source.sums.matched_exposure_changes|Supporting comparison
27|Find the booked hands on the electric pulse chart|Level 202 · three-face field chart, 14 owners|The archived booked hands used separate routes. The birth and remote work readings lack paired native timestamps. Redshift, optical delay and bending need calibrated comparisons on the same signal.|openwave/row_27/field-clock-endpoints.json|Birth edge=birth_edge;Work receiver=work_receiver;Owners with booked hands=owners_with_booked_hand;Owners with incoming comparison copies=owners_with_incoming_copy;Run manifest=manifest_sha256|Supporting comparison
28|Compare the native clock record with a curvature test|Level 202 · current electric acquisition|An observer can count productive journal versions. A measured proper period ratio and independently ranged shell area are needed on the same vacuum branch to infer a cosmological constant.|runs/level202-r7904/selected-journal-verification.json|Origins decoded=decoded_origins;Productive journal versions=productive_versions;Common earlier prefix=shared_earlier_prefix.through_version|Supporting comparison
29|Read a released electric pulse|Level 202 · 193 enrolled seams and 27 intact faces|Signed arrivals distinguish a field pulse from parked material. Two independent physical transverse channels and a calibrated invariant speed remain open.|openwave/row_29/finite-pulse.json|First receiver seam=level_202_slice.receivers.0.signed_seam;First nonzero step=level_202_slice.receivers.0.first_nonzero_step;Second receiver first nonzero step=level_202_slice.receivers.1.first_nonzero_step;Matter changed after release=level_202_slice.matter_changed_after_release;Electric rank at tested nonzero momentum=regular_tangent_modes.modes.1.propagating_electric_rank|Electric-seam measurement
31|Identify the hydrogen line measurement|Level 202 · current electric acquisition|A calibrated spatially bound hydrogen preparation and an independent spectral line remain unmeasured on the electric settlement.|ldc:LSS/data/excitations/level202-r7904.json||Open measurement"""


def select(obj, pointer):
    for key in pointer.split("."):
        obj = obj[int(key)] if isinstance(obj, list) else obj[key]
    return obj


def digest(data):
    return hashlib.sha256(data).hexdigest()


def build(repo, revision, python, checkout):
    git = ["git", "-C", str(repo)]
    commit = subprocess.check_output([*git, "rev-parse", revision], text=True).strip()
    entries, receipts = [], {}
    endpoint_source = None
    collider_revision = "767df8b4d8bbe863f585d885581b468e44541175"
    for line in STUDIES.splitlines():
        number, title, domain, scope, path, fields, standing = line.split("|")
        number = int(number)
        if path.startswith("ldc:"):
            source = "docs/" + path.removeprefix("ldc:")
            source_revision = collider_revision
            blob = subprocess.check_output(["git", "-C", str(ROOT), "show", f"{source_revision}:{source}"])
            url = f"https://github.com/muellerberndt/large-defect-collider/blob/{source_revision}/{source}"
        else:
            source = LAW + path
            source_revision = commit
            blob = subprocess.check_output([*git, "show", f"{source_revision}:{source}"])
            url = f"{LINK}{source_revision}/{source}"
        upstream_digest = digest(blob)
        if path == "openwave/row_12/electric-endpoint.json":
            # Project the current electric experiment and its geometric inputs. The
            # source document also contains a separate superseded material-only panel.
            endpoint = json.loads(blob)
            for key in ("archived_held_pair", "quark_records_sha256"):
                endpoint.pop(key, None)
            endpoint_source = (json.dumps(endpoint, ensure_ascii=False, indent=2) + "\n").encode()
            blob = endpoint_source
            url = "https://ldc.floatingpragma.ai/LSS/data/openwave-evidence/row-12-source.json"
        if path.endswith(".py"):
            example = subprocess.check_output(
                [str(python), "-B", "-m", source.removesuffix(".py").replace("/", ".")], cwd=checkout
            )
            record = json.loads(example)
        else:
            record = json.loads(blob)
        observations = []
        for field in (fields.split(";") if fields else []):
            label, pointer = field.split("=", 1)
            value = select(record, pointer)
            if len(json.dumps(value)) > 700:
                raise ValueError(f"Unbounded display field on row {number}: {pointer}")
            observations.append({"label": label, "pointer": pointer, "value": value})
        receipt = {"source": source, "sourceRevision": source_revision, "sourceURL": url, "sha256": digest(blob), "upstream_sha256": upstream_digest, "standing": standing, "readings": observations}
        if number == 12:
            receipt["preparation"] = {key: record[key] for key in (
                "booked_routes", "neutral_reference_colours", "neutral_reference_lower_weak",
                "target_ports", "region_ports")}
            regions = ["source_owner", "deformed_owner_cut", "partner_owner", "both_owners", "bypass"]
            receipt["perimeters"] = {
                region: record["after_antisymmetric_pair"][region]["outward_inward_thirds"] for region in regions
            }
        receipts[str(number)] = receipt
        entries.append({"row": number, "title": title, "domain": domain, "scope": scope,
                        "receiptURL": url, "standing": standing})
    if sorted(receipts, key=int) != [str(i) for i in range(1, 32) if i not in (9, 30)]:
        raise ValueError("Incomplete row coverage")
    packet = (json.dumps({"law": "Reciprocal Seam", "revision": commit, "release": "20261203-electric-seams-v1", "records": receipts},
                         ensure_ascii=False, indent=2) + "\n").encode()
    return packet, entries, endpoint_source


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=ROOT.parent / "reverse-engineering-reality")
    parser.add_argument("--revision", default="57c18a7c0883645039afec08b8c854b7ba29caff",
                        help="Reviewed RER revision for electric preparations and current native measurements.")
    parser.add_argument("--check", action="store_true", help="Rebuild in memory and compare every shipped output.")
    args = parser.parse_args()
    repo = args.repo.resolve()
    revision = subprocess.check_output(["git", "-C", str(repo), "rev-parse", args.revision], text=True).strip()
    with tempfile.TemporaryDirectory() as temp:
        sources = [":(glob)model/**/*.py", ":(glob)tools/**/*.py", LAW + "openwave/row_01/closed_cut/results.json"]
        with subprocess.Popen(["git", "-C", str(repo), "archive", revision, *sources],
                              stdout=subprocess.PIPE) as archive:
            subprocess.run(["tar", "-xf", "-", "-C", temp], stdin=archive.stdout, check=True)
            if archive.wait():
                raise RuntimeError("Could not extract the pinned law and its executable comparisons")
        packet, entries, endpoint_source = build(repo, revision, Path(sys.executable), temp)
    directory = ROOT / "docs/LSS/data/openwave-evidence"
    index = ("// Generated by tools/export-openwave-evidence.py.\n"
             f"export const packetDigest = '{digest(packet)}';\n"
             "export const rowIndex = " + json.dumps(entries, ensure_ascii=False, indent=2) + ";\n")
    outputs = {directory / "records.json": packet, directory / "row-12-source.json": endpoint_source,
               ROOT / "docs/LSS/openwave-row-index.js": index.encode()}
    if args.check:
        for path, data in outputs.items():
            if not path.is_file() or path.read_bytes() != data:
                raise SystemExit(f"Shipped output differs from pinned reconstruction: {path}")
        print(f"Verified all {len(entries)} research entries and their three shipped outputs.")
    else:
        directory.mkdir(parents=True, exist_ok=True)
        for path, data in outputs.items():
            path.write_bytes(data)
