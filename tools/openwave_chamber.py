"""Build three LDC replays from a checkout of the released Level Indexed Repair candidate."""

import argparse
import base64
from hashlib import sha256
import json
import math
from pathlib import Path
import sys
import zlib

import numpy as np

RELEASE = "1e1aeb2340d8086e3e62f33cabb8d0579bbfa88e"
SOURCE = (f"https://github.com/FloatingPragma/observer-patch-holography/blob/{RELEASE}/"
          "model/candidate_laws/level_indexed_repair/openwave/")
MANIFEST = "bd6863c842dc91f1f90387a64adaafcb8a4fd0c69a4e066ca4a2469ce6676bbb"
READERS = {
    "read.py": "c585f4cb7b9c0dc6c7c5b22091b5e054f7bdf0e454d9cb26f31d2c8def67d711",
    "verify.py": "3bbcfacc7e9abb8a1bfd77515e22a154079a37501da66527ae4ac9d0f8dd5574",
    "bands.py": "83a9cc5024ac586dba6a38e5ffbda2b5dc01a4d6e08265a1c5de11a51b28350f",
}
OUTPUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-chamber.json"
READERS_202 = "Ada (0) and Bea (5), bounded Level 202"


def digest(data):
    return sha256(data).hexdigest()


def interval(bounds, digits=3):
    # Round outwards so that the displayed interval still encloses both ends.
    k = 10**digits
    lo, hi = math.floor(k*bounds[0])/k, math.ceil(k*bounds[1])/k
    return f"{lo:.{digits}f}–{hi:.{digits}f}"


def frame(label, substrate, clock, reading, *values):
    return dict(label=label, substrate=substrate, observer=READERS_202, clock=clock,
                reading=reading, values=[dict(label=label, value=str(v)) for label, v in values])


def delivery(arm, word):
    """Credit when the last bit of a one-based signed word is locally available."""
    dates = []
    for name in ("Ada", "Bea"):
        page = arm["books"][name]
        tape = zlib.decompress(base64.b64decode(page["compactBook"]))
        end = page["gateEnd"] + (2 + 24*word) * page["frameEntries"]
        assert end <= len(tape)
        date = sum(w >= 3 for w in tape[:end])
        assert date == page["commissionAndWordEndCredits"][word]
        dates.append(f"{name} {date:,}")
    return " · ".join(dates) + " local credits"


