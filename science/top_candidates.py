"""Rank catalogue-linked preparations using observer evidence and matched controls."""

import argparse
from collections import Counter
import json
from math import cos, pi, sin

from archive_campaign import DEFAULT_DATA, ROOT, Release, file_hash

OUT = ROOT / "docs/data/top-candidates.json"
MODEL = (
    ROOT.parent / "reverse-engineering-reality/model/candidate_laws/reciprocal_seam/v3"
)
COMMON = ("l202", 4293383343)
LEVEL13 = ("l13", 3006006)
NEUTRAL = ("l202", 4826270652)
ELECTRIC = ("l202", 4290827250)


def catalogue(release, anchors):
    index = release.manifest("catalogue/catalogue.json")
    coverage, selected = {}, {}
    for spec in index["parts"]:
        board = spec["board"]
        stats = coverage.setdefault(board, {
            "shards": 0, "footprints": 0, "readout_groups": Counter(),
            "candidate_interpretations": Counter(), "spin_statuses": Counter(),
        })
        stats["shards"] += 1
        with release.database(spec) as db:
            for group, candidate, spin, count in db.execute(
                "SELECT readout_group, candidate_interpretation, physical_spin, count(*) "
                "FROM footprints GROUP BY 1, 2, 3"
            ):
                stats["readout_groups"][group or "unrecorded"] += count
                stats["candidate_interpretations"][candidate or "unrecorded"] += count
                stats["spin_statuses"][spin or "unrecorded"] += count
                stats["footprints"] += count
            for key in anchors:
                target_board, component = key
                if target_board != board or not spec["first"] <= component <= spec["last"]:
                    continue
                query = db.execute(
                    "SELECT shape, edges, faces, readout_group, third_receipts, "
                    "candidate_interpretation, physical_spin, anchor_offset "
                    "FROM footprints WHERE component_id=?", (component,)
                )
                (values,) = query.fetchall()
                selected[key] = dict(zip((col[0] for col in query.description), values, strict=True))
    assert selected.keys() == set(anchors)
    assert sum(x["footprints"] for x in coverage.values()) == 568153
    assert sum(x["shards"] for x in coverage.values()) == len(index["parts"])
    return coverage, selected


def panel_key(panel):
    return panel["board"], panel["birth"]["component_id"]


def source_id(book):
    return book["component_id"], book["source_offset"], book["partner_offset"]


def from_meter(row):
    return row["component"], row["source"], row["partner"]


