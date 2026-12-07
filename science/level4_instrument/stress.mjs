// Independent low-rank-plus-white-noise density oracle for the public source-derived instrument.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {UnifiedInstrument,runUnifiedProtocol} from '../../docs/LSS/work-bay-runtime.js';

const I=[1,0,0,0,0,0,1,0],ZERO=Array(8).fill(0);
const hash=rho=>createHash('sha256').update(new Uint8Array(rho.buffer,rho.byteOffset,rho.byteLength)).digest('hex');
const distance=(a,b)=>{assert.equal(a.length,b.length);let out=0;for(let k=0;k<a.length;k++)out=Math.max(out,Math.abs(a[k]-b[k]));return out;};
const multiply=(a,b)=>{
  const c=Array(8).fill(0);
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++){
    const x=2*(2*i+k),y=2*(2*k+j),z=2*(2*i+j);
    c[z]+=a[x]*b[y]-a[x+1]*b[y+1];c[z+1]+=a[x]*b[y+1]+a[x+1]*b[y];
  }
  return c;
};
const adjoint=a=>[a[0],-a[1],a[4],-a[5],a[2],-a[3],a[6],-a[7]];
const phase=(q,theta)=>{
  const a=I.slice(),c=Math.cos(theta)-1,s=-Math.sin(theta);
  for(let k=0;k<8;k+=2){a[k]+=c*q[k]-s*q[k+1];a[k+1]+=c*q[k+1]+s*q[k];}
  return a;
};
const complement=q=>I.map((x,k)=>x-q[k]);
function ket(r){
  const v=Array.from({length:2*r},(_,i)=>[Math.sin(.3+i*.71),Math.cos(.2-i*.43)]);
  const norm=Math.sqrt(v.reduce((s,[a,b])=>s+a*a+b*b,0));return v.map(row=>row.map(x=>x/norm));
}
// K(|psi><psi|*(1-noise) + noise*I/d)K*. This constructs the full correlated
// output from vector amplitudes and KK*, rather than the runtime's density blocks.
function expected(K,vector,r,noise,weight){
  const d=2*r,out=new Float64Array(2*d*d),v=Array.from({length:d},()=>[0,0]);
  for(let a=0;a<2;a++)for(let u=0;u<r;u++)for(let b=0;b<2;b++){
    const k=2*(2*a+b),[x,y]=vector[b*r+u];
    v[a*r+u][0]+=K[k]*x-K[k+1]*y;v[a*r+u][1]+=K[k]*y+K[k+1]*x;
  }
  const square=multiply(K,adjoint(K));
  for(let i=0;i<d;i++)for(let j=0;j<d;j++){
    const z=2*(i*d+j),[a,b]=v[i],[c,e]=v[j];
    out[z]=weight*(1-noise)*(a*c+b*e);out[z+1]=weight*(1-noise)*(b*c-a*e);
    if(i%r===j%r){const k=2*(2*Math.floor(i/r)+Math.floor(j/r));out[z]+=weight*noise*square[k]/d;out[z+1]+=weight*noise*square[k+1]/d;}
  }
  return out;
}
function reference(rho,r){
  const d=2*r,out=new Float64Array(2*r*r);
  for(let u=0;u<r;u++)for(let v=0;v<r;v++)for(let a=0;a<2;a++){
    const i=2*((a*r+u)*d+a*r+v),j=2*(u*r+v);out[j]+=rho[i];out[j+1]+=rho[i+1];
  }
  return out;
}

