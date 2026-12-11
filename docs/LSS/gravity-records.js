// Separate source constructions, outside the selected camera.
import {levelOneEdges, beaconMarks, clockTick, nonplanarPlacement, covers} from './data/gravity-record-inputs.js';

export function fieldEnergyStage(settled) {
  const owners = Array.from({length:80}, (_,i)=>i);
  const neighbours = new Map(owners.map(i=>[i,[]]));
  for (const [a,b] of levelOneEdges) {
    neighbours.get(a).push(b);
    neighbours.get(b).push(a);
  }
  // The gauge pin fixes potential zero. It has zero charge and its Gauss law is checked.
  const chart = {owners, neighbours, seams:levelOneEdges, faces:[], rim:new Set([79])};
  function read(a,b) {
    const stocks = new Map([[a,1],[b,1],[47,1],[40,-3]]);
    const field = settled(chart,[...stocks]);
    if (owners.some(i=>Math.abs(field.enclosed([i])-(stocks.get(i)??0))>1e-9)) throw Error('Level 1 Gauss mismatch');
    return {energy:field.E.reduce((s,e)=>s+e*e/18,0), voltage:field.phi(1)-field.phi(64)};
  }
  const same=(read(0,1).energy+read(66,64).energy)/2;
  const opposite=(read(0,64).energy+read(66,1).energy)/2;
  const ordinary=(read(0,56).voltage-read(66,56).voltage)/18;
  if (Math.abs(same-opposite-ordinary)>1e-10) throw Error('Ordinary voltage missed the held energy');
  return {title:'Weigh two neutral correlations',offCut:true,activeOffsets:[],
    description:'On a separate complete Level 1 sphere, two positive stocks move between four sites. Change which placements occur together. Each stock distribution, each neighbouring stock-pair distribution and every mean seam flux stay fixed. Parking the second stock at observer 56 calibrates how much ordinary electric energy the new pairing costs.',
    rows:[['Same / opposite pairing, field energy',same.toFixed(6)+' / '+opposite.toFixed(6)],
          ['Held difference', (same-opposite).toFixed(6)],['Predicted by ordinary voltage',ordinary.toFixed(6)],
          ['Residual after electric subtraction','0 field units (exact rational check)']]};
}

export function clockMassStage() {
  function read({forward,reverse}) {
    function rate(r) { return (r.emitted_bins[1]-r.emitted_bins[0])/(r.received_bins[1]-r.received_bins[0]); }
    const z=(rate(forward)+1/rate(reverse))/2;
    const sineA=Math.sin(reverse.receiver_bearing_radians);
    const q=z*Math.sin(forward.receiver_bearing_radians)/sineA;
    const u=(1-z*z)/(2*(1-q*z*z));
    const impact=sineA/Math.sqrt(1-2*u);
    // Outer radial turn. The substitution x=rho+t² regularizes both time integrals.
    let low=impact/Math.sqrt(3), high=1;
    for(let i=0;i<55;i++) {
      const r=(low+high)/2;
      if(r**3-impact**2*(r-2*u)>0) high=r; else low=r;
    }
    const rho=(low+high)/2;
    function leg(end) {
      const n=512, step=Math.sqrt(end-rho)/n;
      let sum=0;
      for(let i=0;i<n;i++) {
        const x=rho+((i+0.5)*step)**2;
        sum+=2*x**1.5/((1-2*u/x)*Math.sqrt(x*x+rho*x+rho*rho-impact**2));
      }
      return step*sum;
    }
    const echo=clockTick*(reverse.received_bins[0]-forward.emitted_bins[0]+z*(forward.received_bins[0]-reverse.emitted_bins[0]));
    return u*echo/(2*Math.sqrt(1-2*u)*(leg(1)+leg(1/q)));
  }
  const {blank,ordinary,held}=Object.fromEntries(Object.entries(beaconMarks).map(([name,b])=>[name,read(b)]));
  return {title:'Weigh a source with two clocks',offCut:true,activeOffsets:[],
    description:'Two stationary observers in the separate spherical-dust comparison exchange light in both directions. Their clock stamps and the angle at each receiver give the mass length on its static spherical exterior. The replay receives no radius or source mass.',
    rows:[['Blank / ordinary / held, mass length',[blank,ordinary,held].map(x=>x.toFixed(5)).join(' / ')],
          ['Held / ordinary', (held/ordinary).toFixed(4)],['Prediction from the counted source','19/11'],
          ['Reciprocal Seam exterior calibration','Open']]};
}

