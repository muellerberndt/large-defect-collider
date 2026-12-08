// The bay census: both readers of the strict pair code compiled from the shipped strict column and its
// adjoint, the exact phase gate of the quadrature read, and the strict births of a complete sphere with
// the journal of each reading owner. Arithmetic is exact in Q(√2), and in Q(√2, i) for the phase gate.
//
// The strict column echo. b is the blank strict input of a bay and β = W b its written image, the birth
// vector. J_b = I − (b − β)(b − β)ᵀ exchanges b and β and fixes every vector at a right angle to both.
// On the code it acts as the canonical echo of the full joined write, because β = V s with s the singlet
// up to sign and the code is at a right angle to the written image of every other input.
//
// The strict-only bay holds b and the four written strict words. Its echo is the canonical echo
// [[0, Wᵀ], [W, I − W Wᵀ]] of the one-column isometry W, which equals J_b. It reads the shipped kernel's
// strict repair through nativeStrictWrite and its booked exchange. No column of a non-strict input enters.
//
// The census runs no reader on a sphere. It assigns to each end of a birth the certificate of its
// orientation at the link reference. The two certificates are one bay seen from its two ends.
//
// Sources: work-bay.js for the exact numbers, the joined write, the readers and the births;
// native-settlement.js and native-preparation.js for the sphere; causal-set.js for the journal.
import {materialTerms} from './electric-field.js';
import {nativeRegion,settle} from './native-settlement.js';
import {enrolledSphere,registeredSeeds} from './native-preparation.js';
import {firstReceipts,certifiedReach} from './causal-set.js';
import {Num,Mat,kron,CODE,flag,workBay,certify,compiledRead,COPY_AND_RESET,reservedTree,coinCopied,recordRead,hitProbability,
  nativeStrictWrite,fluxAfter,strictBirths,mountedBirth,ORIENTATIONS,CHARGE_THIRDS,LOADS,STOCK_NAMES,PIN,REMAINING as SHIPPED_REMAINING} from './work-bay.js';

export const SCHEMA='ldc.bay-census.v1';
// Link values of the certificates, in thirds of the electric charge unit. Each is a declared input.
export const LINK_VALUES=[-6,-3,0,3,6];
export const CENSUS_LEVELS=[1,2,3,4];
// The link value at which a mount selects its certificate: the reference from which the law counts changes.
export const LINK_REFERENCE=0;
// The three conditions that the release leaves with the reader, as work-bay.js states them with its receipt.
// Item 1 is worded for the echo of the strict column. Items 2 and 3 are the shipped ones. The fourth shipped
// item calibrates the clock and the response of the unified instrument, which the census does not run.
export const STRICT_REMAINING=[
  'Admit the echo of the strict column, the exchange of the blank strict input and its written image on five words, as a private booked operation.',
  SHIPPED_REMAINING[1],SHIPPED_REMAINING[2]];
// What a certificate is compiled from, by source.
export const APPARATUS={
  kernelTerms:[
    'The strict repair of the ordered pair, read through nativeStrictWrite: the strict column W on four written words.',
    'The booked exchange of the two code words.'],
  commissioned:[
    'The echo J_b = I − (b − β)(b − β)ᵀ on five words. It takes the strict column and its adjoint. The adjoint is no operation of the shipped kernel.',
    'The coarse contrast query G, whether the load contrast of a word has magnitude 2, and the link flag, each a nondemolition test that sets one pointer. On the five words of the strict-only bay G is the blank flag.',
    'The pointer, copied into one journal bit of the reading owner and reset from that recorded bit.',
    'The coherent private collar of the birth, (coin 0 + coin 1)/√2.',
    'The pointer phase of the gate: R(θ) is two link flags around the phase e^{−iθ} on the set pointer.'],
  declared:[
    'The link value before the birth, in thirds of the charge unit. The census takes the reference of the law, from which the law counts changes.',
    'The electric weight w(ℓ) = (1/2)(ℓ/3)² of a link value ℓ in thirds.']};

const ZERO=new Num(0n),ONE=new Num(1n),HALF=new Num(1n,0n,2n),ROOT_HALF=new Num(0n,1n,2n);
const I2=CODE.I,X2=CODE.X;
const column=(n,i)=>new Mat(n,1).set(i,0,ONE);
const key=w=>w.join(',');
const byWord=(x,y)=>{for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;};
const whole=x=>String(new Num(BigInt(x)));

// ---- the strict column echo ------------------------------------------------------------------------
// b, β = W b, J_b = I − (b − β)(b − β)ᵀ and Q_b = J_b · G · J_b of any bay that holds the strict input, G the
// coarse contrast query of the bay, as the shipped phase reader takes it.
export function strictColumnEcho(bay){
  const N=bay.dims.echo,n=bay.dims.blank,[left,right]=bay.pair,f=bay.incomingFlux;
  const at=bay.inputs.findIndex(w=>w[0]===left&&w[1]===right&&w[2]===f);
  if(at<0)throw Error('The bay holds no blank strict input.');
  const b=column(N,at),beta=new Mat(N,1);
  for(let r=0;r<bay.dims.written;r++)beta.set(n+r,0,bay.W.get(r,at));
  const d=b.sub(beta),J=Mat.eye(N).sub(d.mul(d.t()));
  return {column:at,b,beta,J,Q:J.mul(bay.G).mul(J)};
}

