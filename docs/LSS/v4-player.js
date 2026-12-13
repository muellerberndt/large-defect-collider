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
import {playerLayout} from './v4-player-layout.js';

const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
const law = 'reciprocal_seam_v4';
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

// Replays are grouped as in the catalogue's list of prepared experiments.
const groupNames = {catalogue:'Earlier examples',interior:'Earlier journal search',beyond:'Extended journal search',prefix:'First eligible rows',archive:'From the archive'};
const two = n=>String(n).padStart(2,'0');

function arrivalText(ex) {
  const heard = (ex.arrival??[]).filter(Boolean);
  if (heard.length===3) return 'Observer 0 heard all three initial reports by entry '+fmt(Math.max(...heard.map(x=>x[0])))+'.';
  if (!heard.length) return 'No initial report of the three reached observer 0 by entry 13,952.';
  return heard.length+' of the three initial reports reached observer 0 by entry 13,952.';
}

// One finder entry and one index card per replay, in the shape of the v3 player register.
function entries(data) {
  return data.examples.map((ex,i)=>{
    const first = data.panels[ex.panels[0]];
    const number = ex.group==='archive'?'Archive':two(i+1);
    return {ex,index:i,id:String(ex.owners[0]),group:groupNames[ex.group]??groupNames.archive,
      title:(ex.group==='archive'?'From the archive':'Replay '+number)+' · A '+ex.owners[0],
      category:(first.birth_first?'A–H first':'A–B first')+' · A charge '+signed(first.charge_A),
      summary:'H '+ex.owners[1]+' and B '+ex.owners[2]+'. '+arrivalText(ex)};
  });
}

