// The study of the field on a complete sphere: every check behind tools/sphere-field.mjs and
// tools/verify-sphere-field.mjs. Each function reads charts of docs/LSS/sphere-field.js and returns exact
// counts and fractions. Every number is a diagnostic of the computation on the declared chart. The chart is
// built from the wiring and the settlement words of the whole sphere, and no single observer holds it. A face
// step is one update of that chart and no reading of a clock. The form Q is no calibrated energy.
import {sphereChart,chartDigest,SphereField,stabilityBound,faceRings,faceCycle,restrictFaces,refinement,stepColumns} from '../../docs/LSS/sphere-field.js';
import {rational,showFraction,ElectricField} from '../../docs/LSS/electric-field.js';
import {nativeRegion,settle} from '../../docs/LSS/native-settlement.js';
import {registeredSeeds} from '../../docs/LSS/native-preparation.js';

export const STEP=rational(1,3);
export const REGISTERED_SEED=registeredSeeds.sphere;
// The least seeds of Levels 2 and 3 whose sphere holds a ring of enrolled gateways outside the component of
// observer 0.
export const RING_SEEDS=[{level:2,seed:211},{level:3,seed:131}];
const ZERO=rational(0),show=showFraction;
const add=(a,b)=>rational(a.n*b.d+b.n*a.d,a.d*b.d),sub=(a,b)=>rational(a.n*b.d-b.n*a.d,a.d*b.d);
const mul=(a,b)=>rational(a.n*b.n,a.d*b.d),same=(a,b)=>a.n===b.n&&a.d===b.d;
const gcd=(a,b)=>{if(a<0n)a=-a;if(b<0n)b=-b;while(b){const t=a%b;a=b;b=t;}return a;};
const lcm=(a,b)=>a/gcd(a,b)*b;

// A seeded stream of 32-bit words named by a text tag, and a small rational drawn from it.
export function stream(tag){
  let a=2166136261;
  for(let i=0;i<tag.length;i++)a=Math.imul(a^tag.charCodeAt(i),16777619);
  return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return (t^t>>>14)>>>0;};
}
export const pick=draw=>rational(draw()%25-12,1+draw()%7);
const randomField=(chart,draw)=>new SphereField(chart).load(Array.from(chart.left,()=>pick(draw)),Array.from({length:chart.faces},()=>pick(draw)));

// The seams around each face with their signs in C, in compressed rows. A bridge appears in no row.
const incidences=new WeakMap();
function incidence(chart){
  let t=incidences.get(chart);
  if(t)return t;
  const {left,right}=chart,F=chart.faces,S=left.length,start=new Int32Array(F+1);
  for(let i=0;i<S;i++)if(left[i]!==right[i]){start[left[i]+1]++;start[right[i]+1]++;}
  for(let f=0;f<F;f++)start[f+1]+=start[f];
  const seam=new Int32Array(start[F]),sign=new Int8Array(start[F]),fill=start.slice(0,F);
  for(let i=0;i<S;i++)if(left[i]!==right[i]){
    seam[fill[left[i]]]=i;sign[fill[left[i]]++]=1;
    seam[fill[right[i]]]=i;sign[fill[right[i]]++]=-1;
  }
  t={start,seam,sign};
  incidences.set(chart,t);
  return t;
}

// ---------- The chart ----------
// The faces traced a second way, along the seams alone. From a seam dart arrive at the peer and turn through
// its slots to the next seam. Each closed walk bounds one face. The corners of a face are the corners its walk
// passes and three for every owner outside the component that lies in it.
export function boundaryWalks(chart){
  const {peers,back,seamOfDart,sphereOwners:n,inside,nativeOfDart,faceOfNative,corners}=chart,darts=3*n,F=chart.faces;
  const seen=new Uint8Array(darts),walkOfFace=new Int32Array(F).fill(-1),passed=new Int32Array(F);
  let walks=0,sides=0,mixed=0,shared=0;
  for(let first=0;first<darts;first++){
    if(seamOfDart[first]<0||seen[first])continue;
    const face=faceOfNative[nativeOfDart[first]];
    if(walkOfFace[face]>=0)shared++;
    walkOfFace[face]=walks++;
    let d=first;
    do{
      seen[d]=1;sides++;
      if(faceOfNative[nativeOfDart[d]]!==face)mixed++;
      d=3*peers[d]+(back[d]+1)%3;passed[face]++;
      while(seamOfDart[d]<0){d=d-d%3+(d%3+1)%3;passed[face]++;}
    }while(d!==first);
  }
  let split=0,outside=0;
  for(let a=0;a<n;a++){
    if(inside[a])continue;
    const face=faceOfNative[nativeOfDart[3*a]];
    if(faceOfNative[nativeOfDart[3*a+1]]!==face||faceOfNative[nativeOfDart[3*a+2]]!==face)split++;
    passed[face]+=3;outside++;
  }
  let differ=0;
  for(let f=0;f<F;f++)if(passed[f]!==corners[f])differ++;
  return {walks,seam_sides:sides,darts_in_another_face:mixed,faces_with_two_walks:shared,faces_with_other_corners:differ,
    owners_outside:outside,owners_outside_in_two_faces:split};
}

// The bridges of the graph of owners and seams by depth-first low points, against the seams with one face on
// both sides.
export function bridgesByLowpoint(chart){
  const {peers,seamOfDart,sphereOwners:n,observer,left,right}=chart,S=left.length;
  const found=new Int32Array(n).fill(-1),low=new Int32Array(n),via=new Int32Array(n).fill(-1),next=new Uint8Array(n),tree=new Uint8Array(S),stack=[observer];
  let clock=0,count=0,differ=0;
  found[observer]=low[observer]=clock++;
  while(stack.length){
    const a=stack[stack.length-1];
    if(next[a]<3){
      const d=3*a+next[a]++,i=seamOfDart[d];
      if(i<0||i===via[a])continue;
      const b=peers[d];
      if(found[b]<0){found[b]=low[b]=clock++;via[b]=i;tree[i]=1;stack.push(b);}
      else if(found[b]<low[a])low[a]=found[b];
    }else{
      stack.pop();
      if(via[a]<0)continue;
      const p=stack[stack.length-1],bridge=low[a]>found[p];
      if(low[a]<low[p])low[p]=low[a];
      if(bridge)count++;
      if(bridge!==(left[via[a]]===right[via[a]]))differ++;
    }
  }
  for(let i=0;i<S;i++)if(!tree[i]&&left[i]===right[i])differ++;
  return {bridges:count,owners_reached:clock,seams_classed_otherwise:differ};
}

// The number of entries of D C that are not zero.
export function gaussClosure(chart){
  const {seamOfDart,seamA,left,right,owners}=chart,face=new Int32Array(6),sum=new Int32Array(6);
  let nonzero=0;
  for(const a of owners){
    let k=0;
    const put=(f,s)=>{let j=0;while(j<k&&face[j]!==f)j++;if(j===k){face[k]=f;sum[k++]=0;}sum[j]+=s;};
    for(let d=3*a;d<3*a+3;d++){
      const i=seamOfDart[d];
      if(i<0||left[i]===right[i])continue;
      const s=seamA[i]===a?1:-1;
      put(left[i],s);put(right[i],-s);
    }
    for(let j=0;j<k;j++)if(sum[j])nonzero++;
  }
  return nonzero;
}

// The rank of C by a spanning forest of the faces. A tree seam joins a face to an earlier face, so the tree
// rows are triangular with unit diagonal and independent. Every row sums to zero inside each class of faces,
// so the rank is the number of faces less the number of classes.
export function rankByTree(chart){
  const {start,seam}=incidence(chart),{left,right}=chart,F=chart.faces,order=new Int32Array(F).fill(-1),queue=new Int32Array(F);
  let found=0,classes=0,tree=0,disorder=0;
  for(let root=0;root<F;root++){
    if(order[root]>=0)continue;
    classes++;order[root]=found;queue[found++]=root;
    for(let head=found-1;head<found;head++){
      const f=queue[head];
      for(let k=start[f];k<start[f+1];k++){
        const i=seam[k],g=left[i]===f?right[i]:left[i];
        if(order[g]>=0)continue;
        order[g]=found;queue[found++]=g;tree++;
        if(left[i]+right[i]!==f+g||order[f]>=order[g])disorder++;
      }
    }
  }
  return {classes,tree_seams:tree,tree_rows_out_of_order:disorder,rank:F-classes};
}

// The rank of C by exact elimination. C is totally unimodular: every pivot is a unit and every entry stays
// 0, 1 or -1, which the elimination asserts.
export function rankByElimination(chart){
  const {left,right}=chart,F=chart.faces,rows=[];
  for(let i=0;i<left.length;i++)if(left[i]!==right[i]){const row=new Int8Array(F);row[left[i]]=1;row[right[i]]=-1;rows.push(row);}
  let rank=0;
  for(let c=0;c<F&&rank<rows.length;c++){
    let p=rank;
    while(p<rows.length&&!rows[p][c])p++;
    if(p===rows.length)continue;
    [rows[rank],rows[p]]=[rows[p],rows[rank]];
    const pivot=rows[rank];
    for(let r=rank+1;r<rows.length;r++){
      const row=rows[r],k=row[c]*pivot[c];
      if(!k)continue;
      for(let j=c;j<F;j++){
        if(!pivot[j])continue;
        const v=row[j]-k*pivot[j];
        if(v>1||v<-1)throw Error('The elimination left the unit entries.');
        row[j]=v;
      }
    }
    rank++;
  }
  return rank;
}

