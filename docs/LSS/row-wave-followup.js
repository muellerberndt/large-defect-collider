import {sha256} from './digest.js';

const receipts = {
  'compensated-reference': '363877830c096292c60cd4130134feb77adffd5295bb61d9dda59ccf237d574d',
  'weak-pair-transport': '1bd59da316f92e5665b90a7fc902785190e1dececd2f459b4ff07f9e843d5326',
  'active-face': 'fd186bb289ba7d616393a8ec98f869431b0460a732534cf64ccc4f3dff3f5c90',
};

async function readReceipt(name, {base, signal}) {
  const response = await fetch(new URL('openwave-wave/' + name + '.json', base), {signal});
  if (!response.ok) throw Error('The follow-up measurement record is unavailable.');
  const bytes = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await sha256(bytes)), b => b.toString(16).padStart(2, '0')).join('');
  if (digest !== receipts[name]) throw Error('The follow-up measurement record differs from its verified source.');
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function row9Followup(options) {
  const record = await readReceipt('compensated-reference', options);
  const offsets = record.source_partner_receiver;
  const controls = Object.values(record.coherent_controls);
  return [
    {title:'Check the energy detector against an applied phase', activeOffsets:offsets,
      description:'This archived coherent simulation uses fresh copies of the matched birth and booked delivery. The connected detector reads both products and their electric links.',
      rows:[['Opposite X readings at 0, π/2 and π',controls.map(c => c.joint_X_opposite).join(' · ')],
        ['Same setting with the links unread',controls.map(c => c.unread_link_X_opposite).join(' · ')]]},
    {title:'Can the compensated reading distinguish a light daughter?', activeOffsets:offsets,
      description:'The comparison includes a native-stock reference that supplies compensating charge. Both candidate energies give identical probabilities at the same parent energy. The independent gap in the last record is a supplied sensitivity control.',
      rows:[['Matched predictions from the two energy assignments',String(record.two_dictionary_comparisons)],
        ['Largest probability difference',String(record.maximum_probability_difference)],
        ['Independent reference control at π',Object.values(record.fixed_independent_zero_gap_reference_X_opposite_at_pi).map(x => x.toPrecision(6)).join(' · ')]]},
  ];
}

export async function row30Followup(options) {
  const [active, phase] = await Promise.all([
    readReceipt('active-face', options), readReceipt('weak-pair-transport', options),
  ]);
  const source = phase.panels.find(panel => panel.lags.length > 0);
  const last = source.lags.at(-1);
  return [
    {title:'Test an active face before settlement', activeOffsets:active.face,
      description:'This exact replay covers every fresh sharp load pattern and complete order on the enrolled rim. The first pass can register births. The repeat uses the reversed order.',
      rows:[['Total patterns and orders',(active.inputCount * active.orders).toLocaleString('en-US')],
        ['First passes with a strict birth',active.census.active.toLocaleString('en-US')],
        ['Second passes with material change',String(active.census.secondSweepChanged)]]},
    {title:'Read the birth phase across the electric face', activeOffsets:active.face,
      description:'In a fresh coherent simulation, an added source projection makes the two material outputs identical. A transported whole-face interference measurement distinguishes the two launch phases in the heralded ensemble.',
      rows:[['Source projection herald for each phase',source.cases.map(c => c.eraser_herald_probability).join(' · ')],
        ['Whole-face X+ probability after the herald',source.cases.map(c => c.conditional_whole_face_X_plus).join(' · ')],
        ['Last lag · one distant seam phase contrast',last.lag + ' · ' + last.one_remote_seam_phase_contrast],
        ['Last lag · whole-face phase contrast',last.lag + ' · ' + last.transported_whole_face_phase_contrast]]},
  ];
}
