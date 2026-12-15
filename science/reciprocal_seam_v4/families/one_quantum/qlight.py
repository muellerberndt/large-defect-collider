"""One quantum of the declared field between two small stations of released stocks.

Construction (all declared or supplied; nothing here is a reading of the archive except the wiring):

* Chart (c2). Owners are vertices, mutually enrolled gateways are seams, native faces are joined across every
  gateway that is no seam, area A_f = corners / 6. C is seams x faces, G is seams x owners. A seam is stored from
  its smaller owner a to the larger b, and E_s is the reading at a toward b.
* Field (c3, c4, c5). Gauss split E = E_L + E_T with E_L in ker C^T fixed by the charges and E_T = C q. Modes of
  M = A^-1/2 C^T C A^-1/2 with eigenvalues w_j > 0. Step phase phi_j = 2 arcsin(h sqrt(w_j) / 2), oscillator
  frequency Omega_j^2 = w_j (1 - h^2 w_j / 4), action unit kappa. Annihilation b_j = (Omega x + i pibar)/sqrt(2 kappa Omega).
  The transverse reading of seam e is Q_e = sum_j c_ej (b_j + b_j^dag) with c_ej = (C A^-1/2 u_j)_e sqrt(kappa / 2 Omega_j).
  An electric write of Delta on seam e (E at fixed flux) is the Weyl operator D(beta) with
  beta_j = Delta (C A^-1/2 u_j)_e / w_j * (Omega_j - i h w_j / 2) / sqrt(2 kappa Omega_j).
* Released exchange (v4). For a disjoint set M of active contacts, U_M = exp(-i H_M),
  H_M = sum_s E_s^2/108 + g sum_{e in M} (I - S_e). In the electric representation every active contact with two
  distinct labels is a two-by-two block, so U_M = U_E K with U_E = exp(-i sum_s E_s^2 / 108) and
      K |L, E> = e^{-ig} [ a(d) |L, E> + b(d) |R, E + Delta delta_e> ],
      a(d) = e^{-id} (cos w + i d sin(w)/w),   b(d) = e^{+id} i g sin(w)/w,
      d = Delta (2 E_e + Delta) / 216,   w^2 = g^2 + d^2,
  where E_e is the complete reading of seam e before the exchange.
* One count (supplied composition): U = U_B U_M = U_free * exp(-i |E_L(word)|^2 / 108) * K, with U_free the
  declared face step on the transverse modes (one-quantum phase e^{-i phi_j}).

K acts on the field through functions of Q_e and the displacement D(beta). For F(Q) D(beta) the normal-ordered form
    F(Q) D(beta) = e^{-|beta|^2/2} e^{beta.b^dag} :G(c.beta + c.b^dag + c.b): e^{-beta^*.b},
    G(z) = E_X[F(z + X)], X ~ N(0, |c|^2)
holds exactly. Lowering first and raising last makes its truncation to at most N quanta exact for P K P.
"""

from __future__ import annotations

import hashlib
import itertools
import json
import math
from collections import deque
from fractions import Fraction
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.sparse import csgraph

H = 1.0 / 3.0
KAPPA = 18.0
G_RATE = math.pi / 4
PHASE_DEN = 108.0
CHARGE = {0: 0, 1: 1, 2: 1, 3: 1, 4: 0, 5: -3}  # vacancy, three colours, upper, lower (thirds of e)


# ------------------------------------------------------------------------------------------------ archive
def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_sphere(run_dir):
    """Read one complete sphere of the release: wiring, mutual enrolment and the agreed contact priorities."""
    run_dir = Path(run_dir)
    manifest = run_dir / "manifest.json"
    info = json.loads(manifest.read_text())
    npz = run_dir.parent / info["journal"]
    want = info["files"][info["journal"]]["sha256"]
    got = sha256(npz)
    if got != want:
        raise ValueError("Archive digest differs from its manifest")
    with np.load(npz, allow_pickle=False) as z:
        nb = z["neighbors"].astype(np.int64)
        rv = z["reverse"].astype(np.int64)
        rows = z["primary_rows"]
        level = int(z["level"])
        seed = int(z["seed"])
    n = len(nb)
    slots = np.arange(3)[None, :]
    owners = np.arange(n)[:, None]
    if np.any(nb[nb, rv] != owners) or np.any(rv[nb, rv] != slots):
        raise ValueError("Wiring is not reciprocal")
    mutual = (((rows[:, 7, None] >> slots) & (rows[nb, 7] >> rv)) & 1).astype(bool)
    depth = np.ascontiguousarray(rows[:, 8:14]).view("<u2").astype(np.int64)
    if np.any(depth[nb, rv] != depth) or np.any((depth != 0) != mutual):
        raise ValueError("Priorities are not matched at both ends")
    return dict(level=level, seed=seed, owners=n, peers=nb, back=rv, enrolled=mutual, priority=depth,
                manifest_sha256=sha256(manifest), archive_sha256=got, release=info["release"])


# ------------------------------------------------------------------------------------------------ chart
class Chart:
    pass


