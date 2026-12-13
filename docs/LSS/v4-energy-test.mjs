// Offline checks against the authenticated directory, arrival records and player.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {files,pin} from './v4-archive.js';
import {census,releaseSlot} from './v4-catalogue.js';
import {compareEnergy,energyPanel,energyReading,footprint,isolated,loadEnergy} from './v4-energy.js';
import {decodeHistory,historyURL,simulate} from './v4-player-kernel.js';

const load=name=>readFile(new URL(name,files));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-12,x+' vs '+y);
let corrupt='lapse.json';
globalThis.fetch=async url=>{
  assert.ok(url.href.startsWith(files.href));
  const bytes=await readFile(url);
  if(url.href===new URL(corrupt,files).href) bytes[0]^=1;
  return new Response(bytes);
};
await assert.rejects(loadEnergy(),/Digest mismatch/);
corrupt='three_way.json';
await assert.rejects(loadEnergy(),/Digest mismatch/);
corrupt='energy_index.json';
await assert.rejects(loadEnergy(),/Digest mismatch/);
corrupt='';
const data=await loadEnergy(), {index,study}=data, c=await census();
const history=await decodeHistory(await readFile(historyURL));
const blob=await load('energy_index.bin'), dir=await load('directory.json');
assert.equal(digest(blob),index.sha256);
assert.equal(digest(dir),index.directory_sha256);
assert.equal(index.directory_sha256,c.index_sha256);
assert.equal(index.absolute_rest_energy,null);
for(const file of ['eligible.json','arrivals.json','beat.json'])assert.equal(digest(await load(file)),index.files[file]);

// Independently unpack each bit, including members straddling byte boundaries.
let count=0,members=0,mixed=0,balanced=0;
for(const cl of JSON.parse(dir).classes){
  const name='shape/'+cl.id, g=index.groups[name];
  assert.deepEqual([g.size,g.count,g.shape,g.code],[cl.size,cl.count,cl.shape,cl.code]);
  const raw=blob.subarray(g.byte_offset,g.byte_offset+g.bytes);
  assert.equal(digest(raw),g.sha256);
  const bins=Array(g.size+1).fill(0);
  let bit=0;
  for(let j=1;j<=g.count;j++){
    let n=0;
    for(let k=0;k<g.size;k++,bit++) n+=(raw[bit>>3]>>(bit&7))&1;
    bins[n]++;
    if(j<=8||j===g.count){
      const entry=footprint(index,blob,name,j);
      assert.equal(entry.outcomes.filter(x=>x==='UL').length,n);
      assert.deepEqual(entry.separate_tests,index.profiles[g.size+'/'+n]);
    }
  }
  assert.deepEqual(bins,g.by_moved);
  assert.equal(bins.reduce((a,v,i)=>a+i*v,0),cl.moving);
  count+=g.count;members+=bit;mixed+=g.count-bins[0]-bins[g.size];
  if(g.size%2===0)balanced+=bins[g.size/2];
}
assert.deepEqual([count,members,mixed,balanced],[11435610,12498174,505949,442178]);
assert.throws(()=>footprint(index,blob,'shape/2',0));
assert.throws(()=>footprint(index,blob,'shape/2',index.groups['shape/2'].count+1));

// The release reader and the footprint reader must agree on the very same member.
const eligible=JSON.parse(await load('eligible.json')).issuer_index;
const arrivals=await load('arrivals.bin');
assert.equal(digest(arrivals),JSON.parse(await load('arrivals.json')).binary_sha256);
let linked=0, missing=0, panels=0;
for(const [i,family] of eligible.groups.entries()){
  const name='release/'+i, g=index.groups[name];
  assert.deepEqual(study.groups[name],{count:g.count,panels:Object.keys(g.panels)});
  assert.equal(family.count,g.count);
  assert.deepEqual(family.panels,Object.keys(g.panels));
  assert.equal(digest(blob.subarray(g.byte_offset,g.byte_offset+g.bytes)),g.sha256);
  for(let j=0;j<g.count;j++){
    const pos=g.byte_offset+32*j,code=blob.readUInt32LE(pos+4), member=blob.readUInt32LE(pos+8);
    for(let k=0;k<3;k++)assert.equal(blob.readInt32LE(pos+20+4*k),arrivals.readInt32LE(3*family.byte_offset+12*j+4*k));
    if(!code){assert.equal(member,0);missing++;continue;}
    const x=footprint(index,blob,'shape/'+(code>>>24),code&0xffffff);
    assert.equal(x.outcomes[member-1],g.write_AH===0?'LU':'UL');
    linked++;
  }
  for(const id of family.panels){
    const p=energyPanel(data,id), s=study.panels[id], h=history.panels[id];
    assert.equal(p.gate_reference,h.gate_reference);
    assert.equal(g.write_AH,h.write_AH);
    assert.deepEqual(p.minimum_mean_interval,s.lift_minimum);
    assert.deepEqual(p.conserved_duration_excess_interval,s.excess_per_sweep);
    const a=p.bounded_sweep;
    assert.deepEqual(Object.keys(a),['sharp','plus','minus']);
    for (const [name,w] of Object.entries(a)){
      assert.ok(Math.abs(w.lower_at_A_count_10-w.observed_fraction)<w.frequency_radius);
      const estimate=data.action.panels[id][name].source_excess;
      assert.ok(w.excess_interval[0]<estimate && estimate<w.excess_interval[1]);
    }
    close(a.sharp.lower_at_A_count_10,simulate(history,h)(10)[0]);
    assert.ok(Math.abs(a.plus.lower_at_A_count_10-a.minus.lower_at_A_count_10)>.028);
    const r=p.return_probability;
    const home=simulate(history,h)(2)[h.charge_A===-3?0:1];
    assert.ok(Math.abs(home-r.lower_home_count_2)<=r.lower_home_radius);
    assert.equal(r.full_arrangement_count_18,s.closure.sharp_9);
    assert.equal(r.full_arrangement_radius,s.closure.sharp_9_radius);
    panels++;
  }
}
assert.deepEqual([linked,missing,panels],[164551,41,12]);
assert.throws(()=>energyPanel(data,'panel_12'));