// ---- the strict-only bay ---------------------------------------------------------------------------
// One blank input and the four written strict words. Basis: the blank input, then the words in the order
// of the full sector. The record has the shape of workBay, so certify, the readers and the tree run on it.
export function strictOnlyBay({kernel,orientation='double_to_vacancy',incomingFlux=0}={}){
  if(!kernel)throw Error('The strict-only bay compiles against the shipped kernel. Supply it.');
  const pair=ORIENTATIONS[orientation];
  if(!pair)throw Error('Choose the orientation double_to_vacancy or vacancy_to_double.');
  if(!Number.isSafeInteger(incomingFlux))throw Error('The incoming link value is a whole number of charge thirds.');
  const [a,b]=pair,f=incomingFlux,residual=[CHARGE_THIRDS[a]-f,CHARGE_THIRDS[b]+f];
  const terms=nativeStrictWrite(kernel,a,b).map(t=>{
    const fOut=fluxAfter(a,b,t.left,t.right,f);
    if(CHARGE_THIRDS[t.left]-fOut!==residual[0]||CHARGE_THIRDS[t.right]+fOut!==residual[1])throw Error('The electric lift left its Gauss sector.');
    return {word:[t.coin,t.contrast,t.left,t.right,fOut],amplitude:t.amplitude};
  });
  const outputs=[...new Map(terms.map(t=>[key(t.word),t.word])).values()].sort(byWord);
  if(outputs.length!==4)throw Error('The strict column needs four written words.');
  const row=new Map(outputs.map((w,i)=>[key(w),i])),n=1,m=4,N=5,W=new Mat(m,n);
  for(const t of terms){const i=row.get(key(t.word));W.set(i,0,W.get(i,0).add(t.amplitude));}
  // Canonical self-inverse echo of the one-column isometry.
  const J=new Mat(N,N),WWt=W.mul(W.t());
  for(const [r,c,v] of W.entries()){J.set(n+r,c,v);J.set(c,n+r,v);}
  for(let r=0;r<m;r++)for(let c=0;c<m;c++)J.set(n+r,n+c,(r===c?ONE:ZERO).sub(WWt.get(r,c)));
  // The blank flag and the coarse contrast query of the shipped bay, whether the loads of a word differ by 2.
  // On these five words the two coincide: the blank input joins a double and a vacancy, a written word two loads of 1.
  const blank=Mat.diag([1,0,0,0,0]),G=Mat.diag([[a,b],...outputs.map(w=>w.slice(2,4))].map(([l,r])=>Math.abs(LOADS[l]-LOADS[r])===2?1:0));
  const labels=[...new Map(terms.map(t=>[key(t.word.slice(2)),t.word.slice(2)])).values()].sort((x,y)=>(x[2]!==f)-(y[2]!==f)||x[0]-y[0]);
  if(labels.length!==2||labels[0][2]!==f||labels[1][2]===f)throw Error('The strict code needs one unchanged and one moved link value.');
  const contrast=LOADS[a]-LOADS[b],V=new Mat(N,2);
  for(const coin of [0,1])labels.forEach((label,j)=>{
    const i=row.get(key([coin,contrast,...label]));
    if(i==null)throw Error('A code word is missing from the strict column.');
    V.set(n+i,j,ROOT_HALF);
  });
  const F=Mat.diag([1,...outputs.map(w=>w[4]===f?1:0)]),birthVector=new Mat(N,1);
  for(let r=0;r<m;r++)birthVector.set(n+r,0,W.get(r,0));
  // The booked exchange of the shipped kernel on the code.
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
  return {orientation,pair,incomingFlux:f,contrast,inputs:[[a,b,f]],outputs,W,J,blank,blankQ:J.mul(blank).mul(J),G,Q:J.mul(G).mul(J),F,V,S,labels,
    birth:birthVector.mul(birthVector.t()),dims:{blank:n,written:m,echo:N}};
}

// ---- complex matrices over Num: re + i·im ------------------------------------------------------------
export class CMat{
  constructor(re,im=new Mat(re.rows,re.cols)){
    if(im.rows!==re.rows||im.cols!==re.cols)throw Error('Matrix shapes differ.');
    this.re=re;this.im=im;
  }
  static real(m){return new CMat(m);}
  static diag(units){return new CMat(Mat.diag(units.map(u=>u[0])),Mat.diag(units.map(u=>u[1])));}
  get rows(){return this.re.rows;}
  get cols(){return this.re.cols;}
  add(o){return new CMat(this.re.add(o.re),this.im.add(o.im));}
  sub(o){return new CMat(this.re.sub(o.re),this.im.sub(o.im));}
  mul(o){return new CMat(this.re.mul(o.re).sub(this.im.mul(o.im)),this.re.mul(o.im).add(this.im.mul(o.re)));}
  dagger(){return new CMat(this.re.t(),this.im.t().scale(new Num(-1n)));}
  kron(o){return new CMat(this.re.kron(o.re).sub(this.im.kron(o.im)),this.re.kron(o.im).add(this.im.kron(o.re)));}
  equals(o){return this.re.equals(o.re)&&this.im.equals(o.im);}
}
// e^{−i m π/4} for m = 0..7 as [real part, imaginary part].
const R2=new Num(0n,1n,2n);
export const UNIT8=[[ONE,ZERO],[R2,R2.neg()],[ZERO,ONE.neg()],[R2.neg(),R2.neg()],[ONE.neg(),ZERO],[R2.neg(),R2],[ZERO,ONE],[R2,R2]];
const unit8=m=>UNIT8[(m%8+8)%8];
export const cos8=m=>unit8(m)[0];
export const sin8=m=>unit8(m)[1].neg();
const ANGLES={'pi/4':1,'pi/2':2};
// The sign of a + b√2 and a complex number as text.
const negative=({a,b})=>a<=0n&&b<=0n?a<0n||b<0n:a>=0n&&b>=0n?false:a<0n?a*a>2n*b*b:2n*b*b>a*a;
const showUnit=([re,im])=>{
  if(im.zero)return String(re);
  const size=negative(im)?im.neg():im,part=size.eq(ONE)?'i':'('+size+')·i';
  return re.zero?(negative(im)?'−':'')+part:String(re)+(negative(im)?' − ':' + ')+part;
};

// ---- the phase gate --------------------------------------------------------------------------------
// R(θ) = C_F · (I ⊗ diag(1, e^{−iθ})) · C_F on bay ⊗ pointer: two link flags around a phase on the set
// pointer. The pointer returns to ready and the unchanged-link word of the code takes the factor e^{−iθ}.
// The pointer phase is commissioned apparatus. `published` is the same gate with the pointer copied into an
// outside record before the uncompute. Order: bay, pointer, record.
const COPY=kron(CODE.P,I2).add(kron(I2.sub(CODE.P),X2));
export function phaseGate(bay,theta){
  const eighths=ANGLES[theta];
  if(!eighths)throw Error('Choose the angle pi/4 or pi/2.');
  const N=bay.dims.echo,C=CMat.real(flag(bay.F)),turn=CMat.real(Mat.eye(N)).kron(CMat.diag([UNIT8[0],UNIT8[eighths]]));
  const C3=CMat.real(kron(flag(bay.F),I2));
  return {theta,eighths,R:C.mul(turn).mul(C),
    published:C3.mul(CMat.real(kron(Mat.eye(N),COPY))).mul(turn.kron(CMat.real(I2))).mul(C3),
    code:CMat.diag([UNIT8[eighths],UNIT8[0]])};
}
// One gate on a state of the bay: the gate runs on ρ ⊗ |ready><ready|. Refuses if the pointer is not back
// at ready. An outside record is summed over, because its holder is not the reader.
export function applyGate(gate,rho,{published=false}={}){
  const U=published?gate.published:gate.R,width=published?4:2,N=rho.rows,ready=new Mat(width,width).set(0,0,ONE);
  const out=U.mul(rho.kron(CMat.real(ready))).mul(U.dagger()),parts=[new Mat(N,N),new Mat(N,N)];
  [out.re,out.im].forEach((part,k)=>{
    for(const [r,c,v] of part.entries()){
      const rs=r%width,cs=c%width;
      if((published?rs>>1:rs)||(published?cs>>1:cs))throw Error('The pointer did not return to ready.');
      if(rs===cs){const i=Math.floor(r/width),j=Math.floor(c/width);parts[k].set(i,j,parts[k].get(i,j).add(v));}
    }
  });
  return new CMat(parts[0],parts[1]);
}
// One recorded read of a complex state, as the probabilities of both outcomes. The compiled read is real,
// so the imaginary part of a Hermitian state adds nothing to a probability.
export function recordReadComplex(bay,setting,rho){
  if(!rho.dagger().equals(rho))throw Error('A state is a Hermitian matrix.');
  return recordRead(bay,setting,rho.re).map(({bit,hit,probability})=>({bit,hit,probability}));
}
export const readHit=(bay,setting,rho)=>recordReadComplex(bay,setting,rho).find(branch=>branch.hit).probability;
export const phaseHit=(bay,rho)=>readHit(bay,'phase',rho);

