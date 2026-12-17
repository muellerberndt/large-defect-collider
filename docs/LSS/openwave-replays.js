// OpenWave row replays. The replays use named owners of a registered camera, with the native material terms
// of the shipped kernel and the declared face step of a field chart, and reads what the observers record: closed
// cuts, seam readings, material stocks and the archived receipts of the cut. Every stage names what the
// experimenter supplies. A probability is exact over the signed branches of the kernel. The replays change no
// row grade.
//
// Units. A seam reading is in thirds of e, a cut reading in units of e. The field budget is the work meter's
// sum(E^2)/18 over the seams of the chart, with E in thirds of e. A face step is one update of the declared chart
// and no reading of a clock.
//
// Field charts. The single-face chart is the enrolled face of the rank-10 birth of the face camera with one extra
// reference gateway, evolved in exact rational arithmetic. A patch chart takes the owners within a number of
// enrolled gateways of a centre, every enrolled gateway between them as a seam and the closed face boundaries formed
// by joining native hexagons across abstained gateways. The owners at the largest distance are held at zero
// potential: the grounded rim supplies the compensating charge of a patch. The settled field of a set of charges
// is the curl-free field with that rim, found by solving the patch's Poisson equation.
import {ElectricField,materialTerms,rational,showFraction} from './electric-field.js';
import {profileStage,mixedPairStage,collarStage} from './tagged-profile-replays.js';
import {modularGuards,shellScaling,galaxyPopulation,reservoirWork} from './modular-shells.js';
import {fieldEnergyStage,clockMassStage,transverseClockStage,fourSourceClocks,balancedClockWeights,dropEchoStage,reconstructionChargeStage,recoveryFallStage} from './gravity-records.js';
import {remoteReservoirClock} from './remote-reservoir-clock.js';
import {parkedDimer} from './parked-dimer.js';
import {dimerSpectroscopy} from './dimer-spectroscopy.js';
import {dimerOrder} from './dimer-order.js';
import {freeDimerProbe} from './free-dimer-probe.js';
import {causalBoost} from './causal-boost.js';
import {fourCausalPasts} from './four-causal-pasts.js';
import {sourceShellClocks} from './source-shell-clocks.js';
import {dimerRanging,dimerSharedRecord} from './dimer-ranging.js';
import {sevenEchoes,calibratedExpansion,freeRadarForecast,twoClockRadar,deSitterClockControls} from './consensus-ranges.js';
import {guardedPassage} from './guarded-passage.js';
import {baoAcceleration,baoClockScale} from './bao-acceleration.js';
import {massCurrent} from './mass-current.js';
import {repairStream,independentLevels} from './repair-stream.js';
import {reciprocalFrequency} from './reciprocal-frequency.js';
import {materialBalance} from './material-balance.js';
import {carrierRuler} from './carrier-ruler.js';
import {centralCapacity} from './central-capacity.js';
import {centralRelease} from './central-release.js';
import {chargedGuide} from './charged-guide.js';
import {commonLight} from './common-light.js';
import {localizedPaths} from './localized-paths.js';
import {sourceOpticalTriangle} from './source-optical-triangle.js';
import {sourceFront,firstNullAlternative} from './source-front.js';
import {birthSigns} from './row-04-12-controls.js';

const VAC=0,RED=1,GREEN=2,BLUE=3,UPPER=4,LOWER=5,DOUBLE=6;
const thirds=[0,1,1,1,0,-3,-3];
const stockName=['vacancy','red colour','green colour','blue colour','upper weak single','lower weak single','double'];

// ---------- Exact arithmetic ----------
const R=rational,ZERO=R(0);
const add=(a,b)=>R(a.n*b.d+b.n*a.d,a.d*b.d),sub=(a,b)=>R(a.n*b.d-b.n*a.d,a.d*b.d);
const mul=(a,b)=>R(a.n*b.n,a.d*b.d),div=(a,b)=>R(a.n*b.d,a.d*b.n);
const same=(a,b)=>a.n===b.n&&a.d===b.d;
const real=a=>Number(a.n)/Number(a.d);
const minus=s=>s.replace(/^-/,'−');
// A cut or charge reading in units of e, from thirds of e.
const inE=t=>{const v=typeof t==='number'?R(t,3):R(t.n,t.d*3n);return minus(showFraction(v))+' e';};
const frac=a=>minus(showFraction(a));
const num=x=>minus(String(x));
const fixed=(x,digits=4)=>minus((Math.abs(x)<0.5*10**-digits?0:x).toFixed(digits));
const sup=t=>t.replace(/./g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c)]??(c==='-'?'⁻':c));
const sci=(x,digits=1)=>{if(x===0)return '0';const [m,e]=x.toExponential(digits).split('e');return m+' × 10'+sup(String(Number(e)));};
const count=(n,one,many)=>n.toLocaleString('en-US')+' '+(n===1?one:many);
const prob=amplitudeHalves=>R(amplitudeHalves*amplitudeHalves,4);
const need=(ok,message)=>{if(!ok)throw Error(message);};

function cloneField(field){
  const copy=Object.create(ElectricField.prototype);
  copy.seams=new Map(field.seams);
  copy.faces=new Map([...field.faces].map(([k,f])=>[k,{edges:f.edges,magnetic:f.magnetic}]));
  return copy;
}
const addFlux=(field,a,b,x)=>field.write(a,b,add(field.read(a,b),x));
const budget=field=>real([...field.seams.values()].reduce((s,v)=>add(s,mul(v,v)),ZERO))/18;
const circulation=(field,face)=>face.edges.reduce((s,[key,sign])=>add(s,mul(R(sign),field.seams.get(key))),ZERO);
const magnetic=field=>[...field.faces.values()][0].magnetic;

// ---------- The single-face chart ----------
// The enrolled face of the rank-10 birth of the face camera, in cycle order, and a seventh reference owner.
export const FACE=[1597173416,1597173419,1597173417,1597173462,1597173463,1597173460];
const DONOR=FACE[4],TARGET=FACE[3],REF=1597173461,RECEIVER=[FACE[1],FACE[2]];
const LINKS=[...FACE.map((a,i)=>[a,FACE[(i+1)%6]]),[DONOR,REF]];
const OWNERS=[...FACE,REF];

// Three colour singles at FACE[0], FACE[5] and REF balance a −e stock at the donor. The prepared field satisfies
// Gauss's comparison at every owner and circulates nowhere, so face steps leave it unchanged until a comparison
// writes a seam. With balanced=false the field starts at zero and the readings are changes from the preparation.
function facePrep({donor=DOUBLE,colours=[RED,GREEN,BLUE],balanced=true,stocks:given}={}){
  const field=new ElectricField(LINKS,[FACE],balanced?[[FACE[5],DONOR,R(2)],[REF,DONOR,R(1)],[FACE[0],FACE[5],R(1)]]:[]);
  const face=[...field.faces.values()][0],gamma=circulation(field,face);
  for(const [k,s] of face.edges)field.seams.set(k,sub(field.seams.get(k),mul(R(s),div(gamma,R(6)))));
  const stocks=new Map(OWNERS.map(a=>[BigInt(a),VAC]));
  if(given)for(const [a,s] of given)stocks.set(BigInt(a),s);
  else{
    [FACE[0],FACE[5],REF].forEach((a,i)=>stocks.set(BigInt(a),colours[i]));
    stocks.set(BigInt(DONOR),donor);
  }
  return {field,stocks};
}
const cloneArm=arm=>({field:cloneField(arm.field),stocks:new Map(arm.stocks),amplitude:arm.amplitude??R(1)});
const gaussHolds=arm=>[...arm.stocks].every(([a,s])=>same(arm.field.enclosed([a]),R(thirds[s])));
const cut=(arm,owners)=>arm.field.enclosed(owners);
// Every signed branch of one native comparison, each on its own copy, with its exact probability.
function branches(kernel,arm,a,b,operation='repair'){
  const terms=materialTerms(kernel,operation,arm.stocks.get(BigInt(a)),arm.stocks.get(BigInt(b)));
  return terms.map((term,i)=>{const copy=cloneArm(arm);copy.field.compare(kernel,operation,copy.stocks,a,b,i);return {term,arm:copy,p:prob(term.amplitudeHalves)};});
}
// Booked exchanges along a route. The arm carries the product of the declared amplitudes of its exchanges.
function book(kernel,arm,route){
  for(let i=1;i<route.length;i++){
    const [t]=materialTerms(kernel,'exchange',arm.stocks.get(BigInt(route[i-1])),arm.stocks.get(BigInt(route[i])));
    arm.amplitude=mul(arm.amplitude??R(1),R(t.amplitudeHalves,2));
    arm.field.compare(kernel,'exchange',arm.stocks,route[i-1],route[i],0);
  }
  return arm;
}
const birthArm=(kernel,branch,options)=>{
  const arm=facePrep(options);
  const term=materialTerms(kernel,'repair',arm.stocks.get(BigInt(DONOR)),VAC).findIndex(t=>t.right===branch);
  need(term>=0,'The registered birth outcome is unavailable.');
  arm.field.compare(kernel,'repair',arm.stocks,DONOR,TARGET,term);
  return arm;
};

// ---------- Patch charts ----------
const key=(a,b)=>a<b?a+'_'+b:b+'_'+a;
export function patchChart(camera,centre,radius){
  const byId=new Map(camera.cells.map(c=>[c.offset,c]));
  need(byId.has(centre),'The patch centre lies outside the camera.');
  const dist=new Map([[centre,0]]),order=[centre];
  for(let i=0;i<order.length;i++){
    const u=order[i],d=dist.get(u);if(d===radius)continue;
    for(const p of byId.get(u).neighbors)if(p.enrolled&&p.verified&&byId.has(p.offset)&&!dist.has(p.offset)){dist.set(p.offset,d+1);order.push(p.offset);}
  }
  const inside=new Set(order),seams=[];
  for(const u of order)for(const p of byId.get(u).neighbors)if(p.enrolled&&p.verified&&inside.has(p.offset)&&u<p.offset)seams.push([u,p.offset]);
  const wired=new Set(seams.map(([a,b])=>key(a,b))),seamOf=new Map(seams.map(([a,b],i)=>[key(a,b),i]));
  const next=u=>byId.get(u).neighbors.map(p=>p.offset).filter(v=>inside.has(v)&&wired.has(key(u,v)));
  // The hexagons of the native wiring inside the patch: every simple cycle of six gateways, enrolled or not.
  const near=u=>byId.get(u).neighbors.map(p=>p.offset).filter(v=>inside.has(v));
  const hexagons=[],seen=new Set();
  for(const start of [...order].sort((a,b)=>a-b)){
    const path=[start];
    const walk=u=>{for(const v of near(u)){
      if(v===start&&path.length===6){const k=[...path].sort((a,b)=>a-b).join(',');if(!seen.has(k)){seen.add(k);hexagons.push([...path]);}}
      else if(path.length<6&&v>start&&!path.includes(v)){path.push(v);walk(v);path.pop();}
    }};
    walk(start);
  }
  // Orient the hexagons alike: two hexagons that share a gateway cross it in opposite directions.
  const byEdge=new Map();
  hexagons.forEach((h,i)=>h.forEach((a,j)=>{const k=key(a,h[(j+1)%6]);if(!byEdge.has(k))byEdge.set(k,[]);byEdge.get(k).push(i);}));
  const flipped=new Array(hexagons.length).fill(null),directed=(i,a,b)=>{const h=hexagons[i],j=h.indexOf(a),forward=h[(j+1)%6]===b;return flipped[i]?!forward:forward;};
  for(let i=0;i<hexagons.length;i++){
    if(flipped[i]!==null)continue;flipped[i]=false;const queue=[i];
    while(queue.length){const x=queue.shift(),h=hexagons[x];
      h.forEach((a,j)=>{const b=h[(j+1)%6];for(const y of byEdge.get(key(a,b)))if(y!==x){
        const wanted=!directed(x,a,b);
        if(flipped[y]===null){flipped[y]=false;flipped[y]=directed(y,a,b)!==wanted;queue.push(y);}
        else need(directed(y,a,b)===wanted,'The hexagons cannot be oriented alike.');
      }});
    }
  }
  // A face of the enrolled wiring is a set of hexagons joined across abstained gateways. A face that reaches an
  // abstained gateway with no second hexagon in the patch is open and is left out. Its loop is the sum of the
  // oriented loops of its hexagons, in which every gateway between two of them cancels.
  const root=hexagons.map((_,i)=>i),find=i=>root[i]===i?i:(root[i]=find(root[i]));
  const open=new Set();
  for(const [k,list] of byEdge){if(wired.has(k))continue;if(list.length<2)list.forEach(i=>open.add(i));else root[find(list[0])]=find(list[1]);}
  const groups=new Map();hexagons.forEach((_,i)=>{const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(i);});
  const faces=[];
  for(const members of groups.values()){
    if(members.some(i=>open.has(i)))continue;
    const sum=new Map();
    for(const i of members){const h=hexagons[i];h.forEach((a,j)=>{const b=h[(j+1)%6],k=key(a,b);if(!wired.has(k))return;
      const forward=directed(i,a,b),sign=(forward?a<b:b<a)?1:-1;sum.set(k,(sum.get(k)??0)+sign);});}
    const loop=[...sum].filter(([,v])=>v!==0).map(([k,v])=>{need(Math.abs(v)===1,'A seam enters a face twice.');return [seamOf.get(k),v];});
    if(loop.length)faces.push({loop,hexagons:members.map(i=>hexagons[i])});
  }
  const neighbours=new Map(order.map(u=>[u,next(u)]));
  const rim=new Set(order.filter(u=>dist.get(u)===radius));
  return {centre,radius,owners:order,dist,seams,faces,neighbours,rim,hexagons:hexagons.length};
}

