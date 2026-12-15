"""Can every rule of full_recount.py fail? Plant one wrong byte per rule and see whether the rule reports it.

    python3 planted_errors.py <level202-r13952 directory>

The first 262,144 rows of the archive are copied to a temporary directory, with the manifest and observer 0's journal.
Each trial changes one value in the copy, runs full_recount.py on it and restores the value. The unchanged copy must
break no rule. A wrong value often breaks a second rule too; the trial asks for the rule it is meant for. Some values
lie outside the tables that the script fills, and then it stops with an error and writes no result.
"""
import json, shutil, subprocess, sys, tempfile
from pathlib import Path
import numpy as np

SRC, HERE, M, N = Path(sys.argv[1]), Path(__file__).resolve().parent, 1 << 18, 296040529
WIDTH = {'rows.u8': (48, 'u1'), 'electric.i8': (8, 'i1'), 'core-mask.u8': (1, 'u1'), 'keys.u64': (1, '<u8'), 'neighbors.u32': (3, '<u4'), 'reverse.u8': (3, 'u1')}
tmp = Path(tempfile.mkdtemp()); (tmp / 'material').mkdir()
for name in ('manifest.json', 'level202-central-journal.npz'): shutil.copyfile(SRC / name, tmp / name)
D = {}
for name, (w, dt) in WIDTH.items():
    with open(SRC / 'material' / name, 'rb') as f: D[name] = np.frombuffer(f.read(M * w * np.dtype(dt).itemsize), dt).reshape(M, w).copy()
R, E, C, K, P, V = (D[name] for name in WIDTH)
rank = R[:, 8:14].copy().view('<u2'); kind = R[:, 4:7] >> 4; on = rank > 0
inside = P.astype(np.int64) < M
strict = (kind == 1).sum(1) == 1; s1 = (kind == 1).argmax(1); issuer = R[:, 22] == 1; slot = E[:, 7].astype(int)
to = np.where(issuer, P[np.arange(M), np.clip(slot, 0, 2)].astype(np.int64), M)                      # receiver of a booking
sent = issuer & (to < M); other = strict & issuer & (slot != s1)
one = lambda mask: int(np.flatnonzero(mask)[7])                                                       # some row of the kind asked for
def slot_of(mask):
    i = one(mask.any(1)); return i, int(mask[i].argmax())
def put(name, i, j, value):
    old = D[name][i, j]; D[name][i, j] = value
    return lambda: D[name].__setitem__((i, j), old)
def set_rank(i, s, value):
    old = R[i, 8 + 2 * s:10 + 2 * s].copy(); R[i, 8 + 2 * s:10 + 2 * s] = [value & 255, value >> 8]
    return lambda: R.__setitem__((i, slice(8 + 2 * s, 10 + 2 * s)), old)
