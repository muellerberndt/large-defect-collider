// The map is static HTML so links, names and readings work before scripts run.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const path = new URL('../docs/standard-model.html', import.meta.url);
const json = new URL('./data/particle-guesses.json', path);
export const data = JSON.parse(readFileSync(json));
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
function symbol(p) {
  const sign = p.overbar ? '<span class="overbar">' + p.symbol[0] + '</span>' : p.symbol[0];
  return sign + (p.symbol.startsWith('ν') ? '<sub>' + p.symbol[1] + '</sub>' : p.symbol.slice(1));
}
function makeRows(p) {
  const g = data.groups[p.group];
  const family = p.name.includes('quark') ? 'Quarks' : p.generation ? 'Leptons' : 'Bosons';
  const peers = data.particles.filter((t) => t.group === p.group);
  const links = [
    ['Experiment', g.experiment],
    ['Catalogue', 'catalogue.html#species/' + p.group],
  ];
  if (g.related) links.push([p.id === 'photon' ? 'Pulse controls' : 'Charge controls', g.related]);
  if (g.footprint)
    links.push([
      'Archive · ' + g.footprint,
      'catalogue.html?run=' + data.referenceRun + '&id=' + g.footprint,
    ]);
  if (g.receipt) links.push(['Readings ↓', g.receipt]);
  if (g.paper) links.push(['Preparation ↗', data.research + g.paper]);
  const tag = peers[0] === p && p.group !== p.id ? ' id="' + p.group + '"' : '';
  const name = esc(p.name);
  const tie =
    peers.length > 1
      ? '<p class="ties">Same lead as ' +
        peers
          .filter((t) => p !== t)
          .map((t) => '<a href="#' + t.id + '">' + esc(t.name) + '</a>')
          .join(', ') +
        '</p>'
      : '';
  const meter = Array.from({ length: 5 }, (_, i) => '<i' + (i < g.vibe ? ' class="on"' : '') + '></i>').join(
    '',
  );
  return `<tbody class="map-entry" id="${p.id}" data-family="${family}" data-group="${p.group}" data-vibe="${g.vibe}" data-name="${name}">
<tr class="overview"${tag}>
  <th scope="row"><a href="#${p.id}" class="open-entry" aria-controls="info-${p.id}"><span class="symbol" aria-hidden="true">${symbol(p)}</span><span>${name}<small>${family.slice(0, -1)}${p.generation ? ' · Gen ' + ['I', 'II', 'III'][p.generation - 1] : ''}</small></span></a></th>
  <td class="map-reading"><strong>${esc(g.candidate)}</strong> ${esc(g.reading)}</td>
  <td class="test">${esc(p.test)}</td>
  <td class="vibe" title="${esc(data.scale[g.vibe])}"><span class="meter" aria-hidden="true">${meter}</span><b>${g.vibe}/5</b><span class="chevron" aria-hidden="true"></span></td>
</tr>
<tr class="info" id="info-${p.id}"><td colspan="4">
  <div class="case"><div><h3>${esc(g.scope)}</h3><p>${esc(g.evidence)}</p></div>
  <div><h3>What else fits?</h3><p>${esc(g.alternative)}</p></div>
  ${tie}<nav aria-label="${name} evidence">${links.map(([text, href]) => '<a href="' + esc(href) + '">' + esc(text) + '</a>').join('')}<a href="#candidate-results" class="close-entry">Close ↑</a></nav></div>
</td></tr>
</tbody>`;
}
export function render(html) {
  const marker = '<!-- particle rows -->',
    end = '<!-- end particle rows -->';
  const before = html.indexOf(marker),
    after = html.indexOf(end);
  if (before < 0 || after <= before) throw Error('Missing table boundaries');
  const rows = [...data.particles]
    .sort((a, b) => data.groups[b.group].vibe - data.groups[a.group].vibe)
    .map(makeRows);
  return html.slice(0, before + marker.length) + '\n' + rows.join('\n') + '\n' + html.slice(after);
}
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const source = readFileSync(path, 'utf8'),
    next = render(source);
  if (process.argv.includes('--verify')) {
    if (source !== next) throw Error('Update the map with node tools/build-particle-table.mjs');
  } else writeFileSync(path, next);
  console.log(
    data.particles.length +
      ' individual particle entries from ' +
      Object.keys(data.groups).length +
      ' candidate groups.',
  );
}
