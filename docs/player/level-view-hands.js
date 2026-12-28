// A meeting at Ada: settle a preparation in a worker, pool the hands of every book after
// settlement and locate the extra units from the hands alone, with the three-unit limit.
import {autoPlay, mountPage, paramsOf, viewLink} from './view-kit.js';

const markup = `<div class="head">
  <div class="title"><div class="kicker">The repair law · the rule alone</div>
  <h1>A meeting at Ada</h1>
  <p class="lede">What can the observers reconstruct after settlement? Pool their books and compare the next door at a selected point in each book with its final door.</p></div>
  <div class="strip">
    <label>Screen<select id="level"><option value="202">Bounded 202</option><option value="4">Whole Level 4</option></select></label>
    <label>Release<select id="arm"><option value="joint">Both donors</option><option value="first">First donor</option><option value="second">Second donor</option><option value="blank">Blank</option><option value="three">Three at Ada</option><option value="spread">Three neighbours</option></select></label>
  </div>
</div>
<p role="status" id="status">Loading the calibrated opening…</p>
<div id="result" hidden>
<div class="bench">
 <section class="map"><div class="maphead"><span class="eyebrow" id="count"></span><span class="mono" id="stageName"></span></div>
 <svg id="plot" viewBox="0 0 610 348" role="img" aria-label="Two four-contact approaches to Ada and the link to Bea"></svg>
 <div class="caption" id="legend"></div>
 <div id="steps"><button id="back" aria-label="Previous comparison">←</button><input aria-label="Selected comparison" id="progress" type="range" min="0" max="6" step="1"><button id="forward" aria-label="Next comparison">→</button></div>
 <div class="strip" id="shortcuts"></div></section>
 <section class="readout" aria-live="polite">
 <div class="eyebrow" id="method"></div><h2 id="headline"></h2>
 <p id="interpret"></p><div id="numbers"></div>
 <div class="eyebrow" id="witness"></div><div id="readings"></div>
 <p class="caption" id="limit"></p>
 </section>
</div>
<p class="note">Supplied: the opening of the screen, the extra units of each release and a detector that reads the pooled pairs of hands and the ordered contact map.</p>
<div class="bottom"><button id="toggle"></button><button id="download">Save measurements</button></div>
<details><summary>How the reconstruction works</summary>
<p>Each comparison selects a section from the start of every local book. A payment between working registers appears on both sides or neither. Each observer counts receipts on its own clock. These matched entries define the comparison without a common time or a snapshot of the universe.</p>
<p>A hand shows the next of three doors. Comparing the hand at the end of the selected entries with the final hand gives the remaining debit count modulo three. Assign the partial turns first. If a register would need a negative surplus, add a full turn there and account for the three outgoing units. Continue until all surpluses are nonnegative.</p>
<p>With one resident everywhere, at most two extras and no new grants, the result is unique. Any disagreement by a complete turn would require at least three units to leave some region. Every nonempty working region has at least three sides to its exterior, counting collectors.</p>
<p>The replay uses the journals to select and check the entries. The detector receives only the pooled pairs of hands and the ordered contact map. Ada’s book alone cannot supply this comparison. The diagram shows selected contacts with compact register numbers. The last step jumps to settlement.</p>
<pre id="checks"></pre></details>
</div>`;

