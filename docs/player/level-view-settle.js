// The default view of the player: settle one of six stored openings with the rule alone in a
// worker, draw the paid contacts on the screen at the left and read Ada's or Bea's own book at
// the right. The kernel checks every journal against the law's own records before it shows one.
import {experiments,arms,makeReplay,address,forecast,sameContact} from '../kernel/level-indexed/experiments.js';
import {createScreen} from './level-screen.js';
import {autoRunBox, paramsOf, viewLink} from './view-kit.js';

const markup = `<div class="head player-head">
<div class="title"><h1>Large Defect Collider</h1><p class="lede">Observer Patch Holography simulator running level-indexed repair, the OPH rule</p></div>
<div class="strip" id="chooser">
<label>Experiment<select id="experiment"></select></label>
<label>Preparation<select id="arm"></select></label>
<label id="seed-box">Hand seed<select id="seed"></select></label>
<button id="open">Open replay</button><input id="file" type="file" accept=".json" hidden>
<button id="save" disabled>Save replay</button></div></div>
<p id="status" role="status">Loading the solver…</p>
<p id="error" class="alert" role="alert" hidden></p>
<div class="stage" hidden id="stage">
<section class="panel" aria-label="The repair on the screen">
<div class="panel-head"><h2 id="domain"></h2>
<div class="strip"><button id="start">Start</button><button id="end">End</button><button id="recentre">Recentre</button></div></div>
<div class="canvas"><canvas id="screen" aria-label="Native screen of triangular homes. Drag to rotate the sphere or pan the patch."></canvas>
<div class="overlay tl" id="contact"></div><div class="overlay bl" id="legend"></div>
<div class="zoom"><button type="button" id="zoom-in" aria-label="Zoom in">+</button><button type="button" id="zoom-out" aria-label="Zoom out">−</button></div></div>
<p class="caption" id="caption"></p>
<div class="transport"><button type="button" class="primary" id="play">Play</button><button type="button" id="prev" aria-label="Previous version">‹</button><input type="range" id="slider" min="0" max="0" value="0" aria-label="Version"><button type="button" id="next" aria-label="Next version">›</button><output id="frame">version 0 / 0</output><select id="speed" aria-label="Speed"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option><option value="8">8×</option><option value="16">16×</option><option value="32">32×</option></select></div>
</section>
<section class="panel" aria-label="What the observer records">
<div class="panel-head"><h2>Observer records</h2>
<div class="switch" role="group" aria-label="Observer"><button id="Ada">Ada</button><button id="Bea">Bea</button></div></div>
<div id="instrument">
<h3 id="question"></h3><div id="meters"></div>
<div id="reading"></div><div id="jumps" class="strip"></div>
<p id="scope"></p>
<p class="note" id="supplied">Supplied: the opening of the screen (contacts, receiving priorities, starting hands, opening amounts and the five source labels), the extra units of the preparation and the choice of Ada and Bea as readers.</p>
<details id="raw"><summary>Inspect the local entry</summary><pre id="entry"></pre></details>
</div></section></div>
<section id="evidence" hidden><h2>Run details</h2><div id="proof"></div></section>
<details id="guide" class="note"><summary>How to read the screen</summary>
<p>Each triangle holds two registers. A transfer crosses to the opposite lane. Sides 0, 1 and 2 use ports 0, 1 and 7 of the twelve. The amber triangle pays the cyan one. An incoming payment advances only the receiver’s clock. Every debit and credit adds a local version.</p>
<p>The sphere and the flattened Level 202 patch show who can pay whom. Distances on the drawing have no physical calibration. The single-release path requires pooling the participating journals. Clicking an incoming port jumps to the corresponding receipt in the selected observer’s book.</p>
<p>Save a replay to store a verifiable recipe and the player position. Open it in this page to rerun the calculation and check its readings. No upload is involved.</p>
<p><a href="experiments.html">All experiments</a></p></details>`;

