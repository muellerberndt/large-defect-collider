import {showLeadRanking,showObserverWinding} from './LSS/lead-ranking.js';
import {element,mountHeader} from './LSS/player-shell.js';
import {mountDiscoverySelector} from './LSS/discovery-select.js';
import {enhanceFamily} from './LSS/particle-map.js';
import {discoveryRun,cutRoot} from './LSS/discovery-source.js';
import {excitationSurvey,footprintView,ownerView,pageLink,webPage} from './LSS/excitation-catalogue.js';

mountHeader();
mountDiscoverySelector();
const rows=[...document.querySelectorAll('.candidate-table tbody tr')];
const run=discoveryRun;
const number=new Intl.NumberFormat('en-US');
const rich=(fields={})=>webPage('reciprocal-seam-particle-catalogue.html',run,fields);
function witness(study,s){
  if(study.comparison==='lower'||study.comparison==='upper'){
    const name=study.comparison+'_z',g=s.weak_branches[name];
    return {text:number.format(g.deliveries)+' linked '+study.comparison+'-Z deliveries in this cut.',group:study.comparison+'_only',owner:g.representative};
  }
  if(study.comparison==='positive'||study.comparison==='negative'){
    const value=study.comparison==='positive'?'3':'-3',g=s.primary_flux[value];
    return {text:number.format(g.seams)+' complete strict formations have '+(value==='3'?'+3':'−3')+' at the first endpoint in units of e/3.',owner:g.representative};
  }
  if(study.comparison==='colour-single'){
    const group=s.native_stocks.filter(item=>item.payload==='prepared_five_code_single' && item.initial_load===1 && item.settled_load===1 && item.initial_charge_thirds===1 && item.settled_charge_thirds===1 && item.owners>0);
    if(group.length)return {text:number.format(group.reduce((sum,entry)=>sum+entry.owners,0))+' single-stock owners returned +1/3 on the sharp charge cohort.',owner:group[0].representative};
  }
  return null;
}
function show(row,study,s){
  row.dataset.aliases=[row.dataset.aliases||'',...study.targets].join(' ');
  const cell=row.cells[1],tests=row.cells[2],evidence=element('div',null,'candidate-evidence');
  const commissioned = cell.querySelector('[data-commissioned-evidence]');
  cell.replaceChildren(element('span',study.standing,'candidate-standing'),element('strong',study.choice+'.'),document.createTextNode(' '+study.reason));
  const match=witness(study,s);
  if(match){
    cell.append(element('p',match.text));
    if(match.group)evidence.append(pageLink('Browse '+match.group.split('_')[0]+' weak branch',rich({receiver:match.group})));
    if(match.group)evidence.append(pageLink('Compare matched lower and upper readings','#matched-weak'));
    const footprint=footprintView(match.owner,run);
    if(footprint)evidence.append(pageLink('Footprint '+match.owner.component_id,footprint));
    evidence.append(pageLink('Locate measured owner in 3D',ownerView(match.owner,run)));
    if(match.owner.receiver && Number.isSafeInteger(match.owner.receiver_row)){
      const receiver={run,station:match.owner.receiver,row_index:match.owner.receiver_row};
      evidence.append(pageLink('Locate booked third receiver in 3D',ownerView(receiver,run)));
    }
  }
  if(study.comparison==='colour-single')evidence.append(pageLink('Compare direct births with the +e/3 control','#strict-birth'));
  if(study.comparison==='field')evidence.append(pageLink('Measured face circuits',webPage('face-defect.html',run)));
  if(study.comparison==='unclassified')evidence.append(pageLink('Browse measured signed classes',rich()+'#excitation-classes'));
  const cutReceipts={
    assay:rich()+'#lepton-triple',
    'triple-phase':'LSS/data/excitations/'+run+'-triple-phase.json',
    'two-face-field':'LSS/data/excitations/level202-r7904-two-face-field.json',
  };
  for(const receipt of study.receipts){
    if(receipt.run && receipt.run!==run)continue;
    evidence.append(pageLink(receipt.label,new URL(cutReceipts[receipt.href] || receipt.href,import.meta.url).href));
  }
  if(commissioned) cell.append(commissioned);
  cell.append(evidence);
  const controls=element('details',null,'candidate-comparison');
  controls.append(element('summary','Controls and alternatives'),element('p',study.alternative_readings.join(' · ')+'.'));
  if(study.same_source_test)controls.append(element('p',study.same_source_test));
  tests.replaceChildren(element('p',study.discriminator),controls);
}
const render=enhanceFamily();
const catalogueLink=document.getElementById('selected-catalogue');
catalogueLink.href=rich();
document.getElementById('signed-source').href=new URL('discovery.json',cutRoot(run));
render();
excitationSurvey().then(({survey:s,roster})=>{
  if(rows.some(row=>!roster.studies[row.id]))throw Error('Particle roster and studies disagree.');
  for(const row of rows)show(row,roster.studies[row.id],s);
  document.getElementById('footprint-total').textContent=number.format(s.totals.footprints);
  document.getElementById('class-total').textContent=number.format(s.classes.length);
  document.getElementById('receiver-total').textContent=number.format(s.totals.deliveries);
  document.getElementById('source-state').textContent='Radius '+number.format(Number(run.split('-r')[1]))+' · signed native source verified';
  render();
  showObserverWinding(run,s,roster);
  showLeadRanking(run,s,roster,rows).then(render).catch(err=>{
    document.querySelector('[data-ranking-status]').textContent=err.message;
  });
}).catch(err=>{document.getElementById('source-state').textContent=err.message;document.querySelector('[data-ranking-status]').textContent=err.message;});
