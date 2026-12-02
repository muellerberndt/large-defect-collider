import {element,level,localLink,mountHeader} from './player-shell.js';
mountHeader('Excitations');
const by=id=>document.getElementById(id),size=24,format=new Intl.NumberFormat('en-US',{maximumFractionDigits:5});
const params=new URLSearchParams(location.search),shapes={single_seam_dipole:'Single seam dipole',extended_balanced_path:'Balanced path',path_with_internal_face_sum:'Interior-mark path',branched_component:'Branched component',cycle:'Loop'};
let board=['l13','l202'].includes(params.get('board'))?params.get('board'):'',kind=params.has('station')?'unmapped':'footprints',page=0,sort='component_id',order='asc',serial=0,detailSerial=0,timer;
const number=n=>n==null?'—':format.format(n);
const human=s=>shapes[s]||String(s??'—').replaceAll('_',' ');
const idFor=row=>kind==='footprints'?row.component_id:row.station_offset;
const buttons=(host,options,current,change)=>{
  host.replaceChildren(...options.map(([value,label])=>{const b=element('button',label);b.setAttribute('aria-pressed',String(value===current));b.onclick=()=>change(value);return b;}));
};
function controls(){
  buttons(by('boards'),[['','Both levels'],['l13','Level 13'],['l202','Level 202']],board,v=>{board=v;page=0;load();});
  buttons(by('kinds'),[['footprints','Footprints'],['unmapped','Additional stations']],kind,v=>{kind=v;page=0;sort='component_id';order='asc';load();});
}
function columns(){
  return kind==='footprints'?[['component_id','Footprint'],['board','Level'],['shape','Shape'],['edges','Seams'],['site_work_gaps','Site work (gaps)'],['information_bits','Information (bits)']]:[['station_offset','Station'],['board','Level'],['disposition','Disposition'],['partner_offset','Partner'],['formation_rank','Service rank']];
}
function headers(){
  const tr=element('tr');
  for(const [key,label] of columns()){
    const h=element('th');h.scope='col';
    if(kind==='footprints'){
      const btn=element('button',label+(key===sort?(order==='asc'?' ↑':' ↓'):''));
      btn.onclick=()=>{order=key===sort&&order==='asc'?'desc':'asc';sort=key;page=0;load();};h.append(btn);
      if(key===sort)h.setAttribute('aria-sort',order==='asc'?'ascending':'descending');
    }else h.textContent=label;tr.append(h);
  }by('columns').replaceChildren(tr);
}
function draw(row){
  const tr=element('tr');
  for(const [i,[key]] of columns().entries()){
    const td=element('td'),value=row[key];
    if(!i){const b=element('button',row.name||row.annotation?.name||String(value),'row-link');b.onclick=()=>inspect(row);td.append(b);}
    else td.textContent=key==='board'?level(value):key==='shape'||key==='disposition'?human(value):key.endsWith('_offset')?String(value??'—'):number(value);
    tr.append(td);
  }
  return tr;
}
async function load(){
  clearTimeout(timer);const id=++serial;controls();headers();by('prev').disabled=true;by('next').disabled=true;
  const q=by('query').value.trim(),p=new URLSearchParams({limit:size,offset:page*size});
  if(board)p.set('board',board);if(q)p.set('q',q);
  if(kind==='footprints'){p.set('sort',sort);p.set('order',order);}
  const url=new URL(location.href);
  for(const [k,v] of Object.entries({board,q,kind:kind==='footprints'?'':kind,sort:sort==='component_id'?'':sort,order:order==='asc'?'':order,page:page?String(page+1):''})){
    if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);
  }
  history.replaceState(null,'',url);by('count').textContent='Reading catalogue…';
  try{
    const data=await window.catalogueRequest('/api/'+kind+'?'+p);if(id!==serial)return;
    by('rows').replaceChildren(...data.rows.map(draw));by('count').textContent=number(data.total)+(kind==='footprints'?' complete footprints':' additional station records');
    by('page').textContent=data.total?number(page*size+1)+'–'+number(Math.min((page+1)*size,data.total)):'No matches';
    by('prev').disabled=page===0;by('next').disabled=(page+1)*size>=data.total;
  }catch(err){if(id===serial){by('count').textContent=err.message;by('rows').replaceChildren();by('page').textContent='';}}
}
const dialog=by('detail');
by('detail').querySelector('.close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{detailSerial++;const u=new URL(location.href);u.searchParams.delete('id');u.searchParams.delete('station');if(board)u.searchParams.set('board',board);else u.searchParams.delete('board');history.replaceState(null,'',u);});
function fieldList(fields){
  const dl=element('dl',null,'details');for(const [k,v] of fields){dl.append(element('dt',k),element('dd',v));}return dl;
}
async function inspect(row){
  const mode=kind,ref=idFor(row),id=++detailSerial,path='/api/'+mode+'/'+row.board+'/'+ref;
  const url=new URL(location.href);url.searchParams.set('board',row.board);url.searchParams.set(mode==='footprints'?'id':'station',ref);
  history.replaceState(null,'',url);
  by('detail-level').textContent=level(row.board);by('detail-title').textContent=(mode==='footprints'?'Footprint ':'Station ')+ref;
  by('detail-body').replaceChildren();by('detail-status').textContent='Reading record…';if(!dialog.open)dialog.showModal();
  try{
    const detail=mode==='footprints'?await window.catalogueRequest(path):null;
    if(id!==detailSerial)return;
    const item=detail?.footprint||row;
    let note=detail?.annotation||item.annotation||{name:null,tags:[],note:'',version:0};
    const body=by('detail-body');by('detail-status').textContent='';
    const cells=mode==='footprints'?[['Shape',human(item.shape)],['Connected faces',number(item.faces)],['Tagged deliveries',number(item.third_receipts)],['Site work (gaps)',number(item.site_work_gaps)],['Bond work (half-gaps)',number(item.bond_work_half_gaps)],['Endpoint ΔH (nats)',number(item.endpoint_load_entropy_change_nats)],['Signed-class information (bits)',number(item.information_bits)],['Enclosing comparison',human(item.topology_status)],['Screen x / y / z',[item.x,item.y,item.z].map(number).join(' / ')]]:[['Disposition',human(item.disposition)],['Source offset',String(ref)],['Partner',String(item.partner_offset??'—')],['Formation rank',number(item.formation_rank)]];
    body.append(fieldList(cells));
    const source=detail?.dispositions[0]?.source_offset??detail?.deliveries[0]?.source_offset??item.anchor_offset??ref;
    const replay=element('a','Play native repair');replay.href=localLink('./',{board:row.board,...(mode==='footprints'?{id:ref}:{station:ref}),source});
    const original=element('a','Full measurement record');
    original.href=localLink('../reciprocal-seam-particle-catalogue.html',{board:row.board,...(mode==='footprints'?{id:ref}:{station_q:ref})})+(mode==='unmapped'?'#unmapped':'');
    const actions=element('div',null,'sources');actions.append(replay,original);body.append(actions);
    const form=element('form'),inputs={};
    for(const [key,caption] of [['name','Local name'],['tags','Tags, separated by commas'],['note','Observer note']]){
      const label=element('label',caption);const input=element(key==='note'?'textarea':'input');input.value=key==='tags'?note.tags.join(', '):(note[key]||'');input.maxLength=key==='note'?12000:key==='name'?160:2600;
      label.append(input);form.append(label);inputs[key]=input;
    }
    const save=element('button','Save in this browser');save.type='submit';form.append(save);body.append(form);
    form.onsubmit=async event=>{
      event.preventDefault();save.disabled=true;by('detail-status').textContent='';
      try{
        const updated=await window.catalogueRequest(path+'/annotation',{method:'PUT',body:JSON.stringify({version:note.version,name:inputs.name.value||null,tags:inputs.tags.value.split(',').map(s=>s.trim()).filter(Boolean),note:inputs.note.value})});
        if(id!==detailSerial)return;
        note=updated;by('detail-status').textContent='Saved in this browser.';load();
      }catch(err){if(id===detailSerial)by('detail-status').textContent=err.message;}
      finally{save.disabled=false;}
    };
  }catch(err){if(id===detailSerial)by('detail-status').textContent=err.message;}
}
by('query').value=params.get('q')||'';
if(params.get('kind')==='unmapped')kind='unmapped';
if(kind==='footprints'&&columns().some(c=>c[0]===params.get('sort')))sort=params.get('sort');
if(params.get('order')==='desc')order='desc';
page=Math.max(0,Math.min(25000,Number.parseInt(params.get('page'),10)||1)-1);
by('query').oninput=()=>{clearTimeout(timer);page=0;timer=setTimeout(load,200);};by('prev').onclick=()=>{if(page>0)page--;load();};by('next').onclick=()=>{page++;load();};
load();
if(params.has('id')&&board)inspect({board,component_id:params.get('id')});
if(params.has('station')&&board){const result=await window.catalogueRequest('/api/unmapped?board='+board+'&q='+encodeURIComponent(params.get('station')));if(result.rows[0])inspect(result.rows[0]);}
