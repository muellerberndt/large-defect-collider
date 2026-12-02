const shots=65536;
export const preparations={
  idle:{basis:'X',turns:0,copy:false},weak:{basis:'X',turns:1,copy:false},quarter:{basis:'X',turns:3,copy:false},
  strong:{basis:'X',turns:6,copy:false},copied:{basis:'X',turns:0,copy:true},idleZ:{basis:'Z',turns:0,copy:false},
  strongZ:{basis:'Z',turns:6,copy:false},copiedZ:{basis:'Z',turns:0,copy:true},
};
const hash=t=>{let h=2166136261;for(const s of t)h=Math.imul(h^s.charCodeAt(0),16777619);return h>>>0;};
const span=a=>[Math.min(...a),Math.max(...a)],mul=(a,b)=>span(a.flatMap(x=>b.map(y=>x*y)));
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]],minus=(a,b)=>[a[0]-b[1],a[1]-b[0]],divide=(a,b)=>mul(a,[1/b[1],1/b[0]]);
const err=Math.sqrt(Math.log(2*128/.01)/(2*shots)),band=v=>[v-err,v+err],match=(a,b)=>a[0]<=b[1]&&b[0]<=a[1];
function fraction(v){const [a,b]=v.split('/').map(Number);return a/(b??1);}
function nativeContrast(target,prep){
  const {turns,copy,basis}=prep,phi=-turns*Math.PI/6;let contrast=0,norm=0;const marginals=[0,0];
  // Contract each retained collar column separately. A durable sharp Z copy
  // removes the cross terms between its two different slit readouts.
  for(const component of target.collar_components){
    const v=component.entries.map(fraction);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      if(copy&&(i>>1)!==(j>>1))continue;
      if(i===j)norm+=v[i]*v[j];
      const observable=basis==='Z'?(i===j?((i>>1)===(i&1)?1:-1):0):Number(j===(i^3));
      const weight=v[i]*v[j]*Math.cos(phi*(Number((i>>1)===0)-Number((j>>1)===0)));
      contrast+=weight*observable;
      for(const [k,mask] of [2,1].entries())marginals[k]+=weight*(basis==='X'?Number(j===(i^mask)):(i===j?(i&mask?-1:1):0));
    }
  }
  if(Math.abs(norm-1)>1e-12||marginals.some(m=>Math.abs(m)>1e-12))throw Error('Native weak preparation lost its normalization or fair local signals');
  return Math.max(-1,Math.min(1,contrast));
}
const opticalWindows=[{dark:.04,floor:.045,peak:.795,width:1.7},{dark:.06,floor:.055,peak:.755,width:1.85}];
const position=s=>s.direction.map(x=>x*(typeof s.range==='object'?s.range.value:s.range));
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const transmission=(window,d)=>window.floor+window.peak*Math.exp(-d*d/(2*window.width**2));
function response(coupling,i,a,b){
  const p=opticalWindows[i].dark+coupling[i][0]*a+coupling[i][1]*b;
  if(!(p>=0&&p<=1))throw Error('Illumination exceeds this registered linear two-window aperture');
  return p;
}
function sample(key,stream,ordinal,contrast,wasm,coupling){
  const a=wasm.volume_pointer_bit(key,0,ordinal,.5),equal=wasm.volume_pointer_bit(key,1,ordinal,(1+contrast)/2),b=equal?a:1-a;
  const near=wasm.volume_pointer_bit(key,stream,ordinal,response(coupling,0,a,b)),far=wasm.volume_pointer_bit(key,stream+1,ordinal,response(coupling,1,a,b));
  return {emit:[a,b],click:[near,far]};
}
function readTarget(counts,axes){
  const n=counts.reduce((s,row)=>s+row.reduce((u,v)=>u+v,0),0);
  const targets=[counts.reduce((s,row)=>s+row[2]+row[3],0)/n,counts.reduce((s,row)=>s+row[1]+row[3],0)/n];
  const joint=counts.reduce((s,row)=>s+row[3],0)/n,cov=joint-targets[0]*targets[1];
  const [u,v]=axes,own=(u.gain[0]*v.gain[0]+u.gain[1]*v.gain[1])/4,cross=(u.gain[0]*v.gain[1]+u.gain[1]*v.gain[0])/4;
  const cr=(i,j)=>mul(u.gainBounds[i],v.gainBounds[j]),quarter=[.25,.25];
  const covBox=minus(band(joint),mul(band(targets[0]),band(targets[1]))),offset=mul(plus(cr(0,0),cr(1,1)),quarter),scale=mul(plus(cr(0,1),cr(1,0)),quarter);
  if(scale[0]<=0)throw Error('Shutter calibration did not bound a positive two-source sensitivity');
  const gateJoint=counts.map(row=>row.reduce((s,k)=>s+k,0)),direct=(gateJoint[0]-gateJoint[1]-gateJoint[2]+gateJoint[3])/n;
  const bounds=divide(minus(covBox,offset),scale);
  return {targets,joint,covariance:cov,g2:joint/(targets[0]*targets[1]),g2Bounds:divide(band(joint),mul(band(targets[0]),band(targets[1]))),
    inferredSignProduct:(cov-own)/cross,inferredBounds:bounds,directSignProduct:direct,directBounds:[direct-2*err,direct+2*err],
    independentlyAgreed:match(bounds,[direct-2*err,direct+2*err])};
}
export function coincidenceTrial(board,target,routes,calibratedChart,variant,wasm){
  if(!Number.isInteger(variant)||variant<0||variant>999)throw Error('Invalid observer trial');
  if(routes.launch[0]!==target.route.slits[0]||routes.launch[1]!==target.route.source)throw Error('The two emitter gates attach to a different native weak pair');
  if(calibratedChart.board!==board||calibratedChart.variant!==variant)throw Error('The source heads and calibrated chart horizons disagree');
  const primary=calibratedChart.frames[0].arms[0],swapped=calibratedChart.frames[0].arms[1],windowPositions=primary.fit.solutions.map(position);
  const primaryPositions=primary.sources.map(position),alternatePositions=swapped.sources.map(position);
  const amplitudes=points=>opticalWindows.map((win,i)=>points.map(p=>transmission(win,distance(p,windowPositions[i]))));
  const coupling=amplitudes(primaryPositions),alternativeCoupling=amplitudes(alternatePositions);
  const key=hash(board+'-native-sign-volume-coincidence-'+variant),axes=opticalWindows.map((_,i)=>{
    const shutters=[[0,0],[1,0],[0,1],[1,1]],records=shutters.map(([a,b],j)=>({a,b,stream:80+i*4+j,count:wasm.volume_pointer_count(key,80+i*4+j,shots,response(coupling,i,a,b)),shots}));
    const p=records.map(r=>r.count/r.shots),gain=[p[1]-p[0],p[2]-p[0]],gainBounds=[minus(band(p[1]),band(p[0])),minus(band(p[2]),band(p[0]))];
    const predicted=minus(plus(band(p[1]),band(p[2])),band(p[0]));
    return {records,dark:p[0],gain,gainBounds,heldBoth:{predicted,measured:band(p[3]),passed:match(predicted,band(p[3]))}};
  });
  const independentReference=axes[0].records.map((r,j)=>{
    const op=axes[1].records[j],pairs=[0,0,0,0];
    for(let o=0;o<shots;o++){
      const u=wasm.volume_pointer_bit(key,r.stream,o,response(coupling,0,r.a,r.b)),v=wasm.volume_pointer_bit(key,op.stream,o,response(coupling,1,r.a,r.b));pairs[2*u+v]++;
    }
    if(pairs[2]+pairs[3]!==r.count||pairs[1]+pairs[3]!==op.count)throw Error('Paired pointer records disagree with their individual calibrations');
    const predicted=mul(band(r.count/shots),band(op.count/shots)),joint=band(pairs[3]/shots);
    return {shutters:[r.a,r.b],pairs,predicted,joint,passed:match(predicted,joint)};
  });
  const results={};
  for(const [id,prep] of Object.entries(preparations)){
    const C=nativeContrast(target,prep),counts=Array.from({length:4},()=>[0,0,0,0]),copyCounts=prep.copy?[[0,0,0,0],[0,0,0,0]]:null;
    for(let k=0;k<shots;k++){
      const {emit,click}=sample(key,16,k,C,wasm,coupling);counts[2*emit[0]+emit[1]][2*click[0]+click[1]]++;
      if(copyCounts){const stored=prep.basis==='Z'?emit[0]:wasm.volume_pointer_bit(key,3,k,.5);copyCounts[stored][2*emit[0]+emit[1]]++;}
    }
    const reading=readTarget(counts,axes);
    results[id]={preparation:prep,finiteContrast:C,counts,copyCounts,reading,finiteCovered:C>=reading.inferredBounds[0]&&C<=reading.inferredBounds[1]};
  }
  const radialStandards=opticalWindows.map((w,i)=>{
    const readings=[0,3,2].map((delta,j)=>{
      const pos=windowPositions[i].map((x,k)=>x+delta*primary.fit.solutions[i].direction[k]),d=distance(pos,windowPositions[i]);
      const stream=90+i*3+j,positive=wasm.volume_pointer_count(key,stream,shots,w.dark+transmission(w,d));
      return {position:pos,offset:d,gaussian:Math.exp(-d*d/(2*w.width**2)),stream,positive,shots,rate:positive/shots};
    });
    const alpha=(readings[2].gaussian-readings[1].gaussian)/(readings[0].gaussian-readings[1].gaussian);
    const expected=plus(mul(band(readings[0].rate),[alpha,alpha]),mul(band(readings[1].rate),[1-alpha,1-alpha]));
    return {readings,prediction:expected,held:band(readings[2].rate),passed:match(expected,band(readings[2].rate))};
  });
  const swappedCounts=Array.from({length:4},()=>[0,0,0,0]);
  for(let k=0;k<shots;k++){
    const {emit,click}=sample(key,16,k,results.strong.finiteContrast,wasm,alternativeCoupling);
    swappedCounts[2*emit[0]+emit[1]][2*click[0]+click[1]]++;
  }
  const alternativeSingles=[0,1].map(i=>swappedCounts.flatMap(row=>i?[row[1],row[3]]:[row[2],row[3]]).reduce((a,b)=>a+b,0)/shots);
  const spatial={chartVariant:variant,sourceSites:primary.sources.map(s=>s.station),positions:primaryPositions,alternativePositions:alternatePositions,windowPositions,
    rangeFit:primary.fit.solutions,radialStandards,widths:opticalWindows.map(w=>w.width),coupling,alternativeCoupling,
    alternativeSingles,swappedCounts,stationarySlotsDistinguish:alternativeSingles.map((p,i)=>!match(band(p),band(results.strong.reading.targets[i])))};
  const windows=['A2','A3'].map(s=>routes.bookings[s]);
  const wait=1+Math.max(...windows.flatMap(w=>w.source_routes.map(p=>p.length-1)));
  return {board,variant,key,shots,axes,independentReference,results,spatial,windows,source:routes.launch,center:routes.center,service:target.birth,slitMouth:target.slit_material_port,wait,
    centralRound:wait+Math.max(...windows.map(w=>w.center_route.length-1)),exposures:(8+8+6+1)*shots};
}
export function oneCoincidence(trial,id,ordinal,wasm,model){
  if(!Object.hasOwn(preparations,id)||!Number.isInteger(ordinal)||ordinal<0||ordinal>=shots)throw Error('Unknown local sign exposure');
  const out=sample(trial.key,16,ordinal,trial.results[id].finiteContrast,wasm,trial.spatial.coupling),rows=[];
  const prep=preparations[id];
  rows.push({round:-8,observer:trial.source[0],read:'archived strict contact · service '+trial.service.native_rank,bit:trial.service.material_words[1]},
    {round:-8,observer:trial.source[1],read:'opposite archived contact · service '+trial.service.native_rank,bit:trial.service.material_words[0]});
  for(let j=0;j<prep.turns;j++)rows.push({round:-7+j,observer:trial.source[0],read:'prepared positive weak turn at material mouth '+trial.slitMouth,bit:j+1});
  if(prep.copy)rows.push({round:-1,observer:trial.source[0],read:'durable native Z record copied locally',bit:prep.basis==='Z'?out.emit[0]:wasm.volume_pointer_bit(trial.key,3,ordinal,.5)});
  for(let i=0;i<2;i++){
    const win=trial.windows[i],source=trial.source[i];rows.push({round:0,observer:source,read:'own weak '+preparations[id].basis+' sign gates emission',bit:out.emit[i]});
    for(let j=1;j<win.source_routes[i].length;j++)rows.push({round:j,observer:model.nodes[win.source_routes[i][j]].offset,read:'local shutter receipt relayed',bit:out.emit[i]});
    for(const [head,route] of win.source_routes.entries())if(out.emit[head])rows.push({round:route.length-1,observer:win.station,read:'armed source guide reaches window from '+trial.source[head],bit:1});
    rows.push({round:trial.wait,observer:win.station,read:i?'far-window click':'near-window click',bit:out.click[i]});
    for(let j=1;j<win.center_route.length;j++)rows.push({round:trial.wait+j,observer:model.nodes[win.center_route[j]].offset,read:'window and shutter report copied',bit:out.click[i],shutter:out.emit[i]});
  }
  rows.push({round:trial.centralRound,observer:trial.center,read:'paired windows and independently reported shutter signs compared',signProduct:out.emit[0]===out.emit[1]?1:-1,coincidence:out.click[0]*out.click[1]});
  return {id,ordinal,...out,rows:rows.sort((a,b)=>a.round-b.round)};
}
