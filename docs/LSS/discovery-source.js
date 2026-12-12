import {archiveRoot,release} from './electric-archive.js';
import {sha256Hex as hashHex} from './digest.js';

// A radius enters this list only after its signed public products pass the release audit.
const reviewedCatalogues=new Map([
  ['level202-r7904','288263d7ac90aeccaa828def34a8ed7deef9c4886a909f983947e0ce71854f86'],
  ['level202-r3000','9e8a82ece3dbd36c3c78ba804bfacc3c19dec5c527f6d13ea27c84a27d78a676'],
  ['level202-r2582','a1d774e48009f0b482e68a0f41ce484739d2eea4f1112053b057f60875ae34c9'],
]);
export const registeredCuts=[...reviewedCatalogues.keys()];
export const defaultCut='level202-r7904';
const publicKey='c9f7d5fb871e0321a733c506cce96db2e141b76dc46e6e98a62dd48b0c8ccd0c';
const selected=new URLSearchParams(globalThis.location?.search || '');
const indexCache=new Map();
const expectedProducts={catalogue:'catalogue/catalogue.json',independent_audit:'catalogue-audit.json',
  native_wiring:'native-wiring/manifest.json',screen_replay:'screen-replay/manifest.json',benches:'benches/manifest.json'};
export function selectCut(params=selected){
  const value=params.get('run');
  if(value && value!=='l202' && value!=='l13'){
    if(!registeredCuts.includes(value) && !(params.has('dataBase') && /^level202-r[1-9]\d*$/.test(value)))
      throw Error('This Level 202 catalogue has not been released.');
    return value;
  }
  return cutForId(params.get('id')) || defaultCut;
}
// A Level 202 footprint ID starts with the radius of its cut, followed by ten digits.
export function cutForId(id){
  return registeredCuts.find(run=>id && id.length>10 && id.slice(0,-10)===run.split('-r')[1]);
}
// A cut that the address names and that has not been released does not stop the page. The page reads the
// default cut, and `refusedCut` carries the refusal, which is shown above the page.
export let refusedCut=null;
export const discoveryRun=(()=>{
  try{return selectCut();}
  catch(error){refusedCut={run:String(selected.get('run')).slice(0,40),message:error.message};return defaultCut;}
})();
if(refusedCut&&globalThis.document){
  const show=()=>{
    const note=document.createElement('p');
    note.id='cut-notice';note.setAttribute('role','status');
    note.textContent='The address names the cut “'+refusedCut.run+'”, which has not been released. This page shows the cut of radius '+
      Number(defaultCut.split('-r')[1]).toLocaleString('en-US')+'.';
    note.style.cssText='margin:0;padding:.6rem 1rem;background:#fff3cd;color:#3d2f00;font:inherit;text-align:center';
    document.body.prepend(note);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show);else show();
}
export function cutRoot(run) {return new URL('audits/'+run+'-defect-catalogue/',archiveRoot);}
export const discoveryRoot=cutRoot(discoveryRun);
export function discoveryAssets(board, override, run=discoveryRun) {
  if(override){
    const base=new URL(override,globalThis.location?.href || import.meta.url);
    if(!base.pathname.endsWith('/'))base.pathname+='/';
    return base;
  }
  return board==='l202'?cutRoot(run):new URL('./data/',import.meta.url);
}
// A request that never reaches the archive fails with the browser's bare "Failed to fetch". Name the archive.
export async function reach(url,options,load=fetch){
  try{return await load(url,options);}
  catch(error){
    if(error?.name==='AbortError')throw error;
    throw Error('The release archive at '+new URL(url).host+' could not be reached. This page reads its signed records from there. The player, the journal and the complete-spheres page work without it.');
  }
}
export async function readSignedJSON(root,name,load=fetch){
  const [record,signature]=await Promise.all([name+'.json',name+'.ed25519'].map(async path=>{
    const response=await reach(new URL(path,root),undefined,load);
    if(!response.ok)throw Error('The signed '+name+' register is unavailable (HTTP '+response.status+').');
    return response.arrayBuffer();
  }));
  const raw=Uint8Array.from(publicKey.match(/../g),v=>parseInt(v,16));
  const key=await crypto.subtle.importKey('raw',raw,'Ed25519',false,['verify']);
  if(signature.byteLength!==64 || !await crypto.subtle.verify('Ed25519',key,signature,record))
    throw Error('The discovery register signature failed verification.');
  return {document:JSON.parse(new TextDecoder().decode(record)),sha256:await hashHex(record)};
}
async function verifyIndex(run,load){
  if(!registeredCuts.includes(run))throw Error('Unknown registered discovery cut.');
  const root=cutRoot(run);
  const signed=await readSignedJSON(root,'discovery',load);
  const index=signed.document;
  const hashes=/^[0-9a-f]{64}$/;
  if(index.schema!=='oph.reciprocal-seam.ldc.discovery.v1'||index.release!==release||index.run!==run||
     !index.complete_reporting_core||index.native_manifest!==run+'/manifest.json'||!hashes.test(index.native_manifest_sha256))
    throw Error('Discovery register and native run disagree.');
  for(const [name,path] of Object.entries(expectedProducts)){
    const ref=index.products?.[name];
    if(!ref || new URL(ref.path,archiveRoot).href!==new URL(path,root).href || !hashes.test(ref.sha256))
      throw Error('Invalid signed product reference for '+name+'.');
  }
  if(index.products.catalogue.sha256!==reviewedCatalogues.get(run))throw Error('The catalogue is not the reviewed edition for this cut.');
  const response=await reach(new URL(index.native_manifest,archiveRoot),undefined,load);
  if(!response.ok)throw Error('The native acquisition manifest could not be loaded.');
  const bytes=await response.arrayBuffer();
  if(await hashHex(bytes)!==index.native_manifest_sha256)throw Error('Native acquisition manifest digest mismatch.');
  const native=JSON.parse(new TextDecoder().decode(bytes));
  if(native.run!==run || native.release!==release || native.schema!=='oph.reciprocal-seam.observations.run.v1')
    throw Error('Native acquisition manifest identifies a different run.');
  return {...index,digest:signed.sha256};
}
export {hashHex};
export function discoveryIndex(run,load=fetch){
  if(!indexCache.has(run))indexCache.set(run,verifyIndex(run,load).catch(error=>{indexCache.delete(run);throw error;}));
  return indexCache.get(run);
}
export async function verifiedChartManifest(url,response,kind,load=fetch){
  const run=registeredCuts.find(id=>new URL(expectedProducts[kind],cutRoot(id)).href===String(url));
  if(!run)return response.json();
  const [index,bytes]=await Promise.all([discoveryIndex(run,load),response.arrayBuffer()]);
  const hash=await hashHex(bytes);
  if(hash!==index.products[kind].sha256)throw Error('Signed '+kind+' manifest digest mismatch.');
  const result=JSON.parse(new TextDecoder().decode(bytes));
  if(result.run!==run)throw Error('Spatial manifest belongs to a different run.');
  return result;
}
