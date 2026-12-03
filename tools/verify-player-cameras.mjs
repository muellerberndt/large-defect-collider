import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {decodeCamera,fitCamera,arrivals,repairs} from '../docs/LSS/player-camera.js';
import {catalogueCameraParams} from '../docs/LSS/catalogue-camera-link.js';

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
    assert.equal(journal.central.at(-1).count,126);
    assert.equal(journal.central[0].count,1);
    assert.ok(repairs(close).tracks.length);
  }
  if(name==='birth-level2'){
    const born=camera.gateways.find(g=>g.a===122&&g.b===125);
    assert.ok(born.strict);assert.equal(born.outward,3);
  }
  const position=packet.nodes.findIndex(n=>n[4].every(peer=>peer!=null));
  const changed=structuredClone(packet);
  changed.nodes[position][8][0]=17;
  assert.throws(()=>decodeCamera(changed),/electric comparison|charge budget/);
  console.log(name+': '+receipt.owners+' native owners, '+receipt.interior_gateways+' authenticated gateways');
}
const route=catalogueCameraParams({board:'l202',component_id:7,anchor_offset:21,anchor_address:'123456789012345678921',row_index:5000},
  {run:'level202-r7904',seams:[{first_offset:21,second_offset:20,second_address:'123456789012345678920'}]});
assert.deepEqual(route,{run:'level202-r7904',board:'l202',station:'123456789012345678921',row:'5000',partner:'123456789012345678920',id:'7'});
