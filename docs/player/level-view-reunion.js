// Two paths meet again: the contacts of two occupied paths from 2 to 28, matched in the
// books at both ends of each payment.
import {autoPlay, mountPage, paramsOf, viewLink} from './view-kit.js';

const markup = `  <p class="kicker">The repair law · Complete Level 0</p>
  <h1>Two paths meet again</h1>
  <p class="lede">After the four-unit opening settles, add one unit at 0 and one at 2. Observer 2 receives two payments, then pays two different neighbours on its 98th credit. Both routes lead to observer 28.</p>
  <div class="routes" aria-label="Occupied paths from 2 to 28">
    <button type="button" data-path="1"><span class="eyebrow">Side 1 at observer 2</span><strong id="route1"></strong><span id="arrival1"></span></button>
    <button type="button" data-path="2"><span class="eyebrow">Side 2 at observer 2</span><strong id="route2"></strong><span id="arrival2"></span></button>
  </div>
  <div class="bench">
    <section class="map" aria-label="Choose a paid contact">
      <label>Book or occupied path
        <select id="view"><option value="split">Observer 2 · split</option><option value="side1">Occupied path · side 1</option><option value="side2">Occupied path · side 2</option><option value="reunion">Observer 28 · reunion</option></select>
      </label>
      <div id="contacts" role="group" aria-label="Recorded contacts"></div>
      <div id="steps"><button type="button" id="prev" aria-label="Previous contact">←</button><span id="position"></span><button type="button" id="next" aria-label="Next contact">→</button></div>
    </section>
    <section class="readout" aria-live="polite" aria-labelledby="contact">
      <span class="eyebrow">Matched journals</span><h2 id="contact"></h2>
      <p id="issue"></p><p id="receipt"></p><p class="caption" id="match"></p>
    </section>
  </div>
  <p class="lede">The intervening observers each spent their next available unit after receiving it. Their pooled books identify both paths. At each meeting the two counters were interchangeable. Every ticket agrees under either assignment of incoming payments to outgoing doors.</p>
  <p class="note">Supplied: the four-unit opening of whole Level 0 and the two units added at 0 and 2.</p>
  <div class="bottom"><a href="experiments.html">All experiments</a><a id="bookmark" href="./?view=reunion">Link to this contact</a><button type="button" id="download">Save 12 contacts</button></div>`;

function start(options) {
  const evidence = globalThis.lirReunion;
  const id = name => document.getElementById(name);
  const decode = row => Object.fromEntries(evidence.fields.map((name, i) => [name, row[i]]));
  const paths = evidence.paths.map(route => route.map(decode));
  const arrivals = paths.map(route => route.at(-1)).sort((a,b) => a.receiptVersion - b.receiptVersion);
  const sections = {
    split: [...evidence.intakes.map(decode), ...paths.map(route => route[0])],
    side1: paths[0],
    side2: paths[1],
    reunion: [...arrivals, ...evidence.departures.map(decode)],
  };
  const query = paramsOf(options);
  let view = Object.hasOwn(sections, query.get('book')) ? query.get('book') : 'split';
  let index = Number(query.get('contact') || 1) - 1;
  if (!Number.isInteger(index) || index < 0 || index >= sections[view].length) index = 0;

  function choose(book, row = 0) {
    view = book;
    index = row;
    id('view').value = book;
    const rows = sections[book];
    id('contacts').replaceChildren(...rows.map((e, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(i === row));
      const name = document.createElement('span');
      name.textContent = `${e.payer} → ${e.payee}`;
      const label = document.createElement('small');
      if (book === 'split' || book === 'reunion') {
        const owner = book === 'split' ? 2 : 28;
        label.textContent = `v${e.payer === owner ? e.issueVersion : e.receiptVersion} at ${owner}`;
      } else label.textContent = `Leg ${i + 1}`;
      button.append(name, label);
      button.addEventListener('click', () => {
        choose(book, i);
        id('contacts').children[i].focus();
      });
      return button;
    }));
    for (const button of document.querySelectorAll('[data-path]')) {
      button.setAttribute('aria-pressed', String(view === 'side' + button.dataset.path));
    }
    const e = rows[row];
    id('contact').textContent = `${e.payer} → ${e.payee}`;
    id('issue').textContent = `${e.payer} pays on credit ${e.issueCredit}, version ${e.issueVersion}.`;
    id('receipt').textContent = `${e.payee} receives on credit ${e.receiptCredit}, version ${e.receiptVersion}.`;
    id('match').textContent = `Payment ${e.directedOrdinal} on side ${e.side} of ${e.payer}. Both books record mark mask ${e.mask}.`;
    id('prev').disabled = row === 0;
    id('next').disabled = row === rows.length - 1;
    id('position').textContent = `Contact ${row + 1} of ${rows.length}`;
    const url = viewLink('reunion', {book, contact: row + 1});
    id('bookmark').href = url.href;
  }

  for (const [i, path] of paths.entries()) {
    const side = i + 1;
    const last = path.at(-1);
    id('route' + side).textContent = [path[0].payer, ...path.map(e => e.payee)].join(' → ');
    id('arrival' + side).textContent = `Arrived ${last === arrivals[0] ? 'first' : 'second'} at 28 · credit ${last.receiptCredit}`;
    document.querySelector(`[data-path="${side}"]`).addEventListener('click', () => { choose('side' + side); auto.start(); });
  }
  const auto = autoPlay({last: () => sections[view].length - 1, at: () => index, go: row => choose(view, row)});
  id('steps').after(auto.element);
  id('view').addEventListener('change', e => { choose(e.target.value); auto.start(); });
  id('prev').addEventListener('click', () => choose(view, index - 1));
  id('next').addEventListener('click', () => choose(view, index + 1));
  id('download').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(evidence, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'level-0-reunion.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  choose(view, index);
  if (!index) auto.start();
  return auto.stop;
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'reunion', className: 'meeting', markup, scripts: ['level-reunion-data.js'],
    start: () => start(options)});
}
