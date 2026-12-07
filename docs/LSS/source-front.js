import data from './data/source-front.json' with {type:'json'};
import {ElectricField, rational, showFraction} from './electric-field.js';
import {causalSet,enrolledWiring,firstReceipts} from './causal-set.js';

const O = 1597151118, A = 1597151106;
const launch = [O,1597151113], tap = [A,1597150785], switched = [1597150796,1597150790];
const negative = 1597151119, spare = 1597151117;
const key = (a,b) => a<b ? a+','+b : b+','+a;
const invert = (a,b) => rational(a.n*b.d-b.n*a.d, a.d*b.d);
const signed = x => showFraction(x).replace('-','−');
const assert = (value,why) => {if (!value) throw Error(why);};

function wiring(rows) {
  const graph = new Map(rows.map(([u,,ports]) => [u,new Map(ports)]));
  const seams = new Map(), faces = new Map();
  for (const [u,ports] of graph) for (const [s,v] of ports) {
    if (!graph.has(v)) continue;
    seams.set(key(u,v),[u,v]);
    const ring=[], seen=new Set();
    let a=u, slot=s;
    while (graph.has(a) && graph.get(a).has(slot) && !seen.has(a+'/'+slot)) {
      const b=graph.get(a).get(slot);
      if (!graph.has(b)) break;
      const back=[...graph.get(b)].find(([,x])=>x===a)?.[0];
      assert(back!==undefined,'An enrolled seam has no reciprocal port.');
      ring.push(a); seen.add(a+'/'+slot);
      a=b; slot=(back+1)%3;
    }
    if (a===u && slot===s && ring.length) {
      assert(ring.length===5 || ring.length===6,'Malformed material face.');
      const p=ring.indexOf(Math.min(...ring));
      const canonical=[...ring.slice(p),...ring.slice(0,p)];
      faces.set(canonical.join(','),canonical);
    }
  }
  return {graph,edges:[...seams.values()],faces:[...faces.values()]};
}

function prepare(chart) {
  const {graph}=chart, stocks=new Map([...graph.keys()].map(u=>[BigInt(u),4])), flux=new Map();
  stocks.set(BigInt(negative),5);
  for (const u of [launch[1],switched[0],spare]) {
    stocks.set(BigInt(u),1);
    const paths=[[u]], seen=new Set([u]);
    for (let i=0;i<paths.length;i++) {
      const path=paths[i], v=path.at(-1);
      if (v===negative) {
        for(let k=1;k<path.length;k++){
          const [a,b]=path.slice(k-1,k+1), e=key(a,b);
          flux.set(e,(flux.get(e)??0)+(a<b?1:-1));
        }
        break;
      }
      for (const w of graph.get(v).values()) if (graph.has(w) && !seen.has(w)) {
        seen.add(w); paths.push([...path,w]);
      }
    }
    assert(seen.has(negative),'Missing calibrated Gauss path.');
  }
  const initial=[...flux].map(([edge,value])=>[...edge.split(',').map(Number),rational(value)]);
  return {stocks,initial};
}

function trace(kernel,chart,initial,source,times,faces) {
  const field=new ElectricField(chart.edges,faces,initial.initial), stocks=new Map(initial.stocks);
  const compare=(edge)=>field.compare(kernel,'exchange',stocks,...edge,0);
  if(source)compare(switched);
  const out=[];
  for(let n=0;n<=9;n++){
    if(times.includes(n))compare(launch);
    out.push(field.read(...tap));
    field.step();
  }
  return out;
}
function first(trace,threshold=rational(0)){
  return trace.findIndex(x=>(x.n<0n?-x.n:x.n)*threshold.d>x.d*threshold.n);
}

function clockSpan(panel,shots){
  let prior;
  return panel.map(([x,y])=>{
    let angle=Math.atan2(y/shots-1/6,x/shots-1/6);
    if(prior!==undefined){
      angle-=2*Math.PI*Math.round((angle-prior)/(2*Math.PI));
      assert(angle>prior && angle-prior<Math.PI,'Lost the local clock hand.');
    }
    return prior=angle;
  });
}

