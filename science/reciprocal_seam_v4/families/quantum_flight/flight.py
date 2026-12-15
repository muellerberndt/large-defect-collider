#!/usr/bin/env python3
"""One quantum across a region of the Level 202 slice (METHOD.md). Engine of the one_quantum family, with two changes:

* The field of the region (tens of thousands of faces) is represented by the block Krylov space of the contacts of the
  released groups. It reproduces every vacuum correlation of these contacts for the length of the run.
* Between two counts the field evolves freely, so an operator of a contact at count n is the same operator with its
  creation vector turned by exp(i phi n). Over the run these vectors span few dimensions; all other patterns stay in
  the vacuum. The basis keeps every direction above TOL of the largest singular value.

OUT/aim.json, written by aim.py, names the source and the receivers.

    flight.py REGION.npz OUT alone --prep u|l
    flight.py REGION.npz OUT pair  --receiver I --prep u|l [--cut] [--N 3 --T 200]
    flight.py REGION.npz OUT pair  --receiver I --hold 0|1|2            the source's lower held at one home
    flight.py REGION.npz OUT trio  --receiver I --second J --prep u|l [--cut]
"""
import argparse, hashlib, json, math, sys, time
from pathlib import Path
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sla
from scipy.sparse import csgraph

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "one_quantum"))
import qlight as q            # noqa: E402
import one_quantum as oq      # noqa: E402

TOL = 1e-4


# ------------------------------------------------------------------------------------------------ patch
class Patch:
    """Adapter: the attributes the engine asks of a chart."""

    def __init__(self, path):
        z = np.load(path, allow_pickle=False)
        self.meta = dict(window=str(z["window"]), rings=int(z["rings"]), manifest=str(z["manifest"]), fingerprint=str(z["fingerprint"]),
                         patch_sha256=hashlib.sha256(Path(path).read_bytes()).hexdigest())
        self.keys, self.load, self.charge, self.xy = z["keys"], z["load"], z["charge"].astype(int), z["xy"]
        self.V = len(self.keys)
        self.owners = np.arange(self.V)
        self.oidx = np.arange(self.V)
        self.a, self.b = z["a"], z["b"]
        self.S = len(self.a)
        self.priority = z["priority"]
        self.F = len(z["corners"])
        self.area = z["corners"] / 6.0
        self.C = sp.csr_matrix((z["Cv"].astype(float), (z["Cr"], z["Cc"])), shape=(self.S, self.F))
        self.face_xy, self.face_ring = z["face_xy"], z["face_ring"]
        self.bridge = np.diff(self.C.indptr) < 2                    # one patch face or none: a bridge or the rim
        self.seam_index = {(int(x), int(y)): s for s, (x, y) in enumerate(zip(self.a, self.b))}
        self.G = sp.csr_matrix((np.r_[np.ones(self.S), -np.ones(self.S)],
                                (np.r_[np.arange(self.S), np.arange(self.S)], np.r_[self.a, self.b])), shape=(self.S, self.V))


class Coulomb:
    """Field without circulation for given charges, component by component, with the rim closed."""

    def __init__(self, ch):
        self.ch = ch
        L = (ch.G.T @ ch.G).tocsc()
        self.ncomp, self.comp = csgraph.connected_components(L, directed=False)
        first = np.array([np.flatnonzero(self.comp == c)[0] for c in range(self.ncomp)])
        self.keep = np.setdiff1d(np.arange(ch.V), first)
        self.lu = sla.splu(L[self.keep][:, self.keep].tocsc())
        self.size = np.bincount(self.comp)

    def solve(self, rho):
        phi = np.zeros(self.ch.V)
        phi[self.keep] = self.lu.solve(rho[self.keep])
        return self.ch.G @ phi

    def neutral(self, rho):
        return rho - (np.bincount(self.comp, rho) / self.size)[self.comp]

    def field(self, charge_by_owner):
        if isinstance(charge_by_owner, Charges):
            rho = charge_by_owner.rho
        else:
            rho = np.zeros(self.ch.V)
            for o, c in charge_by_owner.items():
                rho[o] += c
        return self.solve(self.neutral(rho))


class Charges(dict):
    """Outside charges as one array; the engine only copies it and adds the lowers of the released groups."""

    def __init__(self, rho):
        super().__init__()
        self.rho = rho.copy()

    def get(self, o, d=0):
        return self.rho[o]

    def __setitem__(self, o, v):
        self.rho[o] = v


_plain = q.static_charges