def make_leads(data, reference):
    inventory = data("electron-inventory")
    signed = {"lower": [], "upper": []}
    for board, summary in inventory["boards"].items():
        for row in summary["source_specific_branch_conditioned_meters"]:
            signed[row["archive"]["active_Z_branch"]].append((board, row))
    assert {sign: len(rows) for sign, rows in signed.items()} == {"lower": 7, "upper": 9}
    level202 = {sign: [(board, row) for board, row in rows if board == "l202"]
                for sign, rows in signed.items()}
    assert {sign: len(rows) for sign, rows in level202.items()} == {"lower": 4, "upper": 5}
    motion = data("source-family-test")
    assert motion["added_free_release_exposure"] > 0
    motion_detail = data("birth-relative-motion")
    current = data("received-current")["boards"]
    exchange = data("source-dressed-exchange")["booking"]
    discriminator_joins = {}
    for board, row in signed["lower"]:
        stations = [row["source"], row["partner"], row["receiver"]]
        joined = []
        if motion["fixture"] == row["component"] and motion["original_receiver"][0] == row["receiver"]:
            joined.append("Tagged guide release and signed current")
        if motion_detail["fixture"] == row["component"] and joined:
            joined.append("Independent fixed-frame and moving-frame comparison")
        if current[board]["component"] == row["component"] and current[board]["source_partner_receiver"] == stations:
            joined.append("Received electric-current comparison")
        if exchange["component"] == row["component"] and exchange["original_material_booking_source_partner_receiver"] == stations:
            joined.append("Source-collar exchange control")
        discriminator_joins[(board, row["component"])] = joined
    # Prioritize a guide release connected to the original receiver over
    # a count of interventions that test distinct replacement preparations.
    scores = {
        key: ("Tagged guide release and signed current" in assays, key[0] == "l202", len(assays))
        for key, assays in discriminator_joins.items()
    }
    (charged_key,) = [key for key, score in scores.items() if score == max(scores.values())]
    assert charged_key == COMMON
    charged = next(row for board, row in signed["lower"] if (board, row["component"]) == charged_key)
    pair_clocks = reference("particles/standard_model/pair-clock-motion.json")["panels"]
    phase_gaps = sum(p["resolved_positive_changes_at_nonzero_momentum"] for p in pair_clocks)
    assert phase_gaps == 12
    upper = data("lepton-candidates")["upper_receipt_with_charge_and_matching_nonzero_contour_sums"]
    neutral = next(row for board, row in signed["upper"] if (board, row["component"]) == NEUTRAL)
    assert (neutral["source"], neutral["partner"], neutral["receiver"]) == (
        upper["source"], upper["birth_partner"], upper["third_receiver"]
    )
    assert source_id(data("balanced-conjugates")["birth"]) == from_meter(charged)
    assert source_id(data("conjugate-release")["birth"]) == from_meter(charged)

    bosons = data("boson-candidates")
    optical = reference("observer_tests/photon/carrier-sidebands.json")
    electric_routes = {
        (p["board"], p["fixture"]) for p in optical["panels"]
    } & {(board, p["component"]) for board,p in current.items()}
    assert electric_routes == {ELECTRIC}
    assert any(
        (p["board"], p["fixture"], p["size"]) == (*ELECTRIC, 24)
        and p["ports"][0]["station"] == current["l202"]["source_partner_receiver"][0]
        for p in optical["panels"]
    )
    stiffness = reference("observer_tests/scalar/electroweak-stiffness.json")
    gluon = stiffness["remote_colour_comparisons"]
    assert all(
        r["colour_turn_transfer"]["excess_Q_over_hold"] == 0
        and r["colour_turn_transfer"]["stacked_exact_rank"] == 8 for r in gluon
    )
    assert COMMON in {panel_key(r) for r in gluon}
    (weak,) = [
        r for r in bosons["mobile_source_receivers"]
        if panel_key(r) == COMMON and r["compact_basis_member"] == 0
    ]
    assert source_id(weak["birth"]) == from_meter(charged)
    assert weak["above_training_threshold"]["marked_scalar_exchange"]
    assert not weak["above_training_threshold"]["uniform_radial_release"]
    (z,) = [
        r for r in stiffness["weak_pair_comparisons"]
        if r["prepared_pair"] == "one_upper_balanced_plus" and r["supplied_gprime_over_g"] == 1.0
    ]
    assert z["probes"]["Q"]["odd_counts"] == [0, 0, 0]
    assert z["probes"]["neutral_orthogonal"]["odd_counts"][1] == 0

    leads = {}

    def add(slug, status, choice, anchor, match, comparison, next_reading, *sources):
        leads[slug] = {
            "status": status, "choice": choice, "anchor": anchor,
            "reason": match, "control": comparison, "discriminator": next_reading,
            "sources": [{"label": label, "href": href} for label, href in sources],
        }

    add("charged-leptons", "Archived lepton-like tag",
        "Lower weak stock from the strict repair at station 1,431,127,786", COMMON,
        "This booking has the original lower receipt, matched charge and colour readouts, independent guide-current readings and a free-release preparation on the same tag. Its connected release puts it ahead of the other metered lower examples.",
        "Three other Level 202 lower sources pass the same charge tests. The two-stock weak singlet remains a separate candidate. On separate Level 13 charged-pair guides, the singlet–triplet gap increases at each of twelve tested nonzero momentum labels, the opposite trend to a common relativistic dispersion.",
        "Read spatial spin and a family-sensitive production or decay on the same mobile stock. Electron, muon and tau remain tied. The native readings leave the energy above vacancy undetermined. The successful two-copy comparison used a separately prepared compact mode.",
        ("Source and exchange audit", "journal.html#electron-source-records"),
        ("Charged-pair phase and motion comparison", "data/top-candidates.json"),
        ("Row 2 energy audit", "https://floatingpragma.ai/experiments/reciprocal-seam-row-2.html#native-energy"))
    add("charged-antileptons", "Prepared conjugate comparison",
        "Positive weak-stock disturbance on the common filled reference", COMMON,
        "The source can send opposite unit-charge disturbances to its booked partner on the same stationary reference. The two received excess-charge signals have equal free spectra.",
        "The occupied-reference mode is gapless and can be excited twice. On the vacant bench, a four-stock positive preparation reaches the partner but its entire spectrum starts above that of the negative single stock. Neither supplies a matched particle–antiparticle spectrum on a physical vacuum.",
        "Identify a fermionic positive excitation that shares a physical vacuum with the negative candidate and produces a conjugate reaction. Positron, antimuon and antitau remain tied.",
        ("Opposite-charge controls", "journal.html#opposite-charge-transport"),
        ("Vacant-guide comparison", "LSS/data/conjugate-release.json"))
    add("neutrinos", "Archived neutral tag",
        "Upper weak stock delivered to station 1,608,756,907", NEUTRAL,
        "This booking joins an original upper receipt, charge compatible with zero, and signed circulation readings from both ends. Four other metered upper sources on Level 202 remain eligible.",
        "A calibrated weak command flips the stock label. Undriven transport preserves it, including for three spatial preparations. This gives no independent ordering of the flavours or of neutrino versus antineutrino.",
        "Observe a flavour-tagged charged-current reaction or oscillation on the same neutral carrier and distinguish the conjugate reaction or helicity.",
        ("Neutral transfer and controls", "LSS/data/lepton-candidates.json"),
        ("Matched source inventory", "LSS/data/electron-inventory.json"))

    quarks = data("quark-channels")
    assert {panel_key(p) for p in quarks["fixtures"]} == {COMMON, LEVEL13}
    spectrum = data("quark-spectroscopy")
    assert source_id(spectrum["apparatus"]["formation"]) == from_meter(charged)
    assert data("quark-family-visibility")["distinct_joint_cartan_weights"] == 24
    for slug, filling, choice, note in (
        ("up-type", [0,1], "Antisymmetric two-colour filling with charge +2/3",
         "The symmetric sextet shares charge and centre phase. The swap meter separates Casimir 10/3 from 4/3."),
        ("down-type", [0,1,4], "Antisymmetric two-colour filling with a lower weak label and charge −1/3",
         "A weak pulse connects its doublet to the up-type doublet. The two complete colour-neutral assemblies with a common spectator have identical doublet spectra."),
        ("anti-up-type", [0,4], "One-colour filling with a lower weak label and charge −2/3",
         "The centre phase is conjugate to the two-colour branch. Its weak partner has charge +1/3."),
        ("anti-down-type", [0], "One-colour filling with charge +1/3",
         "Its weak partner has charge −2/3. The colour-conjugate representatives have the same Casimir as the two-colour branch."),
    ):
        rows = {
            p["board"]: next(r for r in p["fillings"] if r["occupied_labels"] == filling)
            for p in quarks["fixtures"]
        }
        for r in rows.values():
            assert abs(r["measured_C2_from_swaps"] - 4/3) <= 5e-10  # nine stored decimals
            assert abs(r["measured_charge"] - r["charge_expected"]) <= r["charge_simultaneous_99_radius"]
            angle = 2 * pi * r["native_colour_triality"] / 3
            assert all(
                abs(obs - expected) <= r["centre_simultaneous_99_radius_including_compilation"]
                for obs,expected in zip(r["independent_colour_centre_XY"], (cos(angle), sin(angle)), strict=True)
            )
        read = rows["l202"]
        add(slug, "Prepared gauge channel", choice, COMMON,
            f"The Level 202 charge reading is {read['measured_charge']:+.5f} ± {read['charge_simultaneous_99_radius']:.5f} at simultaneous 99% coverage, with the matching colour-centre phase and Casimir 4/3.",
            note + " The Level 13 control resolves the same class. The archive provides the geometry and the experiment supplies the colour stocks. The three flavours in this group remain tied.",
            "Link flavour-specific production or a tagged weak daughter to a colour-neutral assembly. Constituent mass also needs an independent binding calibration.",
            ("All charge and colour readouts", "LSS/data/quark-channels.json"),
            ("Common-spectator controls and mass limits", "journal.html#quark-spectroscopy"))

    add("photon", "Carrier-dependent field proxy",
        "Electric modulation of a propagating weak stock", ELECTRIC,
        "This is the only footprint shared by the received electrical-current assay and the carrier-sideband experiments. The two experiments use different preparations on that booking. The current assay resolves the electric direction, and the remote modulation follows the driven stock.",
        "The mode disappears on the empty-carrier control. Its speed depends on the stock's momentum, and its finite wavelengths distinguish it from a strictly linear vacuum wave.",
        "Detect source-to-receiver electromagnetic propagation on a common vacuum and resolve two transverse helicities.",
        ("Received-current assay", "LSS/data/received-current.json"),
        ("Named optical experiment", "./?experiment=pair-gated-emission"))
    add("gluon", "Prepared colour-field proxy",
        "Neutral colour disturbance on a supplied colour background", COMMON,
        "The neighbour records a colour response with exactly zero excess electric charge. One fixed colour preparation resolves four independent directions. Four supplied reference charts span eight.",
        "Six tested source bookings agree on zero excess charge and rank eight after stacking. None establishes propagating colour exchange from a colour-empty native birth. The Level 202 anchor has a separate colour-charge calibration.",
        "Measure dynamics within one physical reference, through a transverse colour response in the appropriate regime or a gauge-invariant colour-neutral scattering signature.",
        ("Received colour and rank readouts", "data/top-candidates.json"),
        ("Independent colour calibration", "LSS/data/quark-channels.json"))
    for slug, symbol, start in (("w-plus", "+", "lower"), ("w-minus", "-", "upper")):
        counts = weak["charged_flip_at_exposure_one"]["W_" + ("plus" if symbol == "+" else "minus") + "_like"]
        assert counts["idle_clicks"] == 0
        charge = counts["single_tag_delta_Q"]
        add(slug, "Prepared charged-current proxy",
            f"Charge {charge:+d} weak flip on a {start}-filled collar", COMMON,
            f"The receiver on the selected Level 202 geometry registered {counts['local_receiver_opposite_label_clicks']:,} opposite-label arrivals in {bosons['shots_per_setting']:,} simulated starts at exposure one. The matched idle control registered zero.",
            "The opposite preparation transports the other sign. The travelling record is a weak-stock flip and the two signs agree at the sensitivity of this comparison.",
            "Resolve an independently produced charged vector resonance or a decay on the same current and energy standard.",
            ("Signed transfer and idle controls", "LSS/data/boson-candidates.json"))
    add("z-boson", "Prepared neutral-current bench",
        "Positive-phase upper stock shared coherently with a vacancy", None,
        "The neutral weak–hypercharge probe changed the odd-exchange counts. The electric axis gave zero clicks at both signs and idle. This is a two-port preparation with no original Z-tagged catalogue record.",
        "Changing the supplied central gain moves the inferred Z line, even with the W anchor fixed. The control fitted to the external W/Z ratio tests detector sensitivity.",
        "Attach the neutral response to a released pole with independently calibrated weak and hypercharge kinetic terms.",
        ("Neutral and W/Z responses", "LSS/data/boson-candidates.json"),
        ("Separate charged-current bench geometry", "catalogue.html?board=l202&id=4293383343"))
    add("higgs", "Scalar-response bench",
        "Marked-bond exchange mode on a prepared strict-pair geometry", COMMON,
        "A marked internal bond gives a line near 0.61803 exchange units, with a response distinct from electric reversal. A second launch bond recovered four initially quiet held-out modes.",
        "A uniform radial pulse stayed silent. A distant observer can also recover a scalar score from two reports while its local material row is unchanged. The marked-bond line remains the best mobile scalar-response lead without a neutral Higgs assignment.",
        "Resolve a neutral spin-zero radial excitation at fixed weak orientation and measure how it changes other gaps on the same vacuum.",
        ("Marked-bond and radial readings", "LSS/data/boson-candidates.json"))

    comparisons = {
        "charged_source_discriminator_joins": [{
            "board": key[0], "footprint": key[1], "assays": assays,
        } for key, assays in sorted(discriminator_joins.items())],
        "opposed_current_readings": motion["oriented_currents"],
        "charged_pair_phase_comparisons": pair_clocks,
        "carrier_sideband_rings": optical["native_ring_count"],
        "carrier_sideband_empty_control": optical["empty_carrier_control"],
        "neutral_pair_counts_at_minus_idle_plus": z["probes"],
    }
    return leads, signed, gluon, comparisons