// ---- the electric weight ----------------------------------------------------------------------------
// w(ℓ) = (1/2)(ℓ/3)² for a link value ℓ in thirds, a supplied convention. D(g) gives the word of link value
// ℓ the factor exp(−i g w(ℓ)). At g = π/2 that is 2·w(ℓ) eighth turns, a whole number when ℓ is a whole
// number of charge units. No check derives the weight.
export const electricWeight=l=>new Num(BigInt(l*l),0n,18n);
const eighthTurns=l=>{
  const [turns,parts]=electricWeight(l).add(electricWeight(l)).rational();
  if(parts!==1n)throw Error('The electric factor at g = π/2 takes a link value in whole charge units.');
  return Number(turns);
};

// ---- exact checks of one bay -------------------------------------------------------------------------
const entries=M=>[...M.entries()].sort((x,y)=>x[0]-y[0]||x[1]-y[1]).map(([r,c,v])=>'('+r+','+c+') '+v);
const residual=(left,right)=>{
  const real=left instanceof CMat?[['re',left.re.sub(right.re)],['im',left.im.sub(right.im)]]:[['',left.sub(right)]];
  const list=real.flatMap(([part,d])=>entries(d).map(e=>(part&&part+' ')+e));
  return 'left − right has '+list.length+' entries: '+list.slice(0,12).join('; ')+(list.length>12?'; …':'');
};
const half=x=>x.mul(HALF);
const TREE={'000':'1/2','001':'0','010':'0','011':'0','100':'1/8','101':'1/8','110':'1/8','111':'1/8'};
// A named check has a kind. A separating check fails for an altered apparatus that the verifier names. A
// construction check holds for every column and every 0/1 flag by the way its operator is built, or follows
// from another check of the list. It tests the arithmetic and separates no column and no 0/1 flag.
const sep='separating',con='construction';
// A list of named checks. Nothing is thrown: a failed identity is listed with its residual entries, and a
// refusal fails under the name of the check or of the block that it stops.
function checklist(){
  const checks=[];
  const note=(kind,name,pass,value)=>{checks.push({name,kind,pass:pass===true,value});return pass===true;};
  const same=(kind,name,left,right,value='0 residual entries')=>{const ok=left.equals(right);return note(kind,name,ok,ok?value:residual(left,right));};
  const attempt=(name,run)=>{try{run();}catch(error){note(sep,name,false,'refused: '+error.message);}};
  return {checks,note,same,attempt};
}

// certify of work-bay.js with one requirement narrowed for a bay of one blank input. certify requires the blank
// control J blank J to read the singlet and to differ from the phase test J G J off the code, so that the blank
// flag stays an independent control of the shipped reader. On the five words of the strict-only bay G is the
// blank flag and the two are one test, so certify refuses that bay for this requirement alone. Here a bay of one
// blank input needs only that its blank control reads the singlet. Every other requirement is that of certify,
// and a bay of several blank inputs passes exactly when certify passes it. The verifier compares the two.
export function certifyBay(bay){
  const {W,J,V,Q,F,S,birth,blank,blankQ,G}=bay,N=bay.dims.echo,{P,E,I,X}=CODE,need=(ok,what)=>{if(!ok)throw Error('Work bay: '+what+'.');};
  need(W.t().mul(W).equals(Mat.eye(W.cols)),'the lifted write is not an isometry');
  need(J.t().equals(J)&&J.mul(J).equals(Mat.eye(N)),'the echo is not a self-inverse involution');
  need(Q.mul(V).equals(V.mul(E)),'the echoed contrast query does not read the singlet');
  const oneTest=bay.dims.blank===1;
  need(blankQ.mul(V).equals(V.mul(E))&&(oneTest||!blankQ.equals(Q)),'blank and contrast controls must agree only on the code');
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
    blankAndContrastAgreeOnlyOnCode:!oneTest};
}

