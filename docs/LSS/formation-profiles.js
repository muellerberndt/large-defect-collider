// A projection of the verified formation shards. The full record still comes
// from the signed source and is checked against the projection on opening it.
import {hashHex} from './discovery-source.js';
import {release} from './electric-archive.js';
const pins = {
  'level202-r2582':'7dcc2e4871489d29cc4ef2688076b21363793a30160b0b74f21eaaeaefcadb64',
  'level202-r3000':'4d8f6413edec2a3488c9bacebd17778adef5ee1cc4d2235a28d42cd81eb02ac4',
  'level202-r7904':'20fc83013bc60aa78974d2a1b781f503bd2054a861594825382ec77b79d9ad49'
};
const cache = new Map();
const data = new URL('data/profiles/', import.meta.url);

function check(ok) {
  if (!ok) throw Error('The formation index and the verified Level 202 catalogue disagree.');
}
async function read(file) {
  const response = await fetch(new URL(file, data)).catch(() => null);
  if (!response?.ok) throw Error('The Level 202 formation index is unavailable. Reload to retry.');
  return new Uint8Array(await response.arrayBuffer());
}
export async function verifyProfile(run, bytes) {
  check(Object.hasOwn(pins, run) && await hashHex(bytes) === pins[run]);
  const p = JSON.parse(new TextDecoder().decode(bytes));
  check(p.schema === 'ldc.formation-profiles.v1' && p.release === release && p.run === run);
  check(p.groups.reduce((a,g)=>a+g.count,0) === p.footprints &&
    p.groups.reduce((a,g)=>a+g.count*g.edges,0) === p.strict_links);
  return p;
}
export function profiles(run) {
  if (!Object.hasOwn(pins, run)) throw Error('No formation comparison is available for this cut.');
  if (!cache.has(run)) cache.set(run,read(run+'.json').then(b=>verifyProfile(run,b))
    .catch(e=>{cache.delete(run);throw e;}));
  return cache.get(run);
}
export const energy = g => g.moving_primary_seams / 2;
export const perSeam = g => energy(g) / g.edges;
export const hasZ = g => g.lower_z + g.upper_z > 0;
export function matches(g, f) {
  return (!f.shape || g.shape === f.shape) &&
    (!f.seams || String(g.edges) === f.seams) &&
    (!f.class_id || String(g.class_id) === f.class_id) &&
    (!f.energy || String(energy(g)) === f.energy) &&
    (f.candidate !== 'sm' || ['lower_only','upper_only'].includes(g.readout_group)) &&
    (!f.receiver || (f.receiver === 'tagged' ? g.third_receipts > 0 :
      f.receiver === 'z' ? hasZ(g) : g.readout_group === f.receiver));
}
export function summarize(groups) {
  const bins = new Map(), classes = new Set();
  let count=0, seams=0, total=0, tagged=0, z=0;
  for (const g of groups) {
    count += g.count;
    seams += g.edges*g.count;
    total += energy(g)*g.count;
    if (g.third_receipts) tagged += g.count;
    if (hasZ(g)) z += g.count;
    classes.add(g.class_id);
    bins.set(energy(g),(bins.get(energy(g)) || 0)+g.count);
  }
  return {count, seams, tagged, z, classes:classes.size, bins,
    mean:count ? total/count : null, perSeam:seams ? total/seams : null};
}