export class PatchField{
  constructor(chart){
    this.chart=chart;this.index=new Map(chart.seams.map(([a,b],i)=>[key(a,b),i]));
    this.E=new Float64Array(chart.seams.length);this.B=new Float64Array(chart.faces.length);
    this.loops=chart.faces.map(f=>f.loop);
  }
  clone(){const c=new PatchField(this.chart);c.E.set(this.E);c.B.set(this.B);return c;}
  read(a,b){const i=this.index.get(key(a,b));need(i!=null,'Missing seam '+a+'/'+b);return a<b?this.E[i]:-this.E[i];}
  add(a,b,x){const i=this.index.get(key(a,b));need(i!=null,'Missing seam '+a+'/'+b);this.E[i]+=a<b?x:-x;}
  enclosed(region){
    const inside=region instanceof Set?region:new Set(region);let s=0;
    this.chart.seams.forEach(([a,b],i)=>{if(inside.has(a)!==inside.has(b))s+=inside.has(a)?this.E[i]:-this.E[i];});
    return s;
  }
  step(h=1/3){
    need(Number.isFinite(h) && h*h*couplingBound(this.chart)<4,'The face step lacks a strict stability bound on this chart.');
    this.loops.forEach((loop,f)=>{let c=0;for(const [i,s] of loop)c+=s*this.E[i];this.B[f]-=h*c;});
    this.loops.forEach((loop,f)=>{for(const [i,s] of loop)this.E[i]+=s*h*this.B[f];});
  }
  budget(){let s=0;for(const x of this.E)s+=x*x;return s/18;}
  // The budget of the part that face steps move: the projection of E on the face loops, by conjugate gradients
  // on the face coupling. The rest has no circulation on any face and stays where it is.
  moving(){
    const loops=this.loops,n=loops.length,DT=b=>{const E=new Float64Array(this.E.length);loops.forEach((l,f)=>{for(const [i,s] of l)E[i]+=s*b[f];});return E;};
    const D=E=>Float64Array.from(loops,l=>l.reduce((c,[i,s])=>c+s*E[i],0));
    const Dsource=D(this.E);
    let x=new Float64Array(n),r=Float64Array.from(Dsource),p=Float64Array.from(r),rr=r.reduce((s,v)=>s+v*v,0);
    for(let k=0;k<20*n&&rr>1e-28;k++){
      const Ap=D(DT(p)),alpha=rr/p.reduce((s,v,i)=>s+v*Ap[i],0);
      for(let i=0;i<n;i++){x[i]+=alpha*p[i];r[i]-=alpha*Ap[i];}
      const next=r.reduce((s,v)=>s+v*v,0);for(let i=0;i<n;i++)p[i]=r[i]+next/rr*p[i];rr=next;
    }
    need(D(DT(x)).every((v,i)=>Math.abs(v-Dsource[i])<1e-10),'The face projection did not reproduce the circulation.');
    return DT(x).reduce((s,v)=>s+v*v,0)/18;
  }
}
// For any positive weights w, max_i (|G|w)_i / w_i bounds the spectral radius of
// G = D Dᵀ. Every iterate gives an upper bound, including when the uniform seed
// is orthogonal to a mode of G. Small integer weights keep the row sums exact.
function couplingBound(chart){
  if(chart.couplingBound!==undefined)return chart.couplingBound;
  const incident=chart.seams.map(()=>[]);
  chart.faces.forEach(({loop},f)=>{for(const [edge,sign] of loop)incident[edge].push([f,sign]);});
  const rows=chart.faces.map(({loop})=>{
    const row=new Map();
    for(const [edge,a] of loop)for(const [f,b] of incident[edge])row.set(f,(row.get(f)??0)+a*b);
    return Array.from(row,([f,entry])=>[f,Math.abs(entry)]);
  });
  let weights=rows.map(()=>1),bound=rows.length?Infinity:0;
  for(let step=0;step<8 && rows.length;step++){
    const next=rows.map(row=>row.reduce((sum,[f,value])=>sum+value*weights[f],0));
    if(!next.every(Number.isSafeInteger))break;
    bound=Math.min(bound,Math.max(...next.map((v,i)=>v/weights[i])));
    weights=next.map(v=>Math.max(1,v));
  }
  chart.couplingBound=bound;
  return bound;
}
// The settled field of point charges (thirds of e) with the rim held at zero potential.
function settled(chart,charges){
  const free=chart.owners.filter(u=>!chart.rim.has(u)),at=new Map(free.map((u,i)=>[u,i]));
  const q=new Float64Array(free.length);for(const [u,c] of charges){need(at.has(u),'A charge sits on the grounded rim.');q[at.get(u)]+=c;}
  const L=x=>free.map((u,i)=>{let s=0;for(const v of chart.neighbours.get(u)){s+=x[i]-(at.has(v)?x[at.get(v)]:0);}return s;});
  // Conjugate gradients on the grounded Laplacian.
  let x=new Float64Array(free.length),r=Float64Array.from(q),p=Float64Array.from(r),rr=r.reduce((s,v)=>s+v*v,0);
  for(let k=0;k<20*free.length&&rr>1e-30;k++){
    const Ap=L(p),alpha=rr/p.reduce((s,v,i)=>s+v*Ap[i],0);
    for(let i=0;i<x.length;i++){x[i]+=alpha*p[i];r[i]-=alpha*Ap[i];}
    const next=r.reduce((s,v)=>s+v*v,0);for(let i=0;i<p.length;i++)p[i]=r[i]+next/rr*p[i];rr=next;
  }
  need(L(x).every((value,i)=>Math.abs(value-q[i])<1e-10),'The grounded field did not reproduce the prepared charges.');
  const phi=u=>at.has(u)?x[at.get(u)]:0,field=new PatchField(chart);
  chart.seams.forEach(([a,b],i)=>{field.E[i]=phi(a)-phi(b);});
  field.phi=phi;
  return field;
}
const ball=(chart,r,centre=chart.centre)=>new Set(chart.owners.filter(u=>hops(chart,centre,u)<=r));
function hops(chart,from,to){
  if(from===chart.centre)return chart.dist.get(to);
  const dist=new Map([[from,0]]),queue=[from];
  for(let i=0;i<queue.length;i++){const u=queue[i];if(u===to)return dist.get(u);for(const v of chart.neighbours.get(u))if(!dist.has(v)){dist.set(v,dist.get(u)+1);queue.push(v);}}
  return Infinity;
}
// A shortest enrolled route from one owner to the first owner at a given distance, avoiding some owners.
function route(chart,from,length,avoid=[]){
  const prev=new Map([[from,null]]),dist=new Map([[from,0]]),queue=[from],blocked=new Set(avoid);
  for(let i=0;i<queue.length;i++){
    const u=queue[i];
    if(dist.get(u)===length){const path=[];for(let x=u;x!=null;x=prev.get(x))path.unshift(x);return path;}
    for(const v of [...chart.neighbours.get(u)].sort((a,b)=>a-b))if(!dist.has(v)&&!blocked.has(v)&&!chart.rim.has(v)){dist.set(v,dist.get(u)+1);prev.set(v,u);queue.push(v);}
  }
  throw Error('No enrolled route of that length.');
}
// A shortest enrolled route between two owners that avoids some owners.
function between(chart,from,to,avoid=[]){
  const prev=new Map([[from,null]]),queue=[from],blocked=new Set(avoid);
  for(let i=0;i<queue.length;i++){const u=queue[i];if(u===to){const path=[];for(let x=u;x!=null;x=prev.get(x))path.unshift(x);return path;}
    for(const v of [...chart.neighbours.get(u)].sort((a,b)=>a-b))if(!prev.has(v)&&!blocked.has(v)){prev.set(v,u);queue.push(v);}}
  throw Error('No second enrolled route.');
}
// The lines of a patch chart: cos of the phase per face step of each normal mode, from the face coupling D D^T.
function lines(chart,h=1/3){
  const n=chart.faces.length,face=chart.faces.map(f=>new Map(f.loop));
  const M=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>{let s=0;for(const [k,v] of face[i]){const w=face[j].get(k);if(w)s+=v*w;}return s;}));
  // Cyclic Jacobi rotations on the symmetric face coupling.
  for(let sweep=0;sweep<60;sweep++){
    let off=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)off+=M[i][j]**2;if(off<1e-22)break;
    for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){
      if(Math.abs(M[p][q])<1e-300)continue;
      const t0=(M[q][q]-M[p][p])/(2*M[p][q]),t=Math.sign(t0||1)/(Math.abs(t0)+Math.sqrt(1+t0*t0)),c=1/Math.sqrt(1+t*t),s=t*c;
      for(let k=0;k<n;k++){const a=M[k][p],b=M[k][q];M[k][p]=c*a-s*b;M[k][q]=s*a+c*b;}
      for(let k=0;k<n;k++){const a=M[p][k],b=M[q][k];M[p][k]=c*a-s*b;M[q][k]=s*a+c*b;}
    }
  }
  return M.map((row,i)=>1-h*h*row[i]/2).sort((a,b)=>b-a);
}

// ---------- Archived births of the face cut ----------
export function archivedBirths(camera){
  const byId=new Map(camera.cells.map(c=>[c.offset,c]));
  const complete=new Set(camera.cells.filter(c=>c.neighbors.every(p=>p.verified||!p.enrolled)).map(c=>c.offset));
  const incident=new Map(camera.cells.map(c=>[c.offset,[]]));
  for(const g of camera.gateways){incident.get(g.a).push(g);incident.get(g.b).push(g);}
  return camera.gateways.filter(g=>g.strict&&complete.has(g.a)&&complete.has(g.b)).map(g=>{
    const loads=g.receipts.map(w=>w&3);
    need(loads[0]+loads[1]===2&&loads.includes(2)&&[0,3,-3].includes(g.outward),'A registered birth lacks its two load readings or its electric record.');
    const aDouble=loads[0]===2,chargedAtA=aDouble?g.outward===0:g.outward===-3;
    const charged=chargedAtA?g.a:g.b,neutral=chargedAtA?g.b:g.a,double=aDouble?g.a:g.b;
    const later=incident.get(charged).filter(x=>x!==g&&x.rank!=null&&x.rank>g.rank).map(x=>{
      const word=x.receipts[x.a===charged?0:1];
      return {gate:x,quiet:(word>>4)===0&&(word&3)===1&&x.outward===0};
    });
    // The settled charge of each home is a separate archived record, in thirds of e.
    return {gate:g,charged,neutral,double,later,chargedOnDoubleSide:charged===double,settled:[byId.get(charged).electric[6],byId.get(neutral).electric[6]]};
  });
}

// ---------- Rows ----------
const h3=R(1,3);
const orderedOutcomes=list=>[...list.entries()].sort(([a],[b])=>a<b?-1:1);

// Registered exchange-unit contact meter on a sharp stock and electric word.
// The signed exchange has an overlap only if it restores both stocks and flux.
function contactMean(kernel,left,right){
  const load=stock=>stock===VAC?0:stock===DOUBLE?2:1;
  const [t]=materialTerms(kernel,'exchange',left,right);
  const overlap=t.left===left&&t.right===right&&t.changeThirds===0?t.amplitudeHalves/2:0;
  return 8*(load(left)-load(right))**2+(1-overlap)/2;
}

function row1(kernel){
  const prep=facePrep();
  need(gaussHolds(prep),'The balanced preparation fails Gauss’s comparison.');
  const outcomes=new Map();let fractional=0,gauss=0;
  const sharp=[];
  for(const b of branches(kernel,prep,DONOR,TARGET)){
    const pair=[cut(b.arm,[DONOR]),cut(b.arm,[TARGET])];
    if(pair.some(x=>x.d!==1n||x.n%3n!==0n))fractional++;
    if(gaussHolds(b.arm))gauss++;
    const k=inE(pair[0])+' / '+inE(pair[1]);
    outcomes.set(k,add(outcomes.get(k)??ZERO,b.p));
    if(!sharp.some(s=>s.k===k))sharp.push({k,arm:b.arm});
  }
  let moved=0,steady=true;
  for(const s of sharp){
    const arm=cloneArm(s.arm),start=new Map(arm.field.seams);
    for(let i=0;i<6;i++){arm.field.step(h3);if(!gaussHolds(arm))steady=false;}
    moved=Math.max(moved,[...arm.field.seams].filter(([k,v])=>!same(v,start.get(k))).length);
  }
  need(steady,'A face step changed a cut reading.');
  const half=cloneArm(prep);addFlux(half.field,DONOR,TARGET,R(3,2));
  return [
    {title:'Prepare a balanced birth',activeOffsets:OWNERS,
      description:'A fresh copy of the enrolled face of the rank-10 birth. The donor holds a double of charge −e and the target is vacant. Three colour singles of +e/3 at the reference owners balance it. The prepared field satisfies Gauss’s comparison at every owner and circulates nowhere. Each observer reads a closed cut around its own home.',
      rows:[['Cut around the donor',inE(cut(prep,[DONOR]))],['Cut around the target',inE(cut(prep,[TARGET]))],
        ['Cut around the three reference owners',inE(cut(prep,[FACE[0],FACE[5],REF]))],['Cut around all seven owners',inE(cut(prep,OWNERS))],
        ['Owners whose cut equals their stock','7 of 7']]},
    {title:'Read both cuts after the birth',activeOffsets:[DONOR,TARGET],
      description:'The native strict repair of the double and the vacancy has four signed branches. Each pair of cut readings is listed with its exact probability. No branch leaves part of the unit at each owner.',
      rows:[...orderedOutcomes(outcomes).map(([k,p])=>['Donor / target cuts '+k,'probability '+frac(p)]),
        ['Branches with a fractional cut reading',fractional+' of 4'],['Branches on which every cut equals its stock',gauss+' of 4']]},
    {title:'Let the field move for six face steps',activeOffsets:FACE,
      description:'The prepared field circulates nowhere. On the outcome that moves the charge, the birth writes the seam and the declared face step then moves the readings around the face. The cut readings do not change on either outcome, because a face step keeps Gauss’s comparison.',
      rows:[['Seams whose reading changed, outcome that moves the charge',moved+' of 7'],['Donor and target cuts after each step','Unchanged on both outcomes']]},
    {title:'Control: deposit half the current',activeOffsets:[DONOR,TARGET],
      description:'A commissioned write puts half a unit of current on the birth seam of a fresh copy, without a material change. Both observers then read half a unit, so the cut readers resolve a fraction where one is written.',
      rows:[['Donor / target cuts',inE(cut(half,[DONOR]))+' / '+inE(cut(half,[TARGET]))],
        ['Gauss’s comparison at donor and target',gaussHolds(half)?'Holds':'Fails: the flux disagrees with both stocks']]},
    {title:'What the replay leaves open',activeOffsets:[DONOR,TARGET],
      description:'The whole unit holds on every branch of this preparation. OpenWave also asks that topology fix the unit, which these readings do not test.',
      rows:[['Whole-unit readings on every branch','Yes'],['Topological origin of the unit','Not tested']]},
  ];
}

function row2(kernel,{camera}){
  const births=archivedBirths(camera),homes=births.map(b=>b.charged);
  const later=births.flatMap(b=>b.later),quiet=later.filter(x=>x.quiet).length;
  const charged=births.filter(b=>b.settled[0]===-3).length,neutral=births.filter(b=>b.settled[1]===0).length;
  const near=patchChart(camera,DONOR,6),far=patchChart(camera,DONOR,12);
  const single=chart=>settled(chart,[[DONOR,-3]]);
  const a=single(near),b=single(far);
  const anchor=births.find(x=>x.gate.a===TARGET&&x.gate.b===DONOR);
  need(anchor?.settled[0]===-3&&anchor.later.some(x=>x.quiet),'Missing retained rank-10 charge.');
  const pairChart=patchChart(camera,anchor.charged,18);
  const eligible=births.filter(x=>x.settled[0]===-3&&x.later.some(t=>t.quiet)&&
    pairChart.dist.get(x.charged)>=8&&pairChart.dist.get(x.charged)<=10);
  eligible.sort((x,y)=>x.gate.rank-y.gate.rank||x.charged-y.charged);
  need(eligible.length,'Missing second retained charge on the pair chart.');
  const second=eligible[0],pair=[anchor.charged,second.charged];
  const weigh=owners=>settled(pairChart,owners.map(u=>[u,-3])).budget();
  const empty=weigh([]),one=weigh([pair[0]])-empty,two=weigh([pair[1]])-empty,both=weigh(pair)-empty;
  const contactBudget=owners=>{
    const active=new Set(owners);
    return pairChart.seams.reduce((total,[u,v])=>total+
      contactMean(kernel,active.has(u)?LOWER:VAC,active.has(v)?LOWER:VAC)-contactMean(kernel,VAC,VAC),0);
  };
  const adjacent=anchor.neutral;
  const terms=['repair','exchange','withhold'].flatMap(op=>Array.from({length:49},(_,i)=>materialTerms(kernel,op,Math.floor(i/7),i%7))).flat();
  return [
    {title:'Find the charged single of each birth',activeOffsets:homes,
      description:'Each complete strict birth in the face cut leaves one single of charge −e. The two endpoints’ reciprocal load and flux receipts name its home. The archived settled charge of each owner is a separate record: it reads −e at that home and zero at the partner.',
      rows:[['Complete births in this cut',String(births.length)],['Charged homes whose settled charge reads −e',charged+' of '+births.length],['Partners whose settled charge reads 0',neutral+' of '+births.length]]},
    {title:'Read the later contacts at each home',activeOffsets:homes,
      description:'Every later service at a charged home is read at both ends. The archive records each one as quiet: one load at home and no charge moved. These decoded receipts test consistency with the native quiet rule.',
      rows:[['Charged homes with a later contact',String(births.filter(b=>b.later.length).length)+' of '+births.length],['Later contacts at the charged homes',String(later.length)],['Quiet, one load, zero flux',quiet+' of '+later.length]]},
    {title:'Weigh the field of the same single',activeOffsets:[...near.rim,DONOR],
      description:'The settled field of one −e single at the donor, compensated by a grounded rim 6 or 12 gateways away. The field budget changes with the place of the compensating charge, so it is no rest energy of the single.',
      rows:[['Field budget, rim at 6 gateways',fixed(a.budget(),3)],['Field budget, rim at 12 gateways',fixed(b.budget(),3)]]},
    {title:'Compare the same homes on a material meter',activeOffsets:[...pair,adjacent],
      description:'Prepare fresh copies at the two archive-tagged charge sites. Adjacent owners compare their squared load difference and the odd outcome of a signed exchange against an all-vacant copy. Use the registered weights eight and one. Moving the second prepared tag beside the first changes how many contacts contribute.',
      rows:[['First · second · both, exchange units',[contactBudget([pair[0]]),contactBudget([pair[1]]),contactBudget(pair)].map(v=>fixed(v,1)).join(' · ')],
        ['Two adjacent tags, exchange units',fixed(contactBudget([pair[0],adjacent]),1)],
        ['Both separated after adding one unit per occupied stock',fixed(contactBudget(pair)+2,1)+' exchange units'],
        ['Single after the same change',fixed(contactBudget([pair[0]])+1,1)+' exchange units']]},
    {title:'Weigh two recorded charge sites together',activeOffsets:pair,
      description:'Use the homes of two separately formed charges with later quiet receipts. Prepare their measured charges on one grounded patch with the rim 18 gateways from the first home. The same electrical meter reads blank, each charge alone, then both together. The unit is the sum of squared seam readings divided by 18.',
      rows:[['Recorded homes',pair.join(' · ')],['Enrolled gateway distance',String(pairChart.dist.get(pair[1]))],
        ['Empty · first alone · second alone',[empty,one,two].map(x=>fixed(x,6)).join(' · ')],
        ['Together · sum of separate budgets',[both,one+two].map(x=>fixed(x,6)).join(' · ')] ]},
    {title:'Test the single-charge anchor',activeOffsets:pair,
      description:'Assign the first field excess 511 keV and keep that scale for the second site and the joint reading. The grounded patch gives a positive electrical interaction. In any fixed linear combination of the two meters and the occupied count, exact pair additivity forces the electrical coefficient to zero. Every energy offset per stock still passes.',
      rows:[['Second alone on the first calibration',fixed(511*two/one,1)+' keV'],
        ['Two independent 511 keV masses would give','1022 keV'],
        ['Joint electrical reading on the first calibration',fixed(511*both/one,1)+' keV'],
        ['Interaction above separate budgets',fixed(both-one-two,6)+' field units']]},
    {title:'What a rest-energy reading needs',activeOffsets:[DONOR],
      description:'The native material-term interface returns stocks, signed amplitudes, collars and flux. A calibrated energy is absent from that interface, so an energy per load needs a separately calibrated meter. The row asks for one anchor at 511 keV and a second quantity it predicts.',
      rows:[['Native terms read',String(terms.length)],['Terms with an energy entry',String(terms.filter(t=>Object.hasOwn(t,'energy')).length)],['Rest energy of the charged single','Unmeasured']]},
  ];
}

