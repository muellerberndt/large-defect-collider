import {assetBase,element,level,mountHeader,replayLink,searchMatches} from './player-shell.js';
import {experiments,runExperiment} from './player-experiments.js';
import {loadCamera} from './player-camera.js';
import {loadKernel} from './electric-kernel.js';
import {archiveRoot,release} from './electric-archive.js';

mountHeader();
const by=id=>document.getElementById(id), filter=by('filter');
by('receipts').href=new URL('catalogue.json',archiveRoot);
const notes=by('research-notes');
let records=[];
const pageSize=8;
let page=0;
// Each research note folds to its date and question. The notes are paged like the experiments, and the search
// box selects notes by the same rule: every word of the query appears in the note.
const notePageSize=25;
let notePage=0;
const noteItems=[];
for(const article of notes.querySelectorAll(':scope > article.entry')){
  const tag=article.querySelector('.technical'),title=article.querySelector('h3');
  if(!title)continue;
  const fold=element('details'),summary=element('summary'),body=element('div',null,'note-body');
  summary.append(...[tag,title].filter(Boolean));
  body.append(...article.childNodes);
  for(const box of body.querySelectorAll(':scope > div'))if(!box.textContent.trim())box.remove();
  fold.append(summary,body);article.replaceChildren(fold);article.classList.add('note-entry');
  noteItems.push({article,fold,text:(article.id+' '+article.textContent).toLowerCase()});
}
const noteCount=element('p',null,'technical note-count');noteCount.setAttribute('role','status');
const notePagers=['Research note pages','Research note pages at end'].map(label=>{
  const nav=element('nav',null,'paging note-pages');nav.setAttribute('aria-label',label);return nav;
});
notes.querySelector('h2')?.after(noteCount,notePagers[0]);notes.append(notePagers[1]);
function renderNotes(anchor){
  const words=filter.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const shown=noteItems.filter(n=>n.article===anchor||words.every(w=>n.text.includes(w)));
  const pages=Math.max(1,Math.ceil(shown.length/notePageSize));
  const at=shown.findIndex(n=>n.article===anchor);
  notePage=at>=0?Math.floor(at/notePageSize):Math.min(notePage,pages-1);
  const visible=new Set(shown.slice(notePage*notePageSize,(notePage+1)*notePageSize));
  for(const n of noteItems)n.article.hidden=!visible.has(n);
  notes.hidden=!shown.length;
  noteCount.textContent=shown.length+' note'+(shown.length===1?'':'s')+(words.length?(shown.length===1?' matches':' match')+' the search':'')+
    (pages>1?' · '+(notePage*notePageSize+1)+'–'+(notePage*notePageSize+visible.size)+' shown':'');
  for(const nav of notePagers){
    nav.hidden=pages===1;nav.replaceChildren();
    if(nav.hidden)continue;
    const select=element('select');select.setAttribute('aria-label','Research note page');
    for(let i=0;i<pages;i++)select.append(element('option',`Notes page ${i+1} of ${pages}`));
    select.selectedIndex=notePage;
    select.onchange=()=>{notePage=select.selectedIndex;renderNotes();notes.scrollIntoView({block:'start'});};
    nav.append(select);
  }
}
// The note that holds an element, if any.
const noteOf=node=>noteItems.find(n=>n.article.contains(node));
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
  const target=anchor&&document.getElementById(anchor),linked=target&&noteOf(target);
  renderNotes(linked?.article);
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
filter.addEventListener('input',()=>{page=0;notePage=0;render();});
// A link to a note opens it on its page. A link to an experiment shows the page of experiments that holds it.
function showLinkedEntry(){
  const anchor=decodeURIComponent(location.hash.slice(1));
  const target=anchor&&document.getElementById(anchor),note=target&&noteOf(target);
  if(records.length)render(anchor);else renderNotes(note?.article);
  if(!target)return;
  if(note)note.fold.open=true;
  target.scrollIntoView();
}
window.addEventListener('hashchange',showLinkedEntry);
// The notes are static. Show their first page, or the linked note, before the experiments have been replayed.
showLinkedEntry();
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