// Each unsigned pair is (delta from previous ID, group number). Full IDs and
// even some first deltas exceed the width of JavaScript bitwise operators.
export async function decode(p, bytes) {
  if (bytes[0]===31 && bytes[1]===139) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  check(bytes.length===p.index.expanded && await hashHex(bytes)===p.index.sha256);
  let pos=0, id=Number(p.run.split('-r')[1])*1e10;
  function next() {
    let value=0, factor=1;
    while (pos<bytes.length && factor<=Number.MAX_SAFE_INTEGER) {
      const byte=bytes[pos++];
      value+=(byte%128)*factor;
      if (byte<128) return value;
      factor*=128;
    }
    check(false);
  }
  const ids=new Float64Array(p.footprints), group=new Uint16Array(p.footprints);
  const counts=new Uint32Array(p.groups.length);
  check(p.groups.length<=65536);
  for(let i=0; i<ids.length; i++) {
    const delta=next(), n=next();
    id+=delta;
    check(delta>0 && Number.isSafeInteger(id) && n<counts.length);
    if(!counts[n]++) check(id===p.groups[n].first_id);
    ids[i]=id;
    group[i]=n;
  }
  check(pos===bytes.length && counts.every((v,k)=>v===p.groups[k].count));
  return {ids,group};
}
const indexes = new Map();
export async function profileIndex(p) {
  if (!indexes.has(p.run)) indexes.set(p.run,read(p.index.file).then(b=>decode(p,b))
    .catch(e=>{indexes.delete(p.run);throw e;}));
  return indexes.get(p.run);
}
function locate(ids, id) {
  let left=0,right=ids.length;
  while(left<right) {
    const mid=Math.floor((left+right)/2);
    if(ids[mid]<id) left=mid+1;
    else right=mid;
  }
  return ids[left]===id ? left : -1;
}
const noteKey = id => 'footprints/l202/'+id;
function searchNotes(ids, notes, q) {
  const hits=new Set();
  if (/^\d{1,16}$/.test(q)) hits.add(Number(q));
  for(const [key,note] of notes) {
    if(!key.startsWith(noteKey(''))) continue;
    if([note.name,note.note,...note.tags].some(s=>s?.toLowerCase().includes(q)))
      hits.add(Number(key.split('/')[2]));
  }
  return [...hits].map(id=>locate(ids,id)).filter(i=>i>=0).sort((a,b)=>a-b);
}

// Rank groups first, then make a single pass in ID order for ties. Paging
// never builds a multi-million-row array of objects or sorts individual IDs.
export function pageOf(p, {ids,group}, notes, filters, offset, limit) {
  const {sort='component_id',order='asc',q=''}=filters;
  const desc=order==='desc';
  const subset=q ? searchNotes(ids, notes, q.toLowerCase()) : null;
  const key=g=>sort==='component_id' ? 0 : sort==='energy' ? energy(g) :
    sort==='per_seam' ? perSeam(g) : g[sort];
  const counts=new Map();
  const values=p.groups.map(g=>matches(g,filters) ? key(g) : null);
  function add(n,count) {
    const k=values[n];
    if(k!==null) counts.set(k,(counts.get(k)||0)+count);
  }
  if(subset) for(const i of subset) add(group[i],1);
  else p.groups.forEach((g,n)=>add(n,g.count));
  const starts=new Map(), cursors=[];
  let total=0;
  for(const k of [...counts.keys()].sort((a,b)=>(a<b?-1:a>b?1:0)*(desc?-1:1))) {
    if(total<offset+limit && total+counts.get(k)>offset) {starts.set(k,starts.size);cursors.push(total);}
    total+=counts.get(k);
  }
  const rows=[];
  const slots=values.map(k=>starts.get(k));
  const end=Math.min(total,offset+limit), len=subset ? subset.length : ids.length;
  for(let t=0,remaining=Math.max(0,end-offset); t<len && remaining; t++) {
    const j=sort==='component_id' && desc ? len-1-t : t;
    const i=subset ? subset[j] : j, n=group[i], slot=slots[n];
    if(slot===undefined) continue;
    const rank=cursors[slot]++;
    if(rank<offset || rank>=end) continue;
    const g=p.groups[n];
    rows[rank-offset]={...g,component_id:ids[i],board:'l202',energy:energy(g),per_seam:perSeam(g),
      name:notes.get(noteKey(ids[i]))?.name||null};
    remaining--;
  }
  return {total,offset,limit,rows};
}

// CSV fields come only from the pinned numerical and categorical records.
// The empty mass field preserves the difference between unavailable and zero.
export const readingColumns=['class_id','shape','edges','faces','nonzero_faces',
  'moving_primary_seams','strict_energy_field_units','energy_per_seam',
  'site_work_gaps','bond_work_half_gaps','information_bits','third_receipts','lower_z',
  'upper_z','readout_group','energy_reference','whole_rest_mass','rest_mass_status'];
export function readingValues(g) {
  return [g.class_id,g.shape,g.edges,g.faces,g.nonzero_faces,g.moving_primary_seams,energy(g),
    perSeam(g),g.site_work_gaps,g.bond_work_half_gaps,g.information_bits,g.third_receipts,
    g.lower_z,g.upper_z,g.readout_group,'squared_flux_change_zero_reference','','unmeasured'];
}
export function exportGroups(p, groups) {
  const header=['run','native_manifest_sha256','catalogue_sha256','footprints','example_id',...readingColumns];
  const rows=groups.map(g=>[p.run,p.native_manifest_sha256,p.catalogue_sha256,g.count,g.first_id,...readingValues(g)]);
  return [header,...rows].map(r=>r.join(',')+'\r\n').join('');
}
