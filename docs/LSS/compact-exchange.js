/** All active material seams of fully surveyed stations; one weak-down stock in a weak-upper preparation. */
const preps=['compact-a','compact-b','phase-flat','dephased','gateway','internal','half-exchange','half-marked','uniform','two-plus','two-i'];
const patterns=['open','external-cut','half-seam','cut-seam'];
const shots=16384,phaseShots=65536,tau=.25;
const n8=x=>Number(x.toFixed(8)),abs2=z=>z[0]**2+z[1]**2;
const check=(o,s)=>{if(!o)throw Error(s);};
function rng(key){let v=2166136261;for(const c of key)v=Math.imul(v^c.charCodeAt(0),16777619);
 return ()=>{v=(v+0x9e3779b9)>>>0;let x=v;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);return ((x^(x>>>15))>>>0)/4294967296;};}
const entropy=ps=>ps.reduce((v,p)=>p>0?v-p*Math.log2(p):v,0);
function pointer(p,count,random){check(p>=-1e-9&&p<=1+1e-9,'Unnormalized compact-sector pointer.');let c=0;for(let i=0;i<count;i++)c+=random()<p;return c;}
function phaseRead(z,random){
 const hits=z.map(a=>pointer((1+a)/2,phaseShots,random)),read=hits.map(n=>2*n/phaseShots-1);
 const err=2*Math.sqrt(Math.log(2*24/.01)/(2*phaseShots))*Math.SQRT2;
 const norm=Math.hypot(...read);return {hits,angle:-Math.atan2(read[1],read[0]),error:norm>err?Math.asin(err/norm):null};
}
export function compactMenu(packet){
 const list=[];for(const c of packet.cases)for(const radius of [1,3,5])for(const pattern of patterns)for(const prep of preps){
  const exposures=[1,4,12];if(radius===5&&pattern==='open'&&['compact-a','compact-b','gateway','two-i'].includes(prep))exposures.push(60);
  for(const t of exposures){
   list.push({id:[c.board,c.id,'compact',radius,pattern,prep,t].join('-'),board:c.board,fixture:c.id,radius,pattern,prep,t});
  }
 }return list;
}
export function compactGraph(c,internal,radius,pattern){
 const cells=c.cells.filter(x=>x.ring<=radius),sites=cells.flatMap(s=>Array.from({length:12},(_,p)=>({station:s.offset,port:p,slot:s.mouths.includes(p)?s.mouths.indexOf(p):null})));
 const edges=[],weights=[];
 const cut=[c.source.gateway,c.source.adjacent_sensitive_port].sort((a,b)=>a-b);
 for(const [i,cell] of cells.entries())for(const [a,b] of internal){
  edges.push([i*12+a,i*12+b]);const altered=i===0&&a===cut[0]&&b===cut[1];
  weights.push(altered&&pattern==='half-seam'?.5:altered&&pattern==='cut-seam'?0:1);
 }
 for(const [a,p,b,q] of c.gateways)if(b<cells.length){
  edges.push([a*12+p,b*12+q]);weights.push(a===0&&b===c.partner_cell&&pattern==='external-cut'?0:1);
 }
 const used=sites.map(()=>new Set()),groups=[];
 for(const [i,[a,b]] of edges.entries()){
  let group=0;while(used[a].has(group)||used[b].has(group))group++;
  used[a].add(group);used[b].add(group);(groups[group]??=[]).push(i);
 }
 const fullPorts=sites.length;
 return {cells,sites,edges,weights,groups,fullPorts,ring:edges.length,style:'cell'};
}
export function birthMenu(packet) {
 const result = [];
 for (const c of packet.cases) for (const radius of [1,3,5]) for (const pattern of patterns)
  for (const prep of ['birth-singlet','birth-marked','birth-symmetric']) for (const t of [1,4,12,60]) {
   result.push({id:[c.board,c.id,'birth',radius,pattern,prep,t].join('-'),board:c.board,fixture:c.id,radius,pattern,prep,t});
  }
 return result;
}
function arms(prep,c){
 if(prep==='birth-marked')return [['gateway',.5],['partner-gateway',.5]];
 if(prep==='dephased')return c.source.modes[0].flatMap((x,i)=>x*x>1e-15?[['point:'+i,x*x]]:[]);
 return prep==='half-marked'?[['gateway',.5],['internal',.5]]:[[prep,1]];}