def build_chart(w, root=0):
    """Area-weighted face chart of the enrolled component of `root` (declared construction c2)."""
    n = w["owners"]
    P, B, En = w["peers"], w["back"], w["enrolled"]
    native = -np.ones((n, 3), dtype=np.int64)
    sizes = []
    for a in range(n):
        for t in range(3):
            if native[a, t] >= 0:
                continue
            f, k, x, y = len(sizes), 0, a, t
            while native[x, y] < 0:
                native[x, y] = f
                k += 1
                x, y = P[x, y], (B[x, y] + 1) % 3
            if (x, y) != (a, t):
                raise ValueError("Dart orbit does not close")
            sizes.append(k)
    sizes = np.array(sizes)
    parent = list(range(len(sizes)))

    def find(u):
        while parent[u] != u:
            parent[u] = parent[parent[u]]
            u = parent[u]
        return u

    for a in range(n):
        for t in range(3):
            if not En[a, t]:
                u, v = find(native[a, t]), find(native[P[a, t], B[a, t]])
                if u != v:
                    parent[max(u, v)] = min(u, v)
    group = np.array([find(u) for u in range(len(sizes))])
    dist = -np.ones(n, dtype=np.int64)
    dist[root] = 0
    q = deque([root])
    while q:
        a = q.popleft()
        for t in range(3):
            if En[a, t] and dist[P[a, t]] < 0:
                dist[P[a, t]] = dist[a] + 1
                q.append(P[a, t])
    owners = np.flatnonzero(dist >= 0)
    oidx = -np.ones(n, dtype=np.int64)
    oidx[owners] = np.arange(len(owners))
    face_id, seams, left, right, prio = {}, [], [], [], []
    for a in owners:
        for t in range(3):
            b = P[a, t]
            if not En[a, t] or not a < b:
                continue
            u, v = group[native[a, t]], group[native[b, B[a, t]]]
            for g_ in (u, v):
                face_id.setdefault(g_, len(face_id))
            seams.append((a, b))
            left.append(face_id[u])
            right.append(face_id[v])
            prio.append(int(w["priority"][a, t]))
    S, F, V = len(seams), len(face_id), len(owners)
    left, right = np.array(left), np.array(right)
    bridge = left == right
    rr = np.concatenate([np.flatnonzero(~bridge)] * 2)
    cc = np.concatenate([left[~bridge], right[~bridge]])
    vv = np.concatenate([np.ones((~bridge).sum()), -np.ones((~bridge).sum())])
    C = np.zeros((S, F))
    np.add.at(C, (rr, cc), vv)
    seams = np.array(seams)
    G = np.zeros((S, V))
    G[np.arange(S), oidx[seams[:, 0]]] = 1.0
    G[np.arange(S), oidx[seams[:, 1]]] = -1.0
    corners = np.zeros(F, dtype=np.int64)
    for f0, g_ in enumerate(group):
        if g_ in face_id:
            corners[face_id[g_]] += sizes[f0]
    ch = Chart()
    ch.n, ch.V, ch.S, ch.F = n, V, S, F
    ch.owners, ch.oidx, ch.seams, ch.C, ch.G = owners, oidx, seams, C, G
    ch.corners, ch.area, ch.bridge, ch.priority = corners, corners / 6.0, bridge, np.array(prio)
    ch.native_sizes = sizes
    ch.seam_index = {(int(a), int(b)): s for s, (a, b) in enumerate(seams)}
    ch.checks = dict(V=V, S=S, F=F, euler=V - S + F, bridges=int(bridge.sum()),
                     pentagons=int((sizes == 5).sum()), hexagons=int((sizes == 6).sum()),
                     native_faces=int(len(sizes)), corners_sum=int(corners.sum()),
                     CtG_zero=bool(np.abs(C.T @ G).max() == 0))
    if V - S + F != 2 or np.abs(C.T @ G).max() != 0:
        raise ValueError("Chart identities fail")
    return ch


def seam_of(ch, a, b):
    """Index of the seam joining owners a and b and the sign of the stored orientation (+1 if a is first)."""
    if (a, b) in ch.seam_index:
        return ch.seam_index[(a, b)], 1
    if (b, a) in ch.seam_index:
        return ch.seam_index[(b, a)], -1
    raise KeyError((a, b))


def face_rings(ch, faces):
    adj = (np.abs(ch.C).T @ np.abs(ch.C)) > 0
    ring = -np.ones(ch.F, dtype=np.int64)
    ring[list(faces)] = 0
    q = deque(faces)
    while q:
        f = q.popleft()
        for g_ in np.flatnonzero(adj[f]):
            if ring[g_] < 0:
                ring[g_] = ring[f] + 1
                q.append(g_)
    return ring


def seam_ring(ch, s_from, s_to):
    """Ring distance used by the cone: least ring (from the faces of s_from) of a face bounded by s_to."""
    faces = list(np.flatnonzero(ch.C[s_from] != 0))
    ring = face_rings(ch, faces)
    tf = np.flatnonzero(ch.C[s_to] != 0)
    return int(ring[tf].min())


# ------------------------------------------------------------------------------------------------ field
class Field:
    """Normal modes of the declared step on a chart (or on a patch with frozen exterior)."""

    def __init__(self, ch, h=H, kappa=KAPPA, faces=None):
        C = ch.C if faces is None else ch.C[:, faces]
        A = ch.area if faces is None else ch.area[faces]
        Ah = 1.0 / np.sqrt(A)
        M = (Ah[:, None] * (C.T @ C)) * Ah[None, :]
        w, U = np.linalg.eigh(M)
        keep = w > 1e-9 * max(1.0, w.max())
        self.null = int((~keep).sum())
        self.w, self.U = w[keep], U[:, keep]
        self.h, self.kappa = h, kappa
        self.Omega = np.sqrt(self.w * (1 - h * h * self.w / 4))
        self.phi = 2 * np.arcsin(h * np.sqrt(self.w) / 2)
        self.T = C @ (Ah[:, None] * self.U)          # seams x modes: (C A^-1/2 u_j)_e
        self.K = len(self.w)
        # projector on range C (transverse part of a seam vector)
        Tn = self.T / np.sqrt(self.w)[None, :]          # orthonormal columns spanning range C
        self.PT = Tn @ Tn.T
        self.C, self.A = C, A

    def c(self, e):
        """Coefficients of the transverse reading Q_e = sum_j c_j (b_j + b_j^dag)."""
        return self.T[e] * np.sqrt(self.kappa / (2 * self.Omega))

    def beta(self, e, delta):
        """Coherent amplitude of an electric write `delta` on seam e (at fixed flux)."""
        xi = delta * self.T[e] / self.w
        return xi * (self.Omega - 1j * self.h * self.w / 2) / np.sqrt(2 * self.kappa * self.Omega)


