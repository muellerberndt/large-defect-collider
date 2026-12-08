// Verify the bay census: the strict column echo on ten strict sectors and on the strict-only bay, the shipped
// certificates and the reserved tree under that echo, the exact phase gates with the quadrature read, the
// electric factor, the strict births of Levels 1 to 4 with the journal of every reading owner, and the saved
// result. Each claim is recomputed here apart from the module. Altered inputs must be refused. Every check of
// kind separating must fail for a named altered apparatus. The alterations that pass every reading are run
// here as well, with their exact readings.
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workBay,certify,reservedTree,recordRead,coinCopied,hitProbability,strictBirths,mountedBirth,Mat,Num,CODE,kron,flag,COPY_AND_RESET,
  ORIENTATIONS,CHARGE_THIRDS,LOADS,PIN,REMAINING} from '../docs/LSS/work-bay.js';
import {strictColumnEcho,strictOnlyBay,certifyBay,phaseGate,applyGate,phaseHit,recordReadComplex,certifyStrict,strictEmbedding,strictCertificate,strictCertificates,
  assembleCertificate,certificateId,bayCensus,bayCensusReport,canonical,sha256Hex,linkLaw,weakStockLaw,linksBeforeService,laterQuietServices,electricWeight,CMat,
  LINK_VALUES,LINK_REFERENCE,STRICT_REMAINING,APPARATUS,SCHEMA} from '../docs/LSS/bay-census.js';
import {nativeRegion,settle} from '../docs/LSS/native-settlement.js';
import {consensusSphere} from '../docs/LSS/consensus-sphere.js';
import {decodeCamera} from '../docs/LSS/player-camera.js';

const root=fileURLToPath(new URL('..',import.meta.url)),docs=new URL('../docs/LSS/',import.meta.url);
const wasm=readFileSync(new URL('engine/lss.wasm',docs)),kernel=(await WebAssembly.instantiate(wasm)).instance.exports;
const ok=label=>console.log('ok  '+label);
const ZERO=new Num(0n),ONE=new Num(1n),HALF=new Num(1n,0n,2n),R2=new Num(0n,1n,2n),{E,P,I:I2}=CODE;
const orientations=Object.keys(ORIENTATIONS),sectors=orientations.flatMap(orientation=>LINK_VALUES.map(incomingFlux=>({orientation,incomingFlux})));
assert.deepEqual([orientations,LINK_VALUES,LINK_REFERENCE,sectors.length],[['double_to_vacancy','vacancy_to_double'],[-6,-3,0,3,6],0,10]);
const column=(n,i)=>new Mat(n,1).set(i,0,ONE);
const failed=list=>list.filter(c=>!c.pass).map(c=>c.name);
// A second, floating-point reading of an exact matrix, for one check that does not pass through Mat.mul.
const float=x=>(Number(x.a)+Number(x.b)*Math.SQRT2)/Number(x.d);
const dense=M=>Array.from({length:M.rows},(_,r)=>Array.from({length:M.cols},(_,c)=>float(M.get(r,c))));
const times=(A,B)=>A.map(row=>B[0].map((_,j)=>row.reduce((sum,x,k)=>sum+x*B[k][j],0)));
const gap=(A,B)=>Math.max(...A.flatMap((row,i)=>row.map((x,j)=>Math.abs(x-B[i][j]))));
const TREE=[['000','1/2'],['001','0'],['010','0'],['011','0'],['100','1/8'],['101','1/8'],['110','1/8'],['111','1/8']];
const COUNTS=[2,2,16,64,4];
const counts=c=>[c.loggedReads,c.grantOrRefusal,c.selectiveUnits,c.spectatorUnits,c.eigeninputs.length];
// Every reading of one mounted bay that claim 4 names. A bay of one blank input runs certifyBay.
function readings(bay){
  const tree=reservedTree(bay),read=s=>recordRead(bay,s,bay.birth).map(b=>String(b.probability));
  const third=tree.leaves.filter(l=>l.outcomes[2]==='0').reduce((sum,l)=>sum.add(l.probability),ZERO);
  return {counts:counts((bay.dims.blank===1?certifyBay:certify)(bay)),flux:read('flux'),phase:read('phase'),leaves:tree.leaves.map(l=>[l.outcomes,String(l.probability)]),
    reference:tree.reference,third:String(third),coinCopied:String(hitProbability(bay,'phase',coinCopied(bay)))};
}
const LAW={counts:COUNTS,flux:['1/2','1/2'],phase:['1','0'],leaves:TREE,reference:['3/4','1/4'],third:'3/4',coinCopied:'1/2'};

// 1. Claims 1 to 3 on the ten strict sectors of the shipped bay, with J_b built here entry by entry.
const signs={};
for(const {orientation,incomingFlux} of sectors){
  const bay=workBay({kernel,orientation,incomingFlux}),N=bay.dims.echo,n=bay.dims.blank,[a,b]=bay.pair,{V,W,J,G}=bay;
  assert.deepEqual([n,bay.dims.written,N],[8,20,28]);
  const at=bay.inputs.findIndex(w=>w[0]===a&&w[1]===b&&w[2]===incomingFlux);
  const d=Array.from({length:N},(_,i)=>i===at?ONE:i<n?ZERO:W.get(i-n,at).neg()),Jb=new Mat(N,N);
  for(let i=0;i<N;i++)for(let j=0;j<N;j++)Jb.set(i,j,(i===j?ONE:ZERO).sub(d[i].mul(d[j])));
  const echo=strictColumnEcho(bay),Qb=Jb.mul(G).mul(Jb);
  assert.ok(echo.J.equals(Jb)&&echo.Q.equals(Qb)&&echo.column===at);
  // b and β are unit vectors at a right angle, so J_b is a reflection.
  assert.deepEqual(['b','beta'].flatMap(x=>['b','beta'].map(y=>String(echo[x].t().mul(echo[y]).get(0,0)))),['1','0','0','1']);
  assert.ok(Jb.t().equals(Jb)&&Jb.mul(Jb).equals(Mat.eye(N)),'claim 1');
  assert.ok(Jb.mul(echo.b).equals(echo.beta)&&Jb.mul(echo.beta).equals(echo.b));
  // The two intertwining identities: Q_b reads the singlet and the link predicate the unchanged link.
  assert.ok(Qb.t().equals(Qb)&&Qb.mul(Qb).equals(Qb)&&Qb.mul(V).equals(V.mul(E)),'claim 2');
  assert.ok(bay.F.mul(V).equals(V.mul(P)),'the link predicate reads the unchanged link');
  // G is the coarse contrast query of the shipped bay: the two blank inputs that join a double and a vacancy.
  // Q_b is G with the strict input replaced by the birth vector: a projector of rank 2.
  assert.deepEqual([...G.entries()].map(([r,c,v])=>[r,c,String(v)]),bay.inputs.flatMap((w,i)=>w[0]+w[1]===6&&w[0]*w[1]===0?[[i,i,'1']]:[]));
  assert.equal(G.trace().toString(),'2');
  assert.ok(Qb.equals(echo.beta.mul(echo.beta.t()).add(G).sub(echo.b.mul(echo.b.t()))));
  assert.equal(String(Qb.trace()),'2');
  assert.ok(Jb.mul(V).equals(J.mul(V))&&Jb.mul(echo.b).equals(J.mul(echo.b)),'claim 3');
  // The two echoes are different operators that agree on the code and on b.
  assert.equal(Jb.sub(J).e.size,79);
  // The premises: β = V s with s the singlet up to sign, and Wᵀ V has the one row of the strict input.
  const s=V.t().mul(echo.beta),written=new Mat(bay.dims.written,2);
  for(const [r,c,v] of V.entries()){assert.ok(r>=n);written.set(r-n,c,v);}
  assert.ok(V.mul(s).equals(echo.beta)&&s.mul(s.t()).equals(E)&&W.t().mul(written).equals(column(n,at).mul(s.t())));
  signs[orientation]??=[String(s.get(0,0)),String(s.get(1,0))];
  assert.deepEqual([String(s.get(0,0)),String(s.get(1,0))],signs[orientation]);
  // The same identities in floating point, multiplied here without Mat.mul.
  const [fJ,fV,fG,fE]=[Jb,V,G,E].map(dense),fQ=times(times(fJ,fG),fJ);
  assert.ok(gap(times(fQ,fV),times(fV,fE))<1e-12&&gap(times(fJ,fJ),dense(Mat.eye(N)))<1e-12&&gap(times(fJ,fV),times(dense(J),fV))<1e-12);
  // Claim 4: the shipped certificates and the tree with J_b and Q_b, and the same leaf states as under J.
  const mounted={...bay,J:Jb,Q:Qb};
  assert.deepEqual(readings(mounted),LAW);
  // On a bay of eight blank inputs certifyBay is certify.
  assert.deepEqual([certifyBay(mounted),certifyBay(bay)],[certify(mounted),certify(bay)]);
  const mine=reservedTree(mounted).leaves,shipped=reservedTree(bay).leaves;
  assert.ok(mine.every((l,i)=>l.state.equals(shipped[i].state)));
}
assert.deepEqual(signs,{double_to_vacancy:['−√2/2','√2/2'],vacancy_to_double:['√2/2','−√2/2']});
ok('ten strict sectors: J_b is a reflection, Q_b V = V E, F V = V P, J_b V = J V, and certify, the tree and the coin control hold with J_b');

// 2. Claim 5: the strict-only bay. Its echo is J_b of the sector on five words, and the identity elsewhere.
//    PLACES names those five words in the basis of the sector: the strict input, then the four written words.
const PLACES={double_to_vacancy:[6,16,17,26,27],vacancy_to_double:[1,8,9,18,19]};
for(const {orientation,incomingFlux} of sectors){
  const calls=new Set(),logged={...kernel,electric_term_count:(op,l,r)=>{calls.add(op+':'+l+','+r);return kernel.electric_term_count(op,l,r);}};
  const only=strictOnlyBay({kernel:logged,orientation,incomingFlux}),full=workBay({kernel,orientation,incomingFlux}),echo=strictColumnEcho(full);
  // The kernel is asked for the strict repair and for the booked exchange of the two code words, and for nothing else.
  const [a,b]=ORIENTATIONS[orientation];
  assert.deepEqual([...calls].sort(),['0:'+a+','+b,'1:4,5','1:5,4']);
  assert.deepEqual([only.dims.blank,only.dims.written,only.dims.echo,only.inputs],[1,4,5,[[a,b,incomingFlux]]]);
  assert.deepEqual(only.outputs.map(w=>w.slice(0,4)),[0,1].flatMap(coin=>[[coin,a===6?2:-2,4,5],[coin,a===6?2:-2,5,4]]));
  assert.deepEqual(only.labels,full.labels);
  const W=only.W,J=new Mat(5,5);
  assert.deepEqual([0,1,2,3].map(i=>String(W.get(i,0))),['1/2','−1/2','1/2','−1/2']);
  for(let i=0;i<4;i++){J.set(1+i,0,W.get(i,0));J.set(0,1+i,W.get(i,0));for(let j=0;j<4;j++)J.set(1+i,1+j,(i===j?ONE:ZERO).sub(W.get(i,0).mul(W.get(j,0))));}
  assert.ok(only.J.equals(J)&&strictColumnEcho(only).J.equals(J),'the canonical echo of the one-column isometry is J_b');
  const at=[echo.column,...only.outputs.map(w=>full.dims.blank+full.outputs.findIndex(x=>x.join()===w.join()))];
  assert.deepEqual(at,PLACES[orientation]);
  for(let i=0;i<28;i++)for(let j=0;j<28;j++){
    const p=at.indexOf(i),q=at.indexOf(j);
    assert.ok(echo.J.get(i,j).eq(p>=0&&q>=0?J.get(p,q):i===j?ONE:ZERO),'J_b of the sector at '+i+','+j);
  }
  assert.ok(only.Q.equals(only.birth),'on the strict-only bay the phase test is the projector on the birth vector');
  assert.ok(only.Q.mul(only.V).equals(only.V.mul(E))&&only.F.mul(only.V).equals(only.V.mul(P)));
  // On five words the coarse contrast query is the blank flag, so the blank control is the phase test. certify of
  // work-bay.js refuses the bay for that alone. certifyBay requires only that the blank control reads the singlet.
  assert.ok(only.G.equals(only.blank)&&only.blankQ.equals(only.Q));
  assert.throws(()=>certify(only),/^Error: Work bay: blank and contrast controls must agree only on the code\.$/);
  assert.equal(certifyBay(only).blankAndContrastAgreeOnlyOnCode,false);
  assert.deepEqual(readings(only),LAW);
}
ok('ten strict-only bays of one blank input and four written words: the same echo, certificates, tree and coin control; certify refuses them only because their blank control is their phase test');

