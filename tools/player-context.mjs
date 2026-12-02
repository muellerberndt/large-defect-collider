// Rebuild the two wide native cuts for the player. Level 13 reads the same five
// authenticated material shards as the central boundary assay. Level 202 uses
// the public wiring tiles and measured material mouth chart.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {inflateSync,gzipSync} from 'node:zlib';
import {generateNativeSlice} from '../docs/LSS/native-slice.js';
import {loadMaterialPortChart} from '../docs/LSS/material-ports.js';
const data = new URL('../docs/LSS/data/',import.meta.url);
const radius = 104;
const hash = bytes=>createHash('sha256').update(bytes).digest('hex');
const load = globalThis.fetch;
globalThis.fetch = async(url,opts) => new URL(url).protocol==='file:' ? new Response(await readFile(new URL(url))) : load(url,opts);
const target = new URL('player-context/',data);
const localShards = process.argv[2];
if(!localShards) throw Error('Pass a directory for the verified Level 13 material shards.');
const verify=process.argv.includes('--verify');
async function deliver(name,contents){
  const destination=new URL(name,target);
  if(verify)assert.deepEqual(await readFile(destination),Buffer.from(contents),'Registered context differs: '+name);
  else await writeFile(destination,contents);
}
await mkdir(target,{recursive:true});await mkdir(localShards,{recursive:true});