def longitudinal(ch, charge_by_owner):
    """E_L in ker C^T with outward flux equal to the charge at every owner (thirds of e)."""
    rho = np.zeros(ch.V)
    for o, qv in charge_by_owner.items():
        rho[ch.oidx[o]] += qv
    if abs(rho.sum()) > 1e-12:
        raise ValueError("A closed sphere needs zero total charge")
    Lap = ch.G.T @ ch.G
    phi = np.linalg.lstsq(Lap, rho, rcond=None)[0]
    E = ch.G @ phi
    if np.abs(ch.G.T @ E - rho).max() > 1e-9 or np.abs(ch.C.T @ E).max() > 1e-9:
        raise ValueError("Electrostatic solve failed")
    return E


# ------------------------------------------------------------------------------------------------ v4 contact
def contact_amplitudes(d, g=G_RATE):
    """Stay and hop amplitudes of one released contact after removing e^{-ig} and the electric half."""
    d = np.asarray(d, dtype=complex)
    s = g * g + d * d
    r = np.sqrt(s)
    cosw = np.cos(r)
    sinc = np.where(np.abs(r) > 0, np.sin(r) / np.where(np.abs(r) > 0, r, 1), 1.0)
    a = np.exp(-1j * d) * (cosw + 1j * d * sinc)
    b = np.exp(1j * d) * 1j * g * sinc
    return a, b


def d_of(E, delta):
    return delta * (2 * E + delta) / 216.0


# ------------------------------------------------------------------------------------------------ Fock space
class Fock:
    """Bosonic Fock space of K modes truncated at N quanta, with sparse lowering operators."""

    def __init__(self, K, N):
        self.K, self.N = K, N
        states = [()]
        for n in range(1, N + 1):
            states.extend(itertools.combinations_with_replacement(range(K), n))
        self.states = states
        self.index = {s: i for i, s in enumerate(states)}
        self.dim = len(states)
        self.nq = np.array([len(s) for s in states])
        rows, cols, modes, vals = [], [], [], []
        for i, s in enumerate(states):
            for j in set(s):
                t = list(s)
                t.remove(j)
                rows.append(self.index[tuple(t)])
                cols.append(i)
                modes.append(j)
                vals.append(math.sqrt(s.count(j)))
        self._r, self._c = np.array(rows, dtype=np.int64), np.array(cols, dtype=np.int64)
        self._m, self._v = np.array(modes, dtype=np.int64), np.array(vals)

    def lowering(self, vec):
        """Sparse matrix of sum_j vec_j b_j."""
        vec = np.asarray(vec)
        return sp.csr_matrix((vec[self._m] * self._v, (self._r, self._c)), shape=(self.dim, self.dim))

    def phases(self, phi):
        p = np.zeros(self.dim)
        for i, s in enumerate(self.states):
            p[i] = sum(phi[j] for j in s)
        return np.exp(-1j * p)


def gh_moments(F, z0, sigma, kmax, nodes=96):
    """G^(k)(z0) = E[F^(k)(z0 + X)], X ~ N(0, sigma^2), for k = 0..kmax, by Gauss-Hermite with Hermite weights."""
    x, wts = np.polynomial.hermite_e.hermegauss(nodes)
    wts = wts / wts.sum()
    vals = F(z0 + sigma * x)
    out = []
    for k in range(kmax + 1):
        hk = np.polynomial.hermite_e.hermeval(x, [0] * k + [1])
        out.append(np.sum(wts * vals * hk) / sigma ** k)
    return np.array(out)


class FieldOp:
    """P O P for O = F(Q_e) D(beta) on a truncated Fock space, applied to vectors (exact normal-ordered form)."""

    def __init__(self, fock, c, beta, Gk):
        self.fock = fock
        self.N = fock.N
        self.Lc = fock.lowering(c)
        self.Rc = self.Lc.T.tocsr()
        if beta is None:
            self.Lb = self.Rb = None
            self.E = 1.0
        else:
            self.Lb = fock.lowering(np.conj(beta))
            self.Rb = fock.lowering(beta).T.tocsr()
            self.E = math.exp(-float(np.vdot(beta, beta).real) / 2)
        self.Gk = Gk

    def apply(self, v):
        N = self.N
        if self.Lb is not None:
            y, t = v.copy(), v.copy()
            for n in range(1, N + 1):
                t = -(self.Lb @ t) / n
                y = y + t
        else:
            y = v
        lows = [y]
        for q in range(1, N + 1):
            lows.append(self.Lc @ lows[-1])
        z = np.zeros_like(v)
        for p in range(N + 1):
            acc = np.zeros_like(v)
            for q in range(N + 1):
                acc = acc + self.Gk[p + q] / math.factorial(q) * lows[q]
            for _ in range(p):
                acc = self.Rc @ acc
            z = z + acc / math.factorial(p)
        if self.Rb is not None:
            out, t = z.copy(), z.copy()
            for n in range(1, N + 1):
                t = (self.Rb @ t) / n
                out = out + t
        else:
            out = z
        return self.E * out


