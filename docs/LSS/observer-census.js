// The same signed pair is read at both ends. A recorded zero differs from an unread slot.
import {discoveryRun, hashHex, refusedCut} from './discovery-source.js';
import {archiveRoot, release} from './electric-archive.js';

const run = 'level202-r7904';
const manifest = 'c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac';
const receipt = '01123740e97c2c4aeaeaf3c52b10c2ab81834e370cbb4331e2c8bb01503bfe57';
const dataURL = new URL('data/observer-census.json', import.meta.url);
const manifestURL = new URL(run+'/manifest.json', archiveRoot);
const choices = {
  idle: [['idle_moving','Transfer'], ['idle_equal','Equal charges']],
  primary: [['primary_moving','Strict repair with transfer'], ['primary_zero','Strict repair with zero transfer'], ['quiet','Quiet contact']],
};
const routes = [
  ['held_to_held','Two prepared singles'],
  ['held_to_nonsingle','Prepared single and other unformed endpoint'],
  ['formed_to_third','Formed half and third observer'],
  ['formed_to_partner','Formed half and original partner'],
];
const sum = xs => xs.reduce((a,b) => a+b,0);

export function distribution(data, route) {
  const bins = data.signed_change_from_minus4_to_plus4;
  return route === 'all' ?
    Array.from({length:9},(_,i) => sum(routes.map(([key])=>bins[key][i]))) : bins[route];
}

const count = n => n.toLocaleString('en-US');
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
const check = (ok, field) => { if (!ok) throw Error('Detector records disagree on '+field+'.'); };
const index = (x, limit) => Number.isSafeInteger(x) && x >= 0 && x < limit;

export function validateCensus(data) {
  check(data?.schema === 'oph.observer-census.v1' && data.run === run && data.release === release &&
    data.manifest_sha256 === manifest && data.shot === 0 && data.reporting === 93721681, 'acquisition');
  const p = data.primary, b = data.booked;
  check([p.strict,p.moving,p.quiet,p.abstained,b.total,b.moving,b.neither_formed,b.neither_moving]
    .every(n => Number.isSafeInteger(n) && n >= 0), 'counts');
  check(p.moving <= p.strict && 2*(p.strict+p.quiet+p.abstained) <= 3*data.reporting &&
    b.moving <= b.total && b.neither_formed <= b.total && b.neither_moving <= b.neither_formed &&
    b.neither_moving <= b.moving && b.moving-b.neither_moving <= b.total-b.neither_formed, 'coverage');
  const edge = data.one_reporting_end;
  check(2*(p.strict+p.quiet+p.abstained)+edge.primary_slots === 3*data.reporting &&
    2*p.strict+edge.strict_slots === 8019941, 'boundary accounting');
  const groups = routes.map(([key])=>distribution(data,key));
  const totals = [b.held_singles,b.neither_formed-b.held_singles,b.formed_third,b.original_partner];
  for (const [i,bins] of groups.entries()) {
    check(bins.length === 9 && bins.every(n => Number.isSafeInteger(n) && n >= 0) &&
      sum(bins) === totals[i] && bins[2] === 0 && bins[6] === 0, 'transfer bins');
  }
  const all = distribution(data,'all');
  check(sum(all) === b.total && b.total-all[4] === b.moving && groups[0][4] === b.held_singles_equal &&
    b.neither_formed-groups[0][4]-groups[1][4] === b.neither_moving && b.final_only === 0 &&
    b.outward_nonzero-b.outward_false_positive+b.outward_false_negative === b.moving &&
    b.no_station === b.neither_formed && b.no_station_moving === b.neither_moving, 'detector comparisons');
  for (const [key] of Object.values(choices).flat()) {
    const {a,b} = data.examples[key];
    const idle = key.startsWith('idle');
    const strict = key.startsWith('primary');
    check(a.row !== b.row && a.offset !== b.offset && a.primary === -b.primary, 'opposite endpoints');
    for (const [end,peer] of [[a,b],[b,a]]) {
      check(index(end.row,96012001) && index(end.offset,2**32) && index(end.slot,3) && index(end.port,12) &&
        typeof end.formed === 'boolean', 'endpoint identity');
      check([-3,0,1].includes(end.initial) && [-3,0,1].includes(end.settled) &&
        [-3,0,3].includes(end.primary), 'sharp charge');
      if (strict) check(end.formed && end.settled-end.initial === end.primary, 'strict repair');
      if (idle) check(!end.formed && end.initial === end.settled && end.outward !== null, 'idle preparation');
      check((end.primary !== 0) === (key === 'primary_moving'), 'primary transfer');
      if (end.outward === null) check(end.returned === null && peer.outward === null, 'absent booking');
      else check(end.outward === -peer.outward && end.outward-end.primary === peer.settled-end.settled &&
        end.returned === end.primary, 'exchange and inverse');
    }
    if (idle) check((a.outward !== a.primary) === (key === 'idle_moving'), 'idle transfer');
  }
  return data;
}

