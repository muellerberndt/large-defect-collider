// When does observer 1585 hear from 1712: four native histories with one extra unit at
// 1460, the matched payment from 1843 to 1712 and 1585's own credit on the fifth payment from
// 1712. The extract is read from level-funded.json; no solver input or event time is inferred.
import {autoPlay, mountPage, viewLink} from './view-kit.js';

const markup = `<section id="funded" class="meeting" aria-labelledby="funded-title">
  <div class="kicker">The repair law · Bounded Level 202 · Native records</div>
  <h1 id="funded-title">When does observer 1585 hear from 1712?</h1>
  <p class="lede">Give 1460 one extra unit in every opening. Match the fourth payment on side 0 from 1843 to 1712. Count how many payments 1712 makes in its next group, then read 1585’s own clock on receiving the fifth payment on side 1 from 1712.</p>
  <p id="funded-load" role="status">Reading four native histories…</p>
  <div class="bench" hidden>
    <div class="map">
      <div class="maphead"><span class="eyebrow" id="trial"></span><span class="caption" id="position"></span></div>
      <svg id="plot" viewBox="0 0 440 194" role="img" aria-labelledby="contact">
        <defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path fill="var(--accent)" d="M0 0L10 5 0 10Z"/></marker></defs>
        <path d="M52 97H208L382 43M208 97L382 151" stroke="var(--line2)" stroke-width="2" fill="none"/>
        <line id="transfer" stroke="var(--accent)" stroke-width="4" marker-end="url(#tip)"/>
        <g id="registers"></g>
      </svg>
      <div id="contact" aria-live="polite"></div>
      <div id="steps">
        <button id="previous" aria-label="Previous contact">←</button>
        <input id="seek" type="range" min="1" aria-label="Recorded contact">
        <button id="forward" aria-label="Next contact">→</button>
      </div>
      <div class="caption" id="intervening"></div>
    </div>
    <div class="readout">
      <div class="eyebrow">Select a release</div>
      <div id="trials"><div><span>Release</span><span>1712 pays</span><span>1585 credit</span></div></div>
      <p id="interpret"></p>
      <p class="caption">Only both releases together move 1585’s reading from 13 to 14. The credits count incoming payments. They give no shared elapsed time or particle energy.</p>
    </div>
  </div>
  <p class="note">Supplied: the opening of the bounded patch, the extra unit at 1460, the short and long releases and the detector at 1712, chosen after tracing the two releases.</p>
  <div class="bottom"><a href="player/level-funded.json" download>Download all four records (JSON)</a><a id="bookmark" href="./?view=funded">Link to this contact</a></div>
  <details><summary>Which records are shown?</summary>
    <p>The detector was chosen after tracing the two releases. This replay reads selected contacts from four completed native runs. Only the matched receipt and the next outgoing group at 1712 are included. Arrows connect register numbers. Each endpoint gives that observer’s own credit and journal version. The drawing has no distance scale.</p>
    <p>The extract preserves the original history IDs. It cannot rerun or independently verify the full journals. The initial grant at 1460 is separate from the later receipt at 1712.</p>
    <div id="checks"></div>
  </details>
</section>`;

const get = id => document.getElementById(id)
const names = ['Neither', 'Short', 'Long', 'Both']
const sites = {1843: [52, 97], 1712: [208, 97], 1847: [382, 43], 1585: [382, 151]}

function connect(from, to) {
  const [x, y] = sites[from], [u, v] = sites[to]
  const inset = 41 / Math.hypot(u - x, v - y)
  const dx = (u - x) * inset, dy = (v - y) * inset
  for (const [attr, value] of Object.entries({x1: x + dx, y1: y + dy, x2: u - dx, y2: v - dy})) {
    get('transfer').setAttribute(attr, value)
  }
  for (const node of get('registers').children) {
    const id = Number(node.textContent)
    node.setAttribute('class', id === from ? 'payer' : id === to ? 'recipient' : '')
  }
}

