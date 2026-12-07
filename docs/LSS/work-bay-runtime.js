// Numerical execution of the exact work-bay compiler. The physical code is V tensor reference.
// Its compression is used only after the full source-derived intertwining/reset certificates pass.
// All densities remain subnormalized; observations append immutable records. A coherent control
// computes a fresh private flag and uncomputes it before that flag is published.
import {workBay,certify,PIN} from './work-bay.js';
import {icosahedron} from './sphere-geometry.js';
import {materialTerms} from './electric-field.js';

export const UNIFIED_VERSION='ldc.unified-instrument.v2';
export const NUMERICAL_TOLERANCE=2e-10;
const I=new Float64Array([1,0,0,0,0,0,1,0]);
const finite=(v,name)=>{if(typeof v!=='number'||!Number.isFinite(v))throw RangeError(name+' must be a finite number.');return v;};
const integer=(v,name,max=Number.MAX_SAFE_INTEGER)=>{
  if(!Number.isSafeInteger(v)||v<0||v>max)throw RangeError(name+' must be an integer from 0 to '+max+'.');return v;
};
const freeze=(x,seen=new Set())=>{
  if(x===null||['string','boolean'].includes(typeof x))return x;
  if(typeof x==='number'){if(!Number.isFinite(x))throw Error('Recorded numbers must be finite.');return x;}
  if(typeof x!=='object'||(!Array.isArray(x)&&![Object.prototype,null].includes(Object.getPrototypeOf(x))))throw Error('Records contain plain serializable data.');
  if(seen.has(x))throw Error('Records cannot contain a reference cycle.');seen.add(x);
  const result=Array.isArray(x)?Object.freeze(x.map(v=>freeze(v,seen))):
    Object.freeze(Object.fromEntries(Object.entries(x).map(([k,v])=>[k,freeze(v,seen)])));
  seen.delete(x);return result;
};
const exactNumber=x=>(Number(x.a)+Number(x.b)*Math.SQRT2)/Number(x.d);
const dense=matrix=>{
  const data=new Float64Array(2*matrix.rows*matrix.cols);
  for(const [r,c,v] of matrix.entries())data[2*(r*matrix.cols+c)]=exactNumber(v);
  return data;
};
const trace=(rho,d)=>{let sum=0;for(let i=0;i<d;i++)sum+=rho[2*(d*i+i)];return sum;};
const minus=q=>Float64Array.from(I,(v,i)=>v-q[i]);
const difference=(a,b)=>a.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i])),0);
function numericArray(value,length,name,nativeFiniteCheck=false){
  if(!(Array.isArray(value)||ArrayBuffer.isView(value))||value.length!==length)throw RangeError(name+' has the wrong shape.');
  // The native path checks every f64 before publication. Typed f64 inputs already enforce
  // element type; avoiding a second JS scan is material for large retained references.
  if(nativeFiniteCheck&&value instanceof Float64Array)return;
  for(const v of value)if(typeof v!=='number'||!Number.isFinite(v))throw RangeError(name+' has nonfinite or nonnumeric entries.');
}
function pairInputs(operator,rho,r,max=256,nativeFiniteCheck=false){
  integer(r,'Reference dimension',max);if(!r)throw RangeError('Reference dimension must be positive.');
  numericArray(operator,8,'Pair operator',nativeFiniteCheck);numericArray(rho,8*r*r,'Pair density',nativeFiniteCheck);
}