// 3. The phase gate. The code factors, the pointer, the powers, and the reads against a two-level calculation.
//    First the complex layer on one-by-one matrices: e^{−iπ/4} squared is −i, as a product and as a Kronecker product.
{
  const cell=(re,im)=>new CMat(new Mat(1,1).set(0,0,re),new Mat(1,1).set(0,0,im)),u=cell(R2,R2.neg()),minusI=cell(ZERO,ONE.neg());
  assert.ok(u.mul(u).equals(minusI)&&u.kron(u).equals(minusI)&&u.dagger().mul(u).equals(cell(ONE,ZERO))&&u.add(u).sub(u).equals(u)&&!u.dagger().equals(u));
  assert.ok(CMat.diag([[R2,R2.neg()],[ZERO,ONE.neg()]]).mul(CMat.diag([[R2,R2.neg()],[ONE,ZERO]])).equals(CMat.diag([[ZERO,ONE.neg()],[ZERO,ONE.neg()]])));
}
const COS=[ONE,R2,ZERO,R2.neg(),ONE.neg(),R2.neg(),ZERO,R2,ONE],SIN=[ZERO,R2,ONE,R2,ZERO,R2.neg(),ONE.neg(),R2.neg(),ZERO];
for(let k=0;k<=8;k++)assert.ok(Math.abs(float(COS[k])-Math.cos(k*Math.PI/4))<1e-12&&Math.abs(float(SIN[k])-Math.sin(k*Math.PI/4))<1e-12);
const half=x=>String(x.mul(HALF));
const COSINE=COS.map(c=>half(ONE.add(c))),MINUS=SIN.map(s=>half(ONE.sub(s))),PLUS=SIN.map(s=>half(ONE.add(s)));
assert.deepEqual(COSINE,['1','(2 + √2)/4','1/2','(2 − √2)/4','0','(2 − √2)/4','1/2','(2 + √2)/4','1']);
assert.deepEqual(MINUS,['1/2','(2 − √2)/4','0','(2 − √2)/4','1/2','(2 + √2)/4','1','(2 + √2)/4','1/2']);
assert.deepEqual(PLUS,['1/2','(2 + √2)/4','1','(2 + √2)/4','1/2','(2 − √2)/4','0','(2 − √2)/4','1/2']);
// Two-level calculation: amplitudes (c0, c1) as pairs [re, im]; the phase hit is |c0 − c1|²/2.
const cmul=([a,b],[c,d])=>[a.mul(c).sub(b.mul(d)),a.mul(d).add(b.mul(c))];
const hitOf=(c0,c1)=>{const re=c0[0].sub(c1[0]),im=c0[1].sub(c1[1]);return String(re.mul(re).add(im.mul(im)).mul(HALF));};
const U=[R2,R2.neg()],QUARTER=[ZERO,ONE.neg()];   // e^{−iπ/4} and e^{−iπ/2}
{
  let c0=[R2,ZERO];const c1=[R2.neg(),ZERO],two=[[],[],[]];
  for(let k=0;k<=8;k++){
    if(k)c0=cmul(c0,U);
    two[0].push(hitOf(c0,c1));two[1].push(hitOf(cmul(c0,QUARTER),c1));two[2].push(hitOf(cmul(cmul(cmul(c0,QUARTER),QUARTER),QUARTER),c1));
  }
  assert.deepEqual(two,[COSINE,MINUS,PLUS]);
}
for(const build of [workBay,strictOnlyBay])for(const {orientation,incomingFlux} of sectors){
  const bay=build({kernel,orientation,incomingFlux}),N=bay.dims.echo,echo=strictColumnEcho(bay),mounted={...bay,J:echo.J,Q:echo.Q};
  const ready=column(2,0),codeReady=CMat.real(kron(bay.V,ready)),all=CMat.real(Mat.eye(2*N)),quarter=phaseGate(bay,'pi/4'),right=phaseGate(bay,'pi/2');
  for(const [gate,[re,im]] of [[quarter,[R2,R2.neg()]],[right,[ZERO,ONE.neg()]]]){
    assert.ok(gate.R.dagger().mul(gate.R).equals(all));
    // R keeps bay ⊗ ready: no entry leads from a ready pointer to a set pointer.
    for(const part of [gate.R.re,gate.R.im])for(const [r,c] of part.entries())assert.ok(c%2||r%2===0);
    assert.ok(gate.R.mul(codeReady).equals(codeReady.mul(new CMat(Mat.diag([re,ONE]),Mat.diag([im,ZERO])))));
    // The gate commutes with the link predicate, so it leaves every flux reading in place.
    const FI=CMat.real(kron(bay.F,I2));
    assert.ok(gate.R.mul(FI).equals(FI.mul(gate.R)));
  }
  let power=all;
  for(let k=1;k<=8;k++){
    power=power.mul(quarter.R);
    if(k===2)assert.ok(power.equals(right.R));
    assert.equal(power.mul(codeReady).equals(codeReady),k===8);
  }
  assert.ok(power.equals(all));
  const start=CMat.real(bay.birth),read=[[],[],[],[]];
  let rho=start,sigma=start;
  for(let k=0;k<=8;k++){
    if(k){
      rho=applyGate(quarter,rho);
      const next=applyGate(quarter,sigma,{published:true}),F=bay.F,G=Mat.eye(N).sub(F);
      // The first published gate leaves F ρ F + (I − F) ρ (I − F). Each later one returns that state, so the
      // hit of 1/2 holds after every count k ≥ 1.
      assert.ok(k>1?next.equals(sigma):next.equals(CMat.real(F.mul(bay.birth).mul(F).add(G.mul(bay.birth).mul(G)))));
      sigma=next;
    }
    const one=applyGate(right,rho);
    read[0].push(String(phaseHit(mounted,rho)));read[1].push(String(phaseHit(mounted,one)));
    read[2].push(String(phaseHit(mounted,applyGate(right,applyGate(right,one)))));read[3].push(String(phaseHit(mounted,sigma)));
  }
  assert.ok(rho.equals(start));
  assert.deepEqual(read,[COSINE,MINUS,PLUS,['1',...Array(8).fill('1/2')]]);
  // A recorded read of a complex state returns the two probabilities and nothing else.
  assert.deepEqual(recordReadComplex(mounted,'flux',start).map(x=>[x.bit,x.hit,String(x.probability),Object.keys(x).length]),[[1,true,'1/2',3],[0,false,'1/2',3]]);
}
ok('R(pi/4) and R(pi/2) on twenty bays: pointer back at ready, code factor e^{−iθ} on the unchanged link, order 8, hits (1 + cos(kπ/4))/2');
ok('quadrature: one more R(pi/2) reads (1 − sin(kπ/4))/2 and its adjoint (1 + sin(kπ/4))/2; a copied pointer reads 1/2 for every k ≥ 1');

// 4. The electric factor. The weight w(ℓ) = (1/2)(ℓ/3)² of a link value ℓ in thirds is a supplied convention,
//    typed once here. The exponents are rationals times g. The relative phase per application is g(1/2 + f/3)
//    for a double at the reading owner and g(1/2 − f/3) for a vacancy. At g = π/2 a word turns by 2·w(ℓ) eighth
//    turns, a whole number for every link value of the ten sectors.
const weight=l=>new Num(BigInt(l*l),0n,18n);
const eighths=l=>{const [turns,parts]=weight(l).add(weight(l)).rational();assert.equal(parts,1n);return Number(turns);};
assert.ok([-9,-6,-3,0,3,6,9].every(l=>weight(l).eq(electricWeight(l))));
const moved={},relative={},turns={};
for(const {orientation,incomingFlux:f} of sectors){
  const bay=workBay({kernel,orientation,incomingFlux:f}),links=[...bay.inputs.map(w=>w[2]),...bay.outputs.map(w=>w[4])];
  const [f0,f1]=[bay.labels[0][2],bay.labels[1][2]],double=orientation==='double_to_vacancy';
  assert.equal(f0,f);
  assert.ok(Mat.diag(links.map(weight)).mul(bay.V).equals(bay.V.mul(Mat.diag([weight(f0),weight(f1)]))));
  assert.deepEqual([...new Set(links)].sort((x,y)=>x-y),[f0,f1].sort((x,y)=>x-y));
  // The general form of the relative phase per g: (3 + 2f)/6 = 1/2 + f/3, or (3 − 2f)/6 = 1/2 − f/3.
  assert.ok(weight(f1).sub(weight(f0)).eq(new Num(BigInt(3+(double?2:-2)*f),0n,6n)));
  (moved[orientation]??=[]).push(f1-f0);(relative[orientation]??=[]).push(String(weight(f1).sub(weight(f0))));
  // At g = π/2 the factor of a word with link ℓ is the eighth root of unity of 2·w(ℓ) eighth turns. The moved
  // word turns by t eighth turns against the unchanged one per application.
  const unit=l=>{const m=eighths(l)%8;return [COS[m],SIN[m].neg()];},D=CMat.diag(links.map(unit)),code=CMat.real(bay.V);
  assert.ok(D.mul(code).equals(code.mul(CMat.diag([unit(f0),unit(f1)]))));
  const echo=strictColumnEcho(bay),mounted={...bay,J:echo.J,Q:echo.Q},right=phaseGate(bay,'pi/2'),t=eighths(f1)-eighths(f0),turn=k=>((k*t)%8+8)%8;
  let rho=CMat.real(bay.birth);
  for(let k=0;k<=8;k++){
    if(k)rho=D.mul(rho).mul(D.dagger());
    assert.deepEqual([String(phaseHit(mounted,rho)),String(phaseHit(mounted,applyGate(right,rho)))],[COSINE[turn(k)],PLUS[turn(k)]]);
  }
  (turns[orientation]??=[]).push(t);
}
assert.deepEqual(turns,{double_to_vacancy:[-3,-1,1,3,5],vacancy_to_double:[5,3,1,-1,-3]});
assert.deepEqual(moved,{double_to_vacancy:[3,3,3,3,3],vacancy_to_double:[-3,-3,-3,-3,-3]});
assert.deepEqual(relative,{double_to_vacancy:['−3/2','−1/2','1/2','3/2','5/2'],vacancy_to_double:['5/2','3/2','1/2','−1/2','−3/2']});
ok('electric factor under the supplied weight w(ℓ) = (1/2)(ℓ/3)²: relative phase g(1/2 + f/3) for a double at the reading owner, g(1/2 − f/3) for a vacancy, g/2 at the link reference');

