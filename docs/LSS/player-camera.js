import {sha256} from './digest.js';
import {release} from './electric-archive.js';
import {screenPoint} from './replay-data.js';
import {placeSlice} from './sphere-geometry.js';
import {wholeSpherePorts,placeWholeSphere} from './whole-sphere.js';
import {loadMaterialPortChart} from './material-ports.js';
import {generateNativeSlice} from './native-slice.js';
import {discoveryAssets,selectCut} from './discovery-source.js';

const transpose=w=>(w&240)|((w&3)<<2)|((w>>2)&3);
const pins=new Map();
const missing=-128,calibrated=new Set([0,1,-3]);
// A camera packet restates release rows of one cut. The decoder accepts what the producer of the release
// writes and nothing else. Each relation below has its own refusal, and tools/verify-player-cameras.mjs disables
// each refusal in turn to show that an altered packet then passes.
//  - Both ends of a gateway hold transposed receipts, one rank and opposite readings.
//  - An abstained gateway has rank zero and no reading. A served gateway has a reading and a rank of its own.
//  - A quiet service moves no charge and never joins a double and a vacancy.
//  - A strict write joins a double and a vacancy, happens at most once per owner and moves three thirds of e
//    from the double or none.
//  - A load word holds 0, 1 or 2. An owner with a double word starts at charge −e, one with a vacancy word at 0.
//  - Both charges of every owner are read and take calibrated values, and their difference is the sum of the readings.
//  - With a port chart, the three port labels of every owner are the chart's.
export function decodeCamera(packet,{ports}={}) {
  if(packet.release!==release || (packet.run!=='level2'&&!/^level202-r[1-9][0-9]*$/.test(packet.run)))throw Error('Unexpected camera source.');
  const data=new Map(packet.nodes.map(row=>[row[0],row]));
  if(data.size!==packet.nodes.length)throw Error('A camera owner has two rows.');
  if(!data.has(packet.center))throw Error('The camera centre has no row.');
  const addressBase=BigInt(packet.key_offset_base),board=packet.run==='level2'?'l2':'l202';
  const cells=[],gateways=[];
  for(const row of data.values()){
    const [offset,ring,index,mouths,peers,reverse,words,ranks,electric,arrival]=row;
    if(new Set(mouths).size!==3 || mouths.some(p=>!Number.isInteger(p)||p<0||p>=12))throw Error('Invalid material ports at '+offset);
    if(ports){
      const chart=ports(offset);
      if(!chart||mouths.some((p,s)=>p!==chart[s]))throw Error('Material ports differ from the port chart at '+offset);
    }
    const [initial,settled,booked]=electric.slice(5),home=arrival?.[2];
    if(electric.length!==8 || !calibrated.has(initial) || !calibrated.has(settled))throw Error('Invalid charge reading at '+offset);
    if(home!=null&&(![0,1,2].includes(home)||home!==1&&initial!==(home?-3:0)))throw Error('Home load and charge disagree at '+offset);
    if(booked===missing ? electric[3]!==missing||electric[4]!==missing
      : ![0,1,2].includes(booked)||electric[booked]===missing||electric[3]===missing||electric[4]!==electric[booked])
      throw Error('Invalid booked transfer at '+offset);
    let strict=0;
    const served=new Set();
    const geometric=wholeSpherePorts(board,addressBase+BigInt(offset));
    const neighbors=peers.map((other,s)=>{
      const back=reverse[s],peer=data.get(other);
      const actual=BigInt(geometric[s].offset)-addressBase;
      if((back!==255&&geometric[s].reverse_slot!==back) || (other==null?data.has(Number(actual)):actual!==BigInt(other)))
        throw Error('Native geometry disagrees at '+offset+'/'+s);
      if(other==null ? board==='l2' : !peer)throw Error('Missing peer row at '+offset+'/'+s);
      const status=words[s]>>4,own=words[s]&3,far=(words[s]>>2)&3,flux=electric[s],engaged=status!==3;
      if(status===2||status>3)throw Error('Unknown service status at '+offset+'/'+s);
      if(own>2||far>2 || own===2&&initial!==-3 || own===0&&initial!==0)throw Error('Invalid load word at '+offset+'/'+s);
      if(engaged ? flux===missing||!Number.isInteger(ranks[s])||ranks[s]<1 : flux!==missing||ranks[s]!==0)
        throw Error('Invalid service receipt at '+offset+'/'+s);
      if(engaged){
        if(served.has(ranks[s]))throw Error('Two services of one owner share a rank at '+offset+'/'+s);
        served.add(ranks[s]);
      }
      const extremes=own===2&&far===0||own===0&&far===2;
      if(status===0&&(flux!==0||extremes))throw Error('Invalid quiet service at '+offset+'/'+s);
      if(status===1){
        if(++strict>1)throw Error('Two strict services at '+offset);
        if(!extremes || (home!=null&&home!==own) || !(own===2?flux===3||flux===0:flux===0||flux===-3))throw Error('Invalid strict service at '+offset+'/'+s);
      }
      if(peer){
        if(peer[4][back]!==offset || peer[5][back]!==s || peer[6][back]!==transpose(words[s]) || peer[7][back]!==ranks[s])
          throw Error('Disagreeing service receipts at '+offset+'/'+s);
        const opposite=peer[8][back];
        if((flux===missing)!==(opposite===missing) || (flux!==missing&&flux!==-opposite))
          throw Error('Disagreeing electric comparison at '+offset+'/'+s);
        if((booked===s)!==(peer[8][7]===back) || booked===s && (electric[3]!==-peer[8][3] || electric[4]!==-peer[8][4] || electric[3]!==flux+peer[8][6]-settled))
          throw Error('Disagreeing booked transfer at '+offset+'/'+s);
        if(offset<other)gateways.push({a:offset,b:other,slot_a:s,slot_b:back,port_a:mouths[s],port_b:peer[3][back],
          rank:engaged?ranks[s]:null,receipts:[words[s],peer[6][back]],strict:status===1,
          outward:flux===missing?null:flux,archiveRows:[index,peer[2]]});
      }
      return {slot:s,offset:Number(actual),reverse_slot:back,verified:!!peer,enrolled:engaged,
        service_rank:engaged?ranks[s]:null,service_receipt:words[s]};
    });
    if(settled-initial!==electric.slice(0,3).reduce((sum,f)=>sum+(f===missing?0:f),0))
      throw Error('Invalid primary charge budget at '+offset);
    cells.push({...board==='l2'?{}:screenPoint(board,offset),offset,ring,mouths,neighbors,archiveRow:index,electric,arrival,
      address:(addressBase+BigInt(offset)).toString(),initial_load:home??null});
  }
  const center=packet.center,geometry=board==='l2'?placeWholeSphere(board,center,cells):placeSlice(board,center,cells);
  return {board,run:packet.run,release:packet.release,addressBase:packet.key_offset_base,center,cells,gateways,geometry};
}