// The owners of the sphere outside the component of the observer: how many, how many with no enrolled
// gateway, and their enrolled components as [owners, gateways, count]. A component with as many gateways as
// owners holds a ring. The gateways off the chart are abstained or enrolled outside the component. One with
// two different faces of the chart on its sides would break the merged step.
export function outsideOwners(chart){
  const {sphereOwners:n,inside,enrolled,peers,back,seamOfDart,nativeOfDart,faceOfNative}=chart,seen=new Uint8Array(n),tally=new Map();
  let owners=0,isolated=0,rings=0,abstained=0,between=0;
  for(let d=0;d<3*n;d++){
    const e=3*peers[d]+back[d];
    if(seamOfDart[d]>=0||d>e)continue;
    if(!enrolled[d])abstained++;
    if(faceOfNative[nativeOfDart[d]]!==faceOfNative[nativeOfDart[e]])between++;
  }
  for(let first=0;first<n;first++){
    if(inside[first]||seen[first])continue;
    const stack=[first];
    let v=0,e=0;
    seen[first]=1;
    while(stack.length){
      const a=stack.pop();
      v++;
      for(let d=3*a;d<3*a+3;d++)if(enrolled[d]){e++;if(!seen[peers[d]]){seen[peers[d]]=1;stack.push(peers[d]);}}
    }
    e/=2;owners+=v;
    if(!e)isolated++;
    if(e>=v)rings++;
    tally.set(v+','+e,(tally.get(v+','+e)??0)+1);
  }
  const components=[...tally].map(([key,count])=>[...key.split(',').map(Number),count]).sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  return {owners,owners_with_no_enrolled_gateway:isolated,components,components_with_a_ring:rings,
    groups_enclosed_by_a_ring:chart.merged===true?chart.abstainedGroups-chart.faces:null,
    abstained_gateways:abstained,enrolled_gateways_outside:chart.foreignGateways,gateways_off_the_chart_between_two_faces:between};
}

// The leading principal minors of mu A - C^T C, counted from the first while they are positive. The whole
// matrix 6 (mu A - C^T C) is reduced without fractions, so each pivot is one such minor times a power of six.
// When all F are positive the form is positive definite and every eigenvalue of A^-1 C^T C lies below mu.
export function positiveMinors(chart,mu){
  const {left,right,corners}=chart,F=chart.faces,M=Array.from({length:F},(_,f)=>{const row=new Array(F).fill(0n);row[f]=BigInt(mu*corners[f]);return row;});
  for(let i=0;i<left.length;i++){const l=left[i],r=right[i];if(l===r)continue;M[l][l]-=6n;M[r][r]-=6n;M[l][r]+=6n;M[r][l]+=6n;}
  let earlier=1n,positive=0;
  for(let k=0;k<F;k++){
    const pivot=M[k][k];
    if(pivot<=0n)break;
    positive++;
    for(let i=k+1;i<F;i++){
      const a=M[i][k];
      for(let j=i;j<F;j++){const v=(M[i][j]*pivot-a*M[k][j])/earlier;M[i][j]=v;M[j][i]=v;}
    }
    earlier=pivot;
  }
  return positive;
}

// The identity 18 A - 2 C^T C = T^T T, row by row in whole numbers. T is the owners by faces matrix of corner
// counts over every owner of the sphere. For an owner with corners on the faces f1, f2, f3,
// 3 (x1^2 + x2^2 + x3^2) - (x1 + x2 + x3)^2 is the sum of the squared differences across its three gateways, and
// a gateway that is no seam of the chart has one face on both sides. So C^T C <= 9 A. Returns the nonzero
// entries of T^T T and the entries where the two sides differ.
export function cornerIdentity(chart){
  const {sphereOwners:n,nativeOfDart,faceOfNative,corners,left,right}=chart,F=chart.faces,{start,seam}=incidence(chart);
  const face=new Int32Array(3*n),first=new Int32Array(F+1);
  for(let d=0;d<3*n;d++){face[d]=faceOfNative[nativeOfDart[d]];first[face[d]+1]++;}
  for(let f=0;f<F;f++)first[f+1]+=first[f];
  const darts=new Int32Array(3*n),fill=first.slice(0,F);
  for(let d=0;d<3*n;d++)darts[fill[face[d]]++]=d;
  const want=new Int32Array(F),have=new Int32Array(F),mark=new Int32Array(F).fill(-1),touched=[];
  let entries=0,differ=0;
  const touch=(g,f)=>{if(mark[g]!==f){mark[g]=f;want[g]=0;have[g]=0;touched.push(g);}};
  for(let f=0;f<F;f++){
    touched.length=0;
    touch(f,f);want[f]+=3*corners[f];
    for(let k=start[f];k<start[f+1];k++){const i=seam[k],g=left[i]===f?right[i]:left[i];touch(g,f);want[f]-=2;want[g]+=2;}
    for(let k=first[f];k<first[f+1];k++){const a=darts[k]-darts[k]%3;for(let s=0;s<3;s++){touch(face[a+s],f);have[face[a+s]]++;}}
    for(const g of touched){if(have[g])entries++;if(want[g]!==have[g])differ++;}
  }
  return {nonzero_entries_of_T_T:entries,entries_that_differ:differ};
}

export function stabilityReport(chart,{minors=false}={}){
  const bound=stabilityBound(chart),ratio=bound.seamsPerCorner.ratio;
  const report={max_seams_per_corner:show(ratio),at_face:bound.seamsPerCorner.face,seams:bound.seamsPerCorner.count,corners:bound.seamsPerCorner.corners,
    faces_at_the_maximum:bound.seamsPerCorner.faces,max_sides_per_corner:show(bound.sidesPerCorner.ratio),
    premise_holds:ratio.n<=ratio.d,
    gershgorin_bound:show(bound.gershgorin),theorem_bound:String(bound.theorem),corner_identity:cornerIdentity(chart),
    admits_one_third:bound.admits(STEP),admits_four_sevenths:bound.admits(rational(4,7)),admits_three_fifths:bound.admits(rational(3,5))};
  if(minors)report.leading_minors={faces:chart.faces,positive_at_12:positiveMinors(chart,12),positive_at_9:positiveMinors(chart,9),positive_at_8:positiveMinors(chart,8)};
  return report;
}

export function chartReport(chart,{eliminate=false,minors=false}={}){
  const checks={boundary_walks:boundaryWalks(chart),bridges_by_lowpoint:bridgesByLowpoint(chart),entries_of_D_C_not_zero:gaussClosure(chart),
    rank_by_tree:rankByTree(chart),outside:outsideOwners(chart),stability:stabilityReport(chart,{minors})};
  if(eliminate)checks.rank_by_elimination=rankByElimination(chart);
  return {digest:chartDigest(chart),checks};
}

// ---------- Theorems 1 to 3: reversibility, Gauss, the conserved form ----------
const gaussSums=field=>{
  const {seamA,seamB}=field.chart,sum=new Map();
  for(let i=0;i<field.E.length;i++){
    if(!field.E[i])continue;
    sum.set(seamA[i],(sum.get(seamA[i])??0n)+field.E[i]);
    sum.set(seamB[i],(sum.get(seamB[i])??0n)-field.E[i]);
  }
  return sum;
};
// A seeded random rational field stepped `steps` times and back. The form, the Gauss sums and the total flux
// are read after every step. The form with +h in place of -h is the control: the step does not keep it.
export function conservationRun(chart,{tag,steps=12,h=STEP,every=1,control=true}={}){
  const field=randomField(chart,stream(tag)),start=field.clone(),minus=rational(-h.n,h.d);
  const form=field.form(h),plus=field.form(minus),flux=field.totalFlux(),gauss=gaussSums(field),den=field.den,charged=[...gauss.values()].filter(Boolean).length;
  const digits=[String(field.den).length],once=field.clone().step(h).step(h,true).equals(start);
  let formKept=0,plusKept=0,gaussKept=0,fluxKept=0,plusNext=null;
  for(let k=1;k<=steps;k++){
    field.step(h);
    if(k%every===0||k===steps)digits.push(String(field.den).length);
    if(same(field.form(h),form))formKept++;
    if(control){const value=field.form(minus);if(same(value,plus))plusKept++;if(k===1)plusNext=value;}
    if(same(field.totalFlux(),flux))fluxKept++;
    const sums=gaussSums(field);
    let kept=true;
    for(const a of chart.owners)if((sums.get(a)??0n)*den!==(gauss.get(a)??0n)*field.den){kept=false;break;}
    if(kept)gaussKept++;
  }
  const digest=field.digest();
  for(let k=0;k<steps;k++)field.step(h,true);
  const report={stream:tag,steps,step:show(h),form:show(form),steps_with_the_form_kept:formKept,
    owners_with_a_gauss_sum:charged,steps_with_gauss_kept:gaussKept,total_flux:show(flux),steps_with_flux_kept:fluxKept,
    one_step_restored_by_its_inverse:once,restored_by_inverse_steps:field.equals(start),denominator_digits:digits,digits_listed_every:every,field_sha256:digest};
  if(control)Object.assign(report,{form_with_plus_h:show(plus),form_with_plus_h_after_one_step:show(plusNext),steps_with_the_plus_form_kept:plusKept});
  return report;
}

// The control with unit area on one pentagon. The step reads the altered areas and the form is read twice:
// with the areas of the chart and with the altered areas.
export function unitAreaControl(chart,{tag,steps=4,h=STEP}={}){
  const pentagon=chart.corners.indexOf(5);
  if(pentagon<0)throw Error('The chart holds no elementary pentagon.');
  const corners=Int32Array.from(chart.corners);
  corners[pentagon]=6;
  const altered={...chart,corners},draw=stream(tag);
  const E=Array.from(chart.left,()=>pick(draw)),b=Array.from({length:chart.faces},()=>pick(draw));
  if(!b[pentagon].n)b[pentagon]=rational(1);
  const field=new SphereField(altered).load(E,b),read=()=>{const view=new SphereField(chart);view.den=field.den;view.E=field.E;view.b=field.b;return view.form(h);};
  const declared=read(),own=field.form(h);
  let declaredKept=0,ownKept=0;
  for(let k=0;k<steps;k++){field.step(h);if(same(read(),declared))declaredKept++;if(same(field.form(h),own))ownKept++;}
  let sum=0;
  for(const k of corners)sum+=k;
  return {face:pentagon,steps,form_with_chart_areas:show(declared),form_with_chart_areas_after:show(read()),steps_with_that_form_kept:declaredKept,
    form_with_altered_areas:show(own),steps_with_the_altered_form_kept:ownKept,altered_area_sum:show(rational(sum,6)),half_the_owners:show(rational(chart.sphereOwners,2))};
}