// The receiver's beat after a birth: readings, their differences and the exact ratio that fixes the beat.
function beat(kernel,h,steps){
  // The receiver's own reading at the preparation is its reference. The neutral birth writes no seam and is the control.
  const base=facePrep().field.read(...RECEIVER);
  const charged=birthArm(kernel,LOWER),neutral=birthArm(kernel,UPPER);
  const x=[],y=[];
  for(let n=0;n<=steps;n++){
    x.push(sub(charged.field.read(...RECEIVER),base));y.push(sub(neutral.field.read(...RECEIVER),base));
    for(const arm of [charged,neutral])arm.field.step(h);
  }
  const d=x.slice(1).map((v,i)=>sub(v,x[i]));
  need(d.every(v=>v.n!==0n),'A receiver difference vanished.');
  const ratios=d.slice(1,-1).map((v,i)=>div(add(d[i],d[i+2]),v));
  need(ratios.every(r=>same(r,ratios[0])),'The receiver differences do not follow one recurrence.');
  return {x,y,ratio:ratios[0]};
}
function row3(kernel){
  const a=beat(kernel,h3,13),b=beat(kernel,R(1,6),13);
  const period=c=>(2*Math.PI/Math.acos(real(c))).toFixed(2);
  const ca=div(a.ratio,R(2)),cb=div(b.ratio,R(2));
  return [
    {title:'Prepare a charged and a neutral birth',activeOffsets:[DONOR,TARGET,...RECEIVER],
      description:'Two fresh copies of the settled balanced face: a birth whose target receives the charged single and one whose target receives the neutral single. Nothing drives the field after the birth.',
      rows:[['Birth seam',DONOR+' → '+TARGET],['Receiver seam',RECEIVER.join(' → ')],['Drive after the birth','None']]},
    {title:'Read the receiver at each face step',activeOffsets:RECEIVER,
      description:'The change of the receiver seam from the receiver’s own reading at the preparation, in thirds of e. When the charged product moves to the target it starts a beat without a drive. The other branch writes no seam and the receiver reads no change.',
      rows:[['Charged birth, steps 0 to 7',a.x.slice(0,8).map(v=>fixed(real(v),3)).join(' · ')],
        ['Neutral birth, steps 0 to 13',a.y.every(v=>v.n===0n)?'0 at every step':a.y.map(v=>fixed(real(v),3)).join(' · ')]]},
    {title:'Measure the beat from the readings',activeOffsets:RECEIVER,
      description:'Successive changes d of the receiver reading obey one exact recurrence, (d₍ₙ₊₁₎ + d₍ₙ₋₁₎)/dₙ = 2 cos θ. The receiver reads cos θ from its own records.',
      rows:[['(d₍ₙ₊₁₎ + d₍ₙ₋₁₎)/dₙ at every step',frac(a.ratio)],['cos θ',frac(ca)],['Beat period',period(ca)+' face steps']]},
    {title:'Change the declared face step',activeOffsets:RECEIVER,
      description:'The same charged birth with the face step halved from 1/3 to 1/6. The beat keeps one exact recurrence, at a rate set by the step. The beat is the chart’s rhythm, not a rate fixed by the charge’s rest energy.',
      rows:[['(d₍ₙ₊₁₎ + d₍ₙ₋₁₎)/dₙ with step 1/6',frac(b.ratio)],['cos θ',frac(cb)],['Beat period',period(cb)+' face steps']]},
    {title:'What a de Broglie clock needs',activeOffsets:[TARGET],
      description:'OpenWave asks for a self-starting internal frequency ω = mc²/ℏ of the particle. That needs an independent energy reading of the same excitation and a calibrated clock. A face step is no clock reading.',
      rows:[['Independent rest energy of the charge','Unmeasured'],['Clock calibration of a face step','None']]},
  ];
}

function row4(kernel,{camera}){
  const births=archivedBirths(camera),later=births.flatMap(b=>b.later),quiet=later.filter(x=>x.quiet).length;
  const fresh=Array.from({length:7},(_,s)=>materialTerms(kernel,'repair',LOWER,s)).filter(t=>t.length===1&&t[0].left===LOWER&&t[0].changeThirds===0).length;
  const moved=book(kernel,facePrep({donor:LOWER}),[DONOR,TARGET]);
  const signs=Object.fromEntries(['joint','reversed','unread'].map(m=>[m,birthSigns(kernel,DOUBLE,VAC,m)]));
  const pct=r=>[r.X,r.Y,r.Z].map(v=>Math.round(100*v)+'%').join(' / ');
  return [
    {title:'Find each charge at its recorded home',activeOffsets:births.map(b=>b.charged),
      description:'Every complete strict birth of the face cut leaves a −e single at a home fixed by the two endpoints’ receipts. All later services at those homes are read at both ends. The archive records each one as quiet.',
      rows:[['Complete births',String(births.length)],['Charged homes with a later contact',String(births.filter(b=>b.later.length).length)+' of '+births.length],['Later contacts at the charged homes',String(later.length)],['Quiet, one load, zero flux',quiet+' of '+later.length]]},
    {title:'Release the single beside every stock',activeOffsets:[DONOR,...LINKS.filter(l=>l.includes(DONOR)).map(l=>l[0]===DONOR?l[1]:l[0])],
      description:'A fresh −e single at the donor meets each of the seven stocks in an ordinary repair. Every comparison leaves it at home with its cut unchanged. A booked exchange with a vacancy, the positive control, moves it and both cuts show the move.',
      rows:[['Ordinary repairs that keep the single at home',fresh+' of 7'],['After the booked exchange, donor / target cuts',inE(cut(moved,[DONOR]))+' / '+inE(cut(moved,[TARGET]))]]},
    {title:'Read the pair phase at a fresh birth',activeOffsets:[DONOR,TARGET],
      description:'Exact detector probabilities at a fresh birth. The joint matter–link reader finds opposite signs on all three weak axes. Reversing the relative sign or leaving the electric link unread changes the readings, so the reader resolves the phase.',
      rows:[['Opposite signs on X / Y / Z, joint reader',pct(signs.joint)],['Relative sign reversed',pct(signs.reversed)],['Electric link left unread',pct(signs.unread)]]},
    {title:'What a lifetime needs',activeOffsets:[DONOR],
      description:'Persistence holds through every ordinary contact read here. A free lifetime needs a calibrated clock of a named observer, and service ranks only order the contacts.',
      rows:[['Persistence under ordinary contacts','Holds'],['Lifetime on a calibrated clock','Unmeasured']]},
  ];
}

function row5(kernel){
  const arm=birthArm(kernel,LOWER),settledArm=cloneArm(arm);
  const face=[...settledArm.field.faces.values()][0],gamma=circulation(settledArm.field,face);
  for(const [k,s] of face.edges)settledArm.field.seams.set(k,sub(settledArm.field.seams.get(k),mul(R(s),div(gamma,R(6)))));
  const start=circulation(arm.field,face);
  const B=[],S=[];
  for(let n=1;n<=48;n++){
    arm.field.step(h3);settledArm.field.step(h3);
    B.push(magnetic(arm.field));S.push(magnetic(settledArm.field));
  }
  need(S.every(v=>v.n===0n),'The settled charge produced a magnetic reading.');
  // On one face the step acts on the circulation Γ and the register B alone: B −= hΓ, then Γ += 6hB. Longer waits
  // run that map in floating point, checked against the exact readings of the first 48 steps.
  let b=0,g=real(start),sum=0,largest=0;const h=1/3;
  for(let n=1;n<=10000;n++){
    b-=h*g;g+=6*h*b;sum+=b;largest=Math.max(largest,Math.abs(sum));
    if(n<=48)need(Math.abs(b-real(B[n-1]))<1e-9,'The circulation map departs from the exact face step.');
  }
  return [
    {title:'Prepare a fresh charged birth',activeOffsets:[DONOR,TARGET],
      description:'The settled balanced face after the birth that puts the −e single at the target. The face’s magnetic register starts at zero. Each owner of the face reads it as the change of its own seam reading per face step, divided by the step.',
      rows:[['Charged single','At the target, at rest'],['Magnetic register at the start','0']]},
    {title:'Read the magnetic signal',activeOffsets:FACE,
      description:'The birth wrote the seam it crossed. The current around the face then makes a magnetic reading that swings back and forth without a drive. Readings at face steps 1 to 6, in the field chart’s units.',
      rows:[['Steps 1 to 6',B.slice(0,6).map(v=>fixed(real(v),3)).join(' · ')]]},
    {title:'Add it up over a long wait',activeOffsets:FACE,
      description:'Over 10,000 sampled face steps the receiver measures the running sum and mean below. On this one face the recurrence has two distinct unit-modulus roots and no constant mode, so its long-run mean vanishes. The swing carries no steady moment.',
      rows:[['Largest running sum over 10,000 face steps',fixed(largest,3)],['Mean over 10,000 face steps',fixed(sum/10000,4)]]},
    {title:'Control: a charge in its settled field',activeOffsets:FACE,
      description:'The same charges with the circulating part of the field removed, which leaves every cut reading unchanged. The magnetic register stays at zero for 48 face steps: a resting charge with its settled field shows no magnetic moment here.',
      rows:[['Magnetic readings over 48 face steps','0 at every step'],['Cut readings','Unchanged by the removal']]},
    {title:'What OpenWave asks next',activeOffsets:[TARGET],
      description:'A static dipole from internal circulation, g ≈ 2 and a Larmor response need a two-valued spatial record of the resting charge and a timed precession. Neither is read here.',
      rows:[['Steady dipole of a resting charge','Not seen'],['g and Larmor response','Unmeasured']]},
  ];
}

// The overlap of the fresh birth pair with itself after a booked exchange of the two partners.
function pairSwap(kernel){
  const before=materialTerms(kernel,'repair',DOUBLE,VAC).map(t=>({k:[t.left,t.right,t.changeThirds,t.coin,t.collar].join(','),a:t.amplitudeHalves/2}));
  const after=materialTerms(kernel,'repair',DOUBLE,VAC).map(t=>{
    const [x]=materialTerms(kernel,'exchange',t.left,t.right);
    return {k:[x.left,x.right,t.changeThirds+x.changeThirds,t.coin,t.collar].join(','),a:t.amplitudeHalves/2*x.amplitudeHalves/2};
  });
  let o=0;for(const u of before)for(const v of after)if(u.k===v.k)o+=u.a*v.a;
  return o;
}
function row6(kernel){
  const terms=materialTerms(kernel,'repair',DOUBLE,VAC),opposite=terms.filter(t=>(t.left===UPPER&&t.right===LOWER)||(t.left===LOWER&&t.right===UPPER)).length;
  const signs=Object.fromEntries(['joint','unread'].map(m=>[m,birthSigns(kernel,DOUBLE,VAC,m)]));
  const pct=r=>[r.X,r.Y,r.Z].map(v=>Math.round(100*v)+'%').join(' / ');
  const swap=pairSwap(kernel);
  return [
    {title:'Read the two partners of a birth',activeOffsets:[DONOR,TARGET],
      description:'At a fresh strict birth one partner holds the upper and the other the lower weak single on every branch. Along this internal axis the two observers always read opposite values.',
      rows:[['Branches with opposite weak readings',opposite+' of '+terms.length]]},
    {title:'Turn the reading axis',activeOffsets:[DONOR,TARGET],
      description:'Exact probabilities of opposite signs along the X, Y and Z weak axes. The joint reader of both partners and their electric link finds opposite signs on all three. Without the link the X and Y readings fall to chance.',
      rows:[['Opposite on X / Y / Z, joint reader',pct(signs.joint)],['Electric link left unread',pct(signs.unread)]]},
    {title:'Exchange the two partners',activeOffsets:[DONOR,TARGET],
      description:'One booked exchange swaps the partners and moves the charge back across the seam. The pair returns with a minus sign: the two weak values enter with opposite amplitudes. That sign belongs to the internal pair and is no spatial rotation.',
      rows:[['Overlap of the swapped pair with the original',num(swap)]]},
    {title:'What spin ℏ/2 needs',activeOffsets:[DONOR,TARGET],
      description:'OpenWave asks for angular momentum ℏ/2 carried by the field of the electron. That needs a calibrated angular-momentum reading of the same charged excitation under a spatial rotation. These readings use internal weak axes.',
      rows:[['Spatial angular momentum of the charge','Unmeasured'],['Field-carried share','Unmeasured']]},
  ];
}

// Interference of two arms: bright probability (1 + overlap)/2 for equal-weight arms with real amplitudes.
function armsOverlap(a,b){
  const sameStocks=[...a.stocks].every(([k,v])=>b.stocks.get(k)===v),sameField=[...a.field.seams].every(([k,v])=>same(v,b.field.seams.get(k)));
  return sameStocks&&sameField?mul(a.amplitude??R(1),b.amplitude??R(1)):ZERO;
}
function halfTurnField(kernel,camera){
  const chart=patchChart(camera,DONOR,16);
  const gate=camera.gateways.find(g=>g.a===TARGET&&g.b===DONOR&&g.strict);
  need(gate&&chart.faces.some(f=>f.hexagons.length===1&&FACE.every(u=>f.hexagons[0].includes(u))),'Missing enrolled birth face.');
  const clearing=materialTerms(kernel,'repair',DOUBLE,VAC).find(t=>t.left===UPPER&&t.right===LOWER);
  const parked=materialTerms(kernel,'withhold',DOUBLE,VAC)[0];
  const field=new PatchField(chart);
  // Subtract the withheld copy of the same balanced input. The field update is linear.
  field.add(DONOR,TARGET,clearing.changeThirds-parked.changeThirds);
  const values=f=>FACE.map((a,i)=>f.read(a,FACE[(i+1)%6]));
  const mismatch=(xs,shift)=>Math.max(...xs.map((v,i)=>Math.abs(v-xs[(i+shift)%6])));
  // Commission two stationary sources with the same inventory. A marked
  // three-valent home at potential -1 has charge -3 and each neighbour +1.
  const remote=chart.owners.filter(u=>chart.dist.get(u)===10&&chart.neighbours.get(u).length===3).sort((a,b)=>a-b)[0];
  const reference=other=>{
    const marks=[FACE[0],other],charges=marks.flatMap(u=>[[u,-3],...chart.neighbours.get(u).map(v=>[v,1])]);
    need(charges.length===8&&new Set(charges.map(([u])=>u)).size===8,'Control sources overlap or lack a third gateway.');
    const f=new PatchField(chart),phi=u=>marks.includes(u)?-1:0;
    for(const [u,v] of chart.seams)f.add(u,v,phi(u)-phi(v));
    need(charges.every(([u,q])=>f.enclosed([u])===q),'The directional control failed its enclosing cuts.');
    return f;
  };
  const polar=reference(remote),axis=reference(FACE[3]);
  let polarMinimum=Infinity,axisMaximum=0,axisOneMinimum=Infinity;
  const records=[];
  for(let step=0;step<=6;step++){
    const xs=values(field);
    records.push([mismatch(xs,3),mismatch(xs,1)]);
    polarMinimum=Math.min(polarMinimum,mismatch(values(polar),3));
    axisMaximum=Math.max(axisMaximum,mismatch(values(axis),3));
    axisOneMinimum=Math.min(axisOneMinimum,mismatch(values(axis),1));
    if(step<6)for(const f of [field,polar,axis])f.step();
  }
  // Count graph shells without treating a gateway count as an angle or a proper distance.
  const neighbourhoods=FACE.map(home=>{
    const seen=new Set([home]),sizes=[];
    let shell=[home];
    for(let depth=1;depth<=6;depth++){
      const next=[];
      for(const u of shell)for(const v of chart.neighbours.get(u)){
        if(!seen.has(v)){seen.add(v);next.push(v);}
      }
      sizes.push(next.length);shell=next;
    }
    return sizes.join(',');
  });
  const asymmetric=neighbourhoods.some((n,i)=>n!==neighbourhoods[(i+3)%6]);
  return {records,asymmetric,remote,polarMinimum,axisMaximum,axisOneMinimum};
}

