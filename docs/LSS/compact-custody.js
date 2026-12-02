/** Native single-seam swaps of the actual six-port support; journal relays use a distinct receipt channel. */
const N=8192;
const check=(x,m)=>{if(!x)throw Error(m);},rnd=x=>Number(x.toFixed(8));
function counts(p,key){
 check(p>=-1e-11&&p<=1+1e-11,'Invalid custody response.');
 let seed=2166136261;for(const c of key)seed=Math.imul(seed^c.charCodeAt(0),16777619);
 let hits=0;for(let i=0;i<N;i++){seed=(seed+0x9e3779b9)>>>0;let x=seed;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);hits+=((x^(x>>>15))>>>0)/4294967296<p;}return hits;
}
export function custodyMenu(data){
 const all=[];for(const route of data.routes){
  const protocols=route.central?['stock','both','measured-code','replacement','wrong-reference','report-only']:['stock','measured-code','replacement','wrong-reference'];
  for(const protocol of protocols)for(const cap of ['replacement','wrong-reference','report-only'].includes(protocol)?[6]:[0,1,2,3,4,5,6]){
   const id=[route.board,route.id,'custody',protocol,cap].join('-');all.push({id,route:route.id,board:route.board,protocol,cap,shots:N});
  }
 }return all;
}
export function custodyGraph(route,data){
 const sites=route.stations.flatMap(s=>Array.from({length:12},(_,port)=>({station:s.offset,port,slot:s.mouths.includes(port)?s.mouths.indexOf(port):null})));
 const edges=route.stations.flatMap((_,i)=>data.internal.map(([a,b])=>[12*i+a,12*i+b]));
 for(const [i,h] of route.hops.entries())edges.push([12*i+h.gateway.material_ports[0],12*(i+1)+h.gateway.material_ports[1]]);
 return {style:'cell',sites,edges,ring:edges.length};
}
function tape(route,c){
 const actions=[];
 for(const [i,h] of route.hops.entries()){
  const terminal=i===route.hops.length-1;
  const end=terminal?(c.cap?h.component_cuts[c.cap-1]:0):h.moves.length;
  if(c.protocol!=='report-only')for(const [a,b] of h.moves.slice(0,end))actions.push({kind:'swap',a,b,hop:i});
  if(route.central&&['report-only','both','measured-code'].includes(c.protocol))actions.push({kind:'report',hop:i});
 }
 return actions;
}
function receiverFrame(r){
 let m=r.source_basis.map(v=>v.slice());
 for(const h of r.hops)m=m.map(x=>{const y=Array(12);h.automorphism.forEach((q,p)=>y[q]=x[p]);return y;});
 return m;
}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function transferColumn(api,r,g,actions,which,detail){
 check(api.material_reset(g.sites.length),'Invalid transfer graph.');
 for(const [a,b] of g.edges)check(api.material_edge(a,b,1),'Unverified stock path.');
 for(const [p,v] of r.source_basis[which].entries())check(api.material_prepare(p,v,0),'Invalid weak-stock source.');
 check(api.material_seal(),'Invalid compact source normalization.');
 const state=()=>g.sites.map((e,i)=>api.material_component(i,0));
 const snapshots=detail?[state()]:[];
 for(const step of actions){
  if(step.kind==='swap')check(api.material_swap(step.a,step.b),'Material crossing refused.');
  if(detail)snapshots.push(state());
 }
 return {final:state(),snapshots};
}
function receiptPlan(r,c,actions){
 if(!['both','measured-code','report-only'].includes(c.protocol)||!r.central)return [];
 const record={origin:r.stations[0].offset,setting:'joint projection on the two compact source modes',outcome:1,trial:c.id};
 const receipts=[{round:0,cut:0,owner:record.origin,record}];
 for(const [j,step] of actions.entries())if(step.kind==='report'){
  const h=r.hops[step.hop],prior=receipts.at(-1),g=h.gateway;
  check(prior.owner===g.from&&g.slots&&g.material_words&&Number.isSafeInteger(g.native_rank),'No mutual booking for the report.');
  receipts.push({round:prior.round+1,cut:j+1,owner:g.to,supplier:prior.owner,slots:g.slots,materialPorts:g.material_ports,archiveRank:g.native_rank,record});
 }
 return receipts;
}
export function custodyTrial(c,r,data,api,detail=false){
 const g=custodyGraph(r,data),actions=tape(r,c),target=receiverFrame(r);
 const cols=[0,1].map(b=>transferColumn(api,r,g,actions,b,detail));
 const t0=12*(r.stations.length-1),local=cols.map(col=>col.final.slice(t0,t0+12));
 const m=target.map(v=>local.map(u=>dot(v,u)));
 const reach=local.reduce((s,v)=>s+dot(v,v)/2,0),fine=m.flat().reduce((s,v)=>s+v*v/2,0);
 let reunion=(m[0][0]+m[1][1])**2/4;
 if(c.protocol==='measured-code')reunion=(m[0][0]**2+m[1][1]**2)/4;
 if(c.protocol==='wrong-reference')reunion=(m[0][1]-m[1][0])**2/4;
 if(c.protocol==='replacement')reunion=fine/4;
 const receipts=receiptPlan(r,c,actions),centerReceived=receipts.at(-1)?.owner===r.stations.at(-1).offset;
 const localEnergy=r.stations.at(-1).mouths.reduce((s,p)=>s+(local[0][p]**2+local[1][p]**2)/4,0)
  +data.internal.reduce((s,[a,b])=>s+cols.reduce((z,v)=>z+(v.final[t0+a]-v.final[t0+b])**2/4,0),0);
 // Use seven disjoint native seam sets for the work acquisition. All omitted exterior ends
 // are weak-upper. A partially delivered six-coordinate support still vanishes at each mouth.
 const supply=Array(7).fill(0),used=Array.from({length:12},()=>new Set());
 for(const [a,b] of data.internal){
  let i=0;while(used[a].has(i)||used[b].has(i))i++;used[a].add(i);used[b].add(i);
  supply[i]+=cols.reduce((z,v)=>z+(v.final[t0+a]-v.final[t0+b])**2/4,0);
 }
 for(const p of r.stations.at(-1).mouths)check(Math.abs(local[0][p])+Math.abs(local[1][p])<2e-12,'Terminal stock reaches a mouth at this component cut.');
 const weight=supply.map((v,i)=>counts(v,c.id+'/energy/'+i)).reduce((s,h)=>s+h,0)/N;
 const bound=Math.sqrt(7*Math.log(2*12/.01)/(2*N));
 const crossings=actions.filter(a=>a.kind==='swap'&&Math.floor(a.a/12)!==Math.floor(a.b/12)).length;
 check(Math.abs(reach-(c.protocol==='report-only'?0:c.cap/6))<1e-10,'Failed independent six-coordinate transfer bound.');
 const frames=detail?cols[0].snapshots.map((v,i)=>{const a=cols[1].snapshots[i],occupancy=v.map((x,j)=>(x*x+a[j]**2)/2);
  const action=i?actions[i-1]:{kind:'source'};
  return {cut:i,action,occupancy,homes:r.stations.map((_,k)=>occupancy.slice(12*k,12*k+12).reduce((s,p)=>s+p,0))};}):[];
 const reading={stock_swaps:actions.filter(x=>x.kind==='swap').length,intercell_swaps:crossings,journal_handoffs:Math.max(0,receipts.length-1),
  destination_has_source_receipt:Boolean(centerReceived),terminal_charge_hits:counts(reach,c.id+'/stock'),code_hits:counts(fine,c.id+'/subspace'),
  reference_reunion_hits:counts(reunion,c.id+'/bell'),terminal_energy:rnd(weight),energy_interval:[Math.max(0,weight-bound),weight+bound].map(rnd),
  receiver_orientation:m.map(row=>row.map(rnd)),orthogonal_which_stock_record_retained:c.protocol==='measured-code',
  source_receipt:receipts[0]?.record??null,original_archive_mass:null};
 return {reading,frames,graph:g,receipts,localEnergy,reach,fine,reunion,shots:N};
}
