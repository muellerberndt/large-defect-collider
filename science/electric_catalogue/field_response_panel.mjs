// Run from the LDC checkout. Reconstruction uses a mounted level202-r7904 directory.
// node science/electric_catalogue/field_response_panel.mjs --archive RUN_DIRECTORY --write
// node science/electric_catalogue/field_response_panel.mjs --archive RUN_DIRECTORY --hash-inputs --verify
// node science/electric_catalogue/field_response_panel.mjs --verify
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {closeSync, createReadStream, openSync, readFileSync, readSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {ElectricField, rational, showFraction} from '../../docs/LSS/electric-field.js';

const run = 'level202-r7904';
const data = new URL('../../docs/LSS/data/excitations/', import.meta.url);
const receipt = new URL(run + '-field-response-panel.json', data);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const indexBytes = readFileSync(new URL(run + '.json', data));
const index = JSON.parse(indexBytes);
const roster = JSON.parse(readFileSync(new URL('../../docs/data/top-candidates.json', import.meta.url)));
assert.equal(hash(indexBytes), roster.runs[run].measurement_sha256);
const tag = index.weak_branches.lower_z.representative;
const fieldSourceHash = hash(readFileSync(new URL('../../docs/LSS/electric-field.js', import.meta.url)));
const kernelBytes = readFileSync(new URL('../../docs/LSS/engine/lss.wasm', import.meta.url));
const kernel = (await WebAssembly.instantiate(kernelBytes)).instance.exports;
const widths = {'keys.u64':8, 'neighbors.u32':12, 'reverse.u8':3, 'ports.u8':3, 'core-mask.u8':1, 'rows.u8':48, 'electric.i8':8};
const edgeKey = (a, b) => a < b ? [a,b].join(',') : [b,a].join(',');
const direction = (a, b) => a < b ? 1 : -1;
const plus = (a,b) => rational(a.n*b.d + b.n*a.d, a.d*b.d);
const minus = (a,b) => rational(a.n*b.d - b.n*a.d, a.d*b.d);
const product = (a,b) => rational(a.n*b.n, a.d*b.d);

async function acquire(directory, hashAll) {
  const bytes = readFileSync(join(directory, 'manifest.json'));
  const manifest = JSON.parse(bytes);
  assert.equal(hash(bytes), index.native_manifest_sha256);
  assert.equal(manifest.release, index.release);
  assert.equal(manifest.run, run);
  const fds = new Map(), hashes = {};
  for (const [name, width] of Object.entries(widths)) {
    const desc = manifest.files[run+'/material/'+name];
    assert.equal(desc.bytes, width*manifest.owners);
    hashes[name] = desc.sha256;
    const path = join(directory, 'material', name);
    if (hashAll) {
      const digest = createHash('sha256');
      for await (const block of createReadStream(path,{highWaterMark:1<<20})) digest.update(block);
      assert.equal(digest.digest('hex'), desc.sha256);
    }
    fds.set(name, openSync(path, 'r'));
  }
  function read(name, row) {
    assert.ok(row >= 0 && row < manifest.owners);
    const b = Buffer.alloc(widths[name]);
    assert.equal(readSync(fds.get(name), b, 0, b.length, row*b.length), b.length);
    return b;
  }
  const cache = new Map();
  function owner(row) {
    if (cache.has(row)) return cache.get(row);
    const offset = Number(read('keys.u64',row).readBigUInt64LE());
    assert.ok(Number.isSafeInteger(offset));
    const n = read('neighbors.u32',row), e = read('electric.i8',row), m = read('rows.u8',row);
    const entry = {row, offset, core:read('core-mask.u8',row)[0], neighbors:[0,1,2].map(s=>n.readUInt32LE(4*s)),
      reverse:[...read('reverse.u8',row)], material_ports:[...read('ports.u8',row)], gateways:[...m.subarray(4,7)],
      settled_load:m[1], settled_charge_thirds:e.readInt8(6), primary_thirds:[0,1,2].map(s=>e.readInt8(s))};
    cache.set(row, entry);
    return entry;
  }
  function walk(row, slot) {
    const path = [], seen = new Set();
    let r=row, s=slot, complete=true;
    do {
      const a=owner(r), other=a.neighbors[s], t=a.reverse[s], b=owner(other);
      assert.equal(b.neighbors[t],r); assert.equal(b.reverse[t],s);
      const p=a.primary_thirds[s], q=b.primary_thirds[t];
      assert.ok(p === -128 ? q === -128 : p === -q);
      assert.equal(a.gateways[s]>>4, b.gateways[t]>>4);
      assert.equal(a.gateways[s]&3, (b.gateways[t]>>2)&3);
      assert.equal((a.gateways[s]>>2)&3, b.gateways[t]&3);
      complete &&= Boolean(a.core && b.core && p!==-128);
      assert.ok(!seen.has(r)); seen.add(r); path.push([r,s]); assert.ok(path.length<=6);
      r=other; s=(t+1)%3;
    } while(r!==row || s!==slot);
    assert.ok(path.length===5 || path.length===6);
    const id = Math.min(...path.map(([r,s])=>3*owner(r).offset+s));
    const first = path.findIndex(([r,s])=>3*owner(r).offset+s===id);
    return {id, path:[...path.slice(first),...path.slice(0,first)], complete};
  }
  try {
    const centre = walk(tag.row_index,tag.first_slot);
    assert.equal(centre.id,tag.face_id); assert.ok(centre.complete);
    const admitted = [{id:centre.id, depth:0, path:centre.path}], known = new Set([centre.id]);
    const skipped = new Set();
    for (let at=0; at<admitted.length; at++) {
      const home=admitted[at];
      if(home.depth===3) continue;
      for (const [r,s] of home.path) {
        const a=owner(r), opposite=walk(a.neighbors[s],a.reverse[s]);
        if (known.has(opposite.id)) continue;
        known.add(opposite.id);
        if (!opposite.complete) {skipped.add(opposite.id); continue;}
        admitted.push({id:opposite.id, depth:home.depth+1, path:opposite.path});
      }
    }
    admitted.sort((a,b)=>a.depth-b.depth || a.id-b.id);
    const rows = new Set(admitted.flatMap(f=>f.path.map(p=>p[0])));
    return {native_array_sha256:hashes, examined_incomplete_face_ids:[...skipped].sort((a,b)=>a-b),
      owners:[...rows].sort((a,b)=>a-b).map(owner), faces:admitted};
  } finally {for(const fd of fds.values()) closeSync(fd);}
}

function aperture(chart, radius) {
  const owners = new Map(chart.owners.map(a=>[a.row,a]));
  const faces = chart.faces.filter(f=>f.depth<=radius);
  const edges = new Map(), cycles = [], readoutAngles = [];
  for(const f of faces) {
    const cycle = [], angles = [];
    for(const [j,[r,s]] of f.path.entries()) {
      const a=owners.get(r), b=owners.get(f.path[(j+1)%f.path.length][0]), t=a.reverse[s];
      assert.equal(a.neighbors[s], b.row); assert.equal(b.neighbors[t], a.row);
      assert.equal(b.reverse[t],s); assert.equal((t+1)%3,f.path[(j+1)%f.path.length][1]);
      assert.equal(a.core,1); assert.equal(b.core,1); const v=a.primary_thirds[s];
      assert.ok(v!==-128 && b.primary_thirds[t]===-v);
      assert.ok(a.material_ports[s] < 12 && b.material_ports[t] < 12);
      const k=edgeKey(a.offset,b.offset), orient=direction(a.offset,b.offset);
      if(!edges.has(k)) edges.set(k,{idx:edges.size,a:Math.min(a.offset,b.offset),b:Math.max(a.offset,b.offset),value:orient*v});
      const edge=edges.get(k);
      assert.ok(edge.value===orient*v);
      cycle.push(a.offset); angles.push([edge.idx, orient]);
    }
    assert.equal(Math.min(...f.path.map(([r,s])=>3*owners.get(r).offset+s)),f.id);
    cycles.push(cycle); readoutAngles.push(angles);
  }
  const originNodes=new Set(cycles[0]);
  const remote=faces.findIndex((f,i)=>f.depth===2 && cycles[i].every(a=>!originNodes.has(a)));
  return {faces,cycles,edges:[...edges.values()], readoutAngles, remote};
}

function newField(a, launch, background, sign) {
  const seed=new Map(a.readoutAngles[launch]);
  const words = a.edges.map((e,i)=>[e.a,e.b,rational((background ? e.value : 0) + (seed.get(i)??0)*sign)]);
  return new ElectricField(a.edges.map(e=>[e.a,e.b]), a.cycles, words);
}

function values(field,a) {
  return a.edges.map(e=>{
    const v=field.read(e.a,e.b);
    assert.deepEqual(v,rational(-field.read(e.b,e.a).n,field.read(e.b,e.a).d));
    return v;
  });
}
function curl(a, v, meter) {
  return a.readoutAngles[meter].reduce((sum,[i,s])=>plus(sum, product(v[i],rational(s))),rational(0));
}

// Work in the independent face-coefficient representation. An initial electric
// loop has E=C*x and x is one-hot. A field step with B initially zero gives
// x_1=(I-h²G)x_0, then x_{t+1}=(2I-h²G)x_t-x_{t-1}, G=CᵀC.
// The comparison is calibrated to the same x_1 but repeats I-h²G thereafter.
function predictions(a, launch, denominator, ticks) {
  const n=a.faces.length, dir=a.readoutAngles.map(entries=>new Map(entries));
  const gram=dir.map(u=>dir.map(v=>[...u].reduce((sum,[i,s])=>sum+s*(v.get(i)??0),0)));
  const q=BigInt(denominator**2);
  function gramTimes(vec,i){return gram[i].reduce((v,g,j)=>v+BigInt(g)*vec[j],0n);}
  const seed = Array.from({length:n},(_,i)=>BigInt(i===launch));
  let wave=seed, heat=seed, previous=seed.map(()=>0n), scale=1n;
  const records=[];
  for(let t=0;t<=ticks;t++) {
    const onEdges=face=>a.edges.map((_,i)=>rational(dir.reduce((sum,d,j)=>sum+BigInt(d.get(i)??0)*face[j],0n),scale));
    records.push({reversible:onEdges(wave), diffusion:onEdges(heat)});
    const next=wave.map((v,i)=>(t===0 ? q : 2n*q)*v-gramTimes(wave,i)-q*q*previous[i]);
    heat=heat.map((v,i)=>q*v-gramTimes(heat,i));
    previous=wave; wave=next; scale*=q;
  }
  return records;
}

function runPanel(a, denom) {
  const h=rational(1,denom), launch=0;
  const vacuum=newField(a,launch,false,1), vacuumOff=newField(a,launch,false,1);
  const reversed=newField(a,launch,false,-1);
  const background=newField(a,launch,true,1), backgroundBlank=newField(a,launch,true,0);
  const transposed=a.remote<0 ? null : newField(a,a.remote,false,1);
  const nodes=[...new Set(a.cycles.flat())];
  const stocks=new Map(nodes.map(a=>[BigInt(a),0]));
  const vacancy=new Map(stocks);
  const programs=predictions(a,launch,denom,denom);
  let final, firstRemote=null;
  const meters = a.remote < 0 ? [0] : [0,a.remote];
  for(let tick=0;tick<=denom;tick++) {
    for (const e of a.edges) {
      const {term}=vacuum.compare(kernel,'repair',stocks,e.a,e.b,0);
      assert.equal(term.changeThirds,0); assert.deepEqual([term.left,term.right],[0,0]);
    }
    assert.deepEqual(stocks,vacancy);
    for(const station of nodes) assert.deepEqual(vacuum.enclosed([station]),rational(0));
    const obs=values(vacuum,a), neg=values(reversed,a), stopped=values(vacuumOff,a);
    const bg=values(background,a), blank=values(backgroundBlank,a);
    for(let i=0;i<obs.length;i++){
      assert.deepEqual(obs[i],programs[tick].reversible[i]);
      assert.deepEqual(neg[i],rational(-obs[i].n,obs[i].d));
      assert.deepEqual(minus(bg[i],blank[i]),obs[i]);
      assert.deepEqual(stopped[i],programs[0].reversible[i]);
      if(tick<=1) assert.deepEqual(obs[i],programs[tick].diffusion[i]);
    }
    if(transposed) {
      const pickup=curl(a,obs,a.remote);
      if(tick===0) {
        assert.deepEqual(pickup,rational(0));
        assert.deepEqual(curl(a,values(transposed,a),a.remote),rational(a.cycles[a.remote].length));
      }
      assert.deepEqual(pickup,curl(a,values(transposed,a),0));
      if(firstRemote===null && pickup.n!==0n) firstRemote={tick, contrast_thirds:showFraction(pickup)};
    }
    if(tick===denom) {
      const read=v=>meters.map(m=>showFraction(curl(a,v,m)));
      final = {observed:read(obs), reversible:read(programs[tick].reversible),
        diffusion:read(programs[tick].diffusion), static:read(stopped)};
      break;
    }
    for(const f of [vacuum,reversed,background,backgroundBlank,transposed]) if(f) f.step(h);
  }
  // Undo the declared updates, separately from the measured forward trajectory.
  for(let t=0;t<denom;t++) vacuum.step(h,true);
  assert.deepEqual(values(vacuum,a),values(vacuumOff,a));
  for(const f of vacuum.faces.values()) assert.deepEqual(f.magnetic,rational(0));
  const counts=Object.fromEntries(['reversible','diffusion','static'].map(m=>[m,Number(final[m].every((v,i)=>v===final.observed[i]))]));
  return {step:showFraction(h), held_out_tick:denom, held_out_field_time:'1', meters:meters.map(i=>a.faces[i].id),
    readings_thirds:final, exact_model_matches:counts, first_remote_curl_if_booked:firstRemote};
}

function experiment(chart) {
  const owner=new Map(chart.owners.map(a=>[a.row,a]));
  for (const [r,k] of [[tag.row_index,'station'],[tag.partner_row,'partner'],[tag.receiver_row,'receiver']]) {
    assert.equal((BigInt(index.address_base)+BigInt(owner.get(r).offset)).toString(), tag[k]);
  }
  assert.equal(owner.get(tag.row_index).neighbors[tag.first_slot],tag.partner_row);
  assert.equal(chart.faces[0].id,tag.face_id);
  const sets=[], matches={reversible:0,diffusion:0,static:0};
  for(const radius of [1,2,3]) {
    const a=aperture(chart,radius);
    const settings=[3,6,12].map(d=>runPanel(a,d));
    for(const s of settings) for(const m in matches) matches[m]+=s.exact_model_matches[m];
    sets.push({max_admitted_face_distance:radius, enrolled_faces:a.faces.length, enrolled_seams:a.edges.length,
      participating_stations:new Set(a.cycles.flat()).size,
      calibration_source_circulation_thirds:a.cycles[0].length,
      remote_meter_face_id:a.remote<0?null:a.faces[a.remote].id, settings});
  }
  return {release:index.release, run, schema:'ldc.field-response-panel.v1', component_id:tag.component_id,
    native_manifest_sha256:index.native_manifest_sha256, excitation_index_sha256:hash(indexBytes),
    field_reader_sha256:fieldSourceHash, kernel_sha256:hash(kernelBytes),
    method:'Start at the signed lower-Z specimen’s alternating-birth face. Cross reciprocal seams to depth three, admitting a face only when every primary electric value is recorded oppositely and every owner is in the reporting core. A refused seam stays unavailable. Each aperture enrolls all accepted faces within its stated depth.',
    preparation:'Prepare all selected stocks vacant with zero electric baseline and zero magnetic face fields. Add one positive e/3 around the oriented birth face. Ordinary material service on each enrolled seam preserves the vacancies. Reset for a negative launch, field-off arm and swapped source/meter. A separate active background plus pulse and active background-only arm start from the measured primary electric changes. Their difference tests whether the pulse transfers on both backgrounds.',
    controls:'Each face electrode is read from both addressed endpoints. Direct launch gives six units of circulation at the source at tick zero. A loop launched on the disjoint meter face calibrates that meter and tests source/meter reciprocity. The withheld-step arm parks the field. The independent face-matrix recurrence checks every signed seam at every tick. The inverse-step sequence restores all vacuum-arm link and face readings.',
    prediction:'Commission each setting on the same aperture, electric loop, zero initial magnetic field and step h. Static parks the electric edges. One-step-calibrated diffusion repeats E→(I−h²CCᵀ)E. Reversible propagation retains the preceding step in E_next=(2I−h²CCᵀ)E−E_previous. The latter two predict identical readings at the first update. C is the oriented seam-by-face incidence matrix.',
    endpoint:'At dimensionless T=1 compare the signed birth-face circulation and, when present, the smallest-address depth-two enrolled face with no stations shared with the source. Exact agreement on the full available meter vector earns one within-setting match. All nine settings, source reversals and background pairs belong to one field-response experiment.',
    units:'Electric readings in thirds of e. The clock is a dimensionless integration parameter.',
    chart, apertures:sets, exact_held_out_matches_out_of_nine:matches,
    sensitivity:'The observed source circulation at T=1 reverses sign in all nine settings. The distant circulation at that time changes sign across step sizes and can change sign across apertures. Its magnitude and sign require their own spatial and temporal refinement. Exact arithmetic gives a zero numerical tolerance within each declared finite treatment.',
    scope:'This identifies the finite field-response law in the controlled apertures. Taking the simulation operator as given makes the test a comparison of model and implementation, with no independent physical likelihood. An ordinary reversible classical field gives the same readings as a photon-compatible field. Physical momentum, polarization multiplicity at fixed momentum, quantum emission/absorption and laboratory clock calibration are open.'};
}

const args=process.argv.slice(2);
assert.ok(args.every((a,i)=>['--archive','--verify','--write','--hash-inputs'].includes(a) || args[i-1]==='--archive'));
assert.ok(args.includes('--verify')!==args.includes('--write'),'Choose --verify or --write');
const directory=args.includes('--archive') ? args[args.indexOf('--archive')+1] : null;
assert.ok(directory || !args.includes('--write') && !args.includes('--hash-inputs'));
const chart=directory ? await acquire(directory,args.includes('--hash-inputs')) : JSON.parse(readFileSync(receipt)).chart;
const result=experiment(chart);
if(args.includes('--write')) writeFileSync(receipt,JSON.stringify(result,null,2)+'\n');
else assert.deepEqual(result,JSON.parse(readFileSync(receipt)));
console.log(result.exact_held_out_matches_out_of_nine,result.apertures.map(a=>[a.enrolled_faces,a.enrolled_seams,a.remote_meter_face_id]));
