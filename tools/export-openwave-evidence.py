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
STUDIES = """
1|Enclose a transferred charge|Level 202 · calibrated cuts and booked transfer|On the prepared lower branch, compare the same unit inside the source and then the receiver. The scope is the registered charge-preserving release.|openwave/row_01/lepton-cut.json|Source cut after formation (e/3)=outcomes.lower.after_formation.0.cut_charge_thirds;Source cut after delivery (e/3)=outcomes.lower.after_delivery.0.cut_charge_thirds;Receiver cut after delivery (e/3)=outcomes.lower.after_delivery.2.cut_charge_thirds;Enlarged receiver cut (e/3)=outcomes.lower.after_delivery.3.cut_charge_thirds
2|Weigh two held preparations|Compact apparatus on registered material ports|One energy anchor predicts a reading on two held preparations. Intrinsic rest energy of a freely released electron candidate remains open.|openwave/row_02/defect_comparison/electron_decision/ow02.json|Assigned single anchor (keV)=anchor_keV_assigned_once;Predicted two-copy energy (keV)=exact_predicted_joint_keV;Withheld reading at exact single anchor (keV)=joint_keV_using_exact_single;Joint 99% interval at exact anchor (keV)=joint_99_using_exact_single;Withheld reading at measured single anchor (keV)=joint_keV_using_measured_single;Joint 99% interval at measured anchor (keV)=joint_99_using_measured_single
3|Read the local clock fringe|Commissioned clocks on registered Level 202 ports|Compare the local hands with the ordinary quiet fringe. Identifying a free particle clock and its rest energy remains open.|openwave/row_03/local_clock_fringe/results.json|Commissioned local exposures=arms.ordinary_quiet.0.commissioned_local_exposures;Inferred local exposures=arms.ordinary_quiet.0.exposures_inferred_from_two_local_hands;Measured fringe cosine and sine=arms.ordinary_quiet.0.fringe_cosine_and_sine;Simulated shots per setting=shots_per_setting
4|Read the weak pair and its electric seam|Two native birth orientations · exact electric material law|The connected phase measurement tests persistence of the weak singlet through quiet service. A physical travelling particle and prospective OpenWave credit remain separate questions.|openwave/row_04/flux_phase.py|Joint X opposite probability=double_to_vacancy.joint.X.opposite;Phase-reversed X opposite probability=double_to_vacancy.phase_reversed.X.opposite;Unread-link X opposite probability=double_to_vacancy.material_only.X.opposite;Joint Z opposite probability=double_to_vacancy.joint.Z.opposite
5|Read a parked charge and its field|One-cell electric chart · fixed step and parked material|The receiver tests a transient magnetic contribution. A persistent intrinsic moment and Larmor response remain open.|openwave/row_05/stationary_source.py|Receiving ports=reader;First remote contrast (e)=first_remote_source_flux_contrast_in_e;Free waits=free_waits;Matter and collar contrast=sharp_material_and_collar_contrast
6|Turn the weak analyser|Level 202 port chart · supplied weak rotation|Compare a weak-index rotation with the spatial spin-half prediction. The analyser comparison alone does not assign angular momentum to a free particle.|openwave/row_02/defect_comparison/electron_decision/spin_measurement/weak-lift.json|Material rotation per turn (degrees)=material_angle_degrees_per_turn;Weak analyser rotation per turn (degrees)=weak_analyzer_angle_degrees_per_turn;Measured flip ratio=fixed_analyzer_simulated_ratio;Joint 99% interval=ratio_interval_joint_99
7|Interfere a registered port rotation|Level 202 · controlled receiver permutation|A controlled rotation of the prepared receiver code supplies a phase control. Establishing fermionic exchange and the physical double cover remains open.|openwave/row_02/defect_comparison/electron_decision/spin_measurement/transport.json|Receiver offset=receiver_cell;Rotation (degrees)=native_receiver_rotation_of_balanced_code.panels.0.turn_degrees;Prepared encoding=native_receiver_rotation_of_balanced_code.panels.0.encoding;Code survival interval=native_receiver_rotation_of_balanced_code.panels.0.min_max_code_survival_over_all_qubit_states
8|Test a conjugate release|Level 202 formation chart · separately powered guides|The guide can test complete remote arrival of a prepared positive conjugate. A radiative annihilation event and its energy budget remain open.|particles/standard_model/conjugate-release.json|Formation rank=birth.formation_rank;Source offset=birth.source_offset;Complete arrivals with held gateway=guides.minimal.positive_three_colours_and_upper.complete_arrivals_with_held_gateway;Complete arrivals with empty source=guides.minimal.positive_three_colours_and_upper.complete_arrivals_with_empty_source
10|Check the weak flavour reader|Prepared weak-port references on registered fixtures|A weak doublet reader is available. The records provide no three-flavour oscillation or PMNS measurement.|particles/standard_model/weak-partners.json|Shots per setting=shots_per_setting;Maximum difference from the one-stock formula=max_abs_difference_from_one_stock_formula;Joint 99% absolute error per setting=per_setting_simultaneous_99_absolute_error_bound
11|Compare composite guide inertias|Uniform guide · exact infinite-chain comparison|Compare independently calculated inertias for symmetric preparations. Identifying three released charged leptons requires a common rest-energy reading.|particles/standard_model/independent-composite-check.json|One-stock inertia=infinite_chain_inertias.symmetric_powers.0;Symmetric pair inertia=infinite_chain_inertias.symmetric_powers.1;Symmetric triple inertia=infinite_chain_inertias.symmetric_powers.2;Antisymmetric pair inertia=infinite_chain_inertias.antisymmetric_pair
12|Read a delivered colour endpoint|Level 202 · supplied pair and booked separation|Compare the electric turn on two perimeters, its partner and a bypass. The package requests partial credit for a prepared endpoint. Native selection of that endpoint remains open.|openwave/row_12/electric-endpoint.json|Enclosing turn (e)=after_antisymmetric_pair.source_owner.signed_turns;Enlarged turn (e)=after_antisymmetric_pair.deformed_owner_cut.signed_turns;Partner turn (e)=after_antisymmetric_pair.partner_owner.signed_turns;Bypass turn (e)=after_antisymmetric_pair.bypass.signed_turns;Material charge estimate (e)=fresh_delivered_pair.readings.measured_charge;Simultaneous 99% radius (e)=fresh_delivered_pair.readings.charge_simultaneous_99_radius
13|Compare a colour trimer with its breakup threshold|Prepared colour chambers on registered formation fixtures|The below-threshold singlet is a chamber binding result. A freely released proton or neutron with identified constituents remains open.|particles/colour-binding.json|Pair plus single floor=generic_2_plus_1_floor;Three separated singles floor=three_separate_singles_floor;Lower bound on singlet weight below 104=singlet_triangle_weight_below_104_lower_bound
14|Compare composite energy ordering|Registered compact colour spectroscopy guide|Compare two prepared colour classes with one shared energy calibration. Identifying proton and neutron branches and their charge profiles remains open.|particles/standard_model/quark-spectroscopy.json|Down to up singlet energy ratio=comparison.singlet.whole_energy_ratio_down_over_up.read_ratio;Joint 99% interval=comparison.singlet.whole_energy_ratio_down_over_up.joint_99_interval;Down minus up readout=comparison.singlet.read_difference
15|Read the composite energy scale|Registered compact colour spectroscopy guide|These are whole-assembly energies in exchange units. Calibrated proton and neutron rest masses remain open.|particles/standard_model/quark-spectroscopy.json|Vacuum energy=panels.vacuum.energy_estimate;Up singlet energy=panels.up_singlet.energy_estimate;Down singlet energy=panels.down_singlet.energy_estimate;Simultaneous 99% energy radius=simultaneous_99_energy_radius
16|Measure support recoil|Prepared ring guide and mounted support|The measured recoil is an apparatus control. Binding and quadrupole of an identified proton–neutron pair remain open.|particles/standard_model/support-recoil.json|Guide length=panels.0.ring_length;Mounted side port=panels.0.archived_side_port;Measured sine guide change=panels.0.fixed_contact_balance_at_signed_bin_3.measured_sine_guide_change;Copies per bank=copies_per_bank
17|Test the timing reference for nuclear levels|Level 202 · registered material hand on held reference|This is a timing prerequisite. No identified nuclide, excited nuclear level or halo radius was measured in this comparison.|clocks/stock-spectroscopy.json|Source preparations=groups.4.acquired_sources;Registered hand rate=groups.4.fitted_on_registered_clock_branch;Rates surviving the calibrated read=groups.4.surviving_intervals_over_alias_period
18|Distinguish prepared colour channels|Colour filling and symmetry meter|The pointer distinguishes prepared colour sectors. A tagged strange meson and its free decay remain open.|particles/standard_model/quark-channels.json|Prepared colours=repeated_source_colour_control.different_prepared_colours;Antisymmetric clicks=repeated_source_colour_control.antisymmetric_clicks;Prepared trials=repeated_source_colour_control.shots;Common charge readout (e)=repeated_source_colour_control.common_charge_readout
19|Compare driven work with resting excess|Level 1 · 80-owner native sphere and supplied work meter|Driven work depends on the overlap preparation. The tested undriven site assignment has zero excess. A stable, independently weighed dark source remains open.|openwave/row_19/connected-work.json|Owner count=observers;Driven work difference (apparatus gaps)=reverse_stroke_cost_in_apparatus_gaps.difference;Undriven site-energy difference (gaps)=undriven_site_assignment_in_gaps.difference;Local source reader=source_word_reader
20|Measure the electrostatic probe|One-cell electric chart · time average and material control|The finite voltage readout tests the Green solution. A calibrated physical Coulomb strength and matter-side force remain open.|openwave/row_20/electrostatic.py|Exact static voltage contrast=static_voltage_contrast_in_seam_read_units;Time-averaged contrast=averaged_voltage_contrast_in_seam_read_units;Samples=averaging_samples;Quiet charge-transfer probability=quiet_charge_transfer_probability_both_heralds
21|Reverse the electric circulation|Level 202 birth chart · signed matched field preparations|The booked matter crossing writes current. Reversing the field alone leaves the ordinary material probe at its starting location. A calibrated inertial-frame comparison remains open.|openwave/row_21/reciprocity.py|Birth offsets=birth;Receiving seam=booked_receiving_seam;Ordinary charges after four steps (+)=records.+1/ordinary.after_four_face_steps.donor_source_receiver_charge_in_e;Booked charges after four steps (+)=records.+1/booked.after_four_face_steps.donor_source_receiver_charge_in_e
22|Compare colour binding controls|Prepared finite trimer chamber|The threshold is a binding calibration. Determining confinement requires a separation-dependent work measurement on identified endpoints.|particles/colour-binding.json|Colour charge unit=local_Q_per_colour;Separated pair and single floor=generic_2_plus_1_floor;Simulated shots per seam=shots_per_seam
23|Calibrate visible port directions|Finite gauge-current apparatus|The local current rank calibrates the reader. A running coupling requires a matched measurement at independently established probe scales.|particles/standard_model/forcing-audit.json|Rank on the five-stock code=ranks.common_five_stock_rank;Rank including vacancy and double=ranks.lift_to_vacancy_single_and_double_rank;Simulated shots per lane=shots_per_lane;Joint 99% difference allowance=joint_99_percent_difference_bound
24|Check the charged and neutral product meter|Strict repair at a registered Level 202 formation|These product charge records calibrate the decay detector. A muon-tagged decay with three identified products remains open.|openwave/row_25/entropy-control.json|Selected birth offsets=births.0.offsets_candidate_partner;Formation loads=births.0.formation_loads;Ordered joint charge-axis probabilities=births.0.native_unheralded_pair.Z_joint
25|Substitute a charged spectator at birth|Level 202 birth and separately prepared spectator|The substitute preparation yields charge reports compatible with a three-product ledger. The ledger does not identify a neutron conversion or a handed antineutrino.|openwave/row_25/entropy-control.json|Formation offsets=births.0.offsets_candidate_partner;Load contrast=births.0.formation_loads;Opposite X signs before randomisation=births.0.native_unheralded_pair.X_opposite_probability;Local apparatus weight change (gaps)=births.0.native_unheralded_pair.mean_weight_change_in_apparatus_gaps
26|Switch a source and read exterior probes|Level 1 · 80-owner matched sphere preparations|Compare third-party receivers under a source switch and an independent enrolment control. Proper acceleration and active mass remain open.|openwave/row_26/exterior-source-probe.json|Third-party receipts=experiments.single_source.sums.third_party_receipts;Changed third-party receipts=experiments.single_source.sums.third_party_changed;Positive-control changed routes=positive_enrollment_control.changed_route
27|Read exterior material rays|Level 1 · fixed source and registered receivers|The matched rays test a source-dependent word change. A calibrated relativistic delay, deflection or redshift remains open.|openwave/row_27/material-rays.json|Four-arm ray settings=four_arm_ray_settings;Ray settings with a changed word=four_arm_ray_settings_with_a_changed_word;Signed-pulse controls=signed_pulse_controls.pairs;Changed signed-pulse controls=signed_pulse_controls.changed
28|Compare the beacon clock and shell area|Level 202 central journal · separate booked timing panel|The observed clock ratio is consistent with unity. Proper shell area and applicability of the vacuum de Sitter branch govern the inference of Λ.|openwave/row_28/clock-curvature-test.json|Last central journal version=last_central_journal_version;Seven-mark phase ratio=preselected_beacon_7_mark_measured_phase_ratio;Joint 99% ratio interval=preselected_beacon_7_mark_ratio_joint_99;Independently measured proper shell area=independently_measured_proper_shell_area
29|Read a released electric pulse|Level 202 · 193 enrolled seams and 27 intact faces|Signed arrivals distinguish a field pulse from parked material. Two independent physical transverse channels and a calibrated invariant speed remain open.|openwave/row_29/finite-pulse.json|First receiver seam=level_202_slice.receivers.0.signed_seam;First nonzero step=level_202_slice.receivers.0.first_nonzero_step;Second receiver first nonzero step=level_202_slice.receivers.1.first_nonzero_step;Matter changed after release=level_202_slice.matter_changed_after_release;Electric rank at tested nonzero momentum=regular_tangent_modes.modes.1.propagating_electric_rank
31|Compare a reference hand with a formed weak pair|Level 202 material clocks on held and formed ensembles|These observer readings test a frequency reference. No hydrogen spectrum or independently identified atomic bound state was measured here.|clocks/stock-spectroscopy.json|Held-reference fitted rate=groups.4.fitted_on_registered_clock_branch;Formed-pair fitted rate=groups.6.fitted_on_registered_clock_branch;Formed-pair rate intervals=groups.6.surviving_intervals_over_alias_period
""".strip()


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
    for line in STUDIES.splitlines():
        number, title, domain, scope, path, fields = line.split("|")
        number = int(number)
        source = LAW + path
        source_revision = "381dc4568bd4ca9145bd52b30257887e1551d15a" if number == 12 else commit
        blob = subprocess.check_output([*git, "show", f"{source_revision}:{source}"])
        url = f"{LINK}{source_revision}/{source}"
        if number == 12:
            # Preserve the whole two-thirds endpoint receipt served by this player.
            endpoint_source = blob
            url = "https://ldc.floatingpragma.ai/LSS/data/openwave-evidence/row-12-source.json"
        if path.endswith(".py"):
            example = subprocess.check_output(
                [str(python), "-B", "-m", source.removesuffix(".py").replace("/", ".")], cwd=checkout
            )
            record = json.loads(example)
        else:
            record = json.loads(blob)
        observations = []
        for field in fields.split(";"):
            label, pointer = field.split("=", 1)
            value = select(record, pointer)
            if len(json.dumps(value)) > 700:
                raise ValueError(f"Unbounded display field on row {number}: {pointer}")
            observations.append({"label": label, "pointer": pointer, "value": value})
        receipt = {"source": source, "sourceRevision": source_revision, "sourceURL": url, "sha256": digest(blob), "readings": observations}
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
                        "receiptURL": url})
    if sorted(receipts, key=int) != [str(i) for i in range(1, 32) if i not in (9, 30)]:
        raise ValueError("Incomplete row coverage")
    packet = (json.dumps({"law": "Reciprocal Seam", "revision": commit, "records": receipts},
                         ensure_ascii=False, indent=2) + "\n").encode()
    return packet, entries, endpoint_source


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=ROOT.parent / "reverse-engineering-reality")
    parser.add_argument("--revision", default="0ef8df799388c62afa034f02be789f2d15de358b",
                        help="RER revision for the baseline evidence. The Row 12 packet retains its own immutable revision.")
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
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "records.json").write_bytes(packet)
    (directory / "row-12-source.json").write_bytes(endpoint_source)
    index = (ROOT / "docs/LSS/openwave-row-index.js")
    index.write_text("// Generated by tools/export-openwave-evidence.py.\n"
                     f"export const packetDigest = '{digest(packet)}';\n"
                     "export const rowIndex = " + json.dumps(entries, ensure_ascii=False, indent=2) + ";\n")
