import {arrivals,receiptDigest} from './v4-arrivals.js';
import {read,releaseFrom} from './v4-archive.js';
import {lineText,loadGaps,result} from './v4-gap.js';
// Use the native camera and the same twelve-port frame as the reference player.
// Only the selected v4 release supplies the contacts and detector readings.
import {createScreenView} from './player-screen.js';
import {placeSlice} from './sphere-geometry.js';
import {screenPoint} from './replay-data.js';
import {loadMaterialPortChart} from './material-ports.js';
import {columns,decodeHistory,historyDigest,historyURL,selectPanel,simulate} from './v4-player-kernel.js';

const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
const law = 'reciprocal_seam_v4';
const groups = {catalogue:'Catalogue',interior:'Inner cut',beyond:'Beyond 7,904',prefix:'First eligible rows'};
const fmt = n=>n.toLocaleString('en-US');
const pct = p=>(p*100).toFixed(2)+'%';
const signed = x=>x<0?'−'+(-x):x>0?'+'+x:'0';
const detectorKeys=['negative','occupied','odd','upper'];
function reading(row, detector, marked=false){
  const i=marked?3:0;
  return detector===3 ? row[i+3]-row[i+2] : row[i+2+detector];
}
const detectors = [
  ['Negative at B','B reports the negative charge.'],
  ['B occupied','B reports either of the two singles.'],
  ['Odd A–B','A and B test the odd sign of a full exchange, including the electric transfer.'],
  ['Upper at B','Subtract the negative reading from occupancy to isolate the neutral upper at B. Count 20 distinguishes the twelve ideal templates.']
];

function makeScene(ex,chart) {
  const cells = ex.owners.map(offset=>({...screenPoint('l202',offset),mouths:chart.rule(offset)}));
  const gateways = [ex.birth,ex.gate].map(([a,slot_a,port_a,b,slot_b,port_b],i)=>{
    if (a!==cells[0].offset || b!==cells[i+1].offset ||
        cells[0].mouths[slot_a]!==port_a || cells[i+1].mouths[slot_b]!==port_b)
      throw Error('The recorded ports differ from the native chart.');
    return {a,b,port_a,port_b,slot_a,slot_b};
  });
  const center = ex.owners[0];
  return {center,cells,gateways,board:'l202',geometry:placeSlice('l202',center,cells),frames:[null]};
}

function plot(canvas,at,n,total,column) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(devicePixelRatio||1,2);
  if (canvas.width!==Math.round(w*scale)) canvas.width=Math.round(w*scale);
  if (canvas.height!==Math.round(h*scale)) canvas.height=Math.round(h*scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,w,h);
  const start=Math.max(0,Math.min(total-32,n-16));
  const x=i=>42+(w-65)*(i-start)/32, y=p=>10+(h-38)*(1-p);
  ctx.font='11px '+getComputedStyle(canvas).getPropertyValue('--mono');
  ctx.textBaseline='middle';
  ctx.lineWidth=1;
  for (const r of [0,.25,.5,.75,1]) {
    ctx.strokeStyle='#1c3727';
    ctx.beginPath();ctx.moveTo(x(start),y(r));ctx.lineTo(x(start+32),y(r));ctx.stroke();
    ctx.fillStyle='#a1b7a6';ctx.textAlign='right';ctx.fillText(r*100+'%',33,y(r));
  }
  ctx.textAlign='center';
  for(let i=start;i<=start+32;i+=w>360?8:16) ctx.fillText(fmt(i),x(i),h-10);
  ctx.strokeStyle='#789481';
  ctx.beginPath();ctx.moveTo(x(n),y(0));ctx.lineTo(x(n),y(1));ctx.stroke();
  for (const [col,color] of [[column,'#78f799'],[column+3,'#ffc857']]) {
    ctx.lineWidth=2;
    ctx.strokeStyle=color;
    ctx.setLineDash(col===column?[]:[5,4]);
    ctx.beginPath();
    for(let i=start;i<=start+32;i++) ctx.lineTo(x(i),y(reading(at(i),column,col!==column)));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x(n),y(reading(at(n),column,col!==column)),col===column?5:3,0,Math.PI*2);ctx.fill();
  }
  return start;
}

