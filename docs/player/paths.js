// Fifth-close charge cohort. The cursor is an origin write matched after delivery.
// See PAIRS.md. All analysis uses the full source files, never these display values.
import {divergingColor} from './sphere-view.js?v=2';

const by=id=>document.getElementById(id);
const number=x=>x==null?'—':x.toFixed(2).replace('-','−');
const sign=x=>x===1?'+':x===-1?'−':'—';
const fate={cancel:'Cancellation',meeting:'Like-charge meeting',stop:'Active stop'};
const data='data/charge-paths.json';
let cached;

export async function tracksFor(entry,registry){
  if(entry.level!==2 || !entry.twin || entry.local) return null;
  const key='L2-'+entry.seed;
  if(!cached) cached=fetch(data).then(r=>{
    if(!r.ok) throw Error('Track archive unavailable.');
    return r.json();
  }).catch(err=>{cached=null;throw err;});
  const archive=await cached;
  const run=archive.runs[key];
  if(!run || entry.id!==entry.law+'-'+key) return null;
  for(const arm of archive.arms){
    const item=registry.find(e=>e.id===arm+'-'+key), source=run.inputs[arm];
    if(!item || source.writes!==item.writes ||
        Object.keys(source.files).some(k=>source.files[k]!==item.source?.files?.[k]))
      throw Error('Track inputs differ from this replay.');
  }
  const {basis,prefix,summary}=archive;
  const projected=run.chart.map(rows=>rows.map(row=>
    basis.map(h=>h.reduce((v,x,i)=>v+x*row[i],0))));
  const scale=Math.max(...projected.flatMap(rows=>rows.map(r=>Math.max(...r.map(Math.abs)))));
  return {run,projected,scale,prefix,summary};
}

// Only draw a symbol at an actual charged arrival. The paired signs are acquired
// at the same destination on the two separately settled bookings.
function raster(track,first){
  const x=t=>6+288*(t-first)/(track.until-first);
  const symbols=track.clock.map(([t,,,a,b])=>[a,b].map((s,i)=>{
    const y=14+26*i;
    return '<path transform="translate('+x(t)+' '+y+')" stroke="'+
      (s>0?'#ffc57c':'#aec2ff')+'" d="M-2.3 0h4.6'+(s>0?' M0 -2.3v4.6':'')+'"/>';
  }).join('')).join('');
  return '<svg id="arrival-chart" viewBox="0 0 300 54" preserveAspectRatio="none" role="img" aria-label="One mark per measured arrival, Spindle above Loom">'+
    '<path stroke="#25464c" d="M0 27H300"/><g stroke-width="1.5">'+symbols+'</g>'+
    '<path id="arrival-cursor" stroke="#cee9e9" opacity=".65" d="M0 0V54"/></svg>';
}