export async function decodeCensus(bytes) {
  check(await hashHex(bytes) === receipt, 'receipt digest');
  return validateCensus(JSON.parse(new TextDecoder().decode(bytes)));
}

// Only fetch explicit row ranges. The manifest identifies the source. A range
// comparison does not authenticate entire arrays or recompute the census totals.
export async function checkArchive(data, key, load = fetch, signal) {
  const {a,b} = validateCensus(data).examples[key];
  const response = await load(manifestURL, {signal});
  check(response.ok, 'manifest availability');
  const bytes = await response.arrayBuffer();
  check(await hashHex(bytes) === manifest, 'run manifest');
  const files = JSON.parse(new TextDecoder().decode(bytes)).files;
  async function row(name, width, i) {
    const path = run+'/material/'+name;
    const start = i*width, end = start+width-1;
    const r = await load(new URL(path, archiveRoot), {signal, headers:{Range:'bytes='+start+'-'+end}});
    if (r.status !== 206 || r.headers.get('Content-Range') !== 'bytes '+start+'-'+end+'/'+files[path].bytes) {
      await r.body?.cancel();
      throw Error('The archive did not return the requested range for '+name+'.');
    }
    const buffer = await r.arrayBuffer();
    check(buffer.byteLength === width, name+' width');
    return new DataView(buffer);
  }
  let expectedCopy;
  for (const [e,peer] of [[a,b],[b,a]]) {
    const get = (name,width) => row(name,width,e.row);
    const [offset,core,links,slots,ports,stock,q] = await Promise.all([
      get('keys.u64',8),get('core-mask.u8',1),get('neighbors.u32',12),get('reverse.u8',3),
      get('ports.u8',3),get('rows.u8',48),get('electric.i8',8)
    ]);
    check(offset.getBigUint64(0,true) === BigInt(e.offset) && core.getUint8(0) === 1 &&
      links.getUint32(4*e.slot,true) === peer.row && slots.getUint8(e.slot) === peer.slot &&
      ports.getUint8(e.slot) === e.port, 'address, slot or port');
    const strict = key.startsWith('primary');
    check((stock.getUint8(2) === 2) === e.formed && (!strict || stock.getUint8(3) === e.slot) &&
      (stock.getUint8(4+e.slot) >> 4) === (strict ? 1 : 0), 'formation or guard');
    if (key.startsWith('idle')) {
      // The matching material preparation supplies the direction of the booking.
      if (e === a) {
        const raw = stock.getUint8(31), corrected = stock.getUint8(32);
        check(stock.getUint8(22) === 1 && stock.getUint8(23) === e.slot &&
          stock.getUint8(25) === e.port && stock.getUint8(26) === peer.port && raw <= 1 && corrected <= 1, 'issuer');
        expectedCopy = 8+2*raw+corrected;
      } else check(stock.getUint8(37+e.slot) === expectedCopy, 'receiver copy');
    }
    const booked = q.getInt8(7) === e.slot;
    check(q.getInt8(5) === e.initial && q.getInt8(6) === e.settled && q.getInt8(e.slot) === e.primary &&
      (booked ? q.getInt8(3) : null) === e.outward && (booked ? q.getInt8(4) : null) === e.returned,
      'electric reading');
  }
}

function el(tag, text, css) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (css) node.className = css;
  return node;
}
function link(label, url) {
  const a = el('a',label);
  a.href = url;
  return a;
}
function selector(label, list, name) {
  const node = el('label',label), input = el('select');
  input.name = name;
  for (const [value,text] of list) input.add(new Option(text,value));
  node.append(input);
  return [node,input];
}

