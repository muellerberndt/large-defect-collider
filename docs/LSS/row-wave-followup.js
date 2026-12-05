import {sha256} from './digest.js';

const receipts = {
  'compensated-reference': '363877830c096292c60cd4130134feb77adffd5295bb61d9dda59ccf237d574d',
  'weak-pair-transport': '1bd59da316f92e5665b90a7fc902785190e1dececd2f459b4ff07f9e843d5326',
  'active-face': 'fd186bb289ba7d616393a8ec98f869431b0460a732534cf64ccc4f3dff3f5c90',
  'r7904-receivers': '73927f484dd7a9ebcba48817733b0e816780d0e95c68b353bdbd6dc669f59b09',
  'field-source-threshold': '8449298753e97770d27c24edf4e354d58ce3b1c23319038be66aa397cef7bc98',
  'cycle-phase-control': '724109451c8d1df6a697da8f1f148cadaaa4a4d4e621f190201904f0619381d0',
  'daughter-chamber': '548280121189520f400c0554df721a3897e433af3460fa4a077ce730a21c1a77',
  'ordinary-spectrum': '400b027e2f467afd778eb02168491fc6a4a2736bdc1addf254ef802055a3880c',
  'sharp-material-disturbance': '2689930da16da12a346498031d873b10092b3d420a5f731d636091ee74f86925',
  'collective-response': 'e8cc55eb349a435b855d7de57201b4673babcfdd3a0dc1abb8804a8ed9de2ee2',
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
  const [record, wider, field, chamber] = await Promise.all([
    readReceipt('compensated-reference', options), readReceipt('r7904-receivers', options),
    readReceipt('field-source-threshold', options), readReceipt('daughter-chamber', options),
  ]);
  const offsets = record.source_partner_receiver;
  const controls = Object.values(record.coherent_controls);
  const ratioAt = vacancies => chamber.six_upper_bath_settings.find(s => s.vacancies===vacancies)
    .upper_fraction_99pct_interval.map(f => (100*f).toFixed(2)+'%').join('–');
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
    {title:'Read the neutral in the larger Level 202 run', offCut:true,
      description:'These counts come from three neighborhoods in the radius-7,904 archive. Their owners have other native addresses and lie outside the cut drawn on the screen pane.',
      rows:wider.apertures.map(a => ['Center '+a.center, (a.births===1?'1 birth':a.births+' births')+' · '+(a.laterPairedQuiet===1?'1 later quiet contact':a.laterPairedQuiet+' later quiet contacts')+' read at both ends'])},
    {title:'Can a circulating field supply a neutral creation threshold?', activeOffsets:field.matched_source_offsets,
      description:'Fresh matched preparations compare a vacuum, an occupied neutral and a double-loaded probe. The field-energy read responds to the current during the probe stroke.',
      rows:[['Energy units initially in each field-only preparation',field.arms.map(a=>a.field_only_energy).join(' · ')],
        ['Material created by the field alone',field.arms.map(a=>a.field_only_created_material).join(' · ')],
        ['Mean probe work on the vacant receiver',field.arms.map(a=>a.vacant_probe_mean_change).join(' · ')]]},
    {title:'Compare the daughter with the parent drop in a chamber', activeOffsets:field.matched_source_offsets,
      description:'Three commissioned bond meters compare the parent, the charged remnant and the delivered neutral above matched vacant references. Changing the receiver’s neighbors changes the measured ratio.',
      rows:[['Three vacant and two neutral neighbors',ratioAt(3)],
        ['All five neighbors vacant',ratioAt(5)],
        ['Sharp settings below one tenth',chamber.positive_upper_below_tenth_count+' / '+chamber.all_sharp_bath_words]]},
  ];
}

export async function row30Followup(options) {
  const [active, phase, guide, ordinary, disturbance, collective] = await Promise.all([
    readReceipt('active-face', options), readReceipt('weak-pair-transport', options), readReceipt('cycle-phase-control', options),
    readReceipt('ordinary-spectrum', options), readReceipt('sharp-material-disturbance', options),
    readReceipt('collective-response', options),
  ]);
  const source = phase.panels.find(panel => panel.lags.length > 0);
  const last = source.lags.at(-1);
  const mixed = guide.panels.filter(panel=>panel.name==='mixed');
  const control = name => guide.panels.find(panel=>panel.name===name).probability_leave_birth_after_one_complete_period;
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
    {title:'Move the neutral with successive booked exchanges', activeOffsets:source.source,
      description:'These are calculated controls on the same two authenticated circuits. The ordinary arm uses the native quiet contact, while the driven arms supply a repeated alternating calendar.',
      rows:[['Ordinary repair · leaves birth', String(control('repair'))],
        ['Two booked full exchanges · leaves birth', String(control('exchange'))],
        ['Two partial exchanges · leaves birth', String(control('mixed'))]]},
    {title:'Compare time and wavelength on a driven guide', activeOffsets:source.source,
      description:'Independent simulated clock and spatial readings recover the finite, gapped guide dispersion. The temporal period is supplied by the apparatus and the ruler is an enrolled dimer count.',
      rows:[['Accepted mixed-guide spectral lines',mixed.map(p=>p.accepted_independent_time_vs_spatial_lines).join(' · ')],
        ['Deliberately mispaired readings rejected',mixed.map(p=>p.cyclically_mispaired_clocks_rejected).join(' · ')],
        ['Clock-hand phase per guide period',guide.guide_period_in_hand_radians.toFixed(5)+' rad']]},
    {title:'Follow a sharp load difference through ordinary repairs',
      activeOffsets:[...new Set(disturbance.readings.flatMap(r=>[r.holder_before,r.peer]))],
      description:'The sham uses real reciprocal service records. On a matched replay the source begins vacant. Four ordinary contacts shift which receiver can detect a load difference, with no booked exchanges on the path.',
      rows:[['Comparison ranks in the retained history',disturbance.readings.map(r=>r.rank).join(' · ')],
        ['Source offset',String(disturbance.source_offset)]]},
    {title:'Look for a recurring phase in the sharp material reads', activeOffsets:ordinary.ranks_and_stations.map(([,site])=>site),
      description:'At each appointment the apparatus picks an ordinary contact. A changed load word contains two fewer extreme loads. This orders the exact transition table and fixes its spectrum from its diagonal.',
      rows:[['Sharp preparations with a change available',ordinary.rows_with_nonzero_change_probability+' / '+ordinary.shape[0]],
        ['Weights per appointment',ordinary.diagonal_numerator_over_rim_size_with_multiplicity.map(([n])=>n+'/6').join(' · ')],
        ['Booked three-position control',ordinary.booked_control_initial_to_final_tag_position.join(' · ')]]},
    {title:'Read a distant probe after removing the neutral daughter', offCut:true,
      description:'This separate experiment uses a three-face aperture of the radius-7,904 archive, outside the cut drawn on the screen pane. A charged diagnostic probe responds to the electric waveform. The same readings survive removal of the neutral, and an empty circulating field reproduces each time variation.',
      rows:[['First distant probe work at lag 3',collective.far_field_records[3].far_probe_work_relative_to_zero_lag_in_e_squared_units+' electric units squared'],
        ['Recovered phase rates per field update',collective.independent_modal_read.modes.map(m=>m.temporal_angle_per_curl_step.toFixed(6)).join(' · ')],
        ['Equivalent field and remote probe records after removing neutral',collective.all_neutral_removed_absolute_field_and_remote_probe_reads_equal?'Yes':'No']]},
  ];
}
