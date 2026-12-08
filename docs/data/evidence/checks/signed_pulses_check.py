"""E20: 48 paired signed field pulses on native charts, replayed from the pinned simulator source.

For each of the seeds 2026120113 to 2026120128 at Levels 1, 3 and 4 the
probe (signed_pulses_probe.mjs) builds the native field chart with the pinned
modules of commit a8956f09. Observer 0 adds one unit to its first nonbridge
seam s. The receiver seam j is the first nonbridge seam whose endpoints
avoid those of s and that shares a face with s. Both endpoint owners of j
read after one field step, with the kick and without it, on the zero
background and with j loaded by one unit. The check requires that the kick
changes the reading by exactly -h^2 (C A^-1 C^T)_js in exact rationals on
both backgrounds, and that the two owners record opposite values.

Run from a clone of the Collider:
    python3 docs/data/evidence/checks/signed_pulses_check.py --output replay.json
Dependencies: Python 3.10+, NumPy, SciPy, Node.js 22+. Spectra are rounded only for storage.
"""
import argparse
import hashlib
import importlib.util
import json
from fractions import Fraction
from pathlib import Path
import tempfile

import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import eigsh

HERE = Path(__file__).resolve().parent
DRIVER = HERE / 'signed_pulses_probe.mjs'
START = 2026120113


def helper():
    spec = importlib.util.spec_from_file_location('pinned_modules', HERE / 'pinned_modules.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def largest(operator):
    n = operator.shape[0]
    if n == 1:
        return float(operator[0, 0])
    values, vectors = eigsh(operator, k=1, which='LA', tol=2e-12,
                            v0=np.random.default_rng(7432).normal(size=n))
    residual = np.linalg.norm(operator @ vectors[:, 0] - values[0] * vectors[:, 0])
    if residual > 5e-10:
        raise ValueError(f'Spectral residual {residual}')
    return round(float(values[0]), 8)


def read(pins, source, level, seed):
    doc = json.loads(pins.run_node(DRIVER, source, level, seed))
    ch, probe = doc['chart'], doc['probe']
    corners = np.array(ch['corners'])
    faces = np.array(ch['seam_faces'], dtype=int).reshape(-1, 2)
    rows = np.repeat(np.arange(len(faces)), 2)
    incidence = coo_matrix((np.tile([1., -1.], len(faces)), (rows, faces.ravel())),
                           shape=(len(faces), len(corners))).tocsr()
    laplacian = incidence.T @ incidence
    inv_sqrt_area = diags(np.sqrt(6 / corners))
    receipt = dict(level=level, seed=seed, component=len(ch['owners']),
                   seams=len(faces), faces=len(corners),
                   top_area=largest(inv_sqrt_area @ laplacian @ inv_sqrt_area),
                   top_unit=largest(laplacian), probe=probe)
    if probe:
        source_faces = faces[probe['sourceSeam']]
        receiver_faces = faces[probe['receiver']]
        prediction = sum(Fraction(-2 * x * y, 3 * int(corners[f]))
                         for f, x in zip(source_faces, (1, -1))
                         for k, y in zip(receiver_faces, (1, -1)) if f == k)
        for label in ('quiet', 'kicked', 'loaded', 'loadedKicked'):
            left, right = map(Fraction, probe[label])
            if left != -right:
                raise ValueError('Endpoint records disagree on orientation')
        clean = Fraction(probe['kicked'][0]) - Fraction(probe['quiet'][0])
        loaded = Fraction(probe['loadedKicked'][0]) - Fraction(probe['loaded'][0])
        if not (clean == loaded == prediction and clean != 0):
            raise ValueError('Paired pulse response differs from the one-step prediction')
        probe['predictedDifference'] = str(prediction)
    return receipt


def plot(records, path):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.ticker import MaxNLocator

    fig, (spectrum, pulse) = plt.subplots(1, 2, figsize=(6.6, 1.95), layout='constrained')
    colors = ('#005A80', '#954600', '#235E37')
    for axis in (spectrum, pulse):
        axis.spines[['top', 'right']].set_visible(False)
        axis.set_xticks([0, 1, 2], ['Level 1', 'Level 3', 'Level 4'])
        axis.set_xlim(-0.48, 2.45)
        axis.tick_params(labelsize=8)
    for i, level in enumerate((1, 3, 4)):
        rows = [r for r in records if r['level'] == level]
        spread = np.linspace(-0.23, 0.23, len(rows))
        spectrum.scatter(i + spread, [r['top_unit'] for r in rows],
                         s=10, color=colors[i], zorder=3)
        pulse.scatter([i + x for x, r in zip(spread, rows) if r['probe']],
                      [abs(float(Fraction(r['probe']['predictedDifference'])))
                       for r in rows if r['probe']], s=10, color=colors[i], zorder=3)
    spectrum.axhline(36, color='#444444', ls='--', lw=0.9)
    spectrum.set_ylabel('Unit-weight top eigenvalue', fontsize=9)
    spectrum.yaxis.set_major_locator(MaxNLocator(5))
    pulse.set_ylabel('Absolute receiver contrast', fontsize=9)
    pulse.set_ylim(0, 0.125)
    fig.savefig(path, metadata={'CreationDate': None, 'ModDate': None})
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--output', type=Path, help='write the receipt to this file')
    parser.add_argument('--figure', type=Path, help='draw the spectra and pulse contrasts (needs Matplotlib)')
    pins = helper()
    pins.add_arguments(parser)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='ldc-signed-pulses-') as temp:
        source = Path(temp) / 'native'
        pins.materialize(pins.FIELD_COMMIT, pins.FIELD_MODULES, source,
                         ldc_root=args.ldc_root, pinned_dir=args.pinned_dir)
        records = [read(pins, source, level, seed) for level in (1, 3, 4)
                   for seed in range(START, START + 16)]
    if args.figure:
        plot(records, args.figure)
    report = dict(simulator=pins.FIELD_COMMIT, seed_series=[START, START + 15],
                  levels=[1, 3, 4], records=records,
                  schema='ldc.evidence.signed-field-pulses.v1',
                  source=pins.source_record(pins.FIELD_COMMIT, pins.FIELD_MODULES),
                  paired_tests=sum(1 for r in records if r['probe']),
                  script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  probe_script_sha256=hashlib.sha256(DRIVER.read_bytes()).hexdigest())
    text = json.dumps(report, indent=2) + '\n'
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(text)
    print(json.dumps({'paired_tests': report['paired_tests'], 'records': len(records),
                      'all_match_one_step_prediction': True}))


if __name__ == '__main__':
    main()
