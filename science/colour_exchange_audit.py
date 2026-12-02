"""Audit the three-colour blank-collar exchange directly on unprojected native site words."""
import argparse
from hashlib import sha256
from itertools import combinations, permutations
import json
from math import comb, cos, pi
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix, csc_matrix, eye
from scipy.sparse.linalg import expm_multiply

from archive_campaign import Release, positions
from exchange_rings import chart


ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"docs/LSS/data"
OUTPUT="colour-exchange-audit.json"


def sign(sequence):
    inversions=sum(a>b for i,a in enumerate(sequence) for b in sequence[i+1:])
    return -1 if inversions%2 else 1


def clean(value):
    return 0.0 if abs(value)<5e-10 else round(float(value),9)


def digest(content):return sha256(content).hexdigest()


class NativeWords:
    """Every word keeps site identities and three actual colour labels. Zero is weak-upper."""
    def __init__(self,n):
        self.n=n
        self.positions=list(combinations(range(n),3))
        self.at={sites:i for i,sites in enumerate(self.positions)}
        self.words=[];parities=[]
        for sites in self.positions:
            for colours in permutations((1,2,3)):
                word=bytearray(n)
                for s,c in zip(sites,colours):word[s]=c
                self.words.append(bytes(word));parities.append(sign(colours))
        self.rows={w:i for i,w in enumerate(self.words)}
        m=len(self.positions);rows=np.arange(6*m);columns=np.repeat(np.arange(m),6)
        self.P=csc_matrix((np.asarray(parities,dtype=np.int64),(rows,columns)),shape=(6*m,m))
        self.symmetric=csc_matrix((np.ones(6*m,dtype=np.int64),(rows,columns)),shape=(6*m,m))
        assert (self.P.T@self.P-6*eye(m,format="csc",dtype=np.int64)).nnz==0

    def native_edge(self,u,v,weight):
        """Literal site-swap on the full word. No singlet is assumed while constructing this matrix."""
        rows=[];cols=[];values=[]
        for j,word in enumerate(self.words):
            if word[u]==word[v]:continue
            switched=bytearray(word)
            switched[u],switched[v]=switched[v],switched[u]
            rows.extend((j,self.rows[bytes(switched)]));cols.extend((j,j));values.extend((weight,-weight))
        return coo_matrix((np.asarray(values,dtype=np.int64),(rows,cols)),shape=(len(self.words),len(self.words))).tocsc()

    def exterior_edge(self,u,v,weight):
        """Apply the one-body (twice-energy) term to each wedge factor, then antisymmetrize."""
        rows=[];cols=[];values=[]
        for j,sites in enumerate(self.positions):
            for i,vertex in enumerate(sites):
                if vertex!=u and vertex!=v:continue
                rows.append(j);cols.append(j);values.append(weight)
                placed=list(sites);placed[i]=v if vertex==u else u
                if len(set(placed))!=3:continue
                rows.append(self.at[tuple(sorted(placed))]);cols.append(j);values.append(-weight*sign(placed))
        return coo_matrix((np.asarray(values,dtype=np.int64),(rows,cols)),shape=(len(self.positions),)*2).tocsc()

    def verify_edge(self,u,v,w):
        native=self.native_edge(u,v,w);ext=self.exterior_edge(u,v,w)
        residue=native@self.P-self.P@ext
        assert residue.nnz==0,(self.n,u,v,w,"nonzero integer coefficient")
        return native,ext


