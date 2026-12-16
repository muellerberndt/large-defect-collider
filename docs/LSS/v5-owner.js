// One receiver's three visits and the terminal appointment on a sharp copy.
import {centre, cone, loadOf, chargeOf, neighbour, ring} from './v5-contacts.js';
const width = 8192;
const SHA = 'd8712691d820b85b44e8ab8e9a43359519bf4c380f8671dfac2de34f42b212f2';
const custody = ['No single', 'Home single', 'Held formation', 'Home single moved',
  'Formed single moved', 'Partner moved'];
const appointments = ['Unreported', 'Granted', 'No single to test', 'Partner reports',
  'No mutual enrollment', 'Missing detector frame', 'Outside certified domain',
  'Priority refused', 'Reserved partner', 'Moved home reference',
  'Moved formation reference', 'Missing partner reference'];
const need = (ok,reason) => { if (!ok) throw Error(reason || 'Receiver comparison failed.'); };

async function bytes(entry, offset, length) {
  need(entry && offset >= 0 && offset + length <= entry.bytes);
  const range = offset + '-' + (offset+length-1);
  const reply = await fetch(entry.url, {headers:{Range:'bytes=' + range}});
  const span = reply.headers.get('content-range');
  if (reply.status !== 206 || (span && span !== 'bytes '+range+'/'+entry.bytes)) {
    await reply.body?.cancel();
    throw Error('Range unavailable for this receiver.');
  }
  const block = await reply.arrayBuffer();
  need(block.byteLength === length);
  return block;
}

export async function findOwner(key, table, keys) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', table));
  need(Array.from(hash, x=>x.toString(16).padStart(2,'0')).join('')===SHA,'Invalid receiver index.');
  const dir = new DataView(table);
  const n = keys.bytes / 8;
  need(Number.isSafeInteger(n) && Math.ceil(n/width)*4 === dir.byteLength);
  let first=0, stop=dir.byteLength/4;
  while (first<stop) {
    const i=(first+stop)>>1;
    if (dir.getUint32(i*4,true)<=key) first=i+1;
    else stop=i;
  }
  need(first>0,'No matching key in this cut.');
  const start=(first-1)*width;
  const page=new DataView(await bytes(keys,8*start,8*Math.min(width,n-start)));
  need(Number(page.getBigUint64(0,true))===dir.getUint32(4*(first-1),true));
  for (let i=0;i<page.byteLength/8;i++) {
    if (Number(page.getBigUint64(8*i,true))===key) return start+i;
  }
  throw Error('No matching key in this cut.');
}

export function decodeOwner(key,row,visits,electric) {
  const r=new Uint8Array(row), v=new Uint8Array(visits), e=new Int8Array(electric);
  need(r.length===48 && v.length===12 && e.length===8 && r[47]===1);
  need(v[0]<7 && v[1]<7 && loadOf[v[0]]===r[0] && loadOf[v[1]]===r[1]);
  need(chargeOf[v[0]]===e[5] && chargeOf[v[1]]===e[6]);
  const prediction=cone([key]);
  const i=prediction.keys.indexOf(key);
  need(i>=0 && prediction.final[i]===v[1],'Terminal label does not match local replay.');
  const records=[];
  let total=0;
  for (let slot=0;slot<3;slot++) {
    const [peer]=neighbour(key,slot);
    const tag=r[4+slot]>>4;
    const depth=r[8+2*slot]+256*r[9+2*slot];
    const expected=prediction.records.find(x=>x.owners.includes(key) && x.owners.includes(peer));
    need(tag<4 && ((tag===3)===!expected));
    if (tag===3) {
      need(e[slot]===-128 && v[2+slot]===255 && v[5+slot]===255 && !depth);
      records.push({slot,peer,kind:'abstain'});
      continue;
    }
    const a=v[2+slot], b=v[5+slot], side=expected.owners.indexOf(key);
    need(depth && a<7 && b<7 && chargeOf[b]-chargeOf[a]===e[slot]);
    need(['quiet','strict','tie'][tag]===expected.kind);
    need(expected.incoming[side]===loadOf[a] && expected.outgoing[side]===loadOf[b] &&
         expected.charges_in[side]===chargeOf[a] && expected.charges_out[side]===chargeOf[b]);
    total+=e[slot];
    records.push({slot,peer,depth,kind:expected.kind,before:a,after:b,flux:e[slot]});
  }
  let current=v[0], prior=0;
  for (const visit of records.filter(x=>x.depth).sort((a,b)=>a.depth-b.depth)) {
    need(visit.depth>prior && visit.before===current);
    current=visit.after;
    prior=visit.depth;
  }
  need(current===v[1] && total===e[6]-e[5]);
  const ref=v[11], code=r[22];
  need(ref<6 && code>0 && code!==6 && code<12 && (ref>2 ? code===6+ref : code<9));
  const booking=e[7]===-128 ? null : {slot:e[7],measured:e[3],returned:e[4]};
  if (booking) need(booking.slot>=0 && booking.slot<3 && e[booking.slot]===booking.returned);
  if (code===1) need(booking && booking.slot===r[23] && (ref===1 || ref===2));
  return {key,initial:v[0],terminal:v[1],initial_charge:e[5],terminal_charge:e[6],records,
    reference:custody[ref],appointment:appointments[code],booking,
    replayed_visits:prediction.records.length};
}

