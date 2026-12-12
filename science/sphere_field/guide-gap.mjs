// node science/sphere_field/guide-gap.mjs [RER checkout] [--save]
// --save creates the first record. Ordinary replay reads the saved record.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ElectricField,rational as Q,showFraction as show} from '../../docs/LSS/electric-field.js';

const args=process.argv.slice(2), paths=args.filter(a=>a!=='--save');
assert(paths.length<=1 && !paths[0]?.startsWith('-') && args.length<=paths.length+1,
  'Usage: node science/sphere_field/guide-gap.mjs [RER checkout] [--save]');
const rer=paths[0]??fileURLToPath(new URL('../../../reverse-engineering-reality/',import.meta.url));
const root=resolve(rer,'model/candidate_laws/reciprocal_seam');
const out=resolve(root,'openwave/row_02/field_mass/guide.json');
const sha=raw=>createHash('sha256').update(raw).digest('hex');
const digests={};
function load(file,expected){
  const raw=readFileSync(resolve(root,file));
  assert.equal(sha(raw),expected,file);
  digests[file]=expected;
  return JSON.parse(raw);
}
const run='level202-r7904';
const manifestHash='c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac';
const manifest=load('runs/'+run+'/manifest.json',manifestHash);
const inner=load('openwave/row_04/phase-aperture.json','de1d0a637387f348154a8cbeba6578b70a9e062789adac0b318fba2596782020');
const halo=load('openwave/row_04/persistence-halo.json','ce0d31c8f67577f74d7dadfe7180983676201466ad2c3433eeae716010045f31');
assert.equal(manifest.release,'20261203-electric-seams-v1');
assert.equal(manifest.run,run);
assert.equal(halo.inner_sha256,digests['openwave/row_04/phase-aperture.json']);
for(const camera of [inner,halo]){
  assert.equal(camera.manifest_sha256,manifestHash);
  assert.equal(camera.run,run);
  assert.equal(camera.center,1557806886);
}

const zero=Q(0), add=(a,b)=>Q(a.n*b.d+b.n*a.d,a.d*b.d), sub=(a,b)=>Q(a.n*b.d-b.n*a.d,a.d*b.d);
const mul=(a,b)=>Q(a.n*b.n,a.d*b.d), div=(a,b)=>Q(a.n*b.d,a.d*b.n);
const source=[1557806101,1557806109,1557806106,1557806129,1557806140,1557806134];
const taps=[[1557806101,1557806109],[1557806128,1557806131],[1557806105,1557806107],[1557804600,1557804552]];
const sides=f=>f.map((v,i)=>[v,f[(i+1)%f.length]]);
const key=(a,b)=>a<b?a+'_'+b:b+'_'+a;
const sorted=(a,b)=>a[0]-b[0] || a[1]-b[1];
const enrolled=rows=>rows.filter(g=>g[2]!==null).sort(sorted).map(([a,b])=>[a,b]);
const all=enrolled([...inner.gateways,...halo.gateways]);
assert.equal(all.length,halo.enrolled_slots.length);
function contact([from,to]){
  const i=all.findIndex(([a,b])=>key(a,b)===key(from,to));
  assert(i>=0);
  const [first,second]=halo.enrolled_slots[i];
  return {from,to,slots:from<to?[first,second]:[second,first]};
}

// Enumerate simple six-cycles once from their least address, smaller neighbour first.
function hexagons(edges){
  const adjacent=new Map(edges.flat().map(a=>[a,[]])), faces=[];
  for(const [a,b] of edges){
    adjacent.get(a).push(b);
    adjacent.get(b).push(a);
  }
  function extend(path){
    const n=adjacent.get(path.at(-1)), start=path[0];
    if(path.length===6){
      if(n.includes(start) && path[1]<path.at(-1)) faces.push(path);
      return;
    }
    for(const v of n) if(v>start && !path.includes(v)) extend([...path,v]);
  }
  for(const a of adjacent.keys()) extend([a]);
  return faces.sort((a,b)=>{
    const i=a.findIndex((x,j)=>x!==b[j]);
    return i<0?0:a[i]-b[i];
  });
}

