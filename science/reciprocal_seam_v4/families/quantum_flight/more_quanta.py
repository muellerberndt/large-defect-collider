#!/usr/bin/env python3
"""The runs of settled_rest.py with three or four quanta. Same steps, with the field states sorted by their number of quanta.

Kept are every state with at most three quanta and every state with four quanta in the K4 strongest patterns. The set is closed
under removing a quantum, so the products of truncated creation parts are the truncated products, as in flight.py.

    more_quanta.py REGION.npz OUT --receiver I --arm released|held --link full|static|none [--K4 100 --T 240]

--K4 0 keeps three quanta and writes the file that evaluate_settled.py reads. check_more_quanta.py compares both programs.
"""
import argparse, hashlib, json, math, time
from pathlib import Path
import numpy as np
import numba as nb
import flight as fl
import qlight as q                                                   # found through flight.py
from settled_rest import statics_apart

KMAX = 400
T2 = np.array([math.comb(x + 1, 2) for x in range(KMAX)], dtype=np.int64)
T3 = np.array([math.comb(x + 2, 3) for x in range(KMAX)], dtype=np.int64)
T4 = np.array([math.comb(x + 3, 4) for x in range(KMAX)], dtype=np.int64)
SQ = np.sqrt(np.arange(6.0))
# A state with the sorted patterns a <= b <= c <= d has the index T4[d] + T3[c] + T2[b] + a among the states with four quanta.


@nb.njit
def tuples(n, count, K):
    t = np.empty((count, n), dtype=np.int16)
    i = 0
    if n == 2:
        for b in range(K):
            for a in range(b + 1):
                t[i, 0], t[i, 1] = a, b
                i += 1
    elif n == 3:
        for c in range(K):
            for b in range(c + 1):
                for a in range(b + 1):
                    t[i, 0], t[i, 1], t[i, 2] = a, b, c
                    i += 1
    else:
        for d in range(K):
            for c in range(d + 1):
                for b in range(c + 1):
                    for a in range(b + 1):
                        t[i, 0], t[i, 1], t[i, 2], t[i, 3] = a, b, c, d
                        i += 1
    return t


# ---------------------------------------------------------------- creation: states with n quanta from states with n - 1
@nb.njit
def up1(v, x, y, s):
    for a in range(y.shape[0]):
        for m in range(y.shape[1]):
            y[a, m] = v[a] * x[0, m]


@nb.njit(parallel=True)
def up2(v, x, y, s):
    for i in nb.prange(y.shape[0]):
        a, b = s[i, 0], s[i, 1]
        for m in range(y.shape[1]):
            y[i, m] = SQ[2] * v[a] * x[a, m] if a == b else v[a] * x[b, m] + v[b] * x[a, m]


@nb.njit(parallel=True)
def up3(v, x, y, s):
    for i in nb.prange(y.shape[0]):
        a, b, c = s[i, 0], s[i, 1], s[i, 2]
        ia, ib, ic = T2[c] + b, T2[c] + a, T2[b] + a                 # index after removing a, b or c
        fa, fb, fc = v[a], v[b], v[c]
        if a == b and b == c:
            fa, fb, fc = SQ[3] * fa, 0j, 0j
        elif a == b:
            fa, fb = SQ[2] * fa, 0j
        elif b == c:
            fb, fc = SQ[2] * fb, 0j
        for m in range(y.shape[1]):
            y[i, m] = fa * x[ia, m] + fb * x[ib, m] + fc * x[ic, m]


@nb.njit(parallel=True)
def up4(v, x, y, s):
    for i in nb.prange(y.shape[0]):
        a, b, c, d = s[i, 0], s[i, 1], s[i, 2], s[i, 3]
        ia, ib, ic, id_ = T3[d] + T2[c] + b, T3[d] + T2[c] + a, T3[d] + T2[b] + a, T3[c] + T2[b] + a
        fa, fb, fc, fd = v[a], v[b], v[c], v[d]
        if a == b or b == c or c == d:                               # every distinct pattern once, with the root of its count
            fa = SQ[1 + (b == a) + (c == a) + (d == a)] * fa
            fb = 0j if b == a else SQ[1 + (c == b) + (d == b)] * fb
            fc = 0j if c == b else SQ[1 + (d == c)] * fc
            fd = 0j if d == c else fd
        for m in range(y.shape[1]):
            y[i, m] = fa * x[ia, m] + fb * x[ib, m] + fc * x[ic, m] + fd * x[id_, m]


