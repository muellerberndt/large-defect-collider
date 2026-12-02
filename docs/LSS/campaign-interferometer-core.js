// A balanced, one-quantum path register on two authenticated native lanes.
// Transport and slit instruments are declared additions to the native repair.
export const protocols={open:'Open coherent lanes',which:'Read which slit · Z',erase:'Read both markers · X',
  copied:'Copy path, then read X',weak:'Weak local detector',sham:'Neutral matched detector'};
export const phaseCount=16,sampleShots=4096,calibrationShots=32768;
const phaseAngle=i=>2*Math.PI*i/phaseCount;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const signed=r=>2*r.plus/r.shots-1;
const noiseBound=n=>Math.sqrt(2*Math.log(2*400/.01)/n);
const branches={open:[],which:['left','right'],erase:['even','odd'],copied:['even','odd'],weak:['no-click','click'],sham:['no-click','click']};
export const groupNames={all:'All port readings',left:'Left slit clicked',right:'Left slit returned zero',even:'Equal X signs',odd:'Opposite X signs','no-click':'Confirmed no click',click:'Local detector clicked'};
const cachedLanes=new WeakMap();
function seed(text){let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
const blank=()=>({shots:0,plus:0});
function count(b,r){b.shots++;b.plus+=r;}
function electronics(board){return {upper:.969+(board.receiver%5)*.002,lower:.022+(board.source%3)*.003};}
function bit(wasm,key,stream,i,p){return wasm.volume_pointer_bit(key,stream,i,clamp(p,0,1));}
function bucket(wasm,key,stream,p,shots=calibrationShots){
  return {plus:wasm.volume_pointer_count(key,stream,shots,p),shots,stream,
    firstBits:Array.from({length:8},(_,j)=>bit(wasm,key,stream,j,p)).join('')};
}
function markerOutcomes(mode,q){
  if(mode==='open')return [{group:'all',weights:[1,1]}];
  if(mode==='which')return [{group:'left',weights:[1,0]},{group:'right',weights:[0,1]}];
  if(mode==='weak')return [{group:'click',weights:[Math.sqrt(q),0]},{group:'no-click',weights:[Math.sqrt(1-q),1]}];
  if(mode==='sham')return ['click','no-click'].map((group,i)=>{const a=Math.sqrt(i?1-q/2:q/2);return {group,weights:[a,a]};});
  const outcomes=[];
  for(const a of [-1,1])for(const b of [-1,1]){
    const group=a===b?'even':'odd';
    // Reading both local X bits supplies the two amplitudes a/2 and b/2.
    // A durable Z copy retains separate environment labels for the two lanes.
    if(mode==='copied')outcomes.push({group,weights:[a/2,0]},{group,weights:[0,b/2]});
    else outcomes.push({group,weights:[a/2,b/2]});
  }
  return outcomes;
}
export function routedResponse(board,mode,phase,q){
  let tables=cachedLanes.get(board);if(!tables){tables=new Map();cachedLanes.set(board,tables);}
  const key=mode+'-'+phase+'-'+q;if(tables.has(key))return tables.get(key);
  const groups={},phi=phaseAngle(phase),norm=Math.SQRT1_2;
  for(const {group,weights} of markerOutcomes(mode,q)){
    const outgoing=[{at:board.source,re:norm,im:0},{at:board.source,re:norm,im:0}];
    for(let hop=0;hop<3;hop++)for(let lane=0;lane<2;lane++){
      const wave=outgoing[lane],gate=board.gateway_receipts[lane][hop];
      if(gate.from!==wave.at||gate.to!==board.lanes[lane][hop+1])throw Error('A routed amplitude lost its reciprocal appointment.');
      wave.at=gate.to;
      if(hop===0){wave.re*=weights[lane];wave.im*=weights[lane];}
      if(hop===1&&lane===1){const re=wave.re,im=wave.im;
        wave.re=re*Math.cos(phi)-im*Math.sin(phi);wave.im=re*Math.sin(phi)+im*Math.cos(phi);}
    }
    const [left,right]=outgoing;
    if(left.at!==board.receiver||right.at!==board.receiver)throw Error('Distinct branches fail to rejoin.');
    const law=groups[group]??={plus:0,minus:0};
    for(const [port,d] of [['plus',1],['minus',-1]])law[port]+=norm**2*((left.re+d*right.re)**2+(left.im+d*right.im)**2);
  }
  if(mode!=='open')groups.all={plus:Object.values(groups).reduce((s,v)=>s+v.plus,0),minus:Object.values(groups).reduce((s,v)=>s+v.minus,0)};
  const factor=groups.all.plus+groups.all.minus;
  if(Math.abs(factor-1)>1e-12)throw Error('Routed quantum probabilities are unnormalized.');
  const probability=x=>clamp(Math.round(x*2**48)/2**48,0,1);
  for(const [g,v] of Object.entries(groups)){
    v.probability=probability((v.plus+v.minus)/factor);
    v.portGivenGroup=probability(v.plus/(v.plus+v.minus));
    const target=(1+expected(mode,g,q)*Math.cos(phi))/2;
    if(Math.abs(v.portGivenGroup-target)>1e-12)throw Error('Independent finite port identity disagrees with native link propagation.');
  }
  const conditionalParity=mode==='erase'||mode==='copied'?[probability(groups.even.minus/groups.all.minus),probability(groups.even.plus/groups.all.plus)]:null;
  const measured={groups,conditionalParity,phaseStation:board.lanes[1][2],rounds:3};
  tables.set(key,measured);return measured;
}
export function runCalibration(board,variant,efficiency,wasm){
  const key=seed(board.board+'-slit-reference-'+variant+'-'+efficiency),h=electronics(board);
  const upper=bucket(wasm,key,0,h.upper),lower=bucket(wasm,key,1,h.lower);
  const gain=(signed(upper)-signed(lower))/2,bias=(signed(upper)+signed(lower))/2,half=noiseBound(calibrationShots);
  const leftOnly=bucket(wasm,key,2,efficiency),rightOnly=bucket(wasm,key,3,0),splitter=bucket(wasm,key,4,.5);
  const heldOneLane=bucket(wasm,key,5,(h.upper+h.lower)/2);
  const heldBalanced=Math.abs(signed(heldOneLane)-bias)<=2*half;
  return {seed:key,upper,lower,gain,bias,gainHalf:half,biasHalf:half,leftOnly,rightOnly,splitter,heldOneLane,heldBalanced,
    sourceBalanced:Math.abs(signed(splitter))<=half,measuredEfficiency:leftOnly.plus/leftOnly.shots,
    sourceDarkPassed:rightOnly.plus===0,positiveConvention:'Calibrated positive detector port'};
}
function director(board,variant,q,wasm){
  const key=seed(board.board+'-slit-acquisition-'+variant+'-'+q),meter=electronics(board);
  return {key,wasm,q,h:meter,board};
}
function exposure(app,mode,phase,ordinal){
  const {key,wasm,h}=app,base=32+phase*16;
  const law=app.law??routedResponse(app.board,mode,phase,app.q);
  const b=(offset,p)=>bit(wasm,key,base+offset,ordinal,p);
  let ideal,group=null,early=null,later=null,pathBits=null;
  if(mode==='weak'||mode==='sham'){
    const click=b(2,law.groups.click.probability);group=click?'click':'no-click';early=[click,null];
    ideal=b(0,law.groups[group].portGivenGroup);
  }else if(mode==='open'){
    ideal=b(0,law.groups.all.portGivenGroup);
  }else{
    // Orthogonal markers already exist when the balanced output port is read.
    // Conditional sampling afterward realizes the exact delayed-choice joint law.
    ideal=b(0,law.groups.all.portGivenGroup);
    if(mode==='which'){
      const left=b(3,.5);later=[left,1-left];group=left?'left':'right';
    }else{
      if(mode==='copied'){const left=b(3,.5);pathBits=[left,1-left];}
      const xLeft=b(4,.5),same=b(5,law.conditionalParity[ideal]);
      later=[xLeft,same?xLeft:1-xLeft];group=same?'even':'odd';
    }
  }
  const port=b(1,ideal?h.upper:h.lower);
  return {port,group,early,later,pathBits};
}
export function individual(board,variant,q,mode,phase,ordinal,wasm){
  if(!Object.hasOwn(protocols,mode)||!Number.isInteger(phase)||phase<0||phase>=phaseCount||!Number.isInteger(ordinal)||ordinal<0||ordinal>=sampleShots)throw Error('Unknown interferometer shot.');
  const app=director(board,variant,q,wasm),sample=exposure(app,mode,phase,ordinal);
  const journal=[{round:0,station:board.source,kind:'prepared split mode',ordinal,phaseSector:phase}];
  if(sample.early)journal.push({round:1,station:board.slits[0],kind:mode==='weak'?'local which-slit detector':'independent neutral detector',read:sample.early[0]});
  if(sample.pathBits)sample.pathBits.forEach((v,j)=>journal.push({round:1,station:board.slits[j],kind:'lasting Z copy',read:v}));
  journal.push({round:3,station:board.receiver,kind:'calibrated output port',read:sample.port});
  if(sample.later)sample.later.forEach((v,j)=>journal.push({round:4,station:board.slits[j],kind:mode==='which'?'Z marker measured':'X marker measured',read:v}));
  if(sample.group)journal.push({round:sample.early?3:6,station:board.receiver,kind:'independent slit records compared',
    group:sample.group,receipts:sample.early?[board.slits[0]]:board.slits,localRound:sample.early?1:4});
  return {board:board.board,mode,variant,ordinal,phaseSector:phase,phaseRadians:phaseAngle(phase),seed:app.key,journal};
}
export function expected(mode,group,q){
  if(mode==='open'||mode==='sham')return 1;
  if(mode==='which'||mode==='copied')return 0;
  if(mode==='erase')return group==='even'?1:group==='odd'?-1:0;
  return group==='no-click'?2*Math.sqrt(1-q)/(2-q):group==='click'?0:Math.sqrt(1-q);
}
function corrected(bucket,cal){
  if(!bucket.shots)return {value:null,bounds:[-1,1]};
  const raw=signed(bucket)-cal.bias,delta=noiseBound(bucket.shots)+cal.biasHalf;
  const vals=[raw-delta,raw+delta].flatMap(a=>[cal.gain-cal.gainHalf,cal.gain+cal.gainHalf].map(b=>a/b));
  return {value:raw/cal.gain,bounds:[Math.max(-1,Math.min(...vals)),Math.min(1,Math.max(...vals))]};
}
function weighted(weights,values){
  let est=0,lo=0,hi=0;
  for(let j=0;j<weights.length;j++){const f=weights[j],r=values[j],ends=r.bounds.map(v=>f*v);
    est+=f*r.value;lo+=Math.min(...ends);hi+=Math.max(...ends);}
  return {value:est,bounds:[lo,hi]};
}
function fit(rows,group,cal){
  const data=rows.map(r=>corrected(r.counts[group],cal));
  const training=data.filter((_,i)=>i%2===0),held=data.filter((_,i)=>i%2===1);
  const constant=weighted(training.map(()=>1/training.length),training);
  const cosine=weighted(training.map((_,j)=>2*Math.cos(phaseAngle(j*2))/training.length),training);
  const sine=weighted(training.map((_,j)=>2*Math.sin(phaseAngle(j*2))/training.length),training);
  const checks=held.map((v,j)=>{
    const phase=j*2+1,angle=phaseAngle(phase),predicted=weighted([1,Math.cos(angle),Math.sin(angle)],[constant,cosine,sine]);
    return {phase,predicted,observed:v,agreed:predicted.bounds[0]<=v.bounds[1]&&v.bounds[0]<=predicted.bounds[1]};
  });
  return {constant,cosine,sine,checks,observed:data};
}
function pairedNullBounds(success,trials){
  const point=success/trials,critical=Math.log(2*400/.01)/trials;
  const divergence=p=>(point?point*Math.log(point/p):0)+(point<1?(1-point)*Math.log((1-point)/(1-p)):0);
  function edge(lo,hi,left){
    for(let i=0;i<55;i++){const mid=(lo+hi)/2;if((divergence(mid)>critical)===left)lo=mid;else hi=mid;}
    return (lo+hi)/2;
  }
  return [point===0?0:edge(0,point,true),point===1?1:edge(point,1,false)];
}
export function interferometerTrial(board,variant,q,wasm){
  if(!Number.isInteger(variant)||variant<0||variant>999||![.25,.50,.75,1].includes(q))throw Error('Select a supported variant and detector strength.');
  const app=director(board,variant,q,wasm),cal=runCalibration(board,variant,q,wasm),data={};
  const fullMatch=Array(phaseCount).fill(true),emptyMatch=Array(phaseCount).fill(true);
  const preservedPorts=Array.from({length:phaseCount},()=>new Uint8Array(sampleShots));
  const preservedEarlyCodes=Array.from({length:phaseCount},()=>new Uint8Array(sampleShots));
  const weakPorts=Array.from({length:phaseCount},()=>new Uint8Array(sampleShots));
  const pairedByPhase=Array.from({length:phaseCount},()=>({zero:0,weakOnly:0,neutralOnly:0,bothPositive:0,bothNegative:0}));
  for(const mode of Object.keys(protocols)){
    const groups=['all',...branches[mode]],rows=[];
    for(let phase=0;phase<phaseCount;phase++){
      app.law=routedResponse(board,mode,phase,q);
      const counts=Object.fromEntries(groups.map(g=>[g,blank()]));let fingerprint=2166136261,noClickFingerprint=2166136261;
      for(let i=0;i<sampleShots;i++){
        const shot=exposure(app,mode,phase,i);count(counts.all,shot.port);
        if(mode==='which')preservedPorts[phase][i]=shot.port;
        if(mode==='erase'||mode==='copied')fullMatch[phase]&&=preservedPorts[phase][i]===shot.port;
        if(mode==='weak'){preservedEarlyCodes[phase][i]=shot.early[0];weakPorts[phase][i]=shot.port;}
        if(mode==='sham'){
          emptyMatch[phase]&&=preservedEarlyCodes[phase][i]===shot.early[0];
          if(!shot.early[0]){
            const pair=pairedByPhase[phase],weak=weakPorts[phase][i];pair.zero++;
            pair[weak?(shot.port?'bothPositive':'weakOnly'):shot.port?'neutralOnly':'bothNegative']++;
          }
        }
        if(shot.group)count(counts[shot.group],shot.port);
        fingerprint=Math.imul(fingerprint^shot.port,16777619)>>>0;
        if(shot.early)noClickFingerprint=Math.imul(noClickFingerprint^shot.early[0],16777619)>>>0;
      }
      if(mode==='erase'||mode==='copied'){
        const prior=data.which.rows[phase];fullMatch[phase]&&=fingerprint===prior.fingerprint&&counts.all.plus===prior.counts.all.plus;
      }
      if(mode==='sham'){const weak=data.weak.rows[phase];
        emptyMatch[phase]&&=noClickFingerprint===weak.noClickFingerprint&&counts['no-click'].shots===weak.counts['no-click'].shots;}
      rows.push({phase,angle:phaseAngle(phase),counts,fingerprint,noClickFingerprint});
    }
    data[mode]={groups,rows,fits:Object.fromEntries(groups.map(g=>[g,fit(rows,g,cal)]))};
  }
  if(!fullMatch.every(Boolean)||!emptyMatch.every(Boolean))throw Error('Matched receiver or click record changed across comparison arms.');
  const bright=pairedByPhase[0],dark=pairedByPhase[phaseCount/2],agrees=bright.neutralOnly+dark.weakOnly,
    opposite=bright.weakOnly+dark.neutralOnly,total=bright.zero+dark.zero;
  if(opposite!==0)throw Error('The shared calibrated port threshold violates the declared ordered-pair coupling.');
  const loHi=pairedNullBounds(agrees,total);
  const pairedNoClick={byPhase:pairedByPhase,pooledNoClicks:total,directedPortChanges:agrees,oppositeChanges:opposite,
    oneSidedSignTestLog2P:-agrees,estimateVisibilityDeficit:2*agrees/(total*cal.gain),
    deficitBounds:[2*loHi[0]/(cal.gain+cal.gainHalf),2*loHi[1]/(cal.gain-cal.gainHalf)]};
  const localOccupancy=stageAssay(board,variant,q,wasm,cal),pathInformation=markerInformation(board,variant,q,wasm,cal,data.weak.fits.all.cosine);
  return {board:board.board,variant,q,seed:app.key,shots:sampleShots,calibration:cal,data,localOccupancy,pathInformation,
    matchedMarkerBases:fullMatch,matchedNoClicks:emptyMatch,pairedNoClick,
    exposures:phaseCount*sampleShots*Object.keys(protocols).length,calibrationExposures:6*calibrationShots};
}

function markerInformation(board,variant,q,wasm,cal,fringe){
  const key=seed(board.board+'-local-marker-basis-'+variant+'-'+q);
  const t=Math.sqrt(1-q),s=Math.sqrt(q),angle=Math.atan2(t,-s)/2,cos=Math.cos(angle),sin=Math.sin(angle);
  // Along the positive eigenvector of |mL><mL|−|0><0|, a local
  // two-outcome pointer distinguishes the reversible marker on fresh copies.
  const blockedOptimal=[bucket(wasm,key,0,(t*cos+s*sin)**2),bucket(wasm,key,1,cos**2)];
  const blockedNeutral=[bucket(wasm,key,2,q/2),bucket(wasm,key,3,q/2)];
  const entropy=p=>p<=0||p>=1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p);
  const information=records=>{
    const [l,r]=records.map(b=>b.plus/b.shots),dist=Math.abs(l-r);
    const gap=noiseBound(calibrationShots); // two half-range probability errors
    return {records,pathDistinguishability:dist,bounds:[Math.max(0,dist-gap),Math.min(1,dist+gap)],
      balancedGuessSuccess:(1+dist)/2,mutualInformationBits:entropy((l+r)/2)-(entropy(l)+entropy(r))/2,
      posteriorLeftGivenZero:(1-l)/(2-l-r),posteriorLeftGivenPositive:l+r?l/(l+r):null};
  };
  const which=information([cal.leftOnly,cal.rightOnly]),neutral=information(blockedNeutral),optimal=information(blockedOptimal);
  const squareRange=b=>[b[0]<=0&&b[1]>=0?0:Math.min(...b.map(v=>v*v)),Math.max(...b.map(v=>v*v))];
  const v2=squareRange(fringe.bounds),d2=squareRange(optimal.bounds);
  const combined=v2.map((v,i)=>v+d2[i]);
  return {station:board.slits[0],seed:key,which,neutral,optimal,markerAngle:angle,
    optimumReference:Math.sqrt(q),fringeValue:fringe.value,combinedCentral:optimal.pathDistinguishability**2+fringe.value**2,
    combinedBounds:combined,unitIdentityCovered:combined[0]<=1&&combined[1]>=1,
    newReferenceExposures:4*calibrationShots};
}

