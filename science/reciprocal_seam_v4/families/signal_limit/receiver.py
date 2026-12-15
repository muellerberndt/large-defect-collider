"""Part B.1 on the two archived photon windows and Part B.3: what one listener records first (level 2a).

Each listener is an owner with three enrolled seams whose three corner faces lie within ring 10 of the source faces.
A home whose three contacts are bridges never reads the field.
It compares its own records on a kicked copy with an unkicked copy (the comparison of copies is supplied):
  T_F  its outward seam readings under the declared face step (exact rationals, patch of 16 rings),
  T_X  its stock under the released exchange along one shortest enrolled path from the nearer source end, with the
       registered layering of that path (priorities: u16 at rows[k, 8+2s], equal at both ends),
  T_J  its journal entry about the source end (version = enrolled distance d, SPEC; checked on the spheres in B.1),
  T_R  a planted relay that moves a full-size record three contacts per count (supplied control).
"""

from collections import deque
from fractions import Fraction as Fr
import math
import os
import sys
import time

import numpy as np

from fronts import layers_rule, first_passage

R_EXACT = 16
R_FLOAT = 40
RING_MAX = 10
SOURCES = {"S0": ((1358954742, 1358954748), 0), "S1": ((3740017086, 3740017087), 1)}
G = math.pi / 4


def import_photon_field(pf_dir):
    sys.path.insert(0, os.path.abspath(pf_dir))
    import photon_field as pf
    import chart
    return pf, chart


def priorities(arc, ch):
    raw = np.ascontiguousarray(np.asarray(arc.rows[ch.ids])[:, 8:14])
    return raw.view("<u2").reshape(len(ch.ids), 3).astype(np.int64)


def listeners(P, ring_max=RING_MAX):
    """Owners with three enrolled contacts whose three corner faces lie within ring_max of the source faces.

    A bridge has the same face on both of its sides, so the face step never changes its reading and the patch holds no
    row for it. Such a contact is counted under `bridges`, and the home listens on its other contacts."""
    ch = P.ch
    out = []
    for k in range(len(ch.ids)):
        if not np.all(ch.inside[k]) or np.any(ch.dec[k] == 3):
            continue
        faces = [int(ch.face_of_corner[3 * k + a]) for a in range(3)]
        if not all(f in P.local_face for f in faces):
            continue
        ring = max(int(P.face_ring[P.local_face[f]]) for f in faces)
        if ring > ring_max:
            continue
        slots, bridges = [], 0
        for s in range(3):
            sid, sg = ch.seam(int(ch.ids[k]), int(ch.g[k, s]))
            if sid in P.local_seam:
                slots.append((P.local_seam[sid], sg))
            else:
                assert ch.C[sid].count_nonzero() == 0, "a contact without a row in the patch is a bridge"
                bridges += 1
        out.append(dict(owner=k, seams=slots, bridges=bridges, ring=ring,
                        seam_ring=int(min(P.seam_ring[s] for s, _ in slots)) if slots else None))
    return out


def bfs(ch, starts):
    n = len(ch.ids)
    dist = np.full(n, -1)
    par = np.full(n, -1)
    q = deque()
    for s in starts:
        dist[s] = 0
        q.append(s)
    while q:
        k = q.popleft()
        for s in range(3):
            if not ch.inside[k, s] or ch.dec[k, s] == 3:
                continue
            j = ch.pos[int(ch.g[k, s])]
            if dist[j] < 0:
                dist[j] = dist[k] + 1
                par[j] = k
                q.append(j)
    return dist, par


def path_prios(ch, prio, par, x):
    seq = []
    k = x
    while par[k] >= 0:
        p = par[k]
        s = int(np.flatnonzero(ch.g[p] == ch.ids[k])[0])
        seq.append(int(prio[p, s]))
        k = p
    return seq[::-1]  # from the source end outward


def walk_on_path(lay, L, counts):
    """Neutral stock released at the source end of a path; returns P(stock at the far end) per count."""
    m = len(lay)
    n = m + 1
    psi = np.zeros(n, complex)
    psi[0] = 1
    c, s = math.cos(G), math.sin(G)
    out = np.zeros(counts + 1)
    for t in range(1, counts + 1):
        layer = (t - 1) % L + 1
        for k in range(m):
            if lay[k] == layer:
                a, b = psi[k], psi[k + 1]
                psi[k], psi[k + 1] = c * a + 1j * s * b, 1j * s * a + c * b
        out[t] = abs(psi[-1]) ** 2
    return out


def first_at(series, thr):
    hit = np.flatnonzero(series >= thr)
    return int(hit[0]) if hit.size else -1


