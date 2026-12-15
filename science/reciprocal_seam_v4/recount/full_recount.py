"""A second, independent count of the base tables of the Level 202 cut at radius 13,952: all 296,040,529 owners.

    python3 full_recount.py <level202-r13952 directory> <result.json> [number of rows]

Level 1, our tally of the homes' own records in the archived history. The script shares no code with the builders of
the shipped tables. Pass A streams rows, electric, core mask, keys and observer 0's journal once and keeps two packed
words per owner. Pass B streams the wiring (neighbors, reverse) and joins each contact of a reporting home to its far
end through it. Each rule is read on the reporting homes, on the contacts whose two homes report, or on the bookings
whose receiver reports; the result states on how many (`rules`) and where it broke (`violations`). That the wiring and
the service ranks agree from both ends is read by two sums of a 64-bit mix over all directed contacts, which are equal
when every contact is named the same way from its other end and differ otherwise up to a chance of about 2^-64.
Every byte read is hashed and compared with the archive's manifest. Nothing is written but the result. A number of rows
below the full count is a trial run without the digests. Needs NumPy and 4 GB of memory; tools/verify-v4-recount.mjs
compares the result with the shipped tables.

Columns of a 48-byte row: 0 prepared load, 1 settled load, 2 formed code (2 formed by a strict repair, 1 single held
from the start, else no single), 3 strict slot, 4-6 slot codes (bits 0-1 own load at the contact, 2-3 other load,
4-5 status: 0 quiet, 1 strict, 3 abstained), 8-13 three little-endian u16 service ranks (0: not enrolled), 22 booking
status (1: issuer), 29 trial, 34 analyser axis, 36 outcome bit, 47 certificate.
Columns of electric (8 x i8): 0-2 primary change per slot (-128: no reading), 3 outward value, 4 returned value,
5 charge before settlement, 6 settled charge, 7 booked slot.
"""
import hashlib, json, sys, time, zipfile
from pathlib import Path
import numpy as np
from numpy.lib import format as npf

ROOT, OUT = Path(sys.argv[1]), Path(sys.argv[2])
MAT = ROOT / 'material'
N = 296040529
LIMIT = int(sys.argv[3]) if len(sys.argv) > 3 else N
MANIFEST = 'da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07'   # the run that the catalogue names
assert hashlib.sha256((ROOT / 'manifest.json').read_bytes()).hexdigest() == MANIFEST, 'another archive'
FILES = json.loads((ROOT / 'manifest.json').read_text())['files']
listed = lambda name: FILES['level202-r13952/' + name]['sha256']
digests = {}
CH = 1 << 22
t0 = time.time()
say = lambda *a: print('%7.1f s' % (time.time() - t0), *a, flush=True)

def reader(name, width):
    f = open(MAT / name, 'rb', buffering=0)
    digests[name] = hashlib.sha256()
    def take(n):
        need, out, at = n * width, bytearray(n * width), 0
        view = memoryview(out)
        while at < need:
            k = f.readinto(view[at:at + (16 << 20)])
            assert k, name + ' short'
            at += k
        digests[name].update(out)
        return out
    return take

class Journal:
    """Ascending origins of observer 0's journal, joined with the ascending keys of the archive."""
    def __init__(self):
        z = ROOT / 'level202-central-journal.npz'
        assert hashlib.file_digest(open(z, 'rb'), 'sha256').hexdigest() == listed(z.name), 'another journal'
        z = zipfile.ZipFile(z)
        def op(name):
            f = z.open(name); assert npf.read_magic(f) == (1, 0)
            shape, fortran, dt = npf.read_array_header_1_0(f); return f, shape[0], dt
        (self.f, self.n, self.dt), (self.p, n2, self.pt) = op('offset_delta.npy'), op('port_and_load.npy')
        assert self.n == n2
        self.done = 0; self.last = 0
        self.off = np.empty(0, np.int64); self.load = np.empty(0, 'u1')
    def more(self):
        k = min(CH, self.n - self.done)
        if not k: return False
        def get(f, dt):
            need = k * dt.itemsize; parts = []
            while need:
                b = f.read(need); assert b; parts.append(b); need -= len(b)
            return np.frombuffer(b''.join(parts), dt)
        o = self.last + np.cumsum(get(self.f, self.dt).astype(np.int64)); self.last = int(o[-1])
        self.off = np.concatenate([self.off, o]); self.load = np.concatenate([self.load, get(self.p, self.pt) & 3])
        self.done += k
        return True
    def heard(self, keys):
        """Flag and recorded load for a sorted block of keys; origins below the block must not exist outside it."""
        while (not len(self.off) or self.off[-1] < keys[-1]) and self.more(): pass
        i = np.searchsorted(self.off, keys); j = np.minimum(i, len(self.off) - 1)
        hit = self.off[j] == keys
        cut = int(np.searchsorted(self.off, keys[-1], 'right'))
        assert int(hit.sum()) == cut, 'an origin of the journal has no row'
        load = np.where(hit, self.load[j], 3).astype('u1')
        self.off, self.load = self.off[cut:], self.load[cut:]
        return hit, load

