import numpy as np, itertools
l = np.zeros((8,3,3),complex)
l[0][0,1]=l[0][1,0]=1; l[1][0,1]=-1j; l[1][1,0]=1j; l[2][0,0]=1; l[2][1,1]=-1
l[3][0,2]=l[3][2,0]=1; l[4][0,2]=-1j; l[4][2,0]=1j; l[5][1,2]=l[5][2,1]=1
l[6][1,2]=-1j; l[6][2,1]=1j; l[7]=np.diag([1,1,-2])/np.sqrt(3)
T = l/2
# d_abc = 2 Tr({T_a,T_b} T_c)
d = np.zeros((8,8,8))
for a,b,c in itertools.product(range(8),repeat=3):
    d[a,b,c] = 2*np.trace((T[a]@T[b]+T[b]@T[a])@T[c]).real
def C3(G):
    return sum(d[a,b,c]*G[a]@G[b]@G[c] for a,b,c in itertools.product(range(8),repeat=3))
G3 = T; G3b = np.array([-t.conj() for t in T])
print("cubic Casimir d_abc T^a T^b T^c on 3   :", np.round(np.diag(C3(G3)).real,4))
print("cubic Casimir d_abc T^a T^b T^c on 3bar:", np.round(np.diag(C3(G3b)).real,4))
# 2I: any faithful (spinorial) irrep has even dimension -> a 5-dim rep cannot be purely spinorial
print("2I faithful irrep dims: 2,2,4,6 (nLab table); 5 = 2+3 possible, 5 purely spinorial impossible")
