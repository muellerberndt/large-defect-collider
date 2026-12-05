"""Apply the declared evidence-coverage rubric and remove each experimental design in turn."""

import argparse
from itertools import product
import json
from pathlib import Path

from identity_audit import require
from verify import sha


RUN = "level202-r7904"
QUESTIONS = {
    "source": "Source signature",
    "receiver": "Linked receiver",
    "control": "Controlled response",
    "representation": "Physical spin or defining field representation",
    "species": "Species discriminator",
}
DESIGNS = {
    "primary": "Archived sharp stock, seam and face readings",
    "terminal": "Archived terminal weak comparison with held partner",
    "occupancy": "Two-hop intervention with a vacancy-sensitive probe",
    "rim": "Booked sharp constituent exchange and gated rim transfers",
    "field": "Continuation and pulse on the registered face field",
}
ALTERNATIVES = {
    "charged-leptons": "A charged weak stock or scalar with the same internal charge and routing.",
    "charged-antileptons": "Positive directed flux at a peer and motion of independently supplied positive stocks.",
    "neutrinos": "A neutral weak stock or scalar with identical occupancy, route and charge.",
    "up-type": "Two independently retained +e/3 stocks.",
    "down-type": "Two independently retained +e/3 stocks beside a lower weak endpoint.",
    "anti-up-type": "A lower weak stock and one independently retained +e/3 neighbour.",
    "anti-down-type": "An ordinary seeded +e/3 stock with no measured antiflavour or conjugate colour tag.",
    "photon": "A reversible classical electric field on the same finite chart.",
    "gluon": "Colour-bearing matter and an abelian seam field.",
    "w-plus": "Positive transfer of the weak stock itself.",
    "w-minus": "Negative transfer of the weak stock itself.",
    "z-boson": "The neutral weak stock and its chosen internal Z analyzer.",
    "higgs": "A neutral internal response without an independently tagged radial resonance.",
}


def best_match(measured, omitted=None):
    """Maximise distinct designs; prefer earlier questions only to display a tied maximum."""
    choices = [[None, *(x for x in measured.get(q, []) if x["design"] != omitted)] for q in QUESTIONS]
    best = {}
    best_key = ()
    for picked in product(*choices):
        chosen = {q: item for q, item in zip(QUESTIONS, picked, strict=True) if item}
        if len({v["design"] for v in chosen.values()}) != len(chosen):
            continue
        key = (len(chosen), *(q in chosen for q in QUESTIONS))
        if key > best_key:
            best_key, best = key, chosen
    return best


def dense_ranks(scores):
    ranks = {score: i for i, score in enumerate(sorted(set(scores.values()), reverse=True), 1)}
    return {key: ranks[value] for key, value in scores.items()}


