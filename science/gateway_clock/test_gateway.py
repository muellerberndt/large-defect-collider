"""Lattice and interference controls independent of the source generator."""

import numpy as np
from scipy.linalg import expm
from science.gateway_clock import gateway as g


def test_exits():
    for a in (0.0, 0.65, -1.8):
        for s in (-1, 1):
            v, dv = g.exits(a, s)
            fd = (g.exits(a + 1e-5, s)[0] - g.exits(a - 1e-5, s)[0]) / 2e-5
            np.testing.assert_allclose(fd, dv, atol=2e-11)
            np.testing.assert_allclose(
                1j * np.vdot(v, dv), np.cos(g.H) * np.sin(a) / 2, atol=2e-14
            )
            np.testing.assert_allclose(
                np.vdot(dv, dv), (1 + s * np.sin(g.H)) / 2, atol=2e-14
            )
    v = np.array([0.0, 0.012, 0.65, 1.0])
    f, j = g.observe(v, 0.964, signal=0.3)
    contrast = 0.964**16 * np.exp(-8 * v / g.KAPPA**2)
    x = 4 * 0.3 / g.KAPPA
    np.testing.assert_allclose(
        f, np.cos(g.H) + 1j * contrast * np.cos(x) * np.sin(g.H), atol=1e-14
    )
    np.testing.assert_allclose(j, 2 * np.cos(g.H) * contrast * np.sin(x), atol=1e-14)


def test_explicit_excitation_propagator():
    n = 9
    T = np.zeros((n * n, n * n))
    for x in np.ndindex(n, n):
        i = n * x[0] + x[1]
        for d in g.SIDES:
            y = (x + d) % n
            j = n * y[0] + y[1]
            S = np.eye(n * n)
            S[[i, j]] = S[[j, i]]
            T += (np.eye(n * n) - S) / 2
    U = expm(-1j * g.H * T)
    sites, psi = g.packet(3)
    psi = psi * np.exp(0.15j * sites[:, 1])
    initial = np.zeros(n * n, complex)
    loc = (sites[:, 0] % n) * n + sites[:, 1] % n
    initial[loc] = psi
    a = 0.35 * (sites[:, 0] + 1)

    def probs(angles):
        out = np.zeros(n * n)
        for i, x in zip(loc, angles, strict=True):
            for orientation in range(3):
                blue = g.exits(x, 1)[0]
                red = g.exits(x, -1)[0] * np.exp(1j * g.H)
                for b, r in zip(blue, red, strict=True):
                    state = b * initial
                    if orientation == 0:
                        state[i] = r * initial[i]
                    out += abs(U @ state) ** 2 / 3
        return out

    diff = probs(a) - probs(a * 0)
    xy = g.band(n, g.H)[2].reshape(-1, 2)
    z = (np.cos(a) - 1) * (-1j * np.sin(g.H)) * np.exp(1j * g.H) / 3
    actual = g.drift(sites, psi, z, period=n)[1]
    np.testing.assert_allclose(actual, diff @ xy, rtol=0, atol=3e-13)


def test_uniform():
    sites, psi = g.packet()
    for impulse in (-0.012 + 0j, 1j, 0):
        np.testing.assert_allclose(
            g.drift(sites, psi, impulse * np.ones_like(psi), period=64)[1],
            0,
            atol=1e-13,
        )
    response = g.gain(0.03 + sites[:, 0] * 0.002, 0.964)
    np.testing.assert_allclose(
        g.drift(sites, psi, response.real, period=64)[1], 0, atol=1e-14
    )
    np.testing.assert_allclose(
        g.drift(sites, psi, response, period=64)[1],
        g.incoming(sites, psi, response.imag),
        atol=1e-14,
    )


def test_gateways_and_recoil():
    sites, psi = g.packet()
    values = [g.recoil(sites, psi, t, period=64) for t in np.arange(8) * np.pi / 8]
    assert min(values) > 0.47 and max(values) - min(values) < 1e-10
    contrast = g.gain(0.04, 0.964, choices=1)
    for fractions in ([1, 0, 0], [0.7, 0.2, 0.1], [1 / 3] * 3):
        np.testing.assert_allclose(
            np.mean(np.array(fractions) * contrast), g.gain(0.04, 0.964), atol=1e-15
        )
    np.testing.assert_allclose(
        g.gain(np.array([0.01, 0.03]), 0.964, w=0), 0, atol=1e-14
    )
