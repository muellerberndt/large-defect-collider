// The fifth observer’s book: four boundary totals of two releases, two field forecasts for
// observer 28 and the compact words of five local books.
import {mountPage, paramsOf, viewLink} from './view-kit.js';

const markup = `<p class="kicker">The repair law · Complete Level 0</p>
<h1>The fifth observer’s book</h1>
<p class="lede">Four observers count incoming payments after two different releases. Can their closing totals predict how many payments reach observer 28?</p>
<div class="preparations" aria-label="Compared preparations">
<div class="prep arm-a"><strong>A</strong><span>6 + 8<small>6,480 units at each station</small></span></div>
<div class="prep arm-b"><strong>B</strong><span>12 + 16<small>6,480 units at each station</small></span></div>
</div>
<div class="count-grid">
<section class="panel" aria-labelledby="boundary-title"><h2 id="boundary-title">Four boundary observers</h2>
<p>Count new receipts from the settled opening through the end of each release.</p>
<button type="button" class="disclose" id="boundary-toggle" aria-expanded="false" aria-controls="boundary-result">Reveal the four totals</button>
<div id="boundary-result" hidden><table class="data"><caption class="visually-hidden">New incoming payments for each preparation</caption><thead><tr><th scope="col">Observer</th><th scope="col" class="arm-a">A</th><th scope="col" class="arm-b">B</th></tr></thead><tbody id="boundary-table"></tbody></table>
<p class="note">All four totals agree. The entry-by-entry replay below shows where each pair of books first differs.</p></div></section>
<section class="panel" aria-labelledby="forecast-title"><h2 id="forecast-title">Observer 28</h2>
<p>Compare the two field forecasts with 28’s held reading.</p>
<details class="forecasts"><summary>Inspect the two forecasts</summary><p>The single-position model forecasts <strong id="coarse"></strong> receipts for each release. A field calibrated with station 28’s response forecasts <strong id="calibrated-a"></strong> for A and <strong id="calibrated-b"></strong> for B.</p></details>
<button type="button" class="disclose" id="inside-toggle" aria-expanded="false" aria-controls="inside-result">Reveal 28’s measured counts</button>
<div id="inside-result" hidden><div class="counts"><div class="arm-a"><small>A · new receipts</small><b id="inside-a"></b></div><div class="arm-b"><small>B · new receipts</small><b id="inside-b"></b></div></div>
<p id="inside-contrast" class="note"></p></div></section>
</div>
<section class="journal" aria-labelledby="journal-title"><div class="journal-head"><div><h2 id="journal-title">Compare the local words</h2>
<p>The same entry number in A and B identifies a position in two separate histories. Only an incoming payment advances the selected observer’s credit.</p></div>
<label for="reader">Observer<select id="reader"><option value="0">0 · Ada</option><option value="11">11 · Bea</option><option value="14">14</option><option value="35">35 · reference</option><option value="28">28 · interior</option></select></label></div>
<div class="word-menu"><button type="button" id="open-words" aria-expanded="false" aria-controls="playback">Open the local books</button>
<button type="button" id="mismatch">First different word</button></div>
<div id="playback" hidden><div class="seek"><button id="prev" aria-label="Previous local entry">←</button>
<label for="word"><span id="position"></span><input id="word" type="range" min="1" value="1" aria-label="Local entry after preparation"></label>
<button id="next" aria-label="Next local entry">→</button></div>
<div class="words" id="words" aria-live="polite"><div class="arm-a" id="word-a"></div><div class="arm-b" id="word-b"></div></div>
<p id="order" class="note"></p></div></section>
<details><summary>Calibration, controls and scope</summary>
<p>Both releases start from the same settled, stock-four Level 0 bank, hand seed <span id="seed"></span>. The sources, grant amounts, contact layout, working ports and common collector are supplied. The two preparations were selected using prior measurements. The 3D field is an effective description of these clock responses.</p>
<p>The model using one position per donor places its entire grant at the location inferred from the four boundary meters. The enriched model keeps those readings and uses a fifth measured response to spread each source load over the calibrated field. In a separate exposure 28 received a grant of 6,480 units. The measured responses across the working stations and reciprocity give this fifth calibration. Both models use the same five-node medium in this comparison. The calibration and the two source trials used separate settlements. The forecasts concern counts over a complete release and give no arrival order or travel time.</p>
<p id="controls"></p>
<p>The replay contains every compact word of the five selected stations in A and B. Each native byte includes a door operation and the five source marks. The archive digest identifies the original complete books.</p>
<code id="digest"></code></details>
<div class="bottom"><a href="experiments.html">All experiments</a><a href="./?view=clocks">Two clocks on one payment</a><a href="#" id="bookmark">Link to this comparison</a><button id="download" type="button">Download replay data</button></div>
<noscript>Enable JavaScript to reveal and compare the archived readings.</noscript>`;

