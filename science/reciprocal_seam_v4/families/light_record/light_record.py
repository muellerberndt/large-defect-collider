#!/usr/bin/env python3
"""Own yes-or-no records of homes as receivers of light (METHOD.md). Engine: qlight.py of the one-quantum study.

    light_record.py ARCHIVE OUT groups --level L
    light_record.py ARCHIVE OUT alone  --level L --N N --group I        (one released group, all others held)
    light_record.py ARCHIVE OUT both   --level L --N N --pair I J       (two released groups)
    light_record.py ARCHIVE OUT trio   --N N --prep u|l                 (run 6)
    light_record.py ARCHIVE OUT wave   --N N [--off]                    (run 7; --off: vacuum)

--ref archive (spectators with their archived charges, uniform background) or far (three far colours per group).
"""
import argparse, hashlib, itertools, json, math, sys, time
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
ENGINE = HERE.parent / "one_quantum"
sys.path.insert(0, str(ENGINE))
import qlight as q          # noqa: E402
import one_quantum as oq    # noqa: E402


def archive_charges(archive, level):
    """Settled load and charge of every home, with the bytes checked against the manifest of the run."""
    d = Path(archive) / f"level{level}"
    man = json.loads((d / "manifest.json").read_text())["files"]
    out = []
    for name, width, kind in (("rows.u8", 48, "u1"), ("electric.i8", 8, "i1")):
        b = (d / "material" / name).read_bytes()
        want = man[f"level{level}/material/{name}"]["sha256"]
        if hashlib.sha256(b).hexdigest() != want:
            raise ValueError("Archive digest differs: " + name)
        out.append(np.frombuffer(b, kind).reshape(-1, width))
    rows, el = out
    return rows[:, 1].astype(int), el[:, 6].astype(int)


def natural_groups(env, load, charge):
    """Paths on two contacts that are no bridges: one lower single and two homes with the same neutral label."""
    out = []
    for s in env["paths"]:
        h = list(s.homes)
        low = [i for i, x in enumerate(h) if load[x] == 1 and charge[x] == -3]
        rest = [x for i, x in enumerate(h) if i not in low]
        if len(low) != 1 or any(charge[x] != 0 for x in rest) or load[rest[0]] != load[rest[1]]:
            continue
        s.word0 = low[0]
        s.neutral = "vacancy" if load[rest[0]] == 0 else "upper"
        out.append(s)
    return out


def allowed(env, a, b):
    """No shared home and no contact between the two groups."""
    D = env["D"]
    ix = env["ch"].oidx
    return min(D[ix[x], ix[y]] for x in a.homes for y in b.homes) >= 2


def outside(env, stations, charge, ref, held=()):
    """Static charges outside the released groups. Both arms of a pair see the same ones: `held` are groups whose lower
    stays at its archived home."""
    ch = env["ch"]
    if ref == "far":
        order = sorted([*stations, *held], key=lambda s: s.homes)
        comp = dict(q.compensators(ch, env["D"], order))
        for s in held:
            comp[s.homes[s.word0]] = comp.get(s.homes[s.word0], 0) + q.CHARGE[5]
        return comp
    homes = {h for s in stations for h in s.homes}
    owners = [int(o) for o in ch.owners]
    total = sum(int(charge[o]) for o in owners)
    bg = -total / len(owners)
    return {o: bg + (0 if o in homes else int(charge[o])) for o in owners}


def engine(env, stations, N, charge, ref, held=()):
    return q.Engine(env["ch"], env["f"], oq.fock(env, N), stations, outside(env, stations, charge, ref, held), coulomb=env["co"])


def positions(eng, psi):
    w = (np.abs(psi) ** 2).sum(axis=1)
    out = []
    for si, st in enumerate(eng.stations):
        p = np.zeros(st.m)
        for i, wd in enumerate(eng.words):
            p[wd[si]] += w[i]
        out.append([float(x) for x in p])
    return out


def lines(env, st, charge, ref):
    comp = outside(env, [st], charge, ref)
    EL = [env["co"].field(q.static_charges([st], (p,), comp)) for p in range(st.m)]
    ls, _ = q.lines_of(q.bare_period(st, EL), st.period, env["f"].phi.min(), env["f"].phi.max())
    return [float(x[0]) for x in ls]


