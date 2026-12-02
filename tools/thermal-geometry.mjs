#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {generateNativeSlice} from '../docs/LSS/native-slice.js';
import {loadMaterialPortChart} from '../docs/LSS/material-ports.js';
const {values}=parseArgs({options:{verify:{type:'boolean'},dynamics:{type:'boolean'}}});
const data=new URL('../docs/LSS/data/',import.meta.url);
const original=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
  const u=new URL(url);if(u.protocol!=='file:')return original(url,options);
  try{return new Response(await readFile(u));}
  catch(e){if(e.code==='ENOENT')return new Response('Missing archive',{status:404});throw e;}
};
const sha=b=>createHash('sha256').update(b).digest('hex');
function check(ok,msg){if(!ok)throw Error(msg);}
const releaseFile=values.dynamics?'dynamics-campaign.json':'plasma-equilibrium.json';
const release=JSON.parse(await readFile(new URL(releaseFile,data))),views={};
for(const [id,info] of Object.entries(values.dynamics?release.patches:release.graphs)){
  const bytes=await readFile(new URL(info.file,data));check(sha(bytes)===info.sha256,'Archived native fixture differs.');
  const patch=JSON.parse(bytes),subset=await generateNativeSlice({board:patch.board,station_offset:patch.center,radius:patch.radius??5,budget:128},{base:data});
  const chart=await loadMaterialPortChart(patch.board,{base:data}),byOffset=new Map(subset.nodes.map(n=>[n.offset,n]));
  const cells=patch.nodes.map(({offset})=>{
    const n=byOffset.get(offset);check(n,'Bounding native radius missed a registered station.');
    check(n.tangent.every(Number.isFinite)&&n.world.every(Number.isFinite),'Native cell placement was unresolved.');
    return {offset,world:n.world,tangent:n.tangent};
  });
  patch.edges.forEach(([a,b],i)=>{
    const ga=byOffset.get(a).neighbors.find(g=>g.offset===b),gb=byOffset.get(b).neighbors.find(g=>g.offset===a),facts=patch.gatewayFacts[i];
    check(ga.verified&&gb.verified&&ga.slot===facts.slots[0]&&gb.slot===facts.slots[1]&&ga.reverse_slot===gb.slot&&gb.reverse_slot===ga.slot,'Native mechanical slots differ.');
    check(chart(byOffset.get(a))[ga.slot]===facts.ports[0]&&chart(byOffset.get(b))[gb.slot]===facts.ports[1],'Native material ports differ.');
  });
  views[id]={sourceSHA256:info.sha256,geometry:subset.geometry,cells};
}
const packet=Buffer.from(JSON.stringify({schema:'ldc.native-thermal-cells/v1',views})+'\n'),file=new URL(values.dynamics?'dynamics-geometry.json':'thermal-geometry.json',data);
if(values.verify)check((await readFile(file)).equals(packet),'Released 3D native geometry differs.');
else{const temporary=new URL(file.href+'.tmp');await writeFile(temporary,packet);await rename(temporary,file);}
console.log(JSON.stringify({charts:Object.keys(views).length,stations:Object.values(views).reduce((s,v)=>s+v.cells.length,0),sha256:sha(packet)}));
