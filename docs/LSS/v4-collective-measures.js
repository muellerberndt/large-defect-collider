// Settlement dates and separate one-sweep predictions. No archive or whole-catalogue fetch per group.
import {checkedBytes} from './receipts.js';
import {sha256} from './digest.js';
import {pin,run} from './v4-archive.js';

const base=new URL('./data/',import.meta.url),folder='reciprocal_seam_v4/';
const digest='a00e8a5bcce37e07b9d1c762a36ec29b56a2d80ff1411562e692d037d214c923';
const require=(ok,why)=>{if(!ok)throw Error(why);};
async function bytes(path,expected){
  const raw=await checkedBytes(folder+path,{base});
  const sum=Array.from(new Uint8Array(await sha256(raw)),v=>v.toString(16).padStart(2,'0')).join('');
  require(sum===expected,'Unmatched measurement digest for '+path);
  return raw;
}
function freeze(obj){
  for(const v of Object.values(obj))if(v&&typeof v==='object')freeze(v);
  return Object.freeze(obj);
}
const tables=new WeakMap();
function tablesFor(c){
  if(!tables.has(c))tables.set(c,(async()=>{
    const m=JSON.parse(new TextDecoder().decode(await bytes('collective-measures.json',digest)));
    require(m.schema==='ldc.collective-measures.v1'&&m.law==='reciprocal_seam_v4'&&m.run===run&&m.manifest_sha256===pin&&
      ['run','manifest_sha256','law','release','seed','shot','campaign'].every(k=>m[k]===c[k]),'Wrong cut for group measurements');
    require(m.pages.length===c.index.groups.length&&m.pages.every((p,i)=>p.group_sha256===c.index.groups[i].sha256),
      'Measurements require the matching group directory');
    const codes=new Uint8Array(await bytes('collective/returns.bin',m.source_sha256['group_returns.bin']));
    const start=new Map();
    let k=0;
    for(const t of [...c.topologies].sort((a,b)=>a.id-b.id)){
      start.set(t.id,k);
      k+=t.patterns;
    }
    require(k===codes.length,'Missing pattern predictions');
    return {meta:freeze(m),codes,start,pages:new Map()};
  })().catch(e=>{tables.delete(c);throw e;}));
  return tables.get(c);
}

export async function loadMeasures(c){return (await tablesFor(c)).meta;}

// The number of members in each group follows its topology. A date is absolute
// for the first listed home, then relative to that one home, modulo 65536.
async function page(c,table,j){
  const {pages,meta}=table;
  if(!pages.has(j))pages.set(j,(async()=>{
    const f=c.index.groups[j],entry=meta.pages[j],raw=await bytes(entry.path,entry.sha256);
    const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data=new Uint8Array(await new Response(stream).arrayBuffer()),v=new DataView(data.buffer);
    require(data.length===16+6*f.homes&&String.fromCharCode(...data.subarray(0,4))==='LDM1'&&v.getUint32(4,true)===j&&
      v.getUint32(8,true)===f.count&&v.getUint32(12,true)===f.homes,'Invalid measurement page');
    const first=new Uint32Array(f.count+1);
    for(const t of c.topologies){
      const lo=Math.max(t.start-f.first,0),hi=Math.min(t.start+t.count-f.first,f.count);
      for(let i=lo;i<hi;i++)first[i+1]=first[i]+t.homes;
    }
    require(first[f.count]===f.homes,'Wrong number of member dates');
    return {first,planes:data.subarray(16)};
  })().catch(e=>{pages.delete(j);throw e;}));
  return pages.get(j);
}

function centre(home,row,anchor,stamp,t){
  const d=stamp===65535?null:stamp;
  require(d===null||d<=t,'Unknown member date');
  const exclusion=d===null?'No receipt in the certified prefix':d===t?'Only the final entry of the journal':d===0?'Receiver itself':null;
  return {home,row,anchor:home===anchor,observer_zero_receipt:d,exclusion,
    lapse_upper:exclusion?null:1+1/(t-d),lapse_upper_exact:exclusion?null:(t-d+1)+'/'+(t-d)};
}