// Every claim of the strict column echo on one bay, as named checks with exact values. The bay is a workBay
// or a strictOnlyBay.
export function certifyStrict(bay){
  const {checks,note,same,attempt}=checklist();
  const N=bay.dims.echo,n=bay.dims.blank,m=bay.dims.written,{V,W,F,G,birth}=bay,{E,P}=CODE,eye=Mat.eye(N);
  const dot=(x,y)=>x.t().mul(y).get(0,0);
  const echo=strictColumnEcho(bay),{b,beta,J,Q}=echo,mounted={...bay,J,Q};

  // Claim 1: the reflection.
  note(sep,'b and β = W b are unit vectors at a right angle',dot(b,b).eq(ONE)&&dot(beta,beta).eq(ONE)&&dot(b,beta).zero,
    {b_b:String(dot(b,b)),beta_beta:String(dot(beta,beta)),b_beta:String(dot(b,beta))});
  same(con,'claim 1: J_b is symmetric',J.t(),J);
  same(sep,'claim 1: J_b J_b = I',J.mul(J),eye);
  same(con,'J_b b = β',J.mul(b),beta);
  same(sep,'J_b β = b',J.mul(beta),b);
  const support=new Set([echo.column,...[...beta.entries()].map(([r])=>r)]);
  note(con,'J_b fixes every basis word outside b and the written strict words',
    [...J.sub(eye).entries()].every(([r,c])=>support.has(r)&&support.has(c)),{movedWords:String(support.size),fixedWords:String(N-support.size)});
  same(sep,'J_b fixes the code vector V·(1, 1)ᵀ',J.mul(V).mul(new Mat(2,1).set(0,0,ONE).set(1,0,ONE)),V.mul(new Mat(2,1).set(0,0,ONE).set(1,0,ONE)));

  // Claim 2: the echoed coarse contrast query is a projector that reads the singlet.
  same(con,'claim 2: Q_b is symmetric',Q.t(),Q);
  same(sep,'claim 2: Q_b Q_b = Q_b',Q.mul(Q),Q);
  same(sep,'claim 2: Q_b V = V E',Q.mul(V),V.mul(E));
  same(sep,'Q_b = β βᵀ + G − b bᵀ',Q,beta.mul(beta.t()).add(G).sub(b.mul(b.t())),{trace:String(Q.trace())});

  // Claim 3: both echoes act alike on the code, with the two premises of the derivation.
  same(sep,'claim 3: J_b V = J V',J.mul(V),bay.J.mul(V),{entriesWhereJ_bAndJDiffer:String(J.sub(bay.J).e.size)});
  same(sep,'claim 3: J_b b = J b',J.mul(b),bay.J.mul(b));
  const s=V.t().mul(beta);
  same(sep,'premise: β = V s',V.mul(s),beta,{s:[String(s.get(0,0)),String(s.get(1,0))]});
  same(sep,'premise: s sᵀ = E, the singlet',s.mul(s.t()),E);
  const written=new Mat(m,2);
  let inBlank=0;
  for(const [r,c,v] of V.entries())if(r<n)inBlank++;else written.set(r-n,c,v);
  note(con,'the code lies in the written words',inBlank===0,{codeEntriesOnBlankInputs:String(inBlank)});
  // With one blank input this identity is the definition of s. With eight it separates the columns.
  same(n===1?con:sep,'premise: Wᵀ V = e_b sᵀ, the code is at a right angle to the written image of every other input',
    W.t().mul(written),column(n,echo.column).mul(s.t()),{otherInputs:String(n-1)});
  if(n===1)same(sep,'claim 5: the canonical echo of the one-column isometry is J_b',bay.J,J);

  // Claim 4: the instrument. The link predicate and Q_b intertwine the code with P and E. certify holds the
  // logged-read identity of both compiled readers, and its counts of matrix units follow from the two
  // intertwining identities. The sector runs certify of work-bay.js, the strict-only bay certifyBay.
  same(sep,'claim 4: F V = V P, the link predicate reads the unchanged link',F.mul(V),V.mul(P));
  attempt('claim 4: certify with J_b and Q_b',()=>{
    const c=(n===1?certifyBay:certify)(mounted);
    note(sep,'claim 4: certify with J_b and Q_b',c.loggedReads===2&&c.grantOrRefusal===2&&c.selectiveUnits===16&&c.spectatorUnits===64&&c.eigeninputs.length===4,
      {loggedReadIdentities:String(c.loggedReads),bookkeeping:{grantOrRefusal:String(c.grantOrRefusal),selectiveUnits:String(c.selectiveUnits),
        spectatorUnits:String(c.spectatorUnits),eigeninputs:String(c.eigeninputs.length)}});
  });
  attempt('claim 4: single reads of the birth',()=>{
    const flux=recordRead(mounted,'flux',birth),phase=recordRead(mounted,'phase',birth);
    note(sep,'claim 4: single reads of the birth',flux[0].probability.eq(HALF)&&flux[1].probability.eq(HALF)&&phase[0].probability.eq(ONE)&&phase[1].probability.zero,
      {fluxHit:String(flux[0].probability),fluxComplement:String(flux[1].probability),phaseHit:String(phase[0].probability),phaseComplement:String(phase[1].probability)});
  });
  // The reserved tree with J_b and Q_b. reservedTree compares every leaf state with the code law and refuses a
  // difference, so a refusal fails the leaves. The final code and the third read follow from the leaves.
  let tree=null;
  try{tree=reservedTree(mounted);}catch(error){note(sep,'claim 4: reserved tree leaves',false,'refused: '+error.message);}
  if(tree){
    note(sep,'claim 4: reserved tree leaves',tree.leaves.length===8&&tree.leaves.every(l=>TREE[l.outcomes]===String(l.probability)),
      tree.leaves.map(l=>l.outcomes+': '+l.probability));
    const total=tree.leaves.reduce((sum,l)=>sum.add(l.state),new Mat(N,N));
    same(con,'claim 4: unconditioned final code diag(3/4, 1/4)',total,V.mul(Mat.diag([new Num(3n,0n,4n),new Num(1n,0n,4n)])).mul(V.t()),{reference:tree.reference});
    const third=tree.leaves.filter(l=>l.outcomes[2]==='0').reduce((sum,l)=>sum.add(l.probability),ZERO);
    note(con,'claim 4: third read, flux hit',third.eq(new Num(3n,0n,4n)),{hit:String(third)});
  }
  // The same tree under the bay's own echo.
  const ownEcho='claim 4: every leaf state equals the leaf under the bay’s own echo';
  let own=null;
  try{own=reservedTree(bay);}catch(error){note(sep,ownEcho,false,'refused: '+error.message);}
  if(own)note(sep,ownEcho,tree!==null&&own.leaves.every((l,i)=>l.outcomes===tree.leaves[i].outcomes&&l.state.equals(tree.leaves[i].state)),
    tree?{leaves:String(own.leaves.length)}:'no leaves under J_b');
  attempt('control: collar coin copied before the phase read',()=>{
    const intact=hitProbability(mounted,'phase',birth),copied=hitProbability(mounted,'phase',coinCopied(mounted));
    note(sep,'control: collar coin copied before the phase read',intact.eq(ONE)&&copied.eq(HALF),{intactPhaseHit:String(intact),coinCopiedPhaseHit:String(copied)});
  });

  // The phase gate.
  const start=CMat.real(birth),ready=column(2,0),codeReady=CMat.real(kron(V,ready)),all=CMat.real(Mat.eye(2*N));
  for(const theta of ['pi/4','pi/2'])attempt('phase gate R('+theta+')',()=>{
    const gate=phaseGate(bay,theta),R=gate.R;
    same(con,'R('+theta+') is unitary',R.dagger().mul(R),all);
    let stray=0;
    for(const part of [R.re,R.im])for(const [r,c] of part.entries())if(c%2===0&&r%2!==0)stray++;
    note(con,'R('+theta+') returns the pointer to ready on every bay basis input',stray===0,{basisInputs:String(N),entriesLeavingReady:String(stray)});
    same(sep,'R('+theta+') V = V diag(e^{−iθ}, 1) with the pointer at ready',R.mul(codeReady),codeReady.mul(gate.code),{codeFactors:[showUnit(UNIT8[gate.eighths]),'1']});
    const FI=CMat.real(kron(F,I2));
    same(con,'R('+theta+') commutes with the link predicate',R.mul(FI),FI.mul(R));
  });
  attempt('phase gate: powers and reads',()=>{
    const quarter=phaseGate(bay,'pi/4'),right=phaseGate(bay,'pi/2');
    let power=all,order=0;
    for(let k=1;k<=8;k++){
      power=power.mul(quarter.R);
      if(k===2)same(con,'R(pi/4)² = R(pi/2)',power,right.R);
      if(!order&&power.mul(codeReady).equals(codeReady))order=k;
    }
    same(con,'R(pi/4)⁸ = I',power,all);
    note(sep,'R(pi/4) has order 8 on the code',order===8,{order:String(order)});
    const hits=[],plain=[],adjoint=[],fluxHits=[];
    let rho=start;
    for(let k=0;k<=8;k++){
      if(k)rho=applyGate(quarter,rho);
      hits.push(phaseHit(mounted,rho));
      fluxHits.push(readHit(mounted,'flux',rho));
      const one=applyGate(right,rho);
      plain.push(phaseHit(mounted,one));
      adjoint.push(phaseHit(mounted,applyGate(right,applyGate(right,one))));
    }
    same(con,'eight gates R(pi/4) return the birth state',rho,start);
    note(sep,'phase hit after k gates R(pi/4) is (1 + cos(kπ/4))/2, k = 0..8',hits.every((x,k)=>x.eq(half(ONE.add(cos8(k))))),hits.map(String));
    note(sep,'flux hit after k gates R(pi/4) is 1/2, k = 0..8',fluxHits.every(x=>x.eq(HALF)),fluxHits.map(String));
    note(sep,'quadrature with one more R(pi/2): (1 − sin(kπ/4))/2, k = 0..8',plain.every((x,k)=>x.eq(half(ONE.sub(sin8(k))))),plain.map(String));
    note(sep,'quadrature with the adjoint quarter gate R(pi/2)³: (1 + sin(kπ/4))/2, k = 0..8',adjoint.every((x,k)=>x.eq(half(ONE.add(sin8(k))))),adjoint.map(String));
    const published=[];
    let sigma=start,first=null;
    for(let k=0;k<=8;k++){
      if(k)sigma=applyGate(quarter,sigma,{published:true});
      published.push(phaseHit(mounted,sigma));
      if(k===1){
        first=sigma;
        same(con,'control: the published gate leaves F ρ F + (I − F) ρ (I − F)',sigma,
          CMat.real(F.mul(birth).mul(F).add(eye.sub(F).mul(birth).mul(eye.sub(F)))));
      }
      // A second published gate returns the same state, so the hit of 1/2 holds after every count k ≥ 1.
      if(k===2)same(con,'control: a second published gate leaves that state unchanged',sigma,first);
    }
    note(sep,'control: pointer copied before the uncompute, phase hit 1/2 for k = 1..8',published[0].eq(ONE)&&published.slice(1).every(x=>x.eq(HALF)),published.map(String));
  });

  // The electric factor D(g) = diag(exp(−i g w(ℓ))) over the link value ℓ of each basis word.
  attempt('electric factor',()=>{
    const links=[...bay.inputs.map(x=>x[2]),...bay.outputs.map(x=>x[4])],[f0,f1]=[bay.labels[0][2],bay.labels[1][2]],w=electricWeight;
    same(sep,'electric factor: H V = V diag(w(f), w(f′)) for H = diag(w(ℓ))',Mat.diag(links.map(w)).mul(V),V.mul(Mat.diag([w(f0),w(f1)])),
      {unchangedLinkThirds:whole(f0),movedLinkThirds:whole(f1),exponentUnchangedPerG:String(w(f0)),exponentMovedPerG:String(w(f1)),
        relativePhasePerG:String(w(f1).sub(w(f0)))});
    // At g = π/2 the word of link value ℓ takes the eighth root of unity of 2·w(ℓ) eighth turns.
    const unit=l=>unit8(eighthTurns(l)),D=CMat.diag(links.map(unit)),turn=eighthTurns(f1)-eighthTurns(f0),right=phaseGate(bay,'pi/2');
    same(sep,'electric factor at g = π/2: D V = V diag(e^{−iπw(f)/2}, e^{−iπw(f′)/2})',D.mul(CMat.real(V)),CMat.real(V).mul(CMat.diag([unit(f0),unit(f1)])),
      {codeFactors:[showUnit(unit(f0)),showUnit(unit(f1))],relativeEighthTurnsPerApplication:whole(turn)});
    const hits=[],plain=[];
    let rho=start;
    for(let k=0;k<=8;k++){
      if(k)rho=D.mul(rho).mul(D.dagger());
      hits.push(phaseHit(mounted,rho));
      plain.push(phaseHit(mounted,applyGate(right,rho)));
    }
    note(sep,'electric factor at g = π/2: phase hit after k applications is (1 + cos(k t π/4))/2, t the relative eighth turns',
      hits.every((x,k)=>x.eq(half(ONE.add(cos8(k*turn))))),hits.map(String));
    note(sep,'electric factor at g = π/2 with one more R(pi/2): (1 + sin(k t π/4))/2',
      plain.every((x,k)=>x.eq(half(ONE.add(sin8(k*turn))))),plain.map(String));
  });
  return checks;
}

