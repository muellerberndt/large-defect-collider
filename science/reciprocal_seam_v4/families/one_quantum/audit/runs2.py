"""Swap, detuned, near, trio, classical control on Level 1 (own engine)."""
import sys, time, json, numpy as np
from achart import Sphere
from afock import Field, KAPPA
from arun import Run
from selectB import face_rings, seam_faces, alone, paths
from astation import Station, hops_from

L1 = sys.argv[1]; what = sys.argv[2]; N = int(sys.argv[3]); T = int(sys.argv[4])
extra = sys.argv[5:] if len(sys.argv) > 5 else []
sph = Sphere(L1); w, U, c = sph.modes(); f = Field(w, c, N)
A = (3, 0, 4); B = (48, 52, 55)


def series(homes, preps, readers, T, mode="global", stop=None):
    r = Run(sph, f, homes, layer_mode=mode)
    psi = r.prepare(preps)
    rows = []
    for n in range(T + 1):
        if n:
            psi = r.step(psi, n - 1)
        o = r.read(psi, n)
        rows.append({k: o[k] for k in o if k.startswith("lev") or k.startswith("pos") or k in ("quanta", "norm")})
    return r, rows, psi


def pick_C():
    stA = Station(sph, A); stB = Station(sph, B)
    ringA = face_rings(sph, seam_faces(sph, stA.seams)); ringB = face_rings(sph, seam_faces(sph, stB.seams))
    near = set()
    for h in A + B:
        d = hops_from(sph, h); near |= set(np.nonzero((d >= 0) & (d <= 1))[0].tolist())
    lineA = alone(sph, A)[3][0][4]
    cand = []
    for hs in paths(sph):
        if set(hs) & near:
            continue
        st, comps, th, cas = alone(sph, hs)
        if len(cas) != 1:
            continue
        st = Station(sph, hs)
        rA = min(ringA[x] for x in seam_faces(sph, st.seams)); rB = min(ringB[x] for x in seam_faces(sph, st.seams))
        cand.append((rA, rB, abs(cas[0][4] - lineA), hs))
    rmain = 3
    same = [x for x in cand if x[0] == rmain]
    pool = same if same else [x for x in cand if x[0] == max(y[0] for y in cand if y[0] < rmain)]
    pool.sort(key=lambda x: (-x[1], x[2], x[3][1]))
    return pool[0], len(same), sorted(set((x[0], x[1]) for x in cand))


if what == "swap":
    res = {}
    for pb in ("u", "l"):
        r, rows, _ = series([A, B], ["l", pb], None, T)
        res[pb] = rows
    S = np.array([res["u"][n]["lev0"]["u"] - res["l"][n]["lev0"]["u"] for n in range(T + 1)])
    print("swap: max S_A", S.max(), "at", int(S.argmax()), "lines", [L["line_ul"] / 2 for L in r.levels], "comps", r.comps)
    json.dump(dict(S=S.tolist()), open(f"swap_N{N}.json", "w"))

elif what == "det":
    mode = extra[0] if extra else "global"
    stB = Station(sph, B)
    e0 = stB.order[0]
    two = tuple(int(x) for x in sph.seam_ends[e0])
    res = {}
    for pa in ("u", "l"):
        r, rows, _ = series([A, two], [pa, "l"], None, T, mode=mode)
        res[pa] = rows
    S = np.array([res["u"][n]["lev1"]["u"] - res["l"][n]["lev1"]["u"] for n in range(T + 1)])
    print("detuned", two, "mode", mode, "layers", r.cfg.layers, "split per count", r.levels[1]["line_ul"] / len(r.cfg.layers), "max S_Bdet", S.max(), "at", int(S.argmax()), "max |S|", abs(S).max())
    json.dump(dict(S=S.tolist(), two=list(two), mode=mode), open(f"det_{mode}_N{N}.json", "w"))

