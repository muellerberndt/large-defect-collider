#!/usr/bin/env node
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {prepareSwap,acquireSwap,sourceAt,stats,sumCounts,modes,unpackReceipt,tagInformation,verifyWorkLaw} from '../docs/LSS/encounter-swap-core.js';
const {values}=parseArgs({options:{help:{type:'boolean'},trial:{type:'string'},verify:{type:'boolean'},shots:{type:'boolean'}}});
const base=new URL('../docs/LSS/data/',import.meta.url),moduleURL=new URL('../docs/LSS/engine/encounter-swap.wasm',import.meta.url);
const digest=b=>createHash('sha256').update(b).digest('hex'),raw=x=>Buffer.from(JSON.stringify(x)+'\n'),check=(x,msg)=>{if(!x)throw Error(msg);};
async function save(path,content){
  const url=new URL(path,base);
  if(values.verify)check((await readFile(url)).equals(content),'Release differs for '+path);
  else{const tmp=new URL(url.href+'.'+process.pid+'.tmp');await writeFile(tmp,content);await rename(tmp,url);}
}
function trial(board,ordinal,mode,reference,protocol,tier,seed,exposures){return {
  id:[board,'s'+ordinal,mode,reference,protocol,tier].join('-'),board,ordinal,mode,reference,protocol,tier,seed,exposures};}
