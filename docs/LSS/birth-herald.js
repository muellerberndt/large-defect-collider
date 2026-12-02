import {compactGraph} from './compact-exchange.js';

const shots=32768,cuts=17,round=x=>Number(x.toFixed(7));
const check=(v,text)=>{if(!v)throw Error(text);};
function rng(key){
 let v=2166136261;for(const c of key)v=Math.imul(v^c.charCodeAt(0),16777619);
 return ()=>{v=(v+0x9e3779b9)>>>0;let x=v;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);return ((x^(x>>>15))>>>0)/4294967296;};
}
function init(api,g,vec){
 check(api.material_reset(g.sites.length),'Native cell reset failed.');
 g.edges.forEach(([a,b],i)=>check(api.material_edge(a,b,g.weights[i]),'Native seam missing.'));
 vec.forEach((v,i)=>{if(v)check(api.material_prepare(i,v,0),'Invalid preparation.');});check(api.material_seal(),'Branch normalization failed.');
}
const norm=v=>v.reduce((s,a)=>s+a*a,0);
function projection(vec,proj,index,n){
 const out=Array(n).fill(0);for(let j=0;j<12;j++)for(let k=0;k<12;k++)out[index+j]+=proj.projector_numerators[j][k]*vec[index+k]/proj.projector_denominator;return out;
}
function occupation(api,g,idx){
 const p=g.sites.map((_,i)=>api.material_component(i,0)**2+api.material_component(i,1)**2);
 const home=p.slice(0,12).reduce((a,b)=>a+b,0),other=p.slice(idx,idx+12).reduce((a,b)=>a+b,0);
 return [home,other,Math.max(0,1-home-other)];
}
function compactReturn(api,g,pa,pb,idx){
 let a=0,b=0;for(let c=0;c<2;c++){const v=g.sites.map((_,i)=>api.material_component(i,c));a+=norm(projection(v,pa,0,v.length));b+=norm(projection(v,pb,idx,v.length));}return [a,b,Math.max(0,1-a-b)];
}
function bin3(a,r){return r<a[0]?0:r<a[0]+a[1]?1:2;}
function acquire(weights,pointers,random){
 const denominators=[0,0,0],hits=pointers.map(p=>p?Array(p.length).fill(0):[]);
 for(let t=0;t<shots;t++){
  const arm=bin3(weights,random());denominators[arm]++;const ps=pointers[arm];if(!ps)continue;
  const r=random();let j=0,limit=ps[0];while(j+1<ps.length&&r>=limit)limit+=ps[++j];hits[arm][j]++;
 }
 return {denominators,hits};
}
function intervals(journal,branch,groups,weights){
 if(!weights[branch])return null;
 // Independent indicators within each nonempty conditional branch. The
 // union bound deliberately includes every readout on all six fixtures.
 const hp=n=>Math.sqrt(Math.log(2*250000/.01)/(2*n));
 const seam=groups.map(c=>[c.hits[branch][0]/c.denominators[branch],hp(c.denominators[branch])]);
 const energy=seam.reduce((s,[x])=>s+x,0),err=seam.reduce((s,[,r])=>s+r,0);
 const exactLocal=branch<2;
 let phase=null;
 if(exactLocal){
  const arcs=journal.map(c=>{const x=2*c.clock_x.hits[branch][0]/c.clock_x.denominators[branch]-1;
   const y=2*c.clock_y.hits[branch][0]/c.clock_y.denominators[branch]-1;
   const error=2*Math.hypot(hp(c.clock_x.denominators[branch]),hp(c.clock_y.denominators[branch]));
   return [Math.atan2(y,x),Math.asin(error/Math.hypot(x,y))];});
  check(arcs.every((p,i)=>Number.isFinite(p[1])&&(!i||6*.25+p[1]+arcs[i-1][1]<Math.PI)),'Clock winding unresolved.');
  let angle=0;for(let i=1;i<arcs.length;i++){const delta=arcs[i][0]-arcs[i-1][0];angle+=Math.atan2(Math.sin(delta),Math.cos(delta));}
  const value=-angle/4,radius=(arcs[0][1]+arcs.at(-1)[1])/4;
  check(Math.abs(value-3)<=radius&&Math.abs(energy-3)<=err,'Accepted mode clock or energy outside its interval.');
  phase={frequency:round(value),interval:[round(value-radius),round(value+radius)]};
 }
 return {energy:round(energy),energy_interval:[round(Math.max(0,energy-err)),round(energy+err)],phase};
}
export function heraldTrial(f,packet,projectors,api,operation,herald){
 const g=compactGraph(f,packet.internal,5,'open'),n=g.sites.length,idx=f.partner_cell*12,first=Array(n).fill(0);
 first[f.source.gateway]=Math.SQRT1_2;first[idx+f.partner.gateway]=-Math.SQRT1_2;init(api,g,first);
 const swA=operation==='source'||operation==='both',swB=operation==='partner'||operation==='both';
 if(swA)check(api.material_swap(f.source.gateway,f.source.adjacent_sensitive_port),'Source inward seam rejected.');
 if(swB)check(api.material_swap(idx+f.partner.gateway,idx+f.partner.adjacent_sensitive_port),'Partner inward seam rejected.');
 const v=g.sites.map((_,i)=>api.material_component(i,0));
 check(g.sites.every((_,i)=>api.material_component(i,1)===0),'Full registered stock swap introduced an unexpected phase.');
 const frames=[f.cells[0],f.cells[f.partner_cell]].map(c=>projectors.frames.find(s=>s.mouths_by_slot.join(',')===c.mouths.join(',')));
 const A=projection(v,frames[0],0,n),B=projection(v,frames[1],idx,n);
 check(Math.abs(norm(A)-(swA?1/6:0))<1e-12&&Math.abs(norm(B)-(swB?1/6:0))<1e-12,'Wrong prepared compact probability.');
 const arms=herald?[A,B,v.map((x,i)=>x-A[i]-B[i])]:[A.map(()=>0),B.map(()=>0),v];
 const weights=arms.map(norm);check(Math.abs(weights.reduce((a,b)=>a+b)-1)<1e-12,'Local outcome register incomplete.');
 const id=[f.board,f.campaign_key??f.id,operation,herald?'herald':'unheralded'].join('-'),rs=rng('birth-herald-v1/'+id);
 const actual=acquire(weights,[null,null,null],rs).denominators;
 const curves=arms.map((v,j)=>{
  if(!weights[j])return null;
  init(api,g,v.map(x=>x/Math.sqrt(weights[j])));const curve=[];
  for(let cut=0;cut<cuts;cut++){
   if(cut)check(api.material_step(.25),'Native material exposure failed.');
   const home=occupation(api,g,idx),back=compactReturn(api,g,...frames,idx);
   if(j<2)check(home[j]>1-1e-10&&back[j]>1-1e-10,'Compact yes left its cell.');
   if(herald&&j===2)check(back[0]+back[1]<1e-10,'A rejected stock regained compact overlap.');
   const clock=[api.material_overlap(0),api.material_overlap(1)].map(d=>[(1+d)/2,(1-d)/2]);
   const energy=cut===cuts-1?g.groups.map(set=>set.reduce((sum,e)=>sum+api.material_energy(e),0)):null;
   curve.push({home,back,clock,energy});
  }return curve;
 });
 const journal=Array.from({length:cuts},(_,cut)=>{
  const data=fn=>curves.map(c=>c?fn(c[cut]):null);return {cut,time:cut/4,
   position:acquire(weights,data(c=>c.home),rs),compact:acquire(weights,data(c=>c.back),rs),
   clock_x:acquire(weights,data(c=>c.clock[0]),rs),clock_y:acquire(weights,data(c=>c.clock[1]),rs)};
 });
 const groups=g.groups.map((_,i)=>acquire(weights,curves.map(c=>{if(!c)return null;const e=c.at(-1).energy[i];return [e,1-e];}),rs));
 const summary=weights.map((_,i)=>intervals(journal,i,groups,weights));
 const records=[...journal.flatMap(j=>[j.position,j.compact,j.clock_x,j.clock_y]),...groups];
 const enrollments=records.reduce((t,r)=>t.map((s,i)=>s+r.denominators[i]),actual.slice());
 check(enrollments.reduce((a,b)=>a+b)===(1+records.length)*shots,'Enrollment accounting failure.');
 for(const r of records)for(let j=0;j<3;j++)check(r.hits[j].reduce((s,v)=>s+v,0)===r.denominators[j],'Follow-up cohort lost a preparation.');
 return {id,board:f.board,footprint:f.id,source:f.formation.source_offset,partner:f.formation.partner_offset,
  ports:[f.source.gateway,f.source.adjacent_sensitive_port,f.partner.gateway,f.partner.adjacent_sensitive_port],
  operation,herald,shots_per_instrument:shots,classification_cohort:actual,all_enrollments:enrollments,issued:enrollments.reduce((a,b)=>a+b),
  prediction:weights.map(round),journal,energy_matchings:groups,branch_readings:summary};
}

