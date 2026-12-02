#!/usr/bin/env node
/** Headless native-port, optical, spectral, recoil and colour readouts. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {configureGraph,runProbe,trialMenu} from '../docs/LSS/probe-instruments.js';
const base=new URL('../docs/LSS/',import.meta.url),arg=process.argv.slice(2);
const digest=x=>createHash('sha256').update(x).digest();
const round=(x,n=7)=>Number(x.toFixed(n));
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const bound=(ok,why)=>{if(!ok)throw new Error(why);};
async function inputs() {
  const paths=['data/probe-fixtures.json','data/probe-port-words.json','engine/instruments.wasm'];
  const [f,p,w]=await Promise.all(paths.map(name=>readFile(new URL(name,base))));
  const kernel=(await WebAssembly.instantiate(w)).instance.exports;
  return {fixtures:JSON.parse(f),words:JSON.parse(p),kernel,
    provenance:Object.fromEntries(paths.map((name,i)=>[name,digest([f,p,w][i]).toString('hex')]))};
}
function summarize(verified,words) {
  const byKind={},byBoard={},calibrations=[];
  for(const {cfg} of verified){
    byKind[cfg.kind]=(byKind[cfg.kind]??0)+1;
    byBoard[cfg.board]=(byBoard[cfg.board]??0)+1;
  }
  const phase=verified.filter(v=>v.cfg.kind==='port');
  for(const fixture of new Set(phase.map(v=>v.cfg.fixture)))for(const tag of ['lower','upper','vacant']){
    const signed=phase.filter(({cfg})=>cfg.fixture===fixture&&cfg.tag===tag&&cfg.word==='single'&&cfg.analyzer==='Y'&&!cfg.marked)
      .sort((a,b)=>(2*a.cfg.port+Number(a.cfg.sign<0))-(2*b.cfg.port+Number(b.cfg.sign<0)));
    bound(signed.length===24,'Incomplete signed gauge probe.');
    const [cfg]=signed.map(v=>v.cfg);
    const observed=sum(signed.map(({r},i)=>words.weights[i]*(2*r.exit_plus/r.shots-1)));
    const expected=sum(signed.map(({r},i)=>words.weights[i]*(2*r.exit_plus_weight-1)));
    const half=Math.sqrt(2*sum(words.weights.map(x=>x*x))*Math.log(2*18/.01)/cfg.shots);
    calibrations.push({board:cfg.board,fixture,tag,observed:round(observed),expected:round(expected),simultaneous_99_halfwidth:round(half)});
  }
  const byId=new Map(verified.map(v=>[v.cfg.id,v]));
  const beam=verified.filter(v=>v.cfg.kind==='beam');
  const shifts=beam.filter(v=>v.cfg.word===3&&v.cfg.pickup===0).map(v=>{
    const id=v.cfg.id.replace(/_3_0$/,'_0_0');
    const idle=byId.get(id);
    return {active:v.cfg.id,idle:id,predicted:round(v.r.expected_witness-idle.r.expected_witness),
      observed:round((v.r.witness_clicks-idle.r.witness_clicks)/v.r.shots)};
  }).sort((a,b)=>Math.abs(b.predicted)-Math.abs(a.predicted));
  const gap=verified.filter(v=>v.cfg.kind==='gap'),recoil=verified.filter(v=>v.cfg.kind==='recoil');
  const colour=verified.filter(v=>v.cfg.kind==='colour');
  const examples=['l202-4293383343-port-lower_p0_1_single_Y_open',
    'l202-4293383343-port-lower_p0_1_antipodal_Y_open',
    'l202-4293383343-port-upper_p0_1_antipodal_Y_open',
    'l202-4293383343-port-lower_p0_1_antipodal_Y_marked',
    shifts[0].active,shifts[0].idle,'l202-4293383343-beam-2_1_1_2',
    'l202-4293383343-gap-0.5_0.95_0.2_15','l202-4293383343-gap-0_0.95_0.2_15',
    'l202-4293383343-recoil-1_0.4_reflect_0.00001','l202-4293383343-recoil-1_0.4_excite_0.00001',
    'l202-4293383343-colour-singlet_common_1','l202-4293383343-colour-symmetric_common_1','l202-4293383343-colour-mixture_common_1'];
  bound(examples.every(id=>byId.has(id)),'Unexpected replay identifier.');
  for(const {cfg,r} of phase){
    if(cfg.marked)bound(r.exit_plus_weight===.5,'The marked-arm phase comparator should lose interference.');
    if(cfg.word==='inverse')bound(r.stock_flip_weight===null||r.stock_flip_weight===0,'The inverse did not restore the stock.');
  }
  for(const entry of calibrations)bound(Math.abs(entry.observed-entry.expected)<=entry.simultaneous_99_halfwidth,'Held gauge calibration failed.');
  for(const {cfg,r} of gap){
    const expected=2*Math.asin(.5*cfg.dt*cfg.gap)/cfg.dt;
    bound(r.rest_frequency_interval[0]<=expected+1e-7&&r.rest_frequency_interval[1]>=expected-1e-7,'Blind dispersion estimate missed the input.');
  }
  return {by_kind:byKind,by_board:byBoard,
    pointer_exposures:sum(phase.map(x=>x.cfg.shots))+sum(beam.map(x=>x.cfg.shots))+sum(colour.map(x=>3*x.cfg.shots)),
    antenna_readings:sum(gap.map(x=>5*2*(x.cfg.ticks+1))),charge_calibrations:calibrations,
    optical:{largest_preparation_difference:shifts[0],max_probability_error:Math.max(...beam.map(x=>x.r.max_probability_error)),
      target_cannot_click_when_parked:beam.filter(v=>v.cfg.pickup===0).every(v=>v.r.target_clicks===0)},
    dispersion:{independent_held_modes:sum(gap.map(x=>x.r.held_modes)),passed:sum(gap.map(x=>x.r.held_passes))},
    recoil:{resolved:recoil.filter(x=>x.r.rest_energy!==null).length,unresolved:recoil.filter(x=>x.r.rest_energy===null).length,
      largest_internal_bias:Math.max(...recoil.filter(x=>x.r.process==='excite'&&x.r.loss_only_estimate!==null).map(x=>Math.abs(x.r.loss_only_estimate-x.cfg.gap)))},
    examples,example_readings:Object.fromEntries(examples.map(id=>[id,byId.get(id).r]))};
}
async function main() {
  if(arg.includes('--help')){console.log('node tools/probe-campaign.mjs --run | --verify | --trial ID [--detail]\nUse --run to regenerate the signed campaign index and result digests.');return;}
  const {fixtures,words,kernel,provenance}=await inputs();
  const menu=trialMenu(fixtures),patches=new Map(fixtures.cases.map(p=>[p.id,p]));
  if(arg[0]==='--trial'){
    const cfg=menu.find(c=>c.id===arg[1]);bound(cfg,'Unknown trial ID.');
    const patch=patches.get(cfg.fixture);configureGraph(kernel,patch);
    const result=runProbe(cfg,patch,kernel,arg.includes('--detail'),words);
    console.log(JSON.stringify({config:cfg,archive:patch.records,reading:result.reading,sha256:digest(JSON.stringify(result.reading)).toString('hex'),
      ...(arg.includes('--detail')?{meter_records:result}: {})}));
    return;
  }
  bound(arg.length===1&&['--run','--verify'].includes(arg[0]),'Use --run, --verify or --trial ID.');
  const ids=new Set(),verified=[],hashes=[];let fixture;
  for(const cfg of menu){
    bound(!ids.has(cfg.id),'Duplicate instrument configuration.');ids.add(cfg.id);
    const patch=patches.get(cfg.fixture);
    if(fixture!==patch){configureGraph(kernel,patch);fixture=patch;}
    const {reading}=runProbe(cfg,patch,kernel,false,words);
    verified.push({cfg,r:reading});hashes.push(digest(JSON.stringify(reading)));
  }
  const binary=Buffer.concat(hashes);
  const catalog={version:1,completed:menu.length,provenance,results_sha256:digest(binary).toString('hex'),...summarize(verified,words)};
  const payload=JSON.stringify(catalog)+'\n',out=new URL('data/probe-campaign.json',base),bin=new URL('data/probe-receipts.bin',base);
  if(arg[0]==='--run'){await writeFile(out,payload);await writeFile(bin,binary);}
  else{bound(await readFile(out,'utf8')===payload,'Published probe results differ.');bound((await readFile(bin)).equals(binary),'Individual probe replay failed.');}
  console.log(JSON.stringify({completed:catalog.completed,by_kind:catalog.by_kind,by_board:catalog.by_board,
    held_dispersion:catalog.dispersion,charge:catalog.charge_calibrations.slice(0,3),contrast:catalog.optical.largest_preparation_difference,
    recoil:catalog.recoil,pointer_exposures:catalog.pointer_exposures,antenna_readings:catalog.antenna_readings}));
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