// ---------- Theorems 4 and 9: the antisymmetric form and the dual scalar form ----------
// A state is a face potential q and a face flux, both on one denominator, with E = C q. The step in these
// variables is flux' = flux - h C^T C q, q' = q + h flux' / A. It is computed here apart from the instrument
// and compared with it after every step.
function dualState(chart,draw,common){
  const F=chart.faces,q=[],flux=[];
  for(let f=0;f<F;f++){const x=pick(draw),y=pick(draw);q.push(x.n*(420n/x.d));flux.push(y.n*(420n/y.d));}
  return {den:420n,q,flux,common};
}
function dualField(chart,x){
  const {left,right,corners}=chart;
  return new SphereField(chart).load(Array.from(left,(l,i)=>l===right[i]?ZERO:rational(x.q[l]-x.q[right[i]],x.den)),x.flux.map((p,f)=>rational(6n*p,BigInt(corners[f])*x.den)));
}
function laplace(chart,q){
  const {left,right}=chart,out=new Array(chart.faces).fill(0n);
  for(let i=0;i<left.length;i++){const l=left[i],r=right[i];if(l===r)continue;const d=q[l]-q[r];out[l]+=d;out[r]-=d;}
  return out;
}
function dualStep(chart,x,h){
  const K=laplace(chart,x.q),{corners}=chart,scale=h.d*x.common,flux=x.flux.map((p,f)=>p*h.d-h.n*K[f]);
  return {den:x.den*h.d*scale,common:x.common,flux:flux.map(p=>p*scale),q:x.q.map((v,f)=>v*h.d*scale+h.n*6n*(x.common/BigInt(corners[f]))*flux[f])};
}
const dualSigma=(x,y)=>{let sum=0n;for(let f=0;f<x.q.length;f++)sum+=x.q[f]*y.flux[f]-y.q[f]*x.flux[f];return rational(sum,x.den*y.den);};
const dualTotal=x=>rational(x.flux.reduce((s,p)=>s+p,0n),x.den);
function dualAgrees(chart,x,field){
  const {left,right,corners}=chart;
  for(let i=0;i<left.length;i++)if((left[i]===right[i]?0n:x.q[left[i]]-x.q[right[i]])*field.den!==field.E[i]*x.den)return false;
  for(let f=0;f<chart.faces;f++)if(x.flux[f]*6n*field.den!==field.b[f]*BigInt(corners[f])*x.den)return false;
  return true;
}
export function potentialRun(chart,{tag,steps=12,h=STEP}={}){
  const draw=stream(tag),F=chart.faces,{corners}=chart;
  let common=1n,cornerSum=0n;
  for(const k of corners){common=lcm(common,BigInt(k));cornerSum+=BigInt(k);}
  let x=dualState(chart,draw,common),y=dualState(chart,draw,common);
  const fx=dualField(chart,x),fy=dualField(chart,y),sigma=dualSigma(x,y),before=x;
  // The form in the dual variables: q^T K q + flux^T A^-1 flux - h flux^T A^-1 K q.
  const K=laplace(chart,x.q);
  let electric=0n,magnetic=0n,cross=0n;
  for(let f=0;f<F;f++){
    const w=6n*(common/BigInt(corners[f]));
    electric+=x.q[f]*K[f];magnetic+=w*x.flux[f]*x.flux[f];cross+=w*x.flux[f]*K[f];
  }
  const form=rational(h.d*common*electric+h.d*magnetic-h.n*cross,h.d*common*x.den*x.den);
  // The same potential read from a fixed root face: sigma less q(root) times the total flux of the partner.
  const rooted=(u,v)=>sub(dualSigma(u,v),sub(mul(rational(u.q[0],u.den),dualTotal(v)),mul(rational(v.q[0],v.den),dualTotal(u))));
  const rootBefore=rooted(x,y);
  let sigmaKept=0,agree=0,wave=0,rootAfter=null,predicted=null,earlier=null;
  for(let k=1;k<=steps;k++){
    const nx=dualStep(chart,x,h),ny=dualStep(chart,y,h);
    fx.step(h);fy.step(h);
    if(dualAgrees(chart,nx,fx)&&dualAgrees(chart,ny,fy))agree++;
    if(same(dualSigma(nx,ny),sigma))sigmaKept++;
    if(k===1){
      rootAfter=rooted(nx,ny);
      // The predicted change: -h b'_x(root) total(y) + h b'_y(root) total(x), with b' read from the instrument.
      predicted=mul(h,sub(mul(fy.face(0),dualTotal(x)),mul(fx.face(0),dualTotal(y))));
    }
    if(earlier){
      // q(n+1) - 2 q(n) + q(n-1) = -h^2 A^-1 K q(n), on the denominator of q(n+1).
      const Kq=laplace(chart,x.q),up=nx.den/x.den,down=nx.den/earlier.den;
      let holds=true;
      for(let f=0;f<F&&holds;f++)holds=(nx.q[f]-2n*x.q[f]*up+earlier.q[f]*down)*h.d*h.d*BigInt(corners[f])===-h.n*h.n*6n*Kq[f]*up;
      if(holds)wave++;
    }
    earlier=x;x=nx;y=ny;
  }
  // A pair with zero total flux: the form is the same from every root.
  const level=u=>{const total=u.flux.reduce((s,p)=>s+p,0n);return {...u,den:u.den*cornerSum,q:u.q.map(v=>v*cornerSum),flux:u.flux.map((p,f)=>p*cornerSum-BigInt(corners[f])*total)};};
  let zx=level(before),zy=level(dualState(chart,stream(tag+' zero total'),common));
  const zero=rooted(zx,zy),free=dualSigma(zx,zy);
  let zeroKept=0;
  for(let k=0;k<steps;k++){zx=dualStep(chart,zx,h);zy=dualStep(chart,zy,h);if(same(rooted(zx,zy),zero))zeroKept++;}
  return {stream:tag,steps,sigma:show(sigma),steps_with_sigma_kept:sigmaKept,steps_with_the_dual_step_equal_to_the_instrument:agree,
    steps_with_the_second_difference_law:wave,second_difference_steps:steps-1,form_in_dual_variables:show(form),form_of_the_instrument:show(dualField(chart,before).form(h)),
    rooted:{sigma:show(rootBefore),after_one_step:show(rootAfter),change:show(sub(rootAfter,rootBefore)),predicted_change:show(predicted),
      zero_total_sigma:show(zero),zero_total_sigma_tracked:show(free),zero_total_steps_kept:zeroKept}};
}

// ---------- Theorem 6: the signal cone ----------
export const CONE_COLUMNS=['step n','faces with b','faces within ring n-1','farthest ring with b','seams with E','seams with a face within ring n-1','farthest ring of a seam with E','readings outside the cone'];
export function coneRun(chart,sources,kick,{steps=8,h=STEP}={}){
  const ring=faceRings(chart,sources),{left,right}=chart,field=new SphereField(chart);
  kick(field);
  let depth=0;
  for(const r of ring)if(r>depth)depth=r;
  const rows=[];
  for(let n=1;n<=steps;n++){
    field.step(h);
    let faces=0,ball=0,farFace=-1,seams=0,reach=0,farSeam=-1,outside=0;
    for(let f=0;f<chart.faces;f++){
      if(ring[f]>=0&&ring[f]<n)ball++;
      if(field.b[f]){faces++;if(ring[f]>farFace)farFace=ring[f];if(ring[f]<0||ring[f]>=n)outside++;}
    }
    for(let i=0;i<left.length;i++){
      const l=ring[left[i]],r=ring[right[i]],near=l<r?l:r,far=l<r?r:l;
      if(left[i]!==right[i]&&near>=0&&near<n)reach++;
      if(field.E[i]){seams++;if(far>farSeam)farSeam=far;if(near<0||near>=n)outside++;}
    }
    rows.push([n,faces,ball,farFace,seams,reach,farSeam,outside]);
  }
  return {rings:depth,rows};
}
// Three kicks of b on one face, and two kicks of E on one seam: the first seam with two faces and the first seam
// between two elementary hexagons. A chart with no such seam has no case for it.
export function coneCases(chart){
  const {corners,left,right}=chart,S=left.length,away=faceRings(chart,[0]);
  let largest=0,far=0,seam=0,hexagonal=0;
  for(let f=0;f<chart.faces;f++){if(corners[f]>corners[largest])largest=f;if(away[f]>away[far])far=f;}
  while(seam<S&&left[seam]===right[seam])seam++;
  while(hexagonal<S&&!(corners[left[hexagonal]]===6&&corners[right[hexagonal]]===6&&left[hexagonal]!==right[hexagonal]))hexagonal++;
  const cases=[{kick:'b on face 0',face:0,sources:[0],apply:f=>f.kickFace(0)},
    {kick:'b on the largest face',face:largest,sources:[largest],apply:f=>f.kickFace(largest)},
    {kick:'b on the face farthest from face 0',face:far,sources:[far],apply:f=>f.kickFace(far)}];
  if(seam<S)cases.push({kick:'E on the first seam with two faces',seam,sources:[left[seam],right[seam]],apply:f=>f.kickSeam(seam)});
  if(hexagonal<S)cases.push({kick:'E on the first seam between two hexagons',seam:hexagonal,sources:[left[hexagonal],right[hexagonal]],apply:f=>f.kickSeam(hexagonal)});
  return cases;
}
export const coneReport=(chart,options)=>coneCases(chart).map(({apply,sources,...named})=>({...named,corners:sources.map(f=>chart.corners[f]),...coneRun(chart,sources,apply,options)}));