function setupPlayer(root,data,chart,lines) {
  if (!root.querySelector('#v4-screen')) root.innerHTML=playerLayout;
  const el=id=>root.querySelector('#v4-'+id);
  const params=new URL(location.href).searchParams, total=data.local_horizon;
  const list=entries(data);
  const timeline=el('timeline'), step=el('step');
  const requested=params.get('home');
  let current=requested===null?list[0]:list.find(e=>e.ex.owners.some(key=>String(key)===requested));
  let field=params.get('field')??'0';
  if (!current || !['0','-1'].includes(field)) {
    el('status').replaceChildren('This preparation or field setting is unavailable. ');
    const a=document.createElement('a');
    a.href='./';
    a.textContent='Choose one of the 39 replays';
    el('status').append(a);
    current=list[0];
    field='0';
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
    url.searchParams.delete('law');
    for (const [key,value] of Object.entries({home:ex.owners[0],field,step:n,detector:detectorKeys[detector]})) url.searchParams.set(key,value);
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
    ex=current.ex;
    ({id,panel}=selectPanel(data,ex,Number(field)));
    if(!traces.has(id)) traces.set(id,simulate(data,panel));
    at=traces.get(id);
    scene=makeScene(ex,chart);
    el('number').textContent='Reciprocal Seam v4 · Level 202 · '+(ex.group==='archive'?'archive lookup':'replay '+two(current.index+1)+' of 39');
    el('receiver').textContent='Receiver B · '+ex.owners[2]+' ·';
    el('end').textContent='/ '+fmt(total);
    for (const b of el('fields').children) b.setAttribute('aria-pressed',String(b.dataset.field===field));
    for (const card of root.querySelectorAll('#experiment-index a[data-id]')) card.toggleAttribute('aria-current',card.dataset.id===current.id);
    root.querySelector('.v4-homes').replaceChildren(...ex.owners.map((owner,i)=>{
      const tag=document.createElement('div');
      tag.className='v4-home';
      if(!ex.arrival?.[i]){
        tag.innerHTML='<span>'+'AHB'[i]+' · '+owner+'</span><strong></strong><div></div><span>No initial report at observer 0 through entry 13,952</span>';
        return tag;
      }
      const [tick,slot,load]=ex.arrival[i];
      tag.innerHTML='<span>'+'AHB'[i]+' · '+owner+'</span><strong></strong><div></div><span>Initial load '+load+' · slot '+slot+' at observer 0 · <a href="'+archive+'&tick='+tick+'#notebook">entry '+fmt(tick)+'</a></span>';
      return tag;
    }));
    el('opening').textContent=current.group+' · The A–H opening gave A a charge of '+signed(panel.charge_A)+' thirds and a link change of '+signed(panel.write_AH)+'. A–B initially compared quietly. In a separate booked exchange A and B recorded changes of '+ex.booked.map(signed).join(' and ')+' thirds.';
    el('wiring').textContent=[ex.birth,ex.gate].map((g,i)=>'A–'+'HB'[i]+' uses gateway slots '+g[1]+' and '+g[4]+', ports '+g[2]+' and '+g[5]+', priority '+ex.priority[i]+'.').join(' ')+' Each native cell has slots 0–2 and material ports 0–11.';
    el('source').textContent='Level 202 · shot 0 · seed '+data.seed+' · '+id+' · Manifest SHA-256 '+data.manifest_sha256;
    el('archive').href=archive+'&home='+ex.owners[0]+'&field='+field+'#exchange';
    el('archive').hidden=ex.group==='archive';
    el('records').href=historyURL;
    el('records').textContent=ex.group!=='archive'?'Source records (JSON)':'Reference templates (JSON)';
    el('read-pair').href='catalogue.html?offset='+ex.owners[0]+'&slot='+ex.birth[1]+'#lookup';
    paint();
  }
  function open(entry) {
    current=entry;
    choose();
    sync();
  }
  // The finder lists matches group by group, as the v3 player does.
  const find=el('find'), box=el('matches');
  let matches=[], selected=-1;
  const close=()=>{box.hidden=true;find.setAttribute('aria-expanded','false');find.removeAttribute('aria-activedescendant');};
  const words=e=>[e.title,e.group,e.category,e.summary,e.ex.owners.join(' ')].join(' ').toLowerCase();
  function search() {
    const text=find.value.trim().toLowerCase();
    matches=list.filter(e=>text.split(/\s+/).every(w=>words(e).includes(w)));
    selected=-1;box.replaceChildren();box.hidden=false;find.setAttribute('aria-expanded','true');
    let heading='';
    for (const [i,e] of matches.entries()) {
      if (e.group!==heading) {heading=e.group;const t=document.createElement('p');t.className='group';t.textContent=heading;t.setAttribute('role','presentation');box.append(t);}
      const opt=document.createElement('div');
      opt.id='v4-match-'+i;opt.setAttribute('role','option');opt.setAttribute('aria-selected','false');opt.dataset.help=e.summary;
      const strong=document.createElement('strong'), small=document.createElement('small');
      strong.textContent=e.title;small.textContent='Level 202 · '+e.category;
      opt.append(strong,small);
      opt.onmousedown=event=>event.preventDefault();
      opt.onclick=()=>pick(e);
      box.append(opt);
    }
    if (!matches.length) {const p=document.createElement('p');p.className='empty';p.textContent='No matching replays.';box.append(p);}
  }
  function focusResult(i) {
    if (!matches.length) return;
    selected=Math.max(0,Math.min(matches.length-1,i));
    const options=[...box.querySelectorAll('[role=option]')];
    options.forEach((o,k)=>o.setAttribute('aria-selected',String(k===selected)));
    find.setAttribute('aria-activedescendant',options[selected].id);
    options[selected].scrollIntoView({block:'nearest'});
  }
  function pick(e) {close();find.value='';open(e);scrollTo({top:0,behavior:'smooth'});}
  find.onfocus=find.oninput=search;
  find.onkeydown=e=>{
    if (e.key==='Escape') {close();find.blur();}
    if (e.key==='ArrowDown'||e.key==='ArrowUp') {e.preventDefault();if(box.hidden)search();focusResult(selected+(e.key==='ArrowDown'?1:-1));}
    if (e.key==='Enter'&&!box.hidden&&matches.length) {e.preventDefault();pick(matches[Math.max(0,selected)]);}
  };
  find.addEventListener('blur',close);
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))close();});
  document.addEventListener('keydown',e=>{
    if (e.target.closest('input,textarea,button,a,select')||e.ctrlKey||e.metaKey||e.altKey) return;
    if (e.key==='/') {e.preventDefault();find.focus();}
    else if (e.key===' ') {e.preventDefault();play();}
    else if (e.key==='ArrowRight') seek(n+1);
    else if (e.key==='ArrowLeft') seek(n-1);
  });
  // The index under the player lists every replay with its summary, in the v3 card layout.
  const index=root.querySelector('#experiment-index');
  index.replaceChildren();
  for (const name of [...new Set(list.map(e=>e.group))]) {
    const section=document.createElement('section'), cards=document.createElement('div'), h=document.createElement('h3');
    cards.className='cards';h.textContent=name;
    section.append(h,cards);
    for (const e of list.filter(x=>x.group===name)) {
      const card=document.createElement('a');
      card.href='./?home='+e.id;card.dataset.id=e.id;
      const strong=document.createElement('strong'), small=document.createElement('small'), span=document.createElement('span');
      strong.textContent=e.title;small.textContent='Level 202 · '+e.category;span.textContent=e.summary;
      card.append(strong,small,span);
      card.onclick=event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.button)return;event.preventDefault();pick(e);};
      cards.append(card);
    }
    index.append(section);
  }
  for (const [i,[label,description]] of detectors.entries()) {
    const b=document.createElement('button');
    b.type='button';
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
  for (const b of el('fields').children) b.onclick=()=>{field=b.dataset.field;choose();sync();};
  for(const k of [0,2,4,2582,3000,7904,total]) {
    const b=document.createElement('button');
    b.type='button';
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
    a.download='v4-'+ex.owners[0]+'-'+id+'-'+n+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  addEventListener('popstate',()=>{
    const p=new URL(location.href).searchParams, e=list.find(x=>x.id===p.get('home'));
    if (e) {current=e;field=['0','-1'].includes(p.get('field'))?p.get('field'):'0';n=Math.min(total,Math.max(0,Math.floor(Number(p.get('step'))||0)));choose();}
  });
  choose();
  root.querySelector('.v4-detectors').children[detector].click();
  const resize=new ResizeObserver(drawChart);
  resize.observe(el('chart'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
}

export async function showPlayer(root) {
  root.classList.add('player','v4-player');
  if (!root.querySelector('#v4-screen')) root.innerHTML=playerLayout;
  const css=new URL('./v4-player.css', import.meta.url).href;
  if (![...document.querySelectorAll('link[rel=stylesheet]')].some(l=>l.href===css)) {
    const style=document.createElement('link');
    style.rel='stylesheet';
    style.href=css;
    document.head.append(style);
  }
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
    const status=root.querySelector('#v4-status');
    status.textContent='Cannot replay this v4 release. '+error.message;
    status.setAttribute('role','alert');
    root.querySelector('#v4-now').textContent='Replay unavailable';
    console.error(error);
  }
}
