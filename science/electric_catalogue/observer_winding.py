"""Package the native bookings, observer comparisons and matched winding replays."""

import argparse
import hashlib
import json
from pathlib import Path


DATA = Path(__file__).resolve().parents[2] / "docs/LSS/data/excitations"
RUN = "level202-r7904"
OUTPUT = DATA / f"{RUN}-observer-winding.json"


def lean_source(path):
    raw = path.read_bytes()
    return {
        "filename": path.name,
        "sha256": hashlib.sha256(raw).hexdigest(),
        "encoding": "UTF-8",
        "source": raw.decode("utf-8"),
    }


def build(row_directory):
    filenames = {
        "reservations": "observer-reservations.json",
        "archive_transfers": "archived-gate-comparison.json",
        "neutral_reference_cuts": "neutral-reference-cuts.json",
        "replay_paths": "observer-path-certificates.json",
        "transported_colour": "transported-colour-control.json",
        "strict_pair_colour": "native-source-colour.json",
        "retained_pair_colour": "native-colour-encounters.json",
        "winding_colour_custody": "winding-colour-custody.json",
        "winding_colour_readout": "winding-colour-readout.json",
        "winding_colour_frames": "winding-colour-frames.json",
        "string_loop": "colour_string_tests/loop-return.json",
        "string_end_loop": "colour_string_tests/single-end-loop.json",
        "string_work": "colour_string_tests/separation-work.json",
        "string_load_weight": "colour_string_tests/load-weight.json",
        "string_range": "colour_string_tests/relay-clock.json",
        "string_electric": "colour_string_tests/electric-separation.json",
    }
    sources = {key: (row_directory / name).read_bytes() for key, name in filenames.items()}
    records = {key: json.loads(raw) for key, raw in sources.items()}
    catalogue = json.loads((DATA / f"{RUN}.json").read_bytes())
    for record in records.values():
        if (record["run"] != RUN or record["native_manifest_sha256"] != catalogue["native_manifest_sha256"]
                or record.get("release", catalogue["release"]) != catalogue["release"]):
            raise ValueError("An input belongs to another cut or release")

    grants = {(offer["source"], offer["receiver"]) for offer in records["reservations"]["offers"]
              if offer["disposition"] == 1}
    transfers = records["archive_transfers"]
    if grants != {(c["source"], c["receiver"]) for c in transfers["cases"]}:
        raise ValueError("Archival transfers do not match the original bookings")
    eligible = {(c["source"], c["receiver"]) if c["source_charge_thirds"] == 0
                else (c["receiver"], c["source"]) for c in transfers["cases"]
                if {c["source_charge_thirds"], c["receiver_charge_thirds"]} == {0, 1}}
    enclosures = records["neutral_reference_cuts"]
    if eligible != {(c["neutral_home"], c["one_third_donor"]) for c in enclosures["cases"]}:
        raise ValueError("Neutral-reference population differs from the archived transfers")
    for case in enclosures["cases"]:
        contour = case["enlarged_cut"] or case["one_home_cut"]
        if (contour["unread_crossings"] or contour["summed_thirds"][1] - contour["summed_thirds"][0] != 1
                or contour["summed_thirds"][2] != contour["summed_thirds"][0]
                or case["spectator_forward_change_thirds"] != 0 or case["inferred_forward_home_charge_thirds"] != 1):
            raise ValueError("Neutral reference and agreed forward/return readings disagree")
    colour = records["transported_colour"]
    paths = records["replay_paths"]
    if (colour["destination_witness_sha256"] != paths["predicted_witnesses_sha256"]
            or colour["exterior_field_receipt_sha256"] != paths["field_receipt_sha256"]):
        raise ValueError("Colour control and commissioned path refer to different witnesses")
    strict = records["strict_pair_colour"]
    retained = records["retained_pair_colour"]
    custody = records["winding_colour_custody"]
    if any((r["window_start"], r["window_size"]) != (transfers["window_start"], transfers["window_size"])
           for r in (strict, retained)):
        raise ValueError("Pair source window differs from the booking window")
    expected = {(c["source"], c["receiver"]) for c in transfers["cases"]
                if c["source_charge_thirds"] == c["receiver_charge_thirds"] == 1}
    if expected != {(c["source"], c["peer"]) for c in retained["encounters"]}:
        raise ValueError("Retained colours differ from the original charge records")
    if {(c["home"], c["donor"]) for c in custody["cases"]} != eligible:
        raise ValueError("Custody audit differs from the 21 neutral-reference transfers")
    if custody["neutral_cut_receipt_sha256"] != hashlib.sha256(sources["neutral_reference_cuts"]).hexdigest():
        raise ValueError("Colour custody uses a different winding receipt")
    joint = records["winding_colour_readout"]
    observers = joint["observers"]
    if records["winding_colour_frames"]["observers"] != observers:
        raise ValueError("The relative colour frame comparison uses different observers")
    triple = (observers["home"], observers["donor"], observers["stationary"])
    eligible_triples = {(case["home"], case["donor"], row)
                        for case in custody["cases"] for row in case["passing_adjacent_owners"]}
    if (triple not in eligible_triples
            or joint["custody_receipt_sha256"] != hashlib.sha256(sources["winding_colour_custody"]).hexdigest()
            or joint["perimeter_receipt_sha256"] != custody["neutral_cut_receipt_sha256"]):
        raise ValueError("Joint winding and colour readout uses a different custody or perimeter trace")
    loop = records["string_loop"]
    work = records["string_work"]
    relay = records["string_range"]
    electric = records["string_electric"]
    separated = records["string_end_loop"]
    home, donor, stationary = triple
    if (loop["neutral_reference_cut_sha256"] != custody["neutral_cut_receipt_sha256"]
            or separated["registered_neutral_reference_cut_sha256"] != loop["neutral_reference_cut_sha256"]
            or separated["chart_menu_sha256"] != loop["local_chart_check"]["register_sha256"]
            or [separated["source_gateways"][0][k] for k in ("owner", "peer")] != [donor, home]
            or records["string_load_weight"]["separation_receipt_sha256"] != hashlib.sha256(sources["string_work"]).hexdigest()
            or work["winding_readout_sha256"] != hashlib.sha256(sources["winding_colour_readout"]).hexdigest()
            or work["owners_stationary_home_donor"] != [stationary, home, donor]
            or relay["station"] != stationary or electric["opening_gateway"] != [donor, home]):
        raise ValueError("String experiments do not share the registered winding witness")
    for distance, (site, echo) in enumerate(zip(work["surveyed_route"][1:], relay["cases"], strict=True), 1):
        owner_index, port = divmod(site, 12)
        if (distance != echo["contact_distance"]
                or echo["receiver"] != [work["owners_stationary_home_donor"][owner_index], port]):
            raise ValueError("Separation meter and elapsed-time reader use different destinations")
    return {
        "schema": "ldc.observer-winding.v1",
        "release": catalogue["release"],
        "run": RUN,
        "native_manifest_sha256": catalogue["native_manifest_sha256"],
        "catalogue_sha256": catalogue["catalogue_sha256"],
        "scope": "The native births, retained stocks and reservations come from one 512-row midpoint window. Colour counts were acquired on matched copies. The path records use a separately balanced preparation. Footprint 79044077650042 supplies a separate rim comparison. The loop, separation, clock and electric controls use commissioned continuations at the first winding witness with a stationary colour neighbour.",
        "source_files": {key: {"filename": filenames[key], "sha256": hashlib.sha256(raw).hexdigest()}
                         for key, raw in sources.items()},
        "observer_theorems": lean_source(row_directory / "StringEndpoint.lean"),
        "conditional_colour_theorems": lean_source(row_directory / "NativePairColour.lean"),
        "colour_chart_theorems": lean_source(row_directory / "ColourTurn.lean"),
        **records,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("row_directory", type=Path, help="Reciprocal Seam openwave/row_12 research directory")
    parser.add_argument("--verify", action="store_true", help="Compare generated bytes to the published receipt")
    args = parser.parse_args()
    payload = (json.dumps(build(args.row_directory), indent=2, ensure_ascii=False) + "\n").encode()
    if args.verify:
        if OUTPUT.read_bytes() != payload:
            raise SystemExit("Published observer winding receipt differs from its sources")
    else:
        OUTPUT.write_bytes(payload)
    print(f"{hashlib.sha256(payload).hexdigest()}  {OUTPUT.name}")