export function transverseClockStage() {
  const points=nonplanarPlacement;
  const reach=points.map(()=>points.map(()=>false));
  for(const [i,j] of covers) reach[i][j]=true;
  for(let k=0;k<points.length;k++) for(let i=0;i<points.length;i++) for(let j=0;j<points.length;j++) {
    reach[i][j] ||= reach[i][k] && reach[k][j];
  }
  let total=0, timelike=0;
  for(let i=0;i<points.length;i++) for(let j=i+1;j<points.length;j++) {
    const [dt,dx,dy,dz]=points[j].map((x,n)=>x-points[i][n]);
    const interval=dt*dt-dx*dx-dy*dy-dz*dz;
    if(interval===0 || reach[i][j] !== (interval>0&&dt>0) || reach[j][i] !== (interval>0&&dt<0)) {
      throw Error('The tested continuum placement disagrees with a journal comparison');
    }
    total++;
    if(interval>0)timelike++;
  }
  const depth=Math.max(...points.map(p=>p[3]));
  function factor(z,k) {
    const w=z*(1-z*(z-1)/(depth*(depth-1)));
    return 1+k*w*w/(1+w*w);
  }
  const rates=[-1/16,0,1/16].map(k=>{
    if(points.some(p=>factor(p[3],k)!==1)) throw Error('An existing clock changed');
    return (1/factor(1,k)).toFixed(5);
  });
  return {title:'Compare three transverse clock predictions',offCut:true,activeOffsets:[],
    description:'This Level 202 interval admits a continuum placement with stations at two different depths. Three positive conformal factors preserve its causal order and the existing stationary clock rates. A new supported receiver one radar unit from the central plane would distinguish the three predictions.',
    rows:[['Comparable / incomparable pairs',timelike+' / '+(total-timelike)],
          ['Predicted received / emitted frequency',rates.join(' / ')],['New clock reading','Prospective']]};
}

// Proper timestamp gaps and moving-reflector echo intervals from the two
// spherical controls in reciprocal_seam/openwave/row_26/mass_gravity.
// All numbers are recorded bins. Each arm has its own zero on each clock.
export function fourSourceClocks() {
  const samples = [[290114939,394995824], [238282259,339363371],
                   [266903144,369826515], [291525679,396537094]];
  const squaredPeriod = ([first,last]) => ((last-first)/100000000)**2;
  const [finish,one,two,three] = samples.map(squaredPeriod);
  const cross = (finish-two)*(one-three)/((finish-three)*(one-two));
  const d = one-finish, e = two-finish;
  const forecast = finish+d*e/(e-32*(d-e));
  const wrong = squaredPeriod([288701578,393452953]);
  return {title:'Predict a fourth clock reading', offCut:true, activeOffsets:[],
    description:'Two clocks on a separate static spherical control read each starting preparation and their common finish. The three source-work differences predict a cross ratio of −32 if they couple equally to gravity. Use three recorded ratios to predict the fourth. Reversing the last energy change gives a distinguishable signal.',
    rows:[['Cross ratio of four squared periods',cross.toFixed(3).replace('-', '−')],
          ['Fourth squared period, forecast / measured',[forecast,three].map(x=>x.toFixed(6)).join(' / ')],
          ['Fourth squared period, reversed source',wrong.toFixed(6)]]};
}

// Each row stores the four radial reception intervals and, at the common
// finish, an oblique ray's bearing at B and its reciprocal bearing at A.
// Source: row_26/mass_gravity/two-nulls.json. Emissions span 10^8 ticks.
export function balancedClockWeights() {
  const records = [
    {gaps:[104880885,101081112,102923371,105011415], atB:0.4523787277, atA:0.9854645925},
    {gaps:[104880884,101081112,102923372,105011415], atB:0.7492085886, atA:1.0467861833},
  ];
  const rows = records.map(({gaps,atB,atA},i)=>{
    const periods = gaps.map(g=>(g/1e8)**2);
    const q = Math.sin(atB)/(Math.sqrt(periods[0])*Math.sin(atA));
    const [finish,one,two,three] = periods.map(x=>(x-1)/(2*(x-q)));
    const meanA = ((finish-two)+16*(finish-three))/17;
    const meanB = ((finish-one)+33*(finish-three))/34;
    const show = x=>Number(x.toFixed(6)).toFixed(6).replace('-', '−');
    return ['Arrangement '+(i+1), [q,meanA,meanB].map(show).join(' / ')];
  });
  return {title:'Weigh two balanced mixtures with a ray', offCut:true, activeOffsets:[],
    description:'Two spherical controls have identical theoretical period ratios and radial fall speeds. The direction of one oblique ray distinguishes their station placements. Each line shows the radius ratio from the two bearings and the two mean mass changes divided by the inner radius. Both material mixtures have zero mean work. The second arrangement resolves a positive mass change in both.',
    rows};
}

