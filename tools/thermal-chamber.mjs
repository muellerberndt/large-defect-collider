#!/usr/bin/env node
import {readFile,mkdir,rename,open,link,unlink} from 'node:fs/promises';
import {createServer,createConnection} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {diskArms,bypassArms,chamber,seedForBlock,runChamber,readings,finalSweep} from '../docs/LSS/thermal-chamber-core.js';

const {values}=parseArgs({options:{live:{type:'boolean'},verify:{type:'boolean'},status:{type:'boolean'},trial:{type:'string'},frames:{type:'boolean'},help:{type:'boolean'}}});
const data=new URL('../docs/LSS/data/',import.meta.url),wasm=new URL('../docs/LSS/engine/thermal-chamber.wasm',import.meta.url),
  manifestPath=new URL('thermal-chamber.json',data),bookDir=new URL('thermal-chamber/',data);
const digest=b=>createHash('sha256').update(b).digest('hex'),raw=x=>Buffer.from(JSON.stringify(x)+'\n');
function check(ok,msg){if(!ok)throw Error(msg);}
async function durable(target,bytes,exclusive=false){
  const tmp=new URL(target.href+'.'+process.pid+'.tmp');
  const stream=await open(tmp,'w');try{await stream.writeFile(bytes);await stream.sync();}finally{await stream.close();}
  if(exclusive){
    try{await link(tmp,target);}finally{await unlink(tmp);}
  }else{await rename(tmp,target);}
  const directory=await open(new URL('./',target),'r');try{await directory.sync();}finally{await directory.close();}
}
// A Unix-domain socket is owned by the OS while the collector is alive. A dead
// writer releases it independently of the duration of the next scheduled wait.
async function collectorLock(){
  const path=join(tmpdir(),'ldc-chamber-'+digest(Buffer.from(manifestPath.href)).slice(0,24)+'.sock');
  for(let attempt=0;attempt<3;attempt++){
    const server=createServer(peer=>{peer.on('error',()=>{});peer.end();});
    try{
      await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(path,resolve);});
      return ()=>new Promise(resolve=>server.close(resolve));
    }catch(error){
      if(error.code!=='EADDRINUSE')throw error;
      const active=await new Promise(resolve=>{
        const probe=createConnection(path);probe.once('connect',()=>{probe.destroy();resolve(true);});
        probe.once('error',e=>resolve(e.code!=='ECONNREFUSED'&&e.code!=='ENOENT'));
      });
      if(active)throw Error('An active collector already owns this scheduled acquisition.');
      try{await unlink(path);}catch(e){if(e.code!=='ENOENT')throw e;}
    }
  }
  throw Error('Could not reserve the scheduled acquisition writer.');
}
const parse=utf8=>JSON.parse(utf8.toString());
const getManifest=async()=>{try{return parse(await readFile(manifestPath));}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const graphs=['l202-disk','l202-bypass'],interval=225000,blocks=9,seeds=48;
function tally(rows){
  const sum=key=>rows.reduce((a,r)=>a+r[key],0);
  return {trials:rows.length,proposals:sum('attempts'),accepted:sum('accepted'),
    maxFieldResidual:Math.max(...rows.map(r=>r.maxFieldResidual)),maxBathResidual:Math.max(...rows.map(r=>r.maxBathResidual)),
    signedOrderChanges:sum('changes'),pulseTimeouts:rows.filter(r=>r.missedClosure).length};
}
function summarizeReceipts(records){
  const s={trials:0,proposals:0,accepted:0,maxFieldResidual:0,maxBathResidual:0,signedOrderChanges:0,pulseTimeouts:0};
  for(const row of records)for(const [key,val] of Object.entries(row.totals))s[key]=key.startsWith('max')?Math.max(s[key],val):s[key]+val;
  return s;
}
async function fixture(input,appModule,id){
  const info=input.graphs[id],bytes=await readFile(new URL(info.file,data));check(digest(bytes)===info.sha256,'Source native graph changed.');
  return chamber(parse(bytes),appModule);
}
async function checkBlock(receipt,prior){
  const bytes=await readFile(new URL(receipt.file,data));check(digest(bytes)===receipt.sha256,'Durable block checksum differs.');
  const payload=parse(gunzipSync(bytes));check(payload.block===receipt.block&&payload.previousSHA256===prior,'Chamber receipt chain is broken.');
  return payload;
}
async function measureBlock(apparatuses,block){
  const rows=[];
  for(const [graph,a] of apparatuses)for(let replica=1;replica<=seeds;replica++){
    const modes=graph.endsWith('disk')?diskArms:bypassArms,seed=seedForBlock(a,block,replica),group=new Map();
    for(const arm of modes){
      const trial={id:graph+'-wall-'+arm.id+'-b'+block+'-r'+replica,graph,block,replica,arm:arm.id,seed};
      const result=await runChamber(a,trial,false);delete result.frames;const row={...trial,...result};rows.push(row);group.set(arm.id,row);
    }
    if(graph.endsWith('disk')){
      check(group.get('dye-pulse').wordDigest===group.get('dye-hold').wordDigest,'Neutral signed dye responded to the thermostat.');
      check(group.get('unsigned-pulse').wordDigest===group.get('unsigned-hold').wordDigest,'Unsigned gas responded to the thermostat.');
      check(group.get('unsigned-pulse').occupationDigest===group.get('dye-pulse').occupationDigest,'Passive signs changed neutral transport.');
    }else{
      check(group.get('unsigned-pulse').occupationDigest===group.get('dye-pulse').occupationDigest,'Passive signs affected the pulsed side gate.');
      check(group.get('unsigned-closed').occupationDigest===group.get('dye-closed').occupationDigest,'Passive signs affected the held side gate.');
    }
  }
  return rows;
}
async function main(){
  if(values.help||![values.live,values.verify,values.status,values.trial].some(Boolean)){
    console.log('node tools/thermal-chamber.mjs --live | --verify | --status | --trial ID [--frames]\n--live durably appends nine acquisition blocks 225 wall seconds apart and resumes a matching ledger. Verification checks every record without replaying the wall-clock waiting.');return;
  }
  const known=await getManifest();
  if(!known&&(values.verify||values.trial))throw Error('No live capture manifest has been recorded.');
  if(values.status){console.log(JSON.stringify(known?{status:known.status,started:known.started,scheduledFinish:known.scheduledFinish,blocks:known.receipts.length,totals:known.totals}:null));return;}
  const bytes=await readFile(wasm),module=await WebAssembly.compile(bytes),engineSHA256=digest(bytes);
  const eq=parse(await readFile(new URL('plasma-equilibrium.json',data)));
  const registry=Object.fromEntries(graphs.map(id=>[id,eq.graphs[id]]));
  const manifest=known??{schema:'ldc.live-thermal-chamber/v1',status:'acquiring',started:new Date().toISOString(),scheduledFinish:null,
    intervalWallMilliseconds:interval,plannedBlocks:blocks,seedsPerBlockGraph:seeds,modelSweepsPerTrial:finalSweep,
    modelProposalsPerSweep:4,observationSweeps:readings,engineSHA256,graphs:registry,receipts:[],totals:summarizeReceipts([])};
  check(manifest.engineSHA256===engineSHA256&&manifest.schema==='ldc.live-thermal-chamber/v1','Instrument binary or committed capture schema has changed.');
  check(JSON.stringify(manifest.graphs)===JSON.stringify(registry),'Instrument wiring changed after acquisition start.');
  const origin=Date.parse(manifest.started);
  manifest.scheduledFinish=new Date(origin+interval*(blocks-1)).toISOString();
  const instruments=new Map();
  for(const id of graphs)instruments.set(id,await fixture(eq,module,id));
  let previous=null,offset=0;
  for(const receipt of manifest.receipts){
    const payload=await checkBlock(receipt,previous);
    check(Date.parse(receipt.started)>=origin+interval*(receipt.block-1)-5,'Block preceded its declared wall-clock start.');
    check(Date.parse(receipt.completed)>=Date.parse(receipt.started),'Clock readings reversed.');
    if(values.verify){
      const regenerated=await measureBlock(instruments,receipt.block);
      check(JSON.stringify(regenerated)===JSON.stringify(payload.trials),'Observer receipts differ in block '+receipt.block);
    }
    if(values.trial){
      const row=payload.trials.find(r=>r.id===values.trial);
      if(row){const run=await runChamber(instruments.get(row.graph),row,values.frames);
        check(run.digest===row.digest,'Observer receipt replay differs.');
        if(!values.frames)delete run.frames;console.log(JSON.stringify({trial:row.id,measurement:run}));return;}
    }
    previous=receipt.sha256;offset=receipt.block;
  }
  if(values.trial)throw Error('Unknown or pending trial ID.');
  if(values.verify){
    check(JSON.stringify(summarizeReceipts(manifest.receipts))===JSON.stringify(manifest.totals),'Published totals differ.');
    console.log(JSON.stringify({status:manifest.status,verifiedBlocks:offset,totals:manifest.totals}));return;
  }
  await mkdir(bookDir,{recursive:true});
  if(!known)await durable(manifestPath,raw(manifest));
  if(offset===blocks){console.log('Acquisition already completed '+manifest.completed);return;}
  for(let block=offset+1;block<=blocks;block++){
    const due=origin+(block-1)*interval;
    while(Date.now()<due)await new Promise(resolve=>setTimeout(resolve,Math.min(15000,due-Date.now())));
    const file='thermal-chamber/block-'+String(block).padStart(2,'0')+'.json.gz',target=new URL(file,data);
    let packet,payload;
    try{
      // A completed block can precede its manifest update if a collector loses
      // power. Preserve both UTC readings and recheck it before adopting it.
      packet=await readFile(target);payload=parse(gunzipSync(packet));
      check(payload.block===block&&payload.engineSHA256===engineSHA256&&payload.previousSHA256===previous,'Orphan receipt has incompatible provenance.');
      check(Date.parse(payload.started)>=due-5,'Orphan block preceded its UTC schedule.');
      const fresh=await measureBlock(instruments,block);
      check(JSON.stringify(fresh)===JSON.stringify(payload.trials),'Orphan chamber receipts differ from native reproduction.');
    }catch(error){
      if(error.code!=='ENOENT')throw error;
      const started=new Date().toISOString(),rows=await measureBlock(instruments,block),completed=new Date().toISOString();
      payload={block,previousSHA256:previous,started,completed,engineSHA256,trials:rows};
      packet=gzipSync(raw(payload),{level:9});await durable(target,packet,true);
    }
    const {started,completed,trials}=payload,totals=tally(trials);
    const receipt={block,started,completed,scheduled:new Date(due).toISOString(),sha256:digest(packet),previousSHA256:previous,file,totals};
    manifest.receipts.push(receipt);previous=receipt.sha256;manifest.totals=summarizeReceipts(manifest.receipts);
    if(block===blocks){manifest.status='complete';manifest.completed=completed;}
    await durable(manifestPath,raw(manifest));
    console.log(JSON.stringify({block,completed,sha256:receipt.sha256,totals,pending:blocks-block}));
  }
}
async function protectedRun(){
  const unlock=values.live?await collectorLock():null;
  try{await main();}finally{if(unlock)await unlock();}
}
protectedRun().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
