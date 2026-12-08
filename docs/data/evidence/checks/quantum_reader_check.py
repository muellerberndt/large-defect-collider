#!/usr/bin/env python3
"""Independent finite-Fock check of the declared reader instrument.

The numerical evolution uses matrix exponentials of the kick and drift, with
word-dependent electric offsets, not the analytic displacement/overlap law.
Two modes are combined by taking tensor-product overlaps, without building an
unnecessarily large tensor-product evolution matrix.  These small controls
check conventions; they do not reproduce the Level 3/4 numerical tables.
"""

from __future__ import annotations

import argparse
import itertools
import json
from pathlib import Path

import numpy as np
from scipy.linalg import expm


H = 1.0 / 3.0
W = np.array([0.8, 2.3])
SHIFTS = np.array([[0.65, -0.30], [-0.40, -0.45], [0.20, 0.25]])
GAUSS = np.array([[0.70, -0.20], [0.15, 0.55], [-0.30, 0.40]])
XCODE = np.array([[0.0, 1.0], [1.0, 0.0]])
YCODE = np.array([[0.0, -1j], [1j, 0.0]])
EPHASE = (np.eye(2) - XCODE) / 2.0
EQUAD = (np.eye(2) + YCODE) / 2.0


def compute(dimension: int, kappa: float) -> dict:
    omega = np.sqrt(W * (1.0 - H * H * W / 4.0))
    phi = 2.0 * np.arcsin(H * np.sqrt(W) / 2.0)
    g = W[None, :] * SHIFTS * SHIFTS / (2.0 * omega[None, :])
    theta_g = H * np.sum(GAUSS * GAUSS, axis=1) / (2.0 * kappa)
    vac = np.zeros(dimension, dtype=complex)
    vac[0] = 1.0
    a = np.diag(np.sqrt(np.arange(1, dimension)), 1)
    identity = np.eye(dimension)
    modes = []
    max_error = {name: 0.0 for name in (
        "vacuum_eigenvector", "single_overlap", "phase_reader",
        "quadrature_reader", "vacuum_normalized_gram",
        "gram_covariance_formula", "two_pair_conditional",
        "two_pair_marginal", "three_pair_marginal", "exchange_overlap",
        "exchange_at_birth", "exchange_at_read", "local_single_phase",
        "local_cross_phase", "density_trace", "density_hermiticity",
    )}

    def observe(name, value):
        max_error[name] = max(max_error[name], float(abs(value)))

    for j in range(len(W)):
        xop = np.sqrt(kappa / (2.0 * omega[j])) * (a + a.T)
        pbar = -1j * np.sqrt(kappa * omega[j] / 2.0) * (a - a.T)
        pop = pbar + H * W[j] * xop / 2.0
        drift = expm(-1j * H * (pop @ pop) / (2.0 * kappa))
        ucache = {}

        for pattern in itertools.product((0, 1), repeat=3):
            shift = float(np.asarray(pattern) @ SHIFTS[:, j])
            shifted = xop + shift * identity
            ucache[pattern] = drift @ expm(
                -1j * H * W[j] * (shifted @ shifted) / (2.0 * kappa)
            )
        zero_u = ucache[(0, 0, 0)]
        observe("vacuum_eigenvector", np.linalg.norm(
            zero_u @ vac - np.exp(-0.5j * phi[j]) * vac
        ))
        modes.append((xop, pop, ucache))

    def history(segments):
        vectors = [vac.copy() for _ in W]
        central_phase = 1.0 + 0j
        for pattern, duration in segments:
            pattern = tuple(pattern)
            charge = np.asarray(pattern) @ GAUSS
            central_phase *= np.exp(
                -1j * duration * H * (charge @ charge) / (2.0 * kappa)
            )
            for j, (_, _, cache) in enumerate(modes):
                vectors[j] = np.linalg.matrix_power(cache[pattern], duration) @ vectors[j]
        return central_phase, vectors

    def overlap(left, right):
        value = np.conj(left[0]) * right[0]
        for lv, rv in zip(left[1], right[1]):
            value *= np.vdot(lv, rv)
        return value

    def expected_single(n, pair=0):
        damping = np.sum(g[pair] * (1.0 - np.cos(n * phi))) / kappa
        angle = n * theta_g[pair] + np.sum(g[pair] * np.sin(n * phi)) / kappa
        return np.exp(-damping - 1j * angle), damping, angle

    def cross(n, first, second):
        gab = W * SHIFTS[first] * SHIFTS[second] / (2.0 * omega)
        static = n * H * (GAUSS[first] @ GAUSS[second]) / kappa
        return static + 2.0 * np.sum(gab * np.sin(n * phi)) / kappa

    def density(n, count):
        patterns = [tuple(p) + (0,) * (3 - count)
                    for p in itertools.product((0, 1), repeat=count)]
        branches = [history([(p, n)]) for p in patterns]
        rho = np.empty((2 ** count, 2 ** count), dtype=complex)
        for i, left in enumerate(branches):
            for j, right in enumerate(branches):
                sign = (-1) ** (sum(patterns[i]) + sum(patterns[j]))
                rho[i, j] = sign * overlap(right, left) / (2 ** count)
        observe("density_trace", np.trace(rho) - 1.0)
        observe("density_hermiticity", np.max(np.abs(rho - rho.conj().T)))
        return rho

    wrong_energy_metric_discrepancy = 0.0
    for n in range(13):
        expected, damping, angle = expected_single(n)
        direct = overlap(history([((0, 0, 0), n)]), history([((1, 0, 0), n)]))
        observe("single_overlap", direct - expected)
        rho = density(n, 1)
        observe("phase_reader", np.trace(rho @ EPHASE) - (1.0 + np.real(expected)) / 2.0)
        observe("quadrature_reader", np.trace(rho @ EQUAD) - (1.0 - np.imag(expected)) / 2.0)

        gram_direct, gram_formula, wrong_gram = 1.0 + 0j, 1.0 + 0j, 1.0 + 0j
        for j, (_, pop, cache) in enumerate(modes):
            displacement = expm(-1j * SHIFTS[0, j] * pop / kappa)
            displaced_vac = displacement @ vac
            unitary = np.linalg.matrix_power(cache[(0, 0, 0)], n)
            gram_direct *= np.vdot(displaced_vac, unitary @ displaced_vac) / np.vdot(vac, unitary @ vac)
            step = np.array([[1.0 - H * H * W[j], H], [-H * W[j], 1.0]])
            z = np.array([SHIFTS[0, j], 0.0])
            evolved = np.linalg.matrix_power(step, n) @ z
            delta = evolved - z
            sigma = z[0] * evolved[1] - z[1] * evolved[0]
            cov = omega[j] * delta[0] ** 2 + (delta[1] - H * W[j] * delta[0] / 2.0) ** 2 / omega[j]
            gram_formula *= np.exp(0.5j * sigma / kappa - cov / (4.0 * kappa))
            wrong_gram *= np.exp(0.5j * sigma / kappa - omega[j] * cov / (4.0 * kappa))
        observed_gram = direct * np.exp(1j * n * theta_g[0])
        observe("vacuum_normalized_gram", gram_direct - observed_gram)
        observe("gram_covariance_formula", gram_direct - gram_formula)
        wrong_energy_metric_discrepancy = max(wrong_energy_metric_discrepancy, float(abs(gram_direct - wrong_gram)))

        rho2 = density(n, 2)
        chi = cross(n, 0, 1)
        visibility = np.exp(-damping)
        for b in (0, 1):
            projection = np.zeros((2, 2))
            projection[b, b] = 1.0
            joint = np.trace(rho2 @ np.kron(EPHASE, projection))
            predicted = (1.0 + visibility * np.cos(angle + b * chi)) / 4.0
            observe("two_pair_conditional", joint - predicted)
        marginal = np.trace(rho2 @ np.kron(EPHASE, np.eye(2)))
        predicted = (1.0 + visibility * np.cos(chi / 2.0) * np.cos(angle + chi / 2.0)) / 2.0
        observe("two_pair_marginal", marginal - predicted)
        rho3 = density(n, 3)
        chis = np.array([cross(n, 0, 1), cross(n, 0, 2)])
        predicted = (1.0 + visibility * np.prod(np.cos(chis / 2.0)) * np.cos(angle + np.sum(chis) / 2.0)) / 2.0
        observe("three_pair_marginal", np.trace(rho3 @ np.kron(EPHASE, np.eye(4))) - predicted)

        phase_local, cross_local = 0.0, 0.0
        za = np.column_stack((SHIFTS[0], np.zeros(len(W))))
        zb = np.column_stack((SHIFTS[1], np.zeros(len(W))))
        for _ in range(n):
            phase_local += H * (GAUSS[0] @ GAUSS[0] + np.sum(W * SHIFTS[0] * za[:, 0])) / (2.0 * kappa)
            cross_local += H * (GAUSS[0] @ GAUSS[1] + np.sum(W * SHIFTS[0] * zb[:, 0])) / kappa
            for j in range(len(W)):
                step = np.array([[1.0 - H * H * W[j], H], [-H * W[j], 1.0]])
                za[j] = step @ za[j]
                zb[j] = step @ zb[j]
        observe("local_single_phase", phase_local - angle)
        observe("local_cross_phase", cross_local - chi)

    for n1 in (0, 1, 3, 5):
        for m in range(9):
            born_zero = history([((0, 0, 0), n1), ((1, 0, 0), m)])
            born_one = history([((1, 0, 0), n1), ((0, 0, 0), m)])
            direct = overlap(born_one, born_zero)
            gamma = np.sum(g[0] * (3.0 - 2.0 * np.cos(n1 * phi) - 2.0 * np.cos(m * phi)
                                   + np.cos((n1 + m) * phi))) / kappa
            theta = (m - n1) * theta_g[0] - np.sum(g[0] * (2.0 * np.sin(n1 * phi)
                                                        - np.sin((n1 + m) * phi))) / kappa
            observe("exchange_overlap", direct - np.exp(-gamma - 1j * theta))
            if n1 == 0:
                observe("exchange_at_birth", direct - expected_single(m)[0])
            if m == 0:
                observe("exchange_at_read", direct - np.conj(expected_single(n1)[0]))

    assert max(max_error.values()) < 2e-10, max_error
    assert wrong_energy_metric_discrepancy > 1e-3
    return {"fock_levels_per_mode": dimension, "kappa": kappa,
            "steps_checked": list(range(13)), "exchange_n1": [0, 1, 3, 5],
            "exchange_m": list(range(9)), "max_absolute_errors": max_error,
            "wrong_Q_in_Gram_max_discrepancy": wrong_energy_metric_discrepancy}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    result = {"scope": "Two independent positive oscillator modes of the declared finite-chart reader instrument; direct kick-drift Fock exponentials, not a Level 3/4 replay.",
              "h": H, "mode_eigenvalues": W.tolist(),
              "radiative_coordinate_shifts": SHIFTS.tolist(),
              "Gauss_vectors": GAUSS.tolist(),
              "quadrature_effect": "(I + sigma_y)/2; phase effect (I - sigma_x)/2",
              "runs": [compute(d, k) for d, k in [(32, 1.0), (48, 1.0), (48, 4.0)]]}
    print(json.dumps(result, indent=2))
    if args.write:
        Path(__file__).with_name("quantum_reader_checks.json").write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
