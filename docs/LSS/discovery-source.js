import {archiveRoot,release} from './electric-archive.js';
import {sha256} from './digest.js';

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
  const id=params.get('id');
  return registeredCuts.find(run=>id && id.length>10 && id.slice(0,-10)===run.split('-r')[1]) || defaultCut;
}
export const discoveryRun=selectCut();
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
export async function readSignedJSON(root,name,load=fetch){
  const [record,signature]=await Promise.all([name+'.json',name+'.ed25519'].map(async path=>{
    const response=await load(new URL(path,root));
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
  const response=await load(new URL(index.native_manifest,archiveRoot));
  if(!response.ok)throw Error('The native acquisition manifest could not be loaded.');
  const bytes=await response.arrayBuffer();
  if(await hashHex(bytes)!==index.native_manifest_sha256)throw Error('Native acquisition manifest digest mismatch.');
  const native=JSON.parse(new TextDecoder().decode(bytes));
  if(native.run!==run || native.release!==release || native.schema!=='oph.reciprocal-seam.observations.run.v1')
    throw Error('Native acquisition manifest identifies a different run.');
  return {...index,digest:signed.sha256};
}
export async function hashHex(bytes){
  return Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
}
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
