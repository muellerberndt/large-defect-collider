// The mounted journal prefix and simulated clock-count receipts identify the same seven challenges.
import measured from './data/consensus-volume.json' with {type:'json'};
import clocks from './data/comoving-echo.json' with {type:'json'};
import overlaps from './data/consensus-overlap.json' with {type:'json'};

function measuredEchoes(name) {
  const panel = measured.panels[name], clock = clocks.runs[name];
  if (panel.manifest_sha256!==clock.manifest_sha256 || panel.receiver!==clock.receiver) throw Error('Different clock and journal sources');
  const route = clock.routes.find(r=>r.slot===panel.slot);
  if (panel.beacon!==route.beacon || panel.seven_launches.length!==7) throw Error('Unmatched beacon');
  const phase = [];
  for (const [x,y] of clock.hand_clicks[1]) {
    let angle = Math.atan2(y/clocks.clock_trials_per_quadrature-1/6,x/clocks.clock_trials_per_quadrature-1/6);
    if (phase.length) {
      const last = phase.at(-1);
      angle -= 2*Math.PI*Math.round((angle-last)/(2*Math.PI));
      if (!(angle>last && angle<last+Math.PI)) throw Error('Ambiguous clock phase');
    }
    phase.push(angle);
  }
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
  return {first,last,minScale,maxScale,firstExact,lastExact,exactScale};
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
