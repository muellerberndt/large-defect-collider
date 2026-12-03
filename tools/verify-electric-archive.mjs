// Validate a bounded pair read, an abstention, an emitted zero, a booked route
// and incomplete scope without requiring any paid run or shipping test data.
import assert from 'node:assert/strict';
import {observe} from '../docs/LSS/electric-archive.js';
const none=-128, outside=0xffffffff;
const summary={schema:'oph.reciprocal-seam.electric.v1',record_bytes:8,unit:'e/3',owners:3,
  seed:19,shot:0,electric_sha256:'0'.repeat(64)};
const primary=[
  [3,0,none,2,3,-3,0,0],
  [-3,none,none,-2,-3,0,-3,0],
  [0,none,none,none,none,0,0,none],
];
const neighbours=[[1,2,outside],[0,2,outside],[0,1,outside]];
const reverse=[[0,0,255],[0,1,255],[1,1,255]];
function server({electric=primary,links=neighbours,back=reverse,shape=summary,allowRange=true}={}){
  return async(url,options)=>{
    const name=url.pathname.split('/').at(-1);
    if(name==='electric-summary.json')return Response.json(shape);
    const match=/^bytes=(\d+)-(\d+)$/.exec(options.headers.Range);
    assert.ok(match);
    const [start,end]=match.slice(1).map(Number),width=end-start+1,i=start/width;
    assert.ok(Number.isInteger(i)&&i>=0&&i<3);
    let bytes;
    if(name==='electric.i8')bytes=Int8Array.from(electric[i]);
    else if(name==='neighbors.u32'){
      bytes=new Uint8Array(12);const data=new DataView(bytes.buffer);
      links[i].forEach((n,j)=>data.setUint32(j*4,n,true));
    }else if(name==='reverse.u8')bytes=Uint8Array.from(back[i]);
    else if(name==='core-mask.u8')bytes=Uint8Array.of(i===0?1:0);
    else throw new Error('Unexpected archive object');
    return new Response(bytes,{status:allowRange?206:200,headers:{'Content-Range':'bytes '+start+'-'+end+'/'+3*width}});
  };
}
const params={base:new URL('https://fixture.invalid/'),load:server()};
const observed=await observe('level202-r3000',0,params);
assert.equal(observed.core,true);assert.deepEqual(observed.charge,[-3,0]);
assert.deepEqual(observed.readings.map(a=>[a.primary,a.booked]), [[3,[2,3]],[0,null],[null,null]]);
assert.equal((await observe('level202-r3000',1,params)).core,false);
const mutated=structuredClone(primary);mutated[1][0]=3;
await assert.rejects(observe('level202-r3000',0,{...params,load:server({electric:mutated})}),/primary flux/);
const silent=structuredClone(primary);silent[2][0]=none;
await assert.rejects(observe('level13',0,{...params,load:server({electric:silent})}),/primary flux/);
const inverse=structuredClone(primary);inverse[1][4]=0;
await assert.rejects(observe('level13',0,{...params,load:server({electric:inverse})}),/booked outward flux/);
const unbooked=structuredClone(primary);unbooked[1][7]=none;
await assert.rejects(observe('level13',0,{...params,load:server({electric:unbooked})}),/booked route/);
await assert.rejects(observe('level13',0,{...params,load:server({shape:{...summary,schema:'unrecognized'}})}),/Unrecognized/);
await assert.rejects(observe('level13',0,{...params,load:server({allowRange:false})}),/byte range/);
console.log('Validated reciprocal archive rows, booked inverse, absent receipts and six independent corruption controls.');
