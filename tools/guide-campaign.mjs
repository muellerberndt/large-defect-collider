#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {guideTrial,guideMenu} from '../docs/LSS/guide-meter.js';
const root=new URL('../docs/LSS/',import.meta.url),args=process.argv.slice(2);
const hash=v=>createHash('sha256').update(v).digest();
const check=(ok,why)=>{if(!ok)throw Error(why);};
async function main(){
 if(args.includes('--help')){console.log('node tools/guide-campaign.mjs --run | --verify | --trial ID [--detail]');return;}
 const paths=['data/guide-rings.json','data/probe-port-words.json','engine/guide.wasm'];
 const blobs=await Promise.all(paths.map(n=>readFile(new URL(n,root))));
 const rings=JSON.parse(blobs[0]),words=JSON.parse(blobs[1]),api=(await WebAssembly.instantiate(blobs[2])).instance.exports;
 const menu=guideMenu(rings),byFixture=new Map(rings.map(r=>[r.id,r]));
 if(args[0]==='--trial'){
   const cfg=menu.find(v=>v.id===args[1]);check(cfg,'Unknown guided trial.');
   const out=guideTrial(cfg,byFixture.get(cfg.fixture),words,api,args.includes('--detail'));
   console.log(JSON.stringify({cfg,reading:out.reading,sha256:hash(JSON.stringify(out.reading)).toString('hex'),...(args.includes('--detail')?out:{})}));
   return;
 }
 check(args.length===1&&['--verify','--run'].includes(args[0]),'Use --run, --verify or --trial.');
 const all=[],checks=[],stats={by_board:{l13:0,l202:0},band_shapes:{},held_measured:0,held_passed:0,flip_checks:0,
   precision_resolved_exclusions:0,trace_identical_between_rigs:0,measured_current_resolved:0,max_exact_flip_residual:0,
   max_exact_current_residual:0,pointer_exposures:0};
 const byId=new Map();
 for(const cfg of menu){
  const out=guideTrial(cfg,byFixture.get(cfg.fixture),words,api);
  const r=out.reading;
  checks.push(hash(JSON.stringify(r)));all.push(r);byId.set(cfg.id,r);
  stats.by_board[cfg.board]++;stats.band_shapes[r.band_shape]=(stats.band_shapes[r.band_shape]||0)+1;
  stats.held_measured+=r.held_trials;stats.held_passed+=r.held_passes;stats.flip_checks+=Number(r.independent_flip_check);
  stats.precision_resolved_exclusions+=Number(r.matched_charge_exclusion);
  stats.measured_current_resolved+=Number(r.velocity_inertia!==null);
  stats.pointer_exposures+=cfg.shots*(2+4+1+4+Number(cfg.register==='separate'));
  if(cfg.register==='weak')stats.max_exact_flip_residual=Math.max(stats.max_exact_flip_residual,Math.abs(out.directionFlip-(1-out.gaugeAmplitude**2)));
  for(const c of out.currents){
    const a=out.gaugeAmplitude,pred=a*Math.sin(c.delta)/Math.sqrt(1-(a*Math.cos(c.delta))**2);
    stats.max_exact_current_residual=Math.max(stats.max_exact_current_residual,Math.abs(c.idealVelocity-pred));
  }
  if(cfg.register==='separate'){
    const weak=byId.get(cfg.id.replace(/-separate$/,'-weak'));
    for(const key of ['fit_cos','fit_sin','frequency_gap','held_passes','velocity_inertia','direct_direction_flips']){
      check(weak[key]===r[key],'A matched rig changed the spatial detector record.');
    }
    stats.trace_identical_between_rigs++;
  }
 }
 const ex=['l202-4293383343-guide-p0-1-triple-weak','l202-4293383343-guide-p0-1-triple-separate',
   'l202-4293383343-guide-p0-1-antipode-weak','l202-4293383343-guide-p0-1-six-weak'];
 check(stats.max_exact_current_residual<1e-8,'Local flow differs from the finite dispersion derivative.');
 const data=Buffer.concat(checks),payload=JSON.stringify({schema:1,completed:menu.length,...stats,
  examples:Object.fromEntries(ex.map(k=>[k,byId.get(k)])),inputs:Object.fromEntries(paths.map((p,i)=>[p,hash(blobs[i]).toString('hex')])),
  receipt_sha256:hash(data).toString('hex'),construction:'Finite driven two-way guide; rest frequency is a quasienergy against its compensated clock.'})+'\n';
 const j=new URL('data/guide-campaign.json',root),b=new URL('data/guide-receipts.bin',root);
 if(args[0]==='--run'){await writeFile(j,payload);await writeFile(b,data);}
 else{check(await readFile(j,'utf8')===payload,'Guide summary changed.');check((await readFile(b)).equals(data),'Guide receipt changed.');}
 console.log(JSON.stringify({completed:menu.length,...stats}));
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