export function runReferenceStress(kernel,protocol,mount){
  const spec=protocol.referenceStress,tol=spec.numericalTolerance,weight=spec.absoluteWeight;
  const receipts=[],instruments=new Map(),max={oracle:0,reference:0,inverse:0,backend:0};
  const backendStates=new Map();let checks=0,treeLeaves=0,refusedBranches=0;
  for(const backend of spec.backends)instruments.set(backend,new UnifiedInstrument({kernel,orientation:mount.orientation,backend}));
  for(const r of spec.dimensions)for(const noise of [0,1/8])for(const backend of spec.backends){
    const instrument=instruments.get(backend),q=instrument.projectors,vector=ket(r);
    const source=expected(I,vector,r,noise,weight),saved=source.slice();
    const preparationStart=performance.now();
    let state=instrument.prepare(source,{referenceDim:r,journal:[{sequence:0,operation:'source',owner:mount.owner,peer:mount.peer,rank:mount.rank}]});
    const preparationMilliseconds=performance.now()-preparationStart;
    source[0]+=1;assert.ok(distance(state.density,saved)<tol,'caller preparation cannot alter admitted state');
    let K=I.slice();const controlStart=performance.now();
    for(const command of spec.phaseControls){
      if(command.op==='swap'){state=instrument.swap(state);K=multiply([0,0,1,0,1,0,0,0],K);}
      else{state=instrument.phase(state,command.setting,command.theta);K=multiply(phase(q[command.setting],command.theta),K);}
    }
    const controlMilliseconds=performance.now()-controlStart;
    function check(branch,operator,label){
      const actual=branch.density,predicted=expected(operator,vector,r,noise,weight),error=distance(actual,predicted);
      max.oracle=Math.max(max.oracle,error);assert.ok(error<tol,label+' oracle discrepancy '+error);checks++;
      assert.equal(branch.journal[0].owner,mount.owner);
      return {probability:branch.weight,densitySha256:hash(actual),oracleMaximumError:error,journal:branch.journal};
    }
    const entry={referenceDimension:r,noiseWeight:noise,absoluteWeight:weight,backend,
      preparationMilliseconds,threeControlsMilliseconds:controlMilliseconds,
      state:check(state,K,'controlled state'),reads:[],trees:[]};
    const backendKey=r+':'+noise,actual=state.density;
    if(backendStates.has(backendKey))max.backend=Math.max(max.backend,distance(actual,backendStates.get(backendKey)));
    else backendStates.set(backendKey,actual);
    for(const admitted of [true,false]){
      const branches=instrument.read(state,'flux',{admitted,reason:admitted?null:'stress booking withheld'});
      assert.deepEqual(branches.map(b=>b.outcome),[0,1,'refused']);
      let total=0;const summed=new Float64Array(saved.length);
      const records=branches.map(branch=>{
        const op=branch.outcome==='refused'?(admitted?ZERO:I):admitted?(branch.outcome===0?q.flux:complement(q.flux)):ZERO;
        const record=check(branch.state,multiply(op,K),'complete read');
        branch.state.density.forEach((v,i)=>summed[i]+=v);total+=branch.probability;
        if(branch.outcome==='refused'){refusedBranches++;if(!admitted)assert.ok(distance(branch.state.density,actual)<tol);}
        return {outcome:branch.outcome,...record};
      });
      assert.ok(Math.abs(total-weight)<tol);
      const refError=distance(reference(summed,r),reference(saved,r));max.reference=Math.max(max.reference,refError);assert.ok(refError<tol);
      entry.reads.push({admitted,allBranches:records,totalWeight:total,referenceMarginalMaximumError:refError});
    }
    if(r<=spec.completeTreeMaximumDimension)for(const refuseMiddle of [false,true]){
      let branches=[{state,K}];
      for(let depth=0;depth<3;depth++)branches=branches.flatMap(row=>{
        const first=depth?row.state.journal[1].outcome:null;
        const setting=depth===1&&first===1?'phase':'flux',admitted=!(refuseMiddle&&depth===1&&first===0);
        return instrument.read(row.state,setting,{admitted,reason:admitted?null:'middle booking withheld'}).map(b=>{
          const op=b.outcome==='refused'?(admitted?ZERO:I):admitted?(b.outcome===0?q[setting]:complement(q[setting])):ZERO;
          return {state:b.state,K:multiply(op,row.K)};
        });
      });
      assert.equal(branches.length,27);treeLeaves+=branches.length;
      const sum=new Float64Array(saved.length);let total=0;
      const records=branches.map(row=>{
        assert.equal(row.state.journal.length,4);total+=row.state.weight;
        row.state.density.forEach((v,i)=>sum[i]+=v);
        return {outcomes:row.state.journal.slice(1).map(j=>j.outcome),...check(row.state,row.K,'complete adaptive leaf')};
      });
      assert.ok(Math.abs(total-weight)<tol);
      const refError=distance(reference(sum,r),reference(saved,r));max.reference=Math.max(max.reference,refError);assert.ok(refError<tol);
      entry.trees.push({middleRefusal:refuseMiddle,allBranches:records,totalWeight:total,referenceMarginalMaximumError:refError});
    }
    const undo=instrument.phaseSequence(state,[{setting:'phase',theta:.993},{setting:'phase',theta:-.993}]);
    const inverseError=distance(undo.density,state.density);assert.ok(inverseError<tol);max.inverse=Math.max(max.inverse,inverseError);
    assert.equal(undo.journal,state.journal);receipts.push(entry);
  }
  assert.ok(max.backend<tol);

  // Public preparations have trace one. Produce a nonunit branch through an actual
  // retained read, rather than importing an unnormalized preparation.
  const branchWeight=spec.subnormalizedControlWeight,off=Math.sqrt(branchWeight*(1-branchWeight));
  const subnormalized=[];
  for(const [backend,instrument] of instruments){
    const prepared=instrument.prepare([branchWeight,0,off,0,off,0,1-branchWeight,0]);
    const launch=instrument.read(prepared,'flux'),selected=launch[0].state;
    assert.ok(Math.abs(selected.weight-branchWeight)<tol);
    const shifted=instrument.phase(selected,'phase',.993);
    const refused=instrument.read(shifted,'phase',{admitted:false,reason:'subnormalized control withheld'});
    assert.ok(Math.abs(shifted.weight-branchWeight)<tol);
    assert.ok(distance(refused[2].state.density,shifted.density)<tol);
    assert.ok(Math.abs(refused.reduce((s,b)=>s+b.probability,0)-branchWeight)<tol);
    const record=b=>({outcome:b.outcome,probability:b.probability,density:Array.from(b.state.density),journal:b.state.journal});
    subnormalized.push({backend,launch:launch.map(record),continuedOutcome:0,refusal:refused.map(record),
      absoluteContinuedWeight:shifted.weight});
  }

  const segment=Array.from({length:spec.longSegmentCommands},(_,i)=>({setting:i%4<2?'flux':'phase',theta:i%2?-.0001:.0001}));
  const long=[];
  for(const [backend,instrument] of instruments){
    const initial=instrument.prepare(expected(I,ket(2),2,1/8,weight),{referenceDim:2,
      journal:[{sequence:0,operation:'source',owner:mount.owner}]});
    const start=performance.now(),out=instrument.phaseSequence(initial,segment),milliseconds=performance.now()-start;
    const error=distance(initial.density,out.density);assert.ok(error<tol);assert.equal(out.journal,initial.journal);
    assert.throws(()=>instrument.phaseSequence(initial,[...segment,segment[0]]),/65,536/);
    long.push({backend,commands:segment.length,milliseconds,identityResidual:error,retainedJournal:out.journal,densitySha256:hash(out.density)});
  }
  const instrument=instruments.get('wasm'),r=256,d=2*r,bad=new Float64Array(2*d*d);bad[0]=1;
  for(let i=1;i<d;i++)for(let j=1;j<d;j++)if(i!==j)bad[2*(i*d+j)]=-1.5e-10;
  assert.throws(()=>instrument.prepare(bad,{referenceDim:r}),/positive semidefinite/);
  const positive=new Float64Array(bad.length),eps=1e-10;positive[0]=1-(d-1)*eps;
  for(let i=1;i<d;i++)for(let j=1;j<d;j++)positive[2*(i*d+j)]=eps;
  assert.ok(instrument.prepare(positive,{referenceDim:r}).weight>1-1e-12);
  assert.throws(()=>instrument.prepare(positive,{referenceDim:257}),/Reference dimension/);
  const tape={orientation:mount.orientation,operations:Array.from({length:8},()=>({op:'read',setting:'flux'}))};
  const maximum=runUnifiedProtocol(kernel,tape),tooMany={...tape,operations:[...tape.operations,tape.operations[0]]};
  assert.equal(maximum.branches.length,6561);assert.ok(maximum.branches.every(b=>b.journal.length===8));
  assert.ok(Math.abs(maximum.totalWeight-1)<tol);assert.throws(()=>runUnifiedProtocol(kernel,tooMany),/6,561-branch budget/);
  return {schema:'ldc.level4-instrument.reference-stress.v1',mount,scope:protocol.scope,
    summary:{passed:true,preparations:receipts.length,fullDensityOracleComparisons:checks,adaptiveLeaves:treeLeaves,
      explicitRefusalBranches:refusedBranches,maximumErrors:max,collectiveNegativeAtMaximumReferenceRejected:true,
      positiveTinyCoherentBlockAtMaximumReferenceAccepted:true,referenceLimitEnforced:true,
      completeProtocolBudget:{branches:maximum.branches.length,journalLength:8,totalWeight:maximum.totalWeight,overBudgetRefused:true}},
    receipts,subnormalizedControls:subnormalized,longSegments:long,
    retention:'Every read/refusal history and weight is retained here. Full reference densities are checked entry by entry against the independent procedural oracle and bound by SHA-256; regenerate them from the saved source/fixture generator. No branch is omitted from execution.'};
}
