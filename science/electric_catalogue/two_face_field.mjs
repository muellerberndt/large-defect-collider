// Reproduce the bounded field experiment from the deposited chart, or rebuild the
// chart directly from the Level 202 run directory on the native archive.
// node science/electric_catalogue/two_face_field.mjs --verify
// node science/electric_catalogue/two_face_field.mjs --archive RUN_DIRECTORY --verify
// Add --hash-inputs to authenticate every byte of the six selected native arrays.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {closeSync, createReadStream, openSync, readFileSync, readSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {ElectricField, rational, showFraction} from '../../docs/LSS/electric-field.js';

const run = 'level202-r7904';
const data = new URL('../../docs/LSS/data/excitations/', import.meta.url);
const receipt = new URL(run + '-two-face-field.json', data);
const indexBytes = readFileSync(new URL(run + '.json', data));
const index = JSON.parse(indexBytes);
const tag = index.weak_branches.lower_z.representative;
const kernelBytes = readFileSync(new URL('../../docs/LSS/engine/lss.wasm', import.meta.url));
const kernel = (await WebAssembly.instantiate(kernelBytes)).instance.exports;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fields = {'rows.u8':48, 'electric.i8':8, 'keys.u64':8, 'neighbors.u32':12, 'reverse.u8':3, 'core-mask.u8':1};
const key = (a, b) => [Math.min(a,b), Math.max(a,b)].join(',');
const sign = (a, b) => a < b ? 1 : -1;

async function readNativeChart(directory, hashInputs) {
  const bytes = readFileSync(join(directory, 'manifest.json'));
  assert.equal(sha(bytes), index.native_manifest_sha256);
  const manifest = JSON.parse(bytes);
  assert.equal(manifest.run, run);
  if (hashInputs) {
    for (const name of Object.keys(fields)) {
      const digest = createHash('sha256');
      for await (const block of createReadStream(join(directory,'material',name),{highWaterMark:1<<20}))
        digest.update(block);
      assert.equal(digest.digest('hex'),manifest.files[run+'/material/'+name].sha256);
    }
  }
  const handles = new Map();
  function row(name, i) {
    if (!handles.has(name)) handles.set(name, openSync(join(directory, 'material', name), 'r'));
    const b = Buffer.alloc(fields[name]);
    assert.equal(readSync(handles.get(name), b, 0, b.length, b.length*i), b.length);
    return b;
  }
  const owners = new Map();
  function owner(i) {
    if (!owners.has(i)) {
      const material = row('rows.u8', i), electric = row('electric.i8', i);
      const neighbors = row('neighbors.u32', i), reverse = row('reverse.u8', i);
      assert.equal(row('core-mask.u8', i)[0], 1);
      const offset = row('keys.u64', i).readBigUInt64LE();
      assert.ok(offset <= BigInt(Number.MAX_SAFE_INTEGER));
      owners.set(i, {row:i, offset:Number(offset), initial_load:material[0], settled_load:material[1],
        payload:material[2], initial_charge_thirds:electric.readInt8(5), settled_charge_thirds:electric.readInt8(6),
        primary_thirds:[0,1,2].map(s=>electric.readInt8(s)), gateway_words:[...material.subarray(4,7)],
        book_ranks:[0,1,2].map(s=>material.readUInt16LE(8+2*s)),
        neighbors:[0,1,2].map(s=>neighbors.readUInt32LE(s*4)), reverse_slots:[...reverse]});
    }
    return owners.get(i);
  }
  function walk(start, slot) {
    const edges = [];
    let i=start, s=slot;
    do {
      const a=owner(i), next=a.neighbors[s], reverse=a.reverse_slots[s], b=owner(next);
      assert.equal(b.neighbors[reverse], i); assert.equal(b.reverse_slots[reverse], s);
      assert.ok(a.primary_thirds[s] !== -128 && a.primary_thirds[s] === -b.primary_thirds[reverse]);
      edges.push([i,s]); assert.ok(edges.length <= 6);
      i=next; s=(reverse+1)%3;
    } while (i !== start || s !== slot);
    assert.equal(edges.length,6);
    return edges;
  }
  try {
    const source=owner(tag.row_index), receiverSlot=source.neighbors.indexOf(tag.receiver_row);
    assert.equal(source.neighbors[tag.first_slot], tag.partner_row); assert.ok(receiverSlot >= 0);
    const faces=[walk(source.row,tag.first_slot), walk(source.row,receiverSlot)];
    const files = Object.fromEntries(Object.keys(fields).map(name=>[name,manifest.files[run+'/material/'+name].sha256]));
    return {native_file_sha256:files, owners:[...owners.values()].sort((a,b)=>a.row-b.row), oriented_faces:faces};
  } finally { for (const fd of handles.values()) closeSync(fd); }
}

