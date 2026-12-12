import {mountLeptonSearch} from './lepton-assay.js';
import {discoveryRun,registeredCuts,cutRoot} from './discovery-source.js';
const radius=run=>Number(run.split('-r')[1]).toLocaleString('en-US');
export function mountDiscoverySelector(){
  const select=document.querySelector('[data-discovery-cut]');
  if(!select)return;
  mountLeptonSearch(discoveryRun);
  for(const run of [...new Set([discoveryRun,...registeredCuts])].sort((a,b)=>Number(a.split('-r')[1])-Number(b.split('-r')[1]))){
    select.add(new Option('Radius '+radius(run),run,false,run===discoveryRun));
  }
  select.addEventListener('change',()=>{
    const url=new URL(location.href);
    for(const key of ['id','station','station_q','row','source','partner','component','face','offset','encounter'])url.searchParams.delete(key);
    if(document.getElementById('formation-map')){
      for(const key of ['class_id','page','q'])url.searchParams.delete(key);
    }
    url.searchParams.set('run',select.value);
    location.assign(url.href);
  });
  for(const link of document.querySelectorAll('[data-selected-page]')){
    const target=new URL('../'+link.dataset.selectedPage,import.meta.url);
    target.searchParams.set('run',discoveryRun);
    if(link.dataset.selectedHash)target.hash=link.dataset.selectedHash;
    link.href=target;
  }
  for(const link of document.querySelectorAll('[data-excitation-download]'))link.href=new URL('data/excitations/'+discoveryRun+'.json',import.meta.url);
  for(const link of document.querySelectorAll('[data-catalogue-manifest]'))link.href=new URL('catalogue/catalogue.json',cutRoot(discoveryRun));
  for(const link of document.querySelectorAll('[data-discovery-receipt]'))link.href=new URL('discovery.json',cutRoot(discoveryRun));
}
