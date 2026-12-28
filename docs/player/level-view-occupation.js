// Two payments at observer 1230: the four entries of its book under four preparations, the
// two assignments of sources to exits and the charts that fit the same records.
import {autoPlay, mountPage, viewLink} from './view-kit.js';

const markup = `  <div class="kicker">The repair law · Bounded Level 202 · Native records</div>
  <h1>Two payments at observer 1230</h1>
  <p class="lede">1230 can afford two payments before its next receipt. Follow the four entries in its book, then run either single-release control on the same contacts.</p>
  <div class="choose">
    <label>Opening units added to the reference<select id="arm"><option value="both">Both · 1460 and 1343</option><option value="donor">1460 only</option><option value="payee">1343 only</option></select></label>
    <label>Separate release A<select id="background"><option value="0">Absent</option><option value="1">Present</option></select></label>
  </div>
  <div class="bench">
    <section class="map"><h2>The four entries</h2><div class="sequence" id="sequence" role="group" aria-label="Select a journal entry"></div><div class="paging"><button id="prev" type="button" aria-label="Previous contact">←</button><span id="step"></span><button id="next" type="button" aria-label="Next contact">→</button></div></section>
    <section class="readout" aria-live="polite"><span class="eyebrow" id="operation"></span><h2 id="balance"></h2><div class="units" id="units" aria-hidden="true"></div><p id="stock"></p><p id="own"></p><p id="peer"></p></section>
  </div>
  <section class="readout below"><h2>End counts at 1230</h2><p id="totals"></p><p>Both single-release trials reach the same six counts as the joint trial. The difference is in when the two receipts and the two payments occur.</p></section>
  <section class="readout below" id="paths"><h2>Which source reached which exit?</h2>
    <p id="compare-text"></p><div id="models"><label>Alternative path description<select id="assignment"><option value="firstArrival">First arrival assigned to first payment</option><option value="switched">Second arrival assigned to first payment</option></select></label><ul id="routes"></ul><p>Both descriptions use every marked payment once. The recorded contacts, balances and source bits agree. The path choice carries no measured probability.</p></div>
  </section>
  <details id="geometry" class="below"><summary>Which spatial descriptions fit the meeting?</summary>
    <p>The joint trial with A absent includes 1230’s whole book and the four outside endpoints. With equally spaced credits, a flat chart and light speed one, 1230’s receipts at credits 2017 and 2021 bound a region of radius 2 at credit 2019. The three-dimensional ball has volume 32π/3 cubic light-credits.</p>
    <label>Chart for the same records<select id="dimension"><option value="3">3 spatial dimensions</option><option value="2">2 spatial dimensions</option><option value="1">1 spatial dimension</option></select></label><p id="chart"></p><p>Positions relative to 1230, in light-credits under the chosen calibration</p><ul id="positions"></ul><p>The 2D disk has area 4π square light-credits. Each chart also permits timelike transit. Flight speed and the number of spatial dimensions remain open.</p>
  </details>
  <p class="note">Supplied: the opening of the bounded patch, the stocks at 1460 and 1343, the extra unit at 1121, release A at 1224 and 1339 and the reference totals that mark a contact.</p>
  <div class="bottom"><a href="./?view=donor">Donor threshold ↗</a><a id="bookmark" href="./?view=occupation">Link to this contact</a><button id="download" type="button">Save the meeting records</button></div>
  <details><summary>Preparation and evidence</summary><p>The four stocks at 1460 and 1343 are (3,4) in the reference, (4,4) for 1460 alone, (3,5) for 1343 alone and (4,5) for both. All trials give 1121 an extra unit, retain the initial hands at 1460 and 1343, and settle completely. A turns on a separate release at 1224 and 1339. A contact is marked when its directed ordinal exceeds that side’s reference total.</p><pre id="checks"></pre></details>`;

