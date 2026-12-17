import {pairReader} from './v5-pair-reader.js';
import {returnReader} from './v5-return.js';
import returns from './data/reciprocal_seam_v5/world/mass-returns.json' with {type:'json'};
export function candidates(root){
  const el=k=>root.querySelector('#sm-'+k);
  function reveal(){
    const row=document.getElementById(location.hash.slice(1));
    if(row?.matches('details.experiment')){row.open=true;row.scrollIntoView({block:'start'});}
  }
  if(!el('query')){
    returnReader(root,returns);pairReader(root);
    window.addEventListener('hashchange',reveal);reveal();return;
  }
  const q=new URL(location.href),rows=Array.from(root.querySelectorAll('[data-target]'));
  const keys=['query','family','filter','charge'];
  function apply(){
    const terms=el('query').value.trim().toLowerCase().split(/\s+/);
    let count=0;
    for(const row of rows){
      const d=row.dataset;
      row.hidden=!!((el('family').value&&el('family').value!==d.family)||
        (el('charge').value&&el('charge').value!==d.charge)||
        (el('filter').value&&el('filter').value!==d.hit)||!terms.every(t=>d.terms.toLowerCase().includes(t)));
      if(!row.hidden)count++;
    }
    el('count').textContent=count+' of '+rows.length+' targets';
    el('empty').hidden=!!count;
    for(const k of keys){
      if(el(k).value)q.searchParams.set(k,el(k).value);else q.searchParams.delete(k);
    }
    history.replaceState(null,'',q);
  }
  for(const k of keys){
    el(k).value=q.searchParams.get(k)||'';
    if(el(k).selectedIndex===-1)el(k).value='';
    el(k).oninput=()=>{q.hash='';apply();};
  }
  el('clear').onclick=()=>{for(const k of keys)el(k).value='';q.hash='';apply();};
  apply();
}
