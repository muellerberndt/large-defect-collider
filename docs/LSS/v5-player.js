import {sphere,centre,clips,selected} from './v5-contacts.js';
import {geometry,catalogue,by,state,params,downloads,number,title,pair,metrics,central,local,message} from './v5-ui.js';
import {screen} from './v5-screen.js';

function historyOf(row,records) {
  return `<p class="v5-kicker">Matched visits · displayed sample</p>${row.owners.map(key=>{
    const at=records.filter(r=>r.owners.includes(key));
    return `<h3>Owner ${key}</h3><div class="v5-order">${at.map(r=>{
      const i=r.owners.indexOf(key);
      return `<button data-contact="${r.id}" ${r===row?'aria-current="true"':''}>
      <span>Slot ${r.slots[i]}</span><span>${title(r)}</span><span>${r.incoming[i]} → ${r.outgoing[i]}</span></button>`;
    }).join('')}</div>`;
  }).join('')}<p class="v5-note">The lists keep local visit order. Records outside this selection can intervene on a Level 202 patch.</p>`;
}

function totals(trial) {
  const rows=trial.records;
  const counts=[['Shown owners',trial.keys.length],['Visits',rows.length],['Strict repairs','strict'],['Fair ties','tie'],['Exchanges','exchange'],['Strict at end','residual']].map(([k,v])=>[k,typeof v==='number'?v:rows.filter(r=>selected(r,v)).length]);
  return `<p class="v5-kicker">${trial.level===202?'Displayed contacts only':'One complete sphere'}</p>${metrics(counts)}
  <p class="v5-note">Terminal counts test the same enrolled edges after all their other contacts. No second pass is performed.</p>`;
}

