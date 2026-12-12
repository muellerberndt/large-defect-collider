"""A two-order charged encounter with a local colour hand."""

from functools import lru_cache
import numpy as np

H = 1 / 3
KAPPA = 18
SIDES = np.array([[1, 0], [0, 1], [-1, 1]])
BASIS = np.array([[1.0, 0.0], [0.5, np.sqrt(3) / 2]])
X = np.array([[0.0, 1.0], [1.0, 0.0]])
Z = np.diag([1.0, -1.0])
EYE = np.eye(2)
SPLIT = np.diag([1.0, -1j]) @ (EYE + 1j * X) / np.sqrt(2)


def exits(alpha, sign, hand=H):
    """All output orders and their derivatives in the magnetic angle."""
    b = np.pi / 2 + sign * hand
    z = np.exp(-1j * np.asarray(alpha))
    path = np.stack([z, np.ones_like(z)], axis=-1)
    turn = EYE * np.cos(b / 2) + 1j * X * np.sin(b / 2)
    y = path.conj()[..., :, None] * turn * path[..., None, :]
    return tuple(
        (SPLIT.conj().T @ a @ SPLIT)[..., 0] for a in (y, 0.5j * (Z @ y - y @ Z))
    )


@lru_cache(None)
def quadrature(nodes):
    x, w = np.polynomial.hermite.hermgauss(nodes)
    return np.sqrt(2) * x, w / np.sqrt(np.pi)


def observe(variance, visibility, signal=0.0, w=4, hand=H, nodes=36):
    """Average over the standing Gaussian. Raw signal units."""
    u, prob = quadrature(nodes)
    width = np.sqrt(-2 * np.log(visibility) + np.asarray(variance) / KAPPA**2)
    alpha = w * (np.asarray(signal)[..., None] / KAPPA + width[..., None] * u)
    blue, db = exits(alpha, 1, hand)
    red, dr = exits(alpha, -1, hand)

    def inner(a, b):
        return np.sum(a.conj() * b, axis=-1) @ prob

    current = 1j * w * np.stack([inner(blue, db), inner(red, dr)])
    np.testing.assert_allclose(current.imag, 0, atol=3e-14)
    np.testing.assert_allclose(current[0], current[1], atol=3e-14)
    np.testing.assert_allclose(inner(red, red), 1, atol=3e-14)
    np.testing.assert_allclose(inner(blue, blue), 1, atol=3e-14)
    return inner(red, blue), current[0].real


def gain(variance, visibility, choices=3, **kw):
    """Red relative to blue, removing common idle precession."""
    delta = kw.get("hand", H)
    dark = observe(0, visibility, **kw)[0]
    hit = observe(variance, visibility, **kw)[0]
    return np.conj((hit - dark) * np.exp(-1j * delta)) / choices


def record(variance, visibility, n, slots, hand=H, choices=3, w=4):
    z = observe(variance, visibility, hand=hand, w=w)[0]
    m = np.exp(1j * n * hand) * (
        1 + n * (np.exp(-1j * hand) * z - 1) / (choices * slots)
    )
    return [(1 + m.real) / 2, (1 + m.imag) / 2]


@lru_cache(None)
def band(period, exposure):
    i, j = np.mgrid[:period, :period]

    def wrap(x):
        return (x + period // 2) % period - period // 2

    coords = np.stack([wrap(i), wrap(j)], axis=-1) @ BASIS
    eigen = sum(1 - np.cos(2 * np.pi * (di * i + dj * j) / period) for di, dj in SIDES)
    phase = np.exp(-1j * exposure * eigen)
    kernel = abs(np.fft.ifft2(phase)) ** 2
    return phase, kernel, coords


def packet(radius=6):
    i, j = np.mgrid[-radius : radius + 1, -radius : radius + 1]
    t = 1 - (i * i + i * j + j * j) / radius**2
    keep = t > 0
    psi = t[keep] ** 2
    return np.stack([i[keep], j[keep]], axis=1), psi / np.linalg.norm(psi)


def drift(sites, psi, impulse, period=1024, exposure=H):
    """Excess probabilities then position from every output address."""
    phase, kernel, xy = band(period, exposure)
    origin = tuple(sites.T)

    def spread(values, transfer):
        grid = np.zeros_like(phase)
        grid[origin] = values
        return np.fft.ifft2(transfer * np.fft.fft2(grid))

    out = spread(psi, phase)
    # Off-diagonal entries acquire the two local coherence changes.
    # The diagonal just after the encounter is unchanged.
    cross = 2 * (out.conj() * spread(impulse * psi, phase)).real
    repair = spread(-2 * impulse.real * abs(psi) ** 2, np.fft.fft2(kernel)).real
    diff = cross + repair
    assert abs(diff.sum()) < 5e-13

    def moment(a):
        return np.einsum("ij,ijq->q", a, xy)

    return moment(abs(out) ** 2), moment(diff)


def recoil(sites, psi, direction=0, period=1024, exposure=H):
    k = 0.001
    n = np.array([np.cos(direction), np.sin(direction)])
    x = sites @ BASIS @ n

    def kick(sign):
        return (
            drift(
                sites,
                psi * np.exp(1j * sign * k * x),
                np.zeros_like(psi),
                period,
                exposure,
            )[0]
            @ n
        )

    return (kick(1) - kick(-1)) / (2 * k)


def incoming(sites, psi, local_phase, exposure=H):
    """Independent impulse prediction from the three bond currents."""
    where = {tuple(x): j for j, x in enumerate(sites)}
    result = np.zeros(2)
    for d in SIDES:
        for j, x in enumerate(sites):
            k = where.get(tuple(x + d))
            if k is not None:
                result += (
                    exposure
                    * (d @ BASIS)
                    * psi[j]
                    * psi[k]
                    * (local_phase[k] - local_phase[j])
                )
    return result