export function sourceFront(kernel,packet=data) {
  const chart=wiring(packet.sampled), initial=prepare(chart);
  const has=(face,edge)=>face.some((u,i)=>key(u,face[(i+1)%face.length])===key(...edge));
  const shared=chart.faces.filter(f=>has(f,tap)&&has(f,launch));
  assert(shared.length===1,'There must be one enrolled face common to the two private seams.');
  function difference(source,selected,before,when) {
    const base=trace(kernel,chart,initial,source,before,selected);
    return trace(kernel,chart,initial,source,[...before,when],selected).map((v,i)=>invert(v,base[i]));
  }
  const results=[];
  for(const source of [false,true]){
    const one=difference(source,chart.faces,[],0);
    const two=difference(source,chart.faces,[0],7);
    const shut=chart.faces.filter(f=>f!==shared[0]);
    assert([difference(source,shut,[],0),difference(source,shut,[0],7)].every(t=>first(t)===-1),
      'Withdrawing the common face failed to shutter the early responses.');
    results.push({one,two});
  }
  const [a,b]=results;
  assert([a.one,a.two].every((t,j)=>t.every((v,i)=>!invert(v,[b.one,b.two][j][i]).n)),
    'The marked change depends on the background switch.');
  const raw=trace(kernel,chart,initial,true,[],chart.faces);
  const blank=trace(kernel,chart,initial,false,[],chart.faces);
  assert(raw.some((r,i)=>invert(r,blank[i]).n!==0n),'The changed source never reached this detector.');
  const late=first(difference(true,chart.faces,[],1));
  const early=first(a.one), second=first(a.two);
  const weak=first(a.one,rational(1,10)), high=first(a.one,rational(1,5));
  assert(early===1&&second===8&&weak===1&&high===2&&late===2,'The mark, delay or threshold control failed.');
  const o=clockSpan(packet.panels[O],packet.shots), far=clockSpan(packet.panels[A],packet.shots);
  const gain=(o[6]+o[8]-o[0]-o[2])/(2*(far[7]-far[1]));
  const emission=o[7]-o[0], reception=gain*(far[8]-far[1]);
  const errors=2*packet.error;
  const lower=(reception-gain*errors)/(emission+errors), upper=(reception+gain*errors)/(emission-errors);
  return {title:'Follow two marked fronts to one receiver',offCut:true,activeOffsets:[],
    description:'On the Level 202 central aperture, observer 0 sends two opposite electric marks and its neighbour reads a private seam. A nearby source changes the background. Repeat the marks with the same history and only the tag withheld, then close the common face or change the detector threshold. The electromagnetic appointments are commissioned; the elapsed phases come from the local hands attached to the corresponding repair records.',
    rows:[
      ['Private first responses, both source settings',signed(a.one[early])+' / '+signed(a.two[second])],
      ['First read of each mark','local appointments '+early+' / '+second],
      ['First mark, lower / higher threshold',weak+' / '+high],
      ['With the common face withheld','no marked response through appointment 9'],
      ['Received / sent interval from the local phase counts',lower.toFixed(6)+' to '+upper.toFixed(6)],
    ]};
}

// This is an alternate set of radial placements in smooth vacuum metrics.
// Reconstruct the native precedence counts and read the two direct links before
// changing their stipulated classification from timelike to first null.
export function firstNullAlternative(packet=data) {
  const stationCells=packet.sampled.map(([offset,,ports])=>({offset,
    neighbors:ports.map(([slot,peer])=>({slot,offset:peer,enrolled:true}))}));
  const wiring=enrolledWiring({cells:stationCells});
  const receiver=firstReceipts(wiring,A,8), sender=firstReceipts(wiring,O,7);
  assert(receiver.complete&&sender.complete,'The two mark histories exceed the capture.');
  for (const [origin,v] of [[O,0],[1597150811,7]]) {
    const sent=sender.receipts.find(e=>e.offset===origin), heard=receiver.receipts.find(e=>e.offset===origin);
    assert(sent?.version===v && heard?.version===v+1 && heard.slot===2,'A named receipt or ingress differs.');
  }
  const direct=new Map(), name=(u,v)=>u+'/'+v;
  for (const station of [O,A,1597151119,1597151113]) {
    const set=causalSet(wiring,station,{tip:8});
    const eventKey=i=>name(set.offsetOf(i),set.version[i]);
    for(let i=0;i<set.size;i++){
      const at=eventKey(i);
      const parents=Array.from(set.parents.subarray(set.parentStart[i],set.parentStart[i+1]),eventKey).sort();
      assert(!direct.has(at)||direct.get(at).parents.join()===parents.join(),'Reporters disagree on parents.');
      direct.set(at,{at,rank:set.version[i],parents});
    }
  }
  const history=new Map();
  let ordered=0;
  for(const {at,parents} of [...direct.values()].sort((a,b)=>a.rank-b.rank)){
    const past=new Set(parents);
    for(const prior of parents)for(const ancestor of history.get(prior))past.add(ancestor);
    history.set(at,past); ordered+=past.size;
  }
  const designated=[0,7].filter(v=>direct.get(name(A,v+1)).parents.includes(name(O,v))).length;
  const incomparable=direct.size*(direct.size-1)/2-ordered;
  assert(designated===2&&direct.size===379&&ordered===10131,'Missing marked direct pair or different aperture.');
  function supported(m){
    const n=r=>(1+m/(2*r))**3/(1-m/(2*r)), lapse=r=>(1-m/(2*r))/(1+m/(2*r));
    return [32,34].map(r=>((lapse(32+9/(8*n(r)))/lapse(32))-1)*1e6);
  }
  const band=m=>{
    const [lo,hi]=supported(m);
    return (Math.floor(100*lo)/100).toFixed(2)+' to '+(Math.ceil(100*hi)/100).toFixed(2)+' parts per million';
  };
  return {title:'Assign both marked receptions to first light',offCut:true,activeOffsets:[],
    description:'As a separate hypothesis, place both marked endpoint pairs on the first radial light rays that can reach the receivers in a smooth domain. The remaining credited pairs and the clock intervals still fit flat or curved domains. A pair of supported clocks at fixed sites would distinguish these example masses. Those clocks are proposed instruments.',
    rows:[
      ['First null / timelike / spacelike pairs',designated+' / '+(ordered-designated)+' / '+incomparable],
      ['Predicted outer clock gain, flat','0 parts per million'],
      ['Predicted outer clock gain, mass length ½',band(0.5)],
      ['Predicted outer clock gain, mass length 1',band(1)],
    ]};
}
