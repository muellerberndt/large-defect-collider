"""Part B.1 on the complete spheres: strict fronts of the face step, the journal, the released exchange and their
supplied composition. Level 1 throughout (no observer reads a support); the journal versions are archived records."""

from fractions import Fraction
import time

import numpy as np
import scipy.sparse as sp
from scipy.sparse import csgraph

from sphere import Sphere, ModStep, exact_step

P1, P2 = 2147483629, 2147483587


def layers_rule(prios):
    """The registered `_layers` rule on a path whose contacts have priorities `prios` (in path order).
    Returns the 1-based layer of each contact and the number of layers L."""
    m = len(prios)
    order = sorted(range(m), key=lambda k: prios[k])
    ready = {}
    lay = [0] * m
    for k in order:
        a, b = k, k + 1  # path homes k and k+1
        layer = max(ready.get(a, 0), ready.get(b, 0))
        lay[k] = layer + 1
        ready[a] = ready[b] = layer + 1
    return lay, max(lay) if lay else 0


def first_passage(lay, L):
    """Earliest count at which a change at the first home reaches the last home along the path."""
    t = 0
    prev = None
    for l in lay:
        if prev is None:
            t = l
        else:
            t += (l - prev) % L
        prev = l
    return t


def seam_rho(sph, sources):
    """Face-adjacency distance (field one-step radius) from each source seam to every seam; inf if unreachable."""
    M = sph.seam_adjacency()
    return csgraph.shortest_path(M, unweighted=True, indices=np.asarray(sources))


def field_arrivals(sph, sources, T, p):
    """First count at which each owner's outward readings differ, modulo p, for unit kicks on `sources`.
    Returns arrival (owners x sources), -1 when no change through T."""
    st = ModStep(sph, p)
    S, k = sph.S, len(sources)
    E = np.zeros((S, k), np.int64)
    E[sources, np.arange(k)] = 1
    B = np.zeros((sph.F, k), np.int64)
    arrive = np.full((sph.n, k), -1, np.int64)
    E0 = E.copy()
    for n in range(1, T + 1):
        E, B = st.step(E, B)
        dE = (E - E0) % p
        ch = np.zeros((sph.n, k), bool)
        for s in range(3):
            so = sph.seam_of[:, s]
            ok = so >= 0
            ch[ok] |= dE[so[ok]] != 0
        arrive[ch & (arrive < 0)] = n
        if (arrive[sph.member] >= 0).all():
            break
    return arrive


def owner_bound(sph, rho):
    """Support bound per owner: min over its seams of rho (rho rows = sources)."""
    out = np.full((sph.n, rho.shape[0]), np.inf)
    for s in range(3):
        so = sph.seam_of[:, s]
        ok = so >= 0
        out[ok] = np.minimum(out[ok], rho[:, so[ok]].T)
    return out


def exact_first(sph, s, owners, T):
    """Exact rational first count at which each owner in `owners` reads a change from a unit kick on seam s."""
    E = {int(s): Fraction(1)}
    B = {}
    first = {int(x): -1 for x in owners}
    for n in range(1, T + 1):
        E, B = exact_step(sph, E, B)
        for x in owners:
            if first[int(x)] >= 0:
                continue
            for k in range(3):
                t = sph.seam_of[x, k]
                if t < 0:
                    continue
                val = E.get(int(t), Fraction(0)) - (1 if t == s else 0)
                if val != 0:
                    first[int(x)] = n
                    break
        if all(v >= 0 for v in first.values()):
            break
    return first


def exchange_first_passage(sph, u, dist_u, parent_u):
    """First passage of the released exchange from owner u to every owner along the breadth-first shortest path
    (parents by lowest index), with the registered layering of that path's own contacts. -1 when unreachable."""
    n = sph.n
    out = np.full(n, -1, np.int64)
    Ls = np.zeros(n, np.int64)
    prio_edge = {}
    for k in range(3):
        pass
    for x in range(n):
        if dist_u[x] <= 0 or not np.isfinite(dist_u[x]):
            if dist_u[x] == 0:
                out[x] = 0
            continue
        path = [x]
        while path[-1] != u:
            path.append(parent_u[path[-1]])
        path = path[::-1]
        prios = []
        for a, b in zip(path[:-1], path[1:]):
            slot = int(np.flatnonzero(sph.g[a] == b)[0])
            prios.append(int(sph.prio[a, slot]))
        lay, L = layers_rule(prios)
        out[x] = first_passage(lay, L)
        Ls[x] = L
    return out, Ls


