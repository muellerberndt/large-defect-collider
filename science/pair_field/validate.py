"""Validation of the closed forms of model.py. Every check returns its largest deviation.

1. Brute force on a hand-made three-face chart (two radiative modes): truncated Fock spaces of two local
   oscillators that are no normal modes, the step unitary, the dressed birth and the reader projector as
   explicit matrices. Single pair (phase and quadrature reader), single pair on a Coulomb background, two
   pairs (joint statistics of two echo readers, echo reader beside a word reader, the marginal of one pair
   with and without the other before and after the exact cone), one pair beside two unread pairs.
   Brute force mode by mode on registered charts (every mode, a detuned Fock basis per mode).
2. Gaussian route: overlap from the plain classical step and the vacuum covariance against the mode sums.
3. Classical limit: the mean field of the moved branch against the plain float step from the kicked seam.
4. Limits: kappa -> infinity, and a bridge seam.
5. Structure: the vacuum is invariant under the step and pure; the local form of the phase; the cross phase is
   symmetric, equals its mode form and vanishes before the exact signal cone.

report(data) returns the deviations, assert_report(report) applies the tolerances, run_all(data) does both.
Negative controls: brute_product(pibar=False) and brute_product(coupled=False) must fail assert_brute.
"""
import itertools

import numpy as np
import scipy.sparse as sp

import chart as ch
import model as md

TOL = 1e-8
STEPS = 12
KAPPAS_PRODUCT = (18.0, 9.0, 2.0)
KAPPAS_MODES = (18.0, 9.0, 2.0 * md.H / np.pi)


# ---- truncated Fock tools ----------------------------------------------------------------------------------
def oscillator(N, omega, kappa):
    """y and p of one oscillator on N Fock levels of the reference frequency omega: [y, p] = i kappa."""
    a = np.diag(np.sqrt(np.arange(1.0, N)), 1)
    return np.sqrt(kappa / (2.0 * omega)) * (a + a.T), -1j * np.sqrt(kappa * omega / 2.0) * (a - a.T)


def unitary(Hm, t):
    """exp(-i t Hm) for a Hermitian matrix through its eigenvectors."""
    lam, Q = np.linalg.eigh(Hm)
    return (Q * np.exp(-1j * t * lam)) @ Q.conj().T


def kron_all(mats):
    out = np.array([[1.0 + 0j]])
    for m in mats:
        out = np.kron(out, m)
    return out


