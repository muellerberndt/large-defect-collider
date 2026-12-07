// The coherent work bay: one electric write/echo interface that serves both readers of the strict
// pair code. The flux reader asks whether the seam link kept its prepared value. The phase reader
// runs the canonical echo of the joined write, the existing coarse contrast query and the echo again. Both readers
// share one neutral pointer, which is copied into the reading owner's bay journal and reset from that
// record. Compiler certificates and unphased exact reads use Q(sqrt 2). Continuous coherent
// controls execute numerically in the shared runtime, with their tolerances and analytical bounds.
//
// Sources, Reciprocal Seam research law at the collider's electric pin (the three files are byte-identical
// through 621e1fb8039d70c733aa10775974cbe92b5c1225):
//   joined write   model/experiments/joined_seam/replay.py (charged_write)
//   load rule      model/candidate_laws/contrast_memory_spherical_v1/law.py (native_event)
//   electric lift  model/candidate_laws/reciprocal_seam/electric.py (flux_after, repair_terms, swap_term)
// The strict column and the booked exchange are read from the shipped kernel. The joined write's other
// columns belong to the bay's private booked write, which the release does not run on those inputs.
import {materialTerms} from './electric-field.js';
import {nativeRegion,settle} from './native-settlement.js';
import {registeredSeeds} from './native-preparation.js';
import {unifiedReceipt} from './work-bay-runtime.js';
// Settling a complete sphere takes seconds up to Level 8. The bay mounts on those spheres.
export const BAY_LEVELS={min:1,max:8};

export const PIN='161baf823dbdb809627b254cf5c2020964460dc2';
export const CHARGE_THIRDS=[0,1,1,1,0,-3,-3];
export const LOADS=[0,1,1,1,1,1,2];
export const STOCK={vacancy:0,up:4,down:5,double:6};
export const STOCK_NAMES=['vacancy','colour 1','colour 2','colour 3','upper weak','lower weak','double'];
export const ORIENTATIONS={double_to_vacancy:[6,0],vacancy_to_double:[0,6]};
export const REMAINING=[
  'Admit the full canonical echo of the joined write as a private booked operation on blank and written inputs.',
  'Prepare and keep the coherent private work collar without overwriting a published collar.',
  'Commission the native coarse-contrast query with its blank staging collar, the flux flag and pointer reset.',
  'Calibrate the specified coherent phase controls and common pair/slow-hand exposure on isolated support.',
];

// ---- exact numbers (a + b*sqrt 2)/d ----------------------------------------------------------
const abs=x=>x<0n?-x:x;
const gcd=(a,b)=>{a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a;};
export class Num{
  constructor(a,b=0n,d=1n){
    if(d===0n)throw RangeError('Zero denominator.');
    if(d<0n){a=-a;b=-b;d=-d;}
    const g=gcd(gcd(a,b),d)||1n;
    this.a=a/g;this.b=b/g;this.d=d/g;
  }
  static of(x){return x instanceof Num?x:new Num(BigInt(x));}
  get zero(){return this.a===0n&&this.b===0n;}
  add(o){return new Num(this.a*o.d+o.a*this.d,this.b*o.d+o.b*this.d,this.d*o.d);}
  sub(o){return this.add(o.neg());}
  neg(){return new Num(-this.a,-this.b,this.d);}
  mul(o){return new Num(this.a*o.a+2n*this.b*o.b,this.a*o.b+this.b*o.a,this.d*o.d);}
  eq(o){return this.sub(o).zero;}
  rational(){if(this.b!==0n)throw Error('An irrational value where a probability was expected.');return [this.a,this.d];}
  toString(){
    const minus='−',sign=x=>x<0n?minus+abs(x):String(x);
    if(this.b===0n)return this.d===1n?sign(this.a):sign(this.a)+'/'+this.d;
    const root=(this.b===1n?'':this.b===-1n?minus:sign(this.b))+'√2';
    const top=this.a===0n?root:sign(this.a)+(this.b<0n?' '+minus+' ':' + ')+(abs(this.b)===1n?'':abs(this.b))+'√2';
    return this.d===1n?top:(this.a===0n?top:'('+top+')')+'/'+this.d;
  }
}
const ZERO=new Num(0n),ONE=new Num(1n),HALF=new Num(1n,0n,2n),ROOT_HALF=new Num(0n,1n,2n);

