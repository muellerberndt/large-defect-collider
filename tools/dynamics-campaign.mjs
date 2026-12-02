#!/usr/bin/env node
/** Execute fresh bounded comparison experiments on independently read native archive wiring. */
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {generateNativeSlice} from '../docs/LSS/native-slice.js';
import {loadMaterialPortChart} from '../docs/LSS/material-ports.js';
import {instrument,runTrial,historyDigest,encounterModes,pairNames,axes} from '../docs/LSS/campaign-dynamics-core.js';
import {analyzeDynamics} from './dynamics-statistics.mjs';

const assets=new URL('../docs/LSS/data/',import.meta.url),engineFile=new URL('../docs/LSS/engine/lss.wasm',import.meta.url);
const out=new URL('dynamics-campaign/',assets),manifestFile=new URL('dynamics-campaign.json',assets);
const {values}=parseArgs({options:{verify:{type:'boolean'},trial:{type:'string'},help:{type:'boolean'},frames:{type:'boolean'}}});
if(values.help){
  console.log('node tools/dynamics-campaign.mjs [--verify | --trial ID [--frames]]\nDefault regenerates the archive-centred comparison campaign. --verify repeats every trial and compares the complete release. --trial reruns one published preparation.');
  process.exit(0);
}
if(values.frames&&!values.trial)throw Error('--frames requires --trial ID.');
const originalFetch=globalThis.fetch;
globalThis.fetch=async(resource,options)=>{
  const url=new URL(resource);
  if(url.protocol!=='file:')return originalFetch(resource,options);
  try{return new Response(await readFile(fileURLToPath(url)),{status:200});}
  catch(error){if(error.code==='ENOENT')return new Response('Missing archive file',{status:404});throw error;}
};

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const encode=data=>Buffer.from(JSON.stringify(data)+'\n');
const readJSON=async pathname=>JSON.parse(await readFile(pathname,'utf8'));
function check(value,reason) {if(!value)throw Error(reason);}

async function publish(url,bytes) {
  if(values.verify){
    const known=await readFile(url);
    check(known.equals(bytes),'Verification differs from '+fileURLToPath(url));
  }else{
    const temporary=new URL(url.href+'.'+process.pid+'.tmp');
    await writeFile(temporary,bytes);await rename(temporary,url);
  }
}

function closedPath(nodes,a,b) {
  const index=new Map(nodes.map(node=>[node.offset,node]));
  const neighbors=k=>index.get(k).neighbors.filter(peer=>peer.verified && index.has(peer.offset)).sort((p,q)=>p.slot-q.slot);
  check(neighbors(a).some(n=>n.offset===b),'Formation endpoints are not adjacent.');
  const targets=new Set(neighbors(a).filter(n=>n.offset!==b).map(n=>n.offset));
  const queue=[b],parents=new Map([[b,null]]);
  for(const at of queue){
    if(targets.has(at)){
      const chain=[];for(let back=at;back!=null;back=parents.get(back))chain.push(back);
      return [a,...chain.reverse(),a];
    }
    for(const neighbor of neighbors(at))if(neighbor.offset!==a&&!parents.has(neighbor.offset)){
      parents.set(neighbor.offset,at);queue.push(neighbor.offset);
    }
  }
  throw Error('No complete local cycle through the two forming cells.');
}