class Brute:
    """Pairs and field on the product space of local truncated oscillators. No normal mode enters."""

    def __init__(self, chart, kicks, kappa, N=30, h=md.H, detune=0.85, background=None):
        self.chart, self.kappa, self.h, self.N = chart, float(kappa), float(h), N
        f = md.Field(chart, h)
        self.field = f
        F, S = chart.F, chart.S
        s = f.sA
        u0 = s / np.linalg.norm(s)
        v = u0.copy()
        v[0] += 1.0 if u0[0] >= 0 else -1.0
        self.B = (np.eye(F) - 2.0 * np.outer(v, v) / (v @ v))[:, 1:]       # orthonormal, orthogonal to the uniform mode
        m = F - 1
        if N ** m > 2000:
            raise ValueError('The product space is too large for dense matrices.')
        self.m, self.dim = m, N ** m
        My = self.B.T @ f.M @ self.B
        self.R = np.asarray((chart.C @ sp.diags(1.0 / s)) @ self.B)       # radiative seam readings E = R y
        self.bmat = self.B / s[:, None]                                    # face readings b = (B/sqrt A) p
        D = np.array(kicks, dtype=float).T
        self.D = D
        self.DG, _, resid = f.coulomb(D)
        dq, *_ = np.linalg.lstsq(chart.C.toarray(), D - self.DG, rcond=None)
        if np.abs(chart.C @ dq - (D - self.DG)).max() > 1e-11 or resid > 1e-11:
            raise ValueError('The kick does not split into a Coulomb and a radiative part.')
        self.dy = self.B.T @ (s[:, None] * dq)
        self.background = np.zeros(S) if background is None else np.asarray(background, dtype=float)
        if np.abs(chart.C.T @ self.background).max() > 1e-11:
            raise ValueError('A background must be a Coulomb field.')
        omega = detune * np.sqrt(np.diag(My))
        ys, ps = zip(*[oscillator(N, om, kappa) for om in omega])
        eye = np.eye(N)
        emb = lambda op, i: kron_all([op if k == i else eye for k in range(m)])
        self.Y = [emb(ys[i], i) for i in range(m)]
        self.P = [emb(ps[i], i) for i in range(m)]
        nodes, O = zip(*[np.linalg.eigh(y) for y in ys])
        self.O = kron_all(O).real
        self.grid = [np.diag(emb(np.diag(nodes[i]), i)).real for i in range(m)]
        self.UB = kron_all([unitary(p @ p, h / (2.0 * kappa)) for p in ps])
        self.W = [kron_all([unitary(ps[i], self.dy[i, k] / kappa) for i in range(m)]) for k in range(D.shape[1])]
        Heff = sum(0.5 * self.P[i] @ self.P[i] for i in range(m))
        for i in range(m):
            for j in range(m):
                Heff = Heff + 0.5 * My[i, j] * self.Y[i] @ self.Y[j] \
                    - (h / 4.0) * My[i, j] * (self.P[i] @ self.Y[j] + self.Y[j] @ self.P[i])
        lam, vec = np.linalg.eigh(Heff)
        self.vac = vec[:, 0]
        self.ys = ys

    def electric(self, static):
        """exp(-i(h/2kappa) E^T E) with E_s = static_s + sum_i R_si y_i, exact on the truncated y."""
        E = static[:, None] + self.R @ np.array(self.grid)
        phase = np.exp(-1j * self.h / (2.0 * self.kappa) * (E * E).sum(axis=0))
        return (self.O * phase) @ self.O.T

    def electric_literal(self, static):
        """The same factor from the dense matrix sum_s E_s E_s."""
        HE = np.zeros((self.dim, self.dim), dtype=complex)
        eye = np.eye(self.dim)
        for srow, st in zip(self.R, static):
            Es = st * eye + sum(srow[i] * self.Y[i] for i in range(self.m))
            HE += Es @ Es
        return unitary(HE, self.h / (2.0 * self.kappa))

    def vacuum_residual(self):
        """|U vac - <vac|U vac> vac| for the step unitary of the unmoved branch."""
        out = self.UB @ (self.electric(self.background) @ self.vac)
        return float(np.linalg.norm(out - (self.vac.conj() @ out) * self.vac))

    def single(self, steps=STEPS, readers=(0.0, np.pi / 2.0)):
        """Hit probabilities of the echo readers from the explicit matrices on code (x) field, and the mean
        seam and face readings of the moved branch."""
        dim, I = self.dim, np.eye(self.dim)
        Z = np.zeros((dim, dim))
        U0 = self.UB @ self.electric(self.background)
        U1 = self.UB @ self.electric(self.background + self.DG[:, 0])
        U = np.block([[U0, Z], [Z, U1]])
        Dop = np.block([[I, Z], [Z, self.W[0]]])
        psi = Dop @ np.kron(np.array([1.0, -1.0]) / np.sqrt(2.0), self.vac)
        projectors = []
        for chi in readers:
            minus = np.array([1.0, -np.exp(-1j * chi)]) / np.sqrt(2.0)
            Pi = Dop @ np.kron(np.outer(minus, minus.conj()), I) @ Dop.conj().T
            projectors.append(Pi)
        idem = max(float(np.abs(Pi @ Pi - Pi).max()) for Pi in projectors)
        probs = [[float((psi.conj() @ Pi @ psi).real) for Pi in projectors]]
        branch = self.W[0] @ self.vac
        Emean, bmean = [], []

        def means(state):
            ymean = np.array([(state.conj() @ Yi @ state).real for Yi in self.Y])
            pmean = np.array([(state.conj() @ Pi_ @ state).real for Pi_ in self.P])
            return self.background + self.DG[:, 0] + self.R @ ymean, self.bmat @ pmean

        e, bb = means(branch)
        Emean.append(e)
        bmean.append(bb)
        for _ in range(steps):
            psi = U @ psi
            branch = U1 @ branch
            probs.append([float((psi.conj() @ Pi @ psi).real) for Pi in projectors])
            e, bb = means(branch)
            Emean.append(e)
            bmean.append(bb)
        return dict(p=np.array(probs), E=np.array(Emean), b=np.array(bmean), idempotent=idem,
                    norm=float(abs(np.linalg.norm(psi) - 1.0)))

    def two(self, steps=STEPS, readers=(0.0, 0.0)):
        """Joint statistics of the two echo readers, branch blocks of code A (x) code B (x) field.
        Returns p[n, i, j], index 0 = hit, first index reader A."""
        branches = [(0, 0), (0, 1), (1, 0), (1, 1)]
        I = np.eye(self.dim)
        Us = [self.UB @ self.electric(self.background + a * self.DG[:, 0] + b * self.DG[:, 1]) for a, b in branches]
        Ds = [(self.W[0] if a else I) @ (self.W[1] if b else I) for a, b in branches]
        psis = [0.5 * (-1.0) ** (a + b) * (Dc @ self.vac) for (a, b), Dc in zip(branches, Ds)]
        commute = float(np.abs(self.W[0] @ self.W[1] - self.W[1] @ self.W[0]).max())
        out, flux = [], []
        WAd = self.W[0].conj().T
        for n in range(steps + 1):
            if n:
                psis = [Uc @ p for Uc, p in zip(Us, psis)]
            back = [Dc.conj().T @ p for Dc, p in zip(Ds, psis)]
            table = np.zeros((2, 2))
            for i, sA in enumerate((-1.0, 1.0)):          # hit projects on |->, the complement on |+>
                for j, sB in enumerate((-1.0, 1.0)):
                    amp = sum(((sA * np.exp(1j * readers[0])) ** a) * ((sB * np.exp(1j * readers[1])) ** b) * vec
                              for (a, b), vec in zip(branches, back)) / 2.0
                    table[i, j] = float(np.vdot(amp, amp).real)
            out.append(table)
            # echo reader on A, flux reader on B: B is found in word b, only the echo of A is run
            mixed = np.zeros((2, 2))
            for i, sA in enumerate((-1.0, 1.0)):
                for b in (0, 1):
                    amp = sum(((sA * np.exp(1j * readers[0])) ** a) * ((WAd if a else I) @ vec)
                              for (a, b2), vec in zip(branches, psis) if b2 == b) / np.sqrt(2.0)
                    mixed[i, b] = float(np.vdot(amp, amp).real)
            flux.append(mixed)
        return dict(p=np.array(out), flux=np.array(flux), commute=commute)

    def many(self, steps=STEPS, readers=(0.0, np.pi / 2.0)):
        """Echo readers of the first pair with every other pair born on the same vacuum and left unread.
        One block per word pattern of the other pairs. Returns p[n, reader]."""
        I = np.eye(self.dim)
        W0d = self.W[0].conj().T
        blocks = []
        for words in itertools.product((0, 1), repeat=self.D.shape[1] - 1):
            static, base = self.background.copy(), self.vac
            for i, word in enumerate(words):
                if word:
                    static = static + self.DG[:, i + 1]
                    base = self.W[i + 1] @ base
            blocks.append([base, self.W[0] @ base, self.UB @ self.electric(static),
                           self.UB @ self.electric(static + self.DG[:, 0])])
        out = []
        for n in range(steps + 1):
            if n:
                for block in blocks:
                    block[0], block[1] = block[2] @ block[0], block[3] @ block[1]
            row = []
            for chi in readers:
                amps = [0.5 * (block[0] + np.exp(1j * chi) * (W0d @ block[1])) for block in blocks]
                row.append(float(np.mean([np.vdot(amp, amp).real for amp in amps])))
            out.append(row)
        return np.array(out)


