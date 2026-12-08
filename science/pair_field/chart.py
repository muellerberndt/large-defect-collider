"""Face chart of the enrolled gateway graph of a complete sphere, and hand-made tiny charts.

Diagnostic of the computation. The chart is the stage on which the field step runs. No observer holds it.

Conventions
-----------
Owner a, slot t is a dart. Gateway (a,t) joins dart (a,t) to dart (peers[a,t], back[a,t]).
Native face: one orbit of the dart map (a,t) -> (peers[a,t], (back[a,t]+1) mod 3). The orbit runs along its
darts, so a native face crosses each of its gateways in the direction of its own dart.
Chart face: native faces merged across every gateway that is not enrolled. Area A_f = native corners / 6.
Seam: an enrolled gateway inside the enrolled component of the root owner, stored with a < b. Its reading
E_s is the reading at a toward b (the convention of ElectricField: stored from the smaller address).
C (seams x faces): +1 for the chart face that holds dart (a,t), -1 for the chart face that holds the reverse
dart, zero row when both are the same face (a bridge). (C^T E)_f is the circulation of E around face f.
G (seams x owners): +1 at a, -1 at b. (G^T E)_v is the outward flux at owner v (Gauss reading). C^T G = 0.
"""
import json
import os
import subprocess
from collections import deque

import numpy as np
import scipy.sparse as sp
from scipy.sparse import csgraph

HERE = os.path.dirname(os.path.abspath(__file__))


class Chart:
    """Arrays of one chart. See the module text for the sign conventions."""

    def __init__(self, **kw):
        self.__dict__.update(kw)


def build_chart(wiring, full=False, root=0, sphere=True):
    """Build the chart of the enrolled component of `root`. `full` enrols every gateway (the regular screen)."""
    n = int(wiring['owners'])
    peers = np.asarray(wiring['peers'], dtype=np.int64).reshape(n, 3)
    back = np.asarray(wiring['back'], dtype=np.int64).reshape(n, 3)
    enrolled = np.asarray(wiring['enrolled'], dtype=bool).reshape(n, 3).copy()
    if full:
        enrolled[:] = True
    P, B, En = peers.tolist(), back.tolist(), enrolled.tolist()
    for a in range(n):
        for t in range(3):
            b, u = P[a][t], B[a][t]
            if P[b][u] != a or B[b][u] != t:
                raise ValueError('The wiring is not reciprocal at owner %d slot %d.' % (a, t))
            if En[a][t] != En[b][u]:
                raise ValueError('The enrolment differs between the two ends of a gateway.')
    # native faces: orbits of the dart map
    native = [[-1] * 3 for _ in range(n)]
    sizes = []
    for a in range(n):
        for t in range(3):
            if native[a][t] >= 0:
                continue
            f, k, x, y = len(sizes), 0, a, t
            while native[x][y] < 0:
                native[x][y] = f
                k += 1
                x, y = P[x][y], (B[x][y] + 1) % 3
            if (x, y) != (a, t):
                raise ValueError('The dart map does not close its orbit.')
            sizes.append(k)
    sizes = np.array(sizes, dtype=np.int64)
    if sum(int(k) for k in sizes) != 3 * n:
        raise ValueError('Native corners do not add up to three per owner.')
    for a in range(n):
        for t in range(3):
            if native[a][t] == native[P[a][t]][B[a][t]]:
                raise ValueError('Both darts of one gateway lie in the same native face.')
    # merge native faces across gateways that are not enrolled
    parent = list(range(len(sizes)))

    def find(u):
        while parent[u] != u:
            parent[u] = parent[parent[u]]
            u = parent[u]
        return u

    for a in range(n):
        for t in range(3):
            if not En[a][t]:
                u, v = find(native[a][t]), find(native[P[a][t]][B[a][t]])
                if u != v:
                    parent[max(u, v)] = min(u, v)
    group = [find(u) for u in range(len(sizes))]
    # enrolled component of the root
    dist = np.full(n, -1, dtype=np.int64)
    dist[root] = 0
    queue = deque([root])
    while queue:
        a = queue.popleft()
        for t in range(3):
            if En[a][t] and dist[P[a][t]] < 0:
                dist[P[a][t]] = dist[a] + 1
                queue.append(P[a][t])
    owners = np.flatnonzero(dist >= 0)
    owner_index = np.full(n, -1, dtype=np.int64)
    owner_index[owners] = np.arange(len(owners))
    # seams, faces and incidences
    face_id = {}
    seams, seam_slots, left, right = [], [], [], []
    seam_of = {}
    for a in owners.tolist():
        for t in range(3):
            b = P[a][t]
            if not En[a][t] or not a < b:
                continue
            u, v = group[native[a][t]], group[native[b][B[a][t]]]
            for g in (u, v):
                if g not in face_id:
                    face_id[g] = len(face_id)
            s = len(seams)
            seam_of[(a, t)] = (s, 1)
            seam_of[(b, B[a][t])] = (s, -1)
            seams.append((a, b))
            seam_slots.append((t, B[a][t]))
            left.append(face_id[u])
            right.append(face_id[v])
    S, F, V = len(seams), len(face_id), len(owners)
    left, right = np.array(left, dtype=np.int64), np.array(right, dtype=np.int64)
    bridge = left == right
    rows = np.concatenate([np.flatnonzero(~bridge), np.flatnonzero(~bridge)])
    cols = np.concatenate([left[~bridge], right[~bridge]])
    vals = np.concatenate([np.ones((~bridge).sum()), -np.ones((~bridge).sum())])
    C = sp.csr_matrix((vals, (rows, cols)), shape=(S, F))
    seams = np.array(seams, dtype=np.int64).reshape(S, 2)
    G = sp.csr_matrix((np.concatenate([np.ones(S), -np.ones(S)]),
                       (np.concatenate([np.arange(S), np.arange(S)]),
                        np.concatenate([owner_index[seams[:, 0]], owner_index[seams[:, 1]]]))), shape=(S, V))
    corners = np.zeros(F, dtype=np.int64)
    members = np.zeros(F, dtype=np.int64)
    outside = 0
    for f0, g in enumerate(group):
        if g in face_id:
            corners[face_id[g]] += sizes[f0]
            members[face_id[g]] += 1
        else:
            outside += int(sizes[f0])
    face_of_dart = np.full((n, 3), -1, dtype=np.int64)
    for a in range(n):
        for t in range(3):
            g = group[native[a][t]]
            if g in face_id:
                face_of_dart[a, t] = face_id[g]
    chart = Chart(n=n, peers=peers, back=back, enrolled=enrolled, root=root, dist=dist, owners=owners,
                  owner_index=owner_index, seams=seams, seam_slots=np.array(seam_slots, dtype=np.int64).reshape(S, 2),
                  seam_of=seam_of, left=left, right=right, bridge=bridge, C=C, G=G, corners=corners,
                  area=corners / 6.0, members=members, native_sizes=sizes, face_of_dart=face_of_dart,
                  V=V, S=S, F=F, corners_outside=outside)
    chart.checks = check_chart(chart, sphere=sphere)
    return chart


