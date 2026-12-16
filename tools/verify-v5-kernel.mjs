#!/usr/bin/env node
// The regular test is local to the Collider. --native RER also builds the
// production simulator and verifies the native owner files on two nested cuts.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {repair,simulate,charges,loads,initialLabel,law} from '../docs/LSS/v5-kernel.js';
import {cone,sphere,portLabels,siteSeed,centre} from '../docs/LSS/v5-contacts.js';
import {decodeOwner} from '../docs/LSS/v5-owner.js';
import {nativeRegion} from '../docs/LSS/native-settlement.js';

const root=fileURLToPath(new URL('..',import.meta.url));
const dir=join(root,'science/reciprocal_seam_v5');
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const receipt=read(join(dir,'small.json'));
const ports=read(join(root,'docs/LSS/data/reciprocal_seam_v5/ports.json'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const digest=file=>sha(readFileSync(file));
assert.equal(receipt.law,law);
assert.equal(digest(join(dir,'primary.cpp')),receipt.source['primary.cpp']);
const wasm=readFileSync(join(root,'docs/LSS/engine/lss.wasm'));
const {instance:{exports:k}}=await WebAssembly.instantiate(wasm);

// Check all seven-by-seven columns, contact conservation, reversed orientation,
// and the unchanged strict and whole-exchange terms of the electric ABI.
for(let a=0;a<7;a++)for(let b=0;b<7;b++){
  assert.equal(charges[a],k.electric_charge_thirds(a));
  const diff=loads[a]-loads[b],odd=Math.abs(diff)===1;
  const terms=repair(a,b,-2);
  assert.equal(terms.length,odd?2:Math.abs(diff)===2?4:1);
  assert.ok(Math.abs(terms.reduce((s,t)=>s+t.amplitude**2,0)-1)<1e-14);
  for(const t of terms){
    assert.equal(loads[t.left]+loads[t.right],loads[a]+loads[b]);
    assert.equal(t.flux+2,charges[t.left]-charges[a]);
    assert.equal(t.flux+2,charges[b]-charges[t.right]);
    const op=Number(odd&&t.left!==a);
    const raw=Array.from({length:k.electric_term_count(op,a,b)},(_,j)=>
      Array.from({length:6},(_,i)=>k.electric_term_value(op,a,b,j,i)));
    assert.ok(raw.some(([x,y,amp,c,tag,j])=>x===t.left&&y===t.right&&j===t.flux+2&&
      (odd?t.amplitude===Math.SQRT1_2:amp===2*t.amplitude)&&
      (Math.abs(diff)!==2||tag===t.collar[1])&&
      (Math.abs(diff)!==2||c===t.collar[0])));
    if(odd)assert.equal(loads[t.left],Math.floor((loads[a]+loads[b])/2)+t.collar[0]);
  }
  for(let shot=0;shot<5;shot++){
    const opts={seed:'18446744073709551615',shot,keys:[99n,17n]};
    const x=simulate([a,b],[[0,1]],opts),y=simulate([a,b],[[1,0]],opts);
    assert.deepEqual(x.labels,y.labels);
    assert.equal(x.electric[0]+y.electric[0],0);
    if(odd)assert.equal(x.visits[0].coin+y.visits[0].coin,1);
    else assert.equal(x.visits[0].coin,y.visits[0].coin);
  }
}
assert.throws(()=>simulate([1,6],[[0,1],[1,0]]),/only once/);
assert.throws(()=>simulate([1,6],[[0,1]],{keys:[2,2]}),/distinct/);
assert.throws(()=>initialLabel(1,1,2**54),/unsigned/);
assert.throws(()=>repair(1,7),/0 to 6/);
assert.throws(()=>simulate([0,1,2,3,4],[[0,1],[0,2],[0,3],[0,4]]),/three/);
assert.throws(()=>simulate([0,6],[[0,1]],{links:[1,2]}),/one initial link/);
const withField=simulate([1,6],[[0,1]],{links:[-4]});
assert.equal(withField.visits[0].flux,simulate([1,6],[[0,1]]).visits[0].flux);
assert.equal(withField.electric[0],withField.visits[0].flux-4);
const left=simulate([1,6,3,0],[[0,1],[2,3],[1,3]]);
const right=simulate([1,6,3,0],[[2,3],[0,1],[1,3]]);
assert.deepEqual(left.labels,right.labels);
assert.deepEqual(left.visits,[right.visits[1],right.visits[0],right.visits[2]]);
const file=join(root,'tools/v5.mjs');
for(const name of ['v3','v4']){
  const denied=spawnSync(process.execPath,[file,'--law',name,'repair','0','1']);
  assert.equal(denied.status,2);
}
function checkSphere(r){
  const a=sphere(ports,r.level,receipt.seed,receipt.shot);
  const {records,keys}=a,n=r.owners;
  const sim=simulate(a.initial,records.map(e=>e.owners),{keys,seed:receipt.seed,shot:receipt.shot});
  const data=Buffer.alloc(12*n,255),div=new Int32Array(n);
  for(let i=0;i<n;i++){
    data[12*i]=a.initial[i];data[12*i+1]=a.final[i];data[12*i+11]=a.reference[i];
  }
  for(const [idx,v] of sim.visits.entries()){
    const {slots:[s,t],coin,flux}=records[idx],i=v.i,j=v.j;
    assert.equal(v.coin,coin);assert.equal(v.flux,flux);
    data[12*i+2+s]=v.left;data[12*j+2+t]=v.right;
    data[12*i+5+s]=v.outLeft;data[12*j+5+t]=v.outRight;
    if(coin!=null){
      data[12*i+8+s]=coin;
      data[12*j+8+t]=v.status===2?1-coin:coin;
    }
    div[i]+=flux;div[j]-=flux;
  }
  for(let i=0;i<n;i++)assert.equal(div[i],charges[a.final[i]]-charges[a.initial[i]]);
  assert.equal(sha(data),r.output['visits.u8']);
  const p=r.primary;
  assert.deepEqual(a.summary,{offers:p.enrolled_all_owners,strict:p.strict_all_owners,
    odd:p.odd_all_owners,exchanges:p.exchanges_all_owners,equal:p.quiet_all_owners,
    residualStrict:p.residual_strict_all_owners,residualOdd:p.residual_odd_all_owners,
    referenceCounts:p.core_reference_counts,fluxSquared:r.electric.sum_primary_flux_squared});
  assert.ok(a.summary.residualStrict>0);
  if(r.level===1){
    const changed=sphere(ports,1,receipt.seed,1);
    assert.notDeepEqual(changed.records.map(x=>x.coin),records.map(x=>x.coin));
    assert.deepEqual(changed.records.map(x=>x.owners),records.map(x=>x.owners));
  }
}
for(const level of receipt.levels)checkSphere(level);
console.log('v5 · all 49 columns, 6,800 owners and the full recorded placements match the native receipts.');

function checkNative(rer,work){
  const lawPath=join(rer,'model/candidate_laws/reciprocal_seam');
  const coupled=join(lawPath,'coupled');
  const tables=join(work,'tables.bin'),exe=join(work,'primary');
  for(const file of ['coupled_run.cpp','boundary_closure.hpp'])assert.equal(digest(join(coupled,file)),receipt.source[file]);
  writeFileSync(tables,gunzipSync(readFileSync(join(coupled,'tables.bin.gz'))));
  assert.equal(digest(tables),receipt.source['tables.bin']);
  execFileSync(process.env.CXX||'c++',['-O3','-std=c++17','-I'+lawPath,join(dir,'primary.cpp'),'-o',exe,
    ...(process.platform==='darwin'?[]:['-lcrypto'])],{stdio:'inherit'});
  function run(base,n,seed,slice=false){
    const file=name=>join(base,name);
    const args=['--geometry',base,'--owners',String(n),'--seed',String(seed),'--tables',tables,
      '--keys',slice?file('keys.u64'):'implicit','--core',slice?file('core-mask.u8'):'all',
      '--rows',file('rows.u8'),'--summary',file('summary.json'),'--visits',file('visits.u8'),
      '--electric',file('electric.i8'),'--electric-summary',file('electric-summary.json'),'--shot','0'];
    execFileSync(exe,args,{stdio:'inherit'});
    return read(file('summary.json'));
  }
  for(const r of receipt.levels){
    const geometry=nativeRegion({level:r.level,seed:receipt.seed});
    const base=join(work,'level'+r.level);mkdirSync(base);
    const arrays={'neighbors.u32':geometry.peers,'reverse.u8':geometry.back,
      'ports.u8':Uint8Array.from(ports.levels[r.level-1].ports)};
    for(const [name,array] of Object.entries(arrays)){
      assert.equal(sha(array),r.geometry[name]);
      writeFileSync(join(base,name),array);
    }
    run(base,r.owners,receipt.seed);
    for(const [name,hash] of Object.entries(r.output))assert.equal(digest(join(base,name)),hash,name);
  }
  // Two nested halo cuts. Reindex by stable key, never by exploration order.
  function slice(radius){
    const region=nativeRegion({level:202,radius,seed:siteSeed});
    const {owners:n,keys,peers,back,ring}=region;
    const base=join(work,'r'+radius);mkdirSync(base);
    const order=Array.from(keys.keys()).sort((a,b)=>keys[a]-keys[b]);
    const id=new Map(order.map((index,i)=>[index,i]));
    const native=BigUint64Array.from(order,a=>BigInt(keys[a]));
    const adj=new Int32Array(3*n),rev=new Uint8Array(3*n),mouth=new Uint8Array(3*n);
    const core=Uint8Array.from(order,a=>Number(ring[a]<=4));
    for(const [i,a] of order.entries()){
      mouth.set(portLabels(keys[a]),3*i);
      for(let s=0;s<3;s++){
        adj[3*i+s]=id.get(peers[3*a+s])??-1;
        rev[3*i+s]=back[3*a+s];
      }
    }
    const arrays={'keys.u64':native,'neighbors.u32':adj,'reverse.u8':rev,'ports.u8':mouth,'core-mask.u8':core};
    for(const [name,array] of Object.entries(arrays))writeFileSync(join(base,name),array);
    const count=run(base,n,siteSeed,true);
    assert.equal(count.reported_owners,31);
    assert.equal(count.all_core_dependencies_certified,true);
    const ids=order.map((_,i)=>i).filter(i=>core[i]);
    const targets=ids.map(i=>Number(native[i]));
    assert.ok(targets.includes(centre));
    const predictions=cone(targets);
    const bytes={};
    for(const [name,width] of [['rows.u8',48],['visits.u8',12],['electric.i8',8]]){
      const b=readFileSync(join(base,name));
      bytes[name]=Buffer.concat(ids.map(i=>b.subarray(i*width,(i+1)*width)));
    }
    for(const [j,key] of targets.entries()){
      const fields=[['rows.u8',48],['visits.u8',12],['electric.i8',8]].map(([f,size])=>bytes[f].subarray(j*size,(j+1)*size));
      const owner=decodeOwner(key,...fields);
      assert.equal(owner.records.length,3);
      const damaged=Buffer.from(fields[2]);
      damaged[6]^=1;
      assert.throws(()=>decodeOwner(key,fields[0],fields[1],damaged));
      const x=predictions.keys.indexOf(key),v=bytes['visits.u8'];
      assert.equal(v[12*j],predictions.initial[x]);
      assert.equal(v[12*j+1],predictions.final[x]);
      for(const rec of predictions.records){
        const side=rec.owners.indexOf(key);
        if(side<0)continue;
        const slot=rec.slots[side];
        assert.equal(loads[v[12*j+2+slot]],rec.incoming[side]);
        assert.equal(loads[v[12*j+5+slot]],rec.outgoing[side]);
        assert.equal(bytes['electric.i8'].readInt8(j*8+slot)+rec.flux*(side?1:-1),0);
      }
    }
    return {targets,bytes};
  }
  assert.deepEqual(slice(100),slice(104));
  console.log('v5 · 462,400 bytes of archived-format outputs reproduced. Two Level 202 halos agree on 31 complete core records.');
}
if(process.argv[2]==='--native'){
  if(!process.argv[3])throw Error('Use --native PATH_TO_RER.');
  const work=mkdtempSync(join(tmpdir(),'ldc-v5-test-'));
  try{checkNative(resolve(process.argv[3]),work);}
  finally{rmSync(work,{recursive:true,force:true});}
}
