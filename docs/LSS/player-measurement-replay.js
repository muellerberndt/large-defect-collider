import {element,localLink} from './player-shell.js';

export function createMeasurementReplay(panel,adjacent) {
  const by=id=>panel.querySelector('[id="'+id+'"]');
  const next=by('study-next'),previous=by('study-previous');
  let study=null,index=-1;
  next.onclick=()=>adjacent(index+1);
  previous.onclick=()=>adjacent(index-1);
  function start(data) {
    study=data;index=-1;
    panel.hidden=!data;
    if(!data)return;
    by('study-status').textContent=data.status;
    by('study-scope').textContent=data.scope;
    by('study-receipt').href=data.receiptURL;
    by('study-program').href=localLink('journal.html')+'#'+data.journal;
  }
  function draw(i) {
    if(!study || i===index)return;
    const f=study.frames[i];
    if(!f)return;
    index=i;
    by('study-counter').textContent=(i+1)+' / '+study.frames.length;
    by('study-title').textContent=f.title;by('study-caption').textContent=f.caption;
    by('study-phase').textContent=f.phase;
    by('study-records').replaceChildren(...f.rows.map(r=>{
      const row=element('div');row.append(element('dt',r.label),element('dd',r.value));return row;
    }));
    next.disabled=i===study.frames.length-1;
    previous.disabled=i===0;
  }
  return {start,draw};
}
