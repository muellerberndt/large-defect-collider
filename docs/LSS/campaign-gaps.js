import {dataDirectory} from './asset-directory.js';
import {ObserverCellView} from './slice-view.js';
import {sha256} from './digest.js';
const q=new URLSearchParams(location.search),base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const el=id=>document.getElementById(id),fmt=new Intl.NumberFormat('en-US'),num=x=>Number(x.toFixed(5)).toString();
let survey,packet,run,timer;
const view=new ObserverCellView(el('cell'),port=>{
 if([...el('port').options].some(o=>Number(o.value)===port)){el('port').value=String(port);refresh();}
});
async function load(name,pin){
 const res=await fetch(new URL(name,base));if(!res.ok)throw Error('Native journal unavailable.');
 const bytes=await res.arrayBuffer(),hash=Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==pin)throw Error('Release checksum differs for '+name+'.');return JSON.parse(new TextDecoder().decode(bytes));
}
function stop(){clearInterval(timer);timer=null;el('play').textContent='Play';}
function numbers(at,phase){return Number(el('port').value)===run.interior_port?run.integer_interior_clicks[at][phase]:run.gateway_clicks_per_setting;}
function refresh(){
 if(!run)return;const i=Number(el('time').value),phase=Number(el('channel').value),port=Number(el('port').value);
 view.select(port,run.ports_by_slot);
 el('clock').textContent=num(packet.exposures[i]);el('observed').textContent=fmt.format(numbers(i,phase))+' / '+fmt.format(packet.shots_per_setting);
 el('mix').textContent=fmt.format(numbers(i,4))+' / '+fmt.format(packet.shots_per_setting);
 const u=new URL(location.href);for(const [k,v] of [['station',run.station],['line',el('line').value],['channel',phase],['port',port],['time',i]])u.searchParams.set(k,v);history.replaceState(null,'',u);
 const cv=el('plot'),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const dp=Math.min(2,devicePixelRatio||1);
 cv.width=Math.round(w*dp);cv.height=Math.round(h*dp);const ctx=cv.getContext('2d');ctx.setTransform(dp,0,0,dp,0,0);
 ctx.fillStyle='#020703';ctx.fillRect(0,0,w,h);const l=39,r=w-15,t=18,b=h-28,x=k=>l+(r-l)*k/(packet.exposures.length-1);
 const peak=Math.max(.05,Math.ceil((run.calibrated_baseline+run.calibrated_cosine_amplitude+.01)*20)/20);
 const y=n=>b-(b-t)*n/(packet.shots_per_setting*peak);
 ctx.font='10px ui-monospace,monospace';ctx.fillStyle='#b2c3b5';ctx.lineWidth=1;
 for(const a of [0,peak/2,peak]){const yy=y(a*packet.shots_per_setting);ctx.beginPath();ctx.moveTo(l,yy);ctx.lineTo(r,yy);ctx.strokeStyle='#294534';ctx.stroke();ctx.fillText(a.toFixed(2),4,yy);}
 for(const k of [0,10,20,30,40,50])ctx.fillText(packet.exposures[k],x(k),b+17);
 for(const [c,colour] of [[phase,'#90eaa7'],[4,'#d4ab70']]){
  ctx.strokeStyle=colour;ctx.fillStyle=colour;ctx.lineWidth=1.6;ctx.beginPath();
  packet.exposures.forEach((_,j)=>{if(j)ctx.lineTo(x(j),y(numbers(j,c)));else ctx.moveTo(x(j),y(numbers(j,c)));});ctx.stroke();
  ctx.beginPath();ctx.arc(x(i),y(numbers(i,c)),3.6,0,2*Math.PI);ctx.fill();
 }
}
function select(){
 stop();const station=Number(el('station').value),line=Number(el('line').value);
 run=packet.runs.filter(r=>r.station===station)[line];const active=el('port').value;
 el('port').replaceChildren(new Option('Internal port '+run.interior_port,run.interior_port),...run.ports_by_slot.map((p,i)=>new Option('Mouth '+i+' · port '+p,p)));
 if([...el('port').options].some(o=>o.value===active))el('port').value=active;
 el('native').textContent='Level 13 · true aperture station '+station+' · mouths '+run.ports_by_slot.join(', ')+'.';
 el('rate').textContent=num(run.frequency_difference)+' rad / exposure';
 el('gauge').textContent='The simultaneous 99% interval is ['+run.simultaneous_99_interval.map(num).join(', ')+']. The finite cell spectrum gives '+num(packet.calibrated_native_frequency_differences[line])+' for this separation. The relative frequency was inferred from port '+run.interior_port+' occupation alone.';
 refresh();
}
function classReading(){
 const parts=el('triple').value.trim().split(/[,\s]+/);
 const p=parts.map(Number).sort((a,b)=>a-b);
 if(parts.length!==3||parts.some(s=>!/^\d{1,2}$/.test(s))||new Set(p).size!==3||p.some(v=>v<0||v>11)){el('class-reading').textContent='Choose three different integers from 0 through 11.';return;}
 const triple=survey.sets.find(s=>s.mouths.every((v,j)=>v===p[j])),c=survey.classes[triple.class],middle=c.levels[2];
 const actual=survey.level13_registered_aperture.frame_rows.filter(r=>[...r.mouths_by_slot].sort((a,b)=>a-b).every((m,k)=>m===p[k])).length;
 const support=middle.support_ports.map(k=>triple.representative_to_mouths[k]).sort((a,b)=>a-b);
 el('class-reading').textContent='Pair distances '+c.pair_distances.join(' / ')+' · E = 3 has '+middle.dark_nullity+' compact directions on ports '+support.join(', ')+'. This exact mouth set occurs at '+actual+' of the 124 surveyed Level 13 stations.';
}
async function main(){
 packet=await load('compact-frequency-gaps.json','9d275e3df987d89307b03630eceb0a5a3aab21e0df811fe6787269c49acc59ec');
 survey=await load('mouth-classes.json',packet.source_sha256);
 el('class-file').href=new URL('mouth-classes.json',base);el('journal').href=new URL('compact-frequency-gaps.json',base);
 const stations=[...new Set(packet.runs.map(r=>r.station))];el('station').replaceChildren(...stations.map(s=>new Option(String(s),String(s))));el('station').value=String(stations.includes(Number(q.get('station')))?Number(q.get('station')):67108867);
 for(const [k,max] of [['line',2],['channel',4],['time',52]])if(q.has(k)&&/^\d+$/.test(q.get(k))&&Number(q.get(k))<=max)el(k).value=q.get(k);
 for(const a of document.querySelectorAll('[data-local]'))if(q.has('dataBase')){const u=new URL(a.href);u.searchParams.set('dataBase',base.href);a.href=u.href;}
 for(const c of Object.values(survey.classes)){
  const tr=document.createElement('tr'),key=c.pair_distances.join(''),native=survey.level13_registered_aperture.class_counts[key]||0;
  for(const v of [c.pair_distances.join(' / '),c.triples,c.visible_moment_rank,c.levels.slice(1).map(e=>e.dark_nullity).join(' / '),native]){const d=document.createElement('td');d.textContent=v;tr.append(d);}el('class-rows').append(tr);
 }
 el('survey').textContent='The two published local slices contain only the 2 / 2 / 2 class across '+fmt.format(survey.published_local_slices.addresses.l13)+' Level 13 and '+fmt.format(survey.published_local_slices.addresses.l202)+' Level 202 addresses. The full native Level 13 central aperture adds 38 observed cells in class 1 / 2 / 3. The other three classes are finite geometric possibilities on this cell.';
 el('bound').textContent='All '+fmt.format(packet.calibrated_settings)+' settings share a simultaneous 99% probability half-width of '+num(packet.simultaneous_99_probability_halfwidth)+'. The finite bandwidth bound of five and 0.2 exposure spacing settle the phase winding.';
 el('bench').hidden=false;select();
 if(q.has('port')&&[...el('port').options].some(o=>o.value===q.get('port')))el('port').value=q.get('port');
 refresh();classReading();
 for(const k of ['line','station'])el(k).addEventListener('change',select);
 for(const k of ['port','channel'])el(k).addEventListener('change',refresh);
 el('time').addEventListener('input',refresh);el('triple').addEventListener('input',classReading);
 el('play').addEventListener('click',()=>{if(timer){stop();return;}if(Number(el('time').value)===52)el('time').value=0;el('play').textContent='Hold';timer=setInterval(()=>{if(Number(el('time').value)===52){stop();return;}el('time').value=Number(el('time').value)+1;refresh();},125);});
 new ResizeObserver(refresh).observe(el('plot'));if(location.hash==='#classes')el('classes').open=true;
 el('status').textContent=fmt.format(packet.clock_estimates)+' interior clocks · '+fmt.format(packet.actual_exceptional_stations)+' authenticated stations · 53 exposures';
}
main().catch(e=>{el('status').textContent=e.message;el('status').dataset.error=true;});
