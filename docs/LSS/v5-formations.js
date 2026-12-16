// formations.bin and footprints.bin. The face identifiers are native directed
// gateway addresses. Material array rows are storage indices and stay separate.
import {cone,neighbour,portLabels,ring} from './v5-contacts.js';
const need=(ok,detail='inconsistent entry')=>{if(!ok) throw Error('Formation archive · '+detail+'.');};
function integer(d,i) {
  const n=Number(d.getBigUint64(i,true));
  need(Number.isSafeInteger(n),'integer exceeds the reader range');
  return n;
}
export function formationIndex(bytes) {
  const d=new DataView(bytes);
  need(d.byteLength===32,'expected one index entry');
  const id=integer(d,0),first=d.getUint32(8,true),size=d.getUint32(12,true);
  const faces=d.getUint32(16,true),flags=d.getUint32(20,true),work18=integer(d,24);
  need(size>0 && faces>=2 && faces<=size+1 && flags<=7 && work18<=9*size && work18%9===0);
  return {id,first,size,faces,complete:!!(flags&1),measured:!!(flags&2),retained:!!(flags&4),work18,cycle:size>=faces};
}
// Follow (owner,slot) -> (peer,(back+1) mod 3). A complete circuit is five
// or six darts. Its lexicographically first dart is also its archived face id.
function circuit(id) {
  let a=Math.floor(id/3),s=id%3;
  const darts=[];
  for(let j=0;j<6;j++) {
    need(3*a+s>=id,'noncanonical face');
    const [b,t]=neighbour(a,s);
    darts.push({a,b,s,t});
    a=b;s=(t+1)%3;
    if(3*a+s===id) {need(j>=4,'short face');return darts;}
  }
  throw Error('Formation archive · open face.');
}

export function formationMembers(entry,bytes) {
  const d=new DataView(bytes);
  need(d.byteLength===entry.size*40,'wrong footprint range');
  const members=[],faces=new Map(),seen=new Set(),adj=new Map();
  let intact=true,measured=true,complete=true,id=Infinity;
  for(let i=0;i<entry.size;i++) {
    const off=i*40, u=j=>d.getUint32(off+j,true), b=j=>d.getInt8(off+j);
    const keys=[integer(d,off+8),integer(d,off+16)], rows=[u(24),u(28)], slots=[b(32),b(33)];
    need(integer(d,off)===entry.id && keys[0]!==keys[1] && rows[0]<rows[1] &&
      b(38)===Number(entry.complete) && [0,1].includes(b(39)));
    const signs=[b(34),b(35)],fields=[b(36),b(37)].map(x=>x===-128?null:x);
    keys.forEach((k,j)=>{
      if(!faces.has(k)) {
        const darts=circuit(k);
        faces.set(k,{sign:signs[j],field:fields[j],darts});
        adj.set(k,new Set());
        if (darts.some(x=>ring(x.a)>13952)) complete=false;
      }
      const face=faces.get(k);
      need(face.sign===signs[j] && face.field===fields[j] && Math.abs(face.sign)<=6 &&
        (face.field==null || Math.abs(face.field)<=24),'face readings disagree');
      adj.get(k).add(keys[1-j]);
    });
    const [left,right]=keys.map(k=>faces.get(k).darts);
    const contact=left.find(l=>right.some(r=>r.a===l.b && r.b===l.a));
    need(contact && contact.a<contact.b && contact.s===slots[0] && contact.t===slots[1],'shared gateway mismatch');
    const owners=[contact.a,contact.b], tag=3*contact.a+contact.s;
    need(!seen.has(tag) && owners.some(k=>ring(k)<=13952),'duplicate or exterior member');
    seen.add(tag);id=Math.min(id,tag);
    members.push({rows,owners,slots,ports:owners.map((key,j)=>portLabels(key)[slots[j]]),
      faces:keys,signs,fields,retained:!!b(39)});
    intact&&=!!b(39);
    measured&&=fields.every(f=>f!==null);
  }
  const component=new Set([members[0].faces[0]]);
  for(const k of component) for (const f of adj.get(k)) component.add(f);
  need(id===entry.id && faces.size===entry.faces && component.size===entry.faces &&
    intact===entry.retained && measured===entry.measured && complete===entry.complete,'component summary mismatch');
  return members;
}

