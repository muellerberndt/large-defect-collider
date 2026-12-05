"""Two-gateway colour comparison with separate source and resident custody reads."""

import argparse
import hashlib
from itertools import permutations, product
import json
from math import log, sqrt
from pathlib import Path
import subprocess

import numpy as np
from scipy.linalg import expm

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "docs/LSS/data"
CAMERA = DATA / "player-electric/journal.json"
WASM = ROOT / "docs/LSS/engine/lss.wasm"
PIN = DATA / "excitations/level202-r3000.json"
SOURCE, CENTRAL, RECEIVER = 1597151106, 1597151118, 1597151113
EXPOSURE = 5
SHOTS = 1 << 24
SEED = 2026120512
ALPHA = 0.01
ARMS = ("open_source_modulation", "closed_receiver_gateway", "open_resident_calibration")
TAGS = ("source", "resident", "other")
READS = (*TAGS, "tag_ignored")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def graph_and_material():
    code = """
      import assert from 'node:assert/strict';
      import {readFileSync} from 'node:fs';
      import {icosahedron} from './docs/LSS/sphere-geometry.js';
      import {materialTerms} from './docs/LSS/electric-field.js';
      const binary = readFileSync('docs/LSS/engine/lss.wasm');
      const {instance: {exports}} = await WebAssembly.instantiate(binary);
      for (const a of [1, 2, 3]) for (const b of [1, 2, 3]) {
        const [out] = materialTerms(exports, 'exchange', a, b);
        assert.deepEqual([out.left, out.right, out.amplitudeHalves, out.changeThirds], [b, a, 2, 0]);
        assert.deepEqual([out.coin, out.collar], [null, null]);
      }
      console.log(JSON.stringify(icosahedron.faces));
    """
    faces = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT))
    return {tuple(sorted((face[i - 1], face[i]))) for face in faces for i in range(3)}


def route(camera, internal_edges):
    rows = {r[0]: r for r in camera["nodes"]}
    assert camera["center"] == CENTRAL
    addresses = []
    gates = []
    for a, b in ((SOURCE, CENTRAL), (CENTRAL, RECEIVER)):
        source, target = rows[a], rows[b]
        i = source[4].index(b)
        j = source[5][i]
        assert target[4][j] == a and target[5][j] == i
        assert source[6][i] >> 4 == target[6][j] >> 4 == 0
        assert source[7][i] == target[7][j] > 0
        assert source[8][i] == target[8][j] == 0
        addresses.append((source[3][i], target[3][j]))
        gates.append({
            "owner_offsets": [a, b], "archive_rows": [source[2], target[2]],
            "slots": [i, j], "ports": addresses[-1], "primary_words": [source[6][i], target[6][j]],
            "service_rank": source[7][i], "primary_outward_change_thirds": [source[8][i], target[8][j]],
        })
    entrance, exit_port = addresses[0][1], addresses[1][0]
    assert tuple(sorted((entrance, exit_port))) not in internal_edges
    middle = next(p for p in range(12) if tuple(sorted((entrance, p))) in internal_edges
                  and tuple(sorted((p, exit_port))) in internal_edges)
    return [(SOURCE, addresses[0][0]), (CENTRAL, entrance), (CENTRAL, middle),
            (CENTRAL, exit_port), (RECEIVER, addresses[1][1])], gates


def custody(closed):
    """The two tags transform with the same full-stock permutation as the colour payloads."""
    count = 5
    edges = [(i, i+1) for i in range(count - 1 - closed)]
    states = list(permutations(range(count), 2))
    labels = {word: i for i, word in enumerate(states)}
    h = np.zeros((len(states), len(states)))
    for a, b in edges:
        exchange = {a: b, b: a}
        for i, word in enumerate(states):
            target = tuple(exchange.get(position, position) for position in word)
            h[i, i] += 0.5
            h[i, labels[target]] -= 0.5
    prepared = (0, count-1)
    amplitudes = expm(-1j*EXPOSURE*h)[:, labels[prepared]]
    eigs, basis = np.linalg.eigh(h)
    independent = basis @ (np.exp(-1j*EXPOSURE*eigs) * basis[labels[prepared]])
    assert np.allclose(independent, amplitudes, atol=1e-12, rtol=0)
    probabilities = abs(amplitudes)**2
    tagged = [probabilities[[word[i] == count-1 for word in states]].sum() for i in range(2)]
    # Independently construct the whole-stock swap on every five-label permutation.
    # Symmetrizing the three identical spectator labels reproduces the two-tag preparation.
    words = list(permutations(range(count)))
    word_index = {word: i for i, word in enumerate(words)}
    full = np.eye(len(words))
    lift = np.zeros((len(words), len(states)))
    for i, word in enumerate(words):
        lift[i, labels[(word.index(0), word.index(1))]] = 1/sqrt(6)
    full_h = np.zeros((len(words), len(words)))
    for a, b in edges:
        exchanged = [word[:a] + (word[b], word[a]) + word[b+1:] for word in words]
        full_h += (full - full[:, [word_index[word] for word in exchanged]])/2
    assert np.allclose(full_h @ lift, lift @ h, atol=1e-12, rtol=0)
    complex_full = expm(-1j*EXPOSURE*full_h) @ lift[:, labels[prepared]]
    assert np.allclose(complex_full, lift @ amplitudes, atol=1e-12, rtol=0)
    return np.array([*tagged, 1-sum(tagged)])


