"""Exact colour-stock selection rule for the compact charged joined-seam model.

From the collider run ../reverse-engineering-reality/.venv/bin/python -B
science/colour_birth_sector.py. The output is a deterministic proof receipt.
"""

from hashlib import sha256
from itertools import product
import json
from pathlib import Path
import sys

import numpy as np
import sympy as sp

ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
sys.path.insert(0, str(RER))
from model.candidate_laws.contrast_memory_spherical_v1.law import LABELS
from model.experiments.joined_seam.current_epoch import PAULI, oriented_cell_frames, port_generators
from model.experiments.joined_seam.replay import DOUBLE, KAPPA, LOADS, VACANT, WEAK_DOWN, WEAK_UP, charged_write
from model.candidate_laws.reciprocal_seam.openwave.row_02.defect_comparison.blind_spectroscopy.phase_access import port_pulses


COLOURS = {1, 2, 3}
PAIRS = tuple(product(range(len(LOADS)), repeat=2))
N = len(PAIRS)


def count(pair):
    return sum(code in COLOURS for code in pair)


def check_preservation(matrix, outputs, inputs):
    """Exact entries of N_out A - A N_in are (n_row - n_col) A_row,col."""
    entries = matrix.todok()
    assert all(outputs[row] == inputs[col] for row, col in entries)
    return len(entries)


def seam_certificate():
    written = [(coin, d, left, right) for coin, d in LABELS for left, right in PAIRS]
    address = {word: i for i, word in enumerate(written)}
    nb = tuple(map(count, PAIRS))
    nw = tuple(count(w[-2:]) for w in written)
    full = nb + nw
    size = len(written)
    w = sp.MutableSparseMatrix(size, N, {})
    swap = sp.MutableSparseMatrix(N, N, {})
    contrast = sp.MutableSparseMatrix(N, N, {})
    reversal = sp.MutableSparseMatrix(size, size, {})
    d2 = sp.MutableSparseMatrix(size, size, {})
    for j, (a, b) in enumerate(PAIRS):
        swap[PAIRS.index((b, a)), j] = 1
        contrast[j, j] = (LOADS[a]-LOADS[b])**2
        column = charged_write(a, b)
        assert sum(amp**2 for amp in column.values()) == 1
        for word, amp in column.items():
            w[address[word], j] = amp
    for j, (coin, d, a, b) in enumerate(written):
        reversed_word = (coin, -d, b, a) if d == 0 else (coin, -d, a, b)
        reversal[address[reversed_word], j] = 1
        d2[j, j] = d*d

    b_eye, m_eye = sp.SparseMatrix.eye(N), sp.SparseMatrix.eye(size)
    blank_zero = sp.SparseMatrix.zeros(N, N)
    assert w.T*w == b_eye and reversal*w == w*swap and d2*w == w*contrast
    complement = m_eye-w*w.T
    echo = blank_zero.row_join(w.T).col_join(w.row_join(complement))
    memory = (m_eye-reversal)/2 + KAPPA*d2
    h = echo*sp.SparseMatrix.diag(blank_zero, memory)*echo
    assert echo*echo == sp.SparseMatrix.eye(N+size)
    assert h[:N, :N] == (b_eye-swap)/2 + KAPPA*contrast and h[N:, :N].nnz() == 0
    checks = {
        "write": check_preservation(w, nw, nb), "unwrite": check_preservation(w.T, nb, nw),
        "blank_swap": check_preservation(swap, nb, nb), "blank_contrast_squared": check_preservation(contrast, nb, nb),
        "written_reversal": check_preservation(reversal, nw, nw),
        "written_contrast_squared": check_preservation(d2, nw, nw),
        "written_image_complement": check_preservation(complement, nw, nw),
        "full_echo": check_preservation(echo, full, full),
        "written_generator": check_preservation(memory, nw, nw),
        "echo_conjugated_generator": check_preservation(h, full, full),
    }
    for pair in ((DOUBLE, VACANT), (VACANT, DOUBLE)):
        birth = charged_write(*pair)
        for word, amp in birth.items():
            assert set(word[-2:]) == {WEAK_UP, WEAK_DOWN} and count(word[-2:]) == 0 and amp != 0
    seed = PAIRS.index((1, VACANT))
    arrival = PAIRS.index((VACANT, 1))
    # exp(-i pi (I-S)/2)=S and exp(-i pi kappa (delta n)^2)=1 on every column.
    assert KAPPA % 2 == 0 and swap[:, seed] == b_eye[:, arrival]
    return {"blank_columns": N, "written_columns": size, "full_dimension": N+size,
            "blank_sector_dimensions_n0_n1_n2": [nb.count(n) for n in range(3)],
            "full_sector_dimensions_n0_n1_n2": [full.count(n) for n in range(3)],
            "nonzero_matrix_entries_checked": checks,
            "two_strict_orientations_total_colour_probability": [0, 0],
            "one_seed_blank_pi_SWAP": {"incoming": [1, VACANT], "outgoing": [VACANT, 1],
                                        "receiver_colour_probability": 1}}


