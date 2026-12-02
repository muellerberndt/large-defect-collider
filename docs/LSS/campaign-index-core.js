import {sha256} from './digest.js';
import {archiveIndexSHA256} from './archive-index-pin.js';
const types={'<u4':Uint32Array,'<i4':Int32Array,u1:Uint8Array,i1:Int8Array};
const little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
const decoder=new TextDecoder();
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async bytes=>hex(new Uint8Array(await sha256(bytes)));

export const categories={
  all:'All forming sources',motion:'A signed load contrast moved',
  two_rim:'Two distinct rims followed a sign',one_rim:'A radius-one rim followed a sign',
  hidden_motion:'Fixed remote journals hide interior motion',hidden_work:'Fixed remote journals hide repair work',
  identical_remote:'Fixed remote journals agree',quiet_distinguishes:'Quiet words distinguish equal-current preparations',
  no_work_crossing:'Signed rim crossing with unchanged work',closed_rematch:'Identical final homes after rematching',
  recoil_reference:'Calibration recoil at the exact source',recoil_unmeasured:'Native excitation recoil unmeasured'
};
export const sortNames={source:'Source address',rank:'Formation rank',site_delta:'Site work difference',bond_delta:'Bond work difference',
  motion:'Signed hops',two_rim:'Two-rim hops',changed_appointments:'Changed appointments',native_bond_half_gaps:'Original bond payout'};
