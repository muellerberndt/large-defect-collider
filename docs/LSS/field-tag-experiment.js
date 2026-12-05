import {ElectricField, materialTerms, rational, showFraction} from './electric-field.js';

// One enrolled face of the rank-10 Level 202 birth and a seventh reference port.
const face = [1597173416, 1597173419, 1597173417, 1597173462, 1597173463, 1597173460];
const donor = face[4], target = face[3], extraReference = 1597173461;
const receiver = [face[1], face[2]];
const links = face.map((a, i) => [a, face[(i + 1) % face.length]]);
links.push([donor, extraReference]);

function prepare(kernel, blank, output) {
  const field = new ElectricField(links, [face], [
    [face[5], donor, rational(2)], [extraReference, donor, rational(1)], [face[0], face[5], rational(1)],
  ]);
  const stocks = new Map([...face, extraReference].map(a => [BigInt(a), 0]));
  [face[0], face[5], extraReference].forEach((a, i) => stocks.set(BigInt(a), i + 1));
  stocks.set(BigInt(donor), blank ? 5 : 6);
  const terms = materialTerms(kernel, 'repair', stocks.get(BigInt(donor)), 0);
  const branch = terms.findIndex(term => term.right === output);
  if (branch < 0) throw new Error('The registered birth outcome is unavailable.');
  field.compare(kernel, 'repair', stocks, donor, target, branch);
  return {field, stocks};
}

function subtract(a, b) {
  return rational(a.n * b.d - b.n * a.d, a.d * b.d);
}

function nextStep(kernel, arm) {
  for (const [a, b] of links) {
    const {term, before} = arm.field.compare(kernel, 'repair', arm.stocks, a, b, 0);
    if (term.left !== before[0] || term.right !== before[1] || term.changeThirds !== 0)
      throw new Error('The registered undriven matter preparation failed its quiet control.');
  }
  arm.field.step(rational(1, 3));
}

export function runFieldTag(kernel) {
  const blank = prepare(kernel, true, 0);
  const neutral = prepare(kernel, false, 4);
  const charged = prepare(kernel, false, 5);
  const frames = [{
    title: 'Compare three preparations',
    description: 'The same enrolled Level 202 face is used for each fresh preparation. In two arms the donor double meets a vacancy. The donor’s sharp weak reading identifies which daughter the target received. A lower weak donor beside a vacancy supplies the quiet comparison.',
    rows: [['Birth seam', donor + ' → ' + target], ['Distant receiver seam', receiver.join(' → ')],
           ['Target in the quiet comparison', 'Vacant, charge 0'], ['Target in the neutral branch', 'Occupied, charge 0'],
           ['Target in the charged branch', 'Occupied, charge −e']],
  }];
  for (let step = 0; step <= 6; step++) {
    const reference = blank.field.read(...receiver);
    const neutralContrast = subtract(neutral.field.read(...receiver), reference);
    const chargedContrast = subtract(charged.field.read(...receiver), reference);
    const sameLinks = links.filter(([a,b]) => subtract(neutral.field.read(a,b), blank.field.read(a,b)).n === 0n).length;
    for (const arm of [blank, neutral, charged]) {
      for (const [a, stock] of arm.stocks) {
        if (subtract(arm.field.enclosed([a]), rational(kernel.electric_charge_thirds(stock))).n !== 0n)
          throw new Error('A material charge and its enclosing flux disagree.');
      }
      if (receiver.some(a => arm.stocks.get(BigInt(a)) !== 0))
        throw new Error('The distant material receiver registered an unexpected stock.');
    }
    frames.push({
      title: step === 0 ? 'Read at face step 0, after the birth' : 'Read after face step ' + step,
      description: 'The endpoints compare outward electric flux relative to the vacant-target preparation. Both distant material ports are checked separately. Each face step is a simulator update.',
      rows: [['Neutral minus vacancy, distant flux (e/3)', showFraction(neutralContrast)],
             ['Charged minus vacancy, distant flux (e/3)', showFraction(chargedContrast)],
             ['Equal neutral and vacant-target seam readings', sameLinks + ' of ' + links.length],
             ['Material at the distant receiver', 'Both ports vacant in all three preparations']],
    });
    if (step < 6) for (const arm of [blank, neutral, charged]) nextStep(kernel, arm);
  }
  return frames;
}
