// Shared reports from Level 202 only. Each displayed pair is resolved in all four receipt charts.
import data from './data/reciprocal_seam_v5/world/field-register.json' with {type:'json'};
import {job,pin,labels,position,chartNames} from './v5-world-model.js';
if(data.manifest!==pin||data.campaign!==job||data.level!==202||data.shot!==0)throw Error('Wrong field registration');
const unit=q=>q===-3?'−1':q===1?'+⅓':'0';
const options=a=>a.map((x,i)=>`<option value="${i}">${x}</option>`).join('');
const origin=(k,who=0,chart=0)=>`<a href="./?mode=world&amp;view=sky&amp;origin=${k}&amp;who=${who}&amp;chart=${chart}">${k}</a>`;
const open=(q,t,p)=>`<a href="./?mode=world&amp;view=fields&amp;charge=${q}&amp;C=${t}&amp;x=${p[0]}&amp;y=${p[1]}&amp;z=${p[2]}">Opening field ↗</a>`;
export function registration(record){
  return record.owners.map(k=>data.examples[k]??null);
}
export function contactFields(record){
  const sites=registration(record);
  if(!sites.some(Boolean))return '<p class="v5-note">Neither end has a first receipt shared by all seven receivers.</p>';
  return `<section class="vf-history"><h3>Holographic field records</h3>
  <div class="v5-strip v5-toolbar"><label>Receiver<select id="vf-who">${options(labels)}</select></label><label>Projection<select id="vf-chart">${options(chartNames)}</select></label></div>
  <div id="vf-readings"></div><p class="v5-note">The first count times the opening only. Bold readings mark this contact. Each sequence ends with the local final reading. A shared location can contain more than one report.</p></section>`;
}
export function activateFields(record){
  const el=id=>document.getElementById('vf-'+id),box=el('readings');
  if(!box)return;
  const draw=()=>{
    const w=+el('who').value,c=+el('chart').value;
    box.innerHTML=registration(record).map((s,i)=>{
      if(!s)return `<p>${record.owners[i]} · no shared first receipt</p>`;
      const [space,event]=s.multiplicity[c],p=position(s.point,data.anchors[w],c);
      const series=(j,format)=>s.history.map(v=>v[0]===record.slots[i]?`<strong>${format(v[j])}</strong>`:format(v[j])).join(' → ');
      return `<div><h4>${origin(s.home,w,c)} · count ${s.counts[w]}</h4>
      <p>Position (${p.join(', ')})<br>${space} at this position · ${event} at this count here</p>
      <p>Load &nbsp; ${series(2,String)}<br>Charge / e &nbsp; ${series(3,unit)}</p></div>`;
    }).join('');
  };
  el('who').onchange=el('chart').onchange=draw;draw();
}

