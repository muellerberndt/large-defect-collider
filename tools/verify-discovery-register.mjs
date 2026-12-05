// Verify exactly the registered CDN bytes, or the same saved signed bytes offline.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {archiveRoot} from '../docs/LSS/electric-archive.js';
import {discoveryIndex,cutRoot,readSignedJSON,verifiedChartManifest} from '../docs/LSS/discovery-source.js';

const [run,signatures,materialManifest,products]=process.argv.slice(2);
if(!run || (signatures && (!materialManifest || !products))){
  console.error('node tools/verify-discovery-register.mjs RUN [SIGNED_DIR NATIVE_MANIFEST PRODUCTS_DIR]\n\nPass a registered run such as level202-r7904 to read the published archive, or add the three saved locations to verify saved bytes offline.');
  process.exit(2);
}
const root=cutRoot(run);
async function load(url){
  if(!signatures)return fetch(url);
  const path=String(url);
  if(path===new URL(run+'/manifest.json',archiveRoot).href)return new Response(await readFile(materialManifest));
  assert.ok(path.startsWith(root.href));
  const relative=path.slice(root.href.length);
  return new Response(await readFile(resolve(relative.startsWith('discovery.')?signatures:products,relative)));
}
const index=await discoveryIndex(run,load);
assert.equal(index.run,run);
for(const [kind,folder] of [['screen_replay','screen-replay'],['native_wiring','native-wiring']]){
  const url=new URL(folder+'/manifest.json',root).href;
  const chart=await verifiedChartManifest(url,await load(url),kind,load);
  assert.equal(chart.run,run);
  await assert.rejects(()=>verifiedChartManifest(url,new Response('{}'),kind,load),/digest mismatch/);
}
async function changedSignature(url){
  const r=await load(url);
  if(String(url).endsWith('.ed25519')){
    const signature=new Uint8Array(await r.arrayBuffer());signature[0]^=1;return new Response(signature);
  }
  return r;
}
await assert.rejects(()=>readSignedJSON(root,'discovery',changedSignature),/signature failed/);
console.log(run,index.digest,index.products.catalogue.sha256,'signed catalogue and both native charts verified; altered signature and chart bytes rejected.');
