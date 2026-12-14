import numpy as np, itertools
# --- SU(3) Gell-Mann matrices and Fierz/swap identity P = 1/3 + 1/2 sum_a lam_a x lam_a
l = np.zeros((8,3,3),complex)
l[0][0,1]=l[0][1,0]=1
l[1][0,1]=-1j; l[1][1,0]=1j
l[2][0,0]=1; l[2][1,1]=-1
l[3][0,2]=l[3][2,0]=1
l[4][0,2]=-1j; l[4][2,0]=1j
l[5][1,2]=l[5][2,1]=1
l[6][1,2]=-1j; l[6][2,1]=1j
l[7]=np.diag([1,1,-2])/np.sqrt(3)
P = np.zeros((9,9))
for i,j in itertools.product(range(3),repeat=2):
    P[3*j+i,3*i+j]=1
F = np.eye(9)/3 + 0.5*sum(np.kron(a,a) for a in l)
print("SU(3): P_swap == 1/3 + 1/2 sum lam x lam :", np.allclose(P,F))
TT = 0.25*sum(np.kron(a,a) for a in l)   # T1.T2 with T = lam/2
w = np.round(np.linalg.eigvalsh(TT),6)
print("T1.T2 eigenvalues on 3x3 (6 sym, 3bar antisym):", sorted(set(w)), "multiplicities", {v:int((w==v).sum()) for v in set(w)})
# 3 x 3bar: conjugate rep generators -T^*
TTb = 0.25*sum(np.kron(a,-a.conj()) for a in l)
wb = np.round(np.linalg.eigvalsh(TTb),6)
print("T1.T2 eigenvalues on 3x3bar (singlet, octet):", {v:int((wb==v).sum()) for v in set(wb)})
# --- SU(2): P = (1 + sigma.sigma)/2
s = [np.array([[0,1],[1,0]]),np.array([[0,-1j],[1j,0]]),np.array([[1,0],[0,-1]])]
P2 = np.zeros((4,4))
for i,j in itertools.product(range(2),repeat=2):
    P2[2*j+i,2*i+j]=1
print("SU(2): P_swap == (1 + sigma.sigma)/2 :", np.allclose(P2,(np.eye(4)+sum(np.kron(a,a) for a in s))/2))
# --- Triangle with two identical hard-core particles and one vacancy:
# vacancy hopping amplitude -t; a full circuit of the vacancy exchanges the two particles,
# so the 3-state vacancy ring carries the exchange phase theta (0 bosons, pi fermions) plus any gauge flux.
def ring(theta,t=1.0):
    H = np.zeros((3,3),complex)
    for k in range(3):
        H[(k+1)%3,k] = -t*np.exp(1j*theta/3)
        H[k,(k+1)%3] = -t*np.exp(-1j*theta/3)
    return np.round(np.linalg.eigvalsh(H),6)
for name,th in [("bosons (theta=0)",0.0),("fermions (theta=pi)",np.pi),("semion (theta=pi/2)",np.pi/2)]:
    print(f"vacancy spectrum on a triangle, {name}: {ring(th)}")