// ---- sparse real matrices over Num. Every amplitude of the law is real, so the adjoint is the transpose.
export class Mat{
  constructor(rows,cols,entries=new Map()){this.rows=rows;this.cols=cols;this.e=entries;}
  static eye(n){const m=new Mat(n,n);for(let i=0;i<n;i++)m.set(i,i,ONE);return m;}
  static diag(values){const m=new Mat(values.length,values.length);values.forEach((v,i)=>m.set(i,i,Num.of(v)));return m;}
  get(r,c){return this.e.get(r*this.cols+c)??ZERO;}
  set(r,c,v){const k=r*this.cols+c;v.zero?this.e.delete(k):this.e.set(k,v);return this;}
  *entries(){for(const [k,v] of this.e)yield [Math.floor(k/this.cols),k%this.cols,v];}
  t(){const m=new Mat(this.cols,this.rows);for(const [r,c,v] of this.entries())m.set(c,r,v);return m;}
  add(o){if(o.rows!==this.rows||o.cols!==this.cols)throw Error('Matrix shapes differ.');const m=new Mat(this.rows,this.cols,new Map(this.e));for(const [r,c,v] of o.entries())m.set(r,c,m.get(r,c).add(v));return m;}
  sub(o){return this.add(o.scale(new Num(-1n)));}
  scale(s){const m=new Mat(this.rows,this.cols);for(const [r,c,v] of this.entries())m.set(r,c,v.mul(s));return m;}
  mul(o){
    if(this.cols!==o.rows)throw Error('Matrix shapes differ.');
    const byRow=new Map();
    for(const [r,c,v] of o.entries()){if(!byRow.has(r))byRow.set(r,[]);byRow.get(r).push([c,v]);}
    const m=new Mat(this.rows,o.cols);
    for(const [r,k,v] of this.entries())for(const [c,w] of byRow.get(k)??[])m.set(r,c,m.get(r,c).add(v.mul(w)));
    return m;
  }
  kron(o){const m=new Mat(this.rows*o.rows,this.cols*o.cols);for(const [r,c,v] of this.entries())for(const [s,d,w] of o.entries())m.set(r*o.rows+s,c*o.cols+d,v.mul(w));return m;}
  trace(){let s=ZERO;for(let i=0;i<Math.min(this.rows,this.cols);i++)s=s.add(this.get(i,i));return s;}
  equals(o){return this.rows===o.rows&&this.cols===o.cols&&this.sub(o).e.size===0;}
}
export const kron=(...ms)=>ms.reduce((a,b)=>a.kron(b));
const column=(n,i)=>new Mat(n,1).set(i,0,ONE);
const I2=Mat.eye(2),X2=new Mat(2,2).set(0,1,ONE).set(1,0,ONE);
// The code operators: P reads the unchanged link, E is the singlet |−><−| with |−>=(|0>−|1>)/√2.
export const CODE={I:I2,X:X2,P:Mat.diag([1,0]),
  E:new Mat(2,2).set(0,0,HALF).set(1,1,HALF).set(0,1,HALF.neg()).set(1,0,HALF.neg())};

// ---- the joined write and its electric lift ---------------------------------------------------
export function nativeEvent(a,b,coin){const s=a+b,p=s%2;return [Math.floor(s/2)+coin*p,Math.floor(s/2)+(1-coin)*p];}
const isStrict=(l,r)=>(l===STOCK.vacancy&&r===STOCK.double)||(l===STOCK.double&&r===STOCK.vacancy);

// The joined write of one ordered port pair: collar coin, signed load contrast, output stocks, amplitude.
export function jointWrite(left,right){
  const a=LOADS[left],b=LOADS[right],out=[];
  for(const coin of [0,1]){
    const load=nativeEvent(a,b,coin);
    if(a===b)out.push({coin,contrast:0,left,right,amplitude:ROOT_HALF});
    else if(isStrict(left,right)){
      if(load[0]!==1||load[1]!==1)throw Error('The strict comparison must leave one load at each end.');
      out.push({coin,contrast:a-b,left:STOCK.up,right:STOCK.down,amplitude:HALF});
      out.push({coin,contrast:a-b,left:STOCK.down,right:STOCK.up,amplitude:HALF.neg()});
    }else{
      const slots={[a]:left,[b]:right};
      out.push({coin,contrast:a-b,left:slots[load[0]],right:slots[load[1]],amplitude:ROOT_HALF});
    }
  }
  return out;
}

