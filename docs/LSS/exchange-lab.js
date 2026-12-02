/** Read only calibrated projectors and current quadratures on the surveyed material seams. */
const shots=16384;
const check=(condition,why)=>{if(!condition)throw Error(why);};
const round=x=>Number(x.toFixed(8));
const twopi=2*Math.PI;
function hash(str){let n=2166136261;for(const c of str)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;}
function source(seed){return ()=>{seed=(seed+0x9e3779b9)>>>0;let v=seed;
 v=Math.imul(v^(v>>>16),0x21f0aaad);v=Math.imul(v^(v>>>15),0x735a2d97);
 return ((v^(v>>>15))>>>0)/4294967296;};}
function pointer(p,prng){check(p>=-1e-9&&p<=1+1e-9,'Invalid local pointer weight.');
 let n=0;for(let i=0;i<shots;i++)n+=prng()<p;return n;}
function currentCounts(pos,neg,prng){check(pos+neg<=1+1e-8,'Invalid signed current normalization.');
 let plus=0,minus=0;for(let i=0;i<shots;i++){const draw=prng();if(draw<pos)plus++;else if(draw<pos+neg)minus++;}
 return [plus,minus];}
export function exchangeGraph(ring,geometry){
 const sites=[...ring.sites],n=sites.length;
 const edges=sites.map((s,i)=>[i,(i+1)%n]);
 const bypass=geometry==='ring'?[]:geometry==='side'?ring.bypasses.slice(0,1):ring.bypasses;
 for(const b of bypass){edges.push([b.ends[0],sites.length],[sites.length,b.ends[1]]);sites.push(b);}
 return {sites,edges,ring:n};
}
export function exchangeMenu(survey){
 const out=[];
 for(const ring of survey.rings)for(const geometry of ['ring','side','six'])
  for(const prep of ['single','paired','apart','sharp-pair','sharp-single'])
   for(const mode of prep.startsWith('sharp')?[0]:[-2,-1,0,1,2,4,5,7,8,ring.sites.length/2])
    for(const exposure of [1,3,6]){
     const id=[ring.board,ring.id,'exchange',geometry,prep.replace('sharp-','point'),mode,exposure].join('-');
     out.push({id,board:ring.board,fixture:ring.id,geometry,prep,mode,exposure,shots});
    }
 return out;
}
function load(api,g,cfg){
 const q=cfg.prep.includes('single')?1:2;
 check(api.exchange_init(g.sites.length,q,g.ring),'Invalid exchange-sector geometry.');
 for(const [a,b] of g.edges)check(api.exchange_edge(a,b),'Duplicate material seam.');
 check(api.exchange_launch(cfg.prep.startsWith('sharp')?1:0,cfg.mode,cfg.prep==='apart'?2:1,0),'Invalid material preparation.');
 return q;
}
function snapshot(api,g,time,q){
 const occupancy=g.sites.map((_,i)=>api.exchange_at(i)),adjacent=q===1?null:api.exchange_adjacent();
 const charge=occupancy.reduce((s,p)=>s+p,0);
 check(Math.abs(charge-q)<1e-10&&Math.abs(api.exchange_norm()-1)<1e-10,'Cut normalization failed.');
 const outer=occupancy.slice(g.ring).reduce((s,p)=>s+p,0);
 return {time,occupancy,adjacent,outer,charge,re:api.exchange_return(0),im:api.exchange_return(1)};
}
function readMaterialPorts(api,sites,prng){
 const cumulative=[],masks=[],portHits=Array(sites.length).fill(0),chargeCounts=[0,0,0];
 let total=0;for(let i=0;i<api.exchange_basis_count();i++){
  total+=api.exchange_basis_weight(i);cumulative.push(total);masks.push(api.exchange_basis_mask(i));
 }
 check(Math.abs(1-total)<1e-10,'Joint local detector probabilities are incomplete.');
 for(let i=0;i<shots;i++){
  const u=prng();let lo=0,hi=cumulative.length-1;
  while(lo<hi){const mid=(lo+hi)>>>1;if(cumulative[mid]>u)hi=mid;else lo=mid+1;}
  const bits=masks[lo];let charge=0;
  for(let j=0;j<sites.length;j++)if((bits>>>j)&1){portHits[j]++;charge++;}
  chargeCounts[charge]++;
 }
 return {portHits,chargeCounts};
}
export function exchangeTrial(cfg,ring,api,detail=false){
 const g=exchangeGraph(ring,cfg.geometry),q=load(api,g,cfg),seed=hash(cfg.id),prng=source(seed);
 const initial=snapshot(api,g,0,q),k=twopi*cfg.mode/g.ring;
 let frames=detail?[initial]:[];
 for(let j=0;j<4*cfg.exposure;j++){
  check(api.exchange_step(.25),'Exchange step failed.');
  if(detail)frames.push(snapshot(api,g,(j+1)/4,q));
 }
 const final=snapshot(api,g,cfg.exposure,q),energy=[],flux=[];
 for(let e=0;e<g.edges.length;e++){
  const probability=api.exchange_meter(e,0),p=api.exchange_meter(e,1),n=api.exchange_meter(e,2);
  const value=pointer(probability,prng);
  energy.push({e,value,p:probability});
  const [pos,neg]=currentCounts(p,n,prng);flux.push({e,pos,neg,current:(pos-neg)/(2*shots),ideal:(p-n)/2});
 }
 const measuredEnergy=energy.reduce((s,v)=>s+v.value/shots,0);
 const circulating=flux.slice(0,g.ring).reduce((s,v)=>s+v.current,0);
 const idealEnergy=energy.reduce((s,v)=>s+v.p,0);
 const idealCurrent=flux.slice(0,g.ring).reduce((s,v)=>s+v.ideal,0);
 // Each weighted sum uses independently prepared copies per seam. A simultaneous
 // Hoeffding bound covers these aggregate sums, both clock quadratures and the pair reading.
 const radius=Math.sqrt(g.edges.length*Math.log(2*10/.01)/(2*shots));
 const localRadius=Math.sqrt(Math.log(2*10/.01)/(2*shots));
 const currentRadius=Math.sqrt(g.ring*Math.log(2*10/.01)/(2*shots));
 const phaseReads=[pointer((1+final.re)/2,prng),pointer((1+final.im)/2,prng)];
 const translationReads=[0,1].map(s=>pointer((1+api.exchange_translation(s))/2,prng));
 const movement=translationReads.map(n=>2*n/shots-1);
 const compatible=Array.from({length:g.ring},(_,m)=>m>g.ring/2?m-g.ring:m).filter(m=>{
  const angle=twopi*m/g.ring;return Math.abs(movement[0]-Math.cos(angle))<=2*localRadius
      &&Math.abs(movement[1]+Math.sin(angle))<=2*localRadius;
 });
 const adjacent=q===2?pointer(final.adjacent,prng):null;
 // The local instruments acquire all two-port outcomes, including their zero-current outcomes.
 // These samples estimate exchange energy; an arbitrary uniform energy per charge cancels in matched sectors.
 const materialReads=readMaterialPorts(api,g.sites,prng);
 const knownEigen=cfg.geometry==='ring'&&!cfg.prep.startsWith('sharp')&&(q===1||cfg.mode===g.ring/2);
 const eigenEnergy=q===1?1-Math.cos(k):cfg.prep==='paired'?1:2;
 const phaseExpected=knownEigen?[Math.cos(cfg.exposure*eigenEnergy),-Math.sin(cfg.exposure*eigenEnergy)]:null;
 const observedPhase=phaseReads.map(n=>2*n/shots-1);
 const clockPass=knownEigen?observedPhase.every((v,i)=>Math.abs(v-phaseExpected[i])<=2*localRadius):null;
 const zeroRest=cfg.geometry==='ring'&&q===1&&cfg.prep==='single'&&cfg.mode===0;
 const reference=cfg.geometry==='ring'&&cfg.prep==='paired'&&cfg.mode===g.ring/2;
 const reading={ports:g.sites.length,open_seams:g.edges.length,fixed_charge_in_e:-q,observed_charge_totals:materialReads.chargeCounts,observed_port_hits:materialReads.portHits,observed_exchange_energy:round(measuredEnergy),
  exchange_energy_interval:[Math.max(0,measuredEnergy-radius),measuredEnergy+radius].map(round),
  measured_ring_current:round(circulating),current_interval:[circulating-currentRadius,circulating+currentRadius].map(round),
  return_pointer:phaseReads,translation_pointer:translationReads,translation_matching_modes:compatible,clock_pass:clockPass,clock_prediction:phaseExpected?.map(round)??null,
  neighbor_clicks:adjacent,neighbor_probability:adjacent===null?null:round(adjacent/shots),extra_port_occupation:round(final.outer),
  dispersed_reference_energy:reference?2:null,rest_exchange_reference:zeroRest?0:null,native_archive_mass:null};
 if(knownEigen){
  check(Math.abs(idealEnergy-eigenEnergy)<1e-10,'Failed independent energy sum.');
  check(Math.abs(final.re-phaseExpected[0])<1e-9&&Math.abs(final.im-phaseExpected[1])<1e-9,'Failed coherent phase prediction.');
  if(q===1)check(Math.abs(idealCurrent-Math.sin(k))<1e-10,'Failed signed seam-current prediction.');
  else if(cfg.prep==='paired')check(Math.abs(final.adjacent-1)<1e-10,'Alternating pair leaked from adjacent ports.');
 }
 return {reading,graph:g,frames,energy,flux,k,eigenEnergy:knownEigen?eigenEnergy:null,idealEnergy,idealCurrent,exactAdjacent:final.adjacent,
  exposure:cfg.exposure,shots,localRadius,final};
}
