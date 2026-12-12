"""Signed row transmission on a triangular face chart, with one possible current."""

import numpy as np

H = 1 / 3
C = 1 / np.sqrt(6)


def stiffness(y):
    out = 6 * y[1:-1, 1:-1]
    for u in (
        y[:-2, 1:-1],
        y[2:, 1:-1],
        y[1:-1, :-2],
        y[1:-1, 2:],
        y[:-2, 2:],
        y[2:, :-2],
    ):
        out -= u
    return out


def transmit(chi, r, end):
    """Input is the positive coefficient in j=-chi*b by axial (i,j), origin at centre."""
    half = len(chi) // 2
    assert chi.shape == (2 * half, 2 * half)
    # No path can reflect from the zero edge and reach the aperture.
    ij = np.argwhere(chi) - half
    span = np.max(np.abs(ij), axis=0, initial=0)
    assert 2 * (half - 2) - max(span) - r > end and 2 * (half - 2 - r) > end
    assert np.all(abs(ij[:, 1]) <= r)
    si, sj = np.maximum(span, 1)
    patch = (slice(half - si, half + si + 1), slice(half - sj, half + sj + 1))
    draw = chi[patch]
    aperture = np.arange(-r // 2, r // 2 + 1)
    signed = np.zeros((end + 1, len(aperture)))
    direct = np.zeros(end + 1)
    old = np.zeros(2 * half)
    b = np.zeros_like(old)
    b[half - r - 1 : half - r + 2] = H * np.array([2, -4, 2])
    d = np.zeros_like(chi)
    prev = np.zeros_like(chi)
    sl = np.s_[1:-1, 1:-1]
    for n in range(1, end + 1):
        direct[n] = b[half + r]
        signed[n] = d[half + aperture, half + r]
        mid = H * d
        mid[patch] -= draw * b[patch[1]]
        prev[sl] = 2 * d[sl] - prev[sl] - H * stiffness(mid)
        prev, d = d, prev
        old[1:-1] = (
            2 * b[1:-1] - old[1:-1] - H**2 * (4 * b[1:-1] - 2 * (b[:-2] + b[2:]))
        )
        old, b = b, old
    return aperture, direct, signed


def compare(traces, r, width, frac=1 / 3):
    """Compare all samples on a fixed aperture against its calibrated plane mark."""
    aperture, direct, signed = traces
    kernel = (1 - (2 * np.arange(width + 1) / width - 1) ** 2) ** 6
    radius = r * frac
    w = np.maximum(1 - (aperture / radius) ** 2, 0) ** 6
    w /= w.sum()
    dx = w * aperture / (w @ aperture**2)

    def receive(y):
        return np.convolve(y, kernel)[: len(y)]

    y = receive(direct)
    z = receive(signed @ w)
    a = receive(signed @ dx)
    t = np.arange(len(y))
    arrival = t @ (y * y) / (y @ y)
    dy = np.gradient(y)
    return dict(
        width=width,
        frac=frac,
        arrival=arrival,
        delay=2 * ((t - arrival) * y) @ z / (y @ y),
        lag=-(dy @ z) / (dy @ dy),
        angle=-C * (dy @ a) / (dy @ dy),
    )
