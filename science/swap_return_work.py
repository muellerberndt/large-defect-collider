"""Route the original remote partners back to a native encounter and measure delivered local exchange work."""
import argparse
from collections import Counter
import hashlib
import gzip
import json
from pathlib import Path

import numpy as np
import sympy as sp

DATA=Path(__file__).resolve().parents[1]/"docs/LSS/data"
PLANS={"return-both":("return","return"),"park-both":("park","park"),"park-a":("park","return"),
       "park-b":("return","park"),"miss-a-birth-gate":("miss","return"),
       "miss-b-birth-gate":("return","miss"),"miss-both-birth-gates":("miss","miss")}
MODES=["coherent","parked","durable","dephased","sharp","erased","mixed"]
COUPLING={"resonant":1,"half-dwell":.5,"park-load":0}
COUNT=4096


def sha(data):
    return hashlib.sha256(data).hexdigest()


def certify_receiver():
    singlet=sp.Matrix([0,1,-1,0])/sp.sqrt(2)
    triplet=sp.Matrix([0,1,1,0])/sp.sqrt(2)
    blank=sp.Matrix([1,0]);paid=sp.Matrix([0,1])
    upper=sp.kronecker_product(singlet,blank);lower=sp.kronecker_product(triplet,paid)
    pu,pl=upper*upper.T,lower*lower.T
    h=sp.kronecker_product(singlet*singlet.T,sp.eye(2))+sp.kronecker_product(sp.eye(4),paid*paid.T)
    certified={}
    low=sp.eye(4)-singlet*singlet.T;high=singlet*singlet.T
    entry=sp.kronecker_product(sp.eye(4),blank)
    meters=[sp.kronecker_product(stock,line) for stock in (low,high) for line in (blank*blank.T,paid*paid.T)]
    assert sum(meters,sp.zeros(8))==sp.eye(8)
    for name,q in COUPLING.items():
        p=sp.Rational(q)
        # A real orthogonal pulse rotates the two degenerate records. The conjugate
        # pulse performs the independently triggered inverse on a paid post-read branch.
        u=sp.eye(8)+(sp.sqrt(1-p)-1)*(pu+pl)+sp.sqrt(p)*(lower*upper.T-upper*lower.T)
        assert all(m.applyfunc(sp.simplify)==sp.zeros(8) for m in (u.T*u-sp.eye(8),u.T*h*u-h,u*h-h*u))
        assert (lower.T*u*upper)[0]**2==p
        assert (upper.T*u.T*lower)[0]**2==p
        laws=[[],[]]
        for meter in meters:
            effect=(entry.T*u.T*meter*u*entry).applyfunc(sp.simplify)
            q0=sp.simplify((low*effect).trace()/3);q1=sp.simplify((high*effect).trace())
            assert (effect-q0*low-q1*high).applyfunc(sp.simplify)==sp.zeros(4)
            laws[0].append(float(q0));laws[1].append(float(q1))
        inverse=[float(sp.simplify((lower.T*u*meter*u.T*lower)[0])) for meter in meters]
        certified[name]=dict(transfer=str(p),energyConservedOnColumns=8,jointTerminalAndLoad=laws,
                             inverseReadOnPaidTriplet=inverse)
    assert certified["resonant"]["inverseReadOnPaidTriplet"]==[0,0,1,0]
    return certified


def physical(row,plan,adjacent):
    ends=[row["remoteA"],row["faceA"],row["faceB"],row["remoteB"]]
    assert len(set(ends))==4
    position={(owner,p):(owner,p) for owner in ends for p in range(12)}
    origin=[]
    def cross(one,two):
        position[one],position[two]=position[two],position[one]
    external=[];steps=[];contacts=[]
    for sn,side in enumerate("AB"):
        face,remote=row["face"+side],row["remote"+side]
        gate=row["gate"+side];route=row["route"+side]
        assert gate[0][2]==gate[1][2] and gate[0][1]==route[0]
        assert row["gateContact"][sn][1]==route[-1]
        assert all((u,v) in adjacent for u,v in zip(route,route[1:]))
        birth=(face,route[0]);other=(remote,gate[1][1]);mouth=(face,route[-1])
        external.append((other,birth))
        steps.append([((face,u),(face,v)) for u,v in zip(route,route[1:])]);contacts.append(mouth)
        origin.append((other,birth))
        # Deliver initial facing halves at real ports before the first local measurement.
        for u,v in steps[-1]:
            cross(u,v)
        assert position[mouth]==birth
    tagged=[origin[0][0],origin[0][1],origin[1][1],origin[1][0]]
    survey=[];decoded=[]
    for sn,action in enumerate(plan):
        programmed=[]
        if action!="park":
            if action=="return":
                cross(*external[sn]);programmed.append(external[sn])
            for u,v in steps[sn]:
                cross(u,v);programmed.append((u,v))
        obtained=position[contacts[sn]]
        label=tagged.index(obtained) if obtained in tagged else 4+sn
        decoded.append(label)
        survey.append(dict(incidentAt=contacts[sn],stockOrigin=obtained,stock=label,
                           returnRoute=programmed,originalRemoteAt=next(k for k,v in position.items() if v==origin[sn][0])))
    return tuple(decoded),survey