// Records inside the cone. A kick E = 1 on a seam s with two faces, from the zero field. d(X, Y) is the least
// number of seams between owners X and Y of the chart, rho(X) the least ring distance from the two faces of s to
// a face at a corner of X. The readings of X are E on its seams and b on the faces at its corners.
// P2, for each owner Y of s and every other owner X: rho(X) <= floor(d(X, Y) / 2).
// P1, with `stepped`, for every owner X that is no end of s: no reading of X is nonzero before step rho(X) + 1.
// With `stepped` also a kick on the first bridge and the Coulomb kick E = D^T e_a at the observer, eight steps.
export function recordsRun(chart,{stepped=false,h=STEP}={}){
  const {owners,peers,seamOfDart,left,right,seamA,seamB,nativeOfDart,faceOfNative,sphereOwners:n}=chart,S=left.length,V=owners.length;
  const index=new Int32Array(n).fill(-1);
  owners.forEach((a,k)=>{index[a]=k;});
  const near=new Int32Array(3*V).fill(-1),cornerFace=new Int32Array(3*V),ownSeams=new Int32Array(3*V);
  for(let k=0;k<V;k++)for(let s=0;s<3;s++){
    const d=3*owners[k]+s;
    cornerFace[3*k+s]=faceOfNative[nativeOfDart[d]];ownSeams[3*k+s]=seamOfDart[d];
    if(seamOfDart[d]>=0)near[3*k+s]=index[peers[d]];
  }
  const dist=new Int32Array(V),queue=new Int32Array(V),rho=new Int32Array(V);
  const distances=from=>{
    dist.fill(-1);dist[from]=0;queue[0]=from;
    for(let head=0,tail=1;head<tail;head++){const k=queue[head];for(let s=0;s<3;s++){const j=near[3*k+s];if(j>=0&&dist[j]<0){dist[j]=dist[k]+1;queue[tail++]=j;}}}
  };
  let kicks=0,pairs=0,beyond=0,atBound=0,atTwo=0,steppedPairs=0,early=0,steps=0,checked=0;
  for(let s=0;s<S;s++){
    if(left[s]===right[s])continue;
    kicks++;
    const ring=faceRings(chart,[left[s],right[s]]);
    let deepest=0;
    for(let k=0;k<V;k++){
      const x=ring[cornerFace[3*k]],y=ring[cornerFace[3*k+1]],z=ring[cornerFace[3*k+2]];
      rho[k]=x<y?(x<z?x:z):(y<z?y:z);
      if(rho[k]>deepest)deepest=rho[k];
    }
    for(const end of [seamA[s],seamB[s]]){
      const from=index[end];
      distances(from);
      for(let k=0;k<V;k++){
        if(k===from)continue;
        pairs++;
        const half=dist[k]>>1;
        if(rho[k]>half)beyond++;
        else if(rho[k]===half){atBound++;if(dist[k]===2)atTwo++;}
      }
    }
    if(!stepped)continue;
    const field=new SphereField(chart).kickSeam(s),ends=[index[seamA[s]],index[seamB[s]]];
    steppedPairs+=V-2;
    for(let step=1;step<=deepest;step++){
      field.step(h);steps++;
      for(let k=0;k<V;k++){
        if(rho[k]<step||k===ends[0]||k===ends[1])continue;
        checked++;
        for(let c=0;c<3;c++)if(field.b[cornerFace[3*k+c]]||ownSeams[3*k+c]>=0&&field.E[ownSeams[3*k+c]]){early++;break;}
      }
    }
  }
  const report={kicks,P2:{pairs,pairs_beyond_the_bound:beyond,pairs_at_the_bound:atBound,pairs_at_two_gateways_at_the_bound:atTwo}};
  if(!stepped)return report;
  report.P1={pairs:steppedPairs,steps,owner_steps_read:checked,readings_before_the_step:early};
  // A bridge has a zero row of C, and D C = 0 leaves a Coulomb field E = D^T e_a static: neither kick moves another reading.
  const quiet=(field,kicked)=>{
    const first=field.clone();
    let moved=0;
    for(let k=0;k<8;k++){field.step(h);if(!field.equals(first))moved++;}
    return {steps:8,kicked_seams:kicked,steps_with_a_reading_moved:moved};
  };
  const bridge=left.findIndex((l,i)=>l===right[i]);
  report.bridge_kick=bridge<0?null:{seam:bridge,...quiet(new SphereField(chart).kickSeam(bridge),1)};
  const outward=[];
  for(let i=0;i<S;i++)if(seamA[i]===chart.observer)outward[i]=rational(1);else if(seamB[i]===chart.observer)outward[i]=rational(-1);
  report.coulomb_kick={owner:chart.observer,...quiet(new SphereField(chart).load(outward,[]),outward.filter(Boolean).length)};
  return report;
}

// ---------- Theorem 7: the net of readings ----------
// The generator of a reading r is the vector v_r with sigma(v_r, y) = dr(y) for every y: the flux of face f
// has q = e_f, and the reading of seam s has flux -C^T e_s. The bracket of two readings is sigma of their
// generators. Two faces are one ring apart when they share a seam. The readings of a face are its flux and
// every seam with that face on a side.
export function bracketRun(chart){
  const {left,right}=chart,S=left.length,F=chart.faces,R=S+F,{start,seam}=incidence(chart);
  // Sparse generators: one q entry or none, and at most two flux entries.
  const qFace=new Int32Array(R).fill(-1),fluxFace=new Int32Array(2*R).fill(-1),fluxValue=new Int8Array(2*R);
  for(let r=S;r<R;r++)qFace[r]=r-S;
  for(let i=0;i<S;i++)if(left[i]!==right[i]){fluxFace[2*i]=left[i];fluxValue[2*i]=-1;fluxFace[2*i+1]=right[i];fluxValue[2*i+1]=1;}
  const fluxAt=(r,f)=>(fluxFace[2*r]===f?fluxValue[2*r]:0)+(fluxFace[2*r+1]===f?fluxValue[2*r+1]:0);
  const sigma=(a,b)=>(qFace[a]>=0?fluxAt(b,qFace[a]):0)-(qFace[b]>=0?fluxAt(a,qFace[b]):0);
  // The generator property on every basis direction y = (q = e_g, 0) and y = (0, flux = e_g):
  // sigma(v_r, y) = -flux_r[g] must be (C e_g)_r for a seam and 0 for a flux, and q_r[g] must be 1 for the flux of g alone.
  let wrong=0;
  for(let r=0;r<R;r++)for(let g=0;g<F;g++){
    const gradient=r<S&&left[r]!==right[r]?(left[r]===g?1:right[r]===g?-1:0):0;
    if(-fluxAt(r,g)!==gradient)wrong++;
    if((qFace[r]===g?1:0)!==(r===S+g?1:0))wrong++;
  }
  // Every bracket against the claim {E_s, flux_f} = C[s][f], the transpose with the opposite sign, zero otherwise.
  const partners=Array.from({length:R},()=>[]);
  let nonzero=0,differ=0;
  for(let a=0;a<R;a++)for(let b=0;b<R;b++){
    const value=sigma(a,b);
    let want=0;
    if(a<S&&b>=S&&left[a]!==right[a])want=left[a]===b-S?1:right[a]===b-S?-1:0;
    else if(b<S&&a>=S&&left[b]!==right[b])want=left[b]===a-S?-1:right[b]===a-S?1:0;
    if(value!==want)differ++;
    if(value){nonzero++;partners[a].push(b);}
  }
  // Ring distances. For every face f, every reading r of f and every reading r' with a nonzero bracket: the
  // faces that hold r' lie at ring 0 or 1 of f.
  const homes=r=>r>=S?[r-S]:left[r]===right[r]?[left[r]]:[left[r],right[r]],bridgesOf=Array.from({length:F},()=>[]);
  for(let i=0;i<S;i++)if(left[i]===right[i])bridgesOf[left[i]].push(i);
  let beyond=0,oneRing=0,oneRingOpen=0;
  const hit=new Int32Array(F).fill(-1);
  for(let f=0;f<F;f++){
    const ring=faceRings(chart,[f]),readings=[S+f,...bridgesOf[f]];
    for(let k=start[f];k<start[f+1];k++)readings.push(seam[k]);
    for(const r of readings)for(const other of partners[r])for(const g of homes(other)){
      if(ring[g]<0||ring[g]>1)beyond++;
      else if(ring[g]===1)hit[g]=f;
    }
    for(let g=0;g<F;g++)if(ring[g]===1){oneRing++;if(hit[g]===f)oneRingOpen++;}
  }
  return {readings:R,generator_checks_wrong:wrong,nonzero_brackets:nonzero,brackets_other_than_C:differ,
    nonzero_brackets_between_faces_two_or_more_rings_apart:beyond,ordered_pairs_of_faces_one_ring_apart:oneRing,of_these_with_a_nonzero_bracket:oneRingOpen};
}
// Mark the readings of a set of faces with a stamp.
function markReadings(chart,faces,mark,stamp){
  const {left,right}=chart,S=left.length,{start,seam}=incidence(chart),held=new Set(faces);
  for(const f of faces){
    mark[S+f]=stamp;
    for(let k=start[f];k<start[f+1];k++)mark[seam[k]]=stamp;
  }
  if(chart.bridges)for(let i=0;i<S;i++)if(left[i]===right[i]&&held.has(left[i]))mark[i]=stamp;
}
// The support of one update: one step, and one inverse step, as a table of exact rows. Every reading of a face
// after the step is a combination of readings of that face and its first ring.
export function updateSupportRun(chart,{h=STEP}={}){
  const {left,right}=chart,S=left.length,F=chart.faces,R=S+F,{start,seam}=incidence(chart),report={};
  const bridgesOf=Array.from({length:F},()=>[]);
  for(let i=0;i<S;i++)if(left[i]===right[i])bridgesOf[left[i]].push(i);
  for(const inverse of [false,true]){
    const columns=stepColumns(chart,h,inverse),rows=Array.from({length:R},()=>[]);
    columns.forEach((column,j)=>{for(const [i] of column)rows[i].push(j);});
    const own=new Int32Array(R),wide=new Int32Array(R);
    let entries=0,beyond=0,reaching=0,read=0;
    for(let f=0;f<F;f++){
      const ring=[f],readings=[S+f,...bridgesOf[f]];
      for(let k=start[f];k<start[f+1];k++){const i=seam[k],g=left[i]===f?right[i]:left[i];readings.push(i);if(!ring.includes(g))ring.push(g);}
      for(const r of readings)own[r]=f+1;
      for(const g of ring){wide[S+g]=f+1;for(const i of bridgesOf[g])wide[i]=f+1;for(let k=start[g];k<start[g+1];k++)wide[seam[k]]=f+1;}
      for(const r of readings){
        read++;
        let leaves=false;
        for(const j of rows[r]){entries++;if(wide[j]!==f+1)beyond++;if(own[j]!==f+1)leaves=true;}
        if(leaves)reaching++;
      }
    }
    report[inverse?'inverse_step':'step']={readings_of_single_faces:read,entries_read:entries,entries_beyond_the_first_ring:beyond,readings_that_use_the_first_ring:reaching};
  }
  return report;
}
// The same statement on a region of a chart too large for the full table: seeded readings everywhere off the
// first-ring enlargement of the region leave every reading of the region at zero after one step.
export function regionSupportRun(chart,centre,radius,{tag,h=STEP}={}){
  const ring=faceRings(chart,[centre]),{left,right}=chart,S=left.length,F=chart.faces,region=[],wider=[];
  for(let f=0;f<F;f++){if(ring[f]>=0&&ring[f]<=radius)region.push(f);if(ring[f]>=0&&ring[f]<=radius+1)wider.push(f);}
  const own=new Int32Array(S+F),wide=new Int32Array(S+F);
  markReadings(chart,region,own,1);markReadings(chart,wider,wide,1);
  const result={centre,radius,faces:region.length,faces_with_the_first_ring:wider.length};
  for(const [name,keep] of [['kicks_off_the_enlargement',wide],['kicks_off_the_region',own]])for(const inverse of [false,true]){
    const draw=stream(tag+' '+name),E=[],b=[];
    let kicks=0;
    for(let i=0;i<S;i++){const x=pick(draw);if(keep[i]!==1&&x.n){E[i]=x;kicks++;}}
    for(let f=0;f<F;f++){const x=pick(draw);if(keep[S+f]!==1&&x.n){b[f]=x;kicks++;}}
    const field=new SphereField(chart).load(E,b).step(h,inverse);
    let moved=0;
    for(let i=0;i<S;i++)if(own[i]===1&&field.E[i])moved++;
    for(const f of region)if(field.b[f])moved++;
    result[name+(inverse?'_inverse':'')]={kicks,readings_of_the_region_moved:moved};
  }
  return result;
}