# ---- closed forms on the same construction -----------------------------------------------------------------
def closed_single(field, d, kappa, steps=STEPS, background=None, pibar=True, readers=(0.0, np.pi / 2.0)):
    sh = field.shares(d[:, None])
    g = field.weights(sh['c'][:, 0], pibar=pibar)
    n = np.arange(0, steps + 1)
    Gk, Pk = field.series(g, n)
    cross = 0.0 if background is None else float(background @ sh['DG'][:, 0])
    theta_G = field.h / (2.0 * kappa) * (sh['dG2'][0] + 2.0 * cross)
    V, theta = np.exp(-Gk / kappa), n * theta_G + Pk / kappa
    return np.array([md.hit(V, theta, chi) for chi in readers]).T, V, theta, theta_G


def closed_two(field, dA, dB, kappa, steps=STEPS, readers=(0.0, 0.0), coupled=True):
    sh = field.shares(np.array([dA, dB]).T)
    c = sh['c']
    n = np.arange(0, steps + 1)
    GA, PA = field.series(field.weights(c[:, 0]), n)
    GB, PB = field.series(field.weights(c[:, 1]), n)
    GAB, PAB = field.series(field.cross_weights(c[:, 0], c[:, 1]), n)
    J = float(sh['DG'][:, 0] @ sh['DG'][:, 1])
    h = field.h
    out, flux = [], []
    for k in n:
        thA = k * h / (2 * kappa) * sh['dG2'][0] + PA[k] / kappa
        thB = k * h / (2 * kappa) * sh['dG2'][1] + PB[k] / kappa
        chi = (k * h / kappa * J + 2.0 * PAB[k] / kappa) if coupled else 0.0
        out.append(md.joint(thA, thB, chi, GA[k] / kappa, GB[k] / kappa, GAB[k] / kappa if coupled else 0.0, readers))
        # echo reader on A, flux reader on B: p(A hit, B = b) = (1 + V_A cos(Theta_A + b chi - reader))/4
        VA = np.exp(-GA[k] / kappa)
        flux.append([[0.25 * (1.0 + s * VA * np.cos(thA + b * chi - readers[0])) for b in (0, 1)] for s in (1.0, -1.0)])
    return np.array(out), np.array(flux)