def bfs_parents(sph, u):
    S = sph.S
    A = sp.coo_matrix((np.ones(2 * S), (np.r_[sph.sa, sph.sb], np.r_[sph.sb, sph.sa])), shape=(sph.n, sph.n)).tocsr()
    A.sort_indices()
    d, pred = csgraph.breadth_first_order(A, u, directed=False, return_predecessors=True)
    dist = np.full(sph.n, np.inf)
    dist[u] = 0
    for x in d[1:]:
        dist[x] = dist[pred[x]] + 1
    return dist, pred


def composite_check(sph, u, s, T, order, tree_edges, tree_layers, L):
    """Boolean dependency propagation of the supplied composition: released exchange on a tree and the face step in
    one count. Source: the label at owner u and E on seam s. order = 'exchange_first' or 'field_first'.
    Returns per count the set of influenced seams (bool array) and influenced labels."""
    Cabs = abs(sph.C).astype(bool).astype(np.int64)
    CabsT = Cabs.T.tocsr()
    Eon = np.zeros(sph.S, bool)
    Bon = np.zeros(sph.F, bool)
    lab = np.zeros(sph.n, bool)
    Eon[s] = True
    lab[u] = True
    out = []
    for n in range(1, T + 1):
        layer = ((n - 1) % L) + 1
        active = [e for e, l in zip(tree_edges, tree_layers) if l == layer]

        def exch():
            for (a, b, t) in active:
                hit = lab[a] or lab[b] or (t >= 0 and Eon[t])
                if hit:
                    lab[a] = lab[b] = True
                    if t >= 0:
                        Eon[t] = True

        def field():
            nonlocal Bon, Eon
            Bon = Bon | ((CabsT @ Eon.astype(np.int64)) > 0)
            Eon = Eon | ((Cabs @ Bon.astype(np.int64)) > 0)

        if order == "exchange_first":
            exch()
            field()
        else:
            field()
            exch()
        out.append((Eon.copy(), lab.copy()))
    return out


def geometric_rho(sph, s):
    """Face-adjacency distance counting bridges as members of their face (geometric neighbourhood)."""
    S = sph.S
    rows = np.r_[np.arange(S), np.arange(S)]
    cols = np.r_[sph.fp, sph.fm]
    G = sp.coo_matrix((np.ones(2 * S), (rows, cols)), shape=(S, sph.F)).tocsr()
    G.data[:] = 1
    M = (G @ G.T).tocsr()
    return csgraph.shortest_path(M, unweighted=True, indices=[s])[0]


def run_all_pairs(arr, level, log, batch=512):
    """Archived wiring, every linked contact as source and every home but its two ends as listener. A bridge as source
    changes no face, so the field never leaves it. Every pair with the journal first is repeated in exact fractions."""
    t0 = time.time()
    sph = Sphere(arr)
    m = sph.member
    dist_all = sph.enrolled_distance(np.arange(sph.n))
    nb = np.flatnonzero(~sph.bridge)
    t = dict(field_first=0, tied=0, journal_first=0, never_reached=0)
    late = []
    for b0 in range(0, nb.size, batch):
        src = nb[b0:b0 + batch]
        bound = owner_bound(sph, seam_rho(sph, src))
        T = int(np.nanmax(np.where(np.isfinite(bound[m]), bound[m], 0))) + 6
        a1, a2 = field_arrivals(sph, src, T, P1), field_arrivals(sph, src, T, P2)
        first = np.where((a1 >= 0) & (a2 >= 0), np.minimum(a1, a2), np.maximum(a1, a2))
        d = np.minimum(dist_all[sph.sa[src]], dist_all[sph.sb[src]]).T
        pair = m[:, None] & (d > 0) & np.isfinite(d)
        reach = pair & (first >= 0)
        t["field_first"] += int((reach & (first < d)).sum())
        t["tied"] += int((reach & (first == d)).sum())
        t["never_reached"] += int((pair & ~reach).sum())
        for x, c in zip(*np.nonzero(reach & (first > d))):
            late.append((int(src[c]), int(x), int(first[x, c]), int(d[x, c])))
        log(f"L{level} all pairs: sources {b0 + len(src)}/{nb.size} ({time.time() - t0:.0f}s)")
    t["journal_first"] = len(late)
    t["bridge_as_source"] = int(sph.bridge.sum()) * (sph.V - 2)
    agree = sum(exact_first(sph, s, [x], n)[x] == n for s, x, n, _ in late)
    return dict(level=level, enrollment="registered", contacts=sph.S, bridges=int(sph.bridge.sum()), homes=sph.V,
                pairs=sph.S * (sph.V - 2), tallies=t, journal_first_confirmed_in_fractions=int(agree),
                journal_first_pairs=[dict(contact=[int(sph.sa[s]), int(sph.sb[s])], home=x, field=n, journal=d)
                                     for s, x, n, d in late],
                seconds=round(time.time() - t0, 1))