function row7(kernel,{camera}){
  const pairAt=(x,y)=>facePrep({balanced:false,stocks:[[x,LOWER],[y,LOWER]]});
  const direct=book(kernel,pairAt(DONOR,TARGET),[DONOR,TARGET]),held=pairAt(DONOR,TARGET);
  const plate=cloneArm(direct);plate.amplitude=mul(plate.amplitude,R(-1));
  const o=armsOverlap(direct,held),planted=armsOverlap(plate,held);
  const around=pairAt(FACE[0],FACE[3]);
  book(kernel,around,[FACE[3],FACE[4],FACE[5]]);book(kernel,around,[FACE[0],FACE[1],FACE[2],FACE[3]]);book(kernel,around,[FACE[5],FACE[0]]);
  const heldAround=pairAt(FACE[0],FACE[3]),oa=armsOverlap(around,heldAround);
  const winding=circulation(around.field,[...around.field.faces.values()][0]);
  const turns=halfTurnField(kernel,camera);
  // Joint probability of a bright click and the retained branches. The held
  // arm has unit norm. Booked arms on the registered kernel also have unit norm.
  const bright=(arm,overlap)=>{
    const squared=mul(arm.amplitude,arm.amplitude);
    return frac(div(add(add(R(1),squared),mul(R(2),overlap)),R(4)));
  };
  return [
    {title:'Prepare two identical charges',activeOffsets:[DONOR,TARGET],
      description:'Two lower singles of charge −e on neighbouring owners of the face. An interferometer compares an arm in which a booked exchange swaps them with an arm in which the swap is withheld. Readings are changes from the preparation.',
      rows:[['Stocks','−e at '+DONOR+' and '+TARGET],['Arms','Booked swap · withheld']]},
    {title:'Compare the swapped and the held arm',activeOffsets:[DONOR,TARGET],
      description:'The swap returns the same stocks and moves no flux. The booked exchange supplies the swapped arm’s amplitude. The detector combines the two arms with equal input weights.',
      rows:[['Overlap of the two arms',frac(o)],['Bright probability',bright(direct,o)]]},
    {title:'Control: plant a sign',activeOffsets:[DONOR,TARGET],
      description:'A commissioned phase plate puts a minus sign on the swapped arm. The detector compares this output with the same exchange without the plate.',
      rows:[['Overlap with the planted sign',frac(planted)],['Bright probability',bright(plate,planted)]]},
    {title:'Swap around the face',activeOffsets:FACE,
      description:'Two −e singles on opposite owners trade places by booked steps around the face. The stocks return, but the field records the trip: every seam of the face carries one more unit in the same sense. The arms are distinguishable, so the fringe vanishes.',
      rows:[['Circulation left on the face',inE(winding)],['Overlap with the held arm',frac(oa)],['Bright probability',bright(around,oa)]]},
    {title:'Compare opposite seams after an ordinary birth',activeOffsets:FACE,
      description:'Six receivers compare signed, consistently oriented readings around the rank-10 birth face with a withheld copy. Three places around the circuit pairs opposite seams. A return requires all three pairs to agree while a one-place shift still changes a reading. This tests a pattern on six addressed seams. A physical rotation would also require a calibrated spatial frame.',
      rows:[['Opposite sites have different enrolled surroundings',turns.asymmetric?'Yes':'No'],
        ['Largest opposite mismatch, steps 0 through 6',turns.records.map(([v])=>fixed(v,3)).join(' · ')+' thirds of e'],
        ['Nonuniform half-turn returns at resolution 10⁻⁹',turns.records.filter(([a,b])=>a<=1e-9&&b>1e-9).length+' of '+turns.records.length]]},
    {title:'Check the directional reader',activeOffsets:[...FACE,turns.remote],
      description:'On two fresh copies prepare two negative charges, each balanced by three neighbouring colour charges, with a stationary electric field. Place the second negative charge either opposite the first on the ring or at a distant home. The same inventory and seven readings test whether the meter can resolve a persistent two-ended pattern.',
      rows:[['Smallest opposite mismatch, second charge distant',fixed(turns.polarMinimum,3)+' thirds of e'],
        ['Largest opposite mismatch, second charge opposite',fixed(turns.axisMaximum,3)+' thirds of e'],
        ['Smallest one-place mismatch, second charge opposite',fixed(turns.axisOneMinimum,3)+' thirds of e']]},
    {title:'Contrast: the weak pair',activeOffsets:[DONOR,TARGET],
      description:'Swapping the two partners of a fresh birth returns minus the pair, because the pair’s two weak values enter with opposite amplitudes. That is an internal sign of the pair. The −1 of exchanging two identical electrons is not read here.',
      rows:[['Weak pair after a partner swap',num(pairSwap(kernel))],['Identical charges after a swap',(direct.amplitude.n>0n?'+':'')+frac(direct.amplitude)]]},
  ];
}

function row8(kernel,{camera}){
  const chart=patchChart(camera,DONOR,12);
  // Relative to the reference (upper at the donor, lower at the target) the double reads −e and the vacancy +e.
  const control=settled(chart,[[DONOR,-3],[TARGET,3]]);
  const outcomes=materialTerms(kernel,'repair',DOUBLE,VAC);
  const clears=outcomes.filter(t=>t.left===UPPER&&t.right===LOWER),stays=outcomes.filter(t=>t.left===LOWER&&t.right===UPPER);
  need(clears.length&&stays.length,'The contact lacks one of its outcomes.');
  const pClear=clears.reduce((s,t)=>add(s,prob(t.amplitudeHalves)),ZERO),pStay=stays.reduce((s,t)=>add(s,prob(t.amplitudeHalves)),ZERO);
  // Each outcome writes the kernel's flux change on the contact seam.
  const cleared=control.clone();cleared.add(DONOR,TARGET,clears[0].changeThirds);
  const persisted=control.clone();persisted.add(DONOR,TARGET,stays[0].changeThirds);
  const withheld=control.clone();
  const ref=f=>[fixed(f.enclosed([DONOR])/3,6),fixed(f.enclosed([TARGET])/3,6)].map(s=>s+' e').join(' / ');
  const cutsAfter=ref(cleared),moves=cleared.moving(),holds=cleared.budget()-moves;
  const rimCharge=[...chart.rim].reduce((s,u)=>s+Math.abs(cleared.enclosed([u])),0);
  const above=persisted.budget()-withheld.budget();
  const far=chart.seams.filter(([a,b])=>Math.min(chart.dist.get(a),chart.dist.get(b))===6).sort((x,y)=>x[0]-y[0]||x[1]-y[1])[0];
  const read=[],dark=[];let first=null;
  for(let n=0;n<=12;n++){
    const c=cleared.read(...far)-withheld.read(...far),p=persisted.read(...far)-withheld.read(...far);
    read.push(c);dark.push(p);if(first==null&&c!==0)first=n;
    for(const f of [cleared,persisted,withheld])f.step(1/3);
  }
  need(first!=null,'The clearing wave never reached the receiver.');
  // Exact single-face comparison on a second, absolutely balanced preparation.
  // The magnetic word is zero at the instant of service, so the full field
  // energy there is exactly sum(E²)/18 in the chosen field units.
  const fieldEnergy=f=>div([...f.seams.values()].reduce((total,x)=>add(total,mul(x,x)),ZERO),R(18));
  const circulationTrial=k=>{
    const prep=facePrep();
    for(let i=0;i<FACE.length;i++)addFlux(prep.field,FACE[i],FACE[(i+1)%6],R(-3*k));
    need(gaussHolds(prep),'Circulation changed an enclosing source charge.');
    const incoming=prep.field.read(DONOR,TARGET);
    const results=branches(kernel,prep,DONOR,TARGET);
    const matter=results.map(({term:t,p})=>[t.left,t.right,t.coin,t.collar,frac(p)].join(',')).sort().join('|');
    const compare=upper=>{
      const group=results.filter(b=>b.term.left===upper);
      const deltas=group.map(branch=>{
        const delta=sub(fieldEnergy(branch.arm.field),fieldEnergy(prep.field));
        const j=R(branch.term.changeThirds);
        const local=div(mul(j,add(incoming,div(j,R(2)))),R(9));
        need(same(local,delta),'The seam work differs from the independently summed field budgets.');
        return delta;
      });
      need(deltas.length>0&&deltas.every(d=>same(d,deltas[0])),'The field change differs across the collar readings.');
      return {delta:deltas[0],p:group.reduce((p,b)=>add(p,b.p),ZERO)};
    };
    const clear=compare(UPPER),stay=compare(LOWER);
    const mean=add(mul(clear.delta,clear.p),mul(stay.delta,stay.p));
    return {clear:clear.delta,stay:stay.delta,mean,opening:fieldEnergy(prep.field),matter};
  };
  const work=[-1,0,1].map(circulationTrial),wide=[-5,5].map(circulationTrial);
  need(same(wide[0].opening,wide[1].opening),'The two held circulations have unequal opening energy.');
  need([...work,...wide].every(x=>x.matter===work[0].matter),'The sharp material or collar distributions differ.');
  return [
    {title:'Prepare a conjugate pair',activeOffsets:[DONOR,TARGET],
      description:'The reference holds an upper single at the donor and a lower single at the target. Replacing them by a double and a vacancy makes the donor read −e and the target +e relative to that reference. Their settled field on a patch of 12 gateways with a grounded rim is prepared.',
      rows:[['Donor / target cuts, relative to the reference',ref(control)],['Patch',count(chart.owners.length,'owner','owners')+' · '+count(chart.faces.length,'face','faces')]]},
    {title:'Let the two defects meet',activeOffsets:[DONOR,TARGET],
      description:'One native strict repair joins them, and each outcome writes the kernel’s flux change on their seam. On one sharp outcome both cuts return to the reference: the opposite charges clear. On the other both deviations persist.',
      rows:[['Both cuts clear','probability '+frac(pClear)],['Both deviations persist','probability '+frac(pStay)],['Cuts after clearing',cutsAfter]]},
    {title:'Read a receiver six gateways away',activeOffsets:far,
      description:'A remote seam minus the withheld control, at face steps 0 to 12. On the clearing outcome a wave arrives. The peak includes all 12 steps on this finite patch. On the persisting outcome the field stays settled and the receiver reads zero at every step.',
      rows:[['Clearing outcome, first nonzero reading','Face step '+first],['Clearing outcome, peak on this finite patch',fixed(Math.max(...read.map(Math.abs)),4)+' thirds of e'],
        ['Persisting outcome',dark.every(v=>v===0)?'0 at every step':'Nonzero']]},
    {title:'Weigh what leaves',activeOffsets:[DONOR,TARGET],
      description:'After clearing, no cut inside the rim encloses charge. The part of the field that circulates around the faces is what face steps spread over the patch to the receivers. The remaining component has zero circulation on the enrolled faces. The grounded rim carries residual charges.',
      rows:[['Field budget that face steps move',fixed(moves,4)],['Field budget outside the moving component',fixed(holds,4)],['Charge on the rim owners, summed without sign',fixed(rimCharge,3)+' thirds of e'],
        ['Field budget above the settled field, persisting outcome',fixed(above,4)]]},
    {title:'Reverse the incoming circulation',activeOffsets:FACE,
      description:'On the balanced six-edge face, repeat the same strict contact with a negative, zero or positive unit of incoming circulation per edge. The two material outcomes carry the same probabilities on all three preparations. Every seam is read just before and after contact. The written current times the mean of its two local flux readings independently predicts the change in the full electric budget.',
      rows:[['Material contact loss, clearing · persisting',[clears[0],stays[0]].map(t=>fixed(contactMean(kernel,DOUBLE,VAC)-contactMean(kernel,t.left,t.right),1)).join(' · ')+' exchange units'],
        ['Clearing outcome, field change for the three inputs',work.map(x=>frac(x.clear)).join(' · ')+' field units'],
        ['Persisting outcome, same inputs',work.map(x=>frac(x.stay)).join(' · ')+' field units'],
        ['Held changes minus zero-circulation prediction',[work[0],work[2]].map(x=>frac(sub(x.clear,work[1].clear))).join(' · ')+' field units']]},
    {title:'Can a finite work store pay the difference?',activeOffsets:FACE,
      description:'Repeat with opposite five-unit circulations of equal opening energy. Include all four strict branches on each copy, with their kernel probabilities. The material readings agree across the two ensembles. A separate store starting at the same reading and confined to a four-field-unit span can change their mean final readings by at most four. The example tests an isolated store on that stated scale.',
      rows:[['Mean field change, negative · positive input',wide.map(x=>frac(x.mean)).join(' · ')+' field units'],
        ['Minimum required span of a single compensating store',frac(sub(wide[1].mean,wide[0].mean))+' field units'],
        ['Available span in the comparison','4 field units']]},
    {title:'What the row still needs',activeOffsets:[DONOR,TARGET],
      description:'A reference that the law itself selects. The two opposite charges exist against one chosen reference. Against the other choice the same contact reads the creation of a pair, and on the charge table of the law one charge stays or crosses. Then one energy ledger that weighs the pair’s rest energy and the outgoing field on a common calibration, identified species, and photon counts with the positronium channels.',
      rows:[['Reference selected by the law','Open'],['Common matter–field energy calibration','Open'],['Photon count','Unmeasured']]},
  ];
}

function row10(kernel,{camera}){
  const chart=patchChart(camera,DONOR,10),path=route(chart,TARGET,6,[DONOR]);
  const terms=materialTerms(kernel,'repair',DOUBLE,VAC),neutral=terms.filter(t=>[t.left,t.right].filter(s=>s===UPPER).length===1).length;
  const births=archivedBirths(camera);
  // Carry the neutral single along the route by booked exchanges and read the receiver at each distance.
  const stocks=new Map(path.map(a=>[a,VAC]));stocks.set(path[0],UPPER);
  const arrivals=[],flux=[],chance=[];let amplitude=R(1);
  for(let i=1;i<path.length;i++){
    const [t]=materialTerms(kernel,'exchange',stocks.get(path[i-1]),stocks.get(path[i]));
    stocks.set(path[i-1],t.left);stocks.set(path[i],t.right);arrivals.push(t.right);flux.push(t.changeThirds);
    amplitude=mul(amplitude,R(t.amplitudeHalves,2));chance.push(t.right===UPPER?mul(amplitude,amplitude):ZERO);
  }
  const alphabet=[...stockName.keys()].filter(s=>s!==VAC&&thirds[s]===0).map(s=>stockName[s]);
  return [
    {title:'Find the neutral product of each birth',activeOffsets:births.map(b=>b.neutral),
      description:'Every strict birth gives one neutral single beside the charged one. The neutral reads charge zero and one load.',
      rows:[['Births whose neutral partner’s settled charge reads 0',births.filter(b=>b.settled[1]===0).length+' of '+births.length],['Kernel branches with exactly one neutral',neutral+' of '+terms.length]]},
    {title:'Carry the neutral away',activeOffsets:path,
      description:'Booked exchanges carry the neutral single six gateways from the birth. At each owner the receiver reads its stock. The field records nothing, because the neutral carries no charge.',
      rows:[['Label read at gateways 1 to 6',arrivals.map(s=>stockName[s].replace(/ weak single$/,'')).join(' · ')],
        ['Probability of the starting label',chance.every(c=>same(c,R(1)))?'1 at every distance':chance.map(frac).join(' · ')],
        ['Seam changes along the route',flux.every(f=>f===0)?'0 at every step':flux.map(num).join(' · ')]]},
    {title:'Count the neutral labels',activeOffsets:[TARGET],
      description:'The native stock alphabet has one occupied neutral level. Flavour oscillation needs three neutral labels whose detection probabilities change with distance. The papers place the family label on the cell’s three-fold port band, a separately commissioned register.',
      rows:[['Occupied neutral levels in the alphabet',String(alphabet.length)+' ('+alphabet.join(', ')+')'],['Oscillation with distance','None on this alphabet'],['PMNS angles','Unmeasured']]},
  ];
}