def check_chart(chart, sphere=True):
    """Exact structural checks. Raises on a failed identity and returns the counts."""
    V, S, F = chart.V, chart.S, chart.F
    if V - S + F != 2:
        raise ValueError('Euler count V - E + F = %d differs from 2.' % (V - S + F))
    if chart.corners_outside or int(chart.corners.sum()) != 3 * chart.n:
        raise ValueError('The face areas do not add up to N/2.')
    if abs(chart.C.T @ chart.G).sum() != 0:
        raise ValueError('A gradient has circulation: C^T G differs from zero.')
    # the faces are connected through seams that are no bridges, so rank C = F - 1
    adj = (abs(chart.C).T @ abs(chart.C)).tocsr()
    ncomp, _ = csgraph.connected_components(adj, directed=False)
    if ncomp != 1:
        raise ValueError('The faces fall into %d groups.' % ncomp)
    pent = int((chart.native_sizes == 5).sum())
    hexa = int((chart.native_sizes == 6).sum())
    if sphere and (pent != 12 or pent + hexa != len(chart.native_sizes)):
        raise ValueError('A complete sphere has twelve native pentagons and hexagons otherwise.')
    per_face = np.asarray(abs(chart.C).sum(axis=0)).ravel()
    return dict(V=V, E=S, F=F, euler=V - S + F, bridges=int(chart.bridge.sum()), native_faces=int(len(chart.native_sizes)),
                native_pentagons=pent, native_hexagons=hexa, area_sum_sixths=int(chart.corners.sum()),
                largest_face_sixths=int(chart.corners.max()), unit_hexagon_faces=int((chart.corners == 6).sum()),
                stability_ratio_max=float((per_face / chart.corners).max()))


def hops(chart, owner):
    """Enrolled gateways from `owner` to every owner of the wiring (-1 outside its component)."""
    P, En = chart.peers, chart.enrolled
    d = np.full(chart.n, -1, dtype=np.int64)
    d[owner] = 0
    queue = deque([owner])
    while queue:
        a = queue.popleft()
        for t in range(3):
            b = P[a, t]
            if En[a, t] and d[b] < 0:
                d[b] = d[a] + 1
                queue.append(b)
    return d


