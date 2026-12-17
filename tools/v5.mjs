#!/usr/bin/env node
// The browser's sharp v5 primary, headless. No earlier-law terminal readings.
import {readFile} from 'node:fs/promises';
import {takeLaw} from './laws.mjs';
import {law,repair,simulate} from '../docs/LSS/v5-kernel.js';
import {sphere,cone,centre,sphereSeed,siteSeed,checkCampaign} from '../docs/LSS/v5-contacts.js';

const argv=process.argv.slice(2);
takeLaw(argv,{runs:[law],tool:'node tools/v5.mjs'});
const HELP='The reciprocal seam law · one ordered pass\n'+
'  node tools/v5.mjs repair LEFT RIGHT [FIELD]\n'+
'  node tools/v5.mjs simulate INPUT.json\n'+
'  node tools/v5.mjs census\n'+
'  node tools/v5.mjs contact GROUP ORDINAL\n'+
'  node tools/v5.mjs examples\n'+
'  node tools/v5.mjs formation ORDINAL\n'+
'  node tools/v5.mjs receiver NATIVE_KEY\n'+
'  node tools/v5.mjs release pair|triple\n'+
'  node tools/v5.mjs sphere LEVEL [--seed N] [--shot N]\n'+
'  node tools/v5.mjs cone [NATIVE_KEY ...] [--seed N] [--shot N]\n\n'+
'All commands accept --json and --law v5. Stock labels are 0..6. The signed field uses e/3.\n'+
'INPUT.json supplies labels, ordered enrolled pairs and optional links, native keys, seed and shot.\n'+
'Levels 1..4 use the complete enrolled sphere. Level 202 cones default to observer 0.\n'+
'Only the selected targets have complete terminal histories in the cone.';
function option(name){
  const i=argv.indexOf(name);
  if(i<0)return;
  const value=argv[i+1];
  if(!/^\d+$/.test(value)||BigInt(value)>=1n<<64n||argv.lastIndexOf(name)!==i)
    throw Error('Provide one unsigned 64-bit value for '+name);
  argv.splice(i,2);
  return value;
}
async function run(){
  const json=argv.includes('--json');
  if(json)argv.splice(argv.indexOf('--json'),1);
  if(!argv.length||argv.includes('--help')||argv.includes('-h'))return console.log(HELP);
  const seed=option('--seed'),shot=option('--shot'),cmd=argv.shift();
  if(argv.some(a=>a.startsWith('--')))throw Error('Unknown option. See --help.');
  if((seed!=null||shot!=null)&&!['sphere','cone'].includes(cmd))throw Error('Give the seed and shot inside the simulation file.');
  let out;
  if(cmd==='repair'&&(argv.length===2||argv.length===3)){
    if(!argv.every(x=>/^-?\d+$/.test(x)))throw Error('Use integer labels and an optional integer field.');
    const [left,right,field=0]=argv.map(Number);
    out={law,left,right,field,terms:repair(left,right,field)};
  }else if(cmd==='simulate'&&argv.length===1){
    const p=JSON.parse(await readFile(argv[0],'utf8'));
    if(p.law!=null&&p.law!==law)throw Error('Input names a different law.');
    out=simulate(p.labels,p.pairs,p);
  }else if(cmd==='sphere'&&argv.length===1){
    const geometry=JSON.parse(await readFile(new URL('../docs/LSS/data/reciprocal_seam_v5/ports.json',import.meta.url),'utf8'));
    out=sphere(geometry,Number(argv[0]),seed??sphereSeed,shot??0);
  }else if(cmd==='release'&&argv.length===1&&['pair','triple'].includes(argv[0])){
    const {release}=await import('../docs/LSS/v5-release.js');
    out={law,level:1,prepared:release(argv[0])};
  }else if((['census','examples'].includes(cmd)&&argv.length===0)||(cmd==='contact'&&argv.length===2)||(['formation','receiver'].includes(cmd)&&argv.length===1)){
    const catalogue=checkCampaign(JSON.parse(await readFile(new URL('../docs/LSS/data/reciprocal_seam_v5/catalogue.json',import.meta.url),'utf8')));
    const {campaign,run,manifest_sha256,directory,formations,summary}=catalogue;
    out={law,campaign,run,seed:catalogue.seed,shot:catalogue.shot,manifest_sha256};
    if(cmd==='census')Object.assign(out,{summary,directory,formations});
    if(cmd==='examples')Object.assign(out,{selection:catalogue.record_selection,records:catalogue.records});
    if(cmd==='receiver'){
      const {readOwner}=await import('../docs/LSS/v5-owner.js');
      if(!/^\d+$/.test(argv[0]))throw Error('Use a decimal receiver key.');
      const table=await readFile(new URL('../docs/LSS/data/reciprocal_seam_v5/pages.u32',import.meta.url));
      out.receiver=await readOwner(catalogue,Number(argv[0]),table.buffer.slice(table.byteOffset,table.byteOffset+table.byteLength));
    }
    if(cmd==='formation'){
      const {readFormation}=await import('../docs/LSS/v5-formations.js');
      if(!/^[1-9]\d*$/.test(argv[0]))throw Error('Use a positive 1-based ordinal.');
      const ordinal=Number(argv[0]);
      const formation=await readFormation(catalogue,ordinal);
      Object.assign(out,{ordinal,formation});
    }
    if(cmd==='contact'){
      const {readContact}=await import('../docs/LSS/v5-directory.js');
      if(!/^[1-9]\d*$/.test(argv[1]))throw Error('Use a positive 1-based ordinal.');
      const ordinal=Number(argv[1]),group=argv[0];
      const contact=await readContact(catalogue,group,ordinal);
      Object.assign(out,{group,ordinal,contact});
    }
  }else if(cmd==='cone'){
    if(argv.some(x=>!/^\d+$/.test(x)))throw Error('Use native decimal keys.');
    const targets=argv.length?argv.map(Number):[centre];
    if(new Set(targets).size!==targets.length)throw Error('Duplicate target.');
    const data=cone(targets,seed??siteSeed,shot??0);
    const terminal=targets.map(key=>({key,label:data.final[data.keys.indexOf(key)]}));
    out={law,level:202,seed:data.seed,shot:data.shot,targets,terminal,
      scope:'Only target endpoints are complete. Records are in Book order.',
      records:data.records.map(({residual_strict,...r})=>r)};
  }else throw Error(HELP);
  if(json)console.log(JSON.stringify(out));
  else if(out.summary)console.log(law,'· one primary pass\n'+JSON.stringify(out.summary,null,2));
  else console.log(JSON.stringify(out,null,2));
}
run().catch(error=>{console.error(error.message);process.exitCode=2;});
