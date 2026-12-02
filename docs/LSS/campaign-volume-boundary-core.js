import {caseKey, guideLength, runVolumeCase} from './campaign-volume-engine.js';

export const chartNames = ['contracted shell', 'flat reference', 'expanded shell'];
const signs = [-1, 0, 1];
const confidence=.99, calShots=65536, sampleShots=32768;
const signed = record => 2*record.count/record.shots-1;
const interval = (x,e) => [x-e,x+e];
const overlap = (a,b) => a[0]<=b[1]&&b[0]<=a[1];
const half = n => Math.sqrt(2*Math.log(2*18/(1-confidence))/n);
const errorOfProbability = n => Math.sqrt(Math.log(6/(1-confidence))/(2*n));
const h2 = p => p===0||p===1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p);

function seed(key){
  let value=2166136261;
  for(const c of key)value=Math.imul(value^c.charCodeAt(0),16777619);
  return value>>>0;
}
function read(wasm,key,stream,n,p){
  const count=wasm.volume_pointer_count(key,stream,n,p);
  if(count<0||count>n)throw Error('The boundary counter failed.');
  return {seed:key,stream,shots:n,count,firstBits:Array.from({length:12},(_,j)=>wasm.volume_pointer_bit(key,stream,j,p)).join('')};
}
function division(a,b){
  if(b[0]<=0)throw Error('Loop gain has an unresolved sign.');
  const values=a.flatMap(x=>b.map(y=>x/y));return [Math.min(...values),Math.max(...values)];
}
function measuredLength(record,cal,midpoint,scale){
  const value=(signed(record)-cal.bias)/cal.gain;
  const possible=division(interval(signed(record)-cal.bias,half(record.shots)+cal.biasHalf),interval(cal.gain,cal.gainHalf));
  return {value:midpoint+scale*value,bounds:possible.map(u=>midpoint+scale*u)};
}

// The derivative of the enclosed volume equals the sphere area. The radial
// line element and the intrinsic angles at the origin are common to all signs.
export function chart(sign,radius,outer=guideLength){
  if(!signs.includes(sign)||radius<0||radius>outer||outer<=0)throw Error('Chart radius is outside the certified ball.');
  const y=radius/outer;
  const areaFactor=1+sign*(7*y**4-5*y**2)/32;
  const volume=4*Math.PI*outer**3*(y**3/3+sign*(y**7-y**5)/32);
  const circumference=2*Math.PI*radius*Math.sqrt(areaFactor);
  return {sign,radius,areaFactor,volume,circumference,area:4*Math.PI*radius**2*areaFactor};
}

export function nativeWordTrial(model,native,variant,wasm){
  if(model.name!=='l202')return null;
  const transfer=native.isolated_transfer,idx=transfer.region_offsets.indexOf(transfer.sender_inside);
  const source=model.nodes.findIndex(n=>n.offset===transfer.sender_inside),
        other=model.nodes.findIndex(n=>n.offset===transfer.receiver_outside);
  if(idx<0||source<0||other<0)throw Error('The terminal stock transfer is outside this registered aperture.');
  const returnRoutes=[source,other].map(i=>model.route(i,model.aperture.center_index).map(j=>model.nodes[j].offset));
  const registered=transfer.archived_repaired_word.join(''),held=transfer.held_preparation_word.join('');
  const trials=[.25,.50,.75].map((probability,j)=>{
    const key=seed('LDC-final-appointment-'+variant),shots=4096;
    const digits=new Map(),forwardHistogram=[0,0],balanceHistogram=[0,0];
    const observedWords=[];
    for(let i=0;i<shots;i++){
      const execute=wasm.volume_pointer_bit(key,j,i,probability);
      if(execute<0)throw Error('The gate controller failed.');
      // The only remaining stock-changing operation is booked at rank 43.
      const word=transfer.held_preparation_word.slice();
      const insideBefore=transfer.native_gateway_words[0]&3, outsideBefore=transfer.native_gateway_words[1]&3;
      if(word[idx]!==insideBefore||insideBefore!==2||outsideBefore!==0)throw Error('Native transfer preparation changed.');
      const insideStock=execute?1:insideBefore, outsideStock=execute?1:outsideBefore;
      word[idx]=insideStock;
      const keyWord=word.join(''),localDebit=insideBefore-insideStock,otherCredit=outsideStock-outsideBefore;
      const regionalLoss=transfer.held_preparation_word.reduce((a,s)=>a+s,0)-word.reduce((a,s)=>a+s,0);
      if(localDebit!==otherCredit || regionalLoss!==localDebit || keyWord!==(execute?registered:held))
        throw Error('Independently returned regional and exterior stock reports disagree.');
      digits.set(keyWord,(digits.get(keyWord)??0)+1);forwardHistogram[otherCredit]++;balanceHistogram[regionalLoss]++;
      if(i<12)observedWords.push({ordinal:i,insideSettledWord:keyWord,outerStock:outsideStock,insideDebit:regionalLoss});
    }
    const p=(digits.get(registered)??0)/shots,epsilon=errorOfProbability(shots);
    const bounds=[Math.max(0,p-epsilon),Math.min(1,p+epsilon)],entropies=bounds.map(h2);
    if(bounds[0]<=.5&&bounds[1]>=.5)entropies.push(1);
    const separateWeight={};
    for(const [name,meter] of Object.entries(transfer.work_apparatus.weight_on_this_appointment)){
      const executed=digits.get(registered)??0,skipped=digits.get(held)??0;
      separateWeight[name]={meanWeightGap:(executed*meter.executed.net_gap_units+skipped*meter.held.net_gap_units)/shots,
        secondaryOneGapPositive:executed*meter.executed.secondary_load_excited+skipped*meter.held.secondary_load_excited};
    }
    return {probability,shots,seed:key,stream:j,heldWords:digits.get(held)??0,passedWords:digits.get(registered)??0,separateWeight,
      returnedOuterCredits:forwardHistogram,returnedRegionalDebits:balanceHistogram,
      measuredRegionalWordEntropyBits:h2(p),entropyBoundsBits:[Math.min(...entropies),Math.max(...entropies)],
      measuredMeanOutwardStock:p,outwardBounds:bounds,observedWords};
  });
  return {tag:transfer.component_id,measuredRoutes:returnRoutes,heldWord:held,executedWord:registered,trials,gateDraws:3*4096};
}