# ------------------------------------------------------------------------------------------------ stations
def layers_of(contacts):
    """v4 schedule: each contact goes to the earliest layer after earlier contacts sharing an end."""
    ready, layers = {}, []
    for k, (a, b) in enumerate(contacts):
        layer = max(ready.get(a, 0), ready.get(b, 0))
        while layer >= len(layers):
            layers.append([])
        layers[layer].append(k)
        ready[a] = ready[b] = layer + 1
    return [tuple(x) for x in layers]


class Station:
    """A path of homes holding one lower among vacancies; contacts in agreed priority order."""

    def __init__(self, ch, homes, name):
        self.name = name
        self.homes = tuple(int(h) for h in homes)
        pairs = list(zip(self.homes, self.homes[1:]))
        info = []
        for a, b in pairs:
            s, sg = seam_of(ch, a, b)
            info.append((int(ch.priority[s]), (a, b), s, sg))
        if any(p <= 0 for p, *_ in info) or len({p for p, *_ in info}) != len(info):
            raise ValueError("Station contacts need distinct registered priorities")
        info.sort()
        self.priorities = [p for p, *_ in info]
        self.contacts = [x[1] for x in info]
        self.seams = [x[2] for x in info]
        self.signs = [x[3] for x in info]
        self.layers = layers_of(self.contacts)
        self.period = len(self.layers)
        self.m = len(self.homes)
        self.bridges = [bool(ch.bridge[s]) for s in self.seams]


def static_charges(stations, positions, compensators):
    chg = dict(compensators)
    for st, p in zip(stations, positions):
        o = st.homes[p]
        chg[o] = chg.get(o, 0) + CHARGE[5]
    return chg


class Coulomb:
    """E_L = G L^+ rho for any configuration (L the owner Laplacian of the enrolled graph)."""

    def __init__(self, ch):
        self.ch = ch
        L = ch.G.T @ ch.G
        self.Lp = np.linalg.pinv(L, hermitian=True)

    def field(self, charge_by_owner):
        rho = np.zeros(self.ch.V)
        for o, qv in charge_by_owner.items():
            rho[self.ch.oidx[o]] += qv
        if abs(rho.sum()) > 1e-9:
            raise ValueError("Total charge must vanish on a closed sphere")
        return self.ch.G @ (self.Lp @ rho)


def bare_period(st, EL_of_pos, g=G_RATE, field_blind=False):
    """Matter-only period unitary of one station with the transverse field frozen at zero (v4 law on the static
    field). EL_of_pos[p] is the seam field vector with the lower at position p (other charges fixed)."""
    T = np.eye(st.m, dtype=complex)
    for U in bare_layers(st, EL_of_pos, g, field_blind):
        T = U @ T
    return T


def bare_layers(st, EL_of_pos, g=G_RATE, field_blind=False):
    """The one-count unitaries of the station's layers, in schedule order (same conventions as bare_period)."""
    m = st.m
    out = []
    for layer in st.layers:
        U = np.zeros((m, m), dtype=complex)
        for p in range(m):
            col = {p: 1.0 + 0j}
            for k in layer:
                a, b = st.contacts[k]
                ia, ib = st.homes.index(a), st.homes.index(b)
                new = {}
                for pp, amp in col.items():
                    if pp not in (ia, ib):
                        new[pp] = new.get(pp, 0) + amp
                        continue
                    other = ib if pp == ia else ia
                    s, sg = st.seams[k], st.signs[k]
                    # stored orientation runs from the smaller owner; sg=+1 if a is stored first
                    frm = st.homes[pp]
                    stored_from_a = (frm == a) == (sg == 1)
                    dl = (CHARGE[0] - CHARGE[5]) * (1 if stored_from_a else -1)
                    E = EL_of_pos[pp][s]
                    aa, bb = contact_amplitudes(0.0 if field_blind else d_of(E, dl), g)
                    new[pp] = new.get(pp, 0) + amp * np.exp(-1j * g) * aa
                    new[other] = new.get(other, 0) + amp * np.exp(-1j * g) * bb
                col = new
            for pp, amp in col.items():
                EL = EL_of_pos[pp]
                U[pp, p] += amp * np.exp(-1j * float(EL @ EL) / PHASE_DEN)
        out.append(U)
    return out


def floquet(T):
    """Eigenphases per period in (-pi, pi] and orthonormal eigenvectors of a unitary period."""
    lam, V = np.linalg.eig(T)
    ph = np.angle(lam)
    # orthonormalize (T is unitary; degenerate cases are not expected here)
    V, _ = np.linalg.qr(V)
    return ph, V


def in_band(omega_period, period, phi_min, phi_max):
    """Resonant one-quantum emission needs omega = period * phi (mod 2 pi) with phi in the band."""
    om = np.mod(omega_period, 2 * math.pi)
    return (om > period * phi_min) and (om <= period * phi_max), om / period


