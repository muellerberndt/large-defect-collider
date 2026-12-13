// The v4 shell owns navigation. These views only load the new observation campaign.
function node(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
}
export async function mount(root, {section, page}) {
  // The masthead may group several instruments under the same navigation tab.
  const sections = {'spheres.html':'spheres','observer-records.html':'slice','slices.html':'slice',
    'native-inspection.html':'slice','face-defect.html':'slice','evidence.html':'evidence',
    'propagation.html':'instruments','ensembles.html':'instruments',
    'particle-guide.html':'particles','reciprocal-seam-particle-catalogue.html':'particles'};
  if(Object.hasOwn(sections,page))section=sections[page];
  const child = node('div');
  root.replaceChildren(child);
  if (section === 'replays') {
    const {showPlayer} = await import('./v4-player.js');
    return showPlayer(child);
  }
  if (section === 'particles') {
    const {showParticles} = await import('./v4-particles.js');
    return showParticles(child, page);
  }
  child.className = 'v4-reports';
  const {show} = await import('./v4-reports.js');
  return show(child, section, node, href=>new URL(href, location.href).href, page);
}