export function mount(root, options = {}) {
  if (!root) throw new Error('The view needs an element to mount in');
  root.insertAdjacentHTML('beforeend', markup);

  const $=id=>root.querySelector('#'+id), fmt=n=>n.toLocaleString('en-US');
  const names=['Ada','Bea'], params=paramsOf(options);
  let opening,run,screen,worker,observer=0,frame=0,timer,alive=true;
  const current=()=>run.books[observer];
  const last=()=>run.track.length||current().length-1;
  const atCredit=n=>current().find(e=>e.tick===n)?.version;
  const title=h=>h==null?'Collector':h===0?'Ada':h===opening.bea?'Bea':
    opening.names[h>>1].length>7?'#'+(h>>1)+'/'+(h&1):address(opening,h).join('/');
  const marks=x=>[0,1,2,3,4].filter(i=>x&(1<<i)).join(' · ')||'none';
  const echoAt=(r,tick)=>r.returns.filter(([j])=>j<=tick).at(-1)?.[1]??0;

  function fill(el,values,pick){
    el.replaceChildren(...Object.entries(values).map(([k,v])=>new Option(v,k)));
    if(Object.hasOwn(values,pick)) el.value=pick;
  }
  fill($('experiment'),Object.fromEntries(Object.entries(experiments).map(([k,e])=>[k,e.title])),params.get('experiment'));
  fill($('seed'),Object.fromEntries([1477,...Array.from({length:96},(_,i)=>64000+i)].map(i=>[i,i])),params.get('seed'));
  function setArms(pick){
    const id=$('experiment').value;
    const labels={single:'One release',double:'Two releases',blank:'No release',remote:'Second far away',wide:'Radius 150',ordinary:id==='boundary'?'Radius 50':'Ordinary',control:id==='deadline'?'Reverse priority':'Mute source 4'};
    fill($('arm'),Object.fromEntries(arms(id).map(k=>[k,labels[k]])),pick);
    $('seed-box').hidden=id!=='flight';
    if(id!=='flight') $('seed').value=1477;
  }
  function pause(){
    clearInterval(timer);timer=null;$('play').textContent='Play';
  }
  function fail(message){
    pause();$('error').hidden=false;$('error').textContent=message;
    $('status').textContent='Run stopped. Check the file, or choose a preparation to run it.';
    $('stage').hidden=$('evidence').hidden=true;$('save').disabled=true;
  }
  function jump(label,n,who=observer){
    if(n==null) return;
    const btn=document.createElement('button');
    btn.textContent=label;
    btn.onclick=()=>{observer=who;seek(n);};
    $('jumps').append(btn);
  }
  function frameOf(v){
    if(!run.track.length||!v) return v;
    const i=run.track.findIndex(row=>row.versions[observer]===v);
    return i<0?null:i+1;
  }
  // The entry the question turns on. A run opens at its start; switching the reader of a
  // two-observer run away from the opening goes to this entry of the other book.
  function keyFrame(){
    const s=run.summary;
    if(!s.pair) return last();
    if(s.experiment==='boundary') return atCredit(observer?899:906);
    if(s.experiment==='neighbours') return observer?7:6;
    return atCredit(s.experiment==='deadline'?80:(observer?64:65));
  }

  function load(replay=null,initial=false){
    pause();
    worker?.terminate();
    screen?.destroy();screen=null;
    $('error').hidden=$('stage').hidden=$('evidence').hidden=$('save').disabled=true;
    const id=$('experiment').value, arm=$('arm').value, seed=+$('seed').value;
    $('status').textContent=arm==='wide'?'Settling 28,426 homes and checking 106 million payments. This larger run may take a minute…':'Running the local kernel and comparing every journal with the native result…';
    worker=new Worker(new URL('./level-worker.js',import.meta.url),{type:'module'});
    worker.onerror=e=>fail(e.message||'Worker unavailable. Serve the docs folder over HTTP.');
    worker.onmessage=({data})=>{
      if(!alive) return;
      if(data.error) return fail(data.error);
      opening=data.opening;run=data.result;
      const s=run.summary;
      const want=initial?params.get('frame'):null;
      observer=replay?.observer??Number(initial?params.get('observer')==='Bea':(id==='flight' && seed>=64032));
      frame=replay?.frame??(want!==null && /^\d+$/.test(want)?Math.min(+want,last()):0);
      const count=fmt(s.homes)+' homes';
      $('domain').textContent=s.level===202?(arm==='wide'?'202 · Radius 150':'202 · Radius 50'):'Level '+s.level+' · Whole sphere';
      $('question').textContent=experiments[id].question;
      $('status').textContent=count+'   /   '+fmt(s.payments)+' payments   /   seed '+s.seed+'   /   Native journals verified';
      $('proof').textContent='The repair law, version 0.1 · '+s.domain+' · placement '+s.placement+' · '+s.stock+
        ' per working register · '+s.grant+' extra at Ada'+(s.remote?' and one at register #'+s.remote:'')+'. Complete payment log SHA-256 '+s.tapeSHA256;
      $('stage').hidden=$('evidence').hidden=$('save').disabled=false;
      screen=createScreen($('screen'),opening);
      if(s.level===202 && s.seed===1477 && s.arm==='single') screen.zoom(2.65);
      if(s.level===202 && !run.track.length) screen.zoom(arm==='wide'?12:5);
      render();
      if(auto.box.checked && !frame) play();
    };
    worker.postMessage({id,arm,seed,replay});
  }

  function flightReading(r,book,entry,confirmed){
    const f=forecast(book,observer,confirmed);
    const arrivals=book.filter(e=>e.kind==='credit');
    const read=f.gateways.length, skip=observer;
    const visible=arrivals.slice(0,entry.tick);
    const buttons=visible.map((e,i)=>{
      const style=i>=read?'future':i<skip+2?'train':f.misses.includes(i+1)?'bad':'';
      return '<button data-frame="'+frameOf(e.version)+'" class="'+style+(e.tick===entry.tick?' current':'')+
        '" title="Credit '+e.tick+' · port '+e.gateway+'">'+e.gateway+'<small>'+e.tick+'</small></button>';
    }).join('');
    const training=observer?'Bea uses credits 2 and 3 after the first encounter.':'Ada uses credits 1 and 2.';
    let verdict='Waiting for enough confirmed arrivals.';
    if(!run.summary.payments) verdict='The blank records no arrivals. Neither clock ticks.';
    else if(f.joint===false) verdict='The fixed test fails. A door or a forwarding interval differs.';
    else if(f.joint===true) verdict='The next three ports and all five forwarding intervals agree with one release.';
    const note=run.summary.seed>=64032?'A second release at a distant register leaves Bea’s direct readings unchanged on all 64 held openings. The direct comparison tests Ada’s launch only.':run.summary.seed===64018?'Follow-up · Check Ada’s echo at credit 3. One release returns 1 and two releases return 0. This difference was found after scoring.':
      'Two releases can also pass. An exchange of identical counters produces the same records. Particle identity remains open.';
    $('reading').innerHTML='<span class="eyebrow">Incoming port · credit below</span><div class="sequence">'+(buttons||'No receipts yet')+'</div>'+
      '<p class="hint">Grey for calibration, cyan for matches, amber for misses. Dashed entries await confirmation.</p>'+
      '<p>'+training+' Predict the unused port, then repeat. '+(f.cycle?'<b>'+f.cycle.join(' → ')+'</b>.':'')+'</p>'+
      '<div class="callout '+(f.joint===false?'warn':'')+'">'+verdict+'</div>'+
      (f.tests?'<p>Across the confirmed record, <b>'+(f.tests-f.misses.filter(i=>i>skip+2).length)+' of '+f.tests+'</b> later ports fit.'+
        (f.overlaps.length?' First irregular debit count after credit '+f.overlaps[0]+'.':'')+'</p>':'');
    if(observer){
      const direct=run.summary.beaDirect.filter(row=>row.tick<=entry.tick);
      const bad=direct.find(row=>!row.match);
      const example=bad??direct.at(-1);
      if(example){
        const {firstPort,tick,received,expected}=example;
        $('reading').insertAdjacentHTML('beforeend','<div class="callout '+(bad?'warn':'')+'">Direct comparison at Bea '+tick+
          '. Ada first paid through port '+firstPort+'. One launch predicts Ada '+expected+'. Bea received Ada '+received+
          (bad?'. This rules out the single launch.':'. All '+direct.length+' direct readings fit so far.')+'</div>');
      }
    }
    $('scope').textContent=note;
    if(run.summary.payments){
      if(observer) {
        const signal=run.summary.beaDirect.find(e=>!e.match)??run.summary.beaDirect[0];
        if(signal) jump('Direct check',frameOf(atCredit(signal.tick)));
      }
      jump('Credit 3',frameOf(atCredit(3)));
      jump('Credit 6',frameOf(atCredit(6)));
      const qualified=r.returns.find(([,k])=>k>=skip+6);
      if(qualified) jump('First test',frameOf(atCredit(qualified[0])));
      jump('Last receipt',frameOf(atCredit(r.credits)));
    }
  }
  function pairReading(r,book,entry){
    const s=run.summary,pair=s.pair.join(' + '), got=r.first && entry.tick>=r.first;
    const page=got?title(r.page.writer)+' at credit '+r.page.credit:'None received at this credit';
    const acknowledged=s.ack && entry.tick>=s.ack;
    const verdict=observer?'Bea’s first account can differ from the one she confirms.':
      acknowledged?'Ada has Bea’s confirmation at credit '+s.ack+'.':'Ada has no confirmation at this credit.';
    const start=Math.min(Math.max(0,entry.version-2),book.length-5);
    const rows=book.slice(start, start+5).map(e=>'<button class="'+(e===entry?'here':'')+'" data-frame="'+e.version+'"><span>v'+e.version+' · '+e.tick+'</span><span>'+
      (e.version>entry.version?'…':e.kind==='opening'?'Opening':e.kind==='credit'?'From '+title(e.from):'To '+title(e.to))+'</span><span>'+ (e.version<=entry.version?marks(e.labels):'…')+'</span></button>').join('');
    $('reading').innerHTML='<span class="eyebrow">Version · tick / contact / marks held</span><div class="history">'+rows+'</div>'+
      '<p>First page for '+pair+'<br><b>'+page+'</b></p><div class="callout">'+verdict+'</div>';
    const peer=run.books[1-observer].find(e=>sameContact(entry,e));
    if(peer) jump('Match '+names[1-observer]+' v'+peer.version,peer.version,1-observer);
    if(s.experiment==='boundary'){
      const tick=observer?899:906;
      $('reading').querySelector('.callout').textContent='Latest '+names[1-observer]+' mark known here · '+(entry.latest??0);
      for(const k of [200,tick-1,tick,tick+1]) jump('Tick '+k,atCredit(k));
      $('scope').textContent=observer?'At tick 899 compare the sender with the other radius. The two books agree up to the preceding entry.':'Switch radius and compare the mark at tick 906. The sender, door, ordinal and packet labels agree. This is the first changed entry in Ada’s book.';
    }else if(s.experiment==='neighbours'){
      jump('First exchange',observer?5:6);jump('Reply',7);jump('Return',observer?11:12);
      $('scope').textContent='A missing mark means the source has not been heard from. The receipt adds every missing mark. Muting source 4 preserves the payments and removes the pair.';
    }else if(s.experiment==='deadline'){
      for(const tick of [76,78,79,80,81]) jump('Tick '+tick,atCredit(tick));
      $('scope').textContent='The question concerns Ada’s tick 80. Reverse the order of incoming payments and check again. Both runs have identical totals through every door.';
    }else{
      for(const tick of [61,63,64,65,66]) jump('Tick '+tick,atCredit(tick));
      $('scope').textContent='Bea can write her own account as she receives Ada’s. Confirmation tells Ada which page reached Bea. It does not reveal Bea’s first entry.';
    }
  }

  function render(){
    const {summary:s,track}=run, book=current(),r=s.readers[observer];
    const transfer=track[frame-1],v=track.length?(transfer?.versions[observer]??0):frame;
    const e=book[v], n=last(),shown=transfer??e;
    const confirmed=echoAt(r,e.tick);
    const path=track.length?[0,...track.slice(0,frame).map(t=>t.to).filter(h=>h!==null)]:[];
    screen.draw({from:shown.from,to:shown.to,focus:r.register,path});
    $('contact').textContent=frame?title(shown.from)+' → '+title(shown.to)+' · side '+shown.side+' · #'+shown.ordinal:'Opening';
    $('legend').textContent=(s.level===202?'Drag to pan':'Drag to rotate')+' · '+(track.length?'Pooled path':'Local contact');
    $('caption').textContent=track.length?
      (frame===n?'The last debit goes to the collector. ':'')+'Each step matches a payment across local books. The path shows contact order. It gives no elapsed lifetime.':
      !n?'No excess, no payments. Neither observer acquires a timed reading.':
      'Each step is one local entry. Only receipts advance '+names[observer]+'’s clock. Amber pays cyan. Both lanes share a triangle.';
    $('slider').max=n;$('slider').value=frame;$('slider').setAttribute('aria-label',track.length?'Payment':'Journal version');
    $('frame').textContent=(track.length?'Pay ':'v ')+frame+' / '+n;
    $('prev').disabled=$('start').disabled=!frame;
    $('next').disabled=$('end').disabled=frame===n;
    $('slider').disabled=$('play').disabled=!n;
    for(const [i,name] of names.entries()) $(name).setAttribute('aria-pressed',String(i===observer));
    $('meters').innerHTML=[[names[observer]+' tick',e.tick],['Confirmed',confirmed],['Stock',e.balance]]
      .map(([label,k])=>'<div><span>'+label+'</span><b>'+k+'</b></div>').join('');
    $('jumps').replaceChildren();
    if(s.pair) pairReading(r,book,e);
    else flightReading(r,book,e,confirmed);
    $('entry').textContent=JSON.stringify({observer:r.address,...e,sender:address(opening,e.from),recipient:address(opening,e.to),confirmed,direct:observer?s.beaDirect?.find(row=>row.tick===e.tick && e.kind==='credit'):undefined},null,2);
    if(!timer || frame===n) {
      history.replaceState(null,'',viewLink('settle',{experiment:s.experiment,arm:s.arm,seed:s.seed,observer:names[observer],frame}));
    }
  }
  function seek(to){
    pause();frame=Math.max(0,Math.min(last(),to));render();
  }
  $('reading').onclick=e=>{
    const b=e.target.closest('[data-frame]');
    if(b) seek(+b.dataset.frame);
  };
  $('experiment').onchange=()=>{setArms();load();};
  $('arm').onchange=$('seed').onchange=()=>load();
  $('start').onclick=()=>seek(0);
  $('end').onclick=()=>seek(last());
  $('next').onclick=()=>seek(frame+1);
  $('prev').onclick=()=>seek(frame-1);
  $('slider').oninput=()=>seek(+$('slider').value);
  function play(){
    if(timer || !last()) return;
    if(frame===last()) frame=0;
    $('play').textContent='Pause';
    let time=performance.now(),fraction=0;
    timer=setInterval(()=>{
      const now=performance.now();
      fraction+=(now-time)*Number($('speed').value)*(run.track.length?0.045:0.005);
      time=now;
      if(fraction<1)return;
      frame=Math.min(last(),frame+Math.floor(fraction));fraction%=1;
      if(frame===last()) pause();
      render();
    },32);
    render();
  }
  $('play').onclick=()=>timer?seek(frame):play();
  // Auto-run sits with the choice of the run. Switching it on runs a stopped preparation again
  // and plays a settled one from its start.
  const auto=autoRunBox(on=>{
    if(!on) return pause();
    if(!$('error').hidden) return load();
    if(!$('stage').hidden && !timer) play();
  });
  $('seed-box').after(auto.label);
  $('recentre').onclick=()=>screen.reset();
  $('zoom-in').onclick=()=>screen.zoom(1.5);
  $('zoom-out').onclick=()=>screen.zoom(1/1.5);
  for(const [i,name] of names.entries()) $(name).onclick=()=>{
    if(i===observer)return;
    observer=i;seek(run.track.length||!frame?frame:keyFrame());
  };
  $('save').onclick=()=>{
    seek(frame);
    const obj=makeReplay(run.summary,observer,frame);
    const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)+'\n'],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='lir-'+run.summary.experiment+'-'+run.summary.seed+'-'+run.summary.arm+'.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];if(!file)return;
    $('file').value='';
    try{
      if(file.size>4e6) throw Error('Expected a small Collider replay file.');
      const replay=JSON.parse(await file.text()),s=replay.summary;
      if(!s || !Object.hasOwn(experiments,s.experiment) || !arms(s.experiment).includes(s.arm)) throw Error('Unknown replay');
      if(!Number.isInteger(s.seed)||!(s.seed===1477||(s.experiment==='flight'&&s.seed>=64000&&s.seed<=64095))) throw Error('Unknown opening seed');
      $('experiment').value=s.experiment;setArms(s.arm);$('seed').value=s.seed;
      load(replay);
    }catch(e){fail(e.message);}
  };
  setArms(params.get('arm'));load(null,true);
  return {destroy(){alive=false;pause();worker?.terminate();screen?.destroy();root.replaceChildren();}};
}
