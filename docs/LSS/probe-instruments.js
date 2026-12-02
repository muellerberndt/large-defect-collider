/** Reproducible readouts of explicitly added instruments on finite native patches. */
import {nativePulseMenu,nativePulseTrial} from './native-pulse-probe.js';
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const sq=x=>x*x;
const rounded=(x,n=7)=>Number(x.toFixed(n));
const zeroCounts=n=>Array(n).fill(0);
function require(ok,why){if(!ok)throw new Error(why);}
function stationIndex(patch,offset){const i=patch.nodes.indexOf(offset);require(i>=0,'Station lies outside the released fixture.');return i;}

export function configureGraph(kernel,patch) {
  require(kernel.graph_init(patch.nodes.length),'Invalid size for the finite instrument.');
  for(const gate of patch.ports)require(kernel.gateway(...gate),'Invalid or duplicate reciprocal gateway.');
}
function stableSeed(s) {
  let hash=2166136261;
  for(const ch of s)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  return hash>>>0;
}
function draw(seed,trial) {
  let x=(seed+Math.imul(trial+1,0x9e3779b9))>>>0;
  x=Math.imul(x^(x>>>16),0x21f0aaad);
  x=Math.imul(x^(x>>>15),0x735a2d97);
  return ((x^(x>>>15))>>>0)/4294967296;
}
function entropy(counts) {
  const n=sum(counts);
  return n?sum(counts.filter(c=>c>0).map(c=>-(c/n)*Math.log2(c/n))):0;
}
export function trialMenu(fixtures) {
  const menu=[];
  for (const p of fixtures.cases) {
    const put=(kind,tag,settings)=>menu.push({id:p.board+'-'+p.id+'-'+kind+'-'+tag,fixture:p.id,board:p.board,kind,...settings});
    nativePulseMenu(p,put);
    for(const ring of [1,2,4])for(const direction of [0,1])for(const word of [-2,0,1,2,3])for(const pickup of [0,1,2]){
      put('beam',[ring,direction,word,pickup].join('_'),{ring,direction,word,pickup,ticks:24,shots:2048});
    }
    for(const gap of [0,.18,.5,.95])for(const speed of [.65,.95])for(const dt of [.20,.38])for(const bits of [10,15]){
      put('gap',[gap,speed,dt,bits].join('_'),{gap,speed,dt,bits,ticks:90});
    }
    for(const gap of [.35,1,2])for(const incoming of [.0125,.1,.4,1.5,3])for(const process of ['pass','reflect','excite'])for(const quantum of [.001,.00001]){
      put('recoil',[gap,incoming,process,quantum].join('_'),{gap,incoming,process,quantum});
    }
    for(const preparation of ['singlet','mixture','ordered','symmetric'])for(const command of ['idle','common','first','opposed'])for(const coupling of [0,.25,1]) {
      put('colour',[preparation,command,coupling].join('_'),{preparation,command,coupling,shots:2048});
    }
  }
  return menu;
}
function graphDistances(patch,origin) {
  const peers=patch.nodes.map(()=>[]);
  for(const [a,,b] of patch.ports){peers[a].push(b);peers[b].push(a);}
  const d=patch.nodes.map(()=>Infinity),queue=[origin];
  d[origin]=0;
  for(let i=0;i<queue.length;i++)for(const n of peers[queue[i]])if(d[n]===Infinity){d[n]=d[queue[i]]+1;queue.push(n);}
  return d;
}
export function beamTrial(cfg,patch,kernel,detail=false) {
  const center=stationIndex(patch,patch.formation.source_offset);
  const candidates=patch.rings.map((ring,i)=>ring===cfg.ring?i:null).filter(i=>i!==null);
  const emitter=candidates[cfg.direction?candidates.length-1:0];
  const detector=stationIndex(patch,patch.formation.receiver_offset??patch.formation.partner_offset);
  const witness=detector===emitter?stationIndex(patch,patch.formation.partner_offset):detector;
  const absorb=[0,.25,1][cfg.pickup], angle=cfg.word*Math.PI/6;
  require(kernel.beam_start(emitter,center,witness,angle,absorb),'The selected photon-probe geometry is invalid.');
  const losses=[],frames=[];
  let probability=0,error=0;
  for(let t=0;t<=cfg.ticks;t++) {
    if(t)kernel.beam_tick();
    const loss=t?[kernel.first_click_weight(0),kernel.first_click_weight(1)]:[0,0];
    losses.push(loss);probability+=sum(loss);
    const cells=patch.nodes.map((_,i)=>kernel.station_click_weight(i));
    error=Math.max(error,Math.abs(probability+sum(cells)-1));
    if(detail)frames.push({tick:t,cells,loss});
  }
  require(error<2e-12,'The two detectors and the remaining beam do not balance.');
  const times=losses.flat(), weights=times.concat(Math.max(0,1-probability)), counts=zeroCounts(weights.length);
  const seed=stableSeed(cfg.id);
  const thresholds=[];let running=0;
  for(const p of weights){running+=p;thresholds.push(running);}
  thresholds[thresholds.length-1]=1;
  for(let j=0;j<cfg.shots;j++){
    const u=draw(seed,j);
    let k=0;while(k<thresholds.length-1&&u>=thresholds[k])k++;
    counts[k]++;
  }
  const targets=losses.map((_,i)=>counts[2*i]), witnesses=losses.map((_,i)=>counts[2*i+1]);
  const distance=graphDistances(patch,emitter);
  require(losses.every(([p,q],i)=>(i>=distance[center]||p<1e-15)&&(i>=distance[witness]||q<1e-15)),
    'A detector event outran one reciprocal gateway per tick.');
  const first=counts=>{const at=counts.findIndex(p=>p>0);return at<0?null:at;};
  const calibrator=1; // Each absorbed instrument quantum deposits one unit in its own weight.
  const rd={emitter:patch.nodes[emitter],target:patch.nodes[center],witness:patch.nodes[witness],
    shutter:absorb,word:cfg.word,shots:cfg.shots,target_clicks:sum(targets),witness_clicks:sum(witnesses),no_click:counts.at(-1),
    expected_target:rounded(sum(losses.map(p=>p[0]))),expected_witness:rounded(sum(losses.map(p=>p[1]))),
    first_target_tick:first(targets),first_witness_tick:first(witnesses),target_distance:distance[center],witness_distance:distance[witness],
    deposited_quanta:calibrator*(sum(targets)+sum(witnesses)),first_record_entropy_bits:rounded(entropy(counts)),
    max_probability_error:rounded(error,14)};
  return {reading:rd,frames,targets,witnesses,seed};
}
function adc(v,step){return Math.round(v/step)*step;}
function frequencyFromAntenna(samples,resolution,dt) {
  const eps=resolution/2+1e-12;
  let lo=-1,hi=1,numerator=0,denominator=0;
  for(let i=1;i<samples.length-1;i++){
    const b=samples[i],a=samples[i-1]+samples[i+1];
    numerator+=a*b;denominator+=2*b*b;
    if(Math.abs(b)<resolution)continue;
    const bounds=[(a-4*eps)/(2*b),(a+4*eps)/(2*b)].sort((x,y)=>x-y);
    lo=Math.max(lo,bounds[0]);hi=Math.min(hi,bounds[1]);
  }
  require(denominator>1e-14 && lo<=hi+1e-9,'Antenna readings do not fit a single resolved mode.');
  const c=Math.min(hi,Math.max(lo,numerator/denominator));
  return {value:2*(1-c)/sq(dt),bounds:[2*(1-hi)/sq(dt),2*(1-lo)/sq(dt)]};
}
function linearInterval(weights,bounds) {
  const low=sum(weights.map((w,i)=>w*bounds[i][w<0?1:0]));
  const high=sum(weights.map((w,i)=>w*bounds[i][w<0?0:1]));
  return [low,high];
}
function overlap(a,b){return a[0]<=b[1]+1e-9&&b[0]<=a[1]+1e-9;}
export function gapTrial(cfg,patch,kernel,detail=false) {
  const resolution=2**(-cfg.bits);
  const observations=[],surveyed=[];
  for(const [index,mode] of patch.modes.entries()){
    mode.profile.forEach((a,i)=>require(kernel.prepare_profile(i,a),'Could not calibrate the local launch antenna.'));
    require(kernel.mode_start(cfg.gap,cfg.speed,cfg.dt),'Unstable scalar propagation setting.');
    const picks=mode.profile.map((amp,i)=>({amp:Math.abs(amp),i})).filter(p=>p.amp>.20)
      .sort((a,b)=>patch.rings[a.i]-patch.rings[b.i]||a.i-b.i);
    const readers=[picks[0].i,picks.at(-1).i], samples=readers.map(()=>[]);
    for(let tick=0;tick<=cfg.ticks;tick++){
      if(tick)kernel.mode_tick();
      readers.forEach((node,j)=>samples[j].push(adc(kernel.local_antenna(node),resolution)));
    }
    const meters=samples.map(s=>frequencyFromAntenna(s,resolution,cfg.dt));
    const bounds=[Math.max(...meters.map(m=>m.bounds[0])),Math.min(...meters.map(m=>m.bounds[1]))];
    require(bounds[0]<=bounds[1]+1e-9,'Independent antennas disagree.');
    const value=Math.min(bounds[1],Math.max(bounds[0],sum(meters.map(m=>m.value))/2));
    observations.push({mode:index,lambda:mode.lambda,value,bounds,stations:readers.map(i=>patch.nodes[i])});
    if(detail)surveyed.push({mode:index,stations:readers.map(i=>patch.nodes[i]),samples});
  }
  const [a,b]=observations.slice(1,3),delta=b.lambda-a.lambda;
  const speedSq=(b.value-a.value)/delta,intercept=(b.lambda*a.value-a.lambda*b.value)/delta;
  const bound=[a.bounds,b.bounds];
  const zeroBounds=linearInterval([b.lambda/delta,-a.lambda/delta],bound);
  const speedBounds=linearInterval([-1/delta,1/delta],bound);
  const clockGap=v=>2*Math.asin(Math.min(1,.5*cfg.dt*Math.sqrt(Math.max(0,v))))/cfg.dt;
  const gap=clockGap(intercept), interval=zeroBounds.map(clockGap);
  const held=observations.filter(x=>![1,2].includes(x.mode)).map(x=>{
    const predicted=linearInterval([(b.lambda-x.lambda)/delta,(x.lambda-a.lambda)/delta],bound);
    return {mode:x.mode,lambda:x.lambda,observed:x.bounds,predicted,passed:overlap(predicted,x.bounds)};
  });
  require(held.every(row=>row.passed),'Held-out dispersion reading failed its propagated interval.');
  const direct=observations[0];
  return {reading:{rest_frequency:rounded(gap),rest_frequency_interval:interval.map(x=>rounded(x)),
    speed:rounded(Math.sqrt(Math.max(0,speedSq))),speed_interval:speedBounds.map(x=>rounded(Math.sqrt(Math.max(0,x)))),
    held_zero_frequency:rounded(clockGap(direct.value)),held_modes:held.length,held_passes:held.filter(x=>x.passed).length,
    control_rest_energy:rounded(gap),energy_unit:'hbar per added clock unit',reference_rest_mass:rounded(gap/sq(cfg.speed)),
    reported_radius:patch.radius,antenna_resolution:resolution},observations,surveyed,held};
}

