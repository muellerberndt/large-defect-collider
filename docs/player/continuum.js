// The decoded continuum: real orthonormal spherical harmonics up to degree ell, index
// l*l + l + m, no Condon-Shortley phase. tools/replay/export.py fits the same functions
// to the loop reports of each write; this module evaluates them for drawing and fits
// them itself for runs opened from this computer.

export const CHANNELS=['triplet loop trace, real part','triplet loop trace, imaginary part',
  'doublet loop trace, real part','doublet loop trace, imaginary part'];

export function degreeFor(corners){
  let ell=0;
  while(ell<6&&(ell+2)**2<=corners/2) ell++;
  return ell;
}

const fact=n=>{let f=1;for(let k=2;k<=n;k++) f*=k;return f;};

// Basis matrix, row-major: points × (ell+1)^2.
export function harmonics(points,ell){
  const K=(ell+1)**2, out=new Float64Array(points.length*K);
  const norm=[];
  for(let l=0;l<=ell;l++){norm[l]=[];for(let m=0;m<=l;m++) norm[l][m]=Math.sqrt((2*l+1)/(4*Math.PI)*fact(l-m)/fact(l+m));}
  const col=new Float64Array(ell+1);
  points.forEach(([x,y,z],i)=>{
    const phi=Math.atan2(y,x), s=Math.sqrt(Math.max(0,1-z*z)), row=i*K;
    let pmm=1;
    for(let m=0;m<=ell;m++){
      if(m) pmm*=(2*m-1)*s;
      col[m]=pmm;
      if(m<ell) col[m+1]=z*(2*m+1)*pmm;
      for(let l=m+2;l<=ell;l++) col[l]=((2*l-1)*z*col[l-1]-(l+m-1)*col[l-2])/(l-m);
      for(let l=m;l<=ell;l++){
        if(m===0) out[row+l*l+l]=norm[l][0]*col[l];
        else{
          const a=Math.SQRT2*norm[l][m]*col[l];
          out[row+l*l+l+m]=a*Math.cos(m*phi);
          out[row+l*l+l-m]=a*Math.sin(m*phi);
        }
      }
    }
  });
  return out;
}

// Least-squares operator M = (B^T B)^-1 B^T, K × points, for fits from raw reports.
export function fitter(points,ell){
  const B=harmonics(points,ell), K=(ell+1)**2, N=points.length;
  const A=new Float64Array(K*K);
  for(let i=0;i<N;i++) for(let a=0;a<K;a++){const v=B[i*K+a];if(!v) continue;for(let b=a;b<K;b++) A[a*K+b]+=v*B[i*K+b];}
  for(let a=0;a<K;a++) for(let b=0;b<a;b++) A[a*K+b]=A[b*K+a];
  // Cholesky factor of A, then solve A M = B^T column by column.
  const L=new Float64Array(K*K);
  for(let j=0;j<K;j++){
    let d=A[j*K+j];
    for(let k=0;k<j;k++) d-=L[j*K+k]**2;
    if(!(d>1e-12)) throw Error('The corners do not support a fit of this degree.');
    L[j*K+j]=Math.sqrt(d);
    for(let i=j+1;i<K;i++){let v=A[i*K+j];for(let k=0;k<j;k++) v-=L[i*K+k]*L[j*K+k];L[i*K+j]=v/L[j*K+j];}
  }
  const M=new Float64Array(K*N), y=new Float64Array(K);
  for(let i=0;i<N;i++){
    for(let a=0;a<K;a++){let v=B[i*K+a];for(let k=0;k<a;k++) v-=L[a*K+k]*y[k];y[a]=v/L[a*K+a];}
    for(let a=K-1;a>=0;a--){let v=y[a];for(let k=a+1;k<K;k++) v-=L[k*K+a]*M[k*N+i];M[a*N+i]=v/L[a*K+a];}
  }
  return {B,M,K,N};
}

// Coefficients and variance fraction of one channel: values has one entry per corner.
export function fit({B,M,K,N},values){
  const c=new Float64Array(K);
  for(let a=0;a<K;a++){let v=0;const row=a*N;for(let i=0;i<N;i++) v+=M[row+i]*values[i];c[a]=v;}
  let mean=0;for(let i=0;i<N;i++) mean+=values[i];mean/=N;
  let res=0,tot=0;
  for(let i=0;i<N;i++){let f=0;for(let a=0;a<K;a++) f+=B[i*K+a]*c[a];res+=(values[i]-f)**2;tot+=(values[i]-mean)**2;}
  return {coef:c,r2:tot>0?1-res/tot:0};
}

// Field values at precomputed basis rows (points × K) for one set of coefficients.
export function evaluate(basis,K,coef,out){
  const n=out.length;
  for(let i=0;i<n;i++){let v=0;const row=i*K;for(let a=0;a<K;a++) v+=basis[row+a]*coef[a];out[i]=v;}
  return out;
}