const home=(x,issuer=false)=>({row:x.row,offset:x.offset,home:x.initial_load,settled:x.settled_load,
  charges:[x.initial,x.settled],issuer});
function pair(example,group){
  const {a,b}=example;
  return {group,a:home(a,example.issuer_delta!=null),b:home(b),manifest_sha256:pin};
}
const lu=pair(c.examples.primary_zero,'strict/0'), ul=pair(c.examples.primary_moving,'strict/3');
for(const r of [lu,ul]){
  const x=isolated(r);
  assert.equal(x.launch,r===lu?'LU':'UL');
  assert.deepEqual(x,isolated({...r,a:r.b,b:r.a}));
  assert.equal(x.field_at,'before repair');
  for(const [j,t] of x.settings.entries()){
    const d=(1.5-j)/36;
    close(t.excess,Math.hypot(Math.PI/4,d)+(r===lu?-d:d));
    close(t.excess*isolated(r===lu?ul:lu).settings[j].excess,(Math.PI/4)**2);
  }
}
const quiet=pair(c.examples.quiet,'quiet');
assert.equal(isolated(quiet).one_word_excess,0);
const loadOnly=isolated({...quiet,b:{...quiet.b,settled:1,home:1}});
assert.equal(loadOnly.reader,'load');
for(const t of loadOnly.settings){close(t.excess,Math.PI/4);close(t.p1,.5);close(t.p2,1);}
assert.deepEqual(isolated(pair(c.examples.idle_equal,'quiet')).alternatives,[0,Math.PI/4]);
for(const group of ['abstained','boundary'])assert.ok(isolated({group}).reason);
assert.ok(isolated({...quiet,b:{...quiet.b,settled:2,charges:[-3,-3]}}).reason);

// The same archived pair selects a different orientation and field on booking.
const r={...pair(c.witnesses.formed_to_partner,'strict/0'),route:'formed_to_partner',issuerDelta:-3};
const booked=await compareEnergy(r,{group:'formed_to_partner/-3'},c);
assert.deepEqual(booked.isolated.order,[r.a.offset,r.b.offset]);
assert.deepEqual(isolated(r).order,[r.b.offset,r.a.offset]);
assert.equal(booked.isolated.field_at,'release');
close(booked.isolated.settings[1].excess,Math.hypot(Math.PI/4,15/216)-15/216);
assert.deepEqual(isolated({...r,a:r.b,b:r.a},true),booked.isolated);
const shape={group:'shape/2',number:2};
corrupt='energy_index.bin';
await assert.rejects(compareEnergy(lu,shape,c),/Digest mismatch/);
corrupt='';
const mixedPair=await compareEnergy(lu,shape,c);
assert.deepEqual(mixedPair.footprint.outcomes,['LU','UL']);
close(mixedPair.footprint.separate_tests.separate_sharp_means_sum[0],2*Math.hypot(Math.PI/4,1/24));
assert.match(energyReading(mixedPair),/1\.573005/);
await assert.rejects(compareEnergy(ul,shape,c));
await assert.rejects(compareEnergy(lu,shape,{index_sha256:'invalid'}));

// Release 0, entry 4967. A began empty. H was the double. B was the quiet booking.
const request={group:'release/0',number:4967};
const pos=index.groups[request.group].byte_offset+32*(request.number-1);
const ex=history.examples.find(x=>x.owners[0]===1442341204);
assert.deepEqual([0,12,16].map(j=>blob.readUInt32LE(pos+j)),ex.owners);
assert.equal(blob.readUInt32LE(pos+4),2**24+2532980);
assert.equal(blob.readUInt32LE(pos+8),1);
const owner=i=>({offset:ex.owners[i],row:ex.rows[i],home:ex.arrival[i][2],issuer:i===0,settled:i===2?0:1,
  charges:[ex.arrival[i][2]===2?-3:0,i===0?-ex.booked[0]:0]});
const a=owner(0);
a.contacts=[{slot:ex.birth[1],status:1,booking:null},{slot:ex.gate[1],status:0,booking:ex.booked}];
assert.equal(releaseSlot(a),ex.birth[1]);
const release={manifest_sha256:pin,preparation:ex,group:'strict/-3',a,b:owner(1)};
const result=await compareEnergy(release,request,c);
assert.equal(result.absolute_rest_energy,null);
assert.equal(result.isolated.launch,'UL');
assert.deepEqual(result.isolated.order,[ex.owners[1],ex.owners[0]]);
assert.deepEqual(result.isolated.settings.map(s=>s.excess.toFixed(6)),['0.828169','0.799410']);
assert.deepEqual(Object.keys(result.two_link),ex.panels);
assert.match(energyReading(result),/55\.62%/);
assert.match(energyReading(result),/37\.97%/);
assert.match(energyReading(result),/35\.59%/);
await assert.rejects(compareEnergy({...release,group:'quiet',b:owner(2)},request,c));
console.log('Verified all 104 footprint classes, 164592 release links, 12 panels and isolated comparisons.');
