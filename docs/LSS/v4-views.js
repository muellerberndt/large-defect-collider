// The v4 views. Every v4 page carries its static frame (docs/LSS/v4-frames.js); the view
// of its section fills that frame with the v4 records.
export async function mount(root, {section, page}) {
  if (page === 'help.html') return; // The complete manual is in the static frame.
  // The masthead may group several instruments under the same navigation tab.
  const sections = {'spheres.html':'spheres','observer-records.html':'slice','slices.html':'slice',
    'native-inspection.html':'slice','face-defect.html':'slice','evidence.html':'evidence',
    'propagation.html':'instruments','ensembles.html':'instruments',
    'particle-guide.html':'particles','reciprocal-seam-particle-catalogue.html':'particles'};
  if(Object.hasOwn(sections,page))section=sections[page];
  if (section === 'replays') {
    // The page carries the player frame from docs/LSS/v4-frames.js. Fill it in place.
    const {showPlayer} = await import('./v4-player.js');
    return showPlayer(root);
  }
  if (page === 'catalogue.html') {
    // The page carries the catalogue frame from docs/LSS/v4-frames.js.
    const {showCatalogue} = await import('./v4-catalogue-page.js');
    return showCatalogue();
  }
  if (section === 'particles') {
    // The page carries its frame from docs/LSS/v4-particle-layout.js.
    const {showParticles} = await import('./v4-particles.js');
    return showParticles(root, page);
  }
  // Every other page carries its frame from docs/LSS/v4-report-layout.js.
  const {showReport} = await import('./v4-reports.js');
  return showReport(root, page);
}