function start(options) {
  const $=id=>document.getElementById(id);
  const fmt=n=>n.toLocaleString('en-US');
  const query=paramsOf(options);
  const worker=new Worker(new URL('./level-hands-worker.js',import.meta.url),{type:'module'});
  let serial=0, s, i;
  const auto=autoPlay({last:()=>s&&!s.control?s.frames.length-1:0, at:()=>i, go:k=>{i=k;display();}});
  $('steps').after(auto.element);
  const label=h=>h===0?'Ada':h===s.bea?'Bea':'#'+h;
  const names=hs=>hs.length?hs.map(label).join(' + '):'None';

  function draw(frame) {
    const live=frame?.units??s.grants;
    const points=new Map([[0,[305,189]],[s.bea,[305,293]]]);
    const edges=[[0,s.bea]];
    for(const [j,route] of s.routes.entries()){
      for(let k=0;k<4;k++){
        points.set(route[k],[305+(j===0?-1:1)*(4-k)*64,49+k*35]);
        edges.push([route[k],route[k+1]]);
      }
    }
    const color=s.control?'#ffc57c':'#4af1f2';
    let svg='<defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#153538"/></pattern></defs><rect width="610" height="348" fill="url(#dots)"/>';
    for(const [a,b] of edges){
      const [x,y]=points.get(a),[u,v]=points.get(b);
      const active=frame?.links.some(p=>(p.u===a&&p.v===b)||(p.u===b&&p.v===a));
      svg+='<path d="M'+x+' '+y+'L'+u+' '+v+'" fill="none" stroke="'+(active?color:'#396267')+'" stroke-width="'+(active?4:2)+'"/>';
    }
    for(const [h,[x,y]] of points){
      const amount=live.filter(u=>u===h).length;
      const special=h===0||h===s.bea, radius=special?23:17;
      const text=label(h);
      svg+='<g transform="translate('+x+' '+y+')"><title>'+text+' · '+amount+' units</title>';
      if(amount) svg+='<circle r="'+(radius+7)+'" fill="none" stroke="'+color+'" opacity=".55"/>';
      svg+='<circle r="'+radius+'" stroke="'+(amount?color:'#557e83')+'" stroke-width="1.7" fill="'+(amount?color:'#0a1c1f')+'"/>';
      if(amount) svg+='<text y="7" text-anchor="middle" fill="#051415" font-size="21" font-weight="650">'+amount+'</text>';
      else svg+='<circle r="4" fill="#6a9598"/>';
      const yLabel=h===0?-40:special?49:43;
      svg+='<text y="'+yLabel+'" text-anchor="middle" fill="'+(amount?color:special?'#d5eced':'#b2ced0')+'" font-family="monospace" font-size="'+(special?21:16)+'">'+text+'</text></g>';
    }
    $('plot').innerHTML=svg;
    $('legend').textContent=s.control?'Amber shows the prepared grants. # marks a register.':'Cyan counts reconstructed extras. # marks a register.';
  }
  function meters(a,b){
    $('numbers').innerHTML=[a,b].map(([title,value])=>'<div><span class="eyebrow">'+title+'</span><strong>'+value+'</strong></div>').join('');
  }
  function rows(items){
    $('readings').innerHTML=items.map(([k,v])=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
  }
  function control(){
    $('count').textContent='Three units';
    $('stageName').textContent='Opening';
    $('method').textContent='Limit of the detector';
    $('headline').textContent='Two different starts, identical hands';
    $('interpret').textContent='A complete turn at Ada sends one unit to each neighbour and returns her hand to its starting door. Those three debits reproduce the other opening’s balances and hands.';
    meters(['Final hands compared',fmt(s.total)],['Differences','0']);
    $('witness').textContent='Verified payments to settlement';
    rows([[names(s.grants),fmt(s.payments)],[names(s.control.grants),fmt(s.control.payments)]]);
    $('limit').textContent='Changing the opening changes the journals. A reader keeping only the two hand tables loses this three-payment difference.';
    $('toggle').textContent=s.arm==='three'?'Show the spread opening':'Show three at Ada';
    draw(null);
  }
  function display(){
    $('steps').hidden=$('shortcuts').hidden=auto.element.hidden=!!s.control;
    const params=new URLSearchParams({level:s.level,arm:s.arm});
    if(!s.control) params.set('stage',i);
    history.replaceState(null,'',viewLink('hands',Object.fromEntries(params)));
    $('checks').textContent='Final hands SHA-256\n'+s.digest+'\nOpening registers  '+(s.grants.join(', ')||'none')+'\nFinal credits  Ada '+s.credits[0]+' · Bea '+s.credits[1];
    if(s.control) return control();
    const f=s.frames[i],last=s.frames.length-1;
    const both=s.grants.length===2;
    $('stageName').textContent=f.title;
    $('count').textContent='Comparison '+(i+1)+' of '+(last+1);
    $('progress').max=last; $('progress').value=i;
    $('back').disabled=i===0; $('forward').disabled=i===last;
    $('method').textContent='After settlement · pooled hands';
    $('headline').textContent=!s.grants.length?'No release':i===last?'All units collected':f.units[0]===f.units[1]?'Two units at Ada':names(f.units);
    $('interpret').textContent=!s.grants.length?'Every working register holds one resident. No one pays or records a receipt.':
      i===last?'The selected and final hand tables coincide here. The full books show the losses that ended the passage.':
      i===4&&both?'Ada received both payments before issuing either one. The hand readings locate both units at her register.':
      i===5&&both?'Bea and a second neighbour each receive one. Swapping the incoming units between those exits leaves every comparison unchanged.':
      'The detector locates the surplus and recovers all remaining door counts. It sees no grant list, packet labels or receipt counts.';
    meters(['Hands that change',fmt(f.changed)],['Remaining payments',fmt(f.paymentsLeft)]);
    $('witness').textContent='Local receipts · Ada '+f.ticks[0]+' · Bea '+f.ticks[1];
    rows(f.links.length?f.links.map(p=>[label(p.u)+' → '+label(p.v),'Credit '+p.credit]):
      [['Local clocks',i===0?'At opening':'At settlement']]);
    $('limit').textContent='The slider selects matching entries from '+fmt(s.total)+' local books. Each clock counts its own receipts. The comparison assumes no common time.';
    $('toggle').textContent='Test the three-unit limit';
    $('shortcuts').replaceChildren();
    for(const index of last===1?[0,1]:[0,4,5,last]){
      const button=document.createElement('button');
      button.textContent=s.frames[index].title;
      button.setAttribute('aria-pressed',index===i);
      button.onclick=()=>{i=index;display();};
      $('shortcuts').append(button);
    }
    draw(f);
  }
  function launch(){
    $('result').hidden=true;
    $('status').textContent='Settling the preparation and comparing every register…';
    worker.postMessage({level:Number($('level').value),arm:$('arm').value,serial:++serial});
  }
  worker.onerror=()=>{$('status').textContent='The local simulation worker could not load. Serve the docs directory over HTTP.';};
  worker.onmessage=({data})=>{
    if(data.serial!==serial) return;
    if(data.error){$('status').textContent=data.error;return;}
    s=data.study;
    i=s.control?0:Math.max(0,Math.min(s.frames.length-1,
      data.serial===1&&/^\d+$/.test(query.get('stage')||'')?Number(query.get('stage')):0));
    $('status').textContent='Settled locally · '+fmt(s.payments)+' payments · Native journals verified';
    display();$('result').hidden=false;
    if(!i) auto.start();
  };
  $('arm').onchange=$('level').onchange=launch;
  $('back').onclick=()=>{i--;display();};
  $('forward').onclick=()=>{i++;display();};
  $('progress').oninput=e=>{i=Number(e.target.value);display();};
  $('toggle').onclick=()=>{$('arm').value=s.arm==='three'?'spread':'three';launch();};
  $('download').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='meeting-'+s.level+'-'+s.arm+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  for(const k of ['level','arm']){
    if([...$(k).options].some(o=>o.value===query.get(k))) $(k).value=query.get(k);
  }
  launch();
  return ()=>{auto.stop();worker.terminate();};
}

export function mount(root, options = {}) {
  return mountPage(root, {className: 'meeting', markup, start: () => start(options)});
}
