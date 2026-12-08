#!/usr/bin/env python3
"""Light on the complete sphere: what the waves of the face-step field tell the inhabitants.

The field of chart.py holds one electric reading E per seam and one magnetic reading b per face.
One step with h = 1/3 is  b' = b - (h/A) C^T E ,  E' = E + h C b' . The declared schedule takes one
step per tick. That schedule is a declared premise. No clock comparison in this folder measures it.
With x = A^(1/2) q and M = A^(-1/2) C^T C A^(-1/2) a mode of eigenvalue lam turns by the step angle
phi with cos(phi) = 1 - h^2 lam / 2. Every station that records its own seams sees that line.

Readings (one subcommand each, one part file each in WORK/parts):
  spectrum   low eigenvalues of M, multiplets l = 1, 2, 3 (and l <= 12 where the spectrum is dense)
  torus      conductivity of the cut honeycomb on a flat torus, the independent check of the medium factor
  sky        directions of the faces from the three l = 1 modes, compared with the layout of the screen
  pulse      observer 0 kicks the face beside it: arrival steps at every station, antipodal focus,
             two-pulse test, and the comparison with the journal's first receipts
  bearing    range and bearing of a source station from observer 0's own three seams
  floor      the bearing error of every station that reads observer 0's kick, against the width of the pulse
  lines      the spectral lines of observer 0's own seam record against the step angles
  count      the number of stations a pulse has reached after t steps, against a sphere and a flat world
  triangle   the angle sum of triangles of three stations that read each other's bearings
  assemble   joins the parts, derives the medium factor and the radius table, writes results.json

A step count is a number of steps of the field. A journal version counts one observer's own records.
Wiring files come from export_wiring.mjs and stay outside the repository (WORK/wiring).
"""
import argparse
import copy
import json
import math
import os
import sys
import time

import numpy as np
import scipy.linalg as la
import scipy.optimize
import scipy.sparse as sp
import scipy.sparse.csgraph  # noqa: F401
import scipy.sparse.linalg as sla

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chart as chartlib  # noqa: E402

H = 1.0 / 3.0                      # the declared step
REGISTERED = "2026120113"          # registered sphere seed of release 20261203-electric-seams-v1
DENSE_LIMIT = 11000                # faces up to which the spectrum reading uses dense eigh
STRICT_LIMIT = 4.0                 # the step is admitted when h^2 * bound < 4
CUT = (31, 256)                    # a gateway abstains with probability 31/256 = 1 - (15/16)^2
TAUS = (3.0, 6.0, 12.0)            # widths in ticks of the shaped kicks
BEARING_TAUS = (3.0, 6.0)          # the shaped kicks of the range and bearing reading
FOCUS_WINDOW = 1.6                 # the focus statistics run through this multiple of half way round
WINDOW = (0.1 * math.pi, 0.8 * math.pi)   # light-sky angles used in the fits
CAP = 0.15                         # angular radius of the antipodal cap in radians
PULSE_GAP = 7                      # steps between the two kicks of the two-pulse test
FRACTIONS = (0.01, 0.1, 0.5)       # arrival thresholds as fractions of the station's maximum
POOL_FROM = 4                      # lowest level whose seed scatter enters the pooled scatter of the medium factor
COUNT_TAUS = (3.0, 6.0)            # shaped kicks of the counting reading (the second one at the first origin only)
COUNT_ANGLES = (0.25, 0.5, 0.75, 1.0, 1.25, 1.5)   # angles in radians at which the flat-world deficit is listed
COUNT_ORIGINS = (0.31, 0.57, 0.83)  # the other origins: first three-seam station at or after these fractions of the member list
FIXED_THRESHOLD = 0.25             # the fixed threshold: this fraction of the median peak energy of the three-seam stations
TURNS = {"pentagon_inside": (-8.0, -4.0, 0.0, 4.0, 8.0, 12.0), "no_pentagon_inside": (-20.0, -10.0, 0.0, 10.0, 20.0)}   # degrees
TRIANGLE_SIDE = 1.0                # side of the light triangles in radians on the light sky
SPREAD_FLOOR = 1e-3                # a station reads a bearing when its seam spread reaches this value
SPREAD_BANDS = (1e-3, 0.03, 0.1, 0.3, 1.0)   # bands of the seam spread in the reciprocal bearing reading
FLOOR_TAUS = (3.0, 6.0, 12.0, 24.0, 48.0)   # widths in ticks of the shaped kicks of the bearing floor reading
FLOOR_WIDTH = 0.8                  # a width enters the bearing floor reading while it stays below this multiple of R / c
PRIMARY_KICK, PRIMARY_READER = "shaped_tau6", "sky_sides_through_largest_energy"   # the reader whose details the document keeps
TORUS_UNIT = 1e-6                  # the document stores the torus samples as whole multiples of this
DIGITS = 10                        # significant digits of the floats of the document
LINE = 240                         # a subtree of the document that fits in this many characters takes one line


def round_unit(owners):
    """Eigenvalue of M per l(l+1) on a round sphere tiled by owners/2 unit hexagons."""
    return 24.0 * math.pi / (math.sqrt(3.0) * owners)


def step_angle(lam, h=H):
    return np.arccos(1.0 - 0.5 * h * h * np.asarray(lam, dtype=np.float64))


def wiring_path(work, level, seed=REGISTERED):
    return os.path.join(work, "wiring", "wiring_L%d_s%s.json" % (level, seed))


def key_of(level, full, seed=REGISTERED):
    return "L%d_full" % level if full else "L%d_registered_s%s" % (level, seed)


def operators(chart, area_rule="corners"):
    """K = C A^(-1/2) and M = K^T K for the chart."""
    area = chart.area(area_rule)
    K = (chart.C @ sp.diags(1.0 / np.sqrt(area))).tocsr()
    return K, (K.T @ K).tocsc(), area


def strict_bound(chart, area=None):
    """A strict upper bound on the largest eigenvalue of M: max over faces of 2 * (live seams round the face) / area.

    It is the Collatz-Wielandt bound of |M| with the positive vector A^(1/2). A face of area A has at
    most 6A seams, so the bound never exceeds 12.
    """
    area = chart.area() if area is None else area
    seams_round = np.asarray(abs(chart.C).sum(axis=0)).ravel()
    return float((2.0 * seams_round / area).max())


def admit_step(chart, h, area=None):
    """Refuse a step that the strict bound does not cover."""
    bound = strict_bound(chart, area)
    if not h * h * bound < STRICT_LIMIT:
        raise ValueError("The face step h = %.6g lacks the strict stability bound on this chart: h^2 * %.6g >= 4." % (h, bound))
    return bound


# ---------------------------------------------------------------------------------------------
# Spectrum (readings 1 and 5)
# ---------------------------------------------------------------------------------------------

def clusters(values, gap=1e-7):
    """Sizes of runs of eigenvalues that agree to the relative gap: the exact degeneracies of the regular screen."""
    sizes, run = [], 1
    for a, b in zip(values[:-1], values[1:]):
        if abs(b - a) <= gap * max(abs(a), abs(b)):
            run += 1
        else:
            sizes.append(run)
            run = 1
    sizes.append(run)
    return sizes


def low_modes(M, count, owners, vectors=False, dense_limit=DENSE_LIMIT, regular=False):
    """The lowest `count` eigenvalues of M, with eigenvectors on request.

    Dense eigh up to `dense_limit` faces, shift-invert Lanczos beyond. On the regular screen the
    eigenvalues are exactly degenerate. A Lanczos run can miss a copy, so the sizes of the first
    clusters are checked there: 3, 5, 3 + 4 and 4 + 5 for l = 1 to 4.
    """
    faces = M.shape[0]
    count = min(count, faces)
    if faces <= dense_limit:
        if vectors:
            lam, vec = la.eigh(M.toarray(), subset_by_index=[0, count - 1])
            return lam, vec, "dense"
        return la.eigvalsh(M.toarray(), subset_by_index=[0, count - 1]), None, "dense"
    unit = round_unit(owners)
    start = np.random.default_rng(20261208).standard_normal(faces)
    lam, vec = sla.eigsh(M, k=count, sigma=-0.05 * unit, which="LM", v0=start, tol=0, ncv=max(2 * count + 1, 40))
    order = np.argsort(lam)
    lam, vec = lam[order], vec[:, order]
    if regular:
        sizes, seen = clusters(lam[1:]), 0
        for position, want in enumerate([3, 5, 3, 4]):
            seen += want
            if seen > count - 1:
                break
            if sizes[position] != want:
                raise ValueError("The Lanczos run missed a copy of a degenerate eigenvalue: clusters %s." % sizes[:8])
    return (lam, vec, "shift-invert") if vectors else (lam, None, "shift-invert")


def multiplet(lam, ell):
    """Eigenvalues ell^2 .. (ell+1)^2 - 1: the 2 ell + 1 modes that the count assigns to ell."""
    return lam[ell * ell:(ell + 1) * (ell + 1)]


def multiplet_row(lam, ell, owners, h=H, values_out=True):
    values = multiplet(lam, ell)
    unit = round_unit(owners) * ell * (ell + 1)
    phi = step_angle(values, h)
    row = {
        "modes": int(values.size),
        "round_unit_mean": float(values.mean() / unit),
        "relative_spread": float((values.max() - values.min()) / values.mean()),
        "relative_rms": float(values.std() / values.mean()),
        "step_angle_mean": float(phi.mean()),
        "eigenvalue_mean": float(values.mean()),
    }
    if values_out:
        row["round_unit_values"] = [float(v / unit) for v in values]
        row["step_angle_values"] = [float(v) for v in phi]
    if ell == 3 and values.size == 7:
        row["round_unit_mean_lowest_three"] = float(values[:3].mean() / unit)
        row["round_unit_mean_highest_four"] = float(values[3:].mean() / unit)
        row["split_three_four"] = float((values[3:].mean() - values[:3].mean()) / values.mean())
    return row


def dispersion_rows(lam, owners, full, h=H):
    """Multiplets l = 1 .. 12 of a spectrum of 169 eigenvalues: mean and spread per l, and the exact
    degeneracies on the regular screen."""
    return {str(ell): dict(multiplet_row(lam, ell, owners, h, values_out=False),
                           **({"degeneracies": clusters(multiplet(lam, ell))} if full else {}))
            for ell in range(1, 13)}


def spectrum_reading(wiring, full, islands="absorb", area_rule="corners", h=H, largest=True):
    """Low spectrum of one chart: multiplets in round units and in step angles. A diagnostic of the computation
    whose lines every station reads in its own seam record (see the `lines` reading)."""
    began = time.time()
    chart = chartlib.build(wiring, full=full, islands=islands)
    _, M, area = operators(chart, area_rule)
    dense = M.shape[0] <= DENSE_LIMIT
    count = min(170 if dense else 41, M.shape[0])
    lam, _, method = low_modes(M, count, chart.owners, regular=full)
    stored = 169 if dense and lam.size >= 169 else 41
    reading = {
        "chart": chart.summary(),
        "method": method,
        "eigenvalues_low": [float(v) for v in lam[:stored]],
        "zero_mode": float(lam[0]),
        "strict_bound": strict_bound(chart, area),
        "round_unit": round_unit(chart.owners),
        "multiplets": {str(ell): multiplet_row(lam, ell, chart.owners, h) for ell in (1, 2, 3) if (ell + 1) ** 2 <= lam.size},
    }
    if largest:
        top = float(sla.eigsh(M, k=1, which="LA", return_eigenvectors=False, tol=1e-9,
                              v0=np.random.default_rng(7).standard_normal(M.shape[0]))[0]) if M.shape[0] > 3 else float(lam[-1])
        reading["largest_eigenvalue"] = top
        reading["exact_step_limit"] = float(2.0 / math.sqrt(top))
    if stored == 169:
        reading["dispersion"] = dispersion_rows(lam[:169], chart.owners, full, h)
    if full:
        reading["degeneracies"] = clusters(lam[1:41])
    reading["seconds"] = round(time.time() - began, 2)
    return reading


# ---------------------------------------------------------------------------------------------
# Torus conductivity (reading 3)
# ---------------------------------------------------------------------------------------------

def torus_bonds(L):
    """Honeycomb torus in brick-wall form: L x L sites, a bond to the right of every site and a bond
    upward from every site with i + j even. Returns the ends and the two displacement fields."""
    if L % 2:
        raise ValueError("The honeycomb torus needs an even size.")
    index = np.arange(L * L).reshape(L, L)
    i, j = np.meshgrid(np.arange(L), np.arange(L), indexing="ij")
    even = (i + j) % 2 == 0
    a = np.concatenate([index.ravel(), index[even]])
    b = np.concatenate([np.roll(index, -1, axis=0).ravel(), np.roll(index, -1, axis=1)[even]])
    dx = np.concatenate([np.ones(L * L), np.zeros(int(even.sum()))])
    return a, b, dx, 1.0 - dx


def torus_sample(L, raw, direct=False, tolerance=1e-11):
    """One cut honeycomb torus. `raw` holds one 64-bit word per bond. A bond is cut when its top byte is below 31.

    Returns the conductivity of the largest component along the two axes in units of the uncut lattice
    (1 along x, 1/3 along y), so both numbers estimate the same isotropic sigma.
    """
    a, b, dx, dy = torus_bonds(L)
    keep = (raw >> np.uint64(56)) >= np.uint64(CUT[0])
    a, b, dx, dy = a[keep], b[keep], dx[keep], dy[keep]
    sites = L * L
    graph = sp.coo_matrix((np.ones(a.size, dtype=np.int8), (a, b)), shape=(sites, sites))
    _, label = sp.csgraph.connected_components(graph, directed=False)
    inside = label == np.bincount(label).argmax()
    sel = inside[a]
    a, b, dx, dy = a[sel], b[sel], dx[sel], dy[sel]
    where = np.flatnonzero(inside)
    remap = np.full(sites, -1, dtype=np.int64)
    remap[where] = np.arange(where.size)
    a, b = remap[a], remap[b]
    bonds, nodes = a.size, where.size
    B = sp.coo_matrix((np.concatenate([np.ones(bonds), -np.ones(bonds)]),
                       (np.concatenate([np.arange(bonds)] * 2), np.concatenate([b, a]))), shape=(bonds, nodes)).tocsr()
    lap = (B.T @ B).tocsr()
    out = {"giant_fraction": nodes / sites, "bonds_kept": int(keep.sum())}
    if direct:
        solve = sla.factorized(lap[1:, 1:].tocsc())
    else:
        kx = 2.0 * math.pi * np.fft.fftfreq(L)
        ky = 2.0 * math.pi * np.fft.rfftfreq(L)
        symbol = (2.0 - 2.0 * np.cos(kx))[:, None] + 0.5 * (2.0 - 2.0 * np.cos(ky))[None, :]
        symbol[0, 0] = 1.0
        inverse = 1.0 / symbol
        inverse[0, 0] = 0.0
        pad = np.zeros(sites)

        def precondition(r):
            pad[:] = 0.0
            pad[where] = r
            return np.fft.irfft2(np.fft.rfft2(pad.reshape(L, L)) * inverse, s=(L, L)).ravel()[where]
    iterations = 0
    for name, d, scale in (("sigma_x", dx, 1.0), ("sigma_y", dy, 3.0)):
        rhs = -(B.T @ d)
        if direct:
            phi = np.concatenate([[0.0], solve(rhs[1:])])
        else:
            phi = np.zeros(nodes)
            r = rhs.copy()
            z = precondition(r)
            p = z.copy()
            rz = float(r @ z)
            stop = tolerance * float(np.linalg.norm(rhs))
            for _ in range(20000):
                if float(np.linalg.norm(r)) <= stop:
                    break
                Ap = lap @ p
                alpha = rz / float(p @ Ap)
                phi += alpha * p
                r -= alpha * Ap
                z = precondition(r)
                rz_new = float(r @ z)
                p = z + (rz_new / rz) * p
                rz = rz_new
                iterations += 1
            else:
                raise RuntimeError("The conjugate gradient solve did not converge.")
        current = d + B @ phi
        out[name] = scale * float(current @ current) / sites
    out["iterations"] = iterations
    return out


def torus_words(L, seed, samples):
    """The 64-bit words of sample 0, 1, ... for one size: raw PCG64 output seeded with [seed, L]."""
    generator = np.random.PCG64(np.random.SeedSequence([seed, L]))
    bonds = 3 * L * L // 2
    for _ in range(samples):
        yield generator.random_raw(bonds)


