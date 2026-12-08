#!/usr/bin/env python3
"""Independent regular-chart FEM, spectral and oscillator audit.

No simulator import or archived eigenvalue is used to construct the mesh.
The printed R3 values are used only as held comparisons after computation.
Run from any directory; optionally pass --output to retain the certificate.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy import sparse
from scipy.linalg import eigvalsh
from scipy.sparse.linalg import eigsh
from scipy.spatial import ConvexHull
import sympy as sp


def local_exact_checks():
    r, s, d = sp.symbols("r s d", positive=True)
    basis = sp.Matrix([1-r-s, r, s])
    jac = sp.Matrix([[d, d/2], [0, sp.sqrt(3)*d/2]])
    det_jac = jac.det()
    consistent = sp.zeros(3)
    stiffness = sp.zeros(3)
    grads = [jac.T.inv()*sp.Matrix([sp.diff(x,r), sp.diff(x,s)]) for x in basis]
    for i in range(3):
        for j in range(3):
            consistent[i,j] = sp.integrate(
                sp.integrate(det_jac*basis[i]*basis[j], (s,0,1-r)), (r,0,1)
            )
            stiffness[i,j] = det_jac*grads[i].dot(grads[j])/2
    lumped = sp.diag(*[sum(consistent.row(i)) for i in range(3)])
    assert (lumped-consistent-d*d*stiffness/8).applyfunc(sp.simplify) == sp.zeros(3)
    expected_k = sp.Matrix([[2,-1,-1],[-1,2,-1],[-1,-1,2]])/(2*sp.sqrt(3))
    assert (stiffness-expected_k).applyfunc(sp.simplify) == sp.zeros(3)

    # The exact one-mode step preserves both Q and the bracket.
    h, lam, kappa = sp.symbols("h lam kappa", positive=True)
    step = sp.Matrix([[1-h*h*lam,h],[-h*lam,1]])
    metric = sp.Matrix([[lam,-h*lam/2],[-h*lam/2,1]])
    bracket = sp.Matrix([[0,1],[-1,0]])
    assert (step.T*metric*step-metric).applyfunc(sp.simplify) == sp.zeros(2)
    assert (step*bracket*step.T-bracket).applyfunc(sp.simplify) == sp.zeros(2)
    omega = sp.sqrt(lam*(1-h*h*lam/4))
    covariance = kappa/(2*omega)*sp.Matrix([[1,h*lam/2],[h*lam/2,lam]])
    assert sp.simplify(covariance.det()-kappa*kappa/4) == 0
    assert (step*covariance*step.T-covariance).applyfunc(sp.simplify) == sp.zeros(2)
    # Redundant face coordinates must respect both fixed zero-mode constraints.
    weights=sp.Matrix([sp.Rational(5,6),1,1])
    ones=sp.ones(3,1)
    face_bracket=sp.eye(3)-ones*weights.T/sum(weights)
    incidence=sp.Matrix([[1,-1,0],[0,1,-1],[-1,0,1]])
    assert face_bracket*ones == sp.zeros(3,1)
    assert weights.T*face_bracket == sp.zeros(1,3)
    assert incidence*face_bracket == incidence
    return {
        "integrated_local_mass_identity": True,
        "integrated_local_stiffness_identity": True,
        "one_mode_quadratic_invariance": True,
        "one_mode_bracket_invariance": True,
        "one_mode_vacuum_invariance": True,
        "vacuum_uncertainty_determinant": "kappa^2/4",
        "projected_face_bracket_respects_constraints_and_incidence": True,
    }


def initial_mesh():
    golden = (1+np.sqrt(5))/2
    vertices = np.array(
        [(0,a,b*golden) for a in (-1,1) for b in (-1,1)]
        + [(a,b*golden,0) for a in (-1,1) for b in (-1,1)]
        + [(b*golden,0,a) for a in (-1,1) for b in (-1,1)], dtype=float
    )/2
    return vertices, ConvexHull(vertices).simplices.tolist()


def refine(vertices, triangles):
    midpoints = {}
    new_vertices = list(vertices)
    new_triangles = []

    def midpoint(i,j):
        key = tuple(sorted((i,j)))
        if key not in midpoints:
            midpoints[key] = len(new_vertices)
            new_vertices.append((vertices[i]+vertices[j])/2)
        return midpoints[key]

    for i,j,k in triangles:
        a,b,c = midpoint(i,j),midpoint(j,k),midpoint(k,i)
        new_triangles.extend(((i,a,c),(a,j,b),(c,b,k),(a,b,c)))
    return np.array(new_vertices), new_triangles


def matrices(vertices, triangles):
    edges = sorted({tuple(sorted((t[i],t[(i+1)%3]))) for t in triangles for i in range(3)})
    n = len(vertices)
    rows,cols,values = [],[],[]
    for i,j in edges:
        rows.extend((i,j,i,j)); cols.extend((i,j,j,i)); values.extend((1,1,-1,-1))
    laplacian = sparse.coo_matrix((values,(rows,cols)),shape=(n,n),dtype=np.int64).tocsr()
    rr,cc,mm,kk = [],[],[],[]
    valence = np.zeros(n,dtype=np.int64)
    for tri in triangles:
        for i in tri:
            valence[i] += 1
            for j in tri:
                rr.append(i);cc.append(j)
                mm.append(2 if i==j else 1)
                kk.append(2 if i==j else -1)
    mass_scaled = sparse.coo_matrix((mm,(rr,cc)),shape=(n,n),dtype=np.int64).tocsr()
    stiffness_scaled = sparse.coo_matrix((kk,(rr,cc)),shape=(n,n),dtype=np.int64).tocsr()
    lumped_scaled = sparse.diags(4*valence,format="csr",dtype=np.int64)
    exact_mass = lumped_scaled-mass_scaled-stiffness_scaled
    exact_stiffness = stiffness_scaled-2*laplacian
    assert exact_mass.nnz == 0 and exact_stiffness.nnz == 0
    assert np.array_equal(valence,laplacian.diagonal())
    assert sorted(set(valence)) == [5,6] or len(triangles)==20
    assert int(np.count_nonzero(valence==5)) == 12
    return laplacian,mass_scaled,valence,edges


def numerical_checks(max_level):
    vertices,triangles = initial_mesh()
    results=[]
    r3_area = {1:2.74506,2:2.63293,3:2.60809,4:2.60237}
    r3_radius = {1:4.1804,2:8.1882,3:16.2990,4:32.5623}
    for level in range(max_level+1):
        delta=2.0**(-level)
        lap,mass_scaled,valence,edges = matrices(vertices,triangles)
        lengths=np.array([np.linalg.norm(vertices[i]-vertices[j]) for i,j in edges])
        assert np.max(abs(lengths-delta)) < 2e-14
        area_diag=valence/6
        transformed=sparse.diags(area_diag**-.5)@lap@sparse.diags(area_diag**-.5)
        if len(vertices)<200:
            field_eigenvalues=eigvalsh(transformed.toarray())
        else:
            field_eigenvalues=eigsh(
                transformed,k=12,which="SM",v0=np.random.default_rng(812+level).normal(size=len(vertices)),
                tol=1e-11,ncv=min(len(vertices),80),return_eigenvectors=False,
            )
        field_eigenvalues=np.sort(field_eigenvalues)
        mu=field_eigenvalues*2/(3*delta*delta)
        phase=2*np.arcsin(np.sqrt(field_eigenvalues[1:4])/6)
        radius=np.sqrt(2)/float(np.mean(phase))
        spectral_area=4*np.pi*radius*radius/len(triangles)
        item={
            "level":level,"owners":len(triangles),"field_faces":len(vertices),
            "exact_global_mass_identity":True,"exact_global_stiffness_identity":True,
            "area_scale":spectral_area,"spectral_radius_ticks":radius,
            "positive_continuum_scaled_eigenvalues":mu[1:8].tolist(),
        }
        if level in r3_area:
            assert abs(spectral_area-r3_area[level]) < 5.1e-6
            assert abs(radius-r3_radius[level]) < 5.1e-5
            item["matches_printed_R3_area_and_radius"] = True
        if level<=2:
            K=lap.toarray()/np.sqrt(3)
            M=mass_scaled.toarray()*np.sqrt(3)*delta*delta/48
            consistent=eigvalsh(K,M)
            predicted=consistent/(1+delta*delta*consistent/8)
            error=float(np.max(abs(predicted[:len(mu)]-mu)))
            assert error < 5e-11
            item["eigenvalue_transform_max_abs_error"]=error
        results.append(item)
        if level < max_level:
            vertices,triangles=refine(vertices,triangles)
    return results


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--max-level",type=int,default=4)
    parser.add_argument("--output",type=Path)
    args=parser.parse_args()
    if not 1<=args.max_level<=6:
        parser.error("max-level must lie between 1 and 6")
    report={
        "purpose":"Independent regular field refinement audit",
        "scope":"Exact local identities and finite modal comparisons; analytic limit proof is separate",
        "source_sha256":hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "exact":local_exact_checks(),
        "regular_charts":numerical_checks(args.max_level),
        "pass":True,
    }
    text=json.dumps(report,indent=2,sort_keys=True)+"\n"
    if args.output:
        args.output.write_text(text)
    print(text,end="")


if __name__=="__main__":
    main()