// Claim 5: the strict-only bay inside the full sector. J_b of the sector is the strict-only echo on b and
// the four strict words, and the identity on every other basis word. Each check guards against a strict-only
// bay that differs from the sector.
export function strictEmbedding(full,only){
  const {checks,note,same}=checklist(),N=full.dims.echo,n=full.dims.blank,echo=strictColumnEcho(full);
  const at=[echo.column,...only.outputs.map(w=>{
    const i=full.outputs.findIndex(x=>key(x)===key(w));
    if(i<0)throw Error('A strict word is missing from the full sector.');
    return n+i;
  })];
  const cut=M=>{const R=new Mat(5,5);for(let i=0;i<5;i++)for(let j=0;j<5;j++)R.set(i,j,M.get(at[i],at[j]));return R;};
  const lift=M=>{const R=new Mat(N,N);for(const [r,c,v] of M.entries())R.set(at[r],at[c],v);return R;};
  const others=Mat.diag(Array.from({length:N},(_,i)=>at.includes(i)?0:1));
  same(sep,'claim 5: J_b restricted to b and the four strict words is the strict-only echo',cut(echo.J),only.J,{basisWords:at.map(String)});
  same(sep,'claim 5: J_b is the strict-only echo on those words and the identity on the others',echo.J,lift(only.J).add(others),{otherWords:String(N-5)});
  same(sep,'Q_b is the strict-only test on those words and the coarse contrast query on the other words',echo.Q,lift(only.Q).add(full.G).sub(echo.b.mul(echo.b.t())));
  const rows=new Mat(N,2);
  for(const [r,c,v] of only.V.entries())rows.set(at[r],c,v);
  same(sep,'the code of the full sector is the strict-only code',full.V,rows);
  same(sep,'the birth of the full sector is the strict-only birth',full.birth,lift(only.birth));
  same(sep,'the link predicate agrees on those words',cut(full.F),only.F);
  note(sep,'the booked exchange and the code labels agree',full.S.equals(only.S)&&JSON.stringify(full.labels)===JSON.stringify(only.labels),{labels:JSON.stringify(only.labels)});
  return checks;
}

