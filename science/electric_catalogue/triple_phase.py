"""Test a coherent three-position comparison on a measured alternating-birth face."""

import argparse
from collections import defaultdict
from fractions import Fraction
from functools import cache
from itertools import product
import json
from math import prod
from pathlib import Path
import subprocess

from cryptography.hazmat.primitives.serialization import load_pem_public_key

from identity_audit import ROOT, require
from verify import sha


@cache
def repair(binary, first, second):
    output = subprocess.check_output([binary, "repair", str(first), str(second), "0"], text=True)
    terms = [json.loads(line) for line in output.splitlines()]
    require(
        all(t["candidate"] == "161baf823dbdb809627b254cf5c2020964460dc2" for t in terms), "Unexpected kernel"
    )
    return terms


def face_input(observations, run):
    folder = observations / "audits" / (run + "-defect-catalogue")
    register = folder / "assays/lepton-triple.json"
    key = folder / "discovery-public-key.pem"
    require(
        sha(key) == "0a2e88c82e4d651ae5b2332672e9f70f6df8afe364c39a319f9a9f92c3f318f0",
        "Unexpected release key",
    )
    load_pem_public_key(key.read_bytes()).verify(
        register.with_suffix(".ed25519").read_bytes(), register.read_bytes()
    )
    assay = json.loads(register.read_bytes())
    native = observations / run / "manifest.json"
    census = folder / "assays" / (run + ".json")
    controls = folder / "assays/discriminator.json"
    require(
        assay["run"] == run
        and assay["release"] == "20261203-electric-seams-v1"
        and sha(native) == assay["native_manifest_sha256"]
        and sha(folder / "catalogue/catalogue.json") == assay["catalogue_sha256"]
        and sha(census) == assay["products"]["census"]["sha256"]
        and sha(controls) == assay["products"]["discriminator"]["sha256"],
        "Face acquisition mismatch",
    )
    face = json.loads(census.read_bytes())["faces"]["examples"]["lower_z"]
    (witness,) = [c for c in json.loads(controls.read_bytes()) if c["run"] == run]
    edges = face["strict_oriented_edges"]
    require(
        face["face_id"] == witness["face_id"]
        and edges == witness["oriented_strict_seams"]
        and len(edges) == 3
        and len({p for edge in edges for p in edge}) == 6
        and "lower_z" in face["three_terminal_records"]
        and [s["primary_flux_thirds"] for s in face["signed_strict_readings"]]
        == witness["actual_primary_flux_thirds"],
        "Missing disjoint tagged three-repair face",
    )
    return assay, sha(register), face, witness


def panel(words, flip):
    weight = Fraction()
    # A single projector retains one lower at the three oriented first ends.
    # It must not record which end. Trace the collar in both apertures.
    joint = defaultdict(Fraction)
    restricted = defaultdict(Fraction)
    for terms in words:
        firsts = tuple(t["output"][0] for t in terms)
        if firsts.count(5) != 1:
            continue
        amplitude = prod(Fraction(t["amplitude_halves"], 2) for t in terms)
        if flip is not None and firsts[flip] == 5:
            amplitude = -amplitude
        coins = tuple(t["coin"] for t in terms)
        held = tuple(t["output"][1] for t in terms)
        fields = tuple(t["outward_change_thirds"] for t in terms)
        weight += amplitude**2
        joint[coins] += amplitude
        restricted[coins, held, fields] += amplitude

    # In a three-word equal-phase projector each entry is 1/3. Summing
    # amplitudes inside an unread-word block implements its partial trace.
    def probability(blocks):
        return sum(a * a for a in blocks.values()) / (3 * weight)

    return dict(
        accepted=str(weight),
        full_symmetric_given_acceptance=str(probability(joint)),
        first_ends_only_symmetric_given_acceptance=str(probability(restricted)),
        distinct_unread_words_per_collar=len(restricted) // len(joint),
    )