def port_certificate():
    frame, conjugate = oriented_cell_frames()
    colour = sp.diag(1, 1, 1, 0, 0)
    flags = [1, 1, 1, 0, 0]
    epoch = port_generators(frame, conjugate)
    formal = []
    seed_switch_ports = []
    frames = [np.array(v.evalf(), dtype=float).T for v in (frame, conjugate)]
    frames = [v/np.linalg.norm(v, axis=1)[:, None] for v in frames]
    registered = port_pulses(frames, angle=np.pi/6)
    for i, gen in enumerate(epoch):
        check_preservation(gen, flags, flags)
        full_flags = [0, *flags, 0]
        check_preservation(sp.diag(0, gen, sp.trace(gen[3:, 3:])), full_flags, full_flags)
        v, w = frame[:, i], conjugate[:, i]
        v, w = v/sp.sqrt(v.dot(v)), w/sp.sqrt(w.dot(w))
        x, y, z = v
        skew = sp.Matrix([[0, -z, y], [z, 0, -x], [-y, x, 0]])
        p = (sp.eye(3)-v*v.T-sp.I*skew)/2
        q = (sp.eye(2)+sum((d*b for d, b in zip(w, PAULI, strict=True)), sp.zeros(2)))/2
        g = sp.diag(p, -q)
        check_preservation(g, flags, flags)
        check_preservation(sp.diag(0, g, -sp.trace(q)), full_flags, full_flags)
        assert colour*g == g*colour
        formal.append(g)
        # With red perpendicular to the port axis a pi pulse gives zero
        # red amplitude and unit probability in the other two colours.
        if v[0] == 0:
            out = (sp.eye(3)-2*p)[:, 0]
            assert out[0] == 0 and sp.simplify(out.dot(out.conjugate())) == 1
            seed_switch_ports.append(i)
        for sign in (-1, 1):
            native_col, native_weak = registered[i, sign]
            predicted = sp.eye(5) + (sp.exp(sign*sp.I*sp.pi/6)-1)*sp.diag(p, sp.zeros(2))
            predicted += (sp.exp(-sign*sp.I*sp.pi/6)-1)*sp.diag(sp.zeros(3), q)
            check_preservation(predicted, flags, flags)
            np.testing.assert_allclose(np.array(predicted[:3, :3].evalf(), complex), native_col, atol=2e-15, rtol=0)
            np.testing.assert_allclose(np.array(predicted[3:, 3:].evalf(), complex), native_weak, atol=2e-15, rtol=0)
    assert len(formal) == len(epoch) == 12
    assert len(seed_switch_ports) == 4
    # Each of the eight independent traceless colour readouts lives wholly in
    # the triplet block. They annihilate vacuum, double and the full weak sector.
    basis = []
    identity = sp.eye(7)
    for i, j in ((1, 2), (1, 3), (2, 3)):
        e = identity[:, i]*identity[j, :]
        basis.extend((e+e.T, sp.I*(e-e.T)))
    basis.extend((sp.diag(0, 1, -1, 0, 0, 0, 0), sp.diag(0, 0, 1, -1, 0, 0, 0)))
    colour7 = sp.diag(0, 1, 1, 1, 0, 0, 0)
    assert sp.Matrix.hstack(*(b.reshape(49, 1) for b in basis)).rank() == 8
    for b in basis:
        assert b == colour7*b*colour7 and b*(identity-colour7) == sp.zeros(7)
    assert basis[0]*identity[:, 1] == identity[:, 2]
    return {"joined_control_port_generators_checked": len(epoch), "v3_addressed_port_generators_checked": len(formal),
            "v3_signed_pulses_compared_with_registered_evaluator": len(registered),
            "traceless_colour_readout_rank": len(basis), "colour_empty_material_response_to_all_eight": 0,
            "seeded_colour_readout_amplitude_red_to_green": 1,
            "seeded_red_native_pi_pulse_ports_with_unit_green_or_blue_probability": seed_switch_ports}


def run():
    source_paths = ["model/experiments/joined_seam/replay.py", "model/experiments/joined_seam/current_epoch.py",
                    "model/candidate_laws/contrast_memory_spherical_v1/law.py",
                    "model/candidate_laws/reciprocal_seam/coupled/make_tables.py",
                    "model/candidate_laws/reciprocal_seam/openwave/row_02/defect_comparison/blind_spectroscopy/phase_access.py"]
    return {"law": "Compact charged seven-level joined seam, plus the stated block-preserving addressed controls.",
            "seam": seam_certificate(), "port": port_certificate(),
            "finite_schedule": "Sum of colour projectors over all material ports. Each local intertwiner preserves this count, hence so do compositions, adjoints, Hamiltonian sums and their propagators. Reads diagonal in load, collar, or stock code preserve it on every outcome with nonzero probability. Adaptive selection among these operations also preserves it.",
            "inference": "On an initially colour-empty assembly, any material record requiring positive colour occupancy has probability zero, including a net-neutral pair constructed from coloured constituents. Pure colour rotations on this assembly leave all material records invariant. The registered single-stock alphabet contains one fundamental triplet and no separate antifundamental stock.",
            "domain": "Initial unit-load stock of unresolved family retains its colour ambiguity. Preparing a coloured reference or a sector-mixing input is a different preparation. A separate field, an unregistered dressing, or a hole map on a populated background needs its own observer theorem.",
            "input_sha256": {p: sha256((RER/p).read_bytes()).hexdigest() for p in source_paths}}


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
