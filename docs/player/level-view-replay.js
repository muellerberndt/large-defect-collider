// Replay of a published run of the rule alone. The reader picks a run; a worker
// downloads its archive, settles the stored opening with the kernel of this page
// and compares every stored array with the array the kernel writes. The list of
// runs is ../kernel/level-indexed/replay-data.json, written from the law's
// manifest. Every number of a replay comes from ../kernel/level-indexed/replay.js.

// The published release of the repair law's runs. A harness may pass another base.
const ARCHIVES = 'https://dovybzrnzxfo1.cloudfront.net/local-replays/level-indexed-repair/20261227-lir-v1/';
const PAGE = 40;
const STAGES = [
  ['download', 'Download the archive'],
  ['digest', 'Check its SHA-256 against the published entry'],
  ['read', 'Read the stored arrays'],
  ['opening', 'Convert the stored opening for the kernel'],
  ['settle', 'Settle the opening with the kernel'],
  ['compare', 'Compare every array and recompute the fingerprint'],
];
const GROUPS = {
  opening: 'Opening given to the kernel',
  derived: 'Derived by the kernel from the contacts',
  history: 'Written by the settlement',
};
const TYPE = {'<i4': 'int32', '<i8': 'int64', '|u1': 'uint8'};
let serial = 0;

function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid);
  return node;
}
const count = v => Number(v).toLocaleString('en-US');
const size = n => (n < 1e6 ? `${(n / 1e3).toFixed(1)} kB` : `${(n / 1e6).toFixed(1)} MB`);
const short = (hex, k = 12) => `${hex.slice(0, k)}…`;
const sources = v => [0, 1, 2, 3, 4].filter(i => v & (1 << i));
// In prose: which source labels a register or packet carries.
const labels = v => {
  const on = sources(v);
  if (!on.length) return 'no source label';
  if (on.length === 1) return `the label of source ${on[0]}`;
  return `the labels of sources ${on.slice(0, -1).join(', ')} and ${on.at(-1)}`;
};
// In a table: five slots for the sources 0 to 4, a dot where a label is absent.
const slots = v => [0, 1, 2, 3, 4].map(i => (v & (1 << i) ? String(i) : '·')).join('');
const shape = s => s.join(' × ');
function home(address) {
  if (!address) return {text: 'collector', title: 'the common collector, which keeps absorbed units and no journal'};
  const [name, lane] = address;
  const text = name.length > 9 ? `${name.slice(0, 4)}…${name.slice(-3)}/${lane}` : `${name}/${lane}`;
  return {text, title: `home ${name}, lane ${lane}`};
}