def colour_generators():
    g = []
    for i, j in ((0, 1), (0, 2), (1, 2)):
        a = np.zeros((3, 3), complex)
        a[i, j] = a[j, i] = 1
        g.extend((a, 1j * (np.tril(a) - np.triu(a))))
    g.extend((np.diag([1, -1, 0]), np.diag([1, 1, -2])/sqrt(3)))
    return np.array(g)


def acquire():
    rng = np.random.default_rng(SEED)
    generators = colour_generators()
    ident = np.eye(3)
    detectors = (ident + generators / 2)/2
    # Count each signed setting across its four analysed outcomes before using a rank lower bound.
    settings = len(ARMS) * 8**2 * 2 * len(READS)
    radius = sqrt(log(2*settings/ALPHA)/(2*SHOTS))
    threshold = 16*radius
    result = {}
    for arm in ARMS:
        tag = custody(arm == ARMS[1])
        driven_tag = 1 if arm == ARMS[2] else 0
        exact = np.zeros((4, 8, 8))
        measured = np.zeros_like(exact)
        banks = []
        for i, j in product(range(8), repeat=2):
            for sign in (-1, 1):
                q = np.empty(6)
                prepared = (ident + sign*generators[i]/2)/3
                stocks = [ident/3, ident/3, ident/3]
                stocks[driven_tag] = prepared
                for k in range(3):
                    bright = float(np.trace(stocks[k] @ detectors[j]).real)
                    q[2*k:2*k+2] = tag[k]*np.array([bright, 1-bright])
                assert np.isclose(q.sum(), 1, atol=1e-12, rtol=0)
                counts = rng.multinomial(SHOTS, q)
                banks.append(counts.tolist())
                exact[:3, j, i] += sign*q[::2]
                exact[3, j, i] += sign*q[::2].sum()
                measured[:3, j, i] += sign*counts[::2]/SHOTS
                measured[3, j, i] += sign*counts[::2].sum()/SHOTS
        forecast = np.zeros_like(exact)
        forecast[driven_tag] = np.eye(8)*tag[driven_tag]/6
        forecast[3] = forecast[driven_tag]
        assert np.allclose(exact, forecast, atol=1e-12, rtol=0)
        readouts = {}
        for name, ideal, sample in zip(READS, exact, measured, strict=True):
            singular = np.linalg.svd(sample, compute_uv=False)
            assert max(abs(ideal-sample).flatten()) <= 2*radius
            readouts[name] = {
                "exact_singular_value": float(np.linalg.norm(ideal, 2)),
                "measured_singular_values": singular.tolist(),
                "resolved_rank_lower_bound_99": int((singular > threshold).sum()),
            }
        result[arm] = {"receiver_tag_probabilities": dict(zip(TAGS, tag.tolist(), strict=True)),
                       "readouts": readouts, "raw_count_banks": banks}
    assert [[a["readouts"][x]["resolved_rank_lower_bound_99"] for x in READS]
            for a in result.values()] == [[8, 0, 0, 8], [0, 0, 0, 0], [0, 8, 0, 8]]
    return {
        "receiver_exposure": EXPOSURE, "simulated_shots_per_signed_setting": SHOTS, "seed": SEED,
        "raw_bank_order": "Drive generator major, analyser generator minor, negative then positive sign. Outcomes "
                          "are source-tag bright/dark, resident-tag bright/dark, other bright/dark.",
        "generator_order": ["RG X", "RG Y", "RB X", "RB Y", "GB X", "GB Y", "RG Z", "RGB Z"],
        "joint_probability_simultaneous_99_radius": radius, "matrix_operator_99_radius": threshold,
        "arms": result,
    }


def run(native_manifest):
    camera = json.loads(CAMERA.read_bytes())
    pin = json.loads(PIN.read_bytes())
    manifest_digest = pin["native_manifest_sha256"]
    if native_manifest is not None:
        assert digest(native_manifest) == manifest_digest
        manifest = json.loads(native_manifest.read_bytes())
        assert manifest["run"] == camera["run"] and manifest["release"] == camera["release"]
        files = manifest["files"]
        assert files[f"{camera['run']}/material/rows.u8"]["sha256"] == camera["material_sha256"]
        assert files[f"{camera['run']}/level202-central-journal.npz"]["sha256"] == camera["journal_sha256"]
    ports, gates = route(camera, graph_and_material())
    return {
        "schema": "ldc.colour-tagged-response.v1", "run": camera["run"], "release": camera["release"],
        "native_manifest_sha256": manifest_digest, "camera_sha256": digest(CAMERA),
        "engine_wasm_sha256": digest(WASM), "primitive_path": ports, "gateway_receipts": gates,
        "preparation": "Commission five colour stocks with charge +e/3 each, a separate tag on the source "
                       "and on the receiver resident, and no tag on the three middle ports. For generator G the "
                       "matched source colour densities are (I ± G/2)/3. Read receiver tag and analyser "
                       "effect (I + G/2)/2 together. In the detector calibration, modulate the resident "
                       "preparation instead. The undriven tagged stock uses I/3, prepared independently of "
                       "the driven stock. The three plain stocks share one common uniform draw from the "
                       "three pure colour labels. They have identical payload within each draw.",
        "scope": "The camera supplies gateway readouts and geometry. The paired preparations, custody tags, "
                 "and simultaneous continuous exchange on the five primitive ports are commissioned. "
                 "The readouts are simulated local probabilities and synthetic count banks. Exposure is "
                 "an exchange unit. The preserved electric comparisons are relative to the common preparation.",
        **acquire(),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--native-manifest", type=Path, help="Optional mounted release manifest to authenticate")
    args = parser.parse_args()
    print(json.dumps(run(args.native_manifest), indent=2))
