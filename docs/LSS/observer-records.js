import {repeat} from './observer-shots.js';
import {mountHeader,element as el} from './player-shell.js';
import {reader} from './observer-record-reader.js';
import {readBytes} from './electric-archive.js';
import {sha256Hex} from './digest.js';
mountHeader('Excitations');
const id=s=>document.getElementById(s);
const fmt=n=>n.toLocaleString('en-US'), signed=n=>n>0?'+'+n:String(n).replace('-','−');
const list=(target,entries)=>{
  id(target).replaceChildren();
  for(const [name,v] of entries)id(target).append(el('dt',name),el('dd',String(v)));
};
const params=new URLSearchParams(location.search);
function render(r){
  id('owner').textContent=(r.offset===1597151118?'Observer 0 · ':'')+'Offset '+fmt(r.offset);
  const j=r.observer0;
  id('history').textContent=!j?'Observer 0 has no first arrival from this observer through its certified version 7,904.':
    j.version===0?'Observer 0 recorded its own double at local version zero.':
    'Observer 0 first recorded this origin’s initial load of '+j.load+' at local version '+fmt(j.version)+' through receiving slot '+j.ingress+'.';
  list('home',[
    ['Initial → settled load',r.load.join(' → ')],['Sharp charge (e/3)',r.charge.map(signed).join(' → ')],
    ['Settled stock',r.payload],['Formation slot',r.partner??'None']
  ]);
  const b=r.booking;
  const route=b && r.gateway[b.slot];
  id('repeat').hidden=!route?.reporting;
  id('series').replaceChildren();
  id('shots').value='3';
  id('rerun').onclick=async()=>{
    const current=serial;
    const count=Number(id('shots').value);
    id('rerun').disabled=true;
    id('series').textContent='Verifying the other observer and running the sharp detector…';
    try{
      const peer=await (await table).lookup(String(route.offset));
      const result=await repeat(r,peer,count);
      if(serial!==current)return;
      r.sharpReplay=result;
      const target=id('series');
      target.replaceChildren(el('p','First three shots in thirds of e · '+result.readings.slice(0,3).map(signed).join('   /   ')));
      for(const row of result.counts){
        const line=el('div',signed(row.delta)+'  ·  '+row.hits+' of '+count+'  ·  weight '+row.weight+'/'+row.denominator);
        const bar=el('div',null,'bar'),fill=el('div');
        fill.style.width=(100*row.hits/count)+'%';
        bar.append(fill);target.append(line,bar);
      }
    }catch(e){if(current===serial)id('series').textContent=e.message;}
    finally{id('rerun').disabled=false;}
  };
  list('idle',b?[
    ['Participant',b.role+' · slot '+b.slot],['Primary → out → return',[b.primary,b.outward,b.returned].map(signed).join(' → ')],
    ['Outward transfer (e/3)',signed(b.transfer)],['After inverse (e/3)',signed(b.returned-b.primary)]
  ]:[['Booking','None recorded']]);
  id('gateways').replaceChildren();
  for(const g of r.gateway){
    const card=el('div'),link=el(g.reporting?'a':'span',fmt(g.offset)+(g.reporting?' ↗':' · buffer'));
    if(g.reporting)link.href='?offset='+g.offset;
    card.append(el('strong','Slot '+g.slot+' · port '+g.port),link,
      el('span','Peer slot '+g.peerSlot+' · port '+g.peerPort),el('span',g.guard+' · '+(g.change===null?'unread':signed(g.change)+' thirds of e')),
      el('span','Local offer '+(g.offered?'yes':'no')),el('span','Service rank '+g.dependencyRank));
    if(g.guard!=='Abstained')card.append(el('span','Loads at contact '+g.load+' / '+g.peerLoad));
    id('gateways').append(card);
  }
  const t=r.material,lines=[['Local request',t.status],['Sibling slot',t.route??'Absent']];
  if(t.trial!==undefined)lines.push(['Signed chart / trial',[t.chart,t.trial].join(' / ')],['Source → receiver port',t.ports.join(' → ')],
    ['Launched → received mouth',t.mouthPointers.join(' → ')],['Exposures in π/6',t.exposure.join(' / ')],
    ['Clock cosine, sine · raw / corrected',t.clockClicks.slice(0,2).join(', ')+' / '+t.clockClicks.slice(2).join(', ')],
    ['Collar control',t.collar.phase+' · '+(t.collar.copy?'copy':'no copy')+' · '+(t.collar.positive?'positive':'negative')]);
  if(t.plus)lines.push(['Analyzer',t.analyzer],['Plus bits · raw / corrected',t.plus.join(' / ')]);
  if(t.weakAxes)lines.push(['Active / partner axes',t.weakAxes.map(i=>'XYZ'[i]).join(' / ')],['Active, partner · raw / corrected',t.weakBits.map(a=>a.join(', ')).join(' / ')]);
  if(t.held)lines.push(['Held partner · axis, raw / corrected','XYZ'[t.held.axis]+' · '+t.held.raw+' / '+t.held.corrected]);
  for(const a of t.received)lines.push(['Incoming copy · slot '+a.slot,a.kind+' · raw '+a.raw+' / corrected '+a.corrected]);
  list('terminal',lines);
  id('raw').textContent='Address '+r.address+'\nBallot '+r.ballot+'\nMaterial u8  '+r.raw.material.join(' ')+'\nElectric i8  '+r.raw.electric.join(' ')+'\nRun SHA-256  '+r.manifest_sha256;
  id('save').onclick=()=>{
    const link=el('a');
    link.download='level202-r7904-'+r.offset+'.json';
    link.href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)+'\n'],{type:'application/json'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  };
  id('result').hidden=false;
  if(location.hash==='#repeat'&&!id('repeat').hidden){
    id('repeat').scrollIntoView();
    id('rerun').click();
  }
}
let table,serial=0;
async function show(input){
  const ticket=++serial;
  id('result').hidden=true;
  id('progress').className='';
  id('progress').textContent='Checking the native record and observer 0’s journal…';
  try{
    table??=reader();
    const row=await (await table).lookup(input);
    if(ticket!==serial)return;
    render(row);
    id('progress').textContent='Verified against the released record blocks and journal index.';
  }catch(e){
    if(ticket!==serial)return;
    table=null;
    id('progress').className='error';
    // An address that names no certified record gives the same answer on every retry.
    id('progress').textContent=e instanceof RangeError?e.message:e.message+' Select Read record to try again.';
  }
}
id('find').onsubmit=e=>{
  e.preventDefault();
  const input=id('offset').value.trim();
  history.replaceState(null,'','?offset='+encodeURIComponent(input));
  show(input);
};
id('offset').value=params.get('offset')??'1597151118';
show(id('offset').value);

