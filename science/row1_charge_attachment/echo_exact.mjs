#!/usr/bin/env node
// Independent exact source check. The strict echo is constructed from one write
// column and acts on five words; the full work-bay echo is a separate control.
// No compressed numerical runtime is used.
// The inserted local load-parity pulse is a commissioned positive control, not an
// acquired native electric phase or a replacement for the registered electric lift.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {workBay,Mat,Num,CODE,LOADS,CHARGE_THIRDS,PIN,recordRead,fraction}
  from '../../docs/LSS/work-bay.js';

const here=new URL('./',import.meta.url),root=new URL('../../',import.meta.url);
const json=value=>JSON.stringify(value,null,2)+'\n';
const minusOne=new Num(-1n),zero=new Num(0n),one=new Num(1n);
const source=(bay,density)=>bay.V.mul(density).mul(bay.V.t());
const apply=(op,density)=>op.mul(density).mul(op.t());
const records=reads=>reads.map((r,outcome)=>({outcome,pointerBit:r.bit,hit:r.hit,
  probability:fraction(r.probability)}));

export async function runEchoExact(){
  const sourceFiles=['docs/LSS/engine/lss.wasm','docs/LSS/work-bay.js',
    'docs/LSS/electric-field.js','science/row1_charge_attachment/echo_exact.mjs'];
  const sourceHashes={};
  for(const file of sourceFiles)sourceHashes[file]=createHash('sha256')
    .update(await readFile(new URL(file,root))).digest('hex');
  const kernel=(await WebAssembly.instantiate(await readFile(
    new URL('docs/LSS/engine/lss.wasm',root)))).instance.exports;
  const nativeCharges=Array.from({length:7},(_,stock)=>kernel.electric_charge_thirds(stock));
  assert.deepEqual(nativeCharges,CHARGE_THIRDS,'The exact compiler charge table must match the native kernel.');
  const panels=[];
  for(const orientation of ['double_to_vacancy','vacancy_to_double'])
  for(const incomingFlux of [-3,0,3])for(const endpoint of [0,1]){
    const bay=workBay({kernel,orientation,incomingFlux});
    const loads=[...bay.inputs.map(w=>LOADS[w[endpoint]]),
      ...bay.outputs.map(w=>LOADS[w[2+endpoint]])];
    const charges=[...bay.inputs.map(w=>nativeCharges[w[endpoint]]),
      ...bay.outputs.map(w=>nativeCharges[w[2+endpoint]])];
    assert.ok(charges.every(v=>v%3===0),'The registered 2pi Q pulse must be identity throughout this bay.');
    const nInput=LOADS[bay.pair[endpoint]],N=Mat.diag(loads),identity=Mat.eye(bay.dims.echo);
    // Build the rank-one echo from ONLY the chosen strict column. The surrounding
    // 28-word bay supplies labels and an independent comparison, not extra inputs
    // to the construction. b is blank and beta is its four-term written image.
    const column=bay.inputs.findIndex(w=>w[0]===bay.pair[0]&&w[1]===bay.pair[1]&&w[2]===incomingFlux);
    assert.ok(column>=0,'The source strict column must occur in the comparison bay.');
    const b=new Mat(bay.dims.echo,1).set(column,0,one),beta=new Mat(bay.dims.echo,1);
    for(const [r,c,value] of bay.W.entries())if(c===column)beta.set(bay.W.cols+r,0,value);
    assert.equal(beta.e.size,4,'One native strict column has four written terms.');
    assert.ok(beta.t().mul(beta).get(0,0).eq(one));
    assert.ok(b.t().mul(beta).get(0,0).zero);
    const d=b.sub(beta),Jb=identity.sub(d.mul(d.t()));
    const support=[...d.entries()].map(([r])=>r).sort((a,b)=>a-b),supportSet=new Set(support);
    assert.equal(support.length,5,'The strict echo changes exactly five basis words.');
    for(const [r,c] of Jb.sub(identity).entries())assert.ok(supportSet.has(r)&&supportSet.has(c));
    assert.ok(Jb.equals(Jb.t())&&Jb.mul(Jb).equals(identity),'The five-word echo is a self-adjoint involution.');
    assert.ok(Jb.mul(b).equals(beta)&&Jb.mul(beta).equals(b),'The strict echo swaps its one source and its write.');
    assert.ok(Jb.mul(bay.V).equals(bay.J.mul(bay.V)),'The minimal and full echo must agree on the pair code.');
    const minimalBay={...bay,J:Jb,Q:Jb.mul(bay.G).mul(Jb)};
    assert.ok(minimalBay.Q.mul(bay.V).equals(bay.V.mul(CODE.E)),
      'The same minimal echo compiles the coarse phase predicate on the pair.');
    const parity=Mat.diag(loads.map(n=>n%2===0?1:-1));
    const echoParity=Jb.mul(parity).mul(Jb),fullEchoParity=bay.J.mul(parity).mul(bay.J);
    const expectedN=CODE.I.add(CODE.E.scale(new Num(BigInt(nInput-1))));
    assert.ok(Jb.mul(N).mul(Jb).mul(bay.V).equals(bay.V.mul(expectedN)),
      'The five-word echoed load must intertwine without leaving the code.');
    assert.ok(bay.J.mul(N).mul(bay.J).mul(bay.V).equals(bay.V.mul(expectedN)),
      'The separate full-echo generator control must agree.');
    assert.ok(echoParity.mul(bay.V).equals(bay.V.mul(CODE.X.scale(minusOne))),
      'Five-word echoed parity must equal minus the code exchange, without leakage.');
    assert.ok(echoParity.mul(bay.V).equals(fullEchoParity.mul(bay.V)),
      'The separate full-echo parity control must agree on the code.');
    const sourceTriplet=source(bay,CODE.I.sub(CODE.E));
    assert.ok(apply(echoParity,sourceTriplet).equals(sourceTriplet),'The triplet is the parity-pulse null.');
    const experiments=[];
    for(const launch of [0,1]){
      const localDensity=Mat.diag(launch===0?[1,0]:[0,1]);
      const rho=source(bay,localDensity);
      for(const halfOffset of [false,true]){
        const op=halfOffset?echoParity:identity;
        const reads=recordRead(minimalBay,'flux',apply(op,rho));
        const fullOp=halfOffset?fullEchoParity:identity;
        assert.ok(apply(op,rho).equals(apply(fullOp,rho)));
        assert.deepEqual(records(reads),records(recordRead(bay,'flux',apply(fullOp,rho))));
        const expected=launch^(halfOffset?1:0);
        reads.forEach((r,i)=>assert.ok(r.probability.eq(i===expected?one:zero)));
        // Phase outcomes remain separate. Each has weight 1/2; subsequent
        // flux readings each have absolute joint weight 1/4, for either pulse.
        const dephased=recordRead(minimalBay,'phase',rho).map((r,phaseOutcome)=>({
          phaseOutcome,pointerBit:r.bit,probability:fraction(r.probability),
          terminalFlux:records(recordRead(minimalBay,'flux',apply(op,r.state))),
        }));
        dephased.forEach(r=>{
          assert.equal(r.probability,'1/2');
          assert.deepEqual(r.terminalFlux.map(s=>s.probability),['1/4','1/4']);
        });
        experiments.push({launch,offset:halfOffset?'1/2':'0',
          coherent:records(reads),dephased});
      }
    }
    panels.push({orientation,incomingFlux,endpoint,nInput,dimensions:bay.dims,
      strictColumnIndex:column,activeWords:support.map(index=>({index,
        sector:index<bay.W.cols?'blank':'written',
        word:index<bay.W.cols?bay.inputs[index]:bay.outputs[index-bay.W.cols],
        differenceCoefficient:String(d.get(index,0))})),
      construction:'J_b = I - (b-beta)(b-beta)^T; beta is one strict write column.',
      supportWords:5,strictWrittenTerms:4,involution:true,sourceWriteInterchange:true,
      agreesWithFullEchoOnCode:true,minimalPhasePredicate:true,fullEchoControl:true,
      chargeSectorIntegral:true,loadIntertwiner:true,parityIntertwiner:true,
      noLeakage:true,tripletControl:true,experiments});
  }
  return {schema:'ldc.row1-echo-exact.v2',sourceLawPin:PIN,sourceHashes,
    method:'Five-word strict-column echo, full-echo comparison, and compiled pointer/journal reads; Q(sqrt(2)); no numerical pair runtime.',
    scope:'Commissioned local phase sensitivity on the existing registered charge -1 work bay. No native electric phase acquisition or changed electric lift is asserted.',
    admission:'All checks are granted operations on the certified code. The companion unified runtime study checks explicit refusal branches.',
    convention:'The proposed electric phase is exp(-2pi i (Q+tN)); at t=1/2 its full-bay diagonal is (-1)^N.',
    exactIdentities:['J_b^2 = I','J_b V = J V','J_b G J_b V = V E',
      'J_b N_a J_b V = V [I+(n_input-1)E]','J_b (-1)^N_a J_b V = -V X'],
    summary:{exactEchoCases:panels.length,strictEchoSupportWords:5,strictWriteColumnsUsed:1,
      fullEchoControlCases:panels.length,coherentExperiments:panels.length*4,
      coherentTerminalBranches:panels.length*8,dephasedTerminalBranches:panels.length*16,
      tripletNullCases:panels.length,halfOffsetDistinguishingProbability:'1',
      dephasedSameProbability:'1/2',codeLeakage:'0',arithmetic:'Q(sqrt(2))',
      nativeElectricPhaseAcquired:false},panels};
}

export async function verifyEchoExact(){
  const retained=JSON.parse(await readFile(new URL('echo_exact.json',here),'utf8'));
  const actual=await runEchoExact();
  assert.deepEqual(actual,retained,'The exact echo receipt differs; verification never rewrites it.');
  return actual.summary;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const mode=process.argv[2];
    if(mode==='--write'){
      const result=await runEchoExact();
      await writeFile(new URL('echo_exact.json',here),json(result));
      console.log(json(result.summary));
    }else if(mode==='--verify')console.log(json(await verifyEchoExact()));
    else if(mode==='--help')console.log('node science/row1_charge_attachment/echo_exact.mjs --write | --verify\nExplicit generation or read-only exact full-bay replay, independent of the numerical pair runtime.');
    else throw Error('Choose --write or --verify.');
  }catch(error){console.error(error.stack??error);process.exitCode=1;}
}
