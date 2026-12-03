"""Compare sharp electric registrations with the corrected weak Z at each booked third receiver."""

import argparse
from collections import defaultdict, namedtuple
from contextlib import closing, ExitStack
import gzip
import hashlib
import json
from pathlib import Path
import sqlite3
import struct

COLUMNS = """
d.component_id f.class_id d.source_offset d.partner_offset d.receiver_offset d.source_row
d.partner_row d.receiver_row d.formation_rank d.source_seam_slot d.source_route_slot d.receiver_slot
d.chart d.trial d.active_axis d.partner_axis d.raw_active d.raw_partner d.corrected_active
d.corrected_partner d.incoming_byte d.booked_primary_thirds d.booked_outward_thirds d.booked_returned_thirds
d.receiver_outward_thirds d.receiver_returned_thirds s.first_primary_flux_thirds s.second_primary_flux_thirds
s.first_initial_charge_thirds s.first_settled_charge_thirds s.second_initial_charge_thirds
s.second_settled_charge_thirds s.first_slot s.second_slot""".split()
Readout = namedtuple("Readout", [column.split(".")[1] for column in COLUMNS])
BIRTH_ELECTRIC = (
    "first_primary_flux_thirds",
    "second_primary_flux_thirds",
    "first_initial_charge_thirds",
    "first_settled_charge_thirds",
    "second_initial_charge_thirds",
    "second_settled_charge_thirds",
)
ROUTE_ELECTRIC = (
    "booked_primary_thirds",
    "booked_outward_thirds",
    "booked_returned_thirds",
    "receiver_outward_thirds",
    "receiver_returned_thirds",
)
ELECTRIC = BIRTH_ELECTRIC + ROUTE_ELECTRIC


def readings(record, names):
    return tuple(getattr(record, name) for name in names)


QUERY = (
    "SELECT "
    + ", ".join(COLUMNS)
    + """
FROM deliveries d
JOIN seams s ON s.component_id=d.component_id AND s.first_row=d.source_row AND s.second_row=d.partner_row
JOIN footprints f ON f.component_id=d.component_id
ORDER BY d.component_id, d.source_row, d.receiver_row
"""
)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def signed_counts(counter):
    return [
        {"signature": list(key), "lower": val[0], "upper": val[1]}
        for key, val in sorted(counter.items())
    ]