// 5. The certificates. Each is written out here in full from the tables above: the names of its 104 checks in
//    order, the kind of each, every value, the code words, the dimensions, the certificate of the other end
//    and the three conditions that remain with the reader. The digest is SHA-256 of that body in canonical JSON.
for(const text of ['','abc','a'.repeat(55),'a'.repeat(56),'a'.repeat(64),'π√2 − '.repeat(999)])
  assert.equal(sha256Hex(text),createHash('sha256').update(text).digest('hex'));
const ordered=value=>value===null||typeof value!=='object'?value:Array.isArray(value)?value.map(ordered)
  :Object.fromEntries(Object.keys(value).sort().map(k=>{assert.ok(!/^\d+$/.test(k));return [k,ordered(value[k])];}));
const digest=({sha256,...body})=>createHash('sha256').update(JSON.stringify(ordered(body))).digest('hex');
const ROOTS=['1','√2/2 − (√2/2)·i','−i','−√2/2 − (√2/2)·i','−1','−√2/2 + (√2/2)·i','i','√2/2 + (√2/2)·i'];   // e^{−imπ/4}, m = 0..7
const whole=x=>String(new Num(BigInt(x)));
// Item 1 of the remaining conditions is worded for the echo of the strict column. Items 2 and 3 are the shipped ones.
// The fourth shipped item calibrates the clock and the response of the unified instrument, which the census does not run.
const ITEM1='Admit the echo of the strict column, the exchange of the blank strict input and its written image on five words, as a private booked operation.';
assert.deepEqual([STRICT_REMAINING,REMAINING.length,REMAINING[0]===ITEM1],[[ITEM1,REMAINING[1],REMAINING[2]],4,false]);
const sep='separating',con='construction';
function certificateBody({orientation,incomingFlux:f}){
  // f′ is the moved link value. The electric factor at g = π/2 turns the moved word by t eighth turns per application.
  const double=orientation==='double_to_vacancy',f1=f+(double?3:-3),t=eighths(f1)-eighths(f),turn=k=>((k*t)%8+8)%8,gates=[0,1,2,3,4,5,6,7,8];
  const root=l=>ROOTS[eighths(l)%8],yes=(kind,name,value='0 residual entries')=>({name,kind,pass:true,value});
  const lower='lower weak',upper='upper weak';
  // The checks of a bay of n blank inputs and N words.
  const bay=(n,N)=>[
    yes(sep,'b and β = W b are unit vectors at a right angle',{b_b:'1',beta_beta:'1',b_beta:'0'}),
    yes(con,'claim 1: J_b is symmetric'),yes(sep,'claim 1: J_b J_b = I'),yes(con,'J_b b = β'),yes(sep,'J_b β = b'),
    yes(con,'J_b fixes every basis word outside b and the written strict words',{movedWords:'5',fixedWords:String(N-5)}),
    yes(sep,'J_b fixes the code vector V·(1, 1)ᵀ'),
    yes(con,'claim 2: Q_b is symmetric'),yes(sep,'claim 2: Q_b Q_b = Q_b'),yes(sep,'claim 2: Q_b V = V E'),
    yes(sep,'Q_b = β βᵀ + G − b bᵀ',{trace:n===1?'1':'2'}),
    yes(sep,'claim 3: J_b V = J V',{entriesWhereJ_bAndJDiffer:n===1?'0':'79'}),yes(sep,'claim 3: J_b b = J b'),
    yes(sep,'premise: β = V s',{s:double?['−√2/2','√2/2']:['√2/2','−√2/2']}),yes(sep,'premise: s sᵀ = E, the singlet'),
    yes(con,'the code lies in the written words',{codeEntriesOnBlankInputs:'0'}),
    yes(n===1?con:sep,'premise: Wᵀ V = e_b sᵀ, the code is at a right angle to the written image of every other input',{otherInputs:String(n-1)}),
    ...(n===1?[yes(sep,'claim 5: the canonical echo of the one-column isometry is J_b')]:[]),
    yes(sep,'claim 4: F V = V P, the link predicate reads the unchanged link'),
    yes(sep,'claim 4: certify with J_b and Q_b',{loggedReadIdentities:'2',bookkeeping:{grantOrRefusal:'2',selectiveUnits:'16',spectatorUnits:'64',eigeninputs:'4'}}),
    yes(sep,'claim 4: single reads of the birth',{fluxHit:'1/2',fluxComplement:'1/2',phaseHit:'1',phaseComplement:'0'}),
    yes(sep,'claim 4: reserved tree leaves',TREE.map(([outcomes,probability])=>outcomes+': '+probability)),
    yes(con,'claim 4: unconditioned final code diag(3/4, 1/4)',{reference:['3/4','1/4']}),
    yes(con,'claim 4: third read, flux hit',{hit:'3/4'}),
    yes(sep,'claim 4: every leaf state equals the leaf under the bay’s own echo',{leaves:'8'}),
    yes(sep,'control: collar coin copied before the phase read',{intactPhaseHit:'1',coinCopiedPhaseHit:'1/2'}),
    ...['pi/4','pi/2'].flatMap((theta,i)=>[yes(con,'R('+theta+') is unitary'),
      yes(con,'R('+theta+') returns the pointer to ready on every bay basis input',{basisInputs:String(N),entriesLeavingReady:'0'}),
      yes(sep,'R('+theta+') V = V diag(e^{−iθ}, 1) with the pointer at ready',{codeFactors:[ROOTS[i+1],'1']}),
      yes(con,'R('+theta+') commutes with the link predicate')]),
    yes(con,'R(pi/4)² = R(pi/2)'),yes(con,'R(pi/4)⁸ = I'),yes(sep,'R(pi/4) has order 8 on the code',{order:'8'}),
    yes(con,'eight gates R(pi/4) return the birth state'),
    yes(sep,'phase hit after k gates R(pi/4) is (1 + cos(kπ/4))/2, k = 0..8',COSINE),
    yes(sep,'flux hit after k gates R(pi/4) is 1/2, k = 0..8',Array(9).fill('1/2')),
    yes(sep,'quadrature with one more R(pi/2): (1 − sin(kπ/4))/2, k = 0..8',MINUS),
    yes(sep,'quadrature with the adjoint quarter gate R(pi/2)³: (1 + sin(kπ/4))/2, k = 0..8',PLUS),
    yes(con,'control: the published gate leaves F ρ F + (I − F) ρ (I − F)'),
    yes(con,'control: a second published gate leaves that state unchanged'),
    yes(sep,'control: pointer copied before the uncompute, phase hit 1/2 for k = 1..8',['1',...Array(8).fill('1/2')]),
    yes(sep,'electric factor: H V = V diag(w(f), w(f′)) for H = diag(w(ℓ))',{unchangedLinkThirds:whole(f),movedLinkThirds:whole(f1),
      exponentUnchangedPerG:String(weight(f)),exponentMovedPerG:String(weight(f1)),relativePhasePerG:String(weight(f1).sub(weight(f)))}),
    yes(sep,'electric factor at g = π/2: D V = V diag(e^{−iπw(f)/2}, e^{−iπw(f′)/2})',{codeFactors:[root(f),root(f1)],relativeEighthTurnsPerApplication:whole(t)}),
    yes(sep,'electric factor at g = π/2: phase hit after k applications is (1 + cos(k t π/4))/2, t the relative eighth turns',gates.map(k=>COSINE[turn(k)])),
    yes(sep,'electric factor at g = π/2 with one more R(pi/2): (1 + sin(k t π/4))/2',gates.map(k=>PLUS[turn(k)]))];
  return {id:'strict-column/'+orientation+'/link='+f,orientation,incomingLinkThirds:f,
    otherEnd:'strict-column/'+(double?'vacancy_to_double':'double_to_vacancy')+'/link='+(-f),
    code:[{word:0,left:double?lower:upper,right:double?upper:lower,linkThirds:f,link:'unchanged'},
      {word:1,left:double?upper:lower,right:double?lower:upper,linkThirds:f1,link:'moved'}],
    dims:{fullSector:{blank:8,written:20,echo:28},strictOnly:{blank:1,written:4,echo:5}},
    checks:{fullSector:bay(8,28),strictOnly:bay(1,5),embedding:[
      yes(sep,'claim 5: J_b restricted to b and the four strict words is the strict-only echo',{basisWords:PLACES[orientation].map(String)}),
      yes(sep,'claim 5: J_b is the strict-only echo on those words and the identity on the others',{otherWords:'23'}),
      yes(sep,'Q_b is the strict-only test on those words and the coarse contrast query on the other words'),
      yes(sep,'the code of the full sector is the strict-only code'),yes(sep,'the birth of the full sector is the strict-only birth'),
      yes(sep,'the link predicate agrees on those words'),
      yes(sep,'the booked exchange and the code labels agree',{labels:JSON.stringify(double?[[5,4,f],[4,5,f1]]:[[4,5,f],[5,4,f1]])})]},
    counts:{fullSector:{checks:48,separating:30,construction:18},strictOnly:{checks:49,separating:30,construction:19},embedding:{checks:7,separating:7,construction:0}},
    remaining:[ITEM1,REMAINING[1],REMAINING[2]],pass:true};
}
const certificates=strictCertificates({kernel}),byId=new Map(certificates.map(c=>[c.id,c]));
assert.deepEqual(certificates.map(c=>c.id),sectors.map(s=>certificateId(s.orientation,s.incomingFlux)));
certificates.forEach((c,i)=>{
  const {sha256,...body}=c,text=JSON.stringify(ordered(certificateBody(sectors[i])));
  assert.deepEqual(body,certificateBody(sectors[i]),c.id);
  assert.deepEqual([canonical(body),sha256],[text,createHash('sha256').update(text).digest('hex')],c.id);
});
assert.equal(new Set(certificates.map(c=>c.sha256)).size,10);
ok('ten certificates, each with 67 separating and 37 construction checks written out here in full, all passing, each with the SHA-256 of its canonical JSON');

