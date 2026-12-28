// Two clocks on one payment: the tickets of 31 to 28 on both clocks after one grant, the
// forecast repetition and the cut after the source’s last payment.
import {autoPlay, mountPage, paramsOf, viewLink} from './view-kit.js';

const markup = `<p class="kicker">The repair law · Complete Level 0</p>
<h1>Two clocks on one payment</h1>
<p class="lede">Station 31 pays station 28. Each keeps its own receipt count. Does the same sequence repeat on both clocks when a single grant is released at a different station?</p>

<div class="clock-settings">
<label>Station receiving the 64,800-unit grant<select id="clock-source"><option value="0">Station 0</option><option value="2">Station 2</option></select></label>
<label>Settled opening<select id="clock-seed"><option value="1541">1541 · standard intake</option><option value="1542">1542 · reversed intake</option></select></label>
</div>

<section class="journal" aria-labelledby="shared-title">
<h2 id="shared-title">Read one shared ticket</h2>
<p>Pair 31’s first payment to 28 with 28’s first receipt from 31, then the second with the second, through closure. The ticket number counts this contact from the release. Each clock includes the settled opening.</p>
<div class="ticket-nav">
<button type="button" id="ticket-prev" aria-label="Previous ticket">←</button>
<label for="ticket-input">Ticket on 31 → 28 <span id="ticket-total"></span><input id="ticket-input" type="number" min="1" step="1" inputmode="numeric"></label>
<button type="button" id="ticket-next" aria-label="Next ticket">→</button>
</div>
<div class="words clock-words" aria-live="polite" aria-atomic="true">
<div class="arm-a"><span class="eyebrow">31 · issues payment</span><h3 id="tick-31"></h3><small id="entry-31"></small></div>
<div class="arm-b"><span class="eyebrow">28 · receives payment</span><h3 id="tick-28"></h3><small id="entry-28"></small></div>
</div>
<p class="note">The issuer’s debit leaves its credit unchanged. The receiver’s receipt advances its credit by one. The two readings identify a shared payment. Their difference has no transit-time calibration.</p>
</section>

<div class="count-grid">
<section class="panel"><h2>Test the predicted repetition</h2>
<p id="clock-forecast"></p>
<table class="data" id="clock-enrolled"><caption>Three reserved tickets</caption><thead><tr><th scope="col">Ticket</th><th scope="col">31 credit</th><th scope="col">28 credit</th></tr></thead><tbody></tbody></table>
<p id="clock-increments" class="note"></p>
</section>
<section class="panel"><h2>After the source’s last payment</h2>
<p id="clock-departure"></p>
<div class="cut-list"><p id="cut-31"></p><p id="cut-28"></p></div>
<p class="note">Trace each later local entry and matched payment through the pooled books. The first reachable entry at a site sets its cut. Count receipts from there through closure, including that entry. A site with no cut supplies no later sample. These bounds test whether a complete cycle can be observed in the causal future of the source’s final debit.</p>
</section>
</div>
<details><summary>Control, preparation and archive</summary>
<p>Independent 6,480-unit calibrations predicted the two local lags and the number of shared tickets. The held preparations gave one 64,800-unit grant to the selected source on a cleared four-unit bank, then ran ordinary repair to closure. The second opening changes both the hand seed and receiver intake priority.</p>
<p>Compare each site’s arrival doors at its predicted lag after removing one predicted cycle from each end of the book. Repeat with the rival source’s lag in exactly that window.</p>
<p id="control-31"></p><p id="control-28"></p>
<p>Each endpoint keeps its complete local suffix here. Pooling all 38 books establishes the causal bound. The source assignment, initial stock and service settings are preparation records. A repeated arrival pattern during funded traffic supplies no independently timed free oscillation.</p>
<p>Native held archive SHA-256 <code id="clock-digest"></code></p>
<p>Earlier calibration archive SHA-256 <code id="prior-digest"></code></p>
</details>
<p class="note">Supplied: the cleared four-unit bank of whole Level 0, one grant of 64,800 units at the selected station and the service settings.</p>
<div class="bottom"><a href="./?view=volume">The fifth observer’s book</a><a id="clock-bookmark" href="#">Link to this ticket</a><button type="button" id="clock-save">Download replay data</button></div>
<noscript>Enable JavaScript to compare the archived readings.</noscript>`;

