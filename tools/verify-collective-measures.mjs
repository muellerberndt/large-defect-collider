#!/usr/bin/env node
// Offline replay. Recover the exact RER table from the public client, recompute
// every spanning-tree count and panel, and reject mismatched catalogue records.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {groupAt,loadCollective,loadPatterns} from '../docs/LSS/v4-collective.js';
import {groupMeasures,loadMeasures} from '../docs/LSS/v4-collective-measures.js';

if(process.argv.includes('--help')){
  console.log('node tools/verify-collective-measures.mjs\nChecks every v4 collective date, pattern and one-sweep panel offline.');
  process.exit(0);
}
const root=new URL('../docs/LSS/data/reciprocal_seam_v4/',import.meta.url);
let corrupt;
globalThis.fetch=async url=>{
  const raw=readFileSync(new URL(url));
  if(corrupt&&String(url).endsWith(corrupt))raw[raw.length-1]^=1;
  return new Response(raw);
};
const sha=b=>createHash('sha256').update(b).digest('hex');
const c=await loadCollective(),patterns=await loadPatterns(c),g=await groupAt(c,0);
for(corrupt of ['collective-measures.json','collective/returns.bin','collective/measures-00.bin.gz'])
  await assert.rejects(groupMeasures(c,g),/differs from its receipt/);
corrupt=null;
await assert.rejects(loadMeasures({...c,run:'another'}),/Wrong cut/);
for(const bad of [{id:g.id+3},{pattern:g.pattern+1},{flags:g.flags^1},{rows:g.rows.toReversed()},{position:g.position+1}])
  await assert.rejects(groupMeasures(c,{...g,...bad}),/does not match/);
const m=await loadMeasures(c);
for(const [file,digest] of Object.entries(m.catalogue_sha256))
  assert.equal(sha(readFileSync(new URL(file,root))),digest);

// Optimize the dual lower bound directly over the supporting angle, without
// using any root or weight from the RER construction.
for(const f of [0,-1])for(let n=1;n<=15;n++){
  const {probability,lower}=m.by_field_and_unlike[f][n];
  const g=Math.PI/4,h=Math.hypot(g,(2*f+3)/72);
  assert.ok(Math.abs((1-(g*Math.sin(h)/h)**2)**n-probability)<1e-14);
  const dual=x=>{
    const s=Math.sin(x),d=1-Math.cos(x),a=(s-x*Math.cos(x))/d,b=x*s/d-1;
    return a-Math.sqrt(probability)*Math.hypot(a,b);
  };
  let a=2.332,b=Math.PI;
  for(let k=0;k<90;k++){
    const u=(2*a+b)/3,v=(a+2*b)/3;
    if(dual(u)<dual(v))a=u;else b=v;
  }
  const gap=dual((a+b)/2)-lower;
  assert.ok(gap>0&&gap<2e-12);
}

// Keep strict links fixed and test connectivity by reachability.
function cuts(t){
  const list=[];
  for(let s=0;s<2**t.quiet.length;s++){
    const subset=t.quiet.filter((_,i)=>s&(1<<i));
    if(subset.length!==t.repairs-1)continue;
    const seen=new Set([0]),edges=t.strict.concat(subset);
    for(let i=0;i<t.homes;i++)for(const [u,v] of edges)if(seen.has(u)||seen.has(v))seen.add(u).add(v);
    if(seen.size===t.homes)list.push(subset);
  }
  assert.ok(list.length>0);
  return list;
}