def build(candidate):
    directory = candidate / "openwave/chamber"
    manifest = (directory.parent / "MANIFEST.sha256").read_bytes()
    assert digest(manifest) == MANIFEST, "Candidate evidence manifest differs from pinned release."
    hashes = dict(READERS)
    for line in manifest.decode().splitlines():
        expected, filename = line.split("  ", 1)
        if filename.startswith("chamber/"):
            hashes[Path(filename).name] = expected
    for filename, expected in hashes.items():
        assert digest((directory / filename).read_bytes()) == expected, filename

    sys.path.insert(0, str(directory.resolve()))
    from read import decode, read_all
    from bands import predict
    from verify import recorded_peaks

    def load(filename):
        return json.loads((directory / filename).read_bytes())

    def experiment(key, row, title, prep, scope, slug, files, frames):
        return dict(id=key, title=title, rows=[row], preparation=prep, scope=scope,
                    source=SOURCE+"MEASUREMENTS.md#"+slug, frames=frames,
                    fingerprints=[dict(label=name, value=hashes[name]) for name in files.split()])

    impulses = load("books.json")
    banks = {r["label"]: r for r in impulses["arms"] if r["level"] == 202}
    original = banks["original"]
    words = {k: decode(v["books"]["Ada"]) for k, v in banks.items()}
    for name, arm in banks.items():
        assert words[name] == decode(arm["books"]["Bea"])
    summaries = read_all(impulses)
    assert json.loads(json.dumps(summaries)) == load("results.json")["readings"]
    readings = {r["label"]: r for r in summaries if r["level"] == 202}
    measured = readings["original"]
    settings = original["settings"]

    def end_of(setting):
        return delivery(original, 2*(settings.index(setting)+1))

    assert words["grating also doubled"] == words["original"]
    differing = sum(a != b for a, b in zip(words["original"], words["doubled"], strict=True))
    assert differing == 16
    assert words["original"][20:] == words["doubled"][20:]
    apertures = {}
    for case in load("aperture.json")["tests"]:
        arm = case["acquired"]
        if arm["level"] == 202:
            passed = decode(arm["books"]["Ada"])
            assert passed == decode(arm["books"]["Bea"])
            apertures[case["candidate"]] = passed
    assert apertures == {"original": [1,1,0], "doubled": [1,1,0], "alias": [1,0,0]}

    energy = experiment(
        "rest-energy", "OW-02", "Weighing a prepared wave with kicks",
        "A six-home chamber sends signed impulse readings over funded contacts. A separate grating fixes the wavelength of the applied kicks.",
        "This measures a kinetic coefficient of the mounted chamber. An absolute electron rest energy and identification of a free electron remain open.",
        "ow-02--what-does-the-grating-weigh", "books.json results.json aperture.json read.py", [
            frame("Calibrate two kicks", "The bound preparation receives opposite kicks at 8 and 16 grating units.",
                  end_of("bound/-16"), "Their recoil ratio predicts the work of a stronger kick before that signed word is read.",
                  ("Work at 8", interval(measured["boundWork"][0])), ("Work at 16", interval(measured["boundWork"][1])),
                  ("Forecast at 24", interval(measured["heldWorkPrediction"]))),
            frame("Read the withheld kick", "The sender delivers the signed pair of delays for both directions of the 24-unit kick.",
                  end_of("bound/-24"), "Both observers decode the same result inside the interval set by the earlier kicks.",
                  ("Observed work at 24", interval(measured["boundWork"][2])), ("Previous forecast", interval(measured["heldWorkPrediction"]))),
            frame("Weigh the two chambers", "In two separate runs an adjacent-site preparation receives the same grating kick.",
                  end_of("pair/-8")+" in each run", "The two readers distinguish the original and doubled chambers with the chamber names withheld.",
                  ("Original kinetic mass", interval(measured["kineticMass"], 4)),
                  ("Doubled kinetic mass", interval(readings["doubled"]["kineticMass"], 4)), ("Different words so far", f"{differing} of 20")),
            frame("Change the apparatus", "Separate control runs shift the energy zero or scale the external grating with the chamber.",
                  delivery(original, 28)+" in each run", "The shifted energy zero gives an overlapping mass. Scaling the grating restores every original word.",
                  ("Shifted kinetic mass", interval(readings["shifted energy zero"]["kineticMass"], 4)), ("Restored signed words", "28 of 28")),
            frame("Test a spacing alias", "An independent aperture sends three passage readings for bins 1, 16 and 128.",
                  delivery(arm_for(load("aperture.json")["tests"], "alias"), 3)+" in the aperture run",
                  "A longer-spacing alternative that matched the impulse codes fails at the middle aperture.",
                  ("Original and doubled", "pass · pass · stop"), ("Long-spacing alias", "pass · stop · stop")),
        ])

    difference = measured["siteDifferences"]
    forecast = measured["heldPotentialPredictions"]
    assert measured["linearShapeMatches"] == measured["logShapeMatches"] == [False, False]
    electric = experiment(
        "electric-work", "OW-20", "Does the potential weaken with distance?",
        "Four preparations occupy radial bins of one chamber. Subtracting consecutive energy readings cancels their common kinetic term.",
        "The radial ruler, the binding interaction and its source coupling are supplied. The comparison tests the 1/r shape over these intervals. The native electric coupling and its absolute strength remain open.",
        "ow-20--what-do-three-ranges-measure", "books.json results.json read.py", [
            frame("Set the first interval", "The prepared source is unchanged while the chamber reports the energies at bins 16 and 32.",
                  end_of("site/32"), "Calibrate a 1/r potential on this interval. It predicts a smaller rise on each of the next two intervals.",
                  ("Measured 16 to 32", interval(difference[0], 4)),
                  ("Forecast 32 to 64", interval(forecast[0], 4)), ("Forecast 64 to 128", interval(forecast[1], 4))),
            frame("Double the radius", "A funded signed message carries the energy at bin 64.", end_of("site/64"),
                  "Subtracting the energy at 32 gives the first held reading. Its uncertainty overlaps the 1/r prediction.",
                  ("Measured 32 to 64", interval(difference[1], 4)), ("Forecast", interval(forecast[0], 4))),
            frame("Double the radius again", "The final signed message carries the energy at bin 128.", end_of("site/128"),
                  "The second held interval also agrees. A linear potential and a logarithmic potential each miss both held readings.",
                  ("Measured 64 to 128", interval(difference[2], 4)), ("Forecast", interval(forecast[1], 4)),
                  ("Held intervals matched", "1/r: 2 of 2 · linear: 0 · logarithmic: 0")),
        ])

    bands = predict(measured)
    spectra = load("spectrum.json")
    for n, pair in bands.items():
        assert np.allclose(pair, spectra["bands"]["original"][str(n)], atol=1e-8, rtol=0)
    exposures = {c["arm"]: c for c in load("concrete-spectrum.json") if c["level"] == 202}
    tapes = load("signed-pages.json")
    peaks_by_source, clocks, sample_words = {}, {}, {}
    for source, case in exposures.items():
        recordings, times = [], []
        for who in ("Ada", "Bea"):
            view = case["views"][who]
            fingerprint = view["signedPageSHA256"]
            raw = zlib.decompress(base64.b64decode(tapes[fingerprint]))
            assert digest(raw) == fingerprint
            page = np.frombuffer(raw, dtype=[("dt", "u1"), ("sample", "<i2")])
            times.append(view["first"] + np.cumsum(page["dt"], dtype=np.int64))
            assert times[-1][0] == view["first"] and times[-1][-1] == view["last"]
            assert len(page) == case["checkedSamples"] == 131072
            recordings.append(page["sample"])
        assert np.array_equal(*recordings)
        peaks = recorded_peaks(recordings[0])
        by_band = {str(n): [i for i, f in peaks.items() if lo <= f <= hi] for n, (lo, hi) in bands.items()}
        row, = [r for r in spectra["lookup"] if r["level"] == 202 and r["source"] == source]
        assert by_band == row["binsInPredictedBands"]["original"] and len(peaks) == row["allPeakCount"]
        peaks_by_source[source] = len(peaks), by_band
        clocks[source] = times
        sample_words[source] = recordings[0]
    positions = [indices[0] for indices in peaks_by_source["fillable"][1].values() if len(indices) == 1]
    assert positions == [6828, 9217, 10323, 10924]
    empty_peaks, empty_bands = peaks_by_source["alreadyFull"]
    assert empty_peaks == 3 and not any(empty_bands.values())

    def optical_clock(source, index):
        ada, bea = clocks[source]
        return f"Ada {ada[index]:,} · Bea {bea[index]:,} local credits"

    sources = load("source-frames.json")
    populated, = [r for r in sources["exposures"] if (r["level"], r["arm"], r["mode"]) == (202, "fillable", "coupled")]
    assert populated["inferredInput"] == 1 and populated["AdaKnewAt"] < clocks["fillable"][0][0]
    hidden = [r for r in sources["hiddenGrantControl"] if r["level"] == 202]
    assert len(hidden) == 3 and all(r["netRetention"] == [1, 0] for r in hidden)
    node_data = load("nodes.json")
    node_case, = [r for r in node_data["arms"] if r["native"]["level"] == 202]
    node_book = node_case["native"]
    values = decode(node_book["books"]["Ada"])
    assert values == decode(node_book["books"]["Bea"])
    signs = []
    for start in (8, 16):
        direct = np.array(values[start:start+4])
        assert np.array_equal(direct, -np.array(values[start+4:start+8]))
        relative = np.sign(direct*direct[0]).tolist()
        assert relative == node_data["forecasts"][str(start//8+2)]
        signs.append(" ".join("+" if x > 0 else "−" for x in relative))
    tail = load("tail.json")
    tail_counts = [len(v) for v in tail["withinRegisteredBands"].values()]
    assert tail["sameImpulseCodes"] == 28 and tail_counts == [2,0,1,0]

    optical = experiment(
        "atomic-orbitals", "OW-31", "Four lines and two spatial patterns",
        "The calibrated kinetic and attractive terms of the radial chamber predict four frequency bands. The mounted optical receiver and the local spatial taps have separate acquisition runs.",
        "Each line is predicted for an installed binding operator and a calibrated detector. The repair transports the readings and supplies retention on the protected source preparation. Native particle binding remains open.",
        "ow-31--which-bands-and-nodes-were-predicted",
        "books.json spectrum.json bands.py source-frames.json concrete-spectrum.json signed-pages.json nodes.json tail.json", [
            frame("Predict four bands", "The chamber calibration fixes the coefficients of a finite radial operator.",
                  delivery(original, 28)+" · calibration run", "Bound its transitions before examining the later optical runs. Frequencies are cycles per direct contact.",
                  *((f"Band {n}", interval(pair, 5)) for n, pair in bands.items())),
            frame("Read the source", "A new optical run begins. Bea’s first debit and her first report to Ada identify one retained unit.",
                  f"Ada {populated['AdaKnewAt']} · Bea {populated['BeaKnewAt']} local credits",
                  "The source reading precedes the first optical sample. Concealing a local grant defeats this inference.",
                  ("Inferred retained units", populated["inferredInput"]), ("First optical sample", optical_clock("fillable", 0))),
            frame("Receive a signed sample", "Each direct contact delivers the next calibrated signed sample to the mounted receiver.",
                  optical_clock("fillable", 7), "On contact eight the two local books give the same converter word.",
                  ("Direct contact", 8), ("Signed sample", sample_words["fillable"][7])),
            frame("Open the full spectrum", "The populated-source receiver completes its run of 131,072 signed samples.",
                  optical_clock("fillable", -1), "A registered peak falls in each forecast band. Other peaks lie outside them.",
                  ("Four Fourier bins", ", ".join(f"{i:,}" for i in positions)),
                  ("All resolved peaks", peaks_by_source["fillable"][0]), ("Predicted bands occupied", "4 of 4")),
            frame("Run the source control", "A matched optical run starts with the source unable to retain an additional unit.",
                  optical_clock("alreadyFull", -1)+" · control run", "All three resolved peaks fall outside the four forecast bands.",
                  ("Held bands occupied", "0 of 4"), ("All resolved peaks", empty_peaks)),
            frame("Read the spatial nodes", "A separate run prepares the third and fourth s modes. Four local taps read each prepared phase and its reversal.",
                  delivery(node_book, 24)+" · spatial run",
                  "Sign reversal flips the resolved amplitudes and preserves the relative patterns. The last tap separates the two modes.",
                  ("Tap bins", ", ".join(map(str, node_data["taps"]))), ("Third s mode", signs[0]), ("Fourth s mode", signs[1])),
            frame("Challenge the outer potential", "A separate chamber calculation raises the outer potential by 0.04 beyond radius 20.",
                  "131,072 contact samples · calculated control", "All 28 local calibration words survive. The modified outer potential misses the four-line pattern.",
                  ("Peaks in the four forecast bands", " · ".join(map(str, tail_counts))), ("Original multiplicities", "1 · 1 · 1 · 1")),
        ])
    return [energy, electric, optical]


def arm_for(tests, label):
    matching, = [row["acquired"] for row in tests if row["acquired"]["level"] == 202 and row["candidate"] == label]
    return matching


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path, help="Path to model/candidate_laws/level_indexed_repair")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--check", action="store_true", help="Verify the existing export without writing")
    args = parser.parse_args()
    experiments = build(args.candidate)
    content = json.dumps(experiments, ensure_ascii=False, indent=2) + "\n"
    if args.check:
        assert args.output.read_text() == content, "Existing export differs from the released evidence."
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(content)
    print("Verified", ", ".join(e["id"] for e in experiments), "from released signed detector records.")


if __name__ == "__main__":
    main()