export async function loadCamera(name,{base,signal,fetcher=fetch}){
  if(!['journal','face','row9','birth-level2'].includes(name))throw Error('Unknown registered camera.');
  const manifestURL=new URL('player-electric/manifest.json',base);
  let manifest=pins.get(manifestURL.href);
  if(!manifest){
    const response=await fetcher(manifestURL,{signal});if(!response.ok)throw Error('Camera register unavailable.');
    manifest=await response.json();pins.set(manifestURL.href,manifest);
  }
  if(manifest.release!==release)throw Error('Camera register release mismatch.');
  const response=await fetcher(new URL('player-electric/'+name+'.json',base),{signal});
  if(!response.ok)throw Error('Native camera file unavailable.');
  const bytes=await response.arrayBuffer();
  const sum=Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(sum!==manifest.cameras[name].sha256)throw Error('Camera file differs from its release receipt.');
  const camera=decodeCamera(JSON.parse(new TextDecoder().decode(bytes)));
  camera.cameraSha256=sum;
  if(name==='journal')camera.aperture=new Set(manifest.central_aperture);
  return camera;
}

export function fitCamera(wide,radius=6) {
  const cells=wide.cells.filter(c=>radius===6&&wide.aperture?wide.aperture.has(c.offset):c.ring<=radius),inside=new Set(cells.map(c=>c.offset));
  return {...wide,cells,gateways:wide.gateways.filter(g=>inside.has(g.a)&&inside.has(g.b))};
}

export async function catalogueCamera(params,{base,signal}) {
  const board=params.get('board')??'l202';
  const component=params.get('id'),station=params.get('station')??params.get('source');
  const current=board==='l202';
  const run=current?selectCut(params):undefined;
  const source=current?discoveryAssets(board,params.get('dataBase'),run):base;
  const patch=await generateNativeSlice({board,run,component_id:component??undefined,
    station_offset:component==null?station:undefined,radius:10,budget:2048},{base:source,signal});
  const chart=current?c=>c.mouths:await loadMaterialPortChart(board,{base:source,signal});
  const cells=patch.nodes.map(c=>({...c,mouths:chart(c)}));
  const byId=new Map(cells.map(c=>[c.offset,c]));
  const gateways=[];
  for(const cell of cells)for(const p of cell.neighbors){
    const peer=byId.get(p.offset);
    if(!peer||cell.offset>=peer.offset)continue;
    const reverse=peer.neighbors[p.reverse_slot];
    if(!p.verified || !reverse?.verified || reverse.offset!==cell.offset || reverse.reverse_slot!==p.slot)
      throw Error('Catalogue wiring disagrees at '+cell.offset);
    gateways.push({a:cell.offset,b:peer.offset,slot_a:p.slot,slot_b:p.reverse_slot,port_a:cell.mouths[p.slot],port_b:peer.mouths[p.reverse_slot]});
  }
  return {board,center:patch.center,cells,geometry:patch.geometry,gateways};
}