function start(options) {
  const data = levelClockEvidence
  const byId = id => document.getElementById(id)
  const n = x => x.toLocaleString('en-US')
  const set = (id, value) => { byId(id).textContent = value }
  const params = paramsOf(options)
  let trial
  let ticket
  let endpoints

  function collect(reader) {
    const words = Uint8Array.from(atob(reader.words), char => char.charCodeAt(0))
    const payments = []
    let clock = reader.openCredit
    let cutCredit = null
    words.forEach((word, i) => {
      const code = word & 7
      if (code >= 3) clock++
      if (code === reader.ticketCode) payments.push({ word, clock, entry: reader.openBook + i + 1 })
      if (reader.cut === i + 1) cutCredit = clock
    })
    if (payments.length !== trial.tickets || clock !== reader.openCredit + reader.clock.receipts) {
      throw new Error('The endpoint book disagrees with the archived counts.')
    }
    return { payments, cutCredit }
  }

  function renderTicket(value) {
    ticket = Math.max(1, Math.min(trial.tickets, Number.isSafeInteger(value) ? value : 1))
    byId('ticket-prev').disabled = ticket === 1
    byId('ticket-next').disabled = ticket === trial.tickets
    byId('ticket-input').value = String(ticket)
    for (const u of [31, 28]) {
      const mark = endpoints[u].payments[ticket - 1]
      set('tick-' + u, 'Credit ' + n(mark.clock))
      set('entry-' + u, 'Book entry ' + n(mark.entry) + ' · byte ' + mark.word + ' · ' +
        (u === 31 ? 'outgoing side ' + (mark.word & 7) : 'incoming slot ' + ((mark.word & 7) - 3)))
    }
    document.querySelectorAll('#clock-enrolled button').forEach((button, i) => {
      button.setAttribute('aria-pressed', String(ticket === trial.enrolled[i]))
    })
    const link = viewLink('clocks')
    link.searchParams.set('source', trial.source)
    link.searchParams.set('seed', trial.seed)
    link.searchParams.set('ticket', ticket)
    byId('clock-bookmark').href = link.href
  }

  function selectTrial(value) {
    trial = data.cases.find(c => c.source === Number(byId('clock-source').value) &&
      c.seed === Number(byId('clock-seed').value))
    endpoints = { 31: collect(trial.readers[31]), 28: collect(trial.readers[28]) }
    const prior = data.forecasts[trial.source]
    set('ticket-total', '(1 to ' + n(trial.tickets) + ')')
    byId('ticket-input').max = String(trial.tickets)
    set('clock-forecast', 'For this source the earlier calibration predicted ' + n(prior.periods[31]) +
      ' credits at 31 and ' + n(prior.periods[28]) + ' at 28 per ' + n(prior.shared) + ' shared tickets.')
    const tbody = document.querySelector('#clock-enrolled tbody')
    tbody.replaceChildren()
    trial.enrolled.forEach(ordinal => {
      const row = tbody.insertRow()
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = n(ordinal)
      button.setAttribute('aria-label', 'Inspect ticket ' + n(ordinal))
      button.addEventListener('click', () => renderTicket(ordinal))
      row.insertCell().append(button)
      for (const u of [31, 28]) row.insertCell().textContent = n(endpoints[u].payments[ordinal - 1].clock)
    })
    const spans = u => trial.enrolled.slice(1).map((ordinal, i) => n(endpoints[u].payments[ordinal - 1].clock -
      endpoints[u].payments[trial.enrolled[i] - 1].clock)).join(' and ')
    set('clock-increments', 'The two measured intervals span ' + spans(31) + ' credits at 31, and ' +
      spans(28) + ' at 28.')
    const last = trial.sourceLast
    set('clock-departure', 'Station ' + trial.source + ' made its final payment to ' + last.payee +
      ' at its own credit ' + n(last.credit) + ', book entry ' + n(last.entry) + '.')
    for (const u of [31, 28]) {
      const reader = trial.readers[u]
      const prefix = 'Station ' + u + ' · '
      if (reader.cut === null) {
        set('cut-' + u, prefix + 'No local entry was causally reachable from that debit before closure.')
      } else {
        const amount = reader.receiptsFromCut
        set('cut-' + u, prefix + 'First reachable at own credit ' + n(endpoints[u].cutCredit) +
          ', book entry ' + n(reader.openBook + reader.cut) + '. Through closure it records ' + n(amount) +
          (amount === 1 ? ' receipt' : ' receipts') + ' of the ' + n(reader.clock.prediction) + ' needed for a full cycle.')
      }
      const c = reader.clock
      set('control-' + u, prefix + n(c.centralMismatches) + ' mismatches in ' + n(c.centralComparisons) +
        ' comparisons at lag ' + n(c.prediction) + '. At the rival lag of ' + n(c.rivalLag) + ', ' +
        n(c.rivalMismatches) + ' of ' + n(c.rivalComparisons) + ' comparisons differ.')
    }
    renderTicket(value)
    if (ticket === 1) auto.start()
  }
  const auto = autoPlay({first: 1, last: () => trial.tickets, at: () => ticket, go: renderTicket})
  document.querySelector('.ticket-nav').after(auto.element)

  set('clock-digest', data.archive)
  set('prior-digest', data.calibrationArchive)
  if (['0', '2'].includes(params.get('source'))) byId('clock-source').value = params.get('source')
  if (['1541', '1542'].includes(params.get('seed'))) byId('clock-seed').value = params.get('seed')
  byId('clock-source').addEventListener('change', () => selectTrial())
  byId('clock-seed').addEventListener('change', () => selectTrial())
  byId('ticket-input').addEventListener('change', e => renderTicket(e.target.valueAsNumber))
  byId('ticket-prev').addEventListener('click', () => renderTicket(ticket - 1))
  byId('ticket-next').addEventListener('click', () => renderTicket(ticket + 1))
  byId('clock-save').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'level-0-single-grant-two-clocks.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
  selectTrial(params.has('ticket') ? Number(params.get('ticket')) : undefined)
  return auto.stop
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'volume', className: 'meeting', markup, scripts: ['level-clocks-data.js'],
    start: () => start(options)});
}
