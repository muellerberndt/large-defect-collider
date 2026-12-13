import {element,localLink} from './player-shell.js';
import {weighingControls} from './weighing-controls.js';
import {DEFAULT_LAW,lawById} from './laws.js';

// An exported record names the repair law it was recorded under, beside any pin it already carries.
function withLaw(receipt,id){
  const law=lawById(id??DEFAULT_LAW);
  return law?{...receipt,law:{id:law.id,title:law.title,...(law.rer.pin?{pin:law.rer.pin}:{}),...receipt.law}}:receipt;
}

export function createMeasurementReplay(panel,adjacent) {
  const by=id=>panel.querySelector('[id="'+id+'"]');
  const next=by('study-next'),previous=by('study-previous');
  const download=by('study-export');
  let study=null,index=-1;
  next.onclick=()=>adjacent(index+1);
  previous.onclick=()=>adjacent(index-1);
  download.onclick=()=>{
    if(!study?.receipt)return;
    const blob=new Blob([JSON.stringify(withLaw(study.receipt,study.law),null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=study.receipt.experiment?'ldc-'+study.receipt.experiment+'.json':'ldc-unified-instrument.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  function start(data) {
    study=data;index=-1;
    panel.hidden=!data;
    download.hidden=!data?.receipt;
    panel.querySelector('.weighing-controls')?.remove();
    if(!data)return;
    if(['quark-weighing','candidate-mass-balance','source-clock'].includes(data.receipt?.experiment))
      by('study-records').after(weighingControls(data.receipt));
    by('study-status').textContent=[lawById(data.law??DEFAULT_LAW)?.label,data.status].filter(Boolean).join(' · ');
    by('study-scope').textContent=data.scope;
    by('study-receipt').href=data.receiptURL;
    by('study-program').href=data.program?localLink(data.program):localLink('journal.html')+'#'+data.journal;
    by('study-program').textContent=data.program?'Particle family and evidence':'Research decisions and next tests';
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