export function dropEchoStage() {
  // Stationary received gap, then emitted and received gaps for the moving
  // reflection. The last pair in each arm belongs to the altered-potential run.
  const gaps = [[102247472,18786187,12303545,18231027,12609983],
                [104118720,20181798,11389777,19380638,11750229]];
  function echoSpeed(emit,receive) { return (emit-receive)/(emit+receive); }
  const rows = gaps.map(([stationary,emit,receive,alteredEmit,alteredReceive],i)=>{
    const forecast = Math.sqrt(1-(100000000/stationary)**2);
    return [i===0?'Ordinary source':'Held source',
      [forecast,echoSpeed(emit,receive),echoSpeed(alteredEmit,alteredReceive)].map(x=>x.toFixed(4)).join(' / ')];
  });
  return {title:'Predict a fall from two clocks', offCut:true, activeOffsets:[],
    description:'On the spherical-dust control, compare the clock forecast with a moving echo from a falling reflector. Each line shows predicted speed, measured speed, and the measured speed with an altered probe potential, all in units of light speed. Masses 1 and 3 give the same echo on the common metric. The finite reflection window contributes at most 0.000062 to the crossing-speed error here.',
    rows};
}


// Reciprocal Seam's two frozen predictor-error panels from retained-records.json.
// The endpoints reweight the same 132 allowed openings by opposite normalized tangents.
export function reconstructionChargeStage() {
  const unique = 256, ambiguous = 400;
  const joint = unique + 2 * ambiguous;
  const minusErrors = 51, plusErrors = 49, openings = 132;
  const slope = (plusErrors - minusErrors) / (2 * openings);
  return {
    title: 'Predict the charge at a boundary', offCut: true, activeOffsets: [],
    description: 'Observer 1597173349 checks the charge guessed from seven neighbours’ records. A unique completion identifies it. Two equally likely completions require a fair guess. The change in errors predicts the signed modular charge. Keeping the first exterior birth sign accounts for the whole charge.',
    rows: [
      ['Ordinary joint reports', String(joint)],
      ['Ordinary best error', (ambiguous / joint).toFixed(6)],
      ['Wrong guesses per 132, opposite reweightings', minusErrors + ' and ' + plusErrors],
      ['Signed modular source in bits per variation', (-2 * slope).toFixed(8)],
      ['Proper area at fixed proper volume', 'Open on Reciprocal Seam'],
    ],
  };
}

// Same-service traveller/home post counts in the two native clock journeys.
// The spherical-dust control assigns one mass unit per coincident-post frequency.
export function recoveryFallStage() {
  const journeys = [[12, 10, 3, 8], [9, 11, 7, 6]];
  const rows = journeys.map(([n00, n01, n10, n11], index) => {
    const count = n00 + n01 + n10 + n11;
    const ordinaryWrong = count - (n10 + n11) - (n01 + n11);
    const heldWrong = n00 + n11;
    const extra = (heldWrong - ordinaryWrong) / (2 * count);
    if (Math.abs(extra - n11 / count) > 1e-15) throw Error('Recovery and coincidence counts disagree');
    const acceleration = [3, 6, 12].map(r => (-extra / (4 * r * r)).toFixed(7).replace('-', '−'));
    return ['Journey ' + (index + 1) + ', error counts ' + ordinaryWrong + ' → ' + heldWrong,
            'Extra mass ' + n11 + '/' + count + ', extra fall ' + acceleration.join(' / ')];
  });
  return {
    title: 'Predict extra fall from two clocks', offCut: true, activeOffsets: [],
    description: 'In the spherical-dust control the ordinary decoder predicts the opposite of the home bit. The two arms keep the individual clock rates equal. Their error difference predicts added fall at release radii 3, 6 and 12 in the supplied spherical geometry. Two probe masses and two proper-time intervals satisfy the release bounds.',
    rows,
  };
}