// Independent O(reference^2) JS implementation of (A tensor I) rho (A* tensor I).
// Row order is pair index first, followed by the untouched reference index.
export function applyPairJS(operator,rho,referenceDim){
  pairInputs(operator,rho,referenceDim);
  return applyPairUnchecked(operator,rho,referenceDim);
}
function applyPairUnchecked(operator,rho,referenceDim){
  const d=2*referenceDim,out=new Float64Array(2*d*d);
  for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let u=0;u<referenceDim;u++)for(let v=0;v<referenceDim;v++){
    let re=0,im=0;
    for(let c=0;c<2;c++)for(let e=0;e<2;e++){
      const ai=2*(2*a+c),bi=2*(2*b+e),ri=2*((c*referenceDim+u)*d+e*referenceDim+v);
      const x=operator[ai]*rho[ri]-operator[ai+1]*rho[ri+1];
      const y=operator[ai]*rho[ri+1]+operator[ai+1]*rho[ri];
      re+=x*operator[bi]+y*operator[bi+1];im+=y*operator[bi]-x*operator[bi+1];
    }
    const i=2*((a*referenceDim+u)*d+b*referenceDim+v);out[i]=re;out[i+1]=im;
  }
  if(!out.every(Number.isFinite))throw RangeError('The pair operation overflowed; no output was published.');
  return out;
}
const multiply2=(a,b)=>{
  const out=new Float64Array(8);
  for(let r=0;r<2;r++)for(let c=0;c<2;c++)for(let k=0;k<2;k++){
    const i=2*(2*r+c),j=2*(2*r+k),l=2*(2*k+c);
    out[i]+=a[j]*b[l]-a[j+1]*b[l+1];out[i+1]+=a[j]*b[l+1]+a[j+1]*b[l];
  }
  if(!out.every(Number.isFinite))throw RangeError('The coherent sequence overflowed; no output was published.');
  return out;
};

export class PairBackend{
  constructor(kernel,backend='auto'){
    if(!['auto','wasm','js'].includes(backend))throw Error('Backend must be auto, wasm or js.');
    const available=typeof kernel?.coherent_abi_version==='function'&&kernel.coherent_abi_version()===1;
    if(backend==='wasm'&&!available)throw Error('This engine does not expose coherent ABI 1.');
    this.kernel=kernel;this.name=backend==='auto'&&available?'hybrid':backend==='wasm'?'wasm':'js';
    this.maxReferenceDim=this.name!=='js'?kernel.coherent_pair_max_reference_dim():256;
  }
  #native(r,count=1){return this.name==='wasm'||this.name==='hybrid'&&(r>=8||count>=32);}
  #reserve(r){
    const code=this.kernel.coherent_pair_reserve(r);
    if(code!==0)throw Error('Coherent WASM allocation refused: '+code+'.');
  }
  apply(operator,rho,r){
    const native=this.#native(r);
    pairInputs(operator,rho,r,this.maxReferenceDim,native);
    if(!native)return applyPairUnchecked(operator,rho,r);
    if(operator.buffer===this.kernel.memory.buffer)operator=operator.slice();
    if(rho.buffer===this.kernel.memory.buffer)rho=rho.slice();
    this.#reserve(r);const w=this.kernel;
    new Float64Array(w.memory.buffer,w.coherent_pair_operator_ptr(),8).set(operator);
    new Float64Array(w.memory.buffer,w.coherent_pair_input_ptr(),rho.length).set(rho);
    const code=w.coherent_pair_apply();if(code!==0)throw Error('Coherent WASM operation refused: '+code+'.');
    return new Float64Array(w.memory.buffer,w.coherent_pair_output_ptr(),rho.length).slice();
  }
  sequence(operators,rho,r){
    integer(r,'Reference dimension',this.maxReferenceDim);if(!r)throw RangeError('Reference dimension must be positive.');
    if(!Array.isArray(operators)||operators.length<1||operators.length>65536)throw RangeError('Supply 1 to 65,536 operators.');
    const native=this.#native(r,operators.length);
    operators.forEach(op=>numericArray(op,8,'Sequence operator',native));
    numericArray(rho,8*r*r,'Pair density',native);
    const w=this.kernel;
    if(native&&typeof w.coherent_pair_sequence_reserve==='function'){
      // Copy borrowed engine views before either reservation can relocate memory.
      if(rho.buffer===w.memory.buffer)rho=rho.slice();
      operators=operators.map(op=>op.buffer===w.memory.buffer?op.slice():op);
      this.#reserve(r);
      const code=w.coherent_pair_sequence_reserve(operators.length);
      if(code!==0)throw Error('Coherent WASM sequence refused: '+code+'.');
      new Float64Array(w.memory.buffer,w.coherent_pair_input_ptr(),rho.length).set(rho);
      const target=new Float64Array(w.memory.buffer,w.coherent_pair_sequence_ptr(),8*operators.length);
      operators.forEach((op,i)=>target.set(op,8*i));
      const status=w.coherent_pair_sequence_apply();if(status!==0)throw Error('Coherent WASM sequence failed: '+status+'.');
      return new Float64Array(w.memory.buffer,w.coherent_pair_output_ptr(),rho.length).slice();
    }
    const total=operators.reduce((u,op)=>multiply2(op,u),I);
    return this.apply(total,rho,r);
  }
}

