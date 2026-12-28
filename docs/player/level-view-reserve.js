// The reserve at 1577: three payments, a resident unit and the later refill, read from
// eight native histories. The generated data script holds the extract.
import {autoRun, mountPage, viewLink} from './view-kit.js';

const markup = `  <div class="kicker">The repair law · Bounded Level 202 · Native records</div>
  <h1>The reserve at 1577</h1>
  <p class="lede">1456 sends its 408th payment on side 1. Observer 1577 receives it at credit 1221 in every trial. What remains after 1577 pays its three neighbours?</p>
  <div class="options">
    <label>Opening at 1577
      <select id="opening"><option value="0">Default · 4 units</option><option value="1577">One extra · 5 units</option></select>
    </label>
    <div><span class="eyebrow" id="releases">Release</span>
      <div class="strip" role="group" aria-labelledby="releases" id="arms">
        <button value="None">None</button><button value="A">A</button><button value="B">B</button><button value="Both">Both</button>
      </div>
    </div>
    <a href="./?view=donor">Compare two clocks at 1460’s donor threshold ↗</a>
    <a href="./?view=funded">Earlier detector at 1712 ↗</a>
  </div>
  <div class="bench">
    <section class="map" aria-label="Recorded contacts">
      <div class="maphead"><span class="eyebrow">Payment book</span><span id="position"></span></div>
      <div id="contacts"></div>
      <div id="steps">
        <button aria-label="Previous contact" id="previous">←</button>
        <input aria-label="Selected contact" id="seek" type="range" min="1" max="5" value="4">
        <button aria-label="Next contact" id="forward">→</button>
      </div>
      <div id="ends" aria-live="polite"><div id="payer"></div><div id="receiver"></div></div>
    </section>
    <section class="readout" aria-live="polite">
      <div class="eyebrow" id="current"></div>
      <h2 id="headline"></h2>
      <div id="ledger"></div>
      <p id="interpret"></p>
      <p id="refill"></p>
    </section>
  </div>
  <p class="note">Supplied: the opening of the bounded patch, the extra unit at 1577, the returns that A and B install before service and the choice of the five contacts shown.</p>
  <div class="bottom">
    <button id="download">Save eight records (JSON)</button><a id="bookmark" href="./?view=reserve">Link to this contact</a>
  </div>
  <details><summary>What do the observers measure?</summary>
    <p>A prepares a return from 1339 to 1224. B prepares a return from 1343 to 1460. Both choices are installed before service. The four-unit opening and the opening with one extra unit at 1577 each have their own blank trial.</p>
    <p>1577 counts one unit for each incoming payment and subtracts one for each debit. One resident unit must stay. With B the balance after the three payments falls by one compared with the same opening without B. Adding a unit to 1577 increases the balance by exactly one. Later funding makes up the difference before payment 409.</p>
    <p>The original B comparison was selected after inspection. The added unit at 1577 tested the calibration separately. For B and both releases, the earlier intake at 1456 certifies the same service opportunity for the matched contact as in the blank. The receiver’s credit alone cannot certify it.</p>
    <p>These are five selected contacts per settled run. The intervening receipts are counted from 1577’s credits, and their senders are outside this extract. Versions count all journal entries. Credits count incoming payments only. No elapsed time or particle energy is inferred.</p>
    <div id="checks"></div>
  </details>`;

