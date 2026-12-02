// These receipts belong to a commissioned exclusion gas or two-charge plasma
// on the archived gateway graph. A sweep contains several proposals. The
// meters resolve the number in each direction, without assigning stock IDs.
import {sha256} from './digest.js';

const manifestPin='9de42cf023d9af7569359a0e28395850fc45352cb805551bb05a472ed4e11b6a';
const expandedLedgerPin='4c24726621d77deecdee14d29bb8f947a36f9993ba64a4fba8168bdbe409fce6';
const registrations=new Map();
const format=new Intl.NumberFormat('en-US',{maximumFractionDigits:3});

async function readBytes(url,signal) {
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('Could not load the registered gas apparatus ('+response.status+').');
  return new Uint8Array(await response.arrayBuffer());
}
async function verify(bytes,pin) {
  const digest=Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(digest!==pin)throw Error('Gas replay input differs from its registered release.');
  return bytes;
}
async function register(base,signal) {
  const key=base.href;
  if(registrations.has(key))return registrations.get(key);
  const bytes=await verify(await readBytes(new URL('dynamics-campaign.json',base),signal),manifestPin);
  const release=JSON.parse(new TextDecoder().decode(bytes));
  let ledger=await readBytes(new URL(release.ledger.file,base),signal);
  if(ledger[0]===31&&ledger[1]===139){
    await verify(ledger,release.ledger.sha256);
    const unpacked=new Blob([ledger]).stream().pipeThrough(new DecompressionStream('gzip'));
    ledger=new Uint8Array(await new Response(unpacked).arrayBuffer());
  }
  await verify(ledger,expandedLedgerPin);
  const trials=new Map(JSON.parse(new TextDecoder().decode(ledger))
    .filter(r=>r.category==='gas'||r.category==='plasma').map(r=>[r.id,r]));
  const result={release,trials};
  registrations.set(key,result);
  return result;
}

export async function loadGasReplay(experiment,base,signal) {
  const {instrument,runTrial,historyDigest}=await import('./campaign-dynamics-core.js');
  const {release,trials}=await register(base,signal);
  const trial=trials.get(experiment.params.trial);
  if(!trial||trial.board!==experiment.board.toLowerCase())throw Error('The gas trial has a different screen.');
  const booked=release.patches[trial.patch];
  const [material,kernel]=await Promise.all([
    readBytes(new URL(booked.file,base),signal).then(bytes=>verify(bytes,booked.sha256)),
    readBytes(new URL('engine/lss.wasm',import.meta.url),signal).then(bytes=>verify(bytes,release.engineSHA256))
  ]);
  const patch=JSON.parse(new TextDecoder().decode(material));
  const apparatus=await instrument(patch,await WebAssembly.compile(kernel));
  const result=runTrial(apparatus,trial);
  if(await historyDigest(result.frames)!==trial.digest)throw Error('Gas occupations and gateway counts differ from the registered run.');
  signal?.throwIfAborted();
  const signed=trial.category==='plasma',coverage={cellOffsets:apparatus.offsets};
  const frames=result.frames.map((f,index)=>{
    const previous=result.frames[index-1],gateMovements=[];
    const occupied=f.occupied.flatMap((sign,i)=>sign?[[apparatus.offsets[i],signed?sign:1]]:[]);
    let lastBlock=null;
    for(const [i,[a,b]] of patch.edges.entries()){
      const cross=f.crossings[i]-(previous?.crossings[i]??0);
      const net=f.populationFlow[i]-(previous?.populationFlow[i]??0);
      const forward=(cross+net)/2,backward=(cross-net)/2;
      if(!Number.isSafeInteger(forward)||!Number.isSafeInteger(backward)||forward<0||backward<0)
        throw Error('The two gateway transport counters are inconsistent.');
      const gate={a,b,ports:patch.gatewayFacts[i].ports};
      if(cross)gateMovements.push({...gate,forward,backward});
      if(f.lastStatus===1 && f.lastGateway?.includes(a) && f.lastGateway.includes(b))lastBlock=gate;
    }
    const accepted=f.accepted-(previous?.accepted??0),blocked=f.blocked-(previous?.blocked??0);
    if(gateMovements.reduce((n,g)=>n+g.forward+g.backward,0)!==accepted || occupied.length!==trial.pairs*2 ||
       f.lastStatus===1&&!lastBlock)throw Error('Local gas meters disagree with the sweep totals.');
    const heat=f.bathReceived-f.bathSupplied;
    let reading=occupied.length+' occupied · '+accepted+' hops · '+blocked+' blocked this sweep';
    if(signed)reading+=' · net heat to bath '+(heat>0?'+':'')+format.format(heat)+' field units since preparation';
    return {label:f.stage,reading,cellWeights:occupied,coverage,
      stockReadout:{occupied,gateMovements,lastBlock,signed,accepted,blocked,
        fieldEnergy:f.energyOnLinks,bathReceived:f.bathReceived,bathSupplied:f.bathSupplied}};
  });
  return {frames,coverage,label:signed?'Plasma transport':'Gas transport'};
}

export function drawStocks(ctx,nodes,stock) {
  // Links show aggregate measured traffic during this sweep. An amber stop
  // mark is drawn only when the separately recorded last proposal was blocked.
  ctx.save();
  const positions=gate=>[gate.a,gate.b].map((offset,i)=>{
    const node=nodes.get(offset);
    return node?.ports?.[gate.ports[i]]??node?.position;
  });
  for(const gate of stock.gateMovements){
    const [a,b]=positions(gate);
    if(!a||!b)continue;
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    ctx.lineWidth=1.4+Math.min(2,gate.forward+gate.backward)*.45;
    ctx.strokeStyle='#baf9b2';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    if(len<4)continue;
    for(const [count,dir] of [[gate.forward,1],[gate.backward,-1]]){
      if(!count)continue;
      const t=.5+.22*dir,x=a.x+dx*t,y=a.y+dy*t,ux=dir*dx/len,uy=dir*dy/len,h=Math.min(5,len*.24);
      ctx.fillStyle='#e9ffe2';ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x-h*ux+h*.55*uy,y-h*uy-h*.55*ux);
      ctx.lineTo(x-h*ux-h*.55*uy,y-h*uy+h*.55*ux);ctx.closePath();ctx.fill();
    }
  }
  if(stock.lastBlock){
    const [a,b]=positions(stock.lastBlock);
    if(a&&b){
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,x=(a.x+b.x)/2,y=(a.y+b.y)/2,h=Math.min(5,Math.max(2,len*.28));
      ctx.strokeStyle='#edc172';ctx.lineWidth=2.2;ctx.beginPath();
      ctx.moveTo(x-h*dy/len,y+h*dx/len);ctx.lineTo(x+h*dy/len,y-h*dx/len);ctx.stroke();
    }
  }
  for(const [offset,sign] of stock.occupied){
    const node=nodes.get(offset);
    if(!node)continue;
    const {x,y}=node.position,r=Math.max(1.4,Math.min(7,node.projectedRadius*.39));
    ctx.fillStyle=sign<0?'#86e1e0':'#b5f29e';ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
    if(stock.signed && r>=3){
      const d=r*.52;
      ctx.strokeStyle='#083127';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-d,y);ctx.lineTo(x+d,y);
      if(sign>0){ctx.moveTo(x,y-d);ctx.lineTo(x,y+d);}ctx.stroke();
    }
  }
  ctx.restore();
}
