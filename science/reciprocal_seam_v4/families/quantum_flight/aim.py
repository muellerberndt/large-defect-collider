#!/usr/bin/env python3
"""First-order reception map: how strongly, and when, each natural group of a patch can take up the quantum the source
releases. It serves to choose receivers; the published signals come from flight.py.

The source runs alone (u and l). Its one-quantum wave at count n, projected on the source's lower level, meets the
contacts of every other group; the amplitude of the group's step from its lower to its upper level is summed over the
counts with the source's own line shift and width in place of the group's.

    aim.py REGION.npz OUT [--T 360 --m 230 --shells 8 16 24 32 40 --width 1 --per-shell 3]
"""
import argparse, hashlib, json, math, time
from pathlib import Path
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sla
import flight as fl
import qlight as q                                                   # found through flight.py


def group_statics(ch, co, st, E0):
    """Static fields of one group for its three positions: the two contact readings and the full energy."""
    e = st.seams
    P = np.zeros((2, 2))
    for k, s in enumerate(e):
        r = np.zeros(ch.V)
        r[ch.a[s]], r[ch.b[s]] = 1.0, -1.0
        P[:, k] = co.solve(r)[e]
    vec, en, order = {st.word0: np.array(E0[e], float)}, {st.word0: 0.0}, [st.word0]
    for cur in order:
        for nxt in (cur - 1, cur + 1):
            if not 0 <= nxt < 3 or nxt in vec:
                continue
            pair = (st.homes[cur], st.homes[nxt])
            k = next(i for i, c in enumerate(st.contacts) if set(c) == set(pair))
            dl = 3.0 if ch.a[e[k]] == pair[0] else -3.0
            vec[nxt] = vec[cur] + dl * P[:, k]
            en[nxt] = en[cur] + 2 * dl * vec[cur][k] + dl * dl * P[k, k]
            order.append(nxt)
    const = 1e3 + max(float(v @ v) for v in vec.values()) - min(en.values())
    return [np.r_[vec[p], math.sqrt(const + en[p] - float(vec[p] @ vec[p]))] for p in range(3)]


def levels_of(st, EL, band):
    small = fl.Small(st)
    T = q.bare_period(small, EL)
    from scipy.linalg import schur
    Tm, Z = schur(T, output="complex")
    ph = np.angle(np.diag(Tm))
    Vs = [Z]
    for U in q.bare_layers(small, EL)[:-1]:
        Vs.append(U @ Vs[-1])
    ls, _ = q.lines_of(np.diag(np.exp(1j * ph)), st.period, *band)
    if len(ls) != 2 or ls[1][2] != ls[0][1]:
        return None
    return dict(ph=ph, Vs=Vs, u=ls[0][1], l=ls[0][2], line=ls[0][0])


