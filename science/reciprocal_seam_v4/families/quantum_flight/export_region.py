#!/usr/bin/env python3
"""Export one region of the Level 202 cut: contacts, faces, areas, settled labels, agreed priorities and plane positions.

    export_region.py PHOTON_FIELD_DIR WINDOW RINGS OUT.npz [HOPS]

First region: centre 84 FIRST.npz 380 (79 complete rings). Second region: signal 84 SECOND.npz 380 (81 complete rings).

Uses the chart builder of the photon_field family (archive digests and reciprocity are checked there).
"""
import hashlib, sys, time
from pathlib import Path
import numpy as np

sys.path.insert(0, sys.argv[1])
import chart as pc            # noqa: E402
import photon_field as pf     # noqa: E402

# "signal": contact of the first published delayed signal; "centre": observer 0 and its first neighbour
CENTRE = {"signal": (1358954742, 1358954748), "centre": (1597151118, 1597151106)}


def main():
    window, R, out = sys.argv[2], int(sys.argv[3]), sys.argv[4]
    t0 = time.time()
    arc = pc.Archive()
    P = pf.Patch(arc, CENTRE[window], R, hops=int(sys.argv[5]) if len(sys.argv) > 5 else 4 * R + 40)
    ch = P.ch
    print("patch", P.size(), round(time.time() - t0), "s", flush=True)
    own = P.owner_local                       # chart index of every home with a contact in the patch
    ids = ch.ids[own]
    rows = np.asarray(arc.rows[ids])
    e = np.asarray(arc.e[ids]).astype(int)
    load, charge = rows[:, 1].astype(int), e[:, 6]
    assert set(load) <= {0, 1, 2}
    assert np.all(charge[load == 0] == 0) and np.all(np.isin(charge[load == 1], (1, 0, -3))) and np.all(np.isin(charge[load == 2], (-3,)))
    depth = rows[:, 8:14].copy().view("<u2").reshape(-1, 3).astype(int)
    ends = ch.seams[P.seams]                   # (k, slot, kj, t), k the lower row
    om = P.owner_map
    a = np.array([om[int(k)] for k in ends[:, 0]]); b = np.array([om[int(k)] for k in ends[:, 2]])
    pa, pb = depth[a, ends[:, 1]], depth[b, ends[:, 3]]
    assert np.array_equal(pa, pb) and pa.min() > 0
    ch.develop(arc.row_of(CENTRE[window][0]))
    xy = ch.xy[own]
    C = P.C.tocoo()
    S = len(P.seams)
    G = np.zeros(len(own)); np.add.at(G, a, 1); np.add.at(G, b, 1)
    # gauge identity on complete faces
    CtG = np.zeros((1,))
    import scipy.sparse as sp
    Gm = sp.csr_matrix((np.r_[np.ones(S), -np.ones(S)], (np.r_[np.arange(S), np.arange(S)], np.r_[a, b])), shape=(S, len(own)))
    assert abs(P.C.T @ Gm).max() == 0
    # a face centre: mean of the plane positions of its corners
    fc = np.zeros((len(P.faces), 2)); cnt = np.zeros(len(P.faces))
    lf = P.local_face
    for c, f in enumerate(ch.face_of_corner):
        k = lf.get(int(f))
        if k is not None:
            fc[k] += ch.xy[c // 3]; cnt[k] += 1
    fc /= cnt[:, None]
    np.savez_compressed(out, window=window, rings=P.R, manifest=pc.MANIFEST, fingerprint=P.fingerprint(arc),
                        keys=ch.keys[own], load=load, charge=charge, xy=xy, a=a, b=b, priority=pa,
                        Cr=C.row, Cc=C.col, Cv=C.data, corners=P.corners, face_ring=P.face_ring, face_xy=fc, seam_ring=P.seam_ring)
    print("homes", len(own), "seams", S, "faces", len(P.faces), "labels", {k: int(((load == l) & (charge == q)).sum()) for k, l, q in (("vacancy", 0, 0), ("upper", 1, 0), ("lower", 1, -3), ("colour", 1, 1), ("double", 2, -3))},
          "Euclid radius", float(np.sqrt((xy ** 2).sum(1)).max()), "sha256", hashlib.sha256(Path(out).read_bytes()).hexdigest(), round(time.time() - t0), "s")


if __name__ == "__main__":
    main()