# ------------------------------------------------------------------------------------------------ dynamics
class System:
    """Stations of released stocks coupled to the quantized declared field on one chart.

    State psi[word, fock] with word = tuple of lower positions, one per station. One count applies, in order,
    the released exchange of every station's active layer (K), the Coulomb phase of the new words, and the free
    face step (unless withheld)."""

    def __init__(self, ch, field, fock, stations, compensators, coulomb=None, g=G_RATE, nodes=96):
        self.ch, self.f, self.fock, self.stations = ch, field, fock, stations
        self.comp = dict(compensators)
        self.g = g
        self.nodes = nodes
        self.coul = coulomb or Coulomb(ch)
        self.words = list(itertools.product(*[range(s.m) for s in stations]))
        self.widx = {w: i for i, w in enumerate(self.words)}
        self.EL = [self.coul.field(static_charges(stations, w, self.comp)) for w in self.words]
        self.cphase = np.array([np.exp(-1j * float(E @ E) / PHASE_DEN) for E in self.EL])
        self.free = fock.phases(field.phi)
        self._ops = {}
        self._low = {}
        self._dops = {}
        self.gamma = [station_gamma(field, st) for st in stations]

    def dop(self, beta):
        key = tuple(np.round(np.concatenate([beta.real, beta.imag]), 13))
        if key not in self._dops:
            self._dops[key] = displacement_op(self.fock, beta)
        return self._dops[key]

    def _c(self, s):
        if s not in self._low:
            self._low[s] = self.f.c(s)
        return self._low[s]

    def ops(self, s, Ee, dl):
        key = (s, round(float(Ee), 12), dl)
        if key not in self._ops:
            c = self._c(s)
            sig = math.sqrt(float(c @ c))
            bt = self.f.beta(s, dl)
            shift = 2 * float(np.real(c @ bt))
            N = self.fock.N
            Fa = lambda Q: contact_amplitudes(d_of(Ee + Q, dl), self.g)[0]
            Fb = lambda Q: contact_amplitudes(d_of(Ee + Q - shift, dl), self.g)[1]
            if sig == 0:  # bridge: no transverse coupling
                ga = np.array([Fa(0.0)] + [0] * (2 * N), dtype=complex)
                gb = np.array([Fb(0.0)] + [0] * (2 * N), dtype=complex)
            else:
                ga = gh_moments(Fa, 0.0, sig, 2 * N, self.nodes)
                gb = gh_moments(Fb, complex(c @ bt), sig, 2 * N, self.nodes)
            self._ops[key] = (FieldOp(self.fock, c, None, ga), FieldOp(self.fock, c, bt, gb))
        return self._ops[key]

    def vacuum_state(self, amps):
        """amps: list of station matter vectors (length m each). Field in its vacuum."""
        psi = np.zeros((len(self.words), self.fock.dim), dtype=complex)
        for i, w in enumerate(self.words):
            psi[i, 0] = np.prod([a[p] for a, p in zip(amps, w)])
        return psi

    def count(self, psi, n, free=True):
        """Apply count n (n = 1, 2, ...): every station's layer (n-1) mod period."""
        g = self.g
        for si, st in enumerate(self.stations):
            layer = st.layers[(n - 1) % st.period]
            for k in layer:
                a, b = st.contacts[k]
                ia, ib = st.homes.index(a), st.homes.index(b)
                s, sg = st.seams[k], st.signs[k]
                new = np.zeros_like(psi)
                for i, w in enumerate(self.words):
                    p = w[si]
                    if p not in (ia, ib):
                        new[i] += psi[i]
                        continue
                    if not psi[i].any():
                        continue
                    other = ib if p == ia else ia
                    frm = st.homes[p]
                    dl = 3 if ((frm == a) == (sg == 1)) else -3
                    Ee = self.EL[i][s]
                    stay, hop = self.ops(s, Ee, dl)
                    w2 = list(w)
                    w2[si] = other
                    j = self.widx[tuple(w2)]
                    new[i] += np.exp(-1j * g) * stay.apply(psi[i])
                    new[j] += np.exp(-1j * g) * hop.apply(psi[i])
                psi = new
        psi = psi * self.cphase[:, None]
        if free:
            psi = psi * self.free[None, :]
        return psi

    def station_rho(self, psi, si):
        """Reduced density matrix of station si (trace over field and other stations)."""
        m = self.stations[si].m
        rho = np.zeros((m, m), dtype=complex)
        groups = {}
        for i, w in enumerate(self.words):
            rest = w[:si] + w[si + 1:]
            groups.setdefault(rest, {})[w[si]] = i
        for rest, d in groups.items():
            X = np.array([psi[d[p]] if p in d else np.zeros(self.fock.dim) for p in range(m)])
            rho += X.conj() @ X.T
        return rho.T  # rho[p, p'] = sum psi[p] psi[p']^*

    def joint_probs(self, psi, projs):
        """Probability that every station si lies in its projector projs[si] (m x m Hermitian), jointly."""
        # build the joint projector acting on the word index
        dims = [s.m for s in self.stations]
        X = psi.reshape(*dims, self.fock.dim)
        for si, Pm in enumerate(projs):
            X = np.moveaxis(np.tensordot(Pm, X, axes=([1], [si])), 0, si)
        return float(np.vdot(psi.reshape(-1), X.reshape(-1)).real)

    def quanta(self, psi):
        w = (np.abs(psi) ** 2).sum(axis=0)
        return np.array([w[self.fock.nq == k].sum() for k in range(self.fock.N + 1)])