def torus_reading(sizes, seed=20261208, log=None):
    began = time.time()
    reading = {"cut_probability": "%d/%d" % CUT, "seed": seed, "sizes": {},
               "rule": "bond cut when the top byte of its PCG64 word is below 31; largest component; sigma_x and 3 sigma_y per sample"}
    for L, samples in sizes:
        t0 = time.time()
        sx, sy = [], []
        for k, raw in enumerate(torus_words(L, seed, samples)):
            row = torus_sample(L, raw)
            sx.append(row["sigma_x"])
            sy.append(row["sigma_y"])
            if log and (k + 1) % max(1, samples // 10) == 0:
                log("torus L=%d sample %d mean sigma_x %.6f" % (L, k + 1, float(np.mean(sx))))
        reading["sizes"][str(L)] = dict(torus_statistics(np.array(sx), np.array(sy)),
                                         sigma_x=[round(v, 9) for v in sx], sigma_y=[round(v, 9) for v in sy],
                                         seconds=round(time.time() - t0, 1))
    reading["combined"] = torus_combine(reading["sizes"])
    reading["seconds"] = round(time.time() - began, 1)
    return reading


def torus_cut_fractions(L, seed, samples):
    """Cut fraction of every sample of one size, from the same words as the solve."""
    out = np.empty(samples)
    for k, raw in enumerate(torus_words(L, seed, samples)):
        out[k] = float(((raw >> np.uint64(56)) < np.uint64(CUT[0])).mean())
    return out


def torus_control(part):
    """Regression of the sample conductivity on the sample's own cut fraction, per size and combined.

    A sample with more cut bonds conducts less. The slope is d sigma / d p. The intercept is sigma at the
    nominal cut probability, with the scatter of the cut count removed."""
    nominal = CUT[0] / CUT[1]
    out = {"nominal_cut_probability": nominal, "sizes": {}}
    for size, row in part["sizes"].items():
        x = torus_cut_fractions(int(size), part["seed"], row["samples"]) - nominal
        sx, sy = torus_samples(row)
        y = 0.5 * (sx + sy)
        dx, dy = x - x.mean(), y - y.mean()
        slope = float((dx * dy).sum() / (dx * dx).sum())
        scatter = float((dy - slope * dx).std(ddof=2))
        out["sizes"][size] = {
            "slope": slope, "slope_standard_error": scatter / math.sqrt(float((dx * dx).sum())),
            "sigma_at_nominal": float(y.mean() - slope * x.mean()),
            "sigma_at_nominal_standard_error": scatter * math.sqrt(1.0 / x.size + float(x.mean()) ** 2 / float((dx * dx).sum())),
            "residual_scatter": scatter, "cut_fraction_mean_minus_nominal": float(x.mean()),
            "cut_fraction_standard_deviation": float(x.std(ddof=1)), "correlation": float(np.corrcoef(x, y)[0, 1])}
    for name in ("slope", "sigma_at_nominal"):
        means = np.array([out["sizes"][k][name] for k in sorted(out["sizes"], key=int)])
        weight = 1.0 / np.array([out["sizes"][k][name + "_standard_error"] for k in sorted(out["sizes"], key=int)]) ** 2
        mean = float((weight * means).sum() / weight.sum())
        out[name] = {"mean": mean, "standard_error": float(1.0 / math.sqrt(weight.sum())),
                     "chi_square": float((weight * (means - mean) ** 2).sum()), "degrees_of_freedom": int(means.size - 1)}
    return out


def torus_samples(row):
    """sigma_x and 3 sigma_y of every sample of one size: floats in a part, whole multiples of TORUS_UNIT in the document."""
    if "sigma_x_millionths" in row:
        return (TORUS_UNIT * np.array(row["sigma_x_millionths"], dtype=np.float64),
                TORUS_UNIT * np.array(row["sigma_y_millionths"], dtype=np.float64))
    return np.array(row["sigma_x"], dtype=np.float64), np.array(row["sigma_y"], dtype=np.float64)


def torus_statistics(sx, sy):
    both = 0.5 * (sx + sy)
    n = sx.size

    def stat(v):
        return {"mean": float(v.mean()), "standard_error": float(v.std(ddof=1) / math.sqrt(n))}
    return {"samples": int(n), "x": stat(sx), "y": stat(sy), "isotropic": stat(both),
            "x_minus_y": stat(sx - sy), "sample_standard_deviation_x": float(sx.std(ddof=1)),
            "correlation_x_y": float(np.corrcoef(sx, sy)[0, 1])}


def torus_combine(sizes):
    """Inverse-variance mean over the sizes, for the x reading (the specified one) and the isotropic reading."""
    out = {}
    for name in ("x", "isotropic"):
        means = np.array([sizes[k][name]["mean"] for k in sorted(sizes, key=int)])
        errors = np.array([sizes[k][name]["standard_error"] for k in sorted(sizes, key=int)])
        weight = 1.0 / errors ** 2
        mean = float((weight * means).sum() / weight.sum())
        out[name] = {"mean": mean, "standard_error": float(1.0 / math.sqrt(weight.sum())),
                     "chi_square": float((weight * (means - mean) ** 2).sum()), "degrees_of_freedom": int(means.size - 1)}
    return out


# ---------------------------------------------------------------------------------------------
# Light-defined sky (reading 6)
# ---------------------------------------------------------------------------------------------

class Sky:
    """Directions on the unit sphere from the three l = 1 modes: one per face, one per owner (mean of its corners)."""


def light_sky(chart, M, area, h=H):
    lam, vec, method = low_modes(M, 16 if M.shape[0] > 3000 else 4, chart.owners, vectors=True, dense_limit=3000, regular=chart.full)
    sky = Sky()
    amplitude = vec[:, 1:4] / np.sqrt(area)[:, None]
    length = np.linalg.norm(amplitude, axis=1)
    sky.face = amplitude / length[:, None]
    sky.roundness = length * math.sqrt(area.sum() / 3.0)     # 1 everywhere on a round sphere
    corners = chart.face.reshape(-1, 3)
    owner = sky.face[np.maximum(corners, 0)].sum(axis=1)
    owner /= np.linalg.norm(owner, axis=1)[:, None]
    owner[(corners < 0).any(axis=1)] = np.nan
    sky.owner = owner
    # The modes fix the sky up to a rotation or a reflection. `handed` is +1 when the corners 0, 1, 2 of most
    # owners run counterclockwise on it seen from outside. Signed readings are multiplied by it.
    sky.handed = 1.0 if float(np.sign(np.linalg.det(sky.face[np.maximum(corners, 0)])).sum()) > 0 else -1.0
    sky.eigenvalues = lam[1:4]
    sky.step_angles = step_angle(lam[1:4], h)
    sky.radius_ticks = math.sqrt(2.0) / float(sky.step_angles.mean())
    sky.method = method
    return sky


def tangent_basis(normal):
    helper = np.array([0.0, 0.0, 1.0]) if abs(normal[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
    east = helper - (helper @ normal) * normal
    east /= np.linalg.norm(east)
    return east, np.cross(normal, east)


def polar(directions, pole):
    """Angle from the pole and azimuth round it for unit vectors."""
    east, north = tangent_basis(pole)
    theta = np.arccos(np.clip(directions @ pole, -1.0, 1.0))
    return theta, np.arctan2(directions @ north, directions @ east)


def layout(chart, corners):
    """Directions of faces and owners in the layout of the native screen (corner points of the native triangles)."""
    points = corners.reshape(-1, 3)
    native_sum = np.zeros((chart.native_size.size, 3))
    np.add.at(native_sum, chart.native, points)
    native_point = native_sum / chart.native_size[:, None]
    mismatch = float(np.abs(points - native_point[chart.native]).max())
    ok = chart.face >= 0
    face_sum = np.zeros((chart.F, 3))
    np.add.at(face_sum, chart.face[ok], points[ok])
    face = face_sum / np.linalg.norm(face_sum, axis=1)[:, None]
    owner = corners.sum(axis=1)
    owner /= np.linalg.norm(owner, axis=1)[:, None]
    handed = np.linalg.det(corners)                      # sign: sense of rotation of the corners seen from outside
    return face, owner, mismatch, handed


def align(X, Y, weight=None):
    """Orthogonal map Q (rotation or reflection) that brings the rows of X closest to the rows of Y."""
    w = np.ones(X.shape[0]) if weight is None else weight
    u, _, vt = np.linalg.svd((X * w[:, None]).T @ Y)
    return u @ vt


def angle_between(X, Y):
    return np.arccos(np.clip(np.einsum("ij,ij->i", X, Y), -1.0, 1.0))


def sky_reading(wiring, full, h=H):
    chart = chartlib.build(wiring, full=full)
    _, M, area = operators(chart)
    sky = light_sky(chart, M, area, h)
    face_layout, owner_layout, mismatch, handed = layout(chart, wiring["corners"])
    Q = align(sky.face, face_layout, area)
    face_error = angle_between(sky.face @ Q, face_layout)
    member = chart.member
    owner_error = angle_between(sky.owner[member] @ Q, owner_layout[member])
    cell = math.sqrt(4.0 * math.pi / chart.owners)       # angular width of one owner's cell
    single = chart.natives == 1
    degrees = 180.0 / math.pi
    reading = {
        "chart": {"owners": chart.owners, "faces": chart.F, "component": chart.V},
        "method": sky.method,
        "sky_handedness_matches_layout": bool(float(np.linalg.det(Q)) * sky.handed > 0),
        "corner_point_mismatch": mismatch,
        "corners_counterclockwise_from_outside": bool((handed > 0).all()),
        "cell_width_degrees": cell * degrees,
        "faces": angle_summary(face_error, cell),
        "faces_single_native": angle_summary(face_error[single], cell),
        "faces_joined": angle_summary(face_error[~single], cell) if (~single).any() else None,
        "owners": angle_summary(owner_error, cell),
        "roundness_rms": float(np.sqrt(np.average((sky.roundness - 1.0) ** 2, weights=area))),
        "radius_ticks": sky.radius_ticks,
    }
    return reading


def angle_summary(error, cell):
    degrees = 180.0 / math.pi
    return {"count": int(error.size), "median_degrees": float(np.median(error) * degrees),
            "mean_degrees": float(error.mean() * degrees), "p90_degrees": float(np.quantile(error, 0.9) * degrees),
            "max_degrees": float(error.max() * degrees), "median_in_cell_widths": float(np.median(error) / cell)}


# ---------------------------------------------------------------------------------------------
# Field step and pulses (readings 7 to 9)
# ---------------------------------------------------------------------------------------------

class Stepper:
    """The face step on one chart. Refuses a step outside the strict bound."""

    def __init__(self, chart, h=H, area_rule="corners"):
        self.area = chart.area(area_rule)
        self.bound = admit_step(chart, h, self.area)
        self.h = h
        self.C = chart.C.tocsr()
        self.Ct = chart.C.T.tocsr()
        self.gain = h / self.area

    def step(self, E, b):
        """One step in place: b' = b - (h/A) C^T E, then E' = E + h C b'."""
        b -= (self.Ct @ E) * (self.gain if E.ndim == 1 else self.gain[:, None])
        E += self.h * (self.C @ b)


def drive(stepper, face, schedule, steps):
    """Kick b on one face by schedule[n] before step n + 1. Returns the E record of every seam after each step."""
    E = np.zeros(stepper.C.shape[0])
    b = np.zeros(stepper.C.shape[1])
    record = np.zeros((steps + 1, E.size))
    for n in range(steps):
        if n < len(schedule):
            b[face] += schedule[n]
        stepper.step(E, b)
        record[n + 1] = E
    return record


def gaussian_schedule(tau):
    """Kicks on 2 n0 + 1 successive steps with a Gaussian schedule of width tau ticks, unit sum, centre n0."""
    centre = int(math.ceil(4.0 * tau))
    m = np.arange(2 * centre + 1)
    g = np.exp(-0.5 * ((m - centre) / tau) ** 2)
    return g / g.sum(), centre


def superpose(record, schedule):
    """Response to the kick schedule from the record of one unit kick (the step is one fixed linear map)."""
    out = np.zeros_like(record)
    for m, weight in enumerate(schedule):
        if m == 0:
            out += weight * record
        else:
            out[m:] += weight * record[:-m]
    return out


def station_matrix(chart):
    """Owners x seams: 1 where the seam is a live (non-bridge) seam of the owner. Also live seams per owner."""
    live = chart.seam_of >= 0
    live[live] = ~chart.bridge[chart.seam_of[live]]
    darts = np.flatnonzero(live)
    G = sp.csr_matrix((np.ones(darts.size), (darts // 3, chart.seam_of[darts])), shape=(chart.owners, chart.S))
    return G, live.reshape(-1, 3).sum(axis=1)


def watch_kick(stepper, face, schedule, steps, G_watch, cap_seams, cap_faces):
    """One kicked run. Each watched station records the energy of its own live seams at every step.

    Also returns the energy inside the antipodal cap at every step: E^2 on the cap seams (weights in
    `cap_seams`) plus A b^2 on the cap faces (weights in `cap_faces`).
    """
    E = np.zeros(stepper.C.shape[0])
    b = np.zeros(stepper.C.shape[1])
    energy = np.zeros((steps + 1, G_watch.shape[0]))
    cap = np.zeros(steps + 1)
    for n in range(steps):
        if n < len(schedule):
            b[face] += schedule[n]
        stepper.step(E, b)
        square = E * E
        energy[n + 1] = G_watch @ square
        cap[n + 1] = cap_seams @ square + cap_faces @ (b * b)
    return energy, cap


def first_crossing(energy, fraction, last):
    """First step at which each column exceeds `fraction` of its maximum over steps 0..last. -1 where it stays 0."""
    window = energy[:last + 1]
    top = window.max(axis=0)
    step = np.argmax(window >= fraction * top[None, :], axis=0)
    return np.where(top > 0, step, -1), top


def line_fits(theta, t, radius_ticks):
    """Fits of arrival step against light-sky angle: through the origin, with an offset, and a trimmed robust fit."""
    one = float((theta @ t) / (theta @ theta))
    design = np.vstack([np.ones_like(theta), theta]).T
    coef = np.linalg.lstsq(design, t, rcond=None)[0]
    keep = np.ones(theta.size, dtype=bool)
    robust, sigma = coef, 0.0
    for _ in range(8):
        robust = np.linalg.lstsq(design[keep], t[keep], rcond=None)[0]
        residual = t - design @ robust
        sigma = max(1.4826 * float(np.median(np.abs(residual - np.median(residual)))), 0.5)
        keep = np.abs(residual) < 4.0 * sigma
    residual = t - design @ robust
    return {
        "stations": int(theta.size),
        "through_origin": {"slope": one, "slope_over_radius": one / radius_ticks, "rms": float(np.std(t - one * theta))},
        "least_squares": {"offset": float(coef[0]), "slope": float(coef[1]), "slope_over_radius": float(coef[1] / radius_ticks),
                          "rms": float(np.std(t - design @ coef))},
        "robust": {"offset": float(robust[0]), "slope": float(robust[1]), "slope_over_radius": float(robust[1] / radius_ticks),
                   "scatter_mad": sigma, "late_fraction": float((residual >= 4.0 * sigma).mean()),
                   "early_fraction": float((residual <= -4.0 * sigma).mean()), "largest_residual": float(np.abs(residual).max())},
    }, design @ robust


def isotropy(theta, psi, t, fit, slope):
    """Spread of the arrival step over bearings at fixed angle, and the harmonics of its residual in the bearing.
    Relative numbers divide by the travel part of the fit, slope * angle."""
    edges = np.arange(WINDOW[0], WINDOW[1] + 1e-9, 0.1)
    spreads, relative, mads = [], [], []
    for lo, hi in zip(edges[:-1], edges[1:]):
        inside = (theta >= lo) & (theta < hi)
        if inside.sum() < 12:
            continue
        local = t[inside] - fit[inside]
        spreads.append(float(local.std()))
        mads.append(1.4826 * float(np.median(np.abs(local - np.median(local)))))
        relative.append(float(local.std() / (slope * theta[inside].mean())))
    ratio = (t - fit) / (slope * theta)
    keep = np.abs(ratio - np.median(ratio)) < 4.0 * max(1.4826 * float(np.median(np.abs(ratio - np.median(ratio)))), 1e-9)
    columns = [np.ones_like(psi)]
    for m in range(1, 7):
        columns += [np.cos(m * psi), np.sin(m * psi)]
    coef = np.linalg.lstsq(np.vstack(columns).T[keep], ratio[keep], rcond=None)[0]
    harmonics = {str(m): float(math.hypot(coef[2 * m - 1], coef[2 * m])) for m in range(1, 7)}
    return {"bins": len(spreads), "bin_width": 0.1,
            "spread_steps_median_over_bins": float(np.median(spreads)), "spread_mad_steps_median_over_bins": float(np.median(mads)),
            "relative_spread_median_over_bins": float(np.median(relative)),
            "relative_harmonics_in_bearing": harmonics, "relative_scatter_mad": 1.4826 * float(np.median(np.abs(ratio - np.median(ratio))))}


def focus_summary(cap, shift, half_way):
    """The energy inside the antipodal cap, counted from the centre of the kick: the step of its largest value and
    its energy-weighted mean step, both through FOCUS_WINDOW times half way round."""
    n = np.arange(cap.size) - shift
    inside = n <= FOCUS_WINDOW * half_way
    top = int(np.argmax(np.where(inside, cap, 0.0))) - shift
    mean = float((n[inside] * cap[inside]).sum() / cap[inside].sum())
    return {"step_of_largest_cap_energy": top, "largest_over_half_way_round": float(top / half_way),
            "energy_weighted_mean_step": mean, "mean_over_half_way_round": float(mean / half_way),
            "window_ends_at_step": int(math.floor(FOCUS_WINDOW * half_way))}


def pulse_reading(wiring, full, h=H, taus=TAUS, corner=0, watch_limit=25000, keep_arrays=False):
    """Observer 0 kicks the face at one of its corners. Readings 7 (light) and 8 (light against the journal)."""
    began = time.time()
    chart = chartlib.build(wiring, full=full)
    _, M, area = operators(chart)
    sky = light_sky(chart, M, area, h)
    R = sky.radius_ticks
    stepper = Stepper(chart, h)
    G, live = station_matrix(chart)
    face0 = int(chart.face[corner])
    source = sky.face[face0]
    members = np.flatnonzero(chart.member)
    watch = members if members.size <= watch_limit else members[np.round(np.linspace(0, members.size - 1, watch_limit)).astype(np.int64)]
    theta, psi = polar(sky.owner[watch], source)
    live_w, hops_w = live[watch], chart.hops[watch]
    G_watch = G[watch].tocsr()
    readers = live_w == 3
    window = readers & (theta >= WINDOW[0]) & (theta <= WINDOW[1])
    theta_all, _ = polar(np.nan_to_num(sky.owner), source)
    cap_stations = chart.member & (theta_all >= math.pi - CAP)
    cap_seams = 0.5 * np.asarray(G[cap_stations].sum(axis=0)).ravel()
    theta_face, _ = polar(sky.face, source)
    cap_faces = np.where(theta_face >= math.pi - CAP, area, 0.0)
    arrive_last = int(math.ceil(math.pi * R))
    kicks = [("single", np.array([1.0]), 0)] + [("shaped_tau%g" % tau,) + gaussian_schedule(tau) for tau in taus]
    longest = max(shift for _, _, shift in kicks)
    steps = int(math.ceil(FOCUS_WINDOW * math.pi * R)) + 2 * longest
    pulse = {
        "chart": {"owners": chart.owners, "component": chart.V, "seams": chart.S, "faces": chart.F},
        "radius_ticks_from_spectrum": R, "half_way_round_ticks": math.pi * R,
        "kick": {"owner": 0, "corner": corner, "face": face0, "face_area_sixths": int(chart.area6[face0]),
                 "native_faces_in_it": int(chart.natives[face0])},
        "strict_bound": stepper.bound, "h": h, "steps": steps,
        "stations": {"members": chart.V, "three_live_seams": int((chart.member & (live == 3)).sum()),
                     "two_live_seams": int((chart.member & (live == 2)).sum()),
                     "one_live_seam": int((chart.member & (live == 1)).sum()),
                     "no_live_seam": int((chart.member & (live == 0)).sum()),
                     "watched": int(watch.size), "in_fit_window": int(window.sum()), "in_antipodal_cap": int(cap_stations.sum())},
        "fit_window_radians": list(WINDOW), "arrival_maximum_taken_through_step": arrive_last,
        "kicks": {},
    }
    arrays = {"watch": watch, "theta": theta, "psi": psi, "live": live_w, "hops": hops_w}
    offsets = {}
    for name, schedule, shift in kicks:
        energy, cap = watch_kick(stepper, face0, schedule, steps, G_watch, cap_seams, cap_faces)
        block = {"kicks": int(len(schedule)), "arrival_counted_from_step": shift, "fractions": {}}
        for fraction in FRACTIONS:
            step, _ = first_crossing(energy, fraction, arrive_last + shift)
            t = (step - shift).astype(np.float64)
            fits, fit = line_fits(theta[window], t[window], R)
            fits["isotropy"] = isotropy(theta[window], psi[window], t[window], fit, fits["robust"]["slope"])
            two = (live_w == 2) & (theta >= WINDOW[0]) & (theta <= WINDOW[1])
            if two.sum() >= 20:
                fits["two_live_seam_stations"] = line_fits(theta[two], t[two], R)[0]["robust"]
            block["fractions"]["%g" % fraction] = fits
            arrays["arrival_%s_%g" % (name, fraction)] = np.where(step >= 0, step - shift, -10 ** 6)
            offsets["%s_%g" % (name, fraction)] = fits["robust"]["offset"]
        block["antipodal_focus"] = focus_summary(cap, shift, math.pi * R)
        pulse["kicks"][name] = block
    if chart.S * (steps + 1) <= 2 * 10 ** 7:
        single = drive(stepper, face0, [1.0], steps)
        schedule, centre = gaussian_schedule(taus[0])
        direct = drive(stepper, face0, schedule, steps)
        pulse["superposition"] = {"tau_ticks": taus[0], "superposed_minus_direct_run": float(np.abs(superpose(single, schedule) - direct).max()),
                                  "largest_reading": float(np.abs(direct).max())}
        pulse["two_pulse"] = two_pulse(stepper, G, face0, single, steps, arrive_last, chart.member & (live == 3))
    records = records_reading(chart, wiring, sky, watch, live_w, arrays, offsets, R)
    pulse["seconds"] = round(time.time() - began, 2)
    if keep_arrays:
        return pulse, records, arrays
    return pulse, records


def two_pulse(stepper, G, face, single, steps, arrive_last, readers, gap=PULSE_GAP, fraction=0.1):
    """A second kick `gap` steps after the first. The step is one fixed linear map, so its record is the first one moved by `gap` steps."""
    late = np.zeros(gap + 1)
    late[gap] = 1.0
    delayed = drive(stepper, face, late, steps)
    both = np.zeros(gap + 1)
    both[0] = both[gap] = 1.0
    pair = drive(stepper, face, both, steps)
    second = pair - single
    first_step, _ = first_crossing((G @ (single * single).T).T, fraction, arrive_last)
    delayed_step, _ = first_crossing((G @ (delayed * delayed).T).T, fraction, arrive_last + gap)
    second_step, _ = first_crossing((G @ (second * second).T).T, fraction, arrive_last + gap)
    lit = readers & (first_step >= 0)
    return {
        "gap_steps": gap, "fraction": fraction, "stations": int(lit.sum()),
        "delayed_record_equals_moved_record_bitwise": bool(np.array_equal(delayed[gap:], single[:-gap]) and not delayed[:gap].any()),
        "stations_with_delayed_arrival_exactly_gap_later": int((delayed_step[lit] - first_step[lit] == gap).sum()),
        "pair_minus_first_against_moved_record": float(np.abs(second[gap:] - single[:-gap]).max()),
        "largest_reading": float(np.abs(single).max()),
        "stations_with_second_arrival_exactly_gap_later": int((second_step[lit] - first_step[lit] == gap).sum()),
    }


def records_reading(chart, wiring, sky, watch, live_w, arrays, offsets, R):
    """Reading 8. The journal's first receipt of observer 0's home record at station X comes at X's version
    d(0, X), the enrolled gateway distance. Light from observer 0's kick arrives at step t(X). The fitted offset
    of an arrival rule is the lead or lag of its threshold. The second count removes it."""
    hops = chart.hops[watch]
    out = {"greatest_separation": int(chart.hops.max()), "stations_watched": int(watch.size)}
    if not chart.full and "receipts" in wiring:
        out["first_receipts_equal_gateway_distance"] = bool(np.array_equal(wiring["receipts"], chart.hops))
        out["first_receipt_reader"] = "firstReceipts of docs/LSS/causal-set.js"
    # Bearings at observer 0 start at the direction of the peer of its lowest slot whose peer is a member
    # (slot 0 on every sphere pinned here) and run in the sense of its slots 0, 1, 2.
    frame = station_frames(chart, sky, [0])
    zero_slot = int(np.flatnonzero(np.isfinite(frame["seen"][0]))[0])
    out["bearing_zero_slot"] = zero_slot
    theta, bearing = sky_bearing({k: np.repeat(frame[k], watch.size, axis=0) for k in ("here", "east", "north")}, sky.owner[watch])
    bearing = np.angle(np.exp(1j * frame["sense"][0] * (bearing - frame["seen"][0, zero_slot])))
    window = (theta >= WINDOW[0]) & (theta <= WINDOW[1])
    x, d, bearing = theta[window], hops[window].astype(np.float64), bearing[window]
    fits, _ = line_fits(x, d, R)
    kappa = fits["through_origin"]["slope"]
    ratio = d / x
    sectors = []
    for k in range(12):
        inside = (bearing >= -math.pi + k * math.pi / 6) & (bearing < -math.pi + (k + 1) * math.pi / 6)
        sectors.append(float(np.median(ratio[inside])) if inside.sum() >= 5 else None)
    columns = [np.ones_like(bearing)]
    for m in range(1, 7):
        columns += [np.cos(m * bearing), np.sin(m * bearing)]
    coef = np.linalg.lstsq(np.vstack(columns).T, d / (kappa * x) - 1.0, rcond=None)[0]
    known = [v for v in sectors if v is not None]
    out.update({
        "stations_in_window": int(window.sum()),
        "gateways_per_radian": {"through_origin": kappa, "least_squares_offset": fits["least_squares"]["offset"],
                                "least_squares_slope": fits["least_squares"]["slope"], "rms_gateways": fits["through_origin"]["rms"],
                                "relative_rms": float(np.std(d / (kappa * x) - 1.0))},
        "journal_front_over_light": {"from_fits": R / kappa,
                                     "note": "radians per version over radians per step, light at the spectral radius"},
        "gateways_per_radian_by_bearing_sector": sectors,
        "sector_spread": float((max(known) - min(known)) / kappa),
        "relative_harmonics_in_bearing": {str(m): float(math.hypot(coef[2 * m - 1], coef[2 * m])) for m in range(1, 7)},
        "light_against_journal": {},
    })
    for name in sorted(k[8:] for k in arrays if k.startswith("arrival_")):
        t = arrays["arrival_" + name]
        lit = (t > -10 ** 5) & (hops > 0)
        readers = lit & (live_w == 3)
        station_ratio = t[readers] / hops[readers]
        out["light_against_journal"][name] = {
            "stations_with_three_live_seams": int(readers.sum()),
            "light_first": int((t[readers] < hops[readers]).sum()), "same_count": int((t[readers] == hops[readers]).sum()),
            "journal_first": int((t[readers] > hops[readers]).sum()),
            "light_first_fraction": float((t[readers] < hops[readers]).mean()),
            "threshold_offset_steps": offsets[name],
            "light_first_fraction_offset_removed": float((t[readers] - offsets[name] < hops[readers]).mean()),
            "watched_members_never_lit": int(((hops > 0) & ~lit).sum()),
            "light_first_fraction_of_all_watched_members": float((t[lit] < hops[lit]).sum() / max(1, int((hops > 0).sum()))),
            "arrival_step_over_version_median": float(np.median(station_ratio)),
            "arrival_step_over_version_p16": float(np.quantile(station_ratio, 0.16)),
            "arrival_step_over_version_p84": float(np.quantile(station_ratio, 0.84)),
        }
    return out


def station_frames(chart, sky, stations):
    """Local frames of stations on the light sky, one row per station.

    here, east, north  the station's direction and a tangent basis there
    seams, live        its three seams (0 where the slot holds no seam) and which of them carry a reading
    outward            +1 where the stored value of the seam is the station's outward reading, -1 where it is the inward one
    sides              per seam the vector from its minus face to its plus face, in (east, north)
    spread             the seam spread: smaller over larger principal extent of the three sides (eigenvalues of the sum
                       of their outer products). It is 1 for three equal sides at 120 degrees and 0 where the three
                       seams read one direction only. That happens where two corner faces hang together so that no
                       long wave tells them apart. A station reads a bearing when its spread reaches SPREAD_FLOOR.
    tripod, sense      three directions held at 120 degrees in slot order and fitted to the directions of the three
                       peers; sense is the handedness of the sky: +1 when slots 0, 1, 2 run counterclockwise in
                       (east, north). Every owner holds its slots in one common order, so one sign serves all stations.
    corners            its three corner faces
    """
    stations = np.asarray(stations, dtype=np.int64)
    here = sky.owner[stations]
    helper = np.where((np.abs(here[:, 2]) < 0.9)[:, None], np.array([0.0, 0.0, 1.0]), np.array([1.0, 0.0, 0.0]))
    east = helper - np.einsum("mk,mk->m", helper, here)[:, None] * here
    east /= np.linalg.norm(east, axis=1)[:, None]
    north = np.cross(here, east)
    slots = chart.seam_of.reshape(-1, 3)[stations]
    seams = np.maximum(slots, 0)
    live = (slots >= 0) & ~chart.bridge[seams]
    side = sky.face[chart.plus[seams]] - sky.face[chart.minus[seams]]
    sides = np.stack([np.einsum("msk,mk->ms", side, east), np.einsum("msk,mk->ms", side, north)], axis=2) * live[:, :, None]
    extent = np.linalg.eigvalsh(np.einsum("msi,msj->mij", sides, sides))
    spread = np.where(extent[:, 1] > 0, np.maximum(extent[:, 0], 0.0) / np.where(extent[:, 1] > 0, extent[:, 1], 1.0), 0.0)
    lean = sky.owner[chart.peers[stations]] - here[:, None, :]
    seen = np.arctan2(np.einsum("msk,mk->ms", lean, north), np.einsum("msk,mk->ms", lean, east))
    sense = np.full(stations.size, sky.handed)
    third = 2.0 * math.pi * np.arange(3) / 3.0
    first = np.angle(np.exp(1j * (seen - sense[:, None] * third)).sum(axis=1))
    return {"here": here, "east": east, "north": north, "seams": seams, "live": live,
            "outward": np.where(chart.seam_a[seams] == stations[:, None], 1.0, -1.0) * live,
            "sides": sides, "spread": spread, "seen": seen, "sense": sense, "tripod": first[:, None] + sense[:, None] * third,
            "corners": chart.face.reshape(-1, 3)[stations]}


def sky_bearing(frames, target):
    """Angle and bearing of the target directions on the light sky, from each station of `frames`."""
    angle = np.arccos(np.clip(np.einsum("mk,mk->m", frames["here"], target), -1.0, 1.0))
    return angle, np.arctan2(np.einsum("mk,mk->m", frames["north"], target), np.einsum("mk,mk->m", frames["east"], target))


def receive_many(stepper, frame, faces, schedule, steps):
    """Each source kicks one face (one column per source). The one receiver of `frame` records two series per source:
    the energy of its live seams after every step, and the mean b of its corner faces after step n + 1 times its
    seam readings between steps n and n + 1."""
    m = faces.size
    seams, live, corners = frame["seams"][0], frame["live"][0], frame["corners"][0]
    E = np.zeros((stepper.C.shape[0], m))
    b = np.zeros((stepper.C.shape[1], m))
    energy = np.zeros((steps + 1, m))
    product = np.zeros((steps, m, 3))
    before = np.zeros((3, m))
    for n in range(steps):
        if n < len(schedule):
            b[faces, np.arange(m)] += schedule[n]
        stepper.step(E, b)
        after = E[seams] * live[:, None]
        energy[n + 1] = (after ** 2).sum(axis=0)
        product[n] = (b[corners].mean(axis=0)[None, :] * 0.5 * (before + after)).T
        before = after
    return energy, product


def receive_all(stepper, frames, face, schedule, steps):
    """One source kicks one face. Every station of `frames` records the same two series."""
    seams, live, corners = frames["seams"], frames["live"], frames["corners"]
    E = np.zeros(stepper.C.shape[0])
    b = np.zeros(stepper.C.shape[1])
    energy = np.zeros((steps + 1, seams.shape[0]))
    product = np.zeros((steps, seams.shape[0], 3))
    before = np.zeros(seams.shape)
    for n in range(steps):
        if n < len(schedule):
            b[face] += schedule[n]
        stepper.step(E, b)
        after = E[seams] * live
        energy[n + 1] = (after ** 2).sum(axis=1)
        product[n] = b[corners].mean(axis=1)[:, None] * 0.5 * (before + after)
        before = after
    return energy, product


def flow_bearings(frames, product, upto):
    """Direction toward the source in each receiver's (east, north) plane, from the flow it records through step `upto`.

    sky_sides   The step gives E' - E = h (b_plus - b_minus) on a seam. A long wave therefore reads on the seam its
                field along the vector from the minus face to the plus face of the light sky, and its energy moves
                against b E. The reader solves the three seam readings for that field by least squares.
    tripod_120  The specified reader: E on a seam points along its gateway, the three gateways stand at 120 degrees,
                and energy moves along sense * b * (E turned by +90 degrees).
    """
    total = np.cumsum(product, axis=0)[np.maximum(upto, 1) - 1, np.arange(product.shape[1])]
    D = frames["sides"]
    vector = np.linalg.solve(np.einsum("msi,msj->mij", D, D), np.einsum("msi,ms->mi", D, total)[:, :, None])[:, :, 0]
    out = frames["outward"] * total
    v = np.stack([(out * np.cos(frames["tripod"])).sum(axis=1), (out * np.sin(frames["tripod"])).sum(axis=1)], axis=1)
    return {"sky_sides": np.arctan2(vector[:, 1], vector[:, 0]),
            "tripod_120": np.arctan2(-frames["sense"] * v[:, 0], frames["sense"] * v[:, 1])}


class Refusal(ValueError):
    """A reading that the chart does not support."""


def pulse_fits(pulse):
    """The robust arrival fits at half maximum per kick: the pulse calibration of the range reading."""
    return {name: {"offset": block["fractions"]["0.5"]["robust"]["offset"], "slope": block["fractions"]["0.5"]["robust"]["slope"]}
            for name, block in (pulse or {}).get("kicks", {}).items()}


def wrap_degrees(angle):
    return np.degrees(np.angle(np.exp(1j * angle)))


def bearing_reading(wiring, full, calibrations, h=H, taus=BEARING_TAUS, sources=240, receiver_limit=20000):
    """Reading 9. A source station kicks the face at its corner 0 with a shaped kick. Observer 0 reads its own three
    seams and the b of its three corner faces and returns a range and a bearing. The reciprocal reading names the
    cause of the bearing floor: every station reads the bearing of observer 0's kick from its own seams, and the
    stations are split by their surroundings and by their seam spread. A station reads a bearing when it holds three
    live seams and its seam spread reaches SPREAD_FLOOR. Where observer 0 fails that rule its own reading is refused
    (the text sits under receiver/refused) and the reciprocal reading stands alone."""
    began = time.time()
    chart = chartlib.build(wiring, full=full)
    _, M, area = operators(chart)
    sky = light_sky(chart, M, area, h)
    R = sky.radius_ticks
    stepper = Stepper(chart, h)
    _, live = station_matrix(chart)
    three = chart.member & (live == 3)
    corner_faces = chart.face.reshape(-1, 3)
    frame0 = station_frames(chart, sky, [0])
    readable = bool(frame0["live"].all() and frame0["spread"][0] >= SPREAD_FLOOR)
    angle0 = np.arccos(np.clip(sky.face[corner_faces[:, 0]] @ frame0["here"][0], -1.0, 1.0))
    candidates = np.flatnonzero(three & (angle0 >= WINDOW[0]) & (angle0 <= WINDOW[1]))
    chosen = np.unique(candidates[np.round(np.linspace(0, candidates.size - 1, sources)).astype(np.int64)])
    faces = corner_faces[chosen, 0]
    m = chosen.size
    many = {k: np.repeat(v, m, axis=0) for k, v in frame0.items()}
    true_angle, true_bearing = sky_bearing(many, sky.face[faces])
    face0 = int(chart.face[0])
    from_kick = np.arccos(np.clip(np.nan_to_num(sky.owner) @ sky.face[face0], -1.0, 1.0))
    receivers = np.flatnonzero(three & (from_kick >= WINDOW[0]) & (from_kick <= WINDOW[1]))
    in_window = int(receivers.size)
    receivers = receivers[station_frames(chart, sky, receivers)["spread"] >= SPREAD_FLOOR]
    two_directions = int(receivers.size)
    if two_directions > receiver_limit:                          # an even subsample of the stations above Level 5
        receivers = receivers[np.round(np.linspace(0, two_directions - 1, receiver_limit)).astype(np.int64)]
    frames = station_frames(chart, sky, receivers)
    bands = [(lo, hi, (frames["spread"] >= lo) & ((frames["spread"] < hi) | (hi >= 1.0))) for lo, hi in zip(SPREAD_BANDS[:-1], SPREAD_BANDS[1:])]
    station_angle, station_bearing = sky_bearing(frames, np.repeat(sky.face[face0][None, :], receivers.size, axis=0))
    regular = (chart.natives[frames["corners"]] == 1).all(axis=1)
    gap = sky.handed * np.degrees(np.angle(np.exp(1j * (frame0["seen"][0] - frame0["tripod"][0]))))
    out = {
        "chart": {"owners": chart.owners, "component": chart.V},
        "radius_ticks_from_spectrum": R, "sources": int(m), "fraction": 0.5, "source_window_radians": list(WINDOW),
        "receiver": {"owner": 0, "live_seams": int(frame0["live"].sum()), "seam_spread": float(frame0["spread"][0]),
                     "peer_directions_minus_tripod_degrees": [float(v) for v in gap],
                     "side_lengths_in_cell_widths": [float(v) for v in np.linalg.norm(frame0["sides"][0], axis=1) / math.sqrt(4.0 * math.pi / chart.owners)],
                     "corner_face_areas_sixths": [int(v) for v in chart.area6[corner_faces[0]]]},
        "stations_reading_observer_0": {"stations": int(receivers.size), "with_three_live_seams_in_the_window": in_window,
                                        "of_these_with_seam_spread_at_the_floor_or_above": two_directions, "seam_spread_floor": SPREAD_FLOOR,
                                        "regular_surroundings": int(regular.sum()),
                                        "beside_a_joined_face": int((~regular).sum()), "kicked_face": face0},
        "kicks": {},
    }
    if not frame0["live"].all():
        out["receiver"]["refused"] = "Observer 0 holds %d live seams on this chart. The reading needs three." % int(frame0["live"].sum())
    elif not readable:
        out["receiver"]["refused"] = "The three seams of observer 0 read one direction of the light sky. The reading needs two."
    for tau in taus:
        schedule, centre = gaussian_schedule(tau)
        last = int(math.ceil(math.pi * R)) + centre
        block = {"tau_ticks": tau, "arrival_counted_from_step": centre, "maximum_taken_through_step": last, "stations_reading_observer_0": {}}
        if readable:
            energy, product = receive_many(stepper, frame0, faces, schedule, last + 1)
            step, _ = first_crossing(energy, 0.5, last)
            arrival = (step - centre).astype(np.float64)
            even = np.arange(m) % 2 == 0
            own = line_fits(true_angle[even], arrival[even], R)[0]["robust"]
            held = (arrival[~even] - own["offset"]) / own["slope"] / true_angle[~even] - 1.0
            ranges = {"relative_error_of_arrival_step_times_c": spread_summary(arrival / R / true_angle - 1.0),
                      "receiver_calibration": {"offset": own["offset"], "slope": own["slope"], "slope_over_radius": own["slope_over_radius"],
                                               "sources_fitted": int(even.sum()), "sources_held_out": int((~even).sum())},
                      "relative_error_with_receiver_calibration_held_out": spread_summary(held)}
            pulse_fit = calibrations.get("shaped_tau%g" % tau)
            if pulse_fit:
                ranges["pulse_calibration"] = pulse_fit
                ranges["relative_error_with_pulse_calibration"] = spread_summary((arrival - pulse_fit["offset"]) / pulse_fit["slope"] / true_angle - 1.0)
            block["range"], block["bearing"] = ranges, {}
            for rule, upto in (("through_arrival", step), ("through_largest_energy", np.argmax(energy[:last + 1], axis=0))):
                for reader, toward in flow_bearings(many, product, upto).items():
                    block["bearing"][reader + "_" + rule] = bearing_summary(sky.handed * wrap_degrees(toward - true_bearing), true_angle)
        energy, product = receive_all(stepper, frames, face0, schedule, last + 1)
        step, _ = first_crossing(energy, 0.5, last)
        for rule, upto in (("through_arrival", step), ("through_largest_energy", np.argmax(energy[:last + 1], axis=0))):
            for reader, toward in flow_bearings(frames, product, upto).items():
                error = sky.handed * wrap_degrees(toward - station_bearing)
                block["stations_reading_observer_0"][reader + "_" + rule] = {
                    "regular_surroundings": bearing_summary(error[regular], None),
                    "beside_a_joined_face": bearing_summary(error[~regular], None) if (~regular).any() else None,
                    "by_seam_spread": [{"from": lo, "to": hi, "stations": int(inside.sum()),
                                        "median_absolute_degrees": float(np.median(np.abs(error[inside]))) if inside.any() else None,
                                        "p90_absolute_degrees": float(np.quantile(np.abs(error[inside]), 0.9)) if inside.any() else None}
                                       for lo, hi, inside in bands]}
        out["kicks"]["shaped_tau%g" % tau] = block
    out["seconds"] = round(time.time() - began, 2)
    return out


def spread_summary(v):
    return {"median": float(np.median(v)), "mean": float(v.mean()), "rms_about_zero": float(np.sqrt((v ** 2).mean())),
            "scatter_mad": 1.4826 * float(np.median(np.abs(v - np.median(v)))), "median_absolute": float(np.median(np.abs(v))),
            "p90_absolute": float(np.quantile(np.abs(v), 0.9)), "largest_absolute": float(np.abs(v).max())}


def bearing_summary(error, angle):
    """Bearing errors in degrees. With `angle` the median error is also given in three bands of the source angle."""
    out = {"count": int(error.size), "median_absolute_degrees": float(np.median(np.abs(error))), "mean_signed_degrees": float(error.mean()),
           "rms_degrees": float(np.sqrt((error ** 2).mean())), "p90_absolute_degrees": float(np.quantile(np.abs(error), 0.9)),
           "largest_absolute_degrees": float(np.abs(error).max()), "beyond_90_degrees": int((np.abs(error) > 90).sum())}
    if angle is not None:
        edges = np.linspace(WINDOW[0], WINDOW[1], 4)
        out["by_range"] = [{"from": float(lo), "to": float(hi), "sources": int(((angle >= lo) & (angle <= hi)).sum()),
                            "median_absolute_degrees": float(np.median(np.abs(error[(angle >= lo) & (angle <= hi)])))
                            if ((angle >= lo) & (angle <= hi)).any() else None} for lo, hi in zip(edges[:-1], edges[1:])]
    return out


def floor_reading(wiring, full, h=H, taus=FLOOR_TAUS, receiver_limit=20000):
    """The bearing floor against the pulse width. Observer 0 kicks the face at its corner 0 with shaped kicks of
    several widths. Every station in the window with three live seams, three single native corner faces and a seam
    spread at SPREAD_FLOOR or above reads the bearing of that kick through the step of its largest seam energy.

    On a round sphere the flow from one kicked face is radial by symmetry. The lattice breaks that symmetry with an
    error that is three-fold in the receiver's own frame (the bearing of the source counted from the receiver's
    slot 0 in the sense of its slots). The shape of the screen breaks it with an error that depends on where the
    receiver stands. Per width and reader: the median and the rms of the error, the amplitude of the three-fold
    term, the rms and the median with the mean and that term removed, and the median error in four equal bands of
    the angle from the kick. A width enters while tau stays below FLOOR_WIDTH times R / c."""
    began = time.time()
    chart = chartlib.build(wiring, full=full)
    _, M, area = operators(chart)
    sky = light_sky(chart, M, area, h)
    R = sky.radius_ticks
    stepper = Stepper(chart, h)
    _, live = station_matrix(chart)
    face0 = int(chart.face[0])
    from_kick = np.arccos(np.clip(np.nan_to_num(sky.owner) @ sky.face[face0], -1.0, 1.0))
    regular = (chart.natives[chart.face.reshape(-1, 3)] == 1).all(axis=1)
    receivers = np.flatnonzero(chart.member & (live == 3) & regular & (from_kick >= WINDOW[0]) & (from_kick <= WINDOW[1]))
    receivers = receivers[station_frames(chart, sky, receivers)["spread"] >= SPREAD_FLOOR]
    stations = int(receivers.size)
    if stations > receiver_limit:                                # an even subsample of the stations above Level 5
        receivers = receivers[np.round(np.linspace(0, stations - 1, receiver_limit)).astype(np.int64)]
    frames = station_frames(chart, sky, receivers)
    angle, bearing = sky_bearing(frames, np.repeat(sky.face[face0][None, :], receivers.size, axis=0))
    own = sky.handed * (bearing - frames["tripod"][:, 0])
    design = np.vstack([np.ones_like(own), np.cos(3.0 * own), np.sin(3.0 * own)]).T
    edges = np.linspace(WINDOW[0], WINDOW[1], 5)
    bands = [(angle >= lo) & (angle <= hi) for lo, hi in zip(edges[:-1], edges[1:])]
    out = {"chart": {"owners": chart.owners, "component": chart.V}, "radius_ticks_from_spectrum": R, "kicked_face": face0,
           "stations": {"with_regular_surroundings_in_the_window": stations, "reading": int(receivers.size)},
           "band_edges_radians": [float(v) for v in edges], "stations_per_band": [int(inside.sum()) for inside in bands], "kicks": {}}
    for tau in taus:
        if tau >= FLOOR_WIDTH * R:
            continue
        schedule, centre = gaussian_schedule(tau)
        last = int(math.ceil(math.pi * R)) + centre
        energy, product = receive_all(stepper, frames, face0, schedule, last + 1)
        block = {"pulse_width_over_radius": tau / R}
        for reader, toward in flow_bearings(frames, product, np.argmax(energy[:last + 1], axis=0)).items():
            error = sky.handed * wrap_degrees(toward - bearing)
            coef = np.linalg.lstsq(design, error, rcond=None)[0]
            rest = error - design @ coef
            block[reader] = {
                "median_absolute_degrees": float(np.median(np.abs(error))), "rms_degrees": float(np.sqrt((error ** 2).mean())),
                "three_fold_amplitude_degrees": float(math.hypot(coef[1], coef[2])),
                "rms_without_three_fold_degrees": float(np.sqrt((rest ** 2).mean())),
                "median_absolute_without_three_fold_degrees": float(np.median(np.abs(rest))),
                "median_absolute_by_angle_degrees": [float(np.median(np.abs(error[inside]))) for inside in bands]}
        out["kicks"]["shaped_tau%g" % tau] = block
    out["seconds"] = round(time.time() - began, 2)
    return out


# ---------------------------------------------------------------------------------------------
# Curvature read from inside (readings 10 and 11)
# ---------------------------------------------------------------------------------------------

def curvature_factor(u):
    """S(u) = 2 (1 - cos sqrt(u)) / u, continued through u = 0 to negative u (cosh).

    On a surface of constant curvature kappa with one station per area a, a circle of radius r holds
    (pi r^2 / a) S(kappa r^2) stations. S = 1 is the flat world. S = 1 - u / 12 + ... gives the leading deficit."""
    u = np.asarray(u, dtype=np.float64)
    small = np.abs(u) < 1e-3
    safe = np.where(small, 1.0, u)
    root = np.sqrt(np.abs(safe))
    large = np.where(safe > 0, 2.0 * (1.0 - np.cos(root)), 2.0 * (np.cosh(root) - 1.0)) / np.abs(safe)
    return np.where(small, 1.0 - u / 12.0 + u * u / 360.0 - u ** 3 / 20160.0, large)


def curvature_slope(u):
    """S'(u) = (sin(sqrt u) / sqrt u - S(u)) / u, continued through u = 0 to negative u (sinh)."""
    u = np.asarray(u, dtype=np.float64)
    small = np.abs(u) < 1e-2
    safe = np.where(small, 1.0, u)
    root = np.sqrt(np.abs(safe))
    sinc = np.where(safe > 0, np.sin(root), np.sinh(root)) / root
    return np.where(small, -1.0 / 12.0 + u / 180.0 - u * u / 6720.0 + u ** 3 / 453600.0, (sinc - curvature_factor(safe)) / safe)


def count_model(t, density, curvature, offset=0.0):
    """Stations inside the light front after t steps: density * tau^2 * S(curvature * tau^2), tau = t - offset, density = pi / a.
    For curvature > 0 this is (N_world / 2) (1 - cos(tau / R)) with R = 1 / sqrt(curvature) and N_world = 4 pi R^2 / a."""
    tau2 = np.maximum(t - offset, 0.0) ** 2
    return density * tau2 * curvature_factor(curvature * tau2)


def count_jacobian(t, density, curvature, offset=None):
    """Derivatives of count_model by the density, the curvature and (where given) the offset, one column each."""
    tau = np.maximum(t - (0.0 if offset is None else offset), 0.0)
    tau2 = tau * tau
    u = curvature * tau2
    factor, slope = curvature_factor(u), curvature_slope(u)
    columns = [tau2 * factor, density * tau2 * tau2 * slope]
    if offset is not None:
        columns.append(-2.0 * density * tau * (factor + u * slope))
    return np.stack(columns, axis=1)


def fit_count(count, last, with_offset=False):
    """Least-squares fit of the count N(t), t = 0 .. last, by the cell area and the curvature, and on request by an
    offset of the arrival rule. Start: a scan of the curvature (and of the offset) with the density solved linearly.
    Polish: Levenberg-Marquardt."""
    t = np.arange(last + 1, dtype=np.float64)
    y = np.asarray(count[:last + 1], dtype=np.float64)
    grid = np.linspace(-6.0, 9.0, 151) / float(last) ** 2
    reach = math.floor(0.25 * last)
    best = None
    for offset in (np.arange(-reach, reach + 0.25, 0.5) if with_offset else (0.0,)):
        tau2 = np.maximum(t - offset, 0.0) ** 2
        shapes = tau2[None, :] * curvature_factor(grid[:, None] * tau2[None, :])
        density = (shapes @ y) / (shapes * shapes).sum(axis=1)
        misfit = ((y[None, :] - density[:, None] * shapes) ** 2).sum(axis=1)
        k = int(np.argmin(misfit))
        if best is None or misfit[k] < best[0]:
            best = (float(misfit[k]), [float(density[k]), float(grid[k])] + ([float(offset)] if with_offset else []))
    solution = scipy.optimize.least_squares(lambda p: count_model(t, *p) - y, best[1], jac=lambda p: count_jacobian(t, *p),
                                            method="lm", x_scale="jac", xtol=1e-14, ftol=1e-14, gtol=1e-14)
    density, curvature = float(solution.x[0]), float(solution.x[1])
    rms = float(np.sqrt(((count_model(t, *solution.x) - y) ** 2).mean()))
    out = {"cell_area": math.pi / density, "curvature": curvature,
           "radius_ticks": 1.0 / math.sqrt(curvature) if curvature > 0 else None,
           "stations_in_the_world": 4.0 * density / curvature if curvature > 0 else None,
           "rms": rms, "rms_over_last_count": rms / float(y[-1])}
    if with_offset:
        out["offset_steps"] = float(solution.x[2])
    return out


def fit_parabola(count, last):
    """Least-squares fit of N(t) = B (t - t0)^2 on steps 0 .. last: the count round a point of a flat or conical world,
    with the offset of the arrival rule."""
    t = np.arange(last + 1, dtype=np.float64)
    y = np.asarray(count[:last + 1], dtype=np.float64)
    reach = math.floor(0.25 * last)
    best = None
    for offset in np.arange(-reach, reach + 0.25, 0.5):
        shape = np.maximum(t - offset, 0.0) ** 2
        density = float(shape @ y) / float(shape @ shape)
        misfit = float(((y - density * shape) ** 2).sum())
        if best is None or misfit < best[0]:
            best = (misfit, [density, float(offset)])
    solution = scipy.optimize.least_squares(
        lambda p: p[0] * np.maximum(t - p[1], 0.0) ** 2 - y, best[1],
        jac=lambda p: np.stack([np.maximum(t - p[1], 0.0) ** 2, -2.0 * p[0] * np.maximum(t - p[1], 0.0)], axis=1),
        method="lm", x_scale="jac", xtol=1e-14, ftol=1e-14, gtol=1e-14)
    rms = float(np.sqrt(((solution.x[0] * np.maximum(t - solution.x[1], 0.0) ** 2 - y) ** 2).mean()))
    return {"last_step": int(last), "cell_area": math.pi / float(solution.x[0]), "offset_steps": float(solution.x[1]),
            "rms": rms, "rms_over_last_count": rms / float(y[-1])}


def fit_flat(count, last):
    """The best flat-world curve pi t^2 / a through the count on steps 0 .. last."""
    t = np.arange(last + 1, dtype=np.float64)
    y = np.asarray(count[:last + 1], dtype=np.float64)
    density = float((y @ (t * t)) / (t ** 4).sum())
    rms = float(np.sqrt(((density * t * t - y) ** 2).mean()))
    return {"cell_area": math.pi / density, "rms": rms, "rms_over_last_count": rms / float(y[-1])}


def count_curve(arrival, last):
    """N(t) for t = 0 .. last: the stations whose arrival step is at most t. Also the number of stations reached at all."""
    lit = arrival > -10 ** 5
    return np.bincount(np.clip(arrival[lit], 0, last + 1), minlength=last + 2)[:last + 1].cumsum(), int(lit.sum())


def count_block(count, reached, stations, R, window):
    """Fits and comparisons of one count curve. `R` is the spectral radius in ticks, `window` the last step of the fits."""
    last = len(count) - 1
    count = np.asarray(count, dtype=np.int64)
    area = 4.0 * math.pi * R * R / reached
    t = np.arange(last + 1, dtype=np.float64)
    sphere = 0.5 * reached * (1.0 - np.cos(t / R))
    flat = math.pi * t * t / area

    def rms(curve, upto):
        return float(np.sqrt(((curve[:upto + 1] - count[:upto + 1]) ** 2).mean()))

    def against_spectrum(fit):
        product = fit["curvature"] * R * R
        return dict(fit, curvature_times_spectral_radius_squared=product,
                    radius_over_spectral=1.0 / math.sqrt(product) if product > 0 else None,
                    cell_area_over_spectral=fit["cell_area"] / area,
                    stations_in_the_world_over_reached=fit["stations_in_the_world"] / reached if fit["stations_in_the_world"] else None)

    fit = against_spectrum(fit_count(count, window))
    with_offset = against_spectrum(fit_count(count, window, with_offset=True))
    lead = with_offset["offset_steps"]
    near = fit_parabola(count, int(math.floor(R)))
    near["stations_over_flat_count"] = area / near["cell_area"]
    near["round_sphere_stations_over_flat_count"] = area / fit_parabola(sphere, int(math.floor(R)))["cell_area"]
    k = int(np.argmax(count >= 0.5 * reached))
    step_half = k - (count[k] - 0.5 * reached) / (count[k] - count[k - 1]) if k > 0 else 0.0
    steps = np.array([s for s in (int(round(angle * R)) for angle in COUNT_ANGLES) if 1 <= s <= last], dtype=np.int64)
    x, reached_there = steps / R, count[steps].astype(np.float64)
    deficit = {"step": [int(s) for s in steps], "angle": [float(v) for v in x], "count": [int(v) for v in count[steps]],
               "measured_with_fitted_cell_area": [float(v) for v in 1.0 - reached_there * fit["cell_area"] / (math.pi * steps ** 2)],
               "measured_with_spectral_cell_area": [float(v) for v in 1.0 - reached_there * area / (math.pi * steps ** 2)],
               "measured_with_spectral_cell_area_and_fitted_offset": [float(v) for v in 1.0 - reached_there * area / (math.pi * (steps - lead) ** 2)],
               "sphere": [float(v) for v in 1.0 - curvature_factor(x * x)], "leading": [float(v) for v in x * x / 12.0]}
    return {
        "stations_reached": reached, "stations_never_reached": stations - reached,
        "count": [int(v) for v in count],
        "cell_area_per_station_reached": area,
        "curves_without_free_parameter": {
            "sphere_rms_over_window": rms(sphere, window), "flat_rms_over_window": rms(flat, window),
            "sphere_rms_to_the_antipode": rms(sphere, last), "flat_rms_to_the_antipode": rms(flat, last),
            "count_at_window_end": int(count[window]), "sphere_at_window_end": float(sphere[window]), "flat_at_window_end": float(flat[window]),
            "count_at_last_step": int(count[last]), "flat_at_last_step": float(flat[last])},
        "fit_sphere": fit,
        "fit_sphere_with_offset": with_offset,
        "fit_flat": fit_flat(count, window),
        "parabola_through_one_radian": near,
        "half_count": {"step": float(step_half), "radius_ticks": 2.0 * step_half / math.pi, "radius_over_spectral": 2.0 * step_half / math.pi / R},
        "deficit": deficit,
    }


def icosahedron_corner_count(R, window, stations):
    """Rays on a flat-faced icosahedron of area 4 pi R^2 that holds `stations` stations: the count round one of its
    corners. The corner is a cone of total angle 300 degrees. The five nearest corners stand one edge away, and each
    shortens the front behind it by 60 degrees. Through sqrt(3) edges
    N(t) = (stations / 4 R^2) (5/6) (t^2 - (t - edge)^2 beyond the edge).
    Returns the edge, the two-parameter fit of that curve on the window and the step of half the count."""
    edge = R * math.sqrt(4.0 * math.pi / (5.0 * math.sqrt(3.0)))
    t = np.arange(window + 1, dtype=np.float64)
    curve = stations / (4.0 * R * R) * (5.0 / 6.0) * (t * t - np.maximum(t - edge, 0.0) ** 2)
    fit = fit_count(curve, window)
    half = (2.4 * R * R + edge * edge) / (2.0 * edge)
    return {"edge_over_radius": edge / R,
            "curvature_times_spectral_radius_squared": fit["curvature"] * R * R,
            "cell_area_over_spectral": fit["cell_area"] * stations / (4.0 * math.pi * R * R),
            "stations_over_flat_count_through_one_radian": 5.0 / 6.0,
            "half_count_radius_over_spectral": 2.0 * half / math.pi / R}


def spread(values):
    values = np.asarray(values, dtype=np.float64)
    return {"values": [float(v) for v in values], "mean": float(values.mean()),
            "standard_deviation": float(values.std(ddof=1)) if values.size > 1 else None,
            "least": float(values.min()), "greatest": float(values.max())}


def counting_summary(origins, kick):
    """Spread over the origins of the fitted curvature (times the spectral radius squared), cell area and offset."""
    out = {}
    for rule in ("half_of_own_maximum", "fixed_threshold"):
        blocks = [origin["kicks"][kick][rule] for origin in origins if kick in origin["kicks"]]
        out[rule] = {
            "origins": len(blocks),
            "curvature_times_spectral_radius_squared": spread([b["fit_sphere"]["curvature_times_spectral_radius_squared"] for b in blocks]),
            "cell_area_over_spectral": spread([b["fit_sphere"]["cell_area_over_spectral"] for b in blocks]),
            "with_offset_curvature_times_spectral_radius_squared": spread([b["fit_sphere_with_offset"]["curvature_times_spectral_radius_squared"] for b in blocks]),
            "with_offset_cell_area_over_spectral": spread([b["fit_sphere_with_offset"]["cell_area_over_spectral"] for b in blocks]),
            "with_offset_offset_steps": spread([b["fit_sphere_with_offset"]["offset_steps"] for b in blocks]),
            "half_count_radius_over_spectral": spread([b["half_count"]["radius_over_spectral"] for b in blocks]),
            "stations_over_flat_count_through_one_radian": spread([b["parabola_through_one_radian"]["stations_over_flat_count"] for b in blocks]),
            "sphere_rms_over_last_count": spread([b["fit_sphere"]["rms_over_last_count"] for b in blocks]),
            "flat_rms_over_last_count": spread([b["fit_flat"]["rms_over_last_count"] for b in blocks]),
        }
    fits = [origin["kicks"][kick]["arrival_fit"] for origin in origins if kick in origin["kicks"]]
    out["arrival_fit"] = {"origins": len(fits), "slope_over_radius": spread([f["slope_over_radius"] for f in fits]),
                          "offset": spread([f["offset"] for f in fits]), "scatter_mad": spread([f["scatter_mad"] for f in fits])}
    return out


def counting_reading(wiring, full, h=H, taus=COUNT_TAUS):
    """Reading 10, Gauss's test by counting. A station kicks the face at its corner 0 with a shaped kick. Every station
    of the component notes the step of the arrival on its own seams, counted from the centre of the kick. N(t) is the
    number of stations whose arrival step is at most t. Two arrival rules:

      half_of_own_maximum  the first step at which the station's seam energy reaches half of its largest value through
                           step ceil(pi R / c) after the centre (the rule of reading 7; the station needs its later record)
      fixed_threshold      the first step at which the seam energy reaches one fixed number, FIXED_THRESHOLD times the
                           median peak energy of the stations with three live seams (a station applies it at the time)

    The fits run on steps 0 .. floor((pi / 2) R / c) with R / c from the spectrum. Origins: observer 0 and the first
    station with three live seams at or after the fractions COUNT_ORIGINS of the list of members.

    Per count curve: the sphere and the flat curve without free parameter, the fit by cell area and curvature, the same
    fit with the offset of the arrival rule as third parameter, the best flat curve, the parabola B (t - t0)^2 through
    one radian (a cone of total angle 300 degrees gives 5/6 of the flat count, and the same fit of the round-sphere
    curve is stored beside it), the step at which half of the stations
    are reached (a quarter turn on a round sphere), and the flat-world deficit at the angles COUNT_ANGLES.
    On the regular screen observer 0 stands at a corner of the screen. The ray count round a corner of a flat-faced
    icosahedron is stored beside its reading. Per origin and kick the robust fit of the arrival step (half of own
    maximum) against the light-sky angle from the kicked face is stored too: the signal speed read from that origin."""
    began = time.time()
    chart = chartlib.build(wiring, full=full)
    _, M, area = operators(chart)
    sky = light_sky(chart, M, area, h)
    R = sky.radius_ticks
    stepper = Stepper(chart, h)
    G, live = station_matrix(chart)
    members = np.flatnonzero(chart.member)
    G_members = G[members].tocsr()
    three = np.flatnonzero(live[members] == 3)
    origins = [0] + [int(members[three[min(int(np.searchsorted(three, round(members.size * part))), three.size - 1)]]) for part in COUNT_ORIGINS]
    window, last = int(math.floor(0.5 * math.pi * R)), int(math.ceil(math.pi * R))
    no_cap_seams, no_cap_faces = np.zeros(chart.S), np.zeros(chart.F)
    out = {"chart": {"owners": chart.owners, "component": chart.V}, "radius_ticks_from_spectrum": R,
           "stations": {"members": int(members.size), "with_a_live_seam": int((live[members] > 0).sum()), "with_three_live_seams": int(three.size)},
           "fit_window_last_step": window, "count_through_step": last, "fixed_threshold_fraction": FIXED_THRESHOLD, "origins": []}
    for number, origin in enumerate(origins):
        face = int(chart.face[3 * origin])
        entry = {"owner": origin, "gateways_from_observer_0": int(chart.hops[origin]), "kicked_face": face,
                 "kicked_face_area_sixths": int(chart.area6[face]),
                 "kicked_face_is_one_native_pentagon": bool(chart.natives[face] == 1 and chart.area6[face] == 5), "kicks": {}}
        theta, _ = polar(sky.owner[members], sky.face[face])
        fitted = (live[members] == 3) & (theta >= WINDOW[0]) & (theta <= WINDOW[1])
        for tau in (taus if number == 0 else taus[:1]):
            schedule, shift = gaussian_schedule(tau)
            energy, _ = watch_kick(stepper, face, schedule, last + shift, G_members, no_cap_seams, no_cap_faces)
            step, top = first_crossing(energy, 0.5, last + shift)
            threshold = FIXED_THRESHOLD * float(np.median(top[three]))
            fixed = np.where(top >= threshold, np.argmax(energy >= threshold, axis=0) - shift, -10 ** 6)
            fits = line_fits(theta[fitted], (step[fitted] - shift).astype(np.float64), R)[0]
            block = {"arrival_counted_from_step": shift, "fixed_threshold_energy": threshold,
                     "arrival_fit": {"stations": fits["stations"], "fit_window_radians": list(WINDOW),
                                     "slope_over_radius": fits["robust"]["slope_over_radius"], "offset": fits["robust"]["offset"],
                                     "scatter_mad": fits["robust"]["scatter_mad"], "late_fraction": fits["robust"]["late_fraction"],
                                     "through_origin_slope_over_radius": fits["through_origin"]["slope_over_radius"]}}
            for rule, arrival in (("half_of_own_maximum", np.where(step >= 0, step - shift, -10 ** 6)), ("fixed_threshold", fixed)):
                count, reached = count_curve(arrival, last)
                block[rule] = count_block(count, reached, int(members.size), R, window)
            entry["kicks"]["shaped_tau%g" % tau] = block
        out["origins"].append(entry)
    out["over_origins"] = counting_summary(out["origins"], "shaped_tau%g" % taus[0])
    if full:
        out["corner_origin_on_a_flat_faced_icosahedron"] = icosahedron_corner_count(R, window, int(members.size))
    out["seconds"] = round(time.time() - began, 2)
    return out


def pentagon_directions(chart, sky):
    """Direction on the light sky of each of the twelve corners of the screen (the native faces with five corners):
    the mean direction of the member owners round it."""
    out = []
    for face in np.flatnonzero(chart.native_size == 5):
        owners = np.flatnonzero(chart.native == face) // 3
        total = sky.owner[owners[chart.member[owners]]].sum(axis=0)
        out.append(total / np.linalg.norm(total))
    return np.array(out)


def triangle_corners(centre, toward, radius, turn, handed):
    """Three directions at the angle `radius` from `centre`. The first lies `turn` degrees from the side of `toward`,
    counterclockwise on the screen seen from outside. The others follow 120 degrees on."""
    e1 = toward - (toward @ centre) * centre
    e1 /= np.linalg.norm(e1)
    e2 = handed * np.cross(centre, e1)
    return [math.cos(radius) * centre + math.sin(radius) * (math.cos(a) * e1 + math.sin(a) * e2)
            for a in (math.radians(turn), math.radians(turn + 120.0), math.radians(turn + 240.0))]


def nearest_station(sky, candidates, direction):
    """The candidate station nearest to a direction on the light sky. Among stations at equal distance the lowest owner wins."""
    dots = sky.owner[candidates] @ direction
    return int(candidates[np.flatnonzero(dots >= dots.max() - 1e-9)[0]])


def receive_pairs(stepper, frames, kick_faces, kick_weights, column, schedule, steps):
    """Source j kicks its three corner faces (column j of the field). Pair p is one receiver (row p of `frames`) reading
    source column[p]. Per pair the same two series as in receive_all."""
    m, pairs = kick_faces.shape[0], column.size
    seams, live, corners = frames["seams"], frames["live"], frames["corners"]
    which = np.repeat(np.arange(m), 3)
    E = np.zeros((stepper.C.shape[0], m))
    b = np.zeros((stepper.C.shape[1], m))
    energy = np.zeros((steps + 1, pairs))
    product = np.zeros((steps, pairs, 3))
    before = np.zeros(seams.shape)
    for n in range(steps):
        if n < len(schedule):
            b[kick_faces.ravel(), which] += schedule[n] * kick_weights.ravel()
        stepper.step(E, b)
        after = E[seams, column[:, None]] * live
        energy[n + 1] = (after ** 2).sum(axis=1)
        product[n] = b[corners, column[:, None]].mean(axis=1)[:, None] * 0.5 * (before + after)
        before = after
    return energy, product


def bearing_floors(row):
    """Per kick and reader of reading 9 the bearing error of the stations with regular surroundings that read observer 0."""
    out = {}
    for kick, block in (row or {}).get("kicks", {}).items():
        out[kick] = {name: {"rms_degrees": entry["regular_surroundings"]["rms_degrees"],
                            "median_absolute_degrees": entry["regular_surroundings"]["median_absolute_degrees"]}
                     for name, entry in block["stations_reading_observer_0"].items()}
    return out


def kind_summary(values, expected, shape):
    """Excess of the triangles of one kind, ordered by centre and then by turn. The standard error comes from the means
    of the centres, or from the turns where the kind has one centre (the regular screen, whose centres are copies)."""
    grid = values.reshape(shape)
    centre_means = grid.mean(axis=1)
    if shape[0] > 1:
        error, source = float(centre_means.std(ddof=1) / math.sqrt(shape[0])), "centres"
    else:
        error, source = float(values.std(ddof=1) / math.sqrt(values.size)), "turns"
    return {"excess_degrees": [float(v) for v in values], "mean_excess_degrees": float(values.mean()),
            "standard_deviation_degrees": float(values.std(ddof=1)), "standard_error_degrees": error, "standard_error_from": source,
            "mean_excess_from_count_degrees": float(expected.mean()),
            "mean_excess_minus_count_degrees": float((values - expected).mean())}


def triangle_reading(wiring, full, floors, h=H, taus=BEARING_TAUS, mirror=False):
    """Reading 11, the angle sum of light triangles. Three stations stand pairwise about TRIANGLE_SIDE radians apart on
    the light sky. Each kicks its three corner faces (weights 1 / area, so the source sits at the station's own
    direction). Each of the other two reads the bearing of the source from its own seams with the readers of reading 9.
    The interior angle at a station is the difference of the two bearings it reads. The excess is the sum of the three
    angles minus 180 degrees. It is compared with area / R^2 = 4 pi * (stations inside) / (stations of the component):
    the stations inside are counted on the light sky, the sides are arcs of great circles there, a station on a side
    counts one half, and the three stations at the corners count their interior angle over 360 degrees.

    Kind pentagon_inside: the centre is one of the twelve corners of the screen (a native pentagon). Kind
    no_pentagon_inside: the centre lies between three neighbouring corners. Every centre carries the turns TURNS of
    the triangle about it (0 points the first station at the nearest other corner, or away from the first corner of the
    three). On the regular screen all centres of a kind are copies, and the first one serves. Each target direction
    is served by the nearest station with three live seams, three single native corner faces and a seam spread at
    SPREAD_FLOOR or above.
    `mirror` exchanges the readings of slots 0 and 1 at every receiver (a control)."""
    began = time.time()
    chart = chartlib.build(wiring, full=full)
    _, M, area = operators(chart)
    sky = light_sky(chart, M, area, h)
    R = sky.radius_ticks
    stepper = Stepper(chart, h)
    _, live = station_matrix(chart)
    corner_faces = chart.face.reshape(-1, 3)
    candidates = np.flatnonzero(chart.member & (live == 3) & (chart.natives[corner_faces] == 1).all(axis=1))
    candidates = candidates[station_frames(chart, sky, candidates)["spread"] >= SPREAD_FLOOR]
    pentagons = pentagon_directions(chart, sky)
    apart = np.arccos(np.clip(pentagons @ pentagons.T, -1.0, 1.0))
    radius = math.asin(math.sin(0.5 * TRIANGLE_SIDE) / math.sin(math.pi / 3.0))
    centres = {"pentagon_inside": [], "no_pentagon_inside": []}
    for k in range(12):
        others = [j for j in range(12) if j != k]
        nearest = min(apart[k, j] for j in others)
        centres["pentagon_inside"].append((pentagons[k], pentagons[min(j for j in others if apart[k, j] < nearest + 0.05)]))
    for i in range(12):
        for j in range(i + 1, 12):
            for k in range(j + 1, 12):
                if apart[i, j] < 1.357 and apart[j, k] < 1.357 and apart[i, k] < 1.357:
                    centre = pentagons[i] + pentagons[j] + pentagons[k]
                    centres["no_pentagon_inside"].append((centre / np.linalg.norm(centre), -pentagons[i]))
    if len(centres["no_pentagon_inside"]) != 20:
        raise Refusal("The light sky shows %d triples of neighbouring corners of the screen. The reading needs twenty." % len(centres["no_pentagon_inside"]))
    kinds, targets, shape = [], [], {}
    for kind in ("pentagon_inside", "no_pentagon_inside"):
        used = centres[kind][:1] if full else centres[kind]
        shape[kind] = (len(used), len(TURNS[kind]))
        for centre, toward in used:
            for turn in TURNS[kind]:
                kinds.append(kind)
                targets.append(triangle_corners(centre, toward, radius, turn, sky.handed))
    vertices = np.array([[nearest_station(sky, candidates, d) for d in corners] for corners in targets])
    flip = sky.handed * np.linalg.det(sky.owner[vertices]) < 0    # order every triangle counterclockwise on the screen
    vertices[flip] = vertices[flip][:, [0, 2, 1]]
    sources = np.unique(vertices)
    kick_faces = corner_faces[sources]
    kick_weights = 1.0 / area[kick_faces]
    kick_weights /= kick_weights.sum(axis=1)[:, None]
    receiver = np.repeat(vertices, 2, axis=1).ravel()             # pairs 2 i and 2 i + 1 belong to corner i
    source = np.stack([vertices[:, [1, 2]], vertices[:, [2, 0]], vertices[:, [0, 1]]], axis=1).reshape(-1)
    column = np.searchsorted(sources, source)
    frames = station_frames(chart, sky, receiver)
    _, sky_bearings = sky_bearing(frames, sky.owner[source])
    count = len(targets)

    def interior(bearings):
        """Degrees at the three corners of every triangle: the bearing of the corner after next minus the bearing of the next corner."""
        pair = bearings.reshape(count, 3, 2)
        return wrap_degrees(sky.handed * (pair[:, :, 1] - pair[:, :, 0]))

    sky_angles = interior(sky_bearings)
    members = np.flatnonzero(chart.member)
    directions = sky.owner[members]
    inside = np.zeros(count)
    for n in range(count):
        p = sky.owner[vertices[n]]
        d = sky.handed * np.stack([directions @ np.cross(p[0], p[1]), directions @ np.cross(p[1], p[2]), directions @ np.cross(p[2], p[0])], axis=1)
        corner = np.isin(members, vertices[n])
        strictly = (d > 1e-9).all(axis=1) & ~corner
        on_a_side = (d > -1e-9).all(axis=1) & ~strictly & ~corner
        inside[n] = strictly.sum() + 0.5 * on_a_side.sum() + sky_angles[n].sum() / 360.0
    from_count = 720.0 * inside / members.size                    # 4 pi * inside / stations, in degrees
    sides = np.degrees(np.arccos(np.clip(np.einsum("nik,nik->ni", sky.owner[vertices], sky.owner[vertices[:, [1, 2, 0]]]), -1.0, 1.0)))
    of_kind = {kind: np.array([k == kind for k in kinds]) for kind in shape}
    first = {kind: kinds.index(kind) + TURNS[kind].index(0.0) for kind in shape}
    out = {
        "chart": {"owners": chart.owners, "component": chart.V}, "radius_ticks_from_spectrum": R,
        "side_radians": TRIANGLE_SIDE, "circumradius_radians": radius, "mirror": bool(mirror),
        "stations": {"members": int(members.size), "with_three_live_seams_regular_surroundings_and_seam_spread": int(candidates.size),
                     "emitting": int(sources.size)},
        "geometry": {kind: {"centres": shape[kind][0], "turns_degrees": list(TURNS[kind]), "triangles": int(of_kind[kind].sum()),
                            "stations_inside": [float(v) for v in inside[of_kind[kind]]],
                            "excess_from_count_degrees": [float(v) for v in from_count[of_kind[kind]]],
                            "excess_on_the_light_sky_degrees": [float(v) for v in sky_angles[of_kind[kind]].sum(axis=1) - 180.0],
                            "mean_side_degrees": float(sides[of_kind[kind]].mean()),
                            "first": {"stations": [int(v) for v in vertices[first[kind]]],
                                      "sides_degrees": [float(v) for v in sides[first[kind]]],
                                      "angles_on_the_light_sky_degrees": [float(v) for v in sky_angles[first[kind]]]}}
                     for kind in shape},
        "kicks": {},
    }
    for tau in taus:
        schedule, centre = gaussian_schedule(tau)
        last = int(math.ceil(math.pi * R)) + centre
        energy, product = receive_pairs(stepper, frames, kick_faces, kick_weights, column, schedule, last + 1)
        if mirror:
            product = product[:, :, [1, 0, 2]]
        step, _ = first_crossing(energy, 0.5, last)
        block = {"tau_ticks": tau, "arrival_counted_from_step": centre, "maximum_taken_through_step": last, "readers": {}}
        for rule, upto in (("through_arrival", step), ("through_largest_energy", np.argmax(energy[:last + 1], axis=0))):
            for reader, toward in flow_bearings(frames, product, upto).items():
                name = reader + "_" + rule
                error = wrap_degrees(toward - sky_bearings)
                angles = interior(toward)
                excess = angles.sum(axis=1) - 180.0
                off_sky = excess - (sky_angles.sum(axis=1) - 180.0)
                entry = {"bearing_error_in_the_triangles": {
                             "readings": int(error.size), "rms_degrees": float(np.sqrt((error ** 2).mean())),
                             "median_absolute_degrees": float(np.median(np.abs(error)))},
                         "excess_minus_light_sky_excess": {"mean_degrees": float(off_sky.mean()), "standard_deviation_degrees": float(off_sky.std(ddof=1))}}
                floor = (floors or {}).get("shaped_tau%g" % tau, {}).get(name)
                if floor:
                    entry["propagated_from_reading_9"] = {
                        "bearing_rms_degrees": floor["rms_degrees"], "excess_error_degrees": math.sqrt(6.0) * floor["rms_degrees"],
                        "bearing_median_absolute_degrees": floor["median_absolute_degrees"],
                        "excess_error_from_median_absolute_degrees": math.sqrt(6.0) * 1.4826 * floor["median_absolute_degrees"]}
                for kind in shape:
                    entry[kind] = kind_summary(excess[of_kind[kind]], from_count[of_kind[kind]], shape[kind])
                    n = first[kind]
                    entry[kind]["first"] = {"angles_degrees": [float(v) for v in angles[n]], "sum_degrees": float(angles[n].sum()),
                                            "excess_degrees": float(excess[n]), "excess_from_count_degrees": float(from_count[n]),
                                            "excess_minus_count_degrees": float(excess[n] - from_count[n])}
                a, b = entry["pentagon_inside"], entry["no_pentagon_inside"]
                entry["pentagon_inside_minus_none"] = {
                    "mean_degrees": a["mean_excess_degrees"] - b["mean_excess_degrees"],
                    "standard_error_degrees": math.hypot(a["standard_error_degrees"], b["standard_error_degrees"])}
                entry["all_triangles"] = {"triangles": int(excess.size), "mean_excess_degrees": float(excess.mean()),
                                          "mean_excess_from_count_degrees": float(from_count.mean()),
                                          "mean_excess_minus_count_degrees": float((excess - from_count).mean()),
                                          "standard_deviation_of_excess_minus_count_degrees": float((excess - from_count).std(ddof=1))}
                block["readers"][name] = entry
        out["kicks"]["shaped_tau%g" % tau] = block
    out["seconds"] = round(time.time() - began, 2)
    return out


# ---------------------------------------------------------------------------------------------
# Lines of observer 0's own record
# ---------------------------------------------------------------------------------------------

def lines_reading(wiring, full=False, h=H, steps=2 ** 17):
    """Observer 0 kicks the face at its corner 0 once and records its own seams for `steps` steps.
    The lowest lines of that record are compared with the step angles of the l = 1 modes."""
    began = time.time()
    chart = chartlib.build(wiring, full=full)
    _, M, area = operators(chart)
    lam, _, _ = low_modes(M, 9, chart.owners, dense_limit=3000, regular=full)
    predicted = step_angle(lam[1:4], h)
    stepper = Stepper(chart, h)
    slots, seams, signs = chart.outward(0)
    E = np.zeros(chart.S)
    b = np.zeros(chart.F)
    b[int(chart.face[0])] = 1.0
    record = np.zeros((steps, seams.size))
    for n in range(steps):
        stepper.step(E, b)
        record[n] = E[seams]
    k = np.arange(steps)
    a0, a1, a2, a3 = 0.35875, 0.48829, 0.14128, 0.01168           # four-term Blackman-Harris window
    taper = a0 - a1 * np.cos(2 * np.pi * k / steps) + a2 * np.cos(4 * np.pi * k / steps) - a3 * np.cos(6 * np.pi * k / steps)
    pad = 8 * steps
    power = (np.abs(np.fft.rfft(record * taper[:, None], n=pad, axis=0)) ** 2).sum(axis=1)
    grid = 2.0 * math.pi / pad
    lo, hi = int(0.6 * predicted[0] / grid), int((predicted[2] + 0.4 * (step_angle(lam[4], h) - predicted[2])) / grid)
    band = power[lo:hi]
    peaks = [i for i in range(1, band.size - 1) if band[i] > band[i - 1] and band[i] >= band[i + 1] and band[i] > 1e-6 * band.max()]
    found = []
    for i in peaks:
        y0, y1, y2 = np.log(band[i - 1]), np.log(band[i]), np.log(band[i + 1])
        found.append((lo + i + 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2)) * grid)
    found = np.array(found)
    resolution = 2.0 * math.pi / steps
    nearest = predicted[np.abs(found[:, None] - predicted[None, :]).argmin(axis=1)]
    return {
        "chart": {"owners": chart.owners, "component": chart.V}, "steps": steps, "seams_read": int(seams.size),
        "resolution_radians_per_step": resolution,
        "step_angles_from_eigenvalues": [float(v) for v in predicted],
        "distinct_step_angles": len(clusters(predicted)),
        "lines_found_in_band": [float(v) for v in found],
        "band": [float(lo * grid), float(hi * grid)],
        "lines_minus_nearest_step_angle_in_resolutions": [float(v) for v in (found - nearest) / resolution],
        "radius_ticks_from_lines": float(math.sqrt(2.0) / found.mean()) if found.size in (1, 3) else None,
        "radius_ticks_from_eigenvalues": float(math.sqrt(2.0) / predicted.mean()),
        "seconds": round(time.time() - began, 2),
    }


# ---------------------------------------------------------------------------------------------
# Derived tables (readings 2 and 4)
# ---------------------------------------------------------------------------------------------

def medium_table(spectrum):
    """Medium factor s = eigenvalue(registered) / eigenvalue(fully enrolled) per multiplet, level and seed."""
    table = {}
    for key, row in spectrum.items():
        if "_registered_" not in key:
            continue
        level = key.split("_")[0]
        base = spectrum.get(level + "_full")
        if base is None:
            continue
        entry = {}
        for ell in ("1", "2", "3"):
            if ell in row["multiplets"] and ell in base["multiplets"]:
                entry[ell] = row["multiplets"][ell]["eigenvalue_mean"] / base["multiplets"][ell]["eigenvalue_mean"]
        entry["cut_fraction"] = row["chart"]["abstained_gateways"] / (1.5 * row["chart"]["owners"])
        table.setdefault(level, {})[key.split("_s")[1]] = entry
    summary = {}
    for level, seeds in table.items():
        summary[level] = {}
        for ell in ("1", "2", "3"):
            values = np.array([seeds[s][ell] for s in sorted(seeds) if ell in seeds[s]])
            if values.size == 0:
                continue
            summary[level][ell] = {"seeds": int(values.size), "mean": float(values.mean()),
                                   "standard_deviation": float(values.std(ddof=1)) if values.size > 1 else None,
                                   "standard_error": float(values.std(ddof=1) / math.sqrt(values.size)) if values.size > 1 else None,
                                   "registered_seed": seeds.get(REGISTERED, {}).get(ell)}
    return {"per_seed": table, "per_level": summary}


def radius_row(row, h=H):
    """Light radius, cell area and the derived horizon numbers from the l = 1 triplet of one chart."""
    owners = row["chart"]["owners"]
    phi = np.array(row["multiplets"]["1"]["step_angle_values"])
    R = math.sqrt(2.0) / float(phi.mean())
    each = math.sqrt(2.0) / phi
    cell = 4.0 * math.pi * R * R / owners
    return {
        "owners": owners, "component": row["chart"]["component"],
        "step_angle_mean": float(phi.mean()), "radius_ticks": R,
        "radius_ticks_per_mode": [float(v) for v in each],
        "radius_relative_spread": float((each.max() - each.min()) / R),
        "cell_area": cell, "cell_area_per_member": 4.0 * math.pi * R * R / row["chart"]["component"],
        "area": owners * cell, "hubble_per_tick": 1.0 / R, "lambda_per_light_tick_squared": 3.0 / (R * R),
        "twelve_pi_over_area": 12.0 * math.pi / (owners * cell),
    }


def radius_table(spectrum, torus):
    table = {"registered": {}, "full": {}, "seeds": {}}
    for key, row in sorted(spectrum.items()):
        level = key.split("_")[0][1:]
        if key.endswith("_full"):
            table["full"][level] = radius_row(row)
        elif key.endswith("_s" + REGISTERED):
            table["registered"][level] = radius_row(row)
        table["seeds"].setdefault(level, {})
        if "_registered_" in key:
            table["seeds"][level][key.split("_s")[1]] = radius_row(row)["cell_area"]
    scatter = {}
    for level, seeds in table["seeds"].items():
        values = np.array(list(seeds.values()))
        if values.size > 1:
            scatter[level] = {"seeds": int(values.size), "mean": float(values.mean()), "standard_deviation": float(values.std(ddof=1)),
                              "standard_error": float(values.std(ddof=1) / math.sqrt(values.size))}
    table["cell_area_seed_scatter"] = scatter
    del table["seeds"]
    # Regular screen: the l = 1 value converges like 1/owners. Richardson step on the two highest levels.
    levels = sorted(int(k) for k in table["full"])
    regular = {str(k): spectrum["L%d_full" % k]["multiplets"]["1"]["round_unit_mean"] for k in levels}
    limit = None
    if len(levels) >= 3:
        a, b, c = (regular[str(k)] for k in levels[-3:])
        limit = {"value": c + (c - b) / 3.0, "last_step": c - b, "ratio_of_last_two_steps": (b - a) / (c - b),
                 "note": "round-unit l = 1 value of the regular screen, extrapolated with steps falling by 4 per level"}
    table["regular_screen_l1_round_unit"] = regular
    table["regular_screen_l1_limit"] = limit
    if torus:
        sigma, error = torus["combined"]["isotropic"]["mean"], torus["combined"]["isotropic"]["standard_error"]
        flat = 1.5 * math.sqrt(3.0) * sigma
        table["asymptote"] = {
            "sigma": sigma, "sigma_standard_error": error,
            "flat_cell_area": flat, "flat_cell_area_standard_error": 1.5 * math.sqrt(3.0) * error,
            "cell_area_seen_by_the_l1_triplet": flat / limit["value"] if limit else None,
            "note": "flat value (3 sqrt 3 / 2) sigma at h = 1/3; the l = 1 triplet of the icosahedral screen reads it divided by the regular-screen limit",
        }
        control = torus.get("control")
        if control:
            nominal, nominal_error = control["sigma_at_nominal"]["mean"], control["sigma_at_nominal"]["standard_error"]
            table["asymptote"].update({
                "sigma_at_nominal_cut_probability": nominal, "sigma_at_nominal_cut_probability_standard_error": nominal_error,
                "flat_cell_area_at_nominal_cut_probability": 1.5 * math.sqrt(3.0) * nominal,
                "flat_cell_area_at_nominal_cut_probability_standard_error": 1.5 * math.sqrt(3.0) * nominal_error,
                "cell_area_seen_by_the_l1_triplet_at_nominal_cut_probability": 1.5 * math.sqrt(3.0) * nominal / limit["value"] if limit else None})
    return table


def medium_against_torus(medium, torus):
    """The medium factor per level against 1 / sigma of the cut honeycomb on the flat torus.

    plain     Mean over seeds against 1 / sigma. The seed scatter falls like 1 / sqrt(owners), so the scatter times
              2^level is one number from Level POOL_FROM upward. Its pooled value gives a second standard error.
    adjusted  A sphere with more abstained gateways than the nominal 31/256 reads a larger factor. The torus samples
              give d sigma / d p. Each sphere's factor is moved to the nominal cut probability with that slope and
              compared with 1 / sigma at the nominal cut probability.
    """
    sigma, error = torus["combined"]["isotropic"]["mean"], torus["combined"]["isotropic"]["standard_error"]
    inverse, inverse_error = 1.0 / sigma, error / sigma ** 2
    out = {"one_over_sigma": inverse, "one_over_sigma_standard_error": inverse_error, "multiplets": {}}
    control = torus.get("control")
    if control:
        nominal, at_nominal, slope = control["nominal_cut_probability"], control["sigma_at_nominal"]["mean"], control["slope"]["mean"]
        inverse_nominal, inverse_nominal_error = 1.0 / at_nominal, control["sigma_at_nominal"]["standard_error"] / at_nominal ** 2
        gain = -slope / at_nominal ** 2                       # d s / d p
        out.update({"one_over_sigma_at_nominal": inverse_nominal, "one_over_sigma_at_nominal_standard_error": inverse_nominal_error,
                    "medium_factor_per_cut_fraction": gain})

    def pooled_scatter(rows):
        scaled = {level: row["standard_deviation"] * 2.0 ** int(level[1:]) for level, row in rows.items()
                  if row["standard_deviation"] and int(level[1:]) >= POOL_FROM}
        freedom = sum(rows[level]["seeds"] - 1 for level in scaled)
        return scaled, (math.sqrt(sum((rows[k]["seeds"] - 1) * scaled[k] ** 2 for k in scaled) / freedom) if scaled else None)

    def against(rows, target, target_error):
        scaled, pooled = pooled_scatter(rows)
        levels = {}
        for level, row in sorted(rows.items()):
            entry = {"medium_factor": row["mean"], "seeds": row["seeds"], "minus_target": row["mean"] - target}
            if row["standard_deviation"]:
                entry["standard_error"] = row["standard_deviation"] / math.sqrt(row["seeds"])
                entry["difference_in_standard_errors"] = (row["mean"] - target) / math.hypot(entry["standard_error"], target_error)
            if pooled and level in scaled:
                entry["pooled_standard_error"] = pooled / 2.0 ** int(level[1:]) / math.sqrt(row["seeds"])
                entry["difference_in_pooled_standard_errors"] = (row["mean"] - target) / math.hypot(entry["pooled_standard_error"], target_error)
            levels[level] = entry
        return {"levels": levels, "scatter_times_2_to_level": scaled, "pooled_scatter_times_2_to_level": pooled}

    for ell in ("1", "2", "3"):
        rows = {level: row[ell] for level, row in medium["per_level"].items() if ell in row}
        block = {"plain": against(rows, inverse, inverse_error)}
        if control:
            moved = {}
            for level, seeds in medium["per_seed"].items():
                values = np.array([seeds[s][ell] - gain * (seeds[s]["cut_fraction"] - nominal) for s in sorted(seeds) if ell in seeds[s]])
                if values.size:
                    moved[level] = {"mean": float(values.mean()), "seeds": int(values.size),
                                    "standard_deviation": float(values.std(ddof=1)) if values.size > 1 else None}
            block["adjusted"] = against(moved, inverse_nominal, inverse_nominal_error)
        out["multiplets"][ell] = block
    return out


def pulse_picks(row):
    """The main numbers of one pulse reading (shaped kicks, half maximum)."""
    out = {}
    for kick in ("shaped_tau3", "shaped_tau6"):
        block = row["kicks"].get(kick)
        if block:
            fit = block["fractions"]["0.5"]
            out[kick + "_slope_over_radius"] = fit["robust"]["slope_over_radius"]
            out[kick + "_scatter_mad_steps"] = fit["robust"]["scatter_mad"]
            out[kick + "_late_fraction"] = fit["robust"]["late_fraction"]
            out[kick + "_relative_spread_over_bearings"] = fit["isotropy"]["relative_spread_median_over_bins"]
            out[kick + "_focus_mean_over_half_way_round"] = block["antipodal_focus"]["mean_over_half_way_round"]
    return out


def records_picks(row):
    """The main numbers of one comparison of light with the journal."""
    out = {"journal_front_over_light": row["journal_front_over_light"]["from_fits"],
           "gateways_per_radian": row["gateways_per_radian"]["through_origin"], "sector_spread": row["sector_spread"]}
    for name in ("single_0.01", "shaped_tau3_0.5"):
        entry = row["light_against_journal"].get(name)
        if entry:
            out["light_first_fraction_" + name] = entry["light_first_fraction"]
            out["light_first_fraction_offset_removed_" + name] = entry["light_first_fraction_offset_removed"]
    return out


def bearing_picks(row):
    """The main numbers of one range and bearing reading."""
    out = {}
    for kick, block in row["kicks"].items():
        if "range" in block:
            out[kick + "_range_step_times_c_median"] = block["range"]["relative_error_of_arrival_step_times_c"]["median"]
            out[kick + "_range_held_out_median_absolute"] = block["range"]["relative_error_with_receiver_calibration_held_out"]["median_absolute"]
        for name in ("sky_sides_through_arrival", "sky_sides_through_largest_energy", "tripod_120_through_arrival", "tripod_120_through_largest_energy"):
            if "bearing" in block:
                out[kick + "_bearing_" + name] = block["bearing"][name]["median_absolute_degrees"]
            stations = block["stations_reading_observer_0"][name]
            out[kick + "_stations_regular_" + name] = stations["regular_surroundings"]["median_absolute_degrees"]
            out[kick + "_stations_regular_rms_" + name] = stations["regular_surroundings"]["rms_degrees"]
            if stations["beside_a_joined_face"]:
                out[kick + "_stations_beside_a_joined_face_" + name] = stations["beside_a_joined_face"]["median_absolute_degrees"]
    return out


def seed_statistics(per_seed):
    values = np.array([per_seed[s] for s in sorted(per_seed)])
    return {"per_seed": dict(per_seed), "seeds": int(values.size), "mean": float(values.mean()),
            "standard_deviation": float(values.std(ddof=1)) if values.size > 1 else None,
            "least": float(values.min()), "greatest": float(values.max())}


def seed_scatter(part, picks):
    """Per level the picked numbers of every registered-enrollment sphere of one part, with mean and scatter over the seeds.
    A sphere whose reading is refused, in whole or for observer 0 as receiver, is listed under `refused`."""
    out = {}
    for key, row in sorted((part or {}).items()):
        if "_registered_" not in key:
            continue
        level, seed = key.split("_")[0], key.split("_s")[1]
        block = out.setdefault(level, {"readings": {}, "refused": {}})
        refusal = row.get("refused") or row.get("receiver", {}).get("refused")
        if refusal:
            block["refused"][seed] = refusal
        if "refused" in row:
            continue
        for name, value in picks(row).items():
            block["readings"].setdefault(name, {})[seed] = value
    for block in out.values():
        block["readings"] = {name: seed_statistics(per_seed) for name, per_seed in block["readings"].items()}
    return out


def hole_summary(row):
    """Short form of a spectrum reading under island rule 'hole': counts and the multiplet means in round units."""
    return {"faces": row["chart"]["faces"], "area_sixths_total": row["chart"]["area_sixths_total"],
            "faces_joined_only_across_outside_gateways": row["chart"]["faces_joined_only_across_outside_gateways"],
            "round_unit_mean": {ell: m["round_unit_mean"] for ell, m in row["multiplets"].items()}}


# ---------------------------------------------------------------------------------------------
# Parts and command line
# ---------------------------------------------------------------------------------------------

def write_part(work, name, part):
    folder = os.path.join(work, "parts")
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, name + ".json"), "w") as handle:
        json.dump(part, handle, sort_keys=True, indent=1)
        handle.write("\n")


def read_part(work, name):
    path = os.path.join(work, "parts", name + ".json")
    if not os.path.exists(path):
        return None
    with open(path) as handle:
        return json.load(handle)


def parse_specs(text):
    """'4,5:11,6:full' -> [(4, False, registered), (5, False, '11'), (6, True, registered)]."""
    specs = []
    for item in text.split(","):
        level, _, tail = item.partition(":")
        if tail == "full":
            specs.append((int(level), True, REGISTERED))
        else:
            specs.append((int(level), False, tail or REGISTERED))
    return specs


def load(args, level, full, seed):
    return chartlib.load_wiring(wiring_path(args.work, level, REGISTERED if full else seed))


def cmd_spectrum(args):
    name = "spectrum" if args.islands == "absorb" else "spectrum_" + args.islands
    part = read_part(args.work, name) or {}
    for level, full, seed in parse_specs(args.spheres):
        key = key_of(level, full, seed)
        part[key] = spectrum_reading(load(args, level, full, seed), full, islands=args.islands, largest=not args.skip_largest)
        row = part[key]
        print(key, row["method"], "%.1fs" % row["seconds"], "l1 %.6f" % row["multiplets"]["1"]["round_unit_mean"], flush=True)
        write_part(args.work, name, part)


def cmd_torus(args):
    if args.control_only:
        part = read_part(args.work, "torus")
    else:
        sizes = [(int(a), int(b)) for a, b in (item.split(":") for item in args.sizes.split(","))]
        part = torus_reading(sizes, log=lambda text: print(text, flush=True))
    part["control"] = torus_control(part)
    write_part(args.work, "torus", part)
    print("control", json.dumps(part["control"]["slope"]), json.dumps(part["control"]["sigma_at_nominal"]))
    for L, row in part["sizes"].items():
        print("L=%s n=%d sigma_x %.6f +- %.6f  3 sigma_y %.6f +- %.6f  isotropic %.6f +- %.6f" % (
            L, row["samples"], row["x"]["mean"], row["x"]["standard_error"], row["y"]["mean"], row["y"]["standard_error"],
            row["isotropic"]["mean"], row["isotropic"]["standard_error"]))
    print("combined", json.dumps(part["combined"]))


def cmd_sky(args):
    part = read_part(args.work, "sky") or {}
    for level, full, seed in parse_specs(args.spheres):
        key = key_of(level, full, seed)
        part[key] = sky_reading(load(args, level, full, seed), full)
        print(key, "median face error %.3f deg (%.3f cell widths), owners %.3f deg" % (
            part[key]["faces"]["median_degrees"], part[key]["faces"]["median_in_cell_widths"], part[key]["owners"]["median_degrees"]), flush=True)
        write_part(args.work, "sky", part)


def cmd_pulse(args):
    pulses, records = read_part(args.work, "pulse") or {}, read_part(args.work, "records") or {}
    for level, full, seed in parse_specs(args.spheres):
        key = key_of(level, full, seed)
        key = key if args.corner == 0 else key + "_corner%d" % args.corner
        pulses[key], records[key] = pulse_reading(load(args, level, full, seed), full, corner=args.corner)
        for name, block in pulses[key]["kicks"].items():
            row = block["fractions"]["0.5"]["robust"]
            print(key, name, "R/c %.3f" % pulses[key]["radius_ticks_from_spectrum"], "fraction 0.5: offset %.2f slope/R %.4f scatter %.2f late %.3f" % (
                row["offset"], row["slope_over_radius"], row["scatter_mad"], row["late_fraction"]),
                "| focus/half-way %.3f" % block["antipodal_focus"]["mean_over_half_way_round"], flush=True)
        print(key, "journal/light %.3f" % records[key]["journal_front_over_light"]["from_fits"], "%.1fs" % pulses[key]["seconds"], flush=True)
        write_part(args.work, "pulse", pulses)
        write_part(args.work, "records", records)


def cmd_bearing(args):
    part, pulses = read_part(args.work, "bearing") or {}, read_part(args.work, "pulse") or {}
    for level, full, seed in parse_specs(args.spheres):
        key = key_of(level, full, seed)
        part[key] = bearing_reading(load(args, level, full, seed), full, pulse_fits(pulses.get(key)), sources=args.sources)
        if "refused" in part[key]["receiver"]:
            print(key, "observer 0 as receiver refused:", part[key]["receiver"]["refused"], flush=True)
        for name, block in part[key]["kicks"].items():
            if "range" in block:
                print(key, name, "sources %d" % part[key]["sources"],
                      "range median abs %.4f (held out %.4f)" % (block["range"]["relative_error_of_arrival_step_times_c"]["median_absolute"],
                                                                 block["range"]["relative_error_with_receiver_calibration_held_out"]["median_absolute"]),
                      "| bearing median abs: sides %.2f tripod %.2f deg" % (block["bearing"]["sky_sides_through_arrival"]["median_absolute_degrees"],
                                                                            block["bearing"]["tripod_120_through_arrival"]["median_absolute_degrees"]), flush=True)
            print(key, name, "stations reading observer 0, regular surroundings: sides %.2f tripod %.2f" % (
                      block["stations_reading_observer_0"]["sky_sides_through_arrival"]["regular_surroundings"]["median_absolute_degrees"],
                      block["stations_reading_observer_0"]["tripod_120_through_arrival"]["regular_surroundings"]["median_absolute_degrees"]), flush=True)
        write_part(args.work, "bearing", part)


def cmd_floor(args):
    part = read_part(args.work, "floor") or {}
    for level, full, seed in parse_specs(args.spheres):
        key = key_of(level, full, seed)
        part[key] = floor_reading(load(args, level, full, seed), full)
        for kick, block in part[key]["kicks"].items():
            row = block["sky_sides"]
            print(key, kick, "width over R/c %.3f" % block["pulse_width_over_radius"], "median %.2f deg, three-fold term %.2f, without it %.2f | by angle" % (
                row["median_absolute_degrees"], row["three_fold_amplitude_degrees"], row["median_absolute_without_three_fold_degrees"]),
                ["%.2f" % v for v in row["median_absolute_by_angle_degrees"]], flush=True)
        write_part(args.work, "floor", part)


def cmd_count(args):
    part = read_part(args.work, "count") or {}
    for level, full, seed in parse_specs(args.spheres):
        key = key_of(level, full, seed)
        part[key] = counting_reading(load(args, level, full, seed), full)
        print(key, "arrival slope over R/c per origin:", ["%.4f" % v for v in part[key]["over_origins"]["arrival_fit"]["slope_over_radius"]["values"]], flush=True)
        for rule in ("half_of_own_maximum", "fixed_threshold"):
            row = part[key]["over_origins"][rule]
            print(key, rule, "curvature * R^2 over origins:", ["%.3f" % v for v in row["curvature_times_spectral_radius_squared"]["values"]],
                  "| with offset:", ["%.3f" % v for v in row["with_offset_curvature_times_spectral_radius_squared"]["values"]],
                  "offsets", ["%.2f" % v for v in row["with_offset_offset_steps"]["values"]], flush=True)
        write_part(args.work, "count", part)


def cmd_triangle(args):
    part, bearings = read_part(args.work, "triangle") or {}, read_part(args.work, "bearing") or {}
    for level, full, seed in parse_specs(args.spheres):
        key = key_of(level, full, seed)
        part[key] = triangle_reading(load(args, level, full, seed), full, bearing_floors(bearings.get(key)))
        for kick, block in part[key]["kicks"].items():
            for name, row in block["readers"].items():
                print(key, kick, name, "excess: pentagon inside %.1f +- %.1f, none %.1f +- %.1f, from count %.1f | bearing rms in the triangles %.1f deg" % (
                    row["pentagon_inside"]["mean_excess_degrees"], row["pentagon_inside"]["standard_error_degrees"],
                    row["no_pentagon_inside"]["mean_excess_degrees"], row["no_pentagon_inside"]["standard_error_degrees"],
                    row["all_triangles"]["mean_excess_from_count_degrees"], row["bearing_error_in_the_triangles"]["rms_degrees"]), flush=True)
        write_part(args.work, "triangle", part)


def cmd_lines(args):
    part = read_part(args.work, "lines") or {}
    for level, full, seed in parse_specs(args.spheres):
        key = key_of(level, full, seed)
        part[key] = lines_reading(load(args, level, full, seed), full, steps=args.steps)
        print(key, "lines %d" % len(part[key]["lines_found_in_band"]), "minus step angles, in resolutions:",
              ["%.5f" % v for v in part[key]["lines_minus_nearest_step_angle_in_resolutions"]], flush=True)
        write_part(args.work, "lines", part)


def dumps(value, depth=0):
    """JSON text with sorted keys: one line per key. A subtree of at most LINE characters takes one line."""
    pad = " " * depth
    flat = json.dumps(value, sort_keys=True, separators=(",", ":"))
    if len(flat) <= LINE:
        return flat
    if isinstance(value, dict) and value:
        rows = ["%s %s:%s" % (pad, json.dumps(key), dumps(value[key], depth + 1)) for key in sorted(value)]
        return "{\n" + ",\n".join(rows) + "\n" + pad + "}"
    if isinstance(value, list) and any(isinstance(v, (dict, list)) for v in value):
        rows = ["%s %s" % (pad, dumps(v, depth + 1)) for v in value]
        return "[\n" + ",\n".join(rows) + "\n" + pad + "]"
    return flat


def rounded(value, digits=DIGITS):
    """Floats to a fixed number of significant digits, so that the document is stable to print."""
    if isinstance(value, float):
        return float("%.*g" % (digits, value)) if math.isfinite(value) else None
    if isinstance(value, dict):
        return {k: rounded(v, digits) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [rounded(v, digits) for v in value]
    return value


# ---------------------------------------------------------------------------------------------
# The document keeps one copy of each number
# ---------------------------------------------------------------------------------------------
# A part in WORK/parts holds the complete reading. The document drops what another stored number gives
# (a slope beside slope / radius, a radius beside curvature * R^2), what is the same in every block of a
# sphere, and the secondary variants named below. verify.py computes complete readings and compares
# every number the document holds.

def lean_spectrum(key, row):
    """Step angles per mode stay for l = 1 (the radius reads them). A sphere of another seed keeps its first 16
    eigenvalues (l <= 3) and the multiplet means, without the dispersion rows and the per-mode round units."""
    principal = key.endswith("_full") or key.endswith("_s" + REGISTERED)
    out = dict(row)
    out["multiplets"] = {}
    for ell, entry in row["multiplets"].items():
        entry = dict(entry)
        if ell != "1":
            entry.pop("step_angle_values", None)
        if not principal:
            entry.pop("round_unit_values", None)
        out["multiplets"][ell] = entry
    if not principal:
        out.pop("dispersion", None)
        out["eigenvalues_low"] = list(row["eigenvalues_low"][:16])
    return out


def lean_torus(torus):
    """Samples as whole multiples of TORUS_UNIT, the first three of each size at full length beside them,
    and every statistic computed from the stored samples."""
    out = {key: torus[key] for key in ("cut_probability", "rule", "seed")}
    out["sample_unit"] = TORUS_UNIT
    out["sizes"] = {}
    for size, row in torus["sizes"].items():
        sx, sy = torus_samples(row)
        stored = {"sigma_x_millionths": [int(v) for v in np.rint(sx / TORUS_UNIT)],
                  "sigma_y_millionths": [int(v) for v in np.rint(sy / TORUS_UNIT)],
                  "first_samples": {"sigma_x": [float(v) for v in sx[:3]], "sigma_y": [float(v) for v in sy[:3]]}}
        out["sizes"][size] = dict(rounded(torus_statistics(*torus_samples(stored))), **stored)
    out["combined"] = rounded(torus_combine(out["sizes"]))
    out["control"] = rounded(torus_control(out))
    return out


def lean_pulse(row):
    """Fits keep slope / radius. The thresholds 0.01 and 0.1 keep the robust fit. The fit of the stations with two
    live seams stays in the part."""
    out = copy.deepcopy(row)
    for block in out.get("kicks", {}).values():
        for fraction, fits in block.get("fractions", {}).items():
            fits.pop("two_live_seam_stations", None)
            if fraction != "0.5":
                for name in ("least_squares", "through_origin", "isotropy"):
                    fits.pop(name, None)
            for name in ("least_squares", "robust", "through_origin"):
                if name in fits:
                    fits[name].pop("slope", None)
    return out


def lean_records(row):
    """The thresholds 0.01 and 0.1 keep the fractions of stations that light reaches first and the median ratio."""
    out = dict(row)
    kept = ("light_first_fraction", "light_first_fraction_offset_removed", "arrival_step_over_version_median")
    out["light_against_journal"] = {name: (entry if name.endswith("_0.5") else {k: entry[k] for k in kept})
                                    for name, entry in row.get("light_against_journal", {}).items()}
    return out


def lean_bearing(row):
    """The table of the bearing error by range stays for the primary reader."""
    out = copy.deepcopy(row)
    for block in out.get("kicks", {}).values():
        for name, entry in block.get("bearing", {}).items():
            if name != PRIMARY_READER:
                entry.pop("by_range", None)
    return out


def lean_floor(row):
    """The document keeps every number of the reader sky_sides and three numbers of the reader tripod_120."""
    out = copy.deepcopy(row)
    for block in out.get("kicks", {}).values():
        block["tripod_120"] = {name: block["tripod_120"][name] for name in ("median_absolute_degrees", "rms_degrees", "three_fold_amplitude_degrees")}
    return out


def lean_counting(row):
    """Fits keep curvature * R^2, radius / R, cell area and rms / last count. The deficit table and the curves
    without free parameter stay for the rule half_of_own_maximum. The step, angle, sphere and leading lists of the
    deficit table are the same in every block of a sphere and stay in the first one."""
    out = copy.deepcopy(row)
    first = True
    for origin in out["origins"]:
        for block in origin["kicks"].values():
            for rule in ("half_of_own_maximum", "fixed_threshold"):
                entry = block[rule]
                for fit in ("fit_sphere", "fit_sphere_with_offset"):
                    for name in ("curvature", "radius_ticks", "stations_in_the_world", "rms"):
                        entry[fit].pop(name, None)
                entry["fit_flat"].pop("rms", None)
                entry["parabola_through_one_radian"].pop("rms", None)
                if rule == "fixed_threshold":
                    entry.pop("deficit", None)
                    entry.pop("curves_without_free_parameter", None)
                else:
                    entry["deficit"].pop("count", None)
                    if not first:
                        for name in ("step", "angle", "sphere", "leading"):
                            entry["deficit"].pop(name, None)
                    first = False
    for block in out["over_origins"].values():
        for entry in block.values():
            if isinstance(entry, dict):
                entry.pop("least", None)
                entry.pop("greatest", None)
    return out


def lean_triangles(row):
    """The excess from the count is 720 degrees * stations inside / members and is not stored per triangle. The first
    triangle of each kind stays for the kick PRIMARY_KICK. On a sphere of the registered enrollment the excess of every
    triangle stays for that kick. The regular screen keeps every list."""
    out = copy.deepcopy(row)
    regular = out["geometry"]["pentagon_inside"]["centres"] == 1
    for entry in out["geometry"].values():
        entry.pop("excess_from_count_degrees", None)
    for kick, block in out["kicks"].items():
        for entry in block["readers"].values():
            for kind in ("pentagon_inside", "no_pentagon_inside"):
                if kick != PRIMARY_KICK:
                    entry[kind].pop("first", None)
                    if not regular:
                        entry[kind].pop("excess_degrees", None)
    return out


def lean_scatter(block):
    out = copy.deepcopy(block)
    for entry in out["readings"].values():
        entry.pop("least", None)
        entry.pop("greatest", None)
    return out


LEAN = {"pulse": lean_pulse, "records": lean_records, "bearing": lean_bearing, "bearing_floor": lean_floor, "counting": lean_counting,
        "triangles": lean_triangles}


def triangle_means(triangles):
    """Reading 11 against area / R^2. A triangle of side TRIANGLE_SIDE holds at most one corner of the screen. Placed
    uniformly on the light sky it holds one with the chance 12 * area / (4 pi R^2). The table weighs the mean excess of
    the triangles with a corner inside and of those without by that chance."""
    angle = math.acos(math.cos(TRIANGLE_SIDE) / (1.0 + math.cos(TRIANGLE_SIDE)))
    area = 3.0 * angle - math.pi
    chance = 3.0 * area / math.pi
    out = {"area_over_radius_squared_degrees": math.degrees(area), "chance_of_a_corner_inside": chance, "spheres": {}}
    for key, row in sorted((triangles or {}).items()):
        table = {}
        for kick, block in sorted(row["kicks"].items()):
            for name, entry in sorted(block["readers"].items()):
                a, b = entry["pentagon_inside"], entry["no_pentagon_inside"]
                mean = chance * a["mean_excess_degrees"] + (1.0 - chance) * b["mean_excess_degrees"]
                table.setdefault(kick, {})[name] = {
                    "weighted_mean_excess_degrees": mean,
                    "standard_error_degrees": math.hypot(chance * a["standard_error_degrees"], (1.0 - chance) * b["standard_error_degrees"]),
                    "minus_area_over_radius_squared_degrees": mean - math.degrees(area),
                    "weighted_mean_excess_from_count_degrees": chance * a["mean_excess_from_count_degrees"]
                    + (1.0 - chance) * b["mean_excess_from_count_degrees"]}
        out["spheres"][key] = table
    return out


def assemble(work):
    spectrum = read_part(work, "spectrum") or {}
    torus = read_part(work, "torus")
    for row in spectrum.values():
        row.pop("seconds", None)
    # The tables derived from the spectrum and the torus are computed from the rounded numbers the document stores.
    spectrum = rounded({key: lean_spectrum(key, row) for key, row in spectrum.items()})
    hole = rounded({key: hole_summary(row) for key, row in (read_part(work, "spectrum_hole") or {}).items()})
    medium = rounded(medium_table(spectrum))
    if torus:
        torus = lean_torus(torus)
    doc = {
        "schema": "ldc.sphere-light.v1",
        "source": {"release": "20261203-electric-seams-v1", "registered_seed": REGISTERED,
                   "preparation": "native replay of the seeded settlement on complete spheres; the field is a commissioned apparatus",
                   "wiring": "science/sphere_light/export_wiring.mjs"},
        "schedule": {"h": "1/3", "steps_per_tick": 1,
                     "note": "declared premise: one step of the field per tick; no clock comparison in this analysis measures it"},
        "reading": "Arrival steps, line frequencies, ranges and bearings are readings of named stations on their own seams. "
                   "Eigenvalues, the torus conductivity and layout comparisons are diagnostics of the computation. "
                   "A step count is a number of steps of the field and a journal version counts one observer's own records.",
        "spectrum": spectrum,
        "spectrum_island_rule_hole": hole,
        "medium": medium,
        "torus": torus,
        "radius": radius_table(spectrum, torus),
        "sky": read_part(work, "sky"),
        "bearing_floor": read_part(work, "floor"),
        "lines": read_part(work, "lines"),
        "counting": read_part(work, "count"),
        "triangles": read_part(work, "triangle"),
    }
    # Pulse, journal and bearing readings: the registered sphere and the regular screen in full,
    # every seed of the registered enrollment as picked numbers with their scatter.
    doc["seed_scatter"] = {}
    for name, picks in (("pulse", pulse_picks), ("records", records_picks), ("bearing", bearing_picks)):
        part = read_part(work, name) or {}
        doc[name] = {key: row for key, row in part.items() if key.endswith("_full") or key.endswith("_s" + REGISTERED)}
        doc["seed_scatter"][name] = {level: lean_scatter(block) for level, block in seed_scatter(part, picks).items()}
    doc["island_rule_shift"] = {key: {ell: value - spectrum[key]["multiplets"][ell]["round_unit_mean"] for ell, value in row["round_unit_mean"].items()}
                                for key, row in hole.items() if key in spectrum}
    if torus:
        doc["medium_against_torus"] = medium_against_torus(medium, torus)
    for name in ("sky", "pulse", "records", "bearing", "bearing_floor", "lines", "counting", "triangles"):
        for row in (doc[name] or {}).values():
            if isinstance(row, dict):
                row.pop("seconds", None)
        if name in LEAN:
            doc[name] = {key: LEAN[name](row) for key, row in (doc[name] or {}).items()}
    doc["triangle_means"] = triangle_means(doc["triangles"])
    return rounded(doc)


def cmd_assemble(args):
    doc = assemble(args.work)
    with open(args.output, "w") as handle:
        handle.write(dumps(doc) + "\n")
    print("wrote", args.output, os.path.getsize(args.output), "bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--work", default=os.environ.get("SPHERE_LIGHT_WORK", "."),
                        help="folder that holds wiring/ and receives parts/ (default: $SPHERE_LIGHT_WORK or the current folder)")
    sub = parser.add_subparsers(dest="command", required=True)
    spheres = "comma list of LEVEL (registered seed), LEVEL:SEED or LEVEL:full (every gateway enrolled)"
    p = sub.add_parser("spectrum", help="low spectrum of M: multiplets per level, enrollment and seed")
    p.add_argument("--spheres", required=True, help=spheres)
    p.add_argument("--islands", default="absorb", choices=["absorb", "hole"], help="rule for enrolled gateways outside the component")
    p.add_argument("--skip-largest", action="store_true", help="skip the largest eigenvalue (slow on the regular screen of Levels 7 and 8)")
    p.set_defaults(run=cmd_spectrum)
    p = sub.add_parser("torus", help="conductivity of the cut honeycomb torus")
    p.add_argument("--sizes", default="176:2000,700:100", help="comma list of SIZE:SAMPLES")
    p.add_argument("--control-only", action="store_true", help="add the cut-fraction regression to the stored torus part without solving again")
    p.set_defaults(run=cmd_torus)
    p = sub.add_parser("sky", help="light-defined sky against the layout of the screen (wiring exported with --geometry)")
    p.add_argument("--spheres", required=True, help=spheres)
    p.set_defaults(run=cmd_sky)
    p = sub.add_parser("pulse", help="pulse from observer 0: arrival steps, focus, two-pulse test, light against the journal")
    p.add_argument("--spheres", required=True, help=spheres)
    p.add_argument("--corner", type=int, default=0, choices=[0, 1, 2], help="corner of observer 0 whose face is kicked")
    p.set_defaults(run=cmd_pulse)
    p = sub.add_parser("bearing", help="range and bearing of source stations at observer 0")
    p.add_argument("--spheres", required=True, help=spheres)
    p.add_argument("--sources", type=int, default=240)
    p.set_defaults(run=cmd_bearing)
    p = sub.add_parser("floor", help="bearing error of the stations that read observer 0's kick, against the pulse width")
    p.add_argument("--spheres", required=True, help=spheres)
    p.set_defaults(run=cmd_floor)
    p = sub.add_parser("lines", help="lines of observer 0's own seam record against the l = 1 step angles")
    p.add_argument("--spheres", required=True, help=spheres)
    p.add_argument("--steps", type=int, default=2 ** 17)
    p.set_defaults(run=cmd_lines)
    p = sub.add_parser("count", help="stations reached by a pulse after t steps: curvature by counting")
    p.add_argument("--spheres", required=True, help=spheres)
    p.set_defaults(run=cmd_count)
    p = sub.add_parser("triangle", help="angle sums of light triangles (run `bearing` on the same spheres first)")
    p.add_argument("--spheres", required=True, help=spheres)
    p.set_defaults(run=cmd_triangle)
    p = sub.add_parser("assemble", help="join the parts into the results document")
    p.add_argument("--output", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "results.json"))
    p.set_defaults(run=cmd_assemble)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