def eigensystem(basis,edges,denominator,check_all=True):
    n=basis.n;m=len(basis.positions)
    native=csc_matrix((6*m,6*m),dtype=np.int64);exterior=csc_matrix((m,m),dtype=np.int64);lap=np.zeros((n,n),dtype=np.int64)
    for u,v,w in edges:
        step,projected=basis.verify_edge(u,v,w)
        native+=step;exterior+=projected
        lap[u,u]+=w;lap[v,v]+=w;lap[u,v]-=w;lap[v,u]-=w
    assert (native@basis.P-basis.P@exterior).nnz==0
    norm=2*denominator
    one,orbitals=np.linalg.eigh(lap/norm)
    lowest=float(one[:3].sum())
    # Independent Slater preparation from the one-body graph eigensystem,
    # compared by direct multiplication with the native full colour-word operator.
    slater=np.linalg.det(orbitals[np.asarray(basis.positions),:3]);full=(basis.P@slater)/np.sqrt(6)
    residual=np.linalg.norm(native@full/norm-lowest*full)
    assert np.isclose(np.linalg.norm(full),1,atol=1e-12) and residual<1e-10
    symmetric=native@basis.symmetric-basis.symmetric@exterior
    expected=np.sort([sum(one[list(t)]) for t in basis.positions])
    if check_all:
        direct=np.linalg.eigvalsh((basis.P.T@native@basis.P).toarray()/(6*norm))
        assert np.max(np.abs(direct-expected))<1e-10
    result={"sites":n,"edges":len(edges),"native_colour_words":6*m,"singlet_columns":m,
            "native_vs_exterior_integer_mismatches":0,"symmetric_native_vs_exterior_nonzero_coefficients":symmetric.nnz,
            "orbital_floor":clean(lowest),"first_three_orbital_energies":[clean(x) for x in one[:3]],
            "lowest_slater_native_residual_below_1e-10":True,"full_eigenvalue_multiset_checked":bool(check_all)}
    if check_all:result["native_ground"]=clean(direct[0])
    return result


def named_examples(bases):
    b=bases[7];sites=(0,2,4);col=b.at[sites]
    hop_native,hop=b.verify_edge(0,3,7)
    destination=(2,3,4);dest=b.at[destination]
    collision_native,both=b.verify_edge(0,4,7)
    positive=(b.P.T@hop_native@b.P)[dest,col]
    symmetric=(b.symmetric.T@collision_native@b.symmetric)[col,col]
    occupied=(b.P.T@collision_native@b.P)[col,col]
    assert positive==6*7 and hop[dest,col]==7 and occupied==6*14 and symmetric==0 and both[col,col]==14
    return {"nonconsecutive_crossing":{"occupied":list(sites),"edge":[0,3],"destination":list(destination),
                "weight_numerator":7,"twice_energy_singlet_hop_coefficient":7,"unsigned_hop_prediction":-7},
            "two_occupied_ends":{"occupied":list(sites),"edge":[0,4],"weight_numerator":7,
                "twice_energy_singlet_diagonal":14,"twice_energy_symmetric_diagonal":0},
            "all_background_edge":{"occupied":list(sites),"edge":[1,6],"singlet_action_is_zero":b.native_edge(1,6,7).getcol(6*col).nnz==0}}


def slow_exit(basis):
    """Prepare three adjacent occupied homes. Vary one exit rate while monitoring a joint position reader."""
    n=basis.n;pos=np.asarray(basis.positions);initial=(0,1,2);col=basis.at[initial]
    times=np.arange(17,dtype=float)
    data={}
    for name,bridge in (("uniform_exit",16),("slow_exit",1)):
        edges=[(i,i+1,bridge if i==2 else 16) for i in range(n-1)]
        dim=len(basis.words);native=csc_matrix((dim,dim),dtype=np.int64);lap=np.zeros((n,n))
        for u,v,w in edges:
            factor,_=basis.verify_edge(u,v,w)
            native+=factor;lap[u,u]+=w;lap[v,v]+=w;lap[u,v]-=w;lap[v,u]-=w
        native=native/32;lap/=32
        stable,vec=np.linalg.eigh(lap)
        start=basis.P.getcol(col).toarray().ravel()/np.sqrt(6)
        native_history=expm_multiply((-1j)*native,start,start=0,stop=16,num=len(times))
        region=[]
        for t,v in zip(times,native_history):
            from_native=np.sum(abs(v.reshape(len(pos),6))**2,axis=1)
            one=(vec*np.exp(-1j*t*stable))@vec.T
            from_orbitals=abs(np.linalg.det(one[:,initial][pos]))**2
            assert np.max(abs(from_native-from_orbitals))<1e-10
            region.append(clean(from_native[col]))
        data[name]={"exit_weight":bridge/16,"joint_position_probability":region,
                    "independent_orbital_floor":clean(sum(stable[:3])),"native_cluster_energy_prediction_shift":0,
                    "full_position_distributions_agree_to_1e-10":True}
    return {"domain":"Nine-site laboratory path, prepared in its first three sites. Compare the joint detection of all three colours in that same region.",
            "times_in_exchange_units":times.astype(int).tolist(),**data}


