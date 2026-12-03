// Runs inside the catalogue SQL worker. The local release pin authenticates
// the two independently built manifests before reading a face or an encounter.
const benchRegisters=new Map();
async function benchHash(bytes){
  if(!self.crypto?.subtle&&!self.sha256)importScripts('vendor/js-sha256.js');
  const digest=new Uint8Array(self.crypto?.subtle?await crypto.subtle.digest('SHA-256',bytes):self.sha256.arrayBuffer(bytes));
  return Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('');
}
async function benchRegister(base,m){
  if(benchRegisters.has(base))return benchRegisters.get(base);
  const index=signedRegisters.get(base);
  const pin=index ? {schema:'ldc.electric-benches.pin.v1',run:index.run,release:index.release,
    catalogue_sha256:index.products.catalogue.sha256,manifest_sha256:index.products.benches.sha256} :
    JSON.parse(new TextDecoder().decode(await download(new URL('catalogue/benches-pin.json',base))));
  if(pin.status==='pending')fail('The native face and encounter measurements are still being verified.',503);
  if(pin.run!==m.run||pin.release!==m.release||pin.schema!=='ldc.electric-benches.pin.v1')fail('Bench release registration disagrees with the catalogue.',502);
  const folder=localProducts.has(base)?new URL('benches/',base):new URL('../benches/',m.products_base);
  const [manifest,catalogue]=await Promise.all([download(new URL('manifest.json',folder)),download(new URL('catalogue/catalogue.json',base))]);
  if(await benchHash(manifest)!==pin.manifest_sha256||await benchHash(catalogue)!==pin.catalogue_sha256)fail('Bench or catalogue manifest digest mismatch.',502);
  const bench=JSON.parse(new TextDecoder().decode(manifest));
  if(bench.schema!=='ldc.electric-face-encounter-benches.v1'||bench.run!==m.run||bench.release!==m.release||
     bench.catalogue_sha256!==pin.catalogue_sha256||bench.registry_sha256!==m.source_hashes.registry_sha256)fail('The face and encounter products come from a different acquisition.',502);
  for(const [file,hash] of Object.entries(bench.input_sha256))
    if(m.source_hashes.files[file]!==hash)fail('Bench and catalogue source disagree on '+file,502);
  for(const ref of [bench.faces,bench.encounters])if(!ref||!/^[-a-z0-9.]+$/.test(ref.file)||!/^\w{64}$/.test(ref.sha256))fail('Invalid bench product.',502);
  const result={folder,bench};benchRegisters.set(base,result);return result;
}
const faceProducts=new Map();
async function measuredFaces(base,m){
  const {folder,bench}=await benchRegister(base,m);
  if(!faceProducts.has(base)){
    const ref=bench.faces,url=new URL(ref.file,folder),bytes=await download(url);
    if(bytes.byteLength!==ref.bytes||await benchHash(bytes)!==ref.sha256)fail('Face readout checksum mismatch.',502);
    const out=JSON.parse(new TextDecoder().decode(bytes));
    if(out.run!==bench.run||out.release!==bench.release||out.registry_sha256!==bench.registry_sha256||out.faces?.length!==ref.records)
      fail('Face readout registration disagrees with its manifest.',502);
    faceProducts.set(base,{...out,url:url.href,manifest:new URL('manifest.json',folder).href,address_base:bench.address_base});
  }
  return faceProducts.get(base);
}
async function measuredEncounter(base,m,params){
  const {folder,bench}=await benchRegister(base,m),ref=bench.encounters;
  const kind=params.get('kind')??'all',component=params.get('component_id'),index=Number(params.get('offset')??0);
  if(!['all','within','across','incomplete'].includes(kind)||!Number.isSafeInteger(index)||index<0||component!=null&&!/^\d{1,16}$/.test(component))fail('Invalid encounter selection.');
  const url=new URL(ref.file,folder);
  const db=await database(base,{...ref,file:url.href});
  const terms=[],args=[];
  if(kind!=='all'){terms.push('kind=?');args.push(kind);}
  if(component!=null){terms.push('(first_component_id=? OR second_component_id=?)');args.push(Number(component),Number(component));}
  const where=terms.length?' WHERE '+terms.join(' AND '):'';
  const total=query(db,'SELECT count(*) AS n FROM encounters'+where,args)[0].n;
  const record=query(db,'SELECT * FROM encounters'+where+' ORDER BY id LIMIT 1 OFFSET ?',[...args,index])[0]??null;
  if(kind==='all'&&component==null&&total!==ref.records)fail('Incomplete measured encounter table.',502);
  return {release:m.release,run:m.run,address_base:bench.address_base,total,index,record,counts:ref.by_kind,
    url:url.href,manifest:new URL('manifest.json',folder).href};
}