function row11(kernel,{camera}){
  const births=archivedBirths(camera),terms=materialTerms(kernel,'repair',DOUBLE,VAC);
  const charged=terms.map(t=>t.left===LOWER?t.left:t.right===LOWER?t.right:null);
  const collars=[...new Set(terms.map(t=>t.collar))].sort((a,b)=>a-b);
  const gates=LINKS.filter(l=>l.includes(DONOR)).map(l=>l[0]===DONOR?l[1]:l[0]);
  const byId=new Map(camera.cells.map(c=>[c.offset,c])),home=byId.get(DONOR);
  const deliveries=gates.map(g=>{
    const arm=facePrep({balanced:false,stocks:[[DONOR,LOWER]]});book(kernel,arm,[DONOR,g]);
    const p=home.neighbors.find(x=>x.offset===g),far=byId.get(g);
    return {g,cut:cut(arm,[g]),moved:arm.field.read(DONOR,g),via:'slot '+p.slot+', port '+home.mouths[p.slot]+' → '+g+' slot '+p.reverse_slot+', port '+far.mouths[p.reverse_slot]};
  });
  return [
    {title:'Read the charged product of each birth',activeOffsets:births.map(b=>b.charged),
      description:'Every complete strict birth of the face cut leaves its −e at one home. The kernel gives the same charged stock on every branch.',
      rows:[['Births whose charged home’s settled charge reads −e',births.filter(b=>b.settled[0]===-3).length+' of '+births.length],['Charged stock on every branch',charged.every(s=>s===LOWER)?'Lower weak single, −e':'Varies'],['Collar values',collars.join(', ')+' (the orientation of the birth)']]},
    {title:'Deliver it through three gateways',activeOffsets:[DONOR,...gates],
      description:'A fresh −e single leaves the donor through each of its three gateway slots in one booked exchange. Each receiver reads the same whole charge and the crossed seam the same transfer. The three arrivals differ only in the slot and material port they use.',
      rows:deliveries.map(d=>['Through '+d.via,inE(d.cut)+' arrives · seam change '+frac(d.moved)+' thirds of e'])},
    {title:'What three charged leptons need',activeOffsets:[DONOR],
      description:'This replay checks charge. An electron, a muon and a tau would all give the same result. The native alphabet gives one negatively charged single, and no native record fixes a rest energy. A separate 32-owner Level 202 survey found eight overlapping six-site candidates with one weak centre. Two internal doublets are distinguishable on booked transport. On a separate five-site apparatus a small exchange can lower two of three steady work readings by mixing their tags. Two circuits reproduce the rounded ratio for clicks. Independent calibration keeps all three labels in agreement across 36 cable orders. Reversing a loop interchanges two of the measured costs, and the charge remains at its starting position during free field evolution. A separate balanced tree has three sharp electric readings at fixed labels. Their middle fraction is 1/3. On a separate seven-position relay, all 108 on/off settings with exactly three paired energy lines give equal gaps. The laboratory middle fraction is about 5.92%. OpenWave still needs exactly three charged-lepton minima with masses in the ratio 1 : 207 : 3477 on one scale.',
      rows:[['Negative single levels in the alphabet','1'],['Mass ratios','Unmeasured']]},
  ];
}

function row12(kernel){
  const prep=()=>facePrep({donor:LOWER});
  const base=prep();need(gaussHolds(base),'The colour preparation fails Gauss’s comparison.');
  const carry=(arm,steps)=>{book(kernel,arm,[FACE[0],FACE[1],FACE[2]]);for(let i=0;i<steps;i++)arm.field.step(h3);return arm;};
  const moved=carry(prep(),0),spread=cloneArm(moved);
  const swapped=carry(facePrep({donor:LOWER,colours:[GREEN,RED,BLUE]}),0);
  let identical=true;
  for(let step=0;step<=6;step++){
    if(step){spread.field.step(h3);swapped.field.step(h3);}
    if(![...spread.field.seams].every(([k,v])=>same(v,swapped.field.seams.get(k))))identical=false;
  }
  const trail=[[FACE[0],FACE[1]],[FACE[1],FACE[2]]].map(([a,b])=>frac(sub(moved.field.read(b,a),base.field.read(b,a))));
  const live=f=>[...f.seams].filter(([k,v])=>!same(v,base.field.seams.get(k))).length;
  return [
    {title:'Read three colour charges',activeOffsets:[FACE[0],FACE[5],REF,DONOR],
      description:'Three colour singles balance a −e single on the enrolled face. Each observer’s closed cut reads its own home. A single colour reads a third of the unit. Together they read one whole unit.',
      rows:[['Cut around one colour',inE(cut(base,[FACE[0]]))],['Cut around the three colours',inE(cut(base,[FACE[0],FACE[5],REF]))],['Cut around all four stocks',inE(cut(base,[FACE[0],FACE[5],REF,DONOR]))]]},
    {title:'Carry one colour two gateways',activeOffsets:[FACE[0],FACE[1],FACE[2]],
      description:'Booked exchanges move the red single along the face. Its cut reads a third at the new home. Each seam it crossed changed by one third from its reading at the preparation.',
      rows:[['Cut around the carried colour',inE(cut(moved,[FACE[2]]))],['Cut around the two left behind',inE(cut(moved,[FACE[5],REF]))],['Change of the two crossed seams, read from the side of the colour',trail.join(' · ')+' thirds of e']]},
    {title:'Let the field spread',activeOffsets:FACE,
      description:'Six face steps spread the trail over the face. The cut around the colour still reads one third: the fraction is Gauss’s reading of the enclosed charge and needs no string along the route.',
      rows:[['Seams changed from the preparation, after the carry / six face steps later',live(moved.field)+' / '+live(spread.field)],['Cut around the carried colour',inE(cut(spread,[FACE[2]]))]]},
    {title:'Control: change the colour',activeOffsets:[FACE[0],FACE[5]],
      description:'The same route carries a green instead of a red single. Every seam reading agrees at every step, so the electric records do not depend on the colour label.',
      rows:[['Seam readings of the red and the green arm',identical?'Identical on all 7 seams':'Different']]},
    {title:'What the row asks next',activeOffsets:[FACE[2]],
      description:'Fractional charge as a reading holds. OpenWave describes it as partial winding of a quark string. A string sustained by the law’s own repair and selected without a booked route remains open.',
      rows:[['Third of a unit on a closed cut','Read'],['Localized string','Not established']]},
  ];
}

// Three colour singles on a connected trio around the donor, alone or with a lower single beside them.
const TRIO=[REF,DONOR,TARGET];
function groupEnergy(chart,group){return settled(chart,group).budget();}
function row13(kernel,{camera}){
  const chart=patchChart(camera,DONOR,10);
  const carried=c=>-materialTerms(kernel,'exchange',c,VAC)[0].changeThirds;
  const colours=[RED,GREEN,BLUE];
  const together=TRIO.map((a,i)=>[a,carried(colours[i])]);
  const apart=[REF,route(chart,DONOR,4,[REF,TARGET]).at(-1),route(chart,TARGET,4,[DONOR,REF]).at(-1)].map((a,i)=>[a,carried(colours[i])]);
  need(new Set(apart.map(([a])=>a)).size===3,'The spread tags coincide.');
  const gaps=[[0,1],[0,2],[1,2]].map(([i,j])=>hops(chart,apart[i][0],apart[j][0]));
  const eTogether=groupEnergy(chart,together),eApart=groupEnergy(chart,apart);
  const contacts=[];
  for(const a of TRIO)for(const b of chart.neighbours.get(a))if(a<b||!TRIO.includes(b))contacts.push([a,b]);
  const stock=a=>a===REF?RED:a===DONOR?GREEN:a===TARGET?BLUE:VAC;
  const kept=contacts.filter(([a,b])=>{const t=materialTerms(kernel,'repair',stock(a),stock(b));return t.length===1&&t[0].left===stock(a)&&t[0].right===stock(b)&&t[0].changeThirds===0;}).length;
  // The charge a tag carries is the flux that one booked exchange of it writes, read from the kernel.
  const self=group=>group.reduce((sum,one)=>sum+groupEnergy(chart,[one]),0);
  const group=colours=>settled(chart,TRIO.map((a,i)=>[a,carried(colours[i])]));
  const rgb=group([RED,GREEN,BLUE]),rrr=group([RED,RED,RED]);
  return [
    {title:'Read three colour tags as one unit',activeOffsets:TRIO,
      description:'Red, green and blue singles on three connected owners of the face cut, settled on a patch of 10 gateways with a grounded rim. Each tag reads a third of the unit and the group a whole unit.',
      rows:[['Cut around one tag',fixed(rgb.enclosed([DONOR])/3,6)+' e'],['Cut around the group',fixed(rgb.enclosed(TRIO)/3,6)+' e']]},
    {title:'Test the group under ordinary contacts',activeOffsets:TRIO,
      description:'Every ordinary repair between the tags and with their vacant neighbours leaves all stocks in place. The law’s own process holds the group where it was prepared.',
      rows:[['Contacts that keep every tag',kept+' of '+contacts.length]]},
    {title:'Weigh the group electrically',activeOffsets:[...TRIO,...apart.map(([a])=>a)],
      description:'The settled field budget of the three tags together and spread apart. Compare each configuration with its own three isolated tags to remove the change in individual rim energies. These static budgets compare the two preparations.',
      rows:[['Gateways between the spread tags',gaps.join(' · ')],['Field budget, together',fixed(eTogether,4)],['Field budget, spread apart',fixed(eApart,4)],['Together minus apart',fixed(eTogether-eApart,4)],['Interaction budget, together · spread',fixed(eTogether-self(together),4)+' · '+fixed(eApart-self(apart),4)]]},
    {title:'Compare an all-red group',activeOffsets:TRIO,
      description:'One booked exchange of a red, a green or a blue single writes the same flux, so each colour carries the same charge. Three red tags in the same places then give every electric reading of the red, green and blue group: the field gives the same response to these two product preparations. A placed red–green–blue word alone does not prepare the antisymmetric three-colour singlet.',
      rows:[['Flux of one exchange, red · green · blue',[RED,GREEN,BLUE].map(c=>num(-carried(c))).join(' · ')+' thirds of e'],['Seams that differ between the two groups',String(rgb.E.reduce((n,v,i)=>n+(v!==rrr.E[i]),0))]]},
    {title:'Where the binding comes from',activeOffsets:TRIO,
      description:'On a separately commissioned material meter in the row’s research record, two tagged three-constituent groups read below their breakup thresholds, and an all-red control also binds. Identifying a proton or neutron, and showing that colour selects the binding, remain open.',
      rows:[['Binding on the material meter','In the research record'],['Identified proton or neutron','Open']]},
  ];
}

// A charged group of three colour tags and a neutral group with a lower single beside them.
function nucleonGroups(camera){
  const chart=patchChart(camera,DONOR,10);
  const charged=TRIO.map(a=>[a,1]),neutral=[...TRIO.map(a=>[a,1]),[FACE[5],-3]];
  return {chart,charged,neutral,eC:groupEnergy(chart,charged),eN:groupEnergy(chart,neutral)};
}
function row14(kernel,{camera}){
  const {chart,charged,neutral,eC,eN}=nucleonGroups(camera);
  const inner=settled(chart,[[DONOR,-3],[REF,1],[TARGET,1],[FACE[5],1]]);
  const outer=settled(chart,neutral);
  return [
    {title:'Prepare a charged and a neutral group',activeOffsets:[...TRIO,FACE[5]],
      description:'Three colour tags read +e. Adding a −e single beside them makes a neutral group. Both are settled on the same patch with a grounded rim.',
      rows:[['Charged group',fixed(settled(chart,charged).enclosed(TRIO)/3,6)+' e · 3 stocks'],['Neutral group',fixed(outer.enclosed([...TRIO,FACE[5]])/3,6)+' e · 4 stocks']]},
    {title:'Compare their field budgets',activeOffsets:[...TRIO,FACE[5]],
      description:'The neutral group reads the smaller field budget. It also holds one more stock, so this comparison does not order two rest energies.',
      rows:[['Charged group',fixed(eC,4)],['Neutral group',fixed(eN,4)]]},
    {title:'Read the charge profile of the neutral group',activeOffsets:[DONOR],
      description:'The cut around the central owner reads a positive third when a colour sits there and −e when the −e single does. The sign of the core is set by where the preparation puts the stocks.',
      rows:[['Centre cut, colour at the centre',fixed(outer.enclosed([DONOR])/3,6)+' e'],['Centre cut, −e single at the centre',fixed(inner.enclosed([DONOR])/3,6)+' e']]},
    profileStage(kernel),
    {title:'What the ordering needs',activeOffsets:TRIO,
      description:'In separate nine-site checks, resolving each charge can reverse a moment and the centre choice changes the inner sign. Neutral groups have larger field fluctuations on both layouts, but their total work changes order. Separation at high exchange score costs extra field work. A ten-place guide lets observers use the same position meter for recoil and charge. Among 1,208 equally short routes, 33 reverse the inertia ordering and 517 reverse the inner charge. Physical rest energies and ranges remain open.',
      rows:[['Mass ordering','Unmeasured'],['Charge profile of an identified neutron','Unmeasured']]},
  ];
}

function row15(kernel,{camera}){
  const {eC,eN}=nucleonGroups(camera),zero=Number((eC-eN).toFixed(4));
  return [
    {title:'Read two groups on one meter',activeOffsets:[...TRIO,FACE[5]],
      description:'The settled field budgets of the charged and the neutral group of row 14.',
      rows:[['Charged group',fixed(eC,4)],['Neutral group',fixed(eN,4)]]},
    {title:'Add a common energy per stock',activeOffsets:[...TRIO,FACE[5]],
      description:'An unmeasured energy ε per stock adds 3ε to the charged and 4ε to the neutral group. Their difference vanishes at ε = '+fixed(zero,4)+' and changes sign beyond it, so absolute masses need one independent standard.',
      rows:[['Charged minus neutral, ε = 0',fixed(eC-eN,4)],['Charged minus neutral, ε = 1',fixed(eC-eN-1,4)]]},
    {title:'What two predicted masses need',activeOffsets:TRIO,
      description:'OpenWave asks for 938.3 and 939.6 MeV from the field with no fit per species. That needs identified nucleons and one energy anchor fixed without either of them.',
      rows:[['Energy standard independent of both groups','None'],['Absolute masses','Unmeasured']]},
  ];
}