function histogram(data) {
  const details = el('details',null,'detector-breakdown');
  const [choose,route] = selector('Booking group',[['all','All bookings'],...routes],'detector-route');
  const plot = el('ol'), summary = el('p');
  plot.setAttribute('aria-label','Bookings by issuer’s signed transfer, in thirds of e');
  summary.setAttribute('role','status');
  function update() {
    const bins = distribution(data, route.value);
    const max = Math.max(...bins), n = sum(bins);
    summary.textContent = count(n-bins[4])+' of '+count(n)+' bookings in this group moved charge. '+
      'Subtract the issuer’s primary change from its outward change. Each bar counts bookings at that difference in thirds of e.';
    plot.replaceChildren();
    for (const [i,n] of bins.entries()) {
      const item = el('li'), bar = el('i');
      bar.style.setProperty('--share',(max ? 100*n/max : 0)+'%');
      item.append(el('span',signed(i-4)),bar,el('span',count(n)));
      plot.append(item);
    }
  }
  route.onchange = update;
  update();
  const b = data.booked;
  details.append(el('summary','All booked exchanges by transfer and participants'),choose,summary,plot,
    el('p','Across all groups, using a nonzero outward reading alone would count '+count(b.outward_false_positive)+
      ' extra transfers and miss '+count(b.outward_false_negative)+'. Comparing only the final reading with the primary one detects '+
      count(b.final_only)+' transfers.'));
  return details;
}