out = {'schema': 'ldc.v4-recount.v1', 'run': 'level202-r13952', 'manifest_sha256': MANIFEST, 'script_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), 'rows': LIMIT}
W = np.zeros(N, 'u4')     # per owner word
S = np.zeros(N, 'u4')     # per owner slot word
# W bits: 0-1 home, 2-3 settled, 4-5 formed code, 6 core, 7 issuer, 8 heard, 9-10 settled charge index, 11-12 slot of the first service (3 none),
#         13-14 booked slot (3 none), 15-16 strict slot (3 none), 17 strict before booked, 18 axis Z, 19 outcome bit, 20-23 transfer+4, 24-27 outward reading index, 28 returned differs
# S bits per slot s at 8 s: 0-1 own load, 2-3 other load, 4-5 status, 6-7 primary (0 zero, 1 +3, 2 -3, 3 none); 24-26 enrolled (rank > 0)
VAL = np.array([-4, -3, -1, 0, 1, 3, 4])
bad, read_on = {}, {}
def need(rule, domain, cond):
    """Read a rule on the rows of `domain` (None: on every entry of `cond`) and count those that break it."""
    read_on[rule] = read_on.get(rule, 0) + (len(cond) if domain is None else int(np.count_nonzero(domain)))
    n = int(np.count_nonzero(~cond if domain is None else domain & ~cond))
    if n: bad[rule] = bad.get(rule, 0) + n
U = np.uint64
def mix(z):
    """A 64-bit finalizer (splitmix64)."""
    z = z + U(0x9E3779B97F4A7C15); z = (z ^ (z >> U(30))) * U(0xBF58476D1CE4E5B9); z = (z ^ (z >> U(27))) * U(0x94D049BB133111EB)
    return z ^ (z >> U(31))
BOTH = {'wiring': [0, 0, 0], 'ranks': [0, 0, 0]}                     # directed contacts, sum as named here, sum as named from the far end
def both(kind, a, b, tag=None):
    here, there = mix(a << U(32) | b), mix(b << U(32) | a)
    if tag is not None: here, there = mix(here + tag), mix(there + tag)
    s = BOTH[kind]; s[0] += len(a); s[1] = (s[1] + int(here.sum(dtype=U))) & (1 << 64) - 1; s[2] = (s[2] + int(there.sum(dtype=U))) & (1 << 64) - 1
T = {k: np.zeros(s, np.int64) for k, s in dict(status=9, load_settled=(3, 3), load_charge=(3, 3), settled_charge=(3, 3), heard_load=(3, 2), trial=256).items()}
core_n = formed_n = 0
TIE = [0, 0, 0]; TVAL = {}
rr, er, kr, nr, vr = reader('rows.u8', 48), reader('electric.i8', 8), reader('keys.u64', 8), reader('neighbors.u32', 12), reader('reverse.u8', 3)
cr = reader('core-mask.u8', 1); MASK = np.frombuffer(b''.join(bytes(cr(min(CH, LIMIT - i))) for i in range(0, LIMIT, CH)), 'u1')
jr = Journal(); prev = -1
qix = np.full(256, 9, 'u1'); qix[253] = 0; qix[0] = 1; qix[1] = 2             # -3, 0, +1 as u8
pix = np.full(256, 9, 'u1'); pix[0] = 0; pix[3] = 1; pix[253] = 2; pix[128] = 3
oix = np.full(256, 15, 'u1')
for i, v in enumerate(VAL): oix[v & 255] = i
for start in range(0, LIMIT, CH):
    n = min(CH, LIMIT - start)
    R = np.frombuffer(rr(n), 'u1').reshape(n, 48); E = np.frombuffer(er(n), 'i1').reshape(n, 8)
    C = MASK[start:start + n]; K = np.frombuffer(kr(n), '<u8').astype(np.int64)
    assert (np.diff(K) > 0).all() and K[0] > prev; prev = int(K[-1])
    core = C == 1; need('the mask of a row is 0 or 1', None, C < 2)
    hit, jl = jr.heard(K)
    need('a load in the journal of observer 0 equals the prepared load', hit, jl == R[:, 0]); need('only reporting homes occur in the journal', hit, core)
    need('the certificate byte of a home is 1', core, R[:, 47] == 1)
    q5, q6 = qix[E[:, 5].view('u1')], qix[E[:, 6].view('u1')]
    need('a prepared charge is -3, 0 or +1', core, q5 < 3); need('a settled charge is -3, 0 or +1', core, q6 < 3)
    rank = R[:, 8:14].copy().view('<u2').astype(np.int32)
    enrolled = rank > 0
    r2 = np.where(enrolled, rank, 1 << 30)
    first = r2.argmin(1); first[~enrolled.any(1)] = 3
    srt = np.sort(r2, 1)
    tie = ((srt[:, 0] == srt[:, 1]) & (srt[:, 0] < 1 << 30)) | ((srt[:, 1] == srt[:, 2]) & (srt[:, 1] < 1 << 30))
    need('the enrolled contacts of a home carry different ranks', core, ~tie); TIE[0] += int((tie & ~core).sum())
    TIE[1] = max(TIE[1], int(rank[core].max())); TIE[2] = max(TIE[2], int(rank[~core].max()) if (~core).any() else 0)
    tv = np.where(srt[:, 0] == srt[:, 1], srt[:, 0], srt[:, 1])[tie]
    for v, k in zip(*np.unique(tv, return_counts=True)): TVAL[int(v)] = TVAL.get(int(v), 0) + int(k)
    code = R[:, 4:7]; kind = code >> 4; own = code & 3; oth = (code >> 2) & 3
    prim = pix[E[:, :3].view('u1')]
    need('a primary reading is 0, +3, -3 or absent', core, (prim < 4).all(1))
    need('a contact holds no reading exactly when it abstained', core, ((prim == 3) == (kind == 3)).all(1))
    need('a contact abstained exactly when it carries no rank', core, (enrolled == (kind != 3)).all(1))
    need('an outcome is quiet, strict or abstained', core, np.isin(kind, (0, 1, 3)).all(1))
    nstrict = (kind == 1).sum(1); need('a home takes part in at most one strict repair', core, nstrict <= 1)
    strict = np.where(nstrict == 1, (kind == 1).argmax(1), 3)
    one = core & (nstrict == 1)
    need('a home is marked as formed exactly when it took part in a strict repair', core, (R[:, 2] == 2) == (nstrict == 1))
    need('a formed home names its strict contact', one, R[:, 3] == strict)
    need('a formed home settles as a single of charge -3 or 0', one, (R[:, 1] == 1) & (q6 < 2))
    need('a home without a strict repair keeps its load and charge', core & (nstrict == 0), (R[:, 1] == R[:, 0]) & (q6 == q5))
    after = enrolled & (nstrict == 1)[:, None] & (r2 > np.where(strict < 3, r2[np.arange(n), np.minimum(strict, 2)], 1 << 30)[:, None])
    for s in range(3):
        need('a contact shows the prepared load up to the strict repair of the home and a single after it', core & enrolled[:, s], own[:, s] == np.where(after[:, s], 1, R[:, 0] & 3))
    iss = R[:, 22] == 1
    slot = E[:, 7].astype(np.int64); slot = np.where((slot >= 0) & (slot < 3), slot, 3)
    need('an issuer names its booked contact', core & iss, slot < 3)
    ar = np.arange(n); s0 = np.minimum(slot, 2)
    p = E[ar, s0].astype(np.int64); o = E[:, 3].astype(np.int64); back = E[:, 4].astype(np.int64)
    booked = core & (slot < 3)                         # the issuer and the receiver both keep the booked slot
    tr = np.where(booked, o - p, 0)
    need('no booking uses an abstained contact', booked, p != -128)
    need('a booked transfer is at most four thirds', booked, np.abs(tr) <= 4)
    sb = np.where(strict < 3, r2[ar, np.minimum(strict, 2)], 0) < r2[ar, s0]
    need('the strict and another booked contact of an issuer carry different ranks', core & iss & (strict < 3) & (strict != slot), r2[ar, np.minimum(strict, 2)] != r2[ar, s0])
    # the wiring on every row, and the service rank on the contacts of two reporting homes, as named here and from the far end
    P = np.frombuffer(nr(n), '<u4').reshape(n, 3).astype(U); V = np.frombuffer(vr(n), 'u1').reshape(n, 3).astype(U); here = np.arange(start, start + n, dtype=U)
    for s in range(3):
        inside = np.flatnonzero((P[:, s] < LIMIT) & (V[:, s] < 3)); a, b = here[inside] * U(3) + U(s), P[inside, s] * U(3) + V[inside, s]
        both('wiring', a, b)
        two = core[inside] & (MASK[P[inside, s].astype(np.int64)] == 1); both('ranks', a[two], b[two], rank[inside[two], s].astype(U))
    w = (R[:, 0].astype('u4') & 3) | (R[:, 1].astype('u4') & 3) << 2 | (R[:, 2].astype('u4') & 3) << 4 | core.astype('u4') << 6 | iss.astype('u4') << 7 | hit.astype('u4') << 8
    w |= (q6.astype('u4') & 3) << 9 | first.astype('u4') << 11 | slot.astype('u4') << 13 | strict.astype('u4') << 15 | sb.astype('u4') << 17
    w |= ((R[:, 34] & 3) == 2).astype('u4') << 18 | (R[:, 36].astype('u4') & 1) << 19 | (tr + 4).astype('u4') << 20 | oix[E[:, 3].view('u1')].astype('u4') << 24 | (back != p).astype('u4') << 28
    W[start:start + n] = w
    sw = np.zeros(n, 'u4')
    for s in range(3):
        sw |= (own[:, s].astype('u4') | oth[:, s].astype('u4') << 2 | (kind[:, s].astype('u4') & 3) << 4 | (prim[:, s].astype('u4') & 3) << 6) << (8 * s) | enrolled[:, s].astype('u4') << (24 + s)
    S[start:start + n] = sw
    h, a = R[core, 0].astype(int), R[core, 1].astype(int)
    core_n += int(core.sum()); formed_n += int((core & (R[:, 2] == 2)).sum())
    T['status'] += np.bincount(R[core, 22], minlength=9)[:9]; need('a booking status is one of nine', None, R[core, 22] < 9)
    T['load_settled'] += np.bincount(3 * h + a, minlength=9).reshape(3, 3)
    T['load_charge'] += np.bincount(3 * h + q5[core], minlength=9).reshape(3, 3)
    T['settled_charge'] += np.bincount(3 * a + q6[core], minlength=9).reshape(3, 3)
    T['heard_load'] += np.bincount(2 * h + hit[core], minlength=6).reshape(3, 2)
    T['trial'] += np.bincount(R[core & iss, 29], minlength=256)
    if (start // CH) % 8 == 0: say('pass A row', start + n, 'bad', bad)
out['journal_origins_joined'] = int(jr.done - len(jr.off)); out['journal_origins'] = int(jr.n)
del R, E, C, K, P, V, r2, rank, sw, w
if LIMIT == N: assert all(digests[name].hexdigest() == listed('material/' + name) for name in digests), 'a byte of pass A differs from the manifest'
out['named_from_both_ends'] = {k: {'directed contacts': v[0], 'sum as named here': '%016x' % v[1], 'sum as named from the far end': '%016x' % v[2]} for k, v in BOTH.items()}
out['rank_ties'] = {'buffer homes with two equal enrolled ranks': TIE[0], 'largest rank, reporting': TIE[1], 'largest rank, buffer': TIE[2], 'tied values': TVAL}; out['core'] = core_n; out['formed_owners'] = formed_n
out['pass_A'] = {k: v.tolist() for k, v in T.items()}
say('pass A done', bad)

nr, vr = reader('neighbors.u32', 12), reader('reverse.u8', 3)
g = lambda a, at, m: (a >> at) & m
cnt = {}
def add(name, k=1): cnt[name] = cnt.get(name, 0) + int(k)
TB = {k: np.zeros(s, np.int64) for k, s in dict(primary=(3, 3), loads_change=(9, 3), status_change=(3, 4), route_transfer=(4, 9), outward_transfer=(7, 9), charge_transfer=(9, 9), miss_route=4, third_settled=3, groups=6, opposite=(2, 2, 2)).items()}
for start in range(0, LIMIT, CH):
    n = min(CH, LIMIT - start)
    P = np.frombuffer(nr(n), '<u4').reshape(n, 3).astype(np.int64); V = np.frombuffer(vr(n), 'u1').reshape(n, 3).astype(np.int64)
    ids = np.arange(start, start + n); Wx, Sx = W[start:start + n], S[start:start + n]; core = g(Wx, 6, 1) == 1
    for s in range(3):
        x = np.flatnonzero(core); y, t = P[x, s], V[x, s]
        need('each contact of a reporting home has its far end in the archive', None, (y < N) & (t < 3))
        if LIMIT < N:
            ok = y < LIMIT; x, y, t = x[ok], y[ok], t[ok]
        wy, sy = W[y], S[y]; cy = g(wy, 6, 1) == 1
        sx = Sx[x] >> (8 * s); syt = sy >> (8 * t).astype('u4')
        kx = g(sx, 4, 3)
        add('slots with one reporting end', (~cy).sum()); add('strict slots with one reporting end', (~cy & (kx == 1)).sum())
        lower = cy & (x + start < y)
        need('both ends record the same outcome', lower, kx == g(syt, 4, 3))
        need('both ends record the same two loads', lower, ((sx & 3) == g(syt, 2, 3)) & (g(sx, 2, 3) == (syt & 3)))
        need('both ends agree on the enrolment', lower, g(Sx[x], 24 + s, 1) == g(sy, (24 + t).astype('u4'), 1))
        f, h = g(sx, 6, 3)[lower], g(syt, 6, 3)[lower]; k = kx[lower]
        TB['status_change'] += np.bincount(np.array([0, 1, 9, 2])[k] * 4 + f, minlength=12)[:12].reshape(3, 4)
        yes = k != 3
        col = np.array([1, 2, 0, 9])                       # 0 -> middle, +3 -> last, -3 -> first
        TB['primary'] += np.bincount(3 * col[f[yes]] + col[h[yes]], minlength=9)[:9].reshape(3, 3)
        l1, l2 = (sx & 3)[lower][yes].astype(int), g(sx, 2, 3)[lower][yes].astype(int)
        TB['loads_change'] += np.bincount(3 * (3 * l1 + l2) + col[f[yes]], minlength=27)[:27].reshape(9, 3)
        need('both ends record opposite changes', None, np.array([0, 2, 1, 9])[f[yes]] == h[yes])
        need('a contact is strict exactly when a double meets a vacancy', None, (k[yes] == 1) == (((l1 == 2) & (l2 == 0)) | ((l1 == 0) & (l2 == 2))))
        # a prepared double beside a prepared vacancy on an enrolled contact, counted from the double
        op = cy & ((Wx[x] & 3) == 2) & ((wy & 3) == 0) & (g(Sx[x], 24 + s, 1) == 1)
        fb = (g(Wx[x], 11, 3) == s) & (g(wy, 11, 3) == t); hd = (g(Wx[x], 8, 1) == 1) & (g(wy, 8, 1) == 1)
        need('an enrolled double beside a vacancy meets quiet or strict', op, kx < 2)
        idx = 4 * hd[op].astype(int) + 2 * (kx[op] == 1) + fb[op]
        TB['opposite'] += np.bincount(idx, minlength=8).reshape(2, 2, 2)
        # bookings at the issuer
        b = (g(Wx[x], 7, 1) == 1) & (g(Wx[x], 13, 3) == s)
        add('issuers', b.sum()); add('issuers whose receiver does not report', (b & ~cy).sum())
        edge = ~cy & (g(Wx[x], 13, 3) == s); add('booked slots with one reporting end', edge.sum()); add('moving booked slots with one reporting end', (edge & (g(Wx[x], 20, 15) != 4)).sum())
        b &= cy; xb, yb, tb = x[b], y[b], t[b]; wx, wyb = Wx[xb], W[yb]
        fx, fy = g(wx, 4, 3), g(wyb, 4, 3)
        route = np.where(fx == 2, np.where(g(wx, 15, 3) == s, 3, 2), np.where(fy == 1, 0, 1))
        tr = g(wx, 20, 15).astype(int); ox = g(wx, 24, 15).astype(int)
        qv = np.array([-3, 0, 1, 99]); qa, qb = g(wx, 9, 3).astype(int), g(wyb, 9, 3).astype(int)
        need('the transfer is the charge of the receiver minus that of the issuer', None, tr - 4 == qv[qb] - qv[qa]); need('the stored return equals the primary reading', None, g(wx, 28, 1) == 0); need('an outward value is one of seven', None, ox < 7)
        need('the receiver holds the same booking with the opposite sign', None, (g(wyb, 13, 3) == tb) & (g(wyb, 20, 15).astype(int) == 8 - tr) & (g(wyb, 24, 15).astype(int) == 6 - ox) & (g(wyb, 28, 1) == 0))
        TB['route_transfer'] += np.bincount(9 * route + tr, minlength=36).reshape(4, 9)
        TB['outward_transfer'] += np.bincount(9 * ox + tr, minlength=63)[:63].reshape(7, 9)
        TB['charge_transfer'] += np.bincount(9 * (3 * qa + qb) + tr, minlength=81).reshape(9, 9)
        TB['miss_route'] += np.bincount(route[(ox == 3) & (tr != 4)], minlength=4); add('outward nonzero without a transfer', ((ox != 3) & (tr == 4)).sum())
        # third bookings with the partner H
        th = route == 2; xt, yt = xb[th], yb[th]; wt, wb = wx[th], wyb[th]
        st = g(wt, 15, 3).astype(int); need('a third booking leaves a home of a strict repair', None, st < 3)
        H = P[xt, np.minimum(st, 2)]; ch = np.zeros(len(H), bool); okh = H < LIMIT; ch[okh] = g(W[H[okh]], 6, 1) == 1
        add('third bookings', th.sum()); add('third bookings whose partner does not report', (~ch).sum())
        for nm, sel in (('all third bookings', np.ones(len(ch), bool)), ('third bookings with three reporting homes', ch)):
            zz = sel & (g(wt, 18, 1) == 1)
            add(nm + ' · axis Z, lower', (zz & (g(wt, 19, 1) == 0)).sum()); add(nm + ' · axis Z, upper', (zz & (g(wt, 19, 1) == 1)).sum())
        TB['third_settled'] += np.bincount(g(wb[ch], 2, 3).astype(int), minlength=3)[:3]
        e = ch & (g(wb, 2, 3) == 0); we = wt[e]
        fa = g(we, 17, 1) == 1; lo = g(we, 9, 3) == 0; h2 = (we & 3) == 2
        grp = np.where(~fa, np.where(lo, 0, 1), np.where(h2, np.where(lo, 3, 4), np.where(lo, 5, 2)))
        TB['groups'] += np.bincount(grp, minlength=6)
    if (start // CH) % 8 == 0: say('pass B row', start + n, 'bad', bad)
out['pass_B'] = {k: v.tolist() for k, v in TB.items()}; out['counts'] = cnt; out['rules'] = read_on; out['violations'] = bad
if LIMIT == N:
    out['bytes_read_equal_the_manifest'] = {name: h.hexdigest() == listed('material/' + name) for name, h in digests.items()}
    assert all(out['bytes_read_equal_the_manifest'].values()), out['bytes_read_equal_the_manifest']
OUT.write_text(json.dumps(out, indent=1) + '\n')
say('done', bad)
