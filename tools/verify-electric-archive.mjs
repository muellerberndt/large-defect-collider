// Validate a bounded pair read, an abstention, an emitted zero, a booked route
// and incomplete scope without requiring any paid run or shipping test data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {observe,release,supplementaryRuns} from '../docs/LSS/electric-archive.js';
const none=-128, outside=0xffffffff;
const summary={schema:'oph.reciprocal-seam.electric.v1',record_bytes:8,unit:'e/3',owners:3,
  seed:19,shot:0,electric_sha256:'0'.repeat(64),release,missing_i8:none,charge_thirds:[0,1,1,1,0,-3,-3]};
const primary=[
  [3,0,none,0,3,-3,0,0],
  [-3,none,none,0,-3,0,-3,0],
  [0,none,none,none,none,0,0,none],
];
const neighbours=[[1,2,outside],[0,2,outside],[0,1,outside]];
const reverse=[[0,0,255],[0,1,255],[1,1,255]];
// `named` moves the range that the Content-Range header names by that many rows.
function server({electric=primary,links=neighbours,back=reverse,shape=summary,allowRange=true,range=true,shift=0,named=0}={}){
  return async(url,options)=>{
    const name=url.pathname.split('/').at(-1);
    if(name==='electric-summary.json')return Response.json(shape);
    const match=/^bytes=(\d+)-(\d+)$/.exec(options.headers.Range);
    assert.ok(match);
    const [start,end]=match.slice(1).map(Number),width=end-start+1,i=start/width+shift;
    assert.ok(Number.isInteger(i)&&i>=0&&i<3);
    let bytes;
    if(name==='electric.i8')bytes=Int8Array.from(electric[i]);
    else if(name==='neighbors.u32'){
      bytes=new Uint8Array(12);const data=new DataView(bytes.buffer);
      links[i].forEach((n,j)=>data.setUint32(j*4,n,true));
    }else if(name==='reverse.u8')bytes=Uint8Array.from(back[i]);
    else if(name==='core-mask.u8')bytes=Uint8Array.of(i===0?1:0);
    else throw new Error('Unexpected archive object');
    return new Response(bytes,{status:allowRange?206:200,headers:range?{'Content-Range':'bytes '+(start+named*width)+'-'+(end+named*width)+'/'+3*width}:{}});
  };
}
const params={base:new URL('https://fixture.invalid/'),load:server()};
const observed=await observe('level202-r3000',0,params);
assert.equal(observed.core,true);assert.deepEqual(observed.charge,[-3,0]);
assert.deepEqual(observed.readings.map(a=>[a.primary,a.booked]), [[3,[0,3]],[0,null],[null,null]]);
assert.equal((await observe('level202-r3000',1,params)).core,false);
const mutated=structuredClone(primary);mutated[1][0]=3;
await assert.rejects(observe('level202-r3000',0,{...params,load:server({electric:mutated})}),/primary flux/);
const silent=structuredClone(primary);silent[2][0]=none;
await assert.rejects(observe('level13',0,{...params,load:server({electric:silent})}),/primary flux/);
const inverse=structuredClone(primary);inverse[1][4]=0;
await assert.rejects(observe('level13',0,{...params,load:server({electric:inverse})}),/booked outward flux/);
const unbooked=structuredClone(primary);unbooked[1][7]=none;
await assert.rejects(observe('level13',0,{...params,load:server({electric:unbooked})}),/booked route/);
const falseTransfer=structuredClone(primary);falseTransfer[0][3]=2;falseTransfer[1][3]=-2;
await assert.rejects(observe('level13',0,{...params,load:server({electric:falseTransfer})}),/measured charge transfer/);
const falseReturn=structuredClone(primary);falseReturn[0][4]=2;falseReturn[1][4]=-2;
await assert.rejects(observe('level13',0,{...params,load:server({electric:falseReturn})}),/measured charge transfer/);
const falseCharge=structuredClone(primary);falseCharge[2][6]=1;
await assert.rejects(observe('level13',2,{...params,load:server({electric:falseCharge})}),/Primary charge change/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,schema:'unrecognized'}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({allowRange:false})}),/byte range/);
const uncalibrated=structuredClone(primary);uncalibrated[2][5]=uncalibrated[2][6]=50;
await assert.rejects(observe('level13',2,{...params,load:server({electric:uncalibrated})}),/calibrated values/);
const oversized=structuredClone(primary);oversized[2][0]=77;oversized[0][1]=-77;oversized[2][6]=77;
await assert.rejects(observe('level13',2,{...params,load:server({electric:oversized})}),/calibrated values/);
await assert.rejects(observe('level13',0,{...params,load:server({range:false})}),/Wrong archive range/);
await assert.rejects(observe('level13',0,{...params,load:server({range:false,shift:1})}),/Wrong archive range/);
// A header that is present and names another row is refused as well.
await assert.rejects(observe('level13',0,{...params,load:server({named:1})}),/Wrong archive range/);
await assert.rejects(observe('level13',1,{...params,load:server({named:-1,shift:-1})}),/Wrong archive range/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,release:'19990101-other'}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,charge_thirds:[0,1,1,1,0,-3,3]}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,charge_thirds:[0,1,1,1,0,-3]}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,missing_i8:-1}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,owners:'3'}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,owners:0}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,record_bytes:16}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,unit:'e'}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,electric_sha256:'0'.repeat(63)}})}),/Unrecognized/);
// A primary reading of one third lies outside the calibration even when both charges are calibrated and balanced.
const fine=structuredClone(primary);fine[2]=[1,none,none,none,none,0,1,none];fine[0][1]=-1;
await assert.rejects(observe('level13',2,{...params,load:server({electric:fine})}),/calibrated values/);
await assert.rejects(observe('level13',3,params),/outside this run/);
await assert.rejects(observe('level13',-1,params),/outside this run/);
await assert.rejects(observe('level77',0,params),/Unknown settled run/);
console.log('Validated reciprocal archive rows, booked transfer and inverse, charge balance, absent receipts and the corruption controls.');

