import {readFile} from 'node:fs/promises';
import {placeSlice,refinedFace} from '../docs/LSS/sphere-geometry.js';
import {screenPoint} from '../docs/LSS/replay-data.js';
const site=new URL('../docs/LSS/data/',import.meta.url),relay=JSON.parse(await readFile(new URL('volume-journal-relays.json',site)));
const dot=(x,y)=>x.reduce((s,a,j)=>s+a*y[j],0),unit=v=>v.map(x=>x/Math.hypot(...v)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const result={};
for(const [board,b] of Object.entries(relay.boards)){
 const p=b.source_path;
 if(board==='l202'){
  const nodes=p.offsets.map(offset=>({...screenPoint(board,offset),offset})),geometry=placeSlice(board,p.offsets[0],nodes);
  result[board]={stations:nodes.map(({offset,world,tangent})=>({offset,world,tangent})),geometry};continue;
 }
 const station=p.addresses.map(id=>{const code=BigInt(id),root=Number(code>>26n);
  const digits=Array.from({length:13},(_,i)=>Number((code>>BigInt(2*(12-i)))&3n));
  const triangle=refinedFace(root,digits);return unit([0,1,2].map(i=>triangle.reduce((a,b)=>a+b[i],0)));});
 const anchor=station[0],ex=unit(cross([0,0,1],anchor)),ey=cross(anchor,ex);
 const scale=Math.hypot(...station[1].map((x,i)=>x-anchor[i]));
 const nodes=station.map((world,i)=>({offset:p.offsets[i],world,tangent:[ex,ey,anchor].map(v=>dot(v,world.map((x,j)=>x-anchor[j]))/scale)}));
 result[board]={stations:nodes,geometry:{world_anchor:anchor,basis_x:ex,basis_y:ey,local_scale:scale}};
}
console.log(JSON.stringify(result));