// On a complete formation the strict members of every incident face must
// be present. Recover both face sums independently of the binary index.
export function verifyFormation(entry,members) {
  if(!entry.complete) return null;
  const faces=new Map(),lookup=new Map(),keys=new Set();
  const tag=(a,b)=>a<b?a+'/'+b:b+'/'+a;
  for(const m of members) {
    lookup.set(tag(...m.owners),m);
    m.faces.forEach((k,i)=>{
      if(faces.has(k)) return;
      const darts=circuit(k);
      for(const {a} of darts) keys.add(a);
      faces.set(k,{darts,sign:m.signs[i],field:m.fields[i]});
    });
  }
  if(keys.size>256) return null;
  const t=cone([...keys]);
  const edges=new Map(t.records.map(r=>[tag(...r.owners),r]));
  for(const face of faces.values()) {
    let sign=0,field=0;
    for (const {a,b} of face.darts) {
      const row=edges.get(tag(a,b));
      if(!row) {field=null;continue;}
      const side=row.owners.indexOf(a);
      if(row.kind==='strict'){
        need(lookup.has(tag(a,b)),'missing strict member');
        sign+=row.incoming[side]-1;
      }
      if(field!==null) field+=side?-row.flux:row.flux;
    }
    need(face.sign===sign && face.field===field,'face sign or flux failed local replay');
  }
  let work18=0;
  for(const m of members){
    const row=edges.get(tag(...m.owners));
    need(row?.kind==='strict','gateway did not form a strict pair');
    const moved=t.records.some(r=>r.id>row.id && r.kind==='tie' && r.incoming[0]!==r.outgoing[0] &&
      r.owners.some(k=>m.owners.includes(k)));
    need(m.retained===!moved,'stationary reference mismatch');
    work18+=row.flux**2;
  }
  need(work18===entry.work18,'price mismatch');
  return {owners:keys.size,visits:t.records.length};
}

async function range(source,width,first,n) {
  need(source && Number.isSafeInteger(source.count) && source.bytes===width*source.count &&
    Number.isSafeInteger(source.bytes) && Number.isSafeInteger(first) && first>=0 &&
    n>0 && first+n<=source.count,'entry outside the directory');
  const start=first*width,end=start+n*width-1;
  const response=await fetch(source.url,{headers:{Range:'bytes='+start+'-'+end}});
  const span=response.headers.get('Content-Range'),length=response.headers.get('Content-Length');
  if(response.status!==206 || (span&&span!=='bytes '+start+'-'+end+'/'+source.bytes) ||
    (length&&Number(length)!==n*width)) {
    await response.body?.cancel();
    throw Error('Formation archive · the server did not return the requested range.');
  }
  const bytes=await response.arrayBuffer();
  need(bytes.byteLength===n*width,'truncated footprint');
  return bytes;
}

export async function readFormation(catalogue,ordinal) {
  need(Number.isSafeInteger(ordinal)&&ordinal>0,'select a one-based entry');
  const {index,footprints}=catalogue.formations;
  const entry=formationIndex(await range(index,32,ordinal-1,1));
  need(entry.size<=4096,'entry exceeds the browser limit of 4,096 members');
  const members=formationMembers(entry,await range(footprints,40,entry.first,entry.size));
  const verified=verifyFormation(entry,members);
  return {ordinal,...entry,members,verified};
}

