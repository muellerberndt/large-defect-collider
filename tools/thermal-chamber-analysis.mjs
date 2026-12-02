#!/usr/bin/env node
import {readFile,open,rename} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {enumerateGraph,transition} from '../docs/LSS/campaign-equilibrium-core.js';
import {readings,warmup,firstExposure,releaseSweep,closeDeadline,finalSweep} from '../docs/LSS/thermal-chamber-core.js';

const {values}=parseArgs({options:{verify:{type:'boolean'},watch:{type:'boolean'},help:{type:'boolean'}}});
const data=new URL('../docs/LSS/data/',import.meta.url),manifest=new URL('thermal-chamber.json',data),output=new URL('thermal-chamber-analysis.json',data);
const digest=b=>createHash('sha256').update(b).digest('hex');
const check=(b,msg)=>{if(!b)throw Error(msg);};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function se(a){
  if(a.length<2)return null;const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1)/a.length);
}
function integral(p,f){let result=0;for(let i=0;i<p.length;i++)result+=p[i]*f(i);return result;}
function initDist(phase,rows){
  const d=new Float64Array(phase.states.length);
  rows.forEach(r=>d[phase.ids.get(r.initialWord)]+=1/rows.length);return d;
}
function physicalKernel(phase,beta,side=-1) {
  const base=transition(phase,'plasma',beta),p=new Float64Array(base.probabilities.length),self=new Float64Array(base.self.length);
  const oriented=2*phase.edgeIndices.length;
  for(let i=0;i<self.length;i++){
    let moved=0;
    for(let j=base.offsets[i];j<base.offsets[i+1];j++){
      const v=base.targets[j],isSealed=side>=0&&phase.states[i].q[side]!==phase.states[v].q[side];
      const rounded=Math.ceil(base.probabilities[j]*oriented*4294967296-.5)/(4294967296*oriented);
      p[j]=isSealed?0:rounded;moved+=p[j];
    }self[i]=1-moved;
  }
  return {offsets:base.offsets,targets:base.targets,probabilities:p,self};
}
function move(distribution,kernel,steps) {
  let current=distribution,spare=new Float64Array(current.length);
  const {offsets:o,targets:t,probabilities:p,self}=kernel;
  for(let step=0;step<steps;step++){
    spare.fill(0);
    for(let i=0;i<current.length;i++){
      const w=current[i];if(!w)continue;spare[i]+=w*self[i];
      for(let j=o[i];j<o[i+1];j++)spare[t[j]]+=w*p[j];
    }
    [current,spare]=[spare,current];
  }
  return current;
}
function wilson(success,total){
  if(!total)return null;const z=1.959963984540054,p=success/total,z2=z*z/total;
  const c=(p+z2/2)/(1+z2),d=z*Math.sqrt(p*(1-p)/total+z*z/(4*total*total))/(1+z2);
  return [Math.max(0,c-d),Math.min(1,c+d)];
}
function reading(rows,sweep,key){
  const i=readings.indexOf(sweep);return rows.map(r=>r.samples[i][key]);
}
function differences(left,right,sweep,key){
  check(left.length===right.length&&left.every((r,i)=>r.seed===right[i].seed),'Thermostat contrasts have unmatched seeds.');
  const a=reading(left,sweep,key),b=reading(right,sweep,key);const d=a.map((v,i)=>v-b[i]);
  return {mean:mean(d),se:se(d),count:d.length,positive:d.filter(x=>x>1e-12).length,negative:d.filter(x=>x< -1e-12).length};
}
function heatPrediction(phase,rows,arm,kernels){
  let p=initDist(phase,rows),prev=0;const result={};
  for(const current of readings){
    const beta=arm==='hold'||prev<warmup||prev>=releaseSweep?1:
      prev<firstExposure?(arm==='hot-cold'?.35:2.5):(arm==='hot-cold'?2.5:.35);
    p=move(p,kernels.get(beta),(current-prev)*4);
    result[current]={energy:integral(p,i=>phase.states[i].diagnosticEnergy),mass:p.reduce((a,b)=>a+b,0)};
    check(Math.abs(result[current].mass-1)<1e-9,'Clocked thermostat kernel lost probability.');prev=current;
  }
  return result;
}
function heatReport(phase,all){
  const arms=['hold','hot-cold','cold-hot'],rows=Object.fromEntries(arms.map(a=>[a,all.filter(r=>r.graph==='l202-disk'&&r.arm===a)]));
  const kernels=new Map([.35,1,2.5].map(b=>[b,physicalKernel(phase,b)]));
  const pred=Object.fromEntries(arms.map(arm=>[arm,heatPrediction(phase,rows[arm],arm,kernels)]));
  const moment=[];
  for(const sweep of readings){
    const guarded={};
    for(const arm of arms){
      const vs=reading(rows[arm],sweep,'energy');guarded[arm]={observed:mean(vs),se:se(vs),predicted:pred[arm][sweep].energy};
    }
    const contrasts={};
    for(const [id,a,b] of [['orientation','hot-cold','cold-hot'],['hot-minus-hold','hot-cold','hold'],['cold-minus-hold','cold-hot','hold']]){
      contrasts[id]={...differences(rows[a],rows[b],sweep,'energy'),predicted:pred[a][sweep].energy-pred[b][sweep].energy};
    }
    moment.push({sweep,arms:guarded,contrasts});
  }
  const neutral=all.filter(r=>r.graph==='l202-disk'&&r.arm==='dye-pulse');
  const unsigned=all.filter(r=>r.graph==='l202-disk'&&r.arm==='unsigned-pulse');
  return {seeds:rows.hold.length,moment,neutralMatched:neutral.length,unsignedMatched:unsigned.length};
}
function sidePrediction(phase,rows,policy,mode,kernels){
  const side=phase.patch.nodes.findIndex(v=>v.offset===phase.patch.side);
  const result=Object.fromEntries(readings.map(t=>[t,{mismatch:0,visible:0,activeGate:0,energy:0}]));
  for(const startOrder of ['grouped','alternating']){
    const batch=rows.filter(r=>r.initialOrder===startOrder);
    if(!batch.length)continue;
    const groupWeight=batch.length/rows.length,init=initDist(phase,batch);
    let lo=policy==='open'?new Float64Array(init.length):init,hi=policy==='open'?init:new Float64Array(init.length);
    const combine=(tick)=>{
      let mass=0;
      for(let i=0;i<lo.length;i++){
        const s=phase.states[i],weight=(lo[i]+hi[i])*groupWeight;mass+=lo[i]+hi[i];
        result[tick].visible+=weight*Number(s.order!==null);
        result[tick].mismatch+=weight*Number(s.order!==null&&s.order!==startOrder);
        result[tick].activeGate+=hi[i]*groupWeight;result[tick].energy+=weight*(mode==='plasma'?s.diagnosticEnergy:0);
      }
      check(Math.abs(mass-1)<1e-9,'Gated mixture lost probability.');
    };
    combine(0);let previous=0;
    // Readouts during the conditional closing window must consider the two pending
    // ensembles at each sweep. Outside that window homogeneous spans can be fast-forwarded.
    const clock=[...new Set([...readings,...Array.from({length:closeDeadline-releaseSweep+1},(_,i)=>releaseSweep+i)])].sort((a,b)=>a-b);
    for(const current of clock){
      if(!current)continue;
      if(policy==='pulse'&&previous===warmup){for(let i=0;i<lo.length;i++){hi[i]+=lo[i];lo[i]=0;}}
      if(policy==='pulse'&&previous>=releaseSweep&&previous<=closeDeadline){
        for(let i=0;i<hi.length;i++)if(phase.states[i].q[side]===0){lo[i]+=hi[i];hi[i]=0;}
      }
      if(lo.some(x=>x>0))lo=move(lo,kernels.closed,(current-previous)*4);
      if(hi.some(x=>x>0))hi=move(hi,kernels.open,(current-previous)*4);
      if(result[current])combine(current);previous=current;
    }
  }
  return result;
}
function memoryReport(phase,all){
  const side=phase.patch.nodes.findIndex(n=>n.offset===phase.patch.side),by={};
  for(const mode of ['plasma','tracer']){
    const beta=Number(mode==='plasma'),kernels={closed:physicalKernel(phase,beta,side),open:physicalKernel(phase,beta)};
    const arms=mode==='plasma'?['closed','open','pulse']:['dye-closed','dye-pulse'];
    for(const arm of arms){
      const rows=all.filter(r=>r.graph==='l202-bypass'&&r.arm===arm),policy=arm.replace('dye-','');
      const pred=sidePrediction(phase,rows,policy,mode,kernels);
      const timeline=readings.map((sweep,j)=>{
        const measured=rows.map(r=>[r,r.samples[j]]),visible=measured.filter(([,m])=>m.order!==null).length;
        const changed=measured.filter(([r,m])=>m.order!==null&&m.order!==r.initialOrder).length;
        return {sweep,visible,changed,probability:changed/rows.length,interval95:wilson(changed,rows.length),
          conditional:visible?changed/visible:null,predicted:pred[sweep].mismatch,
          predictedVisible:pred[sweep].visible,predictedOpen:pred[sweep].activeGate,energy:mean(measured.map(([,m])=>m.energy)),predictedEnergy:pred[sweep].energy};
      });
      by[arm]={count:rows.length,initialGrouped:rows.filter(r=>r.initialOrder==='grouped').length,
        actualClosures:rows.filter(r=>r.actualClosure!=null).length,closureTimeouts:rows.filter(r=>r.missedClosure).length,
        closureRange:policy==='pulse'&&rows.some(r=>r.actualClosure!=null)?[Math.min(...rows.filter(r=>r.actualClosure!=null).map(r=>r.actualClosure)),Math.max(...rows.filter(r=>r.actualClosure!=null).map(r=>r.actualClosure))]:null,
        anyOrderChanges:rows.filter(r=>r.changes>0).length,timeline};
    }
  }
  return by;
}
async function compute(m){
  const records=[];
  for(const r of m.receipts){
    const b=await readFile(new URL(r.file,data));check(digest(b)===r.sha256,'Source chamber block differs.');
    records.push(...JSON.parse(gunzipSync(b)).trials);
  }
  const phases={};
  for(const [id,info] of Object.entries(m.graphs)){
    const b=await readFile(new URL(info.file,data));check(digest(b)===info.sha256,'Source geometry differs.');
    phases[id]=enumerateGraph(JSON.parse(b),2);
  }
  return {schema:'ldc.clocked-chamber-analysis/v1',throughBlock:m.receipts.at(-1).block,headSHA256:m.receipts.at(-1).sha256,
    firstUTC:m.receipts[0].started,lastUTC:m.receipts.at(-1).completed,observations:records.length,
    kernel:'Uniform directed-gateway proposals plus the 32-bit midpoint Metropolis acceptance grid, conditioned on measured initial words.',
    disk:heatReport(phases['l202-disk'],records),bypass:memoryReport(phases['l202-bypass'],records)};
}
async function publish(summary){
  const bytes=Buffer.from(JSON.stringify(summary)+'\n');
  if(values.verify){check((await readFile(output)).equals(bytes),'Released chamber analysis differs.');return;}
  const tmp=new URL(output.href+'.'+process.pid+'.tmp'),f=await open(tmp,'w');try{await f.writeFile(bytes);await f.sync();}finally{await f.close();}
  await rename(tmp,output);
}
async function main(){
  if(values.help){console.log('node tools/thermal-chamber-analysis.mjs [--verify | --watch]\nCondition exact finite responses on seeds already durably recorded. --watch refreshes each new complete block.');return;}
  let previous=null;
  while(true){
    const m=JSON.parse(await readFile(manifest));
    if(m.receipts.length&&m.receipts.at(-1).sha256!==previous){
      const result=await compute(m);await publish(result);console.log('Verified clocked responses through block '+result.throughBlock);previous=result.headSHA256;
    }
    if(!values.watch||m.status==='complete')break;
    await new Promise(resolve=>setTimeout(resolve,15000));
  }
}
main().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
