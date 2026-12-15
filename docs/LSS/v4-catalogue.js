import {arrivals,receiptDigest} from './v4-arrivals.js';
import {table} from './catalogue-readings.js';
import {compareEnergy,energyReading} from './v4-energy.js';
import {loadGaps,lineText} from './v4-gap.js';
import {files,root as cdn,run,pin,openIndex,selectRecord,locate,pair,checked,read,releaseFrom} from './v4-archive.js';

export const names={held_to_held:'Two held singles', held_to_nonsingle:'Held to non-single',
  formed_to_third:'Formed to a third observer',formed_to_partner:'Original partners',
  quiet:'Quiet comparison',abstained:'Abstention',boundary:'One reporting end',
  single_seam_dipole:'Single seam',extended_balanced_path:'Balanced path',
  path_with_internal_face_sum:'Path with interior sum',branched_component:'Branched footprint',
  cyclic_component:'Cyclic footprint'};
const fmt=x=>x.toLocaleString('en-US');
export const signed=n=>n===null?'—':n>0?'+'+n:String(n).replace('-','−');
export const describe=key=>{
  const [k,d]=key.split('/');
  return (k==='strict'?'Strict repair':names[k])+(d===undefined?'':' · '+signed(Number(d))+(Math.abs(Number(d))===1?' third':' thirds'));
};

export async function census(){
  const data=await checked(await fetch(new URL('census.json',files)),'bfe296ce5df2dce8ae805242cc3c267fb09baa9ba4fac5b541c16d941eaa7434');
  const c=JSON.parse(new TextDecoder().decode(data));
  if(c.manifest_sha256!==pin)throw Error('Unexpected archive.');
  return c;
}

// For a three-home comparison the isolated pair is the original A–H opening.
// The A–B booking is still reachable through the other slots.
export const releaseSlot=source=>source.contacts.find(k=>k.status===1).slot;