function start(options) {
  const el = id => document.getElementById(id)
  const url = viewLink('occupation', options)
  function option(id, key) {
    const candidate = url.searchParams.get(key)
    if ([...el(id).options].some(o => o.value === candidate)) el(id).value = candidate
  }
  option('arm', 'arm')
  option('background', 'a')
  option('assignment', 'path')
  option('dimension', 'dim')
  const start = Number(url.searchParams.get('step'))
  let index = Number.isInteger(start) && start >= 1 && start <= 4 ? start - 1 : 0
  const sequence = el('sequence')
  for (let i = 0; i < 4; i++) {
    const button = document.createElement('button')
    button.type = 'button'
    button.append(document.createElement('span'), document.createElement('small'))
    button.onclick = () => { index = i; draw() }
    sequence.append(button)
  }
  function draw() {
    const arm = el('arm').value
    const panel = meetingRecords.panels.find(p => p.A === Number(el('background').value))
    const row = panel.trials[arm]
    const selected = row.contacts[index]
    const observer = meetingRecords.observer
    const incoming = selected.recipient === observer
    const peer = incoming ? selected.sender : selected.recipient
    for (const [i, event] of row.contacts.entries()) {
      const button = sequence.children[i]
      const receive = event.recipient === observer
      button.firstChild.textContent = (receive ? 'Receive from ' + event.sender : 'Pay ' + event.recipient) + ' · #' + event.ordinal
      button.lastChild.textContent = 'v' + event.localVersion
      button.setAttribute('aria-pressed', String(i === index))
    }
    el('prev').disabled = index === 0
    el('next').disabled = index === 3
    el('step').textContent = 'Contact ' + (index + 1) + ' of 4'
    el('operation').textContent = 'Observer 1230 · ' + (incoming ? 'receipt' : 'payment')
    const spare = selected.stock - 1
    el('balance').textContent = spare + (spare === 1 ? ' unit available' : ' units available')
    el('units').replaceChildren(...Array.from({length:3}, (_,i) => {
      const unit = document.createElement('i')
      if (i >= selected.stock) unit.className = 'empty'
      return unit
    }))
    el('stock').textContent = 'Stock after this entry: ' + selected.stock + ', including one resident unit.'
    el('own').textContent = '1230 records credit ' + selected.credit + ' at version ' + selected.localVersion + '.'
    el('peer').textContent = peer + (incoming ? ' issues at credit ' + selected.issueCredit + ', version ' + selected.issueVersion : ' receives at credit ' + selected.receiptCredit + ', version ' + selected.receiptVersion) + '.'
    el('totals').textContent = 'Outgoing sides: ' + row.totals.slice(0,3).join(' · ') + '. Incoming slots: ' + row.totals.slice(3).join(' · ') + '.'
    el('models').hidden = arm !== 'both'
    el('compare-text').textContent = arm === 'both' ? 'The joint books have ' + panel.markedIssues.toLocaleString('en-US') + ' marked payments and two exits. Choose how to connect the two arrivals to the two payments at 1230.' : 'Select both additions to compare two source-to-exit assignments. This single-release control has one marked path.'
    const routes = panel[el('assignment').value]
    el('routes').replaceChildren(...Object.entries(routes).map(([source, r]) => {
      const li = document.createElement('li')
      const [site, side, ordinal] = r.exit
      li.textContent = 'Source ' + source + ' → exit at ' + site + ', side ' + side + ', payment #' + ordinal
      return li
    }))
    const geometry = meetingRecords.chart.trials.find(t => t.spatialDimension === Number(el('dimension').value) && t.positionScale === 100)
    el('chart').textContent = geometry.spatialDimension + '+1D · ' + meetingRecords.chart.events.toLocaleString('en-US') + ' events · ' + geometry.orderedPairs.toLocaleString('en-US') + ' ordered-pair tests. The four recorded transfers are lightlike in this realization.'
    const names = ['1343 issues', '1345 issues', '1345 receives', '1123 receives']
    el('positions').replaceChildren(...geometry.outerPositions.map((point, i) => {
      const li = document.createElement('li')
      const place = point.slice(1, 1 + geometry.spatialDimension).map(v => v / 10000)
      li.textContent = names[i] + ' · (' + place.join(', ') + ')'
      return li
    }))
    el('checks').textContent = 'Selected native history\n' + row.history + '\n\nReference history\n' + panel.trials.reference.history + '\n\nNative archive SHA-256\n' + row.sha256 + '\n\nreadings.json SHA-256\n' + meetingRecords.receiptsSHA256
    const params = url.searchParams
    params.set('arm',arm); params.set('a',panel.A); params.set('step',index+1)
    params.set('path',el('assignment').value); params.set('dim',el('dimension').value)
    el('bookmark').href = url.href
  }
  for (const id of ['arm','background','assignment','dimension']) el(id).onchange = draw
  el('prev').onclick = () => { index--; draw() }
  el('next').onclick = () => { index++; draw() }
  el('download').onclick = () => {
    const link = document.createElement('a')
    const file = URL.createObjectURL(new Blob([JSON.stringify(meetingRecords,null,2) + '\n'], {type:'application/json'}))
    link.href = file; link.download = 'level-occupation-1230.json'; link.click()
    setTimeout(() => URL.revokeObjectURL(file), 1000)
  }
  draw()
  const auto = autoPlay({last: () => 3, at: () => index, go: i => { index = i; draw() }})
  document.querySelector('#occupation .paging').after(auto.element)
  if (!index) auto.start()
  return auto.stop
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'occupation', className: 'meeting', markup, scripts: ['level-occupation-data.js'],
    start: () => start(options)});
}