# ---------------------------------------------------------------- annihilation: states with n - 1 quanta from states with n
@nb.njit
def down1(w, x, y, s, K, top):
    for m in range(y.shape[1]):
        t = 0j
        for a in range(K):
            t += w[a] * x[a, m]
        y[0, m] = t


@nb.njit(parallel=True)
def down2(w, x, y, s, K, top):
    for a in nb.prange(K):
        for m in range(y.shape[1]):
            y[a, m] = 0
        for j in range(K):
            i = T2[a] + j if j <= a else T2[j] + a
            f = w[j] * (SQ[2] if j == a else 1.0)
            for m in range(y.shape[1]):
                y[a, m] += f * x[i, m]


@nb.njit(parallel=True)
def down3(w, x, y, s, K, top):
    for r in nb.prange(y.shape[0]):
        a, b = s[r, 0], s[r, 1]
        for m in range(y.shape[1]):
            y[r, m] = 0
        for j in range(K):
            i = T3[b] + T2[a] + j if j <= a else (T3[b] + T2[j] + a if j <= b else T3[j] + T2[b] + a)
            f = w[j] * SQ[1 + (j == a) + (j == b)]
            for m in range(y.shape[1]):
                y[r, m] += f * x[i, m]


@nb.njit(parallel=True)
def down4(w, x, y, s, K, top):
    """K is the number of patterns that may hold a fourth quantum, top the number of states with three quanta in them."""
    for r in nb.prange(y.shape[0]):
        for m in range(y.shape[1]):
            y[r, m] = 0
        if r >= top:
            continue
        a, b, c = s[r, 0], s[r, 1], s[r, 2]
        i = T4[c] + T3[b] + T2[a]
        for j in range(a + 1):
            f = w[j] * (SQ[2 + (a == b) + (a == c)] if j == a else 1.0)
            for m in range(y.shape[1]):
                y[r, m] += f * x[i + j, m]
        i = T4[c] + T3[b] + a
        for j in range(a + 1, b + 1):
            f = w[j] * (SQ[2 + (b == c)] if j == b else 1.0)
            for m in range(y.shape[1]):
                y[r, m] += f * x[i + T2[j], m]
        i = T4[c] + T2[b] + a
        for j in range(b + 1, c + 1):
            f = w[j] * (SQ[2] if j == c else 1.0)
            for m in range(y.shape[1]):
                y[r, m] += f * x[i + T3[j], m]
        i = T3[c] + T2[b] + a
        for j in range(c + 1, K):
            for m in range(y.shape[1]):
                y[r, m] += w[j] * x[i + T4[j], m]


# ---------------------------------------------------------------- vectors
@nb.njit(parallel=True)
def add(y, f, x):
    for i in nb.prange(y.shape[0]):
        for m in range(y.shape[1]):
            y[i, m] += f * x[i, m]


@nb.njit(parallel=True)
def step(t, f, y):
    """t = f t + y"""
    for i in nb.prange(t.shape[0]):
        for m in range(t.shape[1]):
            t[i, m] = f * t[i, m] + y[i, m]


@nb.njit(parallel=True)
def scale_add(t, f, y, g):
    """t = f t + g y, with one factor g per column"""
    for i in nb.prange(t.shape[0]):
        for m in range(t.shape[1]):
            t[i, m] = f * t[i, m] + g[m] * y[i, m]


@nb.njit(parallel=True)
def take(psi, src, y):
    for i in nb.prange(y.shape[0]):
        for m in range(len(src)):
            y[i, m] = psi[i, src[m]]


@nb.njit(parallel=True)
def put(new, dst, f, z):
    for i in nb.prange(z.shape[0]):
        for m in range(len(dst)):
            new[i, dst[m]] += f * z[i, m]


@nb.njit(parallel=True)
def keep(new, psi, stays):
    """new = psi on the words that the contact leaves alone, zero elsewhere"""
    for i in nb.prange(psi.shape[0]):
        for m in range(psi.shape[1]):
            new[i, m] = psi[i, m] if stays[m] else 0j