async function receipt(name,pin){
  const data=await readBytes(new URL('data/observer-'+name+'.json',import.meta.url));
  if(pin!==await sha256Hex(data))throw Error('Detector receipt failed its integrity check.');
  return JSON.parse(new TextDecoder().decode(data));
}
function field(f){
  const groups={all:f.seams,old:f.archive_listeners,new:f.replacement_listeners,
    outside:f.seams.filter(s=>s.first_change&&!s.routed_owners.length),strict:f.seams.filter(s=>s.strict_footprint)};
  function select(){
    const s=groups[id('view').value][id('seam').selectedIndex],first=s.first_change;
    const recorded=groups.old.some(x=>x.edge===s.edge);
    id('signal').replaceChildren(el('strong',recorded?'Archived receiver pair':'Collider replay'));
    id('signal').append(el('p','Opening reading '+signed(s.opening)+' in thirds of e. '+(first?
      'At sample '+first.sample+' the first endpoint changed by '+first.increment+' in these units. Its neighbour recorded the opposite sign.':'No change on this replay.')+
      (s.history_group?' History '+s.history_group+' of 65, grouping opposite signs together.':'')));
    if(s.strict_footprint){
      const link=el('a','Inspect footprint '+s.strict_footprint+' ↗');
      link.href='catalogue.html?run=level202-r3000&id='+s.strict_footprint;
      id('signal').append(link);
    }else id('signal').append(document.createTextNode(s.routed_owners.length?'At least one owner is indexed on a different comparison.':'Neither owner appears in the footprint station index.'));
  }
  function populate(){
    id('seam').replaceChildren(...groups[id('view').value].map(s=>new Option(s.owners.join(' ↔ '),String(s.edge))));
    select();
  }
  id('view').onchange=populate;
  id('seam').onchange=select;
  id('view').value='old';
  populate();
}
function material(m){
  for(let i=0;i<12;i++)id('port').add(new Option(i,i));
  for(let i=0;i<24;i++)id('blade').add(new Option(i,i));
  id('port').value='4';id('blade').value='2';
  function update(){
    const [,,p,a,n,b,d,h,c]=m.panel.find(r=>r[0]===+id('port').value&&r[1]===+id('blade').value);
    const target=id('comparison');
    target.replaceChildren();
    for(const [name,hits,num] of [['Positive pulse',a,p],['Negative pulse',b,n]]){
      const bar=el('div',null,'bar'),fill=el('div');
      fill.style.width=(100*hits/num)+'%';
      bar.append(fill);
      target.append(el('div',name+' · '+fmt(hits)+' plus readings in '+fmt(num)+' trials ('+(100*hits/num).toFixed(1)+'%)'),bar);
    }
    target.append(el('strong','Difference '+signed(d.toFixed(4))+' · 95% interval ['+(d-h).toFixed(4)+', '+(d+h).toFixed(4)+']'),
      el('p','Calibration '+signed(c.toFixed(4))+'. '+(Math.abs(d)>h?'Resolved difference.':'The interval includes zero.')));
  }
  id('port').onchange=id('blade').onchange=update;
  update();
}
receipt('field','8012a90e38cede933b6b5ce6611320d3847016d36e198aa8466830be8a85958d').then(field).catch(e=>id('signal').textContent=e.message);
receipt('material','da85362dd8f7a02c3338686555b8f8341ecc0e28b69adbd7a4bd16fd2d2df28c').then(material).catch(e=>id('comparison').textContent=e.message);