async function main(){
  if(values.help){console.log('node tools/encounter-swap.mjs [--verify | --trial ID [--shots]]\nAcquire facing exchange receipts and independently booked remote weak measurements on every joined encounter.');return;}
  if(values.shots&&!values.trial)throw Error('--shots requires a preparation ID.');
  const w=await readFile(moduleURL),s=await readFile(new URL('encounter-swap-sources.json',base)),o=await readFile(new URL('encounter-swap-operators.json',base));
  const source=JSON.parse(s),operators=JSON.parse(o),arms=await prepareSwap(await WebAssembly.compile(w),source,operators);
  const instrumentBytes=await readFile(new URL('encounter-swap-analyzers.json',base)),calibration=JSON.parse(instrumentBytes);
  check(calibration.sourceSHA256===digest(s),'Analyzer calibration and facing source roster have different provenance.');
  const routeBytes=await readFile(new URL('encounter-swap-routes.json',base)),route=JSON.parse(routeBytes);
  check(route.sourceSHA256===digest(s),'Material routing assay has different source provenance.');
  const workBytes=await readFile(new URL('encounter-swap-work.json',base)),work=JSON.parse(workBytes);
  check(work.sourceSHA256===digest(s)&&work.operatorSHA256===digest(o),'Downstream work assay has different source or exchange provenance.');
  verifyWorkLaw(arms,work);
  const hashes={workSHA256:digest(workBytes),routeSHA256:digest(routeBytes),engineSHA256:digest(w),sourceSHA256:digest(s),operatorSHA256:digest(o),analyzerSHA256:digest(instrumentBytes)};
  if(values.trial){
    const board=values.trial.split('-')[0],release=JSON.parse(await readFile(new URL('encounter-swap.json',base))),ref=release.ledgers[board];
    check(Object.entries(hashes).every(([k,v])=>release[k]===v),'The archived instrument inputs differ from this release.');
    check(ref,'Unknown board.');const bytes=await readFile(new URL(ref.file,base));check(digest(bytes)===ref.sha256,'Trial ledger differs.');
    const t=JSON.parse(gunzipSync(bytes)).find(t=>t.id===values.trial);check(t,'Unknown trial.');
    const rec=await acquireSwap(arms,t,values.shots);
    check(rec.digest===t.digest&&JSON.stringify(rec.counts)===JSON.stringify(t.counts),'Trial receipt differs.');
    const sourceInfo=source.boards[board],sourceBytes=await readFile(new URL(sourceInfo.file,base));check(digest(sourceBytes)===sourceInfo.sha256,'Source receipt differs.');
    console.log(JSON.stringify({trial:t,source:sourceAt(JSON.parse(gunzipSync(sourceBytes)),t.ordinal),
      antisymmetric:stats(arms[t.mode].branches,rec.counts,1),shots:values.shots?[...rec.receipt].map(unpackReceipt):undefined}));return;
  }
  let experiments=0,shots=0;const ledgers={},groups=new Map(),strata=new Map(),examples=[];
  if(!values.verify)await mkdir(new URL('encounter-swap/',base),{recursive:true});
  for(const board of ['l202','l13']){
    const meta=source.boards[board],sourceBytes=await readFile(new URL(meta.file,base));check(digest(sourceBytes)===meta.sha256,'Source roster differs.');
    const pool=JSON.parse(gunzipSync(sourceBytes)),ledger=[];
    async function measure(t){
      const rec=await acquireSwap(arms,t);ledger.push({...t,counts:rec.counts,digest:rec.digest});experiments++;shots+=t.exposures;
      const key=[t.board,t.tier,t.mode,t.reference,t.protocol].join('/');
      if(!groups.has(key))groups.set(key,{board:t.board,tier:t.tier,mode:t.mode,reference:t.reference,protocol:t.protocol,trials:0,counts:null});
      const g=groups.get(key);g.trials++;g.counts=sumCounts(g.counts,rec.counts);
      if(t.tier==='census'){
        const sourceRow=sourceAt(pool,t.ordinal);
        const domain=sourceRow.kind==='different'&&sourceRow.allCore?'different complete, four core':sourceRow.kind==='same'&&sourceRow.allCore?'same complete, four core':'other coverage';
        const orientation=(sourceRow.gateA[0][3]&3)+','+(sourceRow.gateB[0][3]&3);
        for(const mark of ['all',orientation]){
          const k=[board,t.reference,t.mode,domain,mark].join('/');
          if(!strata.has(k))strata.set(k,{board,reference:t.reference,mode:t.mode,domain,orientation:mark,trials:0,counts:null});
          const stratum=strata.get(k);stratum.trials++;stratum.counts=sumCounts(stratum.counts,rec.counts);
        }
      }
    }
    const boardBase=board==='l202'?15617931:5786931;
    for(let ordinal=0;ordinal<pool.rows.length;ordinal++){
      const orientation=ordinal%2===0?'primary':'held',seed=boardBase+ordinal*19;
      for(const mode of ['coherent','durable'])await measure(trial(board,ordinal,mode,orientation,'chsh','census',seed,256));
    }
    for(const [i,ordinal] of Object.values(meta.orientationExamples).entries())for(const reference of ['primary','held'])
      for(const protocol of ['basis','chsh'])for(const mode of modes){
        const seed=boardBase+2000000+i*11779+(reference==='held'?673:0)+(protocol==='chsh'?2149:0);
        const t=trial(board,ordinal,mode,reference,protocol,'reference',seed,8192);await measure(t);
        if(board==='l202'&&i===0&&reference==='held'&&protocol==='chsh'&&['coherent','durable','dephased','parked'].includes(mode))examples.push(t.id);
      }
    const packet=gzipSync(raw(ledger),{level:9}),file='encounter-swap/'+board+'-ledger.json.gz';await save(file,packet);
    ledgers[board]={file,sha256:digest(packet),trials:ledger.length};
    console.error(board+' · '+ledger.length+' preparations with full facing and remote receipts.');
  }
  const result=[...groups.values()].map(g=>{
    const b=arms[g.mode].branches,law=arms[g.mode][g.reference+'/'+g.protocol].law;
    return {...g,tagInformation:tagInformation(b,g.counts),predictedInformation:tagInformation(b,law),unconditional:stats(b,g.counts,'all'),antisymmetric:stats(b,g.counts,1),symmetric:stats(b,g.counts,0),
      predicted:{unconditional:stats(b,law,'all'),antisymmetric:stats(b,law,1),symmetric:stats(b,law,0)}};
  });
  const sourceStrata=[...strata.values()].map(g=>{
    const b=arms[g.mode].branches,all=stats(b,g.counts,'all'),herald=stats(b,g.counts,1);
    const settingCounts=all.correlations.map(a=>a.total),rates=herald.correlations.map((r,i)=>r.total/settingCounts[i]);
    const {counts,...identity}=g;
    return {...identity,booked:all.total,heralds:herald.selected,settingCounts,heraldRatesBySetting:rates,
      conditionalCHSH:herald.score,conditionalSE:herald.scoreSE,unconditionalCHSH:all.score,unconditionalSE:all.scoreSE};
  });
  await save('encounter-swap.json',raw({schema:'ldc.local-exchange/v1',...hashes,ledgers,experiments,shots,groups:result,sourceStrata,analyzerCalibrations:{preparations:calibration.preparations,exposures:calibration.exposures},examples}));
  console.log(JSON.stringify({experiments,shots,examples}));
}
main().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