@nb.njit(parallel=True)
def columns(psi, f):
    """psi times one phase per word"""
    for i in nb.prange(psi.shape[0]):
        for m in range(psi.shape[1]):
            psi[i, m] *= f[m]


@nb.njit(parallel=True)
def weights(psi):
    out = np.zeros(psi.shape[1])
    for m in nb.prange(psi.shape[1]):
        s = 0.0
        for i in range(psi.shape[0]):
            s += psi[i, m].real ** 2 + psi[i, m].imag ** 2
        out[m] = s
    return out


class Space:
    """Field states sorted by the number of quanta. A vector is a list of arrays, one per number."""
    K4 = 100
    UP, DOWN = (None, up1, up2, up3, up4), (None, down1, down2, down3, down4)

    def __init__(self, K, N):
        self.K, self.K4 = K, min(Space.K4, K)
        self.N = 4 if self.K4 else 3
        self.sizes = [1, K, math.comb(K + 1, 2), math.comb(K + 2, 3)] + ([math.comb(self.K4 + 3, 4)] if self.K4 else [])
        self.s = [None, np.arange(K, dtype=np.int16)[:, None], tuples(2, self.sizes[2], K), tuples(3, self.sizes[3], K)] + ([tuples(4, self.sizes[4], self.K4)] if self.K4 else [])
        self.top3 = math.comb(self.K4 + 2, 3) if self.K4 else 0
        self.dim = sum(self.sizes)
        self.nq = np.repeat(np.arange(self.N + 1), self.sizes)

    def zeros(self, M):
        return [np.zeros((n, M), dtype=complex) for n in self.sizes]

    def up(self, n, v, x):
        y = np.empty((self.sizes[n], x.shape[1]), dtype=complex)
        Space.UP[n](v, x, y, self.s[n])
        return y

    def down(self, n, w, x):
        y = np.empty((self.sizes[n - 1], x.shape[1]), dtype=complex)
        Space.DOWN[n](w, x, y, self.s[n - 1], self.K4 if n == 4 else self.K, self.top3)
        return y

    def exp_down(self, b, y):
        """exp(-b^* . b) y"""
        w = np.conj(b)
        out, t = [x.copy() for x in y], y
        for k in range(1, self.N + 1):
            t = [self.down(n, w, t[n]) for n in range(1, len(t))]
            for n, x in enumerate(t):
                add(out[n], (-1.0) ** k / math.factorial(k), x)
        return out

    def exp_up(self, b, z, factor):
        """factor exp(b . b^dag) z, each number of quanta by nested products"""
        out = []
        for n in range(self.N + 1):
            t = z[0] * (factor if n == 0 else 1.0)
            for k in range(1, n + 1):
                f = 1.0 / (n - k + 1)
                t = self.up(k, b, t)
                step(t, f, z[k])
            if n:
                t *= factor
            out.append(t)
        return out

    def contact(self, Y, G, c, beta=None):
        """exp(-|b|^2/2) exp(b . b^dag) :G(c . b^dag + c . b): exp(-b^* . b) Y, as in flight.py"""
        N = self.N
        y = Y if beta is None else self.exp_down(beta, Y)
        w = np.conj(c)
        powers = [y]
        for k in range(N):
            powers.append([self.down(n, w, powers[-1][n]) for n in range(1, len(powers[-1]))])
        fac = [1.0 / math.factorial(k) for k in range(N + 1)]

        def part(p, n):
            """sum_q G[p + q] / q! (c^* . b)^q y on the states with n quanta"""
            t = np.zeros((self.sizes[n], Y[0].shape[1]), dtype=complex)
            for k in range(N - n + 1):
                scale_add(t, 1.0, powers[k][n], G[p + k] * fac[k])
            return t
        z = []
        for n in range(N + 1):
            t = part(n, 0)
            for k in range(1, n + 1):
                f = 1.0 / (n - k + 1)
                t = self.up(k, c, t)
                step(t, f, part(n - k, k))
            z.append(t)
        return z if beta is None else self.exp_up(beta, z, math.exp(-float(np.vdot(beta, beta).real) / 2))