async function contexts() {
  const boards={l202:[4293383343,4290841757,4391485517,4290827250],l13:[1719147]};
  const patches=[];
  for(const [board,examples] of Object.entries(boards)){
    const archive=JSON.parse(gunzipSync(await readFile(new URL('encounters-'+board+'.json.gz',assets))));
    const encounters=archive.rows.map((row,ordinal)=>({ordinal,
      ...Object.fromEntries(archive.columns.map((key,i)=>[key,row[i]]))})).filter(row=>{
      return row.kind==='different'&&row.component_a!=null&&row.component_b!=null&&row.partner_a_in_core&&row.partner_b_in_core;
    });
    const chosen=board==='l202'?8:3;
    // Midpoints of equal record-order strata across fully attributed cross-footprint encounters.
    const targets=[...examples.map(component=>({component})),
      ...Array.from({length:chosen},(_,i)=>({encounter:encounters[Math.floor((i+.5)*encounters.length/chosen)]}))];
    const ports=await loadMaterialPortChart(board,{base:assets});
    for(const [i,target] of targets.entries()){
      const radius=[4,5,6][i%3],enc=target.encounter;
      const query=enc?{station_offset:enc.offset_a}:{component_id:target.component};
      const full=await generateNativeSlice({board,...query,radius,budget:128},{base:assets});
      const byId=new Map(full.nodes.map(node=>[node.offset,node]));
      const ranked=(a,b,rank,strict)=>{
        const aGate=byId.get(a)?.neighbors.find(g=>g.offset===b),bGate=byId.get(b)?.neighbors.find(g=>g.offset===a);
        check(aGate&&bGate&&aGate.reverse_slot===bGate.slot&&bGate.reverse_slot===aGate.slot,'Gate reciprocity failed.');
        check(aGate.service_rank===rank&&bGate.service_rank===rank,'Service rank differs from archived encounter.');
        check((aGate.service_receipt>>4)===Number(strict)&&(bGate.service_receipt>>4)===Number(strict),'Service word differs from archived encounter.');
        const reversed=(byte)=>(byte&0xf0)|((byte&3)<<2)|((byte>>2)&3);
        check(reversed(aGate.service_receipt)===bGate.service_receipt,'Local loads disagree with facing observer.');
        return {ranks:[aGate.service_rank,bGate.service_rank],slots:[aGate.slot,bGate.slot],words:[aGate.service_receipt,bGate.service_receipt],
          ports:[ports(byId.get(a))[aGate.slot],ports(byId.get(b))[bGate.slot]]};
      };
      let birth,contact=null;
      if(enc){
        birth={source_offset:enc.offset_a,partner_offset:enc.partner_a,component_id:enc.component_a,formation_rank:enc.rank_a};
        contact={...enc,
          ordinary:ranked(enc.offset_a,enc.offset_b,enc.contact_rank,false),
          birth_a:ranked(enc.offset_a,enc.partner_a,enc.rank_a,true),birth_b:ranked(enc.offset_b,enc.partner_b,enc.rank_b,true)};
        check(contact.ordinary.words.every(w=>w===5),'Expected a quiet single/single encounter at both ends.');
      }else{
        birth=full.selected_formation;
        ranked(birth.source_offset,birth.partner_offset,birth.formation_rank,true);
      }
      const path=closedPath(full.nodes,birth.source_offset,birth.partner_offset);
      const gatewayFacts=full.edges.map(([a,b])=>{
        const g=byId.get(a).neighbors.find(n=>n.offset===b),h=byId.get(b).neighbors.find(n=>n.offset===a);
        const mutual=g.enrolled&&h.enrolled;
        check(g.reverse_slot===h.slot&&h.reverse_slot===g.slot,'Unknown opposing gate.');
        return {mutual,strict:mutual&&g.service_rank!=null&&(g.service_receipt>>4)===1,
          slots:[g.slot,h.slot],ports:[ports(byId.get(a))[g.slot],ports(byId.get(b))[h.slot]],
          words:[g.service_receipt,h.service_receipt],rank:g.service_rank};
      });
      patches.push({id:board+'-p'+String(i+1).padStart(2,'0'),board,radius,
        center:full.center,formation:birth,encounter:contact,coverage:full.coverage,
        nodes:full.nodes.map(({offset,ring,x,y,initial_load,settled_load})=>({offset,ring,x,y,initial_load,settled_load})),
        edges:full.edges,path,gatewayFacts});
    }
  }
  return patches;
}

const densityLabels=['dilute','one fifth','two fifths','three fifths','four fifths','maximum'];
function menu(patches) {
  const trials=[];
  for(const [p,patch] of patches.entries()){
    const maxPairs=Math.floor(patch.nodes.length/2);
    for(const [d,fraction] of [0,.2,.4,.6,.8,1].entries()){
      const pairs=Math.max(1,Math.round(maxPairs*fraction));
      for(let repeat=0;repeat<16;repeat++){
        // Matched gas/plasma and access settings consume the identical directed proposals.
        const seed=123457+104729*p+673*d+repeat*421, sweeps=32;
        for(const category of ['gas','plasma'])for(const gatePolicy of ['all','enrolled'])
          trials.push({id:patch.id+'-'+category+'-d'+d+'-r'+(repeat+1)+'-'+(gatePolicy==='all'?'a':'e'),
            patch:patch.id,board:patch.board,category,density:densityLabels[d],pairs,seed,sweeps,gatePolicy,
            cohort:repeat<8?'discovery':'held-out',repeat:repeat+1});
      }
    }
    for(const category of ['fission','fusion','decay','sustain']){
      const menu=category==='decay'?[[1,1,0],[2,1,0]]:
        category==='sustain'?[[1,3,1],[1,3,4],[1,3,16]]:[[1,1,0],[1,2,0],[1,4,0],[2,3,0],[2,5,0]];
      for(const [endGap,linkGap,holds] of menu) trials.push({id:patch.id+'-'+category+'-m'+endGap+'-b'+linkGap+(holds?'-h'+holds:''),
        patch:patch.id,board:patch.board,category,endGap,linkGap,holds});
    }
    if(patch.encounter)for(const mode of encounterModes)for(const pair of pairNames)for(const left of axes)for(const right of axes){
      const settings=left+right,seed=7817+7919*p;
      trials.push({id:patch.id+'-collision-'+mode+'-'+pair+'-'+settings,patch:patch.id,board:patch.board,
        category:'collision',mode,pair,axes:[left,right],seed,exposures:256});
    }
    for(const endGap of [1,2,3])for(const linkGap of [1,2])for(const heldLinkGap of [linkGap,linkGap+2]){
      trials.push({id:patch.id+'-work-m'+endGap+'-b'+linkGap+'-held'+heldLinkGap,patch:patch.id,board:patch.board,
        category:'endpoint_work',endGap,linkGap,heldLinkGap});
    }
    for(const access of ['fixed','mobile'])for(const acceptPerGap of [1,.5,.25]){
      const replicates=access==='fixed'?32:16;
      for(let replica=0;replica<replicates;replica++){
        const seed=38219+13007*p+replica*157;
        trials.push({id:patch.id+'-thermal-'+access+'-a'+Math.round(100*acceptPerGap)+'-r'+(replica+1),
          patch:patch.id,board:patch.board,category:'thermal_strand',access,acceptPerGap,seed,proposals:512,
          endGap:1,highGap:4,lowGap:1});
      }
    }
  }
  check(new Set(trials.map(t=>t.id)).size===trials.length,'Trial identities overlap.');
  return trials;
}

