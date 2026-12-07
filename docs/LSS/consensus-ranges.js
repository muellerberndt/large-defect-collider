// The mounted journal prefix and simulated clock-count receipts identify the same seven challenges.
import measured from './data/consensus-volume.json' with {type:'json'};
import clocks from './data/comoving-echo.json' with {type:'json'};
import overlaps from './data/consensus-overlap.json' with {type:'json'};
import domains from './data/de-sitter-clocks.json' with {type:'json'};

function unwrappedPhases(clicks) {
  const phase = [];
  for (const [x,y] of clicks) {
    let angle = Math.atan2(y/clocks.clock_trials_per_quadrature-1/6,x/clocks.clock_trials_per_quadrature-1/6);
    if (phase.length) {
      const last = phase.at(-1);
      angle -= 2*Math.PI*Math.round((angle-last)/(2*Math.PI));
      if (!(angle>last && angle<last+Math.PI)) throw Error('Ambiguous clock phase');
    }
    phase.push(angle);
  }
  return phase;
}

function measuredEchoes(name) {
  const panel = measured.panels[name], clock = clocks.runs[name];
  if (panel.manifest_sha256!==clock.manifest_sha256 || panel.receiver!==clock.receiver) throw Error('Different clock and journal sources');
  const route = clock.routes.find(r=>r.slot===panel.slot);
  if (panel.beacon!==route.beacon || panel.seven_launches.length!==7) throw Error('Unmatched beacon');
  const phase = unwrappedPhases(clock.hand_clicks[1]);
  const intervals = panel.seven_launches.map((r,i) => {
    const [start,read,back]=route.challenges[i];
    if (start!==r.launch || read!==r.beacon_read || back!==r.central_return ||
        Math.abs(phase[back]-phase[start]-r.measured_round_trip_radians_double_hand)>1e-9) throw Error('Different echo identities');
    return [phase[start],phase[back]];
  });
  const error = clocks.phase_error_radians;
  function crossing(early,late) {
    function integral([a,b],h) {
      return h===0 ? Math.log(b-a) : -h*a+Math.log(-Math.expm1(-h*(b-a))/h);
    }
    const difference = h=>integral(early,h)-integral(late,h);
    if (difference(0)>=0) return 0;
    let lo=0, hi=1;
    while(difference(hi)<0) hi*=2;
    for(let n=0;n<65;n++) {
      const mid=(lo+hi)/2;
      if (difference(mid)<0) lo=mid;
      else hi=mid;
    }
    return hi;
  }
  let lower=0, upper=Infinity;
  for (const [i,[a,b]] of intervals.entries()) {
    for (const [c,d] of intervals.slice(i+1)) {
      if (b+error>=c-error || b-a<=2*error || d-c<=2*error) throw Error('Unresolved clock windows');
      if (b-a-2*error>d-c+2*error) throw Error('The two windows admit no expanding solution');
      upper=Math.min(upper,crossing([a+error,b-error],[c-error,d+error]));
      lower=Math.max(lower,crossing([a-error,b+error],[c+error,d-error]));
    }
  }
  const maxScale = Math.exp(upper*(intervals.at(-1)[0]-intervals[0][0]+2*error));
  const past = overlaps.panels[name];
  if (clock.manifest_sha256!==past.manifest_sha256 || panel.journal_prefix_canonical_sha256!==past.original_central_catalogue_sha256 ||
      BigInt(past.address_base)+BigInt(past.receiver)!==BigInt(panel.receiver) ||
      BigInt(past.address_base)+BigInt(past.beacon)!==BigInt(panel.beacon)) throw Error('Different pair of catalogues');
  for (const [i,row] of past.rows.entries()) {
    const atLaunch=panel.seven_launches[i];
    if(row.launch!==atLaunch.launch || row.beacon_cited!==atLaunch.cited_beacon_snapshot ||
       row.shared_with_past_beacon<atLaunch.confirmed_common_min || row.shared_with_past_beacon>atLaunch.possible_common_max) {
      throw Error('Different cited catalogue');
    }
  }
  const firstExact=past.rows[0].shared_with_past_beacon;
  const lastExact=past.rows.at(-1).shared_with_past_beacon;
  const exactScale=Math.cbrt(lastExact/firstExact);
  const first = panel.seven_launches[0].possible_common_max;
  const last = panel.seven_launches.at(-1).confirmed_common_min;
  const minScale = Math.cbrt(last/first);
  if (!(lower<=upper && minScale>maxScale && Math.abs(maxScale-panel.maximum_scale_ratio_on_expanding_vacuum_clock_arm)<1e-10)) {
    throw Error('The registered constant-density comparison changed');
  }
  return {first,last,minScale,maxScale,firstExact,lastExact,exactScale,intervals};
}