// Pivoted complex LDL* checks positivity once at the preparation boundary. Channels thereafter
// preserve positivity by construction. Zero pivots must have a zero remaining row/column.
function checkedDensity(values,d){
  numericArray(values,2*d*d,'Interleaved complex density');
  const rho=Float64Array.from(values);
  if(!rho.every(Number.isFinite))throw Error('Density entries must be finite.');
  for(let i=0;i<d;i++)for(let j=0;j<d;j++){
    if(Math.abs(rho[2*(i*d+j)]-rho[2*(j*d+i)])>NUMERICAL_TOLERANCE||
      Math.abs(rho[2*(i*d+j)+1]+rho[2*(j*d+i)+1])>NUMERICAL_TOLERANCE)throw Error('Density must be Hermitian.');
  }
  if(Math.abs(trace(rho,d)-1)>NUMERICAL_TOLERANCE)throw Error('A preparation must have trace one.');
  const m=rho.slice();
  for(let k=0;k<d;k++){
    let pivot=k;for(let i=k+1;i<d;i++)if(m[2*(i*d+i)]>m[2*(pivot*d+pivot)])pivot=i;
    if(pivot!==k){
      for(let j=0;j<d;j++)for(let c=0;c<2;c++){const a=2*(k*d+j)+c,b=2*(pivot*d+j)+c;[m[a],m[b]]=[m[b],m[a]];}
      for(let i=0;i<d;i++)for(let c=0;c<2;c++){const a=2*(i*d+k)+c,b=2*(i*d+pivot)+c;[m[a],m[b]]=[m[b],m[a]];}
    }
    const p=m[2*(k*d+k)];
    if(p<-NUMERICAL_TOLERANCE)throw Error('Density must be positive semidefinite.');
    if(p<=NUMERICAL_TOLERANCE){
      // An entrywise threshold misses a large collective negative eigenvalue.
      // For this Hermitian residual, its maximum absolute row sum bounds its
      // operator norm. A small *positive* pivot can otherwise continue LDL*.
      let normBound=0;
      for(let i=k;i<d;i++){
        let row=0;for(let j=k;j<d;j++)row+=Math.hypot(m[2*(i*d+j)],m[2*(i*d+j)+1]);
        normBound=Math.max(normBound,row);
      }
      if(normBound<=NUMERICAL_TOLERANCE)break;
      if(p<=0)throw Error('Density must be positive semidefinite.');
    }
    for(let i=k+1;i<d;i++)for(let j=k+1;j<d;j++){
      const a=2*(i*d+k),b=2*(j*d+k),c=2*(i*d+j);
      m[c]-=(m[a]*m[b]+m[a+1]*m[b+1])/p;
      m[c+1]-=(m[a+1]*m[b]-m[a]*m[b+1])/p;
    }
  }
  return rho;
}