function summary(rows) {
  const countBy=fn=>rows.reduce((counts,r)=>{const key=fn(r);counts[key]=(counts[key]??0)+1;return counts;},{});
  const total=(list,value)=>list.reduce((sum,row)=>sum+value(row),0);
  const ensembles=rows.filter(r=>r.category==='gas'||r.category==='plasma');
  const strata=[];
  for(const board of ['l202','l13'])for(const category of ['gas','plasma'])for(const gatePolicy of ['all','enrolled'])for(const density of densityLabels){
    const sample=ensembles.filter(r=>r.board===board&&r.category===category&&r.gatePolicy===gatePolicy&&r.density===density);
    const attempts=total(sample,r=>r.readings.attempts),accepted=total(sample,r=>r.readings.accepted);
    strata.push({board,category,gatePolicy,density,trials:sample.length,attempts,accepted,
      blocked:total(sample,r=>r.readings.blocked),closed:total(sample,r=>r.readings.closedProposals),
      rejected:total(sample,r=>r.readings.rejected),idle:total(sample,r=>r.readings.idle),
      meanRegionBits:total(sample,r=>r.readings.regionalEntropyBits)/sample.length,
      meanBath:total(sample,r=>r.readings.netBath)/sample.length,
      hopsOnPriorStrict:total(sample,r=>r.readings.crossingsOnStrict)});
  }
  const reactions=Object.fromEntries(['fission','fusion','decay','sustain'].map(mode=>{
    const group=rows.filter(r=>r.category===mode);
    return [mode,{range:[Math.min(...group.map(r=>r.readings.strokeReleaseGaps)),Math.max(...group.map(r=>r.readings.strokeReleaseGaps))],
      delivered:group.filter(r=>r.readings.strokeReleaseGaps>0).length,absorbed:group.filter(r=>r.readings.strokeReleaseGaps<0).length,
      zero:group.filter(r=>r.readings.strokeReleaseGaps===0).length}];
  }));
  const collisions=rows.filter(r=>r.category==='collision');
  return {counts:{all:rows.length,boards:countBy(r=>r.board),categories:countBy(r=>r.category)},ensembleStrata:strata,
    totals:{ensembleSweeps:total(ensembles,r=>r.sweeps),directedProposals:total(ensembles,r=>r.readings.attempts),
      acceptedHops:total(ensembles,r=>r.readings.accepted),gateBlocked:total(ensembles,r=>r.readings.closedProposals),
      collisionAcquisitions:total(collisions,r=>r.exposures),maxEnergyClosure:Math.max(...ensembles.map(r=>r.readings.maxClosure)),
      maxFieldDisagreement:Math.max(...ensembles.map(r=>r.readings.maxFieldDisagreement)),
      maxPoissonResidual:Math.max(...ensembles.map(r=>r.readings.maxPoisson)),reactions}};
}

