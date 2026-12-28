// Six-port scattering on complete Level 0. Six outlet stations count their payments to
// collection and send the counts through paid markers that reach Ada’s and Bea’s books. Six
// boundary books tell three-source preparations apart, and one unit released at station 21 is
// followed payment by payment to collection. The records are level-scattering-data.js and
// level-tree-flight-data.js, written and verified by tools/level-scattering.py and
// tools/level-tree-flight.py; tools/level-scattering-browser.py and
// tools/level-tree-flight-browser.py check the page.
import {autoRun, mountPage, paramsOf, viewLink} from './view-kit.js';

const markup = `<p class="kicker">The repair law · Six-port scattering · Complete Level 0</p>
<h1>Which outlet stayed quiet?</h1>
<p class="lede">Six stations count their own payments to collection. Each sends its count to Ada and Bea. Open one scientist’s book and read the reports as the paid markers arrive.</p>
<p><a href="#boundary-memory">Compare three-source preparations with one later probe</a> · <a href="#tree-flight">Follow one unit from station 21</a></p>
<div class="clock-settings"><label>Exposure<select id="trial"><option value="withheld">Withhold the unit at 32</option><option value="full">Fund all six outlets</option><option value="overfill">Give 32 an extra unit</option><option value="changed">Withhold 32 · change its report</option><option value="orbit">6,480 five-source trials</option></select></label>
<label>Opening<select id="seed"><option value="1553">1553 · standard intake</option><option value="1559">1559 · reversed intake</option></select></label>
<label>Private book<select id="reader"><option value="0">Ada · station 0</option><option value="11">Bea · station 11</option></select></label></div>
<div class="count-grid"><section class="panel"><h2>Delivered reports</h2><p id="exposure"></p>
<table class="data"><caption class="visually-hidden">Values decoded so far, by sending outlet</caption><thead id="headings"></thead><tbody id="reports"></tbody></table><p id="summary" class="note" aria-live="polite"></p><button type="button" id="confirm">Read peer’s acknowledgement</button><p id="ack-reading" class="note" aria-live="polite"></p></section>
<section class="panel"><h2>Paid marker</h2><p id="marker-position"></p>
<div class="counts"><div class="arm-b"><small id="who"></small><b id="credit"></b></div></div><p id="entry"></p><p id="stamp"></p><p id="bit" class="note"></p>
<div class="word-menu"><button id="back" type="button">Previous marker</button><button id="next" type="button">Next marker</button><button id="finish" type="button">Read all six reports</button></div>
</section></div>
<details id="bench"><summary>Compare with the six outlets’ own books</summary><p id="bench-reading"></p><p>The scientists receive each reporter’s encoded reading. In the changed-message control, outlet 32 flips its low bit after the science exposure. Its collecting book can be inspected separately here.</p></details>
<details><summary>Compare the isolated and two-unit experiments</summary><p>These are pooled records from separate source trials on the selected opening. Joint exposure gives the pair together. Each trial runs to collection.</p>
<div class="clock-settings"><label>Isolated source<select id="single"><option>32</option><option>33</option><option>34</option><option>35</option><option>36</option><option>37</option></select></label>
<label>Joint sources<select id="pair"><option value="33">32 and 33</option><option value="34">32 and 34</option><option value="35">32 and 35</option></select></label></div><p id="single-reading"></p><p id="pair-reading"></p><p id="comparison" class="note"></p></details>
<details id="boundary-memory"><summary>Which three stations supplied the units?</summary>
<p>All 20 choices of three sources sent one payment to each of the same three outlets. Compare two preparations, then fund all six boundary stations once and read their first outgoing sides. This panel pools the six stations’ own books.</p>
<div class="clock-settings">
<label>Prepared bank<select id="probe-seed"><option value="1553">1553 · appointment 72</option><option value="1559">1559 · appointment 35</option></select></label>
<label>Preparation A<select id="probe-left"></select></label><label>Preparation B<select id="probe-right"></select></label></div>
<p id="probe-outlets" class="note"></p>
<div class="word-menu"><button type="button" id="probe-read">Read first probe</button><button type="button" id="probe-repeat" disabled>Read repeated probe</button><button type="button" id="probe-reset" disabled>Show collection only</button></div>
<div id="probe-records" hidden><table class="data"><caption id="probe-stage">First payment at each boundary station</caption>
<thead><tr><th scope="col">Station</th><th scope="col">Preparation A</th><th scope="col">Preparation B</th></tr></thead><tbody id="probe-tickets"></tbody></table></div>
<p class="note" id="probe-verdict" aria-live="polite"></p>
<details><summary>How the sources are inferred</summary>
<p>The decoder uses the shared outlet counts, the six measured first sides and a calibrated opening. A station pays in cyclic side order. Its opening side, collecting count and later first side fix how many of its sides fired. The contact map and the earlier sides of the interior stations determine which payments came back. A station's outgoing count minus its incoming count gives its grant.</p>
<p>The own-clock credits date the readings. The decoder receives the side numbers, outlet counts and calibration independently of the source choices on the menu. The second funded probe returns the same side readings on the same specimen as the clocks advance.</p>
<p>Under a quantum description in which the prepared source subsets are mutually orthogonal basis states with sharp detector readings, these 20 distinguishable responses require 20 orthogonal record alternatives beyond the shared outlet pattern. The experiment uses funded basis preparations. A coherent superposition and an exchange phase require separate measurements.</p>
</details></details>
<details id="tree-flight"><summary>Follow one unit from station 21</summary>
<p>Release one unit at station 21. Each working station can match the payment in its own book to the receipt at its neighbour. Station 40 is collection. Read the flight one transfer at a time.</p>
<div class="clock-settings"><label>Recorded flight<select id="tree-opening"></select></label></div>
<div class="word-menu"><button type="button" id="tree-back">Previous transfer</button><button type="button" id="tree-next">Next transfer</button><button type="button" id="tree-finish">Read to collection</button><button type="button" id="tree-reset">Start over</button></div>
<div aria-live="polite"><h2 id="tree-step"></h2><p id="tree-payment"></p><p id="tree-receipt"></p>
<p><strong>Transfers so far</strong><br><span id="tree-path"></span></p>
<p><strong>Route after erasing closed excursions</strong><br><span id="tree-survivors"></span></p><p id="tree-loop" class="note"></p><p id="tree-ticks"></p></div>
<div id="tree-last" hidden><h3>Last payments on the surviving route</h3><ul id="tree-issues"></ul><h3>Can both receipt clocks tick at fixed rates?</h3><p id="tree-clock-result"></p></div>
<details id="tree-model"><summary>How often does 21 → 32 → collection survive?</summary>
<p id="tree-forecast"></p><p id="tree-samples"></p><p id="tree-orbit"></p><p id="tree-control"></p>
<p>The last departures define the measured route. This count tests a joint occupancy forecast. A classical distribution over the same recorded trees gives the same count. A phase-sensitive reading would distinguish further effective descriptions.</p>
</details>
<details id="tree-literal"><summary>Which first payments did station 32 make?</summary>
<p id="tree-literal-exposure"></p><ul id="tree-literal-counts"></ul><p>These are the first one or two payments of the actual flight. Each receiving neighbour pays the second leg when the first leg reaches it.</p>
</details></details>
<details><summary>Preparation, message code and scope</summary>
<p>An outlet counts debits through its own collecting side in a supplied clearance window. For a single exposure each sends a two-bit count, high bit first. For the orbit it sends the number of zero counts in thirteen bits, a flag for any double and a flag for any mismatch with its own reversed isolated calibration. Each outlet first recorded all 6,480 isolated releases from 32. The five-source exposures then continued on the same bank.</p>
<p>Each slot starts and ends with ordinary marker grants to Ada and Bea. A one adds a pulse at the scheduled reporting outlet. Its dose depends on that outlet’s calibrated receiving response. A zero adds no such pulse. Each scientist reads the first direct receipt from the other scientist in the announced marker window. The carried credit, corrected for the ordering of its own direct debit, gives the peer’s credit before that marker. Successive differences carry the bits.</p>
<p>The gate windows, reporter identities, code, laboratory funding and clearance between exposures are supplied. The finite exclusion concerns occupied boundary ports under the named preparations. Work counts debits. No energy, spin or exchange phase is measured by this readout.</p><p>Original paid-readback archive SHA-256 <code id="digest"></code></p></details>
<p class="note">Supplied: the gate windows, reporter identities, message code, laboratory funding and clearance between exposures, the calibrated opening of the source decoder and the sampled preparation indices of the flights from station 21.</p>
<div class="bottom"><a href="experiments.html">All experiments</a><a href="#" id="bookmark">Link to this marker</a><button type="button" id="save">Download replay data</button></div><noscript>Enable JavaScript to read the paid records.</noscript>`;