def terminal(operators,mode,indices):
    # Sparse full exchange of the two physically incident stocks after delivery.
    # The other four stocks include two independent mixed replacement singles.
    perm=np.arange(64).reshape([2]*6).swapaxes(*indices).reshape(-1)
    law=[]
    for b in operators["modes"][mode]["branches"]:
        density256=np.kron(np.asarray(b["fourStockNumerator"],dtype=np.int64).reshape(16,16),np.eye(4,dtype=np.int64))
        tr=int(density256.trace());tr_swap=int(density256[np.arange(64),perm].sum())
        row=[tr+tr_swap,tr-tr_swap]
        assert all(v>=0 for v in row)
        law.append(dict(first=b["pointer"],marker=b["mark"],terminalNumerators=row))
    assert sum(sum(v["terminalNumerators"]) for v in law)==512
    return law


def readings(counts,law):
    result={}
    for title,tag in [("all",None),("anti",1),("sym",0),("unread",-1)]:
        ids=[i for i,row in enumerate(law) if tag is None or row["first"]==tag]
        if not ids:continue
        cube=counts[ids].sum(axis=0)
        n=int(cube.sum())
        if not n:continue
        terminal=int(cube[1].sum());paid=int(cube[:,1].sum())
        result[title]=dict(exposures=n,exchangeHigh=terminal,loadsRaised=paid,
                           terminalFraction=terminal/n,workGapsPerPreparation=paid/n)
    return result


