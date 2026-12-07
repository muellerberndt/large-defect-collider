import archive from './data/source-optical-triangle.json' with {type:'json'};
import {ElectricField,rational,showFraction} from './electric-field.js';

const key=(a,b)=>a<b?a+','+b:b+','+a;
const diff=(a,b)=>rational(a.n*b.d-b.n*a.d,a.d*b.d);
const signed=q=>showFraction(q).replace('-','−');
const assert=(ok,why)=>{if(!ok)throw Error(why);};
const tour=ring=>ring.map((a,i)=>[a,ring[(i+1)%ring.length]]);

function prepare(kernel,data,arm,opened=false) {
  const enrolled=new Set(data.sample.map(([u])=>u)), edges=new Map();
  for(const [a,,links] of data.sample) for(const [,b] of links)
    if(enrolled.has(b))edges.set(key(a,b),[a,b]);
  const faces=opened?[...data.faces,data.opened]:data.faces;
  if(opened)for(const [a,b] of tour(data.opened))edges.set(key(a,b),[a,b]);
  const beam=new ElectricField([...edges.values()],faces,arm.flux.map(([a,b,z])=>[a,b,rational(z)]));
  const stocks=new Map([...enrolled].map(u=>[BigInt(u),4]));
  for(const [a,v] of arm.stocks)stocks.set(BigInt(a),v);
  const compare=([a,b])=>beam.compare(kernel,'exchange',stocks,a,b,0);
  for(const edge of data.staging)compare(edge);
  function wind(ring,anchor,spare,sign=1) {
    const before=new Map(stocks), selected=sign>0?ring:ring.toReversed(), ix=selected.indexOf(anchor);
    const route=tour([...selected.slice(ix),...selected.slice(0,ix)]), shoulder=[anchor,spare];
    for(const edge of [...route,shoulder,...route.toReversed(),shoulder])compare(edge);
    assert([...before].every(([a,v])=>stocks.get(a)===v),'A parked stock changed after winding.');
  }
  return {beam,compare,wind};
}

function response(kernel,data,arm,j,loops,wait,opened=false) {
  const signal=prepare(kernel,data,arm,opened),sham=prepare(kernel,data,arm,opened),blank=prepare(kernel,data,arm,opened);
  function send(copy) {
    if(loops)copy.wind(data.sender,1597170328,1597170331);
    else copy.compare(data.heads[0]);
  }
  // The angular control separately triggers each already staged return head.
  // It checks the three directional outputs even when the altered forward route is dark.
  if(!opened){send(signal);send(sham);}
  let arrival=opened?0:undefined,turn,returned,vector;
  for(let t=0;t<=6;t++){
    const z=diff(signal.beam.read(...data.heads[j]),blank.beam.read(...data.heads[j]));
    if(arrival===undefined && z.n)arrival=t;
    if(arrival!==undefined && t===arrival+wait){
      turn=t;
      if(loops){
        const tap=data.heads[j][1],spare=j===1?1597173353:1597173356;
        signal.wind(data.reply[j-1],tap,spare);
      }else signal.compare(data.heads[j]);
    }
    const seen=data.slits.map(p=>diff(signal.beam.read(...p),sham.beam.read(...p)));
    if(vector===undefined&&seen.some(x=>x.n))vector=seen;
    const own=diff(signal.beam.read(...data.heads[0]),sham.beam.read(...data.heads[0]));
    if(returned===undefined && own.n)returned=t;
    signal.beam.step();sham.beam.step();blank.beam.step();
  }
  assert((opened||returned!==undefined)&&vector!==undefined,'The private conditional reply never returned.');
  return {arrival,turn,returned,vector};
}

function localClock(data) {
  const edges=tour(data.clock), field=new ElectricField(edges,[data.clock],edges.map(([a,b])=>[a,b,rational(1)]));
  const scale=field.read(...data.heads[0]);
  let older=rational(1), current=rational(1);
  const marks=new Map(), seq=[];
  for(let n=0;n<=6;n++){
    const reading=field.read(...data.heads[0]), normalized=rational(reading.n*scale.d,reading.d*scale.n);
    assert(showFraction(normalized)===showFraction(current),'The sender phase hand is outside its calibrated mode.');
    const pair=signed(older)+'/'+signed(normalized);
    assert(!marks.has(pair),'The sender phase recurred.');
    marks.set(pair,n);seq.push(pair);
    const after=diff(rational(4n*current.n,3n*current.d),older);
    older=current;current=after;field.step();
  }
  return n=>marks.get(seq[n]);
}
const independent=(u,v)=>u.some((x,i)=>v.some((y,j)=>
  x.n*y.n*u[j].d*v[i].d!==u[j].n*v[i].n*x.d*y.d));

export function sourceOpticalTriangle(kernel,data=archive) {
  const clock=localClock(data);
  let timed;
  for(const arm of data.initial){
    const near=response(kernel,data,arm,1,false,0),far=response(kernel,data,arm,2,false,0);
    const charged=[near,far].map(s=>clock(s.returned));
    const delayed=clock(response(kernel,data,arm,2,false,1).returned);
    const winding=[1,2].map(j=>clock(response(kernel,data,arm,j,true,0).returned));
    const other=[1,2].map(j=>response(kernel,data,arm,j,false,0,true).vector);
    assert(!independent(near.vector,far.vector) && independent(...other),'The direction-control shutter did not discriminate.');
    assert(charged.join()==='4,4'&&winding.join()==='3,3'&&delayed===5,'The gated ranges or wait differ.');
    timed={charged,delayed,winding};
  }
  const [s,n,h]=data.position;
  const distance=(p,q)=>Math.hypot(...p.map((a,i)=>a-q[i]));
  const ratio=distance(s,h)/distance(s,n);
  const bound=(1+4*data.k)*(1+16*data.k/(1+4*data.k));
  return {title:'Test two radar arms on one weighed source',offCut:true,activeOffsets:[],
    description:'At three Level 202 source stations, ready the private contacts with reversible exchanges. Send and answer a material mark, then use closed windings that restore every stock. The clock times both responses. An independently gated aperture distinguishes two reply directions. Interpreting these recorded trips as null rays between the fixed sites of the source chart is an additional hypothesis.',
    rows:[
      ['Sender clock, near / held local return',timed.charged.join(' / ')+' phase landmarks'],
      ['Sender clock, near / held closed winding',timed.winding.join(' / ')+' phase landmarks'],
      ['Held local reply after an extra wait',String(timed.delayed)+' phase landmarks'],
      ['Held / near proper range predicted on the stationary fluid family',(Math.floor(1e6*ratio/bound)/1e6).toFixed(6)+' to '+(Math.ceil(1e6*ratio*bound)/1e6).toFixed(6)],
      ['Distinct first-vector dimensions, intact / added face','1 / 2'],
    ]};
}
