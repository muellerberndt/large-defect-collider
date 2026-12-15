"""BETWEEN.md, whole-number readings: action of one flux slip on a fully linked sheet, and the rest frequency that follows."""
import numpy as np
from scipy.linalg import solve_banded
kap, chi, h = 18.0, 1/108, 1/3
def wgrid(L, shift=0.0):
    q = 2*np.pi*(np.arange(L)+shift)/L
    q1, q2 = np.meshgrid(q, q, indexing='ij')
    return 6-2*(np.cos(q1)+np.cos(q2)+np.cos(q1+q2))
print("zone averages (torus sums, zero mode dropped):")
for L in (256, 1024, 4096):
    w = wgrid(L).ravel(); w = w[w > 1e-12]; N = L*L
    a = np.sum(w**-0.5)/N; b = np.sum(np.sqrt(1-w/36)/np.sqrt(w))/N
    print(f"  L={L}: <w^-1/2>={a:.6f}  S0=pi^2 kap<w^-1/2>={np.pi**2*kap*a:.3f}   discrete-count variant {np.pi**2*kap*b:.3f}")
# 1/L correction: torus sum with zero mode dropped converges like c/L; Richardson on L,2L
def S(L, f):
    w = wgrid(L).ravel(); w = w[w > 1e-12]; return np.pi**2*kap*np.sum(f(w))/(L*L)
for L in (1024, 2048):
    s1, s2 = S(L, lambda w: w**-0.5), S(2*L, lambda w: w**-0.5)
    print(f"  Richardson L={L},{2*L}: S0 -> {2*s2-s1:.3f}")
S0 = 2*S(4096, lambda w: w**-0.5)-S(2048, lambda w: w**-0.5)
S0d = 2*S(4096, lambda w: np.sqrt(1-w/36)/np.sqrt(w))-S(2048, lambda w: np.sqrt(1-w/36)/np.sqrt(w))

# Direct minimisation of the Euclidean action with stepped Euclidean time, on an explicit 16x16 incidence matrix.
# S = sum_k [ (b_{k+1}-b_k)^2/(4 chi kap^2 w dt) + dt*chi*(b_k - c*theta(t_k))^2 ] per mode, c = 2 pi kap v_f0
L = 16; F = L*L; idx = lambda i, j: (i % L)*L+(j % L)
C = np.zeros((3*F, F)); e = 0
for i in range(L):
    for j in range(L):
        for di, dj in ((1, 0), (0, 1), (-1, 1)):
            C[e, idx(i, j)] = 1; C[e, idx(i+di, j+dj)] = -1; e += 1
w, V = np.linalg.eigh(C.T@C)
def mode_action(wv, c, dt, T):
    t = np.arange(-T, T+dt/2, dt); n = len(t); src = c*(t > 0)
    kin = 1/(4*chi*kap**2*wv*dt)
    # unknowns b_1..b_{n-2}; ends fixed b(-T)=0, b(T)=c ; quadratic form -> tridiagonal system
    m = n-2; diag = 2*kin+dt*chi*np.ones(m); off = -kin*np.ones(m-1)
    rhs = dt*chi*src[1:-1].copy(); rhs[-1] += kin*c
    ab = np.zeros((3, m)); ab[0, 1:] = off; ab[1] = diag; ab[2, :-1] = off
    b = np.concatenate([[0], solve_banded((1, 1), ab, rhs), [c]])
    return np.sum(kin*np.diff(b)**2)+dt*chi*np.sum((b-src)**2)
for dt in (0.5, 0.1, 0.02):
    tot = 0.0
    for k in range(F):
        if w[k] < 1e-9: continue
        c = 2*np.pi*kap*V[0, k]
        T = 40/np.sqrt(w[k])/(2*chi*kap) + 5
        tot += mode_action(w[k], c, dt, T)
    print(f"16x16 explicit C, stepped Euclidean time dt={dt}: S0 = {tot:.3f}  (closed form same torus {np.pi**2*kap*np.sum(V[0,w>1e-9]**2/np.sqrt(w[w>1e-9])):.3f})")

# c5 variance of a face-flux mode under the discrete count, vs continuous time (per unit kap*sqrt(w)/2)
for wv in (0.5, 3.0, 9.0):
    s = h*np.sqrt(wv); M = np.array([[1-s*s, s], [-s, 1]])   # (a,b) ~ (E-mode, Phi-mode) after electric then magnetic factor
    # invariant covariance: solve M S M^T = S with det S = 1/4
    cth = np.trace(M)/2; sth = np.sqrt(1-cth**2); Jm = (M-cth*np.eye(2))/sth
    Sg = 0.5*np.array([[Jm[0, 1], -Jm[0, 0]], [-Jm[0, 0], -Jm[1, 0]]])
    assert np.allclose(M@Sg@M.T, Sg) and abs(np.linalg.det(Sg)-0.25) < 1e-12
    print(f"w={wv}: Var(Phi-mode)/continuous = {2*Sg[1,1]:.4f}  (1/sqrt(1-w/36) = {1/np.sqrt(1-wv/36):.4f})")

# 1D prefactor toy: periodic Villain potential, H = p^2/2 + dist(y, Lz)^2/2 (omega=1), slip action S1 = L^2/4.
from scipy.linalg import eigh_tridiagonal
out = []
for S1 in (8, 12, 16, 20):
    Lp = 2*np.sqrt(S1); n = 1600; dy = Lp/n; y = (np.arange(n)+0.5)*dy - Lp/2
    Vp = 0.5*y**2
    def band(kb):   # one cell with Bloch phase; build full Hermitian matrix
        H = np.diag(1/dy**2+Vp).astype(complex)
        for i in range(n-1): H[i, i+1] = H[i+1, i] = -0.5/dy**2
        H[0, -1] = -0.5/dy**2*np.exp(-1j*kb); H[-1, 0] = np.conj(H[0, -1])
        return np.linalg.eigvalsh(H)[0]
    E0, Epi = band(0.0), band(np.pi); t = (Epi-E0)/4
    out.append((S1, t, t/(np.sqrt(S1)*np.exp(-S1))))
for S1, t, A in out: print(f"1D toy S1={S1}: hopping t={t:.3e}  t/(sqrt(S1) e^-S1)={A:.3f}")
A = out[-1][2]
# Debye mass of the monopole gas: m^2 = 8 pi^2 kap zeta / h in units of the operator C^T C - d_tau^2/h^2
for wscale in (0.3, 1.0):
    zeta = A*wscale*np.sqrt(S0)*np.exp(-S0)       # per face per count, omega_eff = wscale per count
    M = np.sqrt(8*np.pi**2*kap*zeta/h); gap = h*M; xi = np.sqrt(1.5)/M
    print(f"omega_eff={wscale}: zeta={zeta:.2e}  gap={gap:.2e} per count  correlation length={xi:.1e} face spacings")
print(f"S0 = {S0:.3f}, exp(-S0/2) = {np.exp(-S0/2):.2e}; discrete-count variant S0 = {S0d:.3f}, exp(-S0/2) = {np.exp(-S0d/2):.2e}")
print(f"Level 202 sphere: sqrt(20*4^202) = {np.sqrt(20)*2.0**202:.2e} face spacings across")
