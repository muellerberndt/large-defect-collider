// The electric catalogue measures persistent formation and sharp electric transfers on named replicas.
const colliderDocsRoot = new URL('../../', document.currentScript.src);
const observerCount = new Intl.NumberFormat('en-US');

async function showParticleComparisons(container, detail) {
  const row = detail.footprint;
  if (row.board !== 'l202') return;
  const panel = document.createElement('section');
  const title = document.createElement('h4');
  title.textContent = 'Particle comparisons for this footprint';
  const reading = document.createElement('p');
  const booked = detail.deliveries.length;
  reading.textContent = booked
    ? 'This footprint has ' + observerCount.format(booked) + ' booked third-receiver ' + (booked === 1 ? 'delivery' : 'deliveries') + '. Its Z-axis counts are ' + observerCount.format(row.lower_z) + ' lower and ' + observerCount.format(row.upper_z) + ' upper.'
    : 'No third-receiver delivery was booked on this footprint.';
  const comparison = document.createElement('p');
  comparison.textContent = 'Checking the class and addressed studies for this cut…';
  panel.append(title, reading, comparison);
  container.append(panel);
  try {
    const {excitationSurvey, pageLink, webPage} = await import('../../LSS/excitation-catalogue.js');
    const {survey, roster} = await excitationSurvey(detail.run);
    if (!panel.isConnected || !container.contains(panel)) return;
    if (survey.catalogue_sha256 !== detail.catalogue_sha256) throw Error('This footprint and the published class comparison use different catalogue editions.');
    const group = survey.classes.find(item => item.class_id === row.class_id);
    if (!group || group.shape !== row.shape) throw Error('The footprint class could not be matched to this cut’s verified excitation index.');
    comparison.replaceChildren('Across all ' + observerCount.format(group.footprints) + ' complete footprints in ',
      pageLink('class ' + group.class_id, webPage('reciprocal-seam-particle-catalogue.html', detail.run, {class_id: group.class_id})),
      ', the third receivers recorded ' + observerCount.format(group.lower_z) + ' lower Z and ' + observerCount.format(group.upper_z) + ' upper Z deliveries.');
    for (const record of roster.runs[detail.run].footprint_studies?.[row.component_id] ?? []) {
      const note = document.createElement('p');
      note.append(record.reading + ' ', pageLink(record.label, new URL(record.href, colliderDocsRoot)));
      panel.append(note);
    }
  } catch (error) {
    if (panel.isConnected && container.contains(panel)) comparison.textContent = error.message;
  }
}

window.defectWeighing = {
  mount(container, detail) {
    const row=detail.footprint;
    const measures=document.createElement('dl');
    measures.className='weighing-readings';
    for (const [name,value] of [
      ['Strict formations',row.edges],
      ['Formations with a nonzero primary flux transfer',row.moving_primary_seams],
      ['Formations with zero primary flux transfer',row.zero_primary_transfer_strict_seams],
      ['Constituent excess energy and guide inertia','Unmeasured on this acquisition'],
      ['Binding energy of the footprint','Unmeasured'],
      ['Intrinsic rest mass','Unmeasured']
    ]) {
      const term=document.createElement('dt'), reading=document.createElement('dd');
      term.textContent=name;
      reading.textContent=typeof value==='number' ? value.toLocaleString() : (value ?? 'Unmeasured');
      measures.append(term,reading);
    }
    container.replaceChildren(measures);
    showParticleComparisons(container, detail);
  }
};
