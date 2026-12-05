/** The live archive camera, read through a local stand-in for the archive that serves the shipped journal cut. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {archiveCamera,nativeCameraAddress} from '../docs/LSS/player-archive-camera.js';
import {decodeCamera} from '../docs/LSS/player-camera.js';

// The stand-in stores the owners of the shipped journal camera in key order, in the seven material objects and
// the address index of a published Level 202 run. It answers byte-range requests as the archive does.
const packet=JSON.parse(await readFile(new URL('../docs/LSS/data/player-electric/journal.json',import.meta.url)));
const run=packet.run,rows=[...packet.nodes].sort((a,b)=>a[0]-b[0]),id=new Map(rows.map((n,i)=>[n[0],i])),perPage=512,outside=0xffffffff;
const widths={'keys.u64':8,'neighbors.u32':12,'reverse.u8':3,'ports.u8':3,'rows.u8':48,'electric.i8':8,'core-mask.u8':1};
function objects(change=()=>{}){
  const data=Object.fromEntries(Object.entries(widths).map(([name,width])=>[name,new DataView(new ArrayBuffer(width*rows.length))]));
  rows.forEach((n,i)=>{
    data['keys.u64'].setBigUint64(8*i,BigInt(n[0]),true);
    data['core-mask.u8'].setUint8(i,1);
    for(let s=0;s<3;s++){
      data['neighbors.u32'].setUint32(12*i+4*s,n[4][s]==null?outside:id.get(n[4][s]),true);
      data['reverse.u8'].setUint8(3*i+s,n[5][s]);
      data['ports.u8'].setUint8(3*i+s,n[3][s]);
      data['rows.u8'].setUint8(48*i+4+s,n[6][s]);
      data['rows.u8'].setUint16(48*i+8+2*s,n[7][s],true);
    }
    n[8].forEach((value,k)=>data['electric.i8'].setInt8(8*i+k,value));
  });
  change(data);
  return data;
}
const index={key_offset_base:packet.key_offset_base,owners:rows.length,owners_per_page:perPage,
  first_keys_by_page:Array.from({length:Math.ceil(rows.length/perPage)},(_,p)=>String(rows[p*perPage][0]))};
const requested=[];
// `answer` lets a control change one response: its status, its Content-Range header or its length.
function archive({data=objects(),register=index,answer=x=>x}={}){
  return async (url,options={})=>{
    const path=new URL(url).pathname;
    requested.push(path);
    if(path.endsWith('/api/'+run+'/material-index.json'))return {ok:true,status:200,json:async()=>structuredClone(register)};
    const name=path.split('/').at(-1),view=data[name],match=/^bytes=(\d+)-(\d+)$/.exec(options.headers?.Range??'');
    assert.ok(view&&match&&path.endsWith('/'+run+'/material/'+name),'Unexpected request '+path);
    const [first,last]=match.slice(1).map(Number);
    const reply=answer({name,status:206,range:'bytes '+first+'-'+last+'/'+view.byteLength,body:view.buffer.slice(first,last+1)});
    return {ok:reply.status<300,status:reply.status,headers:{get:h=>h==='Content-Range'?reply.range:null},arrayBuffer:async()=>reply.body};
  };
}
const base=new URL('https://archive.invalid/observations/'),centre=packet.center,full=decodeCamera(packet);
const open=options=>archiveCamera(run,centre,{base,load:archive(),...options});

// A camera of radius 6 around the centre holds the owners within six gateways, each with the records of the
// shipped file, and the gateways between them.
const camera=await open({radius:6}),within=new Map(packet.nodes.filter(n=>n[1]<=6).map(n=>[n[0],n]));
assert.equal(camera.cells.length,within.size);
assert.equal(camera.cells.length,1+3*(6*7/2));
assert.deepEqual([camera.run,camera.release,camera.center,camera.clippedOwners,camera.target],[run,packet.release,centre,0,null]);
for(const cell of camera.cells){
  const n=within.get(cell.offset);
  assert.deepEqual([cell.ring,cell.archiveRow,cell.mouths,cell.electric],[n[1],id.get(n[0]),n[3],n[8]]);
  assert.deepEqual(cell.neighbors.map(p=>p.service_receipt),n[6]);
}
const key=g=>g.a+'/'+g.b,seen=new Map(full.gateways.filter(g=>within.has(g.a)&&within.has(g.b)).map(g=>[key(g),g]));
assert.equal(camera.gateways.length,seen.size);
for(const g of camera.gateways){
  const f=seen.get(key(g));
  assert.deepEqual([g.slot_a,g.slot_b,g.port_a,g.port_b,g.rank,g.receipts,g.strict,g.outward],[f.slot_a,f.slot_b,f.port_a,f.port_b,f.rank,f.receipts,f.strict,f.outward]);
}
// The reader requests the address index and the pages that hold the cut, and nothing else.
assert.ok(requested.every(path=>path.includes('/'+run+'/')));
assert.ok(new Set(requested).size<=1+Object.keys(widths).length);
// A station is named by its chart offset or by its full native address.
const address=(BigInt(packet.key_offset_base)+BigInt(centre)).toString();
assert.equal((await open({radius:2})).cells.length,(await archiveCamera(run,address,{base,load:archive(),radius:2})).cells.length);
assert.equal(await nativeCameraAddress(run,id.get(centre),{base,load:archive()}),address);
// The catalogue row and a partner are checked against the stored records.
const partner=packet.nodes.find(n=>n[1]===1)[0],beyond=packet.nodes.find(n=>n[1]===2)[0];
assert.equal((await open({radius:2,row:id.get(centre),partner})).target,partner);
await assert.rejects(open({radius:2,row:id.get(centre)+1}),/identify different owners/);
await assert.rejects(open({radius:2,partner:beyond}),/not an adjacent registered owner/);

// Controls: what the archive may not answer.
const refuses=async (label,options,message,call={})=>assert.rejects(archiveCamera(run,centre,{base,radius:2,...call,load:archive(options)}),message,label);
await refuses('a whole object in place of a range',{answer:r=>({...r,status:200})},/did not return the requested camera range/);
await refuses('a range header for another page',{answer:r=>r.name==='rows.u8'?{...r,range:r.range.replace(/^bytes \d+/,'bytes 48')}:r},/wrong page/);
await refuses('no range header',{answer:r=>({...r,range:null})},/wrong page/);
await refuses('a truncated page',{answer:r=>r.name==='electric.i8'?{...r,body:r.body.slice(0,-8)}:r},/Truncated camera page/);
const at=id.get(centre),next=id.get(partner);
await refuses('relabelled ports of one owner',{data:objects(d=>{const v=d['ports.u8'],a=v.getUint8(3*next);v.setUint8(3*next,v.getUint8(3*next+1));v.setUint8(3*next+1,a);})},/Material ports differ from the port chart/);
await refuses('a reading changed at one end',{data:objects(d=>{
  const s=rows[at][4].indexOf(partner),v=d['electric.i8'];v.setInt8(8*at+s,v.getInt8(8*at+s)===0?3:0);})},/Invalid|Disagreeing/);
await refuses('a rank changed at one end',{data:objects(d=>{const s=rows[at][4].indexOf(partner);d['rows.u8'].setUint16(48*at+8+2*s,4000,true);})},/Disagreeing service receipts/);
await refuses('a peer link changed',{data:objects(d=>{d['neighbors.u32'].setUint32(12*at,id.get(beyond),true);})},/Native geometry disagrees|Disagreeing service receipts/);
await refuses('a centre outside the calibrated core',{data:objects(d=>{d['core-mask.u8'].setUint8(at,0);})},/no calibrated core record/);
await refuses('an index for another address base',{register:{...index,key_offset_base:'7'}},/address index is invalid/);
await refuses('an index with a missing page',{register:{...index,first_keys_by_page:index.first_keys_by_page.slice(1)}},/address index is invalid/);
await refuses('a camera radius of zero',{},/camera radius/,{radius:0});
await refuses('a camera radius above the widest cut',{},/camera radius/,{radius:83});
await assert.rejects(archiveCamera(run,'12a',{base,load:archive()}),/decimal native address/);
await assert.rejects(archiveCamera(run,String(4n**31n),{base,load:archive()}),/outside the chart/);
await assert.rejects(archiveCamera('level13',centre,{base,load:archive()}),/registered Level 202 cut/);
await assert.rejects(archiveCamera('level202-r4321',centre,{base,load:async()=>({ok:false,status:404})}),/has not been published/);
await assert.rejects(nativeCameraAddress(run,rows.length,{base,load:archive()}),/Wrong native address index/);
await assert.rejects(nativeCameraAddress(run,id.get(centre),{base,load:archive({answer:r=>({...r,range:'bytes 0-7/8'})})}),/Wrong native address range/);
// An owner outside the calibrated core is left out of the cut and counted as clipped.
const clipped=await archiveCamera(run,centre,{base,radius:2,load:archive({data:objects(d=>{d['core-mask.u8'].setUint8(next,0);})})});
assert.deepEqual([clipped.cells.length,clipped.clippedOwners],[1+3*3-1,1]);
assert.ok(clipped.cells.every(cell=>cell.offset!==partner));
console.log('archive camera: '+camera.cells.length+' owners and '+camera.gateways.length+' gateways equal to the shipped cut, every control refused');
