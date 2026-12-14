# Subduction of SU(2) spin-j into irreps of the binary icosahedral group 2I,
# using the character table of 2I (nLab, binary icosahedral group) and
# chi_j(omega) = sin((2j+1) omega/2)/sin(omega/2), omega = SU(2) rotation angle.
import numpy as np
phi = (1+np.sqrt(5))/2
# classes: label, size, SU(2) angle omega (element eigenvalues e^{+-i omega/2})
# order-1: omega=0; order-2 (-1): omega=2pi; order-3: omega=4pi/3; order-4: omega=pi;
# order-5 (5A,5B): omega=4pi/5, 8pi/5 ; order-6: omega=2pi/3; order-10 (10A,10B): omega=2pi/5, 6pi/5
classes = [("1",1,0.0),("-1",1,2*np.pi),("3",20,4*np.pi/3),("4",30,np.pi),
           ("5A",12,4*np.pi/5),("5B",12,8*np.pi/5),("6",20,2*np.pi/3),
           ("10A",12,2*np.pi/5),("10B",12,6*np.pi/5)]
sizes = np.array([c[1] for c in classes]); assert sizes.sum()==120
# nLab table rows, columns 1,2,3,4,5A,5B,6,10A,10B
T = {
 "1":  [1,1,1,1,1,1,1,1,1],
 "2":  [2,-2,-1,0,phi-1,-phi,1,phi,1-phi],
 "2'": [2,-2,-1,0,-phi,phi-1,1,1-phi,phi],
 "3":  [3,3,0,-1,1-phi,phi,0,phi,1-phi],
 "3'": [3,3,0,-1,phi,1-phi,0,1-phi,phi],
 "4'": [4,4,1,0,-1,-1,1,-1,-1],
 "4":  [4,-4,1,0,-1,-1,-1,1,1],
 "5":  [5,5,-1,1,0,0,-1,0,0],
 "6":  [6,-6,0,0,1,1,0,-1,-1]}
T = {k:np.array(v,float) for k,v in T.items()}
# orthonormality check
for a in T:
    for b in T:
        ip = (sizes*T[a]*T[b]).sum()/120
        assert abs(ip-(1.0 if a==b else 0.0))<1e-9,(a,b,ip)
def chi_j(j,om):
    if abs(np.sin(om/2))<1e-12:
        # limit: omega=0 -> 2j+1 ; omega=2pi -> (-1)^{2j}(2j+1)
        return (2*j+1)*(1 if abs(om)<1e-9 else (-1)**int(round(2*j)))
    return np.sin((2*j+1)*om/2)/np.sin(om/2)
# check which SU(2) angles reproduce nLab "2" row
row = np.array([chi_j(0.5,c[2]) for c in classes])
assert np.allclose(row,T["2"]),row
print("2I classes (label,size,omega/pi):",[(c[0],c[1],round(c[2]/np.pi,3)) for c in classes])
print()
print("Subduction SU(2) spin j -> 2I irreps (multiplicities):")
for twoj in range(0,25):
    j = twoj/2
    ch = np.array([chi_j(j,c[2]) for c in classes])
    dec = {k:int(round((sizes*ch*T[k]).sum()/120)) for k in T}
    s = " + ".join(f"{m}x{k}" if m>1 else k for k,m in dec.items() if m)
    tag = "spinorial" if twoj%2 else "tensorial"
    print(f"j={j:>4}: dim {twoj+1:>2} -> {s}   [{tag}; chi(-1)={ch[1]:+.0f}, chi(order4)={ch[3]:+.3f}, chi(order3)={ch[2]:+.3f}, chi(order10A)={ch[7]:+.3f}]")
print()
inv = [l for l in range(0,31) if int(round((sizes*np.array([chi_j(l,c[2]) for c in classes])).sum()/120))>0]
print("integer l whose (2l+1)-plet contains an icosahedral invariant (l<=30):",inv)