const N=139530,M=885430,head=16+N*14,raw=Buffer.alloc(head+M*6);
raw.write('RGC1');raw.writeUInt32LE(1,4);raw.writeUInt32LE(N,8);raw.writeUInt32LE(M,12);
let at=0,home=head,unheard=0,last=0,all=0,some=0,positive=0;
const correlated={},counts={},unitNegative={};
let missing=0,unitJoint=0;
for(const t of c.topologies){
  const trees=cuts(t);
  const histogram=correlated[t.id]={};
  for(const p of patterns.get(t.id)){
    const ns=trees.map(tree=>tree.filter(([u,v])=>p.homes[u][1]!==p.homes[v][1]).length);
    const lo=Math.min(...ns),hi=Math.max(...ns);
    for(let i=0;i<p.count;i++){
      const group=await groupAt(c,at),r=await groupMeasures(c,group);
      assert.equal(r.group,group.id);
      assert.equal(r.flags,group.flags);
      assert.equal(r.cycles,t.cycles);
      // At most 3 ports per home. Each strict or quiet internal link uses two.
      const slots=6*t.repairs-2*(t.repairs+t.bridges);
      assert.ok(group.observers<=slots);
      if(group.charge===-128)missing++;
      else {
        assert.ok(group.charge<=group.observers-3*t.repairs);
        assert.ok(group.charge<=2-t.repairs-2*t.cycles && group.charge<0);
        if(group.charge===-3){
          const key=[t.repairs,t.cycles].join('/');
          unitNegative[key]=(unitNegative[key]??0)+1;
          if(!t.cycles&&!(group.flags&3)&&(lo>0||p.ends.some(Boolean)))unitJoint++;
        }
      }
      assert.equal(r.pattern,p.id);
      assert.equal(r.topology,t.id);
      assert.equal(r.measured_gravitational_mass,null);
      assert.equal(r.measured_rest_energy,null);
      const j=16+14*at++;
      raw.writeBigUInt64LE(BigInt(r.group),j);
      raw.writeUInt16LE(r.topology,j+8);raw.writeUInt16LE(r.pattern,j+10);
      raw[j+12]=r.repairs;raw[j+13]=r.flags;
      let have=0;
      r.centres.forEach((x,k)=>{
        const d=x.observer_zero_receipt;
        assert.equal(x.row,group.rows[k]);
        raw.writeUInt32LE(x.home,home);raw.writeUInt16LE(d??65535,home+4);home+=6;
        if(d===null)unheard++;
        if(d===m.horizon)last++;
        if(d>0&&d<m.horizon){
          have++;
          assert.equal(x.lapse_upper,1+1/(m.horizon-d));
          assert.equal(x.exclusion,null);
        }else{
          assert.equal(x.lapse_upper,null);assert.equal(x.lapse_upper_exact,null);assert.ok(x.exclusion);
        }
      });
      if(have===r.centres.length)all++;else if(have)some++;
      assert.deepEqual(r.unlike_bridges_min_max,[lo,hi]);
      const key=t.cycles?'cut':group.flags&3?'open_tree':'closed_tree';
      assert.equal(r.scope,{cut:'spanning tree cuts',open_tree:'isolated reporting fragment',closed_tree:'isolated whole tree'}[key]);
      const inc=k=>counts[k]=(counts[k]??0)+1;
      inc(key);if(lo>0)inc(key+'_lower_return');if(lo!==hi)inc('cut_sensitive');
      if(key==='closed_tree'&&(lo>0||p.ends.some(Boolean))){
        histogram[group.charge]=(histogram[group.charge]??0)+1;
        positive++;
      }
      for(const f of [0,-1]){
        const bank=m.by_field_and_unlike[f];
        assert.equal(r.separate_return_test[f],bank[t.repairs].probability);
        const keys=lo===hi?[t.repairs+lo]:[t.repairs+lo,t.repairs+hi];
        assert.deepEqual(Object.keys(r.return_test[f]).map(Number),keys);
        for(const k of keys)assert.deepEqual(r.return_test[f][k],bank[k]);
      }
    }
  }
}
assert.deepEqual([at,home,unheard,last,all,some,positive],[N,raw.length,21843,101,136036,54,134242]);
assert.deepEqual(unitNegative,{'3/0':2565,'3/1':42,'4/0':24});
assert.equal(missing,23);assert.equal(unitJoint,2578);
assert.deepEqual(counts,m.counts);assert.deepEqual(correlated,m.correlated);
assert.equal(sha(raw),m.source_sha256['collective_dates.bin']);
assert.equal(sha(raw),'a52a388e12a91b83ca17f46da4700716be957c73cc49d46794ca88ed9e11032b');
console.log('Verified '+N+' v4 groups, '+M+' member dates, all cut extrema, joint-count histograms, 30 return panels and tamper controls.');
