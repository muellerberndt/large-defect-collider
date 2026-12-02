#!/usr/bin/env node
import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {extractGraph,enumerateGraph,orderCertificate,transition,predict,survey,simulate,prepareReplay,metricKeys,comparisonModes}
  from '../docs/LSS/campaign-equilibrium-core.js';
import {historyDigest} from '../docs/LSS/campaign-dynamics-core.js';
const assets=new URL('../docs/LSS/data/',import.meta.url),kernel=new URL('../docs/LSS/engine/lss.wasm',import.meta.url);
const {values}=parseArgs({options:{help:{type:'boolean'},verify:{type:'boolean'},trial:{type:'string'},frames:{type:'boolean'}}});
if(values.help){
  console.log('node tools/plasma-equilibrium.mjs [--verify | --trial ID [--frames]]\nEnumerate all signed occupations on native six-cell cycles and ten-cell disks. Compare conditional exact finite-time distributions with independent Rust/Wasm trajectories.');
  process.exit(0);
}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const raw=x=>Buffer.from(JSON.stringify(x)+'\n');
const check=(x,s)=>{if(!x)throw Error(s);};
const mean=v=>v.reduce((a,b)=>a+b,0)/v.length;
function stdError(values){
  let m=mean(values),s=0;for(const x of values)s+=(x-m)**2;
  return Math.sqrt(s/(values.length-1)/values.length);
}
async function output(name,bytes){
  const target=new URL(name,assets);
  if(values.verify)check((await readFile(target)).equals(bytes),'Regeneration differs from '+name);
  else{const tmp=new URL(target.href+'.'+process.pid+'.tmp');await writeFile(tmp,bytes);await rename(tmp,target);}
}
function cohortSummary(phase,kernel,runs,sweeps) {
  const before=new Uint32Array(phase.states.length),after=new Uint32Array(phase.states.length);
  runs.forEach(r=>{before[r.initial]++;after[r.terminal]++;});
  const forecast=predict(phase,kernel,before,sweeps),empirical=survey(phase,Array.from(after,n=>n/runs.length));
  let observedSupport=0,crossEntropy=0;
  after.forEach((n,i)=>{if(n){observedSupport++;crossEntropy-=n/runs.length*Math.log2(forecast.distribution[i]);}});
  const measuredSE=Object.fromEntries(metricKeys.map(key=>[key,stdError(runs.map(r=>phase.states[r.terminal][key]))]));
  return {trajectories:runs.length,componentCounts:phase.components.map((g,i)=>runs.filter(r=>r.sector===i).length),
    observedSupport,empirical,measuredSE,crossEntropyBits:crossEntropy,exactFinite:forecast.finite,sectorMixture:forecast.stationary,
    globalCanonical:forecast.global,tvToAccessibleEquilibrium:forecast.tvToSectorLimit,tvToGlobalCanonical:forecast.tvToGlobal,
    convergence:forecast.checkpoints};
}
const specs=[
  {name:'l202-cycle',parent:'l202-p01',shape:'cycle',purpose:'registered calibration geometry'},
  {name:'l202-disk',parent:'l202-p07',shape:'disk',purpose:'held-out native geometry'},
  {name:'l13-cycle',parent:'l13-p03',shape:'cycle',purpose:'Level 13 cycle control'},
  {name:'l13-disk',parent:'l13-p04',shape:'disk',purpose:'Level 13 disk control'},
  {name:'l202-bypass',parent:'l202-p01',shape:'bypass',purpose:'Same six-station cycle with one native side gate'},
  {name:'l13-bypass',parent:'l13-p03',shape:'bypass',purpose:'Held-out side-gate control on the Level 13 cycle'}
];
async function main(){
  const bytes=await readFile(kernel),module=await WebAssembly.compile(bytes),source=JSON.parse(await readFile(new URL('dynamics-campaign.json',assets),'utf8'));
  check(source.engineSHA256===digest(bytes),'Dynamics campaign and installed Rust binary disagree.');
  if(values.trial){
    const report=JSON.parse(await readFile(new URL('plasma-equilibrium.json',assets),'utf8'));
    const book=await readFile(new URL(report.ledger.file,assets));check(digest(book)===report.ledger.sha256,'Trial ledger hash differs.');
    const trial=JSON.parse(gunzipSync(book)).find(r=>r.id===values.trial);check(trial,'Unknown trial.');
    const graphInfo=report.graphs[trial.graph],graphBytes=await readFile(new URL(graphInfo.file,assets));
    check(digest(graphBytes)===graphInfo.sha256,'Geometry hash differs.');
    const patch=JSON.parse(graphBytes),phase=enumerateGraph(patch,trial.pairs);
    const run=simulate(await prepareReplay(patch,module),phase,trial.mode,trial.seed,trial.sweeps,values.frames);
    check(await historyDigest(run.journal)===trial.digest,'Trial journal differs.');
    delete run.journal;if(!values.frames)delete run.frames;
    console.log(JSON.stringify({trial:trial.id,measurement:run}));
    return;
  }
  if(!values.verify)await mkdir(new URL('plasma-equilibrium/',assets),{recursive:true});
  const ledger=[],graphs={},groups=[],matched=[];
  const seeds=384,sweeps=384;
  let balance=0,maxBath=0,maxExact=0,attempts=0,accepted=0,totalStates=0,totalTransitions=0;
  for(const [index,spec] of specs.entries()){
    const parentInfo=source.patches[spec.parent],parentBytes=await readFile(new URL(parentInfo.file,assets));
    check(digest(parentBytes)===parentInfo.sha256,'Mismatch in source slice '+spec.parent);
    const graph=extractGraph(JSON.parse(parentBytes),spec.shape,spec.name),packet=raw(graph),file='plasma-equilibrium/'+spec.name+'.json';
    await output(file,packet);
    graphs[spec.name]={...spec,board:graph.board,center:graph.center,componentID:graph.formation.component_id,gateways:graph.edges.length,stations:graph.nodes.length,file,
      sha256:digest(packet),parentSHA256:parentInfo.sha256};
    const engine=await prepareReplay(graph,module);
    for(const pairs of [1,2]){
      const phase=enumerateGraph(graph,pairs),all={},order=orderCertificate(phase);
      totalStates+=phase.states.length;
      totalTransitions+=phase.neighbors.reduce((n,v)=>n+v.length,0);
      for(const mode of comparisonModes){
        const trans=transition(phase,mode),runs=[];
        balance=Math.max(balance,trans.detailedBalanceResidual);
        for(let replica=0;replica<seeds;replica++){
          const seed=65743+92093*index+487*pairs+1579*replica,id=spec.name+'-'+mode+'-p'+pairs+'-r'+(replica+1);
          const run=simulate(engine,phase,mode,seed,sweeps,false);
          const signature=await historyDigest(run.journal);
          maxBath=Math.max(maxBath,run.maxBathResidual);maxExact=Math.max(maxExact,run.maxEnergyResidual);attempts+=run.attempts;accepted+=run.accepted;
          const {journal,frames,...summed}=run;
          const cohort=replica<seeds/2?'calibration':'held-out';
          runs.push({...summed,cohort,seed});
          ledger.push({id,board:graph.board,graph:spec.name,mode,pairs,seed,sweeps,cohort,...summed,digest:signature});
        }
        all[mode]=runs;
        const cohorts={};
        for(const cohort of ['calibration','held-out'])cohorts[cohort]=cohortSummary(phase,trans,runs.filter(r=>r.cohort===cohort),sweeps);
        groups.push({graph:spec.name,mode,pairs,energyDenominator:2*phase.green.denom,states:phase.states.length,
          orderCertificate:order,observedOrderChanges:runs.reduce((a,r)=>a+r.orderChanges,0),reorderedTrajectories:runs.filter(r=>r.orderChanges>0).length,
          componentSizes:phase.components.map(g=>g.length),detailedBalanceResidual:trans.detailedBalanceResidual,
          gridBalanceResidual:trans.gridBalanceResidual,finiteGridTVBound:trans.maxGridRowDifference*sweeps*2*pairs,cohorts});
      }
      for(const cohort of ['calibration','held-out']){
        const left=all.tracer.filter(r=>r.cohort===cohort),right=all.plasma.filter(r=>r.cohort===cohort);
        const contrasts=Object.fromEntries(metricKeys.map(key=>{
          const ds=left.map((r,i)=>{
            const twin=right[i];check(r.seed===twin.seed&&r.initial===twin.initial&&r.sector===twin.sector,'Unmatched tracer-gas and plasma preparations.');
            return phase.states[twin.terminal][key]-phase.states[r.terminal][key];
          });
          return [key,{mean:mean(ds),se:stdError(ds),positive:ds.filter(x=>x>0).length,negative:ds.filter(x=>x<0).length}];
        }));
        matched.push({graph:spec.name,cohort,pairs,replicas:left.length,contrasts});
      }
    }
    console.error('Verified '+spec.name+' · '+ledger.length+' independent trajectories');
  }
  check(balance<1e-13&&maxExact<1e-10&&maxBath<1e-8,'Finite equilibrium energy audit exceeded its registered tolerance.');
  const packed=gzipSync(raw(ledger),{level:9}),book='plasma-equilibrium/ledger.json.gz';
  await output(book,packed);
  const sideExample=ledger.find(r=>r.graph==='l202-bypass'&&r.mode==='plasma'&&r.cohort==='held-out'&&r.firstOrderChange!==null);
  check(sideExample,'No held-out native side-gate pass was recorded.');
  const examples=['l202-cycle-plasma-p2-r1',sideExample.id,'l202-disk-plasma-p2-r193','l13-disk-tracer-p1-r193'];
  const totals={trajectories:ledger.length,boards:Object.fromEntries(['l202','l13'].map(b=>[b,ledger.filter(r=>r.board===b).length])),
    proposals:attempts,accepted,totalStates,totalDirectedStateTransitions:totalTransitions,maxDetailedBalanceResidual:balance,maxEnergyResidual:maxExact,maxBathResidual:maxBath};
  await output('plasma-equilibrium.json',raw({schema:1,sweeps,seedsPerGroup:seeds,engineSHA256:digest(bytes),graphs,groups,matched,
    examples,ledger:{file:book,sha256:digest(packed)},totals}));
  console.log(JSON.stringify(totals));
}
main().catch(e=>{console.error(e.stack??e.message);process.exitCode=1;});