export function mountFields(host){
  const url=new URL(location.href);
  host.innerHTML=`<details class="v5-formation"><summary>Holographic fields · 5 single charges with a vacancy · 13 persistent pairs</summary>
    <div class="v5-prose"><p>These Level 202 positions are unique among all 152,773,440 shared reports in four projections. Persistence here means three matching incoming readings and a matching terminal reading. A different excitation with the same readings could replace the first.</p>
    <div class="v5-strip v5-toolbar">
    <label>Field selection<select id="vf-kind"><option value="single">One −1 and a vacancy</option><option value="persistent">Both readings persist</option><option value="resolved">All resolved pairs</option></select></label>
    <label>Charge / e<select id="vf-q"><option value="">Either end</option><option value="-3">−1</option><option value="0">0</option><option value="1">+⅓</option></select></label>
    <label>Either origin<input type="search" inputmode="numeric" placeholder="Search by number" id="vf-key"></label>
    <output id="vf-count" role="status"></output></div>
    <label>Registered positions<select id="vf-pick"></select></label>
    <div id="vf-detail"></div>
    <p><a href="../LSS/data/reciprocal_seam_v5/world/field-register.json">Measurements JSON</a> · <a href="particles-leptons.html#field-inertia">Three-position energy test</a> · <a href="particles-leptons.html#sustained-energies">Stationary energies</a> · <a href="standard-model.html?charge=-3">−1 targets</a> · <a href="./?mode=world&amp;view=catalogue">Established identities</a></p></div></details>`;
  const el=id=>host.querySelector('#vf-'+id),kind=el('kind'),q=el('q'),pick=el('pick'),key=el('key');
  const details=host.querySelector('details');
  const solo=data.one.rows.map(r=>({...r,...data.one.registration[r.index],charges:[-3,null]}));
  let list;
  const value=([v,r])=>v.toFixed(7)+' ± '+(Math.ceil(r*1e7)/1e7).toFixed(7);
  function show(){
    const r=list[pick.selectedIndex],one=kind.value==='single';
    if(!r){el('detail').innerHTML='';return;}
    const [a,b]=r.homes;
    const calibrated=f=>data.one.fieldCalibration.find(x=>x.index===r.index&&x.setting===f).both;
    const more=one?`<p>Observer 0 first received the −1 opening at count ${r.counts[0][0]}. ${open(-3,r.counts[0][0],r.coords[0][0])}</p>
      <h3>Stationary contribution · radians per visit</h3>
      <p>Transfer rates &nbsp; <strong>${value(r.base.sharp.low)}</strong><br>Electric and exchange readings &nbsp; <strong>${value(r.base.components.low)}</strong><br>Changed field (−1) &nbsp; ${value(r.changed.sharp.low)}</p>
      <p>Initial field from opposite launches · link units</p><p>Archived setting <strong>${value(calibrated(0))}</strong><br>Control <strong>${value(calibrated(-1))}</strong></p>
      <p>This energy uses the v5 exchange and electric reference. A constant energy per charge cancels. <a href="particles-leptons.html#single-negative">How the two methods work</a></p>`:
      `<p>${r.continuous?'Both field readings persist.':'Only the first position passes the four-reading test.'} Each position is distinct in all four projections.</p>
      <h3>Pair gap · radians per visit</h3><p><strong>${value(r.gap)}</strong> from electric changes at visits 8 to 11. The opposite end confirmed all three forecasts.</p>
      <p><a href="particles-leptons.html?home=${a}#paired-lines">Compare two more detectors</a> · <a href="particles-leptons.html#resolved-fields">Field experiment</a></p>`;
    const pair=one?`${a} (−1) · ${b} (vacancy)`:r.homes.map((h,i)=>`${origin(h)} (${unit(r.charges[i])})`).join(' · ');
    el('detail').innerHTML=`<p class="vf-result">${pair}</p>${more}<p class="v5-note">The positions come from the archive. The later readings use new simulated releases with the exterior fixed. One visit adds one comparison at each end. Individual rest energy remains open.</p>`;
  }
  function filter(){
    const one=kind.value==='single';
    if(one)q.value='-3';
    q.disabled=one;
    list=(one?solo:data.pairs.rows).filter(r=>(kind.value!=='persistent'||r.continuous)&&
      (!q.value||r.charges.includes(+q.value))&&r.homes.some(h=>String(h).includes(key.value.trim())));
    pick.replaceChildren(...list.map(r=>new Option(r.homes.join(' / '),String(r.index))));
    pick.disabled=!list.length;
    el('count').textContent=list.length+' '+(list.length===1?'record':'records');
    show();
  }
  const field=url.searchParams.get('fields');
  if(['single','persistent','resolved'].includes(field))kind.value=field;
  if(['-3','0','1'].includes(url.searchParams.get('charge')))q.value=url.searchParams.get('charge');
  key.value=url.searchParams.get('home')??'';
  details.open=!!field||!url.searchParams.has('id')&&!url.searchParams.has('group')&&!url.searchParams.has('formation');
  const permalink=()=>{
    const r=list[pick.selectedIndex];
    if(!r)return;
    const link=new URL(location.href);
    link.searchParams.set('fields',kind.value);
    link.searchParams.set('home',String(r.homes[0]));
    link.hash='field-pairs';
    return link.href;
  };
  const share=document.createElement('a');
  share.textContent='Link to this measurement';
  el('detail').after(share);
  const refresh=()=>{const link=permalink();share.hidden=!link;if(link)share.href=link;};
  host.addEventListener('change',refresh);
  host.addEventListener('input',refresh);
  kind.onchange=()=>{q.value='';filter();};
  key.oninput=q.onchange=filter;pick.onchange=show;filter();refresh();
}