export function fluxAfter(left,right,nextLeft,nextRight,flux){
  const dl=CHARGE_THIRDS[nextLeft]-CHARGE_THIRDS[left],dr=CHARGE_THIRDS[nextRight]-CHARGE_THIRDS[right];
  if(dl+dr)throw Error('A local seam comparison must conserve total electric charge.');
  const value=flux+dl;
  if(!Number.isSafeInteger(value))throw RangeError('The link value exceeds exact integer charge thirds.');
  return value;
}

// The shipped kernel's strict repair, in the joined write's form. Refuses if the two differ.
export function nativeStrictWrite(kernel,left,right){
  const terms=materialTerms(kernel,'repair',left,right);
  if(terms.length!==4)throw Error('The shipped kernel did not give the four-term strict repair.');
  const native=terms.map(t=>({coin:t.coin,contrast:t.collar,left:t.left,right:t.right,amplitude:new Num(BigInt(t.amplitudeHalves),0n,2n)}));
  const key=t=>[t.coin,t.contrast,t.left,t.right,String(t.amplitude)].join(',');
  const joined=jointWrite(left,right).map(key).sort(),shipped=native.map(key).sort();
  if(joined.join(';')!==shipped.join(';'))throw Error('The shipped strict repair differs from the joined write.');
  for(const t of terms)if(t.changeThirds!==CHARGE_THIRDS[t.left]-CHARGE_THIRDS[left])throw Error('The shipped strict repair moves the wrong charge.');
  return native;
}