function start(options) {
  const find = id => document.getElementById(id)
  const url = viewLink('reserve', options)
  const params = url.searchParams
  const buttons = [...document.querySelectorAll('#arms button')]
  const names = ['Receipt', 'Spend 1', 'Spend 2', 'Spend 3', 'Next issue']
  let release = params.get('release')
  if (!buttons.some(b => b.value === release)) release = 'B'
  find('opening').value = params.get('grant') === '1577' ? '1577' : '0'
  const initial = Number(params.get('contact'))
  let position = Number.isInteger(initial) && initial >= 1 && initial <= 5 ? initial - 1 : 0

  const contacts = names.map(name => {
    const button = document.createElement('button')
    for (const label of [name, '', '']) {
      const span = document.createElement('span')
      span.textContent = label
      button.append(span)
    }
    find('contacts').append(button)
    return button
  })

  function balance(label, n) {
    const row = document.createElement('div'), strip = document.createElement('span')
    strip.setAttribute('aria-hidden', 'true')
    for (let i = 0; i < 6; i++) {
      const dot = document.createElement('i')
      dot.className = i === 0 ? 'resident' : i < n ? 'live' : ''
      strip.append(dot)
    }
    const value = document.createElement('strong')
    value.textContent = n
    row.append(label, strip, value)
    return row
  }

  function draw(step) {
    position = step
    const grant = Number(find('opening').value) || null
    const row = reserveRecords.rows.find(r => r.release === release && r.extraAt === grant)
    const {receipt, group} = row
    const {before, after, paid, nextIssue} = group
    const extra = paid[0][4] - receipt[7]
    const refill = nextIssue.newCredits
    const events = [receipt, ...paid, nextIssue.payment]
    const [source, , , version, credit, payee, arrive, received] = events[position]
    buttons.forEach(b => b.setAttribute('aria-pressed', b.value === release))
    contacts.forEach((b, i) => {
      const [from, side, ordinal, , , to] = events[i]
      b.children[1].textContent = `${from} → ${to}`
      b.children[2].textContent = `Side ${side} · ${ordinal}`
      b.setAttribute('aria-pressed', i === position)
    })
    find('payer').textContent = `${source} pays · credit ${credit} · v${version}`
    find('receiver').textContent = `${payee} receives · credit ${received} · v${arrive}`
    find('position').textContent = `Contact ${position+1} of 5`
    find('previous').disabled = position === 0
    find('forward').disabled = position === 4
    find('seek').value = position + 1
    const balanceNow = [before-extra, before-1, before-2, after, after+refill-1][position]
    find('current').textContent = `1577 · ${names[position]} · credit ${position ? credit : received}`
    find('headline').textContent = `${balanceNow} ${balanceNow === 1 ? 'unit' : 'units'} after this contact`
    find('ledger').replaceChildren(
      balance('On receipt', before-extra),
      balance('Before spending', before),
      balance('After three', after),
      balance('Before next issue', after+refill)
    )
    find('interpret').textContent = (extra
      ? '1577 receives one more payment before spending. '
      : '1577 starts spending directly after the receipt. ') +
      `Three payments leave ${after} ${after === 1 ? 'unit' : 'units'}. One resident unit stays in reserve (amber).`
    find('refill').textContent = `Then ${refill} new credits bring the balance to ${after+refill}. At its credit ${nextIssue.payment[4]}, 1577 pays 1704 again. Later receipts have made up the difference between releases.`
    find('checks').textContent = `Selected history\n${row.history}\n\nreserve.json · SHA-256\n${reserveRecords.sha256}`
    params.set('grant', grant || 0)
    params.set('release', release)
    params.set('contact', position + 1)
    find('bookmark').href = url.href
  }

  for (const button of buttons) button.onclick = () => { release = button.value; draw(position) }
  contacts.forEach((b, i) => { b.onclick = () => draw(i) })
  find('opening').onchange = () => draw(position)
  find('previous').onclick = () => draw(position - 1)
  find('forward').onclick = () => draw(position + 1)
  find('seek').oninput = e => draw(Number(e.target.value) - 1)
  find('download').onclick = () => {
    const link = document.createElement('a')
    const json = JSON.stringify(reserveRecords, null, 2) + '\n'
    link.href = URL.createObjectURL(new Blob([json], {type: 'application/json'}))
    link.download = 'level-reserve.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  draw(position)
  const auto = autoRun({last: () => 4, at: () => position, go: draw})
  find('arms').parentElement.after(auto.label)
  if (!position) auto.start()
  return auto.stop
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'reserve', className: 'meeting', markup, scripts: ['level-reserve-data.js'],
    start: () => start(options)});
}
