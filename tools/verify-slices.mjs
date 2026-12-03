// Cross-check a measured cut against an independently generated full-sphere neighborhood.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {generateNativeSlice,fullSphereAddress} from '../docs/LSS/native-slice.js';
import {sphereAddress} from '../docs/LSS/sphere-geometry.js';
import {wholeSpherePorts} from '../docs/LSS/whole-sphere.js';

const original=globalThis.fetch;
globalThis.fetch=async (r,opts)=>{
  const u=new URL(r);
  if(u.protocol!=='file:')return original(r,opts);
  return new Response(await readFile(fileURLToPath(u)));
};
for(const [board,station] of [['l13',573049],['l202',1431127786]]){
  const archive=await generateNativeSlice({board,station_offset:station,radius:8,budget:4096});
  const source=sphereAddress(board,station),base=BigInt(source.address)-BigInt(station);
  const geometry=await generateNativeSlice({board,mode:'geometry',address:source.address,radius:8,budget:4096});
  assert.equal(archive.nodes.length,109);assert.equal(geometry.edges.length,144);
  assert.equal(geometry.path[0],geometry.path.at(-1));assert.equal(new Set(geometry.path).size,geometry.path.length-1);
  const byAddr=new Map(geometry.nodes.map(n=>[n.offset,n]));
  for(const node of archive.nodes){
    const twin=byAddr.get(String(base+BigInt(node.offset)));assert.ok(twin);
    assert.equal(twin.initial_load,null);
    for(const port of node.neighbors){
      assert.equal(twin.neighbors[port.slot].offset,String(base+BigInt(port.offset)));
      assert.equal(twin.neighbors[port.slot].reverse_slot,port.reverse_slot);
    }
    if(node.offset!==station) {
      const chord=Math.hypot(...node.tangent)*archive.geometry.local_scale;
      const other=Math.hypot(...twin.tangent)*geometry.geometry.local_scale;
      assert.ok(Math.abs(other/chord-1)<1e-9);
      assert.ok(twin.tangent[2]<0);
    }
  }
  const level=board==='l13'?13:202,width=1n<<BigInt(2*level);
  for(let root=0;root<20;root++)for(const suffix of [0n,width/3n,width-1n]){
    const key=String(BigInt(root)*width+suffix);
    const position=fullSphereAddress(board,key);
    assert.equal(position.root_face,root);assert.equal(position.child_digits.length,level);
    assert.ok(Math.abs(Math.hypot(...position.world)-1)<2e-15);
    for(const port of wholeSpherePorts(board,key)){
      const back=wholeSpherePorts(board,port.offset)[port.reverse_slot];
      assert.equal(back.offset,key);assert.equal(back.reverse_slot,port.slot);
    }
  }
  const capped=await generateNativeSlice({board,mode:'geometry',address:'0',radius:3000,budget:256});
  assert.ok(capped.path.length>2);assert.equal(capped.stop_reason,'station_budget');
  assert.ok(capped.unused_budget<capped.next_ring_nodes);
  assert.equal(capped.path.length,6); // Loop through the five cells incident to a root vertex.
  const last=(20n*width-1n).toString();
  const one=await generateNativeSlice({board,mode:'geometry',address:last,radius:0,budget:1});
  assert.equal(one.path.length,0);assert.equal(one.nodes[0].offset,last);
  await assert.rejects(()=>generateNativeSlice({board,mode:'geometry',address:String(20n*width)}));
}
const border=await generateNativeSlice({board:'l13',station_offset:0,radius:8,budget:4096});
assert.equal(border.stop_reason,'archive_boundary');assert.equal(border.completed_radius,0);assert.ok(border.coverage.open_ports);
console.log('Verified archive/geometry adjacency, root-face crossings, curvature, budget and coverage bounds on both spheres.');
