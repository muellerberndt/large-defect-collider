// A relative phase impulse across the two actual ports where the strict weak pair was written.
import {compactGraph} from './compact-exchange.js';
const SHOTS=131072;
const round=x=>Number(x.toFixed(8));
function stream(id){
 let state=2166136261;for(const c of id)state=Math.imul(state^c.charCodeAt(0),16777619);
 return ()=>{state=(state+0x9e3779b9)>>>0;let v=state;v=Math.imul(v^(v>>>16),0x21f0aaad);v=Math.imul(v^(v>>>15),0x735a2d97);return ((v^(v>>>15))>>>0)/4294967296;};
}
function clicks(p,random){
 if(p< -1e-9||p>1+1e-9)throw Error('Invalid calibrated pointer probability.');
 let count=0;for(let i=0;i<SHOTS;i++)if(random()<p)count++;return count;
}
export function recoilMenu(packet){
 const rows=[];
 for(const source of packet.cases)for(const prep of ['singlet','marked','symmetric'])
  for(const gate of ['open','hold'])for(const impulse of [.2,.4,.8])for(const dwell of [.125,.25,.5]){
   rows.push({id:[source.board,source.id,'birth-kick',prep,gate,impulse,dwell].join('-'),
    board:source.board,fixture:source.id,prep,gate,impulse,dwell});
  }
 return rows;
}
function propagate(api,g,a,b,phase,sign,dt,detail){
 if(!api.material_reset(g.sites.length))throw Error('Material chart too large.');
 for(const [e,[i,j]] of g.edges.entries())if(!api.material_edge(i,j,g.weights[e]))throw Error('Invalid material seam.');
 if(sign===null)api.material_prepare(a,1,0);
 else if(sign===0)api.material_prepare(b,1,0);
 else {api.material_prepare(a,Math.SQRT1_2,0);api.material_prepare(b,sign*Math.cos(phase)*Math.SQRT1_2,sign*Math.sin(phase)*Math.SQRT1_2);}
 if(!api.material_seal())throw Error('Invalid strict-pair norm.');
 function read(){return g.sites.map((_,j)=>api.material_component(j,0)**2+api.material_component(j,1)**2);}
 const ar=api.material_component(a,0),ai=api.material_component(a,1),br=api.material_component(b,0),bi=api.material_component(b,1);
 const current=(ar*bi-ai*br);
 const seamEnergy=((ar-br)**2+(ai-bi)**2)/2;
 const frames=[];
 if(detail)frames.push(read());
 for(let j=0;j<16;j++){if(!api.material_step(dt/16))throw Error('Invalid material dwell.');if(detail)frames.push(read());}
 const positions=detail?frames.at(-1):read();
 return {current,seamEnergy,positions,frames};
}
function fitPhase(cosine,sine,err){
 const re=2*cosine/SHOTS-1,im=2*sine/SHOTS-1;
 const radius=2*Math.SQRT2*err,norm=Math.hypot(re,im);
 if(norm<=radius)throw Error('Calibration phase unresolved.');
 return {phase:Math.atan2(im,re),error:Math.asin(radius/norm)};
}
export function runBirthKick(cfg,source,packet,api,detail=false){
 const g=compactGraph(source,packet.internal,3,cfg.gate==='hold'?'external-cut':'open');
 const a=source.source.gateway,b=12*source.partner_cell+source.partner.gateway;
 const signs=cfg.prep==='marked'?[null,0]:[cfg.prep==='singlet'?-1:1];
 const rand=stream(cfg.id);
 // A union bound covers twelve binomial registers within this paired experiment.
 const err=Math.sqrt(Math.log(2*12/.01)/(2*SHOTS));
 const arms=[],movies=[];
 for(const phase of [-cfg.impulse,cfg.impulse]){
  const components=signs.map(sign=>propagate(api,g,a,b,phase,sign,cfg.dwell,detail));
  const mean=key=>components.reduce((s,v)=>s+v[key],0)/components.length;
  const homes=components.reduce((sum,c)=>sum+c.positions.slice(12*source.partner_cell,12*(source.partner_cell+1)).reduce((m,p)=>m+p,0),0)/components.length;
  const refCos=clicks((1+Math.cos(phase))/2,rand),refSin=clicks((1+Math.sin(phase))/2,rand);
  const phaseRead=fitPhase(refCos,refSin,err);
  const active=cfg.gate==='open';
  // On the incident pair, i[H,N_receiver] has eigenvalues ±1/2 when the gate is active.
  // A held gate has the zero operator, with a single outcome on every preparation.
  const positive=active?clicks(.5+mean('current'),rand):0;
  const current=active?positive/SHOTS-.5:0;
  const energy=clicks(mean('seamEnergy'),rand);
  const destination=clicks(homes,rand);
  arms.push({applied_phase:phase,reference_cosine:refCos,reference_sine:refSin,phase:round(phaseRead.phase),
   phase_error:round(phaseRead.error),positive_current_clicks:positive,current:round(current),
   neutral_current_clicks:active?0:SHOTS,forming_exchange_clicks:energy,receiver_cell_clicks:destination});
  if(detail)movies.push(components[0].frames.map((frame,k)=>frame.map((_,p)=>components.reduce((s,x)=>s+x.frames[k][p],0)/components.length)));
 }
 const [lo,hi]=arms,deltaJ=hi.current-lo.current,deltaP=hi.phase-lo.phase;
 const jr=cfg.gate==='hold'?0:2*err,pr=hi.phase_error+lo.phase_error;
 const ratio=Math.abs(deltaJ)<=jr?null:deltaP/deltaJ;
 const corners=ratio==null?[]:[deltaP-pr,deltaP+pr].flatMap(k=>[deltaJ-jr,deltaJ+jr].map(j=>k/j));
 const transfer=(hi.receiver_cell_clicks-lo.receiver_cell_clicks)/SHOTS;
 const exactDelta=cfg.gate==='hold'||cfg.prep==='marked'?0:(cfg.prep==='singlet'?-1:1)*Math.sin(cfg.impulse);
 const reading={shots_per_register:SHOTS,arms,phase_difference:round(deltaP),current_difference:round(deltaJ),
  current_difference_interval:[round(deltaJ-jr),round(deltaJ+jr)],differential_phase_per_current:ratio==null?null:round(ratio),
  response_interval:corners.length?[round(Math.min(...corners)),round(Math.max(...corners))]:null,
  later_receiver_difference:round(transfer),later_receiver_interval:[round(transfer-2*err),round(transfer+2*err)],
  exact_current_difference:round(exactDelta),physical_impulse:null,archived_particle_rest_mass:null};
 return {reading,movies,graph:g};
}