function show({rows, sha256}, options) {
  const url = viewLink('funded', options)
  let arm = names.indexOf(url.searchParams.get('release'))
  if (arm < 0) arm = 3
  const initial = Number(url.searchParams.get('contact'))
  let index = Number.isInteger(initial) && initial > 0 ? initial - 1 : 0
  get('registers').innerHTML = Object.entries(sites).map(([id, [x, y]]) =>
    `<g transform="translate(${x} ${y})"><circle r="38"/><text y="7">${id}</text></g>`
  ).join('')
  const buttons = rows.map(({receiver: {outgoing}}, i) => {
    const button = document.createElement('button')
    const arrival = outgoing.at(-1)[7]
    button.setAttribute('aria-label', `${names[i]}. 1712 pays ${outgoing.length}. 1585 reads credit ${arrival}.`)
    for (const value of [names[i], outgoing.length, arrival]) {
      const span = document.createElement('span')
      span.textContent = value
      button.append(span)
    }
    // Only the two matched endpoints are common to all four preparations.
    button.onclick = () => {
      if (i === arm) return
      arm = i
      render(index === 0 ? 0 : Infinity)
    }
    get('trials').append(button)
    return button
  })

  function render(step) {
    const {starts, history, receiver: {grant, outgoing, stockAtReceipt}} = rows[arm]
    index = Math.min(step, outgoing.length)
    const [source, side, ordinal, version, credit, payee, arrive, received] = index ? outgoing[index-1] : grant
    const other = outgoing[0][4] - grant[7]
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === arm))
    get('trial').textContent = `${names[arm]} · ${starts.length ? starts.join(' + ') : 'no release'}`
    get('position').textContent = `Contact ${index + 1} of ${outgoing.length + 1}`
    connect(source, payee)
    get('contact').replaceChildren()
    const payer = document.createElement('strong'), reader = document.createElement('strong')
    payer.textContent = `${source} pays · credit ${credit} · v${version}`
    reader.textContent = `${payee} receives · credit ${received} · v${arrive}`
    get('contact').append(payer, `Side ${side} · payment ${ordinal}`, reader)
    get('seek').max = outgoing.length + 1
    get('seek').value = index + 1
    get('previous').disabled = index === 0
    get('forward').disabled = index === outgoing.length
    get('intervening').textContent = other
      ? '1712 gains one more credit before paying. The extract omits that sender.'
      : '1712 pays directly after the matched receipt.'
    const balance = other ? 'gains one more, then' : 'then'
    get('interpret').textContent = `1712 holds ${stockAtReceipt} units on receipt, ${balance} pays ${outgoing.length === 1 ? 'side' : 'sides'} ${outgoing.map(row => row[1]).join(' → ')}. It keeps one unit.`
    get('checks').textContent = `Selected history\n${history}\n\nspending-202.json · SHA-256\n${sha256}`
    url.searchParams.set('release', names[arm])
    url.searchParams.set('contact', index + 1)
    get('bookmark').href = url.href
  }
  get('previous').onclick = () => render(index - 1)
  get('forward').onclick = () => render(index + 1)
  get('seek').oninput = event => render(Number(event.target.value) - 1)
  render(index)
  get('funded-load').hidden = true
  document.querySelector('#funded .bench').hidden = false
  const auto = autoPlay({last: () => rows[arm].receiver.outgoing.length, at: () => index, go: render})
  get('steps').after(auto.element)
  if (!index) auto.start()
  return auto
}

function start(options) {
  let alive = true, auto = null
  fetch(new URL('level-funded.json', import.meta.url))
    .then(result => {
      if (!result.ok) throw new Error(result.status)
      return result.json()
    })
    .then(records => { if (alive) auto = show(records, options) })
    .catch(error => {
      if (!alive) return
      get('funded-load').textContent = 'Cannot read the funded detector archive. Serve the docs folder over HTTP.'
      console.error(error)
    })
  return () => { alive = false; auto?.stop() }
}

export function mount(root, options = {}) {
  return mountPage(root, {markup, start: () => start(options)});
}
