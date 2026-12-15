#!/usr/bin/env python3
"""Does the flight of the quantum depend on the supplied joint step?

Two kinds of extra term vanish where the registered release is defined (trees, no closed face) and where the declared
field step is defined (matter held), so neither limit excludes them. The registered booked exchange does exclude both: it
writes on its own contact only and has no price per home. The runs show how far the signal depends on the joint step.

  loop  each exchange also writes a circulation around a face that touches one end of its contact but does not contain
        it, with opposite signs for the two directions (the exchange is dressed by that face's flux);
  site  a lower on the middle home of a group gains an extra phase per count from its closed faces.

    variants.py REGION.npz OUT RESULT.json --receiver 0 [--T 200]
"""
import argparse, json, math, time
from pathlib import Path
import numpy as np
import scipy.sparse as sp
import flight as fl
import qlight as q


class LoopKrylov(fl.Krylov):
    size = 0.0                                                        # circulation written per exchange, thirds of e

    def __init__(self, ch, seams, m, keep_basis=False):
        B = (ch.C @ sp.diags(1 / np.sqrt(ch.area))).tocsr()
        C, Ct = ch.C.tocsr(), ch.C.T.tocsr()
        self.faces = {}
        start = [np.asarray(B[[int(s)]].todense()).ravel() for s in seams]
        for s in seams:
            own = set(C[int(s)].indices)
            ends = {int(ch.a[s]), int(ch.b[s])}
            near = []
            for e in np.flatnonzero(np.isin(ch.a, list(ends)) | np.isin(ch.b, list(ends))):
                near += [int(f) for f in C[int(e)].indices if f not in own]
            f = min(near)                                             # one face at an end of the contact, not containing it
            self.faces[int(s)] = f
            start.append(np.asarray((B.T @ C[:, f].toarray())).ravel())
        # block Krylov space of contacts and loops
        S = (B.T @ B).tocsr()
        t = np.array(start).T
        last, r = np.linalg.qr(t)
        last = last[:, np.abs(np.diag(r)) > 1e-10]
        Q = np.empty((t.shape[0], last.shape[1] * (m + 1)), order="F")
        k = last.shape[1]
        Q[:, :k] = last
        for _ in range(m):
            W = S @ last
            for _ in range(2):
                W = W - Q[:, :k] @ (Q[:, :k].T @ W)
            U, sv, _ = np.linalg.svd(W, full_matrices=False)
            last = U[:, sv > 1e-10]
            if not last.shape[1]:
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
        n = len(seams)
        self.row = {int(s): R[i] for i, s in enumerate(seams)}
        self.loop = {int(s): R[n + i] for i, s in enumerate(seams)}
        self.basis = Q @ Y if keep_basis else None
        self.dimension = Q.shape[1]

    def beta(self, e, delta):
        r = delta * self.row[int(e)] + (self.size * delta / 3) * self.loop[int(e)]
        return r / self.w * (self.Omega - 1j * self.h * self.w / 2) / np.sqrt(2 * self.kappa * self.Omega)


def with_site(eta, far):
    """Adds eta per count to every word with a group's lower at its middle home, through one unused far contact per group."""
    plain = q.Engine.__init__

    def init(self, *a, **k):
        plain(self, *a, **k)
        for i, w in enumerate(self.words):
            E = self.EL[i].copy()
            for si, p in enumerate(w):
                if p == self.stations[si].m // 2:
                    c = far[si]
                    E[c] = math.copysign(math.sqrt(E[c] ** 2 + q.PHASE_DEN * eta), E[c] if E[c] else 1.0)
            self.EL[i] = E
        self.cphase = np.array([np.exp(-1j * float(E @ E) / q.PHASE_DEN) for E in self.EL])
    return init


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("region"); ap.add_argument("out"); ap.add_argument("result")
    ap.add_argument("--receiver", type=int, default=0); ap.add_argument("--T", type=int, default=200); ap.add_argument("--m", type=int, default=140)
    ap.add_argument("--only", nargs="*")
    a = ap.parse_args()
    ch = fl.Patch(a.region)
    co = fl.Coulomb(ch)
    c = json.loads((Path(a.out) / "aim.json").read_text())
    row = {int(k): i for i, k in enumerate(ch.keys)}

    def station(d):
        st = q.Station(ch, [row[h] for h in d["homes"]], "S")
        st.word0 = d["homes"].index(d["lower_at"])
        return st
    S, R = station(c["source"]), station(c["receivers"][a.receiver])
    far = np.argsort(-np.hypot(*ch.xy[ch.a].T))[:2]                   # two contacts at the rim, read by no group
    cases = {"joint step of the study": (0.0, 0.0), "loop +.9": (.9, 0.0), "loop -.9": (-.9, 0.0), "loop +1.8": (1.8, 0.0), "loop -1.8": (-1.8, 0.0),
             "site +.1": (0.0, .1), "site +.3": (0.0, .3)}
    plain, kry = q.Engine.__init__, fl.Krylov
    res = Path(a.result)
    old = json.loads(res.read_text()) if res.exists() else {}
    for name, (loop, site) in cases.items():
        if a.only and name not in a.only:
            continue
        t0 = time.time()
        LoopKrylov.size = loop
        fl.Krylov = LoopKrylov if loop else kry
        q.Engine.__init__ = with_site(site, far) if site else plain
        try:
            run = fl.Run(ch, co, [S, R], 2, a.T, a.m, fl.outside(ch, [S, R]))
            line = [[lv["line"], lv["line_hi"]] for lv in run.levels]
            rec = {}
            for p in "ul":
                psi = run.prepare([p, "l"])
                out = []
                for n in range(1, a.T + 1):
                    psi = run.count(psi, n)
                    if n % 10 == 0:
                        x = run.read(psi, n)
                        k = sum(x["quanta"])
                        out.append((x["st"][0]["u"] / k, x["st"][1]["u"] / k, x["quanta"][1] / k))
                rec[p] = np.array(out)
            D = rec["u"] - rec["l"]
            old[name] = dict(receiver=a.receiver, lines=line, n=list(range(10, a.T + 1, 10)), rise=D[:, 1].tolist(), source_upper=rec["u"][:, 0].tolist(), one_quantum=rec["u"][:, 2].tolist(),
                             largest=float(D[:, 1].max()), at=int(10 * (D[:, 1].argmax() + 1)), loop=loop, site=site)
            print(name, "lines", np.round(line, 3).tolist(), "largest %.4f at %d" % (old[name]["largest"], old[name]["at"]), "one quantum %.3f" % rec["u"][-1, 2], round(time.time() - t0), "s", flush=True)
        except ValueError as e:
            old[name] = dict(receiver=a.receiver, loop=loop, site=site, error=str(e))
            print(name, "no two lines in the band:", e, flush=True)
        res.write_text(json.dumps(old, indent=1))
    q.Engine.__init__ = plain


if __name__ == "__main__":
    main()