/** The luminous replay propagates the full 46-cell survey in the same Wasm kernel. */
export function heraldFrames(f,packet,cert,api,operation,herald,branch){
 const g=compactGraph(f,packet.internal,5,'open'),n=g.sites.length,idx=12*f.partner_cell;
 const input=Array(n).fill(0);input[f.source.gateway]=Math.SQRT1_2;input[idx+f.partner.gateway]=-Math.SQRT1_2;init(api,g,input);
 const ports=()=>g.sites.map((_,i)=>api.material_component(i,0)**2+api.material_component(i,1)**2);
 const frames=[ports()];
 if(operation==='source'||operation==='both')check(api.material_swap(f.source.gateway,f.source.adjacent_sensitive_port),'Missing inward source seam.');
 if(operation==='partner'||operation==='both')check(api.material_swap(idx+f.partner.gateway,idx+f.partner.adjacent_sensitive_port),'Missing inward partner seam.');
 frames.push(ports());const v=g.sites.map((_,i)=>api.material_component(i,0));
 const certificates=[f.cells[0],f.cells[f.partner_cell]].map(c=>cert.frames.find(s=>s.mouths_by_slot.join(',')===c.mouths.join(',')));
 const A=projection(v,certificates[0],0,n),B=projection(v,certificates[1],idx,n);
 const selected=herald?(branch===0?A:branch===1?B:v.map((x,i)=>x-A[i]-B[i])):v,weight=norm(selected);
 check(weight>0,'This source has zero probability for the named result.');init(api,g,selected.map(x=>x/Math.sqrt(weight)));
 for(let cut=0;cut<cuts;cut++){if(cut)check(api.material_step(.25),'Native charge propagation failed.');frames.push(ports());}
 return frames;
}