// The pair lookup of the catalogue. host receives the forms and the result. The group
// list covers the primary classes, the booked routes, the footprint classes and the six
// prepared releases. Returns pick(group) to read the first entry of a group.
export async function mountLookup(host,{carry=href=>href,after}={}) {
  const c=await census();
  const eligible=JSON.parse(new TextDecoder().decode(await checked(await fetch(new URL('eligible.json',files)),
    '47e2ad1880d9ad02844b761a89a9951e41159c99b4591e516d841ede081353a9')));
  if(eligible.manifest_sha256!==pin)throw Error('Unrecognized triple directory');
  const lines=await loadGaps();
  let issuers;
  const panel=host;
  panel.innerHTML=`<form id="v4-by-group" class="choices"><label>Comparison<select id="v4-class" disabled><option>Loading index…</option></select></label><label>Entry<input type="number" step="1" min="1" value="1" id="v4-ordinal" required></label><button disabled>Read entry</button></form>
    <p class="note" id="v4-limit"></p>
    <form id="v4-by-address" class="choices"><label>Native offset<input id="v4-home" type="number" required min="0" step="1" max="4294967295"></label><label>Slot<select id="v4-slot"><option>0</option><option>1</option><option>2</option></select></label><button disabled>Read offset</button></form>
    <p class="note">Examples · <span class="v4-shortcuts"></span></p>
    <div id="v4-receipt" aria-live="polite"></div>`;
  const get=s=>panel.querySelector(s);
  const group=get('#v4-class'), index=get('#v4-ordinal'), home=get('#v4-home'), slot=get('#v4-slot'), receipt=get('#v4-receipt');
  const directory=await openIndex(c);
  const groups={...directory.groups};
  for(const item of directory.classes)groups['shape/'+item.id]=item;
  for(const [i,bucket] of eligible.issuer_index.groups.entries())groups['release/'+i]=bucket;
  const ordered=Object.keys(groups).sort((a,b)=>Number(!a.startsWith('strict/'))-Number(!b.startsWith('strict/')));
  group.replaceChildren(...ordered.map(key=>{
    const item=groups[key];
    return new Option((item.panels?'Prepared release '+(1+Number(key.slice(8))):item.shape?names[item.shape]+' · class '+item.id:describe(key))+' ('+fmt(item.count)+')',key);
  }));
  group.disabled=false;
  for(const btn of panel.querySelectorAll('form button'))btn.disabled=false;
  let active,download;
  const update=()=>{
    const item=groups[group.value];
    index.max=item.count;
    get('#v4-limit').textContent='Entries 1–'+fmt(item.count)+(item.shape?' · '+item.size+' seams per footprint':'');
  };
  function render(r,selected){
    const {a,b,slot:s}=r;
    const x=a.contacts[s],y=b.contacts[x.back];
    const data=(owner,k)=>[owner.offset,owner.core?'core':'buffer',k.slot,k.port,owner.home+' → '+owner.settled,
      owner.charges.map(signed).join(' → '),signed(k.primary),k.booking?k.booking.map(signed).join(' → '):'—'];
    const link=new URL(location.href);
    link.searchParams.set('offset',a.offset);
    link.searchParams.set('slot',s);
    link.hash='lookup';
    link.searchParams.delete('group');
    link.searchParams.delete('entry');
    if(selected.group){
      link.searchParams.set('group',selected.group);
      link.searchParams.set('entry',selected.number);
    }
    home.value=a.offset;slot.value=s;
    if(download)URL.revokeObjectURL(download);
    download=URL.createObjectURL(new Blob([JSON.stringify({...r,selection:selected},null,2)],{type:'application/json'}));
    const rank=x.status===3?'No charge report.':('Service rank '+x.rank+' · compared loads '+x.loads.join(' and ')+'. Rank orders this service on its route. It gives no arrival time at observer 0.');
    receipt.innerHTML='<h3>'+describe(r.group)+'</h3><p>'+rank+'</p>'+
      table(['Home offset','Scope','Slot','Port','Load','Charge','Primary','Out → back'],[data(a,x),data(b,y)])+
      '<p>Charge and electric changes in thirds of e. Load and charge are shown as prepared value → settled value.</p>'+
      (r.route?'<p>'+names[r.route]+' · issuer '+(a.issuer?a.offset:b.offset)+' · booking change '+signed(r.issuerDelta)+(Math.abs(r.issuerDelta)===1?' third':' thirds')+' · inverse consistent.</p>':'<p>No booked comparison on this contact.</p>')+
      '<p>'+(x.primary===null?'The pair abstained.':x.primary===0?'No primary electric change.':'For starting link F at the first observer, the electric term changes by ('+(2*x.primary)+' F + '+x.primary**2+') / 108 radians of phase per count.')+'</p>'+
      '<nav>'+a.contacts.map(k=>'<button class="text" data-slot="'+k.slot+'">Slot '+k.slot+' · '+['quiet','repair','', 'abstain'][k.status]+'</button>').join('')+
      (b.core?'<button class="text" data-peer="1">Read from the other end</button>':'')+
      '<a href="'+link.href+'">Link to this pair</a><a download="v4-'+a.offset+'-'+s+'.json" href="'+download+'">Save reading</a></nav>';
    if(r.preparation){
      const ex=r.preparation;
      const n=document.createElement('nav');
      for(const [i,id] of ex.panels.entries()){
        const a=document.createElement('a');
        a.href=carry('./?sourceRow='+ex.rows[0]+'&home='+ex.owners[0]+'&field='+(-i)+'&step=3');
        a.textContent='Play setting '+(-i)+' · '+lineText(lines[id]);
        n.append(a);
      }
      const note=document.createElement('p');
      note.textContent='Prepared H–A–B follow-up at '+[ex.owners[1],ex.owners[0],ex.owners[2]].join(' · ')+'. These relative lines compare occupancy and negative readings at B.';
      const times=document.createElement('p');
      times.textContent='Initial reports to observer 0 · '+ex.arrival.map((entry,i)=>
        'AHB'[i]+' '+(entry?'at entry '+fmt(entry[0]):'absent through entry 13,952')).join(' · ')+'.';
      receipt.append(note,times,n);
    }
    if(r.energy)receipt.insertAdjacentHTML('beforeend',energyReading(r.energy));
    else receipt.insertAdjacentHTML('beforeend','<p>The energy comparison could not be verified. The archived pair above remains available.</p>');
    for(const btn of receipt.querySelectorAll('[data-slot]'))btn.onclick=()=>inspect({row:a.row,slot:+btn.dataset.slot});
    const other=receipt.querySelector('[data-peer]');
    if(other)other.onclick=()=>inspect({row:b.row,slot:x.back});
    after?.(r,receipt);
  }
  async function inspect(request){
    active?.abort();
    active=new AbortController();
    const {signal}=active;
    receipt.textContent='Checking the two archived records…';
    try{
      const selected=request.group?.startsWith('release/')?groups[request.group]:null;
      let source;
      if(selected){
        if(!issuers)issuers=new Uint32Array(await checked(await fetch(new URL('eligible.bin',files),{signal}),eligible.issuer_index.sha256));
        if(request.number<1||request.number>selected.count)throw Error('Invalid ordinal');
        source=await read(issuers[selected.byte_offset/4+request.number-1],signal);
      }
      const hit=source?{row:source.row,slot:releaseSlot(source)}:request.group?await selectRecord(c,request.group,request.number,signal):
        request.row!==undefined?request:{row:await locate(c,request.offset,signal),slot:request.slot};
      const record=await pair(hit.row,hit.slot,signal);
      if(signal.aborted)return;
      const a=record.a.issuer?record.a:record.b.issuer?record.b:null;
      if(a?.formed && (record.route==='formed_to_third'||record.group.startsWith('strict/'))){
        const ex=await releaseFrom(a,a===record.a?record.b:record.a,signal);
        if(ex)record.preparation={...ex,arrival:await arrivals(ex),arrival_receipt_sha256:receiptDigest,scope:'conditional release on fresh copies',relativeGaps:ex.panels.map(k=>lines[k].gap),unit:'radians per two local counts'};
      }
      if(signal.aborted)return;
      if(selected&&selected.panels[0]!==record.preparation?.panels[0])throw Error('Unexpected release family');
      if(request.group&&!selected&&!request.group.startsWith('shape/')&&request.group!==record.group&&
         request.group!==record.route+'/'+record.issuerDelta)throw Error('Group and record disagree');
      if(request.group?.startsWith('shape/')&&(!record.group.startsWith('strict/')||record.a.row>record.b.row))
        throw Error('Unexpected footprint anchor');
      try {
        record.energy=await compareEnergy(record,request,c);
      } catch (error) {
        if(signal.aborted)return;
        record.energy=null;
        record.energyError=error.message;
      }
      if(!signal.aborted)render(record,request);
    }catch(e){if(!signal.aborted)receipt.textContent='Unable to verify this entry. '+e.message;}
  }
  group.onchange=()=>{index.value=1;update();};
  get('#v4-by-group').onsubmit=e=>{e.preventDefault();inspect({group:group.value,number:+index.value});};
  get('#v4-by-address').onsubmit=e=>{e.preventDefault();inspect({offset:+home.value,slot:+slot.value});};
  const pick=key=>{
    if(!groups[key])return false;
    group.value=key;group.onchange();get('#v4-by-group').requestSubmit();return true;
  };
  for(const [k,pair] of Object.entries({...c.examples,...c.witnesses})){
    if(!pair)continue;
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='text';
    btn.textContent=({primary_zero:'Zero with repair',idle_equal:'Equal charges',idle_moving:'Booked transfer',primary_moving:'Strict transfer',outward_cancellation:'Cancellation',incomplete_to_third:'Incomplete footprint to a third observer'})[k]||names[k]||k.replaceAll('_',' ');
    btn.onclick=()=>inspect({row:pair.a.row,slot:pair.a.slot});
    get('.v4-shortcuts').append(btn);
  }
  group.value='strict/0';update();
  const params=new URL(location.href).searchParams;
  const key=params.get('group'), ordinal=Number(params.get('entry'));
  if(Object.hasOwn(groups,key)&&Number.isInteger(ordinal)&&ordinal>=1&&ordinal<=groups[key].count){
    group.value=key;group.onchange();index.value=ordinal;
    inspect({group:key,number:ordinal});
  }else if(params.has('offset'))inspect({offset:Number(params.get('offset')),slot:Number(params.get('slot')||0)});
  return {pick,inspect};
}