def native_counterexamples(examples, directory, manifest):
    """Independently decode the addressed native integers, material bits and three-way receipt copies."""
    layout = {
        "rows.u8": "48B",
        "keys.u64": "<Q",
        "electric.i8": "8b",
        "neighbors.u32": "<3I",
        "reverse.u8": "3B",
        "core-mask.u8": "B",
        "ports.u8": "3B",
    }
    with ExitStack() as stack:
        streams = {
            name: stack.enter_context((directory / name).open("rb")) for name in layout
        }
        for name, stream in streams.items():
            descriptor = manifest["files"][f"{manifest['run']}/material/{name}"]
            require(
                stream.seek(0, 2) == descriptor["bytes"],
                f"Incomplete native input {name}",
            )

        def read(name, index):
            stream = streams[name]
            width = struct.calcsize(layout[name])
            stream.seek(index * width)
            return struct.unpack(layout[name], stream.read(width))

        for rec in examples:
            source, partner, receiver = (
                rec.source_row,
                rec.partner_row,
                rec.receiver_row,
            )
            s, u, v = (rec.source_seam_slot, rec.source_route_slot, rec.receiver_slot)
            aa, bb, rr = [read("rows.u8", i) for i in (source, partner, receiver)]
            ef, eg, er = [read("electric.i8", i) for i in (source, partner, receiver)]
            t = read("reverse.u8", source)[s]
            require(
                [read("keys.u64", i)[0] for i in (source, partner, receiver)]
                == [rec.source_offset, rec.partner_offset, rec.receiver_offset],
                "Native offsets",
            )
            require(
                all(read("core-mask.u8", i)[0] for i in (source, partner, receiver)),
                "Core membership",
            )
            require(
                read("neighbors.u32", source)[s] == partner
                and read("neighbors.u32", partner)[t] == source,
                "Birth gateway",
            )
            require(
                read("neighbors.u32", source)[u] == receiver
                and read("reverse.u8", source)[u] == v
                and read("neighbors.u32", receiver)[v] == source,
                "Delivery gateway",
            )
            require(
                (rec.first_slot, rec.second_slot) == (s, t)
                and aa[2] == bb[2] == 2
                and aa[3] == s
                and bb[3] == t
                and (aa[4 + s] >> 4) == (bb[4 + t] >> 4) == 1,
                "Strict formation",
            )
            require(
                aa[8 + 2 * s] + 256 * aa[9 + 2 * s]
                == bb[8 + 2 * t] + 256 * bb[9 + 2 * t]
                == rec.formation_rank,
                "Formation rank",
            )
            require(
                aa[22] == 1
                and aa[23] == u
                and aa[24] == rec.chart
                and aa[29] == rec.trial,
                "Route and calibration",
            )
            require(
                [read("ports.u8", source)[u], read("ports.u8", receiver)[v]]
                == list(aa[25:27]),
                "Mouths",
            )
            require(
                aa[34]
                == "XYZ".index(rec.active_axis) + 4 * "XYZ".index(rec.partner_axis),
                "Joint axes",
            )
            require(
                aa[35] == rec.raw_active + 2 * rec.raw_partner
                and aa[36] == rec.corrected_active + 2 * rec.corrected_partner,
                "Source bits",
            )
            require(
                bb[45] == "XYZ".index(rec.partner_axis)
                and bb[46] == rec.raw_partner + 2 * rec.corrected_partner,
                "Held partner copy",
            )
            require(
                rr[37 + v]
                == rec.incoming_byte
                == 16 + 2 * rec.raw_active + rec.corrected_active,
                "Distinct receiver copy",
            )
            require(
                (ef[u], ef[3], ef[4], er[3], er[4]) == readings(rec, ROUTE_ELECTRIC),
                "Booked electric records",
            )
            require(
                (ef[s], eg[t], ef[5], ef[6], eg[5], eg[6])
                == readings(rec, BIRTH_ELECTRIC),
                "Sharp strict records",
            )
            require(ef[7] == u and er[7] == v, "Electric gateway")
            yield dict(
                rec._asdict(),
                source_mouth=aa[25],
                receiver_mouth=aa[26],
                partner_mouth=read("ports.u8", partner)[t],
                source_birth_mouth=read("ports.u8", source)[s],
            )


