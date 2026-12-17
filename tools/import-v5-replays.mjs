#!/usr/bin/env node
// Regenerate only the World-side bundle from the published v5 OW-04 records.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {job,pin,recover} from '../docs/LSS/v5-world-model.js';
import {checkArchive} from '../docs/LSS/v5-world-release.js';

const names=[
  ['third-observer','The third observer'],
  ['negative-pair','A positive signal on two negatives'],
  ['five-positions','Five positions, two ways out'],
  ['late-turn','A late turn on a neutral background'],
  ['early-turn','An early turn on a neutral background'],
  ['straight-return','Return along a line'],
  ['opposite-end','Launch from the opposite end'],
  ['two-exits','Two closed exits on a negative background'],
  ['three-exits','Three closed exits on a negative background'],
  ['two-directions','Change the launch direction'],
  ['negative-launch','A negative signal in two directions'],
  ['neutral-launch','A neutral signal on two negatives']
];
const folder=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const sky=JSON.parse(readFileSync(new URL('sky.json',folder)));
const source={};
function load(name){
  const data=readFileSync(resolve(process.argv[2]||'../reverse-engineering-reality',
    'model/candidate_laws/reciprocal_seam_v5/openwave/row_04',name));
  source[name]=createHash('sha256').update(data).digest('hex');
  const doc=JSON.parse(data);
  assert.equal(doc.manifest,pin);
  return doc;
}
const sites=load('field_sites.json'), experiments=load('field_forecast.json');
assert.equal(sites.cases.length,names.length);
function pack(c,index){
  const [id,title]=names[index], bank=experiments.cases[index];
  const homes=c.keys.concat(c.ext.keys);
  assert.equal(bank.tag,c.tag);
  function row(s,i){
    const [a,,b]=s.xyz[i], counts=s.t[i];
    const point=recover(a,counts[0],0,0).concat(recover(b,counts[0],0,2)[2]);
    const visits=s===c?s.slots[i].map((order,k)=>order ?
      [homes.indexOf(s.peers[i][k]),order,s.E[i][k]]:null):[];
    return {home:s.keys[i],counts,point,charge:s.q[i],load:s.L[i],visits};
  }
  const records=homes.map((_,i)=>i<c.keys.length?row(c,i):row(c.ext,i-c.keys.length));
  const banks=bank.branches.map(b=>{
    const trials={};
    for(const [key,v] of Object.entries(b.rows)){
      const hits=[...v.early.flat(),...v.held].map(p=>p*experiments.trials);
      assert.ok(hits.every(Number.isInteger));
      trials[key]=hits;
    }
    return {partner:homes.indexOf(b.neighbour),detector:homes.indexOf(b.receiver),trials};
  });
  return {id,title,records,banks,rank:c.ranks[0]};
}
const star={...load('field_span.json'),id:'three-directions',title:'Three directions at observer 0'};
const bend={...load('field_bend.json'),id:'timed-bend',title:'A bend resolved by arrival time'};
const data={campaign:job,manifest:pin,join:sites.join,origins:sites.cohort.all,star,bend,
  panel:sky.panel,source,trials:experiments.trials,seed:experiments.seed,
  early:experiments.early_lists,held:experiments.held_lists,replays:sites.cases.map(pack)};
checkArchive(data,sky);
const file=new URL('replays.json',folder), text=JSON.stringify(data)+'\n';
if(process.argv.includes('--write')) writeFileSync(file,text);
else assert.equal(readFileSync(file,'utf8'),text);
console.log('Verified '+(names.length+2)+' named replays against the research records.');
