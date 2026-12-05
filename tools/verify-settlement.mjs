// The primary settlement replayed from the seed, checked against the archived records of release 20261203-electric-seams-v1.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {nativeRegion,settle} from '../docs/LSS/native-settlement.js';

const data=new URL('../docs/LSS/data/player-electric/',import.meta.url);
// Every gateway word, service rank and home load of both shipped cameras. The Level 202 region
// carries a rim of 96 gateways beyond the camera.
for(const [name,options,owners] of [['birth-level2',{level:2},320],['journal',{level:202,radius:82+96},10210]]){
  const packet=JSON.parse(await readFile(new URL(name+'.json',data))),region=nativeRegion(options),rows=settle(region);
  const at=new Map(Array.from(region.keys,(key,i)=>[key,i]));
  assert.equal(packet.nodes.length,owners);
  let loads=0;
  for(const [offset,,,,,,words,ranks,,arrival] of packet.nodes){
    const i=at.get(offset);
    for(let s=0;s<3;s++){assert.equal(rows.words[3*i+s],words[s],name+' word '+offset+'/'+s);assert.equal(rows.ranks[3*i+s],ranks[s],name+' rank '+offset+'/'+s);}
    if(arrival){assert.equal(rows.home[i],arrival[2]);loads++;}
  }
  if(name==='journal')assert.equal(loads,10189);
}
// The census of complete spheres as their run summaries record it: strict, quiet, abstained, highest rank.
const census={1:[80,3,102,15,38],4:[5120,218,6571,891,55],8:[1310720,56001,1671512,238567,67]};
if(process.argv.includes('--deep')){census[10]=[20971520,899851,26748911,3808518,69];census['202/3096']=[14382469,615378,18337553,2613805,74];}
for(const [name,expected] of Object.entries(census)){
  const [level,radius]=name.split('/').map(Number),region=nativeRegion({level,radius}),rows=settle(region);
  assert.deepEqual([region.owners,rows.strict,rows.quiet,rows.abstained,rows.maxDepth],expected,'level '+name);
  // Every strict service turns a double and a vacancy into two singles, and nothing else changes a load.
  const count=values=>{const t=[0,0,0];for(const x of values)t[x]++;return t;},before=count(rows.home),after=count(rows.load);
  assert.deepEqual(after,[before[0]-rows.strict,before[1]+2*rows.strict,before[2]-rows.strict]);
  assert.equal(rows.formed.reduce((n,x)=>n+(x===2),0),2*rows.strict);
}
// A region with a rim of 96 gateways holds the records of a larger region on its interior.
{
  const small=nativeRegion({level:202,radius:40+96}),large=nativeRegion({level:202,radius:40+200}),a=settle(small),b=settle(large);
  let compared=0;
  for(let i=0;i<small.owners;i++){
    if(small.ring[i]>40)continue;
    const j=large.find(small.keys[i]);
    for(let s=0;s<3;s++){assert.equal(a.words[3*i+s],b.words[3*j+s]);assert.equal(a.ranks[3*i+s],b.ranks[3*j+s]);}
    assert.deepEqual([a.load[i],a.formed[i],a.partner[i]],[b.load[j],b.formed[j],b.partner[j]]);compared++;
  }
  assert.equal(compared,1+1.5*40*41);
}
// The headless census prints the same counts.
{
  const tool=fileURLToPath(new URL('settle.mjs',import.meta.url)),run=spawnSync(process.execPath,[tool,'--level','4'],{encoding:'utf8'}),out=JSON.parse(run.stdout);
  assert.deepEqual([out.owners,out.strict,out.quiet,out.abstained,out.highest_rank,out.gateways,out.gateways_served],[5120,218,6571,891,55,7680,6789]);
  assert.equal(spawnSync(process.execPath,[tool,'--help'],{encoding:'utf8'}).status,0);
  assert.equal(spawnSync(process.execPath,[tool,'--level','14'],{encoding:'utf8'}).status,1);
  // A centre outside the chart is refused. A rim owner beside the border of the chart has a gateway with no peer.
  const outside=spawnSync(process.execPath,[tool,'--level','202','--radius','2','--center','99999999999'],{encoding:'utf8'});
  assert.equal(outside.status,1);assert.match(outside.stderr,/outside the registered Level 202 chart/);
  const border=nativeRegion({level:202,radius:1,center:101849475}),settled=settle(border);
  assert.equal(border.owners,4);assert.ok(Array.from(border.peers).includes(-1));
  assert.equal(settled.gateways,3);assert.equal(settled.served+settled.abstained,3);
}
console.log('Verified the primary settlement from the seed against the archived gateway records and run summaries.');
