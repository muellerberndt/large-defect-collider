import {assetBase,element,level,mountHeader,replayLink,searchMatches,scientificLink} from './player-shell.js';
import {experiments} from './player-experiments.js';

mountHeader('Journal');
const by=id=>document.getElementById(id);
by('receipts').href=new URL('collider-run-log.json',assetBase);
function link(label,href){const a=element('a',label);a.href=href;return a;}
function article(e){
  const entry=element('article',null,'entry');entry.id=e.id;
  const label=element('div');label.append(element('span',level(e.board),'technical'),element('h3',e.title),link('Play replay',replayLink(e.id)));
  const body=element('div');
  for(const s of e.observations?.length?e.observations:[e.summary])body.append(element('p',s,'observation'));
  if(e.scope)body.append(element('p',e.scope,'scope'));
  const sources=element('div',null,'sources');
  if(e.href)sources.append(link('Original instrument',scientificLink(e)));
  if(e.sourceFile)sources.append(link('Records',new URL(e.sourceFile,assetBase).href));
  body.append(sources);entry.append(label,body);return entry;
}
function render(){
  const text=by('filter').value.trim(),available=experiments.filter(e=>searchMatches(e,text)),groups=new Map();
  for(const e of available){const group=e.group==='herald-replication'?'Herald replication':e.category;
    if(!groups.has(group))groups.set(group,[]);groups.get(group).push(e);}
  const nodes=[];
  for(const [name,records] of groups){
    const replicas=name==='Herald replication',section=element(replicas?'details':'section',null,'group');
    if(replicas)section.open=!!text||records.some(e=>'#'+e.id===location.hash);
    section.append(element(replicas?'summary':'h2',replicas?name+' · '+records.length:name));
    records.forEach(e=>section.append(article(e)));nodes.push(section);
  }
  by('entries').replaceChildren(...nodes);by('count').textContent=available.length+' searchable replays';
  if(!nodes.length)by('entries').append(element('p','No matching observations.','empty'));
}
function reveal(){const target=document.getElementById(location.hash.slice(1));if(target){const group=target.closest('details');if(group)group.open=true;target.scrollIntoView();}}
by('filter').oninput=render;render();requestAnimationFrame(reveal);addEventListener('hashchange',reveal);