export function sevenEchoes() {
  const panels = ['level13','level202-r3000'].map(measuredEchoes);
  const lower = n => (Math.floor(n*1e5)/1e5).toFixed(5);
  const upper = n => (Math.ceil(n*1e6)/1e6).toFixed(6);
  return {title:'Compare shared origins with seven clocked echoes',offCut:true,activeOffsets:[],
    description:'At Levels 13 and 202, compare the central catalogue at each launch with the beacon snapshot it actually cites. Each distinct origin and load report counts once. A second check uses the central catalogue alone. A constant number of origins per proper volume in a fixed shape predicts a minimum length-scale ratio. The same seven timed returns bound that ratio if the hand measures proper time, the beacon freely comoves, the same radial light path returns promptly, and the vacuum expansion rate stays constant.',
    rows:[
      ['Possible first / confirmed last origins, Level 13 / Level 202',panels.map(p=>'≤ '+p.first+' → ≥ '+p.last).join(' / ')],
      ['Shared origins with the cited beacon snapshot',panels.map(p=>p.firstExact+' → '+p.lastExact).join(' / ')],
      ['Scale from the shared counts at fixed density',panels.map(p=>p.exactScale.toFixed(6)).join(' / ')],
      ['Lower bounds using the central record alone',panels.map(p=>'≥ '+lower(p.minScale)).join(' / ')],
      ['99% scale upper bound on the clock branch',panels.map(p=>'≤ '+upper(p.maxScale)).join(' / ')],
    ]};
}

export function calibratedExpansion() {
  // Each control uses the same three acknowledged signs, launch times log(q)
  // and first echo. Reconstruct the later echoes independently of that history.
  const launches=[1,4/3,16/9], chi=1/16;
  const free=launches.map(s=>1/(1/s-2*chi)/s);
  const fixed=(1+1/15)/(1-1/15);
  const affine=free[1]**2/free[0];
  return {title:'Compare the same messages on three clocked controls',offCut:true,activeOffsets:[],
    description:'In a supplied expanding geometry the same three acknowledged signs travel to either a freely comoving or a held reflector. A flat-space receding reflector matches the first two free returns. The third return distinguishes these motion and clock preparations. Values are exponentials of elapsed round-trip proper time in the declared unit.',
    rows:[['Third echo, freely comoving / held',[free[2],fixed].map(x=>x.toFixed(6)).join(' / ')],
          ['Flat receding reflector, third echo forecast',affine.toFixed(6)],
          ['Curvature of three log delays, exponentiated',(free[2]*free[0]/free[1]**2).toFixed(6)]]};
}