//    The two ends of one bay. The certificate of the double at the reading owner at link value f and the
//    certificate of the vacancy at −f hold the same words with the two owners exchanged, the contrast and the
//    link value negated and the collar coin exchanged. The write changes sign on the two blank strict inputs
//    and on no other input, so the echoes, the phase test, the flags, the code and the birth are the same
//    operators up to that sign of two basis words.
for(const f of LINK_VALUES){
  const [A,B]=[['double_to_vacancy',f],['vacancy_to_double',-f]].map(([orientation,incomingFlux])=>workBay({kernel,orientation,incomingFlux}));
  const n=A.dims.blank,N=A.dims.echo,find=(list,word)=>list.findIndex(w=>w.join()===word.join());
  const place=[...A.inputs.map(([a,b,link])=>find(B.inputs,[b,a,-link])),...A.outputs.map(([coin,contrast,l,r,link])=>n+find(B.outputs,[1-coin,-contrast,r,l,-link]))];
  assert.deepEqual([...place].sort((x,y)=>x-y),Array.from({length:N},(_,i)=>i));
  const sign=[...A.inputs.map(([a,b])=>Math.abs(a-b)===6?-1:1),...A.outputs.map(()=>1)];
  assert.equal(sign.filter(x=>x<0).length,2);
  const carried=(M,signed)=>{const R=new Mat(N,N);for(const [r,c,v] of M.entries())R.set(place[r],place[c],signed&&sign[r]*sign[c]<0?v.neg():v);return R;};
  const [eA,eB]=[A,B].map(strictColumnEcho),code=new Mat(N,2),write=new Mat(B.W.rows,B.W.cols);
  for(const [r,c,v] of A.V.entries())code.set(place[r],c,v);
  for(const [r,c,v] of A.W.entries())write.set(place[n+r]-n,place[c],sign[c]<0?v.neg():v);
  assert.ok(write.equals(B.W)&&code.equals(B.V)&&A.S.equals(B.S));
  assert.ok(carried(A.F).equals(B.F)&&carried(A.blank).equals(B.blank)&&carried(A.G).equals(B.G)&&carried(A.birth).equals(B.birth));
  assert.ok(carried(eA.J,true).equals(eB.J)&&carried(eA.Q,true).equals(eB.Q)&&carried(A.J,true).equals(B.J)&&!carried(eA.J).equals(eB.J));
  assert.deepEqual([byId.get(certificateId('double_to_vacancy',f)).otherEnd,byId.get(certificateId('vacancy_to_double',-f)).otherEnd],
    [certificateId('vacancy_to_double',-f),certificateId('double_to_vacancy',f)]);
}
ok('the ten certificates are five bays seen from their two ends: the same words with the owners exchanged, the link negated and the coin exchanged');

// 6. The census of Levels 1 to 4, replayed here from the settlement words with a plain search over enrolled gateways.
//    The census runs no reader. Each mount takes the certificate of its orientation at the declared link reference.
const law=linkLaw(kernel);
assert.deepEqual(law,{quietOrderedPairs:47,quietChangeThirds:[0],withheldOrderedPairs:49,withheldChangeThirds:[0],
  strictChangeThirdsAtTheLeftOwner:{double_to_vacancy:[0,3],vacancy_to_double:[-3,0]}});
// One stock has load 2, the double, and one stock has load 0, the vacancy. A strict service of loads 2 and 0 is
// therefore the strict repair of that pair, in one of the two orientations.
assert.deepEqual([LOADS.indexOf(2),LOADS.lastIndexOf(2),LOADS.indexOf(0),LOADS.lastIndexOf(0),ORIENTATIONS],[6,6,0,0,{double_to_vacancy:[6,0],vacancy_to_double:[0,6]}]);
const transposed=w=>(w&240)|((w&3)<<2)|((w>>2)&3);
function replayed(level,seed){
  const region=nativeRegion({level,seed}),s=settle(region),n=region.owners,mounts=[];
  // One reciprocal service word and one rank per gateway: the settlement served it once.
  for(let i=0;i<3*n;i++){
    const j=region.peers[i],t=3*j+region.back[i];
    assert.ok(s.words[i]!==255&&region.peers[t]===Math.floor(i/3)&&region.back[t]===i%3&&s.words[t]===transposed(s.words[i])&&s.ranks[t]===s.ranks[i]);
  }
  const journal=owner=>{
    const depth=new Int32Array(n).fill(-1),queue=[owner],shells=[];
    depth[owner]=0;
    for(let head=0;head<queue.length;head++){
      const a=queue[head];
      for(let k=0;k<3;k++){
        const b=region.peers[3*a+k];
        if(s.words[3*a+k]>>4===3||depth[b]>=0)continue;
        depth[b]=depth[a]+1;shells[depth[b]-1]=(shells[depth[b]-1]??0)+1;queue.push(b);
      }
    }
    return {lastProductiveVersion:shells.length,records:shells.length+1,originsHeld:queue.length-1,shells};
  };
  const strictAt=new Uint8Array(n);
  let birth=0;
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){
    const w=s.words[3*i+k],j=region.peers[3*i+k],t=region.back[3*i+k],rank=s.ranks[3*i+k];
    if(w>>4!==1||i>j)continue;
    assert.ok(++strictAt[i]===1&&++strictAt[j]===1,'an owner in two strict births');
    for(const end of [0,1]){
      const [readingOwner,peer,slot,peerSlot,own,far]=end?[j,i,t,k,w>>2&3,w&3]:[i,j,k,t,w&3,w>>2&3];
      const orientation=own===2&&far===0?'double_to_vacancy':own===0&&far===2?'vacancy_to_double':null;
      assert.ok(orientation,'a strict service joins loads 2 and 0');
      // The other gateways of the reading owner with a higher rank: each is a quiet service that finds load 1
      // at this owner, the load that the birth leaves.
      let later=0;
      for(let q=0;q<3;q++){
        const word=s.words[3*readingOwner+q];
        if(q===slot||s.ranks[3*readingOwner+q]<=rank)continue;
        assert.deepEqual([word>>4,word&3],[0,1],'a service after the birth is quiet and finds load 1');
        later++;
      }
      const certificate=byId.get(certificateId(orientation,0));
      mounts.push({level,birth,end,readingOwner,peer,slot,peerSlot,serviceRank:rank,orientation,loadsBefore:{readingOwner:own,peer:far},
        linkReferenceThirds:0,laterQuietServices:later,journal:journal(readingOwner),certificate:{id:certificate.id,sha256:certificate.sha256}});
    }
    birth++;
  }
  return {mounts,settlement:{gateways:s.gateways,strict:s.strict,quiet:s.quiet,abstained:s.abstained,highestServiceRank:s.maxDepth}};
}
const own=new Map([1,2,3,4].map(level=>[level,replayed(level)]));
function auditLevel(entry,{mounts,settlement}=own.get(entry.level)){
  assert.deepEqual(entry.mounts,mounts);
  assert.deepEqual(entry.settlement,settlement);
  const versions=mounts.map(m=>m.journal.lastProductiveVersion),split=o=>mounts.filter(m=>m.orientation===o).length,first=o=>mounts.filter(m=>!m.end&&m.orientation===o).length;
  // The two mounts of birth number b are the entries 2b and 2b + 1.
  const later=Array.from({length:mounts.length/2},(_,b)=>mounts[2*b].laterQuietServices+mounts[2*b+1].laterQuietServices);
  assert.deepEqual(entry.summary,{births:mounts.length/2,mounts:mounts.length,
    orientations:{double_to_vacancy:split('double_to_vacancy'),vacancy_to_double:split('vacancy_to_double'),
      readingEnd0:{double_to_vacancy:first('double_to_vacancy'),vacancy_to_double:first('vacancy_to_double')}},
    certificates:{ids:[certificateId('double_to_vacancy',0),certificateId('vacancy_to_double',0)],allPass:true},linkReferenceThirds:0,
    afterBirth:{birthsWithALaterQuietService:later.filter(count=>count).length,laterQuietServices:later.reduce((sum,count)=>sum+count,0)},
    lastProductiveVersion:{least:Math.min(...versions),greatest:Math.max(...versions)}});
  // Every strict service joins loads 2 and 0, so the strict services are the births.
  assert.deepEqual(entry.links,{referenceThirds:0,source:'declared reference',gateways:settlement.gateways,servicesPerGateway:1,
    strictServices:mounts.length/2,ownersInTwoStrictBirths:0});
  assert.equal(settlement.strict,mounts.length/2);
  for(const m of entry.mounts)assert.equal(m.journal.shells.reduce((sum,x)=>sum+x,0),m.journal.originsHeld);
}
const censuses=[1,2,3,4].map(level=>bayCensus({kernel,level,certificates:new Map(byId)}));
censuses.forEach(entry=>auditLevel(entry));
// Pinned readings of the four spheres: level, owners, births, mounts, births whose smaller address held the
// double, least and greatest last productive version of a reading owner, origins held by a reading owner.
// The address order is a label of the replay, a diagnostic of the computation.
assert.deepEqual(censuses.map(c=>[c.level,c.owners,c.summary.births,c.summary.mounts,c.summary.orientations.readingEnd0.double_to_vacancy,
  c.summary.lastProductiveVersion.least,c.summary.lastProductiveVersion.greatest,c.mounts[0].journal.originsHeld]),
  [[1,80,3,6,3,11,11,79],[2,320,20,40,15,22,28,316],[3,1280,61,122,30,43,49,1277],[4,5120,218,436,107,86,97,5112]]);
assert.deepEqual(censuses[0].mounts.map(m=>[m.readingOwner,m.peer,m.slot,m.peerSlot,m.serviceRank,m.journal.shells.join(' ')]),[
  [1,3,1,0,36,'3 4 5 9 10 11 11 10 10 4 2'],[3,1,0,1,36,'2 4 6 6 10 11 12 10 11 6 1'],[10,11,1,1,32,'3 6 7 10 12 10 11 7 6 5 2'],
  [11,10,1,1,32,'3 5 8 9 11 13 10 7 8 4 1'],[25,66,0,2,8,'3 5 6 9 10 11 11 11 7 5 1'],[66,25,2,0,8,'3 6 7 9 12 12 11 8 6 4 1']]);
// The shipped readers: the births of work-bay.js and the last versions of the consensus reader.
for(const census of censuses){
  const births=strictBirths(census.level),model=consensusSphere({level:census.level}),place=new Map(model.keys.map((owner,i)=>[owner,i]));
  assert.equal(births.length*2,census.mounts.length);
  assert.equal(births.filter(b=>b.loads[0]===2).length,census.summary.orientations.readingEnd0.double_to_vacancy);
  for(const m of census.mounts){
    assert.deepEqual(mountedBirth(births[m.birth],m.end),{owner:m.readingOwner,peer:m.peer,slot:m.slot,peerSlot:m.peerSlot,rank:m.serviceRank,orientation:m.orientation});
    // Every reading owner lies in observer 0's component, whose reader holds its last productive version.
    assert.equal(model.last[place.get(m.readingOwner)],m.journal.lastProductiveVersion);
    assert.equal(model.observers,m.journal.originsHeld+1);
  }
}
ok('Levels 1 to 4: 3, 20, 61 and 218 births at both ends, journals by a plain search and by the consensus reader; each mount selects its certificate at the declared link reference 0, which no owner reads');

//    After its birth an owner of the pair can be served again. Pinned per level: births with such a service at
//    one of the two owners, births, the count of those services, and births with such a service at both owners.
//    Each is quiet and finds load 1 at the owner (asserted in the replay above). The kernel on the two stocks
//    that a birth leaves, read here from its raw term table: on each of the 24 ordered pairs with a weak stock at
//    a side, the repair and the withheld comparison are one term that returns both stocks at amplitude 1, with
//    no coin and no charge moved.
assert.deepEqual(censuses.map(c=>[c.summary.afterBirth.birthsWithALaterQuietService,c.summary.births,c.summary.afterBirth.laterQuietServices]),
  [[2,3,2],[17,20,39],[52,61,118],[196,218,396]]);
