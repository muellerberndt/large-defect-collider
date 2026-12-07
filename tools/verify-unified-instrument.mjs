// Public runtime acceptance: certified native compiler, complete outcomes/references, immutable
// histories, coherent controls, local winding decoder and same-code controlled response.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {workBay,Num} from '../docs/LSS/work-bay.js';
import {UnifiedInstrument,PairBackend,applyPairJS,completeTree,clockProbabilities,decodeClock,
  sharedClock,controlledResponse,runUnifiedProtocol} from '../docs/LSS/work-bay-runtime.js';

const path=process.argv[2]??new URL('../docs/LSS/engine/lss.wasm',import.meta.url);
const kernel=(await WebAssembly.instantiate(readFileSync(path))).instance.exports;
assert.equal(kernel.coherent_abi_version(),1,'Ship the unified coherent WASM ABI.');
const close=(a,b,tol=3e-10)=>{assert.equal(a.length,b.length);assert.ok(a.every((x,i)=>Math.abs(x-b[i])<tol),`density mismatch ${Math.max(...a.map((x,i)=>Math.abs(x-b[i])))}`);};
const ok=message=>console.log('ok  '+message);
const ketDensity=values=>{
  const n=values.length,out=new Float64Array(2*n*n);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    out[2*(i*n+j)]=values[i][0]*values[j][0]+values[i][1]*values[j][1];
    out[2*(i*n+j)+1]=values[i][1]*values[j][0]-values[i][0]*values[j][1];
  }return out;
};
const bell=ketDensity([[Math.SQRT1_2,0],[0,0],[0,0],[0,Math.SQRT1_2]]);
let reads=0,phases=0,refusals=0;
for(const orientation of ['double_to_vacancy','vacancy_to_double'])for(const incomingFlux of [-3,0,3]){
  const bay=workBay({kernel,orientation,incomingFlux});
  const wasm=new UnifiedInstrument({kernel,bay,backend:'wasm'}),js=new UnifiedInstrument({kernel,bay,backend:'js'});
  const prior=[{sequence:0,operation:'source',origin:{owner:7,event:11}}];
  const a=wasm.prepare(bell,{referenceDim:2,journal:prior}),b=js.prepare(bell,{referenceDim:2,journal:prior});
  prior[0].origin.owner=99;
  assert.equal(a.journal[0].origin.owner,7);
  const before=a.density;
  for(const setting of ['flux','phase']){
    const aa=wasm.read(a,setting),bb=js.read(b,setting);
    assert.deepEqual(aa.map(x=>x.outcome),[0,1,'refused']);
    const total=new Float64Array(bell.length);
    for(let i=0;i<3;i++){
      close(aa[i].state.density,bb[i].state.density);reads++;
      aa[i].state.density.forEach((v,j)=>total[j]+=v);
      assert.deepEqual(aa[i].state.journal.slice(0,-1),a.journal);
      assert.equal(aa[i].state.journal.at(-1).sequence,1);
    }
    // Local nonselective measurement must preserve the correlated reference's marginal.
    for(let u=0;u<2;u++)for(let v=0;v<2;v++)for(let z=0;z<2;z++){
      const index=(pair)=>2*((pair*2+u)*4+pair*2+v)+z;
      assert.ok(Math.abs(total[index(0)]+total[index(1)]-bell[index(0)]-bell[index(1)])<2e-12);
    }
    assert.ok(Math.abs(aa.reduce((sum,x)=>sum+x.probability,0)-1)<2e-12);
    const refused=wasm.read(a,setting,{admitted:false,reason:'private collar not booked'});
    close(refused[2].state.density,bell);assert.equal(refused[0].probability,0);assert.equal(refused[1].probability,0);
    assert.equal(refused[2].state.journal.at(-1).reason,'private collar not booked');refusals++;
    for(const theta of [0,Math.PI/6,-Math.PI/2,Math.SQRT2,Math.PI]){
      const wa=wasm.phase(a,setting,theta),jb=js.phase(b,setting,theta);
      close(wa.density,jb.density);assert.equal(wa.journal,a.journal);phases++;
    }
  }
  close(wasm.phase(a,'phase',Math.PI).density,wasm.swap(a).density);
  const out=a.density;out.fill(99);close(a.density,before);
  assert.throws(()=>a.journal.push({}),TypeError);assert.throws(()=>a.journal[0].origin.owner=1,TypeError);
  const operators=wasm.projectors;operators.phase.fill(0);close(wasm.strict().density,[.5,0,-.5,0,-.5,0,.5,0]);
  // A caller's exact-oracle object cannot later change the captured numerical instrument.
  const physical=wasm.physicalDensity(a);bay.V.set(0,0,new Num(9n));close(wasm.physicalDensity(a),physical);
  const tree=completeTree(wasm);
  assert.equal(tree.allBranches.length,27);assert.ok(Math.abs(tree.totalWeight-1)<2e-12);
  const binary=tree.allBranches.filter(x=>x.outcomes.every(v=>v!== 'refused'));
  close(binary.map(x=>x.probability),[.5,0,0,0,.125,.125,.125,.125]);
  close(tree.reference,[.75,0,0,0,0,0,.25,0]);
}
ok(`${reads} correlated-reference branches, ${phases} phases, ${refusals} complete refusals; six complete trees and immutable inputs/history`);

