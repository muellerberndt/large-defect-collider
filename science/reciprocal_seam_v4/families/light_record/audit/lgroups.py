"""Natural groups and pairs on a complete sphere (independent audit code).

Settled label of a home, from the archive:
  final load 0                      -> vacancy  (charge 0)
  final load 2                      -> double   (charge -3)
  final load 1, settled charge -3   -> lower    (charge -3)
  final load 1, settled charge  0   -> upper    (charge 0)
  final load 1, settled charge +1   -> colour   (charge +1)
The settled charge is field 6 of electric.i8 (units e/3).
A group: path x-y-z on two seams that are no bridges of the face chart, distinct
priorities, one lower and two equal neutral labels (two vacancies or two uppers).
"""
import itertools, json, sys
from pathlib import Path
import numpy as np
from achart import Sphere


def labels(src):
    src = Path(src)
    rows = np.fromfile(src / "material" / "rows.u8", "u1").reshape(-1, 48)
    el = np.fromfile(src / "material" / "electric.i8", "i1").reshape(-1, 8)
    load, payload, q = rows[:, 1].astype(int), rows[:, 2].astype(int), el[:, 6].astype(int)
    lab = []
    for a in range(len(rows)):
        if load[a] == 0:
            assert q[a] == 0; lab.append("vac")
        elif load[a] == 2:
            assert q[a] == -3; lab.append("dbl")
        else:
            lab.append({-3: "low", 0: "up", 1: "col"}[q[a]])
    return lab, q, payload


def face_rings(sph, faces):
    adj = {f: set() for f in range(sph.F)}
    for k in range(sph.S):
        fs = np.nonzero(sph.C[k])[0]
        if len(fs) == 2:
            adj[fs[0]].add(fs[1]); adj[fs[1]].add(fs[0])
    ring = {f: 0 for f in faces}; fr = list(faces); r = 0
    while fr:
        r += 1; nx = []
        for f in fr:
            for g in adj[f]:
                if g not in ring:
                    ring[g] = r; nx.append(g)
        fr = nx
    return ring


def seam_faces(sph, seams):
    out = set()
    for k in seams:
        out |= set(np.nonzero(sph.C[k])[0].tolist())
    return out


def groups(sph, lab, include_weak=True, payload=None):
    out = []
    for y in range(sph.n):
        for x, z in itertools.combinations(sorted(sph.nbr[y]), 2):
            e1 = sph.seam_index[(x, y)][0]; e2 = sph.seam_index[(y, z)][0]
            if sph.bridge[e1] or sph.bridge[e2] or sph.seam_rank[e1] == sph.seam_rank[e2]:
                continue
            L = [lab[x], lab[y], lab[z]]
            if L.count("low") != 1:
                continue
            rest = [l for l in L if l != "low"]
            if rest[0] != rest[1] or rest[0] not in ("vac", "up"):
                continue
            if not include_weak and any(payload[h] == 2 for h in (x, y, z)):
                continue
            low = int((x, y, z)[L.index("low")]); x, z = int(x), int(z)
            out.append(dict(path=[x, y, z], lower=low, neutral=rest[0],
                            seams=[int(e1), int(e2)], ranks=[int(sph.seam_rank[e1]), int(sph.seam_rank[e2])],
                            payload=[int(payload[h]) for h in (x, y, z)]))
    return out


def pairs(sph, G):
    out = []
    for i, j in itertools.combinations(range(len(G)), 2):
        A, B = set(G[i]["path"]), set(G[j]["path"])
        if A & B:
            continue
        if any(b in sph.nbr[a] for a in A for b in B):
            continue
        rA = face_rings(sph, seam_faces(sph, G[i]["seams"]))
        r = min(rA[f] for f in seam_faces(sph, G[j]["seams"]))
        out.append(dict(i=i, j=j, r=int(r), homes=[G[i]["path"], G[j]["path"]]))
    return out


if __name__ == "__main__":
    src = sys.argv[1]
    sph = Sphere(src)
    lab, q, payload = labels(src)
    G = groups(sph, lab, payload=payload)
    P = pairs(sph, G)
    Gs = groups(sph, lab, include_weak=False, payload=payload)
    res = dict(manifest_sha256=sph.manifest_sha, owners=sph.n, seams=sph.S, faces=sph.F,
               bridges=int(sph.bridge.sum()), label_counts={k: lab.count(k) for k in sorted(set(lab))},
               total_charge_thirds=int(q.sum()), groups=G, pairs=P,
               groups_without_weak_halves=[g["path"] for g in Gs])
    for k, g in enumerate(G):
        print(k, g)
    for p in P:
        print("pair", G[p["i"]]["path"], G[p["j"]]["path"], "ring distance", p["r"])
    print("label counts", res["label_counts"], "total charge (thirds)", res["total_charge_thirds"])
    print("groups without weak halves", res["groups_without_weak_halves"])
    json.dump(res, open(sys.argv[2], "w"), indent=1)
