import {repair} from './v5-kernel.js';
import {sphere,centre,loadOf,chargeOf,verifyRecord,selected,ring,neighbour,portLabels} from './v5-contacts.js';
import {by,signed,params,state,geometry,catalogue,provenance,esc,number,metrics,archiveMetrics,downloads,
  title,pair,local,message} from './v5-ui.js';

const output=()=>by('results');
const table=(head,rows)=>`<div class="v5-scroll"><table><thead><tr>${head.map(t=>`<th>${t}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const classification=row=>`<span class="v5-tag ${row.kind}">${title(row)}</span>`;
const field=x=>x==null?'—':signed(x);
const lookup=(key,tag=key)=>`<a href="native-inspection.html?key=${key}">${tag}</a>`;
function check(row) {
  const n=verifyRecord(row);
  return `<p class="v5-match">Local replay agrees · ${n} required visits</p>
  <p class="v5-note">${lookup(row.owners[0],'Inspect A')} · ${lookup(row.owners[1],'Inspect B')}${row.panel==='central' && row.kind!=='abstain'?` · <a href="./?pass=central&amp;contact=${row.id}">Open player</a>`:''}</p>`;
}
function register() {
  const dataById=new Map();
  for (const [k,label] of [['left','1'],['right','0'],['field','0']]) {
    if(k!=='field') for(let i=0;i<7;i++)
      by(k).add(new Option(`${i} · load ${loadOf[i]} · q ${signed(chargeOf[i])}`,i));
    by(k).required=true;
    by(k).value=params.get(k)??label;
    dataById.set(k,by(k));
  }
  const run=()=>{
    if (!by('run').checkValidity()) {message('Choose valid stock labels and a link reading.');return;}
    message(null);
    const [a,b,F]=[...dataById.values()].map(x=>Number(x.value));
    const branches=repair(a,b,F);
    const rows=branches.map(t=>[t.collar?.[0]??'—',t.left+' / '+t.right,loadOf[t.left]+' / '+loadOf[t.right],
      signed(t.flux),signed(t.flux-F),signed(t.flux*t.flux-F*F)+'/18',Math.round(t.amplitude**2*100)+'%']);
    const transfers=new Set(branches.map(t=>t.flux));
    const tied=Math.abs(loadOf[a]-loadOf[b])===1;
    output().innerHTML=`${metrics([['Incoming loads',loadOf[a]+' / '+loadOf[b]],['Private branches',branches.length],
      ['Distinct flux readings',transfers.size]])}
      <h2>Possible sharp outcomes</h2>${table(['Private bit','Stock A / B','Loads A / B','Flux after','Change at A','Work Δ','Chance'],rows)}
      <p class="v5-note">The private bit labels a branch of the law. The public report gives the incoming loads. Charge and flux use thirds. Work Δ is the change of the link term F²/18.</p>
      <article class="v5-prose"><h2>What a charge probe sees</h2><p>${tied?
        transfers.size===1?'The loads can still exchange. Both branches give the same electric reading because the two charges agree.':'The two placements have distinct flux readings. A calibrated sharp electric probe distinguishes them.':
        branches.length===1?'Equal loads leave the two labels and field unchanged.':'Two singles form. The sharp reading distinguishes their charge placements. The private bit gives no additional charge contrast.'}</p>
        <p><a href="?left=4&amp;right=0">Silent tie</a> · <a href="?left=1&amp;right=0">Charged tie</a> · <a href="?left=6&amp;right=0">Strict repair</a> · <a href="?left=1&amp;right=2">Equal loads</a></p></article>`;
    state({left:a,right:b,field:F});
    downloads(()=>({source:'Supplied sharp contact',left:a,right:b,field:F,branches}));
  };
  by('run').onsubmit=e=>{e.preventDefault();run();};
  run();
}
async function spheres() {
  const ports=await geometry();
  for(const k of ['level','shot','seed']) if(params.has(k)) by(k).value=params.get(k);
  const run=()=>{
    if (!by('run').checkValidity()) {message('Enter a valid level, seed and first shot.');return;}
    message(null);
    const [level,seed,shot]=['level','seed','shot'].map(k=>Number(by(k).value));
    const trials=[shot,shot+1].map(s=>sphere(ports,level,seed,s));
    const rows=trials.map(t=>{
      const s=t.summary;
      return [t.shot,s.offers,s.strict,s.odd,s.exchanges,s.equal,s.residualStrict,`<a href="./?pass=sphere&amp;seed=${seed}&amp;level=${level}&amp;shot=${t.shot}">Play →</a>`];
    });
    const n=trials[0].records.filter((r,i)=>r.flux!==trials[1].records[i].flux).length;
    output().innerHTML=`<h2>The same ${number(trials[0].keys.length)} owners on two copies</h2>
      ${table(['Shot','Visits','Strict','Ties','Exchanges','Quiet','Strict at end','Replay'],rows)}
      <p class="v5-note">The outward flux differs at ${number(n)} enrolled gateways. A new shot changes the initial single labels and the independent branch draws. It holds the angular preparation, home loads, wiring and priorities fixed.</p>
      <article class="v5-prose"><h2>What survives a pass?</h2><p>At each strict repair the sum of squared loads drops by two. An exchange moves a load without reducing this sum. A visited gateway can face a new double and vacancy at the end. Inspect a remaining pair with the player’s “Strict at end” filter.</p></article>`;
    state({level,seed,shot});
    downloads(()=>({source:'Two seeded complete spheres',trials}));
  };
  by('run').onsubmit=e=>{e.preventDefault();run();};
  run();
}