export function freeRadarForecast() {
  const panels = ['level13','level202-r3000'].map(name => {
    // These are central hand measurements on the double-duty arm. Express
    // both panels in units of the single-duty phase before comparing rates.
    const echoes = measuredEchoes(name).intervals.map(([s,r]) => [s/2,r/2]);
    const [first,middle,last] = [echoes[0],echoes[3],echoes[6]];
    const h = 0.01;
    const [[z1,w1],[z2,w2]] = [first,middle].map(([s,r]) => [Math.exp(h*s),Math.exp(h*r)]);
    const slope = ((w2-z2)-(w1-z1))/(z2*w2-z1*w1);
    const intercept = w1-z1-slope*z1*w1;
    const z3 = Math.exp(h*last[0]);
    const forecast = Math.log((z3+intercept)/(z3*(1-slope*z3)))/h;
    const duration = last[1]-last[0];
    const error = 0.008273/2;
    const midpoints = [first,middle,last].map(([s,r]) => (s+r)/2);
    const gap = Math.min(midpoints[1]-midpoints[0],midpoints[2]-midpoints[1])-2*error;
    const middleLow = (middle[1]-middle[0])/2-error;
    const endHigh = Math.max(first[1]-first[0],last[1]-last[0])/2+error;
    const excess = endHigh-middleLow;
    function excludesTail(rate) {
      return Math.cosh(rate*gap)*Math.exp(-rate*excess)>endHigh/middleLow &&
        gap*Math.tanh(rate*gap)>excess;
    }
    let lo=0, hi=10000;
    if (!(gap>0 && excess>0 && middleLow>0 && excludesTail(hi/100000))) throw Error('Unresolved free-target clock windows');
    while (hi-lo>1) {
      const mid=Math.floor((lo+hi)/2);
      if (excludesTail(mid/100000)) hi=mid;
      else lo=mid;
    }
    return {forecast,duration,threshold:hi/100000};
  });
  return {title:'Forecast the seventh return without a comoving assumption',offCut:true,activeOffsets:[],
    description:'Use the first and fourth tagged round trips to fix the radial trajectory for an independently supplied curvature rate. Forecast the seventh return from its launch for a target on the same side. The exclusion thresholds also allow a target to cross the observer. Its initial radial velocity is unrestricted. The late comparison assumes prompt signals and a calibrated proper clock. The actual beacon acknowledges a productive contact. All seven readings also allow a constant round trip.',
    rows:[
      ['Trial rate per single-duty phase radian','0.01000'],
      ['Seventh forecast from central readings, Level 13 / Level 202',panels.map(x=>x.forecast.toFixed(6)).join(' / ')],
      ['Seventh duration recorded, Level 13 / Level 202',panels.map(x=>x.duration.toFixed(6)).join(' / ')],
      ['Rates excluded from these thresholds upwards at 99%',panels.map(x=>x.threshold.toFixed(5)).join(' / ')],
    ]};
}

function twoClockBound(record, empiricalGain) {
  const source=record.routes.find(r=>r.slot===0);
  const central=unwrappedPhases(record.hand_clicks[1]).map(x=>x/2);
  const beacon=unwrappedPhases(record.remote_hand_clicks);
  const remoteError=0.008273, centralError=remoteError/2;
  const mid=(a,b)=>(central[a]+central[b])/2;
  const gainLower=empiricalGain ? (mid(6,8)-mid(0,2)-2*centralError)/(beacon[7]-beacon[1]+2*remoteError) : 1;
  const gainUpper=empiricalGain ? (mid(6,8)-mid(0,2)+2*centralError)/(beacon[7]-beacon[1]-2*remoteError) : 1;
  const pairs=[];
  for (let i=0;i<source.challenges.length;i++) {
    for (let j=i+1;j<source.challenges.length;j++) {
      const [s1,h1,r1]=source.challenges[i], [s2,h2,r2]=source.challenges[j];
      // Earliest first and latest last pulse endpoints enclose every allowed
      // pair of reflection events in the named observer's radial chart.
      const ds=central[s2]-central[s1]+2*centralError, dr=central[r2]-central[r1]+2*centralError;
      const x1=(central[r1]-central[s1])/2, x2=(central[r2]-central[s2])/2;
      const remoteLower=gainLower*(beacon[h2]-beacon[h1]-2*remoteError);
      function excluded(h) {
        const half=Math.sinh(h*ds/2)*Math.sinh(h*dr/2)/(Math.cosh(h*x1)*Math.cosh(h*x2));
        return 2*Math.asinh(Math.sqrt(half))/h<remoteLower;
      }
      let lo=0,hi=1000;
      while(!excluded(hi/1e5)) {
        hi*=2;
        if (hi>=1e6) throw Error('Unresolved two-clock window');
      }
      while(hi-lo>1) {
        const trial=Math.floor((lo+hi)/2);
        if (excluded(trial/1e5)) hi=trial;
        else lo=trial;
      }
      pairs.push({first:i+1,last:j+1,rate:hi/1e5});
    }
  }
  const rawStamps=source.challenges.reduce((count,marks)=>count+marks.length,0);
  return {firstLast:pairs.find(p=>p.first===1&&p.last===source.challenges.length).rate,
    tightest:pairs.reduce((a,b)=>a.rate<=b.rate?a:b),gainLower,gainUpper,
    rawStamps,elapsedComparisons:pairs.length};
}