const layout = `
  <div class="titlebar">
    <div><h1>Large Defect Collider</h1>
      <p class="offline-setup">Follow three neighbours after a repair. See how recording each exchange changes the odds at B.</p></div>
    <div class="v4-pick">
      <label>Preparation<select id="v4-home" data-help="Select one of 39 sharp openings by the native offset of holder A." aria-label="Choose a preparation"></select></label>
      <label>Field A–B<select id="v4-field" data-help="Choose the supplied initial electric reading at A on the A–B link, in thirds." aria-label="Initial A–B field in thirds"><option value="0">0</option><option value="-1">−1</option></select></label>
    </div>
  </div>
  <div id="v4-warning" role="alert" hidden></div>
  <div class="views">
    <section class="viewport v4-native">
      <header><span class="view-icon screen-icon" aria-hidden="true"></span><h2>Screen substrate</h2><span class="pane-meta">Level 202 · 3 observers</span></header>
      <canvas tabindex="0" id="v4-screen" aria-label="Three native observers. Drag to rotate and scroll to zoom."></canvas>
      <div class="readout" id="v4-ports"></div>
      <div class="zoom-controls" role="group" aria-label="Screen camera">
        <button id="v4-out" aria-label="Zoom out">−</button><button id="v4-reset" aria-label="Reset camera">1×</button><button id="v4-in" aria-label="Zoom in">+</button>
      </div>
    </section>
    <section class="viewport v4-observer">
      <header><span class="view-icon globe-icon" aria-hidden="true"></span><h2>Observer view</h2><span id="v4-receiver" class="pane-meta"></span></header>
      <div class="v4-detectors" role="group" aria-label="Detector"></div>
      <div class="v4-meters">
        <div><span>Unmarked</span><strong id="v4-live"></strong></div>
        <div><span>Marked</span><strong id="v4-control"></strong></div>
        <div tabindex="0" data-help="Unmarked minus marked probability, in percentage points."><span>Difference</span><strong id="v4-diff"></strong></div>
      </div>
      <canvas id="v4-chart" data-help="The horizontal axis counts local records from release. Click a point to stop at that count." aria-label="Detector probabilities on fresh copies by local count" role="img"></canvas>
      <p id="v4-description"></p>
    </section>
  </div>
  <footer class="transport">
    <button id="v4-play" class="play" data-help="Play or pause the local releases. Play at the end restarts at count zero." aria-label="Play replay"><span aria-hidden="true"></span></button>
    <div class="now"><span class="technical" id="v4-number"></span><h3 id="v4-now"></h3></div>
    <div class="scrub">
      <button class="step" id="v4-prev" aria-label="Previous count">‹</button>
      <input type="range" id="v4-timeline" aria-label="Local count from release" min="0" step="1">
      <button class="step" id="v4-next" aria-label="Next count">›</button>
      <div class="v4-cursor"><label>Local count <input id="v4-step" aria-label="Go to local count" type="number" min="0" step="1"></label><span id="v4-end"></span></div>
    </div>
    <select id="v4-speed" data-help="Display speed in local counts per second of playback." aria-label="Playback speed in counts per second">
      <option value="2">2 / s</option><option value="8">8 / s</option><option value="64">64 / s</option><option value="512">512 / s</option>
    </select>
  </footer>
  <div class="v4-tools">
    <div id="v4-stops" role="group" aria-label="Jump to a local count"></div>
    <div><button id="v4-copy">Copy link</button><button id="v4-export">Export reading</button></div>
  </div>
  <section class="v4-context">
    <h2>Which neighbour reports the negative charge?</h2>
    <p>The percentages show the predicted responses on unmarked releases. The bright ports show the last contact. Drag the screen to rotate it.</p>
    <div class="v4-homes"></div>
    <details>
      <summary>Recorded opening and release settings</summary>
      <p id="v4-opening"></p><p id="v4-wiring"></p>
      <p>The initial loads reached observer 0 at the journal entries linked above. The contacts and booking come from local records. This player prepares new copies with the measured charges and a vacancy at B. It isolates the two links, holds the exterior fixed and supplies the A–B reference in thirds. The other reference starts at zero before the opening.</p>
      <p>After release each neighbour counts continuing records, including waits, starting together by agreement. The contacts alternate in priority order. The 13,952 counts are a chosen test length. Observer 0’s journal runs on a separate clock. Playback speed only sets how fast the display changes.</p>
      <p>The unmarked trial preserves indistinguishable alternatives. The control marks all three positions after every visit and averages over the marks. The chart compares terminal probabilities on separate copies at each count. Its lines connect samples. The native screen shows wiring. These reports give no calibrated spatial range or bearing.</p>
      <p id="v4-energy-line"></p>
      <p>At B, subtract the probability of an upper from that of a vacancy. This equals one plus the negative reading minus twice the occupied reading. Each sweep uses two local counts. The frequency compares stationary modes on the prepared triple. Its absolute rest energy is unresolved. <a id="v4-read-pair">Inspect the original pair</a></p>
      <p id="v4-source"></p>
      <p><a id="v4-archive">Open this preparation in the Atlas</a> · <a id="v4-records">Source records (JSON)</a> · <a href="catalogue.html?law=reciprocal_seam_v4">Excitations</a></p>
    </details>
  </section>`;