function investigate(chart) {
  const owners = new Map(chart.owners.map(o=>[o.row,o]));
  for (const [s,name] of [[tag.row_index,'station'],[tag.partner_row,'partner'],[tag.receiver_row,'receiver']]) {
    assert.equal((BigInt(index.address_base)+BigInt(owners.get(s).offset)).toString(),tag[name]);
  }
  const faces=chart.oriented_faces.map(face=>face.map(([row])=>owners.get(row).offset));
  assert.equal(owners.size,10);
  const birth=owners.get(tag.row_index);
  assert.equal(birth.neighbors[tag.first_slot],tag.partner_row);
  assert.equal(birth.book_ranks[tag.first_slot],tag.formation_rank);
  assert.equal(Math.min(...chart.oriented_faces[0].map(([r,s])=>3*owners.get(r).offset+s)),tag.face_id);
  const strictPattern=chart.oriented_faces[0].map(([r,s])=>(owners.get(r).gateway_words[s]>>4)===1);
  assert.deepEqual(strictPattern,[true,false,true,false,true,false]);
  const faceEdges=[], edges=new Map();
  for (const [f,face] of chart.oriented_faces.entries()) {
    const oriented=[];
    for(const [n,[row,slot]] of face.entries()) {
      const a=owners.get(row), b=owners.get(face[(n+1)%face.length][0]);
      assert.equal(a.neighbors[slot],b.row);
      const rev=a.reverse_slots[slot];
      assert.equal(b.neighbors[rev],a.row); assert.equal(b.reverse_slots[rev],slot);
      const left=a.gateway_words[slot], right=b.gateway_words[rev];
      assert.equal(left>>4,right>>4);
      assert.equal(left&3,(right>>2)&3); assert.equal((left>>2)&3,right&3);
      const e=key(a.offset,b.offset), sense=sign(a.offset,b.offset);
      const value=a.primary_thirds[slot];
      assert.ok(value !== -128 && value === -b.primary_thirds[rev]);
      if (edges.has(e)) assert.ok(edges.get(e)===sense*value);
      edges.set(e,sense*value); oriented.push([e,sense]);
    }
    assert.equal(new Set(faces[f]).size, 6); faceEdges.push(oriented);
  }
  assert.equal(edges.size,11);
  const paths=[...edges.keys()].map(e=>e.split(',').map(Number));
  const dirs=faceEdges.map(face=>new Map(face));
  const gram=dirs.map(a=>dirs.map(b=>[...a].reduce((s,[e,v])=>s+v*(b.get(e)??0),0)));
  assert.deepEqual(gram,[[6,-1],[-1,6]]);
  const measuredCurls=dirs.map(face=>[...face].reduce((sum,[e,s])=>sum+s*edges.get(e),0));
  assert.deepEqual(measuredCurls,[3,0]);
  const modeRates=[[1,1],[1,-1]].map(weights=>{
    const response=gram.map(row=>row.reduce((sum,g,i)=>sum+g*weights[i],0));
    const rate=response[0];
    assert.deepEqual(response,weights.map(w=>rate*w));
    return rate;
  });
  const rank=edges.size-owners.size+1;
  assert.equal(rank,2); // connected graph, cycle-space dimension E - V + 1
  const source=owners.get(tag.row_index).offset, receiver=owners.get(tag.receiver_row).offset;
  assert.ok(!dirs[0].has(key(source,receiver)) && dirs[1].has(key(source,receiver)));
  const h=rational(1,3);
  const words=new Map(chart.owners.map(o=>{
    assert.equal(o.settled_load,1);
    const stock=({'-3':5,'0':4,'1':1})[o.settled_charge_thirds];
    assert.equal(kernel.electric_charge_thirds(stock),o.settled_charge_thirds);
    return [BigInt(o.offset),stock];
  }));
  function arm(signedTurns) {
    const flux=paths.map(([a,b])=>{
      const e=key(a,b); const initial=edges.get(e)+signedTurns*(dirs[0].get(e)??0);
      return [a,b,rational(initial)];
    });
    return {field:new ElectricField(paths,faces,flux),stocks:new Map(words)};
  }
  const blank=arm(0), positive=arm(1), negative=arm(-1), off=arm(1), baselineOff=arm(0);
  // Independent finite-difference oracle. At tick t the dynamic electric
  // difference is C*x[t]/9^t. Initial zero face field gives x[1]=(9I-G)x[0].
  let x=[1n,0n], prev=[0n,0n], den=1n;
  // For the continuation of the native readings, subtract their initial
  // electric values. The same recurrence now has the constant forcing -CᵀE₀.
  let y=[0n,0n], priorY=[0n,0n];
  const history=[];
  for(let tick=0;tick<=12;tick++) {
    for(const arm of [blank,positive,negative,off,baselineOff]) for(const [a,b] of paths) {
      const {before,term}=arm.field.compare(kernel,'repair',arm.stocks,a,b,0);
      assert.deepEqual([term.left,term.right],before); assert.equal(term.changeThirds,0);
    }
    for(const [a,b] of paths) {
      const e=key(a,b);
      const numer=dirs.reduce((s,d,i)=>s+BigInt(d.get(e)??0)*x[i],0n);
      const base=blank.field.read(a,b);
      const fixed=baselineOff.field.read(a,b);
      assert.deepEqual(fixed,rational(edges.get(e)));
      const nativeNumer=dirs.reduce((sum,d,i)=>sum+BigInt(d.get(e)??0)*y[i],0n);
      assert.equal((base.n-fixed.n*base.d)*den,nativeNumer*base.d);
      for(const [signedArm,orientation] of [[positive,1n],[negative,-1n]]) {
        const observed=signedArm.field.read(a,b);
        assert.equal((observed.n*base.d-base.n*observed.d)*den,orientation*numer*observed.d*base.d);
      }
    }
    for(const a of words.keys()) {
      assert.deepEqual(positive.field.enclosed([a]),blank.field.enclosed([a]));
      assert.deepEqual(negative.field.enclosed([a]),blank.field.enclosed([a]));
    }
    function received(arm){return arm.field.read(source,receiver);}
    const p=received(positive), b=received(blank);
    const contrast=rational(p.n*b.d-b.n*p.d,p.d*b.d);
    const offRaw=received(off), start=edges.get(key(source,receiver))*sign(source,receiver);
    assert.deepEqual(offRaw,rational(start)); assert.deepEqual(off.stocks,words);
    for(const a of [blank,positive,negative]) assert.deepEqual(a.stocks,words);
    const fixed=received(baselineOff);
    history.push({tick,receiver_field_contrast_thirds:showFraction(contrast),
      recorded_primary_continuation_minus_field_off_thirds:showFraction(rational(b.n*fixed.d-fixed.n*b.d,b.d*fixed.d)),
      receiver_charge_thirds:kernel.electric_charge_thirds(positive.stocks.get(BigInt(receiver)))});
    if(tick===12)break;
    for(const a of [blank,positive,negative])a.field.step(h);
    const next=x.map((v,i)=>(tick===0?9n:18n)*v-
      gram[i].reduce((s,g,j)=>s+BigInt(g)*x[j],0n)-81n*prev[i]);
    const nextY=y.map((v,i)=>(tick===0?9n:18n)*v-
      gram[i].reduce((s,g,j)=>s+BigInt(g)*y[j],0n)-81n*priorY[i]-den*BigInt(measuredCurls[i]));
    priorY=y; y=nextY;
    prev=x; x=next; den*=9n;
  }
  assert.equal(history[0].receiver_field_contrast_thirds,'0');
  assert.equal(history[1].receiver_field_contrast_thirds,'1/9');
  assert.deepEqual(history.slice(0,3).map(r=>r.recorded_primary_continuation_minus_field_off_thirds),['0','0','-1/27']);
  // The receiver charge meter sees a real stock change on the same two addresses.
  const control=arm(0);
  const q=()=>kernel.electric_charge_thirds(control.stocks.get(BigInt(receiver)));
  const outward=()=>showFraction(control.field.read(receiver,source));
  const swapControl=[[q(),outward()]];
  for(let i=0;i<2;i++) {
    control.field.compare(kernel,'exchange',control.stocks,source,receiver,0);
    swapControl.push([q(),outward()]);
  }
  assert.deepEqual(swapControl,[[1,'0'],[0,'-1'],[1,'0']]);
  return {unit:'e/3', exposed_ticks:12, step:'1/3', enrolled_stations:owners.size, enrolled_seams:edges.size,
    pulse:'One third of e added to each oriented birth-face seam, with reversed and zero-circulation controls. All initial face fields are zero. Background seam values are the registered primary changes, used here as a reference.',
    primary_face_circulations_thirds:measuredCurls,
    recorded_primary_continuation:'Fresh two-face simulation seeded with the eleven measured primary electrode values and zero magnetic field. It runs without an added loop. The control holds the same initial values with updates disabled. The historical acquisition supplies the starting readings.',
    material_preparation:'Ten matched settled sharp singles. Q=+e/3 sites use the first of the three equal-charge colour basis words. Ordinary repair on every enrolled seam preserves every selected stock. The archived weak-Z booking is a separate cohort.',
    birth_face_id:tag.face_id, source_offset:source, third_receiver_offset:receiver,
    receiver_orientation:'forming source to the booked third receiver',
    receiver_readings:history, reversed_contrast:'Opposite at every enrolled seam and tick.',
    disabled_field_update:'Zero receiver field contrast at all 13 ticks with the face updates disabled in both arms.',
    receiver_sensitivity:{columns:['receiver_charge_thirds','receiver_to_source_flux_thirds'], before_after_and_return:swapControl},
    cycle_gram:gram, cycle_space_rank:rank, restoring_eigenvalues:modeRates, multiplicities:[1,1],
    cosine_per_step:modeRates.map(rate=>showFraction(rational(18-rate,18))),
    scope:'The two enrolled hexagons support two distinct electric oscillation frequencies. Each frequency has a one-dimensional electric mode on this chart. A fixed-momentum polarization measurement on the full slice and a photon identification remain open. The material comparison tests sharp stock charge at this receiver.'};
}