heard = one(~strict & (R[:, 0] == 1)); q = one(~strict & (R[:, 0] == 1)); f = one(strict & inside[np.arange(M), s1]); b = one(sent); t = one(other & sent)
i3, a3 = slot_of(kind == 3); i2, a2 = slot_of(on & (kind == 0) & inside & (P.astype(np.int64) > np.arange(M)[:, None]))
h2 = int(np.flatnonzero(strict & (R[:, 0] == 2) & inside[np.arange(M), s1])[7]); lo = int(np.flatnonzero(strict & inside[np.arange(M), s1] & (P[np.arange(M), s1].astype(np.int64) > np.arange(M)) & (E[np.arange(M), s1] != 0))[7])
code = lambda i, s: int(R[i, 4 + s])
PLANTS = {
    'the mask of a row is 0 or 1': lambda: put('core-mask.u8', q, 0, 2),
    'a load in the journal of observer 0 equals the prepared load': lambda: put('rows.u8', heard, 0, 2),
    'only reporting homes occur in the journal': lambda: put('core-mask.u8', heard, 0, 0),
    'the certificate byte of a home is 1': lambda: put('rows.u8', q, 47, 0),
    'a prepared charge is -3, 0 or +1': lambda: put('electric.i8', q, 5, 2),
    'a settled charge is -3, 0 or +1': lambda: put('electric.i8', q, 6, 2),
    'the enrolled contacts of a home carry different ranks': lambda: (lambda i: set_rank(i, 1, int(rank[i, 0])))(one(on[:, 0] & on[:, 1])),
    'a primary reading is 0, +3, -3 or absent': lambda: put('electric.i8', i2, a2, 1),
    'a contact holds no reading exactly when it abstained': lambda: put('electric.i8', i3, a3, 0),
    'a contact abstained exactly when it carries no rank': lambda: set_rank(i3, a3, 60000),
    'an outcome is quiet, strict or abstained': lambda: put('rows.u8', i2, 4 + a2, code(i2, a2) & 15 | 32),
    'a home takes part in at most one strict repair': lambda: (lambda i, s: put('rows.u8', i, 4 + s, code(i, s) | 16))(*slot_of(strict[:, None] & (kind == 0))),
    'a home is marked as formed exactly when it took part in a strict repair': lambda: put('rows.u8', q, 2, 2),
    'a formed home names its strict contact': lambda: put('rows.u8', f, 3, (int(s1[f]) + 1) % 3),
    'a formed home settles as a single of charge -3 or 0': lambda: put('rows.u8', f, 1, 2),
    'a home without a strict repair keeps its load and charge': lambda: put('rows.u8', q, 1, 2),
    'a contact shows the prepared load up to the strict repair of the home and a single after it': lambda: put('rows.u8', i2, 4 + a2, code(i2, a2) ^ 1),
    'an issuer names its booked contact': lambda: put('electric.i8', b, 7, -1),
    'no booking uses an abstained contact': lambda: put('electric.i8', b, int(slot[b]), -128),
    'a booked transfer is at most four thirds': lambda: put('electric.i8', b, 3, int(E[b, slot[b]]) + 5),
    'the strict and another booked contact of an issuer carry different ranks': lambda: set_rank(t, int(slot[t]), int(rank[t, s1[t]])),
    'a booking status is one of nine': lambda: put('rows.u8', q, 22, 9),
    'each contact of a reporting home has its far end in the archive': lambda: put('neighbors.u32', q, 0, N + 5),
    'both ends record the same outcome': lambda: put('rows.u8', f, 4 + int(s1[f]), code(f, int(s1[f])) & 15),
    'both ends record the same two loads': lambda: put('rows.u8', i2, 4 + a2, code(i2, a2) ^ 4),
    'both ends agree on the enrolment': lambda: set_rank(i2, a2, 0),
    'both ends record opposite changes': lambda: put('electric.i8', lo, int(s1[lo]), -int(E[lo, s1[lo]])),
    'a contact is strict exactly when a double meets a vacancy': lambda: put('rows.u8', lo, 4 + int(s1[lo]), 16 | 5),
    'an enrolled double beside a vacancy meets quiet or strict': lambda: put('rows.u8', h2, 4 + int(s1[h2]), code(h2, int(s1[h2])) | 48),
    'the transfer is the charge of the receiver minus that of the issuer': lambda: put('electric.i8', b, 6, 1 if E[b, 6] != 1 else 0),
    'the stored return equals the primary reading': lambda: put('electric.i8', b, 4, int(E[b, slot[b]]) + 1),
    'an outward value is one of seven': lambda: put('electric.i8', b, 3, 2),
    'the receiver holds the same booking with the opposite sign': lambda: put('electric.i8', int(to[b]), 7, (int(E[to[b], 7]) + 1) % 3),
    'a third booking leaves a home of a strict repair': lambda: put('rows.u8', one(sent & ~strict), 2, 2),
    'wiring': lambda: put('reverse.u8', i2, a2, (int(V[i2, a2]) + 1) % 3),
    'ranks': lambda: set_rank(i2, a2, 60001),
}
def run():
    for name in WIDTH: D[name].tofile(tmp / 'material' / name)
    (tmp / 'out.json').unlink(missing_ok=True)
    done = subprocess.run([sys.executable, '-B', str(HERE / 'full_recount.py'), str(tmp), str(tmp / 'out.json'), str(M)], capture_output=True)
    return json.loads((tmp / 'out.json').read_text()) if done.returncode == 0 else None
def broken(result):
    return set(result['violations']) | {k for k, v in result['named_from_both_ends'].items() if v['sum as named here'] != v['sum as named from the far end']}
stopped = 0
try:
    clean = run(); assert not broken(clean), clean['violations']
    missing = set(clean['rules']) | set(clean['named_from_both_ends'])
    assert missing == set(PLANTS), missing ^ set(PLANTS)
    for rule, plant in PLANTS.items():
        undo = plant(); result = run(); undo()
        if result is None: stopped += 1; print('stopped   ', rule, flush=True); continue
        found = broken(result); assert rule in found, ('not reported', rule, found)
        print('reported  ', rule, '' if found == {rule} else '(and %d more)' % (len(found) - 1), flush=True)
    assert not broken(run())
    print('%d rules: %d report the planted value, %d stop the script; the unchanged copy of %s rows breaks none' % (len(PLANTS), len(PLANTS) - stopped, stopped, format(M, ',')))
finally:
    shutil.rmtree(tmp)
