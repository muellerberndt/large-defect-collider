#!/usr/bin/env node
/** Independent check of every gateway in the compact Level 202 catalogue.
 * This compares the stored projections. The detail audit covers the actual
 * face walks, two-end receipts, delivery identities and boundary stations.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decode,verifyProfile} from '../docs/LSS/formation-profiles.js';

const read=name=>readFileSync(new URL('../docs/LSS/data/'+name,import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const receipts=JSON.parse(read('receipts.json')).files;
function checked(name) {
  const raw=read(name);
  assert.equal(hash(raw),receipts[name],name);
  return raw;
}

// Decode each unsigned integer from its most significant digit after finding
// the end of the little-endian group. This path never parses the radius prefix
// of an ID as part of a gateway, nor truncates offsets above 2^32.
function independentReader(bytes) {
  let at=0;
  return {
    next() {
      const start=at;
      while(bytes[at]>=128) at++;
      if(at>=bytes.length || (at!==start && bytes[at]===0)) throw Error('Invalid gateway encoding');
      let n=bytes[at++];
      for(let j=at-2;j>=start;j--) n=n*128+(bytes[j]&127);
      if(!Number.isSafeInteger(n)) throw Error('Inexact gateway');
      return n;
    },
    done:()=>at===bytes.length
  };
}

async function cut(radius) {
  const run='level202-r'+radius, prefix=radius*10**10;
  const p=await verifyProfile(run,checked('profiles/'+run+'.json'));
  const survey=JSON.parse(checked('excitations/'+run+'.json'));
  for(const field of ['run','release','native_manifest_sha256','catalogue_sha256'])
    assert.equal(p[field],survey[field],field);
  const classes=new Map(survey.classes.map(c=>[c.class_id,c]));
  assert.equal(classes.size,survey.classes.length);
  assert.equal(new Set(survey.classes.map(c=>c.signature)).size,classes.size);
  const groups=p.groups.map(g=>{
    const c=classes.get(g.class_id);
    assert.equal(g.shape,c.shape);
    assert.ok(typeof c.signature==='string' && c.signature.length);
    assert.ok(Math.abs(g.information_bits+Math.log2(c.footprints/p.footprints))<1e-12);
    const other=g.third_receipts-g.lower_z-g.upper_z;
    assert.ok([other,g.lower_z,g.upper_z].every(v=>Number.isInteger(v)&&v>=0));
    assert.equal(g.readout_group,g.lower_z ? (g.upper_z?'both':'lower_only') :
      g.upper_z?'upper_only':other?'other_axes_only':'no_third_receipt');
    return {...g,other,signature:c.signature};
  });
  const packed=checked('profiles/'+p.index.file), raw=gunzipSync(packed);
  assert.equal(hash(raw),p.index.sha256);
  const browser=await decode(p,packed);
  const reader=independentReader(raw);
  const ids=new Float64Array(p.footprints), group=new Uint32Array(p.footprints);
  const n=new Uint32Array(groups.length);
  let key=0;
  for(let i=0;i<ids.length;i++){
    const delta=reader.next(), k=reader.next();
    key+=delta;
    if(!delta || key>=3*4**16 || k>=groups.length) throw Error('Invalid entry at '+run+' row '+i);
    if(browser.ids[i]!==prefix+key || browser.group[i]!==k) throw Error('Browser decoding differs at '+key);
    if(!n[k]++) assert.equal(prefix+key,groups[k].first_id);
    ids[i]=key;
    group[i]=k;
  }
  assert.ok(reader.done());
  for(const [k,g] of groups.entries()) assert.equal(n[k],g.count);
  const base=BigInt(survey.address_base);
  for(const c of classes.values()){
    const w=c.representative;
    assert.equal(w.run,run);
    assert.ok([0,1,2].includes(w.first_slot));
    const anchor=3n*(BigInt(w.station)-base)+BigInt(w.first_slot);
    assert.equal(anchor,BigInt(w.component_id-prefix));
    const i=ids.indexOf(Number(anchor));
    assert.ok(i>=0);
    assert.equal(groups[group[i]].class_id,c.class_id);
    const rows=groups.filter(g=>g.class_id===c.class_id);
    assert.equal(rows.reduce((t,g)=>t+g.count,0),c.footprints);
    for(const k of ['third_receipts','lower_z','upper_z'])
      assert.equal(rows.reduce((t,g)=>t+g[k]*g.count,0),c[k],k);
  }
  return {run,base,ids,group,groups,manifest:p.native_manifest_sha256,catalogue:p.catalogue_sha256,classes:classes.size};
}

const fixed=['signature','shape','edges','faces','nonzero_faces','moving_primary_seams',
  'site_work_gaps','bond_work_half_gaps'];
function compare(sm,lg) {
  assert.equal(sm.base,lg.base,'Different native address bases');
  const renamed=new Set();
  const c={common:0,added:0,common_faces:0,common_seams:0,common_transferring_seams:0,
    common_deliveries:0,common_lower_z:0,common_upper_z:0,extra_deliveries_on_common:0,
    extra_lower_z_on_common:0,extra_upper_z_on_common:0,readout_groups_changed:0,
    classes_renumbered:0,footprints_renumbered_by_class:0,information_bits_changed:0,
    added_classes:lg.classes-sm.classes};
  let i=0;
  for(let j=0;j<lg.ids.length;j++){
    const key=lg.ids[j];
    if(i===sm.ids.length || key<sm.ids[i]){c.added++;continue;}
    if(key!==sm.ids[i]) throw Error('Missing gateway '+sm.ids[i]);
    const a=sm.groups[sm.group[i++]], b=lg.groups[lg.group[j]];
    for(const k of fixed) if(a[k]!==b[k]) throw Error('Changed '+k+' at gateway '+key);
    for(const k of ['lower_z','upper_z','other'])
      if(b[k]<a[k]) throw Error('Lost '+k+' delivery at gateway '+key);
    if(a.class_id!==b.class_id){renamed.add(a.signature);c.footprints_renumbered_by_class++;}
    if(a.information_bits!==b.information_bits)c.information_bits_changed++;
    if(a.readout_group!==b.readout_group)c.readout_groups_changed++;
    c.common++;
    c.common_faces+=a.faces;
    c.common_seams+=a.edges;
    c.common_transferring_seams+=a.moving_primary_seams;
    c.common_deliveries+=a.third_receipts;
    c.common_lower_z+=a.lower_z;
    c.common_upper_z+=a.upper_z;
    c.extra_deliveries_on_common+=b.third_receipts-a.third_receipts;
    c.extra_lower_z_on_common+=b.lower_z-a.lower_z;
    c.extra_upper_z_on_common+=b.upper_z-a.upper_z;
  }
  if(i!==sm.ids.length) throw Error('Missing gateway '+sm.ids[i]);
  c.classes_renumbered=renamed.size;
  return c;
}

// Alter a single native comparison after decoding. A receiver added in a
// wider aperture is detectable, while an old reading changing sign is a loss.
const example={base:0n,ids:[11],group:[0],classes:1,groups:[{
  signature:'single',shape:'single_seam_dipole',edges:1,faces:2,nonzero_faces:2,
  moving_primary_seams:1,site_work_gaps:1,bond_work_half_gaps:2,class_id:1,
  third_receipts:1,lower_z:1,upper_z:0,other:0,readout_group:'lower_only'
}]};
const altered=patch=>({...example,groups:[{...example.groups[0],...patch}]});
assert.throws(()=>compare(example,{...example,ids:[12]}),/Missing gateway/);
assert.throws(()=>compare(example,altered({signature:'different'})),/Changed signature/);
assert.throws(()=>compare(example,altered({moving_primary_seams:0})),/Changed moving_primary/);
assert.throws(()=>compare(example,altered({lower_z:0,upper_z:1})),/Lost lower_z/);
const gain=compare(example,altered({upper_z:1,third_receipts:2,readout_group:'both'}));
assert.equal(gain.extra_deliveries_on_common,1);
assert.equal(gain.readout_groups_changed,1);

const a=await cut(2582), b=await cut(3000), c=await cut(7904);
const audit=JSON.parse(checked('discovery/nested-catalogues.json'));
assert.equal(audit.schema,'ldc.nested-detail-audit.v1');
assert.equal(audit.release,'20261203-electric-seams-v1');
for(const x of [a,b,c]) {
  const detail=audit.cuts[x.run];
  assert.equal(detail.native_manifest_sha256,x.manifest);
  assert.equal(detail.catalogue_sha256,x.catalogue);
  assert.equal(detail.classes,x.classes);
  assert.equal(detail.footprints,x.ids.length);
  for(const [field,groupKey] of [['seams','edges'],['faces','faces'],['deliveries','third_receipts']])
    assert.equal(detail[field],x.groups.reduce((n,g)=>n+g[groupKey]*g.count,0));
  console.log(x.run,x.manifest);
}
for(const [sm,lg] of [[a,b],[b,c],[a,c]]) {
  const result=compare(sm,lg);
  const pair=audit.pairs[sm.run+'-to-'+lg.run];
  assert.equal(pair.footprints,result.common);
  assert.equal(pair.additional_complete_footprints,result.added);
  assert.equal(pair.strict_seams,result.common_seams);
  assert.equal(pair.faces,result.common_faces);
  assert.equal(pair.deliveries,result.common_deliveries);
  assert.equal(pair.class_numbers_changed,result.footprints_renumbered_by_class);
  assert.equal(pair.information_values_changed,result.information_bits_changed);
  assert.equal(pair.receiver_surveys_completed,audit.cuts[sm.run].partial_surveys);
  assert.equal(result.common,sm.ids.length);
  assert.equal(result.common+result.added,lg.ids.length);
  assert.equal(result.extra_deliveries_on_common,0);
  assert.equal(result.readout_groups_changed,0);
  console.log(sm.run+' to '+lg.run,JSON.stringify(result));
}
