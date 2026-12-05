import {cutRoot,discoveryIndex,discoveryRun,hashHex,readSignedJSON,reach} from './discovery-source.js';

const rosterURL=new URL('../data/top-candidates.json',import.meta.url);
const loading=new Map();
const display=new Intl.NumberFormat('en-US');
export function webPage(path,run,fields={}){
  const url=new URL('../'+path,import.meta.url);
  url.search=new URLSearchParams({run,...fields});
  return url.href;
}
export function ownerView(w,run){
  if(w?.run!==run || typeof w.station!=='string' || !/^\d+$/.test(w.station) || !Number.isSafeInteger(w.row_index))throw Error('Missing authenticated native owner.');
  const fields={board:'l202',station:w.station,row:String(w.row_index)};
  if(w.partner)fields.partner=w.partner;
  if(w.component_id)fields.id=String(w.component_id);
  return webPage('slices.html',run,fields);
}
export function footprintView(w,run){
  return w?.component_id?webPage('reciprocal-seam-particle-catalogue.html',run,{board:'l202',id:String(w.component_id)}):null;
}
export function pageLink(label,href){
  const a=document.createElement('a');
  a.textContent=label;
  a.href=href;
  return a;
}
async function readJSON(url){
  const response=await reach(url);
  if(!response.ok)throw Error('The excitation catalogue could not be read (HTTP '+response.status+').');
  const bytes=await response.arrayBuffer();
  return {bytes,value:JSON.parse(new TextDecoder().decode(bytes))};
}
async function verify(run){
  const [index,assay,roster]=await Promise.all([discoveryIndex(run),readSignedJSON(new URL('assays/',cutRoot(run)),'lepton-triple'),readJSON(rosterURL)]);
  const definition=roster.value.runs?.[run];
  if(roster.value.release!==index.release || definition?.catalogue_sha256!==index.products.catalogue.sha256)
    throw Error('Candidate sources and signed catalogue disagree.');
  const packet=await readJSON(new URL('../'+definition.measurement_file,import.meta.url));
  if(await hashHex(packet.bytes)!==definition.measurement_sha256)throw Error('Excitation index digest mismatch.');
  const survey=packet.value;
  if(survey.schema!=='oph.reciprocal-seam.excitation-catalogue.v1' || survey.run!==run || survey.release!==index.release ||
    survey.catalogue_sha256!==index.products.catalogue.sha256 || survey.native_manifest_sha256!==index.native_manifest_sha256 ||
    survey.catalogue_audit_sha256!==index.products.independent_audit.sha256 || survey.discovery_sha256!==index.digest ||
    survey.lepton_assay_sha256!==assay.sha256 || assay.document.run!==run || assay.document.discovery_sha256!==index.digest ||
    survey.classes.reduce((sum,c)=>sum+c.footprints,0)!==survey.totals.footprints ||
    Object.values(survey.receiver_groups).reduce((sum,c)=>sum+c.footprints,0)!==survey.totals.footprints ||
    Object.values(survey.primary_flux).reduce((sum,c)=>sum+c.seams,0)!==survey.totals.seams ||
    Object.values(survey.contour_outcomes).reduce((sum,c)=>sum+c.deliveries,0)!==survey.totals.deliveries)
    throw Error('Excitation classes do not match the registered cut.');
  return {survey,roster:roster.value,source:cutRoot(run)};
}
export function excitationSurvey(run=discoveryRun){
  if(!loading.has(run))loading.set(run,verify(run).catch(e=>{loading.delete(run);throw e;}));
  return loading.get(run);
}
const shapeNames={single_seam_dipole:'Isolated dipole',extended_balanced_path:'Balanced path',path_with_internal_face_sum:'Path with interior sum',branched_component:'Branch',cycle:'Loop'};
export function mountExcitationClasses(){
  const panel=document.querySelector('[data-excitation-classes]');
  if(!panel)return;
  const out=panel.querySelector('tbody'),status=panel.querySelector('[data-census-status]');
  const load=async()=>{
    if(!panel.open || panel.dataset.ready)return;
    try{
      const {survey}=await excitationSurvey();
      const fragment=document.createDocumentFragment();
      for(const c of survey.classes){
        const row=document.createElement('tr');
        const columns=[c.class_id,shapeNames[c.shape]||c.shape,display.format(c.footprints),display.format(c.third_receipts)];
        for(const value of columns){const cell=row.insertCell();cell.textContent=value;}
        const cell=row.insertCell();
        cell.append(pageLink('Search class '+c.class_id,webPage('reciprocal-seam-particle-catalogue.html',survey.run,{class_id:String(c.class_id)})),' · ',pageLink('View owner in 3D',ownerView(c.representative,survey.run)));
        fragment.append(row);
      }
      out.replaceChildren(fragment);
      status.textContent=display.format(survey.totals.footprints)+' complete footprints in '+survey.classes.length+' signed classes. Each row opens the measured class or a representative native owner.';
      panel.dataset.ready='true';
    }catch(err){status.textContent=err.message;}
  };
  panel.addEventListener('toggle',load);
  if(location.hash==='#excitation-classes')panel.open=true;
}