const instrument=new UnifiedInstrument({kernel});
let corners=0;
for(let n=0;n<=100;n++){
  const clock=sharedClock(instrument,kernel,{pulses:n});
  assert.equal(clock.decodedPulses,n);
  const expected=clockProbabilities(n);close(clock.probabilities.flat(),expected.flat());
  for(let mask=0;mask<16;mask++){
    const reading=expected.map((row,i)=>row.map((p,j)=>Math.max(0,Math.min(1,p+((mask>>(2*i+j))&1?.01:-.01)))));
    assert.equal(decodeClock(reading),n);corners++;
  }
}
assert.equal(corners,1616);
assert.throws(()=>decodeClock(clockProbabilities(43),{horizon:10000,error:.01}),/does not certify/);
assert.throws(()=>decodeClock([[.55,.5],clockProbabilities(0)[1]]),/admit 0/);
assert.throws(()=>decodeClock([[.5,.5],[1/6,1/6]]),/no phase/);
ok('native neutral hand and pair controls agree over 0–100 pulses; 1,616 enclosed corners decode; alias/invalid contrast controls reject');

const responses=[];
for(const incomingFlux of [-3,0,3])for(const exposure of [1/3,2/3,1,4/3,2.5,4]){
  const native=new UnifiedInstrument({kernel,incomingFlux,backend:'wasm'});
  const r=controlledResponse(native,{exposure});
  assert.equal(r.controllerBudget.ledger.length,1536);
  assert.ok(Math.abs(r.coupledReturn-r.exactCoupledReturn)<=r.recordErrorBound+2e-11);
  assert.ok(Math.abs(r.controllerBudget.netWork-(r.controllerBudget.finalEnergy-r.controllerBudget.initialEnergy))<2e-11);
  responses.push(r);
}
const start=instrument.strict();
assert.ok(instrument.read(instrument.phase(start,'flux',Math.PI),'phase')[0].probability<2e-12);
const premature=instrument.read(start,'flux').reduce((sum,b)=>sum+instrument.read(instrument.phase(b.state,'flux',Math.PI),'phase')[0].probability,0);
assert.ok(Math.abs(premature-.5)<2e-12);
const state=instrument.read(start,'flux')[0].state;
const reverse=instrument.phaseSequence(state,[{setting:'flux',theta:.31},{setting:'flux',theta:-.31}]);
close(reverse.density,state.density);assert.equal(reverse.journal,state.journal);
ok('18 controlled response comparisons retain 1,536 work pulses each; phase-publication and journal-preserving inverse controls pass');

// Source labels can have large exact incoming flux. Stable integer square differences
// and a scalar-shifted work ledger prevent a self-consistent but wrong response fit.
for(const incomingFlux of [1e13,1e15]){
  const model=new UnifiedInstrument({kernel,incomingFlux,backend:'wasm'});
  const r=controlledResponse(model,{exposure:1,coupling:1e-13});
  const delta=-incomingFlux/3-.5,omega=Math.sqrt(1+(1e-13*delta)**2);
  const expected=1-Math.sin(omega/2)**2/(omega*omega);
  assert.ok(Math.abs(r.coupledReturn-expected)<=r.recordErrorBound+2e-10);
  assert.equal(BigInt(r.deltaThirdsSquared.numerator),-6n*BigInt(incomingFlux)-9n);
  assert.ok(Math.abs(r.controllerBudget.netWork)<1e-3,'No large common-offset work artifact.');
}
ok('large exact flux labels use stable source coupling and a common-offset-independent controller ledger');

