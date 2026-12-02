import {replayWindow} from './replay-data.js';
import {generateNativeSlice} from './native-slice.js';
import {loadMaterialPortChart} from './material-ports.js';
const check=(c,m)=>{if(!c)throw Error(m);};
function sourceModes(packet,mouths,gateway){
 const key=[...mouths].sort((a,b)=>a-b).join(',');
 const seed=packet.cases.find(x=>[...x.cells[0].mouths].sort((a,b)=>a-b).join(',')===key);
 check(seed,'The source mouth frame has no calibrated compact projector.');
 const P=seed.source.projector,port=Array.from({length:12},(_,p)=>p).find(p=>P[p][p]>1e-8&&packet.internal.some(([a,b])=>a===Math.min(gateway,p)&&b===Math.max(gateway,p)));
 check(port!==undefined,'No accessible internal compact-mode projection.');
 const u=P.map(row=>row[port]/Math.sqrt(P[port][port]));
 let v;
 for(let j=0;j<12;j++){
  const col=P.map(row=>row[j]),scale=col.reduce((s,a,i)=>s+a*u[i],0);
  const rem=col.map((a,i)=>a-scale*u[i]),len=Math.hypot(...rem);
  if(len>1e-8){v=rem.map(a=>a/len);break;}
 }
 check(v&&u.every((_,i)=>!mouths.includes(i)||Math.abs(u[i])+Math.abs(v[i])<1e-11),'Compact mode reached an external mouth.');
 return {gateway,adjacent_sensitive_port:port,modes:[u,v],projector:P};
}
export async function catalogueCell(packet,{board,component,station,source,radius=5},base){
 check(['l13','l202'].includes(board)&&Number(component!=null)+Number(station!=null)===1,'Choose a footprint or a reporting station on one board.');
 for(const k of [component,station,source].filter(x=>x!=null))check(Number.isSafeInteger(k)&&k>=0,'Invalid catalogue address.');
 check([1,3,5].includes(radius),'Choose a one-, three- or five-hop aperture.');
 const target=component!=null?{component_id:component}:{station_offset:station};
 const history=await replayWindow({board,...target,radius:3,limit:200},{base:new URL('screen-replay/',base)});
 const row=history.rows.find(r=>component!=null?r.component_id===component:r.station_offset===station);
 check(row,'The source inventory has no matching row.');
 const s=source!=null?row.seams.find(s=>s.source_offset===source):row.seams.find(s=>s.disposition==='third_in_core')??row.seams[0];
 check(s,'The chosen forming source is absent from that catalogue row.');
 const [patch,chart]=await Promise.all([generateNativeSlice({board,station_offset:s.source_offset,radius,budget:1024},{base}),loadMaterialPortChart(board,{base})]);
 check(patch.completed_radius>=1,'The source lacks an authenticated one-hop aperture.');
 const cells=patch.nodes.slice().sort((a,b)=>a.ring-b.ring||a.offset-b.offset).map(n=>{
  const mouths=chart(n);check(mouths,'Unknown material port frame at '+n.offset);
  return {offset:n.offset,world:n.world,tangent:n.tangent,ring:n.ring,mouths};
 });
 const indices=new Map(cells.map((n,i)=>[n.offset,i])),by=new Map(patch.nodes.map(n=>[n.offset,n]));
 const gateways=[];
 for(const [i,c] of cells.entries())for(const p of by.get(c.offset).neighbors){
  const j=indices.get(p.offset);if(j==null||j<=i)continue;
  const reverse=by.get(p.offset).neighbors[p.reverse_slot];
  check(p.verified&&reverse?.verified&&reverse.offset===c.offset&&reverse.reverse_slot===p.slot,'An internal gateway is unverified.');
  gateways.push([i,c.mouths[p.slot],j,cells[j].mouths[p.reverse_slot]]);
 }
 const other=indices.get(s.partner_offset),edge=gateways.find(e=>e[0]===0&&e[2]===other);
 check(edge,'Both ends of the forming seam must be present.');
 const id=component??station;
 return {board,id,cells,gateways,geometry:patch.geometry,formation:{component_id:component,station_offset:station,source_offset:s.source_offset,
  partner_offset:s.partner_offset,formation_rank:s.formation_rank},partner_cell:other,
  source:sourceModes(packet,cells[0].mouths,edge[1]),partner:sourceModes(packet,cells[other].mouths,edge[3]),
  completed_radius:patch.completed_radius,source_record:target};
}