const number=n=>n.toLocaleString('en-US');
export function mountFormations(host,data) {
  if(!data.formations) return;
  const s=data.summary, total=data.formations.index.count;
  const counts=Object.entries(s.size_counts).map(([k,v])=>[Number(k),v]).sort((a,b)=>a[0]-b[0]);
  need(counts.every(([k,v])=>Number.isSafeInteger(k)&&k>0&&Number.isSafeInteger(v)&&v>0) &&
    counts.reduce((n,x)=>n+x[1],0)===s.complete_footprints &&
    s.complete_footprints+s.rim_footprints===total,'formation census does not balance');
  const high=Math.log1p(Math.max(...counts.map(r=>r[1])));
  host.innerHTML=`<details class="v5-formation" id="formations">
    <summary>Strict formations · ${number(s.complete_footprints)} complete · ${number(s.rim_footprints)} at the rim</summary>
    <p class="v5-note">Strict visits sharing a native face belong to one component. A component is complete when all its faces lie inside the core. A missing electric reading stays unread. The grouping alone establishes no lifetime or motion.</p>
    <div class="v5-formation-grid"><div><h3>Size distribution</h3>
    <p class="v5-note">Complete components by number of visits. Bar lengths use log(1 + count).</p>
    <ol class="v5-bars">${counts.map(([k,v])=>`<li><span>${k}</span><span><i style="width:${100*Math.log1p(v)/high}%"></i></span><b>${number(v)}</b></li>`).join('')}</ol></div>
    <div><h3>Complete components</h3>
    <table><tbody><tr><th>All references retained</th><td>${number(s.all_members_retained)}</td></tr>
    <tr><th>At least one cycle</th><td>${number(s.with_cycle)}</td></tr>
    <tr><th>Unread field present</th><td>${number(s.complete_with_unread_field)}</td></tr></tbody></table>
    <p class="v5-note">These three counts can overlap. The directory below also includes rim components.</p>
    <form class="v5-strip" id="v5-form-lookup"><label>Formation · 1 to ${number(total)}
      <input id="v5-form-id" type="number" value="1" min="1" max="${total}" required></label>
      <button class="v5-primary" type="submit">Open formation</button></form>
    </div></div>
    <div id="v5-form-result" aria-live="polite"></div></details>`;
  const form=host.querySelector('form'),input=host.querySelector('input'),out=host.querySelector('#v5-form-result');
  let token=0;
  async function load() {
    const serial=++token, n=Number(input.value);
    out.textContent='Reading one index entry and its strict visits…';
    try {
      const x=await readFormation(data,n);
      if(serial!==token) return;
      const j=x.verified;
      out.innerHTML=`<h3>Formation ${number(n)} · ${x.complete?'Complete':'Rim'}</h3>
      <p class="v5-note">ID ${x.id} · ${x.size} strict visits · ${x.faces} faces · ${x.cycle?'contains a cycle':'acyclic'} · squared transfer sum ${x.work18} in thirds squared.</p>
      <p class="${j?'v5-match':'v5-note'}">${j?`Native replay agrees on signs, fields, membership and reference retention. ${j.owners} owners and ${j.visits} required visits.`:'Archive and incidence checks only. Independent material replay is limited to complete components with at most 256 face owners.'}</p>
      <div class="v5-scroll"><table><thead><tr>${['Native owners','Slots','Ports','Face IDs','Signs','Fields · thirds','Both retained'].map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>
      ${x.members.map(m=>`<tr>${[m.owners,m.slots,m.ports,m.faces,m.signs,m.fields].map(row=>`<td>${row.map(f=>f??'Unread').join(' / ')}</td>`).join('')}<td>${m.retained?'Yes':'No'}</td></tr>`).join('')}</tbody></table></div>
      <p class="v5-note">The signs count oriented strict load contrasts. Each field sums the transfers around the entire oriented face. The electrical term on strict links equals the squared transfer sum divided by 18.</p>
      <div class="v5-strip"><button type="button">Save formation JSON</button><a href="?formation=${n}#formations">Link to formation ${n}</a></div>`;
      out.querySelector('button').onclick=()=>{
        const {law,release,campaign,run,seed,shot,manifest_sha256}=data;
        const record={law,release,campaign,run,seed,shot,manifest_sha256,formation:x,files:data.formations};
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)+'\n'],{type:'application/json'}));
        a.download='v5-formation-'+n+'.json';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),5000);
      };
    } catch(err) {
      if(serial===token) out.textContent=err.message;
    }
  }
  form.onsubmit=e=>{e.preventDefault();load();};
  const requested=new URLSearchParams(location.search).get('formation');
  if(requested) {
    input.value=requested;
    host.querySelector('details').open=true;
    load();
  }
}
