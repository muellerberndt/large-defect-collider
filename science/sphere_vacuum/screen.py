"""Model of the screen of one chart: vacuum of the face field, light-defined sky, seams, light radius, local light.

Centres of caps come from three landmark faces of the chart (the chart faces that hold the native pentagons at the
corners of base face 0). Every reading depends on the sky through angles only, so the frame of the sky is free.
"""
import numpy as np

import chart as charts
from caps import Model, tangent, unit
from vacuum import LATTICE, LocalLight, screen_vacuum

KERNEL = {True: 1.0, False: 3.0}   # width of the local-light kernel in lattice lengths: fully enrolled, registered


def screen_model(chart, cache=None, kernel=None):
    vac = screen_vacuum(chart, cache=cache)
    dirs, light = vac.sky(), vac.light()
    bonds = chart.seam_faces[chart.seam_faces[:, 0] >= 0]
    width = KERNEL[bool(chart.full)] if kernel is None else kernel
    local = LocalLight(dirs, chart.seam_faces, chart.area, light['R_over_c'], light['R_geo'], width)
    model = Model(vac, dirs, bonds, np.ones(len(bonds)), light['R_over_c'], light['R_geo'], LATTICE, local)
    model.chart, model.light = chart, light
    return model


def load_model(level, seed=None, full=False, cache=None, kernel=None):
    return screen_model(charts.load(level, seed=seed, full=full, cache=cache), cache=cache, kernel=kernel)


def centres(model):
    """Three cap centres with a tangent each: the first landmark (a pentagon) and two generic sky points.

    The generic points are fixed mixtures of the three landmark directions. Tangents point toward a landmark."""
    a, b, c = (model.dirs[f] for f in model.chart.landmark_faces)
    c1 = unit(0.55 * a + 0.30 * b + 0.15 * c)
    c2 = unit(0.30 * a + 0.33 * b + 0.37 * c)
    return [dict(name='pentagon', centre=a, tangent=tangent(a, b)),
            dict(name='generic_1', centre=c1, tangent=tangent(c1, c)),
            dict(name='generic_2', centre=c2, tangent=tangent(c2, a))]