// The six outlets and their paid reports in one scientist’s book.
function outlets(query) {
  const data = scatterEvidence
  const byId = id => document.getElementById(id)
  const set = (id, value) => { byId(id).textContent = value }
  const fmt = n => n.toLocaleString('en-US')
  const list = a => a.map(fmt).join(', ')
  let at = 0
  let seen = []
  let bits = []
  let readings = []
  let width = 2
  let orbit = false
  let reader, seed, trial

  // This function receives exactly one observer's page and the public meter calibration.
  function decode(page, threshold) {
    const words = Uint8Array.from(atob(page.words), c => c.charCodeAt(0))
    const credits = new Uint32Array(words.length + 1)
    credits[0] = page.creditAtStart
    words.forEach((w, i) => { credits[i + 1] = credits[i] + ((w & 7) >= 3) })
    const marks = page.markerWindows.map(([begin, end]) => {
      let intake = -1, issue = -1
      for (let i = begin - page.versionAtStart; i < end - page.versionAtStart; i++) {
        if (intake < 0 && (words[i] & 7) === page.directIntakeCode) intake = i
        if (issue < 0 && (words[i] & 7) === page.directIssueCode) issue = i
      }
      if (intake < 0 || issue < 0) throw new Error('Missing paid marker')
      const credit = credits[intake + 1]
      const stamp = page.carriedPeerCredit[credit - page.creditAtStart - 1]
      const correction = Number(issue < intake)
      return { credit, entry: page.versionAtStart + intake + 1, stamp, correction, claimed: stamp - correction }
    })
    const signals = marks.slice(1).map((b, i) => ({ delta: b.claimed - marks[i].claimed,
      bit: Number(b.claimed - marks[i].claimed > threshold) }))
    return { marks, signals }
  }

  function select(ordinal = 0) {
    reader = Number(byId('reader').value)
    seed = byId('seed').value
    trial = byId('trial').value
    orbit = trial === 'orbit'
    width = orbit ? 15 : 2
    const page = data.cases[seed + '/' + trial].pages[reader]
    const r = decode(page, data.calibration.meters[11 - reader].zero[1])
    seen = r.marks
    bits = r.signals
    if (bits.length !== width * 6) throw new Error('Incomplete report')
    const number = (pos, length) => bits.slice(pos, pos + length).reduce((v, b) => 2 * v + b.bit, 0)
    readings = Array.from({ length: 6 }, (_, i) => orbit ?
      [number(width * i, 13), bits[width * i + 13].bit, bits[width * i + 14].bit] : [number(width * i, 2)])
    at = Math.max(0, Math.min(bits.length, Number.isSafeInteger(ordinal) ? ordinal : 0))
    const title = orbit ? ['Outlet', 'Zeros', 'Double?', 'Miss?'] : ['Outlet', 'Collected']
    const tr = document.createElement('tr')
    title.forEach(s => { const th = document.createElement('th'); th.textContent = s; th.scope = 'col'; tr.append(th) })
    byId('headings').replaceChildren(tr)
    set('exposure', orbit ? 'Each outlet reports how often it stayed quiet, whether it ever collected twice and whether any reverse-order forecast missed.' :
      'Each outlet reports its count through clearance. Read the two bits in its assigned slots.')
    set('who', reader === 0 ? 'Ada’s receipt clock' : 'Bea’s receipt clock')
    set('digest', data.archive.readback)
    const bench = data.cases[seed + '/' + trial].bench
    set('bench-reading', orbit ? 'At outlets 32 to 37 the measured numbers of quiet exposures were ' +
      list(bench.map(x => x[0])) + '. Double flags ' + list(bench.map(x => x[1])) + '. Mismatch flags ' + list(bench.map(x => x[2])) + '.' :
      'Outlets 32 to 37 directly counted ' + list(bench) + ' payments to collection.')
    render()
    references()
    if (!at) auto.start()
  }

  function render() {
    byId('confirm').disabled = at !== bits.length
    set('ack-reading', '')
    const tbody = byId('reports')
    tbody.replaceChildren()
    const completed = Math.floor(at / width)
    readings.forEach((nums, i) => {
      const tr = tbody.insertRow()
      const h = document.createElement('th')
      h.scope = 'row'; h.textContent = String(i + 32); tr.append(h)
      nums.forEach((num, j) => { tr.insertCell().textContent = i < completed ? (j ? (num ? 'Yes' : 'No') : fmt(num)) : '…' })
    })
    const m = seen[at]
    set('marker-position', at === 0 ? 'Opening marker' : 'Message slot ' + at + ' of ' + bits.length + ' · outlet ' + (32 + Math.floor((at - 1) / width)))
    set('credit', fmt(m.credit))
    set('entry', 'Local book entry ' + fmt(m.entry) + ' · direct receipt from station ' + (11 - reader) + '.')
    set('stamp', 'Carried peer credit ' + fmt(m.stamp) + ' · local ordering correction ' + m.correction + ' · corrected mark ' + fmt(m.claimed) + '.')
    set('bit', at === 0 ? 'The next marker supplies the first difference.' :
      'Peer-credit advance ' + bits[at - 1].delta + ' · threshold ' + data.calibration.meters[11 - reader].zero[1] +
      ' · decoded bit ' + bits[at - 1].bit + '.')
    if (completed < 6) set('summary', completed + ' of 6 outlet reports complete.')
    else if (orbit) set('summary', 'All six reports arrived. The number of quiet outlet readings across the trials is ' +
        fmt(readings.reduce((sum, a) => sum + a[0], 0)) + '.')
    else {
      const quiet = readings.flatMap((a, i) => a[0] === 0 ? [32 + i] : [])
      const doubled = readings.flatMap((a, i) => a[0] > 1 ? [32 + i] : [])
      set('summary', 'The delivered counts sum to ' + readings.reduce((a, b) => a + b[0], 0) +
        '. Quiet outlets · ' + (quiet.join(', ') || 'none') + '. Outlets with multiple counts · ' + (doubled.join(', ') || 'none') + '.')
    }
    byId('back').disabled = at === 0
    byId('next').disabled = byId('finish').disabled = at === bits.length
    byId('bookmark').href = viewLink('scattering', { seed, trial, reader, marker: at }).href
  }
  function references() {
    const u = byId('single').value
    const single = data.single[seed][u]
    set('single-reading', 'Isolated grants at ' + u + ' · ' + fmt(single.shots) + ' trials. At outlets 32 to 37 the counts were ' +
      list(single.outlets) + '. The isolated paths cost ' + fmt(single.workRange[0]) + ' to ' + fmt(single.workRange[1]) + ' debits each.')
    const other = byId('pair').value
    const pair = data.pair[seed + '/32-' + other]
    set('pair-reading', 'Sources 32 and ' + other + ' · ' + fmt(pair.pairs) + ' joint trials. ' + fmt(pair.withinTrialDoubleOccupation) +
      ' trials had a recorded intermediate double occupation. Both units left at the same outlet in ' + fmt(pair.bothAbsorbedSame) + ' trials.')
    set('comparison', 'From the isolated fractions, independent inputs in distinct modes predict a same-outlet fraction of ' +
      pair.independentDifferentModes + '. An ideal indistinguishable-boson model with a single resolved mode at each outlet predicts ' +
      pair.independentIdenticalBosons + '. These are conditional comparators.')
  }
  const auto = autoRun({last: () => bits.length, at: () => at, go: i => { at = i; render() }})
  byId('reader').closest('label').after(auto.label)
  for (const id of ['seed', 'trial', 'reader']) {
    const q = query.get(id)
    if (Array.from(byId(id).options).some(o => o.value === q)) byId(id).value = q
    byId(id).addEventListener('change', () => select())
  }
  byId('confirm').addEventListener('click', () => {
    const ack = data.cases[seed + '/' + trial].confirmations[reader]
    const { marks, signals } = decode(ack, data.calibration.meters[11 - reader].zero[1])
    const start = reader === 0 ? 4 : 0
    const code = signals.slice(start, start + 4).reduce((sum, s) => 2 * sum + s.bit, 0)
    const stamp = marks[start + 4]
    const message = code < 6 ? 'one quiet outlet, station ' + (32 + code) :
      ({ 6: 'all six collected once', 7: 'at least one multiple collection', 8: 'another outlet pattern',
         9: '6,480 quiet outlet readings, with no reported double or reverse-order miss', 10: 'orbit check failed' })[code]
    set('ack-reading', 'Station ' + (11 - reader) + ' sent code ' + code + ' · ' + message +
      '. The last bit arrived on own credit ' + fmt(stamp.credit) + ', book entry ' + fmt(stamp.entry) + '.')
  })
  byId('single').addEventListener('change', references)
  byId('pair').addEventListener('change', references)
  byId('back').addEventListener('click', () => { at--; render() })
  byId('next').addEventListener('click', () => { at++; render() })
  byId('finish').addEventListener('click', () => { at = bits.length; render() })
  byId('save').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'six-outlet-scattering.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
  select(Number(query.get('marker')))
}

