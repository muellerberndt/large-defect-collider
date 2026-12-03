import {dataDirectory} from './asset-directory.js';
import {screenPoint,replayWindow} from './replay-data.js';
import {wiringWindow} from './wiring-data.js';
import {withholdFormation} from './archived-repair.js';
import {measureEnclosure,drawEnclosure,fixedShellJournals} from './enclosing-current.js';

const el=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat('en-US');
const q=new URLSearchParams(location.search);
const data=dataDirectory(q.get('dataBase'));
if(!data.pathname.endsWith('/'))data.pathname+='/';
let archive, trials, pairs, rims, fixed, kernel, board='l202', sample, caseKey, cut=1, observer, wiring, request, timer,fixedReadings;
let lookup,custom,customRows;
const names={
  two_replacements:'One archived repair → two replacement repairs',
  two_archived_one_replacement:'Two archived repairs → one replacement repair',
  closed_rematch:'Changed pairing, identical settled readings',
  quiet_work_difference:'One omitted repair, two work meters',
  longest_history:'Longest sequence of changed comparisons'
};
const pairNames={
  activated_contact:'Two holds activate their quiet contact',
  interacting_quiet_contact:'Quiet contact with downstream work interaction',
  bond_only_interaction:'Only the bond meter records an interaction',
  additive_comparison:'Independent work responses',
  boundary_contact:'Meeting near the reporting boundary'
};
const rimNames={
  two_rims_follow:'Two separate rims follow one sign',
  one_rim_follows:'One rim follows a moving sign',
  compensated_birth:'A rim enclosing both signs reads zero',
  rematched_closure:'The two signed contrasts close',
  longest_signed_route:'Longest signed route',
  boundary_read:'Rim reading near the reporting boundary'
};
const fixedNames={
  identical_remote_motion:'Interior motion, identical remote journals',
  identical_remote_work:'Changed repair work, identical remote journals',
  quiet_shell_distinguishes:'Quiet words distinguish the preparations',
  visible_crossing:'A signed current crosses a fixed rim'
};
function words(n){return fmt.format(n);}
function signed(n){return (n>0?'+':'')+n;}
function asset(name){return new URL(name,data);}
function make(name,text,className) {
  const node=document.createElement(name);
  if(text!=null)node.textContent=text;
  if(className)node.className=className;
  return node;
}
function replayURL(params,hash='') {
  const u=new URL('./',location.href);
  u.searchParams.set('board',board);
  for(const [key,value] of Object.entries(params))if(value!=null)u.searchParams.set(key,String(value));
  if(q.has('dataBase'))u.searchParams.set('dataBase',data.href);
  u.hash=hash;
  return u.href;
}
function linked(label,params,hash='') {
  const node=make('a',label);
  node.href=replayURL(params,hash);
  return node;
}
function tableRow(tbody,values) {
  const r=make('tr');
  for(const value of values) {
    const td=make('td');
    if(value instanceof Node)td.append(value);else td.textContent=value;
    r.append(td);
  }
  tbody.append(r);
}
function metrics(id,values) {
  const items=values.map(([value,label])=>{
    const item=make('div',null,'metric');item.append(make('b',value),make('span',label));return item;
  });
  el(id).replaceChildren(...items);
}
async function loadJSON(src) {
  const response=await fetch(src);
  if(!response.ok)throw new Error('Measurement asset unavailable ('+response.status+').');
  return response.json();
}
function verifyCase(c) {
  const changed=new Map();
  for(const e of c.events) {
    const [a,b]=e.native_receipts;
    const x=a&3,y=(a>>2)&3;
    if(b!==((a&0xf0)|(x<<2)|y))throw new Error('The two native contact receipts disagree.');
    const cx=changed.get(e.a)??x,cy=changed.get(e.b)??y;
    const native=kernel.native_service_kind(x,y,1),held=e.control_service==='withheld';
    if(native!==1+(a>>4)||cx!==e.control_incoming[0]||cy!==e.control_incoming[1])
      throw new Error('Control inputs differ from the reconstructed native gateway history.');
    const kind=held?'withheld':kernel.native_service_kind(cx,cy,1)===2?'strict':'quiet';
    if(kind!==e.control_service)throw new Error('Native Rust guard differs from the published control.');
    for(const [side,station] of [e.a,e.b].entries()) {
      const ordinary=kernel.native_service_after(x,y,1,side);
      const alternate=held?[cx,cy][side]:kernel.native_service_after(cx,cy,1,side);
      if(alternate!==e.control_outgoing[side])throw new Error('Control readout differs from the shared WebAssembly kernel.');
      if(ordinary===alternate)changed.delete(station);else changed.set(station,alternate);
    }
  }
  if(changed.size!==c.settled_observers.length||c.settled_observers.some(p=>changed.get(p.station)!==p.withheld))
    throw new Error('Changed final observer readings are incomplete.');
}
function rankChart(rows) {
  const host=el('rank-chart');
  const ns='http://www.w3.org/2000/svg';
  const node=(tag,attrs)=>{
    const n=document.createElementNS(ns,tag);for(const [key,value]of Object.entries(attrs))n.setAttribute(key,value);return n;
  };
  const max=Math.max(...rows.flatMap(r=>[r.formed_seams,r.later_endpoint_readings]));
  const width=700,height=170,left=48,bottom=133,right=680,span=right-left;
  const top=12;
  const x=rank=>left+span*(rank-1)/(rows.at(-1).rank-1);
  const y=count=>bottom-(bottom-top)*count/max;
  const svg=node('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':'Counts of formations and later endpoint readings by dependency rank'});
  const text=(s,xx,yy,fill,anchor='start')=>{
    const t=node('text',{x:xx,y:yy,fill,'font-size':11,'font-family':'monospace','text-anchor':anchor});t.textContent=s;svg.append(t);
  };
  for(const val of [0,Math.round(max/2),max]) {
    svg.append(node('line',{x1:left,x2:right,y1:y(val),y2:y(val),stroke:'#213c29'}));
    text(words(val),left-6,y(val)+4,'#9baaa0','end');
  }
  for(const rank of [1,20,40,60,rows.at(-1).rank])text(String(rank),x(rank),153,'#88a490','middle');
  for(const [field,color] of [['formed_seams','#63ed9a'],['later_endpoint_readings','#ffd48e']]) {
    svg.append(node('polyline',{points:rows.map(r=>x(r.rank)+','+y(r[field])).join(' '),fill:'none',stroke:color,'stroke-width':2}));
  }
  const marker=node('line',{id:'rank-marker',y1:top,y2:bottom,stroke:'#c4d5c8','stroke-dasharray':'2 2'});svg.append(marker);
  svg.addEventListener('pointerdown',e=>{
    const point=svg.createSVGPoint();point.x=e.clientX;point.y=e.clientY;
    const loc=point.matrixTransform(svg.getScreenCTM().inverse());
    el('rank').value=String(Math.max(1,Math.min(rows.at(-1).rank,Math.round((loc.x-left)*(rows.at(-1).rank-1)/span+1))));
    updateRank();
  });
  host.replaceChildren(svg);
  el('rank').max=rows.at(-1).rank;
  const updateRank=()=>{
    const rank=Math.min(rows.at(-1).rank,Math.max(1,Number(el('rank').value)));
    const row=rows.find(r=>r.rank===rank);
    marker.setAttribute('x1',x(rank));marker.setAttribute('x2',x(rank));
    el('rank-reading').textContent=words(row?.formed_seams??0)+' strict formations (green) · '+words(row?.later_endpoint_readings??0)+' later endpoint readings (amber)';
  };
  el('rank').oninput=updateRank;updateRank();
}
function findings() {
  const a=archive.boards[board],t=trials.boards[board],s=t.complete,c=a.census;
  metrics('coverage',[[words(c.footprints),'complete footprints'],[words(c.seams),'forming seams'],[words(a.ordinary_service.complete.quiet_appointments),'later endpoint readings'],[words(c.additional_reporting_stations),'additional station rows']]);
  el('trial-coverage').textContent=words(s.closed)+' complete-seam comparisons reached settlement. '+words(s.censored)+' had unresolved exterior dependence. Another '+words(t.supplemental.closed)+' distinct births were reconstructed from the additional station rows.';
  const w=el('work-table');w.replaceChildren();
  for(const v of s.changed_work_and_settlement)tableRow(w,[signed(v.site_gaps),signed(v.bond_half_gaps),words(v.settled_changes),words(v.histories)]);
  el('work-finding').textContent=words(s.site_work_delta_gaps['1']||0)+' comparisons paid one additional site gap. The same comparisons left the whole-schedule bond payout unchanged. A gap is a unit of its specified apparatus.';
  const pair=pairs.boards[board],p=pair.all;
  metrics('pair-metrics',[[words(p.closed),'four-arm comparisons'],[words(p.single_a_contact_strict+p.single_b_contact_strict),'strict contacts across both single-hold arms'],[words(p.joint_contact_strict),'strict contacts after both holds'],[words(p.either_work_nonlinear),'meetings with a work interaction']]);
  const rel=el('pair-relations');rel.replaceChildren();
  for(const [group,label] of [['same','Same footprint'],['different','Different footprints'],['incomplete','Boundary coverage']]) {
    const m=pair.by_footprint_relation[group];
    tableRow(rel,[label,words(m.closed),words(m.joint_contact_strict),words(m.site_nonlinear),words(m.bond_nonlinear)]);
  }
  el('pair-audit').textContent=words(p.closed)+' comparisons reached identifiable settlement; '+words(p.censored)+' encountered unresolved exterior dependence. '+words(pair.oracle.full_forward_arms)+' independent full-schedule patch replays reproduced all selected inputs, native contact readings and net work.';
  el('pair-links').replaceChildren();
  for(const key of Object.keys(pairNames))if(pair.cases[key]){
    const a=make('a',pairNames[key]);const u=new URL(location.href);
    u.searchParams.set('board',board);u.searchParams.set('case','enc:'+key);u.searchParams.set('cut','1');u.searchParams.set('arm','2');u.hash='trial-title';a.href=u;
    a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();el('pair-arm').value='2';showCase('enc:'+key).then(()=>el('trial-title').scrollIntoView({block:'start'})).catch(fail);};
    el('pair-links').append(a);
  }
  const rim=rims.boards[board],rc=rim.complete;
  metrics('rim-metrics',[[words(rc.histories_with_motion),'complete preparations with a signed hop'],[words(rc.histories_with_two_rim_motion),'preparations with two rims following a sign'],[words(rc.totals.hops_witnessed_both_radii),'hops independently read on both rims'],[words(rc.totals.complete_rim_readings),'complete rim readings']]);
  el('rim-audit').textContent=words(rc.closed)+' complete-seam controls and '+words(rim.supplemental.closed)+' additional birth controls were checked. '+words(rc.totals.incomplete_rim_attempts+rim.supplemental.totals.incomplete_rim_attempts)+' rim readings lacked full archived geometry. '+words(rim.dense_forward_verifications)+' independent dense-patch comparisons reproduced the two absolute rim readings and the local load difference at every selected current-changing rank.';
  el('rim-links').replaceChildren();
  for(const key of Object.keys(rimNames))if(rim.cases[key]){
    const a=make('a',rimNames[key]);const u=new URL(location.href);
    u.searchParams.set('board',board);u.searchParams.set('case','rim:'+key);u.searchParams.delete('cut');u.searchParams.delete('arm');u.hash='enclosing-current';a.href=u;
    a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();showCase('rim:'+key,null).then(()=>el('rim-heading').scrollIntoView({block:'start'})).catch(fail);};
    el('rim-links').append(a);
  }
  const f=fixed.boards[board],fc=f.complete;
  metrics('fixed-metrics',[[words(fc.all_three_domains_complete),'complete preparations with all three fixed shells'],[words(fc.identical_radius_two_and_three_shell_journals),'identical full radius-two and radius-three journals'],[words(fc.identical_remote_shells_with_interior_motion),'unseen interior motions'],[words(fc.identical_remote_shells_with_changed_site_gain),'distinct site payouts with identical remote journals']]);
  el('fixed-links').replaceChildren();
  for(const key of Object.keys(fixedNames))if(f.cases[key]){
    const a=make('a',fixedNames[key]);const u=new URL(location.href);
    u.searchParams.set('board',board);u.searchParams.set('case','fixed:'+key);u.searchParams.delete('cut');u.searchParams.delete('arm');u.hash='fixed-aperture';a.href=u;
    a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();showCase('fixed:'+key,null).then(()=>el('fixed-heading').scrollIntoView({block:'start'})).catch(fail);};
    el('fixed-links').append(a);
  }
  const en=el('entropy-table');en.replaceChildren();
  for(const v of s.settled_histogram_response)tableRow(en,[v.delta_load_counts.map(signed).join(' / '),v.entropy_delta_bits_per_station.toExponential(5),words(v.histories)]);
  rankChart(a.rank_occupancy);
  const routes=el('route-table');routes.replaceChildren();
  for(const [name,label] of [['contact_before_birth','Before formation'],['contact_after_birth','After formation'],['no_primary_service','No primary contact']]) {
    const result=a.routes.complete[name];
    if(!result)continue;
    const c=a.examples[name+'_lower'];
    tableRow(routes,[label,words(result.acquisitions),words(result.lower_z||0),words(result.upper_z||0),
                     c?linked('Read from receiver',{id:c.component,source:c.source,observer:'receiver',stage:'delivery'}):'—']);
  }
  const e=a.encounters;
  el('encounter-reading').textContent=words(e.unique_services)+' quiet mutual appointments joined endpoints of independent strict births. Both participating observers retained matching service ranks and reversed load order. These native contacts left their sharp loads single.';
  el('encounter-links').replaceChildren();
  for(const [key,label] of [['same','Same footprint'],['different','Different footprints'],['incomplete','Boundary case']]) {
    const example=e.examples[key];if(example)el('encounter-links').append(linked(label+' · '+words(e.by_kind[key]),{encounter:example.index},'collisions'));
  }
  const precision=Object.keys(a.charge_twins).sort((x,y)=>{
    const ranked=['three_rows_and_command_counts','all_three_station_rows','both_forming_station_rows','shape_work_and_appointment_counts'];return ranked.indexOf(x)-ranked.indexOf(y);
  })[0];
  const twins=a.charge_twins[precision];
  const matched=precision==='both_forming_station_rows'?'The source and partner each have an identical nine-byte primary port summary in the two examples, including the three gateway ranks and receipt words. ':
                precision?.includes('three')?'All three stations’ primary port summaries agree. ':'';
  el('twin-reading').textContent=twins?matched+'Footprint class, forming rank, signed repair, bond work, counts of later appointments, booked gateway slots and analyzer axes also agree. The two receiving stations recorded opposite corrected Z outcomes. These comparisons do not fix unmeasured details of the two preparations.':'This archive supplied no matched pair under the registered comparisons.';
  el('twin-links').replaceChildren();
  if(twins)for(const c of [twins.first,twins.second])el('twin-links').append(linked('Footprint '+c.component+' · Z '+c.corrected_z,{id:c.component,source:c.source,observer:'receiver',stage:'delivery'}));
  const audit=el('audit');audit.replaceChildren(make('p',a.domain),make('p',words(c.faces_reconstructed)+' signed face readings were recovered by adding seam contributions. '+words(c.missing_z_footprints)+' footprints have no linked third-observer Z outcome. Each endpoint-load entropy change is −ln(2) nats on its specified before/after sampling rule. Across later quiet endpoint comparisons the facing load has '+a.ordinary_service.complete.peer_load_entropy_bits.toFixed(5)+' bits of empirical entropy.'),make('p',words(t.oracle.reporting_endpoint_receipts)+' original endpoint receipts on all reporting stations were independently replayed from their starting loads. '+words(t.oracle.independent_full_patch_replays)+' full forward patch comparisons reproduced the sparse intervention results. The event and trial digests bind the reconstructed records.'));
  for(const [label,value]of [['Census inputs',archive.input_sha256],['Primary event stream',a.event_stream_sha256],['Every seed and result',t.all_seed_result_sha256]]) {
    const p=make('p',label+' · ','caption');const code=make('code',value);code.style.overflowWrap='anywhere';p.append(code);audit.append(p);
  }
}
function pause() {clearInterval(timer);timer=null;el('play').textContent='Play';}
function stageEvent() {return cut>0&&cut<=sample.events.length?sample.events[cut-1]:null;}
function plottedNodes() {
  if(wiring?.nodes?.length)return wiring.nodes;
  return [...new Set(sample.events.flatMap(e=>[e.a,e.b]))].map(key=>screenPoint(board,key));
}
function drawPlot(canvas,control) {
  if(!sample)return;
  const rect=canvas.getBoundingClientRect();
  if(rect.width<2||rect.height<2)return;
  const scale=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(rect.width*scale);canvas.height=Math.round(rect.height*scale);
  const ctx=canvas.getContext('2d');ctx.setTransform(scale,0,0,scale,0,0);
  ctx.fillStyle='#020703';ctx.fillRect(0,0,rect.width,rect.height);
  const nodes=plottedNodes(),tagged=new Set(sample.events.flatMap(e=>[e.a,e.b]));
  const positions=new Map(nodes.map(n=>[n.offset,[n.x+.5*n.y,.8660254*n.y]]));
  const focal=[...tagged].map(k=>positions.get(k)).filter(Boolean);
  const ux=focal.map(p=>p[0]),vy=focal.map(p=>p[1]);
  const xmin=Math.min(...ux)-2.3,xmax=Math.max(...ux)+2.3,ymin=Math.min(...vy)-2.3,ymax=Math.max(...vy)+2.3;
  const zoom=Math.min((rect.width-16)/(xmax-xmin),(rect.height-14)/(ymax-ymin));
  const project=id=>{
    const p=positions.get(id);return p?[(p[0]-(xmax+xmin)/2)*zoom+rect.width/2,rect.height/2-(p[1]-(ymax+ymin)/2)*zoom]:null;
  };
  const rank=cut===0?sample.formation_rank-1:cut>sample.events.length?Infinity:stageEvent().rank;
  const key=(a,b)=>Math.min(a,b)+'/'+Math.max(a,b);
  const active=new Map();
  for(const e of (wiring?.edges||[]))if(e.mutual&&e.service_rank<=rank&&e.receipt_a!=null&&(e.receipt_a>>4)===1)active.set(key(e.a,e.b),true);
  for(let i=0;i<sample.events.length;i++) {
    const e=sample.events[i];
    if(i>=cut) {if(e.rank===rank)active.set(key(e.a,e.b),false);continue;}
    active.set(key(e.a,e.b),control?e.control_service==='strict':(e.native_receipts[0]>>4)===1);
  }
  function segment(a,b,color,width) {
    const p=project(a),q=project(b);if(!p||!q)return;
    ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  const edges=wiring?.edges??sample.events.map(e=>({a:e.a,b:e.b,mutual:true}));
  for(const e of edges)segment(e.a,e.b,e.mutual?'#2c5337':'#182c20',1);
  for(const e of edges)if(active.get(key(e.a,e.b)))segment(e.a,e.b,'#87f29c',3);
  const current=stageEvent();if(current) {
    ctx.setLineDash([3,4]);segment(current.a,current.b,'#ffcf81',3);ctx.setLineDash([]);
  }
  for(const n of nodes) {
    const p=project(n.offset);if(!p)continue;
    const selected=n.offset===observer, important=tagged.has(n.offset);
    ctx.beginPath();ctx.arc(...p,important?3.8:2.2,0,2*Math.PI);
    ctx.fillStyle=important?'#a2dcae':'#416a4d';ctx.fill();
    if(selected){ctx.beginPath();ctx.arc(...p,8,0,2*Math.PI);ctx.strokeStyle='#ffcf81';ctx.lineWidth=1.5;ctx.stroke();}
  }
}
function stationSelect(value) {
  observer=Number(value);el('station').value=String(observer);step(false);
}
function currentRanks() {
  return [...new Set(sample.events.filter(e=>(e.native_receipts[0]>>4===1)!==(e.control_service==='strict')).map(e=>e.rank))];
}
function cutAtRank(rank) {return sample.events.filter(e=>e.rank<=rank).length;}
function shownRank(){return cut===0?sample.formation_rank-1:(stageEvent()?.rank??sample.events.at(-1).rank);}
function renderRims() {
  if(!sample)return;
  const tb=el('rim-table');tb.replaceChildren();
  const canvas=el('rim-plot');
  if(!wiring||caseKey.startsWith('enc:')){
    const g=canvas.getContext('2d');g.fillStyle='#020703';g.fillRect(0,0,canvas.width,canvas.height);
    el('rim-readout').textContent=caseKey.startsWith('enc:')?'Select one forming write to isolate its +1 and −1 contrast.':'Loading local native rim reporters…';
    el('prior-rim').disabled=el('next-rim').disabled=true;return;
  }
  const rank=shownRank(),polarity=Number(el('polarity').value),radius=Number(el('radius').value);
  const mr=measureEnclosure(wiring,sample.events,rank),ranks=currentRanks(),at=mr.endpoints.find(e=>e.sign===polarity);
  const previous=ranks.filter(r=>r<rank).at(-1),next=ranks.find(r=>r>rank);
  el('prior-rim').disabled=previous==null;el('next-rim').disabled=next==null;
  el('prior-rim').onclick=()=>{pause();cut=cutAtRank(previous);step();};
  el('next-rim').onclick=()=>{pause();cut=cutAtRank(next);step();};
  const route=[];
  for(const r of ranks.filter(r=>r<=rank)) {
    const end=measureEnclosure(wiring,sample.events,r).endpoints.find(e=>e.sign===polarity);
    if(end&&route.at(-1)!==end.station)route.push(end.station);
  }
  let active=null,caption='Rank '+rank+'. ';
  if(at){
    const other=mr.endpoints.find(e=>e.sign===-polarity);
    caption+=(polarity>0?'+1 excess':'−1 deficit')+' at '+at.station+(other?' · compensator at '+other.station:'')+'. ';
    for(const r of [1,2]){
      const reading=mr.readRim(at.station,r);
      if(r===radius)active=reading;
      tableRow(tb,reading.complete?[r,signed(reading.baseline),signed(reading.controlled),signed(reading.local)]:[r,'Incomplete rim','—','—']);
    }
    caption+=active?.complete?(active.local===0?'This enclosing rim contains both signs.':'This enclosing rim detects the selected sign on its own.'):'The full rim extends beyond the displayed chart.';
  }else caption+=cut===0?'The two arms have the same sealed starting loads.':'Every tagged sharp home reading agrees across arms.';
  const recorded=sample.rimReference?.cuts.find(c=>c.rank===rank);
  if(recorded&&at){
    const checked=recorded.rims.find(r=>r.center===at.station&&r.radius===radius);
    if(!checked||checked.complete!==active.complete||(checked.complete&&(checked.baseline_inward!==active.baseline||checked.control_inward!==active.controlled||checked.enclosed_load_difference!==active.local)))throw Error('Browser enclosure differs from the independently replayed rim journal.');
  }
  el('rim-readout').textContent=caption;
  drawEnclosure(canvas,mr,at?.station,active,route.length?route:[sample.source,sample.partner]);
}
function showFixed() {
  const t=el('fixed-journal');t.replaceChildren();el('fixed-interior').textContent='';el('fixed-work').textContent='';
  if(!fixedReadings){el('fixed-reading').textContent=caseKey?.startsWith('enc:')?'Select a single formation to inspect its fixed reporter shells.':'Loading fixed native shell journals…';el('fixed-station').replaceChildren();return;}
  const radius=Number(el('fixed-radius').value),r=fixedReadings[radius-1],old=el('fixed-station').value;
  const list=r.journal[0].map(p=>p[0]);el('fixed-station').replaceChildren(...list.map(p=>new Option(String(p),String(p))));
  const diff=r.journal[0].findIndex((row,i)=>JSON.stringify(row)!==JSON.stringify(r.journal[1][i]));
  const which=list.includes(Number(old))?list.indexOf(Number(old)):Math.max(0,diff);
  el('fixed-station').value=String(list[which]);
  const a=r.journal[0][which],b=r.journal[1][which];
  if(!r.shellComplete||!a||!b){el('fixed-reading').textContent='The displayed native chart has incomplete coverage of this shell.';return;}
  el('fixed-reading').textContent=words(r.changedShell)+' of '+words(list.length)+' complete reporter journals differ at fixed radius '+radius+'. '+words(r.changedCrossings)+' crossing-gateway records differ. Reporter '+a[0]+' started with sharp load '+a[2]+' in both arms and settled at '+a[3]+' / '+b[3]+'.';
  const word=w=>w?'Rank '+w[0]+' · '+['held','quiet','strict'][w[1]]+' · own '+w[2]+', facing '+w[3]:'No enrolled appointment';
  for(let s=0;s<3;s++)tableRow(t,[s,a[4][s]??'Exterior',word(a[5][s]),word(b[5][s])]);
  el('fixed-interior').textContent=r.inside.length?'Different settled home readings inside this fixed shell (archived → held) · '+r.inside.map(p=>p.station+' ('+p.archived+' → '+p.withheld+')').join(', ')+'.':'All settled home readings inside this shell agree across arms.';
  const m=sample.readings;
  el('fixed-work').textContent='Across the matched schedule, held minus archived site work was '+signed(m.added_strict-m.removed_strict)+' gaps and bond work was '+signed(m.bond_work_delta_half_gaps)+' half-gaps.';
}
function oneArm(title,text){const p=make('p');p.append(make('strong',title),document.createTextNode(text));return p;}
function step(updateURL=true) {
  const e=stageEvent(),r=sample.readings;
  el('cut').value=cut;el('step-label').textContent=cut===0?'Before the selected formation':e?'Rank '+e.rank+' · changed appointment '+cut+' / '+sample.events.length:'Primary settlement';
  el('back').disabled=cut===0;el('forward').disabled=cut===sample.events.length+1;
  const block=el('journal');block.replaceChildren();
  if(cut===0) {
    block.append(oneArm('Archived schedule','The original sharp loads and agreed appointments are prepared.'),oneArm('Withheld write','The same initial seals and mutual enrollments are prepared.'));
  } else if(e) {
    const side=e.a===observer?0:e.b===observer?1:-1;
    if(side===-1)block.append(oneArm('Archived schedule','This observer has no local reading at the highlighted appointment.'),oneArm('Withheld write','This observer has no local reading at the highlighted appointment.'));
    else {
      const b=e.native_receipts[side],slot=side===0?e.slot_a:e.slot_b;
      const base=(b>>4)===1?'strict repair':'quiet contact';
      const own=e.control_incoming[side],other=e.control_incoming[1-side];
      const alt=e.control_service==='withheld'?'The scheduled write was withheld. Both incoming loads were retained.':
        (e.control_service==='strict'?'Strict repair':'Quiet contact')+'. My outgoing load was '+e.control_outgoing[side]+'.';
      block.append(oneArm('Archived · gateway '+slot,'Native byte '+b+'. My incoming load was '+(b&3)+', the facing load '+((b>>2)&3)+'. The gateway recorded a '+base+'.'),
                   oneArm('Comparison · gateway '+slot,'My incoming load was '+own+', the facing load '+other+'. '+alt));
    }
  } else {
    const f=sample.settled_observers.find(x=>x.station===observer);
    block.append(oneArm('Archived settlement',f?'My final sharp home reading was '+f.archived+'.':'My final sharp home reading agrees across the two arms.'),
                 oneArm('Comparison settlement',f?'My final sharp home reading was '+f.withheld+'.':'My final sharp home reading agrees across the two arms.'));
  }
  drawPlot(el('archived-plot'),false);drawPlot(el('intervention-plot'),true);
  renderRims();
  if(updateURL) {
    const u=new URL(location.href);u.searchParams.set('board',board);u.searchParams.set('case',caseKey);u.searchParams.set('cut',cut);
    if(caseKey.startsWith('enc:'))u.searchParams.set('arm',el('pair-arm').value);else u.searchParams.delete('arm');
    for(const key of ['id','station','source'])u.searchParams.delete(key);
    if(caseKey==='custom'){
      u.searchParams.set(el('custom-kind').value==='component_id'?'id':'station',el('custom-record').value);
      u.searchParams.set('source',sample.source);
    }
    history.replaceState(null,'',u);
  }
}
async function showCase(key,initial=1) {
  pause();request?.abort();request=new AbortController();
  const signal=request.signal;
  caseKey=key;
  el('wire-status').textContent='Loading the selected native formation…';
  sample=null;wiring=null;fixedReadings=null;showFixed();
  for(const item of ['play','back','forward','cut','prior-rim','next-rim','station','focus-current'])el(item).disabled=true;
  const isPair=key.startsWith('enc:'),isRim=key.startsWith('rim:'),isFixed=key.startsWith('fixed:');
  el('arm-choice').hidden=!isPair;
  if(isPair) {
    const pair=pairs.boards[board].cases[key.slice(4)];
    const arm=Number(el('pair-arm').value),record=pair.arms[arm];
    const side=arm===1?'b':arm===0?'a':pair.rank_a<=pair.rank_b?'a':'b';
    sample={...record,source:pair['offset_'+side],partner:pair['partner_'+side],formation_rank:pair['rank_'+side],component:pair['component_'+side]};
    const r=record.readings,base='a quiet comparison of two singles';
    const contact=r.contact_kind===2?'a strict repair':'a quiet contact';
    const held=arm===2?'A and B':arm===1?'B':'A';
    el('control-title').textContent='Hold formation '+held;
    el('case-description').textContent='Meeting '+(pair.encounter_index+1)+' · rank '+pair.contact_rank+'. The archived gateway recorded '+base+'. Holding '+held+' supplied loads '+r.contact_incoming_a+' and '+r.contact_incoming_b+' and yielded '+contact+'. Across all four arms the site interaction was '+signed(pair.site_interaction_gaps)+' gaps and the bond interaction '+signed(pair.bond_interaction_half_gaps)+' half-gaps.';
    el('seed-link').textContent='Open the original two-birth encounter';
    el('seed-link').href=replayURL({encounter:pair.encounter_index},'collisions');
  } else {
    if(isRim||isFixed){
      const r=isRim?rims.boards[board].cases[key.slice(4)]:fixed.boards[board].cases[key.slice(6)];
      const fresh=await withholdFormation(board,{source_offset:r.source,partner_offset:r.partner,formation_rank:r.formation_rank},kernel,{base:asset('native-wiring/'),signal});
      if(signal.aborted)return;
      sample={...fresh,component:r.component??null,station:r.station??null,rimReference:isRim?r:null,fixedReference:isFixed?r:null};
      if(initial==null){
        let goal=r.cuts.at(-1)?.rank;
        if(key==='rim:two_rims_follow'||key==='rim:one_rim_follows'){
          for(let j=1;j<r.cuts.length;j++){
            const prev=r.cuts[j-1],now=r.cuts[j];
            const level=key==='rim:two_rims_follow'?2:1;
            const pole=['positive','negative'].find(p=>prev[p]!=null&&now[p]!=null&&prev[p]!==now[p]&&
              [prev,now].every(c=>[1,level].every(radius=>c.rims.some(v=>v.center===c[p]&&v.radius===radius&&v.complete&&v.enclosed_load_difference!==0))));
            if(pole){goal=now.rank;el('polarity').value=pole==='positive'?'1':'-1';el('radius').value=String(level);break;}
          }
        }
        initial=goal==null?1:cutAtRank(goal);
      }
    }else sample=key==='custom'?custom:trials.boards[board].cases[key];
    el('control-title').textContent='One write withheld';
    const label=sample.component==null?'Additional station '+sample.station:'Footprint '+sample.component;
    el('case-description').textContent=label+' · source '+sample.source+' · partner '+sample.partner+' · forming rank '+sample.formation_rank+'.';
    el('seed-link').textContent='Open the recorded formation';
    el('seed-link').href=replayURL({id:sample.component,station:sample.station,source:sample.source,observer:'source',stage:'formation'});
  }
  verifyCase(sample);
  wiring=null;cut=Math.min(sample.events.length+1,Math.max(0,initial));observer=stageEvent()?.a??sample.source;
  el('trial').value=key;
  el('station').replaceChildren(...[...new Set(sample.events.flatMap(e=>[e.a,e.b]))].map(n=>new Option(String(n),String(n))));
  el('station').disabled=el('play').disabled=el('cut').disabled=el('focus-current').disabled=false;
  el('station').value=String(observer);el('cut').max=sample.events.length+1;
  const r=sample.readings;
  metrics('meters',[[words(r.changed_appointments),'changed appointments'],[signed(r.added_strict-r.removed_strict)+' gaps','site gain difference'],[signed(r.bond_work_delta_half_gaps)+' half-gaps','bond gain difference'],[words(r.changed_settled_observers),'changed settled readings']]);
  el('wire-status').textContent='Loading neighboring archived gateways…';step();
  const points=sample.events.flatMap(e=>[screenPoint(board,e.a),screenPoint(board,e.b)]);
  const xx=points.map(p=>p.x),yy=points.map(p=>p.y);
  const bounds={min_x:Math.min(...xx)-9,max_x:Math.max(...xx)+9,min_y:Math.min(...yy)-9,max_y:Math.max(...yy)+9};
  try {
    const native=await wiringWindow({board,center:screenPoint(board,sample.source),bounds,radius:12},{base:asset('native-wiring/'),signal});
    if(signal.aborted)return;
    const observed=new Map(native.edges.map(e=>[Math.min(e.a,e.b)+'/'+Math.max(e.a,e.b),e]));
    for(const event of sample.events) {
      const w=observed.get(Math.min(event.a,event.b)+'/'+Math.max(event.a,event.b));
      if(!w||w.service_rank!==event.rank||(w.a===event.a?w.receipt_a:w.receipt_b)!==event.native_receipts[0])throw Error('Archived case disagrees with the current native wiring release.');
    }
    wiring=native;
    if(!isPair){
      fixedReadings=fixedShellJournals(wiring,sample);
      if(isFixed)for(let j=0;j<3;j++){
        const live=fixedReadings[j],stored=sample.fixedReference.fixed_apertures[j];
        if(JSON.stringify(live.journal)!==JSON.stringify(stored.shell_records)||JSON.stringify(live.crossing)!==JSON.stringify(stored.crossing_records))throw Error('Browser shell journals disagree with the full forward finite preparation.');
      }
    }
    showFixed();el('wire-status').textContent='Displayed links use the archived native gateway chart. Both arms were checked with the collider’s shared Rust service rule.';step(false);
  }catch(err){if(!signal.aborted)el('wire-status').textContent='Only the stored case gateways could be drawn. '+err.message;}
}
function selectBoard(value,initial=false) {
  lookup?.abort();custom=null;customRows=null;el('custom-source-picker').hidden=true;el('custom-status').textContent='';
  board=value;el('board').value=value;
  const index=new URL('campaign-index.html',location.href);index.searchParams.set('board',board);if(q.has('dataBase'))index.searchParams.set('dataBase',data.href);el('index-nav').href=index;
  const single=make('optgroup');single.label='Withhold one formation';
  const options=Object.keys(names).filter(key=>trials.boards[board].cases[key]);
  single.append(...options.map(key=>new Option(names[key],key)));
  const group=make('optgroup');group.label='At a two-formation meeting';
  for(const key of Object.keys(pairNames))if(pairs.boards[board].cases[key]){
    options.push('enc:'+key);group.append(new Option(pairNames[key],'enc:'+key));
  }
  const rimGroup=make('optgroup');rimGroup.label='Enclosing signed currents';
  for(const key of Object.keys(rimNames))if(rims.boards[board].cases[key]){options.push('rim:'+key);rimGroup.append(new Option(rimNames[key],'rim:'+key));}
  const fixedGroup=make('optgroup');fixedGroup.label='Fixed native observer shells';
  for(const key of Object.keys(fixedNames))if(fixed.boards[board].cases[key]){options.push('fixed:'+key);fixedGroup.append(new Option(fixedNames[key],'fixed:'+key));}
  el('trial').replaceChildren(single,group,rimGroup,fixedGroup);el('trial').disabled=false;
  el('pair-arm').value=initial&&['0','1','2'].includes(q.get('arm'))?q.get('arm'):'2';
  const key=initial&&options.includes(q.get('case'))?q.get('case'):options[0];
  const cut=initial&&/^\d+$/.test(q.get('cut')||'')?Number(q.get('cut')):key.startsWith('rim:')||key.startsWith('fixed:')?null:1;
  findings();
  if(initial&&q.get('case')==='custom'&&(q.has('id')||q.has('station'))){
    const kind=q.has('id')?'component_id':'station_offset';
    el('custom-kind').value=kind;el('custom-record').value=q.get(q.has('id')?'id':'station');
    el('custom-panel').open=true;runCustom(q.get('source'),cut).catch(error=>{fail(error);showCase(options[0]).catch(fail);});
  }else showCase(key,cut).catch(fail);
}
async function runCustom(requested,initial=1,reuse=false) {
  lookup?.abort();const task=new AbortController();lookup=task;
  const signal=task.signal;
  const kind=el('custom-kind').value,id=Number(el('custom-record').value);
  if(!Number.isSafeInteger(id)||id<0)throw Error('Enter the integer identifier printed in the catalogue.');
  el('custom-status').textContent='Locating the recorded birth and comparing every affected gateway…';
  try {
    if(!reuse){
      const window=await replayWindow({board,[kind]:id,radius:6,limit:250},{base:asset('screen-replay/'),signal});
      if(signal.aborted)return;
      const found=kind==='component_id'?window.rows.filter(row=>row.component_id===id):
        window.rows.filter(row=>row.station_offset===id||row.seams.some(s=>[s.source_offset,s.partner_offset,s.receiver_offset].includes(id)));
      customRows=new Map();
      for(const row of found)for(const seam of row.seams){
        if(kind==='station_offset'&&row.station_offset!==id&&![seam.source_offset,seam.partner_offset,seam.receiver_offset].includes(id))continue;
        if(!customRows.has(seam.source_offset))customRows.set(seam.source_offset,{row,seam});
      }
      if(!customRows.size)throw Error('No catalogued strict formation uses this selected record.');
      el('custom-source').replaceChildren(...[...customRows.keys()].map(n=>new Option(String(n),String(n))));
    }
    if(!customRows?.size)throw Error('Locate the catalogue record before choosing its forming source.');
    const source=requested==null?[...customRows.keys()][0]:Number(requested);
    const entry=customRows.get(source);
    if(!entry)throw Error('The requested source is absent from this catalogue record.');
    el('custom-source').value=String(source);el('custom-source-picker').hidden=customRows.size<2;
    const c=await withholdFormation(board,entry.seam,kernel,{base:asset('native-wiring/'),signal});
    if(signal.aborted)return;
    custom={...c,component:entry.row.component_id,station:entry.row.station_offset};
    if(!el('trial').querySelector('option[value="custom"]'))el('trial').add(new Option('Selected catalogue formation','custom'));
    el('custom-status').textContent='The browser reconstructed '+words(c.events.length)+' changed appointments through settlement'+(c.readings.touched_halo?' using the recorded halo.':'.');
    await showCase('custom',initial);
  }catch(error){if(!signal.aborted){el('custom-status').textContent=error.message;throw error;}}
}
function fail(error){pause();el('status').textContent=error.message;el('status').dataset.error='true';}
function advance(direction) {
  cut=Math.max(0,Math.min(sample.events.length+1,cut+direction));
  const current=stageEvent();if(current){observer=current.a;el('station').value=String(observer);}
  step();if(cut===sample.events.length+1)pause();
}
el('board').addEventListener('change',e=>selectBoard(e.target.value));
el('trial').addEventListener('change',e=>{lookup?.abort();showCase(e.target.value,e.target.value.startsWith('rim:')||e.target.value.startsWith('fixed:')?null:1).catch(fail);});
el('fixed-radius').addEventListener('change',()=>{el('fixed-station').value='';showFixed();});el('fixed-station').addEventListener('change',showFixed);
el('polarity').addEventListener('change',renderRims);el('radius').addEventListener('change',renderRims);
el('custom-form').addEventListener('submit',e=>{e.preventDefault();runCustom(null).catch(()=>{});});
el('custom-source').addEventListener('change',e=>runCustom(e.target.value,1,true).catch(()=>{}));
el('pair-arm').addEventListener('change',()=>showCase(caseKey).catch(fail));
el('station').addEventListener('change',e=>stationSelect(e.target.value));
el('focus-current').addEventListener('click',()=>stationSelect(stageEvent()?.a??sample.source));
el('forward').addEventListener('click',()=>{pause();advance(1);});
el('back').addEventListener('click',()=>{pause();advance(-1);});
el('cut').addEventListener('input',e=>{pause();cut=Number(e.target.value);const current=stageEvent();if(current){observer=current.a;el('station').value=String(observer);}step();});
el('play').addEventListener('click',()=>{
  if(timer){pause();return;}
  if(cut===sample.events.length+1){cut=0;step();}
  el('play').textContent='Pause';timer=setInterval(()=>advance(1),820);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
new ResizeObserver(()=>{drawPlot(el('archived-plot'),false);drawPlot(el('intervention-plot'),true);renderRims();}).observe(el('archived-plot'));
try {
  const results=await Promise.all([loadJSON(asset('archive-campaign.json')),loadJSON(asset('repair-interventions.json')),loadJSON(asset('encounter-interventions.json')),loadJSON(asset('enclosing-currents.json')),loadJSON(asset('fixed-apertures.json')),
    fetch(new URL('engine/lss.wasm',import.meta.url)).then(async r=>{if(!r.ok)throw Error('Collider WebAssembly kernel unavailable.');return WebAssembly.instantiate(await r.arrayBuffer());})]);
  [archive,trials,pairs,rims,fixed]=results;kernel=results[5].instance.exports;
  el('download-archive').href=asset('archive-campaign.json');el('download-trials').href=asset('repair-interventions.json');
  el('download-pairs').href=asset('encounter-interventions.json');
  el('download-rims').href=asset('enclosing-currents.json');
  el('download-fixed').href=asset('fixed-apertures.json');
  selectBoard(q.get('board')==='l13'?'l13':'l202',true);el('status').textContent='';
}catch(error){fail(error);}