// ---- canonical JSON and its digest -------------------------------------------------------------------
// Keys sorted at every depth, no spaces. The digest is SHA-256 of the UTF-8 bytes, synchronous so that the
// census is one pure call in the browser and in Node.
export const canonical=value=>value===null||typeof value!=='object'?JSON.stringify(value)
  :Array.isArray(value)?'['+value.map(canonical).join(',')+']'
  :'{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
const K=Uint32Array.of(
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2);
export function sha256Hex(text){
  const bytes=new TextEncoder().encode(text),padded=new Uint8Array(bytes.length+9+63>>6<<6),view=new DataView(padded.buffer);
  padded.set(bytes);padded[bytes.length]=0x80;
  view.setUint32(padded.length-8,Math.floor(bytes.length/2**29));view.setUint32(padded.length-4,bytes.length*8>>>0);
  const h=Uint32Array.of(0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19),w=new Uint32Array(64);
  const rotr=(x,k)=>x>>>k|x<<32-k;
  for(let o=0;o<padded.length;o+=64){
    for(let i=0;i<16;i++)w[i]=view.getUint32(o+4*i);
    for(let i=16;i<64;i++){
      const x=w[i-15],y=w[i-2];
      w[i]=w[i-16]+(rotr(x,7)^rotr(x,18)^x>>>3)+w[i-7]+(rotr(y,17)^rotr(y,19)^y>>>10);
    }
    let [a,b,c,d,e,f,g,k]=h;
    for(let i=0;i<64;i++){
      const t1=k+(rotr(e,6)^rotr(e,11)^rotr(e,25))+(e&f^~e&g)+K[i]+w[i]|0,t2=(rotr(a,2)^rotr(a,13)^rotr(a,22))+(a&b^a&c^b&c)|0;
      k=g;g=f;f=e;e=d+t1|0;d=c;c=b;b=a;a=t1+t2|0;
    }
    h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=d;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=k;
  }
  return Array.from(h,x=>x.toString(16).padStart(8,'0')).join('');
}

// ---- one certificate per orientation and declared link value -------------------------------------------
export const certificateId=(orientation,incomingFlux)=>'strict-column/'+orientation+'/link='+incomingFlux;
const tally=list=>({checks:list.length,separating:list.filter(c=>c.kind===sep).length,construction:list.filter(c=>c.kind===con).length});
// The certificate of a full strict sector and its strict-only bay. It passes when every check passes. It
// names the certificate of the same bay seen from the peer: the opposite orientation at the opposite link
// value. It carries the three conditions that remain with the reader.
export function assembleCertificate(full,only){
  const {orientation,incomingFlux}=only;
  if(full.orientation!==orientation||full.incomingFlux!==incomingFlux)throw Error('The two bays differ in orientation or incoming link value.');
  if(incomingFlux%3)throw Error('A certificate takes a link value in whole charge units, a multiple of 3 thirds.');
  const checks={fullSector:certifyStrict(full),strictOnly:certifyStrict(only),embedding:strictEmbedding(full,only)};
  const opposite=Object.keys(ORIENTATIONS).find(name=>name!==orientation);
  const body={id:certificateId(orientation,incomingFlux),orientation,incomingLinkThirds:incomingFlux,otherEnd:certificateId(opposite,-incomingFlux),
    code:only.labels.map(([l,r,link],j)=>({word:j,left:STOCK_NAMES[l],right:STOCK_NAMES[r],linkThirds:link,link:j?'moved':'unchanged'})),
    dims:{fullSector:full.dims,strictOnly:only.dims},checks,
    counts:Object.fromEntries(Object.entries(checks).map(([name,list])=>[name,tally(list)])),
    remaining:STRICT_REMAINING,
    pass:Object.values(checks).every(list=>list.every(c=>c.pass))};
  return {...body,sha256:sha256Hex(canonical(body))};
}
export const strictCertificate=({kernel,orientation,incomingFlux=0}={})=>
  assembleCertificate(workBay({kernel,orientation,incomingFlux}),strictOnlyBay({kernel,orientation,incomingFlux}));
export function strictCertificates({kernel,linkValues=LINK_VALUES}={}){
  return Object.keys(ORIENTATIONS).flatMap(orientation=>linkValues.map(incomingFlux=>strictCertificate({kernel,orientation,incomingFlux})));
}