// ---------- The registered step on a patch of hexagons ----------
// The fully enrolled chart around the face farthest from the twelve pentagons, against ElectricField on the
// same seams and hexagons, from one seeded random rational field: six steps and six inverse steps.
export function registeredStepRun(chart,{tag,h=STEP}={}){
  const pentagons=[];
  for(let f=0;f<chart.faces;f++)if(chart.corners[f]===5)pentagons.push(f);
  const away=faceRings(chart,pentagons);
  let centre=0;
  for(let f=0;f<chart.faces;f++)if(away[f]>away[centre])centre=f;
  const radius=Math.min(3,away[centre]-1),ring=faceRings(chart,[centre]),faces=[],seams=[];
  for(let f=0;f<chart.faces;f++)if(ring[f]<=radius)faces.push(f);
  const patch=restrictFaces(chart,faces),cycles=faces.map(f=>faceCycle(chart,f));
  for(let i=0;i<chart.left.length;i++)if(patch.left[i]>=0||patch.right[i]>=0)seams.push(i);
  const edges=seams.map(i=>[chart.seamA[i],chart.seamB[i]]),draw=stream(tag),E=[],b=[];
  for(const i of seams)E[i]=pick(draw);
  faces.forEach((f,k)=>{b[k]=pick(draw);});
  const registered=new ElectricField(edges,cycles),sphere=new SphereField(patch).load(E,b);
  for(const i of seams)registered.write(chart.seamA[i],chart.seamB[i],E[i]);
  [...registered.faces.values()].forEach((face,k)=>{face.magnetic=b[k];});
  const equal=(ef,read,faceOf)=>seams.every(i=>same(ef.read(chart.seamA[i],chart.seamB[i]),read.seam(i)))&&[...ef.faces.values()].every((face,k)=>same(face.magnetic,read.face(faceOf(k))));
  let agree=equal(registered,sphere,k=>k)?1:0;
  for(const inverse of [false,true])for(let k=0;k<6;k++){registered.step(h,inverse);sphere.step(h,inverse);if(equal(registered,sphere,j=>j))agree++;}
  // The complete chart against the patch from one kick at the centre: equal while the cone stays inside.
  const whole=new SphereField(chart).kickFace(centre),alone=new ElectricField(edges,cycles);
  [...alone.faces.values()][faces.indexOf(centre)].magnetic=rational(1);
  let through=0,first=null;
  for(let k=1;k<=radius+3&&first===null;k++){alone.step(h);whole.step(h);if(equal(alone,whole,j=>faces[j]))through=k;else first=k;}
  return {stream:tag,centre,rings_to_the_nearest_pentagon:away[centre],radius,faces:faces.length,seams:seams.length,comparisons:13,comparisons_equal:agree,
    complete_chart_equal_through_step:through,complete_chart_first_other_step:first};
}

// ---------- Theorem 8: the current response ----------
// A write of one charge unit, three thirds, on one seam along the walk of its plus face, then four steps. The
// plus face holds the dart from the writing owner toward its peer.
function response(chart,seam,forward,{steps=4,h=STEP,alone=false}={}){
  const plus=forward?chart.left[seam]:chart.right[seam],minus=forward?chart.right[seam]:chart.left[seam];
  const used=alone?restrictFaces(chart,[plus]):chart,field=new SphereField(used).kickSeam(seam,rational(forward?3:-3)),magnetic=[];
  const face=f=>alone?(f===plus?0:-1):f;
  for(let k=0;k<steps;k++){field.step(h);magnetic.push(show(field.face(face(plus))));}
  const read=f=>{
    const {start,seam:list,sign}=incidence(chart),tally=new Map();
    let written=null;
    for(let k=start[f];k<start[f+1];k++){
      const i=list[k],change=sub(field.seam(i),i===seam?rational(forward?3:-3):ZERO),along=show(sign[k]>0?change:rational(-change.n,change.d));
      tally.set(along,(tally.get(along)??0)+1);
      if(i===seam)written=along;
    }
    const entry={face:f,corners:chart.corners[f],seams:start[f+1]-start[f],b:show(field.face(face(f))),flux:show(field.flux(face(f))),change_of_the_written_seam:written,distinct_seam_changes:tally.size};
    if(entry.seams<=6)entry.seam_changes_along_the_walk=[...tally];
    return entry;
  };
  const out={seam,owners:[chart.seamA[seam],chart.seamB[seam]],writer:forward?chart.seamA[seam]:chart.seamB[seam],magnetic_of_the_plus_face_by_step:magnetic,plus:read(plus)};
  if(!alone&&minus!==plus)out.minus=read(minus);
  return out;
}
// The first strict birth of the settlement from the registered seed: the gateway and the owner with the double.
export function firstStrictBirth(level,seed){
  const region=nativeRegion({level,seed}),{words}=settle(region);
  for(let a=0;a<region.owners;a++)for(let s=0;s<3;s++){
    const b=region.peers[3*a+s],w=words[3*a+s];
    if(a<b&&w>>4===1)return {owners:[a,b],slot:s,double_at:(w&3)===2?a:b};
  }
  return null;
}
export function currentResponse(levels=[1,3,4]){
  // The registered step on one hexagon, with the write as a plain seam write.
  const hexagon=[1,2,3,4,5,6],registered=new ElectricField(hexagon.map((a,i)=>[a,hexagon[(i+1)%6]]),[hexagon]);
  registered.write(1,2,rational(3));
  const before=hexagon.map((a,i)=>registered.read(a,hexagon[(i+1)%6])),magnetic=[];
  for(let k=0;k<4;k++){registered.step(STEP);magnetic.push(show([...registered.faces.values()][0].magnetic));}
  const out={write_thirds:'3',steps:4,step:show(STEP),
    registered_electric_field_on_one_hexagon:{magnetic_by_step:magnetic,seam_changes_along_the_walk:hexagon.map((a,i)=>show(sub(registered.read(a,hexagon[(i+1)%6]),before[i])))},
    levels:{}};
  for(const level of levels){
    const full=sphereChart({level,full:true}),seeded=sphereChart({level}),birth=firstStrictBirth(level),entry={};
    const elementary=size=>{for(let f=0;f<full.faces;f++)if(full.corners[f]===size)return f;return -1;};
    const seamOf=(chart,f)=>{const {start,seam,sign}=incidence(chart);return [seam[start[f]],sign[start[f]]>0];};
    for(const [name,size] of [['one_hexagon_alone',6],['one_pentagon_alone',5]]){
      const f=elementary(size),[seam,forward]=seamOf(full,f);
      entry[name]=response(full,seam,forward,{alone:true});
    }
    // The honeycomb: the seam between the face farthest from the pentagons and its first neighbour.
    const pentagons=[];
    for(let f=0;f<full.faces;f++)if(full.corners[f]===5)pentagons.push(f);
    const away=faceRings(full,pentagons);
    let centre=0;
    for(let f=0;f<full.faces;f++)if(away[f]>away[centre])centre=f;
    const [inner,forward]=seamOf(full,centre);
    entry.fully_enrolled_at_the_face_farthest_from_pentagons={rings_to_the_nearest_pentagon:away[centre],...response(full,inner,forward)};
    // The first strict birth of the registered settlement, on both charts.
    if(birth){
      const dart=3*birth.owners[0]+birth.slot,ahead=birth.double_at===birth.owners[0];
      entry.first_strict_birth=birth;
      entry.fully_enrolled_at_the_birth=response(full,full.seamOfDart[dart],ahead);
      const seam=seeded.seamOfDart[dart];
      entry.seeded_at_the_birth=seam<0?null:response(seeded,seam,ahead);
      if(seam>=0&&seeded.left[seam]!==seeded.right[seam])entry.seeded_plus_face_alone=response(seeded,seam,ahead,{alone:true});
    }
    out.levels[level]=entry;
  }
  return out;
}

