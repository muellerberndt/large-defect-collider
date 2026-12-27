// Where did the signal start: single-source bounds from Ada’s and Bea’s door counts, and a
// count that one observer sends the other.
import {mountPage, paramsOf, viewLink} from './view-kit.js';

const markup = `  <p class="kicker">The repair law · Bounded Level 202</p>
  <h1>Where did the signal start?</h1>
  <p class="lede">Someone funds a station and lets the payments run. Ada and Bea count what reaches their doors. See which funding sites and amounts those counts allow, then follow a number from one notebook to the other.</p>
  <nav class="study-choices" aria-label="Measurement"><button id="open-dose" aria-pressed="true">Locate a source</button><button id="open-mail" aria-pressed="false">Receive a count</button></nav>
  <section id="dose" aria-labelledby="dose-title">
    <h2 id="dose-title">A source of unknown strength</h2>
    <div class="controls">
      <label>Recorded trial<select id="run"></select></label>
      <label>Available measurements<select id="measure"><option value="Ada">Ada’s counts</option><option value="AdaStamp">Ada + Bea’s paid stamp</option><option value="Bea">Bea’s counts</option><option value="BeaStamp">Bea + Ada’s paid stamp</option><option value="pooled">Pooled counts</option></select></label>
      <label>Calibration<select id="cal"><option value="graph">Working contacts</option><option value="hands">Contacts + previous paid sides</option></select></label>
    </div>
    <div class="bench">
      <div class="map">
        <div class="maphead"><h3>Candidate stations</h3><select id="zoom" aria-label="Map area"><option value="near">Near the readers</option><option value="all">Whole patch</option></select></div>
        <canvas id="atlas" width="660" height="340" aria-label="Overhead projection of the supplied folded chart. Candidate sites and their exact ranges can also be inspected in the station selector."></canvas>
        <p class="map-key"><i></i>Within bounds <i class="known"></i>Exact match <i class="prepared"></i>Revealed funding</p>
        <p class="caption">Positions follow the supplied folded chart. The calculation uses door counts and the calibrated contact network.</p>
      </div>
      <div class="readout" aria-live="polite">
        <span class="eyebrow">Single-source test · all positive integer doses</span><h3 id="verdict"></h3>
        <p id="scope-text"></p><div id="marks"></div>
        <div class="inspection"><label>Inspect a candidate<select id="inspect"></select></label><p id="interval"></p></div>
      </div>
    </div>
    <div class="science-grid">
      <section><h3>Local measurements</h3><p id="counts"></p><p id="clock"></p><p id="stamp"></p></section>
      <section><h3>Inspect a local word</h3><div class="strip"><label>Notebook<select id="journal"></select></label><label>New entry<input type="number" id="word" min="1" value="1"></label></div><p id="entry"></p></section>
    </div>
    <details id="reveal"><summary>Reveal the experimenter’s funding</summary><p id="answer"></p></details>
    <p class="caption">The graph calibration comes from 6,426 working stations. The previous paid sides add a hand calibration for exact count comparisons inside 16 working links of either reader. Both calibrations and the exposure boundaries are supplied. Every trial uses the same settled seed-1483 bank.</p>
  </section>
  <section id="mail" aria-labelledby="mail-title" hidden>
    <h2 id="mail-title">How a measured count reaches a neighbour</h2>
    <p>Ada and Bea each know two local currents. They encode one missing signed count each in a funding amount. Every payment follows ordinary repair.</p>
    <div class="controls"><label>Exchange<select id="exchange"></select></label><label>Read the book of<select id="recipient"><option value="0">Ada (0)</option><option value="5">Bea (5)</option></select></label></div>
    <div class="bench">
      <section class="map"><h3>Follow the receipts</h3><div id="stage-buttons" class="steps" role="group" aria-label="Exchange stages"></div><p class="caption">Each reader receives a paid marker before and after the message. Version counts every local entry. Credit counts incoming payments.</p></section>
      <section class="readout" aria-live="polite"><span class="eyebrow" id="mail-step"></span><h3 id="mail-head"></h3><p id="mail-body"></p><p id="mail-extra"></p></section>
    </div>
    <details id="compare"><summary>Compare the two finished notebooks</summary><div id="comparison"></div></details>
    <p class="caption">Clock appointments, the encoding of each count and the funding for this experiment are supplied. The changed-message control tests whether the receiver gets the number the sender encoded.</p>
  </section>
  <div class="bottom"><a href="experiments.html">All experiments</a><a id="bookmark" href="./?view=sources">Link to this reading</a></div>
  <noscript>Enable JavaScript to replay the archived notebooks.</noscript>`;