def run_level(arr, level, full, rng, exact_sources_cap, log):
    t0 = time.time()
    sph = Sphere(arr, full=full)
    tag = f"L{level}-{'full' if full else 'registered'}"
    res = {"level": level, "enrollment": "full" if full else "registered", "owners": sph.n,
           "component": sph.V, "seams": sph.S, "faces": sph.F, "bridges": int(sph.bridge.sum()),
           "largest_face_corners": int(sph.area6.max()),
           "faces_over_6_corners": int((sph.area6 > 6).sum())}
    # F1: one-step support of the declared step on (E, B) joins only incident or face-sharing seams
    Cf = sph.C.astype(float)
    A = sph.area6 / 6.0
    hA = (1.0 / 3.0) / A
    # E' = E - h^2 C diag(1/A) C^T E + h C B ; B' = B - (h/A) C^T E
    EE = sp.identity(sph.S) - (1.0 / 3.0) * Cf @ sp.diags(hA) @ Cf.T
    allowed = (sph.seam_adjacency() + sp.identity(sph.S, dtype=np.int64, format="csr")).tocsr()
    allowed.data[:] = 1
    bad = (abs(EE) > 0).astype(np.int64) - (abs(EE) > 0).astype(np.int64).multiply(allowed)
    res["F1_entries_beyond_radius_one"] = int(bad.count_nonzero())
    # sources: every non-bridge seam
    nb = np.flatnonzero(~sph.bridge)
    big = sph.n > 2000
    if big:  # Level 4: a seeded sample of source seams keeps one run under ten minutes
        nb = np.sort(rng.choice(nb, 512, replace=False))
    res["source_seams_used"] = int(nb.size)
    dist_all = sph.enrolled_distance(np.arange(sph.n))
    m = sph.member
    tallies = dict(pairs=0, journal_first=0, tied=0, field_first=0, field_never=0)
    xt = dict(pairs=0, exchange_first=0, tied=0, field_first=0)
    cone_violations = 0
    regular_viol = 0
    regular_eq = 0
    regular_pairs = 0
    cancel_pairs = 0
    cancel_checked = 0
    cancel_exact_disagree = 0
    jump = {}
    hist = {}
    batch = 512
    exact_budget = exact_sources_cap
    for b0 in range(0, nb.size, batch):
        src = nb[b0:b0 + batch]
        rho = seam_rho(sph, src)
        bound = owner_bound(sph, rho)  # owners x sources, in counts (rho = count of first possible change)
        T = int(np.nanmax(np.where(np.isfinite(bound[m]), bound[m], 0))) + 6
        a1 = field_arrivals(sph, src, T, P1)
        a2 = field_arrivals(sph, src, T, P2)
        arr_ = np.where((a1 >= 0) & (a2 >= 0), np.minimum(a1, a2), np.maximum(a1, a2))
        du = dist_all[sph.sa[src]].T
        dv = dist_all[sph.sb[src]].T
        d = np.minimum(du, dv)
        mask = m[:, None] & (d > 0) & np.isfinite(d)
        # F2: cone
        reach = arr_ >= 0
        cone_violations += int((reach & mask & (arr_ < bound)).sum())
        # cancellations: arrival later than the support bound
        canc = reach & mask & (arr_ > bound)
        cancel_pairs += int(canc.sum())
        if canc.any() and exact_budget > 0:
            cols = np.unique(np.nonzero(canc)[1])
            for c in cols[:exact_budget]:
                xs = np.flatnonzero(canc[:, c])
                ex = exact_first(sph, int(src[c]), xs, int(arr_[xs, c].max()))
                for x in xs:
                    cancel_checked += 1
                    if ex[int(x)] != arr_[x, c]:
                        cancel_exact_disagree += 1
            exact_budget -= len(cols[:exact_budget])
        # never reached
        tallies["field_never"] += int((mask & ~reach).sum())
        sel = mask & reach
        aa, dd = arr_[sel], d[sel]
        tallies["pairs"] += int(sel.sum())
        tallies["field_first"] += int((aa < dd).sum())
        tallies["tied"] += int((aa == dd).sum())
        tallies["journal_first"] += int((aa > dd).sum())
        # jump: largest d reached at each count
        for c in np.unique(aa):
            jm = int(dd[aa == c].max())
            jump[int(c)] = max(jump.get(int(c), 0), jm)
        if full:
            ce = np.ceil(dd / 2)
            regular_pairs += int(dd.size)
            regular_viol += int((aa < ce).sum())
            regular_eq += int((aa == ce).sum())
        log(f"{tag}: sources {b0 + len(src)}/{nb.size} ({time.time() - t0:.0f}s)")
    res["F2_cone_violations"] = cone_violations
    res["cancellation_pairs"] = cancel_pairs
    res["cancellation_pairs_checked_exactly"] = cancel_checked
    res["cancellation_exact_disagreements"] = cancel_exact_disagree
    res["field_vs_journal"] = tallies
    res["largest_distance_first_read_at_count"] = {str(k): v for k, v in sorted(jump.items())[:12]}
    if full:
        res["F3_regular_bound"] = dict(pairs=regular_pairs, before_ceil_half_d=regular_viol,
                                       at_ceil_half_d=regular_eq, share_at_bound=regular_eq / max(regular_pairs, 1))
    # bridge sources and bridge-only listeners
    only_bridge = np.array([all(sph.seam_of[x, k] < 0 or sph.bridge[sph.seam_of[x, k]] for k in range(3))
                            for x in range(sph.n)]) & m
    res["bridge_sources"] = int(sph.bridge.sum())
    res["owners_with_only_bridges_or_abstentions"] = int(only_bridge.sum())
    # F4: journal
    fr = arr["first_receipts"].astype(np.int64)
    ver = fr >> 4
    mm = np.ix_(m, m)
    if not full:
        res["F4_journal_equals_distance"] = dict(pairs=int(m.sum() ** 2), equal=int((ver[mm] == dist_all[mm].T).sum()))
    owners = np.flatnonzero(m)
    if full:
        res["seconds"] = round(time.time() - t0, 1)
        return res
    # F5: exchange first passage from a sample of sources (all owners on Level 1)
    samp = owners if sph.n <= 80 else rng.choice(owners, 60 if big else 200, replace=False)
    viol = 0
    Lhist = {}
    fp_tally = dict(pairs=0, exchange_first=0, tied=0, field_first=0)
    for u in samp:
        dist_u, par = bfs_parents(sph, int(u))
        fp, Ls = exchange_first_passage(sph, int(u), dist_u, par)
        ok = (dist_u > 0) & np.isfinite(dist_u)
        viol += int((fp[ok] < dist_u[ok]).sum())
        for Lv in Ls[ok]:
            Lhist[int(Lv)] = Lhist.get(int(Lv), 0) + 1
        # compare with the field from u's first non-bridge seam
        seams_u = [sph.seam_of[u, k] for k in range(3) if sph.seam_of[u, k] >= 0 and not sph.bridge[sph.seam_of[u, k]]]
        if not seams_u:
            continue
        s = int(seams_u[0])
        a = field_arrivals(sph, np.array([s]), int(np.nanmax(np.where(np.isfinite(dist_u), dist_u, 0))) * 2 + 8, P1)[:, 0]
        other = sph.sb[s] if sph.sa[s] == u else sph.sa[s]
        sel = ok & (a >= 0) & (np.arange(sph.n) != other)
        fp_tally["pairs"] += int(sel.sum())
        fp_tally["field_first"] += int((a[sel] < fp[sel]).sum())
        fp_tally["tied"] += int((a[sel] == fp[sel]).sum())
        fp_tally["exchange_first"] += int((a[sel] > fp[sel]).sum())
    res["F5_exchange"] = dict(sources=int(len(samp)), first_passage_before_distance=viol,
                              layers_per_sweep_on_paths={str(k): v for k, v in sorted(Lhist.items())},
                              field_vs_exchange=fp_tally)
    # F6: composite bound, boolean, 40 sources, both orders
    comp = {o: dict(exceed_bound=0, exceed_field_cone_by_one=0, exceed_field_cone_by_more=0,
                    owners_reached_before_field=0, owners_reached_never_by_field=0)
            for o in ("exchange_first", "field_first")}
    comp["sources"] = 0
    for u in rng.choice(owners, min(10 if big else 40, owners.size), replace=False):
        seams_u = [sph.seam_of[u, k] for k in range(3) if sph.seam_of[u, k] >= 0 and not sph.bridge[sph.seam_of[u, k]]]
        if not seams_u:
            continue
        s = int(seams_u[0])
        dist_u, par = bfs_parents(sph, int(u))
        tree = []
        for x in range(sph.n):
            if np.isfinite(dist_u[x]) and dist_u[x] > 0:
                a_, b_ = int(par[x]), int(x)
                slot = int(np.flatnonzero(sph.g[a_] == b_)[0])
                tree.append((a_, b_, int(sph.seam_of[a_, slot]), int(sph.prio[a_, slot])))
        order = sorted(range(len(tree)), key=lambda k: tree[k][3])
        ready = {}
        lay = [0] * len(tree)
        for k in order:
            a_, b_ = tree[k][0], tree[k][1]
            l_ = max(ready.get(a_, 0), ready.get(b_, 0))
            lay[k] = l_ + 1
            ready[a_] = ready[b_] = l_ + 1
        L = max(lay)
        edges = [(a_, b_, t) for a_, b_, t, _ in tree]
        grho = geometric_rho(sph, s)
        rho_f = seam_rho(sph, [s])[0]
        T = 12
        fa = field_arrivals(sph, np.array([s]), T, P1)[:, 0]
        for orderk in ("exchange_first", "field_first"):
            hist_ = composite_check(sph, int(u), s, T, orderk, edges, lay, L)
            first_lab = np.full(sph.n, -1)
            first_seam_owner = np.full(sph.n, -1)
            for n, (Eon, lab) in enumerate(hist_, start=1):
                lim = n + 1 if orderk == "exchange_first" else n
                cc = comp[orderk]
                if np.any(Eon & (grho > lim)):
                    cc["exceed_bound"] += 1
                if np.any(Eon & np.isfinite(rho_f) & (rho_f == n + 1)):
                    cc["exceed_field_cone_by_one"] += 1
                if np.any(Eon & np.isfinite(rho_f) & (rho_f > n + 1)):
                    cc["exceed_field_cone_by_more"] += 1
                for x in range(sph.n):
                    if first_seam_owner[x] < 0 and (lab[x] or any(sph.seam_of[x, k] >= 0 and Eon[sph.seam_of[x, k]] for k in range(3))):
                        first_seam_owner[x] = n
            sel = (first_seam_owner > 0) & (np.arange(sph.n) != u)
            comp[orderk]["owners_reached_before_field"] += int((sel & (fa >= 0) & (first_seam_owner < fa)).sum())
            comp[orderk]["owners_reached_never_by_field"] += int((sel & (fa < 0)).sum())
        comp["sources"] += 1
    res["F6_composite"] = comp
    res["seconds"] = round(time.time() - t0, 1)
    return res
