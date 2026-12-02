"""Exact compact-mode and point-source audit on the native twelve-port exchange cell and its six mouth frames."""
import argparse
from collections import Counter, deque
from functools import lru_cache
from hashlib import sha256
import json
from math import gcd, lcm
from pathlib import Path
import sys

import numpy as np
import sympy as sp
from scipy.sparse import coo_matrix, eye

from exchange_rings import chart


ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"docs/LSS/data";OUTPUT="compact-exchange-audit.json"


def digest(raw):return sha256(raw).hexdigest()


def integer_ray(vector):
    den=lcm(*(int(sp.denom(x)) for x in vector))
    values=[int(x*den) for x in vector]
    common=gcd(*map(abs,values));values=[x//common for x in values]
    if next(x for x in values if x)<0:values=[-x for x in values]
    return values


def frame_counts(table,board):
    spec=table["boards"][board];depth=spec["chart_depth"];children=table["child_frames"]
    @lru_cache(None)
    def complete(frame,steps):
        if steps==0:return np.eye(6,dtype=np.int64)[frame]
        return sum((complete(f,steps-1) for f in children[frame]),np.zeros(6,dtype=np.int64))
    def visit(frame,low,length,steps,left,right):
        if left<=low and low+length<=right:return complete(frame,steps)
        if low>=right or low+length<=left:return np.zeros(6,dtype=np.int64)
        size=length//4
        return sum((visit(children[frame][k],low+k*size,size,steps-1,left,right) for k in range(4)),np.zeros(6,dtype=np.int64))
    intervals=spec["coverage_gap_length_pairs"];end=0;counts=np.zeros(6,dtype=np.int64)
    for gap,length in zip(intervals[::2],intervals[1::2]):
        left=end+gap;end=left+length
        counts+=visit(spec["root_frame"],0,4**depth,depth,left,end)
    assert counts.sum()==spec["verified_stations"]
    return [int(x) for x in counts]


def build_projectors(adjacency,table):
    sqrt5=sp.sqrt(5);evs=[5,sqrt5,-1,-sqrt5];expected=[1,3,5,3]
    eigen={z:sp.Matrix.hstack(*(adjacency-z*sp.eye(12)).nullspace()) for z in evs}
    assert [eigen[z].cols for z in evs]==expected
    x=sp.symbols("x");expected_char=(x-5)*(x+1)**5*(x*x-5)**3
    assert sp.expand(adjacency.charpoly(x).as_expr()-expected_char)==0
    frames=[];matrices={};distances=[]
    for source in range(12):
        dist={source:0};q=deque([source])
        while q:
            a=q.popleft()
            for p in range(12):
                if adjacency[a,p] and p not in dist:dist[p]=dist[a]+1;q.append(p)
        assert len(dist)==12 and max(dist.values())==3
        distances.append(dist)
    for index,mouths in enumerate(table["material_ports_by_slot"]):
        levels=[];masks=[];basis=None
        for z,dim in zip(evs,expected):
            vectors=eigen[z];cut=vectors.extract(mouths,range(dim));kernel=cut.nullspace()
            assert cut.rank()+len(kernel)==dim
            levels.append({"adjacency":str(z),"cell_energy":str(sp.simplify((5-z)/2)),"cell_multiplicity":dim,
                           "mouth_rank":cut.rank(),"compact_dimension":len(kernel)})
            if kernel:
                assert z==-1 and len(kernel)==2
                basis=sp.Matrix.hstack(*(sp.Matrix(v) for v in sorted(integer_ray(vectors*w) for w in kernel)))
        assert basis is not None;gram=basis.T*basis;P=basis*gram.inv()*basis.T
        assert P==P.T and P*P==P and sp.trace(P)==2 and adjacency*P==-P and all(P.row(m)==sp.zeros(1,12) for m in mouths)
        denominator=lcm(*(int(sp.denom(v)) for v in P));Q=P*denominator
        # Reconstruct the complete nondark projection from four adjacency
        # moments at the three mouths. Any eigenmode vanishing there has all
        # four moments zero, regardless of its unknown eigenvalue.
        mouth=sp.eye(12).extract(mouths,range(12))
        moments=sp.Matrix.vstack(*(mouth*adjacency**k for k in range(4)))
        row_pivots=list(moments.T.rref()[1]);col_pivots=list(moments.rref()[1])
        assert len(row_pivots)==len(col_pivots)==10
        selected=moments.extract(row_pivots,range(12))
        minor=selected.extract(range(10),col_pivots);assert minor.det()!=0
        complement=denominator*sp.eye(12)-Q
        decoder=complement.extract(range(12),col_pivots)*minor.inv()
        decoder_denom=lcm(*(int(sp.denom(v)) for v in decoder));decoder_integer=decoder_denom*decoder
        assert decoder_integer*selected==decoder_denom*complement
        support=[i for i in range(12) if P[i,i]!=0];blind=[i for i in range(12) if P[i,i]==0]
        antipodes=[next(k for k,d in distances[m].items() if d==3) for m in mouths]
        assert sorted(antipodes+mouths)==blind and all(P[j,j]==sp.Rational(1,3) for j in support)
        point=[]
        for i in range(12):
            col=P.col(i);square=(col.T*col)[0];assert square==P[i,i]
            ray=integer_ray(col) if square else None
            if ray:
                r=sp.Matrix(ray);assert P*r==r and sp.Rational(ray[i]*ray[i],sum(x*x for x in ray))==square
            point.append({"port":i,"compact_weight":str(square),"maximum_point_probability_in_unit_compact_state":str(square),
                          "attaining_integer_ray":ray})
        for mask in range(8):
            active=[mouths[k] for k in range(3) if (mask>>k)&1]
            dims=[dim-(eigen[z].extract(active,range(dim)).rank() if active else 0) for z,dim in zip(evs,expected)]
            masks.append({"active_slot_mask":mask,"active_ports":active,"compact_dimensions":dims})
        frames.append({"frame":index,"mouths_by_slot":mouths,"adjacency_levels":levels,"antipodes":antipodes,
                       "compact_support":support,"point_sources":point,"basis_columns":[list(map(int,basis.col(k))) for k in range(2)],
                       "basis_gram":[list(map(int,gram.row(k))) for k in range(2)],"projector_denominator":denominator,
                       "projector_numerators":[list(map(int,Q.row(k))) for k in range(12)],"other_active_slot_masks":masks,
                       "observability":{"rank":10,"moment_rows":[[row//3,mouths[row%3]] for row in row_pivots],"minor_columns":col_pivots,
                                        "minor_determinant":int(minor.det()),"complement_decoder_denominator":decoder_denom,
                                        "complement_decoder_numerators":[list(map(int,decoder_integer.row(k))) for k in range(12)]}})
        matrices[tuple(mouths)]=(np.asarray(basis,dtype=np.int64),np.asarray(Q,dtype=np.int64),denominator)
    return frames,matrices


def test_graphs(seams,matrices,ports,fixtures):
    """Use both actual reciprocal gateways and an independently weighted exterior stress graph."""
    results=[]
    for p in fixtures["cases"]:
        sites=p["nodes"];n=len(sites);size=12*n
        mouths=[tuple(chart(ports,p["board"],k)) for k in sites]
        rows=[];cols=[];values=[]
        def edge(a,b,w):
            rows.extend((a,b,a,b));cols.extend((a,b,b,a));values.extend((w,w,-w,-w))
        for i in range(n):
            for a,b in seams:edge(12*i+a,12*i+b,1)
        for i,s,j,t in p["ports"]:edge(12*i+mouths[i][s],12*j+mouths[j][t],1)
        H=coo_matrix((values,(rows,cols)),shape=(size,size),dtype=np.int64).tocsc()
        rr=[];cc=[];vv=[]
        for i,m in enumerate(mouths):
            B=matrices[m][0]
            for local,col in zip(*np.nonzero(B)):
                rr.append(12*i+int(local));cc.append(2*i+int(col));vv.append(int(B[local,col]))
        bank=coo_matrix((vv,(rr,cc)),shape=(size,2*n),dtype=np.int64).tocsc()
        assert (H@bank-6*bank).nnz==0
        rank=sum(np.linalg.matrix_rank(matrices[m][0]) for m in mouths);assert rank==2*n
        assert all(bank.getrow(12*i+port).nnz==0 for i,m in enumerate(mouths) for port in m)
        # Disjoint supports give exact zero cross-cell Gram blocks.
        G=(bank.T@bank).tocoo();assert all(a//2==b//2 for a,b in zip(G.row,G.col))
        # All powers of a Hermitian exposure preserve orthogonality to the bank.
        source=p["formation"]["source_offset"];q=sites.index(source);local=mouths[q][0]
        native=np.zeros(size,dtype=np.int64);native[12*q+local]=1
        for power in range(8):
            assert np.all(bank.T@native==0);native=H@native
        results.append({"board":p["board"],"fixture":p["id"],"cells":n,"included_gateways":len(p["ports"]),
                        "flat_independent_columns":2*n,"integer_extension_residual":0,"gateway_source_moments_tested":8})
    stress=[]
    for frame,m in enumerate(ports["material_ports_by_slot"]):
        # Denominator seven intercell weights, arbitrary exterior topology and a negative external edge.
        edges=[(a,b,7) for a,b in seams]+[(m[0],12,5),(m[1],13,23),(m[2],14,11),(m[0],15,1),
                        (12,14,2),(13,15,17),(14,15,-3),(15,16,6)]
        M=sp.zeros(17)
        for a,b,w in edges:M[a,a]+=w;M[b,b]+=w;M[a,b]-=w;M[b,a]-=w
        B=sp.Matrix.vstack(sp.Matrix(matrices[tuple(m)][0]),sp.zeros(5,2));assert M*B==42*B
        active=next(i for i in range(12) if any(B[i,:]))
        changed=M.copy();changed[active,active]+=7;changed[16,16]+=7;changed[active,16]-=7;changed[16,active]-=7
        residual=changed*B-42*B
        assert residual!=sp.zeros(17,2)
        stress.append({"frame":frame,"arbitrary_external_weights_exact":True,"unlicensed_interior_attachment_port":active,
                       "interior_attachment_squared_residual":int(sum(v*v for v in residual))})
    return results,stress


def build(data):
    sys.path.insert(0,str(ROOT.parent/"reverse-engineering-reality"))
    from model.executable_model.carrier import CELL_SEAMS
    A=sp.zeros(12)
    for a,b in CELL_SEAMS:A[a,b]=A[b,a]=1
    assert len(CELL_SEAMS)==30 and all(sum(A.row(i))==5 for i in range(12))
    raw_ports=(data/"material-ports.json").read_bytes();ports=json.loads(raw_ports)
    frames,matrices=build_projectors(A,ports)
    coverage={}
    native=json.loads((data/"native-wiring/manifest.json").read_bytes())
    for b in ("l13","l202"):
        counts=frame_counts(ports,b);size=sum(counts);assert size==native["boards"][b]["summary"]["archived_stations"]
        coverage[b]={"station_mouth_charts":size,"stations_by_frame":counts,"prospective_compact_dimension_if_all_cells_prepared":2*size}
    fixture_raw=(data/"probe-fixtures.json").read_bytes()
    tests,stress=test_graphs(CELL_SEAMS,matrices,ports,json.loads(fixture_raw))
    return {"schema":"oph.ldc.compact-exchange-audit.v1","edges":[list(e) for e in CELL_SEAMS],
            "domain":"Twelve material ports, all thirty unit internal exchange seams at equal load, weak-upper background and one down-stock. External edges may be any real symmetric exchanges incident only on the three declared mouths.",
            "internal_adjacency_characteristic":"(x - 5) (x + 1)^5 (x^2 - 5)^3","compact_energy_exchange_units":3,
            "frames":frames,"coverage":coverage,"native_fixture_extensions":tests,"weighted_exterior_stress":stress,
            "material_ports_sha256":digest(raw_ports),"station_fixtures_sha256":digest(fixture_raw),
            "native_carrier_sha256":digest((ROOT.parent/"reverse-engineering-reality/model/executable_model/carrier.py").read_bytes())}


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--data",type=Path,default=DATA);ap.add_argument("--output",type=Path);ap.add_argument("--verify",action="store_true");args=ap.parse_args()
    report=build(args.data);raw=json.dumps(report,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n";target=args.output or args.data/OUTPUT
    if args.verify:assert target.read_bytes()==raw
    else:target.write_bytes(raw)
    print(f"All six frames have two compact E=3 modes. All {12*len(report['frames'])} point-source optima and {len(report['native_fixture_extensions'])} native fixture extensions verified. {digest(raw)}")


if __name__=="__main__":main()
