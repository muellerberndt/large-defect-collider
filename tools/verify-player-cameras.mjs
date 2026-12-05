import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {decodeCamera,fitCamera,arrivals,repairs} from '../docs/LSS/player-camera.js';
import {catalogueCameraParams} from '../docs/LSS/catalogue-camera-link.js';
import {loadMaterialPortChart} from '../docs/LSS/material-ports.js';

const base=new URL('../docs/LSS/data/player-electric/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',base)));
for(const [name,receipt] of Object.entries(manifest.cameras)){
  const bytes=await readFile(new URL(name+'.json',base));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),receipt.sha256);
  const packet=JSON.parse(bytes);
  const camera=decodeCamera(packet);
  assert.equal(camera.cells.length,receipt.owners);
  assert.equal(camera.gateways.length,receipt.interior_gateways);
  const counts=[null,-3,0,3].map(value=>camera.gateways.filter(g=>g.outward===value).length);
  for(const count of counts)assert.ok(count>0);
  if(name==='journal'){
    camera.aperture=new Set(manifest.central_aperture);
    const close=fitCamera(camera),journal=arrivals(close);
    assert.equal(close.cells.length,126);assert.equal(close.gateways.length,173);
    // The replay of first receipts ends at the last version for which the cut holds every origin. Its counts are
    // those of the release journal: the close cut through version 8, the wide cut through version 82.
    assert.deepEqual([journal.last,journal.native.length,journal.central.at(-1).count],[8,9,86]);
    assert.equal(journal.central[0].count,1);
    const wide=arrivals(fitCamera(camera,82));
    assert.deepEqual([wide.last,wide.central.at(-1).count],[82,9510]);
    assert.deepEqual(wide.native.slice(0,13).map(f=>f.activeOffsets.length),[1,3,5,6,5,9,15,19,23,24,24,28,32]);
    assert.deepEqual(journal.native.map(f=>f.activeOffsets.length),wide.native.slice(0,9).map(f=>f.activeOffsets.length));
    assert.ok(repairs(close).tracks.length);
  }
  if(name==='birth-level2'){
    const born=camera.gateways.find(g=>g.a===122&&g.b===125);
    assert.ok(born.strict);assert.equal(born.outward,3);
  }
  // Every altered packet below is one the release producer cannot write. The decoder must refuse each.
  const at=new Map(packet.nodes.map((n,i)=>[n[0],i])),full=n=>n[4].every(p=>p!=null&&at.has(p));
  const seam=(status,free)=>{
    for(const n of packet.nodes)if(full(n))for(let s=0;s<3;s++){
      const peer=packet.nodes[at.get(n[4][s])];
      if(full(peer)&&n[6][s]>>4===status&&(!free||n[8][7]===-128&&peer[8][7]===-128))return [n[0],s,peer[0],n[5][s]];
    }
  };
  const quiet=seam(0,true),abstained=seam(3),strict=seam(1,true),bookedOwner=packet.nodes.find(n=>n[8][7]!==-128&&full(n))[0];
  const refuses=(label,change,message)=>{
    const altered=structuredClone(packet),node=offset=>altered.nodes[at.get(offset)];
    change(altered,node);
    assert.throws(()=>decodeCamera(altered),message,name+': '+label);
  };
  const [qa,qs,qb,qt]=quiet,[aa,as,ab,at2]=abstained,[sa,ss,sb,st]=strict;
  refuses('one-sided reading',(p,node)=>{node(qa)[8][qs]=17;},/strict or quiet service/);
  refuses('reading on a quiet gateway with both initial charges erased',(p,node)=>{node(qa)[8][5]=node(qb)[8][5]=-128;node(qa)[8][qs]=3;node(qb)[8][qt]=-3;},/charge reading/);
  refuses('both charges erased',(p,node)=>{node(qa)[8][5]=node(qa)[8][6]=-128;},/charge reading/);
  refuses('balanced transfer on a quiet gateway',(p,node)=>{node(qa)[8][qs]=3;node(qb)[8][qt]=-3;node(qa)[8][6]+=3;node(qb)[8][6]-=3;},/charge reading|strict or quiet service/);
  refuses('zero reading on an abstained gateway',(p,node)=>{node(aa)[8][as]=0;node(ab)[8][at2]=0;},/service receipt/);
  refuses('strict reading erased with the charge restored',(p,node)=>{const f=node(sa)[8][ss];node(sa)[8][ss]=node(sb)[8][st]=-128;node(sa)[8][6]-=f;node(sb)[8][6]+=f;},/service receipt/);
  refuses('uncalibrated balanced transfer',(p,node)=>{node(qa)[8][qs]=77;node(qb)[8][qt]=-77;node(qa)[8][6]+=77;node(qb)[8][6]-=77;},/charge reading/);
  refuses('strict status without a double and a vacancy',(p,node)=>{node(qa)[6][qs]=node(qa)[6][qs]&15|16;node(qb)[6][qt]=node(qb)[6][qt]&15|16;},/strict or quiet service/);
  refuses('undefined status',(p,node)=>{node(qa)[6][qs]=node(qa)[6][qs]&15|32;node(qb)[6][qt]=node(qb)[6][qt]&15|32;},/strict or quiet service/);
  refuses('booked slot outside the cell',(p,node)=>{node(qa)[8][7]=7;node(qa)[8][3]=5;node(qa)[8][4]=9;},/booked transfer/);
  refuses('booked readings without a booked slot',(p,node)=>{node(qa)[8][3]=5;node(qa)[8][4]=9;},/booked transfer/);
  refuses('duplicated owner row',p=>{p.nodes.splice(5,0,structuredClone(p.nodes[5]));},/two rows/);
  refuses('one-sided rank',(p,node)=>{node(qa)[7][qs]+=1;},/service receipts/);
  refuses('one-sided receipt',(p,node)=>{node(qa)[6][qs]^=1;},/service receipts/);
  refuses('changed reverse slot',(p,node)=>{node(qa)[5][qs]=(node(qa)[5][qs]+1)%3;},/geometry/);
  refuses('changed peer',(p,node)=>{node(qa)[4][qs]=node(qa)[4][(qs+1)%3];},/geometry/);
  refuses('one-sided booked reading',(p,node)=>{node(bookedOwner)[8][3]+=1;},/booked transfer/);
  refuses('served gateway with rank zero',(p,node)=>{node(qa)[7][qs]=node(qb)[7][qt]=0;},/service receipt/);
  refuses('second strict write at one owner',(p,node)=>{
    const n=p.nodes.find(n=>full(n)&&[0,1,2].some(s=>n[6][s]>>4===1)&&[0,1,2].some(s=>n[6][s]>>4===0&&full(node(n[4][s])))),s=[0,1,2].find(s=>n[6][s]>>4===0&&full(node(n[4][s])));
    const peer=node(n[4][s]),t=n[5][s];n[6][s]=n[6][s]&15|16;peer[6][t]=peer[6][t]&15|16;},/strict or quiet service/);
  refuses('centre without a row',p=>{p.center=99999;},/centre/);
  refuses('named peer without a row',p=>{p.nodes=p.nodes.filter(n=>n[0]!==qb);},/peer row/);
  if(packet.run==='level2')refuses('complete sphere with an open gateway',p=>{p.nodes=p.nodes.filter(n=>n[0]!==qb);for(const n of p.nodes)n[4]=n[4].map(x=>x===qb?null:x);},/peer row/);
  else{
    // The live camera has no file digest. Its port labels are compared with the pinned port chart.
    const chart=await loadMaterialPortChart('l202',{base:new URL('../docs/LSS/data/',import.meta.url)});
    assert.equal(decodeCamera(packet,{ports:chart}).cells.length,receipt.owners);
    const relabelled=structuredClone(packet);relabelled.nodes[at.get(qa)][3]=[0,1,2];
    assert.doesNotThrow(()=>decodeCamera(relabelled));
    assert.throws(()=>decodeCamera(relabelled,{ports:chart}),/material ports/);
  }
  console.log(name+': '+receipt.owners+' native owners, '+receipt.interior_gateways+' authenticated gateways');
}
const route=catalogueCameraParams({board:'l202',component_id:7,anchor_offset:21,anchor_address:'123456789012345678921',row_index:5000},
  {run:'level202-r7904',seams:[{first_offset:21,second_offset:20,second_address:'123456789012345678920'}]});
assert.deepEqual(route,{run:'level202-r7904',board:'l202',station:'123456789012345678921',row:'5000',partner:'123456789012345678920',id:'7'});