assert.deepEqual([1,2,3,4].map(level=>{
  const {mounts}=own.get(level);
  return Array.from({length:mounts.length/2},(_,b)=>mounts[2*b].laterQuietServices>0&&mounts[2*b+1].laterQuietServices>0).filter(Boolean).length;
}),[0,9,26,84]);
const WEAK={weakStocks:['upper weak','lower weak'],operations:['repair','withhold'],placements:56,kernelEntries:48,identityTerms:56};
assert.deepEqual(weakStockLaw(kernel),WEAK);
{
  let entries=0;
  for(const op of [0,2])for(let l=0;l<7;l++)for(let r=0;r<7;r++){
    if(![4,5].includes(l)&&![4,5].includes(r))continue;
    const read=field=>kernel.electric_term_value(op,l,r,0,field);
    assert.deepEqual([kernel.electric_term_count(op,l,r),read(0),read(1),read(2),read(3)<0,read(5)],[1,l,r,2,true,0]);
    entries++;
  }
  assert.equal(entries,48);
}
ok('after its birth an owner is served again on 2 of 3, 17 of 20, 52 of 61 and 196 of 218 births, each time by a quiet service; the kernel writes one identity term on a weak stock in all 56 placements');

// 7. The archived Level 2 camera records changes of link values. At each strict gateway the two owners record
//    opposite changes, and the change at the reading owner is 0 or the step of its orientation: 3 thirds where
//    it held the double, −3 where it held the vacancy. Every quiet gateway records 0. The archive is silent on
//    the value before the birth.
{
  const camera=decodeCamera(JSON.parse(readFileSync(new URL('data/player-electric/birth-level2.json',docs)))),cells=new Map(camera.cells.map(c=>[c.offset,c]));
  const tally={};
  for(const m of censuses[1].mounts){
    const change=cells.get(m.readingOwner).electric[m.slot],[unchanged,movedLink]=byId.get(m.certificate.id).code.map(w=>w.linkThirds),step=movedLink-unchanged;
    assert.equal(step,m.orientation==='double_to_vacancy'?3:-3);
    assert.ok(change===0||change===step);
    assert.equal(change+cells.get(m.peer).electric[m.peerSlot],0,'the two owners record opposite changes');
    const name=m.orientation+' '+(change===0?'unchanged':'moved');tally[name]=(tally[name]??0)+1;
  }
  assert.deepEqual(tally,{'double_to_vacancy moved':12,'vacancy_to_double moved':12,'double_to_vacancy unchanged':8,'vacancy_to_double unchanged':8});
  const quiet=camera.gateways.filter(g=>!g.strict&&g.outward!==null);
  assert.deepEqual([quiet.length,quiet.filter(g=>g.outward!==0).length,camera.gateways.filter(g=>g.strict).length],[391,0,20]);
}
ok('Level 2 archive: the recorded changes at the 20 strict gateways are the step of the orientation (12 births) or 0 (8 births), opposite at the two owners; 391 quiet gateways record 0');

// 8. The saved result: the module's report, the tool's bytes, and the options of the tool.
const saved=readFileSync(new URL('../science/bay_census/results.json',import.meta.url),'utf8'),result=JSON.parse(saved);
const report=bayCensusReport({kernel}),receipt=JSON.parse(readFileSync(new URL('engine/module.json',docs),'utf8'));
function auditReport(found){
  const {source,...rest}=found;
  // The engine module that compiled the certificates is the shipped one, with the receipt's digest and electric pin.
  assert.deepEqual([receipt.sha256,receipt.electric_pin],[createHash('sha256').update(wasm).digest('hex'),PIN]);
  assert.deepEqual(source,{...source,release:'20261203-electric-seams-v1',seed:'2026120113',electric_pin:PIN,
    engine_module_sha256:receipt.sha256,native_kernel_sha256:'18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1'});
  assert.deepEqual([found.schema,SCHEMA,found.certificates.length],['ldc.bay-census.v1','ldc.bay-census.v1',10]);
  for(const c of found.certificates){
    assert.equal(c.sha256,digest(c),'certificate digest');
    assert.deepEqual(c,byId.get(c.id));
  }
  assert.deepEqual(found.levels.map(l=>l.level),[1,2,3,4]);
  found.levels.forEach(entry=>auditLevel(entry));
  // The link reference is declared, with its source. The report carries the three remaining conditions, the
  // apparatus by source and the kernel on the stocks that a birth leaves.
  assert.deepEqual(found.linkBeforeBirth.kernel,law);
  assert.deepEqual([found.linkBeforeBirth.referenceThirds,found.linkBeforeBirth.source,found.law.electricPin],[0,'declared reference',PIN]);
  assert.deepEqual(found.remaining,[ITEM1,REMAINING[1],REMAINING[2]]);
  assert.deepEqual(found.afterBirth.kernel,WEAK);
  assert.deepEqual([found.apparatus,Object.keys(found.apparatus).sort(),['kernelTerms','commissioned','declared'].map(source=>found.apparatus[source].length)],
    [APPARATUS,['commissioned','declared','kernelTerms'],[2,5,2]]);
  // A negative fraction string carries U+2212. A JSON number carries the ASCII hyphen-minus.
  const lowest=found.certificates[0],phase=lowest.checks.fullSector.find(c=>c.name.startsWith('electric factor: H V')).value.relativePhasePerG;
  assert.deepEqual([lowest.incomingLinkThirds,phase,phase.codePointAt(0)],[-6,'−3/2',0x2212]);
  const phrases=[
    [found.reading,[/census of the replay/,/No single observer holds it/,/A version is no elapsed time/,/commissioned apparatus/,/No reading is an archived detector acquisition/,
      /runs no reader on a sphere/,/D is no time that two owners share/,/A service rank places a service after the earlier services at its two owners and their neighbours\. It is no time\./]],
    [found.linkBeforeBirth.statement,[/declared reference of the law, from which the law counts changes\. No owner reads it\./]],
    [found.linkBeforeBirth.declared,[/fixes no absolute value/]],
    [found.linkBeforeBirth.forced,[/serves each gateway once/,/move no charge/,/No field step runs in the settlement/,/at its prepared value when the birth is served/]],
    [found.linkBeforeBirth.dependence,[/g\(1\/2 \+ f\/3\) or g\(1\/2 − f\/3\)/,/g\/2 is the value at the reference/]],
    [found.afterBirth.statement,[/fresh private copy of the birth/,/Each such service is quiet/,/one identity term/]],
    [found.assignment.statement,[/Two premises/]],
    [found.assignment.premises.join(' '),[/joins loads 2 and 0/,/strict repair of the stock double facing the stock vacancy/,/refuses a difference/]],
    [found.assignment.bays,[/one bay seen from its two ends/,/five bays/]],
    [found.assignment.seed,[/belong to the seed of the replay/,/holds for every seed/]],
    [found.apparatus.commissioned.join(' '),[/adjoint is no operation of the shipped kernel/,/private collar/,/two link flags around the phase e\^\{−iθ\} on the set pointer/]],
    [found.apparatus.declared.join(' '),[/reference of the law/,/electric weight/]],
    [found.conventions.ends,[/label of the replay, a diagnostic of the computation/]],
    [found.conventions.kinds,[/separating fails for an altered apparatus that the verifier names/,/construction holds for every column and every 0\/1 flag/]],
    [found.conventions.instrument,[/logged-read identity of both compiled reads/,/two intertwining identities F V = V P and Q_b V = V E/,/bookkeeping/]],
    [found.conventions.phaseGate,[/two link flags around the phase e\^\{−iθ\} on the set pointer/,/commissioned apparatus/,/is no time/]],
    [found.conventions.electricFactor,[/supplied convention w\(ℓ\) = \(1\/2\)\(ℓ\/3\)²/,/g\(1\/2 \+ f\/3\)/,/g\(1\/2 − f\/3\)/,/it is g\/2 in both orientations/,/No check derives the weight/]],
    [found.conventions.values,[/U\+2212/,/ASCII hyphen-minus/]]];
  for(const [text,list] of phrases)for(const phrase of list)assert.match(text,phrase);
  assert.deepEqual(rest,report);
}
auditReport(result);
assert.equal(JSON.stringify(ordered(report.levels)),JSON.stringify(ordered(censuses)));
assert.match(saved,/"incomingLinkThirds": ?-6/);
// The saved document lists the keys of every record in sorted order.
const sortedKeys=value=>value===null||typeof value!=='object'||(Array.isArray(value)?value.every(sortedKeys)
  :Object.keys(value).every((k,i,all)=>(!i||all[i-1]<k)&&sortedKeys(value[k])));
assert.ok(sortedKeys(result)&&!sortedKeys({b:1,a:2}));
const run=(...args)=>spawnSync(process.execPath,['tools/bay-census.mjs',...args],{cwd:root,encoding:'utf8',maxBuffer:1<<28});
const fresh=run();
assert.equal(fresh.status,0,fresh.stderr);
assert.equal(fresh.stdout,saved,'the tool reproduces the saved result byte for byte');
const help=run('--help'),helpText=help.stdout.replace(/\s+/g,' ');
assert.equal(help.status,0);
for(const phrase of [/census of the replay/,/no elapsed time/,/no reading is an archived detector acquisition/,/runs no reader on a sphere/,/D is no time that two owners share/,
  /A service rank places a service after the earlier services at its two owners and their neighbours\. It is no time\./,
  /declared reference of the law, from which the law counts changes\. No owner reads it\./,/three conditions that remain with the reader/])assert.match(helpText,phrase);
assert.deepEqual([run('--level','0').status,run('--level','7').status,run('--seed','x').status,run('--levl','1').status],[2,2,2,2]);
const one=JSON.parse(run('--level','1','--seed','7').stdout);
assert.deepEqual([one.levels.length,one.levels[0].level,one.source.seed,one.levels[0].seed],[1,1,'7','7']);
// Another seed gives another sphere, replayed here as well: five births, last productive versions 11 to 13.
// The counts belong to the seed. Every strict service of that sphere joins loads 2 and 0 as well, so each of
// its mounts takes one of the same two certificates.
auditLevel(one.levels[0],replayed(1,'7'));
assert.deepEqual([one.levels[0].summary.births,one.levels[0].summary.lastProductiveVersion,one.certificates.length],[5,{least:11,greatest:13},10]);
// The tool writes the same bytes to a file under either name of the option. It refuses an absent folder and
// two files. The temporary folder goes away on every exit, also after a failed assertion.
const folder=mkdtempSync(join(tmpdir(),'ldc-bay-census-'));
process.on('exit',()=>rmSync(folder,{recursive:true,force:true}));
for(const option of ['--out','--output']){
  const file=join(folder,option.slice(2)+'.json'),written=run(option,file);
  assert.deepEqual([written.status,written.stdout,readFileSync(file,'utf8')===saved],[0,'',true],option);
}
assert.deepEqual([run('--out',join(folder,'absent','x.json')).status,run('--out',join(folder,'a.json'),'--output',join(folder,'b.json')).status],[2,2]);
ok('the saved result equals the module’s report and the tool’s output byte for byte, printed or written to a file');

// 9. Controls that must fail.
const PHASE_READS=['phase hit after k gates R(pi/4) is (1 + cos(kπ/4))/2, k = 0..8','quadrature with one more R(pi/2): (1 − sin(kπ/4))/2, k = 0..8',
  'quadrature with the adjoint quarter gate R(pi/2)³: (1 + sin(kπ/4))/2, k = 0..8','control: pointer copied before the uncompute, phase hit 1/2 for k = 1..8'];
const AFTER_FACTOR=['electric factor at g = π/2: phase hit after k applications is (1 + cos(k t π/4))/2, t the relative eighth turns',
  'electric factor at g = π/2 with one more R(pi/2): (1 + sin(k t π/4))/2'];
