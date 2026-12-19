"""Turn settled run folders (home.json, pass.npz, versions.npz) into Collider replays.

Each run becomes two NumPy archives under docs/data/replays/ and one line in
docs/data/experiments.json. The first archive holds what both laws of a booking
share when their records agree (loads, readings, stop word, seals and the
continuum fit), the second holds the hand signs. Archive names are the first
twelve hex digits of the SHA-256 of their contents, so a Loom run and a Spindle
run with identical loads and readings point to the same first archive.

Run it with the Python of the theory repository, which it imports to replay the
load pass with the recorded comparator winners:

    ../observer-patch-holography/.venv/bin/python tools/replay/export.py \
        --rer ../observer-patch-holography --law spindle \
        ../observer-patch-holography/model/candidate_laws/unison_spindle/records/L2-6093

Options: --set (label of the group of runs), --tag (suffix of the id when two
sets reuse a booking), --source-url (where the three source files are served),
--observers (homes whose instruments are stored when the run is too large to
store them all), --replay-url (base URL of the archives when they are served
from the archive server instead of this repository).

Slices. The player opens a registry line of kind "slice" with the flat geometry described
in docs/player/replay.js (disk_xy, disk_faces, disk_neighbors, disk_slots, and a load of 3
where the slice holds no record of that write). The Level 202 slice of Spindle is planned
as observer 0's inbox: inbox/origins.npz (corners, sides, neighbors with -1 beyond the
inbox, opening, distance, corner_offset) and inbox/passes/pNNNN.npz (codes, lo, hi, close,
rate, hand for the origins and seams within the cone of pass N). Its adapter maps corners
to disk_faces, sides to disk_slots, neighbors to disk_neighbors and corner_offset to
disk_xy on the triangular lattice, and fills the loads of each pass from its codes. It is
written once the release exists.
"""
import argparse
import base64
from hashlib import sha256
import io
import json
import math
from pathlib import Path
import sys
import zipfile
import zlib

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT/'docs'/'data'
REGISTRY = DATA/'experiments.json'
GITHUB = 'https://github.com/FloatingPragma/observer-patch-holography'
LAWS = {'spindle': 'Unison Spindle', 'loom': 'Unison Loom'}
CHANNELS = ['triplet loop trace, real part', 'triplet loop trace, imaginary part',
            'doublet loop trace, real part', 'doublet loop trace, imaginary part']
# Above this estimate the instruments of a run are stored only for named observers.
FULL_BUDGET = 6_000_000
T = (1 + 5 ** 0.5) / 2
BASE_V = np.array([[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T],
                   [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]])


def drawing_chart(level, sphere):
    """Corner positions of the player: each new corner is the normalised midpoint of
    its two parents, numbered as chime.sphere numbers them. A supplied chart."""
    verts = list(BASE_V/np.linalg.norm(BASE_V, axis=1, keepdims=True))
    for l in range(level):
        faces = sphere.sphere(l)
        edges = sorted({tuple(sorted((int(f[i]), int(f[i-1])))) for f in faces for i in range(3)})
        if len(verts) != len(faces)//2 + 2:
            raise ValueError('corner count')
        for a, b in edges:
            p = verts[a] + verts[b]
            verts.append(p/np.linalg.norm(p))
    return np.array(verts)


def degree_for(corners):
    """Largest degree with at most half as many coefficients as corners, capped at 6."""
    ell = 0
    while ell < 6 and (ell + 2) ** 2 <= corners / 2:
        ell += 1
    return ell