def describe(env, st):
    return dict(homes=list(st.homes), lower_at=int(st.homes[st.word0]), neutral=st.neutral, priorities=st.priorities,
                contacts=[list(map(int, c)) for c in st.contacts], period=st.period)


def release(env, stations, N, charge, ref, horizon, held=()):
    eng = engine(env, stations, N, charge, ref, held)
    psi = np.zeros((len(eng.words), eng.fock.dim), dtype=complex)
    psi[eng.widx[tuple(s.word0 for s in stations)], 0] = 1
    rec = [dict(n=0, p=positions(eng, psi), quanta=[float(x) for x in eng.quanta(psi)])]
    for n in range(1, horizon + 1):
        psi = eng.count(psi, n)
        rec.append(dict(n=n, p=positions(eng, psi), quanta=[float(x) for x in eng.quanta(psi)]))
    return rec


def table(eng, psi, a, b):
    """Joint chances that group a holds the lower at its home i and group b at its home j."""
    w = (np.abs(psi) ** 2).sum(axis=1)
    T = np.zeros((eng.stations[a].m, eng.stations[b].m))
    for i, wd in enumerate(eng.words):
        T[wd[a], wd[b]] += w[i]
    return T.tolist()


def job_trio(env, N, prep, horizon):
    sel = oq.select(env)
    sel["A_ch"] = env["ch"]
    st = oq.stations_for(sel, "trio")
    eng, comp, levels = oq.build(env, st, N)
    psi = q.dressed_state(eng, oq.prep_vectors(levels, [prep, "l", "l"]))
    rec = []
    for n in range(1, horizon + 1):
        psi = eng.count(psi, n)
        rec.append(dict(n=n, norm=float(np.vdot(psi, psi).real), BC=table(eng, psi, 1, 2)))
    return dict(stations=[list(s.homes) for s in st], records=rec)


