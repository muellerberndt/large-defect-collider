"""Independent calibration and source contact checks."""

import numpy as np
from science.standing_beam import beam as b


def test_independent_triangle_and_both_terminal_rows():
    n = 64
    end = 32
    r = 8
    sites = np.zeros((n, n))
    sites[28:36, 32 - r] = 1
    sites[34, 32] = 0.25
    sites[32, 32 + r] = 2
    i, blank, response = b.transmit(sites, r, end)
    # E=Cz and B advanced separately in the full periodic chart.
    dirs = [(0, 1), (1, 0), (-1, 1)]

    def curl(z):
        return np.stack([z - np.roll(z, d, (0, 1)) for d in dirs])

    def divergence(E):
        return sum(
            x - np.roll(x, (-d[0], -d[1]), (0, 1)) for x, d in zip(E, dirs, strict=True)
        )

    B = np.zeros_like(sites)
    D = np.zeros_like(sites)
    u = np.zeros_like(sites)
    u[:, 32 - r] = 1
    E = curl(u)
    F = 0 * E
    for t in range(1, end + 1):
        F -= curl(sites * B)
        B -= b.H * divergence(E)
        D -= b.H * divergence(F)
        E += b.H * curl(B)
        F += b.H * curl(D)
        np.testing.assert_allclose(blank[t], B[32, 32 + r], atol=4e-15)
        np.testing.assert_allclose(response[t], D[i + 32, 32 + r], atol=8e-15)
    assert np.max(np.abs(response)) > 0.01


def test_aperture_reading():
    r = 16
    x = np.arange(-r // 2, r // 2 + 1)
    pulse = np.zeros(128)
    pulse[40] = 1
    for theta in (-0.03, 0, 0.03):
        d = -np.gradient(pulse)[:, None] * (2 + theta * x / b.C)
        result = b.compare((x, pulse, d), r, 48)
        np.testing.assert_allclose(
            [result["lag"], result["angle"]], [2, theta], atol=8e-16
        )
        assert result["delay"] > 1.95
    off = b.compare((x, pulse, np.zeros_like(d)), r, 48)
    assert off["angle"] == off["lag"] == off["delay"] == 0


def test_mirror_and_blocked():
    r = 8
    i, j = np.ogrid[-40:40, -40:40]
    chi = (abs(j) < r) * (abs(i + j / 2) < 10) * (1 + 0.1 * (i + j / 2))
    plus = b.transmit(chi, r, 32)
    x = i + j / 2
    mirror = (abs(j) < r) * (abs(r - x) < 10) * (1 + 0.1 * (r - x))
    minus = b.transmit(mirror, r, 32)
    np.testing.assert_allclose(plus[2], minus[2][:, ::-1], atol=1e-14)
    assert not np.any(b.transmit(0 * chi, r, 32)[2])