// ---- the link of a gateway before its service ----------------------------------------------------------
// What the shipped kernel writes on a link: a quiet repair and a withheld comparison return both stocks
// and move no charge, on every ordered pair of stocks. The strict repair moves three thirds out of the
// double or none.
export function linkLaw(kernel){
  const strict={};
  let quiet=0,withheld=0;
  for(let l=0;l<7;l++)for(let r=0;r<7;r++){
    const terms=materialTerms(kernel,'repair',l,r),held=materialTerms(kernel,'withhold',l,r);
    if(held.length!==1||held[0].left!==l||held[0].right!==r||held[0].changeThirds!==0)throw Error('A withheld comparison changed its input.');
    withheld++;
    if(terms.length===1){
      if(terms[0].left!==l||terms[0].right!==r||terms[0].changeThirds!==0)throw Error('A quiet repair changed its input.');
      quiet++;
    }else{
      const name=Object.keys(ORIENTATIONS).find(o=>ORIENTATIONS[o][0]===l&&ORIENTATIONS[o][1]===r);
      if(!name)throw Error('A repair with several terms is not a strict repair.');
      strict[name]=[...new Set(terms.map(t=>t.changeThirds))].sort((x,y)=>x-y);
    }
  }
  return {quietOrderedPairs:quiet,quietChangeThirds:[0],withheldOrderedPairs:withheld,withheldChangeThirds:[0],strictChangeThirdsAtTheLeftOwner:strict};
}
// What the shipped kernel writes on a stock that a strict birth leaves. The strict repair writes the two
// weak stocks. A repair and a withheld comparison of a weak stock against any stock, placed at either side,
// are one identity term: both stocks returned, amplitude 1, no coin and no charge moved.
export function weakStockLaw(kernel){
  const weak=[...new Set(Object.values(ORIENTATIONS).flatMap(([l,r])=>nativeStrictWrite(kernel,l,r).flatMap(t=>[t.left,t.right])))].sort((x,y)=>x-y);
  const operations=['repair','withhold'],seen=new Set();
  let placements=0;
  for(const operation of operations)for(const stock of weak)for(let other=0;other<7;other++)for(const [l,r] of [[stock,other],[other,stock]]){
    const terms=materialTerms(kernel,operation,l,r),t=terms[0];
    if(terms.length!==1||t.left!==l||t.right!==r||t.amplitudeHalves!==2||t.coin!==null||t.changeThirds!==0)
      throw Error('A later service changed a stock that a strict birth leaves.');
    placements++;seen.add(operation+':'+l+','+r);
  }
  return {weakStocks:weak.map(i=>STOCK_NAMES[i]),operations,placements,kernelEntries:seen.size,identityTerms:placements};
}
const transposed=w=>(w&240)|((w&3)<<2)|((w>>2)&3);
// The primary settlement serves each gateway once, and a comparison writes the link of its own gateway. No
// other operation of the settlement therefore writes the link of a birth gateway: the link is at its
// prepared value when the birth is served. The law counts every link value as a change from that value, so
// the reference is a declared 0 that no owner reads. This reader checks the one reciprocal service record of
// every gateway, that every strict service joins loads 2 and 0, and that no owner takes part in two strict
// births. The law refuses such a settlement as well.
export function linksBeforeService(region,settled){
  const {owners:n,peers,back}=region,{words,ranks}=settled,births=new Uint8Array(n);
  let gateways=0,strict=0;
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){
    const j=peers[3*i+k],t=back[3*i+k],w=words[3*i+k];
    if(j<0||w===255)throw Error('A gateway has no peer or no service record.');
    if(peers[3*j+t]!==i||back[3*j+t]!==k)throw Error('The two ends of a gateway do not name each other.');
    if(words[3*j+t]!==transposed(w)||ranks[3*j+t]!==ranks[3*i+k])throw Error('A gateway lacks its one reciprocal service record.');
    if(w>>4===1){
      const own=w&3,far=w>>2&3;
      if(!(own===2&&far===0||own===0&&far===2))throw Error('A strict service joined other loads than 2 and 0.');
      if(++births[i]>1)throw Error('An owner took part in two strict births.');
      if(i<j)strict++;
    }
    if(i<j)gateways++;
  }
  if(gateways!==settled.gateways)throw Error('The gateway count differs from the settlement.');
  return {referenceThirds:LINK_REFERENCE,source:'declared reference',gateways,servicesPerGateway:1,strictServices:strict,ownersInTwoStrictBirths:0};
}

// The quiet services at one owner after a service of the given rank: its gateways with a quiet service of a
// higher rank. At one owner a higher rank is a later service of that owner.
export const laterQuietServices=(settled,owner,rank)=>[0,1,2].filter(q=>settled.words[3*owner+q]>>4===0&&settled.ranks[3*owner+q]>rank).length;

// The journal of one owner: its last productive version D and the shell sizes s_1 … s_D, the number of
// home records it first holds at each version. A version counts this owner's own records.
function ownerJournal(wiring,owner){
  const first=firstReceipts(wiring,owner,wiring.size),reach=certifiedReach(wiring,owner);
  if(!first.complete||!reach.sealed||reach.tip!==first.last)throw Error('The journal of owner '+owner+' does not close on this sphere.');
  const shells=new Array(first.last).fill(0);
  for(const receipt of first.receipts)if(receipt.version)shells[receipt.version-1]++;
  return {lastProductiveVersion:first.last,records:first.last+1,originsHeld:first.receipts.length-1,shells};
}

// ---- the census of one complete sphere -----------------------------------------------------------------
// Every strict birth of the settlement replayed from the seed, mounted at both ends. No reader runs here:
// a mount takes the certificate of its orientation at the link reference. `certificates` is an optional Map
// from certificate id to certificate, filled as needed.
export function bayCensus({kernel,level,seed=registeredSeeds.sphere,certificates=new Map()}={}){
  if(!kernel)throw Error('The bay census compiles its certificates against the shipped kernel. Supply it.');
  const births=strictBirths(level,seed),region=nativeRegion({level,seed}),settled=settle(region),{wiring}=enrolledSphere({level,seed});
  const links=linksBeforeService(region,settled);
  // The journal runs on the gateways that both owners offer. The settlement abstains on every other gateway.
  for(let i=0;i<3*region.owners;i++)if(wiring.peers[i]!==(settled.words[i]>>4===3?-1:region.peers[i]))
    throw Error('The enrolled gateways of the journal differ from the settlement.');
  const certificateOf=(orientation,incomingFlux)=>{
    const id=certificateId(orientation,incomingFlux);
    if(!certificates.has(id))certificates.set(id,strictCertificate({kernel,orientation,incomingFlux}));
    return certificates.get(id);
  };
  const mounts=[],split={double_to_vacancy:0,vacancy_to_double:0},atEnd0={double_to_vacancy:0,vacancy_to_double:0},used=new Map();
  let least=Infinity,most=0,servedAgain=0,laterServices=0;
  births.forEach((birth,index)=>{
    let later=0;
    for(const end of [0,1]){
      const mount=mountedBirth(birth,end),link=links.referenceThirds,journal=ownerJournal(wiring,mount.owner);
      const certificate=certificateOf(mount.orientation,link),after=laterQuietServices(settled,mount.owner,mount.rank);
      split[mount.orientation]++;if(!end)atEnd0[mount.orientation]++;
      used.set(certificate.id,certificate);later+=after;
      least=Math.min(least,journal.lastProductiveVersion);most=Math.max(most,journal.lastProductiveVersion);
      mounts.push({level,birth:index,end,readingOwner:mount.owner,peer:mount.peer,slot:mount.slot,peerSlot:mount.peerSlot,serviceRank:mount.rank,
        orientation:mount.orientation,loadsBefore:{readingOwner:birth.loads[end],peer:birth.loads[1-end]},linkReferenceThirds:link,
        laterQuietServices:after,journal,certificate:{id:certificate.id,sha256:certificate.sha256}});
    }
    if(later)servedAgain++;
    laterServices+=later;
  });
  const ids=[...used.keys()].sort();
  return {level,seed:String(region.seed),owners:region.owners,
    settlement:{gateways:settled.gateways,strict:settled.strict,quiet:settled.quiet,abstained:settled.abstained,highestServiceRank:settled.maxDepth},
    links,
    summary:{births:births.length,mounts:mounts.length,orientations:{...split,readingEnd0:atEnd0},
      certificates:{ids,allPass:ids.every(id=>used.get(id).pass)},linkReferenceThirds:links.referenceThirds,
      afterBirth:{birthsWithALaterQuietService:servedAgain,laterQuietServices:laterServices},
      lastProductiveVersion:{least:births.length?least:null,greatest:births.length?most:null}},
    mounts};
}

