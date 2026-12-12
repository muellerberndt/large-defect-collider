#!/usr/bin/env node
/** Stream one row per complete footprint from a reviewed cut. */
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {readOptions} from './options.mjs';
import {registeredCuts} from '../docs/LSS/discovery-source.js';
import {decode,readingColumns,readingValues,verifyProfile} from '../docs/LSS/formation-profiles.js';
const {values:{run,help}}=readOptions({options:{run:{type:'string'},help:{type:'boolean'}}});
if(help || !registeredCuts.includes(run)){
  const usage='node tools/formation-csv.mjs --run level202-r7904 > footprints.csv\n'+
    'Select one of '+registeredCuts.join(', ')+'. The run manifest SHA-256 goes to stderr.\n'+
    'U measures electric energy on forming seams. A blank whole_rest_mass means unmeasured.';
  if(help) console.log(usage); else console.error(usage);
  process.exit(help?0:2);
}
const read=file=>readFileSync(new URL('../docs/LSS/data/profiles/'+file,import.meta.url));
const p=await verifyProfile(run,read(run+'.json'));
const {ids,group}=await decode(p,read(p.index.file));
console.error(run,p.native_manifest_sha256,p.footprints,'complete footprints');
const suffix=p.groups.map(g=>','+readingValues(g).join(',')+'\r\n');
let chunk=['run','component_id',...readingColumns].join(',')+'\r\n';
for(let i=0;i<ids.length;i++){
  chunk+=run+','+ids[i]+suffix[group[i]];
  if(chunk.length>=65536){
    if(!process.stdout.write(chunk)) await once(process.stdout,'drain');
    chunk='';
  }
}
process.stdout.write(chunk);