def owner_hops(chart, owners):
    """Enrolled gateways from each of `owners` to every owner of the chart (columns in the order of
    chart.owners). The n-th record of an owner holds the origins of the owners within n gateways."""
    idx = chart.owner_index[np.asarray(owners)]
    if (idx < 0).any():
        raise ValueError('An owner lies outside the chart.')
    adj = (abs(chart.G).T @ abs(chart.G)).tolil()
    adj.setdiag(0)
    d = csgraph.shortest_path(adj.tocsr(), method='D', unweighted=True, indices=idx)
    if not np.isfinite(d).all():
        raise ValueError('The chart is not connected.')
    return np.rint(d).astype(np.int64)


def journal(chart, owner):
    """Record structure of one owner's journal from shells over enrolled gateways.

    Version k of the owner holds the home record of every owner within k enrolled gateways. `tip` is the last
    productive version D. `origins[k]` counts the origins held at version k. A version counts this owner's own
    records. It is no time shared with another observer.
    """
    d = hops(chart, owner)
    tip = int(d.max())
    shells = np.bincount(d[d >= 0], minlength=tip + 1)
    return dict(owner=int(owner), tip=tip, shells=shells, origins=np.cumsum(shells))


def face_rings(chart, seam, limit=None):
    """Ring distance from the faces of `seam` to every face: faces that share a seam are one ring apart."""
    if getattr(chart, 'face_adjacency', None) is None:
        chart.face_adjacency = (abs(chart.C).T @ abs(chart.C)).tocsr()
    adj = chart.face_adjacency
    start = np.unique(chart.C[seam].indices)
    ring = np.full(chart.F, -1, dtype=np.int64)
    ring[start] = 0
    queue = deque(start.tolist())
    while queue:
        f = queue.popleft()
        if limit is not None and ring[f] >= limit:
            continue
        for g in adj.indices[adj.indptr[f]:adj.indptr[f + 1]]:
            if ring[g] < 0:
                ring[g] = ring[f] + 1
                queue.append(g)
    return ring


def seam_rings(chart, seam):
    """Ring distance from `seam` to every seam: the least ring of a face that the seam bounds, -1 for none.

    A kick on `seam` changes the reading of a seam at ring r after r + 1 steps at the earliest (the exact cone
    of the step). A bridge bounds no face on two sides and has no ring."""
    ring = face_rings(chart, seam)
    a, b = ring[chart.left], ring[chart.right]
    low, high = np.minimum(a, b), np.maximum(a, b)
    out = np.where(low >= 0, low, high)
    out[chart.bridge] = -1
    return out


# ---- hand-made wirings ---------------------------------------------------------------------------------------
def from_rotation(rotation, abstained=()):
    """Wiring from a rotation system: per owner the three gateway names in one cyclic sense."""
    n = len(rotation)
    where = {}
    for a, row in enumerate(rotation):
        if len(row) != 3:
            raise ValueError('Every owner has three gateway slots.')
        for t, name in enumerate(row):
            where.setdefault(name, []).append((a, t))
    peers, back, enrolled = [0] * (3 * n), [0] * (3 * n), [1] * (3 * n)
    for name, ends in where.items():
        if len(ends) != 2:
            raise ValueError('Gateway %r needs two ends.' % (name,))
        (a, t), (b, u) = ends
        peers[3 * a + t], back[3 * a + t] = b, u
        peers[3 * b + u], back[3 * b + u] = a, t
        if name in abstained:
            enrolled[3 * a + t] = enrolled[3 * b + u] = 0
    return dict(owners=n, peers=peers, back=back, enrolled=enrolled)


HANDMADE = {
    # two owners joined by three gateways: three faces of area 1/3
    'theta': dict(rotation=[['bottom', 'middle', 'top'], ['top', 'middle', 'bottom']]),
    # tetrahedron: four triangles of area 1/2
    'tetra': dict(rotation=[['01', '02', '03'], ['01', '13', '12'], ['02', '12', '23'], ['03', '23', '13']]),
    # tetrahedron with gateway 23 abstained: two triangles (area 1/2) and one merged face (area 1)
    'tetra_cut': dict(rotation=[['01', '02', '03'], ['01', '13', '12'], ['02', '12', '23'], ['03', '23', '13']],
                      abstained=('23',)),
    # tetrahedron with gateways 23 and 13 abstained: seam 03 is a bridge
    'tetra_bridge': dict(rotation=[['01', '02', '03'], ['01', '13', '12'], ['02', '12', '23'], ['03', '23', '13']],
                         abstained=('23', '13')),
    # triangular prism: two triangles (area 1/2) and three quadrilaterals (area 2/3)
    'prism': dict(rotation=[['01', '03', '02'], ['12', '14', '01'], ['02', '25', '12'],
                            ['03', '34', '35'], ['45', '34', '14'], ['35', '45', '25']]),
    # prism with gateway 45 abstained
    'prism_cut': dict(rotation=[['01', '03', '02'], ['12', '14', '01'], ['02', '25', '12'],
                                ['03', '34', '35'], ['45', '34', '14'], ['35', '45', '25']], abstained=('45',)),
    # prism with gateways 45 and 03 abstained: three faces of areas 1/2, 7/6 and 4/3
    'prism_three': dict(rotation=[['01', '03', '02'], ['12', '14', '01'], ['02', '25', '12'],
                                  ['03', '34', '35'], ['45', '34', '14'], ['35', '45', '25']], abstained=('45', '03')),
}