const readoutLabels={
  lower_only:'Lower weak Z only',upper_only:'Upper weak Z only',both:'Both weak Z signs',
  other_axes_only:'Other axes only',no_third_receipt:'No third receipt',
  coverage_partial:'Partial contour coverage',distinct_nonmatching:'Distinct face sums',
  distinct_sign_match:'Distinct faces, matching sign',receiver_quiet:'Unmarked receiver faces',
  shared_only:'Shared faces only',source_quiet:'Unmarked source faces'
};
export function mountExcitationReadings(){
  const panel=document.querySelector('[data-excitation-readings]');
  if(!panel)return;
  const status=panel.querySelector('[data-census-status]');
  async function load(){
    if(!panel.open||panel.dataset.ready)return;
    try{
      const {survey:s}=await excitationSurvey();
      const body=document.createDocumentFragment();
      const add=(reader,reading,count,w,filter)=>{
        const row=document.createElement('tr');
        for(const text of [reader,reading,display.format(count)])row.insertCell().textContent=text;
        const cell=row.insertCell();
        if(w)cell.append(pageLink('View owner in 3D',ownerView(w,s.run)));
        if(filter){
          if(cell.childNodes.length)cell.append(' · ');
          cell.append(pageLink('Search records',webPage('reciprocal-seam-particle-catalogue.html',s.run,filter)));
        }
        if(!cell.childNodes.length)cell.textContent='Census total';
        body.append(row);
      };
      for(const item of s.native_stocks){
        const charges=item.initial_charge_thirds+' → '+item.settled_charge_thirds+' thirds of e';
        add('Sharp stock',String(item.payload).replaceAll('_',' ')+' · load '+item.initial_load+' → '+item.settled_load+' · '+charges,item.owners,item.representative);
      }
      for(const [n,group] of Object.entries(s.primary_flux))
        add('First outward strict seam',(+n>0?'+':'')+n+' thirds of e',group.seams,group.representative);
      for(const [name,group] of Object.entries(s.receiver_groups))
        add('Footprint receiver group',readoutLabels[name]||name,group.footprints,group.representative,{receiver:name});
      for(const [name,group] of Object.entries(s.contour_outcomes))
        add('Booked delivery contour',readoutLabels[name]||name,group.deliveries,group.representative,{outcome:name});
      for(const [name,total] of Object.entries(s.seam_dispositions))
        add('Strict seam booking',name.replaceAll('_',' '),total);
      for(const item of s.face_collar_and_primary_electric){
        const electric=item.electric_circulation_thirds===null?'unread':item.electric_circulation_thirds+' thirds of e';
        add('Complete-footprint face', 'Collar '+item.collar_sum+' · electric circulation '+electric,item.faces);
      }
      for(const [name,group] of Object.entries(s.weak_branches))
        add('Booked weak Z',name==='lower_z'?'Lower component':'Upper component',group.deliveries,group.representative);
      panel.querySelector('tbody').replaceChildren(body);
      status.textContent='The recorded populations use distinct denominators. Stock counts are reporting owners, seam counts are strict formations in complete footprints, receiver groups count footprints, contour or weak outcomes count booked deliveries, and face readings count faces of complete footprints. The sharp primary charge, booked flux calibration and terminal weak reading come from distinct acquisitions at the named locations. An unread circulation means that a required seam abstained.';
      panel.dataset.ready='true';
    }catch(err){status.textContent=err.message;}
  }
  panel.addEventListener('toggle',load);
  if(location.hash==='#excitation-readings')panel.open=true;
}
