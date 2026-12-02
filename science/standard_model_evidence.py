"""Trace catalogue leads and audit the historical face-register hierarchy."""

import argparse
import json
from math import cos, isclose, pi, sqrt

from archive_campaign import DEFAULT_DATA, ROOT, Release, file_hash

RESEARCH = ROOT.parent / "reverse-engineering-reality"
INTERVAL = RESEARCH / "model/experiments/interval_echo_lepton_register"
HISTORICAL = ROOT.parent / "oph-particles-model/derivations/work/LEPTON_READOUT/lepton_readout.json"
OUT = DEFAULT_DATA / "standard-model-evidence.json"
BOOKINGS = {
    "charged": ("l202", 4293383343),
    "neutral": ("l202", 4826270652),
    "exchange_control": ("l13", 7796),
    "colour_chart": ("l13", 3006006),
    "rank_fit_control": ("l202", 4292909456),
}


def catalogue():
    release = Release(DEFAULT_DATA)
    index = release.manifest("catalogue/catalogue.json")
    fields = (
        "board, component_id, shape, faces, edges, lower_z, upper_z, third_receipts, "
        "meter_lower_Q, meter_lower_95_low, meter_lower_95_high, meter_upper_Q, "
        "meter_upper_95_low, meter_upper_95_high, candidate_interpretation, physical_spin"
    )
    records = {}
    for name, (board, footprint) in BOOKINGS.items():
        (shard,) = [
            p for p in index["parts"]
            if p["board"] == board and p["first"] <= footprint <= p["last"]
        ]
        with release.database(shard) as db:
            cursor = db.execute(f"SELECT {fields} FROM footprints WHERE component_id=?", (footprint,))
            (row,) = cursor.fetchall()
            records[name] = dict(zip((c[0] for c in cursor.description), row, strict=True))
    assert records["charged"]["meter_lower_95_high"] < 0
    assert records["neutral"]["meter_upper_95_low"] < 0 < records["neutral"]["meter_upper_95_high"]
    assert records["colour_chart"]["third_receipts"] == 0
    return {"footprints": records, "checked_input_sha256": release.files}


def face_rates(theta):
    return [(1 + sqrt(2) * cos(theta + 2 * pi * k / 3)) ** 2 / 27 for k in range(3)]


def historical():
    sources = {
        "register": HISTORICAL,
        "coherent_drive": INTERVAL / "phase_feedback/coherent.json",
        "native_spectroscopy": INTERVAL / "native_spectroscopy/records.json",
        "native_release_control": INTERVAL / "autonomous_family/records.json",
    }
    raw = {key: path.read_bytes() for key, path in sources.items()}
    records = {key: json.loads(data) for key, data in raw.items()}
    register = records["register"]
    driven = records["coherent_drive"]
    native = records["native_spectroscopy"]
    control = records["native_release_control"]
    characters = ("tau", "electron", "muon")  # original preparation labels
    rates = face_rates(2 / 9)
    conjugated = face_rates(-2 / 9)
    zero_phase = face_rates(0)
    for k, name in enumerate(characters):
        assert isclose(rates[k], register["register"]["Y_eigenvalues_per_tick"][name], rel_tol=1e-13)
        assert isclose(rates[k], conjugated[-k % 3], rel_tol=1e-13)
    assert isclose(zero_phase[1], zero_phase[2], rel_tol=1e-13)
    sample = register["mass_readout"]["sample"]
    assert sum(sample["counts"].values()) == sample["defects"] == 30_000
    supports = [
        c["support"]["heaviest_to_lightest_ceiling"]
        for board in native["support"] for c in board["chiral"]
    ]
    assert native["marked_face"] == control["face_current"]["oriented_face"] == [4, 5, 11]
    assert max(supports) == 40
    return {
        "register": {
            "characters": characters,
            "rates_at_plus_2_over_9": rates,
            "rates_at_minus_2_over_9": conjugated,
            "rates_at_zero_phase": zero_phase,
            "readout": sample,
        },
        "interval_echo": {
            "driven_measured_ratios": driven["measured_low_ratios"],
            "native_marked_face_ports": native["marked_face"],
            "largest_certified_native_written_face_energy_ratio": max(supports),
            "minimum_native_release_leakage_squared": control["native_release_control"]["minimum_leakage_squared"],
        },
        "checked_input_sha256": {
            str(sources[key].relative_to(ROOT.parent)): file_hash(data)
            for key, data in raw.items()
        },
    }


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--verify", action="store_true")
    receipt = {"catalogue": catalogue(), "historical_face_hierarchy": historical()}
    encoded = json.dumps(receipt, indent=2, allow_nan=False) + "\n"
    if cli.parse_args().verify:
        assert OUT.read_text() == encoded
        print("Verified catalogue leads, face-character phase reversal and native release controls.")
    else:
        OUT.write_text(encoded)