const FLUX_HITS='flux hit after k gates R(pi/4) is 1/2, k = 0..8',LEAVES='claim 4: reserved tree leaves',OWN_TREE='claim 4: every leaf state equals the leaf under the bay’s own echo';
const LINK_READS='claim 4: F V = V P, the link predicate reads the unchanged link',CERTIFY='claim 4: certify with J_b and Q_b',SINGLE='claim 4: single reads of the birth';
{
  const bay=workBay({kernel}),N=bay.dims.echo,n=bay.dims.blank,echo=strictColumnEcho(bay);
  // An echo built on another column: the blank input of the opposite strict pair, or a quiet input.
  for(const wrong of [1,0,5]){
    assert.notEqual(wrong,echo.column);
    const b=column(N,wrong),beta=new Mat(N,1);
    for(let r=0;r<bay.dims.written;r++)beta.set(n+r,0,bay.W.get(r,wrong));
    const d=b.sub(beta),J=Mat.eye(N).sub(d.mul(d.t())),Q=J.mul(bay.G).mul(J);
    assert.ok(J.t().equals(J)&&J.mul(J).equals(Mat.eye(N)));
    assert.ok(!Q.mul(bay.V).equals(bay.V.mul(E)),'a wrong column must fail claim 2');
    assert.ok(Q.mul(bay.V).e.size===0,'the wrong echo never brings the code to its blank input');
    assert.throws(()=>certify({...bay,J,Q}),/does not read the singlet/);
    assert.equal(String(hitProbability({...bay,J,Q},'phase',bay.birth)),'0');
  }
  // A strict column with its signs stripped, altered in place: the bay keeps its own echo, test and birth.
  // J_b of that column is a reflection that reads the other code vector, so every phase reading is the
  // complement of the law. The lists below are the complete lists of failed checks, in order.
  const stripped=strictOnlyBay({kernel});
  for(const [r,c,v] of [...stripped.W.entries()])stripped.W.set(r,c,HALF);
  const plus=strictColumnEcho(stripped),T=I2.sub(E);
  assert.ok(!plus.Q.mul(stripped.V).equals(stripped.V.mul(E))&&plus.Q.mul(stripped.V).equals(stripped.V.mul(T)));
  assert.deepEqual(failed(certifyStrict(stripped)),['J_b fixes the code vector V·(1, 1)ᵀ','claim 2: Q_b V = V E','claim 3: J_b V = J V','claim 3: J_b b = J b',
    'premise: s sᵀ = E, the singlet','claim 5: the canonical echo of the one-column isometry is J_b',CERTIFY,SINGLE,
    'control: collar coin copied before the phase read',...PHASE_READS,...AFTER_FACTOR]);
  // The reserved tree does not separate the two phase readers. Its one phase read follows a flux complement,
  // where both code vectors are hit with 1/4, and the last flux read gives 1/8 on each branch. The single
  // phase read of the birth separates them: 1 under J_b of the shipped column, 0 under this one.
  const other={...stripped,J:plus.J,Q:plus.Q};
  assert.deepEqual([reservedTree(other).leaves.map(l=>[l.outcomes,String(l.probability)]),String(hitProbability(other,'phase',stripped.birth))],[TREE,'0']);
  // The link predicate replaced by the blank flag: the flux reader and the gate lose the code, in the sector
  // and in the strict-only bay. The reserved tree is refused under J_b and under the bay's own echo. Every
  // identity of the echo and of the phase test stands.
  const blind={...workBay({kernel})},blindOnly={...strictOnlyBay({kernel})};
  blind.F=blind.blank;blindOnly.F=blindOnly.blank;
  const BLIND=[LINK_READS,CERTIFY,SINGLE,LEAVES,OWN_TREE,'R(pi/4) V = V diag(e^{−iθ}, 1) with the pointer at ready',
    'R(pi/2) V = V diag(e^{−iθ}, 1) with the pointer at ready','R(pi/4) has order 8 on the code',PHASE_READS[0],FLUX_HITS,...PHASE_READS.slice(1),AFTER_FACTOR[1]];
  const lost=certifyStrict(blind),value=name=>lost.find(c=>c.name===name).value;
  assert.deepEqual([failed(lost),failed(certifyStrict(blindOnly))],[BLIND,BLIND]);
  assert.equal(value(CERTIFY),'refused: Work bay: the link predicate does not read the unchanged flux.');
  assert.deepEqual([value(LEAVES),value(OWN_TREE)],Array(2).fill('refused: A leaf of the reserved tree differs from the code law.'));
  // A refused tree lists neither the final code nor the third read.
  assert.ok(!lost.some(c=>c.name==='claim 4: unconditioned final code diag(3/4, 1/4)'||c.name==='claim 4: third read, flux hit'));
  // Under that predicate the phase hit of the birth is 1 and its flux hit 0 after every count of gates.
  assert.deepEqual(value(PHASE_READS[0]),Array(9).fill('1'));
  assert.deepEqual(value(FLUX_HITS),Array(9).fill('0'));
  assert.deepEqual(value(SINGLE),{fluxHit:'0',fluxComplement:'1',phaseHit:'1',phaseComplement:'0'});
  // The certificate compiled on that bay fails, under the id of the genuine one and with another digest.
  const forged=assembleCertificate(blind,strictOnlyBay({kernel})),genuine=byId.get(certificateId('double_to_vacancy',0));
  assert.deepEqual([forged.id,forged.pass,forged.sha256===digest(forged),forged.sha256===genuine.sha256],[genuine.id,false,true,false]);
  assert.ok(failed(forged.checks.embedding).includes('the link predicate agrees on those words')&&failed(forged.checks.strictOnly).length===0);
  // Its refused tree lists neither of the two checks that follow from the leaves.
  assert.deepEqual(forged.counts.fullSector,{checks:46,separating:30,construction:16});
  assert.throws(()=>assembleCertificate(workBay({kernel,incomingFlux:3}),strictOnlyBay({kernel})),/differ in orientation or incoming link value/);
  // A census over a book that holds the failing certificate reports it in its summary and in its three mounts.
  const spoiled=bayCensus({kernel,level:1,certificates:new Map([[forged.id,forged]])});
  assert.deepEqual([spoiled.summary.certificates.allPass,spoiled.mounts.filter(m=>m.certificate.sha256===forged.sha256).length],[false,3]);
  // A link value that is no whole number of charge units: no certificate, and the list of such a bay fails on
  // the refused electric factor at g = π/2.
  assert.throws(()=>strictCertificate({kernel,orientation:'double_to_vacancy',incomingFlux:1}),/multiple of 3 thirds/);
  assert.throws(()=>assembleCertificate(workBay({kernel,incomingFlux:-2}),strictOnlyBay({kernel,incomingFlux:-2})),/multiple of 3 thirds/);
  const fractional=certifyStrict(workBay({kernel,incomingFlux:1}));
  assert.deepEqual([failed(fractional),fractional.at(-1)],[['electric factor'],
    {name:'electric factor',kind:sep,pass:false,value:'refused: The electric factor at g = π/2 takes a link value in whole charge units.'}]);
  // A column that is no unit vector gives no reflection. An echo that leaves the code in place differs from
  // J_b on the code, in the sector and in the strict-only bay.
  const short=strictOnlyBay({kernel}),idle={...strictOnlyBay({kernel}),J:Mat.eye(5)};
  short.W.set(3,0,ZERO);
  const cut=certifyStrict(short);
  for(const name of ['b and β = W b are unit vectors at a right angle','claim 1: J_b J_b = I','J_b β = b','claim 2: Q_b Q_b = Q_b','premise: β = V s'])
    assert.ok(failed(cut).includes(name),name);
  assert.deepEqual(cut[0].value,{b_b:'1',beta_beta:'3/4',b_beta:'0'});
  // The tree with J_b of that column is refused. The tree under the bay's own echo runs, and its check fails
  // for want of leaves under J_b.
  assert.deepEqual([cut.find(c=>c.name===LEAVES).value,cut.find(c=>c.name===OWN_TREE)],
    ['refused: A leaf of the reserved tree differs from the code law.',{name:OWN_TREE,kind:sep,pass:false,value:'no leaves under J_b'}]);
  // With the identity as own echo the tree under that echo is refused. The checks with J_b and Q_b stand.
  const OWN_ECHO=['claim 3: J_b V = J V','claim 3: J_b b = J b'];
  const idleSector=certifyStrict({...bay,J:Mat.eye(N)});
  assert.deepEqual(failed(idleSector),[...OWN_ECHO,OWN_TREE]);
  assert.equal(idleSector.find(c=>c.name===OWN_TREE).value,'refused: A leaf of the reserved tree differs from the code law.');
  assert.ok(idleSector.find(c=>c.name===LEAVES).pass&&idleSector.length===48);
  assert.deepEqual(failed(certifyStrict(idle)),[...OWN_ECHO,'claim 5: the canonical echo of the one-column isometry is J_b',OWN_TREE]);
  // A failed identity is listed with its residual entries. Here the residual is V (I − 2E) = V X: each of the
  // four code entries moves to the other code word.
  assert.ok(plus.Q.mul(stripped.V).sub(stripped.V.mul(E)).equals(stripped.V.mul(CODE.X)));
  assert.equal(certifyStrict(stripped).find(c=>c.name==='claim 2: Q_b V = V E').value,'left − right has 4 entries: (1,0) √2/2; (2,1) √2/2; (3,0) √2/2; (4,1) √2/2');
  // A gate without its uncompute leaves the pointer set and is refused. An unknown angle is refused.
  const gate=phaseGate(bay,'pi/4'),half1=CMat.real(flag(bay.F)).mul(gate.R);
  assert.throws(()=>applyGate({...gate,R:half1},CMat.real(bay.birth)),/did not return to ready/);
  assert.throws(()=>phaseGate(bay,'pi/3'),/pi\/4 or pi\/2/);
  // An altered kernel: a sign-stripped or coin-stripped strict repair is refused by both bays and by the census.
  const altered=(field,change)=>({...kernel,electric_term_value:(op,l,r,b,f)=>{const v=kernel.electric_term_value(op,l,r,b,f);return f===field?change(v,op):v;}});
  for(const broken of [altered(2,(v,op)=>op===0?Math.abs(v):v),altered(3,(v,op)=>op===0&&v>=0?0:v)]){
    assert.throws(()=>strictOnlyBay({kernel:broken}),/differs from the joined write/);
    assert.throws(()=>bayCensus({kernel:broken,level:1}),/differs from the joined write/);
  }
  // The booked exchange of the code: a wrong charge, half a unit, and a target outside the code.
  assert.throws(()=>strictOnlyBay({kernel:altered(5,(v,op)=>op===1?v+1:v)}),/wrong charge/);
  assert.throws(()=>strictOnlyBay({kernel:altered(2,(v,op)=>op===1?1:v)}),/not one unit term/);
  const astray={...kernel,electric_term_value:(op,l,r,b,f)=>op===1?[6,0,2,-1,0,CHARGE_THIRDS[6]-CHARGE_THIRDS[l]][f]:kernel.electric_term_value(op,l,r,b,f)};
  assert.throws(()=>strictOnlyBay({kernel:astray}),/leaves the strict code/);
  // The link law: a quiet repair or a withheld comparison that moves charge or changes a stock, and a repair
  // of several terms on a pair that is no strict pair.
  assert.throws(()=>linkLaw(altered(5,(v,op)=>op===0?v+3:v)),/quiet repair changed its input/);
  assert.throws(()=>linkLaw(altered(1,(v,op)=>op===0?(v+1)%7:v)),/quiet repair changed its input/);
  assert.throws(()=>linkLaw(altered(5,(v,op)=>op===2?v+3:v)),/withheld comparison changed its input/);
  assert.throws(()=>linkLaw(altered(0,(v,op)=>op===2?(v+1)%7:v)),/withheld comparison changed its input/);
  assert.throws(()=>linkLaw({...kernel,electric_term_count:(op,l,r)=>op===0&&l===1&&r===1?4:kernel.electric_term_count(op,l,r)}),/several terms is not a strict repair/);
  // The kernel on a weak stock: a withheld comparison of (upper weak, colour 1) that returns another stock at
  // either side, half the amplitude, a coin or a moved charge, and a repair of that pair with four terms.
  const onWeak=(field,value)=>({...kernel,electric_term_value:(op,l,r,b,f)=>op===2&&l===4&&r===1&&f===field?value:kernel.electric_term_value(op,l,r,b,f)});
  for(const [field,value] of [[0,5],[1,2],[2,1],[3,0],[5,3]])assert.throws(()=>weakStockLaw(onWeak(field,value)),/changed a stock that a strict birth leaves/);
  assert.throws(()=>weakStockLaw({...kernel,electric_term_count:(op,l,r)=>op===0&&l===4&&r===1?4:kernel.electric_term_count(op,l,r)}),/changed a stock that a strict birth leaves/);
  // An altered settlement record: a gateway whose two words or ranks disagree, a strict service of other loads,
  // a second strict birth at one owner, and a gateway count that differs.
  const region=nativeRegion({level:1}),s=settle(region),withWords=change=>{const words=Uint8Array.from(s.words);change(words);return {...s,words};};
  assert.deepEqual(linksBeforeService(region,s),{referenceThirds:0,source:'declared reference',gateways:120,servicesPerGateway:1,strictServices:3,ownersInTwoStrictBirths:0});
  assert.throws(()=>linksBeforeService(region,withWords(w=>{w[0]^=1;})),/lacks its one reciprocal service record/);
  assert.throws(()=>linksBeforeService(region,{...s,ranks:Uint16Array.from(s.ranks,(x,i)=>i?x:x+1)}),/lacks its one reciprocal service record/);
  assert.throws(()=>linksBeforeService(region,{...s,gateways:s.gateways+1}),/gateway count differs/);
  const i=s.words.findIndex(w=>w>>4===1),owner=Math.floor(i/3),birthSlot=i%3,slot=(birthSlot+1)%3,peer=region.peers[3*owner+slot],back=region.back[3*owner+slot];
  assert.throws(()=>linksBeforeService(region,withWords(w=>{w[3*owner+slot]=2|1<<4;w[3*peer+back]=2<<2|1<<4;})),/two strict births/);
  const far=region.peers[i],farSlot=region.back[i];
  for(const loads of [2|2<<2,0,1|1<<2,2|1<<2])
    assert.throws(()=>linksBeforeService(region,withWords(w=>{w[i]=loads|1<<4;w[3*far+farSlot]=transposed(loads|1<<4);})),/joined other loads than 2 and 0/);
  // The services at one owner after its birth. A quiet service of a higher rank counts. A service of another
  // status, of a lower rank or of the rank of the birth does not.
  const rank=s.ranks[i],[first,second]=[0,1,2].filter(q=>q!==birthSlot).map(q=>3*owner+q);
  const counted=(status,served)=>laterQuietServices({words:Uint8Array.from(s.words,(w,at)=>at===first?1|1<<2|status<<4:w),
    ranks:Uint16Array.from(s.ranks,(r,at)=>at===first?served:at===second?0:r)},owner,rank);
  assert.deepEqual([counted(0,rank+1),counted(0,rank-1),counted(0,rank),counted(3,rank+1),counted(1,rank+1)],[1,0,0,0,0]);
  // An altered region. Gateway (0, 0) leads to owner j at slot t.
  const j=region.peers[0],t=region.back[0],withRegion=change=>{const peers=region.peers.slice(),backs=region.back.slice();change(peers,backs);return {...region,peers,back:backs};};
  assert.ok(j>0);
  // A gateway without a peer, and a gateway that the settlement did not serve.
  assert.throws(()=>linksBeforeService(withRegion(peers=>{peers[0]=-1;}),s),/no peer or no service record/);
  assert.throws(()=>linksBeforeService(region,withWords(w=>{w[0]=255;w[3*j+t]=255;})),/no peer or no service record/);
  // The far end names another owner x, one whose gateway at slot 0 also leads to a slot t.
  const x=Array.from({length:region.owners},(_,o)=>o).find(o=>o!==0&&o!==j&&region.back[3*o]===t);
  assert.ok(x>0);
  assert.throws(()=>linksBeforeService(withRegion(peers=>{peers[3*j+t]=x;}),s),/do not name each other/);
  // Two owners joined by two gateways whose back slots are crossed. Gateway (0, 1) is joined with gateway
  // (j, p), their former peers with each other, and the two back slots at owner 0 are exchanged.
  const m=region.peers[1],u=region.back[1],p=(t+1)%3,y=region.peers[3*j+p],v=region.back[3*j+p];
  assert.equal(new Set([0,j,m,y]).size,4);
  const joined=(peers,backs)=>{peers[1]=j;backs[1]=p;peers[3*j+p]=0;backs[3*j+p]=1;peers[3*m+u]=y;backs[3*m+u]=v;peers[3*y+v]=m;backs[3*y+v]=u;};
  assert.throws(()=>linksBeforeService(withRegion((peers,backs)=>{joined(peers,backs);[backs[0],backs[1]]=[backs[1],backs[0]];}),s),/do not name each other/);
  // Without the crossing the two ends name each other, and the reader stops at the service record.
  assert.throws(()=>linksBeforeService(withRegion(joined),s),/lacks its one reciprocal service record/);
  // Inputs outside the domain of a reader.
  assert.throws(()=>strictColumnEcho({...bay,incomingFlux:99}),/no blank strict input/);
  assert.throws(()=>recordReadComplex(bay,'phase',new CMat(bay.birth,bay.birth)),/Hermitian/);
  assert.throws(()=>new CMat(Mat.eye(2),Mat.eye(3)),/shapes differ/);
  assert.throws(()=>strictEmbedding(bay,strictOnlyBay({kernel,incomingFlux:3})),/missing from the full sector/);
  assert.throws(()=>strictOnlyBay({kernel,incomingFlux:1.5}),/whole number of charge thirds/);
  assert.throws(()=>strictOnlyBay({}),/strict-only bay compiles against the shipped kernel/);
  assert.throws(()=>bayCensus({level:1}),/bay census compiles its certificates against the shipped kernel/);
  assert.throws(()=>bayCensusReport({}),/bay census compiles its certificates against the shipped kernel/);
  assert.throws(()=>strictOnlyBay({kernel,orientation:'sideways'}),/orientation/);
  assert.throws(()=>bayCensus({kernel,level:9}),/level 1 to 8/);
}
ok('a wrong column, a sign-stripped column, a blank flag as link predicate, a gate without its uncompute, a link value off the charge units, an altered kernel, an altered settlement record and an altered region are refused');