async function inspect(archive) {
  const data=await catalogue();
  if (!archive && params.has('key')) by('key').value=params.get('key');
  const run=()=>{
    try {
      if (!archive && !by('run').checkValidity()) throw Error('Enter a native core key.');
      const key=archive?centre:Number(by('key').value),trial=local(key);
      const nearby=data.records.filter(row=>row.owners.includes(key));
      if (archive && new Set(nearby.map(r=>r.slots[r.owners.indexOf(key)] )).size!==3) throw Error('Central gateway records incomplete.');
      for(const row of nearby) verifyRecord(row);
      const rows=[0,1,2].map(s=>{
        const [peer,t]=neighbour(key,s);
        const r=trial.records.find(r=>r.owners.includes(peer));
        const i=r?.owners.indexOf(key);
        const saved=nearby.find(v=>v.owners.includes(peer));
        return [s+' / '+portLabels(key)[s],ring(peer)<=13952?lookup(peer):peer,t+' / '+portLabels(peer)[t],
          r?classification(r):'Unenrolled',r?r.incoming[i]+' → '+r.outgoing[i]:'—',r?signed(i?-r.flux:r.flux):'—',
          saved?`<a href="catalogue.html?id=${saved.id}">Match #${saved.id}</a>`:'Outside sample'];
      });
      message(null);
      output().innerHTML=`<h2>${key===centre?'Observer 0 · ':''}Key ${key}</h2>
      ${metrics([['Local visits',trial.records.length],['Load',trial.home[0]+' → '+trial.terminal[0]],['Charge · thirds',signed(trial.home[1])+' → '+signed(trial.terminal[1])],['Required visits',trial.required]])}
      ${table(['Slot / port','Peer key','Peer slot / port','Comparison','Load','Outward flux','Archive'],rows)}
      <p class="v5-note">The browser reconstructs these outcomes from the seed and shot. It includes all earlier visits needed for the selected owner and its neighbours. ${nearby.length?`${nearby.length} archived entries match on both ends.`:'No paired sample is available here for a direct archive check.'}</p>
      <p class="v5-note"><a href="./?pass=local&amp;key=${key}">Play this local reconstruction →</a>${archive?' · <a href="./?pass=central">Play the archive →</a>':''}</p>
      <h2>${archive?'Central observer’s archive':'Reconstructed local order'}</h2>
      <div class="v5-columns">${trial.records.map((r,j)=>{
        const source=archive?nearby.find(v=>v.owners.includes(r.owners[1-r.owners.indexOf(key)])):r;
        return pair(source,'Visit '+(j+1));
      }).join('')||'<p>No enrolled contacts at this key.</p>'}</div>`;
      state({key:archive?null:key});
      downloads(()=>({...provenance(data),trial,archive_matches:nearby}));
    } catch (error) {
      output().replaceChildren();
      by('export').disabled=true;
      message(error);
    }
  };
  if (!archive) by('run').onsubmit=e=>{e.preventDefault();run();};
  run();
}