def handmade(name):
    spec = HANDMADE[name]
    return build_chart(from_rotation(spec['rotation'], spec.get('abstained', ())), sphere=False)


def seam_between(chart, a, b, which=0):
    """Index and sign of the seam between owners a and b: sign +1 when a is the stored first owner."""
    hits = [(s, 1) for s in range(chart.S) if tuple(chart.seams[s]) == (a, b)]
    hits += [(s, -1) for s in range(chart.S) if tuple(chart.seams[s]) == (b, a)]
    if not hits:
        raise ValueError('No enrolled seam joins owners %d and %d.' % (a, b))
    return hits[which]


# ---- registered spheres --------------------------------------------------------------------------------------
def wiring_path(data, level):
    return os.path.join(data, 'pairs_L%d.json' % level)


def load_wiring(level, data):
    """Read the export of export_pairs.mjs for one level, running the export when the file is missing."""
    path = wiring_path(data, level)
    if not os.path.exists(path):
        os.makedirs(data, exist_ok=True)
        subprocess.run(['node', os.path.join(HERE, 'export_pairs.mjs'), data, str(level)], check=True,
                       stdout=subprocess.DEVNULL)
    with open(path) as handle:
        return json.load(handle)


def strict_code(wiring):
    """Labelling and sign of the strict code from the shipped kernel's column, both orientations.

    Returns per orientation: the link change of the moved word read outward from the left owner (thirds), and
    the product of the two amplitude signs. The unchanged word is w0, the moved word is w1.
    """
    out = {}
    for name, column in wiring['strictWrite'].items():
        terms = column['terms']
        if len(terms) != 4 or any(abs(t['amplitudeHalves']) != 1 for t in terms):
            raise ValueError('The strict column has four terms of amplitude one half.')
        kept = [t for t in terms if t['changeThirds'] == 0]
        moved = [t for t in terms if t['changeThirds'] != 0]
        if len(kept) != 2 or len(moved) != 2 or {t['coin'] for t in kept} != {0, 1} or {t['coin'] for t in moved} != {0, 1}:
            raise ValueError('The strict code needs one unchanged and one moved word per collar coin.')
        if len({t['changeThirds'] for t in moved}) != 1 or len({t['amplitudeHalves'] for t in kept}) != 1 \
                or len({t['amplitudeHalves'] for t in moved}) != 1:
            raise ValueError('The collar coin changes the strict code word.')
        out[name] = dict(moved_change_thirds=int(moved[0]['changeThirds']),
                         relative_sign=int(kept[0]['amplitudeHalves'] * moved[0]['amplitudeHalves']),
                         unchanged=(kept[0]['left'], kept[0]['right']), moved=(moved[0]['left'], moved[0]['right']),
                         unchanged_charge_thirds=tuple(kept[0]['chargeThirds']),
                         moved_charge_thirds=tuple(moved[0]['chargeThirds']))
    return out


def strict_pairs(wiring, chart):
    """The strict pairs of the level with their seam and the signed link displacement of the moved word.

    `displacement` is the change of the stored seam reading (at the smaller owner toward the larger) in the
    moved code word, in thirds of the charge unit. Reading owner: end 0, the smaller address.
    """
    code = strict_code(wiring)
    pairs = []
    for index, birth in enumerate(wiring['births']):
        a, b = birth['owners']
        t, u = birth['slots']
        if not a < b or chart.peers[a, t] != b or chart.back[a, t] != u:
            raise ValueError('Birth %d does not sit on its gateway.' % index)
        orientation = {2: 'double_to_vacancy', 0: 'vacancy_to_double'}[birth['loads'][0]]
        if orientation != birth['orientation'] or sorted(birth['loads']) != [0, 2]:
            raise ValueError('Birth %d has an unexpected orientation.' % index)
        seam, sign = chart.seam_of[(a, t)]
        if sign != 1:
            raise ValueError('The seam of a birth is stored from its smaller owner.')
        rule = code[orientation]
        if rule['relative_sign'] != -1:
            raise ValueError('The strict column is not the singlet of its two words.')
        pairs.append(dict(index=index, owners=(a, b), slots=(t, u), loads=tuple(birth['loads']), rank=birth['rank'],
                          orientation=orientation, seam=seam, displacement=rule['moved_change_thirds'],
                          double_owner=a if birth['loads'][0] == 2 else b, tips=tuple(birth['tips']),
                          shells=list(birth['shells'])))
    return pairs