function row16(kernel,{camera}){
  const chart=patchChart(camera,DONOR,12);
  const charged=TRIO.map(a=>[a,1]);
  const neutralNear=[[FACE[5],-3],[FACE[0],1],[FACE[1],1],[FACE[2],1]];
  const together=groupEnergy(chart,[...charged,...neutralNear]),alone=[groupEnergy(chart,charged),groupEnergy(chart,neutralNear)];
  const bind=eps=>(together+7*eps)-(alone[0]+3*eps)-(alone[1]+4*eps);
  return [
    {title:'Bring two groups together',activeOffsets:[...TRIO,...neutralNear.map(([a])=>a)],
      description:'The charged three-tag group and a neutral four-stock group side by side, settled on one patch. Each group is also settled alone in the same place, giving the sum of two isolated preparation budgets.',
      rows:[['Field budget, together',fixed(together,4)],['Field budget, each group alone',alone.map(v=>fixed(v,4)).join(' + ')]]},
    {title:'Cancel the common offset',activeOffsets:[...TRIO,...neutralNear.map(([a])=>a)],
      description:'The pair and its separated parts hold the same seven stocks, so an energy per stock cancels from the difference. The difference is the same for every offset.',
      rows:[['Pair minus parts, ε = 0',fixed(bind(0),4)],['Pair minus parts, ε = 5',fixed(bind(5),4)]]},
    mixedPairStage(kernel,contactMean),
    {title:'What a deuteron needs',activeOffsets:TRIO,
      description:'An identified proton and neutron, a bound compound below its separated threshold on a calibrated meter, and a quadrupole reading with independently oriented probes. None of these is read here.',
      rows:[['Identified proton–neutron pair','Open'],['Quadrupole moment','Unmeasured']]},
  ];
}

function row17(kernel,{camera}){
  const chart=patchChart(camera,DONOR,10),line=route(chart,REF,3,[TARGET]);
  const single=groupEnergy(chart,[[line[0],1]]);
  const binding=[1,2,3,4].map(n=>{const group=line.slice(0,n).map(a=>[a,1]);const each=line.slice(0,n).reduce((s,a)=>s+groupEnergy(chart,[[a,1]]),0);return groupEnergy(chart,group)-each;});
  const small=patchChart(camera,DONOR,3),bare=lines(small);
  return [
    {title:'Build groups of one to four tags',activeOffsets:line,
      description:'Like colour tags in a row of connected owners, settled on a patch with a grounded rim. Each group is compared with the same tags settled one at a time.',
      rows:binding.map((b,i)=>['Group of '+(i+1)+', field budget above separate tags',fixed(b,4)])},
    {title:'Read the lines of the chart',activeOffsets:small.owners,
      description:'The normal-mode calculation on this small patch gives the allowed values of cos θ per face step. Modes can share a frequency, and a receiver can be insensitive to a mode. The face step does not read the stocks, so placing a group changes none of these lines.',
      rows:[['Modes of the 3-gateway patch',count(bare.length,'mode','modes')],['Highest and lowest cos θ',fixed(bare[0],4)+' · '+fixed(bare.at(-1),4)],['Inputs of the face step','Seam and face registers only']]},
    {title:'What nuclear structure needs',activeOffsets:line,
      description:'The electric budget alone repels like tags in groups of two to four. Binding curves, levels and halo lifetimes need identified nuclei, a material energy meter and a calibrated clock.',
      rows:[['Single tag field budget',fixed(single,4)],['Identified nuclei','Open']]},
  ];
}

function row18(kernel){
  const ops=['repair','exchange','withhold'];let total=0,converting=[],relabels=0;
  const inventory=(a,b)=>[a,b].sort().join(',');
  for(const op of ops)for(let a=0;a<7;a++)for(let b=0;b<7;b++){
    total++;
    for(const t of materialTerms(kernel,op,a,b)){
      if(inventory(t.left,t.right)!==inventory(a,b)){converting.push([op,a,b,t.left,t.right]);}
      const colours=s=>[s].filter(x=>x>=RED&&x<=BLUE);
      if([...colours(t.left),...colours(t.right)].sort().join()!==[...colours(a),...colours(b)].sort().join())relabels++;
    }
  }
  const kinds=[...new Set(converting.map(([,a,b,l,r])=>stockName[Math.max(a,b)]+' + '+stockName[Math.min(a,b)]+' → '+stockName[Math.min(l,r)]+' + '+stockName[Math.max(l,r)]))];
  return [
    {title:'List what a receiver can read',activeOffsets:[FACE[0],FACE[5],REF,DONOR],
      description:'A receiver reads a stock’s level and charge. The three colour levels read +e/3 each, the upper weak single 0, the lower weak single and the double −e.',
      rows:[['Levels','7'],['Charges in units of e','0, 1/3, 1/3, 1/3, 0, −1, −1']]},
    {title:'Run every native comparison',activeOffsets:[DONOR,TARGET],
      description:'All three operations on all 49 ordered pairs of stocks. Only the strict repair changes which levels are present, and no operation turns one colour level into another. The alphabet carries no label that separates a strange from a down flavour.',
      rows:[['Comparisons run',String(total)],['Comparisons that change the levels present',String(new Set(converting.map(c=>c.slice(0,3).join())).size)],['The conversion',kinds.join('; ')],['Terms that change a colour level',String(relabels)]]},
    {title:'What a strange decay needs',activeOffsets:[DONOR],
      description:'Identified pion and kaon states and a record of Λ⁰ → p + π⁻ that accounts for the parent and the products on one comparison. A record that separates a strange from a down flavour comes first.',
      rows:[['Record separating strange from down','None'],['Strange decay','Unrecorded']]},
  ];
}

function row19(kernel,{camera}){
  const joint=birthSigns(kernel,DOUBLE,VAC,'joint'),flipped=birthSigns(kernel,DOUBLE,VAC,'reversed');
  // An unread random sign on one member mixes the formed pair with its reversed copy in equal weight.
  const mixed={X:(joint.X+flipped.X)/2,Y:(joint.Y+flipped.Y)/2,Z:(joint.Z+flipped.Z)/2};
  const pct=r=>[r.X,r.Y,r.Z].map(v=>Math.round(100*v)+'%').join(' / ');
  // Each member alone: the probability of each of its stocks over the branches, with the scrambled member's sign
  // applied to its amplitudes. A sign never changes a probability.
  const terms=materialTerms(kernel,'repair',DOUBLE,VAC);
  const alone=(side,scrambled)=>[UPPER,LOWER].map(level=>terms.filter(t=>t[side]===level)
    .reduce((s,t)=>{const a=R(t.amplitudeHalves*(scrambled&&t.left===UPPER?-1:1),2);return add(s,mul(a,a));},ZERO));
  const shown=side=>{
    const formed=alone(side,false),flipped=alone(side,true);
    const scrambled=formed.map((p,i)=>div(add(p,flipped[i]),R(2)));
    return [formed,scrambled].map(v=>v.map(frac).join(' · ')).join(' / ');
  };
  const budgets=[LOWER,UPPER].map(s=>budget(birthArm(kernel,s).field));
  return [
    {title:'Form a pair and scramble a copy',activeOffsets:[DONOR,TARGET],
      description:'Two fresh births on the balanced face. In the second an unread random sign is applied to one member. It writes no seam and moves no stock.',
      rows:[['Arms','Formed · scrambled']]},
    {title:'Read each member alone',activeOffsets:[DONOR,TARGET],
      description:'The probability that each member holds the upper or the lower weak single, in the formed and the scrambled arm. The scramble is a sign, so each member alone reads the same probabilities in both arms, and the seams read the same.',
      rows:[['Donor upper · lower, formed / scrambled',shown('left')],['Target upper · lower, formed / scrambled',shown('right')]]},
    {title:'Read the pair jointly',activeOffsets:[DONOR,TARGET],
      description:'The joint reader of both members and their electric link separates the arms. The shared record is a correlation that the separate readings miss.',
      rows:[['Opposite on X / Y / Z, formed',pct(joint)],['Opposite on X / Y / Z, scrambled',pct(mixed)]]},
    {title:'Weigh both arms',activeOffsets:FACE,
      description:'The scramble writes no seam, so each sharp outcome has the same field budget in both arms. The field budget does not separate the arms. It is no reading of the overlap records of OPH’s particle-free account.',
      rows:[['Field budget, charged / neutral outcome',budgets.map(b=>fixed(b,4)).join(' / ')]]},
    fieldEnergyStage(settled),
    modularGuards(kernel,camera),
    reconstructionChargeStage(),
    galaxyPopulation(),
    {title:'What the test asks',activeOffsets:[DONOR,TARGET],
      description:'OpenWave asks for a stable neutral massive state, or for the excess gravity of galaxies from the model’s own source with amount and profile never fitted. OPH answers the second half: the extra gravity that observers infer from motion and light comes from overlap records at the ordinary coupling. This replay measures the shared record and checks the signed source against the exterior receiver. The proper-area calibration and the unfitted source distribution remain open.',
      rows:[['Excess gravity from shared records','Open'],['Neutral partner of a strict birth, not offered as dark matter','No part of the answer']]},
  ];
}

function row20(kernel,{camera}){
  const chart=patchChart(camera,DONOR,14),f=settled(chart,[[DONOR,-3]]);
  const shells=new Map();for(const u of chart.owners){const d=chart.dist.get(u);if(d>0&&d<chart.radius){if(!shells.has(d))shells.set(d,[]);shells.get(d).push(f.phi(u));}}
  const V=[...shells].map(([r,v])=>[r,v.reduce((s,x)=>s+x,0)/v.length]).sort((a,b)=>a[0]-b[0]);
  const at=r=>{const v=V.find(([x])=>x===r);need(v,'Shell '+r+' is missing.');return v;};
  const fit=(g,[r1,v1],[r2,v2])=>{const a=(v1-v2)/(g(r1)-g(r2)),b=v1-a*g(r1);return r=>a*g(r)+b;};
  const inv=fit(r=>1/r,at(2),at(5)),log=fit(Math.log,at(2),at(5));
  const near=[1,3,4].map(at),outer=V.filter(([r])=>r>5);
  const miss=(g,held)=>Math.max(...held.map(([r,v])=>Math.abs(g(r)-v)/Math.abs(v)));
  const pct=x=>(100*x).toFixed(1)+'%';
  const range=r=>{const v=shells.get(r);return Math.max(...v)-Math.min(...v);};
  // Two routes from the charge to one owner. A circulating field is the control: its route sums differ.
  const pathVoltage=(field,path)=>path.slice(1).reduce((s,b,i)=>s+field.read(path[i],b),0);
  const a1=route(chart,DONOR,6),a2=between(chart,DONOR,a1.at(-1),a1.slice(1,-1));
  const curl=f.clone(),loop=chart.faces.find(x=>x.hexagons.some(h=>h.includes(a1[1])&&h.includes(a1[2])));
  need(loop,'No face holds the first seam of route 1.');curl.B[chart.faces.indexOf(loop)]=1;curl.step(1/3);
  return [
    {title:'Settle the field of one charge',activeOffsets:[DONOR],
      description:'A −e single at the donor on a patch of 14 gateways, with the rim held at zero. The settled field satisfies Gauss’s comparison at every inner owner.',
      rows:[['Patch',count(chart.owners.length,'owner','owners')],['Cut around the charge',fixed(f.enclosed([DONOR])/3,6)+' e']]},
    {title:'Two paths, one voltage',activeOffsets:[...a1,...a2],
      description:'Observers along two different routes sum their seam readings from the charge outward. The settled field circulates nowhere, so the sums agree. A field that circulates, after one face step from a magnetic kick on route 1, gives two different sums.',
      rows:[['Route 1 · route 2, thirds of e',fixed(pathVoltage(f,a1),6)+' · '+fixed(pathVoltage(f,a2),6)],['Gateways on each route',(a1.length-1)+' and '+(a2.length-1)],
        ['Control: circulating field, route 1 · route 2',fixed(pathVoltage(curl,a1),6)+' · '+fixed(pathVoltage(curl,a2),6)]]},
    {title:'Read the voltage shell by shell',activeOffsets:chart.owners.filter(u=>[2,5].includes(chart.dist.get(u))),
      description:'The mean potential on each shell of owners at the same gateway count. Shells 2 and 5 fix each candidate curve. The other shells are held out.',
      rows:V.map(([r,v])=>['Shell '+r,fixed(v,4)])},
    {title:'Test two distance laws',activeOffsets:chart.owners.filter(u=>[1,3,4].includes(chart.dist.get(u))),
      description:'With gateway counts as distance, a logarithm through shells 2 and 5 follows the held shells near the charge, and a 1/r curve misses them. The outer shells test extrapolation toward the grounded rim. Relative misses use the same rim as the voltage zero. Owners on one shell read different voltages, because a gateway count is no round distance.',
      rows:[['Largest miss on shells 1, 3 and 4, log r · 1/r',pct(miss(log,near))+' · '+pct(miss(inv,near))],['Largest miss on shells 6 to 13, log r · 1/r',pct(miss(log,outer))+' · '+pct(miss(inv,outer))],['Range of the voltages on shell 3 · shell 10',fixed(range(3),4)+' · '+fixed(range(10),4)]]},
    {title:'What the row still needs',activeOffsets:[DONOR],
      description:'A far-field 1/r law read against ranges that the same observers measure, in the description with three directions of space, and the strength α from the model’s own mechanism.',
      rows:[['Independent ruler on these shells','Open'],['α from the model','Open']]},
  ];
}

// A transverse pulse: one unit of magnetic kick on the birth face, with no charge anywhere.
function pulse(camera,radius,steps){
  const chart=patchChart(camera,DONOR,radius),field=new PatchField(chart);
  const source=chart.faces.findIndex(f=>f.hexagons.some(h=>FACE.every(a=>h.includes(a))));need(source>=0,'The birth face is missing from the patch.');
  field.B[source]=1;
  const byDistance=new Map();
  chart.seams.forEach(([a,b],i)=>{const d=Math.min(chart.dist.get(a),chart.dist.get(b));if(!byDistance.has(d))byDistance.set(d,[]);byDistance.get(d).push(i);});
  const reading=new Map([...byDistance.keys()].map(d=>[d,[]]));
  const witnesses=new Map([...byDistance.keys()].map(d=>[d,[]])),cuts=[];let rim=null;
  const rimEdges=chart.seams.flatMap(([a,b],i)=>chart.rim.has(a)||chart.rim.has(b)?[i]:[]);
  for(let n=1;n<=steps;n++){
    field.step(1/3);
    for(const [d,ids] of byDistance){
      const peak=ids.reduce((best,i)=>Math.abs(field.E[i])>Math.abs(field.E[best])?i:best);
      reading.get(d).push(Math.abs(field.E[peak]));
      witnesses.get(d).push(chart.seams[peak]);
    }
    if(rim==null&&rimEdges.some(i=>field.E[i]!==0))rim=n;
    for(const r of [2,5,8])cuts.push(Math.abs(field.enclosed(ball(chart,r))));
  }
  need(rim!=null&&rim>2,'The front reaches the rim too early.');
  // The step at which a shell first reads anything, and its readings before the front reaches the rim.
  const early=d=>reading.get(d).slice(0,rim-1);
  const first=d=>{const k=early(d).findIndex(x=>x>0);need(k>=0,'Shell '+d+' has no front before the rim.');return k+1;};
  const last=rim-1;
  const peakSeams=d=>[witnesses.get(d)[first(d)-1],witnesses.get(d)[last-1]];
  const peakOwners=shells=>[...new Set(shells.flatMap(d=>peakSeams(d).flat()))];
  const peakRows=shells=>shells.map(d=>['Shell '+d+', peak seam at arrival · at step '+last,
    peakSeams(d).map(pair=>pair.join(' → ')).join(' · ')]);
  return {chart,reading,first,early,rim,cuts,source,peakOwners,peakRows};
}
function row21(kernel,{camera}){
  const {chart,first,early,rim,reading,peakOwners,peakRows}=pulse(camera,20,18);
  const ds=[2,4,6,8,10,12];
  const sameShell=chart.owners.filter(u=>chart.dist.get(u)===8);
  const widest=chart.faces.reduce((m,f)=>f.loop.length>m.loop.length?f:m);
  const last=rim-1;
  return [
    {title:'Launch a pulse',activeOffsets:FACE,
      description:'A commissioned magnetic kick on the birth face of a patch of 20 gateways. No charge is placed. Receivers sit on the seams at each gateway count from the centre.',
      rows:[['Patch',count(chart.owners.length,'owner','owners')+' · '+count(chart.faces.length,'face','faces')],['Face step at which the rim first reads the pulse',String(rim)]]},
    {title:'Time the sharp front',activeOffsets:chart.owners.filter(u=>ds.includes(chart.dist.get(u))),
      description:'The first face step at which each shell reads anything. One face step moves the field around a whole face of the enrolled wiring, and a face that joins hexagons across abstained gateways spans many gateways. The reach of one step is set by the wiring.',
      rows:ds.map(d=>['Shell '+d,'face step '+first(d)]).concat([['Widest face',count(widest.loop.length,'seam','seams')+' · '+count(widest.hexagons.length,'hexagon','hexagons')]])},
    {title:'Weigh the front',activeOffsets:peakOwners(ds),
      description:'The largest seam reading of each shell at the step the front arrives, and at face step '+last+', the last step before the front reaches the rim. The readings fall with the gateway count: the front reaches shell 12 within '+first(12)+' face steps, '+Math.round(reading.get(2)[first(2)-1]/reading.get(12)[first(12)-1])+' times weaker than at shell 2. The maxima pool multiple seams. The first-arrival and later peak may belong to different receivers. Gateway counts and face steps do not supply a physical speed.',
      rows:ds.map(d=>['Shell '+d+', at the front · at step '+last,sci(reading.get(d)[first(d)-1])+' · '+sci(early(d).at(-1))]).concat(peakRows(ds))},
    {title:'Check the bearings',activeOffsets:sameShell,
      description:'A shell groups owners by the shortest enrolled route from the donor. A front that is round in a chart with three directions of space needs a ruler measured independently of the gateway count.',
      rows:[['Owners at 8 gateways',String(sameShell.length)],['Calibrated ruler and clock','Not supplied']]},
    causalBoost(camera),
    ...fourCausalPasts(camera),
    {title:'What Lorentz covariance needs',activeOffsets:[DONOR],
      description:'Named moving observers with calibrated clocks and ranges, a common limiting speed and the contraction of freely moving matter. The face step reads no speed.',
      rows:[['Common limiting speed','Open'],['Contraction of moving matter','Open']]},
  ];
}