export async function player(root) {
  const source=by('source'),filter=by('filter'),scrub=by('scrub'),jump=by('jump'),view=by('view'),area=by('reading');
  let trial,entries=[],position=0,tab='pair',timer=null,generation=0;
  const draw=screen(by('map'),key=>{
    if(!trial)return;
    const row=trial.records.find(r=>r.owners.includes(key));
    if (row) {tab='history';choose('all',row.id);}
    else by('notice').textContent='No enrolled visit at '+key;
  });
  const stop=()=>{clearInterval(timer);timer=null;by('play').textContent='Play';};
  const configure=()=>{
    const small=source.value==='sphere';
    for(const id of ['level','seed','shot','key']){
      const field=by(id);
      field.disabled=id==='key'?source.value!=='local':!small;
      field.closest('label').hidden=field.disabled;
    }
    by('run').querySelector('button').textContent=small?'Run pass':source.value==='central'?'Open archive':'Rebuild';
  };
  function render(){
    if (!trial) return;
    const index=entries[position],row=trial.records[index];
    for (const b of root.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
    by('prev').disabled=position===0;
    by('next').disabled=position>=entries.length-1;
    by('play').disabled=entries.length<2;
    jump.disabled=scrub.disabled=!row;
    scrub.max=Math.max(0,entries.length-1);scrub.value=position;
    jump.max=trial.records.length; jump.value=row?index+1:'';
    by('count').textContent=(row?position+1:0)+' / '+number(entries.length);
    by('source-note').textContent=trial.source+' · Seed '+trial.seed+' · Shot '+trial.shot+'. '+
      (trial.level===202?'Dots show the latest displayed reading at each end. Gray dots have no displayed reading. ':'Drag to rotate. Select a dot for local order. ')+'Visit numbers are replay order, independent of elapsed time.';
    area.innerHTML=tab==='total'?totals(trial):!row?
      '<h3>No matching visits</h3><p class="v5-note">Choose all visits or change the preparation.</p>':
      tab==='history'?historyOf(row,trial.records):pair(row,'Visit '+number(index+1))+
      (trial.manifest_sha256?`<a class="v5-text-link" href="catalogue.html?id=${row.id}">Archive entry #${row.id} →</a>`:
        trial.level===202?`<a class="v5-text-link" href="native-inspection.html?key=${trial.focus}">Inspect owner ${trial.focus} →</a>`:
        row.residual_strict?'<button type="button" data-why>Follow the change →</button>':'');
    if (tab==='history' && row) area.insertAdjacentHTML('beforeend',`<a class="v5-text-link" href="slices.html?level=${trial.level}&amp;seed=${trial.seed}&amp;a=${row.owners[0]}&amp;b=${row.owners[1]}">Compare both home journals →</a>`);
    draw(trial,index??-1,view.value);
    state({pass:trial.type,level:trial.level===202?null:trial.level,key:trial.type==='local'?trial.focus:null,
      seed:trial.level===202?null:trial.seed,shot:trial.level===202?null:trial.shot,contact:row?.id,
      show:filter.value==='all'?null:filter.value,tab:tab==='pair'?null:tab,view:view.value==='load'?null:view.value});
  }
  function choose(clip,id) {
    stop();
    filter.value=clip;
    entries=[];
    trial.records.forEach((r,i)=>{if(selected(r,clip)) entries.push(i);});
    position=Math.max(0,entries.findIndex(i=>trial.records[i].id===id));
    render();
  }
  function move(delta) {
    if (!entries.length)return;
    position=Math.min(entries.length-1,Math.max(0,position+delta));
    render();
    if(position===entries.length-1) stop();
  }
  function play() {
    if (timer) {stop();return;}
    if (position===entries.length-1) {position=0;render();}
    by('play').textContent='Pause';
    timer=setInterval(()=>move(1),Number(by('speed').value));
  }
  async function start(saved=false) {
    stop();
    const token=++generation;
    message(null);
    by('notice').textContent='';
    const mode=source.value;
    try {
      const data=mode==='sphere' ? sphere(await geometry(),+by('level').value,+by('seed').value,+by('shot').value):
        mode==='central' ? central(await catalogue()) : local(+by('key').value);
      if (token!==generation) return;
      trial={...data,type:mode};
      if (!saved) tab='pair';
      const first=mode==='central'?data.records.find(r=>r.owners.includes(centre))?.id:undefined;
      choose(saved && clips.includes(params.get('show')) ? params.get('show') : 'all',saved&&params.has('contact')?Number(params.get('contact')):first);
      ofInterest(saved);
      downloads(()=>({selected:trial.records[entries[position]]?.id,scope:by('source-note').textContent,trial}));
    } catch (e) {
      if (token!==generation) return;
      message((trial?'Previous pass still displayed. ':'')+e.message);
      if (!trial) area.innerHTML='<p>Choose a different preparation or <a href="./">open the complete sphere</a>.</p>';
    }
  }
  function ofInterest(saved) {
    if (saved && params.has('contact') && String(trial.records[entries[position]]?.id)!==params.get('contact'))
      message('Requested visit not in this selection. Showing the first matching record.');
  }
  source.onchange=configure;
  by('run').onsubmit=e=>{e.preventDefault();start();};
  by('prev').onclick=()=>{stop();move(-1);};
  by('next').onclick=()=>{stop();move(1);};
  by('play').onclick=play;
  by('speed').onchange=()=>{if(timer){stop();play();}};
  scrub.oninput=()=>{stop();position=Number(scrub.value);render();};
  view.onchange=render;
  filter.onchange=()=>{if(trial) choose(filter.value);};
  jump.onchange=()=>{
    if (trial && jump.checkValidity() && trial.records[+jump.value-1]) choose('all',trial.records[+jump.value-1].id);
    else render();
  };
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b || !trial) return;
    if (b.dataset.tab || b.hasAttribute('data-why')) {tab=b.dataset.tab||'history';render();}
    if (b.dataset.contact) choose('all',Number(b.dataset.contact));
  });
  document.addEventListener('keydown',e=>{
    if(!trial || e.target.matches('input,select,textarea,button,a') || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key==='ArrowLeft' || e.key==='ArrowRight'){e.preventDefault();stop();move(e.key==='ArrowLeft'?-1:1);}
    if (e.code==='Space' && entries.length>1){e.preventDefault();play();}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
  if (['pair','history','total'].includes(params.get('tab'))) tab=params.get('tab');
  if (['load','charge','flux'].includes(params.get('view'))) view.value=params.get('view');
  if (['local','central','sphere'].includes(params.get('pass'))) source.value=params.get('pass');
  for (const id of ['level','seed','shot','key']) if (params.has(id)) by(id).value=params.get(id);
  configure();
  if (!by('run').checkValidity()) {message('Enter a valid preparation and run the pass.');return;}
  await start(true);
}
