// Replay cuts from the pinned measurements. A ticket track has one step per matched
// transfer. Either endpoint's journal can be read without introducing a common clock.
import {openwaveCases} from './registry.js';
import {autoRunBox, viewLink} from './view-kit.js';

const node = (tag, text) => {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
};

function showValues(list, values) {
  list.replaceChildren(...values.map(({label, value}) => {
    const pair = document.createElement('div');
    pair.append(node('dt', label), node('dd', value));
    return pair;
  }));
}

function endpoint(station, entry, credit) {
  const values = [{label: 'Station', value: station ?? 'Collector'}];
  if (entry != null) values.push({label: 'Book entry', value: entry});
  if (credit != null) values.push({label: 'Local credit', value: credit});
  return values;
}

export function mount(root, options = {}) {
  const request = new AbortController();
  let timer = 0;
  const active = openwaveCases.find(item => item.id === (options.experiment || openwaveCases[0].id));
  const status = node('p', active ? 'Loading the recorded experiment…' : 'Unknown OpenWave replay.');
  status.setAttribute('role', 'status');
  const index = node('a', 'All experiments');
  index.href = 'experiments.html';
  root.classList.add('ow-view');
  root.replaceChildren(index, status);
  const find = selector => root.querySelector(selector);

  function show(experiment) {
    root.insertAdjacentHTML('beforeend', `
      <header class="ow-header"><div id="ow-rows"></div><h1></h1><p id="ow-prep"></p></header>
      <div class="ow-controls"><label>Experiment <select id="ow-experiment"></select></label>
        <label id="ow-mode-label" hidden>Track <select id="ow-mode"><option value="evidence">Measurement and controls</option>
        <option value="payments">Matched payments</option></select></label><span id="ow-autoplay"></span></div>
      <section class="ow-deck" aria-label="Replay">
        <div class="ow-transport"><button class="primary" id="ow-play">Play</button>
          <button id="ow-prev" aria-label="Previous step">Previous</button><button id="ow-next" aria-label="Next step">Next</button>
          <output id="ow-position" for="ow-seek"></output></div>
        <input type="range" min="1" step="1" id="ow-seek" aria-label="Replay step">
        <div class="ow-panels"><section class="panel"><div class="panel-head"><h2 id="ow-left"></h2></div>
          <div class="ow-card"><h3 id="ow-event"></h3><p id="ow-substrate"></p>
            <dl class="ow-values" id="ow-sender"></dl><div id="ow-recent" hidden><h4>Recent handoffs</h4><ol aria-label="Recent station route"></ol></div><ol id="ow-cuts" aria-label="Experiment steps"></ol></div></section>
          <section class="panel"><div class="panel-head"><h2 id="ow-right"></h2></div>
          <div class="ow-card"><h3 id="ow-observer"></h3><p id="ow-clock"></p><dl class="ow-values" id="ow-values"></dl>
            <p id="ow-reading"></p></div></section></div></section>
      <section class="ow-scope"><h2>What this tests</h2><p id="ow-scope"></p><a id="ow-source">Read the experiment and its controls ↗</a></section>`);
    status.remove();
    document.title = experiment.title + ' · Large Defect Collider';
    find('h1').textContent = experiment.title;
    find('#ow-prep').textContent = experiment.preparation;
    find('#ow-scope').textContent = experiment.scope;
    find('#ow-rows').replaceChildren(...experiment.rows.map(row => {
      const tag = node('span', '[' + row + ']');
      tag.className = 'ow-tag';
      return tag;
    }));
    const select = find('#ow-experiment');
    for (const item of openwaveCases) select.add(new Option(item.rows.map(row => '[' + row + ']').join(' ') + ' ' + item.question, item.id));
    select.value = active.id;
    select.onchange = () => location.assign(viewLink('openwave', {experiment: select.value}));
    const mode = find('#ow-mode'), seek = find('#ow-seek'), play = find('#ow-play');
    const previous = find('#ow-prev'), next = find('#ow-next'), cuts = find('#ow-cuts');
    const payments = experiment.payments || [];
    find('#ow-mode-label').hidden = !payments.length;
    let step = 0;
    const isFlight = () => mode.value === 'payments';
    const length = () => isFlight() ? payments.length : experiment.frames.length;
    const cutButtons = experiment.frames.map((frame, i) => {
      const button = node('button', frame.label);
      button.onclick = () => { stop(); draw(i); };
      const li = document.createElement('li');
      li.append(button);
      cuts.append(li);
      return button;
    });

    function stop() {
      clearTimeout(timer);
      timer = 0;
      play.textContent = step + 1 === length() ? 'Replay' : 'Play';
    }
    function draw(i) {
      step = i;
      seek.max = length();
      seek.value = step + 1;
      previous.disabled = step === 0;
      next.disabled = step + 1 === length();
      find('#ow-position').textContent = (isFlight() ? 'Payment ' : 'Step ') + (step + 1) + ' of ' + length();
      seek.setAttribute('aria-valuetext', find('#ow-position').textContent);
      if (next.disabled || !timer) stop();
      cuts.hidden = isFlight();
      find('#ow-sender').hidden = !isFlight();
      find('#ow-recent').hidden = !isFlight();
      find('#ow-source').href = isFlight() ? experiment.source : experiment.frames[step].source || experiment.source;
      if (isFlight()) {
        const ticket = payments[step];
        find('#ow-left').textContent = 'Sender’s journal';
        const collector = ticket.receiveEntry == null;
        find('#ow-right').textContent = collector ? 'Collector boundary' : 'Receiver’s journal';
        find('#ow-event').textContent = 'Debit at station ' + ticket.from;
        find('#ow-substrate').textContent = experiment.paymentsLabel;
        const first = Math.max(0, step - 4);
        const recent = payments.slice(first, step + 1).map((leg, j) => {
          const link = node('button', leg.from + ' → ' + leg.to);
          link.setAttribute('aria-label', 'Payment ' + (first + j + 1) + ' from ' + leg.from + ' to ' + leg.to);
          if (first + j === step) link.setAttribute('aria-current', 'step');
          link.onclick = () => { stop(); draw(first + j); };
          const item = document.createElement('li');
          item.append(link);
          return item;
        });
        find('#ow-recent ol').replaceChildren(...recent);
        const debit = endpoint(ticket.from, ticket.sendEntry, ticket.sendCredit);
        if (ticket.door != null) debit.push({label: 'Outgoing door', value: ticket.door});
        if (ticket.ordinal != null) debit.push({label: 'Door ticket', value: ticket.ordinal});
        showValues(find('#ow-sender'), debit);
        find('#ow-observer').textContent = collector ? 'Collector exit' : 'Receipt at station ' + ticket.to;
        find('#ow-clock').textContent = '';
        showValues(find('#ow-values'), endpoint(ticket.to, ticket.receiveEntry, ticket.receiveCredit));
        find('#ow-reading').textContent = collector ? 'The sender records the exit. The collector issues no matching book entry.' : 'The two entries record the same payment. Each credit count belongs to its own station.';
      } else {
        const frame = experiment.frames[step];
        find('#ow-left').textContent = 'Screen record and preparation';
        find('#ow-right').textContent = 'Observer’s notebook';
        find('#ow-event').textContent = frame.label;
        find('#ow-substrate').textContent = frame.substrate;
        find('#ow-observer').textContent = frame.observer;
        find('#ow-clock').textContent = frame.clock;
        find('#ow-reading').textContent = frame.reading;
        showValues(find('#ow-values'), frame.values);
        cutButtons.forEach((button, j) => {
          if (step === j) button.setAttribute('aria-current', 'step');
          else button.removeAttribute('aria-current');
        });
      }
    }
    function start() {
      stop();
      if (step + 1 === length()) draw(0);
      const delay = isFlight() ? 170 : 2500;
      const tick = () => {
        draw(step + 1);
        if (step + 1 < length()) timer = setTimeout(tick, delay);
      };
      timer = setTimeout(tick, delay);
      play.textContent = 'Pause';
    }
    play.onclick = () => timer ? stop() : start();
    previous.onclick = () => { stop(); draw(step - 1); };
    next.onclick = () => { stop(); draw(step + 1); };
    seek.oninput = () => { stop(); draw(Number(seek.value) - 1); };
    const autoplay = autoRunBox(enabled => enabled ? start() : stop());
    find('#ow-autoplay').append(autoplay.label);
    mode.onchange = () => { stop(); draw(0); if (autoplay.box.checked) start(); };
    draw(0);
    if (autoplay.box.checked) start();
  }

  if (active) {
    fetch(new URL('./data/openwave-' + active.file + '.json', import.meta.url), {signal: request.signal})
      .then(response => {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      })
      .then(records => {
        if (request.signal.aborted) return;
        const experiment = records.find(record => record.id === active.id);
        if (!experiment) throw new Error('Experiment is missing from the archive.');
        show(experiment);
      })
      .catch(error => {
        if (!request.signal.aborted) status.textContent = 'Could not load the replay. ' + error.message;
      });
  }
  return {destroy() {
    request.abort();
    clearTimeout(timer);
    root.classList.remove('ow-view');
    root.replaceChildren();
  }};
}