async function contacts(data) {
  const {registration,contactFields,activateFields,mountFields}=await import('./v5-field-register.js');
  mountFields(by('field-register'));
  const {mountFormations}=await import('./v5-formations.js');
  mountFormations(by('catalogue-extra'),data);
  const {mountOwner}=await import('./v5-owner.js');
  mountOwner(by('receiver-panel'),data);
  by('metrics').innerHTML=archiveMetrics(data.summary);
  const filter=by('filter'),panel=by('panel'),search=by('search');
  filter.options[0].textContent='All gateways';
  const group=by('group'),ordinal=by('ordinal'),form=by('remote');
  const size=10;
  let matchId=params.has('id')?Number(params.get('id')):null;
  let start=0,items=[],chosen=null,generation=0;
  for (const [input,key] of [[filter,'show'],[panel,'panel']])
    if ([...input.options].some(o=>o.value===params.get(key))) input.value=params.get(key);
  search.value=params.get('q')??'';
  let formation=params.get('formation');
  function draw() {
    const q=search.value.trim();
    items=data.records.filter(r=>(panel.value==='all'||r.panel===panel.value) &&
      selected(r,filter.value) && (!q||'#'+r.id===q||r.owners.some(k=>String(k).includes(q))));
    let i=items.findIndex(r=>r.id===matchId);
    if (i<0) i=0;
    start=Math.floor(i/size)*size;
    chosen=items[i];
    const rows=items.slice(start,start+size);
    const list=rows.map((r,j)=>`<button type="button" data-row="${j+start}" ${r===chosen?'aria-current="true"':''}>
        <span>${classification(r)} ${r.residual_strict?'<em>strict at end</em>':''}</span>
        <span>${r.owners[0]} ↔ ${r.owners[1]}</span><span>${field(r.flux)}</span></button>`).join('');
    output().innerHTML=`<div class="v5-browser"><section>
      <div class="v5-pager"><button data-step="-1" ${start?'':'disabled'}>Previous</button>
      <span>${items.length?`${start+1}–${start+rows.length} of ${number(items.length)}`:'No match'}</span>
      <button data-step="1" ${start+size>=items.length?'disabled':''}>Next</button></div>
      ${list?`<div class="v5-list">${list}</div>`:'<p class="v5-note">Try another native key or clear the filters.</p>'}
      </section>${chosen?`<section>${pair(chosen,'Example #'+chosen.id)}${check(chosen)}${contactFields(chosen)}</section>`:''}</div>`;
    if(chosen)activateFields(chosen);
    state({formation,id:chosen?.id,show:filter.value==='all'?null:filter.value,panel:panel.value==='all'?null:panel.value,q});
    by('export').disabled=!chosen;
  }
  function reset() {
    formation=null;
    generation++;
    message(null);
    matchId=null;
    draw();
  }
  for (const el of [filter,panel,search]) el.oninput=reset;
  by('clear').onclick=()=>{filter.value='all';panel.value='all';search.value='';reset();};
  output().onclick=e=>{
    const b=e.target.closest('button[data-step],button[data-row]');
    if (!b) return;
    generation++;
    const k=b.dataset.row==null?start+Number(b.dataset.step)*size:Number(b.dataset.row);
    matchId=items[k].id;
    draw();
    output().querySelector(b.dataset.row==null?'[data-step]:not(:disabled)':'[aria-current]')?.focus({preventScroll:true});
  };

  downloads(()=>({...provenance(data),source:chosen?.directory?'Full directory':'Archive example',record:chosen,firstReceipts:chosen?registration(chosen):[]}));
  const firstLink=location.href;
  draw();
  if(params.has('fields')){
    history.replaceState(null,'',firstLink);
    if(location.hash==='#field-pairs')by('field-register').scrollIntoView();
  }
  if (matchId!=null && chosen?.id!==matchId) message('Requested example is outside this selection.');
  const groups=Object.entries(data.directory??{}).filter(([,g])=>Number.isSafeInteger(g.count)&&g.count>0);
  if (!groups.length) return;
  form.hidden=false;
  for(const [name] of groups) group.add(new Option(name.replaceAll('_',' '),name));
  const update=()=>{
    const total=data.directory[group.value].count;
    by('limit').textContent='of '+number(total)+' · counting from 1';
    ordinal.max=total;
  };
  group.onchange=()=>{ordinal.value=1;update();};
  async function read() {
    const token=++generation;
    const name=group.value,n=Number(ordinal.value);
    message(null);
    try {
      if (!form.checkValidity()) throw Error('Choose an entry in the selected group.');
      by('limit').textContent='Requesting one record…';
      const {readContact}=await import('./v5-directory.js');
      const row=await readContact(data,name,n);
      if(token!==generation) return;
      const match=check(row);
      chosen={...row,directory:{group:name,ordinal:n}};
      output().innerHTML=`<div class="v5-browser"><section>${pair(row,esc(name.replaceAll('_',' '))+' · '+number(n))}</section>
        <section>${match}<p class="v5-note">One record from the full directory. The browser independently checks the sealed local visits.</p>
        <button id="v5-back">Return to examples</button></section></div>`;
      by('back').onclick=reset;
      by('export').disabled=false;
      state({group:name,ordinal:n});
    } catch(err) {
      if(token===generation) message('Entry unavailable. '+err.message+' The selection below has not changed.');
    } finally {update();}
  }
  form.onsubmit=e=>{e.preventDefault();read();};
  update();
  if (params.has('group')) {
    if(!groups.some(([k])=>k===params.get('group'))) {message('Unknown archive group.');return;}
    group.value=params.get('group');
    ordinal.value=params.get('ordinal')??1;
    update();
    return read();
  }
}