const args=process.argv.slice(2);
if(args.some(a=>a.startsWith('--')&&!['--archive','--write','--verify','--hash-inputs'].includes(a)))throw Error('Use [--archive RUN_DIRECTORY [--hash-inputs]] [--write | --verify]');
const i=args.indexOf('--archive');
if(i>=0&&!args[i+1])throw Error('--archive requires the Level 202 run directory');
if(args.includes('--hash-inputs')&&i<0)throw Error('--hash-inputs requires --archive');
if(args.includes('--write')&&(i<0||args.includes('--verify')))throw Error('--write requires --archive and conflicts with --verify');
const chart=i>=0?await readNativeChart(args[i+1],args.includes('--hash-inputs')):JSON.parse(readFileSync(receipt)).chart;
const report={schema:'oph.ldc.two-face-field.v1',release:index.release, run, component_id:tag.component_id,
  run_manifest_sha256:index.native_manifest_sha256, excitation_index_sha256:sha(indexBytes), wasm_sha256:sha(kernelBytes),
  chart, experiment:investigate(chart)};
if(args.includes('--write')) writeFileSync(receipt,JSON.stringify(report,null,2)+'\n');
else if(args.includes('--verify')) {assert.deepEqual(report,JSON.parse(readFileSync(receipt)));console.log('Verified the signed face response at all 11 seams over 13 ticks, two mode frequencies and the receiver swap control.');}
else console.log(JSON.stringify(report,null,2));