function row22(kernel,{camera}){
  const chart=patchChart(camera,DONOR,14),path=route(chart,DONOR,6,[REF,TARGET]);
  const partners=[[REF,1],[TARGET,1]];
  const write=materialTerms(kernel,'exchange',RED,VAC)[0].changeThirds;
  const trail=[],rest=[];let pulled=null;
  for(let n=0;n<path.length;n++){
    const field=settled(chart,[...partners,[path[0],1]]);
    for(let i=1;i<=n;i++)field.add(path[i-1],path[i],write);
    // Gauss's comparison holds on the trail: the red tag reads a third at its new home and none where it left.
    need(Math.abs(field.enclosed([path[n]])-1)<1e-9&&(n===0||Math.abs(field.enclosed([path[0]]))<1e-9),'The trail disagrees with the stocks.');
    const settledHere=settled(chart,[...partners,[path[n],1]]);
    trail.push(field.budget());rest.push(settledHere.budget());pulled=field;
  }
  // The trail minus the settled field of the same charges encloses no charge inside the rim, and the two parts add
  // in the budget.
  const extra=trail.map((v,n)=>v-rest[n]);
  const onRoute=f=>path.slice(1).reduce((s,b,i)=>s+f.read(path[i],b)**2,0)/18;
  const before=onRoute(pulled),moved=pulled.clone();for(let i=0;i<24;i++)moved.step(1/3);
  const green=settled(chart,[...partners,[path[0],1]]);
  const writes=[RED,GREEN,BLUE].map(c=>materialTerms(kernel,'exchange',c,VAC)[0].changeThirds);
  const grows=extra.slice(1).every((v,i)=>v>extra[i]);
  return [
    {title:'Prepare three colour tags',activeOffsets:[REF,DONOR,TARGET],
      description:'Red at the donor, green and blue beside it, settled on a patch of 14 gateways with a grounded rim.',
      rows:[['Cut around the red tag',fixed(green.enclosed([DONOR])/3,6)+' e']]},
    {title:'Pull the red tag away along a route',activeOffsets:path,
      description:'Booked exchanges carry the red tag up to six gateways. Each exchange writes the kernel’s flux of one hop on the seam it crosses, and the cuts read the tag at its new home. The field budget of the trail is compared with the settled field of the same three tags.',
      rows:trail.map((v,n)=>['After '+count(n,'gateway','gateways')+', trail · settled',fixed(v,4)+' · '+fixed(rest[n],4)]).slice(1)},
    {title:'Separate the trail from the settled field',activeOffsets:path,
      description:'The trail and the settled reference enclose the same charges inside the rim. Their field-budget difference is positive'+(grows?' and grows with every gateway, by unequal amounts.':'.'),
      rows:extra.map((v,n)=>['Excess after '+count(n,'gateway','gateways'),fixed(v,4)]).slice(1)},
    {title:'Let the trail move',activeOffsets:path,
      description:'Twenty-four face steps after the last hop, the budget on the six crossed seams has fallen. This is a finite-aperture electric budget. The local decrease can include transfer to the magnetic registers and propagation away from the route.',
      rows:[['Budget on the crossed seams, after the pull · 24 face steps later',fixed(before,4)+' · '+fixed(onRoute(moved),4)]]},
    {title:'Control: swap the colour',activeOffsets:path,
      description:'A booked exchange of a green or a blue tag writes the same flux as one of a red tag, so the trail is the same for every colour. This tests the electric meter’s response to a relabeling. An invariant confining interaction would also give equal work under a common colour relabeling.',
      rows:[['Seam write of one hop, red · green · blue',writes.map(num).join(' · ')+' thirds of e']]},
    {title:'What confinement needs',activeOffsets:[DONOR],
      description:'Measure reversible separation work on the same identified source pair against an independent ruler. A linear portion of that potential with the stipulated calibrated slope tests confinement. A matched electric or broken-channel control checks the origin of the work.',
      rows:[['Reversible separating work on an identified pair','Unmeasured'],['Linear potential in measured separation','Open']]},
  ];
}

function row23(kernel,{camera}){
  const chart=patchChart(camera,DONOR,14),f=settled(chart,[[DONOR,-3]]);
  const radii=[0,2,4,6,8,10,12],ring=chart.owners.find(u=>chart.dist.get(u)===7);
  const screened=settled(chart,[[DONOR,-3],[ring,3]]);
  // A magnetic kick on the birth face sets the field moving around the charge.
  const pulsed=f.clone(),kick=chart.faces.findIndex(x=>x.hexagons.some(h=>FACE.every(a=>h.includes(a))));
  need(kick>=0,'The birth face is missing from the patch.');pulsed.B[kick]=1;
  for(let i=0;i<12;i++)pulsed.step(1/3);
  const changed=f.E.reduce((n,v,i)=>n+(Math.abs(v-pulsed.E[i])>1e-12),0);
  return [
    {title:'Enclose one charge at seven sizes',activeOffsets:[DONOR],
      description:'Closed cuts of every owner within 0 to 12 gateways of a −e single, on a settled patch of 14 gateways.',
      rows:radii.map(r=>['Cut of radius '+r,fixed(f.enclosed(ball(chart,r))/3,6)+' e'])},
    {title:'Let the field move',activeOffsets:FACE,
      description:'A magnetic kick on the birth face sets the field moving. Twelve face steps later many seams read differently, and every cut still reads −e: the face step keeps Gauss’s comparison at every owner.',
      rows:[['Seams whose reading changed',String(changed)+' of '+chart.seams.length]].concat(radii.filter(r=>r>=4).map(r=>['Cut of radius '+r+' after 12 steps',fixed(pulsed.enclosed(ball(chart,r))/3,6)+' e']))},
    {title:'Control: add a charge at 7 gateways',activeOffsets:[DONOR,ring],
      description:'A +e charge at 7 gateways. Cuts that enclose it read zero, smaller cuts still read −e. The reading changes only with the enclosed charge.',
      rows:[4,6,8,10].map(r=>['Cut of radius '+r,fixed(screened.enclosed(ball(chart,r))/3,6)+' e'])},
    collarStage(),
    {title:'What a running coupling needs',activeOffsets:[DONOR],
      description:'These cuts measure charge. A shared drive reproduces the earlier ring comparison, and one induced current predicts 154 spatial readings in another setup. In a separate Level 1 study, three pairs give 90%, 65%, 33% and 10% of the squared response of a localized charge across four spatial bands. This local Partial result for OW-23 covers the finite pair’s form factor. Moving the balancing charges changes the complete circuit. The total strength across all outcomes stays constant. A separate driven peak depends on the contact times. Running of the elementary coupling remains open.',
      rows:[['Elementary coupling across probe scales','Open']]},
  ];
}

function row24(kernel,{camera}){
  const births=archivedBirths(camera),terms=materialTerms(kernel,'repair',DOUBLE,VAC);
  const one=terms.filter(t=>[t.left,t.right].includes(UPPER)&&[t.left,t.right].includes(LOWER)).length;
  return [
    {title:'Count the products of each birth',activeOffsets:births.flatMap(b=>[b.charged,b.neutral]),
      description:'Every complete strict birth of the face cut turns a double beside a vacancy into one −e single and one neutral single. The receipts at both endpoints name the two homes, and their archived settled charges read −e and 0.',
      rows:[['Complete births',String(births.length)],['Settled charges of the two homes, −e and 0',births.filter(b=>b.settled[0]===-3&&b.settled[1]===0).length+' of '+births.length]]},
    {title:'Check every kernel branch',activeOffsets:[DONOR,TARGET],
      description:'The four signed branches of the native birth give one charged and one neutral single on each branch.',
      rows:[['Branches with one −e and one neutral',one+' of '+terms.length],['Occupied neutral products per branch',terms.map(t=>[t.left,t.right].filter(s=>s===UPPER).length).join(' · ')]]},
    {title:'What muon decay needs',activeOffsets:[DONOR],
      description:'A tagged heavy charged parent that relaxes to an electron and two neutral products, with charge and energy on one standard. The native birth has a double as parent and one neutral product. A two-step free charged weak decay with a decreasing rank would distinguish three classes without entering the masses.',
      rows:[['Identified muon','Open'],['Two neutral products','Not produced']]},
  ];
}

function row25(kernel,{camera}){
  const births=archivedBirths(camera),onDouble=births.filter(b=>b.chargedOnDoubleSide).length;
  const side=(l,r)=>{const t=materialTerms(kernel,'repair',l,r);const doubleLeft=l===DOUBLE;
    return {p:t.filter(x=>(doubleLeft?x.left:x.right)===LOWER).reduce((s,x)=>add(s,prob(x.amplitudeHalves)),ZERO),collars:[...new Set(t.map(x=>x.collar))],flux:[...new Set(t.map(x=>x.changeThirds))].sort((a,b)=>a-b)};};
  const left=side(DOUBLE,VAC),right=side(VAC,DOUBLE);
  // Reflect every joint sharp reading before comparing its Born weight.
  const words=(l,r,reflect)=>{
    const weights=new Map();
    for(const t of materialTerms(kernel,'repair',l,r)){
      const word=[reflect?t.right:t.left,reflect?t.left:t.right,t.coin,reflect?-t.collar:t.collar,reflect?-t.changeThirds:t.changeThirds].join(',');
      weights.set(word,add(weights.get(word)??ZERO,prob(t.amplitudeHalves)));
    }
    return weights;
  };
  const reflected=words(DOUBLE,VAC,true),actual=words(VAC,DOUBLE,false);
  const mirror=actual.size===reflected.size&&[...actual].every(([word,p])=>reflected.has(word)&&same(p,reflected.get(word)));
  return [
    {title:'Prepare a birth and its mirror copy',activeOffsets:[DONOR,TARGET],
      description:'The double sits on the left of the seam in one copy and on the right in the mirror copy.',
      rows:[['Copies','Double left · double right']]},
    {title:'Compare the readings',activeOffsets:[DONOR,TARGET],
      description:'In both copies the −e product stays on the double’s side with probability 1/2. The collar and flux readings change sign together with the mirror. Compare the full joint sharp distribution after exchanging endpoint labels and reversing collar and flux signs.',
      rows:[['−e product on the double’s side, left · right',frac(left.p)+' · '+frac(right.p)],['Reflected joint sharp probabilities',mirror?'Agree':'Differ'],['Collar values, left · right',left.collars.map(num).join(', ')+' · '+right.collars.map(num).join(', ')],['Flux changes, left · right',left.flux.map(num).join(', ')+' · '+right.flux.map(num).join(', ')]]},
    {title:'Count the archived births',activeOffsets:births.map(b=>b.charged),
      description:'In the face cut the −e product stays on the side of the former double in about half of the births.',
      rows:[['−e on the double’s side',onDouble+' of '+births.length]]},
    {title:'What beta decay needs',activeOffsets:[DONOR],
      description:'An identified neutron, coincident proton, electron and neutral-product records, and a measured preference for one emission direction. These mirrored copies give equal readings.',
      rows:[['Identified neutron','Open'],['Preferred emission direction','None seen']]},
  ];
}

// First-receipt ranges on the complete Level 2 sphere: the number of enrolled gateways between two observers.
function receipts(camera,{closed}={}){
  const byId=new Map(camera.cells.map(c=>[c.offset,c]));
  const blocked=closed?new Set([key(...closed)]):new Set();
  return from=>{const dist=new Map([[from,0]]),queue=[from];
    for(let i=0;i<queue.length;i++){const u=queue[i];for(const p of byId.get(u).neighbors)if(p.enrolled&&byId.has(p.offset)&&!dist.has(p.offset)&&!blocked.has(key(u,p.offset))){dist.set(p.offset,dist.get(u)+1);queue.push(p.offset);}}
    return dist;};
}
function row26(kernel,{camera}){
  const ranges=receipts(camera)(0);
  const births=camera.gateways.filter(g=>g.strict),sources=births.flatMap(g=>[g.a,g.b]);
  const far=[...ranges].reduce((m,[u,d])=>d>m[1]?[u,d]:m,[0,0]);
  const shells=new Map();for(const [,d] of ranges)shells.set(d,(shells.get(d)??0)+1);
  return [
    {title:'Read ranges from first receipts',activeOffsets:[0],
      description:'Under the journal rule observer 0 first holds each owner’s home record at the version equal to the number of enrolled gateways between them, and the collider’s verification finds every first receipt there on Levels 1 to 3. The range is that count, on observer 0’s own versions.',
      rows:[['Owners reached',String(ranges.size)+' of '+camera.cells.length],['Largest range',far[1]+' gateways']]},
    {title:'Place the sources',activeOffsets:sources,
      description:'The comparison marks the strict births as candidate source sites. Only the gateway offers enter the journal rule, and the outcome of the primary repair plays no part, so these ranges are the same with or without the sources.',
      rows:[['Strict births',String(births.length)],['Inputs of the range reading','Enrolled gateways only']]},
    clockMassStage(),
    recoveryFallStage(),
    shellScaling(),
    reservoirWork(kernel,camera),
    parkedDimer(kernel,camera),
    dimerSpectroscopy(kernel,camera),
    dimerRanging(kernel,camera),
    dimerOrder(kernel,camera),
    freeDimerProbe(kernel,camera),
    chargedGuide(kernel,camera),
    massCurrent(kernel),
    materialBalance(kernel),
    centralRelease(kernel),
    remoteReservoirClock(kernel,camera),
    fourSourceClocks(),
    balancedClockWeights(),
    transverseClockStage(),
    sourceShellClocks(),
    {title:'What a 1/r² pull needs',activeOffsets:[0,far[0]],
      description:'OPH’s gravity theorem predicts inward motion of released probes from the entropy, area and stress of regions. Its source premise is unmeasured on Reciprocal Seam, and G must come from the model.',
      rows:[['Source–area link on this law','Open'],['G from the model','Open'],['Range shells, sizes 0 to 6',[0,1,2,3,4,5,6].map(d=>shells.get(d)??0).join(' · ')]]},
  ];
}