function reports(page,data) {
  const {summary:s}=data;
  if(page==='evidence.html') {
    output().innerHTML=`${archiveMetrics(s)}
    <dl class="v5-refs">${Object.entries(provenance(data)).map(([k,v])=>`<dt>${k.replaceAll('_',' ')}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <p class="v5-note">${number(s.owners)} owners including the halo. Pair totals count gateways with both ends in the core. Strict at end is a separate count on enrolled pairs after the pass.</p>`;
  } else {
    output().innerHTML=`<article class="v5-prose">
      <h2>Registered archive · one primary pass</h2>
      <p>Across ${number(s.offers)} in-core gateways the two ends accepted ${number(s.offers-s.abstained)} comparisons. The recorded pass left ${number(s.residual_strict)} enrolled pairs strict. This number asks what remained after the last visit. <a href="catalogue.html">Open the catalogue</a>.</p>
      <h2>Observer 0 · matched records</h2>
      <p>The receiver at native key ${centre} and its neighbours compare paired load reports and oriented transfers. The browser replays the required contacts from the preparation to check the readings. <a href="observer-records.html">Inspect observer 0</a>.</p>
      <h2>Browser experiments · complete spheres</h2>
      <p>Change the seed to change the preparation. Change the shot to keep the wiring and home loads while resampling single labels and outcomes. <a href="spheres.html">Compare two shots</a>.</p>
      <h2>Supplied preparation · one seam</h2>
      <p>Two branches can share an electric reading. Compare the load and flux records with the input and private mark. <a href="instruments.html?left=4&amp;right=0">Try the silent tie</a>.</p></article>`;
  }
}

export async function mount(root,{page}) {
  for (const a of root.querySelectorAll('.v5-tools a')) if(a.getAttribute('href')===page) a.setAttribute('aria-current','page');
  if (page==='help.html') return;
  if (page==='standard-model.html'||page.startsWith('particles-')) return (await import('./v5-sm-view.js')).candidates(root);
  if (page==='slices.html') return compareJournals();
  // Holographic world is the default view of the player. ?mode=screen or a native replay link opens the native screen.
  const native=params.get('mode')==='screen'||params.get('mode')!=='world'&&(['pass','contact','level','seed','shot','key','show','tab'].some(k=>params.has(k))||['load','charge','flux'].includes(params.get('view')));
  if (page==='index.html' && !native) return (await import('./v5-world.js')).world(root);
  if (page==='index.html') {
    root.innerHTML=(await import('./v5-frames.js')).nativeScreen;
    return (await import('./v5-player.js')).player(root);
  }
  if (page==='instruments.html') return register();
  if (page==='spheres.html') return spheres();
  if (page==='propagation.html') return propagation();
  if (page==='observer-records.html'||page==='native-inspection.html') return inspect(page==='observer-records.html');
  const data=await catalogue();
  if (page==='catalogue.html') return contacts(data);
  reports(page,data);
}

async function compareJournals() {
  const {histories}=await import('./v5-histories.js');
  const level=by('level'),seed=by('seed');
  function setLevel() {
    const slice=+level.value===202;
    seed.value=slice?2026120202:2026120113;
    seed.disabled=slice;
    by('a').value=slice?centre:0;
    by('b').value=slice?1597151113:3;
  }
  if(params.has('level')) level.value=params.get('level');
  setLevel();
  level.onchange=setLevel;
  for(const k of ['seed','a','b','ta','tb','rule']) if(params.has(k)&&!by(k).disabled) by(k).value=params.get(k);
  function run() {
    message(null);
    const val=k=>Number(by(k).value);
    const fields={level:val('level'),seed:val('seed'),a:val('a'),b:val('b'),ta:val('ta'),tb:val('tb'),rule:by('rule').value};
    try {
      if (!by('run').checkValidity()) throw Error('Check both keys and versions.');
      const {a,b,ta,tb,rule}=fields;
      const data=histories({level:fields.level,seed:fields.seed,keys:[a,b],tips:[ta,tb],rule});
      const rows=data.common.map(r=>[r.origin,r.loads.join(' / '),...r.versions,...r.slots.map(s=>s==null?'Home':s)]);
      output().innerHTML=`${metrics([['Shared origins',rows.length],['Shared events',data.shared],['Shared links',data.sharedLinks],['Events only in A',data.onlyFirst],['Events only in B',data.onlySecond]])}
      <p class="${data.sameSources?'v5-match':'v5-warning'}">${data.sameSources==null?'No shared events at these versions.':data.sameSources?
      'Every matched event cites the same sources in both reconstructed histories.':'The histories disagree on a source.'}</p>
      <p class="v5-note">The two observers reached versions ${data.journals[0].order.tip_version} and ${data.journals[1].order.tip_version}. Each entry below gives the version when that observer first received the named origin. A slot belongs to its own receiver.</p>
      ${rows.length?table(['Origin','Load A / B','Version A','Version B','Slot A','Slot B'],rows):''}`;
      state(fields);
      downloads(()=>data);
    } catch(err) {
      output().replaceChildren();
      by('export').disabled=true;
      message(err);
    }
  }
  by('run').onsubmit=e=>{e.preventDefault();run();};
  run();
}

async function propagation() {
  const {release}=await import('./v5-release.js');
  const prep=by('prep'),stop=by('stop');
  const labels={recorded:'Recorded law',unrecorded:'Unrecorded control',conjugate:'Conjugate control',marked:'Recorded control',omitted:'Second offer omitted'};
  const colours={recorded:'#7ae7ec',unrecorded:'#ffb568',conjugate:'#b39df6',omitted:'#ffb568'};
  const pct=x=>(100*x).toFixed(3)+'%';
  function paint() {
    if(!stop.checkValidity()) {message('Choose a stopping count from 0 to 16.');return;}
    const n=Number(stop.value),comparison=release(prep.value),{curves}=comparison;
    by('earlier').disabled=n===0;
    by('later').disabled=n===16;
    message(null);
    const xy=(k,v)=>[44+36*k,158-136*v];
    const shown=Object.entries(curves).filter(([k])=>k!=='marked');
    const graph=`<svg class="v5-plot" viewBox="0 0 650 195" role="img" aria-label="Predicted terminal probability by matched contact count. The numerical table follows.">
      ${[0,.25,.5,.75,1].map(v=>`<path d="M44 ${xy(0,v)[1]}h576" stroke="#2a4146"/><text x="35" y="${xy(0,v)[1]+4}" text-anchor="end">${100*v}%</text>`).join('')}
      <path d="M${xy(n,0)[0]} 12v155" stroke="#cadbe0" stroke-dasharray="3 4"/>
      ${Array.from({length:17},(_,i)=>`<text x="${xy(i,0)[0]}" y="181" text-anchor="middle">${i}</text>`).join('')}
      ${shown.map(([k,values])=>`<polyline points="${values.map((v,j)=>xy(j,v).join(',')).join(' ')}" fill="none" stroke-width="1.8" stroke="${colours[k]}"/>`).join('')}
      ${shown.map(([k,values])=>values.map((v,j)=>`<circle cx="${xy(j,v)[0]}" cy="${xy(j,v)[1]}" r="${j===n?5:2.6}" fill="${colours[k]}"/>`).join('')).join('')}</svg>`;
    const legend=shown.map(([k])=>`<span style="color:${colours[k]}">● ${labels[k]}</span>`).join('');
    const desc=prep.value==='pair'?
      `<p>On the Level 1 wiring, isolate 0 → 16. Give owner 0 a neutral upper single (label 4) and leave owner 16 vacant, with a blank link. Both sharp placements are equally likely. The private record keeps them distinguishable.</p>
      <p>The unrecorded control instead combines amplitudes (1−i)/2 and (1+i)/2. Conjugate them to reverse the phase. If the control writes the intermediate placement, its curve coincides with the recorded law. One free contact distinguishes all three curves.</p>`:
      `<p>Prepare owners 0, 12 and 16 with labels 0, 6 and 0. Set outward links 16 → 12 and 0 → 16 to +3 thirds. Visit them in that order and repeat the same two links alternately for the free contacts. Preserve the strict formation’s relative sign and the private marks.</p>
      <p>The control omits the second primary visit. The free sequence is unchanged. At two contacts the response separates by 4.707 percentage points.</p>`;
    output().innerHTML=`<h2>Owner ${comparison.receiver} · probability of label ${comparison.label} after ${n} ${n===1?'contact':'contacts'}</h2>
      ${metrics(Object.entries(curves).map(([k,x])=>[labels[k],pct(x[n])]))}
      <div class="v5-formation-grid"><div>${graph}<div class="v5-strip v5-legend">${legend}</div></div>
      <article class="v5-prose">${desc}</article></div>
      <details class="v5-formation"><summary>Numerical predictions at all stops</summary>
      ${table(['Contacts',...Object.keys(curves).map(k=>labels[k])],
        Array.from({length:17},(_,i)=>[i,...Object.values(curves).map(x=>x[i].toFixed(9))]))}</details>`;
    state({prep:prep.value,stop:n});
    downloads(()=>({source:'Prepared Level 1 tree · conditional probabilities',stop:n,...comparison}));
  }
  if (params.get('prep')==='triple') prep.value='triple';
  stop.value=params.get('stop')??(prep.value==='pair'?1:2);
  prep.onchange=()=>{stop.value=prep.value==='pair'?1:2;paint();};
  stop.onchange=paint;
  by('earlier').onclick=()=>{stop.stepDown();paint();};
  by('later').onclick=()=>{stop.stepUp();paint();};
  paint();
}
