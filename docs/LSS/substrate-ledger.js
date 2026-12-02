const native=v=>v==null?'unknown':String(v);
export function tracedServices(seam,details,follow) {
  const trace=details?.contacts?.find(c=>c.booked_receiver_offset===seam.receiver_offset &&
    c.forming_pair_offsets.includes(seam.source_offset)&&c.forming_pair_offsets.includes(seam.partner_offset));
  const controls=trace?.ordinary_contacts_after_formation ?? [];
  if(follow && Array.isArray(follow.later)) return follow.later.map(native=>{
    const end=native.endpoint_offset===seam.source_offset?'source':'partner';
    const meter=controls.find(c=>c.end===end&&c.peer===native.peer_offset&&c.rank===native.rank);
    return {end,rank:native.rank,peer:native.peer_offset,incoming_loads:[native.endpoint_load,native.peer_load],
            site_work_and_bond_work_in_gaps_at_return:meter?.site_work_and_bond_work_in_gaps_at_return,
            raw_record:native};
  });
  return trace?.ordinary_contacts_after_formation ?? null;
}
export function selectedPhases(seam,details,follow) {
  if(!seam)return [];
  const events=tracedServices(seam,details,follow);
  const quiet=events?.length?events.map((contact,i)=>({type:'quiet-contact',contact,group:'q'+i})):
    [{type:'quiet-count',group:'quiet'}];
  const phases=[{type:'source-formation',group:'formation'},...quiet];
  const acquired=['third_in_core','original_partner'].includes(seam.disposition);
  if(acquired) {
    // Each marker motion is display interpolation of the declared legs.
    // Leave a separate, fully stopped receiving and returning frame.
    phases.push({type:'terminal',fraction:.25,group:'delivery'},
                {type:'terminal',fraction:.5,group:'delivery'},
                {type:'terminal',fraction:.75,group:'return'},
                {type:'terminal',fraction:1,group:'return'});
  } else {
    phases.push({type:'unacquired',group:'delivery'});
  }
  return phases;
}
function pointer(code) {
  return Number.isInteger(code)&&code!==255?{self:code&3,peer:(code>>2)&3,action:code>>4,byte:code}:null;
}
function port(wiring,a,b) {
  return wiring?.byOffset.get(a)?.neighbors.find(p=>p.offset===b && p.verified);
}
const portText=(a,pa,b,pb)=>a+(pa==null?'':' [port '+pa+']')+' ↔ '+b+(pb==null?'':' [port '+pb+']');
function joined(phrases){return phrases.filter(Boolean).join(' · ');}
export function rowsFor(seam,details,wiring,follow) {
  if(!seam)return [];
  const a=seam.source_offset,b=seam.partner_offset,r=seam.receiver_offset;
  const data=details?.deliveries.find(d=>d.source_offset===a&&d.partner_offset===b);
  const signed=details?.seams.find(s=>(s.first_offset===a&&s.second_offset===b)||(s.first_offset===b&&s.second_offset===a));
  const pa=port(wiring,a,b),pb=port(wiring,b,a),ra=pointer(pa?.service_receipt),rb=pointer(pb?.service_receipt);
  const ap=pa?.slot??follow?.formation?.slots?.[0]??(signed?(signed.first_offset===a?signed.first_slot:signed.second_slot):null);
  const bp=pb?.slot??follow?.formation?.slots?.[1]??(signed?(signed.first_offset===b?signed.first_slot:signed.second_slot):null);
  const rows=[{key:'formation',title:'Formation',stations:portText(a,ap,b,bp),reading:joined([
    'Local service rank '+native(seam.formation_rank),
    ra&&rb?'incoming loads '+ra.self+' / '+rb.self+' (reciprocal bytes '+ra.byte+' / '+rb.byte+')':
      follow?.formation?.loads_before?joined(['incoming loads '+follow.formation.loads_before.join(' / '),
        follow.formation.reciprocal?'reciprocal bytes '+follow.formation.receipts.join(' / '):null]):'strict repair',
    follow?.formation?.loads_after?'outgoing loads '+follow.formation.loads_after.join(' / '):'settled weak halves 1 / 1',
    seam.seam_sign==null?'':'signed increment '+seam.seam_sign
  ])}];
  const contacts=tracedServices(seam,details,follow);
  if(contacts?.length){
    contacts.forEach((c,i)=>{
      const owner=c.end==='source'?a:b,peer=c.peer,pa=port(wiring,owner,peer),pb=port(wiring,peer,owner);
      const reading=joined(['Local rank '+c.rank,'incoming loads '+c.incoming_loads.join(' / '),
        c.end==='source'&&peer===r?'ordinary service with the eventual booked receiver':null,
        c.raw_record?.reciprocal?'reciprocal receipt bytes '+c.raw_record.receipt+' / '+c.raw_record.peer_receipt:
        pa?.service_receipt!=null&&pb?.service_receipt!=null?'reciprocal bytes '+pa.service_receipt+' / '+pb.service_receipt:null,
        c.site_work_and_bond_work_in_gaps_at_return?'matched meter site / bond work '+c.site_work_and_bond_work_in_gaps_at_return.join(' / ')+' gaps':null]);
      rows.push({key:'q'+i,title:'Quiet contact · '+c.end,stations:portText(owner,c.raw_record?.slot??pa?.slot,peer,c.raw_record?.reverse_slot??pb?.slot),reading});
    });
  } else {
    const counts=[seam.first_later_quiet_contacts,seam.second_later_quiet_contacts];
    rows.push({key:'quiet',title:'Ordinary contacts',stations:'Source '+a+' · partner '+b,
      reading:follow?.coverage==='complete'&&follow.later.length===0?'Both endpoints have zero later ordinary services in the archived primary batch.':
        counts.every(Number.isFinite)?'Later quiet endpoint readings '+counts.join(' / ')+'. The formation ledger supplies counts at each end.':'Individual service records and endpoint counts are unavailable for this formation.'});
  }
  if(['third_in_core','original_partner'].includes(seam.disposition)) {
    const sourceSlot=data?.source_route_slot??port(wiring,a,r)?.slot;
    const receiverSlot=data?.receiver_slot??port(wiring,r,a)?.slot;
    const code=seam.incoming_byte, copied=Number.isInteger(code)&&code>=16&&code<=19;
    rows.push({key:'delivery',title:'Booked receiver',stations:portText(a,sourceSlot,r,receiverSlot)+(r===b?' · original partner':' · distinct receiver'),
      reading:joined([seam.active_axis?'Active '+seam.active_axis+' raw / corrected '+native(seam.raw_active)+' / '+native(seam.corrected_active):null,
        seam.partner_axis?'original partner '+b+' reads '+seam.partner_axis+' raw / corrected '+native(seam.raw_partner)+' / '+native(seam.corrected_partner):null,
        copied?'receiver copy '+code+' encodes raw / corrected '+((code>>1)&1)+' / '+(code&1):code==null?null:'incoming copy '+code,
        seam.source_star_sum!=null&&seam.receiver_star_sum!=null?'enclosing sums '+seam.source_star_sum+' at source, '+seam.receiver_star_sum+' at receiver':null])});
    rows.push({key:'return',title:'Programmed return',stations:r+' → '+a,reading:
      seam.outbound_clock_steps!=null&&seam.roundtrip_clock_steps!=null?
      'Outbound / roundtrip comparison word counts '+seam.outbound_clock_steps+' / '+seam.roundtrip_clock_steps+'. The animation interpolates between the registered stations.':
      'The booked comparison includes a return leg. The motion between the endpoints is interpolated.'});
  } else {
    const ending={exterior_participant:'Acquisition has an exterior participant; route coverage ends at the reporting boundary.',passive_partner:'This station retained the passive partner. A terminal route is not identified on this row.',unacquired:'The source has no acquired terminal booking in this history.'};
    rows.push({key:'delivery',title:seam.disposition==='unacquired'?'No booking':'Terminal record',stations:r==null?'Source '+a:portText(a,null,r,null),
      reading:ending[seam.disposition]??native(seam.disposition)});
  }
  return rows;
}
export function renderLedger(rows,onSelect) {
  const tbody=document.getElementById('trace-rows');tbody.replaceChildren();
  for(const row of rows) {
    const tr=tbody.insertRow();tr.dataset.key=row.key;
    const heading=document.createElement('th');heading.scope='row';
    const btn=document.createElement('button');btn.className='event-button';btn.textContent=row.title;
    btn.type='button';btn.addEventListener('click',()=>onSelect(row.key));heading.append(btn);
    tr.append(heading);
    tr.insertCell().textContent=row.stations;tr.insertCell().textContent=row.reading;
  }
}
