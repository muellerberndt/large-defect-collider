// Common receipt vocabulary. Keep guard inputs, sampled outcomes and the
// terminal-only check of a gateway visibly separate.
import {dataURL,law,checkCampaign,cone,verifyRecord,schedule,centre,loadOf,chargeOf,siteSeed} from './v5-contacts.js';

export const by=id=>document.getElementById('v5-'+id);
export const number=n=>n.toLocaleString('en-US');
export const signed=n=>n>0?'+'+n:n<0?'−'+(-n):'0';
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const params=new URLSearchParams(location.search);
export const state=q=>{
  const s=new URLSearchParams();
  for (const [k,v] of Object.entries(q)) if (v!=null && v!=='') s.set(k,v);
  history.replaceState(null,'',location.pathname+(s.size?'?'+s:''));
};
export function message(err) {
  by('alert').hidden=!err;
  by('alert').textContent=err ? (err.message||String(err)) : '';
}
const store=new Map();
async function load(name) {
  if (!store.has(name)) {
    const response=await fetch(new URL(name,dataURL));
    if(!response.ok) throw Error('Could not read '+name+' ('+response.status+').');
    store.set(name,await response.json());
  }
  return store.get(name);
}
export const geometry=()=>load('ports.json');
export const catalogue=async()=>checkCampaign(await load('catalogue.json'));
export const provenance=data=>({law:law.id,release:law.release,campaign:law.campaign,run:data.run,seed:data.seed,shot:data.shot,manifest_sha256:data.manifest_sha256});

export function downloads(make) {
  by('export').disabled=false;
  by('export').onclick=()=>{
    const data=make();
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({law:law.id,page:location.href,...data},null,2)+'\n'],{type:'application/json'}));
    a.download='v5-'+(data.run || location.pathname.split('/').pop().split('.')[0] || 'pass')+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  by('share').onclick=async()=>{
    const notice=by('notice');
    try {
      await navigator.clipboard.writeText(location.href);
      notice.textContent='Link copied';
      setTimeout(()=>{notice.textContent='';},2200);
    } catch {
      const input=document.createElement('input');
      input.value=location.href;
      input.setAttribute('aria-label','Link to this comparison');
      input.readOnly=true;notice.replaceChildren(input);input.select();
    }
  };
}

export const title=row=>({quiet:'Equal loads',strict:'Strict repair',tie:row.incoming[0]===row.outgoing[0]?'Tie · stay':'Tie · exchange',abstain:'Unenrolled'})[row.kind];
export const pair=(row,tag='')=>{
  const served=row.kind!=='abstain';
  const items=[
    ['Gateway slot',...row.slots],['Material port',...row.ports],
    ...(served?[
      ['Load',...row.incoming.map((l,i)=>l+' → '+row.outgoing[i])],
      ['Charge · thirds',...row.charges_in.map((q,i)=>signed(q)+' → '+signed(row.charges_out[i]))],
      ['Outward flux',signed(row.flux),signed(-row.flux)],
    ]:[])];
  return `<div class="v5-receipt">
  <p class="v5-kicker">${esc(tag)}${served && row.depth?' · Depth '+row.depth:''}</p>
  <h3>${title(row)}</h3>
  <table><thead><tr><th>Owner</th><th><i>A</i> ${row.owners[0]}</th><th><i>B</i> ${row.owners[1]}</th></tr></thead>
  <tbody>${items.map(([k,a,b])=>`<tr><th scope="row">${k}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>
  ${row.residual_strict?'<p class="v5-warning">Strict at the end. Another visit changed at least one of these loads.</p>':''}
  <p class="v5-note">${!served?'No paired contact. No flux reading was taken.': row.kind==='strict'?'The double and vacancy give two singles.':
      row.kind==='quiet'?'Both loads stay equal at this visit.':
      row.incoming[0]===row.outgoing[0]?'The higher load stays on the same side.':row.flux===0?'The loads trade places. Equal charges give zero current.':'The higher load changes sides. The two ends record opposite transfers.'}</p></div>`;
};
export const metrics=entries=>`<dl class="v5-metrics">${entries.map(([k,v])=>`<div><dt>${k}</dt><dd>${typeof v==='number'?number(v):esc(v)}</dd></div>`).join('')}</dl>`;
export const archiveMetrics=s=>metrics([['Core owners',s.core],['Strict repairs',s.strict],['Fair ties',s.ties],['Quiet visits',s.quiet],['Unenrolled',s.abstained],['Strict at end',s.residual_strict]]);
export function local(key) {
  // Include all direct neighbours in the terminal check or do not label the edge residual.
  const trial=cone([key],siteSeed,0,{includeNeighbours:true}), k=trial.keys.indexOf(key);
  const records=trial.records.filter(r=>r.owners.includes(key));
  const rank=schedule();
  for(const r of records) r.depth=rank(key,r.slots[r.owners.indexOf(key)]);
  const keys=[...new Set(records.flatMap(r=>r.owners))];
  return {
    law:law.id,level:202,source:'Local reconstruction from sealed priorities',seed:siteSeed,shot:0,
    focus:key,keys:keys.length?keys:[key],records,required:trial.records.length,
    home:[loadOf[trial.initial[k]],chargeOf[trial.initial[k]]],
    terminal:[loadOf[trial.final[k]],chargeOf[trial.final[k]]],
  };
}

export function central(data) {
  const records=data.records.filter(r=>r.panel==='central' && r.kind!=='abstain').sort((a,b)=>a.depth-b.depth||a.id-b.id);
  if(!records.some(r=>r.owners.includes(centre))) throw Error('No central visits in the selected campaign.');
  const keys=[...new Set(records.flatMap(r=>r.owners))];
  const trial=cone(keys),rank=schedule();
  for (const row of records) verifyRecord(row,trial,rank);
  return {...provenance(data),level:202,source:'Archive · central neighbourhood',focus:centre,keys,records};
}