function setupPlayer(root,data,chart,lines) {
  root.innerHTML=layout;
  const el=id=>root.querySelector('#v4-'+id);
  const params=new URL(location.href).searchParams, total=data.local_horizon;
  const home=el('home'), field=el('field'), timeline=el('timeline'), step=el('step');
  for (const [key,label] of Object.entries(groups)) {
    const group=document.createElement('optgroup');
    group.label=label;
    for (const [i,x] of data.examples.entries()) if (x.group===key)
      group.append(new Option(String(i+1).padStart(2,'0')+' · A '+x.owners[0],x.owners[0]));
    home.append(group);
  }
  const extra=data.examples.find(x=>x.group==='archive');
  if(extra)home.append(new Option('From archive · A '+extra.owners[0],extra.owners[0]));
  const requested=params.get('home');
  if (requested!==null) {
    const entry=data.examples.find(x=>x.owners.some(key=>String(key)===requested));
    home.value=entry?entry.owners[0]:'';
  }
  field.value=params.get('field')??'0';
  const known=Boolean(home.value)&&Boolean(field.value);
  if (!known) {
    el('warning').hidden=false;
    el('warning').textContent='This preparation or field setting is unavailable. ';
    const a=document.createElement('a');
    a.href='?law='+law;
    a.textContent='Choose from the 39 releases';
    el('warning').append(a);
    root.replaceChildren(el('warning'));
    return;
  }
  timeline.max=step.max=total;
  let n=Math.min(total,Math.max(0,Math.floor(Number(params.get('step'))||0)));
  let detector=Math.max(0,detectorKeys.indexOf(params.get('detector')));
  let at,ex,panel,id,scene,playing=false,timer,plotStart;
  const traces=new Map();
  const screen=createScreenView(el('screen'),{onZoom:z=>{el('reset').textContent=Number(z.toFixed(2))+'×';}});
  el('out').onclick=()=>screen.setZoom(screen.getZoom()/1.25);
  el('in').onclick=()=>screen.setZoom(screen.getZoom()*1.25);
  el('reset').onclick=()=>screen.resetCamera();
  const link=()=>{
    const url=new URL(location.href);
    for (const [key,value] of Object.entries({law,home:home.value,field:field.value,step:n,detector:detectorKeys[detector]})) url.searchParams.set(key,value);
    if(ex.group==='archive')url.searchParams.set('sourceRow',ex.rows[0]);
    else url.searchParams.delete('sourceRow');
    return url.href;
  };
  function sync() {
    if (location.href!==link()) history.replaceState(history.state,'',link());
  }
  function drawChart() {
    plotStart=plot(el('chart'),at,n,total,detector);
  }
  function paint() {
    const row=at(n), contact=n===0?null:((n%2===1)===panel.birth_first?ex.birth:ex.gate);
    const pair=contact===ex.birth?'A–H':'A–B';
    const status=contact?pair+' compared · '+(contact===ex.birth?'B':'H')+' waited':'Release · before first visit';
    scene.frames[0]={
      label:'Local count '+fmt(n),reading:status,
      cellWeights:ex.owners.map((owner,i)=>[owner,row[i]]),
      portWeights:contact?[[contact[0],contact[2],1],[contact[3],contact[5],1]]:[],
      observerTags:ex.owners.map((offset,i)=>({offset,key:'ACB'[i],label:'AHB'[i]+' '+Math.round(row[i]*100)+'%'}))
    };
    screen.draw(scene);
    el('now').textContent=status;
    el('ports').textContent=contact?pair+' · ports '+contact[2]+' ↔ '+contact[5]:'A–H opening · B vacant';
    el('live').textContent=pct(reading(row,detector));
    el('energy-line').textContent='Relative gap · '+lineText(lines[id])+'. At this stop, vacancy minus upper at B = '+(1+row[2]-2*row[3]).toFixed(5)+'.';
    el('control').textContent=pct(reading(row,detector,true));
    const change=Math.round((reading(row,detector)-reading(row,detector,true))*1e4)/100;
    el('diff').textContent=(change>0?'+':'')+change.toFixed(2)+' pp';
    timeline.value=n;
    if (document.activeElement!==step) step.value=n;
    el('prev').disabled=n===0;
    el('next').disabled=n===total;
    for(const [i,tag] of root.querySelectorAll('.v4-home').entries()) {
      tag.querySelector('strong').textContent=pct(row[i]);
      tag.style.setProperty('--portion',pct(row[i]));
    }
    drawChart();
  }
  function pause() {
    if (!playing) return;
    playing=false;
    cancelAnimationFrame(timer);
    el('play').dataset.playing='false';
    el('play').setAttribute('aria-label','Play replay');
    sync();
  }
  function seek(value) {
    pause();
    n=Math.max(0,Math.min(total,Math.round(value)));
    step.value=n;
    paint();
    sync();
  }
  function play() {
    if (playing) {pause();return;}
    if (n===total) seek(0);
    playing=true;
    el('play').dataset.playing='true';
    el('play').setAttribute('aria-label','Pause replay');
    let last=performance.now(), ticks=0;
    function frame(now) {
      if (!playing || !root.isConnected) {pause();return;}
      ticks+=Math.max(0,now-last)*Number(el('speed').value)/1000;
      last=now;
      if(ticks>=1) {
        n=Math.min(total,n+Math.floor(ticks));
        ticks%=1;
        paint();
        if(n===total){pause();return;}
      }
      timer=requestAnimationFrame(frame);
    }
    timer=requestAnimationFrame(frame);
  }
  function choose() {
    pause();
    const index=data.examples.findIndex(x=>String(x.owners[0])===home.value);
    ex=data.examples[index];
    ({id,panel}=selectPanel(data,ex,Number(field.value)));
    if(!traces.has(id)) traces.set(id,simulate(data,panel));
    at=traces.get(id);
    scene=makeScene(ex,chart);
    el('number').textContent=ex.group==='archive'?'v4 simulation · archive lookup':'v4 simulation · '+(index+1)+' of 39';
    el('receiver').textContent='B · '+ex.owners[2];
    el('end').textContent='/ '+fmt(total);
    root.querySelector('.v4-homes').replaceChildren(...ex.owners.map((owner,i)=>{
      const tag=document.createElement('div');
      tag.className='v4-home';
      if(!ex.arrival?.[i]){
        tag.innerHTML='<span>'+'AHB'[i]+' · '+owner+'</span><strong></strong><div></div><span>Initial load '+ex.loads[i]+' · no arrival through entry 13,952 at observer 0</span>';
        return tag;
      }
      const [tick,slot,load]=ex.arrival[i];
      tag.innerHTML='<span>'+'AHB'[i]+' · '+owner+'</span><strong></strong><div></div><span>Initial load '+load+' · slot '+slot+' at observer 0 · <a href="'+archive+'&tick='+tick+'#notebook">entry '+fmt(tick)+'</a></span>';
      return tag;
    }));
    el('opening').textContent=(groups[ex.group]||'Archive lookup')+' · The A–H opening gave A a charge of '+signed(panel.charge_A)+' thirds and a link change of '+signed(panel.write_AH)+'. A–B initially compared quietly. In a separate booked exchange A and B recorded changes of '+ex.booked.map(signed).join(' and ')+' thirds.';
    el('wiring').textContent=[ex.birth,ex.gate].map((g,i)=>'A–'+'HB'[i]+' uses gateway slots '+g[1]+' and '+g[4]+', ports '+g[2]+' and '+g[5]+', priority '+ex.priority[i]+'.').join(' ')+' Each native cell has slots 0–2 and material ports 0–11.';
    el('source').textContent='Level 202 · shot 0 · seed '+data.seed+' · '+id+' · Manifest SHA-256 '+data.manifest_sha256;
    el('archive').href=archive+'&home='+home.value+'&field='+field.value+'#exchange';
    el('archive').hidden=ex.group==='archive';
    el('records').href=historyURL;
    el('records').textContent=ex.group!=='archive'?'Source records (JSON)':'Reference templates (JSON)';
    el('read-pair').href='catalogue.html?law='+law+'&offset='+ex.owners[0]+'&slot='+ex.birth[1]+'#v4-find';
    paint();
  }
  for (const [i,[label,description]] of detectors.entries()) {
    const b=document.createElement('button');
    b.textContent=label;
    b.dataset.help=description;
    b.onclick=()=>{
      detector=i;
      for (const item of b.parentElement.children) item.setAttribute('aria-pressed',String(item===b));
      el('description').textContent=description+' Each point uses fresh copies. The dashed line shows the marked control.';
      paint();
      sync();
    };
    root.querySelector('.v4-detectors').append(b);
  }
  for(const k of [0,2,4,2582,3000,7904,total]) {
    const b=document.createElement('button');
    b.textContent=fmt(k);
    b.setAttribute('aria-label','Jump to local count '+fmt(k));
    b.onclick=()=>seek(k);
    el('stops').append(b);
  }
  el('play').onclick=play;
  el('prev').onclick=()=>seek(n-1);
  el('next').onclick=()=>seek(n+1);
  timeline.oninput=()=>{pause();n=timeline.valueAsNumber;paint();};
  timeline.onchange=sync;
  step.onfocus=pause;
  step.onchange=()=>seek(Number.isFinite(step.valueAsNumber)?step.valueAsNumber:n);
  step.onkeydown=e=>{if(e.key==='Enter')step.blur();};
  home.onchange=field.onchange=()=>{choose();sync();};
  el('chart').onclick=e=>{
    if (Number.isInteger(plotStart)) seek(plotStart+Math.max(0,Math.min(32,(e.offsetX-42)*32/(el('chart').clientWidth-65))));
  };
  el('copy').onclick=async()=>{
    pause();
    try {await navigator.clipboard.writeText(link());el('copy').textContent='Copied';}
    catch {sync();el('copy').textContent='Use address bar';}
    setTimeout(()=>{el('copy').textContent='Copy link';},1800);
  };
  el('export').onclick=()=>{
    pause();
    const receipt={law,run:data.run,seed:data.seed,shot:0,manifest_sha256:data.manifest_sha256,
      history_sha256:historyDigest,example:ex,panel:id,field:panel.gate_reference,
      local_count:n,source:'Calculated v4 terminal probabilities on separate sharp releases. The marked control records the complete word after every visit.',
      stationary_comparison:result(lines[id],at(n)),
      detector:detectorKeys[detector],upper_at_B:reading(at(n),3),marked_upper_at_B:reading(at(n),3,true),
      probabilities:Object.fromEntries(columns.map((k,i)=>[k,at(n)[i]])),url:link()};
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)+'\n'],{type:'application/json'}));
    a.download='v4-'+home.value+'-'+id+'-'+n+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  choose();
  root.querySelector('.v4-detectors').children[detector].click();
  const resize=new ResizeObserver(drawChart);
  resize.observe(el('chart'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
}

export async function showPlayer(root) {
  root.classList.add('player','v4-player');
  root.textContent='Checking v4 preparations…';
  const style=document.createElement('link');
  style.rel='stylesheet';
  style.href=new URL('./v4-player.css', import.meta.url);
  document.head.append(style);
  try {
    const [response,chart,lines]=await Promise.all([fetch(historyURL),loadMaterialPortChart('l202'),loadGaps()]);
    if(!response.ok) throw Error('The v4 release data are unavailable.');
    const data=await decodeHistory(await response.arrayBuffer());
    const params=new URL(location.href).searchParams;
    if(params.has('sourceRow')){
      const ex=await releaseFrom(await read(Number(params.get('sourceRow'))));
      if(!ex||String(ex.owners[0])!==params.get('home'))throw Error('Archive source does not match the request.');
      const saved=data.examples.find(x=>x.owners[0]===ex.owners[0]);
      ex.arrival=await arrivals(ex);
      ex.arrival_receipt_sha256=receiptDigest;
      if(!saved)data.examples.push(ex);
      else if(JSON.stringify(saved.arrival)!==JSON.stringify(ex.arrival))throw Error('Source arrivals disagree.');
    }
    setupPlayer(root,data,chart,lines);
  } catch (error) {
    root.textContent='Cannot replay this v4 release. '+error.message;
    root.setAttribute('role','alert');
    console.error(error);
  }
}
