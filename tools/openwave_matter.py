"""Build or verify two Collider replays from the archived notebooks and junction trials."""

import argparse
import gzip
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile

COMMIT = "1e1aeb2340d8086e3e62f33cabb8d0579bbfa88e"
JUNCTIONS_REVISION = "4ad3c140c8878ea65edfda35ffec2274f83f0eac"
JUNCTIONS_HASH = "e49a21b63d32bae8f71dc48838d020c2f1a310da5742887859c9bf78e9ea0d0e"
EVIDENCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/{revision}/model/candidate_laws/level_indexed_repair/openwave/"
BASE = EVIDENCE.format(revision=COMMIT)
MANIFEST_HASH = "bd6863c842dc91f1f90387a64adaafcb8a4fd0c69a4e066ca4a2469ce6676bbb"
DEFAULT_OUTPUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-matter.json"
)


class Records:
    def __init__(self, candidate):
        self.root = candidate / "openwave"
        manifest = (self.root / "MANIFEST.sha256").read_bytes()
        if sha256(manifest).hexdigest() != MANIFEST_HASH:
            raise ValueError(f"Expected the OpenWave record manifest at RER {COMMIT}")
        self.hashes = {
            name: digest
            for digest, name in (
                s.split(None, 1) for s in manifest.decode().splitlines()
            )
        }

    def read(self, name):
        data = (self.root / name).read_bytes()
        if sha256(data).hexdigest() != self.hashes[name]:
            raise ValueError(f"Record checksum mismatch: {name}")
        return data

    def json(self, name):
        data = self.read(name)
        return json.loads(gzip.decompress(data) if name.endswith(".gz") else data)


def frame(label, substrate, observer, clock, reading, *values):
    return dict(
        label=label,
        substrate=substrate,
        observer=observer,
        clock=clock,
        reading=reading,
        values=[dict(label=k, value=str(v)) for k, v in values],
    )