def closed_many(field, kicks, kappa, steps=STEPS, readers=(0.0, np.pi / 2.0), coupled=True):
    """Echo readers of the first pair beside other pairs that are born and unread:
    p = (1 + Re[exp(-i reader) V exp(i Theta) prod_B (1 + exp(i chi_B))/2])/2. coupled=False drops the others."""
    sh = field.shares(np.array(kicks, dtype=float).T)
    c, h = sh['c'], field.h
    n = np.arange(0, steps + 1)
    Gk, Pk = field.series(field.weights(c[:, 0]), n)
    z = np.exp(-Gk / kappa + 1j * (n * h / (2.0 * kappa) * sh['dG2'][0] + Pk / kappa))
    for i in range(1, c.shape[1]):
        _, Pc = field.series(field.cross_weights(c[:, 0], c[:, i]), n)
        chi = n * h / kappa * float(sh['DG'][:, 0] @ sh['DG'][:, i]) + 2.0 * Pc / kappa
        if coupled:
            z = z * 0.5 * (1.0 + np.exp(1j * chi))
    return np.array([0.5 * (1.0 + (z * np.exp(-1j * reader)).real) for reader in readers]).T


# ---- 1. brute force ------------------------------------------------------------------------------------------
BRUTE_KEYS = ('single_phase_reader', 'single_quadrature_reader', 'single_on_background', 'classical_E', 'classical_b',
              'two_pair_joint', 'two_pair_joint_quadrature', 'two_pair_phase_flux', 'marginal_before_cone',
              'three_pair_marginal', 'vacuum_step_residual', 'projector_idempotent', 'norm_drift',
              'displacements_commute', 'electric_factor_literal')
BRUTE_CONTROLS = ('control_no_pibar', 'control_no_cross_term', 'background_matters', 'marginal_after_cone',
                  'control_three_pair_alone')
BRUTE_PARTS = ('single', 'background', 'two', 'alone', 'three')


