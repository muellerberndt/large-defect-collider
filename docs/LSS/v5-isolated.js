import {clockReading,clockOptions,clockPanel} from './v5-world-clock.js';
// Archived signed fields, one spatial bin per row, no native key.
import {position,recover,lift,chartNames,pin,job} from './v5-world-model.js';
const head='C_count,x,y_original,y_changed,y_wide,y_wide_changed,z,q_thirds';
export function unpack(text,group) {
  if(!text.startsWith(head+'\n'))throw Error('Unregistered field format');
  const n=group.confirmed, a=new Int16Array(n*8);
  let k=0, v=0, sign=1;
  for(let j=head.length+1;j<text.length;j++){
    const c=text.charCodeAt(j);
    if(c===45)sign=-1;
    else if(c===44||c===10){
      if(v>32767||(k%8===7&&(sign*v!==group.thirds||c!==10)))throw Error('Invalid field');
      a[k++]=sign*v;sign=1;v=0;
    }else if(c>=48&&c<=57)v=10*v+c-48;else throw Error('Non-numeric field');
  }
  if(k!==n*8)throw Error('Incomplete field list');
  return a;
}
export function hits(a,chart,fields) {
  const cols=[0,1,2+chart,6],keys=fields.flatMap((v,i)=>v===''?[]:[[cols[i],Number(v)]]);
  const ids=[];
  for(let i=0;i<a.length;i+=8){
    if(keys.every(([k,v])=>a[i+k]===v))ids.push(i);
  }
  return ids;
}
export function viewRow(a,i,sky,who){
  const [count,x,y,u,w,h,z,chargeThirds]=a.subarray(i,i+8);
  const base=recover([x,y,z],count,0,0);
  const point=[...base,w+base[0]];
  const triples=chartNames.map((name,k)=>position(point,sky.anchors[who],k));
  const origin=sky.anchors[who];
  const first=Math.max(...lift(origin,0).map((v,k)=>Math.abs(v-base[k])));
  if(u!==y-base[0]||h!==w-base[0])throw Error('Different registration');
  return {count,observer:sky.panel[who],first,triples,chargeThirds,intensity:1,readings:4};
}
const url=name=>new URL('./data/reciprocal_seam_v5/world/fields/'+name,import.meta.url);
async function download(group){
  const r=await fetch(url(group.csv));
  if(!r.ok)throw Error('Field download failed');
  const bytes=await r.arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(digest!==group.sha256)throw Error('Incorrect field file');
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return unpack(await new Response(stream).text(),group);
}
export function explorer({sky,summary,query,save,address}){
  if(summary.manifest!==pin||summary.level!==202||summary.campaign!==job)throw Error('Different field run');
  const groups=summary.response,fieldKeys=['C','x','y','z'];
  let selected=groups.findIndex(g=>g.thirds===Number(query.get('charge')??1));
  if(selected<0)selected=2;
  let inputs=fieldKeys.map(k=>/^-?\d{1,5}$/.test(query.get(k))?query.get(k):'');
  let offset=Math.max(0,parseInt(query.get('offset'),10)||0),previous,request=0;
  const files=new Map(),num=n=>n.toLocaleString('en-US');
  const $=k=>document.getElementById('w5-'+k);
  const label=g=>g.thirds===-3?'−1':g.thirds===1?'+⅓':'0';
  function params(){
    return {charge:groups[selected].thirds,offset,...Object.fromEntries(fieldKeys.flatMap((key,j)=>inputs[j]!==''?[[key,inputs[j]]]:[]))};
  }
  async function show(who,chart){
    const ticket=++request,group=groups[selected];
    const active=()=>ticket===request&&!!$('field-query');
    $('scope').textContent='Level 202 · archived field readings';
    $('title').textContent='Isolated field responses';
    $('head').textContent='Four local readings';
    $('fig').innerHTML=`<form class="ww-body" id="w5-field-query">
      <div class="ww-strip"><label>Charge / e<select id="w5-sign">${groups.map((g,k)=>`<option value="${k}" ${k===selected?'selected':''}>${label(g)} · ${num(g.confirmed)}</option>`).join('')}</select></label>
      ${fieldKeys.map((k,i)=>`<label>${i?k:'C count'}<input type="number" id="w5-field-${k}" value="${inputs[i]}" placeholder="Any"></label>`).join('')}
      <button class="v5-primary">Find</button><button type="button" id="w5-clear-fields">Clear</button></div>
      <p class="v5-note">Search by observer 0’s opening count and coordinates in the chosen chart. The observer selector translates the matched receipt.</p>
      <output id="w5-fstatus" role="status">Checking the archive…</output></form>`;
    $('legend').innerHTML=`<a href="${url(group.csv)}" download>Download ${label(group)} e fields · CSV.gz</a> · <a href="${url('results.json')}">All counts and hashes</a>`;
    $('inspect').innerHTML='';
    $('reading').innerHTML=`<h2>How these readings were selected</h2><p>Each position belongs to one opening report in each of four charts across the entire overlap. The first three incoming intensity and electric readings predict the terminal pair. These ${num(group.confirmed)} positions kept both readings.</p>
      <p class="v5-note">Of ${num(group.controls)} predictions with a control in this charge class, ${num(group.confirmedWithControl)} matched the terminal fields. Shifting the destination at the same opening count leaves ${num(group.shifted)} matches. Reading only the endpoints hides ${num(group.interrupted)} interruptions.</p>
      <p class="v5-note">Three services order local comparisons. The four fields do not time a lifetime. An equal-field replacement is indistinguishable. These positions are outside the particle catalogue.</p>
      ${clockOptions()}
      <a href="standard-model.html?filter=1">Compare charge targets →</a>`;
    save({type:'archived-fields',scope:summary.scope,group});
    const reset=()=>{offset=0;show(who,chart);address();};
    $('field-query').onsubmit=e=>{e.preventDefault();inputs=fieldKeys.map(k=>$('field-'+k).value);reset();};
    $('clear-fields').onclick=()=>{inputs=['','','',''];reset();};
    $('sign').onchange=e=>{selected=+e.target.value;reset();};
    try{
      if(!files.has(group))files.set(group,download(group));
      const rows=await files.get(group);
      if(!active())return;
      const key=[selected,chart,...inputs].join('/');
      if(previous?.key!==key)previous={key,ids:hits(rows,chart,inputs)};
      const {ids}=previous;
      if(offset>=ids.length)offset=0;
      address();
      if(!ids.length){$('fstatus').textContent='No matching response in this class.';return;}
      const draw=()=>{
        const hit=viewRow(rows,ids[offset],sky,who);
        const followUp=clockReading(rows.subarray(ids[offset],ids[offset]+8));
        $('fstatus').textContent=num(offset+1)+' of '+num(ids.length)+' matching responses';
        $('inspect').innerHTML=`<div class="ww-strip"><button id="w5-back-field">Previous</button><button id="w5-next-field">Next</button></div>
          <div class="ww-data"><span>Observer 0 count<strong>${num(hit.count)}</strong></span><span>First at ${hit.observer}<strong>${num(hit.first)}</strong></span></div>
          <div class="ww-table"><table><thead><tr><th>Chart at selected observer</th><th>Triple</th></tr></thead>
          <tbody>${hit.triples.map((r,j)=>`<tr class="${j===chart?'ww-on':''}"><td>${chartNames[j]}</td><td>(${r.join(', ')})</td></tr>`).join('')}</tbody></table></div>
          <div class="ww-table"><table><thead><tr><th>Local reading</th><th>Intensity</th><th>q / e</th></tr></thead>
          <tbody>${['Incoming 1','Incoming 2','Incoming 3','Terminal'].map(k=>`<tr><td>${k}</td><td>1</td><td>${label(group)}</td></tr>`).join('')}</tbody></table></div>
          <p class="v5-note">Opening positions use observer records. The service readings stay with that registration. Charge is measured in the declared convention of the law.</p>${clockPanel(followUp)}`;
        $('back-field').disabled=offset===0;$('next-field').disabled=offset===ids.length-1;
        $('back-field').onclick=()=>{offset--;draw();};$('next-field').onclick=()=>{offset++;draw();};
        save({type:'archived-fields',level:202,selection:params(),matches:ids.length,hit,...(followUp?{followUp}:{}),chart:chartNames[chart],chartOrder:chartNames,scope:summary.scope,group});
        address();
      };
      draw();
    }catch(e){
      files.delete(group);
      if(active())$('fstatus').textContent='Cannot check this file in the browser. The compressed CSV and its checksum are available below.';
    }
  }
  return {show,params};
}