function start(options) {
  const data = volumeEvidence
  const byId = id => document.getElementById(id)
  const number = n => n.toLocaleString('en-US')
  const params = paramsOf(options)
  const element = (tag, value, className) => {
    const node = document.createElement(tag)
    node.textContent = value
    if (className) node.className = className
    return node
  }

  // Each array is one complete local suffix. Posting a debit keeps this clock fixed.
  const journals = new Map()
  for (const [station, opening] of Object.entries(data.stations)) {
    const arms = ['A', 'B'].map(arm => {
      const bytes = Uint8Array.from(atob(data.arms[arm].words[station]), c => c.charCodeAt(0))
      const credits = new Uint32Array(bytes.length + 1)
      credits[0] = opening.openCredit
      bytes.forEach((b, i) => { credits[i + 1] = credits[i] + Number((b & 7) >= 3) })
      if (credits[bytes.length] - credits[0] !== data.arms[arm].counts[station]) {
        throw new Error('The receipt count disagrees with the archived book.')
      }
      return { bytes, credits }
    })
    const first = arms[0].bytes.findIndex((b, i) => b !== arms[1].bytes[i])
    journals.set(station, { arms, first: first < 0 ? null : first + 1 })
  }

  let station = journals.has(params.get('observer')) ? params.get('observer') : '0'
  let entry = Math.max(1, Math.trunc(Number(params.get('entry'))) || 1)
  const flags = new Set((params.get('show') || '').split(','))
  let boundaryOpen = flags.has('boundary')
  let insideOpen = flags.has('inside')
  let booksOpen = flags.has('books')
  const modal = (button, panel, open, expanded, collapsed) => {
    byId(panel).hidden = !open
    byId(button).setAttribute('aria-expanded', String(open))
    byId(button).textContent = open ? expanded : collapsed
  }
  const counts = data.arms
  const coarseRatio = counts.A.predictions.singlePosition['28'].split('/').map(Number)
  byId('coarse').textContent = 'about ' + number(Math.round(coarseRatio[0] / coarseRatio[1]))
  byId('calibrated-a').textContent = number(Number(counts.A.predictions.measuredLoad['28']))
  byId('calibrated-b').textContent = number(Number(counts.B.predictions.measuredLoad['28']))
  data.boundary.forEach(u => {
    const row = document.createElement('tr')
    const head = element('th', u === 0 ? '0 · Ada' : u === 11 ? '11 · Bea' : String(u))
    head.scope = 'row'
    row.append(head, element('td', number(counts.A.counts[u]), 'arm-a'), element('td', number(counts.B.counts[u]), 'arm-b'))
    byId('boundary-table').append(row)
  })
  const inner = data.interior
  byId('inside-a').textContent = number(counts.A.counts[inner])
  byId('inside-b').textContent = number(counts.B.counts[inner])
  byId('inside-contrast').textContent = 'Observer 28 counted ' + number(counts.B.counts[inner] - counts.A.counts[inner]) +
    ' more receipts in B. The field with the measured source loads gives both counts exactly.'
  byId('seed').textContent = String(data.seed)
  byId('controls').textContent = 'On two controls the models agree with the actual counts at 28. Equal grants at 11 and 28 give ' +
    number(counts['terminal-pair'].counts[inner]) + ' new receipts. Funding only the reference at 35 gives ' +
    number(counts.reference.counts[inner]) + '. Both controls use the same total dose of 12,960 units.'
  byId('digest').textContent = 'Native book archive SHA-256 · ' + data.archive

  function displayWord(id, arm, sheet) {
    const node = byId(id)
    node.replaceChildren(element('span', 'Preparation ' + arm, 'eyebrow'))
    const opening = data.stations[station]
    if (entry > sheet.bytes.length) {
      node.append(element('h3', 'Book closed'), element('p', number(sheet.bytes.length) + ' new entries in this release.'))
      return
    }
    const byte = sheet.bytes[entry - 1]
    const op = byte & 7
    const receipt = op >= 3
    const partner = receipt ? opening.incoming[op - 3] : opening.out[op]
    const action = (receipt ? 'Receives from ' : 'Pays ') + (partner === 40 ? 'collection' : partner)
    node.append(element('h3', action), element('p', 'Own credit ' + number(sheet.credits[entry]) +
      ' · book entry ' + number(opening.openVersion + entry)),
      element('small', 'Byte ' + byte + ' · ' + (receipt ? 'incoming slot ' + (op - 3) : 'outgoing side ' + op) +
        ' · source mask ' + (byte >> 3)))
  }

  function render() {
    const { arms, first } = journals.get(station)
    const max = Math.max(...arms.map(a => a.bytes.length))
    entry = Math.min(entry, max)
    byId('reader').value = station
    byId('word').max = String(max)
    byId('word').value = String(entry)
    byId('word').setAttribute('aria-valuetext', 'Local entry ' + number(entry) + ' after preparation')
    byId('position').textContent = 'Entry ' + number(entry) + ' of ' + number(max)
    byId('prev').disabled = entry === 1
    byId('next').disabled = entry === max
    byId('mismatch').disabled = first === null
    modal('boundary-toggle', 'boundary-result', boundaryOpen, 'Hide the four totals', 'Reveal the four totals')
    modal('inside-toggle', 'inside-result', insideOpen, 'Hide 28’s measured counts', 'Reveal 28’s measured counts')
    modal('open-words', 'playback', booksOpen, 'Close the local books', 'Open the local books')
    displayWord('word-a', 'A', arms[0])
    displayWord('word-b', 'B', arms[1])
    const compared = arms.every(a => entry <= a.bytes.length)
    const equal = compared && arms[0].bytes[entry - 1] === arms[1].bytes[entry - 1]
    byId('order').textContent = entry === first ? 'This is the first different compact word at this observer.' :
      !compared ? 'Only one release has a local entry at this position.' :
      equal ? 'The compact words match at this entry.' : 'The compact words differ at this entry.'
    const target = viewLink('volume')
    target.searchParams.set('observer', station)
    target.searchParams.set('entry', String(entry))
    const shows = [boundaryOpen && 'boundary', insideOpen && 'inside', booksOpen && 'books'].filter(Boolean)
    if (shows.length) target.searchParams.set('show', shows.join(','))
    byId('bookmark').href = target.href
  }

  byId('boundary-toggle').addEventListener('click', () => { boundaryOpen = !boundaryOpen; render() })
  byId('inside-toggle').addEventListener('click', () => { insideOpen = !insideOpen; render() })
  byId('open-words').addEventListener('click', () => { booksOpen = !booksOpen; render() })
  byId('reader').addEventListener('change', e => { station = e.target.value; entry = 1; render() })
  byId('prev').addEventListener('click', () => { entry--; render() })
  byId('next').addEventListener('click', () => { entry++; render() })
  byId('word').addEventListener('input', e => { entry = Number(e.target.value); render() })
  byId('mismatch').addEventListener('click', () => { booksOpen = true; entry = journals.get(station).first; render() })
  byId('download').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'level-0-five-observers.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
  render()
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'volume', className: 'meeting', markup, scripts: ['level-volume-data.js'],
    start: () => start(options)});
}
