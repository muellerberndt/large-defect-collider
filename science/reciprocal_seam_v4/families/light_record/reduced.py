#!/usr/bin/env python3
"""The runs of light_record.py with only the field patterns that the released groups can touch.

    reduced.py ARCHIVE OUT both  --level L --N N --pair I J --horizon T
    reduced.py ARCHIVE OUT alone --level L --N N --group I  --horizon T

Between two counts the field evolves freely, so every operator of a contact at count n is the same operator with its
creation vector turned by exp(i phi (n - 1)). Over T counts these vectors span far fewer dimensions than the field has.
All other patterns stay in the vacuum, so the evolution in the space of at most N quanta is the same one. The basis keeps
every direction above --tol of the largest singular value.
"""
import argparse, hashlib, json, math, sys, time
from pathlib import Path
import numpy as np
import scipy.sparse as sp

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "one_quantum")]
import qlight as q             # noqa: E402
import one_quantum as oq       # noqa: E402
import light_record as lr      # noqa: E402

class Cutoff:
    """Stands in for the Fock space where the engine only asks for the cutoff."""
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
        """sum_k conj(vec_k) a_k"""
        ind, ptr, p = self.A
        return sp.csr_matrix((np.conj(vec)[self.m[p]] * self.v[p], ind, ptr), shape=(self.dim, self.dim), copy=False)

    def up(self, vec):
        """sum_k vec_k a_k^dagger"""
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


def run(env, stations, N, charge, horizon, tol):
    f = env["f"]
    eng = q.Engine(env["ch"], f, Cutoff(N), stations, lr.outside(env, stations, charge, "archive"), coulomb=env["co"])
    turn = lambda n: np.exp(1j * f.phi * (n - 1))
    active = lambda n: [(si, k) for si, st in enumerate(stations) for k in st.layers[(n - 1) % st.period]]
    cols, used = [], {}
    for n in range(1, horizon + 1):
        for si, k in active(n):
            _, s, groups = eng.plan(si, k)
            cols.append(f.c(s) * turn(n))
            for dl, *_ in groups:
                cols.append(f.beta(s, dl) * turn(n))
    U, sv, _ = np.linalg.svd(np.array(cols).T, full_matrices=False)
    V = U[:, sv > tol * sv[0]]
    F = Fast(V.shape[1], N)
    psi = np.zeros((len(eng.words), F.dim), dtype=complex)
    psi[eng.widx[tuple(s.word0 for s in stations)], 0] = 1

    def record(n):
        w = np.abs(psi) ** 2
        pop, tot = w.sum(axis=1), w.sum(axis=0)
        p = []
        for si, st in enumerate(stations):
            x = np.zeros(st.m)
            for i, wd in enumerate(eng.words):
                x[wd[si]] += pop[i]
            p.append([float(y) for y in x])
        return dict(n=n, p=p, quanta=[float(tot[F.nq == k].sum()) for k in range(N + 1)])

    rec = [record(0)]
    eg = np.exp(-1j * eng.g)
    for n in range(1, horizon + 1):
        for si, k in active(n):
            idle, s, groups = eng.plan(si, k)
            new = np.zeros_like(psi)
            if len(idle):
                new[idle] = psi[idle]
            c = V.conj().T @ (f.c(s) * turn(n))
            stay = Op(F, c, None)
            for dl, src, dst, ga, gb in groups:
                hop = Op(F, c, V.conj().T @ (f.beta(s, dl) * turn(n)))
                Y = psi[src].T
                new[src] += (eg * stay.apply(Y, ga)).T
                new[dst] += (eg * hop.apply(Y, gb)).T
            psi = new
        psi *= eng.cphase[:, None]
        rec.append(record(n))
    return rec, dict(modes_kept=int(V.shape[1]), modes=int(f.K), smallest_kept=float(sv[V.shape[1] - 1] / sv[0]), dim=int(F.dim))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("archive"); ap.add_argument("out"); ap.add_argument("job", choices=["alone", "both"])
    ap.add_argument("--level", type=int, default=3); ap.add_argument("--N", type=int, default=3)
    ap.add_argument("--group", type=int); ap.add_argument("--pair", type=int, nargs=2); ap.add_argument("--horizon", type=int, default=60)
    ap.add_argument("--tol", type=float, default=1e-4)
    a = ap.parse_args()
    t0 = time.time()
    env = oq.environment(a.archive, a.level)
    load, charge = lr.archive_charges(a.archive, a.level)
    G = lr.natural_groups(env, load, charge)
    ids = [a.group] if a.job == "alone" else a.pair
    if a.job == "both":
        assert lr.allowed(env, G[ids[0]], G[ids[1]])
    rec, info = run(env, [G[i] for i in ids], a.N, charge, a.horizon, a.tol)
    out = dict(job=a.job, level=a.level, N=a.N, horizon=a.horizon, tol=a.tol, seed=env["w"]["seed"], manifest_sha256=env["w"]["manifest_sha256"],
               archive_sha256=env["w"]["archive_sha256"], ref="archive", script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
               **({"group": ids[0]} if a.job == "alone" else {"pair": ids, "ring": q.station_ring(env["ch"], G[ids[0]], G[ids[1]], env["FD"])}),
               basis=info, records=rec, seconds=round(time.time() - t0, 1))
    name = f"red_{a.job}_L{a.level}_N{a.N}_T{a.horizon}_" + "_".join(map(str, ids))
    Path(a.out).mkdir(parents=True, exist_ok=True)
    (Path(a.out) / (name + ".json")).write_text(json.dumps(out))
    print(name, info, out["seconds"], "s", flush=True)


if __name__ == "__main__":
    main()
