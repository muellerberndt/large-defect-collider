// Observer-side v5 player. Only projected reports and public forecast tables enter here.
import {labels,chartNames,position,validate,causal,pin,job} from './v5-world-model.js';
import {checkRegistry,searchRegistry} from './v5-world-catalogue.js';
import {readPanels} from './v5-field-charge.js';
import {explorer} from './v5-isolated.js';
import {replays} from './v5-world-replays.js';
import {scene} from './v5-world-plot.js';
import {storyHead,openAbout,viewNotes} from './v5-story.js';
const dataURL=new URL('./data/reciprocal_seam_v5/',import.meta.url);

const $=id=>document.getElementById('w5-'+id);
const fmt=(n,d=4)=>Number(n).toFixed(d);
const pct=n=>fmt(n*100,2)+'%';
const tuple=v=>'('+v.map(x=>Number.isInteger(x)?x:fmt(x,3)).join(', ')+')';
const count=n=>n.toLocaleString('en-US');
const sub=(a,b)=>a.map((v,j)=>v-b[j]);
const num=(n,max,fallback=0)=>Number.isInteger(Number(n))&&+n>=0&&+n<=max?Number(n):fallback;
const tabNames={replays:'Replays',sky:'Hologram',order:'Causal set',track:'Tracking',pair:'Scattering',spectrum:'Spectroscopy',fields:'Field responses',search:'Search evidence',catalogue:'Particle catalogue'};
const stats=rows=>'<div class="ww-data">'+rows.map(([k,v])=>`<span>${k}<strong>${v}</strong></span>`).join('')+'</div>';
const table=(titles,rows,focus=-1)=>`<div class="ww-table"><table><thead><tr>${titles.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rows.map((r,i)=>`<tr class="${i===focus?'ww-on':''}">${r.map(x=>'<td>'+x+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`;
const hint=t=>`<p class="v5-note">${t}</p>`;
const button=(k,i,title)=>`<button type="button" data-${k}="${i}">${title}</button>`;
const legend=rows=>rows.map(([c,s])=>`<span><i style="--color:${c}"></i>${s}</span>`).join('');
const select=(id,label)=>`<label>${label}<select id="w5-${id}"></select></label>`;
const choices=(id,titles,value)=>{
  const el=$(id);el.replaceChildren(...titles.map((t,j)=>new Option(t,String(j))));el.value=String(value);
};
async function fetchView(id) {
  const r=await fetch(new URL('world/'+id+'.json',dataURL));
  if(!r.ok) throw Error('Cannot open '+id);
  return r.json();
}
function trace(a,b,t,domain=1) {
  const X=i=>35+526*i/(a.length-1),Y=v=>141-120*v/domain;
  const poly=(arr,color,dash)=>`<polyline points="${arr.map((v,i)=>X(i)+','+Y(v)).join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}"/>`;
  return `<svg viewBox="0 0 588 176" role="img" aria-label="Two terminal probability series at each release stop">
  ${[0,.5,1].map(v=>`<path class="ww-x" d="M35 ${Y(v*domain)}H561"/><text x="5" y="${Y(v*domain)+4}">${v}</text>`).join('')}
  ${poly(a,'#76ecda','none')}${poly(b,'#c7acff','5 4')}<path stroke="#ffc679" d="M${X(t)} 12V145"/>
  <circle cx="${X(t)}" cy="${Y(a[t])}" r="4" fill="#ffc679"/><text x="35" y="163">0</text><text x="290" y="163" text-anchor="middle">continuing records</text><text x="550" y="163">${a.length-1}</text></svg>`;
}
export async function world(root) {
  // The page frame holds the head with the story. The records mount below it.
  if(!root.querySelector('#w5'))root.innerHTML=storyHead+'<div id="w5"></div>';
  openAbout();
  root.querySelector('#w5').innerHTML=`
  <nav id="w5-tabs" class="ww-tabs" aria-label="Observation"></nav>
  <div class="ww-lead"><div><p class="v5-kicker" id="w5-scope">Reading records</p><p id="w5-note" class="ww-note"></p></div>
  <div class="v5-strip"><button id="w5-save">Save readings</button><button id="w5-link">Copy link</button><output id="w5-msg" role="status"></output></div></div>
  <div class="ww-strip">${select('replay','Named replay')}${select('launch','Preparation')}${select('arm','Launch pair')}${select('from','Forecast from')}${select('run','Release')}${select('who','Observer')}${select('chart','Receipt chart')}${select('station','Detector')}${select('ref','Compare with')}
  <label>Origin in sample<input type="number" id="w5-key"></label><button id="w5-find">Find receipt</button></div>
  <div class="ww-grid">
    <div class="ww-pane"><header><span id="w5-title"></span><div class="ww-tools" id="w5-tools">
      <button data-camera="in" aria-label="Zoom in">+</button><button data-camera="out" aria-label="Zoom out">−</button><button data-camera="rotate">Rotate</button><button data-camera="reset">Reset</button>
    </div></header>
    <canvas id="w5-canvas" aria-label="Receiver comparison. Use the record and detector controls for numerical readings."></canvas>
    <div id="w5-fig" class="ww-fig"></div>
    <div class="ww-sub" id="w5-legend"></div>
    <div class="ww-clock" id="w5-clock"><button id="w5-play" class="v5-primary">Play</button>
    <button id="w5-prev" aria-label="Previous local record">−1</button><input type="range" id="w5-t" min="0" aria-label="Local clock">
    <button id="w5-next" aria-label="Next local record">+1</button><input id="w5-val" type="number" min="0" aria-label="Local record number">
    <output id="w5-time"></output></div>
    <div class="ww-body" id="w5-reading"></div></div>
    <div class="ww-pane"><header id="w5-head">Receiver</header><div class="ww-body" id="w5-inspect"></div></div>
  </div>
  <div id="w5-method"></div>`;
  const [sky,tracks,spectra,localization,holdout,charge,early,late,summary,bank,pairBank,registry]=await Promise.all([
    ...['sky','tracks','spectra','localization','holdout','charge/world','charge/opening','charge/later','fields/results','replays','mass-pairs'].map(fetchView),
    fetch(new URL('../v5/holographic-particles.json',import.meta.url)).then(r=>r.json()).then(checkRegistry)
  ]);
  const panels=readPanels(early,late,charge);
  if(localization.manifest!==pin||holdout.manifest!==pin||holdout.shared!==sky.shared)throw Error('Wrong archive');
  validate(sky);
  if(tracks.campaign!==job||[...tracks.levels,...spectra.results].some(r=>r.level===202&&r.manifest!==pin))throw Error('Mismatched release');
  const q=new URLSearchParams(location.search);
  // Include the exact first report requested from a catalogue comparison, even off the display stride.
  if(q.has('origin')&&!sky.rows.some(r=>r[0]===Number(q.get('origin')))){
    const bank=await fetchView('field-register'),home=Number(q.get('origin'));
    if(bank.manifest!==pin||bank.shared!==sky.shared)throw Error('Different field run');
    const row=bank.examples[home]??bank.pairSites[home];
    if(row){sky.rows.push([home,row.history[0][2],row.counts,row.slots,row.point]);validate(sky);}
  }
  let query=q.get('q')||'';
  let page=Object.hasOwn(tabNames,q.get('view'))?q.get('view'):'track';
  let who=num(q.get('who'),6),chart=num(q.get('chart'),3),station=num(q.get('station')??4,6,4);
  let run=num(q.get('run')??2,tracks.levels.length-1,2),ref=num(q.get('ref')??5,6,5);
  let spectral=num(q.get('spectrum')??18,spectra.results.length-1,18),mode=0;
  let key=sky.rows.findIndex(x=>x[0]===Number(q.get('origin')??1510014976));
  if(key<0)key=sky.rows.findIndex(x=>x[0]===1510014976);
  let version=num(q.get('version')??sky.rows[key][2][who],sky.stops[who]);
  let tick=num(q.get('tick')??8,64,8),timer,payload;
  const archiveFields=explorer({sky,summary,query:q,save:value=>{payload=value;},address});
  const inSky=()=>page==='sky'||page==='order';
  const local=()=>page==='track'||page==='pair';
  const current=()=>tracks.levels[run];
  const plot=scene($('canvas'),ids=>{
    if(page==='replays'){stop();replay.pick(ids[0]);paint();return;}
    if(page==='order'){switchObserver(ids[0]);return;}
    if(page==='sky'){key=ids[(ids.indexOf(key)+1)%ids.length];}
    else station=ids[(ids.indexOf(station)+1)%ids.length];
    refresh();
  });
  const replay=replays({$,sky,bank,pairBank,q,plot,table,stats,legend,refresh,stop});
  $('tabs').innerHTML=Object.entries(tabNames).map(([key,v])=>button('page',key,v)).join('');
  const show=(id,v)=>{$(id).hidden=!v;};
  function configure(){
    const isSky=inSky(),isTrack=local(),level=current(),isReplay=page==='replays';
    for(const [id,v] of Object.entries({replay:isReplay,arm:isReplay,launch:isReplay,from:isReplay,run:isTrack||page==='spectrum',who:isReplay||isSky||isTrack||page==='fields'||page==='search',chart:isReplay||page==='fields'||page==='search'||page==='sky'||(page==='track'&&level.level===202),station:isTrack,ref:isTrack,key:isSky}))$(id).closest('label').hidden=!v;
    $('who').closest('.ww-strip').hidden=page==='catalogue';
    show('find',isSky);
    show('tools',isReplay||page==='track'&&level.level===202||page==='sky');
    show('clock',isReplay||isSky||isTrack);
    show('canvas',isReplay||isSky||page==='track'&&level.level===202);
    show('fig',!$('canvas').hidden?false:true);
    choices('who',!isTrack||level.level===202?labels:level.receivers.map(k=>'Home '+k),who);
    choices('chart',chartNames,chart);
    choices('run',page==='spectrum'?spectra.results.map(a=>a.id+' · '+a.length+' stations'):tracks.levels.map(a=>'Level '+a.id),page==='spectrum'?spectral:run);
    choices('station',level.sites.map((v,j)=>'D'+j+' · '+v),station);
    if(page==='pair'&&ref===station)ref=(station+1)%7;
    choices('ref',page==='pair'?level.sites.map((v,j)=>'D'+j+' · '+v):['Pooled detector','Early record','Forecast','Other launch'],page==='pair'?ref:reference);
    if(page==='pair')$('ref').options[station].disabled=true;
    if(isReplay) replay.configure();
    $('key').value=sky.rows[key][0];
    for(const b of $('tabs').children)b.setAttribute('aria-pressed',String(b.dataset.page===page));
    $('note').textContent=viewNotes[page];
  }
  let reference=num(q.get('compare'),3);
  function archive() {
    const entry=sky.rows[key],v=entry[2][who],origin=sky.anchors[who];
    const xyz=position(entry[4],origin,chart),order=page==='order';
    $('scope').textContent='Level 202 · archived initial reports · shot 0';
    $('title').textContent=order?'Consultation order':'Receipt coordinates';
    $('head').textContent='Origin '+entry[0];
    const points=sky.rows.map(([id,value,counts,slots,x],i)=>({i,xyz:position(x,origin,chart),visible:counts[who]<=version,value}));
    const number=points.filter(p=>p.visible).length;
    const peers=points.filter(p=>p.visible&&p.xyz.every((n,j)=>n===xyz[j]));
    if(order)plot.draw('order',{sky,observer:who,tick:version,entry});
    else plot.draw('space',{points,focus:key});
    $('legend').innerHTML=legend(order?[['#77eadb','Can precede'],['#244548','Incomparable'],['#bfb1ff','Can follow'],['#ffc679','First receipt']]:[['#91afb2','Load 0'],['#77eadb','Load 1'],['#ffc679','Load 2']]);
    const visible=version>=v;
    $('reading').innerHTML=stats([['Sample received',count(number)+' / '+count(points.length)],['Local stop',count(sky.stops[who])]])+
      hint(order?'The white ring is the selected receiver event. A mark can precede it if the sender’s count plus the measured delivery delay fits within the selected count. Each lane has its own zero.':'Drag to rotate the received reports. The chart uses three differences from a four-number representation of the seven first counts. Changing the chart keeps every arrival fixed.')+
      hint('One origin per 16,384 shared entries plus the seven observers, reference sites and any linked field report. This is a selection of the overlap, not a uniform sample of space.');
    $('inspect').innerHTML=`<h2>${labels[who]}</h2>`+
      stats([['First receipt',visible?count(v):'Pending'],['Opening load',visible?entry[1]:'—']])+
      (!order&&visible?hint('Position in this chart '+tuple(xyz)+' · '+count(peers.length)+' received sample origins at this position.'):'')+
      button('seek',v,'Go to receipt')+' '+button('origin',-1,'Previous')+' '+button('origin',1,'Next')+
      hint('Cross-check from all completed journals. Select a receiver to open its own first receipt.')+
      table(['Receiver','Count','Slot','Order'],labels.map((l,i)=>[button('receiver',i,l.split(' ·')[0]),entry[2][i],entry[3][i]===3?'Home':entry[3][i],i===who&&version===v?'selected':causal(sky.times,i,entry[2][i],who,version)]),who)+
      hint('The direct delay between C and B is '+count(sky.times[0][4])+' records. Equal receipt coordinates need not identify the same origin.');
    payload={type:'archive',sample:sky.rows.length,panel:sky.panel,observer:sky.panel[who],localRecord:version,
        selectedFromCompletedJournals:entry,columns:['origin','openingLoad','firstCounts','supplierSlots','liftWithAlternateThirdCoordinate'],chart:chartNames[chart],xyz,visible,delays:sky.times};
  }
  function track(){
    const s=current(),f=s.frames[tick],coords=s.charts[chart],two=page==='pair';
    const forecasts=f.forecast,a=s.summary.arrival[station],u=s.sites[station];
    $('scope').textContent='Level '+s.id+' · simulated release · fixed exterior';
    $('title').textContent=two?'Two simultaneous detections':coords?'Motion in the receipt chart':'Detector history';
    $('head').textContent=two?'Pair comparison':'D'+station+' · '+u;
    let reply=null;
    if(two){
      const i=Math.min(station,ref),j=Math.max(station,ref);
      $('fig').innerHTML='<div class="ww-matrix">'+s.sites.map((h,x)=>s.sites.map((k,y)=>x===y?`<button disabled>D${x}</button>`:`<button data-cell="${x},${y}" aria-label="D${x} with D${y}" aria-pressed="${i===Math.min(x,y)&&j===Math.max(x,y)}" style="background:rgba(${x<y?'50,180,165':'143,109,200'},${.08+.86*Math.sqrt(x<y?f.pair[x][y]:f.independent[y][x])})">${fmt(100*(x<y?f.pair[x][y]:f.independent[y][x]),1)}</button>`).join('')).join('')+'</div>';
      $('legend').innerHTML=legend([['#77eadb','Upper · joint %'],['#bfb1ff','Lower · independent %']]);
      $('reading').innerHTML=stats([['Total variation',fmt(f.scatter)],['Allowance','±'+fmt(f.scatterRadius,5)]])+hint('Choose two stations. The lower triangle uses independent launches conditioned on distinct detections. The difference tests this particular control and isolates no interaction term.');
      $('inspect').innerHTML=`<h2>D${i} + D${j}</h2>`+stats([['Joint',pct(f.pair[i][j])],['Independent',pct(f.independent[i][j])]])+
        hint('At '+s.receivers[who]+', the opening reports from D'+i+' and D'+j+' arrived at local counts '+s.versions[i][who]+' and '+s.versions[j][who]+'. The stop below counts subsequent release records.')+
        hint('Launch at both ends before the recorded primary pass. Count all unordered terminal pairs. Each stop uses fresh copies.')+
        button('seek',s.summary.scatterAt,'Largest difference')+trace(s.frames.map(v=>v.pair[i][j]),s.frames.map(v=>v.independent[i][j]),tick)+
        hint('The joint prediction at this stop is '+pct(f.pairForecast[i][j])+'. The comparison starts with the single-launch measurements.');
    }else{
      const compare=['replica','monitored','forecast','otherLaunch'][reference];
      const name=['Pooled','Recorded each step','Forecast','Opposite end'][reference];
      const series=trace(s.frames.map(r=>r.observed[station]),s.frames.map(r=>r[compare][station]),tick);
      if(coords){
        const base=coords.origins[who],rel=a=>sub(a,base);
        const points=coords.coordinates.map((v,i)=>({xyz:rel(v),i,value:f.observed[i]}));
        const path=coords.observed.slice(0,tick+1).map(rel);
        const centre=p=>[0,1,2].map(j=>p.reduce((a,x,i)=>a+points[i].xyz[j]*x,0)/p.reduce((a,x)=>a+x,0));
        const other=reference===0?coords.replica.slice(0,tick+1).map(rel):s.frames.slice(0,tick+1).map(r=>centre(r[compare]));
        plot.draw('space',{points,path,other,focus:station,field:true});
        const twins=points.filter(p=>p.i!==station&&p.xyz.every((n,j)=>n===points[station].xyz[j]));
        reply={station:points[station].xyz,centre:path.at(-1),comparison:other.at(-1)};
        $('reading').innerHTML=series+hint('The trails show intensity centres over repeated releases. The graph shows detection probabilities at D'+station+'. The clock counts matched local records after release.')+
          table(['Centre','x','y','z'],[['Direct',...reply.centre.map(x=>fmt(x,3))],[name,...reply.comparison.map(x=>fmt(x,3))]])+
          hint('D'+station+' at '+tuple(reply.station)+(twins.length?' shares its chart position with '+twins.map(p=>'D'+p.i).join(', ')+'. Compare their rates or change the quotient.':'.'));
      }else{
        $('fig').innerHTML=series;
        $('reading').innerHTML=hint('The small-sphere guide supplies local first receipts. The Level 202 position rule has no calibration here. Read the station probabilities directly.');
      }
      $('legend').innerHTML=legend([['#77eadb','Direct'],['#bfb1ff',name],['#ffc679','Selection']]);
      $('inspect').innerHTML=stats([['Direct',pct(f.observed[station])],[name,pct(f[compare][station])]])+
        hint('Direct ±'+fmt(s.radius,6)+' in probability. Pooled ±'+fmt(s.replicaRadius,6)+'. Blank '+pct(s.background[station])+'.')+
        table(['Site','Direct',name,'First report'],s.sites.map((x,i)=>[button('sensor',i,'D'+i),pct(f.observed[i]),pct(f[compare][i]),s.versions[i][who]]),station)+
        hint('First report counts date the opening record at '+s.receivers[who]+'. Each guide cycle uses '+s.period+' continuing records. The two clocks have separate meanings.')+
        (a.observed==null?'No 4% crossing':button('seek',a.observed,'First 4% at '+a.observed))+
        hint('Forecast '+pct(forecasts[station])+' · '+(tick?'held out after release':'release calibration')+'. Each setting uses '+count(s.trials)+' simulated trials.');
    }
    payload={type:page,level:s.id,manifest:s.manifest,observer:s.receivers[who],localReleaseCount:tick,clock:s.clock,openingReceipts:s.versions.map(v=>v[who]),sites:s.sites,detector:station,
      comparison:two?ref:$('ref').selectedOptions[0].textContent,chart:coords?chartNames[chart]:null,coordinates:reply,reading:f,radius:s.radius,comparisonRadius:s.replicaRadius,notes:tracks.notes};
  }
  function spectrum(){
    const s=spectra.results[spectral],d=s.heldout.dispersion,l=s.lines[mode];
    $('scope').textContent='Level '+s.level+' · simulated phase comparison';
    $('title').textContent='Guide dispersion · '+s.id;
    $('head').textContent='Mode '+l.mode+' / '+s.lines.length;
    const x=k=>48+487*k/(Math.PI/2),y=w=>318-284*w/Math.PI;
    const curve=sign=>Array.from({length:129},(_,i)=>{
      const k=i*Math.PI/256,w=Math.asin(Math.sin(k)**2);return [x(k),y(sign?Math.PI-w:w)].join(',');
    }).join(' ');
    $('fig').innerHTML=`<svg viewBox="0 0 575 375" role="img" aria-label="Frequency against folded guide wavenumber">
      ${[0,1,2,3].map(n=>`<path class="ww-x" d="M48 ${y(n)} H540"/><text x="26" y="${y(n)+5}">${n}</text>`).join('')}
      ${[0,.5,1,1.5].map(k=>`<path class="ww-x" d="M${x(k)} 30 V318"/><text x="${x(k)}" y="339">${k}</text>`).join('')}
      <text x="18" y="19">ω · radians per cycle</text><text x="162" y="363">k · radians per guide spacing</text>
      ${[0,1].map(i=>`<polyline points="${curve(i)}" fill="none" stroke="#77eadb" stroke-width="2"/>`).join('')}
      ${s.lines.map((a,i)=>`<circle data-line="${i}" cx="${x(a.k)}" cy="${y(a.omega)}" r="${i===mode?9:6}" fill="${i===mode?'#ffc679':'#c7acff'}" style="cursor:pointer"/>`).join('')}</svg>`;
    $('legend').innerHTML=legend([['#77eadb','Guide prediction'],['#c7acff','Measured lines'],['#ffc679','Selected mode']]);
    $('reading').innerHTML=stats([['Third line',fmt(d.seenThird,6)],['From first two',fmt(d.predictedThird,6)]])+
      hint('Fit ω² = a + b k² to the first two low lines. The held-out third line tests that fit. The guide relation sin(ω) = sin²(k) uses a folded wavenumber. Its spacing and period are apparatus units.')+
      hint('A common additive phase cancels against this internal phase reference.');
    $('inspect').innerHTML=stats([['Per cycle',fmt(l.omega,6)],['Per record',fmt(l.omega/s.period,6)]])+
      hint(s.period+' matched local records per cycle. Panel allowance ±'+l.error.toExponential(2)+' rad/cycle.')+
      table(['Mode','k','Panel A','Panel B'],s.lines.map((a,i)=>[button('line',i,a.mode),fmt(a.k),fmt(a.omega,6),fmt(a.other,6)]),mode)+
      hint(s.heldout.comparisons+' later terminal bins. Largest prediction error '+s.heldout.maxError.toExponential(3)+'. The phase reference is a prepared uniform neutral signal.');
    payload={type:page,mode:l.mode,instrument:s};
  }
  function register(){
    $('scope').textContent='Level 202 · established identities only';
    $('title').textContent='Holographic particle catalogue';
    $('head').textContent='Admission tests';
    $('fig').innerHTML='<div class="ww-body"><label>Search by name, ID, observer or field property<input type="search" id="w5-q" placeholder="Search established identities"></label><div id="w5-matches"></div></div>';
    $('legend').innerHTML='<a href="holographic-particles.json">Catalogue JSON</a> · <a href="holographic-particles.schema.json">Schema</a> · <a href="llms.txt">Agent guide</a>';
    $('reading').innerHTML=hint('The register covers only the sampled Level 202 world. A repeatable pattern can be produced by different individuals. An empty register leaves the existence of particles open.')+
      button('page','fields','Inspect archived fields')+' '+button('page','search','Review the search')+' <a href="catalogue.html?fields=single#field-pairs">One-charge fields</a> · <a href="standard-model.html">Standard Model candidates →</a>';
    $('inspect').innerHTML=Object.entries(registry.admission).map(([k,v])=>hint('<strong>'+k[0].toUpperCase()+k.slice(1)+'</strong> · '+v)).join('');
    function apply(){
      query=$('q').value;
      const rows=searchRegistry(registry,query);
      $('matches').innerHTML=stats([['Established identities',registry.particles.length],['Matching',rows.length]])+
        (!registry.particles.length?hint('No identity has passed all seven tests.'):!rows.length?hint('No matching identity.'):'');
      for(const p of rows){
        const el=document.createElement('details'),title=document.createElement('summary'),info=document.createElement('p');
        title.textContent=p.id+' · '+p.name;info.textContent=p.domain+' · '+p.discriminator+' · '+p.uncertainty;
        el.append(title,info);$('matches').append(el);
      }
      payload={type:'established',query,results:rows,scope:registry.scope,admission:registry.admission};
    }
    $('q').value=query;
    $('q').oninput=()=>{apply();address();};
    apply();
  }
  function evidence(){
    const r=holdout.folds[who],z=localization.sources.level202,k=localization.location[chart];
    $('scope').textContent='Level 202 · archive and separate field trials';
    $('title').textContent='Reconstructed field search';
    $('head').textContent='Withhold '+labels[who];
    $('fig').innerHTML='<div class="ww-body">'+stats([['Field preparations',panels.length-charge.blank],['Silent controls',charge.blank],['Chart comparisons',4]])+
      table(['Charge / e','Runs','Held bins','Max error','Allowance'],charge.responses.map(c=>[electric(c.thirds),c.runs,count(c.comparisons),fmt(c.maxError,6),fmt(c.bound,6)]))+
      hint('Fresh simulated releases. Observer 0 measures intensity and electric changes on separate copies. Observer B checks the slope on later records in four charts. Units and polarity come from the supplied electric convention of the law.')+
      '<a href="standard-model.html">Compare Standard Model targets →</a></div>';
    $('legend').innerHTML='<a href="holographic-evidence.json">Evidence index</a> · <a href="../LSS/data/reciprocal_seam_v5/world/charge/world.json">Charge test</a>';
    $('reading').innerHTML='<h2>Single archived pass</h2>'+stats([['First formation',count(z.two_more)],['Retained',count(z.throughout)],['Lost and returned',count(z.lost_replaced)]])+
      hint('Each endpoint has two later services. Among the retained readings, this chart has '+count(k.intact.distinct)+' distinct spatial triples. Up to '+count(k.intact.max_group)+' endpoints coincide.')+
      table(['Chart','Positions','Largest group'],localization.location.map((a,i)=>[chartNames[i],count(a.intact.distinct),count(a.intact.max_group)]),chart)+
      hint('All '+count(z.broken_grants)+' appointments after an interruption followed fresh formations. A terminal signal alone cannot establish persistence.');
    $('inspect').innerHTML=stats([['Correct first reports',count(r.joint)+' / '+count(holdout.N)],['Shift control',count(r.shifted)]])+
      hint('Each fold uses the other six journals and the public contact registration. Shifting predictions by one row checks the assignment. Counts, slots and initial loads were withheld together.')+
      table(['Receiver','Count fixed¹','Registered'],holdout.folds.map((d,i)=>[button('receiver',i,labels[i].split(' ·')[0]),count(d.unique),count(d.joint)]),who)+
      hint('¹ Counts fixed by the delay and slot bounds alone. Registered predictions also use the enrolled paths. The four chart positions follow from the reports themselves.')+
      hint('The separate balance calculation recovered '+count(r.meter)+' first electric changes using later changes and terminal charge. All seven folds reuse those same meter records.')+
      hint('These are first deliveries. Testing the later arrival of the same particle needs a separate detector.');
    payload={type:'evidence',level:202,receiver:labels[who],holdout,chart:chartNames[chart],placement:k,occupancy:z,charge};
  }
  function electric(q){return q===-3?'−1':q===1?'+⅓':'0';}
  function paint(){
    const watch=page==='replays';
    const t=watch?replay.tick:inSky()?version:tick,max=watch?replay.last:inSky()?sky.stops[who]:64;
    for(const id of ['t','val']){$(id).max=max;$(id).value=t;}
    $('prev').disabled=t===0;$('next').disabled=t===max;
    $('time').textContent='/ '+count(max)+(watch?(replay.isPair()?' paired visits':replay.isStar()?' central visits':' matched lists'):inSky()?' first records':' release steps');
    if(watch) payload=replay.paint(who,chart);
    else if(inSky()) archive(); else if(local())track();else if(page==='spectrum')spectrum();else if(page==='fields')archiveFields.show(who,chart);else if(page==='catalogue')register();else evidence();
    address();
  }
  function address(){
    const opts={mode:'world',view:page,chart,who,run,station,ref,tick,version,origin:sky.rows[key][0],compare:reference,spectrum:spectral,line:mode};
    const compact=page==='replays'?{mode:'world',view:page,who,chart,...replay.params()}:page==='fields'?{mode:'world',view:page,who,chart,...archiveFields.params()}:page==='catalogue'?{mode:'world',view:page,...(query?{q:query}:{})}:page==='search'?{mode:'world',view:page,who,chart}:opts;
    history.replaceState(null,'',location.pathname+'?'+new URLSearchParams(compact));
  }
  function refresh(){
    configure();paint();
    if(page==='replays')return;
    if(page==='catalogue'||page==='search'||page==='fields'){
      $('method').innerHTML='<details><summary>Data and filters</summary><p>Level 202 · '+job+' · <code>'+pin+'</code></p><a href="holographic-evidence.json">Machine-readable measurements</a> · <a href="holographic-particles.json">Accepted identities</a></details>';
      return;
    }
    const receipt=inSky()?'sky':local()?'tracks':'spectra';
    const src=new URL('world/'+receipt+'.json',dataURL);
    $('method').innerHTML=`<details><summary>How to read these records</summary>
    <p>${inSky()?'Each observer counts its first home record as zero. Public delivery counts and slots constrain the chart. The archive keeps the origin name with each report. A position can represent more than one name.':'Every stop compares fresh copies on a registered guide. The primary pass records the tie choice. The later comparison leaves the intermediate path unread unless a control explicitly records it.'}</p>
    <p>${local()?'A terminal detector reads occupancy on the selected station. Pooled measurements combine adjacent pairs and invert seven sums on separate copies. The recorded-each-step control also measures intervening positions. Sampling bounds are simultaneous at 99.9% for the declared experiment.':''}</p>
    <p>Three coordinate differences describe receipts. The changed quotient subtracts twice the first coordinate in the middle direction. The wide chart changes the placement while preserving all seven counts. No ruler, proper duration or expansion rate enters this replay. A de Sitter interpretation needs a separate comparison of ranges, clocks and free motion.</p>
    <p>Registration <code>${job}</code>. Level 202 manifest SHA-256 <code>${pin}</code>.</p>
    <a href="${src.href}" download>Measurement data</a> · <a href="evidence.html#first-reports">Seven reconstructed histories</a> · <a href="catalogue.html">Excitations</a></details>`;
  }
  function stop(){clearInterval(timer);timer=null;$('play').textContent='Play';}
  function switchObserver(i){
    stop();who=i;
    if(inSky())version=sky.rows[key][2][who];
    refresh();
  }
  function seek(t){
    if(page==='replays')replay.seek(t);
    else if(inSky())version=num(t,sky.stops[who],version);else tick=num(t,64,tick);
    paint();
  }
  function find(){
    const n=sky.rows.findIndex(x=>x[0]===Number($('key').value));
    if(n<0){$('msg').textContent='Outside this sample';return;}
    stop();key=n;$('msg').textContent='';switchObserver(who);
  }
  $('who').onchange=e=>switchObserver(+e.target.value);
  $('chart').onchange=e=>{chart=+e.target.value;refresh();};
  $('run').onchange=e=>{
    stop();if(page==='spectrum'){spectral=+e.target.value;mode=0;}else run=+e.target.value;
    refresh();
  };
  $('station').onchange=e=>{station=+e.target.value;refresh();};
  $('ref').onchange=e=>{if(page==='pair')ref=+e.target.value;else reference=+e.target.value;refresh();};
  $('find').onclick=find;
  $('key').onkeydown=e=>{if(e.key==='Enter')find();};
  $('t').oninput=e=>{stop();seek(+e.target.value);};
  $('val').onchange=e=>{stop();seek(+e.target.value);};
  $('prev').onclick=()=>{stop();seek(+$('val').value-1);};
  $('next').onclick=()=>{stop();seek(+$('val').value+1);};
  $('play').onclick=()=>{
    if(timer){stop();return;}
    if($('next').disabled)seek(0);
    $('play').textContent='Pause';
    timer=setInterval(()=>{
      seek(Math.min(+$('t').max,+$('t').value+(inSky()?89:1)));
      if($('next').disabled)stop();
    },inSky()?115:290);
  };
  $('save').onclick=()=>{
    const a=document.createElement('a');
    a.download='v5-'+(page==='replays'?payload.id:page)+'.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify({campaign:job,registration:pin,url:location.href,...payload},null,2)],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  $('link').onclick=async()=>{
    try{await navigator.clipboard.writeText(location.href);$('msg').textContent='Copied';}
    catch{$('msg').textContent='Copy the browser address';}
  };
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-pick],[data-page],[data-camera],[data-seek],[data-origin],[data-receiver],[data-sensor],[data-line],[data-cell]');
    if(!b||b===root)return;
    const d=b.dataset;
    if(d.camera){plot.view(d.camera);return;}
    stop();
    if(d.page){page=d.page;refresh();}
    else if(d.pick!=null){replay.pick(+d.pick);paint();}
    else if(d.receiver!=null)switchObserver(+d.receiver);
    else if(d.seek!=null)seek(+d.seek);
    else if(d.origin!=null){key=(key+sky.rows.length+Number(d.origin))%sky.rows.length;switchObserver(who);}
    else if(d.sensor!=null){station=+d.sensor;refresh();}
    else if(d.line!=null){mode=+d.line;paint();}
    else if(d.cell){[station,ref]=d.cell.split(',').map(Number);refresh();}
  });
  mode=num(q.get('line'),spectra.results[spectral].lines.length-1);
  refresh();
}
