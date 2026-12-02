/* Query measured SQLite shards asynchronously. No server-side query endpoint or network writes. */
'use strict';
importScripts('vendor/sql-wasm.js');
const sqlReady = initSqlJs({locateFile:file => new URL('vendor/' + file, self.location.href).href});
const roots = new Map();
const parts = new Map();
const databases = new Map();
const noteStores = new Map();
const emptyNote = () => ({name:null,note:'',tags:[],version:0});
const splitReference = key => key.split('/');
const examples = {
  'footprints/l202/4293383343': {name:'Lower branch with equal −2 perimeters',note:'Both surveyed station perimeters read −2 on the tagged delivery.',tags:['lower weak branch','equal perimeters'],version:0},
  'footprints/l202/4290841757': {name:'Lower branch with quiet receiver faces',note:'The forming faces read 0 and −1. All three receiver faces read zero.',tags:['lower weak branch','quiet receiver'],version:0}
};
function fail(message,status=400) { throw Object.assign(new Error(message),{status}); }
async function download(url) {
  const response = await fetch(url);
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
    const data = JSON.parse(new TextDecoder().decode(await download(new URL('catalogue/catalogue.json',base))));
    if (data.format !== 1) fail('Unrecognized catalogue release.',502);
    roots.set(base,data);
  }
  return roots.get(base);
}
async function database(base,reference,detail=false) {
  const cache = detail ? parts : databases;
  const url = new URL('catalogue/' + reference.file,base).href;
  if (cache.has(url)) return cache.get(url);
  const SQL = await sqlReady;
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
  const n=BigInt(value), width=board.id==='l13'?2n**20n:2n**32n;
  const offset=n < width ? n : n-BigInt(board.address_base);
  return offset>=0n && offset<width ? Number(offset) : null;
}
function partFor(m,board,id) {
  return m.parts.find(p=>p.board===board && id>=p.first && id<=p.last);
}
async function notesDB(base) {
  if (noteStores.has(base)) return noteStores.get(base);
  // Storage is scoped to this browser origin and the selected data collection.
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('oph-lss-v3-notes:' + base,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('entries',{keyPath:'key'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  noteStores.set(base,db);
  return db;
}
async function notes(base) {
  const result=new Map(Object.entries(examples));
  const db=await notesDB(base);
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
      const old=get.result?.value || examples[key] || emptyNote();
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
  return {footprint:row,annotation,evidence:m.evidence,deliveries:receipt.map(r=>({...r,...readings.get(r.receiver_offset)})),
    faces:query(db,'SELECT * FROM faces WHERE component_id=? ORDER BY face_id',params),
    seams:query(db,'SELECT * FROM seams WHERE component_id=? ORDER BY first_offset,first_slot',params),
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
    if(p.get(param)){clauses.push('f.'+column+'=?');args.push(p.get(param));}
  }
  if(p.get('candidate')==='sm') clauses.push("f.readout_group IN ('lower_only','upper_only')");
  if(p.get('q')) {
    const q=p.get('q');
    clauses.push("(f.component_id=? OR (f.board,f.component_id) IN (SELECT board,component_id FROM notes WHERE instr(lower(coalesce(name,'')),lower(?)) OR instr(lower(note),lower(?)) OR EXISTS(SELECT 1 FROM json_each(tags) WHERE instr(lower(value),lower(?)))))");
    args.push(/^\d{1,12}$/.test(q)?Number(q):-1,q,q,q);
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
    row.annotation=a;matches.push(row);
  }
  const page=matches.slice(offset,offset+limit);
  for(const row of page) if(row.disposition==='third_in_core') row.contour=query(db,'SELECT * FROM supplemental_contours WHERE board=? AND source_offset=?',[row.board,row.station_offset])[0];
  return {total:matches.length,offset,limit,rows:page};
}
const encounterFiles = new Map();
let nativeReader;
async function jsonData(base,file) {
  const key = new URL(file,base).href;
  if (!encounterFiles.has(key)) encounterFiles.set(key,JSON.parse(new TextDecoder().decode(await unpack(key))));
  return encounterFiles.get(key);
}
function point(board,offset) {
  let a=1,b=1,c=1,key=offset;
  for(let i=0;i<(board==='l13'?10:16);i++) {
    const corner=2*a+b+c;
    [a,b,c]=[[corner,b,c],[c,corner,b],[b,c,corner],[a+c,a+b,b+c]][key%4];
    key=Math.floor(key/4);
  }
  return {x:a,y:b,z:c};
}
async function collision(base,p) {
  const board=p.get('board')||'l202';
  if (!['l13','l202'].includes(board)) fail('Unknown collision region.');
  const source=await jsonData(base,'encounters-'+board+'.json.gz'), laws=await jsonData(base,'collision-laws.json');
  const kind=p.get('kind')||'all', mode=p.get('mode')||'service',pair=p.get('pair')||'original';
  const aa=p.get('axis_a')||'Z', ab=p.get('axis_b')||'Z', key=[mode,pair,aa,ab].join('/');
  if(!laws.laws[key]||!['all','within','across','incomplete'].includes(kind)) fail('Unrecognized encounter setting.');
  const columns=Object.fromEntries(source.columns.map((s,i)=>[s,i]));
  if (!nativeReader) {
    const bytes=await download(new URL('engine/lss.wasm', self.location.href));
    nativeReader=(await WebAssembly.instantiate(bytes)).instance.exports;
  }
  const modeIndex=['service','withhold','strict_control'].indexOf(mode), pairIndex=['original','encounter'].indexOf(pair);
  const readings=laws.laws[key].map((expected,i)=>{
    const probability=nativeReader.native_pair_quarters(modeIndex,pairIndex,aa==='X'?0:1,ab==='X'?0:1,i)/4;
    if (probability!==expected) fail('Rust detector differs from the registered comparison.',502);
    return probability;
  });
  const relation={same:'within',different:'across',incomplete:'incomplete'};
  const component=p.get('component_id'), counts={within:0,across:0,incomplete:0};
  const rows=source.rows.filter(row=>{
    const category=relation[row[columns.kind]];
    if(component && ![row[columns.component_a],row[columns.component_b]].includes(Number(component)))return false;
    counts[category]++;
    return kind==='all'||category===kind;
  });
  const offset=integer(p.get('offset')||0,0,2147483647);
  const answer={board,total:rows.length,offset,counts,mode,pair,axis_a:aa,axis_b:ab,record:null};
  if(!rows[offset])return answer;
  const get=k=>rows[offset][columns[k]];
  function end(side) {
    const offset=get('offset_'+side);
    return {offset,partner:get('partner_'+side),component_id:get('component_'+side),rank:get('rank_'+side),...point(board,offset)};
  }
  answer.record={a:end('a'),b:end('b'),contact_rank:get('contact_rank'),slot_a:get('slot_a'),slot_b:get('slot_b'),kind:relation[get('kind')]};
  const strict=mode==='strict_control';
  answer.simulation={incoming:strict?[2,0]:[1,1],outgoing:[1,1],
    service_outcome:strict?'Strict formation':mode==='withhold'?'Service withheld':'Quiet return',
    sharp_site_work_gaps:strict?1:0,partner_pairing:strict?'New A–B pair':'Each half retains its original partner',
    description:laws.meaning[mode],probabilities:readings.map((value,i)=>({outcome:laws.outcome_order[i],p:value}))};
  return answer;
}
async function dispatch({path,method,body,base}) {
  const url=new URL(path,'https://catalogue.invalid'),p=url.searchParams;
  if(url.pathname==='/api/collisions' && method==='GET') return collision(base,p);
  if(url.pathname==='/api/mining' && method==='GET') return jsonData(base,'mining-results.json');
  const m=await manifest(base);
  if(url.pathname==='/api/meta' && method==='GET')return m.meta;
  const n=await notes(base);
  if(url.pathname==='/api/footprints' && method==='GET')return search(base,m,p,n);
  if(url.pathname==='/api/unmapped' && method==='GET')return unmapped(base,m,p,n);
  const match=/^\/api\/(footprints|unmapped)\/(l13|l202)\/(\d{1,12})(\/annotation)?$/.exec(url.pathname);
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
// One query at a time keeps temporary note overlays and the bounded shard cache consistent.
let queue=Promise.resolve();
self.onmessage=({data})=>{
  queue=queue.then(async()=>{
    try { self.postMessage({id:data.id,result:await dispatch(data)}); }
    catch(e){ self.postMessage({id:data.id,error:e.message||String(e),status:e.status||500}); }
  });
};