def brute_product(kappas=KAPPAS_PRODUCT, N=30, name='prism_three', seam=2, pair=(0, 6), third=4, steps=STEPS,
                  pibar=True, coupled=True, parts=BRUTE_PARTS):
    """Product-space brute force on the hand-made chart. Returns the deviations per kappa and the controls.

    pibar=False and coupled=False put a wrong closed form in the place of the reference: the comparison must
    then fail (the negative controls of verify.py). `parts` selects the comparisons that run."""
    chart = ch.handmade(name)
    field = md.Field(chart)
    d = field.kick(seam)
    dA, dB = field.kick(pair[0]), field.kick(pair[1], -md.LINK)
    dC = field.kick(third)
    background = field.coulomb(field.kick(pair[1])[:, None])[0][:, 0] * 0.7
    Ecl, (Es, bs) = field.classical(d, steps, keep=True)
    cone = int(ch.seam_rings(chart, pair[0])[pair[1]]) + 2          # first step with a cross phase
    report = dict(chart=name, seam=int(seam), pair=[int(pair[0]), int(pair[1])], third=int(third), fock_levels=N,
                  steps=steps, cone_step=cone, kappas={})
    for kappa in kappas:
        entry = {}
        if 'single' in parts:
            br = Brute(chart, [d], kappa, N=N)
            run = br.single(steps)
            ref, V, theta, _ = closed_single(field, d, kappa, steps, pibar=pibar)
            wrong, *_ = closed_single(field, d, kappa, steps, pibar=False)
            entry.update(
                single_phase_reader=float(np.abs(run['p'][:, 0] - ref[:, 0]).max()),
                single_quadrature_reader=float(np.abs(run['p'][:, 1] - ref[:, 1]).max()),
                classical_E=float(np.abs(run['E'] - np.array(Es)).max()),
                classical_b=float(np.abs(run['b'] - np.array(bs)).max()),
                vacuum_step_residual=br.vacuum_residual(),
                projector_idempotent=run['idempotent'], norm_drift=run['norm'],
                control_no_pibar=float(np.abs(run['p'] - wrong).max()),
                visibility_min=float(V.min()), phase_at_last_step=float(theta[-1]))
            if kappa == kappas[0]:
                static = br.background + br.DG[:, 0]
                entry['electric_factor_literal'] = float(np.abs(br.electric(static) - br.electric_literal(static)).max())
        if 'background' in parts:
            runb = Brute(chart, [d], kappa, N=N, background=background).single(steps)
            refb, *_ = closed_single(field, d, kappa, steps, background=background, pibar=pibar)
            nobg, *_ = closed_single(field, d, kappa, steps)
            entry.update(single_on_background=float(np.abs(runb['p'] - refb).max()),
                         background_matters=float(np.abs(runb['p'] - nobg).max()))
        if 'two' in parts:
            br2 = Brute(chart, [dA, dB], kappa, N=N)
            run2 = br2.two(steps)
            run2q = br2.two(steps, readers=(np.pi / 2.0, 0.0))
            ref2, flux2 = closed_two(field, dA, dB, kappa, steps, coupled=coupled)
            ref2q, flux2q = closed_two(field, dA, dB, kappa, steps, readers=(np.pi / 2.0, 0.0), coupled=coupled)
            off2, _ = closed_two(field, dA, dB, kappa, steps, coupled=False)
            entry.update(
                two_pair_joint=float(np.abs(run2['p'] - ref2).max()),
                two_pair_joint_quadrature=float(np.abs(run2q['p'] - ref2q).max()),
                two_pair_phase_flux=float(max(np.abs(run2['flux'] - flux2).max(), np.abs(run2q['flux'] - flux2q).max())),
                displacements_commute=run2['commute'],
                control_no_cross_term=float(np.abs(run2['p'] - off2).max()))
            if 'alone' in parts:
                alone = Brute(chart, [dA], kappa, N=N).single(steps)['p'][:, 0]    # pair A without pair B
                with_B = run2['p'][:, 0, :].sum(axis=1)                           # marginal of A beside pair B
                entry.update(marginal_before_cone=float(np.abs(with_B[:cone] - alone[:cone]).max()),
                             marginal_after_cone=float(np.abs(with_B[cone:] - alone[cone:]).max()))
        if 'three' in parts:
            run3 = Brute(chart, [dA, dB, dC], kappa, N=N).many(steps)           # pair A beside two unread pairs
            entry.update(three_pair_marginal=float(np.abs(run3 - closed_many(field, [dA, dB, dC], kappa, steps)).max()),
                         control_three_pair_alone=float(np.abs(run3 - closed_many(field, [dA, dB, dC], kappa, steps,
                                                                                 coupled=False)).max()))
        report['kappas'][repr(float(kappa))] = entry
    return report


def assert_brute(report):
    """Raise AssertionError when a brute-force deviation exceeds the tolerance or a control stays inside it."""
    for kappa, e in report['kappas'].items():
        for key in BRUTE_KEYS:
            if key in e:
                assert e[key] < TOL, ('brute force', kappa, key, e[key])
        for key in BRUTE_CONTROLS:
            if key in e:
                assert e[key] > 1e3 * TOL, ('a control passes', kappa, key, e[key])
    return report