# ------------------------------------------------------------------------------------------------ local frames
def station_gamma(field, st):
    """Transverse displacement carried by each lower position, relative to the middle home of the path.

    Moving the lower along the path by released exchanges shifts E only on the seams it crosses; the
    transverse part of that local shift is the Weyl displacement gamma_p. Operators |p><p'| (x) D(gamma_p -
    gamma_p') are the local (gauge-invariant) transition operators of the station."""
    mid = st.m // 2
    gam = [None] * st.m
    gam[mid] = np.zeros(field.K, dtype=complex)
    for direction in (-1, 1):
        cur = mid
        acc = np.zeros(field.K, dtype=complex)
        while 0 <= cur + direction < st.m:
            nxt = cur + direction
            a, b = st.homes[cur], st.homes[nxt]
            s, sg = seam_of_station(st, a, b)
            dl = 3 if sg == 1 else -3        # lower leaves the stored-first owner: +3 on the stored reading
            acc = acc + field.beta(s, dl)
            gam[nxt] = acc.copy()
            cur = nxt
    return gam


def seam_of_station(st, a, b):
    for (u, v), s, sg in zip(st.contacts, st.seams, st.signs):
        if (u, v) == (a, b):
            return s, (1 if sg == 1 else -1)
        if (u, v) == (b, a):
            return s, (-1 if sg == 1 else 1)
    raise KeyError((a, b))


def displacement_op(fock, beta):
    return FieldOp(fock, np.zeros(fock.K), beta, np.array([1.0] + [0.0] * (2 * fock.N), dtype=complex))


def dressed_state(sysm, amps):
    """Local preparation: each station in matter vector amps[s] with its own local field shifts, field vacuum."""
    psi = np.zeros((len(sysm.words), sysm.fock.dim), dtype=complex)
    vac = np.zeros(sysm.fock.dim, dtype=complex)
    vac[0] = 1
    for i, w in enumerate(sysm.words):
        amp = np.prod([a[p] for a, p in zip(amps, w)])
        if amp == 0:
            continue
        beta = sum(sysm.gamma[s][p] for s, p in enumerate(w))
        psi[i] = amp * sysm.dop(beta).apply(vac)
    return psi


def local_expect(sysm, psi, projs):
    """<psi| (x)_s Pi_s^local |psi> with Pi_s^local = sum Pi[p,p'] |p><p'| (x) D(gamma_p - gamma_p').
    projs: dict station index -> m x m matrix; other stations are traced out."""
    keys = sorted(projs)
    total = 0j
    for i, w in enumerate(sysm.words):
        if not psi[i].any():
            continue
        # enumerate partner words w' differing only on the projected stations
        for combo in itertools.product(*[range(sysm.stations[s].m) for s in keys]):
            w2 = list(w)
            weight = 1.0 + 0j
            beta = np.zeros(sysm.fock.K, dtype=complex)
            for s, p2 in zip(keys, combo):
                weight *= projs[s][w[s], p2]
                w2[s] = p2
                beta = beta + sysm.gamma[s][w[s]] - sysm.gamma[s][p2]
            if weight == 0:
                continue
            j = sysm.widx[tuple(w2)]
            if not psi[j].any():
                continue
            total += weight * np.vdot(psi[i], sysm.dop(beta).apply(psi[j]))
    return float(total.real)


# ------------------------------------------------------------------------------------------------ batched engine
class SeamOps:
    """Shared sparse pieces for one seam and one write: P O P = E e^{beta.b^dag} :G(z0 + c.b^dag + c.b): e^{-beta^*.b}."""

    def __init__(self, fock, c, beta):
        self.N = fock.N
        self.Lc = fock.lowering(c)
        self.Rc = self.Lc.T.tocsr()
        if beta is None:
            self.Lb = self.Rb = None
            self.E = 1.0
        else:
            self.Lb = fock.lowering(np.conj(beta))
            self.Rb = fock.lowering(beta).T.tocsr()
            self.E = math.exp(-float(np.vdot(beta, beta).real) / 2)

    def apply(self, Y, Gk):
        """Y: dim x M block of field vectors; Gk: (2N+1) x M normal-ordered moments, one column per vector."""
        N = self.N
        out = np.empty((Y.shape[0], Y.shape[1]), dtype=complex)
        fac = [1.0 / math.factorial(k) for k in range(N + 1)]
        for m in range(Y.shape[1]):
            y = np.array(Y[:, m], dtype=complex)
            if self.Lb is not None:
                t = y
                for n in range(1, N + 1):
                    t = self.Lb @ t
                    t *= -1.0 / n
                    y += t
            lows = [y]
            for _ in range(N):
                lows.append(self.Lc @ lows[-1])
            g = Gk[:, m]
            z = None
            for p in range(N, -1, -1):
                acc = g[p] * lows[0]
                for qq in range(1, N + 1):
                    acc += (g[p + qq] * fac[qq]) * lows[qq]
                if z is not None:
                    acc += self.Rc @ z
                if p > 0:
                    acc *= 1.0 / p
                z = acc
            if self.Rb is not None:
                res, t = z.copy(), z
                for n in range(1, N + 1):
                    t = self.Rb @ t
                    t *= 1.0 / n
                    res += t
            else:
                res = z
            out[:, m] = res
        out *= self.E
        return out