def flight(records, charge):
    science = records.json("free_flight/results.json")["cases"][0]
    assert science["seed"] == 1477 and science["sources"] == [1, 10]
    saved = records.json("free_flight/flight-books.json.gz")["1477-registered"]
    mark = next(
        row
        for row in records.json("free_flight/in-flight.json")["flights"]
        if row["case"] == "1477-registered" and row["shot"] == 1
    )
    early, selected = science["steps"][:2]
    paths = saved[1]
    near = charge["runs"][0]["apparatus"]["near"]
    marks = []
    for i, path in enumerate(paths):
        last = early["lastSides"][i].copy()
        holder = selected["deposits"][i]
        visits = []
        for leg, (_, u, version, credit, side, v, entry, at_credit, mask) in enumerate(
            path, 1
        ):
            assert holder == u and (last[u] + 1) % 3 == side and near[u][side] == v
            last[u], holder = side, v
            if v == 0:
                visits.append((leg, u, version, entry, at_credit, last.copy()))
        assert last == selected["lastSides"][i]
        marks.append(visits)
    assert mark["nativeLegs"] == list(map(len, paths)) == [109, 109]
    first, second = paths
    assert first[0] == second[0] and first[-1] == second[-1]
    _, u, entry, credit, side, v, _, peer_credit, _ = first[0]
    prep_a, prep_b = [s[0] for s in saved[0]]
    frames = [
        frame(
            "Prepare two copies",
            "From the same cleared bank, arm A funds station 1 and arm B funds 10. Both units are collected before the next release.",
            "Stations 1 and 10 in their respective arms",
            f"A · credit {prep_a[3]} / entry {prep_a[2]} · B · credit {prep_b[3]} / entry {prep_b[2]}",
            "The earlier units leave only station 1 with a different last paid door across the two banks.",
            ("A first payee", prep_a[5]),
            ("B first payee", prep_b[5]),
        ),
        frame(
            "Release from Ada",
            "Both arms give one new unit to Ada. She pays station 5 through her own door 2.",
            "Ada (0) and station 5",
            f"Ada · credit {credit} / entry {entry} · station 5 · credit {peer_credit}",
            "No further grants are supplied during either 109-payment flight.",
            ("Launch", f"{u} → {v}"),
            ("Ada’s door", side),
        ),
    ]
    measured = [m for m in mark["marks"] if m["reader"] == 0]
    descriptions = [
        "Only station 1 has a different last issued door.",
        "The difference has spread across 21 station books. Ada received from different neighbours in the two arms.",
        "Seven stations still have different last issued doors.",
        "The difference is again confined to station 1. The two moving units have both reached Ada.",
    ]
    for n, (a, b, m, text) in enumerate(
        zip(*marks, measured, descriptions, strict=True), 1
    ):
        la, ua, va, ea, ca, sa = a
        lb, ub, vb, eb, cb, sb = b
        support = [i for i, (x, y) in enumerate(zip(sa, sb, strict=True)) if x != y]
        assert (
            support == m["support"]
            and [ca, cb] == m["credits"]
            and [ea, eb] == m["entries"]
        )
        frames.append(
            frame(
                f"Ada’s return {n}",
                f"Arm A · {ua} → 0 on payment {la}. Arm B · {ub} → 0 on payment {lb}.",
                "Ada (0), with the 38 station books pooled at her matched receipts",
                f"Ada · credit {ca} / entry {ea} in both arms",
                text,
                ("Different doors", f"{len(support)} / 38"),
                ("A · sender entry", f"{ua} / {va}"),
                ("B · sender entry", f"{ub} / {vb}"),
            )
        )
    end = first[-1]
    assert (
        selected["decoded"] == [1, 10]
        and science["changedAndNullControls"]["1-1"] is None
    )
    frames.append(
        frame(
            "Collection in both arms",
            "Station 32 makes the terminal issue. The collector has no receipt clock.",
            "Station 32",
            f"Credit {end[3]} / entry {end[2]} in both arms",
            "The cleared books recover the ordered contrast 1 versus 10. The separate same-source control at 1 gives zero contrast.",
            ("Payments per arm", len(first)),
            ("Terminal side", end[4]),
        )
    )
    return dict(
        id="free-flight",
        title="A free flight spreads a recorded difference",
        rows=["OW-04"],
        preparation="Whole Level 0, seed 1477. Clear one common grant at 0, prepare separate single grants at 1 or 10, then release one unit from 0 in each arm.",
        scope="A matched receipt locates each cut on Ada’s clock. The count of changed doors requires pooled notebooks. It shows persistence of a relative response; identifying a moving particle species requires an independent measurement.",
        source=BASE + "MEASUREMENTS.md#ow-04--what-survives-deformation",
        frames=frames,
        paymentsLabel="Arm A · earlier donor 1 · newly released at Ada (0) · collector 40",
        payments=[
            {
                "from": payer,
                "to": payee,
                "sendEntry": version,
                "receiveEntry": entry if entry >= 0 else None,
                "sendCredit": credit,
                "receiveCredit": received if received >= 0 else None,
            }
            for _, payer, version, credit, _, payee, entry, received, _ in first
        ],
    )


def scan(packet, seed, name, owner, arm, charge):
    sheet = arm["reading"][str(owner)]
    meta = sheet["meta"]
    words = packet.read(f"{seed}/{name}/reader-{owner}.bin")
    cuts = []
    credit, pos = meta["coldCredit"], 0
    for lo, hi in meta["scans"]:
        part = words[lo:hi]
        (marker,) = [i for i, w in enumerate(part) if (w & 7) == meta["peerCode"]]
        credit += sum((w & 7) >= 3 for w in words[pos : lo + marker + 1])
        cuts.append((credit, meta["coldLength"] + lo + marker + 1))
        pos = lo + marker + 1
    assert cuts[38] == tuple(sheet["decidedAt"][s] for s in ("credit", "entry"))
    trits = []
    for i in range(38):
        gain = charge["pulseCalibration"][i]["gain"][int(owner == 11)]
        delta = cuts[i + 1][0] - cuts[i][0]
        (digit,) = [n for n in range(3) if 1 <= delta - n * gain <= 5]
        trits.append(digit)
    assert trits == sheet["trits"]
    return cuts, trits


