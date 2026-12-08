#!/usr/bin/env python3
"""E18: the area-weighted field step on 54 native charts.

native_cohort_export.mjs settles the 51 native preparations of the cohort
with the pinned Collider modules of commit 1b9758b and stores the topology
and per-owner offer masks. Every face chart is reconstructed here from those
primitive arrays, without a simulator field matrix, stored eigenvalue or
field trajectory. The three fully enrolled charts of the registered
preparations are the controls.

Run from a clone of the Collider:
    python3 docs/data/evidence/checks/field_cohort_check.py --output replay.json
Add --figure-dir DIR (needs Matplotlib) to draw the cohort figure.
Dependencies: Python 3.10+, NumPy, SciPy, Node.js 22+.
"""
from __future__ import annotations
import argparse
from collections import deque
import hashlib
import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from scipy import sparse
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import eigsh

HERE = Path(__file__).resolve().parent
EXPORT = HERE / 'native_cohort_export.mjs'


def helper():
    spec = importlib.util.spec_from_file_location('pinned_modules', HERE / 'pinned_modules.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def chart(topology, row, full=False):
    n=topology['owners']
    peers=np.array(topology['peers'],dtype=np.int32)
    back=np.array(topology['back'],dtype=np.int32)
    offers=row['offered']
    native=np.full(3*n,-1,dtype=np.int32)
    lengths=[]
    for start in range(3*n):
        if native[start]>=0:
            continue
        d=start;size=0
        while native[d]<0:
            native[d]=len(lengths);size+=1
            d=3*peers[d]+(back[d]+1)%3
        assert d==start
        lengths.append(size)
    assert lengths.count(5)==12 and all(x in (5,6) for x in lengths)
    assert len(lengths)==n//2+2
    adj=[[] for _ in range(n)]
    edges=[]
    for a in range(n):
        for slot in range(3):
            d=3*a+slot;b=int(peers[d]);t=int(back[d])
            if a>=b:
                continue
            twin=3*b+t
            assert peers[twin]==a and back[twin]==slot
            keep=full or bool((offers[a]>>slot&1) and (offers[b]>>t&1))
            edges.append((a,b,int(native[d]),int(native[twin]),keep))
            if keep:
                adj[a].append(b);adj[b].append(a)
    comp={0};q=deque([0])
    while q:
        for b in adj[q.popleft()]:
            if b not in comp:
                comp.add(b);q.append(b)
    parent=list(range(len(lengths)))
    def find(i):
        while parent[i]!=i:
            parent[i]=parent[parent[i]];i=parent[i]
        return i
    seams=[]
    for a,b,f,g,keep in edges:
        if keep and a in comp:
            seams.append((a,b,f,g))
        else:
            parent[find(f)]=find(g)
    roots=sorted({find(i) for i in range(len(lengths))});fid={f:i for i,f in enumerate(roots)}
    F=len(roots)
    tr=np.repeat(np.arange(n),3)
    tc=np.array([fid[find(int(f))] for f in native])
    T=sparse.coo_matrix((np.ones(3*n,dtype=np.int64),(tr,tc)),shape=(n,F)).tocsr()
    corners=np.asarray(T.sum(axis=0)).ravel();A=corners/6
    oid={a:i for i,a in enumerate(sorted(comp))}
    cr=[];cc=[];cv=[];dr=[];dc=[];dv=[];bridges=0
    for s,(a,b,f,g) in enumerate(seams):
        f,g=fid[find(f)],fid[find(g)]
        if f==g:
            bridges+=1
        else:
            cr.extend((s,s));cc.extend((f,g));cv.extend((-1,1))
        dr.extend((oid[a],oid[b]));dc.extend((s,s));dv.extend((1,-1))
    C=sparse.coo_matrix((cv,(cr,cc)),shape=(len(seams),F),dtype=np.int64).tocsr()
    D=sparse.coo_matrix((dv,(dr,dc)),shape=(len(comp),len(seams)),dtype=np.int64).tocsr()
    return n,len(comp),bridges,A,corners,C,D,T


def max_abs(M):
    return 0 if M.nnz == 0 else float(np.abs(M.data).max())


def largest(M):
    # Deterministic start; check the returned eigenvector residual separately.
    v0 = np.cos(np.arange(M.shape[0],dtype=float) + .5)
    vals, vecs = eigsh(M.astype(float), k=1, which='LA', tol=1e-11, v0=v0)
    lam, v = float(vals[0]), vecs[:,0]
    return lam, float(np.linalg.norm(M@v-lam*v))


def run(level, seed, full=False, steps=250, chart=None):
    n,owners,bridges,A,corners,C,D,T = chart
    L = C.T@C
    structural = 3*sparse.diags(corners,dtype=np.int64)-2*L-T.T@T
    assert max_abs(structural) == 0
    assert max_abs(D@C) == 0
    assert owners-C.shape[0]+C.shape[1] == 2
    assert int(corners.sum()) == 3*n
    # Connectivity certifies rank(C)=F-1 for an incidence matrix, without a
    # floating-point rank tolerance or dense SVD.
    dual = L.copy();dual.setdiag(0);dual.eliminate_zeros()
    assert connected_components(dual,directed=False,return_labels=False) == 1
    inv = sparse.diags(1/np.sqrt(A))
    weighted, wres = largest(inv@L@inv)
    unit, ures = largest(L)
    assert weighted < 9+1e-9
    rng = np.random.Generator(np.random.PCG64(seed+1000000))
    E0,b0 = rng.normal(size=C.shape[0]),rng.normal(size=C.shape[1])
    E,b = E0.copy(),b0.copy()
    h = 1/3
    def energy(E,b):
        return float(E@E+b@(A*b)-h*b@(C.T@E))
    q0,g0,flux0 = energy(E,b),D@E,float(A@b)
    max_q,max_charge,max_flux = 0.,0.,0.
    for _ in range(steps):
        b -= h*(C.T@E)/A
        E += h*(C@b)
        max_q=max(max_q,abs(energy(E,b)-q0)/abs(q0))
        max_charge=max(max_charge,float(np.abs(D@E-g0).max()))
        max_flux=max(max_flux,abs(float(A@b)-flux0))
    for _ in range(steps):
        E -= h*(C@b)
        b += h*(C.T@E)/A
    inverse_error = max(float(np.abs(E-E0).max()),float(np.abs(b-b0).max()))
    assert max_q < 1e-11 and max_charge < 1e-9 and max_flux < 1e-9 and inverse_error < 1e-10
    return dict(level=level,seed=seed,full=full,owners_total=n,owners_component=owners,
                seams=C.shape[0],faces=C.shape[1],bridges=bridges,
                lambda_max_area=weighted,lambda_max_unit=unit,
                area_eigen_residual=wres,unit_eigen_residual=ures,
                unit_weight_unstable_at_h_third=unit>36,
                exact_identity=True,exact_DC_zero=True,dual_connected=True,
                max_relative_Q_drift=max_q,max_charge_drift=max_charge,
                max_flux_drift=max_flux,inverse_max_error=inverse_error,steps=steps)


def figure(rows, topologies, fresh, directory):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    plt.rcParams.update({'font.size':9,'axes.spines.top':False,'axes.spines.right':False})
    fig,axs=plt.subplots(1,2,figsize=(7.0,2.6),constrained_layout=True)
    for ax,key,limit,title in zip(axs,('lambda_max_area','lambda_max_unit'),(9,36),('Area-weighted field','Unit-weight control')):
        for level,color in zip(topologies,('#555555','#2673b8','#c85822')):
            vals=[r[key] for r in rows if r['level']==level and r['seed'] in fresh]
            ax.plot(range(1,17),vals,'o-',markersize=3,linewidth=.7,label=f'Level {level}',color=color)
        ax.axhline(limit,color='black',linestyle='--',linewidth=.8,label=f'bound {limit}' if key=='lambda_max_area' else 'stability threshold 36')
        ax.set(xlabel='Fresh native seed index',ylabel=r'$\lambda_{\max}$',title=title,xticks=[1,4,8,12,16])
    axs[0].legend(frameon=False,fontsize=7,ncol=2)
    axs[1].text(.02,36.5,'stability threshold 36',transform=axs[1].get_yaxis_transform(),fontsize=7)
    directory.mkdir(parents=True,exist_ok=True)
    fig.savefig(directory/'field_cohort.pdf',metadata={'Title':'Native field cohort','CreationDate':None,'ModDate':None})
    fig.savefig(directory/'field_cohort.png',dpi=180,metadata={'Title':'Native field cohort'})


def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--output',type=Path,help='write the receipt to this file')
    p.add_argument('--figure-dir',type=Path,help='draw field_cohort.pdf and field_cohort.png into this directory')
    pins=helper()
    pins.add_arguments(p)
    args=p.parse_args()
    with TemporaryDirectory(prefix='ldc-field-cohort-') as temporary:
        native=Path(temporary)/'native'
        pins.materialize(pins.LAW_COMMIT,pins.LAW_MODULES,native,ldc_root=args.ldc_root,pinned_dir=args.pinned_dir)
        export=Path(temporary)/'native-cohort.json'
        pins.run_node(EXPORT,'--native-dir',native,'--output',export)
        raw=export.read_bytes()
    data=json.loads(raw)
    assert data['source']==pins.source_record(pins.LAW_COMMIT,pins.LAW_MODULES)
    topologies={t['level']:t for t in data['topologies']}
    rows=[]
    for row in data['rows']:
        r=run(row['level'],int(row['seed']),chart=chart(topologies[row['level']],row))
        r['settlement_counts']=row['counts'];rows.append(r)
    controls=[]
    for level,topology in topologies.items():
        ref=next(r for r in data['rows'] if r['level']==level)
        controls.append(run(level,int(ref['seed']),full=True,chart=chart(topology,ref,full=True)))
    summaries=[]
    fresh={int(s) for s in data['protocol']['fresh_seeds']}
    for level in topologies:
        selected=[r for r in rows if r['level']==level and r['seed'] in fresh]
        summary={'level':level,'n':len(selected),'unit_unstable_count':sum(r['unit_weight_unstable_at_h_third'] for r in selected)}
        for key in ('lambda_max_area','lambda_max_unit','owners_component','faces'):
            vals=np.array([r[key] for r in selected],dtype=float)
            summary[key]={'mean':float(vals.mean()),'sample_sd':float(vals.std(ddof=1)),
                          'min':float(vals.min()),'max':float(vals.max())}
        for key in ('strict','quiet','abstained'):
            vals=np.array([r['settlement_counts'][key] for r in selected],dtype=float)
            summary[key]={'mean':float(vals.mean()),'sample_sd':float(vals.std(ddof=1)),
                          'min':int(vals.min()),'max':int(vals.max())}
        summaries.append(summary)
    result={'schema':'ldc.evidence.native-field-cohort.v1','status':'PASS',
     'scope':'Fresh native preparation/settlement replay plus independently reconstructed field charts; not optical/vacuum/pair-field acquisition',
     'source':data['source'],'export_sha256':hashlib.sha256(raw).hexdigest(),
     'script_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
     'export_script_sha256':hashlib.sha256(EXPORT.read_bytes()).hexdigest(),
     'protocol':{**data['protocol'],'trajectory_steps':250,'step':'1/3','summary':'mean, sample standard deviation with denominator n-1, and min/max of all 16 fresh seeds; descriptive statistics without confidence intervals'},
     'summaries':summaries,'registered':[r for r in rows if r['seed']==int(data['protocol']['registered_seed'])],
     'full_controls':controls,'rows':rows}
    if args.output:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(result,indent=2,sort_keys=True)+'\n')
    if args.figure_dir:
        figure(rows,topologies,fresh,args.figure_dir)
    print(json.dumps({'status':'PASS','summaries':summaries,'registered':result['registered']},indent=2))

if __name__=='__main__':main()