function stageAssay(board,variant,q,wasm,cal){
  const key=seed(board.board+'-path-tray-'+variant+'-'+q);
  // Each round below is a separate preparation tray. Both observers retain
  // the complementary sharp number records from one instrumented passage.
  // The remaining lane operations reach the same receiver, which reads its port.
  const trays=[];
  for(const hop of [1,2])for(const phase of [0,phaseCount/2]){
    const stream=32*hop+phase,occupied=[0,0],ports=[blank(),blank()],firstRecords=[];
    const h=electronics(board),pUpper=(h.upper+h.lower)/2;
    for(let i=0;i<sampleShots;i++){
      const one=bit(wasm,key,stream,i,.5),left=one,right=1-one,port=bit(wasm,key,stream+1,i,pUpper);
      const lane=left?0:1;occupied[lane]++;count(ports[lane],port);
      if(i<8)firstRecords.push({ordinal:i,left,right,port});
    }
    const measured=board.lanes.map(lane=>lane[hop]);
    const delta=noiseBound(sampleShots);
    trays.push({round:hop,phase,stations:measured,occupied,ports,firstRecords,
      exactlyOnePerExposure:occupied[0]+occupied[1]===sampleShots,balanced:Math.abs(2*occupied[0]/sampleShots-1)<=delta,
      unconditionedPortBalanced:Math.abs(2*(ports[0].plus+ports[1].plus)/sampleShots-1-cal.bias)<=delta+cal.biasHalf});
  }
  return {seed:key,trays,jointExposures:trays.length*sampleShots};
}