function prepare(api,c,g,source){
 check(api.material_reset(g.sites.length),'Invalid whole-material patch.');
 for(const [e,[a,b]] of g.edges.entries())check(api.material_edge(a,b,g.weights[e]),'Invalid surveyed material seam.');
 function set(i,re,im=0){check(api.material_prepare(i,re,im),'Invalid stock address.');}
 const gate=c.source.gateway,p=c.source.adjacent_sensitive_port;
 if(source==='uniform'){for(let i=0;i<g.sites.length;i++)set(i,1/Math.sqrt(g.sites.length));}
 else if(source.startsWith('point:'))set(Number(source.slice(6)),1);
 else if(source==='phase-flat')c.source.modes[0].forEach((a,i)=>set(i,Math.abs(a)));
 else if(source==='partner-gateway')set(12*c.partner_cell+c.partner.gateway,1);
 else if(source==='birth-singlet'||source==='birth-symmetric'){
  set(gate,Math.SQRT1_2);
  set(12*c.partner_cell+c.partner.gateway,(source==='birth-singlet'?-1:1)*Math.SQRT1_2);
 }
 else if(source==='gateway')set(gate,1);else if(source==='internal')set(p,1);
 else if(source==='half-exchange'){set(gate,.5,-.5);set(p,.5,.5);}
 else{
  const pair=source.startsWith('two-'),mode=source==='compact-b'?1:0;
  for(let j=0;j<12;j++)set(j,c.source.modes[mode][j]*(pair?Math.SQRT1_2:1));
  if(pair)for(let j=0;j<12;j++){
   const v=c.partner.modes[0][j]*Math.SQRT1_2;set(12*c.partner_cell+j,source==='two-plus'?v:0,source==='two-i'?v:0);
  }
 }
 check(api.material_seal(),'Unnormalized stock preparation.');
}
function readCut(api,g,c,time){
 const amp=g.sites.map((_,i)=>[api.material_component(i,0),api.material_component(i,1)]),ports=amp.map(abs2);
 const homes=g.cells.map((_,i)=>ports.slice(i*12,12*i+12).reduce((a,b)=>a+b,0));
 check(Math.abs(1-homes.reduce((a,b)=>a+b))<2e-9,'Stock population failed across all cells.');
 let compact=0,partner=0;
 for(const [cell,models] of [[0,c.source.modes],[c.partner_cell,c.partner.modes]]){
  let weight=0;for(const mode of models){const z=[0,0];for(let j=0;j<12;j++)for(let k=0;k<2;k++)z[k]+=mode[j]*amp[12*cell+j][k];weight+=abs2(z);}
  if(cell===0)compact=weight;else partner=weight;
 }
 return {time,ports,homes,compact,partner,returnClock:[api.material_overlap(0),api.material_overlap(1)]};
}
function combine(r,w){if(r.length===1)return r[0];const v={time:r[0].time};
 for(const k of ['ports','homes','returnClock'])v[k]=r[0][k].map((_,i)=>r.reduce((s,z,j)=>s+w[j]*z[k][i],0));
 for(const k of ['compact','partner'])v[k]=r.reduce((s,z,i)=>s+w[i]*z[k],0);return v;}