def count(run, psi, n, skip):
    """Count n on psi; same steps as Run.count."""
    eng, f, F = run.eng, run.f, run.F
    t = run.turn(n - 1)
    eg = np.exp(-1j * eng.g)
    for si, st in enumerate(run.st):
        if si in skip:
            continue
        for k in st.layers[(n - 1) % st.period]:
            idle, s, groups = eng.plan(si, k)
            stays = np.zeros(len(eng.words), dtype=np.bool_)
            stays[idle] = True
            new = [np.empty_like(x) for x in psi]
            for a, b in zip(new, psi):
                keep(a, b, stays)
            c = run.proj(f.c(s) * t)
            for dl, src, dst, ga, gb in groups:
                Y = [np.empty((x.shape[0], len(src)), dtype=complex) for x in psi]
                for a, b in zip(psi, Y):
                    take(a, src, b)
                for a, b in zip(new, F.contact(Y, ga, c)):
                    put(a, src, eg, b)
                for a, b in zip(new, F.contact(Y, gb, c, run.proj(f.beta(s, dl) * t))):
                    put(a, dst, eg, b)
            psi = new
    for x in psi:
        columns(x, eng.cphase)
    return psi


def read(run, psi, n):
    w = np.array([weights(x) for x in psi])                           # number of quanta x words
    word = w.sum(axis=0)
    st = []
    for si in range(len(run.st)):
        p = np.zeros(run.st[si].m)
        for i, wd in enumerate(run.eng.words):
            p[wd[si]] += word[i]
        st.append(dict(p=[float(x) for x in p]))
    return dict(n=n, quanta=[float(x) for x in w.sum(axis=1)], st=st)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("region"); ap.add_argument("out")
    ap.add_argument("--receiver", type=int, required=True); ap.add_argument("--arm", choices=["released", "held"], required=True)
    ap.add_argument("--link", choices=["full", "static", "none"], default="full")
    ap.add_argument("--K4", type=int, default=100); ap.add_argument("--T", type=int, default=240); ap.add_argument("--m", type=int, default=230)
    a = ap.parse_args()
    t0 = time.time()
    out = Path(a.out)
    ch = fl.Patch(a.region)
    co = fl.Coulomb(ch)
    c = json.loads((out / "aim.json").read_text())
    assert c["patch_sha256"] == ch.meta["patch_sha256"]
    row = {int(k): i for i, k in enumerate(ch.keys)}

    def station(d):
        st = q.Station(ch, [row[h] for h in d["homes"]], "S")
        st.word0 = d["homes"].index(d["lower_at"])
        return st
    pair = [station(c["source"]), station(c["receivers"][a.receiver])]
    start = (pair[0].word0, pair[1].word0)
    if a.link == "static":
        fl.cut_statics = lambda eng: eng.EL                           # keep the full static field in the run with two copies
    if a.link == "none":
        fl.cut_statics = lambda eng: statics_apart(eng, start)
    Space.K4, fl.Fast = a.K4, Space
    N = 4 if a.K4 else 3
    run = fl.Run(ch, co, pair, N, a.T, a.m, fl.outside(ch, pair), cut=a.link != "full")
    eng, F = run.eng, run.F
    psi = F.zeros(len(eng.words))
    psi[0][0, eng.widx[start]] = 1                                    # the vacuum around the settled charges
    skip = (0,) if a.arm == "held" else ()
    recs = [read(run, psi, 0)]
    for n in range(1, a.T + 1):
        psi = count(run, psi, n, skip)
        recs.append(read(run, psi, n))
        if n in (1, 2, 5, 10) or n % 40 == 0:
            print(a.arm, a.link, "receiver", a.receiver, "count", n, "kept %.3f" % sum(recs[-1]["quanta"]), "%.0f s" % (time.time() - t0), flush=True)
    name = f"settled_{a.arm}_{a.link}_N{N}_T{a.T}_r{a.receiver}" + (f"_K{a.K4}" if a.K4 else "")
    info = dict(run.info, fourth_quantum_in=F.K4)
    (out / (name + ".json")).write_text(json.dumps(dict(**ch.meta, arm=a.arm, link=a.link, N=N, K4=a.K4, T=a.T, m=a.m, receiver=a.receiver, info=info, records=recs,
                                                        script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), seconds=round(time.time() - t0, 1))))
    print(name, info, round(time.time() - t0, 1), "s", flush=True)


if __name__ == "__main__":
    main()