const identity=new Float64Array([1,0,0,0,0,0,1,0]),rho=new Float64Array([1,0,0,0,0,0,0,0]);
for(const backend of ['js','wasm']){
  const pair=new PairBackend(kernel,backend);
  for(const action of [()=>pair.apply(new Float64Array(7),rho,1),()=>pair.apply(identity,new Float64Array(7),1),
    ()=>pair.apply(identity,rho,0),()=>pair.apply(identity,rho,1.5),
    ()=>pair.apply(new Float64Array(8).fill(Infinity),rho,1),
    ()=>pair.apply(new Float64Array(8).fill(Number.MAX_VALUE),rho,1),
    ()=>pair.sequence([new Float64Array(7)],rho,1),()=>pair.sequence([],rho,1),
    ()=>pair.sequence([new Float64Array(8).fill(Number.MAX_VALUE),new Float64Array(8).fill(Number.MAX_VALUE)],rho,1)])assert.throws(action);
}
assert.throws(()=>applyPairJS(new Float64Array(8).fill(Number.MAX_VALUE),rho,1),/overflow/);
// Borrowed engine views must be captured before reserve grows/detaches the backing memory.
kernel.coherent_pair_reserve(1);kernel.coherent_pair_sequence_reserve(1);
const memory=kernel.memory.buffer,oldInput=new Float64Array(memory,kernel.coherent_pair_input_ptr(),8);
const oldOperator=new Float64Array(memory,kernel.coherent_pair_operator_ptr(),8);
oldInput.set(rho);oldOperator.set(identity);
const repeated=Array(65536).fill(oldOperator);
close(new PairBackend(kernel,'wasm').sequence(repeated,oldInput,1),rho);
for(const action of [()=>instrument.prepare([2,0,0,0,0,0,-1,0]),
  ()=>instrument.prepare([1,0,1,0,1,0,0,0]),()=>instrument.prepare(rho,{referenceDim:true}),
  ()=>instrument.phase(start,'flux',Infinity),()=>instrument.read(start,'flux',{admitted:'yes'}),
  ()=>instrument.read({...start},'flux'),()=>instrument.prepare(rho,{journal:[{sequence:2}]}),
  ()=>instrument.prepare(rho,{journal:[{sequence:0,call:()=>1}]}),
  ()=>instrument.prepare(rho,{journal:[{sequence:0,operation:'read',setting:'phase',outcome:0,probability:-7,conditionalProbability:2,reason:null}]}),
  ()=>instrument.prepare(rho,{journal:[{sequence:0,operation:'source',detail:undefined}]}),
  ()=>runUnifiedProtocol(kernel,{operations:[{op:'read',setting:'flux',admitted:null}]})])assert.throws(action);
ok('public backend shape/nonfinite/overflow and borrowed-memory controls; malformed preparations, journals and admissions reject');

for(const r of [2,64]){
  const d=2*r,bad=new Float64Array(2*d*d);bad[0]=1;
  for(let i=1;i<d;i++)for(let j=1;j<d;j++)if(i!==j)bad[2*(i*d+j)]=-1.5e-10;
  assert.throws(()=>instrument.prepare(bad,{referenceDim:r}),/positive semidefinite/);
  // A tiny positive coherent block with many small entries remains admissible.
  const good=new Float64Array(2*d*d),eps=1e-10;good[0]=1-(d-1)*eps;
  for(let i=1;i<d;i++)for(let j=1;j<d;j++)good[2*(i*d+j)]=eps;
  assert.ok(instrument.prepare(good,{referenceDim:r}).weight>1-1e-12);
}
ok('positivity validation controls the residual operator norm, including collective negative and small positive coherent blocks');

const protocol=JSON.parse(readFileSync(new URL('../examples/unified-instrument.json',import.meta.url)));
const result=runUnifiedProtocol(kernel,protocol);
assert.equal(result.branches.length,27);close(result.unconditionalDensity,[.75,0,0,0,0,0,.25,0]);
const commands=Array.from({length:64},(_,i)=>({op:'phase',setting:i%2?'phase':'flux',theta:.017*(i+1)}));
const batched=runUnifiedProtocol(kernel,{preparation:'bell_reference',operations:commands});
let sequential=instrument.prepare(bell,{referenceDim:2});
// Use the protocol's real Bell reference for this separate command-order comparison.
const realBell=ketDensity([[Math.SQRT1_2,0],[0,0],[0,0],[Math.SQRT1_2,0]]);
sequential=instrument.prepare(realBell,{referenceDim:2});
for(const c of commands)sequential=instrument.phase(sequential,c.setting,c.theta);
close(batched.branches[0].density,sequential.density);assert.equal(batched.branches[0].journal.length,0);
assert.equal(batched.protocol.operations.length,64);
ok('versioned JSON protocol retains every refusal branch and batches coherent commands without losing their tape or reference');
