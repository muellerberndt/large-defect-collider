// Check catalogue-to-camera identity against the separately constructed native carrier.
import assert from 'node:assert/strict';
import {open,readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {defaultFootprint,replayWindow} from '../docs/LSS/replay-data.js';
import {generateNativeSlice} from '../docs/LSS/native-slice.js';
import {wholeSpherePorts} from '../docs/LSS/whole-sphere.js';
import {catalogueCamera} from '../docs/LSS/player-camera.js';

const [directory,run='level202-r7904'] = process.argv.slice(2);
if (!directory) {
  console.error('node tools/verify-discovery-view.mjs DISCOVERY_ROOT [RUN]\n\nPass the discovery root as a local directory or as its public HTTPS URL, and the registered run (default level202-r7904).');
  process.exit(2);
}
const base = directory.startsWith('https://') ? new URL(directory.replace(/\/?$/,'/')) : pathToFileURL(resolve(directory)+sep);
const http=globalThis.fetch;
globalThis.fetch=async(input,options={})=>{
  const url=new URL(input);
  if(url.protocol!=='file:')return http(url,options);
  const range=options.headers?.Range;
  if(!range)return new Response(await readFile(url));
  const [first,last]=range.slice(6).split('-').map(Number);
  const handle=await open(url);
  try{
    const size=(await handle.stat()).size;
    assert.ok(first>=0&&first<=last&&last<size);
    const bytes=Buffer.alloc(last-first+1), read=await handle.read(bytes,0,bytes.length,first);
    assert.equal(read.bytesRead,bytes.length);
    return new Response(bytes,{status:206,headers:{'Content-Range':`bytes ${first}-${last}/${size}`}});
  }finally{await handle.close();}
};
const screen=new URL('screen-replay/',base);
const id=await defaultFootprint(screen);
const cut=await replayWindow({board:'l202',component_id:id,radius:12,limit:20},{base:screen});
const footprint=cut.rows.find(row=>row.component_id===id);
assert.ok(footprint?.seams.length);
const seam=footprint.seams.find(s=>s.disposition==='third_in_core')??footprint.seams[0];
assert.ok(seam.primary_flux_thirds===-seam.partner_flux_thirds);
const request={board:'l202',run,station_offset:seam.source_offset,storage_row:seam.source_row,partner:seam.partner_offset,radius:8,budget:4096};
const inspected=await generateNativeSlice(request,{base});
const byOffset=new Map(inspected.nodes.map(n=>[n.offset,n]));
const owner=byOffset.get(seam.source_offset);
assert.equal(owner.archiveRow,seam.source_row);
assert.equal(owner.offset,inspected.center);
const absolute=BigInt(owner.address)-BigInt(owner.offset);
const addressed=await generateNativeSlice({...request,station_offset:owner.address,partner:String(absolute+BigInt(seam.partner_offset))},{base});
assert.deepEqual(addressed.edges,inspected.edges);
let checked=0;
for(const local of inspected.nodes){
  assert.equal(new Set(local.mouths).size,3);
  const theoretical=wholeSpherePorts('l202',local.address);
  for(const gate of local.neighbors){
    if(!gate.verified)continue;
    assert.equal(String(absolute+BigInt(gate.offset)),theoretical[gate.slot].offset);
    assert.equal(gate.reverse_slot,theoretical[gate.slot].reverse_slot);
    const neighbor=byOffset.get(gate.offset);
    if(neighbor){
      const facing=neighbor.neighbors.find(p=>p.slot===gate.reverse_slot);
      assert.equal(facing.offset,local.offset);assert.equal(facing.reverse_slot,gate.slot);
      const left=local.electric[gate.slot],right=neighbor.electric[gate.reverse_slot];
      assert.ok(left===-128?right===-128:left===-right);
      checked++;
    }
  }
}
assert.ok(checked>0);
const forming=owner.neighbors.find(p=>p.offset===seam.partner_offset);
assert.equal(owner.electric[forming.slot],seam.primary_flux_thirds);
const partner=byOffset.get(seam.partner_offset);
assert.equal(partner.archiveRow,seam.partner_row);
assert.equal(partner.electric[forming.reverse_slot],seam.partner_flux_thirds);
await assert.rejects(()=>generateNativeSlice({...request,storage_row:seam.source_row+1},{base}),/different owners/);
await assert.rejects(()=>generateNativeSlice({...request,partner:owner.address},{base}),/facing native observer/);
await assert.rejects(()=>replayWindow({board:'l202',component_id:4293383343},{base:screen}),/Invalid component ID/);
const station=await replayWindow({board:'l202',station_offset:owner.address,radius:2,limit:200},{base:screen});
assert.ok(station.rows.some(r=>r.component_id===id));
const camera=await catalogueCamera(new URLSearchParams({board:'l202',id,run,dataBase:base.href}),{});
assert.equal(camera.center,owner.offset);
assert.deepEqual(camera.cells.find(cell=>cell.offset===owner.offset).mouths,owner.mouths);
assert.ok(camera.gateways.some(g=>g.a===owner.offset||g.b===owner.offset));
console.log(JSON.stringify({run,footprint:id,native_address:owner.address,storage_index:owner.archiveRow,
  compared_directed_interior_gateways:checked,source_outward_thirds:seam.primary_flux_thirds,
  facing_outward_thirds:seam.partner_flux_thirds,wrong_row_rejected:true,wrong_partner_rejected:true,
  predecessor_id_rejected:true},null,2));
