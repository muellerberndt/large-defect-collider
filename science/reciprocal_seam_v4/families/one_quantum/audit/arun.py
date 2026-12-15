"""Runs on the composed count with my own engine."""
import numpy as np
from astation import Station, Config, levels, cascade, compensators, kamp
from afock import Field

TWO_PI3 = 2 * np.pi / 3


class Run:
    def __init__(self, sph, field, homes_list, comps=None, layer_mode="global", freeze_write=False):
        self.sph, self.f = sph, field
        self.st = [Station(sph, h) for h in homes_list]
        if comps is None:
            allh = [h for hs in homes_list for h in hs]
            comps = []
            for s in self.st:
                comps += compensators(sph, allh, s.middle, set(allh) | set(comps))
        self.comps = comps
        self.cfg = Config(sph, self.st, comps, layer_mode=layer_mode)
        self.c = field.c
        self.nw = len(self.cfg.words)
        self.levels = [self.station_levels(si) for si in range(len(self.st))]

    def mid_index(self, si):
        s = self.st[si]
        return s.positions.index(s.middle)

    def station_levels(self, si):
        cfg = self.cfg
        base = [self.mid_index(k) for k in range(len(self.st))]
        np_ = len(self.st[si].positions)
        idx = []
        for p in range(np_):
            w = list(base); w[si] = p; idx.append(cfg.widx[tuple(w)])
        steps = []
        for L in cfg.layers:
            Lsi = [(a, e) for a, e in L if a == si]
            U = cfg.frozen_step(Lsi)
            steps.append(U[np.ix_(idx, idx)])
        V = np.eye(np_, dtype=complex)
        for U in steps:
            V = U @ V
        th, vec = levels(V)
        out = dict(theta=th, vec=vec, steps=steps)
        if np_ == 3:
            cas = cascade(th, TWO_PI3)
            assert len(cas) == 1, cas
            t, u, l, a1, a2 = cas[0]
            out.update(t=t, u=u, l=l, line_tu=a1, line_ul=a2)
        else:
            # two levels: upper = larger theta step
            d = (th[0] - th[1]) % (2 * np.pi)
            u, l = (0, 1) if d < np.pi else (1, 0)
            out.update(u=u, l=l, line_ul=(th[u] - th[l]) % (2 * np.pi))
        return out

    def delta_of(self, si, p):
        """Transverse write (mode vector) carrying station si's lower from middle to p."""
        s = self.st[si]
        m = self.mid_index(si)
        delta = np.zeros(len(self.f.w))
        if p == m:
            return delta
        base = [self.mid_index(k) for k in range(len(self.st))]
        word = list(base)
        # path along the station: walk from m to p
        step = 1 if p > m else -1
        cur = m
        while cur != p:
            nxt = cur + step
            a, b = s.positions[cur], s.positions[nxt]
            e = self.sph.seam_index[(a, b)][0]
            w0 = list(word); w0[si] = cur
            tgt, Dl = self.cfg.hop(si, e, tuple(w0))
            delta += Dl * self.c[e]
            cur = nxt
        return delta

    def prepare(self, prep):
        """prep: list of level names ('u','l','t') or explicit vectors per station."""
        vs = []
        for si, k in enumerate(prep):
            L = self.levels[si]
            v = L["vec"][:, L[k]] if isinstance(k, str) else np.asarray(k, complex)
            vs.append(v / np.linalg.norm(v))
        self.vprep = vs
        psi = np.zeros((self.nw, self.f.fock.dim), complex)
        for k, w in enumerate(self.cfg.words):
            amp = np.prod([vs[si][p] for si, p in enumerate(w)])
            if abs(amp) < 1e-15:
                continue
            delta = sum(self.delta_of(si, p) for si, p in enumerate(w))
            psi[k] = amp * self.f.displaced_vacuum(delta)
        self.norm0 = np.linalg.norm(psi)
        return psi / self.norm0

    def step(self, psi, n):
        cfg = self.cfg
        L = cfg.layers[n % len(cfg.layers)]
        for si, e in L:
            new = np.zeros_like(psi)
            touched = np.zeros(self.nw, bool)
            for k, w in enumerate(cfg.words):
                h = cfg.hop(si, e, w)
                if h is None:
                    continue
                tgt, Dl = h
                stay, move = self.f.apply_K(e, Dl, cfg.EL[k, e], Dl * self.c[e], psi[k][None, :])
                new[k] += stay[0]; new[cfg.widx[tgt]] += move[0]
                touched[k] = True
            new[~touched] += psi[~touched]
            psi = new
        psi = psi * np.exp(-1j * cfg.ELsq / 108)[:, None]
        psi = psi * self.f.free[None, :]
        return psi

    def read(self, psi, n):
        cfg = self.cfg
        out = {}
        pw = np.sum(abs(psi) ** 2, axis=1)
        out["norm"] = float(pw.sum())
        pn = np.bincount(self.f.fock.ntot, weights=np.sum(abs(psi) ** 2, axis=0), minlength=self.f.N + 1)
        out["quanta"] = pn.tolist()
        for si, s in enumerate(self.st):
            npos = len(s.positions)
            pos = np.zeros(npos)
            for k, w in enumerate(cfg.words):
                pos[w[si]] += pw[k]
            out[f"pos{si}"] = pos.tolist()
            rho = self.local_rho(psi, si)
            out[f"rho{si}"] = rho
            L = self.levels[si]
            # carry level vectors to this count's phase
            Vn = np.eye(npos, dtype=complex)
            for c_ in range(n):
                Vn = L["steps"][c_ % len(L["steps"])] @ Vn
            lev = {}
            for name in ("t", "u", "l"):
                if name in L:
                    v = Vn @ L["vec"][:, L[name]]
                    v = v / np.linalg.norm(v)
                    lev[name] = float(np.real(np.conj(v) @ rho @ v))
            out[f"lev{si}"] = lev
        return out

    def local_rho(self, psi, si):
        cfg = self.cfg
        s = self.st[si]
        npos = len(s.positions)
        deltas = [self.delta_of(si, p) for p in range(npos)]
        rho = np.zeros((npos, npos), complex)
        # group words by the other stations' positions
        groups = {}
        for k, w in enumerate(cfg.words):
            rest = w[:si] + w[si + 1:]
            groups.setdefault(rest, {})[w[si]] = k
        for rest, m in groups.items():
            for p in range(npos):
                for q in range(npos):
                    # rho_pq = <psi_q| T_{d_q - d_p} |psi_p>
                    rho[p, q] += self.f.overlap_shift(psi[m[q]], psi[m[p]], deltas[q] - deltas[p])
        return rho

    def joint_levels(self, psi, n, sis, names):
        """Joint probability that stations sis are in levels names (dressed local readers)."""
        cfg = self.cfg
        vecs = []
        for si, name in zip(sis, names):
            L = self.levels[si]
            npos = len(self.st[si].positions)
            Vn = np.eye(npos, dtype=complex)
            for c_ in range(n):
                Vn = L["steps"][c_ % len(L["steps"])] @ Vn
            v = Vn @ L["vec"][:, L[name]]; vecs.append(v / np.linalg.norm(v))
        deltas = {si: [self.delta_of(si, p) for p in range(len(self.st[si].positions))] for si in sis}
        # projected state onto product of level vectors in the undressed frame:
        # amplitude chi_rest = sum_{p_s} prod conj(v_s[p_s]) T^dag_{sum delta} psi_word
        groups = {}
        for k, w in enumerate(cfg.words):
            key = tuple(w[i] for i in range(len(w)) if i not in sis)
            groups.setdefault(key, []).append(k)
        tot = 0.0
        for key, ks in groups.items():
            # build list of (coef, delta, vec)
            terms = []
            for k in ks:
                w = cfg.words[k]
                coef = np.prod([np.conj(vecs[j][w[si]]) for j, si in enumerate(sis)])
                dl = sum(deltas[si][w[si]] for si in sis)
                terms.append((coef, dl, psi[k]))
            for c1, d1, p1 in terms:
                for c2, d2, p2 in terms:
                    # <chi|chi> with chi = sum c T_{d}^dag psi ; <T_d1^dag p1 | T_d2^dag p2> = <p1| T_{d1-d2} |p2>
                    tot += np.conj(c1) * c2 * self.f.overlap_shift(p1, p2, d1 - d2)
        return float(np.real(tot))