function chart(wide){
  const edges=wide?all:enrolled(inner.gateways), faces=hexagons(edges);
  assert.equal(faces.length,wide?231:188);
  const receivers=taps.slice(0,wide?4:3);
  const rims=faces.map(f=>new Set(sides(f).map(([a,b])=>key(a,b))));
  // Orient each measured face by the signed outward reading on its sole exposed tap.
  const ids=receivers.map(([a,b])=>{
    const matches=rims.flatMap((r,i)=>r.has(key(a,b))?[i]:[]);
    assert.equal(matches.length,1);
    const i=matches[0], f=faces[i];
    if(f[(f.indexOf(a)+1)%6]!==b) faces[i]=[f[0],...f.slice(1).reverse()];
    return i;
  });
  assert.deepEqual(ids,wide?[83,84,85,35]:[55,56,57]);
  assert.deepEqual(faces[ids[0]],source);
  const neighbours=i=>rims.flatMap((r,j)=>j!==i && [...r].some(s=>rims[i].has(s))?[j]:[]);
  for(const i of ids.slice(0,3)){
    const expected=ids.filter(j=>j!==i && (j!==ids[3] || i===ids[1]));
    assert.deepEqual(neighbours(i),expected.sort((a,b)=>a-b));
    for(const j of expected){
      assert.equal(sides(faces[i]).filter(([a,b])=>sides(faces[j]).some(([u,v])=>a===v&&b===u)).length,1);
    }
  }
  const component=new Set([ids[0]]);
  for(const i of component) for(const j of neighbours(i)) component.add(j);
  return {edges,faces,receivers,metadata:{radius:wide?halo.radius:inner.radius,
    enrolled:edges.length,hexagons:faces.length,
    component:[...component].map(i=>({index:i,cycle:faces[i],neighbours:neighbours(i)})),
    receivers:receivers.map((pair,j)=>({...contact(pair),face:ids[j]}))}};
}

// Only the launcher sets the unit magnetic impulse. All readings use the two electric ports.
function acquire({edges,faces,receivers},winding,pilot=false){
  const initial=sides(source).map(([a,b])=>[a,b,Q(winding)]);
  const field=new ElectricField(edges,faces,initial);
  if(pilot) field.faces.get(source.join(',')).magnetic=Q(1);
  const rows=[];
  for(let n=0;n<=12;n++){
    if(n) field.step();
    const outward=receivers.map(([a,b])=>field.read(a,b));
    const peer=receivers.map(([a,b])=>field.read(b,a));
    outward.forEach((x,i)=>assert.deepEqual(add(x,peer[i]),zero));
    rows.push({n,outward,peer});
  }
  return rows;
}

function increments(rows){
  return rows.map(({outward},n)=>n?outward.map((x,i)=>sub(x,rows[n-1].outward[i])):null);
}