// ---------- Theorem 10: the merged step is the fully enrolled step under one constraint ----------
// `fine` is the fully enrolled chart of the sphere of `chart`. iota embeds a field of the chart and P projects
// back. The claim: one step of the chart is the magnetic kick of the fine chart, then P, then the electric
// drift of the fine chart on the embedded field, and that drift leaves every gateway off the chart at zero.
export function mergedStepRun(chart,fine,{tag,steps=6,h=STEP}={}){
  const map=refinement(chart,fine),draw=stream(tag),S=chart.left.length,F=chart.faces;
  // C_fine J = R C: a seam keeps its two faces, and a gateway off the chart has one face of the chart on both sides.
  let seamsWithOtherFaces=0,offBetweenTwoFaces=0,areasThatDiffer=0;
  for(let i=0;i<S;i++){const g=map.seam[i];if(map.face[fine.left[g]]!==chart.left[i]||map.face[fine.right[g]]!==chart.right[i])seamsWithOtherFaces++;}
  for(const g of map.off)if(map.face[fine.left[g]]!==map.face[fine.right[g]])offBetweenTwoFaces++;
  // J^T A_fine J = A.
  const cornerSum=new Int32Array(F);
  for(let f=0;f<fine.faces;f++)cornerSum[map.face[f]]+=fine.corners[f];
  for(let f=0;f<F;f++)if(cornerSum[f]!==chart.corners[f])areasThatDiffer++;
  // J^T K_fine J = K with K = C^T C, entry by entry.
  const K=new Map(),lifted=new Map(),bump=(m,a,b,v)=>{const key=a*F+b,x=(m.get(key)??0)+v;if(x)m.set(key,x);else m.delete(key);};
  for(let i=0;i<S;i++){const l=chart.left[i],r=chart.right[i];if(l!==r){bump(K,l,l,1);bump(K,r,r,1);bump(K,l,r,-1);bump(K,r,l,-1);}}
  for(let g=0;g<fine.left.length;g++){const l=map.face[fine.left[g]],r=map.face[fine.right[g]];bump(lifted,l,l,1);bump(lifted,r,r,1);bump(lifted,l,r,-1);bump(lifted,r,l,-1);}
  let laplaceEntriesThatDiffer=0;
  for(const [key,v] of K)if(lifted.get(key)!==v)laplaceEntriesThatDiffer++;
  for(const key of lifted.keys())if(!K.has(key))laplaceEntriesThatDiffer++;
  // The kinetic and the potential term with q equal on the fine faces of one face.
  const rate=Array.from({length:F},()=>pick(draw)),q=Array.from({length:F},()=>pick(draw));
  let kinetic=ZERO,kineticFine=ZERO,potential=ZERO,potentialFine=ZERO;
  for(let f=0;f<F;f++)kinetic=add(kinetic,mul(rational(chart.corners[f],12),mul(rate[f],rate[f])));
  for(let f=0;f<fine.faces;f++)kineticFine=add(kineticFine,mul(rational(fine.corners[f],12),mul(rate[map.face[f]],rate[map.face[f]])));
  for(let i=0;i<S;i++){const d=sub(q[chart.left[i]],q[chart.right[i]]);potential=add(potential,mul(rational(1,2),mul(d,d)));}
  for(let g=0;g<fine.left.length;g++){const d=sub(q[map.face[fine.left[g]]],q[map.face[fine.right[g]]]);potentialFine=add(potentialFine,mul(rational(1,2),mul(d,d)));}
  // The step.
  const field=randomField(chart,draw),first=field.clone();
  let kicks=0,stepsEqual=0,embedded=0,stray=0,momenta=0;
  for(let k=0;k<steps;k++){
    const kicked=field.embed(fine,map).magneticKick(h),projected=kicked.project(chart,map),half=field.clone().magneticKick(h);
    if(projected.field.equals(half))kicks++;
    // The momentum of a face is the sum of the fluxes of its fine faces.
    const sums=new Array(F).fill(ZERO);
    for(let f=0;f<fine.faces;f++)sums[map.face[f]]=add(sums[map.face[f]],kicked.flux(f));
    if(sums.every((sum,f)=>same(sum,half.flux(f))))momenta++;
    const drifted=projected.field.embed(fine,map).electricDrift(h),back=drifted.project(chart,map);
    field.step(h);
    if(back.field.equals(field))stepsEqual++;
    if(drifted.equals(field.embed(fine,map)))embedded++;
    stray+=projected.stray+back.stray;
  }
  // Controls: the plain step of the fine chart on the embedded field.
  const plain=first.embed(fine,map).step(h),plainBack=plain.project(chart,map),merged=first.clone().step(h);
  let seamsThatDiffer=0,facesThatDiffer=0;
  for(let i=0;i<S;i++)if(!same(plainBack.field.seam(i),merged.seam(i)))seamsThatDiffer++;
  for(let f=0;f<F;f++)if(!same(plainBack.field.face(f),merged.face(f)))facesThatDiffer++;
  return {stream:tag,steps,seams:S,gateways_off_the_chart:map.off.length,faces:F,fine_faces:fine.faces,
    seams_with_other_faces:seamsWithOtherFaces,gateways_off_the_chart_between_two_faces:offBetweenTwoFaces,areas_that_differ:areasThatDiffer,laplace_entries_that_differ:laplaceEntriesThatDiffer,
    kinetic_term:show(kinetic),kinetic_term_on_the_fine_chart:show(kineticFine),potential_term:show(potential),potential_term_on_the_fine_chart:show(potentialFine),
    kicks_equal_after_projection:kicks,kicks_with_momentum_equal_to_the_flux_sum:momenta,steps_equal:stepsEqual,steps_equal_as_embedded_fields:embedded,stray_readings_dropped:stray,
    plain_fine_step:{gateways_off_the_chart_left_nonzero:plainBack.stray,seams_that_differ_after_projection:seamsThatDiffer,faces_that_differ_after_projection:facesThatDiffer}};
}

// ---------- Theorem 11: which local antisymmetric forms does the step keep ----------
// Ranks are computed modulo one prime. A rank modulo a prime never exceeds the rank over the rationals, so a
// nullity modulo the prime bounds the rational dimension from above. Exact solutions bound it from below.
export const PRIME=67108859;
const power=(a,e)=>{let r=1;a%=PRIME;while(e){if(e&1)r=r*a%PRIME;a=a*a%PRIME;e=Math.floor(e/2);}return r;};
const inverse=a=>power(a,PRIME-2);
const residue=x=>{const p=BigInt(PRIME);if(x.d%p===0n)throw Error('The prime divides a denominator.');return Number((x.n%p+p)%p)*inverse(Number(x.d%p))%PRIME;};
// Sparse elimination modulo the prime. Every pivot variable is kept as a combination of free variables.
class Reducer{
  constructor(n){this.n=n;this.expr=new Array(n).fill(null);this.users=new Array(n);this.pivots=0;}
  add(equation){
    const row=new Map();
    const put=(v,c)=>{const x=((row.get(v)??0)+c)%PRIME;if(x)row.set(v,x);else row.delete(v);};
    for(const [v,c] of equation){const e=this.expr[v];if(e)for(const [u,cu] of e)put(u,c*cu%PRIME);else put(v,c);}
    if(!row.size)return;
    let pivot=-1,least=Infinity;
    for(const v of row.keys()){const k=this.users[v]?.size??0;if(k<least||k===least&&v<pivot){least=k;pivot=v;}}
    const scale=PRIME-inverse(row.get(pivot)),e=new Map();
    for(const [u,c] of row)if(u!==pivot)e.set(u,c*scale%PRIME);
    for(const x of this.users[pivot]??[]){
      const ex=this.expr[x],cx=ex.get(pivot);
      ex.delete(pivot);
      for(const [u,c] of e){
        const value=((ex.get(u)??0)+cx*c)%PRIME;
        if(value){ex.set(u,value);(this.users[u]??=new Set()).add(x);}else{ex.delete(u);this.users[u]?.delete(x);}
      }
    }
    this.users[pivot]=undefined;
    for(const u of e.keys())(this.users[u]??=new Set()).add(pivot);
    this.expr[pivot]=e;this.pivots++;
  }
  get nullity(){return this.n-this.pivots;}
  // One solution per free variable: that variable is 1, the other free variables are 0.
  basis(){
    const out=[];
    for(let u=0;u<this.n;u++)if(!this.expr[u]){const v=new Map([[u,1]]);for(const w of this.users[u]??[])v.set(w,this.expr[w].get(u));out.push(v);}
    return out;
  }
}
const solve=(n,equations)=>{
  const reducer=new Reducer(n);
  for(const equation of [...equations].sort((x,y)=>x.size-y.size))reducer.add(equation);
  return reducer;
};
const modular=equation=>{const out=new Map();for(const [k,c] of equation){const x=(c%PRIME+PRIME)%PRIME;if(x)out.set(k,x);}return out;};
// A residue as a fraction n/d with |n| and d at most 5,792, or null.
function fractionOf(r){
  const bound=5792;
  let a=PRIME,b=r,x=0,y=1;
  while(b>bound){const k=Math.floor(a/b);[a,b]=[b,a-k*b];[x,y]=[y,x-k*y];}
  const d=Math.abs(y);
  return d===0||d>bound?null:[y<0?-b:b,d];
}
// The solutions of a system with whole coefficients: the nullity modulo the prime, and the number of basis
// solutions that lift to whole vectors and satisfy every equation in exact arithmetic.
function exactKernel(n,equations){
  const reducer=solve(n,equations.map(modular)),uses=Array.from({length:n},()=>[]);
  equations.forEach((equation,k)=>{for(const [u,c] of equation)uses[u].push([k,c]);});
  let verified=0;
  for(const vector of reducer.basis()){
    const parts=[];
    let scale=1n,ok=true;
    for(const [u,r] of vector){const f=fractionOf(r);if(!f){ok=false;break;}parts.push([u,BigInt(f[0]),BigInt(f[1])]);scale=lcm(scale,BigInt(f[1]));}
    if(!ok)continue;
    const residual=new Map();
    for(const [u,p,q] of parts){const value=p*(scale/q);for(const [k,c] of uses[u])residual.set(k,(residual.get(k)??0n)+BigInt(c)*value);}
    for(const value of residual.values())if(value){ok=false;break;}
    if(ok)verified++;
  }
  return {modulo_the_prime:reducer.nullity,verified_exactly:verified};
}
// The unknown coefficients of a local form: one per incidence of a seam and a face (a bridge has one), and in
// the wide class one per pair of faces that share a seam and one per pair of seams around one face.
function localUnknowns(chart,wide){
  const {left,right}=chart,S=left.length,F=chart.faces,R=S+F,list=[],index=new Map(),kinds={incidence:0,flux_pairs:0,seam_pairs:0};
  const put=(i,j,kind)=>{const key=i<j?i*R+j:j*R+i;if(!index.has(key)){index.set(key,list.length);list.push(i<j?[i,j]:[j,i]);kinds[kind]++;}};
  for(let s=0;s<S;s++){put(s,S+left[s],'incidence');if(right[s]!==left[s])put(s,S+right[s],'incidence');}
  if(wide){
    for(let s=0;s<S;s++)if(left[s]!==right[s])put(S+left[s],S+right[s],'flux_pairs');
    const round=Array.from({length:F},()=>[]);
    for(let s=0;s<S;s++){round[left[s]].push(s);if(right[s]!==left[s])round[right[s]].push(s);}
    for(const seams of round)for(let x=0;x<seams.length;x++)for(let y=x+1;y<seams.length;y++)put(seams[x],seams[y],'seam_pairs');
  }
  return {list,index,kinds,key:(i,j)=>index.get(i<j?i*R+j:j*R+i)};
}
// Equations sum_k x_k (P_i[a] P_j[b] - P_j[a] P_i[b] - Q_i[a] Q_j[b] + Q_j[a] Q_i[b]) = 0 for a < b, where
// unknown k sits on the pair (i, j). Vectors are sparse maps and the arithmetic is given by `ring`.
function pairEquations(list,P,Q,labels,ring){
  const equations=new Map();
  const bump=(a,b,k,c)=>{
    if(a===b)return;
    if(a>b){[a,b]=[b,a];c=ring.negate(c);}
    const key=a*labels+b;
    let equation=equations.get(key);
    if(!equation){equation=new Map();equations.set(key,equation);}
    const x=ring.add(equation.get(k)??0,c);
    if(x)equation.set(k,x);else equation.delete(k);
  };
  list.forEach(([i,j],k)=>{
    for(const [a,x] of P[i])for(const [b,y] of P[j])bump(a,b,k,ring.multiply(x,y));
    if(Q)for(const [a,x] of Q[i])for(const [b,y] of Q[j])bump(a,b,k,ring.negate(ring.multiply(x,y)));
  });
  return [...equations.values()].filter(equation=>equation.size);
}
const FIELD={add:(x,y)=>(x+y)%PRIME,multiply:(x,y)=>x*y%PRIME,negate:x=>x?PRIME-x:0};
const WHOLE={add:(x,y)=>x+y,multiply:(x,y)=>x*y,negate:x=>-x};

