#!/usr/bin/env node
// Exact compiler bridge and complete-record comparisons for OW-01.
// The electric phase is a named proposed coupling, never an acquired native pulse.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {Mat,Num,CODE,LOADS,PIN,workBay,strictBirths,mountedBirth} from '../../docs/LSS/work-bay.js';
import {UnifiedInstrument,runUnifiedProtocol,applyPairJS} from '../../docs/LSS/work-bay-runtime.js';

const here=new URL('./',import.meta.url),root=new URL('../../',import.meta.url);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const text=object=>JSON.stringify(object,null,2)+'\n';
const dense=M=>Array.from({length:M.rows},(_,r)=>Array.from({length:M.cols},(_,c)=>String(M.get(r,c))));
const maxAbs=(a,b)=>Math.max(0,...Array.from(a,(v,i)=>Math.abs(v-b[i])));
const close=(actual,expected,tolerance=2e-10)=>{
  assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`);
};

// All stored values except numerical probabilities/densities are compared exactly.
// Hashes are source custody and are never covered by a floating-point allowance.
export function compareRecords(actual,expected,tolerance=2e-10,path='record'){
  if(typeof actual==='number'||typeof expected==='number'){
    assert.equal(typeof actual,typeof expected,path);
    assert.ok(Number.isFinite(actual)&&Number.isFinite(expected),path);
    const numerical=/(?:\.density\.\d+|\.preparation\.\d+|\.unconditionalDensity\.\d+|\.probability|\.conditionalProbability|\.totalWeight|\.predictedSame|Discrepancy|TotalVariation)$/.test(path);
    if(numerical)close(actual,expected,tolerance);else assert.ok(actual===expected,path);
    return Math.abs(actual-expected);
  }
  if(actual===null||expected===null||typeof actual!=='object'||typeof expected!=='object'){
    assert.equal(actual,expected,path);return 0;
  }
  assert.equal(Array.isArray(actual),Array.isArray(expected),path);
  assert.deepEqual(Object.keys(actual),Object.keys(expected),path);
  let discrepancy=0;
  for(const key of Object.keys(actual))discrepancy=Math.max(discrepancy,
    compareRecords(actual[key],expected[key],tolerance,path+'.'+key));
  return discrepancy;
}

function preparation(referenceDim){
  const d=2*referenceDim,rho=new Float64Array(2*d*d);
  if(referenceDim===1){rho[0]=rho[6]=.5;rho[2]=rho[4]=-.5;return rho;}
  if(referenceDim===2){for(const a of [0,3])for(const b of [0,3])rho[2*(a*d+b)]=.5;return rho;}
  // A complex correlated full-rank preparation, specified independently of t.
  const v=Array.from({length:d},(_,i)=>[Math.cos(.37*(i+1)),Math.sin(.61*(i+1))]);
  const norm=v.reduce((s,[a,b])=>s+a*a+b*b,0);
  for(let a=0;a<d;a++)for(let b=0;b<d;b++){
    rho[2*(a*d+b)]=.8*(v[a][0]*v[b][0]+v[a][1]*v[b][1])/norm+(a===b?.2/d:0);
    rho[2*(a*d+b)+1]=.8*(v[a][1]*v[b][0]-v[a][0]*v[b][1])/norm;
  }
  return rho;
}

function electricPhase(charges,phi){
  const u=new Float64Array(8);
  for(let i=0;i<2;i++){u[6*i]=Math.cos(phi*charges[i]);u[6*i+1]=-Math.sin(phi*charges[i]);}
  return u;
}

function records(result){return {totalWeight:result.totalWeight,
  unconditionalDensity:result.unconditionalDensity,branches:result.branches};}

function tape(refuseFinal){return [
  {op:'read',setting:'phase'},
  {op:'phase',setting:{record:0,cases:{0:'phase',1:'flux',refused:'phase'}},theta:.37},
  {op:'read',setting:'flux'},
  {op:'swap'},
  {op:'phase',setting:'flux',theta:-.21},
  {op:'read',setting:'flux',admitted:!refuseFinal,reason:refuseFinal?'Cross-check: no final booking':null},
];}

function branchReceipt(states){return states.map(state=>({referenceDim:state.referenceDim,
  probability:state.weight,density:Array.from(state.density),journal:state.journal}));}
const law=branches=>branches.map(b=>b.probability);
const tv=(a,b)=>a.reduce((s,p,i)=>s+Math.abs(p-b[i]),0)/2;

export async function runStudy(){
  const protocol=JSON.parse(await readFile(new URL('protocol.json',here),'utf8'));
  assert.equal(protocol.echoElectricTurns,1,'The proposed detector has one full electric phase turn');
  const wasm=await readFile(new URL('docs/LSS/engine/lss.wasm',root));
  const kernel=(await WebAssembly.instantiate(wasm)).instance.exports;
  const sourceFiles=['docs/LSS/engine/lss.wasm','docs/LSS/work-bay.js',
    'docs/LSS/work-bay-runtime.js','docs/LSS/electric-field.js','src/electric.rs',
    'science/row1_charge_attachment/protocol.json','science/row1_charge_attachment/study.mjs'];
  const sourceHashes={};
  for(const file of sourceFiles)sourceHashes[file]=sha(await readFile(new URL(file,root)));
  const charges=Array.from({length:7},(_,stock)=>kernel.electric_charge_thirds(stock));
  const births=strictBirths(protocol.sourceLevel),birth=births[protocol.sourceBirth];
  assert.ok(birth,'Missing named native birth');
  const mounts=[0,1].map(end=>mountedBirth(birth,end));
  const matrixIdentities=[],fixedLoadPanels=[],echoPanels=[],gapControls=[];
  let recordDiscrepancy=0,scalarChannelDiscrepancy=0,echoDiscrepancy=0;

  for(const orientation of protocol.orientations){
    for(const incomingFlux of protocol.echoIncomingFluxThirds){
      const bay=workBay({kernel,orientation,incomingFlux});
      // Use only the actual strict write column for the operative echo.
      // The rest of the joined write supplies an independent comparison.
      const blankIndex=bay.inputs.findIndex(w=>w[0]===bay.pair[0]&&w[1]===bay.pair[1]&&w[2]===incomingFlux);
      assert.ok(blankIndex>=0);
      const blank=new Mat(bay.dims.echo,1).set(blankIndex,0,Num.of(1));
      const beta=new Mat(bay.dims.echo,1);
      for(let row=0;row<bay.W.rows;row++)beta.set(bay.W.cols+row,0,bay.W.get(row,blankIndex));
      const difference=blank.sub(beta),Jb=Mat.eye(bay.dims.echo).sub(difference.mul(difference.t()));
      assert.equal(difference.e.size,5,'Only the strict blank and four written words support this echo');
      assert.ok(Jb.mul(Jb).equals(Mat.eye(bay.dims.echo))&&Jb.mul(bay.V).equals(bay.J.mul(bay.V)));
      const P=bay.V.t().mul(bay.F).mul(bay.V),E=bay.V.t().mul(bay.Q).mul(bay.V);
      const I=Mat.eye(2),other=I.sub(P),S=bay.S;
      assert.ok(S.mul(P).mul(S.t()).equals(other),'Exchange must relate the two equal-rank effects');
      const e01=P.mul(E).mul(other).scale(Num.of(-2));
      const e10=e01.t();
      assert.ok(e01.mul(e10).equals(P)&&e10.mul(e01).equals(other),'The pair algebra is M2');
      for(const end of [0,1]){
        const n=[...bay.inputs.map(w=>LOADS[w[end]]),...bay.outputs.map(w=>LOADS[w[2+end]])];
        const q=[...bay.inputs.map(w=>charges[w[end]]),...bay.outputs.map(w=>charges[w[2+end]])];
        assert.ok(q.every(v=>v%3===0),'Full-turn charge control needs integral baseline values in this sector');
        const N=Mat.diag(n),parity=Mat.diag(n.map(v=>v%2?-1:1));
        const sourceLoad=LOADS[bay.pair[end]],compressed=I.add(E.scale(Num.of(sourceLoad-1)));
        assert.ok(Jb.mul(N).mul(Jb).mul(bay.V).equals(bay.V.mul(compressed)),
          'The echoed local-load generator leaks from or differs on the source code');
        assert.ok(Jb.mul(parity).mul(Jb).mul(bay.V).equals(bay.V.mul(S).scale(Num.of(-1))),
          'The half-offset full-turn echo must be minus exchange, with no leakage');
        const localCharge=Mat.diag(bay.labels.map(w=>charges[w[end]]/3));
        const pCharge=String(localCharge.mul(P).trace()),otherCharge=String(localCharge.mul(other).trace());
        assert.notEqual(pCharge,otherCharge,'Different local electric labels must not collapse into rank');
        matrixIdentities.push({orientation,incomingFlux,end,sourceLoad,dimensions:bay.dims,
          labels:bay.labels,localCharge:dense(localCharge),projector:P?dense(P):null,
          exchange:dense(S),phaseProjector:dense(E),echoedLoad:dense(compressed),
          localChargesOfEquivalentProjections:[pCharge,otherCharge],
          equalRank:true,unitarilyEquivalent:true,fullPairAlgebra:true,
          strictColumnEchoSupport:5,strictColumnEchoInvolution:true,strictColumnEchoMatchesFullOnCode:true,
          echoGeneratorIdentity:true,halfOffsetEchoIdentity:true,codeLeakageExactlyZero:true});
      }
    }

    const bay=workBay({kernel,orientation,incomingFlux:0});
    const q=bay.labels.map(w=>charges[w[0]]/3);
    for(const referenceDim of protocol.referenceDimensions)for(const phi of protocol.fixedLoadPhases)
      for(const refuseFinal of [false,true]){
        const rho=preparation(referenceDim),operations=tape(refuseFinal);
        const baselineDensity=applyPairJS(electricPhase(q,phi),rho,referenceDim);
        const baseline=runUnifiedProtocol(kernel,{orientation,incomingFlux:0,
          preparation:{referenceDim,density:Array.from(baselineDensity)},operations},{backend:'js'});
        for(const offset of protocol.fixedLoadOffsets){
          const evolved=applyPairJS(electricPhase(q.map(v=>v+offset),phi),rho,referenceDim);
          scalarChannelDiscrepancy=Math.max(scalarChannelDiscrepancy,maxAbs(evolved,baselineDensity));
          close(maxAbs(evolved,baselineDensity),0,protocol.absoluteTolerance);
          const result=runUnifiedProtocol(kernel,{orientation,incomingFlux:0,
            preparation:{referenceDim,density:Array.from(evolved)},operations},{backend:'js'});
          recordDiscrepancy=Math.max(recordDiscrepancy,compareRecords(records(result),records(baseline),protocol.absoluteTolerance));
          assert.equal(result.branches.length,27);
          close(result.totalWeight,1);
          fixedLoadPanels.push({orientation,mount:mounts.find(m=>m.orientation===orientation),referenceDim,phi,offset,
            refuseFinal,localBaselineCharges:q,preparation:Array.from(rho),
            interpretation:'Comparison-model electric phase on one-load-per-end strict code; no native electric pulse acquired.',
            result});
        }
      }
    // A non-scalar charge-gap change must be visible. The first phase read is
    // essential: a first flux read would erase exactly this relative phase.
    const rho=preparation(1),operations=tape(false),phi=2*Math.PI;
    const run=qValues=>runUnifiedProtocol(kernel,{orientation,incomingFlux:0,
      preparation:{referenceDim:1,density:Array.from(applyPairJS(electricPhase(qValues,phi),rho,1))},operations},{backend:'js'});
    const normal=run(q),halfGap=run(q.map(v=>v/2));
    const distance=tv(law(normal.branches),law(halfGap.branches));
    close(distance,1);
    gapControls.push({orientation,phi,charges:q,changedCharges:q.map(v=>v/2),
      interpretation:'Changed relative charge gap, supplied sensitivity control; both complete journals retained.',
      totalVariation:distance,normal,halfGap});
  }

  // A physical full-turn pulse on the echoed full bay has this compressed action
  // IF it is generated by the stated Q+tN. The exact source identity above proves
  // the code map. Executing a phase dial below tests that conditional detector.
  for(const identity of matrixIdentities){
    const {orientation,incomingFlux,end,sourceLoad}=identity;
    const instrument=new UnifiedInstrument({kernel,orientation,incomingFlux,backend:'js'});
    for(const offset of protocol.crossLoadOffsets)for(const analyzer of protocol.echoAnalyzers){
      const theta=2*Math.PI*offset*(sourceLoad-1),start=instrument.fluxPreparation(0);
      const mount=mounts.find(m=>m.orientation===orientation);
      const after=instrument.phase(start,'phase',theta+analyzer);
      const branches=instrument.read(after,'flux').map(b=>b.state);
      const expected=(1+Math.cos(theta+analyzer))/2;
      echoDiscrepancy=Math.max(echoDiscrepancy,Math.abs(branches[0].weight-expected));
      close(branches[0].weight,expected);close(branches.reduce((s,b)=>s+b.weight,0),1);
      const dephased=instrument.read(start,'phase').flatMap(b=>
        instrument.read(instrument.phase(b.state,'phase',theta+analyzer),'flux').map(v=>v.state));
      close(dephased.filter(b=>b.journal.at(-1).outcome===0).reduce((s,b)=>s+b.weight,0),.5);
      echoPanels.push({orientation,incomingFlux,end,sourceLoad,offset,analyzer,theta,
        mount,pulseOwner:end===0?mount.owner:mount.peer,pulseSlot:end===0?mount.slot:mount.peerSlot,
        electricPulse:'Proposed exp(-2π i (Q+tN)); supplied comparison-model pulse, not source-acquired electric dynamics.',
        compiledCommand:{op:'phase',setting:'phase',theta:theta+analyzer},
        predictedSame:expected,coherent:branchReceipt(branches),dephased:branchReceipt(dephased)});
    }
  }
  const select=t=>echoPanels.find(p=>p.orientation==='double_to_vacancy'&&p.incomingFlux===0&&
    p.end===0&&p.offset===t&&p.analyzer===0);
  const halfVsZero=tv(law(select(.5).coherent),law(select(0).coherent));
  const integerAlias=tv(law(select(1).coherent),law(select(0).coherent));
  const dephasedDifference=tv(law(select(.5).dephased),law(select(0).dephased));
  close(halfVsZero,1);close(integerAlias,0);close(dephasedDifference,0);
  // Integrity controls distinguish changed evidence from a replay. These are
  // software checks, separate from the scientific phase/dephasing controls.
  const exemplar=records(fixedLoadPanels[0].result);
  const corrupt=structuredClone(exemplar);corrupt.branches.pop();
  assert.throws(()=>compareRecords(exemplar,corrupt));
  const changed=structuredClone(exemplar);changed.branches[0].probability+=.01;
  assert.throws(()=>compareRecords(exemplar,changed));
  const nonfinite=structuredClone(exemplar);nonfinite.totalWeight=NaN;
  assert.throws(()=>compareRecords(exemplar,nonfinite));
  const badLabel=structuredClone(exemplar);badLabel.branches[0].journal[0].outcome+=1e-12;
  assert.throws(()=>compareRecords(exemplar,badLabel));
  return {schema:'ldc.row1-charge-attachment.v1',date:'2026-12-08',
    sourceLawPin:PIN,inspectedLdcHead:'99e95f015a4f9751683e4ab60bfeb6d01fac87b4',sourceHashes,
    protocol,source:{level:protocol.sourceLevel,birth:protocol.sourceBirth,mounts,
      origin:'Fresh commissioned preparations mounted on regenerated native source receipts; no new archived acquisition.'},
    summary:{exactEchoIdentities:matrixIdentities.length,fixedLoadPanels:fixedLoadPanels.length,
      fixedLoadBranches:fixedLoadPanels.reduce((s,p)=>s+p.result.branches.length,0),
      echoPanels:echoPanels.length,echoBranches:echoPanels.reduce((s,p)=>s+p.coherent.length+p.dephased.length,0),
      chargeGapControls:gapControls.length,chargeGapControlBranches:gapControls.reduce((s,p)=>s+p.normal.branches.length+p.halfGap.branches.length,0),
      scalarChannelDiscrepancy,completeRecordDiscrepancy:recordDiscrepancy,echoProbabilityDiscrepancy:echoDiscrepancy,
      halfVsZeroTotalVariation:halfVsZero,integerOffsetAliasTotalVariation:integerAlias,
      dephasedHalfVsZeroTotalVariation:dephasedDifference,changedChargeGapTotalVariation:gapControls[0].totalVariation,integrityControls:4,
      officialCriterionCompleted:false,localAssessment:'Partial',
      remaining:'Independently attach the electric phase and its compact period/unit to this source and to the same closed-cut readings; derive the topological selection.'},
    matrixIdentities,fixedLoadPanels,echoPanels,gapControls};
}

export async function verifyStudy(){
  const retained=JSON.parse(gunzipSync(await readFile(new URL('records.json.gz',here))));
  const actual=await runStudy();
  // Invariant identity tables and source custody are exact, including all integer counts.
  assert.deepEqual(actual.sourceHashes,retained.sourceHashes);
  assert.deepEqual(actual.protocol,retained.protocol);
  assert.deepEqual(actual.source,retained.source);
  assert.deepEqual(actual.matrixIdentities,retained.matrixIdentities);
  for(const key of ['exactEchoIdentities','fixedLoadPanels','fixedLoadBranches','echoPanels','echoBranches','chargeGapControls','chargeGapControlBranches','integrityControls',
    'officialCriterionCompleted','localAssessment','remaining'])assert.equal(actual.summary[key],retained.summary[key],key);
  compareRecords(actual,retained,actual.protocol.absoluteTolerance);
  const summary=JSON.parse(await readFile(new URL('result.json',here),'utf8'));
  compareRecords(summary,{schema:actual.schema,date:actual.date,sourceLawPin:actual.sourceLawPin,
    inspectedLdcHead:actual.inspectedLdcHead,sourceHashes:actual.sourceHashes,source:actual.source,summary:actual.summary});
  return actual.summary;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const mode=process.argv[2];
    if(mode==='--write'){
      const result=await runStudy();
      await writeFile(new URL('records.json.gz',here),gzipSync(text(result),{level:9}));
      await writeFile(new URL('result.json',here),text({schema:result.schema,date:result.date,sourceLawPin:result.sourceLawPin,
        inspectedLdcHead:result.inspectedLdcHead,sourceHashes:result.sourceHashes,source:result.source,summary:result.summary}));
      console.log(text(result.summary));
    }else if(mode==='--verify')console.log(text(await verifyStudy()));
    else if(mode==='--help')console.log('node science/row1_charge_attachment/study.mjs --write | --verify\nExplicit generation or read-only replay of the source echo and complete charge-attachment comparisons.');
    else throw Error('Choose --write or --verify.');
  }catch(error){console.error(error.stack??error);process.exitCode=1;}
}