elif what == "trio":
    (rA, rB, dl, Ch), nsame, combos = pick_C()
    print("C", Ch, "ring from A", rA, "ring from B", rB, "line diff", dl, "candidates at ring 3 from A:", nsame, flush=True)
    nstar = int(extra[0]) if extra else 93
    r = Run(sph, f, [A, B, Ch])
    print("comps", r.comps, "lines", [L["line_ul"] / 2 for L in r.levels], flush=True)
    psi = r.prepare(["u", "l", "l"])
    t0 = time.time()
    rows = []
    for n in range(nstar + 1):
        if n:
            psi = r.step(psi, n - 1)
        if n in (nstar - 10, nstar - 5, nstar, ) or n == nstar:
            pB = r.joint_levels(psi, n, [1], ["u"]); pC = r.joint_levels(psi, n, [2], ["u"]); pBC = r.joint_levels(psi, n, [1, 2], ["u", "u"])
            rows.append(dict(n=n, PB=pB, PC=pC, PBC=pBC, g=pBC / (pB * pC), norm=float(np.sum(abs(psi) ** 2))))
            print(rows[-1], "time %.0f" % (time.time() - t0), flush=True)
    json.dump(dict(C=list(map(int, Ch)), rows=rows, comps=r.comps), open(f"trio_N{N}.json", "w"))

elif what == "classical":
    # coherent field of mean number one in the emitted wave (one-quantum amplitude of A's u run at n_e,
    # projected on A's lower level), A replaced by a static lower; B and C prepared l.
    (rA, rB, dl, Ch), _, _ = pick_C()
    ne = int(extra[0]) if extra else 54
    nstar = int(extra[1]) if len(extra) > 1 else 93
    fe = Field(w, c, 2)
    re_ = Run(sph, fe, [A, B, Ch])
    # emission run of A alone with the same compensator rule as in the trio (A, B, C homes excluded)
    ra = Run(sph, fe, [A], comps=re_.comps[:3])
    psi = ra.prepare(["u"])
    for n in range(ne):
        psi = ra.step(psi, n)
    one = np.where(fe.fock.ntot == 1)[0]
    vl = ra.levels[0]["vec"][:, ra.levels[0]["l"]]
    Vn = np.eye(3, dtype=complex)
    for k in range(ne):
        Vn = ra.levels[0]["steps"][k % 2] @ Vn
    vl = Vn @ vl; vl /= np.linalg.norm(vl)
    amp = np.zeros(len(w), complex)
    for i in one:
        j = int(np.argmax(fe.fock.occ[i]))
        amp[j] = sum(np.conj(vl[p]) * psi[p, i] for p in range(3))
    chi = amp / np.linalg.norm(amp)
    print("emitted wave: weight", np.linalg.norm(amp) ** 2, "largest mode share", np.max(abs(chi) ** 2), flush=True)
    variant = extra[2] if len(extra) > 2 else "wave"
    if variant == "mode":
        chi = np.zeros(len(w), complex); chi[int(np.argmax(abs(amp)))] = 1.0
    # B and C only (A replaced by a static lower at its middle: an extra colour-free static charge)
    # emulate with a station list [B, C] and A's lower as a fixed charge: run with A as a frozen station.
    r = Run(sph, f, [A, B, Ch])
    r.cfg.layers = [[(si, e) for si, e in L if si != 0] for L in r.cfg.layers]
    # preparation: A at middle (sharp), B, C in l; field coherent state D(alpha chi) on top of local dressings
    e3 = np.zeros(3, complex); e3[1] = 1.0
    psi = r.prepare([e3, "l", "l"])
    alpha = chi * 1.0
    from scipy.sparse.linalg import expm_multiply
    Gd = f.fock.lower(np.conj(alpha)).getH().tocsr(); Gb = f.fock.lower(np.conj(alpha)) if False else f.fock.lower(np.conj(alpha))
    # D(alpha) = exp(alpha.b+ - alpha*.b), apply to every word block
    Dgen = (Gd - Gd.getH()).tocsc()
    psi = np.array([expm_multiply(Dgen, row) for row in psi])
    print("norm after coherent field", np.sum(abs(psi) ** 2), "mean quanta", float(np.sum(np.sum(abs(psi) ** 2, 0) * f.fock.ntot)), flush=True)
    psi = psi / np.linalg.norm(psi)
    rows = []
    best = (0, None)
    for n in range(T + 1):
        if n:
            psi = r.step(psi, n - 1)
        if n % 3 == 0 or n == nstar:
            pB = r.joint_levels(psi, n, [1], ["u"]); pC = r.joint_levels(psi, n, [2], ["u"])
            rows.append(dict(n=n, PB=pB, PC=pC))
            if pB * pC > best[0]:
                best = (pB * pC, n)
            if n == nstar:
                pBC = r.joint_levels(psi, n, [1, 2], ["u", "u"])
                print("classical at n*", n, pB, pC, pBC, "g", pBC / (pB * pC), flush=True)
    print("largest PB*PC at", best, flush=True)
    json.dump(dict(rows=rows, best=best, variant=variant), open(f"classical_{variant}_N{N}.json", "w"))
