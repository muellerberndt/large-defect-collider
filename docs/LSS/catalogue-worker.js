/* Query measured SQLite shards asynchronously. No server-side query endpoint or network writes. */
'use strict';
importScripts('vendor/sql-wasm.js','electric-benches-worker.js');
// SQLite starts with the first shard. The footprint list reads compact profiles and never needs it.
let sqlReady = null;
const sql = () => sqlReady ??= initSqlJs({locateFile:file => new URL('vendor/' + file, self.location.href).href})
  .catch(error => { sqlReady = null; throw error; });
const roots = new Map();
const parts = new Map();
const databases = new Map();
const noteStores = new Map();
const emptyNote = () => ({name:null,note:'',tags:[],version:0});
const splitReference = key => key.split('/');
const release = '20261203-electric-seams-v1';
const signedRegisters = new Map();
const development = ['localhost','127.0.0.1','[::1]'].includes(self.location.hostname);
const localProducts = new Set();
function fail(message,status=400) { throw Object.assign(new Error(message),{status}); }
async function download(url) {
  const response = await fetch(url).catch(() => fail('The release archive at ' + new URL(url).host + ' could not be reached. This page reads its signed records from there.', 503));
  if (!response.ok) fail('Could not load ' + new URL(url).pathname + ' (' + response.status + ').',response.status);
  return new Uint8Array(await response.arrayBuffer());
}
async function unpack(url, reference) {
  let bytes = await download(url);
  // Static hosts may either preserve the gzip file or apply HTTP Content-Encoding.
  if (bytes[0] === 31 && bytes[1] === 139) {
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  if (reference) {
    if (bytes.length !== reference.expanded) fail('Incomplete measurement file. Reload to retry.',502);
    {
      if (!self.crypto?.subtle && !self.sha256) importScripts('vendor/js-sha256.js');
      const digest = new Uint8Array(self.crypto?.subtle ? await crypto.subtle.digest('SHA-256',bytes) : self.sha256.arrayBuffer(bytes));
      const hex = Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('');
      if (hex !== reference.sha256) fail('Measurement digest mismatch.',502);
    }
  }
  return bytes;
}
async function manifest(base) {
  if (!roots.has(base)) {
    const bytes=await download(new URL('catalogue/catalogue.json',base));
    const data=JSON.parse(new TextDecoder().decode(bytes));
    if (data.status === 'pending') fail('This catalogue is being verified.',503);
    if (data.format !== 2 || data.schema !== 'ldc.electric-defect-catalogue.v1' || data.release !== release ||
        data.partial_pilot!==false) fail('This catalogue does not match the registered electric run.',502);
    const catalogueDigest=await benchHash(bytes);
    if(!localProducts.has(base)){
      const registration=signedRegisters.get(base);
      if(!registration || data.run!==registration.run || data.source_hashes?.registry_sha256!==registration.native_manifest_sha256 || data.products_base!==new URL('catalogue/',base).href ||
         catalogueDigest!==registration.products.catalogue.sha256 || (data.run==='level202-r7904'&&!data.production))
        fail('The catalogue differs from the signed discovery release.',502);
    }
    roots.set(base,{...data,catalogue_sha256:catalogueDigest});
  }
  return roots.get(base);
}
async function database(base,reference,detail=false) {
  const cache = detail ? parts : databases;
  const m = await manifest(base);
  const folder = localProducts.has(base) ? new URL('catalogue/',base) : new URL(m.products_base);
  const url = new URL(reference.file,folder).href;
  if (cache.has(url)) return cache.get(url);
  const SQL = await sql();
  const db = new SQL.Database(await unpack(url,reference));
  if (detail && cache.size >= 4) {
    const oldest = cache.keys().next().value;
    cache.get(oldest).close();
    cache.delete(oldest);
  }
  cache.set(url,db);
  return db;
}
function query(db,sql,params=[]) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows=[];
    while(stmt.step()) rows.push(stmt.getAsObject());
    return rows;
  } finally { stmt.free(); }
}
function region(m,board) {
  const entry=m.meta.boards.find(b=>b.id===board);
  if (!entry) fail('Unknown reporting region.');
  return entry;
}
function integer(value,min,max) {
  const n=Number(value);
  if (!Number.isSafeInteger(n) || n<min || n>max) fail('Invalid catalogue number.');
  return n;
}
function stationKey(value,board) {
  if (!/^[0-9]{1,160}$/.test(value)) fail('Enter a decimal station offset or full address.');
  const n=BigInt(value), width=1n << BigInt(8*board.address_width);
  const offset=n < width ? n : n-BigInt(board.address_base);
  return offset>=0n && offset<width ? Number(offset) : null;
}
function partFor(m,board,id) {
  return m.parts.find(p=>p.board===board && id>=p.first && id<=p.last);
}
async function notesDB(base,run=roots.get(base)?.run) {
  if (noteStores.has(base)) return noteStores.get(base);
  // Storage is scoped to this browser origin and the selected data collection.
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('oph-ldc-electric-notes:' + release + ':' + run + ':' + base,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('entries',{keyPath:'key'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  noteStores.set(base,db);
  return db;
}
async function notes(base,run) {
  const result=new Map();
  const db=await notesDB(base,run);
  const rows=await new Promise((resolve,reject)=>{
    const q=db.transaction('entries').objectStore('entries').getAll();
    q.onsuccess=()=>resolve(q.result); q.onerror=()=>reject(q.error);
  });
  for (const {key,value} of rows) result.set(key,value);
  return result;
}
async function save(base,key,data) {
  if (!data || (data.name!==null && typeof data.name!=='string') || (data.name||'').length>160 ||
      typeof data.note!=='string' || data.note.length>12000 || !Array.isArray(data.tags) ||
      data.tags.length>32 || data.tags.some(t=>typeof t!=='string'||!t.trim()||t.trim().length>80) ||
      !Number.isSafeInteger(data.version)||data.version<0) fail('Invalid name, note, tags or version.');
  const db=await notesDB(base);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('entries','readwrite'), store=tx.objectStore('entries');
    const get=store.get(key);
    let saved, error;
    get.onsuccess=()=>{
      const old=get.result?.value || emptyNote();
      if (old.version!==data.version) {
        error=Object.assign(new Error('Another reader saved a newer annotation. Reload the record before merging your edit.'),{status:409});
        tx.abort(); return;
      }
      saved={name:(data.name||'').trim()||null,note:data.note,tags:[...new Set(data.tags.map(t=>t.trim()))],version:old.version+1};
      store.put({key,value:saved});
    };
    tx.oncomplete=()=>resolve(saved);
    tx.onabort=()=>reject(error||tx.error||new Error('Could not save the annotation.'));
    tx.onerror=()=>reject(tx.error);
  });
}
async function detail(base,m,board,id,n) {
  const part=partFor(m,board,id);
  if (!part) fail('Unknown footprint.',404);
  const db=await database(base,part,true), params=[id];
  const row=query(db,'SELECT * FROM footprints WHERE component_id=?',params)[0];
  if (!row) fail('Unknown footprint.',404);
  const annotation=n.get('footprints/'+board+'/'+id)||emptyNote();
  const receipt=query(db,'SELECT * FROM deliveries WHERE component_id=? ORDER BY receiver_offset',params);
  const topology=query(db,'SELECT * FROM transport WHERE component_id=?',params);
  const readings=new Map(topology.map(r=>[r.receiver_offset,r]));
  row.name=annotation.name;
  row.anchor_address=(BigInt(region(m,board).address_base)+BigInt(row.anchor_offset)).toString();
  const panel=m.panels[board+'/'+id]||{};
  const root=BigInt(region(m,board).address_base);
  row.run=m.run;
  const seams=query(db,'SELECT * FROM seams WHERE component_id=? ORDER BY first_offset,first_slot',params);
  for(const seam of seams) {
    seam.first_address=(root+BigInt(seam.first_offset)).toString();
    seam.second_address=(root+BigInt(seam.second_offset)).toString();
  }
  const arrivals=receipt.map(r=>({...r,...readings.get(r.receiver_offset),
    source_address:(root+BigInt(r.source_offset)).toString(),partner_address:(root+BigInt(r.partner_offset)).toString(),
    receiver_address:(root+BigInt(r.receiver_offset)).toString()}));
  return {run:m.run,catalogue_sha256:m.catalogue_sha256,footprint:row,annotation,evidence:m.evidence,deliveries:arrivals,
    faces:query(db,'SELECT * FROM faces WHERE component_id=? ORDER BY face_id',params),
    seams,
    dispositions:query(db,'SELECT * FROM seam_dispositions WHERE component_id=? ORDER BY source_offset',params),
    contacts:panel.contacts||[],metered_sources:panel.metered_sources||[]};
}
async function search(base,m,p,n) {
  const limit=integer(p.get('limit')||25,1,100),offset=integer(p.get('offset')||0,0,2147483647);
  const sort=p.get('sort')||'component_id', order=p.get('order')||'asc', board=p.get('board')||'';
  if (board) region(m,board);
  if (![...m.fields,'name'].includes(sort) || !['asc','desc'].includes(order)) fail('Unknown sort.');
  const keys=['board','sort','order','limit','offset'];
  if (sort==='component_id' && [...p.keys()].every(k=>keys.includes(k))) {
    const chunks=m.parts.filter(c=>!board||c.board===board).sort((a,b)=>a.first-b.first);
    if (order==='desc') chunks.reverse();
    const total=chunks.reduce((t,c)=>t+c.count,0),rows=[];
    let skip=offset;
    for (const chunk of chunks) {
      if(skip>=chunk.count){skip-=chunk.count;continue;}
      const db=await database(base,chunk,true);
      rows.push(...query(db,'SELECT '+m.fields.join(',')+' FROM footprints ORDER BY component_id '+order+' LIMIT ? OFFSET ?',[limit-rows.length,skip]));
      skip=0;if(rows.length===limit) break;
    }
    for(const r of rows) r.name=n.get('footprints/'+r.board+'/'+r.component_id)?.name||null;
    return {total,offset,limit,rows};
  }
  const db=await database(base,m.search), clauses=[],args=[];
  db.run('DELETE FROM notes');
  for(const [key,value] of n) {
    const [type,b,id]=splitReference(key);
    if(type==='footprints') db.run('INSERT INTO notes VALUES(?,?,?,?,?)',[b,Number(id),value.name,value.note,JSON.stringify(value.tags)]);
  }
  for(const [param,column] of Object.entries({board:'board',shape:'shape',class_id:'class_id',status:'topology_status',receiver:'readout_group'})) {
    const value=p.get(param);
    if(!value)continue;
    clauses.push('f.'+column+'=?');
    // The published SQLite view has no affinity for class_id. Bind the stored integer type.
    args.push(param==='class_id'?integer(value,1,Number.MAX_SAFE_INTEGER):value);
  }
  if(p.get('candidate')==='sm') clauses.push("f.readout_group IN ('lower_only','upper_only')");
  if(p.get('q')) {
    const q=p.get('q');
    clauses.push("(f.component_id=? OR (f.board,f.component_id) IN (SELECT board,component_id FROM notes WHERE instr(lower(coalesce(name,'')),lower(?)) OR instr(lower(note),lower(?)) OR EXISTS(SELECT 1 FROM json_each(tags) WHERE instr(lower(value),lower(?)))))");
    args.push(/^\d{1,16}$/.test(q)?Number(q):-1,q,q,q);
  }
  const transport=[];
  for (const [param,col] of [['outcome','outcome'],['star','star_comparison']]) {
    if(p.get(param)){transport.push(col+'=?'); args.push(p.get(param));}
  }
  if(transport.length) clauses.push('(f.board,f.component_id) IN (SELECT board,component_id FROM transport WHERE '+transport.join(' AND ')+')');
  if(p.get('station')){
    const alternatives=[];
    for(const b of m.meta.boards.filter(x=>!board||board===x.id)) {
      const native=stationKey(p.get('station'),b);
      if(native===null)continue;
      const routes=await database(base,m.routes[b.id]);
      const hits=query(routes,'SELECT component_id FROM stations WHERE station=?',[native]);
      for(const h of hits){alternatives.push('(f.board=? AND f.component_id=?)');args.push(b.id,h.component_id);}
    }
    clauses.push(alternatives.length?'('+alternatives.join(' OR ')+')':'0');
  }
  const where=clauses.length?' WHERE '+clauses.join(' AND '):'';
  const total=query(db,'SELECT count(*) n FROM footprints f'+where,args)[0].n;
  const column=sort==='name'?'a.name COLLATE NOCASE':'f.'+sort;
  const rows=query(db,'SELECT f.*,a.name FROM footprints f LEFT JOIN notes a USING(board,component_id)'+where+' ORDER BY '+column+' '+order+' NULLS LAST,f.board,f.component_id LIMIT ? OFFSET ?',[...args,limit,offset]);
  return {total,offset,limit,rows};
}
async function unmapped(base,m,p,n) {
  const db=await database(base,m.unmapped), board=p.get('board'),q=p.get('q')||'';
  if(board)region(m,board);
  const rows=query(db,'SELECT * FROM unlinked_formed_halves'+(board?' WHERE board=?':'')+' ORDER BY board,station_offset',board?[board]:[]);
  const limit=integer(p.get('limit')||25,1,100),offset=integer(p.get('offset')||0,0,2147483647);
  const matches=[];
  for(const row of rows){
    const a=n.get('unmapped/'+row.board+'/'+row.station_offset)||emptyNote();
    const b=region(m,row.board);
    row.station_address=(BigInt(b.address_base)+BigInt(row.station_offset)).toString();
    if(q && q!==String(row.station_offset) && q!==row.station_address && ![a.name,a.note,...a.tags].some(s=>s?.toLowerCase().includes(q.toLowerCase())))continue;
    row.run=m.run;row.annotation=a;matches.push(row);
  }
  const page=matches.slice(offset,offset+limit);
  for(const row of page) if(row.disposition==='third_in_core') row.contour=query(db,'SELECT * FROM supplemental_contours WHERE board=? AND source_offset=?',[row.board,row.station_offset])[0];
  return {total:matches.length,offset,limit,rows:page};
}
async function dispatch({path,method,body,base,local,run}) {
  const url=new URL(path,'https://catalogue.invalid'),p=url.searchParams;
  // The compact projection is pinned to the public edition. An explicit
  // development mirror must have that identical catalogue before using it.
  if(url.pathname==='/api/formation-profiles' && method==='GET'){
    const {cutRoot}=await import('./discovery-source.js');
    const {profiles,profileIndex,pageOf}=await import('./formation-profiles.js');
    const profile=await profiles(run);
    if(local && development){
      localProducts.add(base);
      if((await manifest(base)).catalogue_sha256!==profile.catalogue_sha256)
        fail('The local catalogue differs from the reviewed formation index.');
    } else if(base!==cutRoot(run).href) fail('Unregistered catalogue location.',502);
    const limit=integer(p.get('limit')||25,1,100), offset=integer(p.get('offset')||0,0,2147483647);
    const [index,annotations]=await Promise.all([profileIndex(profile),notes(base,run)]);
    return pageOf(profile,index,annotations,Object.fromEntries(p),offset,limit);
  }
  if(local && development) localProducts.add(base);
  else if(!signedRegisters.has(base)){
    const {cutRoot,discoveryIndex}=await import('./discovery-source.js');
    if(!run || base!==cutRoot(run).href)fail('Unregistered catalogue location.',502);
    signedRegisters.set(base,await discoveryIndex(run));
  }
  const m=await manifest(base);
  if(url.pathname==='/api/meta' && method==='GET')return {...m.meta,run:m.run,products_base:m.products_base};
  if(url.pathname==='/api/bench-faces'&&method==='GET')return measuredFaces(base,m);
  if(url.pathname==='/api/bench-encounters'&&method==='GET')return measuredEncounter(base,m,p);
  if(url.pathname==='/api/downloads' && method==='GET') {
    const folder=localProducts.has(base)?new URL('catalogue/',base):new URL(m.products_base);
    const records=[['All-footprint search index',m.search],['Native-address lookup',m.routes.l202],
      ['Boundary station records',m.unmapped],...m.parts.map(p=>['Footprints '+p.first+'–'+p.last,p])];
    return records.map(([label,ref])=>({label,url:new URL(ref.file,folder).href,bytes:ref.bytes,
      compressed_sha256:ref.compressed_sha256,expanded_sha256:ref.sha256}));
  }
  if(url.pathname==='/api/mining' && method==='GET')return {run:m.run,counts:m.meta.totals,
      groups:m.readout_groups,classes:m.class_census,scope:m.evidence,source:m.source_hashes};
  const n=await notes(base);
  if(url.pathname==='/api/footprints' && method==='GET')return search(base,m,p,n);
  if(url.pathname==='/api/unmapped' && method==='GET')return unmapped(base,m,p,n);
  const match=/^\/api\/(footprints|unmapped)\/(l202)\/(\d{1,16})(\/annotation)?$/.exec(url.pathname);
  if(!match)fail('Unrecognized catalogue route.',404);
  const [,type,board,raw,saving]=match,id=Number(raw);
  if(method==='GET' && !saving && type==='footprints') return detail(base,m,board,id,n);
  if(method==='PUT' && saving) {
    if(type==='footprints') await detail(base,m,board,id,n);
    else {
      const db=await database(base,m.unmapped);
      if(!query(db,'SELECT 1 FROM unlinked_formed_halves WHERE board=? AND station_offset=?',[board,id]).length) fail('Unknown station.',404);
    }
    return save(base,type+'/'+board+'/'+id,JSON.parse(body));
  }
  fail('Unrecognized catalogue operation.',404);
}
async function answer(data){
  try { self.postMessage({id:data.id,result:await dispatch(data)}); }
  catch(e){ self.postMessage({id:data.id,error:e.message||String(e),status:e.status||500}); }
}
// One query at a time keeps temporary note overlays and the bounded shard cache consistent.
// The footprint list reads only same-origin profiles and stored notes, so it never waits behind an archive read.
let queue=Promise.resolve();
self.onmessage=({data})=>{
  if(data.method==='GET' && new URL(data.path,'https://catalogue.invalid').pathname==='/api/formation-profiles'){answer(data);return;}
  queue=queue.then(()=>answer(data));
};