async function material13() {
  const cert = JSON.parse(await readFile(new URL('volume-boundary-l13-complete.json',data))).source;
  const sourceUrl=new URL('../manifest.json',Object.values(cert.shards)[0].url);
  async function cached(name,url,digest) {
    const file=resolve(localShards,name);let raw;
    try {raw=await readFile(file);} catch(error) {
      if(error.code!=='ENOENT') throw error;
      const response=await fetch(url);if(!response.ok)throw Error('Material download failed '+url);
      raw=Buffer.from(await response.arrayBuffer());assert.equal(hash(raw),digest);
      await writeFile(file,raw);
    }
    assert.equal(hash(raw),digest);return raw;
  }
  const manifest = JSON.parse(await cached('manifest.json',sourceUrl,cert.manifest_sha256));
  const patch=await generateNativeSlice({board:'l13',mode:'geometry',address:'0',radius,budget:20000});
  const byShard=new Map();
  for(const node of patch.nodes){
    node.offset=Number(node.offset);
    const index=Math.floor(node.offset/1048576);
    if(!byShard.has(index))byShard.set(index,[]);
    byShard.get(index).push(node);
  }
  const byOffset=new Map(patch.nodes.map(n=>[n.offset,n]));
  for(const [id,group] of byShard){
    const spec=manifest.shards[id], name=spec.path.split('/').at(-1), src=cert.shards[name];
    assert.equal(src.sha256,spec.sha256);
    const raw=await cached(name,src.url,src.sha256);
    assert.equal(raw.subarray(0,8).toString(),'JLAWFRM1');
    const rowWidth=raw.readUInt16LE(12),blockRows=raw.readUInt32LE(14),count=raw.readUInt32LE(18);
    assert.equal(rowWidth,70);assert.equal(count,spec.count);assert.equal(raw.readUInt16LE(10),48);
    const blocks=new Map();
    for(const node of group){
      const key=node.offset-spec.first,block=Math.floor(key/blockRows);
      const start=raw.readUInt32LE(26+8*block);
      const end=block+1<Math.ceil(count/blockRows)?raw.readUInt32LE(26+8*(block+1)):raw.length;
      if(!blocks.has(block))blocks.set(block,inflateSync(raw.subarray(start,end)));
      const bytes=blocks.get(block),i=(key%blockRows)*rowWidth;
      assert.equal(bytes.readUInt32BE(i),node.offset);
      const peers=[0,1,2].map(slot=>bytes.readUInt32BE(i+4+4*slot));
      assert.deepEqual(node.neighbors.map(n=>Number(n.offset)),peers);
      node.mouths=[...bytes.subarray(i+16,i+19)];
      node.remoteMouths=[...bytes.subarray(i+19,i+22)];
      node.initial_load=bytes[i+22];node.settled_load=bytes[i+23];
      assert.equal(bytes[i+22+47],1);node.coverage='core';
      node.neighbors.forEach((n,slot)=>{
        n.offset=peers[slot];n.service_rank=bytes.readUInt16LE(i+22+8+2*slot)||null;
        n.service_receipt=bytes[i+22+4+slot];
        n.enrolled=!!(bytes[i+22+7]&(1<<slot));
      });
    }
  }
  for(const n of patch.nodes) for(const p of n.neighbors) {
    const other=byOffset.get(p.offset);
    if(other)assert.equal(n.remoteMouths[p.slot],other.mouths[p.reverse_slot]);
  }
  return {nodes:patch.nodes,geometry:patch.geometry,center:0,provenance:cert};
}
async function material202(){
  const patch=await generateNativeSlice({board:'l202',station_offset:1597151118,radius,budget:20000});
  assert.equal(patch.completed_radius,radius);
  const mouths=await loadMaterialPortChart('l202');
  for(const n of patch.nodes){n.mouths=mouths(n);assert.ok(n.mouths);}
  return {...patch,provenance:{
    wiringManifestSHA256:hash(await readFile(new URL('native-wiring/manifest.json',data))),
    materialPortChartSHA256:hash(await readFile(new URL('material-ports.json',data))),
  }};
}
function encode(board,patch){
  const nodes=patch.nodes.sort((a,b)=>a.ring-b.ring || a.offset-b.offset);
  const byOffset=new Map(nodes.map((node,i)=>[node.offset,i]));
  const gates=[];
  let strict=0, services=0, open=0;
  for(const [i,node] of nodes.entries())for(const local of node.neighbors){
    const j=byOffset.get(local.offset);
    if(j===undefined){open++;continue;}
    if(i>=j)continue;
    const other=nodes[j], back=other.neighbors[local.reverse_slot];
    assert.ok(local.verified&&back.verified);
    assert.equal(back.offset,node.offset);assert.equal(back.reverse_slot,local.slot);
    assert.equal(local.service_rank,back.service_rank);
    const rank=local.service_rank, a=local.service_receipt,b=back.service_receipt;
    if(rank!=null){
      assert.ok(local.enrolled&&back.enrolled&&a!=null&&b!=null);
      assert.equal((a&240)|(a&3)<<2|(a>>2&3),b);
      services++;if(a>>4===1)strict++;
    }
    gates.push([i,j,local.slot,local.reverse_slot,rank,a,b]);
  }
  assert.equal(open+gates.length*2,3*nodes.length);
  assert.ok(nodes.length>=10000 && nodes.length<65536);
  const nbytes=26, ebytes=9,buf=Buffer.alloc(16+nodes.length*nbytes+gates.length*ebytes);
  buf.write('LDC1');buf.writeUInt32LE(nodes.length,4);buf.writeUInt32LE(gates.length,8);buf.writeUInt32LE(patch.center,12);
  let at=16;
  for(const n of nodes){
    assert.ok(n.mouths.every(p=>Number.isInteger(p)&&p>=0&&p<12));
    assert.ok([n.initial_load,n.settled_load].every(v=>Number.isInteger(v)&&v>=0&&v<=2));
    buf.writeUInt32LE(n.offset,at);buf.writeUInt16LE(n.ring,at+4);
    buf.writeUInt16LE(n.mouths[0]+16*n.mouths[1]+256*n.mouths[2],at+6);
    buf[at+8]=n.initial_load+4*n.settled_load;buf[at+9]=n.coverage==='core'?1:0;
    buf.writeDoubleLE(n.tangent[0],at+10);buf.writeDoubleLE(n.tangent[1],at+18);at+=nbytes;
  }
  for(const [i,j,s,t,r,a,b] of gates){
    buf.writeUInt16LE(i,at);buf.writeUInt16LE(j,at+2);buf[at+4]=s+4*t;buf.writeUInt16LE(r??0,at+5);
    buf[at+7]=a??255;buf[at+8]=b??255;at+=ebytes;
  }
  assert.equal(at,buf.length);
  const packed=gzipSync(buf,{level:9});
  return {packed,entry:{file:board+'.bin.gz',sha256:hash(buf),packedSHA256:hash(packed),
    cells:nodes.length,gateways:gates.length,openPorts:open,rankedServices:services,strictServices:strict,center:patch.center,
    radius,geometry:patch.geometry,provenance:patch.provenance}};
}
const manifest={version:1,boards:{}};
for(const [board,provider] of [['l202',material202],['l13',material13]]){
  const {entry,packed}=encode(board,await provider());
  await deliver(entry.file,packed);
  manifest.boards[board]=entry;
  console.log(board,entry.cells+' observers, '+entry.gateways+' reciprocal gateways, '+packed.length+' compressed bytes');
}
const bytes=JSON.stringify(manifest,null,2)+'\n';
await deliver('manifest.json',bytes);
console.log('manifest',hash(bytes));
