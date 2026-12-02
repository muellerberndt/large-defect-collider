#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {enumerateGraph,simulate,prepareReplay,transition,predict} from '../docs/LSS/campaign-equilibrium-core.js';
import {energyBins,canonical,measuredThermometer,pairedResponse} from '../docs/LSS/campaign-calorimetry-core.js';
import {historyDigest} from '../docs/LSS/campaign-dynamics-core.js';

const {values}=parseArgs({options:{verify:{type:'boolean'},trial:{type:'string'},frames:{type:'boolean'},help:{type:'boolean'}}});
if(values.help){
  console.log('node tools/plasma-calorimetry.mjs [--verify | --trial ID [--frames]]\nRun fixed-sector heat, entropy and thermometry comparisons on five independently verified native graphs.');
  process.exit(0);
}
if(values.frames&&!values.trial)throw Error('--frames requires one --trial ID');
const data=new URL('../docs/LSS/data/',import.meta.url),wasm=new URL('../docs/LSS/engine/lss.wasm',import.meta.url);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex'),raw=v=>Buffer.from(JSON.stringify(v)+'\n');
function check(valid,message){if(!valid)throw Error(message);}
async function save(name,bytes){
  const url=new URL(name,data);
  if(values.verify){check((await readFile(url)).equals(bytes),'Regeneration differs for '+name);return;}
  const temporary=new URL(url.href+'.'+process.pid+'.tmp');await writeFile(temporary,bytes);await rename(temporary,url);
}
async function main(){
  const rawWasm=await readFile(wasm),module=await WebAssembly.compile(rawWasm),engineSHA256=digest(rawWasm);
  const source=JSON.parse(await readFile(new URL('plasma-equilibrium.json',data),'utf8'));
  check(source.engineSHA256===engineSHA256,'Regenerate the native-source equilibrium release for this Rust/Wasm build.');
  if(values.trial){
    const r=JSON.parse(await readFile(new URL('plasma-calorimetry.json',data),'utf8'));
    const ledger=await readFile(new URL(r.ledger.file,data));check(digest(ledger)===r.ledger.sha256,'Thermometry ledger differs from the release.');
    const entry=JSON.parse(gunzipSync(ledger)).find(q=>q.id===values.trial);check(entry,'Unknown thermometry trial.');
    const info=source.graphs[entry.graph],fixture=await readFile(new URL(info.file,data));check(digest(fixture)===info.sha256,'Native graph differs.');
    const graph=JSON.parse(fixture),phase=enumerateGraph(graph,2);
    const run=simulate(await prepareReplay(graph,module),phase,'plasma',entry.seed,entry.sweeps,values.frames,entry.beta);
    check(await historyDigest(run.journal)===entry.digest,'Thermometer history differs.');
    delete run.journal;if(!values.frames)delete run.frames;
    console.log(JSON.stringify({entry,measurement:run}));return;
  }
  const graphs=['l202-cycle','l202-bypass','l202-disk','l13-cycle','l13-disk'];
  const betas=[0,.5,.75,1,1.25,1.5,2],sweeps=1024,seeds=384,geometry={},groups=[],responses=[],ledger=[];
  const totals={trajectories:0,heldOut:0,proposals:0,accepted:0,controlTrajectories:0,matchedControlSweeps:0,
    maxBathResidual:0,maxEnergyResidual:0,maxGridTVBound:0,maxFiniteTVToSector:0};
  if(!values.verify)await mkdir(new URL('plasma-calorimetry/',data),{recursive:true});
  for(const [order,graphID] of graphs.entries()){
    const info=source.graphs[graphID],fixture=await readFile(new URL(info.file,data));check(digest(fixture)===info.sha256,'Native graph differs from equilibrium '+graphID);
    const graph=JSON.parse(fixture),phase=enumerateGraph(graph,2),bins=energyBins(phase),engine=await prepareReplay(graph,module),byBeta=new Map();
    geometry[graphID]={...info,states:phase.states.length,sectorSizes:phase.components.map(s=>s.length),energyDenominator:2*phase.green.denom,bins};
    for(const beta of betas){
      const trans=transition(phase,'plasma',beta),batch=[];
      totals.maxGridTVBound=Math.max(totals.maxGridTVBound,trans.maxGridRowDifference*sweeps*4);
      for(let r=0;r<seeds;r++){
        const seed=1423741+234961*order+251*r,id=graphID+'-heat-b'+Math.round(100*beta)+'-r'+(r+1),cohort=r<seeds/2?'calibration':'held-out';
        const run=simulate(engine,phase,'plasma',seed,sweeps,false,beta),signature=await historyDigest(run.journal);
        if(beta===0&&r%24===0){
          const neutral=simulate(engine,phase,'tracer',seed,sweeps,false);
          check(neutral.journal.length===run.journal.length&&neutral.journal.every((row,i)=>{
            const charged=run.journal[i];return [0,1,2,3,4,5,9,10,11].every(j=>row[j]===charged[j]);
          }),'A zero-beta physical plasma departed from its matched passive occupation trajectory.');
          totals.controlTrajectories++;totals.matchedControlSweeps+=sweeps;
        }
        totals.trajectories++;totals.heldOut+=Number(cohort==='held-out');totals.proposals+=run.attempts;totals.accepted+=run.accepted;
        totals.maxBathResidual=Math.max(totals.maxBathResidual,run.maxBathResidual);totals.maxEnergyResidual=Math.max(totals.maxEnergyResidual,run.maxEnergyResidual);
        const st=phase.states[run.terminal];const item={id,graph:graphID,board:info.board,beta,seed,cohort,sweeps,sector:run.sector,
          initial:run.initial,terminal:run.terminal,energy:st.diagnosticEnergy,attempts:run.attempts,accepted:run.accepted,bathNet:run.bathNet,digest:signature};
        ledger.push(item);batch.push(item);
      }
      byBeta.set(beta,batch);
      for(const cohort of ['calibration','held-out']){
        const cases=batch.filter(r=>r.cohort===cohort),initial=new Uint32Array(phase.states.length);cases.forEach(r=>initial[r.initial]++);
        const finite=predict(phase,trans,initial,sweeps),read=measuredThermometer(phase,bins,cases,beta),model=canonical(bins,read.weights,beta);
        totals.maxFiniteTVToSector=Math.max(totals.maxFiniteTVToSector,finite.tvToSectorLimit);
        check(Math.abs(model.energy-finite.stationary.means.diagnosticEnergy)<1e-10&&
          Math.abs(model.configurationEntropyBits-finite.stationary.means.configurationEntropyBits)<1e-10,
          'Group-sector partition identities disagree with independent full-word stationary survey.');
        groups.push({graph:graphID,beta,cohort,measured:read,stationary:model,
          finiteEnergy:finite.finite.means.diagnosticEnergy,finiteEntropyBits:finite.finite.means.configurationEntropyBits,
          terminalToSectorTV:finite.tvToSectorLimit,terminalToUnrestrictedTV:finite.tvToGlobal,
          gridTVBound:trans.maxGridRowDifference*sweeps*4,analyticBalanceResidual:trans.detailedBalanceResidual,gridBalanceResidual:trans.gridBalanceResidual});
      }
    }
    for(const cohort of ['calibration','held-out']){
      const cases=beta=>byBeta.get(beta).filter(r=>r.cohort===cohort);
      const atOne=groups.find(g=>g.graph===graphID&&g.beta===1&&g.cohort===cohort);
      const responsesForGraph=[];
      for(const [lo,hi] of [[.5,1.5],[.75,1.25]]){
        const measured=pairedResponse(phase,bins,cases(lo),cases(hi),lo,hi);
        const start=canonical(bins,atOne.measured.weights,lo),finish=canonical(bins,atOne.measured.weights,hi);
        const dE=finish.energy-start.energy,dS=(finish.configurationEntropyBits-start.configurationEntropyBits)*Math.LN2;
        responsesForGraph.push({...measured,predictedSecantCapacity:-dE/(hi-lo),predictedEntropySlope:dS/dE});
      }
      responses.push({graph:graphID,cohort,atBeta:1,fluctuationCapacity:atOne.measured.fluctuationHeatCapacity,
        exactDifferentialCapacity:atOne.stationary.heatCapacity,comparisons:responsesForGraph});
    }
    console.error('Verified thermometer series '+graphID+' · '+ledger.length+' charged histories');
  }
  const examples=['l202-cycle-heat-b100-r193','l202-disk-heat-b100-r193','l202-bypass-heat-b0-r193','l13-disk-heat-b200-r193'];
  const packet=gzipSync(raw(ledger),{level:9}),book='plasma-calorimetry/ledger.json.gz';
  await save(book,packet);await save('plasma-calorimetry.json',raw({schema:'ldc.sector-calorimetry/v1',source:'plasma-equilibrium.json',
    energyUnit:'native graph gap',entropyUnit:'bits',betaUnit:'inverse native graph gap',temperatureConvention:'Boltzmann constant one',
    engineSHA256,sweeps,seedsPerGroup:seeds,betas,geometry,groups,responses,examples,totals,ledger:{file:book,sha256:digest(packet)}}));
  console.log(JSON.stringify(totals));
}
main().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
