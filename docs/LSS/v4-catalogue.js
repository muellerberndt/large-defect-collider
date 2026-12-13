import {arrivals,receiptDigest} from './v4-arrivals.js';
import {loadGaps,lineText} from './v4-gap.js';
import {files,root as cdn,run,pin,openIndex,selectRecord,locate,pair,checked,read,releaseFrom} from './v4-archive.js';

const names={held_to_held:'Two held singles', held_to_nonsingle:'Held to non-single',
  formed_to_third:'Formed to a third observer',formed_to_partner:'Original partners',
  quiet:'Quiet comparison',abstained:'Abstention',boundary:'One reporting end',
  single_seam_dipole:'Single seam',extended_balanced_path:'Balanced path',
  path_with_internal_face_sum:'Path with interior signal',branched_component:'Branched footprint',
  cyclic_component:'Cyclic footprint'};
const fmt=x=>x.toLocaleString('en-US');
const signed=n=>n===null?'—':n>0?'+'+n:String(n);
const describe=key=>{
  const [k,d]=key.split('/');
  return (k==='strict'?'Strict repair':names[k])+(d===undefined?'':' · '+signed(Number(d))+' thirds');
};
const table=(heads,rows)=>'<div class="v4-table"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const choose=(key,name)=>'<button class="text" type="button" data-pick="'+key+'">'+name+'</button>';

export async function census(){
  const data=await checked(await fetch(new URL('census.json',files)),'bfe296ce5df2dce8ae805242cc3c267fb09baa9ba4fac5b541c16d941eaa7434');
  const c=JSON.parse(new TextDecoder().decode(data));
  if(c.manifest_sha256!==pin)throw Error('Unexpected archive.');
  return c;
}