def sample(law,receiver,reset,seed):
    p=np.asarray([q["terminalNumerators"] for q in law])/512
    assert abs(p.sum()-1)<1e-14
    a,c,w,v=np.random.SeedSequence(seed).spawn(4)
    first=np.searchsorted(p.sum(axis=1).cumsum(),np.random.Generator(np.random.PCG64(a)).random(COUNT))
    conditional=np.divide(p[:,1],p.sum(axis=1),out=np.zeros(len(p)),where=p.sum(axis=1)>0)
    high=np.random.Generator(np.random.PCG64(c)).random(COUNT)<conditional[first]
    # Read actual joint stock-energy and weight projectors after the receiver
    # pulse. The energy meter and the independent two-level load have separate bits.
    joint=np.asarray(receiver["jointTerminalAndLoad"])[high.astype(int)]
    outcome=np.sum(np.random.Generator(np.random.PCG64(w)).random(COUNT)[:,None]>=joint.cumsum(axis=1),axis=1)
    assert max(outcome)<4
    residual=outcome//2;paid=outcome%2
    reverse=np.searchsorted(np.cumsum(reset["inverseReadOnPaidTriplet"]),np.random.Generator(np.random.PCG64(v)).random(COUNT))
    restored=((reverse==2)&(paid==1)).astype(int)
    receipt=(first*16+high.astype(int)*8+paid*4+residual*2+restored).astype(np.uint8)
    counts=np.zeros((len(law),2,2),dtype=np.int64);np.add.at(counts,(first,high.astype(int),paid),1)
    assert np.array_equal(residual+paid,high) and not np.any((paid==1)&(high==0))
    assert np.array_equal(restored,paid)
    return counts,receipt.tobytes()


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--verify",action="store_true");ap.add_argument("--trial");opt=ap.parse_args()
    root=(DATA/"encounter-swap-sources.json").read_bytes();source=json.loads(root)
    evidence=(DATA/"encounter-swap-operators.json").read_bytes();ops=json.loads(evidence)
    adjacent={(i,j) for i in range(12) for j in range(12) if len(source["materialRoutes"][i][j])==2}
    certified=certify_receiver();schemas={};audits={};rows=[];journals=bytearray()
    for bn,board in enumerate(["l202","l13"]):
        meta=source["boards"][board];blob=(DATA/meta["file"]).read_bytes()
        assert sha(blob)==meta["sha256"]
        packet=json.loads(gzip.decompress(blob));representatives=set(meta["orientationExamples"].values())
        acc=hashlib.sha256();tallies=Counter()
        for vec in packet["rows"]:
            row=dict(zip(packet["columns"],vec))
            if opt.trial and not opt.trial.startswith(board+"-s"+str(row["ordinal"])+"-"):
                continue
            for pn,(plan,actions) in enumerate(PLANS.items()):
                slots,route=physical(row,actions,adjacent)
                expected=tuple({"return": (0,3),"park":(1,2),"miss":(4,5)}[a][k] for k,a in enumerate(actions))
                assert slots==expected
                tallies[plan]+=1
                acc.update((json.dumps([row["ordinal"],pn,route],separators=(",",":"))+"\n").encode())
                if row["ordinal"] not in representatives:continue
                for mi,mode in enumerate(MODES):
                    cache=schemas.setdefault(plan,{})
                    if mode not in cache:cache[mode]=terminal(ops,mode,slots)
                    law=cache[mode]
                    for ci,coupling in enumerate(COUPLING):
                        tid="-".join([board,"s"+str(row["ordinal"]),plan,mode,coupling])
                        if opt.trial and tid!=opt.trial:continue
                        seed=[786179,bn,row["ordinal"],pn,mi,ci]
                        counts,events=sample(law,certified[coupling],certified["resonant"],seed)
                        rec=dict(id=tid,board=board,ordinal=row["ordinal"],plan=plan,firstMode=mode,coupling=coupling,
                                 route=route,seed=seed,shots=COUNT,counts=counts.tolist(),journalSHA256=sha(events),
                                 measured=readings(counts,law))
                        if opt.trial:print(json.dumps(rec));return
                        rec["journalOffset"]=len(journals);journals.extend(events);rows.append(rec)
        audits[board]=dict(sources=meta["sources"],plans=dict(tallies),routeSHA256=acc.hexdigest())
    if opt.trial:raise ValueError("Unknown return-work preparation")
    groups={}
    for board in audits:
        groups[board]={}
        for plan in PLANS:
            groups[board][plan]={}
            for mode in MODES:
                groups[board][plan][mode]={}
                for coupling,q in COUPLING.items():
                    batch=[r for r in rows if (r["board"],r["plan"],r["firstMode"],r["coupling"])==(board,plan,mode,coupling)]
                    assert len(batch)==4
                    totals=np.sum([r["counts"] for r in batch],axis=0);law=schemas[plan][mode]
                    values=readings(totals,law)
                    for tag,t in values.items():
                        selected=[b for b in law if tag=="all" or b["first"]=={"anti":1,"sym":0,"unread":-1}[tag]]
                        mass=sum(sum(b["terminalNumerators"]) for b in selected)
                        probability=sum(b["terminalNumerators"][1] for b in selected)/mass
                        t.update(predictedTerminal=probability,predictedPaid=probability*q)
                    groups[board][plan][mode][coupling]=values
    assert all(schemas["return-both"]["coherent"][i]["terminalNumerators"][1-i]==0 for i in (0,1))
    release=dict(schema="ldc.herald-work/v1",sourceSHA256=sha(root),operatorSHA256=sha(evidence),plans=PLANS,couplings=certified,
                  nativeAudits=audits,branchDenominator=512,terminalLaws=schemas,groups=groups,records=rows,
                  experiments=len(rows),shots=len(journals),journalFile="encounter-swap-work-shots.bin",journalSHA256=sha(journals))
    path=DATA/"encounter-swap-work.json";raw=(json.dumps(release,separators=(",",":"),allow_nan=False)+"\n").encode()
    if opt.verify:
        assert path.read_bytes()==raw and (DATA/release["journalFile"]).read_bytes()==journals
    else:
        path.write_bytes(raw);(DATA/release["journalFile"]).write_bytes(journals)
    print("Verified",len(rows),"energy and load preparations;",len(journals),"joint readouts.")
    for plan in PLANS:
        print(plan,groups["l202"][plan]["coherent"]["resonant"].get("anti"))


if __name__=="__main__":
    main()