function acquirePosition(ports,random){
 let sum=0;const cut=ports.map(p=>sum+=p),hits=ports.map(()=>0);
 for(let j=0;j<shots;j++){let a=0,b=cut.length-1;const x=random();while(a<b){const k=(a+b)>>>1;if(cut[k]>x)b=k;else a=k+1;}hits[a]++;}
 return hits;
}
export function compactTrial(cfg,c,packet,api,detail=false){
 const g=compactGraph(c,packet.internal,cfg.radius,cfg.pattern),sources=arms(cfg.prep,c),mix=sources.map(a=>a[1]),trajectories=[],energies=[],early=[],reads=[],initials=[],birthContacts=[];
 const birth=cfg.prep.startsWith('birth-');
 for(const [s] of sources){
  prepare(api,c,g,s);
  if(birth){
   const edge=g.edges.findIndex(([a,b])=>a===c.source.gateway&&b===12*c.partner_cell+c.partner.gateway);
   check(edge>=0,'Birth gateway absent from this patch.');
   // Read the local singlet projector even when that gateway is held during the later evolution.
   const a=c.source.gateway,b=12*c.partner_cell+c.partner.gateway;
   let projection=0;for(const k of [0,1])projection+=(api.material_component(a,k)-api.material_component(b,k))**2/2;
   birthContacts.push(projection);
  }
  const initial=readCut(api,g,c,0);initials.push(initial);const sampled=[];if(detail)sampled.push(initial);
  for(let j=1;j<=cfg.t*4;j++){
   check(api.material_step(tau),'Native material wave failed.');
   if(j===1)early.push([api.material_overlap(0),api.material_overlap(1)]);
   if(detail&&(j%(cfg.t>12?4:1)===0||j===cfg.t*4))sampled.push(readCut(api,g,c,j/4));
  }
  const final=detail?sampled.at(-1):readCut(api,g,c,cfg.t);reads.push(final);trajectories.push(sampled);
  energies.push(g.groups.map(group=>group.reduce((sum,e)=>sum+api.material_energy(e),0)));
 }
 const result=combine(reads,mix),rr=rng(cfg.id),weight=g.groups.map((_,j)=>energies.reduce((s,v,i)=>s+mix[i]*v[j],0));
 const counts=weight.map(x=>pointer(x,shots,rr)),E=counts.reduce((a,b)=>a+b)/shots,idealE=weight.reduce((a,b)=>a+b);
 const energyRadius=Math.sqrt(weight.length*Math.log(2*24/.01)/(2*shots));
 const initial=combine(initials,mix);
 const commonKey=[cfg.board,c.formation.source_offset,cfg.radius,cfg.pattern,cfg.t,
    ['compact-a','phase-flat','dephased'].includes(cfg.prep)?'same-ports':birth?'same-birth-ports':cfg.prep,'first-cut'].join('/');
 const firstHits=acquirePosition(initial.ports,rng(commonKey));
 const positions=acquirePosition(result.ports,rr),same=positions.slice(0,12).reduce((a,b)=>a+b);
 const gate=c.source.gateway,gateHits=positions[gate],returnCut=pointer(result.compact,shots,rr),returnPartner=pointer(result.partner,shots,rr);
 const pre=phaseRead([0,1].map(k=>early.reduce((s,v,i)=>s+mix[i]*v[k],0)),rr),late=phaseRead(result.returnClock,rr);
 const exactMode=(['compact-a','compact-b','two-plus','two-i'].includes(cfg.prep)&&['open','external-cut'].includes(cfg.pattern))||
  cfg.prep==='compact-b'||cfg.prep==='uniform';
 let frequency=null;
 if(exactMode){
  // Long exposures use the independent contact-energy interval to identify the
  // phase turns. Its error times t must remain below pi; shorter acquisitions use both clocks.
  const predicted=cfg.prep==='uniform'?0:3;
  check(Math.abs(idealE-predicted)<5e-10&&Math.abs(Math.hypot(...result.returnClock)-1)<2e-9,'Compact eigenmode failed.');
  const unaliased=cfg.t*4*pre.error+late.error<Math.PI;
  const ref=unaliased?4*pre.angle:E;
  if(late.error!=null&&(unaliased||energyRadius*cfg.t+late.error<Math.PI)){
   const turns=Math.round((cfg.t*ref-late.angle)/(2*Math.PI)),freq=(late.angle+2*Math.PI*turns)/cfg.t;
   frequency={value:n8(freq),interval:[freq-late.error/cfg.t,freq+late.error/cfg.t].map(n8),predicted,passed:Math.abs(freq-predicted)<=late.error/cfg.t};
  }
 }
 const reading={stations:g.cells.length,ports:g.sites.length,internal_seams:g.cells.length*30,measured_seams:g.edges.length,
  matchings:g.groups.length,source_mouth:gate,sensitive_port:c.source.adjacent_sensitive_port,matched_energy_counts:counts,
  energy:n8(E),energy_interval:[Math.max(0,E-energyRadius),E+energyRadius].map(n8),phase_frequency:frequency,
  initial_home_port_hits:firstHits.slice(0,12),initial_position_entropy_bits:n8(entropy(firstHits.map(h=>h/shots))),
  clock_early:pre.hits,clock_final:late.hits,central_port_hits:positions.slice(0,12),all_cell_hits:g.cells.map((_,i)=>positions.slice(i*12,i*12+12).reduce((a,b)=>a+b)),
  home_clicks:same,outside_clicks:shots-same,source_gateway_clicks:gateHits,center_compact_clicks:returnCut,partner_compact_clicks:returnPartner,
  observed_position_entropy_bits:n8(entropy(positions.map(h=>h/shots))),shots,archived_endpoint_rest_mass:null};
 if(birth){
  reading.forming_singlet_clicks=pointer(birthContacts.reduce((t,v,i)=>t+v*mix[i],0),shots,rr);
  reading.initial_both_mouth_hits=[firstHits[c.source.gateway],firstHits[12*c.partner_cell+c.partner.gateway]];
  reading.remaining_in_forming_cells=reading.all_cell_hits[0]+reading.all_cell_hits[c.partner_cell];
 }
 const frames=detail?trajectories[0].map((_,i)=>combine(trajectories.map(t=>t[i]),mix)):[];
 return {reading,frames,graph:g,idealEnergy:idealE,idealCompact:result.compact,idealPartner:result.partner,idealHome:result.homes[0]};
}