// Three-source preparations and the first outgoing payments of the six boundary stations.
function memory(listen) {
  const byId = id => document.getElementById(id)
  const ports = [32, 33, 34, 35, 36, 37]
  const openings = scatterEvidence.memory.openings
  const name = chosen => chosen.join(', ')
  const fromMask = mask => ports.filter(u => mask & (1 << (u - 32)))
  const selectors = ['probe-left', 'probe-right'].map(byId)
  let stage = 0

  function selectedBank() {
    return openings[byId('probe-seed').value]
  }

  function inputFromReadings(bank, tickets) {
    const counts = Array(6).fill(0)
    const flights = []
    const hands = bank.openingSides.slice()
    for (const [u, next] of tickets) {
      const index = u - 32
      const collectingCount = Number(bank.outlets.includes(u))
      let side = hands[u]
      const targets = []
      while (side !== next || targets.filter(v => v === bank.sink).length !== collectingCount) {
        if (targets.length === 3) throw Error('No legal boundary prefix')
        targets.push(bank.near[u][side])
        side = (side + 1) % 3
      }
      counts[index] = targets.length
      flights.push(...targets.filter(v => v !== bank.sink))
    }
    for (let u of flights) {
      while (u < 32) {
        const next = bank.near[u][hands[u]]
        hands[u] = (hands[u] + 1) % 3
        u = next
      }
      if (!ports.includes(u)) throw Error('Unexpected interior destination')
      counts[u - 32] -= 1
    }
    if (!counts.every(n => n === 0 || n === 1)) throw Error('Invalid local balance')
    return ports.filter((_, i) => counts[i] === 1)
  }

  function render() {
    const bank = selectedBank()
    const selected = selectors.map(s => bank.trials[s.value])
    byId('probe-outlets').textContent = 'In both preparations, stations ' + name(bank.outlets) +
      ' each recorded one payment to collection. Every other outlet recorded zero.'
    byId('probe-read').disabled = stage !== 0
    byId('probe-repeat').disabled = stage !== 1
    byId('probe-reset').disabled = stage === 0
    byId('probe-records').hidden = stage === 0
    const rows = byId('probe-tickets')
    rows.replaceChildren()
    const verdict = byId('probe-verdict')
    if (!stage) {
      verdict.textContent = 'Collection alone leaves all 20 source triples possible.'
      return
    }
    const reports = selected.map(trial => stage === 1 ? trial.first : trial.repeated)
    byId('probe-stage').textContent = (stage === 1 ? 'First' : 'Repeated') +
      ' boundary probe · each station’s first outgoing payment'
    for (const [index, u] of ports.entries()) {
      const tr = rows.insertRow()
      const station = document.createElement('th')
      station.scope = 'row'
      station.textContent = String(u)
      tr.append(station)
      for (const tickets of reports) {
        const [, side, clock, target] = tickets[index]
        const cell = tr.insertCell()
        cell.textContent = 'Side ' + side + ' → ' + (target === bank.sink ? 'collection' : target)
        cell.append(document.createElement('br'), 'Credit ' + clock.toLocaleString('en-US'))
      }
    }
    const recovered = reports.map(tickets => name(inputFromReadings(bank, tickets)))
    verdict.textContent = 'The decoder recovers A (' + recovered[0] + ') and B (' + recovered[1] + '). ' +
      (stage === 2 ? 'All six sides repeat in each preparation.' :
        recovered[0] === recovered[1] ? 'The two preparations are identical.' :
        'The six-side records distinguish these preparations.')
  }

  function chooseBank() {
    const masks = Object.keys(selectedBank().trials).map(Number).sort((a, b) => a - b)
    selectors.forEach((s, i) => {
      const old = s.value
      s.replaceChildren(...masks.map(mask => new Option(name(fromMask(mask)), String(mask))))
      s.value = masks.includes(Number(old)) ? old : String(masks[i ? masks.length - 1 : 0])
    })
    stage = 0
    render()
  }

  byId('probe-seed').addEventListener('change', chooseBank)
  for (const s of selectors) s.addEventListener('change', render)
  for (const [id, value] of [['probe-read', 1], ['probe-repeat', 2], ['probe-reset', 0]]) {
    byId(id).addEventListener('click', () => { stage = value; render() })
  }
  function openAnchor() {
    if (location.hash === '#boundary-memory') byId('boundary-memory').open = true
  }
  document.querySelector('a[href="#boundary-memory"]').addEventListener('click', () => {
    byId('boundary-memory').open = true
  })
  listen(window, 'hashchange', openAnchor)
  chooseBank()
  openAnchor()
}

