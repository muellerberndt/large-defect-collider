import {materialTerms} from './electric-field.js';

// Level 2 stock tomography and port-zero clock counts from stress/strain/spectroscopy.json.
// SHA-256: 47bd8f276ede67508a0bd5d1353c3f79fc9855e743c9a1cfd15ab4dfe66227d7
const counts = {
  intact: {
    start:[8385898,16777216,8390058], end:[8387537,16403141,5907984],
    hand:[[[5136654,3423658],[4669114,4332119]],[[4687615,4311621],[2311316,5169030]]],
  },
  left: {
    start:[8393074,16777216,8388532], end:[13894881,2100065,7699800],
    hand:[[[5137344,3423242],[4672025,4331133]],[[4685077,4314531],[2313808,5170064]]],
  },
  right: {
    start:[8387343,16777216,8391492], end:[2882222,2095312,7703476],
    hand:[[[5130903,3425428],[4668294,4330659]],[[4683225,4308992],[2309064,5165893]]],
  },
  symmetric: {
    start:[8387948,16777216,8391531], end:[8384981,16402379,5907441],
    hand:[[[5133785,3423489],[4666072,4332452]],[[4682843,4311170],[2310661,5165737]]],
  },
};
const shots = 2**24;
const epsilon = Math.sqrt(Math.log(2*14*4*3/.01)/(2*shots));
const portGaps = [(5-Math.sqrt(5))/2,(5+Math.sqrt(5))/2];
const portGain = 1/(4*Math.sqrt(3));

function interval(bank) {
  const times = portGaps.map((gap,i) => {
    const angles = bank.hand.map(epoch => {
      const [x,y] = epoch[i].map(n => n/shots-1/6);
      return Math.atan2(y,x);
    });
    const step = angles[1]-angles[0];
    const error = 2*Math.asin(Math.SQRT2*epsilon/portGain);
    if (!(step>error && step+error<Math.PI)) throw Error('Unresolved port clock phase.');
    return [(step-error)/gap,(step+error)/gap];
  });
  const tLo = Math.max(...times.map(t => t[0]));
  const tHi = Math.min(...times.map(t => t[1]));
  if (!(tLo<tHi && 10*tHi<Math.PI)) throw Error('Port clocks disagree or a frequency alias remains.');

  const target = [0,1,0];
  const prepError = Math.hypot(...bank.start.map((n,i) => Math.abs(2*n/shots-1-target[i])+2*epsilon));
  const [x,y,z] = bank.end.map(n => 2*n/shots-1);
  const sin = Math.hypot(x,z);
  const angle = Math.atan2(sin,y);
  const angleError = Math.asin(2*Math.sqrt(3)*epsilon+prepError);
  const freq = [(angle-angleError)/tHi,(angle+angleError)/tLo];
  const tau = 2*epsilon+prepError;
  const sinRange = [sin-Math.SQRT2*tau,sin+Math.SQRT2*tau];
  if (!(angle>angleError && angle+angleError<Math.PI && sinRange[0]>0)) {
    throw Error('The dimer turn is unresolved.');
  }
  function axis(component) {
    const values = [];
    for (const q of [-component-tau,-component+tau]) {
      for (const f of freq) for (const s of sinRange) values.push(q*f/s);
    }
    return [Math.min(...values),Math.max(...values)];
  }
  return {freq, exchange:axis(z), detuning:axis(x)};
}

function display(range) {
  const outward = [Math.floor(range[0]*100)/100,Math.ceil(range[1]*100)/100];
  return outward.map(v => v.toFixed(2).replace('-','−')).join(' to ');
}

export function dimerSpectroscopy(kernel,camera) {
  const cells = new Map(camera.cells.map(c => [c.offset,c]));
  if (camera.run!=='level2' || camera.release!=='20261203-electric-seams-v1') {
    throw Error('Different dimer spectroscopy release.');
  }
  for (const [a,b] of [[82,94],[82,83],[94,89]]) {
    const one = cells.get(a)?.neighbors.find(p => p.offset===b && p.enrolled && p.verified);
    const two = cells.get(b)?.neighbors.find(p => p.offset===a && p.enrolled && p.verified);
    if (!one || !two || one.reverse_slot!==two.slot || two.reverse_slot!==one.slot ||
        one.service_rank!==two.service_rank) throw Error('Unverified dimer spectroscopy contact.');
  }
  for (const [a,b] of [[0,4],[4,0]]) {
    const terms = materialTerms(kernel,'exchange',a,b);
    if (terms.length!==1 || terms[0].left!==b || terms[0].right!==a ||
        terms[0].amplitudeHalves!==2 || terms[0].changeThirds!==0) {
      throw Error('The native neutral exchange calibration changed.');
    }
  }
  const {intact,left,right,symmetric} = Object.fromEntries(
    Object.entries(counts).map(([name,bank]) => [name,interval(bank)])
  );
  return {
    title:'Measure the exchange frequency against a separate clock',
    activeOffsets:[82,94,83,89],
    description:'At the 82–94 pair, compare how the empty place moves with two clock hands at observer 94. Removing a neighbouring load contact on one side speeds up the oscillation. Switching sides reverses which end costs more energy. Removing one contact on each side restores the original frequency. The three stock readings distinguish this energy imbalance from a stronger exchange.',
    rows:[
      ['Frequency, intact / both contacts removed',display(intact.freq)+' / '+display(symmetric.freq)],
      ['Frequency, left contact removed',display(left.freq)],
      ['Exchange strength, left contact removed',display(left.exchange)],
      ['Left–right energy imbalance, left / right contact removed',display(left.detuning)+' / '+display(right.detuning)],
      ['Intervals','99% simultaneous coverage for the simulated preparation and clock counts'],
      ['Proper length change','Unmeasured in these contact settings'],
    ],
  };
}
