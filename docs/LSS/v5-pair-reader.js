import {job,pin} from './v5-world-model.js';

export function pairReader(root){
  const panel=root.querySelector('#paired-lines');
  if(!panel)return;
  const get=id=>panel.querySelector('#sm-'+id);
  const form=get('find-pair'),query=get('pair-home'),contrast=get('contrast'),select=get('pair');
  const count=get('pair-count'),note=get('pair-lines'),field=get('pair-field');
  let bank;
  function show(){
    const item=bank.records[Number(select.value)];
    note.hidden=field.hidden=!item||!select.value;
    if(note.hidden)return;
    const {homes,charges,estimates,coords,times}=item;
    const labels=['Free returns','Phase pulses'];
    for(let j=0;j<2;j++){
      get('name-'+j).textContent=labels[j]+' · '+homes[j];
      const [v,e]=estimates[j].gap;
      get('gap-'+j).textContent=v.toFixed(7)+' ± '+(Math.ceil(e*1e7)*1e-7).toFixed(7);
    }
    const [x,y,z]=coords[0][0],C=times[0][0];
    field.href='./?mode=world&view=fields&chart=0&charge='+charges[0]+'&C='+C+'&x='+x+'&y='+y+'&z='+z;
    field.textContent='Opening field for '+homes[0]+' ↗';
    const q=Math.abs(charges[0]-charges[1]);
    const reduced=Math.sqrt(estimates[0].gap[0]**2-(bank.comparison.chi*q*q)**2);
    get('pair-text').textContent='The first home gives '+estimates[0].higher[0].toFixed(6)+' radians per visit above the lower stationary mode for this launch. Removing the electric contribution from the gap gives '+reduced.toFixed(6)+'.';
  }
  function filter(){
    const term=query.value.trim();
    const choices=[];
    for(const [k,r] of bank.records.entries()){
      const q=Math.abs(r.charges[0]-r.charges[1]);
      if(contrast.value&&Number(contrast.value)!==q)continue;
      if(!r.homes.some(h=>String(h).includes(term)))continue;
      choices.push(new Option(r.homes.join(' / '),String(k)));
    }
    select.replaceChildren(...choices);
    select.disabled=!choices.length;
    count.textContent=choices.length+' of '+bank.records.length+' pairs';
    show();
  }
  async function load(){
    if(!panel.open||bank)return;
    try{
      const r=await fetch(new URL('./data/reciprocal_seam_v5/world/mass-pairs.json',import.meta.url));
      if(!r.ok)throw new Error();
      const raw=await r.json();
      if(raw.manifest!==pin||raw.campaign!==job)throw new Error();
      bank=raw;
      query.value=new URL(location.href).searchParams.get('home')??'';
      query.oninput=contrast.onchange=filter;
      select.onchange=show;
      get('pair-reset').onclick=()=>{query.value=contrast.value='';filter();};
      form.hidden=false;
      filter();
    }catch{
      count.textContent='Could not open the registered readings. The data file is linked below.';
    }
  }
  panel.addEventListener('toggle',load);
  load();
}