def static_charges(stations, positions, comp):
    if Run.outside is None:
        return _plain(stations, positions, comp)
    chg = Charges(Run.outside.rho)
    for st, p in zip(stations, positions):
        chg[st.homes[p]] = chg.get(st.homes[p]) + q.CHARGE[5]
    return chg


q.static_charges = static_charges


def outside(ch, stations):
    """Archived settled charges of all homes of the patch that are not released."""
    rho = ch.charge.astype(float).copy()
    for s in stations:
        rho[list(s.homes)] = 0.0
    return Charges(rho)


# ------------------------------------------------------------------------------------------------ field
class Krylov:
    """Modes of the declared step in the block Krylov space of given contacts (same attributes as qlight.Field)."""

    def __init__(self, ch, seams, m, keep_basis=False):
        Ah = 1.0 / np.sqrt(ch.area)
        B = (ch.C @ sp.diags(Ah)).tocsr()                                # contacts x faces, C A^-1/2
        S = (B.T @ B).tocsr()
        t = np.asarray(B[list(seams)].todense()).T                       # one start vector per contact
        b = t.shape[1]
        Q = np.empty((t.shape[0], b * (m + 1)), order="F")
        last, _ = np.linalg.qr(t)
        Q[:, :b] = last
        k = b
        for _ in range(m):
            W = S @ last
            for _ in range(2):
                W = W - Q[:, :k] @ (Q[:, :k].T @ W)
            U, sv, _ = np.linalg.svd(W, full_matrices=False)
            last = U[:, sv > 1e-10]
            if last.shape[1] == 0:
                break
            Q[:, k:k + last.shape[1]] = last
            k += last.shape[1]
        Q = Q[:, :k]
        H = Q.T @ (S @ Q)
        w, Y = np.linalg.eigh((H + H.T) / 2)
        ok = w > 1e-12
        self.w, Y = w[ok], Y[:, ok]
        self.h, self.kappa = q.H, q.KAPPA
        self.Omega = np.sqrt(self.w * (1 - self.h ** 2 * self.w / 4))
        self.phi = 2 * np.arcsin(self.h * np.sqrt(self.w) / 2)
        self.K = len(self.w)
        R = (t.T @ Q) @ Y
        self.row = {int(s): R[i] for i, s in enumerate(seams)}
        self.basis = Q @ Y if keep_basis else None                       # faces x modes
        self.dimension = Q.shape[1]

    def c(self, e):
        return self.row[int(e)] * np.sqrt(self.kappa / (2 * self.Omega))

    def beta(self, e, delta):
        return delta * self.row[int(e)] / self.w * (self.Omega - 1j * self.h * self.w / 2) / np.sqrt(2 * self.kappa * self.Omega)


class Twin:
    """The cut control: every group has its own copy of the field, so nothing can pass between the groups."""

    def __init__(self, f, stations):
        n = len(stations)
        self.w, self.Omega, self.phi = np.tile(f.w, n), np.tile(f.Omega, n), np.tile(f.phi, n)
        self.h, self.kappa, self.K, self.dimension, self.basis = f.h, f.kappa, n * f.K, f.dimension, None
        self.row = {}
        for i, st in enumerate(stations):
            for s in st.seams:
                r = np.zeros(n * f.K)
                r[i * f.K:(i + 1) * f.K] = f.row[int(s)]
                self.row[int(s)] = r

    c, beta = Krylov.c, Krylov.beta