def harmonics(xyz, ell):
    """Real orthonormal spherical harmonics, index l*l + l + m, no Condon-Shortley phase.
    docs/player/continuum.js evaluates the same functions."""
    x, y, z = xyz.T
    phi = np.arctan2(y, x)
    s = np.sqrt(np.maximum(0, 1 - z*z))
    out = np.zeros((len(z), (ell + 1) ** 2))
    pmm = np.ones_like(z)
    for m in range(ell + 1):
        if m:
            pmm = pmm*(2*m - 1)*s
        col = {m: pmm}
        if m < ell:
            col[m + 1] = z*(2*m + 1)*pmm
        for l in range(m + 2, ell + 1):
            col[l] = ((2*l - 1)*z*col[l-1] - (l + m - 1)*col[l-2])/(l - m)
        for l in range(m, ell + 1):
            norm = math.sqrt((2*l + 1)/(4*math.pi)*math.factorial(l - m)/math.factorial(l + m))
            if m == 0:
                out[:, l*l + l] = norm*col[l]
            else:
                out[:, l*l + l + m] = math.sqrt(2)*norm*col[l]*np.cos(m*phi)
                out[:, l*l + l - m] = math.sqrt(2)*norm*col[l]*np.sin(m*phi)
    return out


def quantise(values):
    """int16 with one scale per array: 1e-3 unless the largest reading needs more."""
    top = float(np.abs(values).max()) if values.size else 0.0
    scale = max(1e-3, top/32767)
    return np.round(values/scale).astype('<i2'), scale