function survey(model,wasm,variant){
  const book=[['outer east',1,'A1'],['outer north',1,'A2'],['half-radius',.5,'A4']];
  const key=seed(model.name+'-tangent-loop-'+variant);
  const readings=book.map(([name,fraction,sensor],j)=>{
    const station=model.sensors.find(s=>s.id===sensor).station, offset=model.nodes[station].offset;
    const relay=model.route(station,model.aperture.center_index).map(i=>model.nodes[i].offset);
    const midpoint=2*Math.PI*fraction*guideLength,scale=fraction===1?7:3;
    const gain=.83+(offset%5)*.019,bias=(offset%7-3)*.007;
    const p=s=>{const v=(1+bias+gain*s)/2;if(v<0||v>1)throw Error('Tangential ruler has saturated.');return v;};
    const minus=read(wasm,key,j*16,calShots,p(-.75)),plus=read(wasm,key,j*16+1,calShots,p(.75));
    const cal={gain:(signed(plus)-signed(minus))/1.5,bias:(signed(plus)+signed(minus))/2,
      gainHalf:half(calShots)/.75,biasHalf:half(calShots),minus,plus,knownLengths:[midpoint-.75*scale,midpoint+.75*scale]};
    const held=read(wasm,key,j*16+2,sampleShots,p(0)),heldLength=measuredLength(held,cal,midpoint,scale);
    const arms=signs.map((sign,i)=>{
      const reference=chart(sign,guideLength*fraction).circumference;
      const record=read(wasm,key,j*16+3+i,sampleShots,p((reference-midpoint)/scale));
      const length=measuredLength(record,cal,midpoint,scale);
      const area={value:length.value**2/Math.PI,bounds:length.bounds.map(x=>x*x/Math.PI)};
      return {sign,record,length,area,properCircumferenceInPreparedChart:reference};
    });
    const intervals=arms.map(a=>a.length.bounds).sort((a,b)=>a[0]-b[0]);
    return {name,station:offset,relay,arrivalRound:2*(relay.length-1)+1,radius:guideLength*fraction,cal,held:{record:held,length:heldLength,
      agreed:heldLength.bounds[0]<=midpoint&&heldLength.bounds[1]>=midpoint},arms,
      resolvesAllArms:intervals[0][1]<intervals[1][0]&&intervals[1][1]<intervals[2][0]};
  });
  const independentChecks=signs.map((sign,i)=>({sign,orthogonalLoopsAgree:overlap(readings[0].arms[i].length.bounds,readings[1].arms[i].length.bounds),
    referenceAreaCovered:readings.slice(0,2).every(r=>{const area=chart(sign,guideLength).area;return r.arms[i].area.bounds[0]<=area&&area<=r.arms[i].area.bounds[1];})}));
  return {seed:key,readings,independentChecks,exposures:book.length*(2*calShots+4*sampleShots)};
}

export function boundaryTrial(model,native,variant,wasm){
  if(!Number.isInteger(variant)||variant<0||variant>999)throw Error('Select a variant between zero and 999.');
  const existing=runVolumeCase(model,caseKey(model.name,'parked',variant),wasm),chartAlternatives=signs.map(s=>chart(s,guideLength));
  // Each chart supplies the same proper radius and the same angular bases to
  // the original nine readers. Tangential metric coefficients occur exclusively
  // in the new ruler response. Identical scheduled pointer streams then agree.
  const histories=existing.frames.map(f=>f.records.map(r=>({id:r.id,count:r.count,shots:r.shots,stream:r.stream,
    station:model.nodes[r.station].offset,arrival:r.arrival,firstBits:r.firstBits})));
  return {board:model.name,variant,regionalSurvey:native.boards[model.name].cuts,canonicalCase:existing.key,commonHistory:histories,
    calibratedPrimarySeed:existing.seed,commonExposuresPreviouslyReleased:existing.exposures,chartAlternatives,
    stockControl:nativeWordTrial(model,native,variant,wasm),tangentialSurvey:survey(model,wasm,variant)};
}
