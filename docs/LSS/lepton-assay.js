import {archiveRoot,release} from './electric-archive.js';
import {discoveryIndex,cutRoot,readSignedJSON,hashHex,reach} from './discovery-source.js';

async function readProduct(assay,folder,key,name){
  const ref=assay.products?.[key],url=new URL(name,folder);
  if(!ref || new URL(ref.path,archiveRoot).href!==url.href)throw Error('An assay product names a different source.');
  const response=await reach(url);
  if(!response.ok)throw Error('Could not read '+name+'.');
  const bytes=await response.arrayBuffer();
  if(await hashHex(bytes)!==ref.sha256)throw Error('Assay checksum mismatch in '+name+'.');
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function measuredTriple(run){
  const folder=new URL('assays/',cutRoot(run));
  const [index,{document:assay}]=await Promise.all([discoveryIndex(run),readSignedJSON(folder,'lepton-triple')]);
  if(assay.schema!=='oph.reciprocal-seam.ldc.lepton-triple-observations.v1'||assay.run!==run||assay.release!==release||
     assay.native_manifest_sha256!==index.native_manifest_sha256||assay.discovery_sha256!==index.digest||
     assay.catalogue_sha256!==index.products.catalogue.sha256)throw Error('The face census belongs to a different acquisition.');
  const [census,verification,controls]=await Promise.all([readProduct(assay,folder,'census',run+'.json'),
    readProduct(assay,folder,'verification',run+'-verification.json'),readProduct(assay,folder,'discriminator','discriminator.json')]);
  const example=controls.find(c=>c.run===run);
  if(census.run!==run||census.release!==release||census.registry_sha256!==index.native_manifest_sha256||
     census.catalogue_sha256!==assay.catalogue_sha256||verification.run!==run||verification.census_sha256!==assay.products.census.sha256||
     !verification.all_three_occurrences_read||!verification.occupied_faces_exactly_match||!verification.three_mark_primary_flux_census_matches||
     verification.independently_read_three_marked_faces!==census.faces.alternating_three_strict_hexagons||
     !example||example.catalogue_sha256!==assay.catalogue_sha256||example.face_id!==census.faces.examples.lower_z.face_id)
    throw Error('The independent face comparison disagrees with the catalogue.');
  return {census,example,folder};
}
export function mountLeptonSearch(run){
  const box=document.querySelector('[data-lepton-search]');
  if(!box)return;
  const result=box.querySelector('[data-search-result]'),links=box.querySelector('[data-search-links]');
  const link=(name,url)=>{const a=document.createElement('a');a.textContent=name;a.href=url;return a;};
  box.addEventListener('toggle',async ()=>{
    if(!box.open||box.dataset.ready)return;
    try{
      const {census,example,folder}=await measuredTriple(run),f=census.faces;
      const closed=Object.values(f.closed_faces_by_length).reduce((a,b)=>a+b,0);
      const lower=Object.entries(f.three_mark_booked_receivers).reduce((a,[labels,count])=>a+(labels.split(',').includes('lower_z')?count:0),0);
      const tripleReceivers=census.footprints.footprints_with_at_least_three_distinct_third_receivers;
      const threeLower=tripleReceivers.filter(item=>item.lower_z>=3).length;
      const signed=example.actual_primary_flux_thirds.map(v=>v>0?'+'+v:String(v).replace('-','−')).join(', ');
      result.textContent=f.alternating_three_strict_hexagons.toLocaleString('en-US')+' of '+closed.toLocaleString('en-US')+
        ' closed faces carried three alternating repair formations. A third observer recorded the lower weak Z branch on '+lower+
        ' of those faces. The example’s three outward readings were ['+signed+'] in units of e/3. Across the complete footprint catalogue, '+
        tripleReceivers.length+' had at least three distinct third receivers and '+threeLower+' had three lower-Z readings. Two positive circulant controls give the same measured labels and fluxes, with two or three distinct squared rates. These records leave lepton generation unresolved.';
      const page=new URL('catalogue.html',location.href);
      page.search=new URLSearchParams({run,board:'l202',id:example.component_id});
      const station=census.faces.examples.lower_z,view=new URL('slices.html',location.href);
      view.search=new URLSearchParams({run,board:'l202',station:station.start_address,row:station.start_row});
      links.replaceChildren(link('Inspect footprint '+example.component_id,page),' · ',link('Locate its face in 3D',view),' · ',link('Signed face census',new URL('lepton-triple.json',folder)),' · ',link('Compare both controls',new URL('discriminator.json',folder)));
      box.dataset.ready='true';
    }catch(error){result.textContent=error.message;}
  });
  if(location.hash==='#lepton-triple')box.open=true;
}