def brute_modes(field, d, dG2, kappa, steps=STEPS, N=None, detune=1.25):
    """Overlap K(n) = <vac| W* U^n W |vac> / <vac| U^n |vac> as a product over modes, each mode brute-forced on a
    Fock basis of a detuned reference frequency."""
    c = field.mode_kick(d)
    xi = c / field.w
    g = field.weights(c)
    K = np.ones(steps + 1, dtype=complex)
    h = field.h
    for j in range(len(field.w)):
        if abs(c[j]) < 1e-13:
            continue
        levels = N or int(min(140, 40 + 14.0 * np.sqrt(g[j] / kappa) + 6.0 * g[j] / kappa))
        y, p = oscillator(levels, detune * np.sqrt(field.w[j]), kappa)
        U = unitary(p @ p, h / (2.0 * kappa)) @ unitary(y @ y, h * field.w[j] / (2.0 * kappa))
        Heff = 0.5 * p @ p + 0.5 * field.w[j] * y @ y - (h / 4.0) * field.w[j] * (p @ y + y @ p)
        vac = np.linalg.eigh(Heff)[1][:, 0]
        W = unitary(p, xi[j] / kappa)
        psi, ref = W @ vac, vac.copy()
        bra = W @ vac
        for n in range(1, steps + 1):
            psi, ref = U @ psi, U @ ref
            K[n] *= np.vdot(bra, psi) / np.vdot(vac, ref)
    n = np.arange(steps + 1)
    theta_G = h / (2.0 * kappa) * dG2
    z = np.exp(-1j * n * theta_G) * K
    return np.array([0.5 * (1.0 + z.real), 0.5 * (1.0 + (z * np.exp(1j * np.pi / 2.0)).real)]).T, K


def brute_registered(data, level=1, kappas=KAPPAS_MODES, steps=STEPS, limit=None):
    """Mode-by-mode brute force for strict pairs of a registered level."""
    wiring = ch.load_wiring(level, data)
    chart = ch.build_chart(wiring)
    field = md.Field(chart)
    pairs = ch.strict_pairs(wiring, chart)[:limit]
    out = dict(level=level, pairs=len(pairs), steps=steps, kappas={})
    for kappa in kappas:
        worst, wrong = 0.0, np.inf
        for p in pairs:
            d = field.kick(p['seam'], p['displacement'])
            dG2 = float(field.shares(d[:, None])['dG2'][0])
            got, _ = brute_modes(field, d, dG2, kappa, steps)
            ref, *_ = closed_single(field, d, kappa, steps)
            bad, *_ = closed_single(field, d, kappa, steps, pibar=False)
            worst = max(worst, float(np.abs(got - ref).max()))
            if not chart.bridge[p['seam']]:
                wrong = min(wrong, float(np.abs(got - bad).max()))
        out['kappas'][repr(float(kappa))] = dict(readers=worst, control_no_pibar=wrong)
    return out


# ---- 2. to 5. on registered charts ---------------------------------------------------------------------------
def routes(field, pairs, steps=None):
    """Gaussian route and local phase route against the mode sums for the given pairs (kappa-free)."""
    worst = dict(gram_logabs=0.0, gram_arg=0.0, local_phase=0.0)
    for p in pairs:
        d = field.kick(p['seam'], p['displacement'])
        sh = field.shares(d[:, None])
        k = steps or p['tips'][0]
        n = np.arange(1, k + 1)
        Gk, Pk = field.series(field.weights(sh['c'][:, 0]), n)
        logabs, arg = field.gram(d, k, dG2=float(sh['dG2'][0]))
        seen, _ = field.classical(d, k, watch=[p['seam']])
        local = field.h / 2.0 * np.cumsum(p['displacement'] * seen[:, 0])
        modes = n * field.h / 2.0 * sh['dG2'][0] + Pk
        worst['gram_logabs'] = max(worst['gram_logabs'], float(np.abs(logabs + Gk).max()))
        worst['gram_arg'] = max(worst['gram_arg'], float(np.abs(arg + Pk).max()))
        worst['local_phase'] = max(worst['local_phase'], float(np.abs(local - modes).max()))
    return worst