def build(folder, roster):
    survey_path = folder / f"{RUN}.json"
    survey = json.loads(survey_path.read_bytes())
    inputs = {survey_path.name: sha(survey_path)}
    require(inputs[survey_path.name] == roster["runs"][RUN]["measurement_sha256"], "Wrong starting survey")

    def read(suffix):
        path = folder / f"{RUN}-{suffix}.json"
        record = json.loads(path.read_bytes())
        require(
            record["run"] == RUN
            and record["release"] == survey["release"]
            and record.get("native_manifest_sha256", record.get("run_manifest_sha256"))
            == survey["native_manifest_sha256"]
            and record.get("catalogue_sha256", survey["catalogue_sha256"]) == survey["catalogue_sha256"],
            "Mismatched receipt: " + suffix,
        )
        if "catalogue_sha256" not in record:
            require(
                record["excitation_index_sha256"] == roster["runs"][RUN]["measurement_sha256"],
                "Missing catalogue connection",
            )
        inputs[path.name] = sha(path)
        return record, path.name

    hops, hop_file = read("weak-two-hop")
    rims, rim_file = read("rim-transfer")
    birth, birth_file = read("quark-rims")
    field, field_file = read("two-face-field")
    held, held_file = read("field-response-panel")
    specimens, specimen_file = read("weak-specimen-ranking")
    require(set(ALTERNATIVES) == set(roster["studies"]), "Ranking misses roster targets")
    leads = {
        key: dict(targets=value["targets"], alternative=ALTERNATIVES[key], measured={}, bookmarks=[])
        for key, value in roster["studies"].items()
    }

    def credit(key, question, design, receipt, cid, reading):
        lead = leads[key]
        if cid not in lead["bookmarks"]:
            lead["bookmarks"].append(cid)
        lead["measured"].setdefault(question, []).append(
            dict(design=design, receipt=receipt, component_id=cid, reading=reading)
        )

    require(
        hops["calibrated_probability_of_strict_collar_given_local_stock"]
        == {str(i): str(int(i == 0)) for i in range(7)},
        "Occupancy control failed",
    )
    for key, sector, z, q in (
        ("charged-leptons", "lower_negative", "lower", -3),
        ("neutrinos", "upper_neutral", "upper", 0),
    ):
        w = min(
            (
                w
                for w in hops["sources"]
                if w["original_electric_stock"] == sector and w["historical_terminal_z"] == z
                and w["original_birth_and_booking"]["partner_axis"] == "Z"
                and w["original_birth_and_booking"]["corrected_partner"] == int(z == "lower")
            ),
            key=lambda w: w["component_id"],
        )
        cid = w["component_id"]
        record = w["original_birth_and_booking"]
        require(
            record["first_settled_charge_thirds"] == q
            and record["corrected_active"] == int(z == "upper")
            and len({record["source_row"], record["receiver_row"], record["partner_row"]}) == 3,
            "Source and receiver disagree",
        )
        panel = hops["panels"][sector]
        require(
            panel["two_exchanges"]["final_loads"] == [0, 0, 1]
            and panel["two_exchanges"]["forward_outward_thirds"] == [-q, -q]
            and all(
                p["strict_probe_probability"][-1] == str(int(arm != "two_exchanges"))
                and p["returned_loads"] == [1, 0, 0]
                and p["returned_outward_thirds"] == [0, 0]
                for arm, p in panel.items()
            ),
            "Second receiver or inverse control failed",
        )
        charge = "−e" if q else "zero"
        credit(
            key,
            "source",
            "primary",
            hop_file,
            cid,
            f"The signed sharp acquisition reads {charge} on the formed source stock.",
        )
        # A terminal result and a sharp charge are read on different copies of one address. Across the
        # sources of this sector they agree no more often than chance allows, so the terminal result of
        # one address earns no receiver credit.
        sector_sources = [x for x in hops["sources"] if x["original_electric_stock"] == sector]
        concordant = sum(x["historical_terminal_z"] == z for x in sector_sources)
        require(0 < concordant < len(sector_sources), "Terminal results and sharp charges changed their relation")
        lead = leads[key]
        lead["uncredited"] = [
            dict(
                question="receiver",
                design="terminal",
                receipt=hop_file,
                component_id=cid,
                reading=f"On separately booked terminal trial {record['trial']} at this address the receiver records the {z} weak result and the held Z partner its opposite. The terminal result and the sharp charge are read on different copies. Across the {len(sector_sources)} two-hop sources of this sector the terminal result agrees with the sharp charge on {concordant}. The agreement at one address therefore identifies no receiver of the source charge.",
            )
        ]
        credit(
            key,
            "control",
            "occupancy",
            hop_file,
            cid,
            "On matched copies a second vacant receiver distinguishes arrival from withholding either gate. A calibrated double probe detects occupancy and the inverse restores the opening records.",
        )

    rim = birth["representative"]
    lo, up = rim["paths"]["lower"], rim["paths"]["upper"]
    require(lo["charges_thirds"] == [-3, 1, 1] and up["charges_thirds"] == [0, 1, 1], "Rim meter changed")
    cid = rim["component_id"]
    for key, note in (
        ("up-type", "Two adjacent sharp +e/3 stocks give a +2e/3 sum."),
        ("down-type", "A lower endpoint and two adjacent sharp stocks sum to −e/3."),
        ("anti-up-type", "A lower endpoint and its adjacent retained stock sum to −2e/3."),
        ("anti-down-type", "The outer retained single reads +e/3."),
    ):
        credit(key, "source", "primary", birth_file, cid, note)
    outer = rims["archive"]["witnesses"]["named_lower"]
    route = outer["booked_routes"][2]
    require(
        outer["component_id"] == cid
        and route["row"] == lo["rows"][2]
        and route["outward_thirds"] - route["primary_thirds"] == -1
        and route["peer_outward_thirds"] - route["peer_primary_thirds"] == 1
        and route["returned_thirds"] == route["primary_thirds"],
        "Rim transfer was not matched to the same stock",
    )
    credit(
        "anti-down-type",
        "receiver",
        "rim",
        rim_file,
        cid,
        "The +e/3 outer stock has a booked full exchange with a neutral receiver. Reciprocal pointers resolve the transfer and inverse at rows 248 and 251.",
    )
    selective = rims["commissioned"]["named_selective_control"]
    require(
        selective["component_id"] == cid
        and [
            selective["arms"][arm][-1]["receiver_charge_thirds"] for arm in ("withhold", "repair", "exchange")
        ]
        == [0, 0, 1],
        "No matched single-stock sensitivity control",
    )
    credit(
        "anti-down-type",
        "control",
        "rim",
        rim_file,
        cid,
        "At that same receiver withholding or ordinary repair leaves zero charge. Full exchange delivers +e/3. This shares the booked-transfer design with the receiver reading.",
    )
    predictions = rims["commissioned"]["predictions"]
    chambers = list(rims["commissioned"]["chambers"].values())
    # A shutter comparison counts once only when it agrees in both endpoint chambers.
    rim_matches = {
        model: sum(
            all(ch["arms"][i]["outcome"] == prediction for ch in chambers)
            for i, prediction in enumerate(words)
        )
        for model, words in predictions.items()
    }

    f = field["experiment"]
    cid = field["component_id"]
    require(
        cid == held["component_id"]
        and f["primary_face_circulations_thirds"] == [3, 0]
        and f["receiver_readings"][2]["recorded_primary_continuation_minus_field_off_thirds"] == "-1/27"
        and f["receiver_sensitivity"]["before_after_and_return"] == [[1, "0"], [0, "-1"], [1, "0"]],
        "Field baseline or material control failed",
    )
    settings = [arm for aperture in held["apertures"] for arm in aperture["settings"]]
    matches = {
        label: sum(arm["readings_thirds"][label] == arm["readings_thirds"]["observed"] for arm in settings)
        for label in held["exact_held_out_matches_out_of_nine"]
    }
    require(
        matches == held["exact_held_out_matches_out_of_nine"], "Held-out scoreboard disagrees with the meters"
    )
    credit(
        "photon",
        "source",
        "primary",
        field_file,
        cid,
        "The archived birth face and its neighbour have signed electric circulations +e and zero.",
    )
    credit(
        "photon",
        "receiver",
        "field",
        field_file,
        cid,
        "On a declared continuation the separate receiver seam responds to these electrodes. Both facing signs are checked and its stock charge stays fixed.",
    )
    credit(
        "photon",
        "control",
        "field",
        held_file,
        cid,
        "The widened matched experiment resolves reversible field transport against first-step-matched diffusion and field-off. It shares the face-evolution design with the receiver test.",
    )

    normal = {k: best_match(v["measured"]) for k, v in leads.items()}
    scores = {k: len(v) for k, v in normal.items()}
    ranking = dense_ranks(scores)
    sensitivities = {}
    for omit in DESIGNS:
        values = {k: len(best_match(v["measured"], omit)) for k, v in leads.items()}
        ranks = dense_ranks(values)
        sensitivities[omit] = {k: dict(score=s, rank=ranks[k]) for k, s in values.items()}
    for key, lead in leads.items():
        s = [row[key]["score"] for row in sensitivities.values()]
        r = [row[key]["rank"] for row in sensitivities.values()]
        lead.update(
            credited=normal[key],
            score=scores[key],
            rank=ranking[key],
            score_range=[min(s), max(s)],
            rank_range=[min(r), max(r)],
        )

    def comparisons(counts, total):
        rank = dense_ranks(counts)
        return [
            dict(label=label, matched=counts[label], comparisons=total, rank=rank[label])
            for label in sorted(counts, key=lambda k: rank[k])
        ]

    hop_models = {"Routed occupied stock": 0, "Vacant sites receiving reports only": 0}
    for arm, (first, second) in hops["arms"].items():
        location = 0 if first != "exchange" else 1 if second != "exchange" else 2
        routed = [str(int(location != i)) for i in (1, 2)]
        observations = [panel[arm]["strict_probe_probability"] for panel in hops["panels"].values()]
        for label, prediction in zip(hop_models, (routed, ["1", "1"]), strict=True):
            hop_models[label] += all(obs == prediction for obs in observations)
    rim_names = {
        "independent_local_exchange": "Separately routed stocks",
        "compulsory_joint_arrival_at_the_two_receivers": "Mandatory joint arrival",
        "stationary_on_all_four_arms": "Stationary under every gate setting",
        "joint_threshold_at_these_receivers": "Both gates required",
    }
    panels = [
        dict(
            label="Two-hop occupancy",
            receipt=hop_file,
            scores=comparisons(hop_models, len(hops["arms"])),
            result=f"Both receiving-site probes were compared in both sharp sectors on {hops['disjoint_source_count']} disjoint source geometries. A scalar carrying the same routed stock remains tied. The selected historical Z signs and sharp charges belong to separately prepared copies.",
        ),
        dict(
            label="Quark-charge rims",
            receipt=rim_file,
            scores=comparisons({rim_names[m]: v for m, v in rim_matches.items()}, len(chambers[0]["arms"])),
            result="Each scored arm must match the pair of receiver readings at both endpoint geometries. The applied full exchange could disrupt a breakable composite. Its binding energy remains open.",
        ),
        dict(
            label="Field evolution",
            receipt=held_file,
            scores=comparisons({k.capitalize(): v for k, v in matches.items()}, len(settings)),
            result="Diffusion was calibrated to match the first step. All meters at the held-out time must match on a setting. A classical reversible field remains tied with the photon-compatible response. The distant meter’s sign depends on aperture and step size.",
        ),
    ]
    bookings = {}
    two_hop_sites = {w["component_id"]: w for w in hops["sources"]}
    for name, branch in specimens["branches"].items():
        top = branch["top_bookings"][0]
        booking = {field: branch[field] for field in ("bookings", "best_score", "first_place_ties")}
        booking["component_id"] = top["component_id"]
        witness = two_hop_sites.get(top["component_id"])
        if witness:
            original = witness["original_birth_and_booking"]
            if (top["row_index"], top["receiver_row"]) == (original["source_row"], original["receiver_row"]):
                booking["separate_sharp_charge_thirds"] = original["first_settled_charge_thirds"]
        bookings[name] = booking
    return dict(
        schema="ldc.particle-lead-ranking.v1",
        run=RUN,
        release=survey["release"],
        native_manifest_sha256=survey["native_manifest_sha256"],
        catalogue_sha256=survey["catalogue_sha256"],
        protocol_revision="69695400454849f5990d9a4f3c644534399b1888",
        questions=QUESTIONS,
        designs=DESIGNS,
        input_sha256=inputs,
        leads=leads,
        leave_one_design_out=sensitivities,
        panels=panels,
        specimen_receipt=specimen_file,
        bookings=bookings,
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("roster", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    report = build(args.folder, json.loads(args.roster.read_bytes()))
    args.output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    for name, r in sorted(report["leads"].items(), key=lambda item: item[1]["rank"]):
        print(r["rank"], r["score"], name)