class Engine(System):
    """Batched version of System.count (same mathematics)."""

    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self._seamops = {}
        self._moments = {}
        self._plan = {}

    def seamops(self, s, dl):
        key = (s, dl)
        if key not in self._seamops:
            c = self._c(s)
            self._seamops[key] = (SeamOps(self.fock, c, None), SeamOps(self.fock, c, self.f.beta(s, dl)))
        return self._seamops[key]

    def moments(self, s, Ee, dl):
        key = (s, round(float(Ee), 12), dl)
        if key not in self._moments:
            c = self._c(s)
            sig = math.sqrt(float(c @ c))
            bt = self.f.beta(s, dl)
            shift = 2 * float(np.real(c @ bt))
            N = self.fock.N
            Fa = lambda Q: contact_amplitudes(d_of(Ee + Q, dl), self.g)[0]
            Fb = lambda Q: contact_amplitudes(d_of(Ee + Q - shift, dl), self.g)[1]
            if sig == 0:
                ga = np.array([Fa(0.0)] + [0] * (2 * N), dtype=complex)
                gb = np.array([Fb(0.0)] + [0] * (2 * N), dtype=complex)
            else:
                ga = gh_moments(Fa, 0.0, sig, 2 * N, self.nodes)
                gb = gh_moments(Fb, complex(c @ bt), sig, 2 * N, self.nodes)
            self._moments[key] = (ga, gb)
        return self._moments[key]

    def plan(self, si, k):
        key = (si, k)
        if key not in self._plan:
            st = self.stations[si]
            a, b = st.contacts[k]
            ia, ib = st.homes.index(a), st.homes.index(b)
            s, sg = st.seams[k], st.signs[k]
            idle, groups = [], {}
            for i, w in enumerate(self.words):
                p = w[si]
                if p not in (ia, ib):
                    idle.append(i)
                    continue
                other = ib if p == ia else ia
                frm = st.homes[p]
                dl = 3 if ((frm == a) == (sg == 1)) else -3
                w2 = list(w)
                w2[si] = other
                groups.setdefault(dl, []).append((i, self.widx[tuple(w2)]))
            out = []
            for dl, pairs in groups.items():
                src = np.array([i for i, _ in pairs])
                dst = np.array([j for _, j in pairs])
                ga = np.array([self.moments(s, self.EL[i][s], dl)[0] for i in src]).T
                gb = np.array([self.moments(s, self.EL[i][s], dl)[1] for i in src]).T
                out.append((dl, src, dst, ga, gb))
            self._plan[key] = (np.array(idle, dtype=np.int64), s, out)
        return self._plan[key]

    def count(self, psi, n, free=True):
        eg = np.exp(-1j * self.g)
        for si, st in enumerate(self.stations):
            for k in st.layers[(n - 1) % st.period]:
                idle, s, groups = self.plan(si, k)
                new = np.zeros_like(psi)
                if len(idle):
                    new[idle] = psi[idle]
                for dl, src, dst, ga, gb in groups:
                    stay_op, hop_op = self.seamops(s, dl)
                    Y = psi[src].T
                    new[src] += (eg * stay_op.apply(Y, ga)).T
                    new[dst] += (eg * hop_op.apply(Y, gb)).T
                psi = new
        psi = psi * self.cphase[:, None]
        if free:
            psi = psi * self.free[None, :]
        return psi

    def local_expect(self, psi, projs):
        """Batched local_expect: <psi| (x)_s Pi_s^local |psi>, other stations traced."""
        keys = sorted(projs)
        groups = {}
        for i, w in enumerate(self.words):
            for combo in itertools.product(*[range(self.stations[s].m) for s in keys]):
                weight = 1.0 + 0j
                w2 = list(w)
                tag = []
                for s, p2 in zip(keys, combo):
                    weight *= projs[s][w[s], p2]
                    w2[s] = p2
                    tag.append((s, w[s], p2))
                if weight == 0:
                    continue
                groups.setdefault(tuple(tag), []).append((i, self.widx[tuple(w2)], weight))
        total = 0j
        for tag, items in groups.items():
            beta = np.zeros(self.fock.K, dtype=complex)
            for s, p, p2 in tag:
                beta = beta + self.gamma[s][p] - self.gamma[s][p2]
            src = np.array([j for _, j, _ in items])
            dst = np.array([i for i, _, _ in items])
            wts = np.array([x for _, _, x in items])
            if np.allclose(beta, 0):
                Z = psi[src].T
            else:
                Z = self.dop(beta).apply(psi[src].T)
            total += np.sum(wts * np.einsum('ij,ji->i', psi[dst].conj(), Z))
        return float(total.real)


# ------------------------------------------------------------------------------------------------ local readers
def _rows(words, sis):
    """Word indices grouped by the positions of stations `sis`, each group ordered by the other positions."""
    groups = {}
    for i, w in enumerate(words):
        groups.setdefault(tuple(w[s] for s in sis), []).append(i)
    return {k: np.array(v, dtype=np.int64) for k, v in groups.items()}


def local_rho(eng, psi, si):
    """Local reduced matrix of station si: rho[p', p] = <|p><p'| (x) D(gamma_p - gamma_p')>; the level population
    of a matter vector v is v^dag rho v. Other stations and the field are traced out."""
    m = eng.stations[si].m
    rows = _rows(eng.words, [si])
    R = np.zeros((m, m), dtype=complex)
    for p in range(m):
        R[p, p] = np.sum(np.abs(psi[rows[(p,)]]) ** 2)
    for p in range(m):
        for p2 in range(p + 1, m):
            beta = eng.gamma[si][p] - eng.gamma[si][p2]
            Z = eng.dop(beta).apply(psi[rows[(p2,)]].T)
            R[p, p2] = np.sum(np.conj(psi[rows[(p,)]]).T * Z)
            R[p2, p] = np.conj(R[p, p2])
    return R.T


