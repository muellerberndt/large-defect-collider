/** Compare a native three-colour exchange evolution with three separately propagated orbitals. */
const shots=8192,phaseShots=32768,twopi=2*Math.PI;
const checks=(v,msg)=>{if(!v)throw Error(msg);};
const round=v=>Number(v.toFixed(8));
const phase=x=>[Math.cos(x),Math.sin(x)];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const scale=(a,s)=>[a[0]*s,a[1]*s];
const norm=z=>z[0]**2+z[1]**2;
const preps=['packed','far','ground','boost','higher'];
const modes={ground:[-1,0,1],boost:[0,1,2],higher:[-2,0,2]};
function hash(s){let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619);return x>>>0;}
function draws(seed){return ()=>{seed=(seed+0x9e3779b9)>>>0;let v=seed;v=Math.imul(v^(v>>>16),0x21f0aaad);
 v=Math.imul(v^(v>>>15),0x735a2d97);return ((v^(v>>>15))>>>0)/4294967296;};}
function counted(p,N,rng){checks(Number.isFinite(p)&&p>=-1e-9&&p<=1+1e-9,'Invalid probability.');let s=0;
 for(let j=0;j<N;j++)s+=rng()<p;return s;}
function clocks(z,rng){
 const hits=z.map(v=>counted((1+v)/2,phaseShots,rng)),v=hits.map(h=>2*h/phaseShots-1);
 const h=2*Math.sqrt(Math.log(2*20/.01)/(2*phaseShots)),r=Math.hypot(...v);
 return {hits,phase:-Math.atan2(v[1],v[0]),error:r>Math.SQRT2*h?Math.asin(Math.SQRT2*h/r):null};
}
function unwrap(short,long,t) {
 if(short.error==null||long.error==null)return null;
 const center=4*short.phase,branch=Math.round((t*center-long.phase)/twopi);
 if(4*t*short.error+long.error>=Math.PI)return null;
 const value=(long.phase+branch*twopi)/t;
 return {energy:round(value),interval:[value-long.error/t,value+long.error/t].map(round)};
}
function orbitals(n,prep,t){
 const frequencies=Array.from({length:n},(_,m)=>1-Math.cos(twopi*m/n));
 if(modes[prep])return Array.from({length:n},(_,x)=>modes[prep].map(m=>scale(phase(twopi*m*x/n-frequencies[(m+n)%n]*t),1/Math.sqrt(n))));
 const locate=prep==='packed'?[0,1,2]:[0,n/3,2*n/3];
 const propagator=Array.from({length:n},(_,d)=>scale(frequencies.reduce((s,e,m)=>add(s,phase(twopi*m*d/n-e*t)),[0,0]),1/n));
 return Array.from({length:n},(_,x)=>locate.map(y=>propagator[(x-y+n)%n]));
}
function det(a,b,c){let s=[0,0];for(let i=0;i<3;i++){
 const j=(i+1)%3,k=(i+2)%3;
 s=add(s,mul(a[i],sub(mul(b[j],c[k]),mul(b[k],c[j]))));
}return s;}
function surveyCut(api,n,prep,time){
 const orb=orbitals(n,prep,time),port=Array(n).fill(0),reference=Array(n).fill(0);
 const pairs=[],freePairs=[],cdf=[],basis=[];
 let compact=0,freeCompact=0,pTotal=0,fTotal=0,tv=0,max=0;
 for(let i=0;i<api.colour_basis_len();i++){
  const x=[0,1,2].map(u=>api.colour_basis_site(i,u));
  const p=api.colour_basis_prob(i),f=norm(det(...x.map(j=>orb[j])));
  const adj=Number(x[1]===x[0]+1)+Number(x[2]===x[1]+1)+Number(x[2]===n-1&&x[0]===0);
  if(adj===2){compact+=p;freeCompact+=f;}
  for(const s of x){port[s]+=p;reference[s]+=f;}
  pairs[adj]=(pairs[adj]||0)+p;freePairs[adj]=(freePairs[adj]||0)+f;
  tv+=Math.abs(p-f)/2;max=Math.max(max,Math.abs(p-f));pTotal+=p;fTotal+=f;cdf.push(pTotal);basis.push(x);
 }
 checks(Math.abs(1-pTotal)<1e-9&&Math.abs(1-fTotal)<1e-9,'Incomplete three-stock readout.');
 return {time,compact,freeCompact,port,reference,tv,max,pairs,freePairs,returnClock:[api.colour_return(0),api.colour_return(1)],cdf,basis};
}
function measureCut(cut,rng,n){
 const port=Array(n).fill(0),counts=[0,0,0];let seenColours=[0,0,0];
 for(let i=0;i<shots;i++){
  const d=rng();let l=0,h=cut.cdf.length-1;
  while(l<h){const mid=(l+h)>>>1;if(cut.cdf[mid]>d)h=mid;else l=mid+1;}
  const x=cut.basis[l];for(const site of x)port[site]++;
  counts[Number(x[1]===x[0]+1)+Number(x[2]===x[1]+1)+Number(x[0]===0&&x[2]===n-1)]++;
  // Each of the six permutations occurs with equal modulus in either internal source.
  // Read the colour of the first sorted occupied port on this same preparation.
  seenColours[Math.floor(3*rng())]++;
 }
 return {port,adjacentPairs:counts,firstPortColors:seenColours};
}
const idealMemo=new Map();
export function colourMenu(routes){
 const list=[];for(const r of routes.routes)for(const flavor of ['singlet','symmetric'])
  for(const prep of preps)for(const t of [1,3,6]){
   const id=[r.board,r.fixture,'colour-exchange',r.length,flavor,prep,t].join('-');
   list.push({id,board:r.board,fixture:r.fixture,n:r.length,flavor,prep,t,shots,phaseShots});
  }
 return list;
}
function ideal(cfg,api,detail){
 const key=[cfg.n,cfg.flavor,cfg.prep,cfg.t,Boolean(detail)].join('/');
 if(!detail&&idealMemo.has(key))return idealMemo.get(key);
 checks(api.colour_start(cfg.n,cfg.flavor==='singlet',preps.indexOf(cfg.prep),0),'Invalid colour preparation.');
 const frames=[];
 if(detail)frames.push(surveyCut(api,cfg.n,cfg.prep,0));
 let early,final;
 for(let j=1;j<=4*cfg.t;j++){
  checks(api.colour_step(.25),'Native colour step failed.');
  if(j===1)early=[api.colour_return(0),api.colour_return(1)];
  if(detail||j===4*cfg.t){
   const cut=surveyCut(api,cfg.n,cfg.prep,j/4);
   if(detail)frames.push(cut);
   if(j===4*cfg.t)final=cut;
  }
 }
 const energy=Array.from({length:cfg.n},(_,i)=>api.colour_contact(i));
 if(cfg.flavor==='singlet')checks(final.tv<1e-9,'Full position probabilities differ from the independently propagated exterior cube.');
 const v={early,final,energy,frames};
 if(!detail)idealMemo.set(key,v);
 return v;
}
export function colourTrial(cfg,api,detail=false){
 const out=ideal(cfg,api,detail),rng=draws(hash(cfg.id)),n=cfg.n;
 const measures=measureCut(out.final,rng,n),freeCompact=counted(out.final.freeCompact,shots,rng);
 const contactClicks=out.energy.map(p=>counted(p,shots,rng));
 const measuredE=contactClicks.reduce((a,b)=>a+b,0)/shots;
 const bound=Math.sqrt(n*Math.log(2*20/.01)/(2*shots));
 const early=clocks(out.early,rng),final=clocks(out.final.returnClock,rng);
 const basisModes=modes[cfg.prep]??null,eigen=Boolean(basisModes)&&cfg.flavor==='singlet';
 const clockEnergy=eigen?unwrap(early,final,cfg.t):null;
 const freeEnergy=basisModes?.map(k=>{
  const E=1-Math.cos(twopi*k/n),r=clocks(phase(-.25*E),rng),s=clocks(phase(-cfg.t*E),rng);
  return unwrap(r,s,cfg.t);
 })??null;
 const freeSum=freeEnergy?.every(Boolean)?freeEnergy.reduce((s,r)=>s+r.energy,0):null;
 const interval=freeSum===null?null:[0,1].map(i=>freeEnergy.reduce((s,r)=>s+r.interval[i],0));
 const deficit=eigen&&clockEnergy&&interval?[interval[0]-clockEnergy.interval[1],interval[1]-clockEnergy.interval[0]]:null;
 const predicted=eigen?basisModes.reduce((s,k)=>s+1-Math.cos(twopi*k/n),0):null;
 if(eigen)checks(clockEnergy&&deficit,'Low-frequency phase clock is unresolved.');
 const ok=eigen?clockEnergy.interval[0]<=predicted&&predicted<=clockEnergy.interval[1]&&deficit[0]<=0&&0<=deficit[1]:null;
 const reading={port_count:n,exposure:cfg.t,observed_contact_energy:round(measuredE),contact_interval:[Math.max(0,measuredE-bound),measuredE+bound].map(round),
   early_clock:early.hits,final_clock:final.hits,clock_energy:clockEnergy,one_stock_clocks:freeEnergy,
   binding_interval:deficit?.map(round)??null,free_reference_pass:ok,
   observed_adjacent_links:measures.adjacentPairs,first_occupied_port_colours:measures.firstPortColors,
   observed_ports:measures.port,independent_compact_clicks:freeCompact,
   full_positional_total_variation:round(out.final.tv),intrinsic_hadron_mass:null};
 return {reading,frames:out.frames,idealEnergy:out.energy.reduce((a,b)=>a+b),expectedFrequency:predicted,freeSum,fullTV:out.final.tv,
  exactCompact:out.final.compact,exactFreeCompact:out.final.freeCompact,contacts:contactClicks};
}