// Recompute the target and the outgoing probe by boosting both bodies into and
// out of their common center frame. The estimator below receives only readings.
export function recoilTrial(cfg,patch) {
  const m=cfg.gap,e=cfg.incoming,q=cfg.quantum,excitation=cfg.process==='excite'?.08:0;
  const total=m+e,s=total*total-e*e,root=Math.sqrt(s),beta=e/total,gamma=total/root;
  const mFinal=m+excitation,allowed=root>=mFinal;
  const process=allowed?cfg.process:'below_threshold';
  const turn=process==='reflect'||process==='excite'?-1:1;
  const finalMass=process==='excite'?mFinal:m;
  const pStar=(s-sq(finalMass))/(2*root);
  const photon=gamma*pStar*(1+beta*turn), photonP=gamma*pStar*(turn+beta);
  const targetStar=Math.hypot(finalMass,pStar);
  const targetEnergy=gamma*(targetStar-beta*turn*pStar), targetP=gamma*(-turn*pStar+beta*targetStar);
  require(Math.abs(photon+targetEnergy-total)<2e-13&&Math.abs(photonP+targetP-e)<2e-13,'Relativistic collision lacks closure.');
  const stop=adc(targetEnergy-finalMass,q), kick=adc(Math.abs(targetP),q);
  const stored=adc(finalMass-m,q), incoming=adc(e,q), outgoing=adc(photon,q);
  const bound=q/2+1e-13;
  let estimate=null,interval=null,naive=null;
  if(stop>bound&&kick>bound){
    const rest=(p,k)=>(p*p-k*k)/(2*k);
    estimate=rest(kick,stop)-stored;
    interval=[Math.max(0,rest(kick-bound,stop+bound)-stored-bound),rest(kick+bound,stop-bound)-stored+bound];
    if(incoming>outgoing)naive=rest(kick,incoming-outgoing);
    require(interval[0]<=m+1e-8&&interval[1]>=m-1e-8,'Meter interval missed its calibration source.');
  }
  const f=patch.formation;
  return {reading:{emitter:f.partner_offset,target:f.source_offset,detector:f.partner_offset,process,
    incident_energy:rounded(incoming),outgoing_energy:rounded(outgoing),impulse_c:rounded(kick),stopping_gain:rounded(stop),
    internal_gain:rounded(stored),balance:rounded(incoming-outgoing-stop-stored),
    rest_energy:estimate==null?null:rounded(estimate),rest_interval:interval?.map(x=>rounded(x))??null,
    loss_only_estimate:naive==null?null:rounded(naive),unit:'calibration weight gaps',archive_rest_energy:null}};
}