def limits(field, pairs):
    """kappa -> infinity on the first pair, and V = 1, Theta = n theta_G on every bridge seam."""
    p = pairs[0]
    d = field.kick(p['seam'], p['displacement'])
    ref, V, theta, _ = closed_single(field, d, 1e9, p['tips'][0])
    out = dict(large_kappa_visibility=float(np.abs(1.0 - V).max()), large_kappa_phase=float(np.abs(theta).max()),
               bridge_pairs=0, bridge_gamma=0.0, bridge_phase=0.0, bridge_share=0.0)
    for p in pairs:
        if not field.chart.bridge[p['seam']]:
            continue
        d = field.kick(p['seam'], p['displacement'])
        sh = field.shares(d[:, None])
        n = np.arange(1, p['tips'][0] + 1)
        Gk, Pk = field.series(field.weights(sh['c'][:, 0]), n)
        out['bridge_pairs'] += 1
        out['bridge_gamma'] = max(out['bridge_gamma'], float(np.abs(Gk).max()))
        out['bridge_phase'] = max(out['bridge_phase'], float(np.abs(Pk).max()))
        out['bridge_share'] = max(out['bridge_share'], float(abs(sh['dG2'][0] - md.LINK ** 2)))
    return out


def bridge_brute(kappa=9.0, N=40, steps=STEPS):
    """Brute force on the hand-made chart with a bridge seam: V = 1 and Theta = n (h/2kappa) 9."""
    chart = ch.handmade('tetra_bridge')
    seam = int(np.flatnonzero(chart.bridge)[0])
    field = md.Field(chart)
    d = field.kick(seam)
    run = Brute(chart, [d], kappa, N=N).single(steps)
    n = np.arange(steps + 1)
    theta = n * field.h / (2.0 * kappa) * md.LINK ** 2
    exact = np.array([0.5 * (1 + np.cos(theta)), 0.5 * (1 + np.sin(theta))]).T
    return float(np.abs(run['p'] - exact).max())


def closed_form_identity(draws=2000, seed=5):
    """The vectorized closed form of the connected correlation against the sum over branches of model.joint."""
    rng = np.random.default_rng(seed)
    worst = 0.0
    for _ in range(draws):
        thA, thB, chi = rng.uniform(-7.0, 7.0, 3)
        GA, GB = rng.uniform(0.0, 1.5, 2)
        GAB = rng.uniform(-1.0, 1.0) * np.sqrt(GA * GB)
        C, pA, pB, p = md.connected(thA, thB, chi, GA, GB, GAB)
        Cc, pAc, pBc, pABc = md.connected_closed(thA, thB, chi, GA, GB, GAB)
        worst = max(worst, abs(C - Cc), abs(pA - pAc), abs(pB - pBc), abs(p[0, 0] - pABc), abs(p.sum() - 1.0),
                    -float(p.min()))
    return float(worst)


def cross_structure(field, seams, steps=STEPS):
    """Cross phase of kicks on the given seams, kappa-free: chi(n) kappa = h sum_{m<n} <d_A, E_m^B>.

    Returns the largest deviations of (a) the symmetry in A and B, (b) the mode form n h J + 2 Phi_AB(n) kappa
    from the plain step, (c) the cross phase before the exact cone n = ring + 2 (must be exactly zero), and the
    largest Coulomb term n h |J| over the steps before the cone (the size of what cancels)."""
    c, h, k = field.chart, field.h, len(seams)
    D = np.zeros((c.S, k))
    D[seams, np.arange(k)] = md.LINK
    sh = field.shares(D)
    J = sh['DG'].T @ sh['DG']
    seen, _ = field.classical(D, steps, watch=seams)
    chi = np.concatenate([np.zeros((1, k, k)), h * np.cumsum(seen * md.LINK, axis=0)])
    cw = sh['c'] / np.sqrt(2.0 * field.w * field.Om)[:, None]
    rings = np.array([ch.seam_rings(c, s)[seams] for s in seams])
    off = ~np.eye(k, dtype=bool)
    out = dict(seams=int(k), steps=int(steps), symmetry=float(np.abs(chi - chi.transpose(0, 2, 1)).max()),
               modes_against_step=0.0, before_cone=0.0, coulomb_term_before_cone=0.0, pairs_before_cone=0)
    for n in range(steps + 1):
        modes = n * h * J + 2.0 * (cw * np.sin(n * field.phi)[:, None]).T @ cw
        out['modes_against_step'] = max(out['modes_against_step'], float(np.abs(modes - chi[n])[off].max()))
        before = off & ((rings < 0) | (n < rings + 2))
        if n and before.any():
            out['before_cone'] = max(out['before_cone'], float(np.abs(chi[n][before]).max()))
            out['coulomb_term_before_cone'] = max(out['coulomb_term_before_cone'], float(np.abs(n * h * J[before]).max()))
            out['pairs_before_cone'] = max(out['pairs_before_cone'], int(before.sum()))
    return out