def job_wave(env, N, off, horizon):
    """Receivers B and C, source at rest, coherent field of mean one quantum in the emitted mode (or the vacuum)."""
    sel = oq.select(env)
    A, B, C = sel["A"], sel["main"], sel["C"]
    NA = min(N, 3)
    engA, _, levA = oq.build(env, [A], NA)
    psi = q.dressed_state(engA, oq.prep_vectors(levA, ["u"]))
    best, n_e = -1.0, 0
    for n in range(1, 201):
        psi = engA.count(psi, n)
        pl = oq.readout(engA, psi, levA, n)["st"][0]["levels"]["l"]
        if pl > best:
            best, n_e, keep = pl, n, psi.copy()
    one = keep[:, 1:1 + engA.fock.K]
    wv, U = np.linalg.eigh(one.T @ np.conj(one))
    alpha = U[:, -1] * (0.0 if off else 1.0)
    comp = q.compensators(env["ch"], env["D"], [A, B, C])
    eng = q.Engine(env["ch"], env["f"], oq.fock(env, N), [B, C], {**comp, A.homes[1]: q.CHARGE[5]}, coulomb=env["co"])
    lev = [oq.station_levels(eng, si) for si in range(2)]
    vB = lev[0]["Vs"][n_e % lev[0]["period"]][:, lev[0]["idx"]["l"]]
    vC = lev[1]["Vs"][n_e % lev[1]["period"]][:, lev[1]["idx"]["l"]]
    vac = np.zeros(eng.fock.dim, dtype=complex)
    vac[0] = 1
    psi = np.zeros((len(eng.words), eng.fock.dim), dtype=complex)
    for i, w in enumerate(eng.words):
        gam = eng.gamma[0][w[0]] + eng.gamma[1][w[1]]
        psi[i] = vB[w[0]] * vC[w[1]] * np.exp(1j * np.imag(np.vdot(alpha, gam))) * q.displacement_op(eng.fock, gam + alpha).apply(vac)
    rec = [dict(n=n_e, norm=float(np.vdot(psi, psi).real), BC=table(eng, psi, 0, 1))]
    for k in range(1, horizon + 1):
        psi = eng.count(psi, n_e + k)
        rec.append(dict(n=n_e + k, norm=float(np.vdot(psi, psi).real), BC=table(eng, psi, 0, 1)))
    return dict(n_emit=n_e, mode_weight=float(wv[-1] / wv.sum()), stations=[list(B.homes), list(C.homes)], records=rec)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("archive"); ap.add_argument("out")
    ap.add_argument("job", choices=["groups", "alone", "both", "trio", "wave"])
    ap.add_argument("--level", type=int, default=1); ap.add_argument("--N", type=int, default=3)
    ap.add_argument("--group", type=int); ap.add_argument("--pair", type=int, nargs=2)
    ap.add_argument("--held", type=int, help="with --ref far: the partner whose lower is held")
    ap.add_argument("--ref", choices=["archive", "far"], default="archive")
    ap.add_argument("--horizon", type=int, default=200)
    ap.add_argument("--prep", choices=["u", "l"], default="u"); ap.add_argument("--off", action="store_true")
    a = ap.parse_args()
    t0 = time.time()
    env = oq.environment(a.archive, a.level)
    load, charge = archive_charges(a.archive, a.level)
    G = natural_groups(env, load, charge)
    head = dict(job=a.job, level=a.level, seed=env["w"]["seed"], archive_sha256=env["w"]["archive_sha256"],
                manifest_sha256=env["w"]["manifest_sha256"], ref=a.ref,
                script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                engine_sha256=hashlib.sha256((ENGINE / "qlight.py").read_bytes()).hexdigest())
    if a.job == "groups":
        gs = [dict(index=i, **describe(env, s), lines=lines(env, s, charge, "archive"), lines_far=lines(env, s, charge, "far"))
              for i, s in enumerate(G)]
        ps = [dict(pair=[i, j], ring=q.station_ring(env["ch"], G[i], G[j], env["FD"]),
                   hops=int(min(env["D"][env["ch"].oidx[x], env["ch"].oidx[y]] for x in G[i].homes for y in G[j].homes)))
              for i, j in itertools.combinations(range(len(G)), 2) if allowed(env, G[i], G[j])]
        out = dict(**head, faces=env["ch"].F, homes=env["ch"].V, modes=env["f"].K, background=-sum(int(charge[o]) for o in env["ch"].owners) / env["ch"].V,
                   band=[float(env["f"].phi.min()), float(env["f"].phi.max())], groups=gs, pairs=ps)
        name = f"groups_L{a.level}"
    elif a.job == "alone":
        held = () if a.held is None else (G[a.held],)
        assert (a.ref == "far") == bool(held)
        out = dict(**head, N=a.N, group=a.group, held=a.held, records=release(env, [G[a.group]], a.N, charge, a.ref, a.horizon, held))
        name = f"alone_L{a.level}_N{a.N}_{a.ref}_{a.group}" + (f"_{a.held}" if held else "")
    elif a.job == "both":
        i, j = a.pair
        assert allowed(env, G[i], G[j])
        out = dict(**head, N=a.N, pair=[i, j], ring=q.station_ring(env["ch"], G[i], G[j], env["FD"]),
                   records=release(env, [G[i], G[j]], a.N, charge, a.ref, a.horizon))
        name = f"both_L{a.level}_N{a.N}_{a.ref}_{i}_{j}"
    elif a.job == "trio":
        out = dict(**head, N=a.N, prep=a.prep, **job_trio(env, a.N, a.prep, a.horizon))
        name = f"trio_L{a.level}_N{a.N}_{a.prep}"
    else:
        out = dict(**head, N=a.N, off=a.off, **job_wave(env, a.N, a.off, a.horizon))
        name = f"wave_L{a.level}_N{a.N}_{'off' if a.off else 'on'}"
    out["seconds"] = round(time.time() - t0, 1)
    Path(a.out).mkdir(parents=True, exist_ok=True)
    (Path(a.out) / (name + ".json")).write_text(json.dumps(out))
    print(name, out["seconds"], "s", flush=True)


if __name__ == "__main__":
    main()