// 10. The kinds of the named checks. Each alteration below is run through the module's own list, on the
//     strict-only bay and on the sector. Every check of kind separating fails in at least one of them. No check
//     of kind construction fails in any, and no failure appears under another name.
const strictColumn=bay=>strictColumnEcho(bay).column;
const ALTERED={
  'a strict column with its signs stripped':bay=>{const at=strictColumn(bay);for(const [r,c] of [...bay.W.entries()])if(c===at)bay.W.set(r,c,HALF);return bay;},
  'a strict column that is no unit vector':bay=>{const at=strictColumn(bay),last=[...bay.W.entries()].filter(([,c])=>c===at).at(-1);bay.W.set(last[0],at,ZERO);return bay;},
  'the blank flag as link flag':bay=>({...bay,F:bay.blank}),
  'the identity as the bay’s own echo':bay=>({...bay,J:Mat.eye(bay.dims.echo)}),
  'a coarse contrast query on one written word':bay=>({...bay,G:Mat.diag(Array.from({length:bay.dims.echo},(_,i)=>i===bay.dims.blank?1:0))}),
  'code columns exchanged':bay=>({...bay,V:bay.V.mul(CODE.X)}),
  // The sector alone holds a second strict input. Its column has weight on the code.
  'the strict column exchanged with the column of the opposite strict input':bay=>{
    const at=strictColumn(bay),[l,r]=bay.pair,opposite=bay.inputs.findIndex(w=>w[0]===r&&w[1]===l),W=new Mat(bay.W.rows,bay.W.cols);
    assert.ok(opposite>=0&&opposite!==at);
    for(const [row,c,v] of bay.W.entries())W.set(row,c===at?opposite:c===opposite?at:c,v);
    return {...bay,W};},
};
const SECTOR_ONLY='the strict column exchanged with the column of the opposite strict input';
const failsUnder=(build,alteration)=>failed(certifyStrict(ALTERED[alteration](build({kernel}))));
for(const build of [strictOnlyBay,workBay]){
  const genuine=certifyStrict(build({kernel})),kindOf=new Map(genuine.map(c=>[c.name,c.kind])),cases=new Map(genuine.map(c=>[c.name,0]));
  assert.deepEqual([failed(genuine),kindOf.size],[[],genuine.length]);
  for(const alteration of Object.keys(ALTERED)){
    if(build===strictOnlyBay&&alteration===SECTOR_ONLY)continue;
    for(const c of certifyStrict(ALTERED[alteration](build({kernel}))))if(!c.pass){
      assert.equal(kindOf.get(c.name),c.kind,alteration+': '+c.name);
      cases.set(c.name,cases.get(c.name)+1);
    }
  }
  for(const c of genuine)assert.equal(cases.get(c.name)>0,c.kind===sep,build.name+': '+c.name);
  assert.deepEqual([genuine.filter(c=>c.kind===sep).length,genuine.filter(c=>c.kind===con).length],build===workBay?[30,18]:[30,19]);
  // The form of Q_b fails for a coarse contrast query that misses b. Both electric identities fail when the code
  // columns are exchanged, because code word 0 then carries the moved link.
  assert.ok(failsUnder(build,'a coarse contrast query on one written word').includes('Q_b = β βᵀ + G − b bᵀ'));
  const exchanged=failsUnder(build,'code columns exchanged');
  assert.ok(exchanged.includes('electric factor: H V = V diag(w(f), w(f′)) for H = diag(w(ℓ))')&&exchanged.includes('electric factor at g = π/2: D V = V diag(e^{−iπw(f)/2}, e^{−iπw(f′)/2})'));
}
// certifyBay gives the result or the refusal of certify on every altered sector, as built and with J_b and Q_b.
{
  const outcome=(run,bay)=>{try{return run(bay);}catch(error){return error.message;}};
  for(const alteration of Object.keys(ALTERED)){
    const altered=ALTERED[alteration](workBay({kernel}));
    assert.deepEqual(outcome(certifyBay,altered),outcome(certify,altered),alteration);
    let mounted=null;
    try{const echo=strictColumnEcho(altered);mounted={...altered,J:echo.J,Q:echo.Q};}catch{}
    if(mounted)assert.deepEqual(outcome(certifyBay,mounted),outcome(certify,mounted),alteration+', mounted');
  }
}
// The second premise of the derivation fails in a sector whose strict input takes the column of the opposite
// strict input: that column has weight on the code.
assert.ok(failsUnder(workBay,SECTOR_ONLY).includes('premise: Wᵀ V = e_b sᵀ, the code is at a right angle to the written image of every other input'));
// The seven checks of the strict-only bay inside the sector. Each list is the complete list of failed checks.
{
  const full=workBay({kernel}),only=()=>strictOnlyBay({kernel}),off=change=>{const bay=only();return failed(strictEmbedding(full,{...bay,...change(bay)}));};
  assert.deepEqual(failed(strictEmbedding(full,only())),[]);
  assert.deepEqual(off(()=>({J:Mat.eye(5)})),['claim 5: J_b restricted to b and the four strict words is the strict-only echo',
    'claim 5: J_b is the strict-only echo on those words and the identity on the others']);
  assert.deepEqual(off(bay=>({Q:bay.blank})),['Q_b is the strict-only test on those words and the coarse contrast query on the other words']);
  assert.deepEqual(off(bay=>({V:bay.V.mul(CODE.X)})),['the code of the full sector is the strict-only code']);
  assert.deepEqual(off(bay=>({birth:bay.blank})),['the birth of the full sector is the strict-only birth']);
  assert.deepEqual(off(bay=>({F:bay.blank})),['the link predicate agrees on those words']);
  assert.deepEqual(off(()=>({S:Mat.eye(2)})),['the booked exchange and the code labels agree']);
  assert.deepEqual(off(bay=>({labels:[bay.labels[1],bay.labels[0]]})),['the booked exchange and the code labels agree']);
}
ok('kinds: each of the 30 separating checks of a bay and each of the 7 embedding checks fails for a named altered apparatus, and no construction check fails for any');