def couplings(st, EL, lv, sig, shift, size):
    """Amplitude of l -> u per unit reading X and write Y at the active contact, for each count of the period."""
    out = []
    P = st.period
    for k0 in range(P):                                              # count n with (n-1) % P = k0
        (k,) = st.layers[k0]
        a, b = st.contacts[k]
        ia, ib = st.homes.index(a), st.homes.index(b)
        Mx, My = np.zeros((3, 3), complex), {3: np.zeros((3, 3), complex), -3: np.zeros((3, 3), complex)}
        for p in (ia, ib):
            other = ib if p == ia else ia
            dl = 3 if ((st.homes[p] == a) == (st.signs[k] == 1)) else -3
            E = EL[p][k]
            Fa = lambda Q: q.contact_amplitudes(q.d_of(E + Q, dl), q.G_RATE)[0]
            Fb = lambda Q: q.contact_amplitudes(q.d_of(E + Q - dl * shift[k], dl), q.G_RATE)[1]
            ga = q.gh_moments(Fa, 0.0, sig[k], 1)
            gb = q.gh_moments(Fb, complex(dl * (shift[k] / 2 + 1j * size[k][1])), sig[k], 1)
            eg = np.exp(-1j * q.G_RATE)
            Mx[p, p] += eg * ga[1]
            Mx[other, p] += eg * gb[1] * math.exp(-9 * size[k][0] / 2)
            My[dl][other, p] -= eg * gb[0] * math.exp(-9 * size[k][0] / 2)
        ph = np.array([np.exp(-1j * float(EL[p] @ EL[p]) / q.PHASE_DEN) for p in range(3)])
        after = lv["Vs"][(k0 + 1) % P][:, lv["u"]] * (np.exp(1j * lv["ph"][lv["u"]]) if k0 + 1 == P else 1)
        before = lv["Vs"][k0][:, lv["l"]]
        bra = np.conj(after) * ph
        out.append((k, bra @ Mx @ before, 3 * bra @ (My[3] - My[-3]) @ before))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("region"); ap.add_argument("out")
    ap.add_argument("--T", type=int, default=360); ap.add_argument("--m", type=int, default=230); ap.add_argument("--N", type=int, default=2)
    ap.add_argument("--shells", type=float, nargs="+", default=[8, 16, 24, 32, 40]); ap.add_argument("--width", type=float, default=1.0)
    ap.add_argument("--per-shell", type=int, default=3)
    a = ap.parse_args()
    t0 = time.time()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    ch = fl.Patch(a.region)
    co = fl.Coulomb(ch)
    S2 = ch.C @ sp.diags(1 / np.sqrt(ch.area))
    wmax = float(sla.eigsh((S2.T @ S2).tocsc(), k=1, return_eigenvectors=False)[0])
    band = (0.0, 2 * math.asin(q.H * math.sqrt(wmax) / 2))
    E0 = co.field(fl.Charges(ch.charge.astype(float)))
    reach = max(max(a.shells) + a.width, 48) + 14
    G = fl.natural_groups(ch, reach)
    stat = [group_statics(ch, co, g, E0) for g in G]
    lev = [levels_of(g, E, band) for g, E in zip(G, stat)]
    near = sorted((float(np.hypot(*ch.xy[g.homes[1]])), int(ch.keys[g.homes[1]]), i) for i, g in enumerate(G) if lev[i])
    src = near[0][2]
    S = G[src]
    print("groups", len(G), "source", [int(ch.keys[h]) for h in S.homes], round(time.time() - t0), "s", flush=True)

    # ---- the source alone
    st = q.Station(ch, S.homes, "S"); st.word0 = S.word0
    run = fl.Run(ch, co, [st], a.N, a.T, a.m, fl.outside(ch, [st]), keep_basis=True)
    lv = run.levels[0]
    P = lv["period"]
    f = run.f
    psi = {p: run.prepare([p]) for p in "ul"}
    amp = {"u": [], "l": []}
    wave = np.zeros((a.T + 1, f.K), complex)                          # one quantum with the source lower, free phases removed
    for n in range(a.T + 1):
        if n:
            for p in "ul":
                psi[p] = run.count(psi[p], n)
        for p in "ul":
            v = lv["Vs"][n % P][:, lv["idx"][p]] * np.exp(1j * lv["ph"][lv["idx"][p]] * (n // P))
            amp[p].append(complex(np.vdot(v, psi[p][:, 0])))
        v = lv["Vs"][n % P][:, lv["idx"]["l"]] * np.exp(1j * lv["ph"][lv["idx"]["l"]] * (n // P))
        w = np.conj(v) @ psi["u"][:, 1:1 + run.F.K]
        wave[n] = run.Vb @ w * np.conj(amp["l"][n]) / abs(amp["l"][n])
    au, al = np.array(amp["u"]), np.array(amp["l"])
    ns = np.arange(a.T + 1)
    use = (ns >= 10) & (np.abs(au) > .3)
    width = -2 * np.polyfit(ns[use], np.log(np.abs(au[use])), 1)[0]
    drift = np.polyfit(ns[use], np.unwrap(np.angle(au[use])), 1)[0] - np.polyfit(ns[use], np.unwrap(np.angle(al[use])), 1)[0]
    print("source width %.4f shift %.4f" % (width, drift), round(time.time() - t0), "s", flush=True)

    # ---- the wave at every contact: reading X and unit write Y, per count n (operators of count n sit at phase n - 1)
    contacts = np.unique([s for g in G for s in g.seams])
    where = {int(s): i for i, s in enumerate(contacts)}
    Ah = sp.diags(1 / np.sqrt(ch.area))
    B = (ch.C @ Ah).tocsr()[contacts]
    R = B @ f.basis                                                   # contacts x modes
    cx = np.sqrt(f.kappa / (2 * f.Omega))
    by = (f.Omega + 1j * f.h * f.w / 2) / f.w / np.sqrt(2 * f.kappa * f.Omega)   # conj(beta) per unit write
    X, Y = np.zeros((a.T + 1, len(contacts)), complex), np.zeros((a.T + 1, len(contacts)), complex)
    turn = np.exp(-1j * np.outer(np.maximum(ns - 1, 0), f.phi))
    prev = np.vstack([wave[:1], wave[:-1]])                           # the wave present when the group acts at count n
    X = (prev * turn * cx) @ R.T
    Y = (prev * turn * by) @ R.T
    print("wave at", len(contacts), "contacts", round(time.time() - t0), "s", flush=True)

    # vacuum spread and write size of a contact need its own mode density; take the local value on a small disc of faces
    def local(s):
        fc = ch.C[s].indices
        disc = np.flatnonzero(np.hypot(*(ch.face_xy - ch.face_xy[fc[0]]).T) < 14)
        Bd = (ch.C[:, disc] @ sp.diags(1 / np.sqrt(ch.area[disc]))).tocsr()
        M = (Bd.T @ Bd).toarray()
        w, U = np.linalg.eigh(M)
        ok = w > 1e-9
        w, r = w[ok], (Bd[s] @ U[:, ok]).ravel()
        Om = np.sqrt(w * (1 - q.H ** 2 * w / 4))
        c2 = float((r ** 2 * q.KAPPA / (2 * Om)).sum())
        b = r / w * (Om - 1j * q.H * w / 2) / np.sqrt(2 * q.KAPPA * Om)
        cb = (r * np.sqrt(q.KAPPA / (2 * Om)) * b).sum()
        return math.sqrt(c2), 2 * float(cb.real), float((np.abs(b) ** 2).sum()), float(cb.imag)
    sample = [local(int(s)) for s in contacts[:: max(1, len(contacts) // 40)]]
    sig, sh, size, im = np.mean(sample, axis=0)
    print("contact averages: spread %.3f shift %.3f size %.4f" % (sig, sh, size), "scatter", np.std(sample, axis=0).round(4), round(time.time() - t0), "s", flush=True)

    mid = ch.xy[S.homes[1]]
    touch = fl.hops_between(ch, S, G)
    keep = np.exp(-width / 2 + 1j * drift)
    rows = []
    for i, g in enumerate(G):
        if lev[i] is None or touch[i]:
            continue
        cp = couplings(g, stat[i], lev[i], [sig, sig], [sh, sh], [(size, im), (size, im)])
        c, best, p1 = 0j, 0.0, np.zeros(a.T + 1)
        dph = lev[i]["ph"][lev[i]["l"]] - lev[i]["ph"][lev[i]["u"]]
        for n in range(1, a.T + 1):
            k0 = (n - 1) % g.period
            k, x, y = cp[k0]
            e = where[int(g.seams[k])]
            c = c * keep + (x * X[n, e] + y * Y[n, e]) * np.exp(1j * dph * ((n - 1) // g.period))
            p1[n] = abs(c) ** 2
        top = int(p1.argmax())
        rows.append(dict(index=i, distance=float(np.hypot(*(ch.xy[g.homes[1]] - mid))), line=float(lev[i]["line"]), p=float(p1[top]), at=top,
                         curve=[float(x) for x in p1[::4]], homes=[int(ch.keys[h]) for h in g.homes], lower_at=int(ch.keys[g.homes[g.word0]]),
                         neutral=g.neutral, priorities=[int(p) for p in g.priorities]))
    chosen = []
    for Rr in a.shells:
        taken = set()
        for r in sorted((r for r in rows if abs(r["distance"] - Rr) <= a.width), key=lambda r: (-r["p"], r["homes"][1])):
            if taken & set(r["homes"]):
                continue
            taken |= set(r["homes"])
            chosen.append(dict(shell=Rr, detuning=r["line"] - lev[src]["line"], **r))
            if len([c for c in chosen if c["shell"] == Rr]) == a.per_shell:
                break
    source = dict(index=src, homes=[int(ch.keys[h]) for h in S.homes], lower_at=int(ch.keys[S.homes[S.word0]]), neutral=S.neutral,
                  priorities=[int(p) for p in S.priorities], distance=0.0, line=float(lev[src]["line"]), width=float(width), shift=float(drift))
    (out / "aim.json").write_text(json.dumps(dict(script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), **ch.meta, homes=ch.V, contacts=ch.S, faces=ch.F, band=band, groups=len(G), T=a.T, m=a.m, N=a.N,
                                                  source=source, receivers=chosen, shells={str(s): sum(abs(r["distance"] - s) <= a.width for r in rows) for s in a.shells},
                                                  emitted=[float((np.abs(x) ** 2).sum()) for x in wave[::4]], map=rows)))
    for r in chosen:
        print("%.1f" % r["distance"], "p %.4f at %d" % (r["p"], r["at"]), "det %+.4f" % r["detuning"], r["homes"], r["neutral"])
    print(round(time.time() - t0, 1), "s")


if __name__ == "__main__":
    main()
