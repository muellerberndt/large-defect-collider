/** Charge and dispersion on a coherent bidirectional guide using the published weak turns. */
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const times=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
const subtract=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const phase=k=>[Math.cos(k),Math.sin(k)];
const norm=z=>Math.hypot(...z);
const identity=()=>[[[1,0],[0,0]],[[0,0],[1,0]]];
const product=(a,b)=>a.map(row=>[0,1].map(j=>plus(times(row[0],b[0][j]),times(row[1],b[1][j]))));
const check=(condition,msg)=>{if(!condition)throw Error(msg);};
const bounded=x=>Math.max(-1,Math.min(1,x));
const round=(x,n=7)=>Number(x.toFixed(n));
const arc=x=>Math.acos(Math.max(0,Math.min(1,x)));
const turns=['single','triple','six','crossed','crossed_three','antipode','inverse'];
const twopi=2*Math.PI;
function hash(str){
  let v=2166136261;for(const ch of str)v=Math.imul(v^ch.charCodeAt(0),16777619);
  return v>>>0;
}
function uniform(seed,j){
  let x=(seed+Math.imul(j+1,0x9e3779b9))>>>0;
  x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);
  return ((x^(x>>>15))>>>0)/4294967296;
}
const shots=8192;
const epsP=Math.sqrt(Math.log(2*24/.01)/(2*shots)); // Joint per-configuration bound for ≤24 registered binary readers.
function count(p,seed){
  check(p>=-1e-9&&p<=1+1e-9,'Invalid pointer weight.');
  let n=0;for(let i=0;i<shots;i++)if(uniform(seed,i)<p)n++;return n;
}
function wordFor(c,native){
  const a=[c.port,c.sign],b=[(c.port+1)%12,-c.sign];
  return {single:[a],triple:[a,a,a],six:[a,a,a,a,a,a],crossed:[a,b],crossed_three:[a,b,a],
    antipode:[a,[native.antipodes[c.port],c.sign]],inverse:[a,[c.port,-c.sign]]}[c.word];
}
function effectiveCoin(c,native){
  const sequence=wordFor(c,native);
  let matrix=identity(), sum=0;
  for(const [p,s] of sequence){
    matrix=product(native.turns[2*p+(s<0?1:0)],matrix);
    sum+=s;
  }
  // The determinant reference is a separate coherent arm; one turn has det exp(-is*pi/6).
  const ref=phase(sum*Math.PI/12);
  return {matrix:matrix.map(row=>row.map(z=>times(ref,z))),sequence,referencePhase:sum*Math.PI/12};
}
function extremaChebyshev(lo,hi,t){
  const a=Math.acos(bounded(hi)),b=Math.acos(bounded(lo));
  const vals=[Math.cos(t*a),Math.cos(t*b)];
  for(let j=Math.ceil(t*a/Math.PI);j<=Math.floor(t*b/Math.PI);j++)vals.push(j%2?-1:1);
  return [Math.min(...vals),Math.max(...vals)];
}
function radialBounds(x,y,h){
  const a=[Math.max(0,Math.abs(x)-h),Math.max(0,Math.abs(y)-h)];
  const b=[Math.abs(x)+h,Math.abs(y)+h];
  return [Math.min(1,norm(a)),Math.min(1,norm(b))];
}
function eigenSpinor(matrix,k,a,angle){
  const omega=Math.acos(bounded(a*Math.cos(k-angle)));
  const eigen=phase(-omega);
  const upper=times(phase(-k),matrix[0][0]),axis=times(phase(-k),matrix[0][1]);
  const delta=subtract(eigen,upper);
  const length=Math.hypot(norm(axis),norm(delta));
  if(length<1e-10)return [[1,0],[0,0]];
  return [axis,delta].map(z=>z.map(v=>v/length));
}
export function guideMenu(rings){
  const out=[];
  for(const ring of rings)for(let p=0;p<12;p++)for(const sign of [1,-1])for(const word of turns)
    for(const register of ['weak','separate']){
      const id=[ring.board,ring.id,'guide','p'+p,sign,word,register].join('-');
      out.push({id,fixture:ring.id,board:ring.board,port:p,sign,word,register,shots});
    }
  return out;
}
export function guideTrial(cfg,ring,native,api,detail=false){
  const n=ring.ring_indices.length,{matrix,sequence,referencePhase}=effectiveCoin(cfg,native);
  check(api.guide_coin(...matrix.flat(2)),'Invalid registered turn.');
  const a=Math.min(1,norm(matrix[0][0])),optimum=Math.atan2(matrix[0][0][1],matrix[0][0][0]);
  const seed=hash(cfg.id.replace(/-(weak|separate)$/,''));
  function reset(k,spin=[[0,0],[1,0]],point=false){
    check(api.guide_start(n,k,...spin.flat(),point),'Invalid guide launch.');
  }
  function ramsey(k,t,tag){
    reset(k);
    for(let i=0;i<t;i++)api.guide_step();
    const cosine=api.guide_return(0),p=(1+cosine)/2,registered=count(p,(seed+tag)>>>0);
    return {k,t,positive:registered,value:2*registered/shots-1,weight:p};
  }
  const fit=[ramsey(0,1,331),ramsey(Math.PI/2,1,662)];
  const x=fit[0].value,y=fit[1].value,fitAmplitude=Math.min(1,Math.hypot(x,y));
  const h=2*epsP,radial=radialBounds(x,y,h),gapBounds=[arc(radial[1]),arc(radial[0])];
  const held=[];
  for(const [k,t] of [[Math.PI/3,1],[-Math.PI/4,2],[Math.PI*.71,3],[-Math.PI*.63,4]]){
    const r=ramsey(k,t,733+held.length);
    const center=x*Math.cos(k)+y*Math.sin(k),error=h*(Math.abs(Math.cos(k))+Math.abs(Math.sin(k)));
    const pred=extremaChebyshev(center-error,center+error,t);
    held.push({...r,pred,pass:pred[0]<=r.value+h&&r.value-h<=pred[1]});
  }
  reset(0);api.guide_step();
  let flip=0;
  for(let i=0;i<n;i++)flip+=api.guide_port_weight(i,0);
  const directionFlips=count(flip,seed+1142),weakFlips=cfg.register==='weak'?directionFlips:0;
  const directInterval=[Math.max(0,directionFlips/shots-epsP),Math.min(1,directionFlips/shots+epsP)];
  const spectralFlip=[1-radial[1]**2,1-radial[0]**2];
  check(Math.abs(1-a*a-flip)<2e-10,'A charge flip does not fit the independently evolved direction register.');
  const fitAngle=Math.atan2(y,x);
  const currents=[];
  // These prepared positive-band arms target the calibrated coin's spectral centre.
  for(const delta of [-.23,-.09,.09,.23]){
    const k=optimum+delta;
    reset(k,eigenSpinor(matrix,k,a,optimum));api.guide_step();
    const upper=Array.from({length:n},(_,i)=>api.guide_port_weight(i,0));
    const lower=Array.from({length:n},(_,i)=>api.guide_port_weight(i,1));
    const plusWeight=upper.reduce((a,b)=>a+b,0);
    const all=plusWeight+lower.reduce((a,b)=>a+b,0);
    check(Math.abs(all-1)<1e-9,'Missing gate flux.');
    const up=count(plusWeight,seed+2101+currents.length);
    currents.push({delta,k,up,down:shots-up,velocity:(2*up-shots)/shots,idealVelocity:2*plusWeight-1});
  }
  const slope=(currents[2].velocity-currents[1].velocity)/.18;
  const velocityGap=currents[2].velocity-currents[1].velocity,slopeHalf=2*h/.18;
  const slopeResolution=velocityGap>2*h;
  // In a drive period of one, the group velocity at positive k is dg/dk.
  const expectedFiniteSlope=a*Math.sin(.09)/(Math.sqrt(Math.max(0,1-(a*Math.cos(.09))**2))*.09);
  const finiteClass=1-a*a<1e-10?'crossing':a<1e-10?'flat':'dispersing';
  const resolvedInertia=slopeResolution&&finiteClass==='dispersing';
  const measuredInertia=resolvedInertia?1/slope:null;
  const currentInterval=resolvedInertia?[1/(slope+slopeHalf),1/(slope-slopeHalf)]:null;
  const intrinsic=cfg.register==='weak'?flip:0;
  const spectrumLeakResolved=gapBounds[0]>0 && directInterval[0]>0 && cfg.register==='weak';
  const reading={fit_cos:round(x),fit_sin:round(y),tilt_radians:round(fitAngle),frequency_gap:round(arc(fitAmplitude)),
    frequency_interval:gapBounds.map(v=>round(v)),direct_direction_flips:directionFlips,weak_charge_flips:weakFlips,
    ideal_weak_flip:round(intrinsic),spectral_direction_flip_interval:spectralFlip.map(v=>round(v)),
    direction_flip_interval:directInterval.map(v=>round(v)),independent_flip_check:directInterval[0]<=spectralFlip[1]&&spectralFlip[0]<=directInterval[1],
    matched_charge_exclusion:spectrumLeakResolved,held_passes:held.filter(x=>x.pass).length,held_trials:held.length,
    velocity_inertia:measuredInertia==null?null:round(measuredInertia),velocity_inertia_interval:currentInterval?.map(x=>round(x))??null,
    finite_velocity_prediction:Math.abs(expectedFiniteSlope)>1e-10?round(1/expectedFiniteSlope):null,
    calibrated_curvature_inertia:finiteClass==='dispersing'?round(Math.sqrt(1-a*a)/a):null,
    band_shape:finiteClass,ticks_per_period:1,clock_unit:'added coherent guide step',archive_inertial_mass:null};
  let frames=[];
  if(detail){
    reset(0,[[0,0],[1,0]],true);
    for(let t=0;t<=18;t++){
      const ports=Array.from({length:n},(_,i)=>[api.guide_port_weight(i,0),api.guide_port_weight(i,1)]);
      const upper=ports.reduce((z,p)=>z+p[0],0);
      frames.push({tick:t,ports,chargedFraction:cfg.register==='weak'?1-upper:1});
      api.guide_step();
    }
  }
  return {reading,fit,held,currents,frames,sequence,referencePhase,optimum,gaugeAmplitude:a,directionFlip:flip};
}
