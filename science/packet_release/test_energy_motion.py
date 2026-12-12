"""The apparatus is a wave equation with a prescribed response tensor."""

import numpy as np
from science.packet_release import packet as p


def test_low_frequency_tensor():
    for phi in np.arange(31) * np.pi / 31:
        normal = np.array([np.cos(phi), np.sin(phi)])
        dyads = np.einsum("ij,ik->ijk", p.DIRECTIONS, p.DIRECTIONS)
        np.testing.assert_allclose(dyads.sum(axis=0) / 1.5, np.eye(2), atol=1e-14)
        moment = (p.DIRECTIONS @ normal) ** 2 @ dyads.reshape(3, -1)
        np.testing.assert_allclose(
            8 * moment.reshape(2, 2) / 1.5,
            2 * (np.eye(2) + 2 * np.outer(normal, normal)),
            atol=1e-14,
        )


def test_conserved_current_and_reversal():
    chart = p.setup(48, 240)
    k = np.array([0.32, 0.29])
    for amp in [0, -0.02, 0.02]:
        plus = p.release(chart, k, amp, 1)
        minus = p.release(chart, k, amp, -1)
        np.testing.assert_allclose(plus, minus * [1, -1, 1], atol=1e-11)
        # Repeat both quadratures at a different amplitude.
        x, y, f, coeffs = chart
        scaled = p.release((x, y, -3 * f, coeffs), k, amp, 1)
        np.testing.assert_allclose(scaled, 9 * plus, atol=1e-10)
        if amp == 0:
            assert abs(plus[2]) < 1e-11


def test_release_and_kick():
    for radius in [256, 512]:
        chart = p.setup(64, radius)
        for angle in np.arange(4) * np.pi / 6:
            n = np.array([np.cos(angle), np.sin(angle)])
            out = p.survey(chart, 0.38 * n, radius)
            assert abs(out["inward"] - (5 - 8 * n[0] ** 2)) < 0.4
            assert out["step_check"] < 2e-5
            assert 0.85 < out["kick"] < 1.05