const states=new WeakMap();
export class UnifiedInstrument{
  #projectors;#exchange;#backend;#encoding;
  constructor({kernel,bay,orientation='double_to_vacancy',incomingFlux=0,backend='auto'}={}){
    const physical=bay??workBay({kernel,orientation,incomingFlux});
    this.certificate=freeze(certify(physical));
    this.bay=freeze({orientation:physical.orientation,incomingFlux:physical.incomingFlux,
      dims:physical.dims,labels:physical.labels});
    this.#backend=new PairBackend(kernel,backend);
    const V=physical.V;
    this.#projectors={flux:dense(V.t().mul(physical.F).mul(V)),phase:dense(V.t().mul(physical.Q).mul(V))};
    this.#exchange=dense(physical.S);
    this.#encoding=Array.from(V.entries(),([a,b,v])=>[a,b,exactNumber(v)]);
    this.version=UNIFIED_VERSION;
    Object.freeze(this);
  }
  get projectors(){return {flux:this.#projectors.flux.slice(),phase:this.#projectors.phase.slice()};}
  get backend(){return Object.freeze({name:this.#backend.name,maxReferenceDim:this.#backend.maxReferenceDim,
    policy:'Auto uses JavaScript for small individual operations; WASM for reference dimension >=8 or coherent segments >=32.'});}
  #state(rho,referenceDim,journal){
    const weight=trace(rho,2*referenceDim);
    if(!Number.isFinite(weight)||weight<-NUMERICAL_TOLERANCE||weight>1+NUMERICAL_TOLERANCE)throw Error('Invalid absolute branch weight.');
    const value=Object.freeze({referenceDim,weight:Math.max(0,weight),journal,
      get density(){return rho.slice();}});
    states.set(value,{owner:this,rho,referenceDim,journal});return value;
  }
  #get(state){const v=states.get(state);if(v?.owner!==this)throw Error('Use a branch from this instrument.');return v;}
  #projector(setting){if(!Object.hasOwn(this.#projectors,setting))throw Error('Choose flux or phase.');return this.#projectors[setting];}
  prepare(density,{referenceDim=1,journal=[]}={}){
    integer(referenceDim,'Reference dimension',this.#backend.maxReferenceDim);
    if(!referenceDim)throw RangeError('Reference dimension must be positive.');
    if(!Array.isArray(journal)||journal.some((entry,i)=>!entry||entry.sequence!==i||typeof entry.operation!=='string'))throw Error('Prior journal records must name their operation and be numbered consecutively from zero.');
    const probability=p=>typeof p==='number'&&Number.isFinite(p)&&p>=-NUMERICAL_TOLERANCE&&p<=1+NUMERICAL_TOLERANCE;
    for(const entry of journal)if(entry.operation==='read'){
      if(!['flux','phase'].includes(entry.setting)||![0,1,'refused'].includes(entry.outcome)||
        !probability(entry.probability)||!(entry.conditionalProbability===null||probability(entry.conditionalProbability))||
        !(entry.reason===null||typeof entry.reason==='string'))throw Error('Prior read records require valid setting, outcome, probabilities and reason.');
    }
    return this.#state(checkedDensity(density,2*referenceDim),referenceDim,freeze(journal));
  }
  strict(){return this.prepare(this.projectors.phase);}
  fluxPreparation(label=0){integer(label,'Flux label',1);const rho=new Float64Array(8);rho[label?6:0]=1;return this.prepare(rho);}
  read(state,setting,{admitted=true,reason=null}={}){
    const q=this.#projector(setting),v=this.#get(state);
    if(typeof admitted!=='boolean'||(reason!==null&&typeof reason!=='string'))throw Error('Admission is a Boolean and refusal reason is text.');
    return Object.freeze([0,1,'refused'].map(outcome=>{
      let rho;
      if(outcome==='refused')rho=admitted?new Float64Array(v.rho.length):v.rho.slice();
      else rho=admitted?this.#backend.apply(outcome===0?q:minus(q),v.rho,v.referenceDim):new Float64Array(v.rho.length);
      const weight=Math.max(0,trace(rho,2*v.referenceDim));
      const record=freeze({sequence:v.journal.length,operation:'read',setting,outcome,
        probability:weight,conditionalProbability:state.weight>0?weight/state.weight:null,
        reason:outcome==='refused'&&!admitted?reason:null});
      const next=this.#state(rho,v.referenceDim,Object.freeze([...v.journal,record]));
      return Object.freeze({outcome,probability:next.weight,state:next});
    }));
  }
  #phaseOperator(setting,theta){
    const q=this.#projector(setting);finite(theta,'Phase');
    const re=Math.cos(theta)-1,im=-Math.sin(theta),op=I.slice();
    for(let i=0;i<4;i++){op[2*i]+=re*q[2*i]-im*q[2*i+1];op[2*i+1]+=re*q[2*i+1]+im*q[2*i];}
    return op;
  }
  phase(state,setting,theta){
    const op=this.#phaseOperator(setting,theta),v=this.#get(state);
    return this.#state(this.#backend.apply(op,v.rho,v.referenceDim),v.referenceDim,v.journal);
  }
  phaseSequence(state,commands){
    if(!Array.isArray(commands)||commands.length>65536)throw Error('Supply at most 65,536 coherent phase commands.');
    const operators=commands.map(c=>this.#phaseOperator(c.setting,c.theta)),v=this.#get(state);
    if(!operators.length)return this.#state(v.rho.slice(),v.referenceDim,v.journal);
    return this.#state(this.#backend.sequence(operators,v.rho,v.referenceDim),v.referenceDim,v.journal);
  }
  swap(state){const v=this.#get(state);return this.#state(this.#backend.apply(this.#exchange,v.rho,v.referenceDim),v.referenceDim,v.journal);}
  physicalDensity(state){
    const v=this.#get(state),r=v.referenceDim,d=2*r,N=this.bay.dims.echo*r,out=new Float64Array(2*N*N);
    for(const [a,c,x] of this.#encoding)for(const [b,e,y] of this.#encoding)for(let u=0;u<r;u++)for(let w=0;w<r;w++){
      const target=2*((a*r+u)*N+b*r+w),source=2*((c*r+u)*d+e*r+w),factor=x*y;
      out[target]+=factor*v.rho[source];out[target+1]+=factor*v.rho[source+1];
    }
    return out;
  }
}

export function completeTree(instrument){
  let branches=[instrument.strict()];
  for(let step=0;step<3;step++)branches=branches.flatMap(state=>{
    const setting=step===1&&state.journal[0].outcome===1?'phase':'flux';
    return instrument.read(state,setting).map(b=>b.state);
  });
  const reference=new Float64Array(8);for(const branch of branches)branch.density.forEach((v,i)=>reference[i]+=v);
  return freeze({allBranches:branches.map(state=>({outcomes:state.journal.map(j=>j.outcome),
    probability:state.weight,journal:state.journal})),reference:Array.from(reference),
    totalWeight:branches.reduce((sum,s)=>sum+s.weight,0)});
}

// JSON command tapes preserve every measurement branch and keep the coherent control tape
// separate from the observed journal. Adaptive choices must also define refusal continuations.
export function runUnifiedProtocol(kernel,protocol,{backend='auto'}={}){
  if(!protocol||typeof protocol!=='object'||Array.isArray(protocol))throw Error('A protocol is a JSON object.');
  const instrument=new UnifiedInstrument({kernel,backend,orientation:protocol.orientation??'double_to_vacancy',
    incomingFlux:protocol.incomingFlux??protocol.incoming_flux??0});
  let preparation;
  const name=protocol.preparation??'strict';
  if(name==='strict')preparation=instrument.strict();
  else if(name==='flux0'||name==='flux1')preparation=instrument.fluxPreparation(Number(name.at(-1)));
  else if(name==='bell_reference'){
    const density=new Float64Array(32);for(const i of [0,3])for(const j of [0,3])density[2*(4*i+j)]=.5;
    preparation=instrument.prepare(density,{referenceDim:2});
  }else if(name&&typeof name==='object')preparation=instrument.prepare(name.density,{referenceDim:name.referenceDim??1});
  else throw Error('Unknown preparation.');
  const operations=protocol.operations??[];
  if(!Array.isArray(operations)||operations.length>4096)throw Error('Supply at most 4,096 operations.');
  let branches=[preparation];
  const setting=(spec,state)=>{
    if(typeof spec==='string')return spec;
    if(!spec||!Number.isInteger(spec.record)||spec.record<0||spec.record>=state.journal.length||
      !spec.cases||typeof spec.cases!=='object')throw Error('An adaptive setting names an available prior record and its cases.');
    const outcome=String(state.journal[spec.record].outcome);
    if(!Object.hasOwn(spec.cases,outcome))throw Error('Adaptive setting omits outcome '+outcome+'.');
    return spec.cases[outcome];
  };
  for(let commandIndex=0;commandIndex<operations.length;commandIndex++){
    const command=operations[commandIndex];
    if(!command||typeof command!=='object')throw Error('Each command is an object.');
    if(command.op==='read'){
      if(branches.length*3>6561)throw Error('The complete protocol exceeds the 6,561-branch budget; no outcomes may be discarded.');
      branches=branches.flatMap(s=>instrument.read(s,setting(command.setting,s),
        {admitted:Object.hasOwn(command,'admitted')?command.admitted:true,reason:command.reason??null}).map(b=>b.state));
    }else if(command.op==='phase'){
      const segment=[command];
      while(operations[commandIndex+1]?.op==='phase')segment.push(operations[++commandIndex]);
      branches=branches.map(s=>instrument.phaseSequence(s,segment.map(c=>({setting:setting(c.setting,s),theta:c.theta}))));
    }
    else if(command.op==='swap')branches=branches.map(s=>instrument.swap(s));
    else throw Error('Command must be read, phase or swap.');
  }
  const density=new Float64Array(preparation.density.length);
  for(const state of branches)state.density.forEach((v,i)=>density[i]+=v);
  return freeze({schema:'ldc.unified-protocol.v2',version:UNIFIED_VERSION,backend:instrument.backend.name,
    sourceLawPin:PIN,protocol,backendPolicy:instrument.backend.policy,
    labels:'Outcome 0 is a projector hit (physical pointer bit 1); outcome 1 is its complement (pointer bit 0). Refusal is retained separately.',
    numericalTolerance:NUMERICAL_TOLERANCE,
    probabilityConvention:'Absolute subnormalized weights; negative traces within numerical tolerance display as zero, with the density unchanged.',
    allBranchesRetained:true,totalWeight:branches.reduce((sum,s)=>sum+s.weight,0),
    unconditionalDensity:Array.from(density),branches:branches.map(state=>({referenceDim:state.referenceDim,
      probability:state.weight,density:Array.from(state.density),journal:state.journal})),
    evidence:'Specified source-derived coherent controls; no physical clock, stress or acquired detector cohort is inferred.'});
}

const SLOW=(5-Math.sqrt(5))/2,UNIT=Math.PI/6;
const baselines=[.5,1/6],contrasts=[.5,1/(4*Math.sqrt(3))],gaps=[1,SLOW];
export function clockProbabilities(pulses){
  integer(pulses,'Pulse count');
  return gaps.map((gap,i)=>[baselines[i]+contrasts[i]*Math.cos(gap*UNIT*pulses),
    baselines[i]+contrasts[i]*Math.sin(gap*UNIT*pulses)]);
}
export function clockCertificate(horizon=100,error=.01){
  integer(horizon,'Clock horizon',1000000);finite(error,'Probability error');
  if(error<0||4*Math.sqrt(6)*error>=1)throw RangeError('Probability error cannot localize both clock phases.');
  const angle=[Math.asin(2*Math.SQRT2*error),Math.asin(4*Math.sqrt(6)*error)],k=Math.floor(horizon/12);
  const separation=[Math.PI/6,k?2*Math.PI/(Math.sqrt(5)*k+.5):null];
  const margins=separation.map((s,i)=>s===null?null:s-2*angle[i]);
  return freeze({horizon,error,angleErrors:angle,separations:separation,margins,
    unique:horizon===0||(margins[0]>0&&(margins[1]===null||margins[1]>0))});
}
export function decodeClock(readings,{horizon=100,error=.01}={}){
  const certificate=clockCertificate(horizon,error);
  if(!certificate.unique)throw Error('The clock horizon/error contract does not certify unique decoding.');
  if(!Array.isArray(readings)||readings.length!==2||readings.some(row=>!Array.isArray(row)||row.length!==2||row.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1)))throw Error('Supply four valid clock probabilities.');
  const phases=readings.map((row,i)=>{
    const q=row.map(p=>(p-baselines[i])/contrasts[i]);
    if(Math.hypot(...q)===0)throw Error('Zero clock contrast has no phase.');
    return Math.atan2(q[1],q[0]);
  });
  const candidates=[];
  for(let n=0;n<=horizon;n++){
    const ideal=clockProbabilities(n);
    if(ideal.every((row,i)=>row.every((p,j)=>Math.abs(p-readings[i][j])<=error+1e-12))&&
      gaps.every((gap,i)=>Math.abs(Math.atan2(Math.sin(phases[i]-gap*UNIT*n),Math.cos(phases[i]-gap*UNIT*n)))<=certificate.angleErrors[i]+1e-12))candidates.push(n);
  }
  if(candidates.length!==1)throw Error('Clock readings admit '+candidates.length+' counts under the stated contract.');
  return candidates[0];
}

// Build the slow spatial hand from the existing twelve-port incidence. Its bright state is
// 2 P_slow |port 0>; no arbitrary degenerate eigenbasis or additional fast-mode preparation is used.
function slowHand(kernel,exposure){
  const edges=[...new Set(icosahedron.faces.flatMap(f=>[[f[0],f[1]],[f[1],f[2]],[f[2],f[0]]].map(e=>e.sort((a,b)=>a-b).join(','))))].map(s=>s.split(',').map(Number));
  if(edges.length!==30)throw Error('The neutral hand needs the native 30 internal seams.');
  for(const [a,b] of [[4,0],[0,4]]){
    const t=materialTerms(kernel,'exchange',a,b);
    if(t.length!==1||t[0].left!==b||t[0].right!==a||t[0].changeThirds!==0||t[0].amplitudeHalves!==2)throw Error('The slow hand must use neutral native exchange.');
  }
  const H=Array.from({length:12},(_,i)=>Array.from({length:12},(_,j)=>i===j?2.5:0));
  for(const [a,b] of edges)H[a][b]=H[b][a]=-.5;
  let v=Array.from({length:12},(_,i)=>i===0?1:0);
  for(const other of [0,3,(5+Math.sqrt(5))/2])v=H.map((row,i)=>(row.reduce((s,x,j)=>s+x*v[j],0)-other*v[i])/(SLOW-other));
  v=v.map(x=>2*x);
  const eigenResidual=Math.max(...H.map((row,i)=>Math.abs(row.reduce((s,x,j)=>s+x*v[j],0)-SLOW*v[i])));
  if(eigenResidual>1e-11||Math.abs(v.reduce((s,x)=>s+x*x,0)-1)>1e-11||Math.abs(v.reduce((s,x)=>s+x,0))>1e-11)throw Error('The native slow projector failed its eigenvector certificate.');
  const u=1/Math.sqrt(12),c=Math.cos(SLOW*exposure),s=Math.sin(SLOW*exposure),b=v[0];
  return {probabilities:[((u+b*c)**2+(b*s)**2)/2,((u+b*s)**2+(b*c)**2)/2],
    gap:SLOW,ports:12,seams:edges.length,eigenResidual,preparation:'uniform plus existing slow bright mode; cosine/sine matched cohorts',
    spectrumSource:'native twelve-port incidence and neutral electric full exchange'};
}

export function sharedClock(instrument,kernel,{pulses=43,horizon=100,error=.01}={}){
  integer(pulses,'Pulse count',horizon);const theta=pulses*UNIT;
  const pair=[0,-Math.PI/2].map(analyzer=>instrument.read(instrument.phaseSequence(instrument.strict(),[
    {setting:'flux',theta},{setting:'flux',theta:analyzer}]),'phase')[0].probability);
  const hand=slowHand(kernel,theta),probabilities=[pair,hand.probabilities];
  const expected=clockProbabilities(pulses);
  if(probabilities.some((row,i)=>row.some((p,j)=>Math.abs(p-expected[i][j])>1e-11)))throw Error('The source-derived clock differs from its fringe contract.');
  const zero=clockProbabilities(0),twelve=clockProbabilities(12);
  return freeze({pulses,probabilities,decodedPulses:decodeClock(probabilities,{horizon,error}),
    horizon,error,modularU:theta/Math.log(3),separation:clockCertificate(horizon,error),hand,
    aliasControl:{zero,twelve,decoded:[decodeClock(zero),decodeClock(twelve)],horizon:100,error:.01,
      conclusion:'The pair alone repeats after twelve pulses; the existing slow hand distinguishes these counts.'},
    protocol:'Four matched cohorts with common booked exposure; prepare once and end each cohort with its read.',
    calibration:'Booked pulses and modular parameter; commit trigger, simultaneous support and physical time remain independent calibrations.'});
}

function expectation(operator,rho){let result=0;for(let a=0;a<2;a++)for(let b=0;b<2;b++){
  const i=2*(2*a+b),j=2*(2*b+a);result+=operator[i]*rho[j]-operator[i+1]*rho[j+1];}return result;}
export function controlledResponse(instrument,{exposure=4,coupling=1,steps=512}={}){
  finite(exposure,'Exposure');finite(coupling,'Coupling');integer(steps,'Compiler steps',65536);
  if(!steps)throw Error('At least one compiler step is required.');
  const [F,moved]=instrument.bay.labels.map(row=>row[2]);
  // The source labels are exact charge-thirds integers. Form their square difference
  // in integers before conversion; subtracting two huge floating energies loses the
  // actual coupling while a comparison against that same lost delta can falsely pass.
  const left=BigInt(F),right=BigInt(moved),deltaNumerator=(left-right)*(left+right);
  const delta=Number(deltaNumerator)/18,meanNumerator=left*left+right*right;
  // Work is invariant under a common energy shift. Evaluate it with a traceless H
  // so minute norm drift cannot turn a huge arbitrary scalar offset into fake work.
  const H=instrument.projectors.phase.slice();H[0]+=-.5+coupling*delta/2;H[6]+=-.5-coupling*delta/2;
  const dt=exposure/steps,M=(1+Math.abs(coupling*delta))/2;
  const bound=(M*Math.abs(exposure))**3*Math.exp(M*Math.abs(exposure)/steps)/(3*steps*steps);
  if(!Number.isFinite(bound))throw Error('The specified response exceeds the finite compiler-bound range.');
  let state=instrument.fluxPreparation(0),previous=expectation(H,state.density),sum=0,absolute=0;
  const initialEnergy=previous,ledger=[];
  for(let step=0;step<steps;step++)for(const [setting,theta] of [['phase',dt/2],['flux',coupling*delta*dt],['phase',dt/2]]){
    state=instrument.phase(state,setting,theta);const energy=expectation(H,state.density),work=energy-previous;
    ledger.push({pulse:ledger.length+1,setting,theta,energyBefore:previous,energyAfter:energy,work});
    previous=energy;sum+=work;absolute+=Math.abs(work);
  }
  const coupled=instrument.read(state,'flux')[0].probability;
  const free=instrument.read(instrument.phaseSequence(instrument.fluxPreparation(0),[{setting:'phase',theta:exposure}]),'flux')[0].probability;
  const omega=Math.sqrt(1+(coupling*delta)**2),exact=1-Math.sin(omega*exposure/2)**2/(omega*omega);
  if(Math.abs(coupled-exact)>Math.min(1,bound)+1e-11)throw Error('Controlled return lies outside its compiler bound.');
  return freeze({exposure,coupling,steps,incomingFluxThirds:F,movedFluxThirds:moved,
    freeReturn:free,coupledReturn:coupled,exactCoupledReturn:exact,recordErrorBound:Math.min(1,bound),
    hamiltonian:'E + g diag(F^2, movedFlux^2)/18',deltaThirdsSquared:{numerator:String(deltaNumerator),denominator:'18'},
    numericalTolerance:NUMERICAL_TOLERANCE,
    controllerBudget:{initialEnergy,finalEnergy:previous,netWork:sum,absoluteWork:absolute,pulses:ledger.length,ledger,
      energyOrigin:'Traceless Hamiltonian: subtract the declared common scalar offset; recorded work is unchanged by this choice.',
      commonOffset:{exchangeMean:'1/2',fieldMeanNumerator:String(meanNumerator),fieldMeanDenominator:'36',coupling}},
    protocol:'Specified coherent Strang circuit; every flag uncomputed before recording.',
    identification:'The controlled circuit does not select autonomous reciprocal dynamics, physical energy units or a stress tensor.'});
}

export function unifiedReceipt(bay,kernel,options={}){
  const instrument=new UnifiedInstrument({bay,kernel,backend:options.backend??'auto'}),tree=completeTree(instrument);
  const start=instrument.strict(),direct=instrument.phase(start,'flux',Math.PI);
  const coherentReturn=instrument.read(direct,'phase')[0].probability;
  const prematurelyRead=instrument.read(start,'flux').reduce((sum,branch)=>sum+
    instrument.read(instrument.phase(branch.state,'flux',Math.PI),'phase')[0].probability,0);
  const read=instrument.read(start,'flux')[0].state;
  const undone=instrument.phaseSequence(read,[{setting:'flux',theta:.731},{setting:'flux',theta:-.731}]);
  return freeze({version:UNIFIED_VERSION,backend:instrument.backend.name,
    exactCompiler:'Q=J G J, native coarse contrast; Q V=V E and F V=V P; staging collar reset',
    runtimeDomain:'Certified pair/link/private-collar code with untouched finite reference; exact compression identities precede floating-point execution',
    numericalTolerance:NUMERICAL_TOLERANCE,backendPolicy:instrument.backend.policy,
    probabilityConvention:'Absolute subnormalized weights; negative traces within numerical tolerance display as zero, with the density unchanged.',...tree,
    clock:sharedClock(instrument,kernel,options),response:controlledResponse(instrument,options),
    controls:{coherentPhaseReturn:coherentReturn,prematureReadPhaseReturn:prematurelyRead,
      inverseResidual:difference(read.density,undone.density),inversePreservesJournal:undone.journal===read.journal},
    evidence:'New executable calculations and explicit coherent controls; simulated cohorts are separately labelled; no archived detector acquisition.'});
}