def report(data):
    """Run every validation and return the deviations. No assertion."""
    out = dict(tolerance=TOL, brute_product=brute_product(), closed_form_identity=closed_form_identity(),
               brute_bridge=bridge_brute(), brute_modes=[brute_registered(data, 1), brute_registered(data, 3, limit=2)],
               registered={})
    for level in (1, 3):
        wiring = ch.load_wiring(level, data)
        chart = ch.build_chart(wiring)
        field = md.Field(chart)
        pairs = ch.strict_pairs(wiring, chart)
        seams = np.unique(np.concatenate([[p['seam'] for p in pairs], np.arange(0, chart.S, max(1, chart.S // 40))]))
        out['registered'][str(level)] = dict(vacuum=field.vacuum_checks(), routes=routes(field, pairs),
                                             limits=limits(field, pairs),
                                             cross=cross_structure(field, seams, steps=2 * STEPS))
    return out


def assert_report(rep):
    """Raise AssertionError when a deviation of the report exceeds its tolerance or a control stays inside it."""
    assert rep['tolerance'] == TOL, rep['tolerance']
    bp = rep['brute_product']
    assert len(bp['kappas']) >= 2 and bp['steps'] >= 12, 'the brute force needs two action units and twelve steps'
    for e in bp['kappas'].values():
        missing = [key for key in BRUTE_KEYS[:-1] + BRUTE_CONTROLS if key not in e]
        assert not missing, ('the brute force report lacks', missing)
    assert_brute(bp)
    assert rep['closed_form_identity'] < 1e-13, ('closed form of the connected correlation', rep['closed_form_identity'])
    assert rep['brute_bridge'] < TOL, ('bridge brute force', rep['brute_bridge'])
    assert [entry['level'] for entry in rep['brute_modes']] == [1, 3], 'mode brute force on Levels 1 and 3'
    for entry in rep['brute_modes']:
        for kappa, e in entry['kappas'].items():
            assert e['readers'] < TOL, ('mode brute force', entry['level'], kappa, e)
            assert e['control_no_pibar'] > 1e3 * TOL, ('the control passes', entry['level'], kappa, e)
    assert sorted(rep['registered']) == ['1', '3'], 'registered checks on Levels 1 and 3'
    for level, entry in rep['registered'].items():
        assert entry['vacuum']['invariance'] < 1e-12 and entry['vacuum']['purity'] < 1e-12 \
            and entry['vacuum']['symplectic'] < 1e-12, (level, entry['vacuum'])
        assert max(entry['routes'].values()) < 1e-10, (level, entry['routes'])
        lim = entry['limits']
        assert lim['large_kappa_visibility'] < 1e-8 and lim['large_kappa_phase'] < 1e-6, (level, lim)
        assert lim['bridge_gamma'] < 1e-12 and lim['bridge_phase'] < 1e-12 and lim['bridge_share'] < 1e-10, (level, lim)
        cr = entry['cross']
        assert cr['symmetry'] < 1e-11 and cr['modes_against_step'] < 1e-10 and cr['before_cone'] == 0.0, (level, cr)
        assert cr['coulomb_term_before_cone'] > 1e3 * TOL and cr['pairs_before_cone'] > 0, (level, cr)
    return rep


def run_all(data):
    """Run every validation. Raises AssertionError on a deviation beyond tolerance. Returns the report."""
    return assert_report(report(data))


if __name__ == '__main__':
    import json
    import sys
    print(json.dumps(run_all(sys.argv[1]), indent=1, sort_keys=True))