export async function readIndexManifest(base,{load=fetch,pin}={}) {
  const response=await load(new URL('manifest.json',base));if(!response.ok)throw Error('The per-source release manifest is unavailable.');
  const bytes=await response.arrayBuffer();
  if(pin&&await sha(bytes)!==pin)throw Error('The per-source manifest differs from the pinned campaign release.');
  const m=JSON.parse(decoder.decode(bytes));if(m.schema!=='oph.ldc.archive-outcome-index.v1')throw Error('Unknown per-source release format.');
  return m;
}
async function decodeShard(data,block,columns) {
  let bytes=new Uint8Array(data);
  if(bytes[0]===31&&bytes[1]===139){
    if(bytes.length!==block.compressed_bytes||await sha(bytes)!==block.compressed_sha256)throw Error('Per-source compressed shard checksum differs.');
    bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  if(bytes.length!==block.expanded_bytes||await sha(bytes)!==block.expanded_sha256)throw Error('Per-source column checksum differs.');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(decoder.decode(bytes.subarray(0,8))!=='LDCIDX01'||view.getUint32(8,true)!==block.rows)throw Error('Per-source table header differs.');
  let offset=12;const result={};
  for(const [name,type] of columns){
    const C=types[type];if(!C)throw Error('Unsupported per-source index column.');
    if(little||C.BYTES_PER_ELEMENT===1)result[name]=new C(bytes.buffer,bytes.byteOffset+offset,block.rows);
    else {
      const c=new C(block.rows);
      for(let i=0;i<block.rows;i++)c[i]=type==='<u4'?view.getUint32(offset+4*i,true):view.getInt32(offset+4*i,true);
      result[name]=c;
    }
    offset+=block.rows*C.BYTES_PER_ELEMENT;
  }
  if(offset!==bytes.length)throw Error('Per-source payload has trailing fields.');
  const source=result.source_delta;
  for(let i=1;i<source.length;i++){
    const next=source[i-1]+source[i];if(next>0xffffffff||next<=source[i-1])throw Error('Source address order differs.');source[i]=next;
  }
  if(source[0]!==block.source_min||source.at(-1)!==block.source_max)throw Error('Source extrema disagree with the release.');
  return result;
}
export async function readIndexBoard(manifest,board,base,{load=fetch,progress=()=>{}}={}) {
  const domain=manifest.boards[board];if(!domain)throw Error('Unknown per-source board.');
  const columns=Object.fromEntries(manifest.columns.map(([name,t])=>[name,new types[t](domain.rows)]));
  let start=0,count=0;
  for(let k=0;k<domain.shards.length;k+=6){
    const group=domain.shards.slice(k,k+6);
    const decoded=await Promise.all(group.map(async b=>{
      const response=await load(new URL(b.file,base));if(!response.ok)throw Error('An outcome data shard is unavailable.');
      return decodeShard(await response.arrayBuffer(),b,manifest.columns);
    }));
    for(let j=0;j<decoded.length;j++){
      for(const [name,values]of Object.entries(decoded[j]))columns[name].set(values,start);
      start+=group[j].rows;count++;
    }
    progress(count,domain.shards.length);
  }
  if(start!==domain.rows)throw Error('Index source count differs from the manifest.');
  for(let i=1;i<start;i++)if(columns.source_delta[i]<=columns.source_delta[i-1])throw Error('Two sorted shards overlap.');
  return {board,manifest,domain,columns};
}
function id(c,i) {
  const anchor=c.source_delta[i]+c.record_anchor_relative[i];
  return c.shape_class[i]?3*anchor+(c.record_flags[i]&3):anchor;
}
function choose(c,i,f,flags) {
  const bits=c.fixed_flags[i];
  switch(f){
    case 'all':case 'recoil_unmeasured':return true;
    case 'motion':return c.positive_hops[i]+c.negative_hops[i]>0;
    case 'one_rim':return c.one_rim_hops[i]>0;
    case 'two_rim':return c.two_rim_hops[i]>0;
    case 'hidden_motion':return !!(bits&flags.hidden_motion);
    case 'hidden_work':return !!(bits&flags.hidden_work);
    case 'identical_remote':return !!(bits&flags.identical_remote);
    case 'quiet_distinguishes':return !!(bits&flags.quiet_distinguishes);
    case 'no_work_crossing':return c.cross_r1[i]>0&&c.site_delta[i]===0&&c.bond_delta[i]===0;
    case 'closed_rematch':return c.changed_homes[i]===0&&c.changed_appointments[i]>1;
    case 'recoil_reference':return !!(bits&flags.recoil_reference);
    default:throw Error('Unknown index outcome filter.');
  }
}
export function outcomeRow(index,i) {
  const c=index.columns,r={};for(const k of Object.keys(c))r[k]=c[k][i];
  r.source=c.source_delta[i];r.partner=r.source+c.partner_relative[i];r.record=id(c,i);
  r.shape=index.manifest.classes[r.shape_class]||null;
  r.supplemental_stations=r.shape_class?[]:[...(r.record_flags&4?[r.source]:[]),...(r.record_flags&8?[r.partner]:[])];
  r.terminal=index.manifest.dispositions[r.disposition]??'unreported';return r;
}
// A selected strict seam names one forming pair. Fetch only shards that
// could contain either original address and corroborate its partner and rank.
export async function findIndexedFormation(board,birth,base,signal){
  const load=url=>fetch(url,{signal});
  const manifest=await readIndexManifest(base,{load,pin:archiveIndexSHA256});
  const ids=[birth.a,birth.b];
  for(const block of manifest.boards[board].shards){
    if(!ids.some(id=>id>=block.source_min&&id<=block.source_max))continue;
    const response=await load(new URL(block.file,base));
    if(!response.ok)throw Error('The forming-source index is unavailable.');
    const columns=await decodeShard(await response.arrayBuffer(),block,manifest.columns);
    for(const [j,source] of ids.entries()){
      const i=columns.source_delta.indexOf(source);
      if(i<0)continue;
      const row=outcomeRow({manifest,columns},i);
      if(row.partner===ids[1-j]&&row.formation_rank===birth.rank)return row;
    }
  }
  return null;
}
export function queryIndex(index,f={}) {
  const c=index.columns,flags=index.manifest.fixed_flags;
  const category=f.category||'all',scope=f.scope||'any',work=f.work||'any',identifier=f.identity||'any',shape=f.shape||'any';
  if(!Object.hasOwn(categories,category))throw Error('Unknown outcome category.');
  const rawKey=String(f.key??'').trim();
  if(rawKey&&!/^\d+$/.test(rawKey))throw Error('Enter an exact numeric source, station or footprint address.');
  const seek=rawKey?Number(rawKey):null;
  if(seek!=null&&!Number.isSafeInteger(seek))throw Error('The requested address is outside the catalogue range.');
  const candidates=new Uint32Array(index.domain.rows);
  let count=0,hops=0,blind=0,paid=0;
  for(let i=0;i<index.domain.rows;i++){
    const cls=c.shape_class[i];
    if(scope==='complete'&&!cls||scope==='supplemental'&&cls||shape!=='any'&&index.manifest.classes[cls]!==shape)continue;
    if(seek!=null){
      const source=c.source_delta[i],peer=source+c.partner_relative[i];
      const birth=source===seek,foot=!!cls&&id(c,i)===seek,station=source===seek||peer===seek;
      if(!(identifier==='source'?birth:identifier==='footprint'?foot:identifier==='station'?station:birth||foot||station))continue;
    }
    if(!choose(c,i,category,flags))continue;
    const site=c.site_delta[i],bond=c.bond_delta[i],zero=site===0&&bond===0;
    if(work==='unchanged'&&!zero||work==='changed'&&zero||work==='gain'&&site<=0||work==='loss'&&site>=0)continue;
    candidates[count++]=i;hops+=c.positive_hops[i]+c.negative_hops[i];
    blind+=Number(Boolean(c.fixed_flags[i]&flags.identical_remote));paid+=Number(!zero);
  }
  const sort=f.sort||'source',direction=f.direction==='desc'?-1:1,matched=candidates.subarray(0,count);
  if(!Object.hasOwn(sortNames,sort))throw Error('Unknown result ordering.');
  const val=i=>sort==='motion'?c.positive_hops[i]+c.negative_hops[i]:sort==='two_rim'?c.two_rim_hops[i]:
               sort==='source'?c.source_delta[i]:sort==='rank'?c.formation_rank[i]:c[sort][i];
  if(sort==='source'&&direction<0)matched.reverse();
  else if(sort!=='source')matched.sort((a,b)=>direction*(val(a)-val(b))||c.source_delta[a]-c.source_delta[b]);
  const pageSize=Math.max(1,Math.min(100,Number(f.pageSize)||32));
  const page=Math.max(0,Math.min(Math.ceil(count/pageSize)-1,Math.trunc(Number(f.page)||0)));
  const visible=Array.from(matched.subarray(page*pageSize,(page+1)*pageSize),i=>outcomeRow(index,i));
  return {total:count,page,pageSize,pages:Math.ceil(count/pageSize),hops,identicalRemote:blind,changedWork:paid,rows:visible};
}