export async function readOwner(data,key,table) {
  need(Number.isSafeInteger(key) && key>=0 && key<2**32 && ring(key)<=13952,
       'Use the native key of a receiver in the reporting core.');
  const file=data.material;
  const i=await findOwner(key,table,file['keys.u64']);
  const [mask,row,v,e]=await Promise.all([['core-mask.u8',1],['rows.u8',48],['visits.u8',12],['electric.i8',8]]
    .map(([name,size])=>bytes(file[name],size*i,size)));
  need(new Uint8Array(mask)[0]===1,'Outside the reporting core.');
  return {...decodeOwner(key,row,v,e),index:i};
}

export function mountOwner(host,data) {
  host.innerHTML='<details><summary>Inspect a receiver and its terminal detector</summary>'+
    '<p>Read a receiver’s three contacts and the result of its request for a detector appointment. The detector uses a separate copy. Charges and transfers are in thirds.</p>'+
    '<form class="v5-strip v5-toolbar"><label>Native key<input type="number" min="0" max="4294967295" required value="' + centre +
    '"></label><button type="submit" class="v5-primary">Read receiver</button></form><div aria-live="polite"></div></details>';
  const form=host.querySelector('form'), result=host.querySelector('[aria-live]');
  let table;
  form.onsubmit=async ev=>{
    ev.preventDefault();
    result.textContent='Checking the key and reconstructing the visits…';
    const btn=form.querySelector('button');
    btn.disabled=true;
    const key=Number(form.querySelector('input').value);
    try {
      if (!table) {
        const reply=await fetch(new URL('./data/reciprocal_seam_v5/pages.u32',import.meta.url));
        if (!reply.ok) throw Error('Missing key directory.');
        table=await reply.arrayBuffer();
      }
      const t=await readOwner(data,key,table);
      const rows=t.records.map(x=>`<tr><td>${x.slot}</td><td>${x.peer}</td><td>${x.kind}</td><td>${x.depth??"—"}</td><td>${x.flux??"—"}</td></tr>`).join("");
      result.innerHTML=`<p><strong>Receiver ${key}</strong> · ${t.reference}<br>Terminal request · ${t.appointment}<br>Charge from ${t.initial_charge} to ${t.terminal_charge}. `+
        (t.booking?`A booked copy at slot ${t.booking.slot} reads ${t.booking.measured} and returns to ${t.booking.returned}.`:"No booked exchange at this receiver.")+
        `</p><div class="v5-scroll"><table><thead><tr><th>Slot</th><th>Other key</th><th>Visit</th><th>Depth</th><th>Transfer</th></tr></thead><tbody>${rows}</tbody></table></div>`+
        `<p class="v5-match">Material readings agree with a replay of ${t.replayed_visits} visits. Depth orders dependencies.</p>`;
    } catch(err) { result.textContent=err.message; table=null; }
    finally { btn.disabled=false; }
  };
}