def fingerprint(trits, basis, near):
    # Turn the observed last side into the ready side, then apply each certified
    # parity to the directed-door increments accumulated before that side.
    out = 0
    for bit, sites in enumerate(basis):
        support = set(sites)
        value = sum(
            int(u in support) - int(v in support)
            for u, t in enumerate(trits)
            for v in near[u][: (t + 1) % 3]
        )
        out |= (value % 2) << bit
    return out


def parked(records, charge):
    cert = records.json("charge/certificate.json")
    raw = records.read("charge/paid.zip")
    assert sha256(raw).hexdigest() == cert["paidSHA256"] == charge["paidArchiveSHA256"]
    seed = 1477
    run = next(r for r in charge["runs"] if r["seed"] == seed)
    signatures = next(r for r in cert["checks"] if r["seed"] == seed)["measuredDeltas"]
    basis = cert["certificate"]["basisSupports"]
    assert len(basis) == 10 and all(cert["certificate"]["siteSignatures"])
    times, reports = {}, {}
    with ZipFile(BytesIO(raw)) as packet:
        for name in (
            "blank",
            "odd",
            "double",
            "triple",
            "neighbours",
            "six",
            "distinct_halves",
        ):
            results = [
                scan(packet, seed, name, h, run["arms"][name], charge) for h in (0, 11)
            ]
            assert results[0][1] == results[1][1]
            times[name] = [r[0] for r in results]
            reports[name] = results[0][1]
    fps = {
        name: fingerprint(digits, basis, run["apparatus"]["near"])
        for name, digits in reports.items()
    }
    for name in fps:
        assert fps[name] ^ fps["blank"] == signatures[name]
    assert (
        reports["triple"] == reports["neighbours"]
        and reports["six"] == reports["distinct_halves"]
    )

    def clocks(name, index=38):
        a, b = [r[index] for r in times[name]]
        return f"Ada · credit {a[0]:,} / entry {a[1]:,} · Bea · credit {b[0]:,} / entry {b[1]:,}"

    signal = times["odd"][0]
    one_frame = frame(
        "Read the single funded station",
        "One unit was released at 6 and collected. The subsequent scan reports station 6’s earlier last issue.",
        "Ada (0), gate 6 on her scanner",
        f"Ada · credits {signal[6][0]:,} to {signal[7][0]:,}",
        "Two paid delimiters enclose a calibrated credit interval. Its decoded digit identifies the earlier paid side at 6.",
        ("Credit interval", signal[7][0] - signal[6][0]),
        ("One pulse at 6", charge["pulseCalibration"][6]["gain"][0]),
        ("Last side at 6", reports["odd"][6]),
    )
    frames = [
        frame(
            "Measure the blank",
            "The laboratory leaves the cleared bank at its opening directions and pays for a full 38-station scan.",
            "Ada (0) and Bea (11), separate local books",
            clocks("blank"),
            "Both readers decode all 38 directions. This scan supplies the reference for the ten changes of parity.",
            ("Working stations", 38),
            ("Blank contrast", "0000000000"),
        ),
        one_frame,
        frame(
            "Complete the single-unit scan",
            "Both readers finish the scan after station 37’s report.",
            "Ada and Bea",
            clocks("odd"),
            "Their direction lists agree. Relative to the blank, the response has a nonzero ten-bit signature. Adding any two identical responses would give zero in every bit.",
            ("Ten-bit change", f"{signatures['odd']:010b}"),
            ("Possible donor sites with nonzero change", "38 / 38"),
        ),
        frame(
            "Double at the same station",
            "On a separate copy, station 6 receives two units and clears them before the scan.",
            "Ada and Bea",
            clocks("double"),
            "The ten-bit change vanishes. A zero signature can therefore include two genuine units.",
            ("Ten-bit change", f"{signatures['double']:010b}"),
        ),
        frame(
            "Split three actual units",
            "Compare three units at 6 with one unit at each of 3, 9 and 21. Both preparations clear.",
            "Ada and Bea, at the same respective scan-end credits in both arms",
            clocks("triple"),
            "The whole 38-door reading agrees across these two ways of supplying three units. This split is representable on the measured instrument.",
            ("Matched door reports", "38 / 38"),
            ("Ten-bit change", f"{signatures['triple']:010b}"),
        ),
        frame(
            "Recombine the two triples",
            "Compare the pooled triples with six units at station 6 on a fresh copy.",
            "Ada and Bea",
            clocks("six"),
            "Their entire scanned response agrees again and the combined signature is zero.",
            ("Matched door reports", "38 / 38"),
            ("Ten-bit change", f"{signatures['six']:010b}"),
        ),
    ]
    mobile = records.json("charge/mobile.json")
    witness = next(a for a in mobile["arms"] if a["seed"] == seed)["witness"]
    assert witness["sources"] == [7, 20] and {0, 11} <= set(
        witness["identicalNonemptyBooks"]
    )
    words = witness["orderedReading"]
    for h, owner in ((0, "Ada"), (11, "Bea")):
        first, last = words[str(h)][0], words[str(h)][-1]
        frames.append(
            frame(
                f"Mobile control · {owner}",
                "Release one unit from 7 in one copy or from 20 in the other. Compare the reader’s complete moving-packet window.",
                f"{owner} ({h})",
                f"Credits {first[1]}–{last[1]} / entries {first[2]}–{last[2]} on both arms",
                f"{owner} receives from {first[4]} first and finishes by paying {last[4]} in both arms. The source alternatives have distinct parked signatures.",
                ("Identical local entries", len(words[str(h)])),
                (
                    "Parked change · donor 7",
                    f"{cert['certificate']['siteSignatures'][7]:010b}",
                ),
                (
                    "Parked change · donor 20",
                    f"{cert['certificate']['siteSignatures'][20]:010b}",
                ),
            )
        )
    junctions = (records.root / "charge/junctions/replay.json").read_bytes()
    if sha256(junctions).hexdigest() != JUNCTIONS_HASH:
        raise ValueError(f"Junction replay differs from the evidence in {JUNCTIONS_REVISION}")
    supplement = json.loads(junctions)
    assert supplement["id"] == "parked-charge" and supplement["rows"] == ["OW-01"]
    source = EVIDENCE.format(revision=JUNCTIONS_REVISION) + "charge/junctions/README.md"
    frames.extend({**frame, "source": source} for frame in supplement["frames"])
    return dict(
        id="parked-charge",
        title="What can returning probes tell a junction about the source of an odd response?",
        rows=["OW-01"],
        preparation="On a whole Level 0 sphere, Ada and Bea scan 38 paid directions after collection. On further settled openings, two junctions compare single and double releases, then use cleared probes to distinguish possible donors.",
        scope="An odd response rules out two equal halves with no residual. At a junction the work can move while part of the source reading stays at an earlier payer. The source tests compare single releases and the blank on calibrated openings. Identifying these parities with electric charge requires an independent measurement.",
        source=BASE + "MEASUREMENTS.md#ow-01--can-two-equal-responses-make-one",
        frames=frames,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "candidate",
        type=Path,
        help="Public Level Indexed Repair candidate directory",
    )
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify the existing export without writing",
    )
    args = parser.parse_args()
    if not __debug__:
        parser.error("Enable assertions to verify source records")
    records = Records(args.candidate)
    charge = records.json("charge/results.json")
    experiments = [flight(records, charge), parked(records, charge)]
    data = (json.dumps(experiments, ensure_ascii=False, indent=2) + "\n").encode()
    if args.check:
        if args.output.read_bytes() != data:
            raise ValueError("Replay differs from the verified source records")
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(data)
    print(sha256(data).hexdigest(), [(e["id"], len(e["frames"])) for e in experiments])


if __name__ == "__main__":
    main()
