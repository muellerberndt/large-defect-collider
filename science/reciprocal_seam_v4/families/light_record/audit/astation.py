"""Stations, Coulomb field, frozen-field levels and selection (own code)."""
import itertools
import numpy as np

G = np.pi / 4
Q = {0: 0, 1: 1, 2: 1, 3: 1, 4: 0, 5: -3}   # label -> charge in thirds
LOWER, VAC, COLOUR = 5, 0, 1


def hops_from(sph, src):
    d = -np.ones(sph.n, int); d[src] = 0; fr = [src]
    while fr:
        nx = []
        for a in fr:
            for b in sph.nbr[a]:
                if d[b] < 0:
                    d[b] = d[a] + 1; nx.append(b)
        fr = nx
    return d


def kamp(d):
    """K amplitudes after the electric factor: stay a(d), move b(d)."""
    w = np.sqrt(G * G + d * d)
    sw = np.sinc(w / np.pi)  # sin w / w
    a = np.exp(-1j * d) * (np.cos(w) + 1j * d * sw)
    b = np.exp(1j * d) * 1j * G * sw
    return np.exp(-1j * G) * a, np.exp(-1j * G) * b


class Station:
    def __init__(self, sph, homes):
        self.homes = tuple(int(h) for h in homes)
        self.sph = sph
        h = self.homes
        if len(h) == 3:
            e1 = sph.seam_index[(h[0], h[1])][0]; e2 = sph.seam_index[(h[1], h[2])][0]
            self.seams = [e1, e2]
            self.middle = h[1]
            # layer order by priority
            r1, r2 = sph.seam_rank[e1], sph.seam_rank[e2]
            assert r1 != r2
            self.order = [e1, e2] if r1 < r2 else [e2, e1]
        else:
            e = sph.seam_index[(h[0], h[1])][0]
            self.seams = [e]; self.order = [e]; self.middle = h[0]
        self.positions = list(h)


class Config:
    """Several stations (one lower each) with static compensators (colours)."""

    def __init__(self, sph, stations, comps, layer_mode="global"):
        self.sph = sph
        self.st = stations
        self.comps = comps  # list of owners holding a colour (+1)
        S = sph.S
        D = sph.D
        self.Dp = np.linalg.pinv(D)   # min-norm solution E_L = D^+ rho
        # joint words: tuple of positions index per station
        self.words = list(itertools.product(*[range(len(s.positions)) for s in stations]))
        self.widx = {w: k for k, w in enumerate(self.words)}
        self.EL = np.array([self.coulomb(w) for w in self.words])  # words x seams
        self.ELsq = (self.EL ** 2).sum(1)
        # layers: global v4 layer rule over all released contacts sorted by priority
        contacts = sorted([(sph.seam_rank[e], e, si) for si, s in enumerate(stations) for e in s.seams])
        ready = {}; layers = []
        for r, e, si in contacts:
            a, b = sph.seam_ends[e]
            L = max(ready.get(a, 0), ready.get(b, 0))
            while len(layers) <= L:
                layers.append([])
            layers[L].append((si, e)); ready[a] = ready[b] = L + 1
        if layer_mode == "per_station":
            P = max(len(s.order) for s in stations)
            layers = [[(si, s.order[k % len(s.order)]) for si, s in enumerate(stations)] for k in range(P)]
        self.layers = layers

    def rho(self, word):
        r = np.zeros(self.sph.n)
        for c in self.comps:
            r[c] += Q[COLOUR]
        for s, p in zip(self.st, word):
            r[s.positions[p]] += Q[LOWER]
        assert abs(r.sum()) < 1e-12
        return r

    def coulomb(self, word):
        r = self.rho(word)
        E = self.Dp @ r
        assert np.abs(self.sph.D @ E - r).max() < 1e-9
        return E

    def hop(self, si, e, word):
        """For station si and seam e: target word, Delta (outward from first end) or None."""
        s = self.st[si]
        a, b = self.sph.seam_ends[e]
        p = word[si]
        pos = s.positions[p]
        if pos not in (a, b):
            return None
        other = b if pos == a else a
        q = list(word); q[si] = s.positions.index(other)
        # labels at (a,b): lower at a -> (5,0): Delta = q(0)-q(5) = +3 ; lower at b -> -3
        Delta = 3 if pos == a else -3
        return tuple(q), Delta

    def frozen_step(self, layer):
        """Matter-only unitary of one count with the transverse field frozen at zero."""
        n = len(self.words)
        U = np.zeros((n, n), complex)
        for k, w in enumerate(self.words):
            amp = {w: 1.0 + 0j}
            for si, e in layer:
                new = {}
                for ww, A in amp.items():
                    h = self.hop(si, e, ww)
                    if h is None:
                        new[ww] = new.get(ww, 0) + A; continue
                    tgt, Dl = h
                    Ee = self.EL[self.widx[ww], e]
                    d = Dl * (2 * Ee + Dl) / 216
                    a, b = kamp(d)
                    new[ww] = new.get(ww, 0) + A * a
                    new[tgt] = new.get(tgt, 0) + A * b
                amp = new
            for ww, A in amp.items():
                U[self.widx[ww], k] += A
        # Coulomb phase after K (U_E K): phase of the output word
        U = np.exp(-1j * self.ELsq / 108)[:, None] * U
        return U

    def period(self):
        V = np.eye(len(self.words), dtype=complex)
        for L in self.layers:
            V = self.frozen_step(L) @ V
        return V


def levels(V):
    ev, vec = np.linalg.eig(V)
    th = np.mod(-np.angle(ev), 2 * np.pi)
    return th, vec


def cascade(th, band):
    """Three eigenphases: find top->upper->lower with both arcs in (0, band]."""
    res = []
    for t, u, l in itertools.permutations(range(3)):
        a1 = (th[t] - th[u]) % (2 * np.pi); a2 = (th[u] - th[l]) % (2 * np.pi)
        a3 = (th[l] - th[t]) % (2 * np.pi)
        if abs(a1 + a2 + a3 - 2 * np.pi) < 1e-9 and 0 < a1 <= band and 0 < a2 <= band:
            res.append((t, u, l, a1, a2))
    return res


def compensators(sph, station_homes_all, middle, taken):
    dm = hops_from(sph, middle)
    near = np.zeros(sph.n, bool)
    for h in station_homes_all:
        dh = hops_from(sph, h)
        near |= (dh >= 0) & (dh <= 2)
    cand = [a for a in range(sph.n) if not near[a] and a not in taken and dm[a] >= 0]
    cand.sort(key=lambda a: (-dm[a], a))
    return cand[:3]