// First receipts of the centre, version by version. An origin first arrives at the version equal to its
// enrolled distance. The cut holds every origin of a version only while no enrolled route has left it, so the
// replay ends at the first receipt version of the nearest owner with an enrolled gateway leading outside the cut.
export function arrivals(camera){
  const inside=new Set(camera.cells.map(c=>c.offset)),reported=camera.cells.filter(c=>c.arrival);
  const open=reported.filter(c=>c.neighbors.some(p=>p.enrolled&&!inside.has(p.offset)));
  const last=Math.min(...reported.map(c=>c.arrival[0]).sort((a,b)=>b-a).slice(0,1),...open.map(c=>c.arrival[0]));
  const complete=reported.filter(c=>c.arrival[0]<=last);
  const batches=Array.from({length:last+1},()=>[]);
  for(const cell of complete)batches[cell.arrival[0]].push(cell);
  let total=0;const shells=[];
  const native=[],central=[];
  for(const [version,batch] of batches.entries()){
    const loads=[0,0,0];for(const cell of batch)loads[cell.arrival[2]]++;
    total+=batch.length;
    if(batch.length)shells.push({version,radius:version/Math.max(1,last),count:batch.length,loads});
    const reading='+'+batch.length+(batch.length===1?' report':' reports')+' · '+total+' / '+complete.length+' received';
    const label='Journal '+version;
    native.push({version,label,reading,activeOffsets:batch.map(c=>c.offset),events:[]});
    central.push({label,reading,shells:[...shells],count:total,centralPulse:batch.length,loads});
  }
  return {native,central,last,label:'Receipt shells',description:'Shell radius represents first receipt version. Shell texture counts reported origins. The replay ends at version '+last+', the last one for which this cut holds every origin. The journal supplies neither physical range nor bearing.'};
}

// The loads that both ends of a served gateway recorded when they compared them, and what the service did.
// The first receipt is the word of owner a: its own load in the low two bits, the load of b above them.
// A strict service joins a double and a vacancy, which then read one each. A quiet one keeps both loads.
export function comparison(gate){
  const word=gate.receipts[0],loads=[word&3,(word>>2)&3],difference=Math.abs(loads[0]-loads[1]);
  return {loads,difference,strict:gate.strict,after:gate.strict?[1,1]:loads,kept:gate.strict?0:difference,
    from:gate.strict?(loads[0]===2?gate.a:gate.b):null,to:gate.strict?(loads[0]===2?gate.b:gate.a):null};
}
const shown=loads=>[...loads].sort((x,y)=>y-x).join(' | ');
export function comparisonReading(c){
  if(c.strict)return 'Loads '+shown(c.loads)+' → 1 | 1: a double meets a vacancy and is repaired.';
  if(c.difference)return 'Loads '+shown(c.loads)+': one apart. Nothing moves and the mismatch remains.';
  return 'Loads '+shown(c.loads)+': they match.';
}