async function main() {
  const binary=await readFile(engineFile),module=await WebAssembly.compile(binary);
  if(values.trial){
    const manifest=await readJSON(manifestFile);
    check(sha(binary)===manifest.engineSHA256,'Installed Wasm module differs from the release.');
    const journal=await readFile(new URL(manifest.ledger.file,assets));
    check(sha(journal)===manifest.ledger.sha256,'Incorrect compact trial ledger.');
    const rows=JSON.parse(gunzipSync(journal)),row=rows.find(r=>r.id===values.trial);
    check(row,'Unknown trial. Use an ID from the web readout.');
    const spec=manifest.patches[row.patch],bytes=await readFile(new URL(spec.file,assets));
    check(sha(bytes)===spec.sha256,'Native patch input digest differs.');
    const result=runTrial(await instrument(JSON.parse(bytes),module),row);
    const signature=await historyDigest(result.frames);
    check(signature===row.digest,'Trial readouts differ from published measurements.');
    console.log(JSON.stringify({id:row.id,digest:signature,readings:result.readings,...(values.frames?{frames:result.frames}:{})}));
    return;
  }
  if(!values.verify)await mkdir(out,{recursive:true});
  const full=await contexts(),trials=menu(full),rows=[],patches={};
  for(const patch of full){
    const bytes=encode(patch),digest=sha(bytes),file='dynamics-campaign/'+patch.id+'.json';
    await publish(new URL(file,assets),bytes);
    const prepared=await instrument(patch,module);
    for(const trial of trials.filter(t=>t.patch===patch.id)){
      const result=runTrial(prepared,trial);
      const signature=await historyDigest(result.frames);
      rows.push({...trial,readings:result.readings,digest:signature});
    }
    patches[patch.id]={file,sha256:digest,board:patch.board,component:patch.formation.component_id,
      source:patch.formation.source_offset,partner:patch.formation.partner_offset,stations:patch.nodes.length,
      gateways:patch.edges.length,enrolled:patch.gatewayFacts.filter(g=>g.mutual).length,strict:patch.gatewayFacts.filter(g=>g.strict).length,
      radius:patch.radius,encounter:patch.encounter?.ordinal??null};
    console.error('Measured '+patch.id+' · '+rows.length+' cumulative trials');
  }
  const measured=summary(rows),ledger=gzipSync(encode(rows),{level:9}),ledgerName='dynamics-campaign/ledger.json.gz';
  await publish(new URL(ledgerName,assets),ledger);
  const leading=rows.filter(r=>r.board==='l202');
  const first=predicate=>leading.find(predicate).id;
  const examples=[
    {id:first(r=>r.category==='fission'&&r.readings.strokeReleaseGaps===2),title:'Sever a strained strand'},
    {id:first(r=>r.category==='fusion'&&r.readings.strokeReleaseGaps===1),title:'Join two fragments'},
    {id:first(r=>r.category==='decay'&&r.endGap===2),title:'Remove a measured pair'},
    {id:first(r=>r.category==='sustain'&&r.holds===16),title:'Hold the same strand'},
    {id:first(r=>r.category==='gas'&&r.density==='two fifths'&&r.gatePolicy==='all'),title:'Exclusion gas'},
    {id:first(r=>r.category==='plasma'&&r.density==='three fifths'&&r.gatePolicy==='enrolled'),title:'Charge flow through enrolled gateways'},
    {id:first(r=>r.category==='collision'&&r.mode==='strict_control'&&r.pair==='facing'&&r.axes.join('')==='ZZ'),title:'Replace the quiet collision'},
    {id:first(r=>r.category==='endpoint_work'&&r.endGap===2&&r.linkGap===1&&r.heldLinkGap===1),title:'Weigh two endpoints'},
    {id:first(r=>r.category==='endpoint_work'&&r.endGap===2&&r.linkGap===1&&r.heldLinkGap===3),title:'Change the held-out link'},
    {id:first(r=>r.category==='thermal_strand'&&r.access==='mobile'&&r.acceptPerGap===.5&&r.readings.releasingFission&&r.readings.releasingFusion),title:'Thermal fission and fusion'},
  ];
  const provenance={};
  for(const name of ['native-wiring/manifest.json','screen-replay/manifest.json','material-ports.json','encounters-l13.json.gz','encounters-l202.json.gz'])
    provenance[name]=sha(await readFile(new URL(name,assets)));
  const manifest={schema:1,release:'ldc-dynamics-2026-12-02',engineSHA256:sha(binary),provenance,
    patches,ledger:{file:ledgerName,sha256:sha(ledger),bytes:ledger.length},examples,...measured,...analyzeDynamics(rows)};
  await publish(manifestFile,encode(manifest));
  console.log(JSON.stringify({counts:manifest.counts,totals:manifest.totals,ledgerSHA256:manifest.ledger.sha256}));
}
main().catch(e=>{console.error(e.stack??e.message);process.exitCode=1;});
