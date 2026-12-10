// Decode signed reciprocal seams and bracketing face readings from the two native appointments.
function readMark(ports,mark) {
  if (ports.length!==6 || mark.twiceElectric.length!==6 || mark.magnetic.length!==2)
    throw Error('Incomplete null-wave face reading.');
  const projected=mark.twiceElectric.map(([forward,back],j)=>{
    if(!Number.isInteger(forward) || back!==-forward) throw Error('Reciprocal electric readings disagree.');
    return forward/ports[j].twiceProjection;
  });
  const e=projected[0];
  if(!projected.every(value=>value===e)) throw Error('The six oriented ports disagree on the electric field.');
  const [before,after]=mark.magnetic;
  const b=(before+after)/2;
  const intensity=(e*e+b*b)/2;
  // E_s = sqrt(2/3) * forward / 2. Half of each seam belongs to this face.
  const share=before*after/2+mark.twiceElectric.reduce((sum,[forward])=>sum+forward*forward,0)/24;
  if(Math.abs(b)!==Math.abs(e) || share!==intensity) throw Error('The native staggered share and null-field energy disagree.');
  return {intensity,flux:e*b};
}

function checkPilot(pilot){
  // A signed response at all six boundary seams; the seventh port leaves the face.
  const valid=(response,inside)=>response.length===7 && response.every((x,i)=>x===(i<6?inside:0));
  const difference=rows=>rows.map(([blank,tag])=>tag-blank);
  const late=pilot.lateAtOrdinary;
  if(pilot.traces.length!==3 || !pilot.traces.every(trace=>valid(difference(trace.before),0) && valid(difference(trace.after),1)) ||
     !valid(difference(late.before),0) || !valid(difference(late.after),0) || !valid(late.nextDifference,1))
    throw Error('The surface pulse, adjacent port or delayed launch control disagrees.');
  const first=difference(pilot.traces[0].after);
  const firstRead=samples=>samples.findIndex(signal=>signal!==0);
  return {seamGainThirds:first[0],offFaceGainThirds:first[6],
    promptRead:firstRead([difference(pilot.traces[0].before)[0],first[0]]),
    delayedRead:firstRead([difference(late.before)[0],difference(late.after)[0],late.nextDifference[0]])};
}

// All inputs are small exact integers; use a common denominator for equality of the shares.
function checkRational(record){
  const d=record.electricDenominator,denominator=4*d*d;
  if(d!==9602 || record.gain[0]!==3920 || record.gain[1]!==4801 ||
    record.ordinary.length!==1 || record.lottery.length!==4) throw Error('Single-field preparation changed.');
  function share(marks){
    const raw=marks.map(({magnetic:[before,after],scaledElectric})=>{
      if(scaledElectric.length!==6 || !scaledElectric.every(([e,b])=>Number.isSafeInteger(e) && e===-b))
        throw Error('Single-field reciprocal readings disagree.');
      return 2*d*d*before*after+scaledElectric.reduce((sum,[e])=>sum+e*e,0);
    });
    if(raw.length!==2 || raw[0]!==raw[1]) throw Error('Single-field free step mismatch.');
    return raw[0];
  }
  const ordinary=share(record.ordinary[0]),lottery=record.lottery.map(share);
  if(ordinary!==8*46099201 || denominator!==8*46099202 ||
     !lottery.every((value,i)=>value===(i===3?4*ordinary:0))) throw Error('Single-field null calibration or mixture failed.');
  return '46099201/46099202';
}

export function readNullWaveMixture(record){
  if(record.schema!=='ldc.null-wave-mixture.v1' || record.face!==134 || record.level!==4 ||
    record.ordinary.length!==1 || record.lottery.length!==4) throw Error('Unexpected null-wave comparison.');
  function readShot(marks){
    if(marks.length!==2) throw Error('Missing free field appointment.');
    const first=readMark(record.ports,marks[0]),next=readMark(record.ports,marks[1]);
    if(first.intensity!==next.intensity || first.flux!==next.flux) throw Error('The free step changes the preparation at this face.');
    return first;
  }
  const ordinary=readShot(record.ordinary[0]),lottery=record.lottery.map(readShot),reverse=readShot(record.reverse);
  const mean=fn=>lottery.reduce((sum,shot)=>sum+fn(shot),0)/lottery.length;
  if(ordinary.intensity<=0 || ordinary.flux!==ordinary.intensity ||
    lottery.some(shot=>shot.flux!==shot.intensity) || mean(shot=>shot.intensity)!==ordinary.intensity ||
    reverse.intensity!==ordinary.intensity || reverse.flux!==-ordinary.flux) throw Error('Null-wave source or direction control failed.');
  // T(U,U)=gamma^2 (T00-2v T0s+v^2 Tss), with Tss=T00 for this wave.
  const boost=({intensity,flux})=>(25*intensity+30*flux+9*intensity)/16;
  return {ordinaryEnergy:ordinary.intensity,lotteryEnergy:mean(shot=>shot.intensity),
    lotteryShots:lottery.map(shot=>shot.intensity),ordinarySecondMoment:ordinary.intensity**2,
    lotterySecondMoment:mean(shot=>shot.intensity**2),
    chartBoostForward:boost(ordinary),chartBoostReverse:boost(reverse),pilot:checkPilot(record.pilot),singleFieldMean:checkRational(record.singleRational)};
}

export function nullWaveStage(record){
  const s=readNullWaveMixture(record);
  return {title:'Compare two light preparations with equal mean energy',
    description:'On Level 4 face 134, six owners read opposite ends of each seam and the shared magnetic face. They repeat the readings after one free field step. Their source check sets up a single normal range comparison that could decide whether mean energy alone fixes the mean normal response for every mixture of these three intensities.',
    rows:[['Steady / four-shot block, mean native share',s.ordinaryEnergy+' / '+s.lotteryEnergy+' field units'],
      ['One rational instrument, exact mean on each arm',s.singleFieldMean+' field units'],
      ['Four individual intensities',s.lotteryShots.join(', ')],
      ['Mean squared intensity, steady / block',s.ordinarySecondMoment+' / '+s.lotterySecondMoment+' squared field units'],
      ['Separate surface tag on every preparation','+'+s.pilot.seamGainThirds+'/3 at six seams, '+s.pilot.offFaceGainThirds+' at 197→199. First read '+s.pilot.promptRead+' or '+s.pilot.delayedRead+' after a delayed launch.'],
      ['Calculated frame at −3c/5, forward / reversed wave',s.chartBoostForward+' / '+s.chartBoostReverse+' field units'],
      ['Normal range and moving-clock acquisition','Open on this patch']]};
}