// 11. Alterations that pass every reading. The statement that the controls support is that each named control
//     fails. These three alterations are no named control.
{
  const only=()=>strictOnlyBay({kernel});
  // (a) A bay built consistently on the column with stripped signs: the echo, the phase test and the birth all
  //     come from that column. Every reading passes. The four failures are identities against E. A global sign
  //     of the column gives the same state and fails nothing.
  const consistent=values=>{
    const bay=only();
    values.forEach((value,r)=>bay.W.set(r,0,value));
    const echo=strictColumnEcho(bay);
    return {...bay,J:echo.J,Q:echo.Q,birth:echo.beta.mul(echo.beta.t())};
  };
  assert.deepEqual(failed(certifyStrict(consistent([HALF,HALF,HALF,HALF]))),['J_b fixes the code vector V·(1, 1)ᵀ','claim 2: Q_b V = V E','premise: s sᵀ = E, the singlet',CERTIFY]);
  assert.deepEqual(failed(certifyStrict(consistent([HALF.neg(),HALF,HALF.neg(),HALF]))),[]);
  // (b) A link flag that differs on the blank word alone passes the whole list of the strict-only bay. The
  //     embedding in the sector separates it.
  const flagged=only();
  flagged.F=Mat.diag([0,1,2,3,4].map(i=>i?flagged.F.get(i,i):ZERO));
  assert.ok(!flagged.F.equals(only().F));
  assert.deepEqual([failed(certifyStrict(flagged)),failed(strictEmbedding(workBay({kernel}),flagged))],[[],['the link predicate agrees on those words']]);
  // (c) The reserved tree and the phase reader. A phase reader on the code vector φ is the echo of the column
  //     V φ, compiled here in Q(√2, i) on the strict-only bay. The tree depends on the reader through
  //     p = |⟨1|φ⟩|² alone: the leaves 100, 101, 110 and 111 are p(1 − p)/2, p²/2, (1 − p)p/2 and (1 − p)²/2.
  //     Every reader with p = 1/2 gives the leaves and the leaf states of the law. The single phase read of
  //     the birth separates the readers: its hit is |⟨φ|s⟩|².
  const bay=only(),N=5,real=CMat.real,b=real(column(N,0)),ready=real(new Mat(4,4).set(0,0,ONE)),tail=real(kron(Mat.eye(N),COPY_AND_RESET));
  const part=(phi,k)=>bay.V.mul(new Mat(2,1).set(0,0,phi[0][k]).set(1,0,phi[1][k]));
  const reader=phi=>{
    const d=b.sub(new CMat(part(phi,0),part(phi,1))),J=real(Mat.eye(N)).sub(d.mul(d.dagger())),Jp=J.kron(real(I2));
    assert.ok(J.dagger().equals(J)&&J.mul(J).equals(real(Mat.eye(N))));
    const compiled={flux:tail.mul(real(kron(flag(bay.F),I2))),phase:tail.mul(Jp.mul(real(flag(bay.G))).mul(Jp).kron(real(I2)))};
    return (setting,rho)=>{
      const out=compiled[setting].mul(rho.kron(ready)).mul(compiled[setting].dagger());
      return [1,0].map(bit=>{
        const parts=[new Mat(N,N),new Mat(N,N)];
        [out.re,out.im].forEach((matrix,k)=>{
          for(const [r,c,value] of matrix.entries()){
            assert.ok(r%4<2&&c%4<2,'the pointer returns to ready');
            if(r%4===bit&&c%4===bit)parts[k].set(Math.floor(r/4),Math.floor(c/4),value);
          }
        });
        return {hit:bit===1,probability:String(parts[0].trace()),state:new CMat(parts[0],parts[1])};
      });
    };
  };
  const tree=read=>{
    const leaves=[];
    for(const first of read('flux',real(bay.birth)))for(const second of read(first.hit?'flux':'phase',first.state))for(const third of read('flux',second.state))
      leaves.push({outcomes:[first,second,third].map(x=>x.hit?0:1).join(''),probability:third.probability,state:third.state});
    return leaves;
  };
  const phaseOfBirth=read=>read('phase',real(bay.birth))[0].probability;
  // The reader of the law, compiled here, reproduces the shipped compiled reads leaf by leaf.
  const lawful=reader([[R2,ZERO],[R2.neg(),ZERO]]),lawTree=tree(lawful),shippedTree=reservedTree(bay).leaves;
  assert.deepEqual(lawTree.map(l=>[l.outcomes,l.probability]),TREE);
  assert.ok(lawTree.every((l,i)=>l.outcomes===shippedTree[i].outcomes&&l.state.equals(real(shippedTree[i].state))));
  // Equatorial readers (|0⟩ + e^{iα}|1⟩)/√2 for α = π (the law), 0, π/2, 3π/2 and π/4: the same tree, and the
  // phase hit (1 − cos α)/2 on the birth.
  const EQUATORIAL=[[[[R2,ZERO],[R2.neg(),ZERO]],'1'],[[[R2,ZERO],[R2,ZERO]],'0'],[[[R2,ZERO],[ZERO,R2]],'1/2'],[[[R2,ZERO],[ZERO,R2.neg()]],'1/2'],[[[R2,ZERO],[HALF,HALF]],'(2 − √2)/4']];
  for(const [phi,hit] of EQUATORIAL){
    const read=reader(phi),leaves=tree(read);
    assert.deepEqual([leaves.map(l=>[l.outcomes,l.probability]),phaseOfBirth(read)],[TREE,hit]);
    assert.ok(leaves.every((l,i)=>l.state.equals(lawTree[i].state)));
  }
  // Real readers off the equator, with p = 16/25, 9/25, 0 and 1: the tree follows the form in p and differs
  // from the law.
  const fifth=k=>new Num(BigInt(k),0n,5n),text=(a,d)=>String(new Num(a,0n,d));
  for(const [phi,p,q,hit] of [[[fifth(3),fifth(4)],16n,25n,'1/50'],[[fifth(4),fifth(3)],9n,25n,'1/50'],[[ONE,ZERO],0n,1n,'1/2'],[[ZERO,ONE],1n,1n,'1/2']]){
    const read=reader(phi.map(value=>[value,ZERO])),leaves=tree(read);
    assert.deepEqual([leaves.map(l=>[l.outcomes,l.probability]),phaseOfBirth(read)],
      [[...TREE.slice(0,4),['100',text(p*(q-p),2n*q*q)],['101',text(p*p,2n*q*q)],['110',text((q-p)*p,2n*q*q)],['111',text((q-p)*(q-p),2n*q*q)]],hit]);
  }
  assert.deepEqual(tree(reader([[fifth(3),ZERO],[fifth(4),ZERO]])).slice(4).map(l=>l.probability),['72/625','128/625','72/625','81/1250']);
  // The real part of a gated state gives the probability of a read: the complex reads compiled here agree with
  // recordReadComplex after every count of gates.
  const quarter=phaseGate(bay,'pi/4');
  let rho=real(bay.birth);
  for(let k=0;k<=8;k++){
    if(k)rho=applyGate(quarter,rho);
    assert.deepEqual([lawful('phase',rho)[0].probability,lawful('flux',rho)[0].probability,String(phaseHit(bay,rho))],[COSINE[k],'1/2',COSINE[k]]);
  }
}
ok('three alterations pass every reading: a bay built consistently on the stripped column, a link flag that differs on the blank word, and equatorial phase readers at five angles in the reserved tree');

// 12. Altered results: each must be rejected by the replay of this verifier.
{
  const copy=()=>JSON.parse(saved),mutants={
    'a shell count':r=>{r.levels[0].mounts[0].journal.shells[0]++;},
    'an orientation':r=>{const m=r.levels[1].mounts[3];m.orientation=m.orientation==='double_to_vacancy'?'vacancy_to_double':'double_to_vacancy';},
    'a link reference':r=>{r.levels[2].mounts[5].linkReferenceThirds=3;},
    'a certificate reference':r=>{const m=r.levels[3].mounts[7];m.certificate=r.levels[3].mounts[6].certificate;},
    'a service rank':r=>{r.levels[3].mounts[100].serviceRank++;},
    'a count of later services':r=>{r.levels[1].mounts[0].laterQuietServices++;},
    'a dropped birth':r=>{r.levels[0].mounts.splice(4,2);},
    'a flipped check':r=>{const c=r.certificates[2].checks.strictOnly[9];c.pass=!c.pass;},
    'a certificate compiled with the blank flag as link predicate':r=>{const blind={...workBay({kernel})};blind.F=blind.blank;r.certificates[2]=JSON.parse(JSON.stringify(assembleCertificate(blind,strictOnlyBay({kernel}))));},
    'a changed hit with a fresh digest':r=>{const c=r.certificates[7];c.checks.fullSector.find(x=>x.name.startsWith('phase hit after k gates')).value[1]='1/2';c.sha256=digest(c);},
    'a changed kind with a fresh digest':r=>{const c=r.certificates[4];c.checks.fullSector.find(x=>x.name==='claim 1: J_b is symmetric').kind=sep;c.sha256=digest(c);},
    'the shipped first condition in a certificate, with a fresh digest':r=>{const c=r.certificates[0];c.remaining[0]=REMAINING[0];c.sha256=digest(c);},
    'a dropped condition of the report':r=>{r.remaining.pop();},
    'a link reference as a reading':r=>{r.linkBeforeBirth.source='reading';},
    'another seed':r=>{r.source.seed='7';},
  };
  for(const [name,change] of Object.entries(mutants)){
    const mutant=copy();change(mutant);
    assert.throws(()=>auditReport(mutant),assert.AssertionError,name);
  }
  auditReport(copy());
}
ok('fifteen altered results are rejected: shells, orientation, link reference, certificate reference, rank, later services, a dropped birth, a check, a forged certificate, a hit, a kind, two remaining conditions, the source of the link reference and the seed');
