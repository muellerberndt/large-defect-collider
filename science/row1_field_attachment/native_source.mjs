#!/usr/bin/env node
// Native current and reversible circulation-pump audit on the retained two-face
// Level 202 observer chart. Sharp-basis audits are not intermediate measurements.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {materialTerms,ElectricField,rational,showFraction} from '../../docs/LSS/electric-field.js';
const root=new URL('../../',import.meta.url),here=new URL('./',import.meta.url);
const chartPath='docs/LSS/data/excitations/level202-r7904-two-face-field.json';
const json=x=>JSON.stringify(x,null,2)+'\n';
const canonical=(a,b)=>a<b?[a,b]:[b,a];
const key=e=>e.join(',');
const parse=s=>{const [n,d='1']=String(s).split('/');return rational(BigInt(n),BigInt(d));};
const sub=(a,b)=>rational(a.n*b.d-b.n*a.d,a.d*b.d);
export async function exportNativeSource(){
  const sourceFiles=['docs/LSS/engine/lss.wasm','docs/LSS/electric-field.js',chartPath,
    'science/electric_catalogue/two_face_field.mjs','science/row1_field_attachment/native_source.mjs'];
  const sourceHashes={};
  for(const file of sourceFiles)sourceHashes[file]=createHash('sha256').update(await readFile(new URL(file,root))).digest('hex');
  const kernel=(await WebAssembly.instantiate(await readFile(new URL('docs/LSS/engine/lss.wasm',root)))).instance.exports;
  const retained=JSON.parse(await readFile(new URL(chartPath,root),'utf8'));
  const owners=new Map(retained.chart.owners.map(o=>[o.row,o]));
  const faces=retained.chart.oriented_faces.map(face=>face.map(([row])=>owners.get(row).offset));
  const receipts=new Map();
  for(const face of retained.chart.oriented_faces)for(let i=0;i<face.length;i++){
    const [row,slot]=face[i],a=owners.get(row),b=owners.get(face[(i+1)%face.length][0]);
    const reverse=a.reverse_slots[slot];
    assert.equal(a.neighbors[slot],b.row);assert.equal(b.neighbors[reverse],a.row);
    assert.equal(b.reverse_slots[reverse],slot);assert.ok(a.primary_thirds[slot]===-b.primary_thirds[reverse]);
    receipts.set(key(canonical(a.offset,b.offset)),{owners:canonical(a.offset,b.offset),
      slots:a.offset<b.offset?[slot,reverse]:[reverse,slot],
      primaryThirds:(a.offset<b.offset?a.primary_thirds[slot]:-a.primary_thirds[slot])||0});
  }
  const edges=[...receipts.values()].map(r=>r.owners).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const addresses=retained.chart.owners.map(o=>o.offset).sort((a,b)=>a-b);
  const C=faces.map(face=>edges.map(([a,b])=>{
    for(let i=0;i<face.length;i++)if(key(canonical(face[i],face[(i+1)%face.length]))===key([a,b]))
      return face[i]<face[(i+1)%face.length]?1:-1;
    return 0;
  }));
  const D=addresses.map(owner=>edges.map(([a,b])=>owner===a?1:owner===b?-1:0));
  assert.equal(addresses.length,10);assert.equal(edges.length,11);
  for(const v of C)assert.ok(D.every(row=>row.reduce((s,n,i)=>s+n*v[i],0)===0));
  const gram=C.map(v=>C.map(w=>v.reduce((s,n,i)=>s+n*w[i],0)));
  assert.deepEqual(gram,[[6,-1],[-1,6]]);
  const [a,b,test]=faces[0],pocketA=faces[1][1],pocketB=faces[1].at(-2);
  assert.equal(faces[1][0],a);assert.equal(faces[1].at(-1),b);
  assert.ok(!faces[0].includes(pocketA)&&!faces[0].includes(pocketB));
  const targetEdge=edges.findIndex(e=>key(e)===key(canonical(a,b)));
  const v=C[0],field=()=>new ElectricField(edges,faces);
  const snapshot=f=>({electric:edges.map(([x,y])=>showFraction(f.read(x,y))),
    magnetic:[...f.faces.values()].map(q=>showFraction(q.magnetic)),
    cuts:addresses.map(x=>showFraction(f.enclosed([x])))});
  const restore=background=>{
    const f=field();edges.forEach(([x,y],i)=>f.write(x,y,parse(background.electric[i])));
    [...f.faces.values()].forEach((q,i)=>q.magnetic=parse(background.magnetic[i]));return f;
  };
  const backgrounds=[{label:'zero',...snapshot(field())}];
  const fractional=field();edges.forEach(([x,y],i)=>fractional.write(x,y,rational(BigInt(i-4),BigInt(2*i+3))));
  backgrounds.push({label:'prepared-rational',...snapshot(fractional)});
  // Both actual hexagons are active. C(1,1) has restoring eigenvalue 5.
  const mode=field();edges.forEach(([x,y],i)=>mode.write(x,y,rational(C[0][i]+C[1][i])));
  const faceSteps=[{step:0,...snapshot(mode)}];
  for(let step=1;step<=12;step++){
    mode.step(rational(1,3));const value=snapshot(mode);faceSteps.push({step,...value});
    if([1,4,8].includes(step))backgrounds.push({label:'native-two-face-step-'+step,...value});
  }
  const columns=[];
  for(const operation of ['repair','exchange','withhold'])for(let left=0;left<7;left++)for(let right=0;right<7;right++){
    const terms=materialTerms(kernel,operation,left,right);
    assert.equal(terms.reduce((s,t)=>s+t.amplitudeHalves**2,0),4);columns.push({operation,input:[left,right],terms});
  }
  // Park arbitrary source stocks, pump a known lower weak stock around the first
  // hexagon, then restore both source stocks and pockets. One fixed source word.
  const cycle=[...faces[0].slice(2),...faces[0].slice(0,2)];
  const ring=cycle.map((x,i)=>[x,cycle[(i+1)%cycle.length]]);
  const pumpWord=[[a,pocketA],[b,pocketB],...ring,[b,pocketB],[a,pocketA]];
  assert.equal(pumpWord.length,10);const inverseWord=[...pumpWord].reverse();
  const parkedReference=faces[1][2];
  assert.ok(!pumpWord.flat().includes(parkedReference));
  const offFace=edges.findIndex((edge,i)=>C[0][i]===0&&edge.every(x=>!pumpWord.flat().includes(x)));
  assert.ok(offFace>=0);
  const routeWord=[[a,pocketA],[pocketA,parkedReference]];
  const execute=(f,stocks,word)=>word.map(([left,right])=>{
    const r=f.compare(kernel,'exchange',stocks,left,right,0);assert.equal(r.term.amplitudeHalves,2);
    return {owners:[left,right],before:r.before,after:[r.term.left,r.term.right],
      currentThirds:r.term.changeThirds,prior:showFraction(r.prior),outward:showFraction(r.outward)};
  });
  const pumpCases=[];
  for(const background of backgrounds)for(let left=0;left<7;left++)for(let right=0;right<7;right++)for(const orientation of [1,-1]){
    const f=restore(background),stocks=new Map(addresses.map(x=>[BigInt(x),0]));
    stocks.set(BigInt(a),left);stocks.set(BigInt(b),right);stocks.set(BigInt(test),5);
    const original=[...stocks],before=snapshot(f),word=orientation===1?pumpWord:inverseWord;
    const trace=execute(f,stocks,word),after=snapshot(f);assert.deepEqual([...stocks],original);
    const delta=after.electric.map((x,i)=>sub(parse(x),parse(before.electric[i]))),lambda=3*orientation;
    delta.forEach((x,i)=>assert.deepEqual(x,rational(lambda*v[i])));
    assert.deepEqual(after.magnetic,before.magnetic);assert.deepEqual(after.cuts,before.cuts);
    const reverseTrace=execute(f,stocks,[...word].reverse());
    assert.deepEqual(snapshot(f),before);assert.deepEqual([...stocks],original);
    pumpCases.push({background:background.label,input:[left,right],orientation,
      fieldShift:delta.map(showFraction),lambda,materialReturned:true,magneticReturned:true,
      everyCutPreserved:true,inverseReturned:true,trace,reverseTrace});
  }
  const routeCases=[];
  for(const background of backgrounds)for(let stock=0;stock<7;stock++){
    const f=restore(background),stocks=new Map(addresses.map(x=>[BigInt(x),0]));
    stocks.set(BigInt(a),stock);stocks.set(BigInt(test),5);
    const before=snapshot(f),original=[...stocks];
    const trace=execute(f,stocks,routeWord);
    assert.equal(stocks.get(BigInt(a)),0);assert.equal(stocks.get(BigInt(parkedReference)),stock);
    const parked=snapshot(f),reverseTrace=execute(f,stocks,[...routeWord].reverse());
    assert.deepEqual(snapshot(f),before);assert.deepEqual([...stocks],original);
    routeCases.push({background:background.label,stock,trace,parked,reverseTrace,
      allMaterialAndFieldReturned:true});
  }
  return {schema:'ldc.row1-field-native-source.v2',sourceHashes,
    sourceScope:'Fresh coherent-apparatus preparations on a retained native Level 202 observer chart. Sharp-basis command traces certify operator action; they are not published intermediate measurements or a new archived phase acquisition.',
    archive:{release:retained.release,run:retained.run,manifestSha256:retained.run_manifest_sha256,
      nativeFileSha256:retained.chart.native_file_sha256,owners:retained.chart.owners,orientedFaces:retained.chart.oriented_faces},
    geometry:{addresses,edges,faces,faceIncidence:C,divergence:D,gram,
      reciprocalSeams:edges.map(e=>receipts.get(key(e))),targetEdgeIndex:targetEdge,offFaceEdgeIndex:offFace},
    pump:{owners:{a,b,test,pocketA,pocketB},word:pumpWord,inverseWord,knownTestStock:5,
      phaseAmplitude:'1',nativeExchangeCount:10,cases:pumpCases},
    referencePath:{parkedOwner:parkedReference,word:routeWord,inverseWord:[...routeWord].reverse(),
      routePointerLabels:{0:'parked',1:'active'},
      coherentRouting:'Starting with the stock at a, condition these native exchanges on neutral route pointer 0; pointer 1 leaves the stock active at a. The field loop itself is unconditionally booked. Coherent routing and final pointer readout are declared apparatus controls, not an archived acquisition.',
      untouchedByPump:true,cases:routeCases},
    columns,backgrounds,faceSteps,
    independentMatterReadoutThirds:Array.from({length:7},(_,s)=>kernel.electric_charge_thirds(s))};
}
export async function verifyNativeSource(){
  const compressed=await readFile(new URL('native_source.json.gz',here));
  const raw=gunzipSync(compressed),retained=JSON.parse(raw);
  const actual=await exportNativeSource();assert.deepEqual(actual,retained);
  assert.equal(raw.toString(),json(actual));
  const summary=sourceSummary(actual,raw,compressed);
  assert.deepEqual(summary,JSON.parse(await readFile(new URL('native_source.summary.json',here),'utf8')));
  return summary;
}
function sourceSummary(actual,raw,compressed){
  return {schema:'ldc.row1-field-native-summary.v1',
    sourceHashes:actual.sourceHashes,
    completeReceipt:'native_source.json.gz',
    uncompressedSha256:createHash('sha256').update(raw).digest('hex'),
    compressedSha256:createHash('sha256').update(compressed).digest('hex'),
    columns:actual.columns.length,terms:actual.columns.reduce((n,c)=>n+c.terms.length,0),
    rationalBackgrounds:actual.backgrounds.length,faceSteps:actual.faceSteps.length-1,
    nativePumpCases:actual.pump.cases.length,nativeExchangesAudited:actual.pump.cases.length*20,
    referencePathCases:actual.referencePath.cases.length,
    owners:actual.geometry.addresses.length,seams:actual.geometry.edges.length,faces:actual.geometry.faces.length};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    if(process.argv[2]==='--write'){
      const data=await exportNativeSource(),raw=Buffer.from(json(data));
      const compressed=gzipSync(raw,{level:9,mtime:0});
      assert.ok(compressed.subarray(4,8).every(x=>x===0));
      await writeFile(new URL('native_source.json.gz',here),compressed);
      const summary=sourceSummary(data,raw,compressed);
      await writeFile(new URL('native_source.summary.json',here),json(summary));
      console.log(json(summary));
    }else if(process.argv[2]==='--verify')console.log(json(await verifyNativeSource()));
    else if(process.argv[2]==='--help')console.log('node science/row1_field_attachment/native_source.mjs --write | --verify');
    else throw Error('Choose --write or --verify.');
  }catch(error){console.error(error.stack??error);process.exitCode=1;}
}
