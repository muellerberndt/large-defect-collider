import {assetBase,element,level,mountHeader,replayLink,searchMatches,scientificLink} from './player-shell.js';
import {experiments} from './player-experiments.js';
import {journalText} from './player-glossary.js';
import {whatToWatch} from './player-replay-help.js';

mountHeader('Journal');
const by=id=>document.getElementById(id);
by('receipts').href=new URL('collider-run-log.json',assetBase);
by('receipts').dataset.help='Download the machine-readable record of the published experiment runs.';
by('filter').dataset.help='Find experiments by a measured quantity, a footprint ID, a sphere level or words in an observation.';
function link(label,href,help){const a=element('a',label);a.href=href;a.dataset.help=help;return a;}
function article(e){
  const entry=element('article',null,'entry');entry.id=e.id;
  const label=element('div'),board=element('span',level(e.board),'technical');
  board.dataset.help='The sphere refinement level identifies the native network from which this experiment took its slice.';board.tabIndex=0;
  label.append(board,element('h3',e.title),link('Play replay',replayLink(e.id),whatToWatch(e)));
  const body=element('div'),seen=new Set();
  for(const s of e.observations?.length?e.observations:[e.summary]){
    const p=element('p',null,'observation');p.append(journalText(s,seen));body.append(p);
  }
  if(e.scope){
    const scope=element('p',null,'scope');scope.append(journalText(e.scope,seen));
    scope.dataset.help='These conditions identify the preparation and instrument to which this observation applies.';scope.tabIndex=0;body.append(scope);
  }
  const sources=element('div',null,'sources');
  if(e.href)sources.append(link('Original instrument',scientificLink(e),'Open the original experiment with its preparation settings, detector readings and controls.'));
  if(e.sourceFile)sources.append(link('Records',new URL(e.sourceFile,assetBase).href,'Open the registered data file for this experiment. It may contain a manifest referring to the individual measurements.'));
  body.append(sources);entry.append(label,body);return entry;
}
function render(){
  const text=by('filter').value.trim(),available=experiments.filter(e=>searchMatches(e,text)),groups=new Map();
  for(const e of available){const group=e.group==='herald-replication'?'Herald replication':e.category;
    if(!groups.has(group))groups.set(group,[]);groups.get(group).push(e);}
  const studies=by('mario-poneder'),terms=text.toLowerCase().split(/\s+/);
  for(const study of studies.querySelectorAll('article')){
    const words=(studies.querySelector('h2').textContent+' '+study.textContent).toLowerCase();
    study.hidden=!terms.every(term=>words.includes(term));
    study.style.display=study.hidden?'none':'';
  }
  const studyCount=studies.querySelectorAll('article:not([hidden])').length;
  studies.hidden=!studyCount;
  const nodes=[];
  for(const [name,records] of groups){
    const replicas=name==='Herald replication',section=element(replicas?'details':'section',null,'group');
    if(replicas)section.open=!!text||records.some(e=>'#'+e.id===location.hash);
    section.append(element(replicas?'summary':'h2',replicas?name+' · '+records.length:name));
    records.forEach(e=>section.append(article(e)));nodes.push(section);
  }
  by('entries').replaceChildren(...nodes);by('count').textContent=available.length+' searchable replays · '+studyCount+' research entries';
  if(!nodes.length&&!studyCount)by('entries').append(element('p','No matching observations.','empty'));
}
function reveal(){const target=document.getElementById(location.hash.slice(1));if(target){const group=target.closest('details');if(group)group.open=true;target.scrollIntoView();}}
by('filter').oninput=render;render();requestAnimationFrame(reveal);addEventListener('hashchange',reveal);
