/** Read an allowed translation mode, independent velocity and relative clock energy from the same preparation. */
const twopi=2*Math.PI,N=65536,countCurrent=32768;
const check=(ok,why)=>{if(!ok)throw Error(why);},round=x=>Number(x.toFixed(8));
const hash=s=>{let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619);return x>>>0;};
function generator(id){let seed=hash(id);return ()=>{seed=(seed+0x9e3779b9)>>>0;let v=seed;v=Math.imul(v^(v>>>16),0x21f0aaad);v=Math.imul(v^(v>>>15),0x735a2d97);return ((v^(v>>>15))>>>0)/4294967296;};}
function pointer(p,n,draw){check(p>=-1e-9&&p<=1+1e-9,'Invalid spectral pointer calibration.');let s=0;
 for(let j=0;j<n;j++)s+=draw()<p;return s;}
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],scale=(a,x)=>[a[0]*x,a[1]*x];
const panel=['exchange','dirac-zero','dirac-light','dirac-heavy'],rest={'dirac-zero':0,'dirac-light':.45,'dirac-heavy':1.3};
const C=.8; // Declared reference speed in native index/exposure units.
function dirac(k,m){
 const e=Math.hypot(m,C*k),psi=[Math.sqrt((e+m)/(2*e)),Math.sign(k)*Math.sqrt((e-m)/(2*e))];
 const hpsi=[m*psi[0]+C*k*psi[1],C*k*psi[0]-m*psi[1]];
 function phase(t){
  const state=psi.map((a,i)=>[Math.cos(e*t)*a,-Math.sin(e*t)*hpsi[i]/e]);
  const overlap=plus(scale(state[0],psi[0]),scale(state[1],psi[1]));
  return mul(overlap,[Math.cos(m*t),Math.sin(m*t)]);
 }
 const plusX=(psi[0]+psi[1])**2/2;
 return {phase,plusX};
}
function readPhase(z,random){
 const h=2*Math.sqrt(Math.log(2*18/.01)/(2*N));
 const hits=z.map(x=>pointer((1+x)/2,N,random)),obs=hits.map(x=>2*x/N-1),r=Math.hypot(...obs);
 return {hits,angle:-Math.atan2(obs[1],obs[0]),bound:Math.asin(Math.min(1,Math.SQRT2*h/r)),obs,h};
}
function measuredClock(early,late,t){
 const i=Math.round((early.angle*t/.25-late.angle)/twopi);
 check(early.bound*t/.25+late.bound<Math.PI,'The two phase reads cannot certify a unique branch.');
 const e=(late.angle+i*twopi)/t;
 return {value:e,bounds:[e-late.bound/t,e+late.bound/t]};
}
export function momentumMenu(routes){
 return routes.routes.flatMap(r=>panel.flatMap(instrument=>
  Array.from({length:r.length-2},(_,i)=>i<r.length/2-1?i-r.length/2+1:i-r.length/2+2).map(mode=>{
    const id=[r.board,r.fixture,'momentum',r.length,instrument,mode].join('-');
    return {id,fixture:r.fixture,board:r.board,n:r.length,instrument,mode};
  })));
}
export function momentumTrial(c,api){
 const n=c.n,k=twopi*c.mode/n,rand=generator(c.id),native=c.instrument==='exchange',clockT=4;
 check(c.mode!==0&&Math.abs(c.mode)<n/2,'Require a nonzero, unaliased mode.');
 check(api.exchange_init(n,1,n),'Invalid ring');
 for(let i=0;i<n;i++)check(api.exchange_edge(i,(i+1)%n),'Invalid material contact.');
 check(api.exchange_launch(0,c.mode,1,0),'Invalid travelling preparation.');
 const shift=readPhase([api.exchange_translation(0),api.exchange_translation(1)],rand);
 const allowed=Array.from({length:n},(_,m)=>m>n/2?m-n:m).filter(m=>Math.abs(shift.obs[0]-Math.cos(twopi*m/n))<=shift.h&&Math.abs(shift.obs[1]+Math.sin(twopi*m/n))<=shift.h);
 check(allowed.length===1,'The translation comparison is unresolved.');
 let first,final,velo,currentRadius,rawCurrent=[];
 if(native){
  for(let j=0;j<clockT*4;j++){
   check(api.exchange_step(.25),'Native mode evolution failed.');
   if(j===0)first=readPhase([api.exchange_return(0),api.exchange_return(1)],rand);
  }
  final=readPhase([api.exchange_return(0),api.exchange_return(1)],rand);
  let chargeFlow=0;
  for(let e=0;e<n;e++){
   const a=api.exchange_meter(e,1),b=api.exchange_meter(e,2);
   let forward=0,back=0;for(let j=0;j<countCurrent;j++){const u=rand();if(u<a)forward++;else if(u<a+b)back++;}
   rawCurrent.push([forward,back]);chargeFlow+=forward-back;
  }
  velo=chargeFlow/(2*countCurrent);currentRadius=Math.sqrt(n*Math.log(2*18/.01)/(2*countCurrent));
 } else {
  const spinor=dirac(k,rest[c.instrument]);
  first=readPhase(spinor.phase(.25),rand);final=readPhase(spinor.phase(clockT),rand);
  const f=pointer(spinor.plusX,countCurrent,rand);rawCurrent.push([f,countCurrent-f]);
  velo=C*(2*f/countCurrent-1);currentRadius=2*C*Math.sqrt(Math.log(2*18/.01)/(2*countCurrent));
 }
 const clock=measuredClock(first,final,clockT),measuredK=twopi*allowed[0]/n;
 const sign=Math.sign(measuredK),speed=sign*velo,p=Math.abs(measuredK);
 check(clock.bounds[0]>0,'Finite kick energy is unresolved.');
 const lower=p*(speed-currentRadius)/clock.bounds[1],upper=p*(speed+currentRadius)/clock.bounds[0];
 const exclusion=upper<1||lower>2,halfFit=p*speed/clock.value;
 let inferred=null;if(!exclusion){
  const lo=Math.max(1,lower),hi=Math.min(2,upper);
  inferred=[clock.bounds[0]*(lo-1)/(2-lo),hi>=2?null:clock.bounds[1]*(hi-1)/(2-hi)].map(x=>x==null?null:round(x));
 }
 const reconstruction=!native?inferred!==null&&inferred[0]<=rest[c.instrument]&&(inferred[1]==null||rest[c.instrument]<=inferred[1]):null;
 return {reading:{translation_mode:allowed[0],measured_k:round(measuredK),translation_hits:shift.hits,
  early_clock_hits:first.hits,final_clock_hits:final.hits,clock_t:clockT,energy:round(clock.value),energy_interval:clock.bounds.map(round),
  current:round(velo),current_interval:[velo-currentRadius,velo+currentRadius].map(round),current_hits:rawCurrent,
  momentum_current_over_energy:round(halfFit),ratio_interval:[lower,upper].map(round),positive_relativistic_mass_excluded:exclusion,
  compatible_rest_energy_interval:inferred,reference_mass_interval_covers:reconstruction,absolute_archived_mass:null},
  kineticReference:native?1-Math.cos(k):Math.hypot(C*k,rest[c.instrument])-rest[c.instrument],
  currentReference:native?Math.sin(k):C*C*k/Math.hypot(C*k,rest[c.instrument]),shots:N,currentShots:countCurrent};
}