// T J T^T = J for the bracket J = [[0, C], [-C^T, 0]], and T^T W T = W for the two-form
// W = [[0, C A^-1], [-A^-1 C^T, 0]], in exact whole arithmetic on the columns of the step. Returns the number
// of entries that differ.
export function exactInvariance(chart,columns=stepColumns(chart)){
  const {left,right,corners}=chart,S=left.length,F=chart.faces,R=S+F;
  let scale=1n,common=1n;
  for(const column of columns)for(const [,x] of column)scale=lcm(scale,x.d);
  for(const k of corners)common=lcm(common,BigInt(k));
  const whole=columns.map(column=>column.map(([i,x])=>[i,x.n*(scale/x.d)])),rows=Array.from({length:R},()=>[]);
  whole.forEach((column,j)=>{for(const [i,x] of column)rows[i].push([j,x]);});
  const check=(vectors,weight)=>{
    const sum=new Map(),want=new Map();
    for(let s=0;s<S;s++)for(const [f,sign] of left[s]===right[s]?[]:[[left[s],1n],[right[s],-1n]]){
      const w=sign*weight(f);
      want.set(s*R+S+f,w*scale*scale);want.set((S+f)*R+s,-w*scale*scale);
      for(const [a,x] of vectors[s])for(const [b,y] of vectors[S+f]){
        const v=w*x*y;
        sum.set(a*R+b,(sum.get(a*R+b)??0n)+v);sum.set(b*R+a,(sum.get(b*R+a)??0n)-v);
      }
    }
    let differ=0;
    for(const [key,v] of sum)if(v!==(want.get(key)??0n))differ++;
    for(const key of want.keys())if(!sum.has(key))differ++;
    return differ;
  };
  return {bracket_entries_that_differ:check(whole,()=>1n),two_form_entries_that_differ:check(rows,f=>6n*(common/BigInt(corners[f])))};
}

// `alter` replaces the exact columns of the step by another map: the control with a map that is no step.
export function localForms(chart,{h=STEP,alter=null}={}){
  const {left,right,seamA,seamB,corners}=chart,S=left.length,F=chart.faces,R=S+F,{start,seam,sign}=incidence(chart);
  const exact=alter?alter(stepColumns(chart,h)):stepColumns(chart,h),columns=exact.map(column=>new Map(column.map(([i,x])=>[i,residue(x)]))),unit=Array.from({length:R},(_,i)=>new Map([[i,1]]));
  const out={prime:PRIME,readings:R,...exactInvariance(chart,exact)};
  // The canonical bracket is an exact solution on the reduced readings when the step keeps it and D C = 0.
  const canonical=out.bracket_entries_that_differ===0&&gaussClosure(chart)===0?1:0;
  // The map fixes the gradient D^T e_a of an owner when the signed sum of the columns of its seams is that
  // gradient itself. Every antisymmetric pairing of gradients is then kept.
  let moved=0;
  for(const a of chart.owners){
    const sum=new Map();
    for(let i=0;i<S;i++){
      if(seamA[i]!==a&&seamB[i]!==a)continue;
      const d=seamA[i]===a?1n:-1n;
      sum.set(i,sub(sum.get(i)??ZERO,rational(d)));
      for(const [r,x] of exact[i])sum.set(r,add(sum.get(r)??ZERO,rational(d*x.n,x.d)));
    }
    for(const x of sum.values())if(x.n){moved++;break;}
  }
  out.gradients_moved_by_the_map=moved;
  // The reduced space: E in the range of C and the flux with a fixed total. Its basis: the loop C e_f of every
  // face but the root, and the flux difference e_f - e_root. The root is a face with the fewest seams.
  let root=0;
  for(let f=0;f<F;f++)if(start[f+1]-start[f]<start[root+1]-start[root])root=f;
  const position=f=>f<root?f:f-1,m=2*(F-1),rowsU=Array.from({length:R},()=>new Map());
  for(let f=0;f<F;f++){
    if(f===root)continue;
    for(let k=start[f];k<start[f+1];k++)rowsU[seam[k]].set(position(f),sign[k]);
    rowsU[S+f].set(F-1+position(f),1);rowsU[S+root].set(F-1+position(f),-1);
  }
  const modularU=rowsU.map(modular),rowsTU=Array.from({length:R},()=>new Map());
  modularU.forEach((row,i)=>{for(const [a,x] of row)for(const [r,t] of columns[i]){const v=((rowsTU[r].get(a)??0)+t*x)%PRIME;if(v)rowsTU[r].set(a,v);else rowsTU[r].delete(a);}});
  // The canonical two-form sigma and the weighted two-form W on one pair of the reduced space,
  // x = (C e_f, 0) and y = (0, e_g - e_root) for two faces f and g that share a seam away from the root:
  // sigma(x, y) = q_x . flux_y = 0, and W(x, y) = sum_s E_x[s] (C b_y)[s] with b_y = flux_y / A.
  let witness=null;
  for(let i=0;i<S&&!witness;i++){
    const f=left[i],g=right[i];
    if(f===g||f===root||g===root)continue;
    const by=new Map([[g,rational(6,corners[g])],[root,rational(-6,corners[root])]]);
    let weighted=ZERO;
    for(let k=start[f];k<start[f+1];k++){
      const t=seam[k],drop=sub(by.get(left[t])??ZERO,by.get(right[t])??ZERO);
      weighted=add(weighted,sign[k]>0?drop:rational(-drop.n,drop.d));
    }
    if(weighted.n)witness={faces:[f,g],root,canonical:'0',weighted:show(weighted)};
  }
  out.two_form_pair_with_canonical_zero=witness;
  for(const wide of [false,true]){
    const {list,key,kinds}=localUnknowns(chart,wide),n=list.length;
    // The bracket on the readings: T L T^T = L.
    const invariant=pairEquations(list,columns,unit,R,FIELD);
    // Descent to the reduced space: every Gauss sum and the total flux commute with every reading. These
    // equations have whole coefficients.
    const wholeDescent=[],signed=(i,j)=>i<j?1:-1;
    for(let r=0;r<R;r++){
      const equation=new Map();
      for(let f=0;f<F;f++){const k=key(r,S+f);if(k!==undefined&&r!==S+f)equation.set(k,signed(r,S+f));}
      if(equation.size)wholeDescent.push(equation);
    }
    const star=new Map();
    for(let s=0;s<S;s++){
      if(!star.has(seamA[s]))star.set(seamA[s],[]);
      if(!star.has(seamB[s]))star.set(seamB[s],[]);
      star.get(seamA[s]).push([s,1]);star.get(seamB[s]).push([s,-1]);
    }
    for(const seams of star.values())for(let r=0;r<R;r++){
      const equation=new Map();
      for(const [s,D] of seams){const k=key(s,r);if(k!==undefined&&s!==r)equation.set(k,D*signed(s,r));}
      if(equation.size)wholeDescent.push(equation);
    }
    const descent=wholeDescent.map(modular),free=solve(n,invariant).nullity,reduced=solve(n,[...descent,...invariant]).nullity,descentAlone=exactKernel(n,wholeDescent);
    // Candidate coefficients on the incidences: C for the bracket, and for the two-form C A^-1 and C.
    const coefficients=weight=>{const x=new Map();list.forEach(([i,j],k)=>{if(i<S&&j>=S&&left[i]!==right[i])x.set(k,(left[i]===j-S?weight(j-S):PRIME-weight(j-S))%PRIME);});return x;};
    const solves=(x,equations)=>equations.every(equation=>{let sum=0;for(const [k,c] of equation)sum=(sum+c*(x.get(k)??0))%PRIME;return sum===0;});
    const plain=coefficients(()=>1),weighted=coefficients(f=>residue(rational(6,corners[f])));
    const bracket={unknowns:n,...kinds,invariance_equations:invariant.length,descent_equations:descent.length,
      canonical_bracket_solves_the_equations:solves(plain,invariant)&&solves(plain,descent),
      on_all_readings:{at_most:free},on_the_reduced_readings:{at_most:reduced,at_least:canonical},with_descent_and_no_invariance:descentAlone};
    // The exact lower bound: the canonical bracket, and in the wide class every antisymmetric pairing e of
    // seams around one face with e C = 0. Such a pairing is kept by the step, since T fixes the gradients.
    let electric={modulo_the_prime:0,verified_exactly:0};
    if(wide){
      const pairs=list.filter(([,j])=>j<S);
      const equations=new Map(),bump=(s,f,k,c)=>{const id=s*F+f;let e=equations.get(id);if(!e){e=new Map();equations.set(id,e);}const x=(e.get(k)??0)+c;if(x)e.set(k,x);else e.delete(k);};
      pairs.forEach(([s,t],k)=>{
        if(left[t]!==right[t]){bump(s,left[t],k,1);bump(s,right[t],k,-1);}
        if(left[s]!==right[s]){bump(t,left[s],k,-1);bump(t,right[s],k,1);}
      });
      electric=exactKernel(pairs.length,[...equations.values()].filter(e=>e.size));
      bracket.seam_pairings_that_commute_with_every_circulation=electric;
    }
    bracket.on_all_readings.at_least=canonical+(moved?0:electric.verified_exactly);
    for(const part of [bracket.on_all_readings,bracket.on_the_reduced_readings])part.dimension=part.at_most===part.at_least?part.at_most:null;
    // The two-form on the reduced space: U^T (T^T W T - W) U = 0, against the forms that vanish there.
    const kept=pairEquations(list,rowsTU,modularU,m,FIELD),vanishing=exactKernel(n,pairEquations(list,rowsU,null,m,WHOLE));
    const keptNullity=solve(n,kept).nullity;
    const form={invariance_equations:kept.length,weighted_form_solves_the_equations:solves(weighted,kept),unweighted_form_solves_the_equations:solves(plain,kept),
      forms_kept_modulo_the_prime:keptNullity,forms_that_vanish_on_the_reduced_space:vanishing,
      at_most:keptNullity-vanishing.verified_exactly,at_least:out.two_form_entries_that_differ===0&&witness?1:0};
    form.dimension=form.at_most===form.at_least?form.at_most:null;
    out[wide?'wide':'narrow']={bracket,two_form:form};
  }
  return out;
}

