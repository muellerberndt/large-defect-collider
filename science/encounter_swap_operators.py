"""Independent rational four-stock and collar-spectator calculation for the local exchange meter."""
import argparse
import json
from pathlib import Path
import sympy as sp
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"docs/LSS/data"
MODES=["coherent","parked","unread","dephased","sharp","durable","erased","mixed","singlet_ref","equal_ref"]
I2,I4,I16=sp.eye(2),sp.eye(4),sp.eye(16)
ket=sp.Matrix([0,1,-1,0])/sp.sqrt(2)
P=ket*ket.T
S=I4-2*P
KP=sp.kronecker_product


def bitproject(i):
    v=sp.zeros(4);v[i,i]=1
    return KP(I2,v,I2)


def remote(rho):
    return sp.Matrix(4,4,lambda a,b:sum(rho[8*(a//2)+2*j+a%2,8*(b//2)+2*j+b%2] for j in range(4)))


def partial_transpose(r):
    return sp.Matrix(4,4,lambda a,b:r[2*(a//2)+b%2,2*(b//2)+a%2])


def integer_packet(m):
    flat=[64*x for x in m]
    assert all(x.is_Integer for x in flat)
    return [int(x) for x in flat]


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--verify",action="store_true");opt=ap.parse_args()
    source=json.loads((DATA/"encounter-swap-sources.json").read_text())
    assert source["quietIdentityColumns"]==47 and len(source["collars"])==2
    pure=KP(P,P)
    swap=KP(I2,S,I2)
    readers=[(I16+swap)/2,(I16-swap)/2]
    tags={};unit=sp.Rational(1,4)
    for mode in MODES:
        rho=pure
        if mode=="dephased":
            rho=sum((bitproject(i)*pure*bitproject(i) for i in range(4)),sp.zeros(16))
        if mode=="mixed":rho=I16/16
        if mode in ("singlet_ref","equal_ref"):
            q=P if mode=="singlet_ref" else sp.diag(1,0,0,0)
            rho=KP(I2/2,q,I2/2)
        if mode=="parked":groups=[(-1,"parked",[I16])]
        elif mode=="unread":groups=[(-1,"unread",readers)]
        elif mode=="sharp":
            groups=[(p,"Z"+format(i,"02b"),[readers[p]*bitproject(i)]) for i in range(4) for p in range(2)]
        elif mode=="durable":
            groups=[(p,("direct","swap")[j],[(I16/2 if j==0 else (-1)**p*swap/2)]) for p in range(2) for j in range(2)]
        else:groups=[(p,"unmarked",[op]) for p,op in enumerate(readers)]
        total=sum((k.H*k for _,_,ops in groups for k in ops),sp.zeros(16));assert total==I16
        out=[];terminal={}
        for code,mark,ops in groups:
            post=sum((k*rho*k.H for k in ops),sp.zeros(16));rem=remote(post);assert post.trace()==rem.trace()
            terminal[code]=terminal.get(code,sp.zeros(4))+rem
            out.append(dict(pointer=code,mark=mark,probability=str(post.trace()),krausNumerators=[integer_packet(k) for k in ops],
                            fourStockNumerator=integer_packet(post),remoteNumerator=integer_packet(rem)))
        assert sum(terminal.values(),sp.zeros(4))==I4/4
        panels={}
        for label,r in [("unconditional",I4/4),("antisymmetric",terminal.get(1,sp.zeros(4))),("symmetric",terminal.get(0,sp.zeros(4)))]:
            prob=r.trace()
            if prob:
                density=r/prob
                values=partial_transpose(density).eigenvals()
                loss=sum(-v*n for v,n in values.items() if v<0)
                fidelity=(P*density).trace()
                entropy=-sum(n*v*sp.log(v,2) for v,n in density.eigenvals().items() if v>0)
                panels[label]=dict(probability=str(prob),singletFidelity=str(fidelity),negativity=str(loss),vonNeumannBits=float(entropy),
                                   remoteUnnormalized=integer_packet(r))
            else:panels[label]=None
        laws={}
        matrices=np.array([np.asarray(b["fourStockNumerator"]).reshape(16,16)/64 for b in out],dtype=complex)
        pauli=np.array([[[0,1],[1,0]],[[0,-1j],[1j,0]],[[1,0],[0,-1]]])
        for ref,axes in source["axes"].items():
            for protocol,left,right in [("chsh",["A0","A1"],["B0","B1"]),("basis",["Z","X"],["Z","X"])]:
                plane=[]
                for lab in left:
                    for rab in right:
                        l=sum(k*v for k,v in zip(axes[lab]["bloch"],pauli))
                        rr=sum(k*v for k,v in zip(axes[rab]["bloch"],pauli))
                        branch=[]
                        for mat in matrices:
                            values=[]
                            for sa,sb in ((1,1),(1,-1),(-1,1),(-1,-1)):
                                effect=np.kron(np.kron((np.eye(2)+sa*l)/2,np.eye(4)),(np.eye(2)+sb*rr)/2)
                                p=np.trace(mat@effect)
                                assert abs(p.imag)<1e-13 and p.real>=-1e-13
                                values.append(float(max(0,p.real)))
                            branch.append(values)
                        assert abs(sum(sum(row) for row in branch)-1)<1e-12
                        plane.append(branch)
                laws[ref+"/"+protocol]=plane
        tags[mode]=dict(sourceNumerator=integer_packet(rho),branches=out,panels=panels,fullDetectorLaws=laws)
    assert tags["coherent"]["panels"]["antisymmetric"]["negativity"]=="1/2"
    assert tags["coherent"]["panels"]["symmetric"]["singletFidelity"]=="0"
    assert tags["coherent"]==tags["erased"]
    for m in ["dephased","sharp","durable","mixed"]:
        assert tags[m]["panels"]["antisymmetric"]["negativity"]=="0"
    data=dict(schema="ldc.local-exchange-operators/v1",tensorOrder=["remote A","facing A","facing B","remote B"],
              denominator=64,sourceCollars="Both retained signed contrasts and both native coin branches factor from the weak singlets.",
              modes=tags)
    packet=(json.dumps(data,allow_nan=False,separators=(",",":"))+"\n").encode()
    out=DATA/"encounter-swap-operators.json"
    if opt.verify:assert out.read_bytes()==packet
    else:out.write_bytes(packet)
    print("Checked ten complete instruments, exact four-stock branches and both possible exchange energies.")


if __name__=="__main__":main()