// One unit released at station 21, matched payment by payment across the books.
function flight(listen) {
  const data = treeFlightEvidence
  const id = key => document.getElementById('tree-' + key)
  const write = (key, words) => { id(key).textContent = words }
  const fmt = n => n.toLocaleString('en-US')
  const site = n => n === 40 ? '40 (collection)' : String(n)
  const route = values => values.map(site).join(' → ')
  let at = 0
  let arm

  function read() {
    const path = [21]
    let surviving = [21]
    let erased = 0
    for (const leg of arm.legs.slice(0, at)) {
      path.push(leg.recipient)
      const from = surviving.indexOf(leg.recipient)
      erased = from < 0 ? 0 : surviving.length - from
      if (from < 0) surviving.push(leg.recipient)
      else surviving = surviving.slice(0, from + 1)
    }
    const end = at === arm.legs.length
    write('step', at === 0 ? 'Release at station 21' : 'Transfer ' + at + ' of ' + arm.legs.length)
    if (at === 0) {
      write('payment', 'The unit is ready for its first payment.')
      write('receipt', '')
      write('loop', 'A return to a station on the running route erases the closed excursion from that route. Its paid records remain in the books.')
    } else {
      const leg = arm.legs[at - 1]
      write('payment', 'Station ' + leg.payer + ' paid ' + site(leg.recipient) + ' through side ' + leg.side
        + ' at its own credit ' + fmt(leg.ownCredit) + ', book entry ' + fmt(leg.entry) + '.')
      write('receipt', leg.recipient === 40 ? 'Collection ends the flight. The outlet keeps the final debit.'
        : 'Station ' + leg.recipient + ' recorded its matching receipt at its own credit '
          + fmt(leg.receiptCredit) + ', book entry ' + fmt(leg.receiptEntry) + '.')
      write('loop', erased ? 'Returning to ' + leg.recipient + ' removed ' + erased + ' transfers from the running route.'
        : 'This transfer extends the running route by one leg.')
    }
    write('path', route(path))
    write('survivors', route(surviving))
    const ticks = u => arm.clocks.before[u] + arm.legs.slice(0, at).filter(leg => leg.recipient === u).length
    write('ticks', 'Local receipt credits after ' + at + ' transfers are ' + fmt(ticks(21)) + ' at station 21 and ' + fmt(ticks(32)) + ' at station 32' + '.')
    id('back').disabled = at === 0
    id('reset').disabled = at === 0
    id('next').disabled = end
    id('finish').disabled = end
    id('last').hidden = !end
    id('issues').replaceChildren()
    if (end) {
      const a = arm.legs.filter(leg => leg.recipient === 21).map(leg => leg.receiptCredit)
      const b = arm.legs.filter(leg => leg.recipient === 32).map(leg => leg.receiptCredit)
      const c = arm.clocks
      if (c.admitsTwoRates) {
        write('clock-result', 'After the previous receipt at 32 (credit ' + c.before[32] + '), station 21 received credits '
          + a.join(' and ') + ' before 32 received ' + b[0] + '. Equal periods cannot fit those events when the release is bracketed by the recorded receipts. '
          + 'A chart with unequal constant periods fits this flight. One construction assigns ' + c.chartRates[0]
          + ' reference-guide lengths per tick at 21 and ' + c.chartRates[1] + ' at 32.')
      } else {
        write('clock-result', 'Between credits ' + b[0] + ' and ' + b[1] + ' at 32, station 21 received credits ' + a.slice(1).join(', ')
          + '. One period at 32 therefore spans more than two periods at 21 if the clocks tick uniformly. '
          + 'Between credit ' + a[a.length - 1] + ' and the next scan receipt ' + c.scan21Credit + ' at 21, station 32 received '
          + b[1] + ' and ' + b[2] + '. The same period at 32 would have to fit inside one at 21. No fixed pair of periods satisfies both readings.')
      }
      for (const leg of arm.lastIssues) {
        const li = document.createElement('li')
        li.textContent = 'Station ' + leg.payer + ' last paid ' + site(leg.recipient) + ' through side '
          + leg.side + ' at its own credit ' + fmt(leg.ownCredit) + '.'
        id('issues').append(li)
      }
    }
  }

  function choose() {
    arm = data.arms[id('opening').value]
    at = 0
    read()
    if (id('flight').open) auto.start()
  }
  // The flight plays when its section opens.
  const auto = autoRun({last: () => arm.legs.length, at: () => at, go: i => { at = i; read() }})
  id('opening').closest('label').after(auto.label)
  listen(id('flight'), 'toggle', () => {
    if (!id('flight').open) auto.stop()
    else if (!at) auto.start()
  })

  for (const [seed, a] of Object.entries(data.arms)) {
    const intake = a.reversed ? 'reversed intake' : 'standard intake'
    id('opening').add(new Option(seed + ' · trial ' + a.trial + ' · ' + intake, seed))
  }
  id('opening').addEventListener('change', choose)
  id('next').addEventListener('click', () => { at++; read() })
  id('back').addEventListener('click', () => { at--; read() })
  id('finish').addEventListener('click', () => { at = arm.legs.length; read() })
  id('reset').addEventListener('click', () => { at = 0; read() })

  const f = data.forecast
  write('forecast', 'When every rooted last-departure tree is enrolled once, the measured contact map predicts '
    + f.joint + ' for this two-edge route. The two individual edge frequencies are ' + f.firstEdge + ' and '
    + f.secondEdge + '. Multiplying those as independent edges would give ' + f.independentEdges + '.')
  write('samples', 'On the two sampled openings the surviving route occurred in '
    + Object.entries(data.arms).map(([seed, a]) => fmt(a.hits) + ' of ' + fmt(a.shots) + ' flights (opening ' + seed + ')').join(' and ')
    + '. Those preparation indices came from a supplied pseudorandom sample.')
  const orbits = Object.values(data.orbits)
  const first = orbits[0]
  write('orbit', 'On each of openings ' + Object.keys(data.orbits).join(' and ') + ' the fully traversed two-source menu gave '
    + fmt(first.hits) + ' hits in ' + fmt(first.appointments) + ' flights from station 21. This equals the forecast exactly for this route.')
  write('control', 'The menu ran ' + fmt(first.rows) + ' rows of ' + fmt(first.perRow) + ' releases, with one grant at 32 between rows. '
    + 'The first row alone gave ' + orbits.map(a => fmt(a.firstRow)).join(' and ') + ' hits respectively. This menu covers a subset of the '
    + fmt(data.treeCount) + ' trees in the equal-enrollment forecast.')
  const literal = data.literal
  const openings = Object.keys(literal.counts)
  write('literal-exposure', 'At each of openings ' + openings.join(' and ') + ', the following counts from '
    + fmt(literal.shots) + ' releases matched the current-based forecast exactly. Each row of '
    + fmt(literal.inner) + ' releases at 32 ended with a grant at 21.')
  for (const [key, fraction] of Object.entries(literal.forecast)) {
    const li = document.createElement('li')
    li.textContent = key.split('-').join(' → ') + ' occurred ' + fmt(literal.counts[openings[0]][key]) + ' times. Forecast ' + fraction + '.'
    id('literal-counts').append(li)
  }
  function reveal() {
    if (location.hash === '#tree-flight') id('flight').open = true
  }
  document.querySelector('a[href="#tree-flight"]').addEventListener('click', () => { id('flight').open = true })
  listen(window, 'hashchange', reveal)
  choose()
  reveal()
}

function start(options) {
  const stops = []
  const listen = (target, type, handler) => {
    target.addEventListener(type, handler)
    stops.push(() => target.removeEventListener(type, handler))
  }
  outlets(paramsOf(options))
  memory(listen)
  flight(listen)
  // The view mounts after the page has loaded, so it shows a section named in the address itself.
  for (const id of ['boundary-memory', 'tree-flight']) {
    if (location.hash === '#' + id) document.getElementById(id).scrollIntoView()
  }
  return () => stops.forEach(stop => stop())
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'volume', className: 'meeting', markup,
    scripts: ['level-scattering-data.js', 'level-tree-flight-data.js'], start: () => start(options)});
}