export function chooseTrack(panel,requested,scrub){
  const {run,prefix,summary}=panel;
  const list=by('path-choice');
  const track=run.tracks.find(x=>x.start===requested) || run.tracks[0];
  list.replaceChildren(...run.tracks.map(x=>new Option(sign(x.sign)+' from '+x.start,x.start)));
  list.value=track.start;
  const {start,until,path,sign:q,field,clock,reason}=track;
  const group=run.summary;
  const split=Math.floor((prefix+until)/2);
  const spans=[[prefix,until],[prefix,split],[split,until]];
  const read=([lo,hi],i)=>{
    const f=field[i], range=hi===lo?'—':hi===lo+1?lo:lo+'–'+(hi-1);
    return '<tr'+(f?.passed?' class="passed"':'')+'><th>'+['Full','Early','Late'][i]+
      ' <span>'+range+'</span></th><td>'+number(f?.q[0])+'</td><td>'+number(f?.q[1])+
      '</td><td>'+number(f?.se)+'</td></tr>';
  };
  const links=run.inputs.spindle.receipts;
  const gain=i=>clock.length?number(clock.reduce((v,r)=>v+r[i],0)):'—';
  const range=clock.length?clock.length+(clock.length===1?' arrival':' arrivals')+' · through write '+Math.min(52,until-(reason!=='stop')):'No eligible arrivals';
  const outcome=reason==='stop'?'No later observations':reason==='meeting'?'Identity becomes ambiguous':'Opposite charges cancel';
  by('path-readings').innerHTML=`
    <div class="panel-head"><h2>Receivers 0 and 319</h2><span class="status">Seals ${links[0].seal} and ${links[1].seal}</span></div>
    <div class="path-body">
    <div class="path-title"><strong>${sign(q)} from ${start}</strong><span>${path.length} ${path.length===1?'move':'moves'}</span></div>
    <p>${fate[reason]} at write ${until} · ${outcome}.</p>
    <h3>Electric charge</h3>
    <table aria-label="Charge estimates and one model standard error"><thead>
    <tr><th>Closes</th><th>0</th><th>319</th><th>± SE</th></tr></thead>
    <tbody>${spans.map(read).join('')}</tbody></table>
    <p>${field[0]?.passed?'Both channels favour the sign.':'Sign unresolved.'} ${field.every(x=>x?.passed)?'Both halves repeat.':field.some(x=>!x)?'Dashes lack a measurement.':'No repeat across halves.'}</p>
    <h3>Which wait predicts the hand?</h3>
    <p>${range}</p>
    <div class="path-raster"><span>Spindle<br>Loom</span>${raster(track,prefix)}
      <span id="current-hands"></span></div>
    <p id="arrival-waits"></p>
    <p>Log advantage · Spindle ${gain(5)} · Loom ${gain(6)}</p>
    <p>Positive favours the travelling hand over the receiving wait.</p>
    <details><summary>All ${group.cohort} starts · methods and data</summary>
    <p>Every charge at close 5. ${group.endings.meeting||0} lost identity, ${group.endings.cancel||0} cancelled and ${group.endings.stop||0} reached the stop.</p>
    <p>Across 12 pairs, ${summary.resolved}/${summary.measured} measurable signs cleared both channels. ${summary.repeated}/${summary.splitMeasured} repeated in both halves. Free stability remains open.</p>
    <p>Home 0 uses closings. Home 319 uses the next opening mean. Each tests the proposed sign against zero and its reverse. Each likelihood ratio must reach 20. SE uses the assumed Gaussian calibration.</p>
    <p>Both copies agree. Count the field once. The two laws change the free turn and sign draws. Only arrivals through write 52 enter the hand test.</p>
    <p><a href="${data}" download>Records</a> · <a href="https://github.com/muellerberndt/large-defect-collider/blob/main/PAIRS.md">Method</a></p>
    </details></div>`;
  const svg=by('arrival-chart');
  svg.onclick=e=>{
    const r=svg.getBoundingClientRect();
    scrub(Math.round(prefix+((e.clientX-r.left)/r.width*300-6)*(until-prefix)/288));
  };
  return track;
}

export function showTrack(panel,track,t,meter,view){
  const {projected,scale,prefix}=panel;
  const {start,path,until,reason,peer}=track;
  const walked=path.filter(p=>p[0]<=t).map(p=>p[1]);
  const home=walked.at(-1)??start;
  const event=t===until&&reason!=='stop';
  const chart=projected[meter][t-1];
  view.setColors(chart?chart.map(x=>divergingColor(x/scale)):null,null);
  view.setTrail([start,...walked]);
  view.follow(home);
  const marks=[{home,label:event?home+' ↔ '+peer:'Home '+home,color:'#c5ffff'}];
  if(event) marks.push({home:peer,color:'#ffc57c'});
  view.setMarks(marks);
  by('stage-label').textContent=t===until?fate[reason]+' · write '+t:
    'Write '+t+' · '+walked.length+' / '+path.length+' moves';
  by('legend').textContent=chart?'2+1D · '+(meter?'opening '+(t+1):'close '+t):'No opening after stop';
  by('caption').textContent='Proposed path from delivered contacts. '+(chart?
    'Fitted electric potential from −'+number(scale)+' (blue) to +'+number(scale)+' (amber).':
    'The final opening comparison is unavailable.');
  const row=track.clock.find(r=>r[0]===t);
  by('current-hands').textContent=sign(row?.[3])+'\n'+sign(row?.[4]);
  by('arrival-waits').textContent=row?'Write '+t+' · incoming '+row[1]+' · receiving '+row[2]:
    'Write '+t+' · '+(t>52?'outside clock test':'no eligible arrival');
  by('arrival-cursor').setAttribute('transform','translate('+(6+288*(t-prefix)/(until-prefix))+' 0)');
}
