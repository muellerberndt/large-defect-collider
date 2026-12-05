"""Commissioned compact-mode exchange comparison on a replayed electric birth."""
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
from scipy.linalg import null_space

ROOT = Path(__file__).resolve().parents[2]
PILOT = 1597151117, 1597151114  # Level 202 chart offsets
MANIFEST = "4c394867bb29e6f11a783817708eb7e04e65405d9b2185c72eda04bb01a3bb47"


def add_exchange(operator, left, right):
    operator[left, left] += 0.5
    operator[right, right] += 0.5
    operator[left, right] -= 0.5
    operator[right, left] -= 0.5


def camera_inputs():
    camera = ROOT / "docs/LSS/data/player-electric/journal.json"
    packet = json.loads(camera.read_bytes())
    rows = {row[0]: row for row in packet["nodes"]}
    faces = json.loads(subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {icosahedron} from './docs/LSS/sphere-geometry.js';"
        "console.log(JSON.stringify(icosahedron.faces));",
    ], cwd=ROOT))
    edges = sorted({tuple(sorted((face[i], face[(i+1) % 3])))
                    for face in faces for i in range(3)})
    home = np.zeros((12, 12))
    for left, right in edges:
        add_exchange(home, left, right)
    return packet, rows, edges, home, hashlib.sha256(camera.read_bytes()).hexdigest()


def run():
    packet, rows, edges, home, digest = camera_inputs()
    result = {"release": packet["release"], "run": packet["run"], "manifest_sha256": MANIFEST,
              "camera_sha256": digest,
              "exchange_frequency": (np.sqrt(5)-1)/2,
              "selection": "Pilot, then first 12 strict births in ascending source-offset order "
                           "inside ring 40 with disjoint radius-three source collars. "
                           "The smaller offset is the follow-up source.",
              "sites": []}
    used = set()
    for source, receiver in [PILOT] + [(key, peer) for key in sorted(rows) if rows[key][1] <= 40
                                       for gate, peer in enumerate(rows[key][4])
                                       if key < peer and rows[peer][1] <= 40 and rows[key][6][gate] >> 4 == 1]:
        collar = {source}
        for _ in range(3):
            collar |= {peer for key in collar for peer in rows[key][4]}
        if collar.isdisjoint(used):
            used.update(collar)
            result["sites"].append(measure(rows, home, edges, source, receiver))
        if len(result["sites"]) == 13:
            break
    assert len(result["sites"]) == 13
    return result


def compact_preparation(home, mouths):
    modes = null_space(np.vstack([home - 3*np.eye(12), np.eye(12)[mouths]]))
    assert modes.shape[1] > 0
    # Fix the preparation using the first home port with a nonzero compact projection.
    port = next(i for i in range(12) if np.linalg.norm(modes[i]) > 1e-9)
    weights = modes[port] / np.linalg.norm(modes[port])
    return modes, port, weights


def collar_operator(rows, home, cells, closed_edge=None):
    index = {key: i for i, key in enumerate(sorted(cells))}
    operator = np.kron(np.eye(len(cells)), home)
    for key in cells:
        row = rows[key]
        for gate, peer in enumerate(row[4]):
            if peer in cells and peer > key and (key, peer) != closed_edge:
                reverse = row[5][gate]
                assert rows[peer][4][reverse] == key and rows[peer][5][reverse] == gate
                add_exchange(operator, 12*index[key]+row[3][gate],
                             12*index[peer]+rows[peer][3][reverse])
    return index, operator


def measure(rows, home, edges, source_key, receiver_key):
    source = rows[source_key]
    slot = source[4].index(receiver_key)
    assert source[6][slot] >> 4 == 1
    mouth = source[3][slot]
    modes, port, weights = compact_preparation(home, source[3])
    result = {"source_offset": source_key, "receiver_offset": receiver_key,
              "preparation_port": port, "source_mouth": mouth, "collars": []}
    cells = {source_key}
    for radius in (1, 2, 3):
        cells |= {peer for key in cells for peer in rows[key][4]}
        index, operator = collar_operator(rows, home, cells)
        offset = 12*index[source_key]
        initial = np.zeros((len(operator), modes.shape[1]))
        initial[offset:offset+12] = modes
        assert np.linalg.norm(operator @ initial - 3*initial) < 1e-10
        energies, vectors = np.linalg.eigh(operator)
        line = vectors[:, abs(energies - ((5+np.sqrt(5))/2)) < 1e-8]
        # Cross-check the spectral projector against the null space of the shifted operator.
        independent = null_space(operator - ((5+np.sqrt(5))/2)*np.eye(len(operator)), rcond=1e-10)
        assert np.allclose(line @ line.T, independent @ independent.T, atol=1e-9, rtol=0)
        detector = 12*index[receiver_key] + rows[receiver_key][3][source[5][slot]]
        amplitudes = {}
        fixed = {}
        idle = float(abs(line[detector] @ (line.T @ initial) @ weights))
        assert idle < 1e-10
        for left, right in edges:
            if mouth in (left, right):
                kicked = initial.copy()
                kicked[[offset+left, offset+right]] = initial[[offset+right, offset+left]]
                fixed[f"{left}-{right}"] = float(abs(line[detector] @ (line.T @ kicked) @ weights))
                # Maximum amplitude over the normalized two-dimensional source space.
                amplitudes[f"{left}-{right}"] = float(np.linalg.norm(line[detector] @ (line.T @ kicked)))
        result["collars"].append({"radius": radius, "cells": len(cells),
                                  "idle_line_amplitude": idle, "fixed_mode_amplitudes": fixed,
                                  "maximum_over_source_modes": amplitudes})
    return result


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