def cut_statics(eng):
    """The static field and its energy without the part that links the groups (the others at their middle homes)."""
    mid = tuple(s.m // 2 for s in eng.stations)
    base = eng.EL[eng.widx[mid]]
    alone = lambda i, p: eng.EL[eng.widx[mid[:i] + (p,) + mid[i + 1:]]]
    EL, en = [], []
    for w in eng.words:
        E = base.copy()
        e = float(base @ base)
        for i, p in enumerate(w):
            x = alone(i, p)
            E[eng.stations[i].seams] = x[eng.stations[i].seams]
            e += float(x @ x) - float(base @ base)
        EL.append(E)
        en.append(e)
    eng.cphase = np.exp(-1j * np.array(en) / q.PHASE_DEN)
    return EL


class Cutoff:
    def __init__(self, N):
        self.N = N

    def phases(self, phi):
        return None


class Fast:
    """Fock space of K modes and at most N quanta; sparse patterns are built once, their values per vector."""

    def __init__(self, K, N):
        base = q.Fock(K, N)
        self.K, self.N, self.dim, self.nq = K, N, base.dim, base.nq
        r, c, self.m, self.v = base._r, base._c, base._m, base._v
        tag = np.arange(1, len(r) + 1)
        A = sp.csr_matrix((tag, (r, c)), shape=(self.dim, self.dim))
        B = sp.csr_matrix((tag, (c, r)), shape=(self.dim, self.dim))
        self.A, self.B = (A.indices, A.indptr, A.data - 1), (B.indices, B.indptr, B.data - 1)

    def low(self, vec):
        ind, ptr, p = self.A
        return sp.csr_matrix((np.conj(vec)[self.m[p]] * self.v[p], ind, ptr), shape=(self.dim, self.dim), copy=False)

    def up(self, vec):
        ind, ptr, p = self.B
        return sp.csr_matrix((np.asarray(vec)[self.m[p]] * self.v[p], ind, ptr), shape=(self.dim, self.dim), copy=False)


class Op(q.SeamOps):
    """Normal-ordered operator of one contact with complex creation vectors c (reading) and beta (write)."""

    def __init__(self, F, c, beta):
        self.N = F.N
        self.Lc, self.Rc = F.low(c), F.up(c)
        if beta is None:
            self.Lb = self.Rb = None
            self.E = 1.0
        else:
            self.Lb, self.Rb = F.low(beta), F.up(beta)
            self.E = math.exp(-float(np.vdot(beta, beta).real) / 2)


def displace(F, beta, Y):
    """P D(beta) P on a block of field vectors (columns)."""
    N = F.N
    Lb, Rb = F.low(beta), F.up(beta)
    y, t = Y.copy(), Y
    for n in range(1, N + 1):
        t = Lb @ t * (-1.0 / n)
        y = y + t
    z, t = y.copy(), y
    for n in range(1, N + 1):
        t = Rb @ t * (1.0 / n)
        z = z + t
    return z * math.exp(-float(np.vdot(beta, beta).real) / 2)


# ------------------------------------------------------------------------------------------------ run
class Run:
    outside = None                                                        # charges outside the released groups

    def __init__(self, ch, co, stations, N, T, m, comp, keep_basis=False, tol=TOL, cut=False):
        self.ch, self.st, self.N, self.T = ch, stations, N, T
        Run.outside = comp if isinstance(comp, Charges) else None
        seams = [s for st in stations for s in st.seams]
        f = Krylov(ch, seams, m, keep_basis)
        f = self.f = Twin(f, stations) if cut else f
        self.eng = eng = q.Engine(ch, f, Cutoff(N), stations, comp, coulomb=co)
        self.levels = [oq.station_levels(eng, si) for si in range(len(stations))]
        if cut:
            eng.EL = cut_statics(eng)
        self.turn = lambda n: np.exp(1j * f.phi * n)
        cols = []
        for n in range(T + 1):
            t = self.turn(n)
            for s in seams:
                cols.append(f.c(s) * t)
                cols.append(f.beta(s, 3) * t)
        U, sv, _ = np.linalg.svd(np.array(cols).T, full_matrices=False)
        self.Vb = U[:, sv > tol * sv[0]]
        self.F = Fast(self.Vb.shape[1], N)
        self.proj = lambda x: self.Vb.conj().T @ x
        self.info = dict(krylov=int(f.dimension), patterns=int(self.Vb.shape[1]), fock=int(self.F.dim), smallest_kept=float(sv[self.Vb.shape[1] - 1] / sv[0]))

    def prepare(self, preps):
        eng, F = self.eng, self.F
        amps = oq.prep_vectors(self.levels, preps)
        vac = np.zeros((F.dim, 1), dtype=complex)
        vac[0] = 1
        psi = np.zeros((len(eng.words), F.dim), dtype=complex)
        for i, w in enumerate(eng.words):
            amp = np.prod([a[p] for a, p in zip(amps, w)])
            beta = self.proj(sum(eng.gamma[s][p] for s, p in enumerate(w)))
            psi[i] = amp * displace(F, beta, vac)[:, 0]
        return psi

    def count(self, psi, n, skip=()):
        """Count n. Stations in `skip` are held."""
        eng, f, F = self.eng, self.f, self.F
        t = self.turn(n - 1)
        eg = np.exp(-1j * eng.g)
        for si, st in enumerate(self.st):
            if si in skip:
                continue
            for k in st.layers[(n - 1) % st.period]:
                idle, s, groups = eng.plan(si, k)
                new = np.zeros_like(psi)
                if len(idle):
                    new[idle] = psi[idle]
                c = self.proj(f.c(s) * t)
                stay = Op(F, c, None)
                for dl, src, dst, ga, gb in groups:
                    hop = Op(F, c, self.proj(f.beta(s, dl) * t))
                    Y = psi[src].T
                    new[src] += (eg * stay.apply(Y, ga)).T
                    new[dst] += (eg * hop.apply(Y, gb)).T
                psi = new
        return psi * eng.cphase[:, None]

    def rho(self, psi, si, n):
        eng = self.eng
        m = self.st[si].m
        rows = q._rows(eng.words, [si])
        R = np.zeros((m, m), dtype=complex)
        t = self.turn(n)
        for p in range(m):
            R[p, p] = np.sum(np.abs(psi[rows[(p,)]]) ** 2)
        for p in range(m):
            for p2 in range(p + 1, m):
                Z = displace(self.F, self.proj((eng.gamma[si][p] - eng.gamma[si][p2]) * t), psi[rows[(p2,)]].T)
                R[p, p2] = np.sum(np.conj(psi[rows[(p,)]]).T * Z)
                R[p2, p] = np.conj(R[p, p2])
        return R.T

    def read(self, psi, n, levels=True):
        w = np.abs(psi) ** 2
        tot = w.sum(axis=0)
        rec = dict(n=n, quanta=[float(tot[self.F.nq == k].sum()) for k in range(self.N + 1)], st=[])
        for si, lv in enumerate(self.levels):
            if levels:
                r = self.rho(psi, si, n)
                V = lv["Vs"][n % lv["period"]]
                pops = np.real(np.einsum("pi,pq,qi->i", np.conj(V), r, V))
                rec["st"].append(dict(p=[float(x) for x in np.real(np.diag(r))], **{k: float(pops[i]) for k, i in lv["idx"].items()}))
            else:
                x = np.zeros(self.st[si].m)
                for i, wd in enumerate(self.eng.words):
                    x[wd[si]] += w[i].sum()
                rec["st"].append(dict(p=[float(y) for y in x]))
        return rec

    def joint(self, psi, sis, n):
        """Chance that all stations in sis read their upper level at count n (the others traced)."""
        eng, t = self.eng, self.turn(n)
        vs = [self.levels[s]["Vs"][n % self.levels[s]["period"]][:, self.levels[s]["idx"]["u"]] for s in sis]
        rows = q._rows(eng.words, sis)
        combos = sorted(rows)
        total = 0.0
        for x, c1 in enumerate(combos):
            for c2 in combos[x:]:
                w = np.prod([v[p1] * np.conj(v[p2]) for v, p1, p2 in zip(vs, c1, c2)])
                if c1 == c2:
                    total += float(np.real(w)) * float((np.abs(psi[rows[c1]]) ** 2).sum())
                    continue
                beta = sum(eng.gamma[s][p1] - eng.gamma[s][p2] for s, p1, p2 in zip(sis, c1, c2))
                Z = displace(self.F, self.proj(beta * t), psi[rows[c2]].T)
                total += 2 * float(np.real(w * np.sum(np.conj(psi[rows[c1]]).T * Z)))
        return total

    def where(self, psi, n, edges):
        """Chance of exactly one quantum by distance of its face from the source group (a diagnostic, read by no observer)."""
        one = psi[:, 1:1 + self.F.K]                                      # words x patterns
        chi = self.f.basis @ ((self.Vb * self.turn(-n)[:, None]) @ one.T)  # faces x words
        p = (np.abs(chi) ** 2).sum(axis=1)
        mid = self.ch.xy[self.st[0].homes[1]]
        d = np.hypot(*(self.ch.face_xy - mid).T)
        h, _ = np.histogram(d, bins=edges, weights=p)
        return dict(n=n, total=float(p.sum()), mean=float((p * d).sum() / p.sum()), shells=[float(x) for x in h])


# ------------------------------------------------------------------------------------------------ groups
def natural_groups(ch, reach):
    """Archived groups: three homes in a row on two contacts between two faces each, one lower single and two homes
    with the same neutral label, the middle home within `reach` face spacings of the centre."""
    nb = [[] for _ in range(ch.V)]
    for s in np.flatnonzero(~ch.bridge):
        nb[ch.a[s]].append(int(ch.b[s]))
        nb[ch.b[s]].append(int(ch.a[s]))
    out = []
    low = (ch.load == 1) & (ch.charge == -3)
    neutral = np.where(ch.load == 0, 1, np.where((ch.load == 1) & (ch.charge == 0), 2, 0))
    for y in np.flatnonzero(np.hypot(*ch.xy.T) <= reach):
        for i, x in enumerate(sorted(nb[y])):
            for z in sorted(nb[y])[i + 1:]:
                h = (x, int(y), z)
                l = [k for k in range(3) if low[h[k]]]
                r = [neutral[h[k]] for k in range(3) if not low[h[k]]]
                if len(l) != 1 or r[0] == 0 or r[0] != r[1]:
                    continue
                try:
                    st = q.Station(ch, h, "S")
                except ValueError:
                    continue
                st.word0, st.neutral = l[0], "vacancy" if r[0] == 1 else "upper"
                out.append(st)
    return out


class Small:
    """A station on the two entries of a short field vector (for the lines of many groups)."""

    def __init__(self, st):
        self.homes, self.contacts, self.signs, self.layers, self.period, self.m = st.homes, st.contacts, st.signs, st.layers, st.period, st.m
        self.seams = [0, 1]


def hops_between(ch, st, others):
    """Is any home of another group the same as, or a contact away from, a home of st?"""
    near = set(st.homes)
    for h in st.homes:
        near |= set(int(x) for x in ch.b[ch.a == h]) | set(int(x) for x in ch.a[ch.b == h])
    return [bool(near & set(o.homes)) for o in others]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("region"); ap.add_argument("out"); ap.add_argument("job", choices=["alone", "pair", "trio"])
    ap.add_argument("--receiver", type=int); ap.add_argument("--second", type=int); ap.add_argument("--prep", choices=["u", "l"], default="l")
    ap.add_argument("--N", type=int, default=2); ap.add_argument("--T", type=int, default=360); ap.add_argument("--m", type=int, default=230)
    ap.add_argument("--every", type=int, default=4); ap.add_argument("--tol", type=float, default=TOL)
    ap.add_argument("--hold", type=int, choices=[0, 1, 2]); ap.add_argument("--cut", action="store_true")
    a = ap.parse_args()
    t0 = time.time()
    out = Path(a.out)
    ch = Patch(a.region)
    co = Coulomb(ch)
    c = json.loads((out / "aim.json").read_text())
    assert c["patch_sha256"] == ch.meta["patch_sha256"]
    row = {int(k): i for i, k in enumerate(ch.keys)}

    def station(d):
        st = q.Station(ch, [row[h] for h in d["homes"]], "S")
        st.word0 = d["homes"].index(d["lower_at"])
        return st
    stations = [station(c["source"])] + [station(c["receivers"][i]) for i in (a.receiver, a.second) if i is not None and a.job != "alone"]
    run = Run(ch, co, stations, a.N, a.T, a.m, outside(ch, stations), keep_basis=a.job == "alone", tol=a.tol, cut=a.cut)
    psi = run.prepare([a.prep] + ["l"] * (len(stations) - 1))
    skip = ()
    if a.hold is not None:                                                # static control: the source sits at one home
        skip = (0,)
        lv = run.levels[-1]
        psi = np.zeros((len(run.eng.words), run.F.dim), dtype=complex)
        vac = np.zeros((run.F.dim, 1), dtype=complex); vac[0] = 1
        amp = lv["V"][:, lv["idx"]["l"]]
        for p in range(3):
            psi[run.eng.widx[(a.hold, p)]] = amp[p] * displace(run.F, run.proj(run.eng.gamma[1][p]), vac)[:, 0]
    recs = [run.read(psi, 0)]
    edges = list(range(0, 154, 4))
    spread, both = [], []
    for n in range(1, a.T + 1):
        psi = run.count(psi, n, skip)
        recs.append(run.read(psi, n, levels=n % a.every == 0))
        if a.job == "alone" and n % 20 == 0:
            spread.append(run.where(psi, n, edges))
        if a.job == "trio" and n % 20 == 0:
            both.append(dict(n=n, both=run.joint(psi, [1, 2], n)))
    name = f"{a.job}_{a.prep}_N{a.N}_T{a.T}" + (f"_r{a.receiver}" if a.job in ("pair", "trio") else "") + (f"_r{a.second}" if a.job == "trio" else "") + (f"_hold{a.hold}" if a.hold is not None else "") + (f"_m{a.m}" if a.m != 230 else "") + ("_cut" if a.cut else "")
    (out / (name + ".json")).write_text(json.dumps(dict(**ch.meta, job=a.job, prep=a.prep, N=a.N, T=a.T, m=a.m, tol=a.tol, hold=a.hold, cut=a.cut, receiver=a.receiver,
                                                        lines=[lv["line"] for lv in run.levels], info=run.info, records=recs, edges=edges, spread=spread, both=both,
                                                        script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), seconds=round(time.time() - t0, 1))))
    print(name, run.info, round(time.time() - t0, 1), "s", flush=True)


if __name__ == "__main__":
    main()
