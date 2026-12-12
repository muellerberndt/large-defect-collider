#!/usr/bin/env node
/** Offline census and query checks on all three complete catalogue cuts. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {decode,energy,exportGroups,hasZ,matches,pageOf,readingColumns,summarize,verifyProfile} from '../docs/LSS/formation-profiles.js';
const read=name=>readFileSync(new URL('../docs/LSS/data/'+name,import.meta.url));
// Independent histograms from the Reciprocal Seam weighing register.
const histograms={
  2582:[187020,195244,8676,401,13],
  3000:[252569,263520,11669,554,18],
  7904:[1755213,1828611,80386,3875,171,6,2]
};
for(const [radius,bins] of Object.entries(histograms)){
  const run='level202-r'+radius;
  const json=read('profiles/'+run+'.json');
  const p=await verifyProfile(run,json);
  const survey=JSON.parse(read('excitations/'+run+'.json'));
  for(const k of ['run','release','native_manifest_sha256','catalogue_sha256'])assert.equal(p[k],survey[k]);
  assert.equal(p.footprints,survey.totals.footprints);
  assert.equal(p.strict_links,survey.totals.seams);
  assert.equal(p.truncated_components,survey.coverage.boundary_truncated_components_in_signed_seam_census);
  const all=summarize(p.groups);
  const [header,...rows]=exportGroups(p,p.groups).trim().split('\r\n');
  assert.equal(rows.length,p.groups.length);
  assert.ok(rows.every(row=>row.endsWith(',,unmeasured') && row.split(',').length===header.split(',').length));
  // Every exported column carries its own reading, read back by name.
  const names=header.split(','),text=v=>v==null?'':String(v);
  rows.forEach((row,n)=>{
    const g=p.groups[n],cell=Object.fromEntries(row.split(',').map((v,i)=>[names[i],v]));
    assert.deepEqual([cell.run,cell.native_manifest_sha256,cell.footprints,cell.example_id],[run,p.native_manifest_sha256,text(g.count),text(g.first_id)]);
    for(const k of ['class_id','shape','edges','faces','nonzero_faces','moving_primary_seams','site_work_gaps','bond_work_half_gaps',
      'information_bits','third_receipts','lower_z','upper_z','readout_group'])assert.equal(cell[k],text(g[k]),k);
    assert.equal(Number(cell.strict_energy_field_units),g.moving_primary_seams/2);
    assert.equal(Number(cell.energy_per_seam),g.moving_primary_seams/2/g.edges);
  });
  assert.deepEqual(bins.map((_,i)=>all.bins.get(i/2)),bins);
  assert.equal(all.bins.size,bins.length);
  assert.equal(all.classes,survey.classes.length);
  for(const c of survey.classes){
    const cls=p.groups.filter(g=>g.class_id===c.class_id);
    for(const g of cls){
      assert.equal(g.shape,c.shape);
      assert.ok(energy(g)>=0 && energy(g)<=g.edges/2);
      assert.equal(g.nonzero_faces<=g.faces,true);
      assert.equal(g.readout_group,g.lower_z ? g.upper_z?'both':'lower_only' :
        g.upper_z?'upper_only':g.third_receipts?'other_axes_only':'no_third_receipt');
    }
    assert.equal(summarize(cls).count,c.footprints);
    for(const k of ['lower_z','upper_z'])assert.equal(cls.reduce((n,g)=>n+g.count*g[k],0),c[k]);
  }
  assert.equal(p.groups.reduce((n,g)=>n+g.third_receipts*g.count,0),survey.totals.deliveries);
  const packed=read('profiles/'+p.index.file), index=await decode(p,packed);
  assert.equal(index.ids.length,all.count);
  const notes=new Map();
  const page=(f,offset=0,limit=24)=>pageOf(p,index,notes,f,offset,limit);
  const id=index.ids.at(-1);
  assert.equal(page({order:'desc'}).rows[0].component_id,id);
  assert.equal(page({},all.count-1).rows[0].component_id,id);
  assert.deepEqual(page({},all.count).rows,[]);
  assert.equal(page({q:String(id)}).total,1);
  notes.set('footprints/l202/'+id,{name:'test',tags:['Leaf'],note:''});
  assert.equal(page({q:'leaf'}).rows[0].name,'test');
  assert.equal(page({q:'absent'}).total,0);
  // Notes are searched by their text as well, and a search keeps the order of the IDs in both directions.
  const first=index.ids[0];
  notes.set('footprints/l202/'+first,{name:'',tags:[],note:'Marked for the relay comparison'});
  notes.set('footprints/l202/'+id,{name:'test',tags:['Leaf'],note:'Second relay mark'});
  assert.deepEqual(page({q:'relay'}).rows.map(r=>r.component_id),[first,id]);
  assert.deepEqual(page({q:'relay',order:'desc'}).rows.map(r=>r.component_id),[id,first]);
  // Text columns sort as text: the last footprint of the first shape is followed by the first of the next.
  const byShape=[...new Set(p.groups.map(g=>g.shape))].sort();
  const firstShape=summarize(p.groups.filter(g=>g.shape===byShape[0])).count;
  assert.deepEqual(page({sort:'shape'},firstShape-1,2).rows.map(r=>r.shape),byShape.slice(0,2));
  assert.equal(page({sort:'shape',order:'desc'}).rows[0].shape,byShape.at(-1));
  assert.equal(page({energy:'0'}).total,bins[0]);
  assert.equal(page({energy:'0',seams:'1',shape:'branched_component'}).total,0);
  assert.equal(page({receiver:'tagged'}).total,all.tagged);
  assert.equal(page({receiver:'z'}).total,all.z);
  assert.equal(page({candidate:'sm'}).total,summarize(p.groups.filter(g=>hasZ(g)&&!(g.lower_z&&g.upper_z))).count);
  const mixed=page({sort:'energy'},bins[0]-3,6);
  assert.deepEqual(mixed.rows.map(energy),[0,0,0,.5,.5,.5]);
  const top=page({sort:'energy',order:'desc'});
  assert.equal(energy(top.rows[0]),(bins.length-1)/2);
  const filter={shape:'branched_component',seams:'3',receiver:'tagged'};
  const reference=[];
  for(let i=0;i<index.ids.length;i++){
    const g=p.groups[index.group[i]];
    if(g.shape===filter.shape && g.edges===3 && g.third_receipts)
      reference.push({id:index.ids[i],u:energy(g)});
  }
  reference.sort((a,b)=>b.u-a.u || a.id-b.id);
  const out=page({...filter,sort:'per_seam',order:'desc'},3,19);
  assert.equal(out.total,reference.length);
  assert.deepEqual(out.rows.map(r=>r.component_id),reference.slice(3,22).map(r=>r.id));
  assert.ok(out.rows.every(g=>matches(g,filter)));
  if(radius==='7904'){
    for(const [q,u] of [['79044080555326',0],['79044080132485',.5],['79044077652688',1]]){
      const match=page({q,receiver:'lower_only',class_id:'2',seams:'2'}).rows[0];
      assert.equal(match.energy,u);
      assert.equal(match.bond_work_half_gaps,3);
    }
    assert.equal(page({energy:'3'}).total,2);
    for(const [shape,N,T,transfers] of [
      ['branched_component',1628,232,2420],['extended_balanced_path',7152,1899,10844],
      ['path_with_internal_face_sum',16447,4607,24665]
    ]){
      const three=p.groups.filter(g=>g.edges===3 && g.shape===shape);
      const stats=summarize(three);
      assert.deepEqual([stats.count,stats.tagged],[N,T]);
      assert.equal(stats.perSeam,transfers/(6*N));
    }
  }else if(radius==='2582'){
    const expanded=gunzipSync(packed);
    const unpacked=await decode(p,expanded);
    assert.deepEqual(unpacked,index);
    expanded[7]^=1;
    await assert.rejects(decode(p,expanded),/disagree/);
    json[33]^=1;
    await assert.rejects(verifyProfile(run,json),/disagree/);
    await assert.rejects(verifyProfile('level202-r3000',read('profiles/'+run+'.json')),/disagree/);
  }
  console.log(run,all.count,'complete footprints,',all.tagged,'with a delivery,',all.z,'with Z. Verified.');
}
// The command-line export writes one row per complete footprint of the smallest cut, in ID order.
{
  const run='level202-r2582',p=await verifyProfile(run,read('profiles/'+run+'.json'));
  const csv=execFileSync(process.execPath,[new URL('formation-csv.mjs',import.meta.url).pathname,'--run',run],
    {encoding:'utf8',maxBuffer:1<<28,stdio:['ignore','pipe','pipe']});
  const lines=csv.split('\r\n');
  assert.equal(lines.pop(),'');
  assert.equal(lines.length,p.footprints+1);
  assert.equal(lines[0],['run','component_id',...readingColumns].join(','));
  const ids=lines.slice(1).map(line=>BigInt(line.split(',')[1]));
  assert.ok(lines.slice(1).every(line=>line.startsWith(run+',')) && ids.every((id,i)=>!i||ids[i-1]<id));
  console.log('The command-line export lists',p.footprints,'footprints of',run+'.');
}