export async function catalogue(host,carry) {
  const c=await census(), p=c.primary, b=c.booked, w=c.one_reporting_end, f=c.footprints;
  const eligible=JSON.parse(new TextDecoder().decode(await checked(await fetch(new URL('eligible.json',files)),
    '47e2ad1880d9ad02844b761a89a9951e41159c99b4591e516d841ede081353a9')));
  if(eligible.manifest_sha256!==pin)throw Error('Unrecognized triple directory');
  const lines=await loadGaps();
  let issuers;
  const entries=p.strict+p.quiet+p.abstained;
  const panel=document.createElement('div');
  panel.className='v4-catalogue';
  host.append(panel);
  const target=(href,title)=>'<a href="'+carry(href)+'">'+title+'</a>';
  const tile=(value,label,desc)=>'<section><strong>'+fmt(value)+'</strong><b>'+label+'</b><small>'+desc+'</small></section>';
  const rows=[[choose('strict/-3','Strict repair'),p.strict,p.moving,p.strict-p.moving],
    [choose('quiet','Quiet comparison'),p.quiet,0,p.quiet],
    [choose('abstained','Abstention'),p.abstained,null,null]];
  const changes=Object.entries(c.signed_change_from_minus4_to_plus4);
  panel.innerHTML=`<p>Every reporting observer has three contacts. Match both ends to find a repair, then compare charge on the matched electric trial. A meter reading zero can hide a change in both neighbours’ loads.</p>
    <div class="v4-stats">
    ${tile(entries,"Paired contacts","The shared primary settlement")}
    ${tile(p.strict,"Strict repairs",fmt(p.moving)+" with electric transfer")}
    ${tile(b.total,"Booked exchanges",fmt(b.moving)+" changed the reading")}
    </div>
    <nav aria-label="Catalogue sections"><a href="#v4-find">Look up a record</a><a href="#v4-releases">Replay sources</a><a href="#v4-charge">Charge</a><a href="#v4-shapes">Footprints</a><a href="#v4-energy">Rest energy</a><a href="#v4-sample">Prepared experiments</a>${target("standard-model.html","Particle candidates")}</nav>
    <section class="v4-box" id="v4-find">
    <h2>Read a pair of records</h2>
    <p>Choose a comparison and an entry number, or enter a home offset and slot. Each lookup checks the two records in the public archive. The example buttons load a recorded pair.</p>
    <form id="v4-by-group"><label>Comparison<select id="v4-class" disabled><option>Loading index…</option></select></label><label>Entry<input type="number" step="1" min="1" value="1" id="v4-ordinal" required></label><button disabled>Read entry</button></form>
    <div id="v4-limit"></div>
    <form id="v4-by-address"><label>Native offset<input id="v4-home" type="number" required min="0" step="1" max="4294967295"></label><label>Slot<select id="v4-slot"><option>0</option><option>1</option><option>2</option></select></label><button disabled>Read offset</button></form>
    <div class="v4-shortcuts"></div>
    <div id="v4-receipt" aria-live="polite"></div></section>
    <h2 id="v4-releases">Which openings can we replay?</h2>
    <p>Of 1,605,211 bookings with all three observers inside, 164,592 pair a strict repair with a quiet route to a vacant third home. The order, charges and link changes select six preparations. The player isolates those three homes on a fresh copy. It supplies two possible starting fields. Each predicts a relative gap in radians per two local counts.</p>
    <div id="v4-classes"></div>
    <p>Each count opens the corresponding list. Enter an ordinal above to replay any member. Observer 0 received all three initial reports for 160,542 triples, one or two for 24, and none for 4,026 through entry 13,952. A report can still be on its way. The player links each arrival to the receiver’s journal.</p>
    <h2 id="v4-charge">What changed at the meeting?</h2>
    <p>${fmt(c.reporting)} reporting observers give ${fmt(3*c.reporting)} ends. The ${choose("boundary",fmt(w.primary_slots))} ends facing the buffer include ${fmt(w.strict_slots)} strict readings. We retain those separately. An abstention has no electric reading.</p>
    ${table(["Primary","Pairs","Transfer","Zero"],rows.map(r=>r.map(v=>v===null?"—":fmt(v))))}
    <h2>What could the receiver return?</h2>
    <p>The two observers exchanged their holdings and reversed the exchange on a fresh copy. Read the outward change relative to the primary value, signed at the issuer, in thirds of e. Every inverse restored the primary reading. Select a count to inspect that group.</p>
    ${table(["Route",...Array.from({length:9},(_,j)=>signed(j-4))],changes.map(([k,series])=>[names[k],...series.map((n,j)=>n?choose(k+"/"+(j-4),fmt(n)):"0")]))}
    <p>${fmt(b.no_station)} pairs had no formation station. Of these, ${fmt(b.no_station_moving)} still transferred charge. Reading only the outward value would miss ${fmt(b.outward_false_negative)} changes and falsely count ${fmt(b.outward_false_positive)} others. Primary and booked counts can refer to the same pair.</p>
    <h2 id="v4-shapes">Which repairs share a face?</h2>
    <p>Joining strict comparisons along a common native face gives ${fmt(f.complete_components)} complete footprints containing ${fmt(f.complete_seams)} repairs. We keep ${fmt(f.boundary_components)} incomplete footprints separate. The shapes describe where the observers compared records. A shape alone cannot identify a particle.</p>
    <div id="v4-shape-table">Loading shape counts…</div>
    <h2 id="v4-energy">Can we weigh these excitations?</h2>
    <p>Each record gives a charge comparison. Its change in the electric part of the release energy depends on the field before the change. The archive fixes the difference only. Every entry therefore carries an unresolved rest energy, including those reporting zero electric change.</p>
    <p>A mass measurement needs a way to recognize the same excitation in a later comparison, a rest reference and a calibrated clock or recoil measurement. ${target("instruments.html","Compare the energy and occupancy tests")}</p>
    <details><summary>Scope and machine-readable records</summary>
    <p>Level 202 · radius 13,952 · 96 buffer rings · seed 2026120202 · shot 0 · release ${c.release}. The primary settlement is shared by v3 and v4. Only the prepared releases below test the extra v4 exchange.</p>
    <p>Manifest SHA-256 <code>${pin}</code></p>
    <p>Native address = offset plus <code>${c.address_base}</code>.</p>
    <nav><a href="${cdn+run}/manifest.json">Manifest</a><a href="${files}census.json">Census</a><a href="${files}directory.json">Directory</a><a href="${files}anchors.bin">Offset index</a><a href="https://github.com/muellerberndt/large-defect-collider/tree/main/science/reciprocal_seam_v4">Builders and checks</a></nav></details>`;
  const get=s=>panel.querySelector(s);
  const group=get('#v4-class'), index=get('#v4-ordinal'), home=get('#v4-home'), slot=get('#v4-slot'), receipt=get('#v4-receipt');
  const directory=await openIndex(c);
  const groups={...directory.groups};
  for(const item of directory.classes)groups['shape/'+item.id]=item;
  get('#v4-classes').innerHTML=table(['Preparation','Sources','First meeting','A load','A charge','Field 0','Field −1'],
    eligible.issuer_index.groups.map((bucket,i)=>{
      const label='release/'+i;
      groups[label]=bucket;
      const ex=bucket.example;
      return [i+1,choose(label,fmt(bucket.count)),ex.gate_byte===1?'A–H':'A–B',ex.loads[0],signed(ex.settled_charges[0]),
              ...bucket.panels.map(id=>lines[id].gap.toFixed(8))];
    }));
  const ordered=Object.keys(groups).sort((a,b)=>Number(!a.startsWith('strict/'))-Number(!b.startsWith('strict/')));
  group.replaceChildren(...ordered.map(key=>{
    const item=groups[key];
    return new Option((item.panels?'Prepared release '+(1+Number(key.slice(8))):item.shape?names[item.shape]+' · class '+item.id:describe(key))+' ('+fmt(item.count)+')',key);
  }));
  group.disabled=false;
  for(const btn of panel.querySelectorAll('form button'))btn.disabled=false;
  const sorted=[...directory.classes].sort((a,b)=>b.count-a.count);
  const shapes=sorted.map(d=>[choose('shape/'+d.id,names[d.shape]+' · '+d.id),d.size,fmt(d.count),fmt(d.moving),fmt(d.third)]);
  get('#v4-shape-table').innerHTML='<p>'+shapes.length+' classes. Each lookup starts at the lowest-address seam in one footprint. Counts in the last two columns refer to seams and deliveries.</p>'+
    table(['Class','Seams each','Footprints','Transfers','Third receipts'],shapes.slice(0,5))+
    (shapes.length>5?'<details><summary>Other '+(shapes.length-5)+' classes</summary>'+table(['Class','Seams each','Footprints','Transfers','Third receipts'],shapes.slice(5))+'</details>':'');
  let active,download;
  const update=()=>{
    const item=groups[group.value];
    index.max=item.count;
    get('#v4-limit').textContent='Entries 1–'+fmt(item.count)+(item.shape?' · '+item.size+' seams per footprint':'');
  };
  function render(r,selected){
    const {a,b,slot:s}=r;
    const x=a.contacts[s],y=b.contacts[x.back];
    const data=(owner,k)=>[owner.offset,owner.core?'core':'buffer',k.slot,k.port,owner.home+' → '+owner.settled,
      owner.charges.map(signed).join(' → '),signed(k.primary),k.booking?k.booking.map(signed).join(' → '):'—'];
    const link=new URL(location.href);
    link.searchParams.set('offset',a.offset);
    link.searchParams.set('slot',s);
    link.hash='v4-find';
    home.value=a.offset;slot.value=s;
    if(download)URL.revokeObjectURL(download);
    download=URL.createObjectURL(new Blob([JSON.stringify({...r,selection:selected},null,2)],{type:'application/json'}));
    const rank=x.status===3?'No charge report.':('Service rank '+x.rank+' · compared loads '+x.loads.join(' and ')+'. Rank orders this service on its route. It gives no arrival time at observer 0.');
    receipt.innerHTML='<h3>'+describe(r.group)+'</h3><p>'+rank+'</p>'+
      table(['Home offset','Scope','Slot','Port','Load','Charge','Primary','Out → back'],[data(a,x),data(b,y)])+
      '<p>Charge and electric changes in thirds of e. Load and charge read from home to settlement.</p>'+
      (r.route?'<p>'+names[r.route]+' · issuer '+(a.issuer?a.offset:b.offset)+' · booking change '+signed(r.issuerDelta)+' thirds · inverse verified.</p>':'<p>No booked comparison on this contact.</p>')+
      '<p><b>Rest energy unresolved.</b> '+(x.primary===null?'The pair abstained.':x.primary===0?'No primary electric change.':'For starting link F at the first observer, the electric term changes by ('+(2*x.primary)+' F + '+x.primary**2+') / 108 in v4 generator units.')+'</p>'+
      '<nav>'+a.contacts.map(k=>'<button class="text" data-slot="'+k.slot+'">Slot '+k.slot+' · '+['quiet','repair','', 'abstain'][k.status]+'</button>').join('')+
      (b.core?'<button class="text" data-peer="1">Read from the other end</button>':'')+
      '<a href="'+link.href+'">Link to this pair</a><a download="v4-'+a.offset+'-'+s+'.json" href="'+download+'">Save reading</a></nav>';
    if(r.preparation){
      const ex=r.preparation;
      const n=document.createElement('nav');
      for(const [i,id] of ex.panels.entries()){
        const a=document.createElement('a');
        a.href=carry('./?law=reciprocal_seam_v4&sourceRow='+ex.rows[0]+'&home='+ex.owners[0]+'&field='+(-i)+'&step=3');
        a.textContent='Play setting '+(-i)+' · '+lineText(lines[id]);
        n.append(a);
      }
      const note=document.createElement('p');
      note.textContent='Prepared H–A–B follow-up at '+[ex.owners[1],ex.owners[0],ex.owners[2]].join(' · ')+'. These relative lines compare occupancy and negative readings at B.';
      const times=document.createElement('p');
      times.textContent='Initial reports to observer 0 · '+ex.arrival.map((entry,i)=>
        'AHB'[i]+' '+(entry?'at entry '+fmt(entry[0]):'absent through entry 13,952')).join(' · ')+'.';
      receipt.append(note,times,n);
    }
    for(const btn of receipt.querySelectorAll('[data-slot]'))btn.onclick=()=>inspect({row:a.row,slot:+btn.dataset.slot});
    const other=receipt.querySelector('[data-peer]');
    if(other)other.onclick=()=>inspect({row:b.row,slot:x.back});
  }
  async function inspect(request){
    active?.abort();
    active=new AbortController();
    const {signal}=active;
    receipt.textContent='Checking the two archived records…';
    try{
      const selected=request.group?.startsWith('release/')?groups[request.group]:null;
      let source;
      if(selected){
        if(!issuers)issuers=new Uint32Array(await checked(await fetch(new URL('eligible.bin',files),{signal}),eligible.issuer_index.sha256));
        if(request.number<1||request.number>selected.count)throw Error('Invalid ordinal');
        source=await read(issuers[selected.byte_offset/4+request.number-1],signal);
      }
      const hit=source?{row:source.row,slot:source.contacts.find(k=>k.booking).slot}:request.group?await selectRecord(c,request.group,request.number,signal):
        request.row!==undefined?request:{row:await locate(c,request.offset,signal),slot:request.slot};
      const record=await pair(hit.row,hit.slot,signal);
      if(signal.aborted)return;
      const a=record.a.issuer?record.a:record.b.issuer?record.b:null;
      if(a?.formed && (record.route==='formed_to_third'||record.group.startsWith('strict/'))){
        const ex=await releaseFrom(a,a===record.a?record.b:record.a,signal);
        if(ex)record.preparation={...ex,arrival:await arrivals(ex),arrival_receipt_sha256:receiptDigest,scope:'conditional release on fresh copies',relativeGaps:ex.panels.map(k=>lines[k].gap),unit:'radians per two local counts'};
      }
      if(signal.aborted)return;
      if(selected&&selected.panels[0]!==record.preparation?.panels[0])throw Error('Unexpected release family');
      if(request.group&&!selected&&!request.group.startsWith('shape/')&&request.group!==record.group&&
         request.group!==record.route+'/'+record.issuerDelta)throw Error('Group and record disagree');
      if(request.group?.startsWith('shape/')&&(!record.group.startsWith('strict/')||record.a.row>record.b.row))
        throw Error('Unexpected footprint anchor');
      render(record,request);
    }catch(e){if(!signal.aborted)receipt.textContent='Unable to verify this entry. '+e.message;}
  }
  group.onchange=()=>{index.value=1;update();};
  get('#v4-by-group').onsubmit=e=>{e.preventDefault();inspect({group:group.value,number:+index.value});};
  get('#v4-by-address').onsubmit=e=>{e.preventDefault();inspect({offset:+home.value,slot:+slot.value});};
  for(const btn of panel.querySelectorAll('[data-pick]'))btn.onclick=()=>{
    group.value=btn.dataset.pick;group.onchange();get('#v4-find').scrollIntoView();get('#v4-by-group').requestSubmit();
  };
  for(const [k,pair] of Object.entries({...c.examples,...c.witnesses})){
    if(!pair)continue;
    const btn=document.createElement('button');
    btn.className='text';
    btn.textContent=({primary_zero:'Zero with repair',idle_equal:'Equal charges',idle_moving:'Booked transfer',primary_moving:'Strict transfer',outward_cancellation:'Cancellation'})[k]||names[k]||k.replaceAll('_',' ');
    btn.onclick=()=>inspect({row:pair.a.row,slot:pair.a.slot});
    get('.v4-shortcuts').append(btn);
  }
  group.value='strict/0';update();
  const params=new URL(location.href).searchParams;
  if(params.has('offset'))inspect({offset:Number(params.get('offset')),slot:Number(params.get('slot')||0)});
}