const permutations=[[0,1,2],[1,2,0],[2,0,1],[0,2,1],[2,1,0],[1,0,2]];
const address=([a,b,c])=>9*a+3*b+c;
const triplet=n=>[Math.floor(n/9),Math.floor(n%9/3),n%3];
function rotateRegister(state,site,theta) {
  if(!theta)return state;
  const out=zeroCounts(27),cos=Math.cos(theta),sin=Math.sin(theta);
  for(let i=0;i<27;i++){
    const colours=triplet(i),c=colours[site];
    if(c===2){out[i]+=state[i];continue;}
    out[i]+=cos*state[i];colours[site]=1-c;
    out[address(colours)]+=state[i]*(c? -sin:sin);
  }
  return out;
}
function statePreparations(type) {
  if(type==='ordered'||type==='mixture')return permutations.slice(0,type==='ordered'?1:6).map(p=>{
    const s=zeroCounts(27);s[address(p)]=1;return s;
  });
  const s=zeroCounts(27);
  permutations.forEach((p,i)=>s[address(p)]=(type==='singlet'&&i>=3?-1:1)/Math.sqrt(6));
  return [s];
}
function comparePair(s,a,b){
  const overlap=sum(s.map((v,i)=>{const p=triplet(i);[p[a],p[b]]=[p[b],p[a]];return v*s[address(p)];}));
  return Math.max(0,Math.min(1,(1-overlap)/2));
}
function clickCount(prob,shots,seed){
  let n=0;for(let j=0;j<shots;j++)if(draw(seed,j)<prob)n++;return n;
}
export function colourTrial(cfg,patch) {
  const turn=Math.PI/3;
  const angles={idle:[0,0,0],common:[turn,turn,turn],first:[turn,0,0],opposed:[turn,0,-turn]}[cfg.command];
  const components=statePreparations(cfg.preparation).map(s=>angles.reduce((prior,a,i)=>rotateRegister(prior,i,a),s));
  const reference=statePreparations('singlet')[0];
  const norm=components.map(s=>sum(s.map(sq)));
  require(norm.every(v=>Math.abs(1-v)<1e-12),'Three-colour preparation lost normalization.');
  const avg=fn=>sum(components.map(fn))/components.length;
  const returning=avg(s=>sq(sum(s.map((v,i)=>v*reference[i]))));
  const pair=[avg(s=>comparePair(s,0,1)),avg(s=>comparePair(s,1,2))];
  const localColours=[0,1,2].map(j=>[0,1,2].map(c=>avg(s=>sum(s.map((v,i)=>triplet(i)[j]===c?v*v:0)))));
  const seed=stableSeed(cfg.id);
  const pairRead=pair.map((p,i)=>clickCount(p,cfg.shots,(seed+i+1)>>>0));
  const singletRead=clickCount(returning,cfg.shots,seed);
  // Switchable neighbor exchange H = -J times the antisymmetric-pair projector.
  // In the break-up arm A-B stays coupled and the original C is parked away.
  const intact=-cfg.coupling*sum(pairRead)/cfg.shots;
  const parked=-cfg.coupling*pairRead[0]/cfg.shots;
  const anchor=stationIndex(patch,patch.formation.source_offset);
  const links=patch.ports.filter(([a,,b])=>a===anchor||b===anchor).map(([a,,b])=>patch.nodes[a===anchor?b:a]);
  const held=[links[0],patch.nodes[anchor],links[1]];
  return {reading:{held_stations:held,parked_station:patch.nodes[patch.rings.findIndex(r=>r===4)],
    singlet_returns:singletRead,shots:cfg.shots,return_probability:rounded(returning),
    pair_antisymmetric:pairRead,local_colour_entropy_bits:localColours.map(xs=>rounded(entropy(xs))),
    coupled_energy:rounded(intact),dimer_plus_spectator_energy:rounded(parked),separation_work:rounded(parked-intact),
    unit:'added exchange-coupling gaps',physical_hadron:null},pair,localColours};
}

export function runProbe(cfg,patch,kernel,detail=false,words) {
  switch(cfg.kind){
    case 'beam': return beamTrial(cfg,patch,kernel,detail);
    case 'gap': return gapTrial(cfg,patch,kernel,detail);
    case 'recoil': return recoilTrial(cfg,patch);
    case 'colour': return colourTrial(cfg,patch);
    case 'port': return nativePulseTrial(cfg,patch,words,draw,stableSeed(cfg.id));
    default: throw new Error('Unknown probe experiment.');
  }
}