function archiveBase(value) {
  if (!value) return ARCHIVES;
  const url = new URL(value, globalThis.location?.href);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw Error('The archive base must be an http or https address');
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

// Settings that differ from the setting most runs share, named in words.
function describe(run, runs) {
  const s = run.settings, usual = key => {
    const tally = new Map();
    for (const r of runs) tally.set(r.settings[key], (tally.get(r.settings[key]) ?? 0) + 1);
    return [...tally].sort((a, b) => b[1] - a[1])[0][0];
  };
  const parts = [s.level === 202 ? 'Bounded region of Level 202' : `Whole sphere, Level ${s.level}`];
  if (s.placement !== usual('placement')) parts.push(`sources at placement ${s.placement}`);
  if (s.seed !== usual('seed')) parts.push(`hand seed ${s.seed}`);
  if (s.stock !== usual('stock')) parts.push(`${s.stock} units per register`);
  if (s.mute_fifth) parts.push('fifth label muted');
  if (s.reverse_priority) parts.push('reverse receiving priority');
  return parts.join(' · ');
}

export function mount(root, options = {}) {
  if (!root) throw new Error('The view needs an element to mount in');
  const calm = options.reducedMotion ??
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const id = `lv-replay-${++serial}`;
  let base = ARCHIVES, baseError = null;
  try { base = archiveBase(options.base); } catch (error) { baseError = error.message; }
  let data = null, worker = null, alive = true, timer = 0, run = null, began = 0, reader = 0, offset = 0, summary = null;
  const rows = new Map(), stageRows = new Map();

  // ---------------------------------------------------------------- frame
  const runsBody = h('tbody');
  const runsNote = h('p', {class: 'lv-replay-note'});
  const listCard = h('section', {class: 'lv-replay-card', 'aria-labelledby': `${id}-runs`},
    h('h3', {id: `${id}-runs`, text: 'Published runs of the rule alone'}),
    h('table', {class: 'lv-replay-runs'},
      h('thead', null, h('tr', null, h('th', {text: 'Run'}), h('th', {class: 'num', text: 'Homes'}),
        h('th', {class: 'num', text: 'Payments'}), h('th', {class: 'num', text: 'Archive'}), h('th', {class: 'act', text: 'In this browser'}))),
      runsBody),
    h('p', {class: 'lv-replay-note', text: 'Each archive holds one complete settlement of the rule alone: the opening, ' +
      'every register\u2019s own journal and the closing arrays.'}),
    h('p', {class: 'lv-replay-note', text: 'Supplied with each opening: the graph of contacts, the starting hands, the ' +
      'five source locations, the funding, the collectors and the order of receiving priority.'}),
    runsNote);

  const title = h('h3', {id: `${id}-panel`, tabindex: '-1'});
  const stagesList = h('ol', {class: 'lv-replay-stages'});
  const bar = h('div', {class: 'lv-replay-bar', role: 'progressbar', 'aria-label': 'Progress of the current step'}, h('i'));
  const status = h('p', {class: 'lv-replay-status', role: 'status', 'aria-live': 'polite'});
  const stop = h('button', {type: 'button', class: 'lv-replay-stop', text: 'Stop', onclick: () => halt('Stopped by the reader.')});
  const result = h('div', {class: 'lv-replay-result'});
  const panel = h('section', {class: 'lv-replay-card lv-replay-panel', 'aria-labelledby': `${id}-panel`, hidden: true},
    title, stagesList, bar, h('div', {class: 'lv-replay-controls'}, status, stop), result);

  const who = h('p', {class: 'lv-replay-who'});
  const bookBody = h('tbody');
  const pageText = h('span', {class: 'lv-replay-pagetext', 'aria-live': 'polite'});
  const earlier = h('button', {type: 'button', text: 'Earlier', onclick: () => turn(-PAGE)});
  const later = h('button', {type: 'button', text: 'Later', onclick: () => turn(PAGE)});
  const bookNote = h('p', {class: 'lv-replay-note'});
  const pickAda = h('button', {type: 'button', 'aria-pressed': 'true', text: 'Ada', onclick: () => choose(0)});
  const pickBea = h('button', {type: 'button', 'aria-pressed': 'false', text: 'Bea', onclick: () => choose(summary.readers[1].register)});
  const number = h('input', {type: 'number', min: '0', step: '1', inputmode: 'numeric', 'aria-label': 'Register number'});
  const show = h('button', {type: 'button', text: 'Show', onclick: () => {
    const v = Number(number.value);
    if (number.value !== '' && Number.isInteger(v)) choose(v);
  }});
  number.addEventListener('keydown', e => { if (e.key === 'Enter') show.click(); });
  const holds = h('section', {class: 'lv-replay-card lv-replay-holds', 'aria-labelledby': `${id}-holds`, hidden: true},
    h('h3', {id: `${id}-holds`, text: 'What the history holds'}),
    h('p', {class: 'lv-replay-line', text: 'Every working register keeps its own journal. Choose a reader.'}),
    h('div', {class: 'lv-replay-pick'}, pickAda, pickBea,
      h('label', null, h('span', {text: 'Register'}), number), show),
    who,
    h('div', {class: 'lv-replay-scroll'},
      h('table', {class: 'lv-replay-book'},
        h('thead', null, h('tr', null, h('th', {class: 'num', text: 'Version'}), h('th', {text: 'Entry'}),
          h('th', {class: 'num', text: 'Gateway'}), h('th', {text: 'Peer'}), h('th', {class: 'slots', text: 'Labels'}),
          h('th', {class: 'num', text: 'Credits'}))),
        bookBody)),
    h('div', {class: 'lv-replay-pager'}, earlier, pageText, later),
    bookNote);

  root.classList.add('lv-replay');
  root.replaceChildren(
    h('header', {class: 'lv-replay-head'},
      h('p', {class: 'eyebrow', text: 'The repair law · the rule alone'}),
      h('h2', {text: 'Replay a stored history'}),
      h('p', {class: 'lv-replay-line', text: 'Pick a run. This page downloads its archive, settles the stored opening ' +
        'with its own kernel and compares every stored array with the array the kernel writes.'})),
    listCard, panel, holds);

  // ----------------------------------------------------------- the list
  function fillList() {
    runsBody.replaceChildren();
    for (const r of data.runs) {
      const url = new URL(r.path, base).href;
      const replayable = r.browser || options.everyRun;
      const action = replayable
        ? h('button', {type: 'button', class: 'primary', text: 'Replay in the browser', onclick: () => start(r),
          disabled: !!baseError, 'aria-label': `Replay ${r.id} in the browser`})
        : h('span', {class: 'lv-replay-only', text: 'Download only',
          title: `Its journal holds ${size(r.journalBytes)}, more than this page settles on a phone.`});
      const row = h('tr', {'data-run': r.id},
        h('td', {class: 'run'}, h('b', {text: r.id}), h('small', {text: describe(r, data.runs)})),
        h('td', {class: 'num', 'data-label': 'Homes', text: count(r.homes)}),
        h('td', {class: 'num', 'data-label': 'Payments', text: count(r.payments)}),
        h('td', {class: 'num', 'data-label': 'Archive'},
          h('a', {href: url, download: r.file, text: size(r.bytes)}),
          h('small', {class: 'digest', title: `SHA-256 ${r.sha256}`, text: `SHA-256 ${short(r.sha256, 8)}`})),
        h('td', {class: 'act'}, action));
      rows.set(r.id, row);
      runsBody.append(row);
    }
    const large = data.runs.filter(r => !r.browser && !options.everyRun);
    runsNote.textContent = baseError ? baseError + '.' : large.length
      ? `Download only: a journal above ${size(data.phone.journalBytes)} is more than this page settles on a phone; ` +
        `the archive itself downloads.`
      : '';
  }

  // -------------------------------------------------------- the replay
  function setStage(name, state, detail = '') {
    const li = stageRows.get(name);
    if (!li) return;
    li.dataset.state = state;
    li.querySelector('.mark').textContent = state === 'done' ? '✓' : state === 'failed' ? '✗' : state === 'active' ? '›' : '·';
    if (detail !== null) li.querySelector('.detail').textContent = detail;
  }
  function setBar(fraction) {
    bar.classList.toggle('busy', fraction == null && !calm);
    bar.classList.toggle('wait', fraction == null);
    bar.firstChild.style.width = fraction == null ? '100%' : `${Math.round(100 * Math.min(1, fraction))}%`;
    if (fraction == null) bar.removeAttribute('aria-valuenow');
    else bar.setAttribute('aria-valuenow', String(Math.round(100 * fraction)));
  }
  function stopWorker() {
    if (worker) worker.terminate();
    worker = null;
    clearInterval(timer);
    timer = 0;
  }
  function start(r) {
    stopWorker();
    run = r;
    summary = null;
    holds.hidden = true;
    for (const [rid, row] of rows) row.classList.toggle('chosen', rid === r.id);
    title.textContent = `Replay of ${r.id}`;
    stagesList.replaceChildren(...STAGES.map(([name, text]) => {
      const li = h('li', {'data-state': 'waiting'}, h('span', {class: 'mark', 'aria-hidden': 'true', text: '·'}),
        h('span', {class: 'what', text}), h('span', {class: 'detail'}));
      stageRows.set(name, li);
      return li;
    }));
    result.replaceChildren();
    status.textContent = '';
    stop.hidden = false;
    bar.hidden = false;
    panel.hidden = false;
    setBar(0);
    panel.scrollIntoView({block: 'start', behavior: calm ? 'auto' : 'smooth'});
    try {
      worker = new Worker(new URL('./level-view-replay-worker.js', import.meta.url), {type: 'module'});
    } catch (error) {
      halt('This browser runs no module worker: ' + error.message);
      return;
    }
    worker.onmessage = ({data: m}) => alive && receive(m);
    worker.onerror = event => { event.preventDefault(); halt('The worker stopped: ' + (event.message || 'unknown error')); };
    const url = new URL(r.path, base).href;
    worker.postMessage({type: 'replay', url, run: {id: r.id, file: r.file, bytes: r.bytes, sha256: r.sha256, history: r.history}});
  }
  function halt(text) {
    stopWorker();
    for (const [name, li] of stageRows) if (li.dataset.state === 'active') setStage(name, 'failed', null);
    status.textContent = text;
    stop.hidden = true;
    setBar(0);
  }
  let active = null;
  function receive(m) {
    if (m.type === 'stage') {
      if (active) setStage(active, 'done', null);
      active = m.stage;
      clearInterval(timer);
      setStage(active, 'active', '');
      if (active === 'settle') {
        began = Date.now();
        setStage(active, 'active', `${count(run.payments)} payments in the published entry`);
        status.textContent = 'Computing for 0 s in this browser.';
        timer = setInterval(() => {
          status.textContent = `Computing for ${Math.round((Date.now() - began) / 1000)} s in this browser.`;
        }, 1000);
        setBar(null);
      } else {
        status.textContent = '';
        setBar(active === 'compare' || active === 'download' ? 0 : 1);
      }
    } else if (m.type === 'bytes') {
      const total = m.total || m.received;
      setStage('download', 'active', `${size(m.received)} of ${size(total)}`);
      setBar(m.received / total);
    } else if (m.type === 'progress') {
      setStage('compare', 'active', `${Math.floor((100 * m.done) / m.total)} %`);
      setBar(m.done / m.total);
    } else if (m.type === 'result') {
      setStage(active, 'done', `${count(m.summary.fields.length)} arrays`);
      active = null;
      finishProgress();
      summary = m.summary;
      showResult(m.summary);
    } else if (m.type === 'error') {
      if (active) setStage(active, 'failed', null);
      active = null;
      const field = m.field ? ` (array ${m.field})` : m.setting ? ` (setting ${m.setting})` : '';
      stopWorker();
      result.replaceChildren(h('div', {class: 'lv-replay-verdict bad'},
        h('b', {text: '✗ The replay stops.'}), ` ${m.message}${field}`));
      status.textContent = '';
      stop.hidden = true;
      setBar(0);
    } else if (m.type === 'journal') {
      showJournal(m);
    } else if (m.type === 'journal-error') {
      who.textContent = m.message;
      bookBody.replaceChildren();
      pageText.textContent = '';
      earlier.disabled = later.disabled = true;
    }
  }
  // After a result the worker stays alive and holds the history for the journal view.
  function finishProgress() {
    clearInterval(timer);
    timer = 0;
    stop.hidden = true;
    bar.hidden = true;
    status.textContent = '';
  }

  function showResult(s) {
    const equal = s.fields.filter(f => f.equal).length, all = s.fields.length;
    const verdict = s.reproduced
      ? [h('b', {text: '✓ The replay reproduces the stored history.'}),
        ` ${equal} of ${all} arrays agree byte for byte, and the recomputed fingerprint equals the stored one.`]
      : [h('b', {text: '✗ The replay differs from the stored history.'}),
        ` ${equal} of ${all} arrays agree byte for byte` +
        (s.fields.find(f => !f.equal) ? `; the first that differs is ${s.fields.find(f => !f.equal).name}.` : '; the fingerprint differs.')];
    const [ada, bea] = s.readers;
    const meters = h('div', {class: 'lv-replay-meters'},
      ...[[`${count(ada.credits)}`, 'credits of Ada'], [`${count(bea.credits)}`, 'credits of Bea'],
        [count(s.counts.payments), 'payments'], [count(s.counts.absorbed), 'units absorbed']]
        .map(([v, k]) => h('div', null, h('b', {text: v}), h('span', {text: k}))));
    const table = h('tbody');
    let group = null;
    for (const f of s.fields) {
      if (f.role !== group) {
        group = f.role;
        table.append(h('tr', {class: 'group'}, h('th', {colspan: '4', scope: 'colgroup', text: GROUPS[group]})));
      }
      let check;
      if (f.equal) check = h('td', {class: 'ok'}, h('span', {'aria-hidden': 'true', text: '✓ '}), 'equal');
      else {
        const d = f.difference;
        const why = f.reason === 'value'
          ? `differs at [${d.at.join(', ')}]: stored ${d.stored ?? 'unread'}, replayed ${d.replayed}`
          : f.reason === 'missing' ? 'missing from the archive' : `stored ${f.reason} ${f.stored}`;
        check = h('td', {class: 'bad'}, h('span', {'aria-hidden': 'true', text: '✗ '}), why);
      }
      table.append(h('tr', null, h('td', null, h('code', {text: f.name})),
        h('td', null, TYPE[f.dtype] ?? f.dtype, h('small', {text: shape(f.shape)})),
        h('td', {class: 'num', text: count(f.bytes)}), check));
    }
    const fp = s.fingerprint;
    const line = (label, value, same) => h('div', null, h('span', {text: label}),
      same === null ? h('code', {text: value}) : h('em', {class: same ? 'ok' : 'bad', text: same ? '✓ equal' : `✗ ${value ?? 'none'}`}));
    const file = s.file;
    const archiveUrl = new URL(run.path, base).href;
    const parts = [
      h('div', {class: `lv-replay-verdict ${s.reproduced ? 'ok' : 'bad'}`}, ...verdict),
      meters,
      h('p', {class: 'lv-replay-note', text: 'Ada and Bea each count the credits of their own journal; a count of ' +
        'credits is their own clock reading and no duration, and the collectors keep the absorbed units without a clock.'}),
      h('div', {class: 'lv-replay-scroll'},
        h('table', {class: 'lv-replay-fields'},
          h('thead', null, h('tr', null, h('th', {text: 'Array'}), h('th', {text: 'Type'}), h('th', {class: 'num', text: 'Bytes'}),
            h('th', {text: 'Same bytes'}))),
          table)),
      h('p', {class: 'lv-replay-note', text: 'Each row compares one stored array with the array the kernel writes in this ' +
        'browser; a check means that every byte agrees.'}),
      h('div', {class: 'lv-replay-fp'},
        h('p', {class: 'eyebrow', text: 'History fingerprint'}),
        line('replayed', fp.replayed, null),
        line('stored', fp.stored, fp.replayed === fp.stored),
        fp.listed ? line('published', fp.listed, fp.replayed === fp.listed) : null),
      h('p', {class: 'lv-replay-note', text: `The fingerprint is the SHA-256 over these ${all} arrays in the order of ` +
        'the law\u2019s engine; this page recomputes it from the arrays it writes.'}),
      h('div', {class: 'lv-replay-fp'},
        h('p', {class: 'eyebrow', text: 'Archive'}),
        h('div', null, h('span', {text: 'file'}), h('a', {href: archiveUrl, download: run.file, text: run.file})),
        h('div', null, h('span', {text: 'bytes'}), h('code', {text: count(file.bytes)})),
        h('div', null, h('span', {text: 'SHA-256'}), h('code', {text: file.sha256})),
        line('published', run.sha256, file.equal)),
      s.kernel.reverse ? h('p', {class: 'lv-replay-note', text: 'With the reverse receiving priority the kernel also ' +
        'serves the registers in reverse order; the service order reaches no record, and the comparison above shows it.'}) : null,
    ];
    result.replaceChildren(...parts.filter(Boolean));
    setStage('digest', file.equal === false ? 'failed' : 'done',
      file.equal === false ? 'differs from the published digest' : 'equal to the published digest');
    setStage('settle', 'done', `${count(s.counts.payments)} payments settled`);
    title.focus({preventScroll: true});
    if (s.reproduced) {
      holds.hidden = false;
      number.max = String(s.counts.registers - 2);
      choose(0);
    }
  }

  // ------------------------------------------------------ the journal view
  function choose(register) {
    if (!worker || !summary) return;
    reader = register;
    offset = 0;
    number.value = String(register);
    pickAda.setAttribute('aria-pressed', String(register === 0));
    pickBea.setAttribute('aria-pressed', String(register === summary.readers[1].register));
    ask();
  }
  function turn(step) {
    offset = Math.max(0, offset + step);
    ask();
  }
  function ask() {
    worker.postMessage({type: 'journal', register: reader, offset, limit: PAGE});
  }
  function name(register) {
    if (register === 0) return 'Ada';
    if (register === summary.readers[1].register) return 'Bea';
    return `Register ${register}`;
  }
  function showJournal(m) {
    if (m.register !== reader) return;
    offset = m.offset;
    const s = m.summary, n = name(m.register), place = home(s.address);
    const own = n === 'Ada' ? 'her' : n === 'Bea' ? 'her' : 'its';
    who.textContent = `${n} · ${place.title} · opens with ${s.opening.stock} units, hand on side ${s.opening.hand} and ` +
      `${labels(s.opening.labels)} · ${count(s.credits)} credits and ${count(s.debits)} debits in ` +
      `${count(s.entries)} entries · ${own} dial reads ${count(s.clock.laps)} laps and sector ${s.clock.sector}`;
    bookBody.replaceChildren(...m.entries.map(e => {
      if (e.kind === 'opening') {
        return h('tr', {class: 'opening'}, h('td', {class: 'num', text: '0'}),
          h('td', {colspan: '4', text: `opening: ${e.stock} units, hand on side ${e.hand}, ${labels(e.labels)}`}),
          h('td', {class: 'num', text: '0'}));
      }
      const peer = home(e.peer), notes = [];
      if (e.original) notes.push(`first original of sources ${e.original.sources.join(' and ')}`);
      for (const a of e.acknowledged ?? []) notes.push(`acknowledges the original of sources ${a.sources.join(' and ')}`);
      return h('tr', {class: e.kind},
        h('td', {class: 'num', text: count(e.version)}),
        h('td', null, e.kind, ...notes.map(t => h('small', {text: t}))),
        h('td', {class: 'num', text: String(e.gateway)}),
        h('td', {title: peer.title, text: peer.text}),
        h('td', {class: 'slots', text: slots(e.packetLabels)}),
        h('td', {class: 'num', text: count(e.clock.credit)}));
    }));
    const last = m.offset + m.entries.length - 1;
    // Each range keeps together on a narrow screen; the line breaks before "of".
    pageText.textContent = `versions ${count(m.offset)}\u00a0to\u00a0${count(last)} of 0\u00a0to\u00a0${count(m.total - 1)}`;
    earlier.disabled = m.offset === 0;
    later.disabled = last >= m.total - 1;
    bookNote.textContent = `${n}\u2019s own journal in ${own} own order: each entry is one debit or one credit through ` +
      'one of the gateways 0, 1 and 7; labels show the sources 0 to 4 a payment carries, and the credit count is the ' +
      'owner\u2019s clock reading, no duration.';
  }

  // ---------------------------------------------------------- the data
  fetch(new URL('../kernel/level-indexed/replay-data.json', import.meta.url))
    .then(r => { if (!r.ok) throw Error('The list of runs did not load.'); return r.json(); })
    .then(d => { if (!alive) return; data = d; fillList(); })
    .catch(error => {
      if (!alive) return;
      runsBody.replaceChildren(h('tr', null, h('td', {colspan: '5', text: error.message})));
    });

  return {
    destroy() {
      alive = false;
      stopWorker();
      root.replaceChildren();
      root.classList.remove('lv-replay');
    },
  };
}