const key=w=>w.join(',');
// The full joined write in one Gauss sector r=(r_left,r_right): every ordered input whose charges sum to
// r_left+r_right, with link value f=q_left−r_left. No flux cutoff. Blank inputs and written outputs.
export function sectorWrite(residual,kernel){
  const inputs=[];
  for(let a=0;a<7;a++)for(let b=0;b<7;b++)
    if(CHARGE_THIRDS[a]+CHARGE_THIRDS[b]===residual[0]+residual[1])inputs.push([a,b,CHARGE_THIRDS[a]-residual[0]]);
  const columns=inputs.map(([a,b,f])=>(kernel&&isStrict(a,b)?nativeStrictWrite(kernel,a,b):jointWrite(a,b)).map(t=>{
    const fOut=fluxAfter(a,b,t.left,t.right,f);
    if(CHARGE_THIRDS[t.left]-fOut!==residual[0]||CHARGE_THIRDS[t.right]+fOut!==residual[1])throw Error('The electric lift left its Gauss sector.');
    return {word:[t.coin,t.contrast,t.left,t.right,fOut],amplitude:t.amplitude};
  }));
  const outputs=[...new Map(columns.flat().map(t=>[key(t.word),t.word])).values()]
    .sort((x,y)=>{for(let i=0;i<5;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;});
  const row=new Map(outputs.map((w,i)=>[key(w),i]));
  const W=new Mat(outputs.length,inputs.length);
  columns.forEach((col,j)=>col.forEach(t=>{const i=row.get(key(t.word));W.set(i,j,W.get(i,j).add(t.amplitude));}));
  const nativeContrast=Mat.diag(inputs.map(([a,b])=>Math.abs(LOADS[a]-LOADS[b])===2?1:0));
  const writtenContrast=Mat.diag(outputs.map(w=>Math.abs(w[1])===2?1:0));
  if(!writtenContrast.mul(W).equals(W.mul(nativeContrast)))throw Error('The native coarse contrast query changed its write image.');
  return {W,inputs,outputs,residual,outputIndex:row,nativeContrast,writtenContrast};
}

// ---- the bay of one strict orientation and incoming link value ----------------------------------
// Basis: the blank inputs first, then the written outputs. The code is the two strict output words,
// the unchanged incoming link first, each with the coherent private work collar (coin 0 + coin 1)/√2.
export function workBay({kernel,orientation='double_to_vacancy',incomingFlux=0}={}){
  if(!kernel)throw Error('The work bay compiles against the shipped kernel. Supply it.');
  const pair=ORIENTATIONS[orientation];
  if(!pair)throw Error('Choose the orientation double_to_vacancy or vacancy_to_double.');
  if(!Number.isSafeInteger(incomingFlux))throw Error('The incoming link value is a whole number of charge thirds.');
  const [a,b]=pair,f=incomingFlux;
  const {W,inputs,outputs,outputIndex}=sectorWrite([CHARGE_THIRDS[a]-f,CHARGE_THIRDS[b]+f],kernel);
  const n=W.cols,m=W.rows,N=n+m;
  // Canonical self-inverse echo J=[[0,W*],[W,I−WW*]].
  const J=new Mat(N,N),WWt=W.mul(W.t());
  for(const [r,c,v] of W.entries()){J.set(n+r,c,v);J.set(c,n+r,v);}
  for(let r=0;r<m;r++)for(let c=0;c<m;c++)J.set(n+r,n+c,(r===c?ONE:ZERO).sub(WWt.get(r,c)));
  const blank=Mat.diag([...Array(n).fill(1),...Array(m).fill(0)]);
  const strict=jointWrite(a,b).map(t=>[t.left,t.right,fluxAfter(a,b,t.left,t.right,f)]);
  const labels=[...new Map(strict.map(w=>[key(w),w])).values()].sort((x,y)=>(x[2]!==f)-(y[2]!==f)||x[0]-y[0]);
  if(labels.length!==2||labels[0][2]!==f||labels[1][2]===f)throw Error('The strict code needs one unchanged and one moved link value.');
  const contrast=LOADS[a]-LOADS[b];
  const V=new Mat(N,2);
  for(const coin of [0,1])labels.forEach((label,j)=>V.set(n+outputIndex.get(key([coin,contrast,...label])),j,ROOT_HALF));
  const F=Mat.diag([...inputs.map(w=>w[2]),...outputs.map(w=>w[4])].map(v=>v===f?1:0));
  const G=Mat.diag([...inputs.map(([a,b])=>Math.abs(LOADS[a]-LOADS[b])===2?1:0),
    ...outputs.map(w=>Math.abs(LOADS[w[2]]-LOADS[w[3]])===2?1:0)]);
  const blankQ=J.mul(blank).mul(J),Q=J.mul(G).mul(J);
  const col=inputs.findIndex(w=>w[0]===a&&w[1]===b&&w[2]===f),birthVector=new Mat(N,1);
  for(let r=0;r<m;r++)birthVector.set(n+r,0,W.get(r,col));
  // The booked exchange on the code, from the shipped kernel when it is supplied.
  const S=new Mat(2,2);
  labels.forEach(([l,r,fl],j)=>{
    const t=materialTerms(kernel,'exchange',l,r);
    if(t.length!==1||t[0].amplitudeHalves!==2)throw Error('The shipped exchange is not one unit term.');
    const next=[t[0].left,t[0].right];
    if(t[0].changeThirds!==CHARGE_THIRDS[next[0]]-CHARGE_THIRDS[l])throw Error('The shipped exchange moves the wrong charge.');
    const target=[...next,fluxAfter(l,r,next[0],next[1],fl)],i=labels.findIndex(w=>key(w)===key(target));
    if(i<0)throw Error('The booked exchange leaves the strict code.');
    S.set(i,j,ONE);
  });
  return {orientation,pair,incomingFlux:f,contrast,inputs,outputs,W,J,blank,blankQ,G,Q,F,V,S,labels,
    birth:birthVector.mul(birthVector.t()),dims:{blank:n,written:m,echo:N}};
}

// Neutral binary pointer coupling C_A=(I−A)⊗I+A⊗X; pointer 1 is a hit. Order: system, pointer.
export const flag=A=>kron(Mat.eye(A.rows).sub(A),I2).add(kron(A,X2));
// Copy the pointer into a fresh journal bit, then XOR the recorded bit back into the pointer. Order: pointer, journal.
export const COPY_AND_RESET=(()=>{
  const copy=kron(CODE.P,I2).add(kron(I2.sub(CODE.P),X2)),reset=new Mat(4,4);
  for(const p of [0,1])for(const j of [0,1])reset.set(2*(p^j)+j,2*p+j,ONE);
  return reset.mul(copy);
})();

// The complete operation of one read on system ⊗ pointer ⊗ journal, as compiled:
// flux: C_F, then copy and reset. Phase: J, C_G, J, then copy and reset.
const COPY_ONLY=kron(CODE.P,I2).add(kron(I2.sub(CODE.P),X2));
const compiled=new WeakMap();
export function compiledRead(bay,setting,{reset=true}={}){
  if(setting!=='flux'&&setting!=='phase')throw Error('Choose the reader flux or phase.');
  const cache=compiled.get(bay)??new Map(),name=setting+(reset?'':' without reset');
  if(!cache.has(name)){
    const Jp=kron(bay.J,I2),coupling=setting==='flux'?flag(bay.F):Jp.mul(flag(bay.G)).mul(Jp);
    cache.set(name,kron(Mat.eye(bay.dims.echo),reset?COPY_AND_RESET:COPY_ONLY).mul(kron(coupling,I2)));
    compiled.set(bay,cache);
  }
  return cache.get(name);
}

// One recorded read of a system density matrix: run the compiled operation on rho ⊗ |ready><ready|,
// commit the journal bit and return both branches. Refuses if the pointer is not back at ready.
export function recordRead(bay,setting,rho,options){
  const N=bay.dims.echo,U=compiledRead(bay,setting,options),ready=column(4,0);
  const out=U.mul(kron(rho,ready.mul(ready.t()))).mul(U.t());
  return [1,0].map(bit=>{
    const state=new Mat(N,N);let stray=ZERO;
    for(const [r,c,v] of out.entries()){
      const rs=r%4,cs=c%4;
      if(rs===bit&&cs===bit)state.set(Math.floor(r/4),Math.floor(c/4),v);
      else if(r===c&&rs>1)stray=stray.add(v); // weight left with the pointer set
    }
    if(!stray.zero)throw Error('The pointer did not return to ready.');
    return {bit,hit:bit===1,probability:state.trace(),state};
  });
}

// Classical admission from the booking record. A refusal runs nothing and leaves the input in place.
export function admit(booking){
  const missing=['prepared_source','private_collar_custody','booked_operation'].filter(k=>booking?.[k]!==true);
  return missing.length?{granted:false,refusal:'missing '+missing.join(', '),record:{admission:'refused',missing}}:{granted:true,record:{admission:'granted'}};
}

export const fraction=num=>{const [a,d]=num.rational();return d===1n?String(a):a+'/'+d;};

// ---- certificates of the compiled bay ------------------------------------------------------------
export function certify(bay){
  const {W,J,V,Q,F,S,birth,blank,blankQ,G}=bay,N=bay.dims.echo,{P,E,I,X}=CODE,need=(ok,what)=>{if(!ok)throw Error('Work bay: '+what+'.');};
  need(W.t().mul(W).equals(Mat.eye(W.cols)),'the lifted write is not an isometry');
  need(J.t().equals(J)&&J.mul(J).equals(Mat.eye(N)),'the echo is not a self-inverse involution');
  need(Q.mul(V).equals(V.mul(E)),'the echoed contrast query does not read the singlet');
  need(blankQ.mul(V).equals(V.mul(E))&&!blankQ.equals(Q),'blank and contrast controls must agree only on the code');
  need(F.mul(V).equals(V.mul(P)),'the link predicate does not read the unchanged flux');
  need(birth.equals(V.mul(E).mul(V.t())),'the strict birth does not factor its private collar');
  need(S.equals(X),'the booked exchange is not X on the code');
  for(const A of [F,Q,G,blank])need(flag(A).t().mul(flag(A)).equals(Mat.eye(2*N)),'a flag coupling is not unitary');
  const Jp=kron(J,I2);
  need(Jp.mul(flag(G)).mul(Jp).equals(flag(Q)),'echo, coarse contrast flag and echo do not compile the phase flag');
  need(COPY_AND_RESET.t().mul(COPY_AND_RESET).equals(Mat.eye(4)),'copy and reset is not reversible');
  const ready=column(2,0),one=column(2,1);
  let logged=0,units=0,memory=0,grants=0;const eigen=[];
  for(const [name,A,R] of [['flux',F,P],['phase',Q,E]]){
    const done=compiledRead(bay,name).mul(kron(V,ready,ready));
    need(done.equals(kron(V.mul(I.sub(R)),ready,ready).add(kron(V.mul(R),ready,one))),name+' read does not log its bit and reset the pointer');
    logged++;
    // Grant or refusal: the booked flag is a classical input. The three branches are complete.
    const branches=[kron(A,CODE.P),kron(Mat.eye(N).sub(A),CODE.P),kron(Mat.eye(N),I.sub(CODE.P))];
    need(branches.reduce((s,K)=>s.add(K.t().mul(K)),new Mat(2*N,2*N)).equals(Mat.eye(2*N)),'grant and refusal are not complete');
    const refused=kron(V,one);need(branches[2].mul(refused).equals(refused),'a refusal changed its input');
    grants++;
    for(const [label,Ap,Rp] of [[0,A,R],[1,Mat.eye(N).sub(A),I.sub(R)]]){
      need(Ap.mul(V).equals(V.mul(Rp)),name+' branch leaves the code');
      for(let i=0;i<2;i++)for(let j=0;j<2;j++){
        const u=column(2,i).mul(column(2,j).t());
        need(Ap.mul(V).mul(u).mul(V.t()).mul(Ap).equals(V.mul(Rp).mul(u).mul(Rp).mul(V.t())),name+' selective matrix unit');units++;
        for(let a=0;a<2;a++)for(let b=0;b<2;b++){
          const w=kron(u,column(2,a).mul(column(2,b).t())),PV=kron(V,I2),PA=kron(Ap,I2),LB=kron(Rp,I2);
          need(PA.mul(PV).mul(w).mul(PV.t()).mul(PA).equals(PV.mul(LB).mul(w).mul(LB).mul(PV.t())),name+' spectator matrix unit');memory++;
        }
      }
      const vec=name==='flux'?column(2,label):(label===0?column(2,0).sub(column(2,1)):column(2,0).add(column(2,1)));
      need(Ap.mul(V).mul(vec).equals(V.mul(vec)),name+' eigeninput');
      eigen.push({reader:name,outcome:label===0?'hit':'complement',survives:true,collarRestored:true});
    }
  }
  return {loggedReads:logged,grantOrRefusal:grants,selectiveUnits:units,spectatorUnits:memory,eigeninputs:eigen,
    preferredPhaseQuery:'native absolute load contrast',stagingCollarReturnsBlank:true,
    blankAndContrastAgreeOnlyOnCode:true};
}

// All 49 ordered inputs over the six total-charge sectors, each lifted write an isometry.
export function allColumns(kernel){
  const totals=[...new Set(CHARGE_THIRDS.flatMap(a=>CHARGE_THIRDS.map(b=>a+b)))].sort((a,b)=>a-b);
  return totals.map(total=>{const s=sectorWrite([total,0],kernel);
    if(!s.W.t().mul(s.W).equals(Mat.eye(s.W.cols)))throw Error('A lifted write is not an isometry.');
    if(!s.W.t().mul(s.writtenContrast).mul(s.W).equals(s.nativeContrast))throw Error('The contrast staging collar did not uncompute.');
    return {totalChargeThirds:total,blank:s.W.cols,written:s.W.rows,contrastQueryRestoresStagingCollar:true};});
}

// The reserved adaptive tree: read flux; after a hit read flux again, after the complement read phase;
// then read flux. Every leaf is run through the compiled reads. Label 0 is a hit (journal bit 1).
export function reservedTree(bay){
  const leaves=[];let total=new Mat(bay.dims.echo,bay.dims.echo);
  const {V}=bay,ideal={flux:CODE.P,phase:CODE.E};
  // Each leaf of the compiled reads must equal the ideal code law V·B·ρ·B·V* on the same branch.
  const walk=(rho,code,outcomes,settings)=>{
    if(outcomes.length===3){
      if(!rho.equals(V.mul(code).mul(V.t())))throw Error('A leaf of the reserved tree differs from the code law.');
      leaves.push({outcomes:outcomes.join(''),readers:settings.join(' · '),probability:rho.trace(),state:rho});total=total.add(rho);return;
    }
    const setting=outcomes.length===1&&outcomes[0]===1?'phase':'flux';
    for(const br of recordRead(bay,setting,rho)){
      const B=br.hit?ideal[setting]:I2.sub(ideal[setting]);
      walk(br.state,B.mul(code).mul(B),[...outcomes,br.hit?0:1],[...settings,setting]);
    }
  };
  walk(bay.birth,CODE.E,[],[]);
  const reference=new Mat(2,2).set(0,0,new Num(3n,0n,4n)).set(1,1,new Num(1n,0n,4n));
  if(!total.equals(V.mul(reference).mul(V.t())))throw Error('The reserved tree did not leave the faithful reference.');
  return {leaves,reference:['3/4','1/4']};
}

// Control: copy the private collar coin into an outside register before the phase read.
export function coinCopied(bay){
  let copied=new Mat(bay.dims.echo,bay.dims.echo);
  for(const coin of [0,1]){
    const sel=Mat.diag([...Array(bay.dims.blank).fill(0),...bay.outputs.map(w=>w[0]===coin?1:0)]);
    copied=copied.add(sel.mul(bay.birth).mul(sel));
  }
  return copied;
}
export const hitProbability=(bay,setting,rho)=>recordRead(bay,setting,rho).find(b=>b.hit).probability;

// ---- strict births on a complete sphere ---------------------------------------------------------
// Each birth names both owners and their gateway slots and its service rank. The reading owner is the
// end named by `end` (0 the smaller address, 1 the other); its load before the birth fixes the orientation.
export function strictBirths(level,seed=registeredSeeds.sphere){
  if(!Number.isInteger(level)||level<BAY_LEVELS.min||level>BAY_LEVELS.max)throw Error('Choose a complete sphere of level 1 to 8.');
  const r=nativeRegion({level,seed}),s=settle(r),births=[];
  for(let i=0;i<r.owners;i++)for(let k=0;k<3;k++){
    const w=s.words[3*i+k],j=r.peers[3*i+k];
    if(w===255||w>>4!==1||!(i<j))continue;
    births.push({owners:[i,j],slots:[k,r.back[3*i+k]],loads:[w&3,(w>>2)&3],rank:s.ranks[3*i+k]});
  }
  if(births.length!==s.strict)throw Error('The birth census differs from the settlement.');
  return births;
}
export function mountedBirth(birth,end=0){
  if(end!==0&&end!==1)throw Error('Name the reading end 0 or 1.');
  const owner=birth.owners[end],peer=birth.owners[1-end],load=birth.loads[end];
  const orientation=load===2?'double_to_vacancy':load===0?'vacancy_to_double':null;
  if(!orientation)throw Error('This gateway was not a strict birth.');
  return {owner,peer,slot:birth.slots[end],peerSlot:birth.slots[1-end],rank:birth.rank,orientation};
}

// ---- seeded shots ------------------------------------------------------------------------------
// A shot draws each read from the seed, the shot and the read alone. An exact rational probability p
// gives a hit when a uniform 64-bit word u satisfies u·den < num·2^64.
const MASK=(1n<<64n)-1n;
function mix(x){x=(x+0x9e3779b97f4a7c15n)&MASK;x=((x^(x>>30n))*0xbf58476d1ce4e5b9n)&MASK;x=((x^(x>>27n))*0x94d049bb133111ebn)&MASK;return x^(x>>31n);}
export function draw(seed,shot,read,probability){
  const [num,den]=probability.rational(),u=mix(mix(mix(BigInt(seed))^BigInt(shot))^BigInt(read));
  return u*den<num*(1n<<64n);
}
// Simulate the reserved tree from its exact compiled conditional channels. The seven decision
// prefixes are computed once, then reused across draws; every simulated shot keeps its journal.
export function treeShots(bay,{seed,shots}){
  if(!Number.isSafeInteger(seed)||seed<0)throw Error('A seed is a whole number from 0.');
  if(!Number.isInteger(shots)||shots<1||shots>4096)throw Error('Choose 1 to 4,096 shots.');
  const counts=new Map(),journal=[],prefixes=new Map();
  const build=(rho,outcomes)=>{
    if(outcomes.length===3)return;
    const setting=outcomes.length===1&&outcomes[0]===1?'phase':'flux';
    const branches=recordRead(bay,setting,rho),[ha,hd]=branches[0].probability.rational(),[ta,td]=rho.trace().rational();
    prefixes.set(outcomes.join(''),{setting,probability:ta===0n?ZERO:new Num(ha*td,0n,hd*ta)});
    branches.forEach((br,label)=>build(br.state,[...outcomes,label]));
  };
  build(bay.birth,[]);
  for(let shot=0;shot<shots;shot++){
    const outcomes=[],records=[];
    for(let read=0;read<3;read++){
      const {setting,probability}=prefixes.get(outcomes.join(''));
      const isHit=draw(seed,shot,read,probability);outcomes.push(isHit?0:1);
      records.push({record:read+1,reader:setting,bit:isHit?1:0});
    }
    const leaf=outcomes.join('');counts.set(leaf,(counts.get(leaf)??0)+1);
    journal.push({shot,records});
  }
  const leaves=Array.from({length:8},(_,i)=>i.toString(2).padStart(3,'0'));
  return {seed,shots,evidence:'seeded Monte Carlo simulation of the exact compiled channels',
    compiledPrefixes:prefixes.size,counts:leaves.map(outcomes=>({outcomes,shots:counts.get(outcomes)??0})),journal};
}

// ---- one receipt ------------------------------------------------------------------------------
export function runWorkBay({kernel,level=4,birth:index=0,end=0,incomingFlux=0,seed=1,shots=256,booking,
  pulses=43,exposure=4,coupling=1,steps=512,backend='auto'}={}){
  const births=strictBirths(level);
  if(!Number.isInteger(index)||index<0||index>=births.length)throw Error('Choose a birth from 0 to '+(births.length-1)+' on Level '+level+'.');
  const mount=mountedBirth(births[index],end);
  const admission=admit(booking??{prepared_source:true,private_collar_custody:true,booked_operation:true});
  const bay=workBay({kernel,orientation:mount.orientation,incomingFlux});
  const base={schema:'ldc.work-bay.v2',law:{pin:PIN,
    sources:['model/experiments/joined_seam/replay.py','model/candidate_laws/contrast_memory_spherical_v1/law.py','model/candidate_laws/reciprocal_seam/electric.py']},
    evidence:{
      birth:'A strict birth of the primary settlement replayed from the registered seed'+(level===2?'; the archived Level 2 camera holds the same service word.':'.'),
      write:'The strict column and booked exchange are the shipped kernel’s terms. A fresh matched private preparation is specified at the named replayed birth; no unknown historical state is copied.',
      declared:'Incoming link value, coherent exposure and coupling are declared controls. Exact unphased pair readers are flux-offset independent; the controlled field response can depend on it.',
      commissioned:'The full echo, private work collar, coarse-query staging collar, coherent flag and reset are executable apparatus controls. Their deployment here is not an archived detector acquisition or a physical clock/stress calibration.'},
    labels:'Outcome label 0 is a hit: journal bit 1. Label 1 is the complement: journal bit 0.',
    sphere:{level,seed:registeredSeeds.sphere,births:births.length},
    mount:{...mount,birthIndex:index,readingOwner:mount.owner,incomingFluxThirds:incomingFlux},
    admission:{granted:admission.granted,...(admission.refusal?{refusal:admission.refusal}:{})},
    journal:[admission.record]};
  if(!admission.granted)return {...base,reads:[],note:'The refusal ran no quantum operation and left the input in place.'};
  const certificate=certify(bay),tree=reservedTree(bay);
  const flux=recordRead(bay,'flux',bay.birth),phase=recordRead(bay,'phase',bay.birth);
  return {...base,
    bay:{blankInputs:bay.dims.blank,writtenOutputs:bay.dims.written,echo:bay.dims.echo,
      code:bay.labels.map(([l,r,f])=>({left:STOCK_NAMES[l],right:STOCK_NAMES[r],linkThirds:f})),
      columns:allColumns(kernel),certificate},
    singleReads:{flux:{hit:fraction(flux[0].probability),complement:fraction(flux[1].probability)},
      phase:{hit:fraction(phase[0].probability),complement:fraction(phase[1].probability)}},
    reservedTree:{leaves:tree.leaves.map(l=>({outcomes:l.outcomes,readers:l.readers,probability:fraction(l.probability)})),reference:tree.reference},
    shots:treeShots(bay,{seed,shots}),
    controls:{coinCopiedPhaseHit:fraction(hitProbability(bay,'phase',coinCopied(bay))),intactPhaseHit:fraction(phase[0].probability)},
    clock:'Each read commits one record to the reading owner’s bay journal. The record count orders the reads. No elapsed time or phase is assigned to a record.',
    unified:unifiedReceipt(bay,kernel,{pulses,exposure,coupling,steps,backend}),remaining:REMAINING};
}
