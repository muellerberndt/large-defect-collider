"""Triangular wave comparison with an inferred, explicitly tested local response."""

import argparse
import json
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
H = 1 / 3
C2 = 1 / 6
AXES = ((1, 0), (0, 1), (-1, 1))
BASIS = np.array(((1.0, 0.0), (0.5, np.sqrt(3) / 2)))
DIRECTIONS = np.array(AXES) @ BASIS


def field(a, d):
    return np.roll(a, (-d[0], -d[1]), (0, 1))


def blank(k):
    """Measured phase of the undriven recurrence with wave vector k."""
    lam = 4 * np.sum(np.sin(DIRECTIONS @ k / 2) ** 2)
    return 2 * np.arcsin(H * np.sqrt(lam) / 2)


def setup(size, radius):
    # Keep the launch and two comparison steps well clear of the periodic wrap.
    i, j = np.mgrid[-size : size + 1, -size : size + 1]
    x, y = i + j / 2, j * np.sqrt(3) / 2
    rho2 = x * x + y * y
    width = size / 6
    aperture = np.maximum(1 - rho2 / (size * 0.78) ** 2, 0) ** 3 * np.exp(
        -rho2 / (2 * width**2)
    )
    assert not np.any(aperture[:3]) and not np.any(aperture[:, -3:])

    def response(axis):
        dx, dy = axis
        X, Y = radius + x + dx / 2, y + dy / 2
        return -8 * (X * dx + Y * dy) ** 2 / (X**2 + Y**2) ** 1.5

    return x, y, aperture, [response(d) for d in DIRECTIONS]


def release(chart, k, amp, polarity):
    """Use the real and imaginary records on separate copies, with a common action."""
    x, y, f, coeffs = chart
    weights = [1 + amp * a for a in coeffs]
    assert min(w.min() for w in weights) > 0

    def lap(u):
        h = np.zeros_like(u)
        for d, w in zip(AXES, weights, strict=True):
            diff = w * (u - field(u, d))
            h += diff - field(diff, (-d[0], -d[1]))
        return h

    def energy(u, v, Lu):
        out = abs(v) ** 2 - (H / 2) ** 2 * abs(Lu) ** 2
        for d, w in zip(AXES, weights, strict=True):
            e = w * abs(u - field(u, d)) ** 2
            out += (e + field(e, (-d[0], -d[1]))) / 2
        return out / 2

    theta = blank(k)
    # Unit action on an isolated plane wave. The quantity v is the
    # centred time difference in field-step units.
    u = f * np.exp(1j * (k[0] * x + k[1] * y)) / np.sqrt(np.sin(theta) / H)
    v = -1j * polarity * np.sin(theta) / H * u
    Lu = lap(u)
    e = energy(u, v, Lu)

    def other(sign):
        mid = sign * v - H / 2 * Lu
        u1 = u + H * mid
        Lu1 = lap(u1)
        new = energy(u1, mid - H / 2 * Lu1, Lu1)
        np.testing.assert_allclose(new.sum(), e.sum(), atol=1e-12, rtol=2e-14)
        return new

    left, right = other(-1), other(1)
    return np.array(
        [e.sum(), (x * (right - left) / 2).sum(), (x * (left + right - 2 * e)).sum()]
    )


def survey(chart, k, radius):
    eps = radius * 1e-4
    q = 0.001 * np.linalg.norm(k) * np.array([1, 0])

    def velocity(kick):
        # Equal carrier actions, not a forced equality of the post-kick energies.
        E, v, _ = release(chart, k + kick, 0, 1) + release(chart, -k + kick, 0, 1)
        return v / E

    kick = (velocity(q) - velocity(-q)) / (2 * q[0]) * blank(k) / C2

    def measured(gain):
        E, v, a = release(chart, k, gain, 1) + release(chart, -k, gain, 1)
        assert abs(v) < 1e-10 * E
        return a / E

    coarse = -(radius**2) * (measured(eps) - measured(-eps)) / (2 * eps * C2)
    fine = -(radius**2) * (measured(eps / 2) - measured(-eps / 2)) / (eps * C2)
    return dict(kick=kick, inward=fine, step_check=abs(coarse - fine))


def run():
    out = []
    for size, frequency in [(64, 0.38), (128, 0.27), (224, 0.20)]:
        for radius in [4 * size, 8 * size]:
            chart = setup(size, radius)
            rows = [
                survey(chart, frequency * np.array([np.cos(a), np.sin(a)]), radius)
                for a in np.arange(4) * np.pi / 6
            ]
            out.append(
                dict(
                    half_width=size,
                    radius=radius,
                    carrier=frequency,
                    angles=rows,
                    angular_mean=(rows[0]["inward"] + 2 * rows[2]["inward"]) / 3,
                )
            )
    return out


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--verify", action="store_true")
    opt = cli.parse_args()
    if not __debug__:
        raise RuntimeError("Assertions required")
    records = run()
    if opt.verify:
        prior = json.loads((HERE / "readings.json").read_text())
        for r, s in zip(records, prior, strict=True):
            for key in ("radius", "carrier", "half_width"):
                assert r[key] == s[key]
            for a, b in zip(r["angles"], s["angles"], strict=True):
                np.testing.assert_allclose(
                    list(a.values()), list(b.values()), atol=2e-6, rtol=0
                )
            np.testing.assert_allclose(
                r["angular_mean"], s["angular_mean"], atol=2e-6, rtol=0
            )
        print("Verified three apertures at two ranges with four launch bearings.")
    else:
        print(json.dumps(records, indent=2, allow_nan=False))
