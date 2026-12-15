"""BETWEEN.md, the rule: spread of a contact's reading in the declared vacuum, and the share that the control rule keeps."""
import numpy as np
from scipy.linalg import expm
kap, chi, g, h = 18.0, 1/108, np.pi/4, 1/3

# --- vacuum variance of E_e on the infinite hexagonal sheet (faces = triangular lattice, A=1)
def wq(L):
    q = 2*np.pi*(np.arange(L)+0.0)/L
    q1, q2 = np.meshgrid(q, q, indexing='ij')
    return 6-2*(np.cos(q1)+np.cos(q2)+np.cos(q1+q2))
for L in (128, 512, 2048):
    w = wq(L).ravel(); w = w[w > 1e-12]
    # Var(E_e) = (kap/2) sum_modes U_e^2/nu ; U_e^2 averaged over 3 edge directions = w/3 per mode (1/N norm)
    var = (kap/6)*np.mean(np.sqrt(w)/np.sqrt(1-h*h*w/4))*(len(w)/(len(w)+1))
    print(f"L={L}: Var(E_e) sheet = {var:.4f}, spread {np.sqrt(var):.3f}")

# explicit incidence check on a 12x12 torus: build C, Sigma = sqrt(K(1-K/4)^-1)/(4chi), K=h^2 C C^T
L = 12; F = L*L; idx = lambda i, j: (i % L)*L + (j % L)
edges = []
for i in range(L):
    for j in range(L):
        for di, dj in ((1, 0), (0, 1), (-1, 1)):   # three neighbour directions, each pair once
            edges.append((idx(i, j), idx(i+di, j+dj)))
C = np.zeros((len(edges), F))
for e, (a, b) in enumerate(edges):
    C[e, a] = 1; C[e, b] = -1        # edge borders faces a (+) and b (-)
K = h*h*C@C.T
ev, U = np.linalg.eigh(K); ev = np.clip(ev, 0, None)
f = np.where(ev > 1e-12, np.sqrt(ev/(1-ev/4)), 0)/(4*chi)
Sig = (U*f)@U.T
print("12x12 torus: max eig C^T C =", np.linalg.eigvalsh(C.T@C).max().round(4),
      " Var(E_e) per direction:", np.round([Sig[k, k] for k in (0, 1, 2)], 4))

# --- registered and rival contact matrices
J = 3
def Vfull(x, gg):
    H = chi*np.diag([x*x, (x+J)**2]) + gg*np.array([[1, -1], [-1, 1]])
    return expm(-1j*H)
def strip_common(x, M):   # remove registered common electric phase (common to both rules)
    return M*np.exp(1j*chi*(x*x+(x+J)**2)/2)
def Vtraceless(x, gg):
    d = chi*((x+J)**2-x*x)/2; w = np.hypot(gg, d)
    return np.array([[np.cos(w)+1j*d*np.sin(w)/w, 1j*gg*np.sin(w)/w],
                     [1j*gg*np.sin(w)/w, np.cos(w)-1j*d*np.sin(w)/w]])
x0 = 0.37
assert np.allclose(strip_common(x0, Vfull(x0, g))*np.exp(1j*g), Vtraceless(x0, g))
print("check: registered = common phase * traceless form  OK")

# --- smooth (m=0) part of the rival g' = g(1+sin^2 pi x): replace 2 pi x by theta, average over theta
th = 2*np.pi*np.arange(256)/256
def harmonics(x, full):
    Ms = []
    for t in th:
        gg = g*(1+np.sin(t/2)**2)
        M = strip_common(x, Vfull(x, gg)) if full else Vtraceless(x, gg)
        Ms.append(M)
    Ms = np.array(Ms)
    return np.fft.fft(Ms, axis=0)/len(th)   # A_m(x), m = index
xs, wts = np.polynomial.hermite_e.hermegauss(60)
vecs = {"lower at one end": np.array([1, 0]), "odd (1,-1)/sqrt2": np.array([1, -1])/np.sqrt(2),
        "even (1,1)/sqrt2": np.array([1, 1])/np.sqrt(2)}
for full in (False, True):
    for var in (5.279100481, 7.5):
        for mu in (-1.0, 0.0, 1.0):
            out = {}
            for name, v in vecs.items():
                s0 = tot = 0.0
                for xx, ww in zip(xs, wts):
                    x = mu+np.sqrt(var)*xx
                    A = harmonics(x, full)
                    s0 += ww*np.linalg.norm(A[0]@v)**2
                    tot += ww*sum(np.linalg.norm(A[m]@v)**2 for m in range(len(th)))
                n = wts.sum(); out[name] = (s0/n, tot/n)
            print(("with x-dependent scalar phase " if full else "traceless only               "),
                  f"Var={var:.3f} mu={mu:+.0f}: " + "  ".join(f"{k}: {a:.4f} (sum {b:.4f})" for k, (a, b) in out.items()))
# registered rule: share of m=0 is 1 by construction (no theta dependence)
print("mean quanta per |lambda|=pi component: pi^2*Var =", round(np.pi**2*5.279100481, 1), "to", round(np.pi**2*7.84, 1))
print("vacuum overlap of that component: exp(-pi^2 Var/2) =", f"{np.exp(-np.pi**2*5.2791/2):.1e}")