def run():
    release = Release(DEFAULT_DATA)

    def data(name):
        return release.manifest(name + ".json")

    research_hashes = {}

    def reference(name):
        raw = (MODEL / name).read_bytes()
        research_hashes[name] = file_hash(raw)
        return json.loads(raw)

    leads, signed, gluon, comparisons = make_leads(data, reference)
    anchors = {candidate["anchor"] for candidate in leads.values()} - {None}
    assert all(board == "l202" for board, _ in anchors)
    coverage, selected = catalogue(release, sorted(anchors))
    assert all(set(board["spin_statuses"]) <= {"open", "unrecorded"} for board in coverage.values())
    for candidate in leads.values():
        anchor = candidate["anchor"]
        candidate["archive"] = None if anchor is None else {
            "board": anchor[0], "footprint": anchor[1], **selected[anchor],
        }
        del candidate["anchor"]
    retained = {
        sign: [{
            "board": board, "footprint": row["component"], "source": row["source"],
            "partner": row["partner"], "receiver": row["receiver"],
            "charge_and_95_interval": row[f"{sign}_charge_and_95_interval"],
        } for board, row in records] for sign, records in signed.items()
    }
    colour = [{
        "board": r["board"], "birth": r["birth"],
        "launch_port": r["colour_turn_transfer"]["launch_port"],
        "receiver_port": r["colour_turn_transfer"]["receiver_port"],
        "zero_excess_electric_charge": r["colour_turn_transfer"]["excess_Q_over_hold"] == 0,
        "stacked_rank": r["colour_turn_transfer"]["stacked_exact_rank"],
    } for r in gluon]
    return {
        "scope": "Level 202 candidate anchors and matched or commissioned Reciprocal Seam readouts. The scan retains Level 13 as independent controls and records unavailable anchors without assigning a catalogue footprint.",
        "catalogue": coverage,
        "retained_branch_tags": retained,
        "colour_response": colour,
        "record_comparisons": comparisons,
        "studies": leads,
        "input_sha256": {key: value for key, value in release.files.items() if not key.endswith(".gz")},
        "research_input_sha256": research_hashes,
    }


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", action="store_true")
    payload = run()
    encoded = json.dumps(payload, indent=2, allow_nan=False) + "\n"
    if cli.parse_args().verify:
        assert OUT.read_text() == encoded
        print("Verified every footprint shard and the thirteen candidate studies.")
    else:
        OUT.write_text(encoded)
