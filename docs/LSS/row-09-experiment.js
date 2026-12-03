import {ElectricField, materialTerms} from './electric-field.js';

const vacant = 0, upper = 4, lower = 5, double = 6;
const source = 1569394661n, partner = 1569394682n, receiver = 1569394663n;
const stockNames = ['vacancy', 'red', 'green', 'blue', 'neutral upper', 'charged lower', 'charged double'];
const charge = [0, 1, 1, 1, 0, -3, -3];

function receiverPanel(kernel, birth, nextContact) {
  const outcomes = new Map();
  const branches = materialTerms(kernel, birth, double, vacant);
  for (const [branch, term] of branches.entries()) {
    const field = new ElectricField([[source, partner], [source, receiver]]);
    const stocks = new Map([[source, double], [partner, vacant], [receiver, vacant]]);
    field.compare(kernel, birth, stocks, source, partner, branch);
    // On a vacancy beside a single, and on the withheld-source exchange,
    // each registered onward operation has exactly one term.
    if (materialTerms(kernel, nextContact, stocks.get(source), vacant).length !== 1)
      throw new Error('The registered onward comparison has changed.');
    const read = field.compare(kernel, nextContact, stocks, source, receiver, 0);
    const code = stocks.get(receiver);
    if (read.peer.d !== 1n || read.peer.n !== BigInt(charge[code]))
      throw new Error('Receiver charge and electric transfer disagree.');
    const quarterShots = term.amplitudeHalves ** 2;
    outcomes.set(code, (outcomes.get(code) ?? 0) + quarterShots);
  }
  if ([...outcomes.values()].reduce((total, n) => total + n, 0) !== 4)
    throw new Error('Incomplete birth cohort.');
  return [...outcomes.entries()].sort(([a], [b]) => a - b).map(([code, quarters]) => [
    stockNames[code], String(quarters * 25) + '% · receiver flux change ' + charge[code] + ' thirds of e'
  ]);
}

function fixedPopulationColumns(kernel) {
  let quiet = 0, checked = 0;
  const count = (a, b, target) => [a, b].filter(x => x === target || x === double).length;
  for (let a = 0; a < 7; a++) {
    for (let b = 0; b < 7; b++) {
      for (const operation of ['repair', 'exchange']) {
        const terms = materialTerms(kernel, operation, a, b);
        for (const t of terms) {
          if ([upper, lower].some(c => count(a, b, c) !== count(t.left, t.right, c)))
            throw new Error('The upper or lower population changed.');
        }
        if (operation === 'repair' && (a === upper || b === upper)) {
          if (terms.length !== 1 || terms[0].left !== a || terms[0].right !== b ||
              terms[0].amplitudeHalves !== 2 || terms[0].changeThirds !== 0)
            throw new Error('The existing upper-component release rule has changed.');
          quiet++;
        }
        checked++;
      }
    }
  }
  return {quiet, checked};
}

export function runRow9(kernel) {
  const support = fixedPopulationColumns(kernel);
  return [
    {
      title: 'Read the witnessed birth',
      description: 'Saved Level 2 electric settlement, seed 2026120113, sharp shot zero. The 320 observers recorded 20 strict births. A reciprocal load read distinguishes an occupied neutral from a vacancy.',
      rows: [
        ['Observer 122', 'Load 2 → 1 · charge −e → 0'],
        ['Partner 125', 'Load 0 → 1 · charge 0 → −e'],
        ['Receiver 123 before booking', 'Load 0 · charge 0'],
        ['Booked 122–123 exchange and inverse', '0 thirds of e on both electric reads'],
        ['Later ordinary contacts at all neutral birth sites', '19 quiet comparisons']
      ]
    },
    {
      title: 'Allow an ordinary onward contact',
      description: 'Fresh simulation on the witnessed Level 202 wiring. A double at 1569394661 repairs against its vacant neighbour 1569394682. Receiver 1569394663 is prepared vacant for this comparison. All four birth terms contribute.',
      rows: receiverPanel(kernel, 'repair', 'repair')
    },
    {
      title: 'Book the exchange to the receiver',
      description: 'Use the same birth preparation, then allow a full exchange to the third receiver. The recorded material and flux distinguish a neutral arrival from the charged partner.',
      rows: receiverPanel(kernel, 'repair', 'exchange')
    },
    {
      title: 'Withhold the source repair',
      description: 'Keep the outward exchange and skip the forming contact. Compare the receiver’s load to the two booked daughter outcomes.',
      rows: receiverPanel(kernel, 'withhold', 'exchange')
    },
    {
      title: 'Check what the energy reading fixes',
      description: 'Count each double as one upper and one lower. Every tested ordinary repair and full exchange preserves both global counts. At a fixed parent energy contribution, the two example assignments give identical total contributions along these histories.',
      rows: [
        ['Repair and exchange columns checked in the collider', String(support.checked)],
        ['Ordinary inputs holding the upper component', String(support.quiet)],
        ['Parent 1, vacuum 0 · assignment A', 'Neutral 0.001 · charged 0.999'],
        ['Parent 1, vacuum 0 · assignment B', 'Neutral 0.5 · charged 0.5'],
        ['Row 9', 'Occupied neutral production measured. Light rest energy and a physical decay release remain open.']
      ]
    }
  ];
}
