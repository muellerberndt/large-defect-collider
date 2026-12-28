// Ada’s returns on the folded chart: two direct returns on Ada’s clock and the ranges a
// supplied chart gives them.
import {autoPlay, mountPage, paramsOf, viewLink} from './view-kit.js';

const markup = `  <p class="kicker">The repair law · Bounded Level 202</p>
  <h1>Ada’s returns on the folded chart</h1>
  <p class="lede">One 3D chart separates all 9,424 working contacts from the other station pairs. Explore what observer 0 can establish from four payments in her own neighbourhood.</p>
  <figure><a href="player/level-folded.png" aria-label="Open the full-size folded chart"><img src="player/level-folded.png" alt="The folded triangles around the ten-sector corner, with the gap between the longest contact and nearest noncontact."></a><figcaption>The longest contact is 1 chart unit and the nearest noncontact is 1.17557. Opening the image shows the full chart and its flat-projection control.</figcaption></figure>
  <h2>Two direct returns on Ada’s clock</h2>
  <p>These two windows come from the standard four-unit opening. Follow Ada’s return through 7, then her later return through Bea (5). Each neighbour received two more payments before replying. Credits count each observer’s own receipts.</p>
  <div class="bench">
    <section class="map" aria-label="Recorded payments">
      <div id="contacts" role="group" aria-label="Select a contact"></div>
      <div id="steps"><button id="prev" type="button" aria-label="Previous contact">←</button><span id="position"></span><button id="next" type="button" aria-label="Next contact">→</button></div>
    </section>
    <section class="readout" aria-labelledby="contact" aria-live="polite">
      <span class="eyebrow">Matched journals</span><h3 id="contact"></h3>
      <p id="issue"></p><p id="receipt"></p><p class="caption" id="key"></p>
    </section>
  </div>
  <div class="reading" aria-live="polite"><h3 id="window"></h3><p id="absence"></p><p id="order"></p></div>
  <p>The two windows give opposite rankings if every missing payment marks a journey that was physically impossible. If an available door can go unused, either ranking fits the recorded returns. <span id="range"></span> An independent range reading from Ada to 7 would distinguish the two charts.</p>
  <h2>Two openings on the same chart</h2>
  <p id="standard"></p><p id="shifted"></p>
  <p class="note">Supplied: the folded chart and its field rule. Ada’s records fix the order of her payments and returns, and each range is a reading of the chart.</p>
  <div class="bottom"><a href="experiments.html">All experiments</a><a id="bookmark" href="./?view=folded">Link to this payment</a></div>`;

function start(options) {
  const data = globalThis.lirFolded;
  const id = name => document.getElementById(name);
  const number = n => n.toLocaleString('en-US');
  const label = u => u === 0 ? 'Ada (0)' : u === 5 ? 'Bea (5)' : '7';
  id('range').textContent = `The pictured chart gives Ada a range of ${data.clearance.folded.range0to7.toFixed(3)} to 7. A second folding gives ${data.clearance.secondFold.range0to7.toFixed(3)} and preserves the payment predictions.`;
  id('standard').textContent = `The four replayed payments belong to the standard opening with hand seed ${data.standardSeed}. It produced ${number(data.canonicalCounts.receipts)} working receipts.`;
  id('shifted').textContent = `In a fresh opening, the starting hands changed to seed ${data.shifted.seed} and station 16 received one extra unit. The same chart and field rule forecast all ${number(data.shifted.field.receipts)} working receipts and their recorded payloads in this shifted opening.`;
  const rows = data.windows.flatMap(w => w.contacts);
  const buttons = rows.map(([s,r],i) => {
    const button = document.createElement('button');
    button.type = 'button';
    const route = document.createElement('span');
    route.textContent = `${label(s.site)} → ${label(r.site)}`;
    const local = document.createElement('small');
    local.textContent = `Ada v${s.site === 0 ? s.version : r.version}`;
    button.append(route,local);
    button.addEventListener('click',() => show(i));
    id('contacts').append(button);
    return button;
  });
  let current = 0;
  function show(i) {
    if (!Number.isInteger(i) || i < 0 || i >= rows.length) i = 0;
    current = i;
    const [s,r] = rows[i];
    const w = data.windows[Math.floor(i/2)];
    const [[launch,answer],[,end]] = w.contacts;
    buttons.forEach((button,j) => button.setAttribute('aria-pressed',String(j === i)));
    id('contact').textContent = `${label(s.site)} → ${label(r.site)}`;
    id('issue').textContent = `${label(s.site)} pays on credit ${s.credit}, version ${s.version}.`;
    id('receipt').textContent = `${label(r.site)} receives on credit ${r.credit}, version ${r.version}.`;
    id('key').textContent = `Payment ${s.ordinal} on sender side ${s.opcode}. Both endpoints record mark mask ${s.mask}.`;
    id('window').textContent = `Ada’s versions ${launch.version} to ${end.version} · credits ${launch.credit} to ${end.credit}`;
    const other = label(w.other.site);
    id('absence').textContent = `The paid past of ${other}’s version ${w.other.version} reaches only Ada’s version ${w.launchStationInOtherPast}. The returned receipt at Ada includes only the first ${w.otherStationInReturnPast} versions from ${other}.`;
    id('order').textContent = `If a missing paid influence excludes a possible signal, this window puts ${label(answer.site)} closer to Ada than ${other}.`;
    id('prev').disabled = i === 0;
    id('next').disabled = i === rows.length-1;
    id('position').textContent = `Payment ${i+1} of ${rows.length}`;
    const url = viewLink('folded', {contact: i + 1});
    id('bookmark').href = url.href;
  }
  id('prev').addEventListener('click',() => show(current-1));
  id('next').addEventListener('click',() => show(current+1));
  show(Number(paramsOf(options).get('contact') || 1) - 1);
  const auto = autoPlay({last: () => rows.length - 1, at: () => current, go: show});
  id('steps').after(auto.element);
  if (!current) auto.start();
  return auto.stop;
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'folded', className: 'meeting', markup, scripts: ['level-folded-data.js'],
    start: () => start(options)});
}