function row27(kernel,{camera}){
  const read=receipts(camera),origin=122; // Fixed survey origin used to select the stations.
  const fromOrigin=read(origin);
  const byRange=d=>[...fromOrigin].filter(([,x])=>x===d).map(([u])=>u).sort((a,b)=>a-b);
  const [q1]=byRange(3),[q2]=byRange(9),stations=[byRange(5)[0],byRange(7).at(-1)];
  const ticks=(r,s)=>r(q2).get(s)-r(q1).get(s);
  const before=stations.map(s=>ticks(read,s));
  // Close one enrolled gateway on a shortest route from q2 to the first station.
  const toQ2=read(q2),s0=stations[0];let u=s0,closed=null;
  need(toQ2.has(u),'The station is not reached from the second origin.');
  while(toQ2.get(u)>0){const v=camera.cells.find(c=>c.offset===u).neighbors.find(p=>p.enrolled&&toQ2.get(p.offset)===toQ2.get(u)-1).offset;if(toQ2.get(v)===0){closed=[u,v];break;}u=v;}
  const shut=receipts(camera,{closed});
  const after=stations.map(s=>ticks(shut,s));
  need(before.every(Number.isFinite)&&after.every(Number.isFinite)&&before[0]!==after[0],'The rerouting control did not resolve a change.');
  return [
    {title:'Count versions between two signals',activeOffsets:[q1,q2,...stations],
      description:'Stations selected relative to owner '+origin+' count their own versions between the first receipts of records from owners '+q1+' and '+q2+'. A version counts records and is no elapsed time.',
      rows:stations.map((s,i)=>['Station '+s,before[i]+' versions between the two receipts'])},
    {title:'Place a source',activeOffsets:camera.gateways.filter(g=>g.strict).flatMap(g=>[g.a,g.b]),
      description:'Only the gateway offers enter the journal rule, and the outcome of the primary repair plays no part. The counts are therefore the same with the strict births present or absent: these version counts do not respond to a source.',
      rows:[['Inputs of the counts','Enrolled gateways only']]},
    {title:'Control: insert a delay',activeOffsets:closed??[],
      description:'Closing one enrolled gateway on the route from the second origin delays its record. The first station’s count changes, so the counts register a change of the route.',
      rows:stations.map((s,i)=>['Station '+s+', before · after',before[i]+' · '+after[i]])},
    guardedPassage(kernel),
    sourceFront(kernel),
    firstNullAlternative(),
    commonLight(kernel),
    localizedPaths(kernel),
    sourceOpticalTriangle(kernel),
    dropEchoStage(),
    {title:'What gravitational time dilation needs',activeOffsets:stations,
      description:'Clock ratios, a Shapiro delay or a bent bearing that change with a source, read on calibrated clocks of named observers. These version counts do not respond to a source.',
      rows:[['Source-dependent clock reading','Open'],['Light bending','Open']]},
  ];
}

function row28(kernel,{camera}){
  const ranges=receipts(camera)(0),byVersion=new Map();
  for(const [,d] of ranges)byVersion.set(d,(byVersion.get(d)??0)+1);
  const last=Math.max(...byVersion.keys());let held=0;const growth=[];
  for(let v=0;v<=last;v++){held+=byVersion.get(v)??0;growth.push(held);}
  // De Sitter horizon of area A = C P* l_P^2 with the declared cell area P* in Planck units: Λ = 3/R² = 12π/A.
  const cells=Number(20n*4n**202n),cellArea=1.6309682414,planck=1.616255e-35,lambda=12*Math.PI/(cells*cellArea*planck**2);
  return [
    {title:'Fill observer 0’s catalogue',activeOffsets:[0],
      description:'On the complete Level 2 sphere observer 0 holds the home records that have reached it by each of its own versions.',
      rows:[['Held at versions 0, 2, 4, …',growth.filter((_,v)=>v%2===0).join(' · ')]]},
    {title:'Reach the edge of the catalogue',activeOffsets:[...ranges.keys()],
      description:'At its version '+last+', observer 0 receives the last new home report in its connected component. The whole sphere has '+camera.cells.length+' owners. Each count refers to distinct origins.',
      rows:[['Origins held',held+' of '+camera.cells.length+' owners'],['Last version with a new origin',String(last)]]},
    dimerSharedRecord(kernel,camera),
    sevenEchoes(),
    calibratedExpansion(),
    freeRadarForecast(),
    twoClockRadar(),
    deSitterClockControls(),
    reciprocalFrequency(kernel),
    repairStream(),
    independentLevels(),
    carrierRuler(camera),
    centralCapacity(),
    baoAcceleration(),
    baoClockScale(),
    {title:'Apply the conditional Level 202 area theorem',activeOffsets:[0],
      description:'Level 202 has 20 · 4^202 owners. If the full screen at the declared cell area of '+cellArea+' Planck areas is the horizon of the same late observers on the 3+1-dimensional de Sitter branch, the de Sitter relation Λ = 12π/A gives the value below. The horizon identification remains open. Four local histories admit flat and positive vacuum rates. Two field writers lose their 99 percent bit with three possible start times. In a separate Level 202 test, four stationary clocks can confuse receiver acceleration with vacuum expansion. A fifth port rules out using all the first signals as direct stationary light rays. Observer 0 and a neighbour also recovered the same 271 charges through repeated exchanges. What a late observer can keep depends on continued access to those routes.',
      rows:[['Owners at Level 202',sci(cells,2)],['Λ on the horizon identification',sci(lambda,2)+' m⁻²'],['Horizon identification','Open'],['Held test on the vacuum branch','Compare a separately surveyed round area with the clock ratio at that shell. A resolved mismatch falsifies this attachment.']]},
  ];
}

function row29(kernel,{camera}){
  const {chart,first,early,rim,cuts,source,peakOwners,peakRows}=pulse(camera,20,18);
  const charged=settled(chart,[[DONOR,-3]]);
  charged.B[source]=1;
  for(let n=0;n<18;n++)charged.step(1/3);
  const control=[2,5,8].map(r=>fixed(charged.enclosed(ball(chart,r))/3,6));
  const ds=[3,6,9],last=rim-1;
  return [
    {title:'Launch a transverse pulse',activeOffsets:FACE,
      description:'A commissioned magnetic kick on the birth face of a patch of 20 gateways. The field carries no charge.',
      rows:[['Patch',count(chart.owners.length,'owner','owners')+' · '+count(chart.faces.length,'face','faces')]]},
    {title:'Receive it at three distances',activeOffsets:peakOwners(ds),
      description:'Seams at 3, 6 and 9 gateways from the donor on the kicked face, read up to face step '+last+', before the front reaches the rim. Each shell reports its largest absolute seam reading. The endpoints of the winning seam identify the receiver at each reported step.',
      rows:ds.map(d=>['Shell '+d,'first reading at step '+first(d)+' · '+sci(early(d).at(-1))+' at step '+last]).concat(peakRows(ds))},
    {title:'Check that it is transverse',activeOffsets:chart.owners.filter(u=>chart.dist.get(u)<=8),
      description:'A face step adds the same amount to every seam of a face in its turning sense, which changes no cut. Cuts at radii 2, 5 and 8 measure the residual at each of 18 steps. The control launches the same pulse over a settled −e source and reads all three cuts again.',
      rows:[['Largest cut reading over 18 steps',sci(Math.max(...cuts),2)+' thirds of e'],['Same pulse with a −e source, cuts 2 · 5 · 8',control.join(' · ')+' e']]},
    {title:'Count the polarizations',activeOffsets:FACE,
      description:'The chart on the two-dimensional screen has one magnetic register per face, and launches one magnetic pattern here. These cut readings test charge conservation. Counting independent polarizations requires direction-sensitive probes at fixed momentum. The three-dimensional reading needs a second polarization at the same momentum and one limiting speed on calibrated clocks.',
      rows:[['Magnetic launch patterns tested','1'],['Second polarization','Open'],['Common limiting speed','Open']]},
  ];
}

function row31(kernel,{camera}){
  const small=patchChart(camera,DONOR,3),bare=lines(small);
  const preparation=[[DONOR,LOWER],[FACE[0],RED],[FACE[5],GREEN],[REF,BLUE]];
  const stocks=new Map(small.owners.map(u=>[u,VAC]));
  for(const [u,stock] of preparation)stocks.set(u,stock);
  const start=new Map(stocks),loaded=settled(small,preparation.map(([u,stock])=>[u,thirds[stock]]));
  const empty=new PatchField(small),baseline=loaded.clone();
  const source=small.faces.findIndex(f=>f.hexagons.some(h=>FACE.every(u=>h.includes(u))));
  need(source>=0,'The spectrum patch must contain the launch face.');
  empty.B[source]=1;loaded.B[source]=1;
  let discrepancy=0,signal=0;
  for(let step=0;step<24;step++){
    empty.step();loaded.step();baseline.step();
    for(const [a,b] of small.seams){
      const terms=materialTerms(kernel,'repair',stocks.get(a),stocks.get(b));
      need(terms.length===1,'The charged spectral control requires a sharp repair.');
      const [t]=terms;
      stocks.set(a,t.left);stocks.set(b,t.right);loaded.add(a,b,t.changeThirds);baseline.add(a,b,t.changeThirds);
    }
    for(let i=0;i<empty.E.length;i++){
      signal=Math.max(signal,Math.abs(empty.E[i]));
      discrepancy=Math.max(discrepancy,Math.abs(loaded.E[i]-baseline.E[i]-empty.E[i]));
    }
  }
  const kept=[...start].every(([u,v])=>stocks.get(u)===v);
  const cosines=bare.map(c=>fixed(c,4));
  return [
    {title:'Read the lines of a small patch',activeOffsets:small.owners,
      description:'The normal modes of the field on the owners within 3 gateways of the donor. Two modes share the same frequency here. The values of cos θ are listed with multiplicity.',
      rows:[['Field modes',String(bare.length)],['Distinct frequencies at the displayed precision',String(new Set(cosines).size)],['cos θ',cosines.join(' · ')]]},
    {title:'Place a charge beside its balance',activeOffsets:[DONOR,FACE[0],FACE[5],REF],
      description:'Place the four balancing stocks on the same three-gateway chart used to calculate the modes. Launch the same magnetic pulse with and without these stocks. Subtract an unpulsed charged reference and compare the signed changes on every seam through 24 steps. All stocked arms use ordinary material repairs.',
      rows:[['Stocks unchanged after 24 steps',kept?'Yes':'No'],['Largest pulse on bare seams',fixed(signal,6)+' thirds of e'],['Largest difference on loaded seams',sci(discrepancy,2)+' thirds of e'],['Every paired pulse reading agrees within 10⁻¹² thirds of e',discrepancy<=1e-12?'Yes':'No'],['Inputs of the face step','Seam and face registers only']]},
    {title:'What hydrogen-like levels need',activeOffsets:[DONOR],
      description:'A bound charge whose readings depend on its separation from an opposite charge, with a series of transition lines and one held prediction. The registered operations give matter records that do not depend on the field. The phase that a coherent face step gives a superposed field word is undeclared.',
      rows:[['Bound level series','Open'],['Held transition prediction','Open']]},
  ];
}

// ---------- Register ----------
const solution=n=>'https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam/openwave/solutions/row_'+String(n).padStart(2,'0')+'.md';
const scopes={
  face:'Fresh copies of named owners of the face cut, 10,210 owners of the radius-3,000 run of the electric release, the native material terms of the shipped kernel and the declared face step of a field chart. The archived births are read from the cut’s reciprocal receipts. A face step is no clock reading, and a field budget is no calibrated energy.',
  'birth-level2':'The enrolled gateways of the complete Level 2 sphere of the electric release, read by observer 0 and named stations on their own journal versions. A version counts records and is no elapsed time.'};
const entry=(row,cut,title,category,summary,run)=>({id:'row-'+row,row,title,group:'OpenWave rows',category,board:cut==='birth-level2'?'L2':'L202',cut,
  camera:true,openwave:true,notes:solution(row),summary,scope:scopes[cut],load:async()=>run});
export const openWaveReplays=[
  entry(1,'face','Row 1 · Count a whole charge at a birth','Charge quantization','Two observers enclose the two ends of a fresh birth. Each sharp outcome puts the whole −e at one of them. A half-current control shows that the cuts resolve fractions.',row1),
  entry(2,'face','Row 2 · Localize a charge and weigh its field','Electron rest energy','Find the −e home of every archived birth, follow its later contacts and compare the field budget of the same single with two compensating references.',row2),
  entry(3,'face','Row 3 · Read the beat after a birth','de Broglie clock','A receiver on the birth face reads a beat when the target gets the charged product. It stays quiet when the target gets the neutral product. Its rate follows the declared face step.',row3),
  entry(4,'face','Row 4 · Find each charge again','Particle stability','Read every later contact at the archived charged homes, release a fresh single beside every stock and read the pair phase on a fresh birth.',row4),
  entry(5,'face','Row 5 · Look for a steady magnet','Magnetic moment','Read the face’s magnetic register after a birth and for a charge in its settled field.',row5),
  entry(6,'face','Row 6 · Read the two partners along three axes','Angular momentum','Opposite weak readings of the two partners along X, Y and Z, and the sign of the pair after a partner swap.',row6),
  entry(7,'face','Row 7 · Swap two identical charges','Spin statistics','An interferometer compares a booked swap of two −e singles with a held arm, a planted sign and a swap around the face.',row7),
  entry(8,'face','Row 8 · Clear a conjugate pair','Antimatter and annihilation','A −e and a +e deviation meet in one strict repair. On the clearing outcome a receiver six gateways away records the outgoing wave.',row8),
  entry(10,'face','Row 10 · Carry the neutral product','Neutrino oscillations','Carry the neutral product of a birth six gateways and read its label at every distance.',row10),
  entry(11,'face','Row 11 · Compare the charged products','Lepton masses','Read the −e product of every archived birth and deliver a fresh one through three gateways.',row11),
  entry(12,'face','Row 12 · Read a third of a charge','Quarks','Closed cuts read thirds around colour singles, a whole unit around three, and keep the third when the field spreads.',row12),
  entry(13,'face','Row 13 · Hold three colour tags together','Baryon binding','Three colour tags read one unit, stay put under ordinary contacts and repel electrically. An all-red control gives the same electric records.',row13),
  entry(14,'face','Row 14 · Compare a charged and a neutral group','Baryon ordering and profile','Field budgets and centre cuts of a +e and a neutral group of tags.',row14),
  entry(15,'face','Row 15 · Read two groups on one scale','Baryon masses','The same two groups and an unmeasured energy per stock.',row15),
  entry(16,'face','Row 16 · Weigh two groups against their parts','Deuteron','Two groups together and in separate preparations, with the common offset cancelled.',row16),
  entry(17,'face','Row 17 · Look for binding and lines in a group','Nuclear structure','Electric energy of one to four like tags, and the lines of a small patch.',row17),
  entry(18,'face','Row 18 · Look for a change of flavour','Mesons and strange decay','Run every native comparison on every pair of stocks and list which ones change the levels present.',row18),
  entry(19,'face','Row 19 · Compare a formed and a scrambled pair','Dark matter','Compare a formed and scrambled pair, then weigh a neutral correlation against an independent voltage calibration on the complete Level 1 sphere.',row19),
  entry(20,'face','Row 20 · Read the voltage around a charge','Coulomb force','The settled potential of one charge shell by shell, two routes to one voltage and two distance laws on held shells.',row20),
  entry(21,'face','Row 21 · Time and weigh a sharp front','Lorentz covariance','A pulse on a patch of 20 gateways: when each shell first reads it, and how much it reads before the front reaches the rim.',row21),
  entry(22,'face','Row 22 · Pull one colour tag away','Confinement','The field budget of a booked trail against the settled field of the same separated tags, and a colour swap.',row22),
  entry(23,'face','Row 23 · Enclose a charge at every size','Running coupling','Closed cuts of radius 0 to 12 around one charge, after face steps and with a second charge at 7 gateways.',row23),
  entry(24,'face','Row 24 · Count the products of a birth','Muon decay','One −e and one neutral product at every archived birth and on every kernel branch.',row24),
  entry(25,'face','Row 25 · Mirror a birth','Beta decay','A birth and its mirror copy give mirror-image readings with equal probabilities.',row25),
  entry(26,'birth-level2','Row 26 · Measure ranges around sources','Newton limit','Read observer 0’s receipt ranges, weigh a spherical-dust source by reciprocal light, and compare transverse clock predictions on the Level 202 causal records.',row26),
  entry(27,'birth-level2','Row 27 · Count versions between two signals','Local metric','Two stations count their versions between two receipts, with sources present and with one gateway closed.',row27),
  entry(28,'birth-level2','Row 28 · Fill an observer’s catalogue','Cosmological constant','Read observer 0’s catalogue, exchange signed records at a held pair, and compare the growth of shared origin reports with seven clocked echoes on Levels 13 and 202.',row28),
  entry(29,'face','Row 29 · Follow a transverse pulse','Maxwell waves','A magnetic pulse reaches receivers at 3, 6 and 9 gateways with charge conserved at the tested cuts.',row29),
  entry(31,'face','Row 31 · Look for the lines of a bound charge','Atomic orbitals','The lines of a small patch, and a balanced charge whose stocks stay put under face steps and ordinary repairs.',row31),
];
