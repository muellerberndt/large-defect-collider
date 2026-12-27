// Two clocks at the donor threshold: the interval between two numbered payments from 1577
// on the clocks of 1577 and 1704, for seven opening stocks at 1460. Native records only.
import {mountPage, viewLink} from './view-kit.js';

const markup = `  <div class="kicker">The repair law · Bounded Level 202 · Native records</div>
  <h1>Two clocks at the donor threshold</h1>
  <p class="lede">Only observer 1460’s opening stock changes. Between two numbered payments from 1577 to 1704, how many credits does each observer record, and what can 1704 spend?</p>
  <div class="controls"><div><h2>Opening units at 1460</h2><p>Bar height gives the interval on 1704’s receipt clock.</p></div>
    <label>Payments from 1577<select id="interval"><option value="407">407 to 408</option><option value="408" selected>408 to 409</option><option value="409">409 to 410</option><option value="410">410 to 411</option></select></label></div>
  <div id="stocks" role="group" aria-label="Opening units at observer 1460"></div>
  <div class="bench" aria-live="polite"><section class="map">
    <span class="eyebrow">1577 / 1704</span><h2>Interval on each clock</h2><div class="summary" id="span"></div>
    <table class="datagrid"><thead><tr><th scope="col">Payment</th><th scope="col">1577 issues</th><th scope="col">1704 receives</th></tr></thead><tbody id="events"></tbody></table>
    <p>Each cell gives a local credit and journal version. Versions count both incoming and outgoing entries.</p>
  </section><section class="readout">
    <span class="eyebrow">Inside this interval</span><h2>What 1704 spends</h2><div class="summary" id="pays"></div>
    <table class="datagrid"><thead><tr><th scope="col">Payee · payment</th><th scope="col">1704 issues</th><th scope="col">Payee receives</th></tr></thead><tbody id="issues"></tbody></table>
  </section></div>
  <section id="order" class="readout" aria-live="polite"><span class="eyebrow">Opposite payments · 408 and 406</span><h2>Which observer issues first?</h2>
    <p id="verdict"></p><div class="orders"><div><h3>1577’s book</h3><ol id="at1577"></ol></div><div><h3>1704’s book</h3><ol id="at1704"></ol></div></div>
    <p>Each observer follows its own entries in order. A receipt followed by an issue establishes a causal path, even when both entries share a credit.</p>
  </section>
  <p class="note">Supplied: the opening stock at 1460, the four units, hands and priorities of every other working register and the choice of the payments compared.</p>
  <div class="bottom"><a href="./?view=reserve">Reserve at 1577 ↗</a><a href="./?view=occupation">Two payments at 1230 ↗</a><a id="bookmark" href="./?view=donor">Link to this comparison</a><button type="button" id="download">Save seven records</button></div>
  <details><summary>Preparation and evidence</summary><p>All other working registers start at four units with the standard hands and priorities. The ordinary law settles the bounded Level 202 patch. These readings come from opening the seven full native journals. An extra unit at 1704 in a separate control removed the difference between three and four source units on the interval from payment 408 to 409. The displayed threshold depends on the preparation.</p><p>The portable extract includes five matched contacts from 1577, intervening spending at 1704 and the opposite payment. The history and archive digests identify each full native history among the published runs LIR-01-PATCH-202, LIR-01-PATCH-DOSE and LIR-01-PATCH-SOURCES.</p><div id="checks"></div></details>`;

function start(options) {
  const byId = id => document.getElementById(id)
  const url = viewLink('donor', options)
  let stock = Number(url.searchParams.get('stock'))
  let number = Number(url.searchParams.get('from'))
  if (!Number.isInteger(stock) || stock < 1 || stock > 7) stock = 4
  if (!Number.isInteger(number) || number < 407 || number > 410) number = 408
  const element = (name, value) => {
    const node = document.createElement(name)
    if (value !== undefined) node.textContent = value
    return node
  }
  const trials = donorEvidence.trials
  const stockButtons = trials.map(t => {
    const button = element('button')
    button.type = 'button'
    button.addEventListener('click', () => { stock = t.stock; show() })
    byId('stocks').append(button)
    return button
  })
  const row = values => {
    const tr = element('tr')
    values.forEach(value => tr.append(element('td', value)))
    return tr
  }
  const place = (verb, n, v, c) => ({v, text: `${verb} #${n} · credit ${c} · v${v}`})
  function ordered(id, events) {
    byId(id).replaceChildren(...events.sort((a,b) => a.v-b.v).map(e => element('li', e.text)))
  }
  function show() {
    const index = number - 407
    const trial = trials[stock-1]
    const [first, last] = trial.contacts.slice(index,index+2)
    byId('interval').value = number
    trials.forEach((t,i) => {
      const [a,b] = t.contacts.slice(index,index+2)
      const span = b[7]-a[7]
      const bar = element('i')
      bar.style.height = (8+span*8)+'px'
      bar.setAttribute('aria-hidden','true')
      stockButtons[i].replaceChildren(element('span',span+' cr'),bar,element('b',t.stock))
      stockButtons[i].setAttribute('aria-pressed',String(t.stock===stock))
      stockButtons[i].setAttribute('aria-label',`Opening ${t.stock} units, 1704 measures ${span} credits`)
    })
    byId('span').textContent = `${last[4]-first[4]} / ${last[7]-first[7]} credits`
    byId('pays').textContent = trial.spending[index].length+' payments'
    byId('events').replaceChildren(...[first,last].map(e=>row(['#'+e[2],e[4]+' · v'+e[3],e[7]+' · v'+e[6]])))
    byId('issues').replaceChildren(...trial.spending[index].map(e=>row([e[5]+' · #'+e[2],e[4]+' · v'+e[3],e[7]+' · v'+e[6]])))
    const a = trial.contacts[1], b = trial.contacts[2], rev = trial.reverse
    ordered('at1577',[place('Issue',408,a[3],a[4]),place('Receive',406,rev[6],rev[7]),place('Issue',409,b[3],b[4])])
    ordered('at1704',[place('Receive',408,a[6],a[7]),place('Issue',406,rev[3],rev[4]),place('Receive',409,b[6],b[7])])
    let verdict = 'The local orders allow both issues before the opposite receipt.'
    if (a[6]<rev[3]) verdict = '1577 issues first. 1704 receives #408 before issuing #406.'
    if (rev[6]<a[3]) verdict = '1704 issues first. 1577 receives #406 before issuing #408.'
    byId('verdict').textContent = verdict
    byId('checks').textContent = `Native history\n${trial.history}\n\nSource archive\n${trial.archive}\n\nArchive SHA-256\n${trial.sha256}`
    url.searchParams.set('stock',stock)
    url.searchParams.set('from',number)
    byId('bookmark').href = url.href
  }
  byId('interval').addEventListener('change', e => { number = Number(e.target.value); show() })
  byId('download').addEventListener('click', () => {
    const link = element('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(donorEvidence,null,2)+'\n'],{type:'application/json'}))
    link.download = 'level-donor-readings.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),1000)
  })
  show()
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'donor', className: 'meeting', markup, scripts: ['level-donor-data.js'],
    start: () => start(options)});
}
