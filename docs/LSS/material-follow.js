/** Follow one measured strict formation through the remaining ordinary gateway services. */
import {wiringWindow} from './wiring-data.js';
import {screenPoint} from './replay-data.js';

export async function followFormation(board,seam,options={}) {
  const source=seam.source_offset??seam.first_offset, partner=seam.partner_offset??seam.second_offset;
  const reportedRank=seam.formation_rank;
  if (![source,partner,reportedRank].every(Number.isSafeInteger)) throw Error('Missing measured formation endpoints or rank.');
  const expected=[seam.first_later_quiet_contacts,seam.second_later_quiet_contacts];
  const {x,y}=screenPoint(board,source);
  const window=await wiringWindow({board,x,y,radius:6},options);
  const stations=new Map(window.nodes.map(n=>[n.offset,n]));
  const kinds=['quiet','strict','reserved','abstained'];
  function read(station,port) {
    const c=port.service_receipt, peer=stations.get(port.offset), back=peer?.neighbors[port.reverse_slot];
    if(c==null||c===255)return null;
    const kind=c>>4, own=c&3, other=(c>>2)&3;
    const reverse=back?.service_receipt;
    const reciprocal=Boolean(port.verified && back?.offset===station.offset && reverse!=null &&
      reverse===((kind<<4)|(own<<2)|other) && back.service_rank===port.service_rank);
    if(back && !reciprocal)throw Error('The two services disagree on their signed receipt or rank.');
    return {rank:port.service_rank,endpoint_offset:station.offset,peer_offset:port.offset,slot:port.slot,
      reverse_slot:port.reverse_slot,endpoint_load:own,peer_load:other,outcome:kinds[kind],receipt:c,
      peer_receipt:reverse??null,reciprocal};
  }
  const forming=[],later=[];
  for(const [offset,peer] of [[source,partner],[partner,source]]){
    const station=stations.get(offset);
    if(!station) continue;
    for(const port of station.neighbors) {
      if(port.offset===peer || (port.service_rank!=null && port.service_rank>reportedRank)){
        const s=read(station,port);
        if(!s)continue;
        if(port.offset===peer) {
          if(s.outcome!=='strict'||s.rank!==reportedRank||Math.abs(s.endpoint_load-s.peer_load)!==2)
            throw Error('Native service differs from the tagged formation.');
          forming.push(s);
        }else{
          if(s.outcome!=='quiet'||s.endpoint_load!==1)throw Error('Unexpected later service at a formed endpoint.');
          later.push(s);
        }
      }
    }
  }
  later.sort((a,b)=>a.rank-b.rank||a.endpoint_offset-b.endpoint_offset);
  const sign=seam.seam_sign;
  if(forming.length===2 && forming[0].endpoint_load!==1+sign)throw Error('Forming orientation differs from the signed catalogue.');
  const counts=[source,partner].map(s=>later.filter(c=>c.endpoint_offset===s).length);
  const exact=expected.every(n=>Number.isSafeInteger(n));
  if(forming.length===2 && exact && counts.some((v,i)=>v!==expected[i]))throw Error('Later services differ from the independently reconstructed catalogue.');
  const routePort=stations.get(source)?.neighbors.find(p=>p.offset===seam.receiver_offset && p.verified);
  const route=routePort?{source_slot:routePort.slot,receiver_slot:routePort.reverse_slot}:null;
  return {formation:{rank:reportedRank,source_offset:source,partner_offset:partner,slots:forming.map(s=>s.slot),
    loads_before:forming.length===2?forming.map(s=>s.endpoint_load):null,loads_after:forming.length===2?[1,1]:null,
    receipts:forming.map(s=>s.receipt),endpoint_records:forming,reciprocal:forming.length===2&&forming.every(s=>s.reciprocal)},
    later,route,coverage:forming.length===2&&later.every(s=>s.reciprocal)?'complete':'partial',expected_endpoint_readings:exact?expected:null};
}