export function twoClockRadar() {
  const nominal=['level13','level202-r3000'].map(name=>twoClockBound(clocks.runs[name],false));
  const early=twoClockBound(clocks.runs['level202-r3000'],true);
  return {title:'Time two reflections on the beacon’s own hand',offCut:true,activeOffsets:[],
    description:'Read seven central sends, seven central returns and seven remote acceptance marks. Compare the elapsed remote clock with the maximum proper time any beacon could accumulate between two prompt reflections. The motion may be supported. The first rate comparison assumes matched proper gains. The last two use an earlier reciprocal midpoint calibration. The native beacon reports on productive contacts.',
    rows:[
      ['Raw local stamps / pairwise elapsed comparisons',early.rawStamps+' / '+early.elapsedComparisons],
      ['Excluded rates from first and last, Level 13 / Level 202',nominal.map(p=>p.firstLast.toFixed(5)).join(' / ')],
      ['Early bracket, remote gain in central units',early.gainLower.toFixed(5)+' to '+early.gainUpper.toFixed(5)],
      ['Tightest earlier-calibrated Level 202 test','echoes '+early.tightest.first+' and '+early.tightest.last+' · rates ≥ '+early.tightest.rate.toFixed(5)],
    ]};
}

export function deSitterClockControls() {
  const control=domains.matched_free_clock_control;
  const records=control.examples.map(({exp_H,received_interval_milliradian_bounds:bounds})=>{
    const [n,d=1]=exp_H.split('/').map(Number);
    const h=Math.log(n/d);
    const round=control.first_central_round_trip, spacing=control.central_emission_spacing;
    const arm=-Math.expm1(-h*round)/2;
    const prediction=h===0?spacing:Math.log((1-arm)/(Math.exp(-h*spacing)-arm))/h;
    const ms=1000*prediction;
    if (!(bounds[0]<=ms && ms<=bounds[1])) throw Error('Independent free-clock forecast differs');
    return bounds[0]===bounds[1]?String(bounds[0]):bounds.join('–');
  });
  const order=domains.causal_types, events=domains.observer_tips;
  return {title:'Send two marks to a free comparison clock',offCut:true,activeOffsets:[],
    description:'The four native histories allow flat and positive-curvature descriptions of the same elapsed readings and marked arrivals. Add a freely comoving emitter and receiver in each supplied description. Match the first central radar duration and emission spacing before predicting the receiver’s second mark. These extra free clocks are calculated controls.',
    rows:[
      ['Native clock intervals / earliest light pairs',domains.elapsed_intervals+' / '+order.first_null],
      ['Named native reporters / all event pairs',events.length+' / '+(order.timelike+order.first_null+order.spacelike)],
      ['First round trip / emission spacing in central radians',control.first_central_round_trip+' / '+control.central_emission_spacing],
      ['Receiver intervals in milliradians, flat / H / 2H',records.join(' / ')],
    ]};
}