// ---- the report of the headless tool --------------------------------------------------------------------
export function bayCensusReport({kernel,levels=CENSUS_LEVELS,seed=registeredSeeds.sphere,linkValues=LINK_VALUES}={}){
  if(!kernel)throw Error('The bay census compiles its certificates against the shipped kernel. Supply it.');
  const certificates=strictCertificates({kernel,linkValues}),book=new Map(certificates.map(c=>[c.id,c]));
  const spheres=levels.map(level=>bayCensus({kernel,level,seed,certificates:book}));
  return {schema:SCHEMA,
    law:{electricPin:PIN,strictColumn:'The strict repair of the shipped kernel, read through nativeStrictWrite. The strict-only bay holds one blank input and the four written strict words.',
      linkSource:'model/candidate_laws/reciprocal_seam/electric.py, primary_comparisons and repair_terms'},
    reading:'Exact certificates of the two readers of the strict pair code, compiled from the shipped strict column and its adjoint, and the strict births of each complete sphere replayed from the seed. The census runs no reader on a sphere. It assigns to each end of a birth the certificate of its orientation at the link reference. The two certificates are one bay seen from its two ends. A mount names the reading owner, its peer, both gateway slots, the service rank and the orientation. The census over all births is a census of the replay. No single observer holds it. A journal entry counts the reading owner’s own records: its home record and the D productive versions after that home record. A version is no elapsed time, and D is no time that two owners share. A service rank places a service after the earlier services at its two owners and their neighbours. It is no time. The readers are commissioned apparatus on a fresh private copy of the birth. No reading is an archived detector acquisition.',
    assignment:{statement:'Each mount takes the certificate of its orientation at the link reference. Two premises make the assignment valid.',
      premises:['Every strict service of the settlement joins loads 2 and 0. The census checks every strict service word and counts the services under links.strictServices.',
        'The law lifts such a service to the strict repair of the stock double facing the stock vacancy, the one stock of load 2 and the one stock of load 0. The shipped kernel reproduces that repair: nativeStrictWrite compares its four terms with the strict column of the joined write and refuses a difference.'],
      bays:'The certificate of an orientation at link value f and the certificate of the opposite orientation at −f are one bay seen from its two ends: the same words with the two owners exchanged, the link value negated and the collar coin exchanged. The ten certificates are five bays.',
      seed:'The counts of births belong to the seed of the replay. Every strict service joins loads 2 and 0 under every seed, by the rule of the settlement, so the statement about the readers holds for every seed.'},
    apparatus:APPARATUS,remaining:STRICT_REMAINING,
    conventions:{labels:'Outcome label 0 is a hit: journal bit 1. Code word 0 carries the unchanged link value and code word 1 the moved one.',
      ends:'End 0 of a birth is the owner with the smaller address and end 1 its peer. The address order is a label of the replay, a diagnostic of the computation.',
      kinds:'A check of kind separating fails for an altered apparatus that the verifier names. A check of kind construction holds for every column and every 0/1 flag by the way its operator is built, or follows from another check of the list. It tests the arithmetic and separates no column and no 0/1 flag.',
      instrument:'The evidence for the two readers is the logged-read identity of both compiled reads, inside the check of certify, and the two intertwining identities F V = V P and Q_b V = V E. The counts of selective units, spectator units and eigeninputs are bookkeeping that follows from the two intertwining identities.',
      phaseGate:'R(θ) = C_F (I ⊗ diag(1, e^{−iθ})) C_F is two link flags around the phase e^{−iθ} on the set pointer. It multiplies code word 0 by e^{−iθ} and returns the pointer to ready. The pointer phase is commissioned apparatus. A count k of gates counts operations of the reader’s own apparatus and is no time.',
      quadrature:'After k gates R(pi/4) one more R(pi/2) gives the phase hit (1 − sin(kπ/4))/2. The adjoint quarter gate R(pi/2)³ gives (1 + sin(kπ/4))/2.',
      electricFactor:'The electric weight of a link value ℓ in thirds is the supplied convention w(ℓ) = (1/2)(ℓ/3)². D(g) = diag(exp(−i g w(ℓ))) multiplies code word 0 by exp(−i g w(f)) and code word 1 by exp(−i g w(f′)). The relative phase per application is g(1/2 + f/3) when the reading owner held the double and g(1/2 − f/3) when it held the vacancy. At the link reference f = 0 it is g/2 in both orientations. At g = π/2 a word turns by 2·w(ℓ) eighth turns, and one more R(pi/2) after k applications at f = 0 gives (1 + sin(kπ/4))/2. No check derives the weight.',
      values:'Every value is an exact number of Q(√2), written as a fraction string. A negative fraction string carries the minus sign U+2212. A JSON number, such as a link value in thirds, carries the ASCII hyphen-minus.'},
    linkBeforeBirth:{referenceThirds:LINK_REFERENCE,source:'declared reference',
      statement:'The link value 0 of a mount is the declared reference of the law, from which the law counts changes. No owner reads it.',
      declared:'The law starts each seam at its prepared value and reports every link value as a change from it. It fixes no absolute value for the prepared link. Each mount selects its certificate at the reference 0.',
      forced:'No other operation of the primary settlement writes the link of a birth gateway. The settlement serves each gateway once. A comparison writes the link of its own gateway and no other. A quiet repair and a withheld comparison move no charge. No field step runs in the settlement. The link of a birth gateway is therefore at its prepared value when the birth is served. A birth leaves load 1 at both owners, so no owner takes part in two strict births and each birth joins prepared stocks.',
      dependence:'No reading of claims 1 to 5 or of the phase gate depends on the prepared value f. The electric factor does: its relative phase per application is g(1/2 + f/3) or g(1/2 − f/3), and g/2 is the value at the reference.',
      kernel:linkLaw(kernel)},
    afterBirth:{statement:'A certificate holds for a fresh private copy of the birth. After its birth an owner of the pair can be served again at its other gateways. Each such service is quiet, because a birth leaves load 1 at both owners. On a weak stock against any stock the repair and the withheld comparison of the shipped kernel are one identity term, so a later service leaves the code in place on the kernel’s terms.',
      kernel:weakStockLaw(kernel)},
    certificates,levels:spheres};
}
