import {dataDirectory} from './asset-directory.js';
import {categories,sortNames} from './campaign-index-core.js';

const by=id=>document.getElementById(id),fmt=new Intl.NumberFormat('en-US');
const params=new URLSearchParams(location.search),base=dataDirectory(params.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const assetRoot=new URL('archive-index/',base).href;
const worker=new Worker(new URL('campaign-index-worker.js',import.meta.url),{type:'module'});
const fields=['category','scope','work','identity','shape','sort','direction','key'];
const defaults={category:'all',scope:'any',work:'any',identity:'any',shape:'any',sort:'source',direction:'asc',key:''};
let task=0,page=0,rows=[],selection=null,flags,domain,typing,shapesReady=false;
function tag(kind,text){const n=document.createElement(kind);if(text!=null)n.textContent=text;return n;}
function nice(s){return s.replaceAll('_',' ');}
function signed(n){return (n>0?'+':'')+n;}
function href(file,values,hash=''){
  const url=new URL(file,location.href);url.search='';url.hash=hash;
  for(const [k,v] of Object.entries(values))if(v!=null)url.searchParams.set(k,String(v));
  if(params.has('dataBase'))url.searchParams.set('dataBase',base.href);return url.href;
}
for(const a of document.querySelectorAll('a[data-local]'))if(params.has('dataBase')){
  const u=new URL(a.getAttribute('href'),location.href);u.searchParams.set('dataBase',base.href);a.href=u;
}
for(const [k,v] of Object.entries(categories))by('category').add(new Option(v,k));
for(const [k,v] of Object.entries(sortNames))by('sort').add(new Option(v,k));
by('board').value=params.get('board')==='l13'?'l13':'l202';
for(const k of fields)if(k!=='shape'&&params.has(k)){
  const e=by(k),v=params.get(k);if(e.tagName==='INPUT'||[...e.options].some(o=>o.value===v))e.value=v;
}
page=/^\d+$/.test(params.get('page')||'')?Math.max(0,Number(params.get('page'))-1):0;
function filter(){return Object.fromEntries(fields.map(k=>[k,k==='shape'&&!shapesReady?(params.get('shape')||'any'):by(k).value]));}
function updateURL(f){
  const u=new URL(location.href);u.searchParams.set('board',by('board').value);
  for(const k of fields){if(f[k]!==defaults[k])u.searchParams.set(k,f[k]);else u.searchParams.delete(k);}
  if(page)u.searchParams.set('page',String(page+1));else u.searchParams.delete('page');
  history.replaceState(null,'',u);
}
function submit(reset=false){
  clearTimeout(typing);if(reset)page=0;
  const f=filter();updateURL(f);
  const id=++task;worker.postMessage({id,board:by('board').value,base:assetRoot,filter:{...f,page,pageSize:32}});
  by('status').textContent='Reading the selected native outcomes…';by('status').dataset.error='false';
}
function ref(row){return row.shape_class?{id:row.record}:{station:row.record};}
function experiment(row){return href('campaign-archive.html',{board:by('board').value,case:'custom',...ref(row),source:row.source},'trial-title');}
function metric(value,label){const x=tag('div');x.append(tag('b',fmt.format(value)),tag('small',label));return x;}
function measurement(name,value){const line=tag('div');line.append(tag('dt',name),tag('dd',value));return line;}
function show(row,scroll=false){
  selection=row?.source??null;by('selected').hidden=!row;
  for(const tr of by('rows').children)tr.setAttribute('aria-selected',String(Number(tr.dataset.source)===selection));
  if(!row)return;
  by('selected-title').textContent='Native source '+row.source+' · partner '+row.partner+'. '+(row.shape_class?'Footprint '+row.record+' · '+nice(row.shape)+' · signed class '+row.shape_class:'Additional station row'+(row.supplemental_stations.length>1?'s ':' ')+row.supplemental_stations.join(' / '))+'.';
  const bits=row.fixed_flags,payout=row.native_bond_half_gaps<0?'Unmeasured':row.native_bond_half_gaps+' half-gaps';
  const quiet=n=>n<0?'unmeasured':String(n);
  const fixed=(bits&flags.complete)?(bits&flags.identical_remote?'Both entire remote journals agree':'At least one remote journal differs'):'Incomplete fixed aperture';
  const recoil=bits&flags.recoil_reference?'Native mass unmeasured. Reference-weight trials exist here.':'Native mass unmeasured';
  by('measurements').replaceChildren(
    measurement('Forming sign and rank',signed(row.birth_sign)+' at rank '+row.formation_rank),
    measurement('Archived forming bond work',payout),
    measurement('Later quiet readings at source / partner',quiet(row.later_quiet_source)+' / '+quiet(row.later_quiet_partner)),
    measurement('Archived terminal disposition',nice(row.terminal)),
    measurement('Net site / bond work difference',signed(row.site_delta)+' gaps / '+signed(row.bond_delta)+' half-gaps'),
    measurement('Changed appointments',row.changed_appointments+' · strict removed '+row.removed_strict+', added '+row.added_strict),
    measurement('Final changed native homes',String(row.changed_homes)),
    measurement('Signed native hops','+1 sign '+row.positive_hops+' / −1 sign '+row.negative_hops),
    measurement('Hops verified before and after','One rim '+row.one_rim_hops+' / both rims '+row.two_rim_hops),
    measurement('Crossed fixed radius 1 / 2 / 3',row.cross_r1+' / '+row.cross_r2+' / '+row.cross_r3+' signed hops'),
    measurement('Fixed radius 2 and 3',fixed),
    measurement('Changed outer reporters',row.changed_r2_reporters+' at radius 2 / '+row.changed_r3_reporters+' at radius 3'),
    measurement('Changed final homes inside radius 2',String(row.changed_final_inside_r2)),
    measurement('Recoil mass',recoil));
  by('open-trial').href=experiment(row);
  by('open-herald').href=href('campaign-herald.html',{board:by('board').value,...ref(row),source:row.source,catalogue:1,operation:'source',herald:'true',branch:0,time:16});
  by('open-material').href=href('campaign-compact.html',{board:by('board').value,...ref(row),source:row.source,radius:3,prep:'gateway',time:4});
  by('open-native').href=href('./',{board:by('board').value,...ref(row),source:row.source,observer:'source',stage:'formation'});
  by('open-probe').hidden=!(bits&flags.recoil_reference);
  if(!by('open-probe').hidden)by('open-probe').href=href('campaign-probes.html',{trial:by('board').value+'-'+row.record+'-recoil-1_0.4_reflect_0.00001'});
  if(scroll)by('selected').scrollIntoView({block:'start'});
}
function receive(data){
  if(data.kind==='progress'){
    if(data.board===by('board').value&&data.base===assetRoot)by('status').textContent='Verified data shards '+data.made+' / '+data.total+'.';return;
  }
  if(data.id!==task)return;
  if(data.kind==='error'){by('status').textContent=data.message;by('status').dataset.error='true';by('counts').replaceChildren();by('rows').replaceChildren();by('page-reading').textContent='';by('previous').disabled=by('next').disabled=true;show(null);return;}
  const r=data.result;domain=data.domain;flags=data.flags;page=r.page;rows=r.rows;
  if(!shapesReady){
    by('shape').replaceChildren(new Option('All shapes','any'),...data.shapes.map(s=>new Option(nice(s),s)));
    if(data.shapes.includes(params.get('shape')))by('shape').value=params.get('shape');shapesReady=true;
  }
  updateURL(filter());
  by('status').textContent=fmt.format(domain.rows)+' forming sources verified on this screen · '+fmt.format(domain.complete_footprints)+' complete footprints · '+fmt.format(domain.additional_station_rows)+' additional reporting station rows.';
  by('counts').replaceChildren(metric(r.total,'matching forming sources'),metric(r.hops,'signed hops'),metric(r.identicalRemote,'identical remote journals'),metric(r.changedWork,'changed repair payouts'));
  by('previous').disabled=page===0;by('next').disabled=page+1>=r.pages;
  by('page-reading').textContent=r.total?'Sources '+fmt.format(page*r.pageSize+1)+'–'+fmt.format(page*r.pageSize+r.rows.length)+' of '+fmt.format(r.total):'No matching source';
  const grid=by('rows');grid.replaceChildren();
  if(!r.total){const tr=tag('tr'),td=tag('td','No source matches this combination of readings.');td.colSpan=7;tr.append(td);grid.append(tr);}
  for(const row of rows){
    const tr=tag('tr');tr.dataset.source=String(row.source);
    const replay=tag('a',String(row.source));replay.href=experiment(row);replay.title='Replay the held write at this exact source';
    const record=tag('button',String(row.record));record.type='button';record.title='Inspect the full formation and work readings';
    record.onclick=()=>show(row,true);
    const parts=[replay,record,row.formation_rank,signed(row.site_delta)+' / '+signed(row.bond_delta),row.positive_hops+row.negative_hops,row.two_rim_hops,row.fixed_flags&flags.complete?(row.fixed_flags&flags.identical_remote?'Identical':'Different'):'Incomplete'];
    for(const value of parts){const td=tag('td');if(value instanceof Node)td.append(value);else td.textContent=String(value);tr.append(td);}grid.append(tr);
  }
  show(rows.find(row=>row.source===selection)||rows[0]);
  by('download').href=new URL('manifest.json',assetRoot);
  by('provenance').textContent='Manifest SHA-256 '+data.manifestHash+'. Each compressed shard and its expanded column table are verified before filtering.';
}
worker.onmessage=e=>receive(e.data);worker.onerror=e=>{by('status').textContent='The background catalogue reader failed. '+e.message;by('status').dataset.error='true';};
by('lookup').onsubmit=e=>{e.preventDefault();submit(true);};
for(const k of [...fields.filter(k=>k!=='key'),'board'])by(k).addEventListener('change',()=>submit(true));
by('key').addEventListener('input',()=>{clearTimeout(typing);typing=setTimeout(()=>submit(true),190);});
by('clear').onclick=()=>{for(const k of fields)by(k).value=defaults[k];submit(true);};
by('previous').onclick=()=>{page--;submit();};by('next').onclick=()=>{page++;submit();};
submit();

let predictionPacket;
async function localPrediction(){
  if(!by('prediction').open)return;
  try{
    predictionPacket??=(async()=>{
      const {sha256}=await import('./digest.js'),u=new URL('formation-predictors.json',base),resp=await fetch(u);
      if(!resp.ok)throw Error('Cannot read the signature census.');
      const bytes=await resp.arrayBuffer(),hash=Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
      if(hash!=='d0fa24bc5c09d8885f3876e59d57014a22bdde3814749ad13bfe15a3adca0b2c')throw Error('The signature census differs from the verified release.');
      by('predictors-data').href=u;return JSON.parse(new TextDecoder().decode(bytes));
    })();
    const packet=await predictionPacket,board=by('board').value,key=by('prediction-case').value,block=packet.boards[board],pair=block.witnesses[key];
    const metric={different_rim_motion:'two_rim_hop',different_bond_work:'two_meter_gain',opposite_site_work:'site_gain',different_motion:'any_signed_hop'}[key];
    const tier=block.tiers[pair.tier],score=tier.outcomes[metric];
    by('prediction-source').textContent='Matched birth readings. '+packet.tiers[pair.tier]+'. '+fmt.format(tier.compared_sources)+' complete forming sources had the required meters.';
    by('prediction-pairs').replaceChildren(...[pair.first,pair.second].map(row=>{
      const card=tag('article'),a=tag('a','Replay source '+row.source);a.href=href('campaign-archive.html',{board,case:'custom',id:row.component,source:row.source},'trial-title');
      card.append(a,tag('p','Footprint '+row.component+' · forming rank '+row.rank+' · sign '+signed(row.birth_sign)),tag('p','Held site / bond work difference '+signed(row.held_site_gaps)+' / '+signed(row.held_bond_half_gaps)+' · native signed hops '+(row.positive_hops+row.negative_hops)+' · two-rim hops '+row.two_rim_hops),tag('p','Source port records '+row.source_primary.join(' ')+' · partner port records '+row.partner_primary.join(' ')));return card;
    }));
    by('prediction-bound').textContent=fmt.format(score.ambiguous_signature_groups)+' local signatures admitted different outcomes. Any deterministic lookup from these readings must disagree with at least '+fmt.format(score.minimum_disagreements_for_any_deterministic_lookup)+' measured cases in this finite catalogue. Every complete source-and-three-neighbour signature appeared only once on this board, so its predictive value remains untested by repeats.';
  }catch(e){by('prediction-source').textContent=e.message;predictionPacket=null;}
}
by('prediction').addEventListener('toggle',localPrediction);by('prediction-case').addEventListener('change',localPrediction);by('board').addEventListener('change',localPrediction);
if(location.hash==='#prediction')by('prediction').open=true;