function start(options) {
  const data = globalThis.lirSources, reader = globalThis.lirSourceReader;
  const $ = id => document.getElementById(id);
  const names = ['Exposure A','Exposure B','Exposure C','Exposure D','Blank comparison',
    'One-unit comparison for A','Second candidate for A','Matched counts I','Matched counts II',
    'Single-site comparison for D','First alternative for B','Second alternative for B',
    'Third alternative for B','First alternative for C','Second alternative for C','Third alternative for C'];
  const observer = u => u === 0 ? 'Ada' : 'Bea';
  const fmt = n => n.toLocaleString('en-US');
  const sign = n => n < 0 ? '−' + fmt(-n) : fmt(n);
  const band = ([a,b]) => b === null ? fmt(a)+' and above' : a === b ? fmt(a) : fmt(a)+' to '+fmt(b);
  const option = (s,v) => new Option(s, String(v));
  names.forEach((n,i) => $('run').add(option(n,i)));
  data.messages.forEach((m,i) => $('exchange').add(option(m.label+' · seed '+m.seed,i)));
  const params = paramsOf(options);
  function restore(key, field) {
    const value = params.get(key);
    if ([...$(field).options].some(o => o.value === value)) $(field).value = value;
  }
  for (const id of ['run','measure','cal','zoom','recipient','exchange']) restore(id,id);
  const mapSites = data.sites.map(([u,j,a,b,d]) => {
    const t = Math.PI/5*j, next = t+Math.PI/5;
    return {u,d,x:(a*Math.cos(t)+b*Math.cos(next))/3, y:(a*Math.sin(t)+b*Math.sin(next))/3};
  });
  const coord = new Map(mapSites.map(s => [s.u,s]));
  let available, exact, result, journals, active = params.get('study') === 'mail' ? 'mail' : 'dose';
  let step = Math.max(0,Math.min(3,parseInt(params.get('step'),10)||0));
  const stageNames = ['Science closes','First marker arrives','Second marker arrives','Decode the count'];
  function bookmark() {
    const keys = active === 'dose' ? ['run','measure','cal','zoom','journal','word','inspect'] : ['recipient','exchange'];
    const q = {study: active};
    keys.forEach(k => { q[k] = $(k).value; });
    if (active === 'mail') q.step = step;
    $('bookmark').href = viewLink('sources', q).href;
  }
  function canvas() {
    if (active !== 'dose') return;
    const el = $('atlas'), width = el.clientWidth, height = el.clientHeight;
    if (!width || !height) return;
    const ratio = devicePixelRatio || 1, ctx = el.getContext('2d');
    el.width = Math.round(width*ratio); el.height = Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const all = $('zoom').value === 'all';
    const scale = (Math.min(width,height)-26)/(all ? 2*Math.max(...mapSites.map(p=>Math.hypot(p.x,p.y))) : 11);
    const at = p => [width/2+scale*p.x,height/2-scale*p.y];
    function dot(p,color,size,ring=false) {
      const [x,y] = at(p);
      ctx.beginPath(); ctx.arc(x,y,size,0,Math.PI*2);
      if (ring) {ctx.lineWidth=2; ctx.strokeStyle=color; ctx.stroke();}
      else {ctx.fillStyle=color; ctx.fill();}
    }
    function label(u,text,below=false) {
      const [x,y] = at(coord.get(u));
      ctx.font = 'bold 11px ui-monospace, monospace';ctx.lineWidth=3;ctx.strokeStyle='#081416';ctx.fillStyle='#e8fcff';
      ctx.strokeText(text,x+5,y+(below?13:-5));ctx.fillText(text,x+5,y+(below?13:-5));
    }
    for (const p of mapSites) dot(p,'#345154',all?1:1.65);
    for (const u of available.keys()) dot(coord.get(u),'#77dbe4',all?1.6:3.1);
    for (const u of exact.keys()) dot(coord.get(u),'#fac97c',4.5);
    for (const u of [0,5]) dot(coord.get(u),'#f4f9f9',3);
    const selected = $('inspect').value;
    if (selected !== '') dot(coord.get(+selected),'#ffffff',7,true);
    if (!all) {label(5,'Bea',false); label(0,'Ada',true);}
    const marked = new Set(exact.keys());
    if (available.size <= 5) for (const u of available.keys()) marked.add(u);
    if (selected !== '') marked.add(+selected);
    if ($('reveal').open) for (const key of Object.keys(data.funding[+$('run').value])) {
      dot(coord.get(+key),'#f4b0d4',9,true); marked.add(+key);
    }
    for (const u of marked) if (u !== 0 && u !== 5) label(u,String(u));
  }
  function inspect() {
    const selected = $('inspect').value;
    if (selected === '') $('interval').textContent = 'No single-source dose qualifies.';
    else {
      const u = +selected;
      $('interval').textContent = 'Station '+u+' · '+(exact.has(u) ? 'exact dose '+exact.get(u).map(band).join(', ')
        : 'inclusive dose bound '+band(available.get(u)))+'.';
    }
    canvas();bookmark();
  }
  function word() {
    const u = +$('journal').value, r = journals.get(u), info = data.readers[u];
    $('word').max = Math.max(1,r.ops.length);
    const pos = Math.min(r.ops.length,Math.max(1,Math.trunc(+$('word').value)||1));
    $('word').disabled = !r.ops.length;
    if (pos) {
      const op = r.ops[pos-1], incoming = op >= 3;
      const station = incoming ? info.inbound[op-3] : info.outbound[op];
      const credits = info.credit+r.ops.slice(0,pos).filter(x => x >= 3).length;
      $('word').value=pos;
      $('entry').textContent = observer(u)+' '+(incoming?'received from ':'paid ')+station+' at version '+fmt(info.version+pos)+', credit '+fmt(credits)+'. '+fmt(r.ops.length)+' new entries in this exposure.';
    } else $('entry').textContent = 'No new words during this exposure.';
    bookmark();
  }
  function dose() {
    const k = +$('run').value, mode = $('measure').value, runs = data.runs[k];
    const pooled = mode === 'pooled', u = mode.startsWith('Bea') ? 5 : 0;
    const who = pooled ? [0,5] : [u], stamped = mode.endsWith('Stamp');
    journals = new Map(who.map(h => [h,reader.dose(runs[h],data.readers[h],h)]));
    const local = journals.get(u);
    const observed = pooled ? [...journals.get(0).nets,...journals.get(5).nets,journals.get(0).credit,journals.get(5).credit] : [...local.nets,local.credit];
    const blank = reader.dose(data.runs[4][u],data.readers[u],u);
    if (stamped) observed.push(local.peerClose-blank.peerClose);
    result = reader.intervals(data.sites,data.coefficients,data.modes[mode],observed);
    const calibrated = $('cal').value === 'hands', matching = calibrated && data.exact[mode][observed.join(',')];
    exact = new Map();
    if (matching) for (const [h,lo,hi] of matching) {
      if (!exact.has(h)) exact.set(h,[]);
      exact.get(h).push([BigInt(lo),hi===null?null:BigInt(hi)]);
    }
    available = new Map([...result].filter(([h])=>!matching || coord.get(h).d>16 || exact.has(h)));
    const n = available.size, unresolved = n-exact.size;
    $('verdict').textContent = n ? fmt(n)+' possible '+(n===1?'station':'stations') : 'No single source fits';
    $('scope-text').textContent = matching
      ? 'Earlier paid sides test every surviving dose within 16 working links. '+fmt(unresolved)+' more sites remain inside the bounds beyond that region.'
      : (calibrated?'No exact hand-calibrated scan is archived for these counts. ':'')+'Integer bounds test all 6,426 working sites. Passing a bound leaves a possibility.';
    $('marks').textContent = exact.size ? [...exact].map(([h,v]) => 'Station '+h+' · '+v.map(band).join(', ')+' units').join(' / ') : '';
    const sorted = [...available.keys()].sort((a,b) => Number(exact.has(b))-Number(exact.has(a)) || a-b);
    $('inspect').replaceChildren(...sorted.map(h=>option('Station '+h,h)));
    $('inspect').disabled = !n;
    $('counts').textContent = who.map(h=>{
      const a = journals.get(h);return observer(h)+' counted '+a.contacts.map((v,i)=>sign(a.nets[i])+' net from '+v).join(', ')+', and '+fmt(a.credit)+' new credits.';
    }).join(' ');
    $('clock').textContent = who.map(h=>observer(h)+'’s credit '+fmt(data.readers[h].credit)+' → '+fmt(journals.get(h).close)+'.').join(' ');
    const t = runs[u].ticket;
    $('stamp').textContent = stamped ? 'Ticket #'+fmt(t.ordinal)+' from '+observer(5-u)+' arrived at version '+fmt(t.receiptVersion)+', credit '+fmt(t.receiptCredit)+', carrying '+fmt(t.issueCredit)+'. '+(local.sentFirst?'Subtract one because the receiver paid first. ':'The receiver took the direct payment first. ')+'Peer close '+fmt(local.peerClose)+' minus blank '+fmt(blank.peerClose)+' gives '+fmt(observed.at(-1))+' new credits.' : (pooled ? 'Both notebooks are supplied for this comparison.' : 'Uses this notebook’s two signed door counts and credit increase.');
    const previous = $('journal').value;
    $('journal').replaceChildren(...who.map(h=>option(observer(h),h)));
    if (who.includes(+previous)) $('journal').value = String(+previous);
    word();inspect();
  }
  function reveal() {
    $('answer').textContent = $('reveal').open ? (Object.entries(data.funding[+$('run').value]).map(([u,n])=>fmt(n)+' units at station '+u).join(' and ') || 'No units were released')+'.' : '';
    canvas();
  }
  function message() {
    const i = +$('exchange').value, u = +$('recipient').value, record = data.messages[i];
    const a = reader.message(record.readers[u],u), who = observer(u), peer = observer(5-u);
    [...$('stage-buttons').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===step)));
    $('mail-step').textContent = who+'’s notebook · '+stageNames[step];
    if (!step) {
      $('mail-head').textContent = 'Local currents '+a.own.map(sign).join(', ');
      $('mail-body').textContent = who+' counted incoming minus outgoing payments from '+(u===0?'3 and 7':'12 and 14')+' through clearance.';
      $('mail-extra').textContent = 'The other observer’s signed current is unknown at this stage.';
    } else if (step < 3) {
      const h = a.markers[step-1];
      $('mail-head').textContent = 'A stamp on credit '+fmt(h.credit);
      $('mail-body').textContent = peer+'’s direct payment arrived at local version '+fmt(h.version)+' carrying '+fmt(h.paid)+'. The order of the direct issue and receipt gives the earlier peer count '+fmt(h.close)+'.';
      $('mail-extra').textContent = step===2 ? who+' counted '+fmt(a.k)+' direct receipts between the marked cuts. The peer clock advanced '+fmt(h.close-a.markers[0].close)+' credits.' : 'This gives the reading at the first cut.';
    } else {
      $('mail-head').textContent = peer+' reported '+sign(a.report);
      $('mail-body').textContent = 'Three times the direct receipts minus the peer credit increase minus three gives '+fmt(a.center)+'. The multiple of five within two is '+fmt(5*a.m)+'. Dividing by five and decoding the signed integer gives '+sign(a.report)+'.';
      $('mail-extra').textContent = who+' reconstructs ('+a.triple.map(sign).join(', ')+') for the three enrolled doors.';
    }
    $('comparison').replaceChildren();
    if ($('compare').open) for (const h of [0,5]) {
      const p = document.createElement('p'), b = reader.message(record.readers[h],h);
      p.textContent = observer(h)+'’s completed triple ('+b.triple.map(sign).join(', ')+').';$('comparison').append(p);
    }
    bookmark();
  }
  function study(name) {
    active = name;
    for (const id of ['dose','mail']) {
      $(id).hidden = name!==id;
      $('open-'+id).setAttribute('aria-pressed',String(id===name));
    }
    if (name==='dose') {canvas();bookmark();} else message();
  }
  stageNames.forEach((name,i) => {
    const b=document.createElement('button');b.textContent=name;b.onclick=()=>{step=i;message();};$('stage-buttons').append(b);
  });
  $('open-dose').onclick=()=>study('dose'); $('open-mail').onclick=()=>study('mail');
  $('run').onchange=()=>{ $('reveal').open=false;$('answer').textContent='';$('word').value=1;dose(); };
  $('measure').onchange=dose; $('cal').onchange=dose; $('inspect').onchange=inspect;
  $('journal').onchange=word;$('word').onchange=word;$('zoom').onchange=()=>{canvas();bookmark();};
  $('reveal').ontoggle=reveal;$('recipient').onchange=message;$('compare').ontoggle=message;
  $('exchange').onchange=()=>{step=0;$('compare').open=false;message();};
  const watch = new ResizeObserver(canvas);
  watch.observe($('atlas'));
  dose();restore('journal','journal');restore('inspect','inspect');
  $('word').value=params.get('word')||'1';word();inspect();study(active);
  return () => watch.disconnect();
}

export function mount(root, options = {}) {
  return mountPage(root, {id: 'sources', className: 'meeting', markup, scripts: ['level-sources-data.js', 'level-sources-reader.js'],
    start: () => start(options)});
}