def fit_line(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    ok = (y > 0)
    if ok.sum() < 3:
        return None
    a, b = np.polyfit(x[ok], y[ok], 1)
    return dict(counts_per_unit=float(a), intercept=float(b),
                units_per_count=float(1 / a) if a > 0 else None)


def run_source(pf, arc, name, keys, log):
    t0 = time.time()
    P = pf.Patch(arc, keys, R_EXACT)
    ch = P.ch
    prio = priorities(arc, ch)
    # shared priorities at both ends of every seam in the chart
    mismatch = 0
    for k, s, kj, t in ch.seams:
        if prio[k, s] != prio[kj, t]:
            mismatch += 1
    LS = listeners(P)
    ends = [ch.pos[P.rows_ab[0]], ch.pos[P.rows_ab[1]]]
    dist, par = bfs(ch, ends)
    T = 2 * P.R - RING_MAX - 1
    allseams = sorted({s for L_ in LS for s, _ in L_["seams"]})
    idx = {s: i for i, s in enumerate(allseams)}
    rec, div_ok, _, _ = P.run_exact({P.src: Fr(1)}, T, allseams)
    log(f"{name}: exact run {T} counts on {P.size()} ({time.time() - t0:.0f}s)")
    rows = []
    for L_ in LS:
        k = L_["owner"]
        if k in ends:
            continue
        d = int(dist[k])
        TF, size = -1, None
        for n in range(1, T + 1):
            ch_ = [abs(rec[n][idx[s]] - rec[0][idx[s]]) for s, _ in L_["seams"]]
            if any(ch_):
                TF, size = n, max(ch_)
                break
        seq = path_prios(ch, prio, par, k)
        lay, Lnum = layers_rule(seq)
        TX = first_passage(lay, Lnum)
        rows.append(dict(owner_offset=int(ch.keys[k]), d=d, ring=L_["ring"], seam_ring=L_["seam_ring"],
                         bridges=L_["bridges"],
                         T_F=TF, field_first_change=str(size) if size is not None else None,
                         field_first_change_float=float(size) if size is not None else None,
                         support_bound=L_["seam_ring"] + 1 if L_["seams"] else None,
                         T_X=TX, layers_on_path=Lnum, stock_first_change=2.0 ** (-d),
                         T_J=d, T_R=-(-d // 3)))
    # tallies
    tal = dict(listeners=len(rows), field_strictly_first=0, field_tied_with_journal=0, journal_before_field=0,
               field_never=0, exchange_before_field=0, exchange_tied_field=0, support_violations=0,
               exchange_before_journal=0)
    for r in rows:
        if r["T_F"] < 0:
            tal["field_never"] += 1
            continue
        if r["T_F"] < r["support_bound"]:
            tal["support_violations"] += 1
        others = min(r["T_X"], r["T_J"])
        if r["T_F"] < others:
            tal["field_strictly_first"] += 1
        if r["T_F"] == r["T_J"]:
            tal["field_tied_with_journal"] += 1
        if r["T_J"] < r["T_F"]:
            tal["journal_before_field"] += 1
        if r["T_X"] < r["T_F"]:
            tal["exchange_before_field"] += 1
        if r["T_X"] == r["T_F"]:
            tal["exchange_tied_field"] += 1
        if r["T_X"] < r["T_J"]:
            tal["exchange_before_journal"] += 1
    sizes = np.sort([r["field_first_change_float"] for r in rows if r["T_F"] > 0])
    first_change = dict(median=float(np.median(sizes)), smallest=float(sizes[0]), largest=float(sizes[-1]),
                        homes_below_1e6=int((sizes < 1e-6).sum()), homes=len(sizes))
    # relay control
    relay = dict(listeners_d_ge_3=0, caught_faster_than_all=0, not_faster_than_field=0)
    for r in rows:
        if r["d"] >= 3:
            relay["listeners_d_ge_3"] += 1
            tf = r["T_F"] if r["T_F"] >= 0 else 10 ** 9
            if r["T_R"] < min(tf, r["T_X"], r["T_J"]):
                relay["caught_faster_than_all"] += 1
            if r["T_R"] >= tf:
                relay["not_faster_than_field"] += 1
    fr = fit_line([r["d"] for r in rows if r["d"] >= 3], [r["T_R"] for r in rows if r["d"] >= 3])
    relay["fitted_contacts_per_count"] = fr["units_per_count"] if fr else None
    # strict fronts against contact distance
    strict = dict(
        field=fit_line([r["d"] for r in rows], [r["T_F"] for r in rows]),
        exchange=fit_line([r["d"] for r in rows], [r["T_X"] for r in rows]),
        journal=fit_line([r["d"] for r in rows], [r["T_J"] for r in rows]))
    # largest distance read per count by the field
    jump = {}
    for r in rows:
        if r["T_F"] > 0:
            jump[r["T_F"]] = max(jump.get(r["T_F"], 0), r["d"])
    # finite resolution: field on the ring-40 float patch, neutral stock along the path
    P40 = pf.Patch(arc, keys, R_FLOAT, chart=None)
    xy = P40.develop()
    LS40 = {int(P40.ch.keys[L_["owner"]]): L_ for L_ in listeners(P40)}
    all40 = sorted({s for L_ in LS40.values() for s, _ in L_["seams"]})
    i40 = {s: i for i, s in enumerate(all40)}
    E0 = np.zeros(len(P40.seams))
    E0[P40.src] = 1.0
    Tf = 2 * P40.R - RING_MAX - 2
    run = P40.run_float(E0, Tf, seams=all40)
    res_rows = []
    for r in rows:
        L_ = LS40.get(r["owner_offset"])
        if L_ is None:
            continue
        k40 = L_["owner"]
        series = (np.max(np.abs(np.array([run["E"][:, i40[s]] for s, _ in L_["seams"]])), axis=0)
                  if L_["seams"] else np.zeros(Tf + 1))
        dev = float(np.linalg.norm(xy[k40] - P40.mid))
        k = ch.pos[int(P40.ch.ids[k40])]
        seq = path_prios(ch, prio, par, k)
        lay, Lnum = layers_rule(seq)
        st = walk_on_path(lay, Lnum, Tf)
        res_rows.append(dict(owner_offset=r["owner_offset"], d=r["d"], developed_distance_faces=dev,
                             field_1e2=first_at(series, 1e-2), field_1e3=first_at(series, 1e-3),
                             stock_1e2=first_at(st, 1e-2), stock_1e3=first_at(st, 1e-3),
                             field_peak_count=int(np.argmax(series)), field_peak=float(series.max())))
    resfit = {}
    for key in ("field_1e2", "field_1e3", "stock_1e2", "stock_1e3"):
        sel = [(q["developed_distance_faces"], q[key]) for q in res_rows if q["d"] >= 3]
        resfit[key + "_faces"] = fit_line([a for a, _ in sel], [b for _, b in sel])
        sel = [(q["d"], q[key]) for q in res_rows if q["d"] >= 3]
        resfit[key + "_contacts"] = fit_line([a for a, _ in sel], [b for _, b in sel])
    sel = [(q["developed_distance_faces"], r_["T_F"]) for q in res_rows for r_ in rows
           if r_["owner_offset"] == q["owner_offset"] and q["d"] >= 3]
    resfit["field_strict_faces"] = fit_line([a for a, _ in sel], [b for _, b in sel])
    sel = [(q["developed_distance_faces"], q["d"]) for q in res_rows if q["d"] >= 3]
    resfit["journal_faces"] = fit_line([a for a, _ in sel], [b for _, b in sel])
    # A home is undecided when neither the field reading nor the journal arrives within the Tf exact counts.
    def order_at(key):
        o = dict(field_first=0, tied=0, journal_first=0, undecided=0)
        for q in res_rows:
            if q[key] < 0 and q["d"] > Tf:
                o["undecided"] += 1
            elif q[key] < 0 or q[key] > q["d"]:
                o["journal_first"] += 1
            elif q[key] == q["d"]:
                o["tied"] += 1
            else:
                o["field_first"] += 1
        return o
    order = dict(listeners=len(res_rows), window_counts=Tf, field_at_1e2_against_journal=order_at("field_1e2"),
                 field_at_1e3_against_journal=order_at("field_1e3"),
                 stock_1e3_before_field_1e3=sum(1 for q in res_rows
                                                if 0 < q["stock_1e3"] and (q["field_1e3"] < 0 or q["stock_1e3"] < q["field_1e3"])))
    log(f"{name}: float run and walks ({time.time() - t0:.0f}s)")
    return dict(window=SOURCES[name][1], seam=list(keys), patch_exact=P.size(), patch_float=P40.size(),
                exact_counts=T, float_counts=Tf, divergence_kept=bool(div_ok),
                float_divergence_change=run["div_change"],
                priority_mismatch_at_seam_ends=mismatch, seams_in_chart=int(len(ch.seams)),
                tallies=tal, first_change_of_source_change=first_change,
                homes_with_a_bridge=sum(r["bridges"] > 0 for r in rows),
                homes_with_three_bridges=sum(r["bridges"] == 3 for r in rows), relay=relay, strict_fits_contacts=strict,
                largest_contact_distance_first_read_at_count={str(k): v for k, v in sorted(jump.items())},
                resolution_fits=resfit, resolution_order=order, listeners=rows, resolution=res_rows,
                seconds=round(time.time() - t0, 1))


def run(pf_dir, cut, log):
    pf, chart = import_photon_field(pf_dir)
    arc = chart.Archive(cut)
    out = {"c_full_faces_per_count": 1 / 3 * math.sqrt(1.5), "c_full_contacts_per_count": 1 / math.sqrt(2)}
    for name, (keys, _) in SOURCES.items():
        out[name] = run_source(pf, arc, name, keys, log)
    return out