def archive(arrays):
    """Deterministic .npz: fixed member dates, fixed order, deflate level 9."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for name in sorted(arrays):
            info = zipfile.ZipInfo(name + '.npy', date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            member = io.BytesIO()
            np.lib.format.write_array(member, np.ascontiguousarray(arrays[name]), allow_pickle=False)
            z.writestr(info, member.getvalue(), compresslevel=9)
    data = buf.getvalue()
    return data, sha256(data).hexdigest()


def source_url(folder, rer):
    try:
        rel = folder.resolve().relative_to(rer.resolve())
    except ValueError:
        return None
    return f'{GITHUB}/tree/main/{rel.as_posix()}'


def export(folder, law, rer, *, set_label, tag='', source=None, observers=None, replay_url=None,
           out=DATA/'replays'):
    sys.path.insert(0, str(rer))
    from model.candidate_laws.chime import sphere
    from model.candidate_laws.unison.candidate import appointments

    raw = {k: (folder/k).read_bytes() for k in ('home.json', 'pass.npz', 'versions.npz')}
    # The law folders list the SHA-256 of every stored run in manifest.json.
    # A release manifest may list them under "runs" and give each file as a digest or as
    # {"sha256": ...}. A run the manifest does not list is exported unchecked.
    for listed in (folder.parent.parent/'manifest.json', folder.parent/'manifest.json'):
        if not listed.exists():
            continue
        top = json.loads(listed.read_text())
        run = (top.get('runs', top) if isinstance(top, dict) else {}).get(folder.name) or {}
        files = run.get('files') if isinstance(run, dict) else None
        for k, want in (files or {}).items():
            want = want.get('sha256') if isinstance(want, dict) else want
            if k in raw and want != sha256(raw[k]).hexdigest():
                raise ValueError(f'{folder}/{k} does not match {listed}')
    log = json.loads(raw['home.json'])
    tape = dict(np.load(io.BytesIO(raw['pass.npz']), allow_pickle=False))
    book = dict(np.load(io.BytesIO(raw['versions.npz']), allow_pickle=False))
    level, seed, P = log['level'], log['seed'], log['passes']
    faces = np.asarray(log['faces'])
    n = len(faces)
    codes_raw = zlib.decompress(base64.b64decode(log['records'])) if P else b''
    if sha256(codes_raw).hexdigest() != log['records_sha256']:
        raise ValueError('comparison stream does not match its SHA-256')
    codes = np.frombuffer(codes_raw, np.uint8).reshape(n, P, 3)

    # Loads after every pass from the committed codes: the after digit of the last
    # comparison. Check them by replaying the load pass with the recorded winners.
    loads = np.empty((P + 1, n), np.uint8)
    loads[0] = log['initial_loads']
    loads[1:] = (codes[:, :, 2]//3 % 3).T
    visits, order, ind, sides, area = appointments(log)
    layers = sphere._layers(order, visits)
    replay = np.asarray(log['initial_loads'], np.uint8).copy()
    for t in range(P):
        winner = (tape['lo'][t][ind] > tape['hi'][t][ind]).astype(np.uint8)
        if not np.array_equal(sphere._pass(replay, layers, winner), codes[:, t]):
            raise ValueError(f'pass {t+1} does not follow from the recorded readings')
        if not np.array_equal(replay, loads[t+1]):
            raise ValueError('loads')
    if not np.array_equal(loads[-1], log['final_loads']):
        raise ValueError('final loads')
    a, b, x = codes//27, codes//9 % 3, codes//3 % 3
    strict = np.r_[0, ((a == 2) & (b == 0)).sum(axis=(0, 2))].astype('<i4')
    exchanges = np.r_[0, (x != a).sum(axis=(0, 2))//2].astype('<i4')
    if int(strict.sum()) != log['strict_repairs']:
        raise ValueError('strict repairs')
    settled = not (0 in log['final_loads'] and 2 in log['final_loads'])

    hand = book['hand'].astype('i1')
    seal = book['seal'].astype('<i4')
    W = len(hand)
    corners = tape['rate'].shape[1]
    seams = tape['lo'].shape[1]
    if seams != len(sides) or corners != len(area) or int(book['passes']) != P or seal.max() != W:
        raise ValueError('shapes')

    # Continuum: least-squares fit of real spherical harmonics to each channel of the
    # loop reports of every write, at the corner positions of the drawing chart.
    xyz = drawing_chart(level, sphere)
    if len(xyz) != corners:
        raise ValueError('corner positions')
    ell = degree_for(corners)
    B = harmonics(xyz, ell)
    K = B.shape[1]
    pinv = np.linalg.pinv(B)
    rate = tape['rate']
    coef = np.einsum('kc,tcj->tjk', pinv, rate)  # (P, 4, K)
    fitted = np.einsum('ck,tjk->tcj', B, coef)
    resid = ((rate - fitted)**2).sum(axis=1)
    total = ((rate - rate.mean(axis=1, keepdims=True))**2).sum(axis=1)
    r2 = np.where(total > 0, 1 - resid/np.where(total > 0, total, 1), 0).astype('<f4')
    centre = [float(np.median(fitted[:, :, j])) if P else 0.0 for j in range(4)]
    spread = [float(np.percentile(np.abs(fitted[:, :, j] - centre[j]), 98)) if P else 1.0
              for j in range(4)]
    centre, spread = [round(v, 4) for v in centre], [round(v, 4) for v in spread]

    shared = dict(loads_xor=np.vstack([loads[:1], loads[1:] ^ loads[:-1]]), strict=strict,
                  exchanges=exchanges, stop=np.asarray(log['stop_flags'], 'u1'), seal=seal,
                  sh=coef.astype('<f4'), sh_r2=r2)
    estimate = P*(3*seams*2 + corners*4*2) + W*n
    named = None
    if estimate > FULL_BUDGET:
        named = sorted(set(observers or [0, n//4, n//2, 3*n//4, n - 1]))
    if named is None:
        lo_ids = np.arange(seams)
        co_ids = np.arange(corners)
    else:
        slots = np.asarray(_slots(faces))
        lo_ids = np.unique(slots[named].ravel())
        co_ids = np.unique(faces[named].ravel())
        shared.update(seam_ids=lo_ids.astype('<i4'), corner_ids=co_ids.astype('<i4'),
                      observers=np.asarray(named, '<i4'))
    for k in ('lo', 'hi', 'close'):
        shared[k], shared[k + '_scale'] = quantise(tape[k][:, lo_ids])
        shared[k + '_scale'] = np.float64(shared[k + '_scale'])
    shared['rate'], shared['rate_scale'] = quantise(rate[:, co_ids])
    shared['rate_scale'] = np.float64(shared['rate_scale'])
    hand_part = dict(hand=hand if named is None else hand[:, named])

    out.mkdir(parents=True, exist_ok=True)
    parts, total_bytes = [], 0
    for arrays in (shared, hand_part):
        data, digest = archive(arrays)
        name = digest[:12] + '.npz'
        path = out/name
        if not path.exists():
            path.write_bytes(data)
        parts.append((replay_url.rstrip('/') + '/' if replay_url else 'data/replays/') + name)
        total_bytes += len(data)

    folder_url = source or source_url(folder, rer)
    entry = dict(
        id=f'{law}-L{level}-{seed}' + (f'-{tag}' if tag else ''), law=law, set=set_label,
        kind='sphere', level=level, seed=seed, homes=n, writes=P, lastSeal=int(W),
        strict=int(log['strict_repairs']), settled=settled, ell=ell, centre=centre, spread=spread,
        r2noise=round((K - 1)/(corners - 1), 4), observers=named, parts=parts, bytes=total_bytes,
        source=dict(url=folder_url, files={k: sha256(v).hexdigest() for k, v in raw.items()}),
        readings=sha256(raw['home.json'] + b''.join(tape[k].tobytes() for k in ('lo', 'hi', 'rate', 'close'))).hexdigest()[:16],
    )
    return entry


def _slots(faces):
    """Seam index of each side of each home, seams in lexicographic corner order."""
    pairs = sorted({tuple(sorted((int(f[s]), int(f[(s+1) % 3])))) for f in faces for s in range(3)})
    index = {p: k for k, p in enumerate(pairs)}
    return [[index[tuple(sorted((int(f[s]), int(f[(s+1) % 3]))))] for s in range(3)] for f in faces]


def write_registry(entries):
    reg = json.loads(REGISTRY.read_text()) if REGISTRY.exists() else dict(experiments=[])
    known = {e['id']: e for e in reg['experiments']}
    for e in entries:
        known[e['id']] = e
    order = {'spindle': 0, 'loom': 1}
    rows = sorted(known.values(), key=lambda e: (order.get(e['law'], 9), e.get('rank', 0), e['set'],
                                                 e['level'], e['seed'], e['id']))
    # Pair runs of the two laws whose loads and readings agree record for record.
    by_readings = {}
    for e in rows:
        by_readings.setdefault(e.get('readings'), []).append(e)
    for e in rows:
        twins = [o['id'] for o in by_readings.get(e.get('readings'), []) if o['law'] != e['law']]
        e['twin'] = twins[0] if twins else None
    head = {k: v for k, v in reg.items() if k != 'experiments'}
    head.setdefault('format', 'docs/player/replay.js reads these lines; tools/replay/export.py writes them')
    lines = ['{'] + [f'  {json.dumps(k)}: {json.dumps(v)},' for k, v in head.items()]
    lines.append('  "experiments": [')
    lines += ['    ' + json.dumps(e, separators=(',', ':')) + (',' if i < len(rows) - 1 else '')
              for i, e in enumerate(rows)]
    lines += ['  ]', '}']
    REGISTRY.write_text('\n'.join(lines) + '\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('folders', nargs='+', type=Path)
    ap.add_argument('--rer', type=Path, required=True)
    ap.add_argument('--law', choices=sorted(LAWS), required=True)
    ap.add_argument('--set', default='Stored with the law')
    ap.add_argument('--rank', type=int, default=0, help='order of the set in the dropdown')
    ap.add_argument('--tag', default='')
    ap.add_argument('--source-url', help='base URL of the run folders; the folder name is appended')
    ap.add_argument('--replay-url', help='base URL where the archives will be served')
    ap.add_argument('--out', type=Path, default=DATA/'replays')
    ap.add_argument('--observers', help='comma-separated homes for large runs')
    args = ap.parse_args()
    observers = [int(x) for x in args.observers.split(',')] if args.observers else None
    entries = []
    for folder in args.folders:
        src = f'{args.source_url.rstrip("/")}/{folder.name}/' if args.source_url else None
        e = export(folder, args.law, args.rer, set_label=args.set, tag=args.tag, source=src,
                   observers=observers, replay_url=args.replay_url, out=args.out)
        e['rank'] = args.rank
        entries.append(e)
        print(e['id'], e['writes'], 'writes', e['bytes'], 'bytes', flush=True)
    write_registry(entries)


if __name__ == '__main__':
    main()