// Match against the cached catalogue decoder, including the original order
// of every archive row. Load it lazily so the reader needs no UI at startup.
let directory;
export async function groupMeasures(c,g){
  directory??=import('./v4-collective.js');
  const {groupAt}=await directory;
  require(Number.isSafeInteger(g.position),'Unknown group position');
  const r=await groupAt(c,g.position);
  require(Object.keys(r).every(k=>k==='rows'?Array.isArray(g.rows)&&g.rows.length===r.rows.length&&r.rows.every((x,i)=>x===g.rows[i]):r[k]===g[k]),
    'Group does not match the checked directory');
  const table=await tablesFor(c),m=table.meta;
  const j=c.index.groups.findIndex(f=>r.position>=f.first&&r.position<f.first+f.count);
  const f=c.index.groups[j],i=r.position-f.first,h=f.homes;
  const {first,planes}=await page(c,table,j);
  require(first[i+1]-first[i]===r.rows.length,'Group length differs from measurement page');
  const date=k=>planes[4*h+k]+256*planes[5*h+k];
  const centres=r.rows.map((row,a)=>{
    const k=first[i]+a;
    const delta=planes[k]+256*planes[h+k]+65536*planes[2*h+k]+16777216*planes[3*h+k];
    return centre(r.offset+delta,row,r.offset,(date(k)+(a?date(first[i]):0))%65536,m.horizon);
  });
  const anchor=centres.find(x=>x.anchor);
  require(anchor?.row===r.row,'Misaligned group anchor');
  const code=table.codes[table.start.get(r.topology)+r.pattern-1];
  const lo=code&7,hi=(code>>3)&7,cycles=code>>6,open=!!(r.flags&3);
  require(lo<=hi&&hi<r.repairs&&cycles===r.bridges-r.repairs+1&&(cycles||lo===hi),'Invalid tree cuts');
  const n=[...new Set([r.repairs+lo,r.repairs+hi])],return_test={},separate_return_test={};
  for(const f of ['0','-1']){
    const bank=m.by_field_and_unlike[f];
    separate_return_test[f]=bank[r.repairs].probability;
    return_test[f]=Object.fromEntries(n.map(k=>[k,bank[k]]));
  }
  return {schema:'ldc.collective-group-measures.v1',law:m.law,run:m.run,release:m.release,campaign:m.campaign,seed:m.seed,shot:m.shot,
    manifest_sha256:m.manifest_sha256,catalogue_sha256:m.catalogue_sha256,source_sha256:m.source_sha256,central_sha256:m.central_sha256,
    measurements_sha256:digest,page_sha256:m.pages[j].sha256,
    group:r.id,topology:r.topology,pattern:r.pattern,repairs:r.repairs,flags:r.flags,open,cycles,
    scope:cycles?'spanning tree cuts':open?'isolated reporting fragment':'isolated whole tree',
    anchor:r.offset,anchor_slot:r.slot,anchor_lapse_upper:anchor.lapse_upper,observer_zero:m.observer_zero,horizon:m.horizon,centres,
    clock:'First report of each initial home at observer 0. Only with stationary equal proper ticks and exact optical accessibility, N(0)/N(home) < 1 + 1/(T − D) for each alternative centre separately.',
    unlike_bridges_min_max:[lo,hi],unlike_total_extrema:n,return_test,separate_return_test,units:m.units,
    trial:'Predicted on fresh isolated sharp copies with fixed exterior. One sweep visits each retained link once. For f = 0 and −1 compare all original lowers returning with separate strict pairs. Ring entries cover extrema over spanning trees retaining all strict links.',
    measured_gravitational_mass:null,measured_rest_energy:null};
}