const extra='level202-r9876';
const runManifest=JSON.stringify({schema:'oph.reciprocal-seam.observations.run.v1',release,run:extra,
  owners:summary.owners,electric_sha256:summary.electric_sha256});
const runEntry={manifest:extra+'/manifest.json',owners:summary.owners,
  manifest_sha256:createHash('sha256').update(runManifest).digest('hex')};
function extraServer(entry=runEntry,manifest=runManifest,data=server()){
  return async (url,options)=>{
    if(url.pathname==='/supplementary.json')return Response.json({
      schema:'oph.reciprocal-seam.observations.supplementary.v1',release,runs:{[extra]:entry}});
    if(url.pathname==='/'+extra+'/manifest.json')return new Response(manifest);
    return data(url,options);
  };
}
assert.deepEqual(await supplementaryRuns({...params,load:async()=>new Response(null,{status:404})}),[]);
const extended={...params,load:extraServer()};
assert.deepEqual((await supplementaryRuns(extended)).map(record=>record.run),[extra]);
assert.equal((await observe(extra,0,extended)).core,true);
await assert.rejects(observe('level202-r9877',0,extended),/Unknown settled run/);
await assert.rejects(supplementaryRuns({...params,load:extraServer({...runEntry,manifest:'../other/manifest.json'})}),
  /Invalid supplementary manifest reference/);
await assert.rejects(supplementaryRuns({...params,load:extraServer(runEntry,runManifest+' ')}),/digest mismatch/);
await assert.rejects(observe(extra,0,{...params,load:extraServer(runEntry,runManifest,
  server({shape:{...summary,electric_sha256:'1'.repeat(64)}}))}),/does not match its manifest/);
console.log('Validated optional discovery, its immutable manifest, the registered slice and four rejection controls.');