def native_routes(data):
    raw=(data/"colour-routes.json").read_bytes()
    rings_raw=(data/"exchange-rings.json").read_bytes()
    rel=json.loads(raw);base=json.loads(rings_raw)
    assert rel["source_sha256"]==digest(rings_raw)
    originals={(r["board"],r["id"]):r for r in base["rings"]}
    # Inside a native icosahedron, the declared 12 port geometry supplies each seam.
    import sys
    sys.path.insert(0,str(ROOT.parent/"reverse-engineering-reality"))
    from model.executable_model.carrier import CELL_SEAMS
    allowed={tuple(sorted((int(a),int(b)))) for a,b in CELL_SEAMS}
    material=json.loads((data/"material-ports.json").read_bytes())
    assert digest((data/"material-ports.json").read_bytes())==base["inputs"]["material-ports.json"]
    assert digest((ROOT.parent/"reverse-engineering-reality/model/executable_model/carrier.py").read_bytes())==base["inputs"]["carrier.py"]
    release=Release(data);table=release.manifest("native-wiring/manifest.json")
    width,side=table["tile_width"],table["cells_per_side"];cells=2*side*side
    tiles={}
    def faces(board,a,slot,b):
        depth=table["boards"][board]["depth"]
        xy=positions(depth,np.asarray([a,b]));x,y=int(xy[0][0]),int(xy[1][0]);xt,yt=int(xy[0][1]),int(xy[1][1])
        key=f"{x//width},{y//width}"
        if (board,key) not in tiles:
            spec=table["boards"][board]["tiles"][key]
            tiles[board,key]=np.frombuffer(release.tile("native-wiring",board,spec),dtype=np.uint8).reshape(9,cells)
        k=2*(side*((y%width)//3)+(x%width)//3)+int(x%3==2)
        row=tiles[board,key][:,k];assert row[0]>=128
        d=(int(row[2])>>(2*slot))&3
        orientation=1 if x%3==1 else -1
        return d!=3 and (x+orientation*(-2 if d==1 else 1),y+orientation*(-2 if d==2 else 1))==(xt,yt)
    verified=[]
    for route in rel["routes"]:
        sites=[(int(s["station"]),int(s["port"])) for s in route["sites"]]
        assert len(set(sites))==len(sites)==route["length"]
        reg=originals[route["board"],route["fixture"]]
        original=[(s["station"],s["port"]) for s in reg["sites"]]
        crossings={frozenset((a,b)) for a,b in zip(original,original[1:]+original[:1]) if a[0]!=b[0]}
        edges=list(zip(sites,sites[1:]+sites[:1]))
        assert {frozenset((a,b)) for a,b in edges if a[0]!=b[0]}==crossings and len(crossings)==6
        assert all(a[0]!=b[0] or tuple(sorted((a[1],b[1]))) in allowed for a,b in edges)
        for a,b in zip(route["sites"],route["sites"][1:]+route["sites"][:1]):
            if a["station"]==b["station"]:continue
            for x,y in ((a,b),(b,a)):
                assert chart(material,route["board"],x["station"])[x["slot"]]==x["port"]
                assert faces(route["board"],x["station"],x["slot"],y["station"])
        ids={p:i for i,p in enumerate(sorted(sites))}
        verified.append((route,[(ids[a],ids[b],1) for a,b in edges]))
    inputs=digest("".join(f"{k}\0{v}\n" for k,v in sorted(release.files.items())).encode())
    return verified,digest(raw),inputs


def assemble(data):
    bases={n:NativeWords(n) for n in (4,5,6,7,8,9,18,24,30)}
    report={"schema":"oph.ldc.colour-exchange-audit.v1","domain":"One site per mode, fixed real symmetric blank-collar exchange edge weights, integer matrices for twice the specified Hamiltonian. Exactly one red, one green, one blue, and weak-upper background on every other site.",
            "basis":"The unprojected word explicitly stores all local colours. Six signed internal permutations per occupied triple embed the singlet; its normalized coefficient is epsilon/sqrt(6).",
            "finite_edge_enumerations":[],"negative_controls":named_examples(bases),"slow_exit_control":slow_exit(bases[9]),
            "weighted_graphs":{},"material_routes":[]}
    for n in (4,5,6,7,8,9):
        b=bases[n];edges=list(combinations(range(n),2));m=len(b.positions);counter=0
        for u,v in edges:
            a,e=b.verify_edge(u,v,1)
            counter+=(a@b.symmetric-b.symmetric@e).nnz
        report["finite_edge_enumerations"].append({"sites":n,"all_possible_edges":len(edges),
            "all_raw_colour_input_words_per_edge":6*m,"all_signed_columns_per_edge":m,
            "exact_operator_mismatches":0,"symmetric_control_nonzero_coefficients":counter})
    graphs={
       "unequal_weighted_tree":(7,3,[(0,6,5),(2,6,7),(1,2,1),(2,4,8),(4,3,2),(4,5,11)]),
       "disconnected_with_isolated_site":(8,5,[(0,5,9),(5,7,1),(2,6,7),(2,3,3),(3,6,2)]),
       "arbitrary_nonconsecutive_chords":(9,7,[(i,j,1+(3*i+5*j)%13) for i,j in combinations(range(9),2) if (i+2*j)%3!=1]),
       "signed_weight_stress_control":(7,4,[(i,j,((2*i+j)%7)-3) for i,j in combinations(range(7),2)]),
       "weighted_complete_graph":(8,11,[(i,j,1+(7*i+j)%17) for i,j in combinations(range(8),2)])}
    for label,(n,d,edges) in graphs.items():
        report["weighted_graphs"][label]={**eigensystem(bases[n],edges,d),"weight_denominator":d,"weighted_edges":[list(e) for e in edges]}
    routes,dg,wiring_digest=native_routes(data);report["material_routes_sha256"]=dg
    report["material_route_native_wiring_sha256"]=wiring_digest
    for route,edges in routes:
        n=len(edges)
        r=eigensystem(bases[n],edges,1,False)
        assert abs(r["orbital_floor"]-2*(1-cos(2*pi/n)))<1e-8
        report["material_routes"].append({"board":route["board"],"fixture":route["fixture"],"length":n,
                    "nonconsecutive_site_edges":sum(abs(a-b)>1 for a,b,_ in edges),**r})
    tests=report["finite_edge_enumerations"]
    others=[*report["weighted_graphs"].values(),*report["material_routes"]]
    report["edge_operators_checked"]=sum(t["all_possible_edges"] for t in tests)+sum(r["edges"] for r in others)
    report["raw_site_words_exercised_across_edge_terms"]=sum(t["all_possible_edges"]*t["all_raw_colour_input_words_per_edge"] for t in tests)+sum(r["edges"]*r["native_colour_words"] for r in others)
    report["singlet_columns_compared_across_edge_terms"]=report["raw_site_words_exercised_across_edge_terms"]//6
    return report


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--data",type=Path,default=DATA);ap.add_argument("--output",type=Path);ap.add_argument("--verify",action="store_true");args=ap.parse_args()
    report=assemble(args.data)
    raw=json.dumps(report,allow_nan=False,sort_keys=True,separators=(",",":")).encode()+b"\n"
    target=args.output or args.data/OUTPUT
    if args.verify:assert target.read_bytes()==raw,"Independent native colour-exchange audit differs"
    else:target.write_bytes(raw)
    print(f"{report['edge_operators_checked']:,} edge operators; {report['singlet_columns_compared_across_edge_terms']:,} exact six-term singlet columns; {len(report['material_routes'])} native material routes. {digest(raw)}",flush=True)


if __name__=="__main__":main()
