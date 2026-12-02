"""Infer the four CHSH analyzer axes from independently recorded, locally routed weak stock preparations."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np

DATA=Path(__file__).resolve().parents[1]/"docs/LSS/data"
PAULI=np.array([[[0,1],[1,0]],[[0,-1j],[1j,0]],[[1,0],[0,-1]]],dtype=complex)
SHOTS=8192
PROBES=[[],[17,17,17],[5,5,5],[10,7,10]]


def sha(b):
    return hashlib.sha256(b).hexdigest()


def word(turns,order):
    u=np.eye(2,dtype=complex)
    for p in order:
        u=turns[p]@u
    return u


def exp_paulis(psi):
    return np.array([np.vdot(psi,p@psi).real for p in PAULI])


def route(paths,origin,ports):
    result=[origin]
    for target in ports:
        result.extend(paths[result[-1]][target][1:])
    return result


def native_record(turns,probe,analyzer,sign,seed):
    stock=word(turns,probe)[:,0 if sign==1 else 1]
    final=word(turns,analyzer["turns"])@stock
    amplitude=(final[0] if analyzer["measurement"]=="Z" else (final[0]+final[1])/np.sqrt(2))
    p=float(np.abs(amplitude)**2)
    rng=np.random.Generator(np.random.PCG64(seed))
    shots=(rng.random(SHOTS)<p)
    return int(np.count_nonzero(shots)),sha(np.packbits(shots,bitorder="little").tobytes()),p


def tolist(x):
    return x.tolist() if isinstance(x,np.ndarray) else x


def aggregate(arms,probe_vectors,expected):
    design=np.stack(probe_vectors[:3]);inv=np.linalg.inv(design)
    groups={}
    for analyzer in ("A0","A1","B0","B1"):
        records=[r for r in arms if r["analyzer"]==analyzer]
        differences=[];variances=[]
        for p in range(4):
            rates=[];errs=[]
            for sign in [1,-1]:
                q=[r for r in records if r["sign"]==sign and r["probe"]==p]
                n=len(q)*SHOTS;observed=sum(r["plus"] for r in q)/n
                rates.append(observed);errs.append(observed*(1-observed)/(n-1))
            differences.append(rates[0]-rates[1]);variances.append(sum(errs))
        fitted=inv@differences[:3];cov=inv@np.diag(variances[:3])@inv.T
        pred=probe_vectors[3]@fitted;se=np.sqrt(variances[3]+probe_vectors[3]@cov@probe_vectors[3])
        groups[analyzer]={"axis":fitted,"covariance":cov,"referenceAxis":expected[analyzer]["bloch"],
                          "calibrationDifferences":differences[:3],"heldDifference":differences[3],"heldPrediction":float(pred),
                          "heldSE":float(se),"heldZ":float((differences[3]-pred)/se)}
    a,b,c,d=[groups[k]["axis"] for k in ("A0","A1","B0","B1")]
    score=-a@(c+d)-b@(c-d)
    grad=[-(c+d),-(c-d),-(a+b),-(a-b)]
    score_se=np.sqrt(sum(v@groups[k]["covariance"]@v for v,k in zip(grad,("A0","A1","B0","B1"))))
    return {"settings":{k:{x:tolist(y) for x,y in s.items()} for k,s in groups.items()},"fittedSingletCHSH":float(score),
            "fittedCHSHSE":float(score_se),"worstHeldAbsoluteZ":max(abs(q["heldZ"]) for q in groups.values())}


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--verify",action="store_true");ap.add_argument("--trial");opt=ap.parse_args()
    source_raw=(DATA/"encounter-swap-sources.json").read_bytes();source=json.loads(source_raw)
    port_raw=(DATA/"probe-port-words.json").read_bytes();a=np.array(json.loads(port_raw)["turns"]);turns=a[...,0]+1j*a[...,1]
    vectors=[exp_paulis(word(turns,p)[:,0]) for p in PROBES]
    assert abs(np.linalg.det(vectors[:3]))>.95
    rows=[]
    for bnum,board in enumerate(["l202","l13"]):
        meta=source["boards"][board];packet=(DATA/meta["file"]).read_bytes();assert sha(packet)==meta["sha256"]
        roster=json.loads(gzip.decompress(packet))
        for snum,ordinal in enumerate(meta["orientationExamples"].values()):
            encounter=dict(zip(roster["columns"],roster["rows"][ordinal]))
            for refno,ref in enumerate(["primary","held"]):
                for anum,axis in enumerate(["A0","A1","B0","B1"]):
                    ana=source["axes"][ref][axis];side=axis[0]
                    current=encounter["gate"+side][1][1];owner=encounter["remote"+side]
                    for pn,probe in enumerate(PROBES):
                        ports=[cmd//2 for cmd in probe+ana["turns"]];path=route(source["materialRoutes"],current,ports)
                        for sign in [1,-1]:
                            id_="-".join([board,str(ordinal),ref,axis,"p"+str(pn),"up" if sign==1 else "down"])
                            seed=[567107,bnum,snum,refno,anum,pn,int(sign<0)]
                            plus,signature,known=native_record(turns,probe,ana,sign,seed)
                            r=dict(id=id_,board=board,ordinal=ordinal,owner=owner,reference=ref,analyzer=axis,probe=pn,sign=sign,
                                   portRoute=path,nativeTurns=probe+ana["turns"],seed=seed,trials=SHOTS,plus=plus,minus=SHOTS-plus,
                                   directBorn=known,sha256=signature)
                            rows.append(r)
                            if opt.trial==id_:
                                print(json.dumps(r));return
    if opt.trial:
        raise ValueError("Unknown analyzer preparation")
    result={}
    for ref in ["primary","held"]:
        result[ref]=aggregate([r for r in rows if r["reference"]==ref],vectors,source["axes"][ref])
    output=dict(schema="ldc.local-swap-analyzers/v1",sourceSHA256=sha(source_raw),portCalibrationSHA256=sha(port_raw),
                probeTurns=PROBES,knownProbeUpperBloch=[v.tolist() for v in vectors],designDeterminant=float(np.linalg.det(vectors[:3])),
                settings=result,records=rows,preparations=len(rows),exposures=len(rows)*SHOTS)
    raw=(json.dumps(output,separators=(",",":"),allow_nan=False)+"\n").encode();path=DATA/"encounter-swap-analyzers.json"
    if opt.verify:assert path.read_bytes()==raw
    else:path.write_bytes(raw)
    print({k:(v["fittedSingletCHSH"],v["fittedCHSHSE"],v["worstHeldAbsoluteZ"]) for k,v in result.items()})


if __name__=="__main__":main()