def compare(root, run, pin):
    registry_bytes = (root / run / "manifest.json").read_bytes()
    registry = json.loads(registry_bytes)
    folder = root / "audits" / (run + "-defect-catalogue") / "catalogue"
    manifest = (folder / "catalogue.json").read_bytes()
    catalogue = json.loads(manifest)
    require(
        sha(manifest) == pin
        and sha(registry_bytes) == catalogue["source_hashes"]["registry_sha256"],
        "Catalogue or run manifest differs from its pin",
    )
    require(
        catalogue["run"] == registry["run"] == run
        and catalogue["release"] == registry["release"] == "20261203-electric-seams-v1",
        "Run or release",
    )
    full, cells, idle = (defaultdict(lambda: [0, 0]) for _ in range(3))
    examples = {}
    opposite_examples = None
    rows = 0
    last_key = None
    for part in catalogue["parts"]:
        payload = (folder / part["file"]).read_bytes()
        require(
            len(payload) == part["bytes"] and sha(payload) == part["compressed_sha256"],
            "Detail shard in transit",
        )
        content = gzip.decompress(payload)
        require(
            len(content) == part["expanded"] and sha(content) == part["sha256"],
            "Expanded detail shard",
        )
        with closing(sqlite3.connect(":memory:")) as db:
            db.deserialize(content)
            for values in db.execute(QUERY):
                rec = Readout(*values)
                key = (rec.component_id, rec.source_row, rec.receiver_row)
                require(
                    last_key is None or last_key < key,
                    "Duplicated or unordered booked delivery",
                )
                last_key = key
                rows += 1
                require(
                    rec.source_offset != rec.partner_offset
                    and rec.receiver_offset
                    not in (rec.source_offset, rec.partner_offset)
                    and rec.source_seam_slot != rec.source_route_slot,
                    "Distinct delivery",
                )
                require(
                    rec.first_primary_flux_thirds
                    == -rec.second_primary_flux_thirds
                    == rec.first_settled_charge_thirds - rec.first_initial_charge_thirds
                    and rec.second_primary_flux_thirds
                    == rec.second_settled_charge_thirds
                    - rec.second_initial_charge_thirds,
                    "Primary conservation",
                )
                require(
                    rec.booked_outward_thirds == -rec.receiver_outward_thirds
                    and rec.booked_returned_thirds == -rec.receiver_returned_thirds
                    and rec.booked_primary_thirds == rec.booked_returned_thirds,
                    "Booked inverse",
                )
                require(
                    rec.incoming_byte == 16 + 2 * rec.raw_active + rec.corrected_active,
                    "Remote sign copy",
                )
                if rec.trial == 0 and rec.active_axis == rec.partner_axis:
                    idle[rec.active_axis][
                        int(rec.corrected_active == rec.corrected_partner)
                    ] += 1
                if rec.active_axis != "Z":
                    continue
                label = rec.corrected_active
                signature = readings(rec, ELECTRIC)
                full[signature][label] += 1
                cells[(rec.first_primary_flux_thirds, rec.first_settled_charge_thirds)][
                    label
                ] += 1
                control = (
                    rec.class_id,
                    rec.chart,
                    rec.trial,
                    rec.partner_axis,
                    rec.corrected_partner,
                    signature,
                )
                if opposite_examples is None:
                    other = examples.get((control, 1 - label))
                    if other:
                        opposite_examples = sorted(
                            (other, rec), key=lambda item: item.corrected_active
                        )
                    else:
                        examples[(control, label)] = rec
    require(
        rows == catalogue["meta"]["totals"]["deliveries"],
        "Incomplete or duplicate joins",
    )
    require(
        opposite_examples is not None, "No two matched settings gave opposite weak Z"
    )
    return {
        "schema": "ldc.reciprocal-seam.electric-weak-comparison.v1",
        "release": registry["release"],
        "run": run,
        "run_manifest_sha256": sha(registry_bytes),
        "catalogue_sha256": pin,
        "complete_footprints": catalogue["meta"]["totals"]["footprints"],
        "delivery_count": rows,
        "detail_shards_checked": len(catalogue["parts"]),
        "z_deliveries": sum(sum(val) for val in full.values()),
        "sharp_electrical_signatures_for_z": len(full),
        "sharp_electrical_signatures_with_both_z": sum(
            min(v) > 0 for v in full.values()
        ),
        "deliveries_in_both_z_signatures": sum(
            sum(v) for v in full.values() if min(v) > 0
        ),
        "first_primary_flux_and_settled_charge_thirds": signed_counts(cells),
        "electric_signature_fields": list(ELECTRIC),
        "all_electric_signatures": signed_counts(full),
        "idle_corrected_same_axis": {
            k: {"opposite": v[0], "same": v[1]} for k, v in sorted(idle.items())
        },
        "matching_conditions": [
            "signed structural class",
            "signed chart",
            "terminal trial",
            "active Z",
            "held axis",
            "held corrected bit",
            "all eleven listed electric readings",
        ],
        "address_base": catalogue["meta"]["boards"][0]["address_base"],
        "native_counterexample_pair": list(
            native_counterexamples(opposite_examples, root / run / "material", registry)
        ),
        "scope": "Complete footprints and distinct booked in-core third receivers. The electric and terminal material instruments use fresh matched preparations. The recorded electrical signature is tested as a deterministic predictor of the corrected terminal weak label. Idle compares the source and its original held partner on the corrected arm when both choose the same axis. A weak label supplies no family, physical spin or mass comparison.",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("observations", type=Path)
    parser.add_argument(
        "catalogue_pins", type=Path, help="LDC docs/data/top-candidates.json"
    )
    parser.add_argument("output_directory", type=Path)
    parser.add_argument("runs", nargs="+")
    args = parser.parse_args()
    pins = json.loads(args.catalogue_pins.read_bytes())["runs"]
    for run in args.runs:
        data = compare(args.observations, run, pins[run]["catalogue_sha256"])
        (args.output_directory / (run + "-electric-weak.json")).write_text(
            json.dumps(data, indent=2) + "\n"
        )
        print(
            run,
            data["z_deliveries"],
            data["sharp_electrical_signatures_for_z"],
            data["sharp_electrical_signatures_with_both_z"],
            data["idle_corrected_same_axis"],
            flush=True,
        )