// A close-up cut shows each served gateway on its own stage, so a viewer can follow every comparison. The
// services of one rank are unordered among themselves; the stages list them outward from the centre, which is a
// display order. A wide cut holds thousands of services per rank and keeps one stage per rank.
export function repairs(camera,{individual}={}){
  const served=camera.gateways.filter(g=>g.rank!=null);
  const batches=new Map();
  for(const gate of served){if(!batches.has(gate.rank))batches.set(gate.rank,[]);batches.get(gate.rank).push(gate);}
  const ranks=[0,...[...batches.keys()].filter(r=>r>0).sort((a,b)=>a-b)];
  const native=[],central=[],seen=new Set(),tracks=[];
  const contacts=new Map();
  for(const g of served)for(const end of [g.a,g.b]){if(!contacts.has(end))contacts.set(end,[]);contacts.get(end).push(g);}
  for(const birth of served.filter(g=>g.strict)){
    const later=[...new Set([...contacts.get(birth.a),...contacts.get(birth.b)])].filter(g=>g.rank>birth.rank);
    tracks.push({birth,contacts:later});
  }
  const split=individual??served.length<=600;
  const byOffset=new Map(camera.cells.map(c=>[c.offset,c])),home=byOffset.get(camera.center)?.tangent;
  const away=gate=>{
    const a=byOffset.get(gate.a)?.tangent,b=byOffset.get(gate.b)?.tangent;
    return a&&b&&home?Math.hypot((a[0]+b[0])/2-home[0],(a[1]+b[1])/2-home[1]):0;
  };
  const sequence=[];
  // Each owner names its own strict service, also one whose peer lies outside the cut. One inside the cut has
  // its own stage; one across the edge of the cut counts from the next rank.
  const repairRank=new Map(),repairStep=new Map(),serviceStep=new Map();
  for(const cell of camera.cells){
    const own=cell.neighbors?.find(n=>n.enrolled&&n.service_receipt>>4===1);
    if(own)repairRank.set(cell.offset,own.service_rank);
  }
  if(split)for(const rank of ranks)for(const gate of [...(batches.get(rank)??[])].map(g=>[away(g),g]).sort((x,y)=>x[0]-y[0]||x[1].a-y[1].a||x[1].b-y[1].b).map(x=>x[1]))sequence.push(gate);
  for(const [i,gate] of sequence.entries()){
    serviceStep.set(gate,i+1);
    if(gate.strict)for(const end of [gate.a,gate.b])repairStep.set(end,i+1);
  }
  const repairedBy=(offset,step,rank)=>repairStep.has(offset)?repairStep.get(offset)<=step:(repairRank.get(offset)??Infinity)<rank;
  // A mismatch remains while both ends hold the loads they compared.
  const remaining=(step,rank)=>sequence.slice(0,step).filter(g=>!g.strict&&comparison(g).difference===1&&
    !repairedBy(g.a,step,rank)&&!repairedBy(g.b,step,rank)).length;
  let repaired=0;
  const centralFrame=(label,gate,rank)=>{
    let localReceipt,reading='No new central gateway comparison';
    if(gate){
      const i=gate.a===camera.center?0:1,slot=i?gate.slot_b:gate.slot_a;
      localReceipt={slot,rank,localWord:gate.receipts[i],peerWord:gate.receipts[1-i],peer:i?gate.a:gate.b};
      seen.add(slot);reading='Slot '+slot+' · outward change '+(gate.outward==null?'unread':(i?-1:1)*gate.outward+' thirds of e');
    }
    return {label,reading:rank?reading:'Before the first service',localReceipt,central:!!gate,centralPulse:gate?1:0,
      slotRegister:[0,1,2].map(slot=>({slot,acquired:seen.has(slot),fresh:localReceipt?.slot===slot}))};
  };
  for(const rank of ranks) {
    const events=batches.get(rank)??[];
    const strict=events.filter(e=>e.strict).length;
    if(!rank){
      // The replay opens on the home loads: the doubles and vacancies that a strict service can join.
      const known=camera.cells.filter(c=>c.initial_load!=null),open=known.filter(c=>c.initial_load!==1);
      native.push({rank,label:'Home loads',events,activeOffsets:open.map(c=>c.offset),
        reading:open.filter(c=>c.initial_load===2).length+' doubles · '+open.filter(c=>c.initial_load===0).length+' vacancies among '+known.length+' home loads, before the first service'});
      central.push(centralFrame('Home loads',null,rank));
      continue;
    }
    const centralGate=events.find(g=>g.a===camera.center||g.b===camera.center);
    if(!split){
      native.push({rank,label:'Service '+rank,reading:strict+' strict · '+(events.length-strict)+' quiet',events});
      central.push(centralFrame('Service '+rank,centralGate,rank));
      continue;
    }
    const order=sequence.filter(g=>g.rank===rank);
    for(const [j,gate] of order.entries()){
      const c=comparison(gate),step=serviceStep.get(gate),kept=remaining(step,rank);
      if(c.strict)repaired++;
      const label='Service '+rank+' · '+(j+1)+' of '+order.length;
      native.push({rank,step,label,events:[gate],comparison:c,
        reading:comparisonReading(c)+' '+repaired+(repaired===1?' repair':' repairs')+' so far, '+kept+(kept===1?' seam keeps':' seams keep')+' a mismatch.'});
      central.push(centralFrame(label,gate===centralGate?gate:null,rank));
    }
  }
  for(const track of tracks)track.step=serviceStep.get(track.birth);
  return {native,central,sequence:split?sequence:null,serviceStep,repairStep,repairRank,
    label:'Central gateway receipts',description:'Both ends authenticate each load comparison and signed electric reading. Local service ranks order the agreements.',tracks};
}