def experiment(observations, run, binary):
    assay, digest, face, witness = face_input(observations, run)
    bookings = face["signed_strict_readings"]
    branches = []
    for b in bookings:
        loads = b["before_load"], b["partner_before_load"]
        require(sorted(loads) == [0, 2], "Unexpected strict birth preparation")
        terms = repair(binary, *(6 if load == 2 else 0 for load in loads))
        require(
            any(t["outward_change_thirds"] == b["primary_flux_thirds"] for t in terms),
            "Archived flux outside kernel support",
        )
        for t in terms:
            require(
                sorted(t["output"]) == [4, 5]
                and t["outward_flux_thirds"] == [t["outward_change_thirds"], -t["outward_change_thirds"]],
                "Changed joint sharp support",
            )
        branches.append(terms)
    words = list(product(*branches))
    require(
        len(words) == 64
        and sum(prod(Fraction(t["amplitude_halves"], 2) ** 2 for t in w) for w in words) == 1,
        "Probability over collar and stock records differs",
    )
    baseline = panel(words, None)
    flipped = [panel(words, edge) for edge in range(3)]
    require(
        all(
            p["accepted"] == "3/8"
            and p["first_ends_only_symmetric_given_acceptance"] == "1/3"
            and p["distinct_unread_words_per_collar"] == 3
            for p in (baseline, *flipped)
        ),
        "Invalid restricted comparison",
    )
    require(
        baseline["full_symmetric_given_acceptance"] == "1"
        and all(p["full_symmetric_given_acceptance"] == "1/9" for p in flipped),
        "Joint phase control failed",
    )
    # Ordinary repair after settlement is the identity whenever a weak stock
    # participates, even across the boundary of this aperture.
    quiet_inputs = {(a, b) for a, b in product(range(7), repeat=2) if a in (4, 5) or b in (4, 5)}
    for a, b in quiet_inputs:
        (term,) = repair(binary, a, b)
        require(
            term["output"] == [a, b]
            and term["amplitude_halves"] == 2
            and term["coin"] is None
            and term["outward_change_thirds"] == 0,
            "Ordinary service can alter a formed weak stock",
        )
    return dict(
        schema="ldc.three-birth-phase-comparison.v1",
        run=run,
        release=assay["release"],
        native_manifest_sha256=assay["native_manifest_sha256"],
        catalogue_sha256=assay["catalogue_sha256"],
        signed_assay_sha256=digest,
        candidate="161baf823dbdb809627b254cf5c2020964460dc2",
        component_id=witness["component_id"],
        face_id=face["face_id"],
        archive=dict(
            oriented_seams=face["strict_oriented_edges"],
            sharp_receipts=bookings,
            terminal_labels=face["three_terminal_records"],
            third_receipts=face["third_receipts"],
        ),
        preparation="Fresh three disjoint sharp double/vacancy inputs in the measured orientations. Each forming seam starts at reference flux zero. Keep the completed stock and electric amplitudes coherent. No sharp record of the selected position is copied. Sum over all eight collar coin words.",
        detector="An added ideal joint projector accepts exactly one lower weak stock among the three oriented first ends without reading its address. A second supplied projector tests the equal-phase superposition of the three complete stock/link words, separately in each collar sector. A matched diagonal phase pulse flips the lower stock at one first end. In the restricted calculation the held ends and electric links are unread.",
        baseline=baseline,
        one_end_phase_flip=flipped,
        ordinary_primary_repair=dict(
            ordered_weak_inputs_checked=len(quiet_inputs),
            output_eigenvalue_on_settled_words=1,
            distinct_eigenphases=1,
        ),
        implication="The full supplied detector resolves the phase control. Tracing out the orthogonal held and link words gives the same diagonal three-position density for both preparations. Repeating the ordinary primary repair on these settled weak stocks gives no relative phase. The exposure, selection and phase reference are supplied in this comparison; a naturally transported three-generation register and its rest frequencies remain unresolved.",
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path)
    cli.add_argument("run", choices=["level202-r2582", "level202-r3000", "level202-r7904"])
    cli.add_argument("output", type=Path)
    cli.add_argument("--binary", type=Path, default=ROOT / "target/release/lss")
    args = cli.parse_args()
    receipt = experiment(args.observations, args.run, args.binary)
    args.output.write_text(json.dumps(receipt, indent=2) + "\n")
    print(receipt["run"], receipt["component_id"], receipt["baseline"], flush=True)
