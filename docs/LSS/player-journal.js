import {element,level,mountHeader,replayLink,searchMatches} from './player-shell.js';
import {experiments} from './player-experiments.js';
import {loadKernel} from './electric-kernel.js';
import {archiveRoot,release} from './electric-archive.js';

mountHeader('Journal');
const by=id=>document.getElementById(id), filter=by('filter');
by('receipts').href=new URL('catalogue.json',archiveRoot);
const notes=by('research-notes');
let records=[];
function render(){
  const selected=records.filter(e=>searchMatches({...e,observations:e.frames.map(f=>f.title+' '+f.description+' '+f.rows.flat().join(' '))},filter.value));
  const box=by('entries');box.replaceChildren();
  for(const e of selected){
    const node=element('article',null,'entry');node.id=e.id;
    const heading=element('div');heading.append(element('span',level(e.board)+' · '+e.category,'technical'),element('h3',e.title));
    const column=element('div');column.append(element('p',e.summary,'observation'),element('p',e.scope,'scope'));
    const sources=element('div',null,'sources');const play=element('a','Play experiment');play.href=replayLink(e.id);
    const receipt=element('a','Method and original records');receipt.href=e.receiptURL;
    const rows=element('details');rows.append(element('summary','Read the stages'));
    for(const f of e.frames){
      const block=element('section');block.append(element('h3',f.title),element('p',f.description));
      for(const [label,value] of f.rows)block.append(element('p',label+' · '+value,'scope'));rows.append(block);
    }
    sources.append(play,receipt);column.append(sources,rows);node.append(heading,column);box.append(node);
  }
  notes.hidden=!!filter.value&&!notes.textContent.toLowerCase().includes(filter.value.toLowerCase());
  by('count').textContent=selected.length+' experiment'+(selected.length===1?'':'s')+' · '+release;
}
by('journal-download').onclick=()=>{
  const blob=new Blob([JSON.stringify({release,experiments:records.map(({id,title,board,category,scope,receiptURL,frames})=>({id,title,board,category,scope,receiptURL,frames}))},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=element('a');a.download='collider-journal.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
filter.addEventListener('input',render);
try{
  const law=await loadKernel();
  records=await Promise.all(experiments.map(async e=>({...e,frames:(await e.load())(law)})));
  render();by('journal-download').disabled=false;
  if(location.hash)document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}catch(error){by('count').textContent=error.message;}