def local_joint(eng, psi, sis, vecs):
    """<(x)_s Pi_s> for Pi_s = |v_s><v_s| dressed locally on stations sis (all others traced)."""
    rows = _rows(eng.words, sis)
    combos = sorted(rows)
    total = 0.0
    for a, c1 in enumerate(combos):
        for c2 in combos[a:]:
            wgt = 1.0 + 0j
            beta = np.zeros(eng.fock.K, dtype=complex)
            for s, v, p1, p2 in zip(sis, vecs, c1, c2):
                wgt *= v[p1] * np.conj(v[p2])
                beta = beta + eng.gamma[s][p1] - eng.gamma[s][p2]
            if wgt == 0:
                continue
            if c1 == c2:
                total += float(np.real(wgt * np.sum(np.abs(psi[rows[c1]]) ** 2)))
                continue
            Z = displacement_op(eng.fock, beta).apply(psi[rows[c2]].T)
            val = wgt * np.sum(np.conj(psi[rows[c1]]).T * Z)
            total += 2.0 * float(np.real(val))
    return total


class Decoupled(Engine):
    """Planted wrong law: the exchange ignores the electric reading (d = 0, the parent-law situation in which a
    shift of the incoming reading changes no exchange) and writes no transverse field. The Coulomb phase of the
    word is kept. (Reading only the Coulomb part instead would not be unitary: the Coulomb part of a write is not
    the whole write.)"""

    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self.gamma = [[np.zeros(self.f.K, dtype=complex) for _ in range(st.m)] for st in self.stations]

    def seamops(self, s, dl):
        key = (s, dl)
        if key not in self._seamops:
            z = np.zeros(self.f.K)
            self._seamops[key] = (SeamOps(self.fock, z, None), SeamOps(self.fock, z, None))
        return self._seamops[key]

    def moments(self, s, Ee, dl):
        key = (s, round(float(Ee), 12), dl)
        if key not in self._moments:
            N = self.fock.N
            a0, b0 = contact_amplitudes(0.0, self.g)
            self._moments[key] = (np.array([a0] + [0] * (2 * N), dtype=complex),
                                  np.array([b0] + [0] * (2 * N), dtype=complex))
        return self._moments[key]


# ------------------------------------------------------------------------------------------------ selection rules
def hop_distances(ch):
    adj = (np.abs(ch.G).T @ np.abs(ch.G))
    np.fill_diagonal(adj, 0)
    return csgraph.shortest_path(adj, unweighted=True)


def three_home_paths(ch):
    """All paths x-y-z on two non-bridge seams with distinct registered priorities (middle y)."""
    nb = {int(o): [] for o in ch.owners}
    for s, (a, b) in enumerate(ch.seams):
        if not ch.bridge[s]:
            nb[int(a)].append(int(b))
            nb[int(b)].append(int(a))
    out = []
    for y in sorted(nb):
        for x in sorted(nb[y]):
            for z in sorted(nb[y]):
                if x < z:
                    try:
                        out.append(Station(ch, (x, y, z), "S"))
                    except ValueError:
                        pass
    return out


def face_distances(ch):
    """All-pairs face-ring distance: faces are adjacent when they share a seam."""
    adj = ((np.abs(ch.C).T @ np.abs(ch.C)) > 0).astype(float)
    np.fill_diagonal(adj, 0)
    return csgraph.shortest_path(adj, unweighted=True).astype(np.int64)


def station_ring(ch, A, B, FD=None):
    """Least face-ring distance between a face of a seam of A and a face of a seam of B."""
    if FD is None:
        return min(seam_ring(ch, a, b) for a in A.seams for b in B.seams)
    fa = sorted({int(f) for s in A.seams for f in np.flatnonzero(ch.C[s] != 0)})
    fb = sorted({int(f) for s in B.seams for f in np.flatnonzero(ch.C[s] != 0)})
    return int(FD[np.ix_(fa, fb)].min())


def compensators(ch, D, stations, per_station=3, exclude_hops=2):
    """Three colours per station at the owners farthest (enrolled-gateway hops) from its middle home, excluding
    owners within `exclude_hops` of any station home and owners already used; ties by lowest address."""
    homes = [h for st in stations for h in st.homes]
    near = set()
    for h in homes:
        near |= set(int(ch.owners[i]) for i in np.flatnonzero(D[ch.oidx[h]] <= exclude_hops))
    comp = {}
    for st in stations:
        mid = st.homes[st.m // 2]
        dist = D[ch.oidx[mid]]
        order = sorted(range(ch.V), key=lambda i: (-dist[i], int(ch.owners[i])))
        k = 0
        for i in order:
            o = int(ch.owners[i])
            if o in near or o in comp:
                continue
            comp[o] = 1
            k += 1
            if k == per_station:
                break
    return comp


def lines_of(T, period, phi_min, phi_max):
    """In-band one-quantum emissions i -> j of a period unitary: ph_j - ph_i = period * phi (mod 2 pi)."""
    lam = np.linalg.eigvals(T)
    ph = np.angle(lam)
    out = []
    for i in range(len(ph)):
        for j in range(len(ph)):
            if i == j:
                continue
            om = np.mod(ph[j] - ph[i], 2 * math.pi)
            if period * phi_min < om <= period * phi_max:
                out.append((om / period, i, j))
    return sorted(out), ph


def levels(T, period, phi_min, phi_max):
    """Eigenvectors of a station period; for three homes return (u, l, line): the lower in-band line."""
    lam, V = np.linalg.eig(T)
    V = V / np.linalg.norm(V, axis=0)
    ph = np.angle(lam)
    ls, _ = lines_of(T, period, phi_min, phi_max)
    return ph, V, ls
