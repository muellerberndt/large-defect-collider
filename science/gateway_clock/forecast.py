"""Forecast the flight and release from local clock records only.

Each row holds axial address and conditional X and Y frequencies on
independent copies stopped at their first hit. The clock is never driven
by an optical estimate in this file.
"""

import numpy as np
from . import gateway as g
from science.standing_beam import beam


def spin(frequencies):
    x, y = np.asarray(frequencies).T
    return 2 * x - 1 + 1j * (2 * y - 1)


def map_from_counts(data, size=568, choices=3):
    h = data["hand"]
    w = data["charge"]
    rows = np.asarray(data["clocks"])
    z = spin(rows[:, 2:]) - spin(data["blank"])
    loss = -(z * np.exp(-1j * h)).imag / (choices * h)
    susceptibility = choices * h * w * w * loss / (2 * g.KAPPA * np.sin(h))
    i, j = rows[:, :2].astype(int).T + size // 2
    grid = np.full((size, size), np.nan)
    grid[i, j] = loss
    current = grid.copy()
    current[i, j] = susceptibility
    return grid, current


def forecast(data, ranges=(40, 48, 56, 64), size=568):
    loss, current = map_from_counts(data, size)
    h = size // 2
    i, j = np.ogrid[-h:h, -h:h]
    optical = []
    for r in ranges:
        region = (abs(j) <= r) & (abs(2 * i + j - r) < 2 * r)
        assert np.isfinite(current[region]).all()
        traces = beam.transmit(np.where(region, current, 0.0), r, 352)
        timing = []
        for w in (32, 48, 64, 96):
            item = beam.compare(traces, r, w)
            timing.append(
                dict(
                    width=w,
                    endpoint=item["delay"] - loss[h, h + r] * item["arrival"],
                    bearing=item["angle"],
                )
            )
        optical.append(dict(radius=r, timing=timing))
    phase = data["hand"] * loss
    sites, psi = g.packet()
    release = []
    for r in (16, 20, 24, 28, 32, 40, 48, 56, 64):
        local = phase[tuple((sites + [h + r, h]).T)]
        assert np.isfinite(local).all()
        release.append(g.incoming(sites, psi, local).tolist())
    return dict(release=release, optical=optical)


if __name__ == "__main__":
    import argparse
    import json
    from pathlib import Path

    parser = argparse.ArgumentParser()
    parser.add_argument("records", type=Path)
    args = parser.parse_args()
    print(
        json.dumps(
            forecast(json.loads(args.records.read_text())), indent=2, allow_nan=False
        )
    )
