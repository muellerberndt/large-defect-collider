#!/usr/bin/env python3
"""The groups as they stand (SETTLED.md), with the field at rest around them.

settled.py starts the field as if each lower had just been moved from the middle home of its group to its own. That is a
kick, and no settled lower has it. Here the field starts in its vacuum around the settled charges. In the link "none" each
group sees the static field of the other at its settled home, where settled.py has it at the middle home. The rest is settled.py.


Source and receiver are archived groups whose lower sits at the home where it settled. Both are released at the same count,
or the source is held. The reading is the own record of each home of the receiver, "I hold the lower".

    settled_rest.py REGION.npz OUT --receiver I --arm released|held [--link full|static|none] [--N 3 --T 240]

--link full    the groups share the field, and each lower enters the static field of the other group
--link static  each group has its own copy of the field; the static field stays shared
--link none    neither is shared, so the receiver cannot depend on the source: the difference of the arms is truncation error
OUT/aim.json names source and receivers.
"""
import argparse, hashlib, json, time
from pathlib import Path
import numpy as np
import flight as fl
import qlight as q                                                   # found through flight.py


def statics_apart(eng, at):
    """cut_statics of flight.py with the other group at its settled home: the static field without the part that links the groups."""
    base = eng.EL[eng.widx[at]]
    EL, energy = [], []
    for w in eng.words:
        E, e = base.copy(), float(base @ base)
        for i, p in enumerate(w):
            x = eng.EL[eng.widx[at[:i] + (p,) + at[i + 1:]]]
            E[eng.stations[i].seams] = x[eng.stations[i].seams]
            e += float(x @ x) - float(base @ base)
        EL.append(E)
        energy.append(e)
    eng.cphase = np.exp(-1j * np.array(energy) / q.PHASE_DEN)
    return EL


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("region"); ap.add_argument("out")
    ap.add_argument("--receiver", type=int, required=True); ap.add_argument("--arm", choices=["released", "held"], required=True)
    ap.add_argument("--link", choices=["full", "static", "none"], default="full")
    ap.add_argument("--N", type=int, default=3); ap.add_argument("--T", type=int, default=240); ap.add_argument("--m", type=int, default=230)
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
    run = fl.Run(ch, co, pair, a.N, a.T, a.m, fl.outside(ch, pair), cut=a.link != "full")
    eng, F = run.eng, run.F
    psi = np.zeros((len(eng.words), F.dim), dtype=complex)
    psi[eng.widx[start], 0] = 1                                       # the vacuum around the settled charges
    skip = (0,) if a.arm == "held" else ()
    recs = [run.read(psi, 0)]
    for n in range(1, a.T + 1):
        psi = run.count(psi, n, skip)
        recs.append(run.read(psi, n, levels=n % 4 == 0))
    name = f"settled_{a.arm}_{a.link}_N{a.N}_T{a.T}_r{a.receiver}"
    (out / (name + ".json")).write_text(json.dumps(dict(**ch.meta, arm=a.arm, link=a.link, N=a.N, T=a.T, m=a.m, receiver=a.receiver, info=run.info, records=recs,
                                                        script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), seconds=round(time.time() - t0, 1))))
    print(name, run.info, round(time.time() - t0, 1), "s", flush=True)


if __name__ == "__main__":
    main()
