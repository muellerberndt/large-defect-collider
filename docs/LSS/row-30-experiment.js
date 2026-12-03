import {ElectricField, materialTerms, rational, showFraction} from './electric-field.js';

// The six reciprocal seams, donor and three compensators come from the
// authenticated rank-10 birth and the adjoining face in the current electric settlement.
// Stocks, the single-face boundary and analyser are fresh preparations.
export const row30Chart = {
  donor: 1597173463n,
  face: [1597173462n, 1597173417n, 1597173422n, 1597173410n, 1597173457n, 1597173468n],
  references: [1597173460n, 1597173461n, 1597173416n],
  archive: 'ac7fd5a465c7db7dba96cd9bba65faa86b1dd4cee0568c6dfcdf692f71af6317',
};
const {donor,face,references} = row30Chart;
const [red,green,blue] = references;
const rim = face.map((site,i) => [site,face[(i+1)%face.length]]);
const edges = [...rim,[donor,face[0]],[donor,red],[donor,green],[red,blue]];
const sites = [...new Set(edges.flat())];

function checkBudget(kernel,{field,stocks}) {
  for (const site of sites) {
    const flux = field.enclosed([site]);
    if (flux.n !== BigInt(kernel.electric_charge_thirds(stocks.get(site)))*flux.d) {
      throw new Error('Enclosed flux failed the independent local charge check.');
    }
  }
}

function prepare(kernel,stock,x) {
  const field = new ElectricField(edges,[face],[
    [donor,red,rational(-2)],[donor,green,rational(-1)],[red,blue,rational(-1)],
  ]);
  const stocks = new Map(sites.map(site => [site,0]));
  for (const [site,code] of [[donor,6],[red,1],[green,2],[blue,3]]) stocks.set(site,code);
  const arm = {field,stocks};
  checkBudget(kernel,arm);
  const selected = materialTerms(kernel,'repair',6,0).findIndex(term => term.coin===0 && term.right===stock);
  field.compare(kernel,'repair',stocks,donor,face[0],selected);
  for (let i=0; i<x; ++i) field.compare(kernel,'exchange',stocks,...rim[i],0);
  checkBudget(kernel,arm);
  return arm;
}

function release(kernel,arm,waits) {
  for (let t=0; t<waits; ++t) {
    for (const [a,b] of edges) {
      const read = arm.field.compare(kernel,'repair',arm.stocks,a,b,0);
      if (read.term.amplitudeHalves!==2 || read.term.changeThirds!==0 ||
          read.before[0]!==read.term.left || read.before[1]!==read.term.right) {
        throw new Error('The native service changed the settled matter on this preparation.');
      }
    }
    arm.field.step();
    checkBudget(kernel,arm);
  }
}

function readings(arm) {
  return [...edges.map(([a,b]) => showFraction(arm.field.read(a,b))),
          ...[...arm.field.faces.values()].map(f => showFraction(f.magnetic))];
}

function identical(a,b) { return a.every((word,i) => word===b[i]); }

function compare(kernel,stock,waits,reverse) {
  let matched = 0, fieldChanged = 0;
  for (let x=0; x<face.length; ++x) {
    const translated = prepare(kernel,stock,x);
    const bypass = prepare(kernel,stock,(x+1)%face.length);
    const initial = readings(translated);
    for (const arm of [translated,bypass]) release(kernel,arm,waits);
    if (!identical(initial,readings(translated))) ++fieldChanged;
    if (reverse) {
      for (const arm of [translated,bypass]) {
        for (let t=0; t<waits; ++t) arm.field.step(rational(1,3),true);
      }
    }
    for (let i=face.length-2; i>=0; --i) {
      translated.field.compare(kernel,'exchange',translated.stocks,...rim[i],0);
    }
    checkBudget(kernel,translated);
    if (sites.some(site => translated.stocks.get(site)!==bypass.stocks.get(site))) {
      throw new Error('The terminal material placements do not agree.');
    }
    if (identical(readings(translated),readings(bypass))) ++matched;
  }
  return {matched,fieldChanged};
}

// Expose the direct results independently of the player layout for replay QA.
export function measureRow30(kernel) {
  if (kernel.electric_abi_version() !== 1) throw new Error('Missing electric material kernel.');
  return [4,5].map(stock =>
    [[0,false],[1,false],[4,false],[4,true]].map(([t,reverse]) => compare(kernel,stock,t,reverse)));
}

export function runRow30(kernel) {
  const [neutral,charged] = measureRow30(kernel);
  const count = n => n+' of '+face.length;
  function phaseRows(matched) {
    // Real and imaginary parts of (matched/6) exp(2πim/6).
    const values = [[2,0],[1,1],[-1,1]];
    return values.map(([x,y],i) => {
      const real = showFraction(rational(x*matched,12));
      const im = y*matched===0 ? '0' : '√3 × '+showFraction(rational(y*matched,12));
      return [`Spatial setting ${i*60}°`, `Real ${real} · imaginary ${im}`];
    });
  }
  return [
    {title:'Prepare a weak daughter on a Level 202 face',
     description:'The original formation and six enrolled addresses supply the wiring. This replay prepares new stocks, balanced electric links and a controlled translation.',
     rows:[['Donor → receiving home',`${donor} → ${face[0]}`],
           ['Three exterior colour references',references.join(' · ')],
           ['Neutral placements with matching terminal field at release',count(neutral[0].matched)],
           ['Charged placements with matching terminal field at release',count(charged[0].matched)]]},
    {title:'Read three neutral spatial phases',
     description:'Five booked exchanges shift the stock one position. These are predicted quadratures of a supplied coherent translation-versus-bypass analyser after four free face steps. The material remains at its original placement during every free wait.',
     rows:phaseRows(neutral[2].matched)},
    {title:'Compare the charged field paths',
     description:'For each of six starts, translation and bypass finish at identical material placements. The engine compares every final seam reading and the face magnetic reading.',
     rows:[['Matching field words at release',count(charged[0].matched)],
           ['Matching field words after one free step',count(charged[1].matched)],
           ['Matching field words after four free steps',count(charged[2].matched)],
           ['Initial placements with a changing field after four steps',count(charged[2].fieldChanged)]]},
    {title:'Reverse the field before the phase read',
     description:'Four inverse steps undo the field evolution on both arms before the terminal translation. The fringe prediction assumes coherent paths with no intermediate copies of the outcomes and no extra phase on the field update.',
     rows:[['Matching field words after reversal',count(charged[3].matched)],
           ...phaseRows(charged[3].matched)]},
    {title:'Test the matter-wave interpretation',
     description:'Ordinary settled contacts give the same material phase at all three neutral settings. A field step counts the registered update and the cyclic shift counts enrolled sites. Physical elapsed time, wavelength and the source’s rest frequency remain open.',
     rows:[['Neutral relative phase per free wait','0 modulo 2π at each setting'],
           ['Face step parameter','⅓ in the registered rational field update'],
           ['OpenWave Row 30','Matter dispersion unresolved']]},
  ];
}
