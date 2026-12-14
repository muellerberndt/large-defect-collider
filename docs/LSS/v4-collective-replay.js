// A group of linked repairs in the v4 player (?replay=collective&group=<id>). The camera holds the member homes
// and every native observer within two gateways of them. All of them are read from the public archive of run
// level202-r13952, and the camera decoder checks every reciprocal relation against the native geometry and the
// material port chart. The stages replay the services of the group's own contacts in the order of their native
// ranks and end on the observers outside the group. A rank orders services; it is no time on any observer's clock.
import {decodeCamera,repairs} from './player-camera.js';
import {loadMaterialPortChart} from './material-ports.js';
import {read,total,run} from './v4-archive.js';
import {loadCollective,loadPatterns,groupOfHome,verifyGroup,charge,tally} from './v4-collective.js';

const release='20261203-electric-seams-v1';
// The native address of offset 0 of the cut, as in player/journal.json of the same run.
export const keyOffsetBase='56601947985446557142046047589214066294664252941931586740751162929564500292164119447400570899889168912278343529355951472640';
export const radius=2;
const catalogue=new URL('../v4/catalogue.html',import.meta.url).href;
const data=new URL('./data/reciprocal_seam_v4/',import.meta.url).href;
const fmt=(n)=>n.toLocaleString('en-US');
const scope='A service rank orders the services of the settlement. It is no time on any observer’s clock, and the stages supply no elapsed time.';

async function pool(items,limit,fn){
  const out=new Array(items.length);let next=0;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(next<items.length){const k=next++;out[k]=await fn(items[k]);}
  }));
  return out;
}

// The camera packet of the decoder: one row per observer with its address, gateway ring, archive row, material
// ports, peers inside the camera, reverse slots, load words, ranks, electric readings and no journal arrival.
export function cameraPacket(records,ring,center){
  const nodes=[...ring.keys()].map((row)=>{
    const h=records.get(row),b=h.contacts.find((x)=>x.booking);
    const electric=[...h.contacts.map((x)=>x.primary??-128),b?b.booking[0]:-128,b?b.booking[1]:-128,h.charges[0],h.charges[1],b?b.slot:-128];
    return [h.offset,ring.get(row),row,h.contacts.map((x)=>x.port),h.contacts.map((x)=>ring.has(x.peer)?records.get(x.peer).offset:null),
      h.contacts.map((x)=>x.back),h.contacts.map((x)=>(x.status<<4)|(x.loads[1]<<2)|x.loads[0]),h.contacts.map((x)=>x.rank),electric,null];
  });
  return {release,run,center,key_offset_base:keyOffsetBase,columns:10,radius,nodes};
}