function mount(panel, data) {
  const [prepare,mode] = selector('Preparation',[['idle','Booked exchange'],['primary','Primary service']],'detector-program');
  const [example,record] = selector('Example', choices.idle, 'detector-example');
  const final = el('input'), mask = el('label');
  final.type = 'checkbox';
  mask.append(final,'Final reading only');
  const filters = el('div',null,'detector-options');
  filters.append(prepare,example,mask);
  const total = el('p'), readout = el('div',null,'detector-pair'), result = el('p');
  result.setAttribute('role','status');
  const compare = el('button','Check archive rows');
  compare.type = 'button';
  const status = el('span');
  status.setAttribute('role','status');
  const source = el('div',null,'detector-source');
  source.append(compare,link('Detector data',dataURL),link('Run manifest',manifestURL),status);
  const context = el('p','Radius 7,904 · Shot 0 · '+count(data.reporting)+
    ' reporting observers. Count each pair within the core once, before applying any footprint filters.');
  const notes = el('details');
  notes.append(el('summary','Preparation and source'),
    el('p','Charge and flux changes are in thirds of e. Flux changes use the prepared seam value as reference. A recorded zero means a comparison was made. Abstentions have no reading.'),
    el('p','The idle exchange and inverse use a fresh matched preparation. A issues the booking and B receives it. The sequence gives no elapsed time. These records alone cannot establish a freely travelling excitation or its mass.'),
    el('p','The station lists include participants in complete footprints and formed owners on truncated components. An electrical response recorded outside these lists can still be induced by the booked exchange.'),
    el('p','The archive check compares addresses, gateway slots, ports, formation and electric records at the selected pair of stored rows. The full scan also sets aside '+
      count(data.one_reporting_end.primary_slots)+' gateways where only one end reports.'),
    el('p',data.release+' · Manifest SHA-256 '+data.manifest_sha256,'detector-digest'));
  const intro = el('div');
  intro.append(context,filters,total,result);
  const view = el('div',null,'detector-view');
  view.append(intro,readout);
  panel.replaceChildren(view,source,histogram(data),notes);

  let request;
  function update() {
    request?.abort();
    compare.disabled = false;
    status.textContent = '';
    const idle = mode.value === 'idle';
    mask.hidden = !idle;
    const {a,b} = data.examples[record.value];
    const booked = data.booked, primary = data.primary;
    if (idle) {
      total.replaceChildren(count(booked.moving)+' of '+count(booked.total)+
        ' booked exchanges transferred charge. When neither end held a strict repair product, ',
        el('strong',count(booked.neither_moving)+' of '+count(booked.neither_formed)),
        ' transferred charge. Both participants in each of these pairs were absent from the footprint and additional station lists.');
    } else {
      total.replaceChildren(el('strong',count(primary.moving)+' of '+count(primary.strict)),
        ' strict repairs transferred charge. The other '+count(primary.strict-primary.moving)+
        ' recorded zero. A further '+count(primary.quiet)+' contacts were quiet and '+
        count(primary.abstained)+' had no reading.');
    }
    const table = el('table');
    table.setAttribute('aria-label','Two observers’ records in thirds of e');
    const head = table.createTHead().insertRow(), body = table.createTBody();
    for (const label of ['Charge / flux in e/3',idle ? 'A · issuer' : 'Observer A',idle ? 'B · receiver' : 'Observer B']) {
      const h = el('th',label);
      h.scope = 'col';
      head.append(h);
    }
    function line(label,get,css) {
      const tr = body.insertRow();
      const key = el('th',label);
      key.scope = 'row';
      tr.append(key);
      for (const endpoint of [a,b]) {
        const cell = tr.insertCell();
        if (css) cell.className = css;
        cell.append(get(endpoint));
      }
    }
    line('Native offset',e => link(e.offset,'observer-records.html?offset='+e.offset));
    line('Archive row',e => String(e.row));
    line('Gateway slot / port',e => e.slot+' / '+e.port);
    line('Formed half',e => e.formed ? 'Yes' : 'No');
    if (!idle) line('Initial charge',e => signed(e.initial));
    line('Settled charge',e => signed(e.settled));
    line('Primary change',e => signed(e.primary),idle ? '' : 'detector-reading');
    if (idle) {
      line('Outward change',e => final.checked ? 'Hidden' : signed(e.outward),final.checked ? '' : 'detector-reading');
      line('After inverse',e => signed(e.returned),final.checked ? 'detector-reading' : '');
    }
    readout.replaceChildren(table);
    if (idle && final.checked) {
      result.textContent = 'The final changes match the primary pair. Those two readings alone cannot tell whether charge moved during the exchange.';
    } else if (idle) {
      const difference = a.outward-a.primary;
      result.textContent = difference ? 'Subtract the primary changes. A records '+signed(difference)+' and B records '+
        signed(-difference)+' in units of e/3 during the exchange. The inverse restores both primary readings.' :
        'The two charges agree. The exchange leaves both electric readings unchanged. This pair is the zero control.';
    } else {
      result.textContent = record.value === 'quiet' ? 'The contact was quiet. The same zero appears in a strict repair with no electric transfer. The repair records distinguish the cases.' :
        record.value === 'primary_zero' ? 'Both ends recorded a strict repair. An electric detector looking only for a nonzero transfer would miss it.' :
        'Both ends recorded a strict repair and opposite changes. At each end the change in charge equals its signed seam reading.';
    }
  }
  mode.onchange = () => {
    record.replaceChildren(...choices[mode.value].map(([key,label])=>new Option(label,key)));
    final.checked = false;
    update();
  };
  record.onchange = final.onchange = update;
  compare.onclick = async () => {
    request?.abort();
    const current = request = new AbortController();
    status.textContent = 'Checking both observers…';
    compare.disabled = true;
    try {
      await checkArchive(data,record.value,fetch,current.signal);
      if (!current.signal.aborted) status.textContent = 'Both archive rows match.';
    } catch (e) {
      if (!current.signal.aborted) status.textContent = 'Check incomplete. '+e.message;
    } finally {
      if (!current.signal.aborted) compare.disabled = false;
    }
  };
  update();
}

const section = globalThis.document?.getElementById('observer-census');
if (section) {
  const panel = section.querySelector('[data-detector]');
  function follow() {
    if (location.hash !== '#observer-census') return;
    section.open = true;
    section.scrollIntoView();
  }
  async function init() {
    if (!section.open || panel.childNodes.length) return;
    if (discoveryRun !== run || refusedCut) {
      panel.append(el('p','The detector census covers radius 7,904. '));
      panel.lastChild.append(link('Open that cut','catalogue.html?run='+run+'#observer-census'));
      return;
    }
    panel.textContent = 'Checking the detector data…';
    try {
      const r = await fetch(dataURL);
      if (!r.ok) throw Error('Detector data unavailable.');
      mount(panel,await decodeCensus(new Uint8Array(await r.arrayBuffer())));
    } catch (e) {
      panel.textContent = 'The detector data could not be checked. '+e.message;
    }
  }
  section.addEventListener('toggle',init);
  addEventListener('hashchange',follow);
  follow();
  init();
}
