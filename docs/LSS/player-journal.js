import {assetBase,element,level,mountHeader,replayLink,searchMatches} from './player-shell.js';
import {experiments,runExperiment} from './player-experiments.js';
import {loadCamera} from './player-camera.js';
import {loadKernel} from './electric-kernel.js';
import {archiveRoot,release} from './electric-archive.js';

mountHeader('Journal');
const by=id=>document.getElementById(id), filter=by('filter');
by('receipts').href=new URL('catalogue.json',archiveRoot);
const notes=by('research-notes');
let records=[];
const pageSize=8;
let page=0;
function render(anchor){
  const selected=records.filter(e=>searchMatches({...e,observations:e.frames.map(f=>f.title+' '+f.description+' '+f.rows.flat().join(' '))},filter.value));
  const pages=Math.max(1,Math.ceil(selected.length/pageSize));
  const anchored=selected.findIndex(e=>e.id===anchor);
  page=anchored>=0?Math.floor(anchored/pageSize):Math.min(page,pages-1);
  for(const nav of document.querySelectorAll('.journal-pages')){
    nav.hidden=pages===1;nav.replaceChildren();
    if(nav.hidden)continue;
    const select=element('select');select.setAttribute('aria-label','Journal page');
    for(let i=0;i<pages;i++)select.append(element('option',`Page ${i+1} of ${pages}`));
    select.selectedIndex=page;
    select.onchange=()=>{page=select.selectedIndex;render();by('entries').scrollIntoView({block:'start'});};
    nav.append(select);
  }
  const box=by('entries');box.replaceChildren();
  for(const e of selected.slice(page*pageSize,(page+1)*pageSize)){
    const node=element('article',null,'entry');node.id=e.id;
    const heading=element('div');heading.append(element('span',[level(e.board),e.category].filter(Boolean).join(' · '),'technical'),element('h3',e.title));
    const column=element('div');column.append(element('p',e.summary,'observation'),element('p',e.scope,'scope'));
    const sources=element('div',null,'sources');const play=element('a','Play experiment');play.href=replayLink(e.id);
    const receipt=element('a','Method and original records');receipt.href=e.receiptURL;
    const rows=element('details');rows.append(element('summary','Read the stages'));
    for(const f of e.frames){
      const block=element('section');block.append(element('h3',f.title),element('p',f.description));
      for(const [label,value] of f.rows)block.append(element('p',label+' · '+value,'scope'));rows.append(block);
    }
    sources.append(play,receipt);column.append(sources);
    if(e.error)column.append(element('p','Replay unavailable · '+e.error,'scope'));
    else column.append(rows);node.append(heading,column);box.append(node);
  }
  notes.hidden=!!filter.value&&!notes.textContent.toLowerCase().includes(filter.value.toLowerCase());
  const unavailable=selected.filter(e=>e.error).length;
  by('count').textContent=selected.length+' experiment'+(selected.length===1?'':'s')+' · '+release+(unavailable?' · '+unavailable+' replay unavailable':'');
}
by('journal-download').onclick=()=>{
  const experiments=records.map(({id,title,board,category,summary,scope,receiptURL,source,error,frames})=>
    ({id,title,board,category,summary,scope,receiptURL,source,error,replayURL:replayLink(id),frames}));
  const researchNotes=Array.from(notes.querySelectorAll('article'),article=>({
    id:article.id,heading:article.querySelector('h3').textContent,
    dateAndPreparation:article.querySelector('.technical').textContent,
    observations:Array.from(article.querySelectorAll('.observation'),p=>p.textContent),
    sources:Array.from(article.querySelectorAll('a'),a=>({title:a.textContent,url:a.href}))
  }));
  const blob=new Blob([JSON.stringify({release,experiments,notes:researchNotes},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=element('a');a.download='collider-journal.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
filter.addEventListener('input',()=>{page=0;render();});
function showLinkedEntry(){
  const anchor=decodeURIComponent(location.hash.slice(1));render(anchor);
  if(anchor)document.getElementById(anchor)?.scrollIntoView();
}
window.addEventListener('hashchange',showLinkedEntry);
try{
  const law=await loadKernel();
  const cameras=new Map();
  records=await Promise.all(experiments.map(async e=>{
    const source={cut:e.cut};
    try{
      if(e.evidence){
        const frames=await runExperiment(e,law,{base:assetBase});
        const records=frames[0].receipt.sourceRecords;
        return {...e,source:{kind:'Detector counts',files:records.sources??[records.source]},frames};
      }
      if(!cameras.has(e.cut))cameras.set(e.cut,loadCamera(e.cut,{base:assetBase}));
      const camera=await cameras.get(e.cut);
      Object.assign(source,{run:camera.run,release:camera.release,camera_sha256:camera.cameraSha256});
      const frames=await runExperiment(e,law,{base:assetBase,camera});
      return {...e,source,frames};
    }catch(error){
      return {...e,source,frames:[],error:error.message};
    }
  }));
  showLinkedEntry();by('journal-download').disabled=false;
}catch(error){by('count').textContent=error.message;}
