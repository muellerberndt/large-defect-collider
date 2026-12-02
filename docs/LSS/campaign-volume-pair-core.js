import {orientationTrial} from './campaign-volume-engine.js';

const L=10, gainMount=.8, N=65536, repetitions=4, family=270, referenceSignal=.72;
const norm=v=>Math.hypot(...v),unit=v=>v.map(x=>x/norm(v)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add=(a,b,s=1)=>a.map((x,i)=>x+s*b[i]),scale=(a,z)=>a.map(x=>z*x);
const quant=x=>Math.round(x*2**22)/2**22;
const inside=(x,i)=>i[0]<=x&&x<=i[1],agree=(a,b)=>a[0]<=b[1]&&b[0]<=a[1];
const span=a=>[Math.min(...a),Math.max(...a)],around=(a,r)=>[a-r,a+r];
const sumRange=(a,b,sign=1)=>[a[0]+(sign>0?b[0]:-b[1]),a[1]+(sign>0?b[1]:-b[0])];
const product=(a,b)=>span(a.flatMap(x=>b.map(y=>x*y)));
function divide(a,b){if(b[0]<=0)throw Error('Positive calibration unresolved');return product(a,[1/b[1],1/b[0]]);}
const linear=(a,box)=>a.reduce((s,v,i)=>sumRange(s,span(box[i].map(q=>q*v))),[0,0]);
const error=n=>Math.sqrt(2*Math.log(2*family/.01)/n);
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(unit(a),unit(b)))))*180/Math.PI;
function seedof(str){let h=2166136261;for(const s of str)h=Math.imul(h^s.charCodeAt(0),16777619);return h>>>0;}
function matrixInverse(rows){
  const cof=[cross(rows[1],rows[2]),cross(rows[2],rows[0]),cross(rows[0],rows[1])],det=dot(rows[0],cof[0]);
  if(Math.abs(det)<.2)throw Error('Surveyed aperture rows are singular');
  return [0,1,2].map(i=>cof.map(v=>v[i]/det));
}
function read(wasm,key,index,p){
  if(!(p>=0&&p<=1))throw Error('Local signed signal exceeds the binary pointer aperture');
  const streams=[],firstBits=Array.from({length:12},(_,j)=>wasm.volume_pointer_bit(key,index*repetitions,j,p)).join('');
  for(let b=0;b<repetitions;b++){const stream=index*repetitions+b;streams.push({stream,count:wasm.volume_pointer_count(key,stream,N,p)});}
  return {count:streams.reduce((k,s)=>k+s.count,0),shots:N*repetitions,streams,firstBits};
}
const mean=r=>2*r.count/r.shots-1;
function corrected(rec,cal){
  const signed=mean(rec)-cal.bias;
  return {value:signed/cal.gain,bounds:divide(around(signed,error(rec.shots)+cal.biasErr),around(cal.gain,cal.gainErr))};
}
function array(model){
  const a=[];
  for(const s of model.sensors)a.push({...s,order:s.kind==='angular'?1:s.order});
  for(const s of model.sensors.filter(m=>m.kind==='angular'))a.push({...s,id:s.id+'·2',order:2});
  a.push({...model.quadrupole,order:1});return a;
}
function bearing(model,variant,epoch){
  const q=model.quadrupole.axis,r=unit(cross(q,Math.abs(q[2])>.85?[1,0,0]:[0,0,1])),s=cross(q,r);
  const t=.21*epoch+.61*variant,c=add(scale(r,Math.cos(t)),scale(s,Math.sin(t))),perp=unit(cross(c,q));
  return [q,perp].map(transverse=>[1,-1].map(sign=>add(scale(c,.5),scale(transverse,sign*Math.sqrt(3)/2))));
}
function response(m,sources){
  return quant(sources.reduce((acc,s)=>{
    const strength=s.brightness*Math.sin(m.order*Math.PI*s.range/L);
    if(m.kind==='radial')return acc+strength;
    const cosine=dot(m.axis,s.direction);
    return acc+strength*(m.kind==='quadrupole'?cosine*cosine-1/3:gainMount*cosine);
  },0));
}
function getVector(rows,calibration,fits,suffix,scaleMax,held){
  const ids=['A1','A2','A3'],inv=matrixInverse(fits.slice(0,3).map(a=>a.fit));
  const rowValues=ids.map(id=>corrected(rows[id+suffix],calibration[id+suffix]));
  const axisError=a=>norm(a.box.map(([lo,hi],i)=>Math.max(Math.abs(lo-a.fit[i]),Math.abs(hi-a.fit[i]))))*scaleMax;
  const y=rowValues.map(v=>v.value/gainMount),inputBox=rowValues.map((v,i)=>sumRange(v.bounds.map(x=>x/gainMount),around(0,axisError(fits[i]))));
  const value=inv.map(row=>dot(row,y)),box=inv.map(row=>linear(row,inputBox));
  const h=corrected(rows['A4'+suffix],calibration['A4'+suffix]),pred=product(sumRange(linear(fits[3].fit,box),around(0,axisError(fits[3]))),[gainMount,gainMount]);
  held.push({reader:'A4'+suffix,observed:h.bounds,predicted:pred,passed:agree(h.bounds,pred)});
  return {value,box};
}
function cone(value,box){
  const direction=unit(value);
  const corners=box[0].flatMap(x=>box[1].flatMap(y=>box[2].map(z=>[x,y,z])));
  if(corners.some(c=>dot(c,direction)<=0))return {direction,halfAngle:180};
  return {direction,halfAngle:Math.max(...corners.map(c=>angle(c,direction)))};
}
function fit(records,cal,orient,second){
  const rows=Object.fromEntries(records.map(r=>[r.id,r])),R=id=>corrected(rows['R'+id],cal['R'+id]),r1=R(1),r3=R(3),checks=[];
  for(const i of [2,4])checks.push({reader:'R'+i,observed:R(i).bounds,predicted:[0,0],passed:inside(0,R(i).bounds)});
  const sq=sumRange([1,1],divide(r3.bounds,r1.bounds)),xBox=sq.map(v=>Math.sqrt(Math.max(0,Math.min(4,v))));
  const x=Math.sqrt(Math.max(0,Math.min(4,1+r3.value/r1.value))),toRange=z=>L*Math.acos(z/2)/Math.PI;
  const near={value:toRange(x),bounds:[toRange(xBox[1]),toRange(xBox[0])]},far={value:L-near.value,bounds:[L-near.bounds[1],L-near.bounds[0]]};
  const polynomial=z=>z*z-3*z+1,poly=sq.map(polynomial);if(inside(1.5,sq))poly.push(polynomial(1.5));
  const predicted=product(r1.bounds,span(poly)),r5=R(5);checks.push({reader:'R5',predicted,observed:r5.bounds,passed:agree(predicted,r5.bounds)});
  const first=getVector(rows,cal,orient.axisReadings,'',r1.bounds[1],checks);
  if(xBox[0]===0)return {status:'coincident or unresolved depth',near,far,checks,first};
  if(!second)return {status:'range pair, bearings unassigned',near,far,checks,first};
  const next=getVector(rows,cal,orient.secondOrderRows,'·2',r1.bounds[1]*xBox[1],checks);
  const solutions=[1,-1].map(sign=>{
    const value=first.value.map((v,i)=>(v+sign*next.value[i]/x)/r1.value);
    const box=first.box.map((v,i)=>divide(sumRange(v,divide(next.box[i],xBox),sign),r1.bounds));
    const nearest=norm(box.map(([lo,hi])=>inside(0,[lo,hi])?0:Math.min(Math.abs(lo),Math.abs(hi))));
    const farthest=norm(box.map(([lo,hi])=>Math.max(Math.abs(lo),Math.abs(hi))));
    checks.push({reader:sign===1?'Near unit bearing':'Far unit bearing',predicted:[1,1],observed:[nearest,farthest],passed:nearest<=1&&farthest>=1});
    return {box,...cone(value,box),range:sign===1?near:far};
  });
  return {status:checks.every(c=>c.passed)?'two signed bearings recovered':'held comparison failed',near,far,checks,solutions};
}
export function pairTrial(model,tag,routes,variant,wasm){
  if(!Number.isInteger(variant)||variant<0||variant>999)throw Error('Variant must be an integer from zero to 999');
  const sourceSites=[tag.route.slits[0],tag.route.source].map(v=>model.nodes.findIndex(s=>s.offset===v));
  if(sourceSites.includes(-1))throw Error('Target and source belong to another registered aperture');
  model.pairBearing??=orientationTrial(model,0,wasm);
  const orient={...model.pairBearing};if(!orient.allHeld||!orient.invertible)throw Error('The independent orientation calibration failed');
  const meters=array(model),key=seedof(model.name+'-paired-modal-sky-'+variant),cals={},h={};
  for(const [i,m] of meters.entries()){
    const off=model.nodes[m.station].offset;
    h[m.id]={gain:.82+((i+off%5)%5)*.024,bias:(off%7-3)*.007};
    const p=s=>(1+h[m.id].bias+h[m.id].gain*s)/2;
    const minus=read(wasm,key,i*2,p(-referenceSignal)),plus=read(wasm,key,i*2+1,p(referenceSignal));
    cals[m.id]={minus,plus,gain:(mean(plus)-mean(minus))/(2*referenceSignal),bias:(mean(plus)+mean(minus))/2,
      biasErr:error(plus.shots),gainErr:error(plus.shots)/referenceSignal};
  }
  // Each angular mode receives its own three-lamp orientation survey.
  // The fourth off-axis lamp is held out. L/(2k) gives unit radial response
  // for harmonic k. The original independently surveyed frame checks mode one.
  const refs=orient.referenceDirections,mountInv=matrixInverse(refs.slice(0,3)),lamp=.85;
  const modalAxisRows=meters.filter(m=>m.kind==='angular').map((m,i)=>{
    const cal=cals[m.id],raw=h[m.id],start=140+9*i;
    const readLamp=(direction,sign,index)=>read(wasm,key,index,(1+raw.bias+raw.gain*sign*gainMount*lamp*dot(m.axis,direction))/2);
    const lamps=refs.slice(0,3).map((axis,j)=>{
      const minus=readLamp(axis,-1,start+j*2),plus=readLamp(axis,1,start+j*2+1),contrast=(mean(plus)-mean(minus))/2;
      const bounds=divide(around(contrast,error(plus.shots)),around(cal.gain,cal.gainErr)).map(x=>x/(gainMount*lamp));
      return {minus,plus,contrast:contrast/(cal.gain*gainMount*lamp),bounds};
    });
    const fit=mountInv.map(row=>dot(row,lamps.map(q=>q.contrast))),box=mountInv.map(row=>linear(row,lamps.map(q=>q.bounds)));
    const obs=readLamp(refs[3],1,start+6),held=corrected(obs,cal),expect=product(linear(refs[3],box),[gainMount*lamp,gainMount*lamp]);
    return {reader:m.id,station:m.station,order:m.order,lampRange:L/(2*m.order),fit,box,lamps,held:{site:orient.refs[3],observed:obs,bounds:held.bounds,prediction:expect,passed:agree(held.bounds,expect)}};
  });
  orient.axisReadings=modalAxisRows.filter(q=>q.order===1);
  orient.secondOrderRows=modalAxisRows.filter(q=>q.order===2);
  const rankBounds=[orient.axisReadings,orient.secondOrderRows].map(group=>{
    const t=group.slice(0,3).map(s=>s.box);
    const terms=[[0,1,2,1],[1,2,0,1],[2,0,1,1],[0,2,1,-1],[1,0,2,-1],[2,1,0,-1]];
    return terms.reduce((a,[i,j,k,sign])=>sumRange(a,product(product(t[0][i],t[1][j]),t[2][k]),sign),[0,0]);
  });
  if(rankBounds.some(det=>inside(0,det)))throw Error('Angular calibration cannot certify an independent three-axis frame');
  const previousFrameAgreements=orient.axisReadings.map((s,i)=>s.box.every((b,j)=>agree(b,model.pairBearing.axisReadings[i].box[j])));
  if(previousFrameAgreements.includes(false))throw Error('Rebooked angular axes disagree with the independent mounted survey');
  const quad=meters.at(-1),qx=quad.axis,qy=unit(cross(qx,Math.abs(qx[2])>.85?[1,0,0]:[0,0,1]));
  const quadrupoleSurveys=[qx,qy,unit(add(qx,qy))].map((axis,i)=>{
    const predicted=lamp*([2/3,-1/3,1/6][i]),expectedSignal=response(quad,[{range:5,direction:axis,brightness:lamp}]);
    const raw=read(wasm,key,224+i,(1+h.Q.bias+h.Q.gain*expectedSignal)/2),reading=corrected(raw,cals.Q);
    return {axis,raw,reading,predicted,passed:inside(predicted,reading.bounds)};
  });
  if(!modalAxisRows.every(s=>s.held.passed)||!quadrupoleSurveys.every(q=>q.passed))throw Error('An independent modal orientation control failed');
  const surveyed=new Map(routes.gateways.map(g=>[[g.from,g.to].sort((a,b)=>a-b).join('-'),g]));
  function verifyPath(indices,from,to){
    if(indices[0]!==from||indices.at(-1)!==to)throw Error('An enrolled route changed its endpoint');
    for(let j=1;j<indices.length;j++){
      const a=indices[j-1],b=indices[j],oa=model.nodes[a].offset,ob=model.nodes[b].offset;
      const g=surveyed.get([oa,ob].sort((x,y)=>x-y).join('-')),mouth=model.neighbors[a].find(q=>q.peer===b);
      if(!g||!mouth||mouth.slot!==g.slots[g.from===oa?0:1]||mouth.reverse!==g.slots[g.from===oa?1:0])throw Error('Surveyed gateway does not match the retained native wiring');
    }
    return indices;
  }
  const bookings=meters.map(m=>routes.bookings[m.id.split('·')[0]]);
  const paths=meters.map((m,i)=>bookings[i].source_routes.map((p,j)=>verifyPath(p,sourceSites[j],m.station)));
  const relays=meters.map((m,i)=>verifyPath(bookings[i].center_route,m.station,model.aperture.center_index));
  for(const [i,m] of meters.entries())if(m.kind==='angular'){
    if(bookings[i].reference_lamp_routes.length!==4)throw Error('A local angular survey lost a reference route');
    for(const [j,path] of bookings[i].reference_lamp_routes.entries())verifyPath(path,orient.refs[j],m.station);
  }
  const trigger=Math.max(...paths.flat().map(p=>p.length-1)),end=trigger+Math.max(...relays.map(r=>r.length));
  const frames=[];
  for(let epoch=0;epoch<5;epoch++){
    const bearings=bearing(model,variant,epoch),near=[2.25,2.85,5,2.85,2.25][epoch]+(epoch===2?0:.04*Math.sin(variant));
    const amps=.39+.015*Math.cos(.3*variant),sense=epoch>2?-1:1;
    const arms=[0,1].map((arm)=>{
      const dirs=bearings[epoch===2?arm:0];
      const sources=sourceSites.map((station,j)=>({station,direction:dirs[j],range:((j===arm)===(sense===1))?near:L-near,brightness:amps}));
      const rows=meters.map((meter,i)=>{
        const q=(1+h[meter.id].bias+h[meter.id].gain*response(meter,sources))/2,rec=read(wasm,key,40+epoch*16+i,q);
        const itinerary=relays[i],previous=itinerary.at(-2);
        const ingress=previous===undefined?'self':model.neighbors[model.aperture.center_index].find(g=>g.peer===previous).slot;
        return {...rec,id:meter.id,station:meter.station,trigger,arrival:trigger+itinerary.length,ingress,paths:paths[i],relay:itinerary};
      });
      return {sources,records:rows,baseline:fit(rows,cals,orient,false),fit:fit(rows,cals,orient,true)};
    });
    const same=meters.filter((m,i)=>JSON.stringify(arms[0].records[i])===JSON.stringify(arms[1].records[i])).map(m=>m.id);
    const baselineIds=meters.filter(m=>m.kind==='radial'||m.kind==='angular'&&m.order===1).map(m=>m.id);
    const equalResponses=meters.filter(m=>response(m,arms[0].sources)===response(m,arms[1].sources)).map(m=>m.id);
    if(same.some(id=>!equalResponses.includes(id))||equalResponses.some(id=>!same.includes(id)))throw Error('Matched probabilities and journal equality disagree');
    if(!baselineIds.every(id=>same.includes(id))||epoch===2&&same.length!==13)throw Error('A supposedly common material journal differs');
    const distinguishing=meters.filter(m=>m.kind==='angular'&&m.order===2||m.kind==='quadrupole').map(m=>{
      const obs=arms.map(a=>corrected(a.records.find(r=>r.id===m.id),cals[m.id]));return {reader:m.id,observed:obs,distinguishes:!agree(obs[0].bounds,obs[1].bounds)};
    });
    const errors=arms.map(a=>a.fit.solutions?.map((point,i)=>{
      const s=[...a.sources].sort((x,y)=>x.range-y.range)[i],err=angle(point.direction,s.direction);
      return {range:Math.abs(point.range.value-s.range),bearing:err,covered:inside(s.range,point.range.bounds)&&err<=point.halfAngle};
    })??null);
    frames.push({epoch,trigger,end,arms,common:same,distinguishing,errors});
  }
  // At the shared shell rotate the transverse pair through +45 and -45
  // degrees. Even the original measured quadrupole now has identical output.
  // A newly surveyed 45-degree head on the same real station reads the cross
  // term and closes the remaining azimuth of this calibrated pair family.
  const planeArms=bearing(model,variant,2),toward=unit(add(planeArms[0][0],planeArms[0][1])),
    tangent=unit(add(planeArms[1][0],planeArms[1][1],-1)),tilted=unit(add(qx,tangent)),perpendicular=unit(add(qx,tangent,-1)),
    tiltedMeter={...quad,id:'Q′',axis:tilted};
  const tiltedStandards=[tilted,perpendicular,unit(add(tilted,perpendicular))].map((axis,i)=>{
    const predicted=lamp*[2/3,-1/3,1/6][i],signed=response(tiltedMeter,[{brightness:lamp,direction:axis,range:5}]);
    const raw=read(wasm,key,270+i,(1+h.Q.bias+h.Q.gain*signed)/2),observed=corrected(raw,cals.Q);
    return {raw,axis,predicted,observed,passed:inside(predicted,observed.bounds)};
  });
  if(tiltedStandards.some(q=>!q.passed))throw Error('Rotated transverse head failed its independently acquired standard');
  // Measure the two detector forms in the SAME transverse frame. Finite
  // pointing and gain errors therefore enter the azimuth interval; its sign
  // never comes from the nominal 45 degree controller setting.
  const frameLamps=[qx,tangent,tilted,toward,perpendicular];
  const tensorSurvey=[quad,tiltedMeter].map((meter,i)=>{
    const records=frameLamps.map((axis,j)=>{
      const s=response(meter,[{direction:axis,range:5,brightness:lamp}]),raw=read(wasm,key,280+8*i+j,(1+h.Q.bias+h.Q.gain*s)/2);
      const out=corrected(raw,cals.Q);return {axis,raw,component:out.value/lamp+1/3,box:sumRange(product(out.bounds,[1/lamp,1/lamp]),[1/3,1/3])};
    });
    const [a,b,c,z,held]=records,trace=a.component+b.component,traceBox=sumRange(a.box,b.box);
    const linearRow=[a.component-b.component,2*c.component-trace],box=[sumRange(a.box,b.box,-1),sumRange(product(c.box,[2,2]),traceBox,-1)];
    const constant=.25*z.component+.75*trace/2,constantBox=sumRange(product(z.box,[.25,.25]),product(traceBox,[.375,.375]));
    const heldPrediction=sumRange(traceBox,c.box,-1);
    return {reader:meter.id,records,linearRow,box,constant,constantBox,held:{bounds:held.box,predicted:heldPrediction,passed:agree(held.box,heldPrediction)}};
  });
  if(tensorSurvey.some(s=>!s.held.passed))throw Error('A held transverse lamp disagrees with its surveyed detector tensor');
  const mat=tensorSurvey.map(r=>r.linearRow),det=mat[0][0]*mat[1][1]-mat[0][1]*mat[1][0],
    detBox=sumRange(product(tensorSurvey[0].box[0],tensorSurvey[1].box[1]),product(tensorSurvey[0].box[1],tensorSurvey[1].box[0]),-1);
  if(inside(0,detBox))throw Error('Two measured transverse tensors cannot identify a plane azimuth');
  const inv=[[mat[1][1]/det,-mat[0][1]/det],[-mat[1][0]/det,mat[0][0]/det]];
  const mirrors=[tilted,perpendicular].map((transverse,which)=>{
    const lamps=sourceSites.map((station,i)=>({station,range:5,brightness:.39+.015*Math.cos(.3*variant),
      direction:add(scale(toward,.5),scale(transverse,(i? -1:1)*Math.sqrt(3)/2))}));
    const points=[...meters,tiltedMeter].map((m,i)=>{
      const training=m.id==='Q′'?'Q':m.id,signed=response(m,lamps),rec=read(wasm,key,240+i,(1+h[training].bias+h[training].gain*signed)/2);
      return {...frames[2].arms[0].records[Math.min(i,meters.length-1)],...rec,id:m.id};
    });
    const weighted=corrected(points.find(r=>r.id==='R1'),cals.R1);
    const targets=tensorSurvey.map(row=>{
      const obs=corrected(points.find(r=>r.id===row.reader),cals.Q);
      const projected=2/.75*(obs.value/weighted.value+1/3-row.constant);
      const nominal=product(sumRange(sumRange(divide(obs.bounds,weighted.bounds),[1/3,1/3]),row.constantBox,-1),[2/.75,2/.75]);
      const axisError=norm(row.box.map(([lo,hi],k)=>Math.max(Math.abs(lo-row.linearRow[k]),Math.abs(hi-row.linearRow[k]))));
      return {projected,box:sumRange(nominal,around(0,axisError))};
    });
    const [cosine,sine]=inv.map(row=>({signal:dot(row,targets.map(t=>t.projected)),bounds:linear(row,targets.map(t=>t.box))}));
    const phi=.5*Math.atan2(sine.signal,cosine.signal)*180/Math.PI,
      wrap=x=>((x+90)%180+180)%180-90;
    const maxError=cosine.bounds[0]<=0&&cosine.bounds[1]>=0&&sine.bounds[0]<=0&&sine.bounds[1]>=0?90:
      Math.max(...cosine.bounds.flatMap(c=>sine.bounds.map(s=>Math.abs(wrap(.5*Math.atan2(s,c)*180/Math.PI-phi)))));
    const fitBase=fit(points,cals,orient,false),polar=unit(cross(qx,tangent)),
      fixedPolar=dot(polar,fitBase.first.value)>0?polar:scale(polar,-1);
    const axisVerified=fitBase.first.box.every((box,j)=>agree(box,product(weighted.bounds,[.5*fixedPolar[j],.5*fixedPolar[j]])));
    if(!axisVerified)throw Error('The returned first-vector chart misses the registered polar axis and half opening');
    const radians=phi*Math.PI/180,u=add(scale(qx,Math.cos(radians)),scale(tangent,Math.sin(radians)));
    const estimated=[1,-1].map(side=>add(scale(fixedPolar,.5),scale(u,side*Math.sqrt(3)/2)));
    const residual=Math.abs(wrap(phi-(which?-45:45)));
    return {sources:lamps,records:points,fit:{azimuth:phi,halfAngle:maxError,planeError:residual,covered:residual<=maxError,
      cosine,sine,estimated,axisVerified,polarAxis:fixedPolar,referenceAxes:[qx,tangent],registeredHalfOpeningDegrees:60},
      baseline:fitBase};
  });
  const commonShellReaders=mirrors[0].records.filter((r,i)=>JSON.stringify(r)===JSON.stringify(mirrors[1].records[i])).map(v=>v.id);
  if(commonShellReaders.length!==14||commonShellReaders.includes('Q′')||
    !meters.every(m=>response(m,mirrors[0].sources)===response(m,mirrors[1].sources)))
      throw Error('Rotated reference skies lost their fully matched first transverse record');
  const tiltedReadings=mirrors.map(m=>corrected(m.records.at(-1),cals.Q).bounds);
  const mirror={arms:mirrors,common:commonShellReaders,tiltedStandards,tiltedReadings,tensorSurvey,determinantBounds:detBox,
    separated:!agree(tiltedReadings[0],tiltedReadings[1]),axis:tilted};
  const speedIntervals=[];
  for(const [before,after] of [[0,1],[3,4]])for(const [i,arm] of frames[before].arms.entries()){
    const hits=arm.fit.solutions,latest=frames[after].arms[i].fit.solutions;
    const diff=hits.map((v,k)=>{
      const a=v.range.bounds,b=latest[k].range.bounds;
      const signed=sumRange(b,a,-1),magnitude=latest[k].range.value-v.range.value;
      return {signedRangeChange:magnitude,bounds:signed,zeroExcluded:!inside(0,signed)};
    });
    speedIntervals.push({frames:[before,after],arm:i,orderedRangeRates:diff});
  }
  return {board:model.name,variant,key,sourceSites,launchOffsets:sourceSites.map(s=>model.nodes[s].offset),
    orientation:{seed:model.pairBearing.seed,axisReadings:model.pairBearing.axisReadings,held:orient.allHeld,determinant:orient.determinant},
    firstOrderSurvey:orient.axisReadings,secondOrderSurvey:orient.secondOrderRows,rankBounds,previousFrameAgreements,quadrupoleSurveys,calibrations:cals,frames,speedIntervals,mirror,
    exposures:(meters.length*(2+5*2)+8*7+3+2*15+3+2*5)*N*repetitions};
}