// ---------- Reports ----------
const name=chart=>'L'+chart.level+' '+chart.enrollment+(chart.enrollment==='seeded'&&chart.seed!==REGISTERED_SEED?' seed '+chart.seed:'');
// Everything the study reads on one chart. Exact stepping covers Levels 1 to 4.
export function levelReport(chart,{steps=12,fine=null}={}){
  const level=chart.level,report=chartReport(chart,{eliminate:level<=4,minors:level<=2}),tag=name(chart);
  if(level>4)return report;
  report.conservation=conservationRun(chart,{tag:tag+' conservation',steps});
  report.potential=potentialRun(chart,{tag:tag+' potential',steps});
  if(level>=2)report.signal_cone=coneReport(chart);
  report.records_inside_the_cone=recordsRun(chart,{stepped:level<=2});
  report.brackets=bracketRun(chart);
  if(level<=3){report.update_support=updateSupportRun(chart);report.step_keeps=exactInvariance(chart);}
  else{
    const largest=chart.corners.indexOf(Math.max(...chart.corners));
    report.update_support_regions=[[0,0],[0,2],[largest,1],[chart.faces>>1,3]].map(([centre,radius])=>regionSupportRun(chart,centre,radius,{tag:tag+' region '+centre+' '+radius}));
  }
  if(fine)report.merged_step=mergedStepRun(chart,fine,{tag:tag+' merged step'});
  return report;
}

// A seed whose sphere holds a ring of enrolled gateways outside the component of observer 0: the chart, the
// merged step, and the same under the rule that joins native faces across abstained gateways alone.
export function ringSeedReport({level,seed}){
  const fine=sphereChart({level,full:true}),chart=sphereChart({level,seed}),literal=sphereChart({level,seed,merge:'abstained'}),tag='L'+level+' seed '+seed;
  const brief=c=>{const d=chartDigest(c);return {V:d.V,E:d.E,F:d.F,euler:d.euler,bridges:d.bridges,rank_C:d.rank_C,face_classes_joined_by_seams:d.face_classes_joined_by_seams,area_sum:d.area_sum,half_the_owners:d.half_the_owners,faces_by_area:d.faces_by_area,sha256:d.sha256};};
  return {level,seed:String(seed),chart:brief(chart),outside:outsideOwners(chart),conservation:conservationRun(chart,{tag:tag+' conservation'}),merged_step:mergedStepRun(chart,fine,{tag:tag+' merged step'}),
    abstained_rule:{chart:brief(literal),merged_step:mergedStepRun(literal,fine,{tag:tag+' merged step'})}};
}
// The controls that must fail: a chart with no merge step, the rule of abstained gateways alone at Level 6,
// and unit area on one pentagon. Under both other merge rules a gateway that is no seam can part two faces,
// and the corner identity fails there.
export function controlsReport(){
  const brief=c=>{const d=chartDigest(c);return {V:d.V,E:d.E,F:d.F,euler:d.euler,rank_C:d.rank_C,face_classes_joined_by_seams:d.face_classes_joined_by_seams,area_sum:d.area_sum,half_the_owners:d.half_the_owners,
    corner_identity:cornerIdentity(c)};};
  const out={no_merge_step:{},abstained_rule_level_6:brief(sphereChart({level:6,merge:'abstained'})),unit_area_on_a_pentagon:{}};
  for(const level of [1,2,3,4])out.no_merge_step[level]=brief(sphereChart({level,merge:false}));
  for(const level of [1,2,3])out.unit_area_on_a_pentagon[level]={seeded:unitAreaControl(sphereChart({level}),{tag:'L'+level+' seeded unit area'}),full:unitAreaControl(sphereChart({level,full:true}),{tag:'L'+level+' full unit area'})};
  return out;
}
// The whole registered study: Levels 1 to 8, both enrollments, and the checks that join several charts.
// `through` ends the levels earlier, for a partial recomputation; the checks that join several charts always run.
export function wholeStudy({steps=12,progress=()=>{},through=8}={}){
  const out={levels:{},registered_step:{},local_forms:{}};
  for(let level=1;level<=through;level++){
    const fine=sphereChart({level,full:true}),seeded=sphereChart({level});
    out.levels[level]={seeded:levelReport(seeded,{steps,fine:level<=4?fine:null}),full:levelReport(fine,{steps})};
    if(level>=2&&level<=4)out.registered_step[level]=registeredStepRun(fine,{tag:'L'+level+' registered step'});
    if(level<=2)out.local_forms[level]={seeded:localForms(seeded),full:localForms(fine)};
    if(level===4)out.long_run={seeded:conservationRun(seeded,{tag:name(seeded)+' long run',steps:200,every:25,control:false}),
      full:conservationRun(fine,{tag:name(fine)+' long run',steps:200,every:25,control:false})};
    progress('level '+level);
  }
  out.current_response=currentResponse([1,3,4]);
  progress('current response');
  out.ring_seeds=RING_SEEDS.map(ringSeedReport);
  progress('ring seeds');
  out.controls=controlsReport();
  progress('controls');
  return out;
}

// ---------- The document ----------
const RELEASE='20261203-electric-seams-v1';
// The head of a document of tools/sphere-field.mjs: one seeded chart, one fully enrolled chart (`full`), or
// the registered study of both on every level (`whole`).
export function documentHead({seed=REGISTERED_SEED,full=false,whole=false}={}){
  const seeded='settled from the seed by the primary repair. A gateway is enrolled unless the settlement abstains at it.';
  return {schema:'ldc.sphere-field.v1',
    source:{release:RELEASE,seed:full?null:String(seed),
      preparation:whole?'Complete spheres of Levels 1 to 8. The seeded chart is '+seeded+' The fully enrolled chart enrols every gateway.'
        :full?'Complete sphere with every gateway enrolled.':'Complete sphere '+seeded},
    reading:'Counts and exact fractions of the field on the chart of the enrolled component of observer 0. The chart is built from the wiring and the settlement words of the whole sphere, and no single observer holds it. A face step is one update of that chart and no reading of a clock. The form Q is no calibrated energy. Every number is a diagnostic of the computation.',
    step:show(STEP)};
}
// Keys in sorted order at every depth.
const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])])):value;
// JSON text with one line for a scalar, a list of scalars or a short value.
function layout(value,pad=''){
  const flat=JSON.stringify(value),list=Array.isArray(value),inner=pad+' ';
  if(value===null||typeof value!=='object'||flat.length<=150||list&&value.every(x=>x===null||typeof x!=='object'))return flat;
  return list?'[\n'+value.map(x=>inner+layout(x,inner)).join(',\n')+'\n'+pad+']'
    :'{\n'+Object.keys(value).map(k=>inner+JSON.stringify(k)+': '+layout(value[k],inner)).join(',\n')+'\n'+pad+'}';
}
// The text of a document: the same bytes for the same readings on every platform.
export const documentText=value=>layout(sorted(value))+'\n';