// The pilot is a local kick from quiet electric ports. A neighbouring tap has
// zero pre-kick and first increments. The only adjacent first increment is at
// the launcher. Its unknown gain divides out before any diagonal term enters.
function read(traces,wide){
  const calibration=increments(traces.pilot), x=increments(traces.forward);
  assert(calibration[1].slice(1).every(q=>q.n===0n));
  const a=div(calibration[2][1],calibration[1][0]);
  assert.deepEqual(div(calibration[2][2],calibration[1][0]),a);
  const T=n=>sub(x[n][0],x[n][2]), S=n=>x[n].slice(0,3).reduce(add,zero);
  const coefficient=div(T(2),T(1));
  const prediction=sub(sub(Q(2),coefficient),mul(Q(3),a));
  // Swapping the first and third taps fixes the middle and its side link.
  // Their difference T therefore has the same recurrence on both charts.
  // At radius 24 the whole triangle is cyclically symmetric. A separate
  // pilot fit at n=2 identifies a without using a launch condition.
  if(!wide){
    const contrast=n=>sub(calibration[n][0],calibration[n][2]);
    const sum=n=>calibration[n].reduce(add,zero);
    const ratio=f=>div(add(f(3),f(1)),f(2));
    assert.deepEqual(div(sub(ratio(sum),ratio(contrast)),Q(3)),a);
  }
  // On the wider aperture, one formerly exposed side of the middle face
  // becomes a shared link. Its diagonal changes by b-a. Use S2 to calibrate
  // that change. The narrow S2 tests the predicted rest gap.
  const restCoefficient=sub(Q(2),prediction);
  const excess=sub(S(2),mul(restCoefficient,S(1)));
  const b=wide?add(a,div(sub(excess,mul(a,x[1][3])),x[1][1])):null;
  const localSquaredGap=wide?sub(prediction,mul(Q(4),b)):null;
  const measured=wide?null:sub(Q(2),div(S(2),S(1)));
  if(!wide) assert.deepEqual(prediction,measured);
  const held=[];
  for(let n=3;n<=12;n++){
    const k=n-1, lateral=x[k][3]??zero;
    const isolated=sub(mul(restCoefficient,S(k)),S(k-1));
    const change=wide?mul(sub(b,a),x[k][1]):zero;
    const corrected=add(add(isolated,change),mul(a,lateral));
    assert.deepEqual(T(n),sub(mul(coefficient,T(k)),T(k-1)));
    assert.deepEqual(corrected,S(n));
    held.push({n,isolated,change,lateral,corrected,observed:S(n),miss:sub(S(n),isolated)});
  }
  return {a,T1:T(1),T2:T(2),S1:S(1),S2:S(2),prediction,measured,
    S2_role:wide?'calibrate the exposed-side coefficient':'check the uniform mode',
    b,localSquaredGap,held};
}

function trial(wide){
  const geometry=chart(wide);
  const traces={pilot:acquire(geometry,0,true),forward:acquire(geometry,3),
    reverse:acquire(geometry,-3),blank:acquire(geometry,0)};
  traces.forward.forEach(({outward},n)=>outward.forEach((x,i)=>{
    assert.deepEqual(add(x,traces.reverse[n].outward[i]),zero);
    assert.deepEqual(traces.blank[n].outward[i],zero);
  }));
  const fit=read(traces,wide);
  assert.deepEqual(fit.a,Q(1,9));
  assert.deepEqual(fit.prediction,Q(4,9));
  if(wide){
    assert.deepEqual(fit.b,Q(1,9));
    assert.deepEqual(fit.localSquaredGap,zero);
  }
  assert.deepEqual(fit.held[0].miss,wide?Q(1,243):zero);
  return {...geometry.metadata,traces,fit};
}

const result={release:manifest.release,run,seed:manifest.seed,center:inner.center,sha256:digests,
  instrument_sha256:sha(readFileSync(new URL('../../docs/LSS/electric-field.js',import.meta.url))),
  replay_sha256:sha(readFileSync(new URL(import.meta.url))),
  domain:'Commissioned field on enrolled hexagons. One step per local record after launch. Outward and peer in e/3.',
  launch:sides(source).map(contact),
  preparations:'Pilot B=1 on source, E=0. Other arms B=0, E=+3, -3 or 0 around source, zero elsewhere.',
  assumptions:'Linear source-free recurrence with uniform neighbour gain a, exposed-side weight b and common local term. The first and third taps are interchangeable. At radius 24 all three taps are cyclically equivalent.',
  fit:'a from pilot. T = first minus third increment. S = sum of first three increments. Gap in 2 - 2 cos(theta). Held predictions at records 3 to 12 use the preceding two readings. Null b and localSquaredGap indicate non-identification.',
  charts:[trial(false),trial(true)]};
const text=JSON.stringify(result,(_,v)=>typeof v?.n==='bigint'?show(v):v,2)+'\n';
if(args.includes('--save')) writeFileSync(out,text,{flag:'wx'});
else assert.equal(readFileSync(out,'utf8'),text,'Guide receipt differs');
console.log('Guide squared gap 4/9. At record 3 the wider aperture contributes 1/243. Both corrected through record 12.');