export async function collectiveReplay(query,{signal}={}){
  const c=await loadCollective();
  const id=query.get('group')??String(c.topologies[0].representative.group);
  if(!/^\d{1,11}$/.test(id))throw Error('A group id is a whole number.');
  const g=await groupOfHome(c,Math.floor(Number(id)/3));
  if(!g||g.id!==Number(id))throw Error('No group of three or more repairs has the id '+id+'.');
  const t=c.topologies.find((x)=>x.id===g.topology),q=(await loadPatterns(c)).get(t.id)[g.pattern-1];
  const shape=c.shapes.find((s)=>s.id===t.shape);
  const v=await verifyGroup(t,q,g,signal);
  if(signal?.aborted)return null;
  // Every observer within the radius of a member, breadth first over the native contacts.
  const records=new Map([...v.homes,...v.neighbours.values()].map((h)=>[h.row,h]));
  const ring=new Map(v.homes.map((h)=>[h.row,0]));
  let frontier=v.homes.map((h)=>h.row);
  for(let d=1;d<=radius;d++){
    const next=[];
    for(const r of frontier)for(const x of records.get(r).contacts)if(x.peer<total&&!ring.has(x.peer)){ring.set(x.peer,d);next.push(x.peer);}
    const got=await pool(next.filter((r)=>!records.has(r)),12,(r)=>read(r,signal));
    if(signal?.aborted)return null;
    for(const h of got)records.set(h.row,h);
    frontier=next;
  }
  const chart=await loadMaterialPortChart('l202',{signal});
  const camera=decodeCamera(cameraPacket(records,ring,g.offset),{ports:chart.rule});
  // The load before settlement is each home's own record. No journal arrival is claimed.
  for(const cell of camera.cells)cell.initial_load=records.get(cell.archiveRow).home;
  const members=v.homes.map((h)=>h.offset),inside=new Set(members);
  const own=camera.gateways.filter((x)=>inside.has(x.a)&&inside.has(x.b)&&x.rank!=null);
  if(own.length!==g.repairs+g.bridges||own.filter((x)=>x.strict).length!==g.repairs)throw Error('The camera and the group index disagree.');
  const r=repairs({...camera,gateways:own},{individual:true});
  const home=new Map(v.homes.map((h,i)=>[h.offset,i+1]));
  const outward=[...new Set(v.outward.flat().filter((x)=>x.row<total).map((x)=>records.get(x.row).offset))];
  const doubles=v.homes.filter((h)=>h.home===2).length;
  // The first stage shows the loads of the group's own homes. The camera holds the loads of its neighbours too.
  for(const f of r.native)if(f.rank===0){
    f.activeOffsets=members;
    f.reading=doubles+' doubles · '+(2*g.repairs-doubles)+' vacancies among the '+2*g.repairs+' member homes, before the first service';
  }
  let done=0;
  const study=[];
  study.push({title:'Group '+fmt(g.id),phase:'Collective preparation',caption:'The members of the group on the settled slice.',
    rows:[['Topology','T'+t.id+' · '+shape.name],['Strict repairs',String(g.repairs)],['Bridges',String(g.bridges)],['Pattern',q.id+' of '+fmt(t.patterns)],
      ['Groups with this topology',fmt(t.count)],['Neighbourhood charge',charge(g.charge)]]});
  for(const f of r.native){
    if(!f.events.length){
      study.push({title:f.label,phase:'Primary repair',caption:f.reading,rows:[['Doubles among the members',String(doubles)],['Vacancies among the members',String(2*g.repairs-doubles)]]});
      continue;
    }
    const gate=f.events[0];
    if(gate.strict)done++;
    study.push({title:f.label,phase:'Primary repair',caption:f.reading,rows:[['Service rank',fmt(gate.rank)],
      ['Contact','home '+home.get(gate.a)+' slot '+gate.slot_a+' – home '+home.get(gate.b)+' slot '+gate.slot_b],
      ['Kind',gate.strict?'strict repair':'bridge: enrolled quiet contact'],['Repairs of the group so far',done+' of '+g.repairs]]});
  }
  study.push({title:'Outward observers',phase:'Observer measurements',caption:'The observers outside the group that share a native contact with a member.',
    rows:[['Distinct outward observers',fmt(g.observers)],['Vacant',tally(g.vacant)],['Held singles',tally(g.held)],['Outward contacts that abstained',tally(g.abstained)],
      ['Members with a booked comparison across the boundary',fmt(g.booked)],['Neighbourhood charge',charge(g.charge)]]});
  const last=Math.max(...own.map((x)=>x.rank));
  const frames=[
    {rank:0,step:0,label:'Group '+fmt(g.id),reading:g.repairs+' strict repairs and '+g.bridges+' bridges · '+shape.name,activeOffsets:members,events:[]},
    ...r.native,
    {rank:last+1,step:r.sequence.length,label:'Outward observers',reading:fmt(g.observers)+' observers outside the group share a contact with a member',activeOffsets:outward,events:[]},
  ];
  const entry=catalogue+'#collective/'+t.id+'/'+q.id+'/'+(g.position-q.start+1);
  return {
    screen:{...camera,frames,kind:'services',serviceSequence:r.sequence,serviceStep:r.serviceStep,repairStep:r.repairStep,repairRank:r.repairRank},
    volume:{label:'No volume reading',empty:true,frames:[{label:'',reading:'',marks:[]}],
      description:'One group and its neighbours give observer 0 no records from which to reconstruct a spatial effective description. Such a description needs the records of many observers. The settled journals of the large spheres and of the Level 202 slice show them.'},
    study:{status:'Level 202 slice · run '+run+' · group '+fmt(g.id),scope,frames:study},
    context:{title:'Group '+fmt(g.id)+' · '+shape.name,
      text:'Enrolled quiet contacts join '+g.repairs+' strict repairs into one group. Each repair turned a double and a vacancy into two singles. The stages follow the services of the group’s own contacts by native rank and end on the observers outside it. Connection makes the group a candidate for experiments. It shows no binding, persistence or motion.',
      check:'Read from the archive of run '+run+': the '+fmt(camera.cells.length)+' observers within '+radius+' gateways of the members. The camera decoder checks every reciprocal relation, the native geometry and the port chart. Both ends of every repair and bridge agree, and the readings equal the group index.',
      scope,sources:'<a href="'+entry+'">Catalogue entry of topology T'+t.id+'</a> · <a href="'+data+'collective.json">collective.json</a>'},
    receiptURL:data+'collective.json',view:'state',
    meta:fmt(camera.cells.length)+' observers · '+g.repairs+' repairs · '+g.bridges+' bridges',
  };
}
