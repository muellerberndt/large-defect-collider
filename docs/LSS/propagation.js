import {dataDirectory} from './asset-directory.js';
import {createEngine} from './engine/engine.js';
const el = id => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const q = new URLSearchParams(location.search);
const boardNames = {l13:'Level 13 patch',l202:'Level 202 slice'};
let boards, part, graph, points, positions, board, destination, arrivalStep, step;
let engines, loading=0, activeProtocol='travel';
let timer=0, edgeElements, nodeElements, regionRing, labels, complete;
function edgeId(a,b) { return a<b ? a+'/'+b : b+'/'+a; }
function makeSvg(tag,attrs) {
  const s=document.createElementNS(svgNS,tag);
  for(const [key,value] of Object.entries(attrs)) s.setAttribute(key,value);
  return s;
}
function href(path,params={}) {
  const url=new URL(path,location.href);
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  if(q.has('dataBase'))url.searchParams.set('dataBase',q.get('dataBase'));
  return url.href;
}
function distanceMap(start,limit=Infinity) {
  const distances=new Map([[start,0]]), queue=[start];
  for(const station of queue) {
    const depth=distances.get(station);
    if(depth===limit)continue;
    for(const next of graph.get(station))if(!distances.has(next)) {distances.set(next,depth+1);queue.push(next);}
  }
  return distances;
}
function makePatch() {
  graph=new Map(part.nodes.map(n=>[n.offset,[]]));
  for(const [a,b] of part.edges) {graph.get(a).push(b);graph.get(b).push(a);}
  const distance=distanceMap(part.center);
  arrivalStep=part.path.findIndex(n=>distance.get(n)===part.maximum_path_distance_from_source);
  destination=part.path[arrivalStep];
  points=new Map(part.nodes.map(node=>[node.offset,node]));
  const center=points.get(part.center);
  const planar=(n)=>[n.x-center.x+.5*(n.y-center.y),-(Math.sqrt(3)/2)*(n.y-center.y)];
  const raw=part.nodes.map(planar);
  const xs=raw.map(v=>v[0]),ys=raw.map(v=>v[1]);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const scale=Math.min(590/(right-left),340/(bottom-top));
  positions=new Map(part.nodes.map((node,i)=>[node.offset,[330+scale*(raw[i][0]-(left+right)/2),210+scale*(raw[i][1]-(top+bottom)/2)]]));
  const svg=el('graph');svg.replaceChildren();
  edgeElements=new Map();nodeElements=new Map();
  const bonds=makeSvg('g',{}), ticks=makeSvg('g',{}),nodes=makeSvg('g',{});labels=makeSvg('g',{});
  svg.append(bonds,ticks,nodes);
  for(const [a,b] of part.edges) {
    const [x1,y1]=positions.get(a),[x2,y2]=positions.get(b),dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);
    const midX=(x1+x2)/2,midY=(y1+y2)/2;
    const line=makeSvg('line',{class:'native-bond',x1,y1,x2,y2});
    const cut=makeSvg('line',{class:'cross-mark',x1:midX-5*dy/len,x2:midX+5*dy/len,y1:midY+5*dx/len,y2:midY-5*dx/len});
    edgeElements.set(edgeId(a,b),{line,cut});bonds.append(line);ticks.append(cut);
  }
  for(const n of part.nodes) {
    const [cx,cy]=positions.get(n.offset),circle=makeSvg('circle',{class:'native-station',r:3.1,cx,cy});
    const title=makeSvg('title',{});title.textContent='Station '+n.offset;
    circle.append(title);circle.addEventListener('click',()=>{if(complete.has(n.offset)) {el('survey').value=String(n.offset);render();}});
    nodes.append(circle);nodeElements.set(n.offset,circle);
  }
  regionRing=makeSvg('circle',{class:'target',r:13});
  svg.append(regionRing,labels);
}
function validCenters() {
  const radius=Number(el('radius').value), select=el('survey'), prior=select.value;
  const options=select.querySelector('optgroup');
  options?.remove();
  complete=new Set([...points.keys()].filter(n=>[...distanceMap(n,radius).keys()].every(s=>graph.get(s).length===3)));
  const group=document.createElement('optgroup');group.label='Fixed native station';
  for(const n of complete)group.append(new Option(String(n),String(n)));
  select.append(group);
  if([...select.options].some(o=>o.value===prior))select.value=prior;
  else select.value='apex';
}
function centerFor(region,atStep) {
  return region==='apex'?destination:region==='source'?part.center:region==='first'?part.path[1]:
    region==='current'?(atStep??part.center):Number(region);
}
function reading(engine,inside) {
  const m=engine.survey(inside);
  return {cut:m.cutParity,star:m.enclosedParity,bonds:m.activeCrossings};
}
function preparation(engine,phase) {
  engine.seek(Math.min(phase,engine.stepCount));
  const snapshot=engine.snapshot();
  return {active:snapshot.bonds,odd:snapshot.endpoints,flips:snapshot.flips,event:snapshot.kind,edge:snapshot.edge};
}
const protocolNames={travel:'Move',park:'Park',sustain:'Sustain',split:'Split',fuse:'Fuse',decay:'Decay'};
const eventNotes={
  initial:'Initial comparison. Every bond reads zero.',
  create:'Creation. A driven bond flip creates two odd endpoints on an even pair of adjacent stations.',
  move:'One bond flips. Its former odd endpoint becomes even and the next station reads odd.',
  hold:'The engine advances one model step with zero flips. The previous endpoints and bond readings persist.',
  split:'A nearby even pair becomes two odd stations. The local region now has three odd endpoints and its distant partner remains odd.',
  fuse:'The intervening bond flips between two odd stations. Those two local endpoints become even. The surviving outer endpoints remain identifiable.',
  decay:'The original bond toggles off. Both endpoints return to even in this prescribed neutral-pair removal.',
  close:'The final bond closes the loop at the source partner. All station parities return to zero while the active loop remains.'
};
function addField(list,key,value) {
  const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
  dt.textContent=key;dd.textContent=value;div.append(dt,dd);list.append(div);
}
function drawLabel(offset,text,side) {
  const [x,y]=positions.get(offset);
  const label=makeSvg('text',{x:x+side*12,y:y-11,'text-anchor':side>0?'start':'end',fill:'#e3f3ee','font-size':'12','font-family':'ui-monospace,monospace','paint-order':'stroke',stroke:'#09191d','stroke-width':3.2});
  label.textContent=text;labels.append(label);
}
function readouts(arm,measure) {
  for(const [where,reading] of [['cut',measure.cut],['star',measure.star],['crossings',measure.bonds]]) {
    const cell=el(arm+'-'+where);cell.textContent=String(reading);
    cell.dataset.odd=String(where!=='crossings'&&reading===1);
  }
}
function render() {
  if(!part||!engines)return;
  const move=preparation(engines.active,step),hold=preparation(engines.held,step);
  const arm=el('arm').value, prep=arm==='move'?move:hold;
  const far=[...move.odd].filter(n=>n!==part.center);
  const followed=(move.edge?.findLast(n=>move.odd.has(n)&&n!==part.center))??far[far.length-1]??part.center;
  const center=centerFor(el('survey').value,followed);
  const radius=Number(el('radius').value), inside=new Set(distanceMap(center,radius).keys());
  const crossings=part.edges.filter(([a,b])=>inside.has(a)!==inside.has(b))
       .map(([a,b])=>inside.has(a)?[a,b]:[b,a]);
  const moveRead=reading(engines.active,inside),heldRead=reading(engines.held,inside);
  if (moveRead.star!==moveRead.cut || heldRead.star!==heldRead.cut) throw Error('The independent enclosure readings disagree.');
  readouts('move',moveRead);readouts('hold',heldRead);
  const cutSet=new Set(crossings.map(([a,b])=>edgeId(a,b)));
  for(const [key,{line,cut}] of edgeElements) {
    const on=prep.active.has(key);
    line.classList.toggle('active',on);cut.classList.toggle('on',on);
    cut.style.display=cutSet.has(key)?'':'none';
  }
  for(const [id,node] of nodeElements) {
    const odd=prep.odd.has(id);node.classList.toggle('inside',inside.has(id));node.classList.toggle('odd',odd);
    node.setAttribute('r',odd?'7.2':inside.has(id)?'4.5':'3.1');
    node.style.cursor=complete.has(id)?'pointer':'default';
  }
  const [cx,cy]=positions.get(center);regionRing.setAttribute('cx',cx);regionRing.setAttribute('cy',cy);
  labels.replaceChildren();
  if(positions.get(part.center)[0]<positions.get(center)[0]) {
    drawLabel(part.center,center===part.center?'Source · survey':'Source',-1);
    if(center!==part.center)drawLabel(center,center===destination?'Destination · survey':'Survey',1);
  } else {
    drawLabel(part.center,center===part.center?'Source · survey':'Source',1);
    if(center!==part.center)drawLabel(center,center===destination?'Destination · survey':'Survey',-1);
  }
  el('phase').value=step;el('phase-name').textContent=step+' / '+engines.active.stepCount;
  el('back-step').disabled=step===0;el('forward-step').disabled=step===engines.active.stepCount;
  const isArrival=activeProtocol==='travel'&&arm==='move'&&step===arrivalStep;
  // The note states what the two readers of the selected enclosure give for the two arms.
  const distinct=moveRead.cut!==heldRead.cut;
  el('phase-note').textContent=isArrival?'Arrival at the destination. On the selected enclosure the boundary reader and the enclosed reader '+
    (distinct?'distinguish the moving protocol from the held control.':'read the same parity for the moving protocol and the held control. Survey the destination to tell them apart.'):eventNotes[prep.event];
  const state=el('state-reading');state.replaceChildren();
  addField(state,'Source partner',part.center+' · '+(prep.odd.has(part.center)?'odd':'even'));
  const others=[...prep.odd].filter(n=>n!==part.center);
  addField(state,'Other odd stations',others.length?others.join(', '):'None');
  addField(state,'Current operation',prep.event);
  addField(state,'Cumulative bond flips',prep.flips);
  addField(state,'Active bonds',prep.active.size+' / '+part.edges.length);
  addField(state,'Odd stations',prep.odd.size);
  el('region-summary').textContent='Station '+center+' · '+inside.size+' enclosed stations · '+crossings.length+' crossing bonds';
  const tbody=el('crossing-list').tBodies[0];tbody.replaceChildren();
  for(const [a,b] of crossings) {
    const tr=tbody.insertRow(),key=edgeId(a,b);
    for(const v of [a,b,Number(move.active.has(key)),Number(hold.active.has(key))])tr.insertCell().textContent=v;
  }
  const url=new URL(location.href);
  for(const [k,v] of Object.entries({board,step,arm,protocol:activeProtocol,holds:el('holds').value,survey:el('survey').value,radius}))url.searchParams.set(k,v);
  history.replaceState(null,'',url);
}
function stop() {clearTimeout(timer);timer=0;el('play').textContent='Play';}
function run() {
  if(timer){stop();return;}
  if(step===engines.active.stepCount)step=0;
  render();el('play').textContent='Pause';
  function next() {
    step++;render();
    if(step===engines.active.stepCount)stop();
    else timer=setTimeout(next,500/Number(el('speed').value));
  }
  timer=setTimeout(next,500/Number(el('speed').value));
}
async function loadBoard(value,useQuery=false) {
  stop();
  const request=++loading;
  board=value;part=boards[board];makePatch();validCenters();engines=null;
  if(useQuery && Object.hasOwn(protocolNames,q.get('protocol')))el('protocol').value=q.get('protocol');
  if(useQuery && ['0','1','3','8'].includes(q.get('holds')))el('holds').value=q.get('holds');
  const [active,held]=await Promise.all([createEngine(part,{mode:el('protocol').value,holds:Number(el('holds').value)}),createEngine(part,{mode:'park',holds:0})]);
  if(request!==loading)return;
  engines={active,held};activeProtocol=el('protocol').value;
  step=activeProtocol==='travel'?arrivalStep:0;
  el('intervention').textContent=protocolNames[activeProtocol];
  el('holds').disabled=!['sustain','split','decay'].includes(activeProtocol);
  if(useQuery) {
    const n=Number(q.get('step'));if(q.has('step')&&Number.isInteger(n)&&n>=0&&n<=active.stepCount)step=n;
    if(['move','hold'].includes(q.get('arm')))el('arm').value=q.get('arm');
    if(['0','1','2'].includes(q.get('radius'))){el('radius').value=q.get('radius');validCenters();}
    if([...el('survey').options].some(o=>o.value===q.get('survey')))el('survey').value=q.get('survey');
  } else el('survey').value='apex';
  el('model-board').textContent=boardNames[board];
  el('geometry-size').textContent=part.nodes.length+' stations · '+part.edges.length+' native contacts';
  el('phase').max=active.stepCount;
  el('native-link').href=href('reciprocal-seam-particle-catalogue.html',{board,id:part.component_id});
  el('audit').textContent='For this patch, the archived validation checked '+part.validation.comparisons.toLocaleString('en-US')+
    ' enclosed-endpoint and crossing-bond comparisons across the moving and held preparations.';
  for(const a of document.querySelectorAll('[data-lab]')) {
    const url=new URL(a.getAttribute('href'),location.href);
    a.href=href('native-inspection.html'+url.hash,{board,id:part.component_id});
  }
  render();
}
async function init() {
  const base=dataDirectory(q.get('dataBase'));
  if(!base.pathname.endsWith('/'))base.pathname+='/';
  try {
    const res=await fetch(new URL('propagation-patches.json',base));
    if(!res.ok)throw Error('HTTP '+res.status);
    const data=await res.json();boards=data.boards;
    el('board').value=Object.hasOwn(boards,q.get('board'))?q.get('board'):'l202';
    // The masthead link to the catalogue keeps a dataBase parameter, as the bench links do.
    const catalogue=document.querySelector('.mast nav a[href="catalogue.html"]');
    if(catalogue)catalogue.href=href('catalogue.html');
    el('ensemble-link').href=href('ensembles.html');
    await loadBoard(el('board').value,true);
    el('sim-status').textContent='';
    el('board').addEventListener('change',()=>loadBoard(el('board').value).catch(err=>el('sim-status').textContent=err.message));
    const selectProtocol=()=>{
      if(!engines)return;
      stop();activeProtocol=el('protocol').value;engines.active.select(activeProtocol,Number(el('holds').value));step=0;
      el('phase').max=engines.active.stepCount;el('intervention').textContent=protocolNames[activeProtocol];
      el('holds').disabled=!['sustain','split','decay'].includes(activeProtocol);render();
    };
    el('protocol').addEventListener('change',selectProtocol);el('holds').addEventListener('change',selectProtocol);
    el('radius').addEventListener('change',()=>{validCenters();render();});
    for(const key of ['survey','arm'])el(key).addEventListener('change',render);
    el('phase').addEventListener('input',()=>{stop();step=Number(el('phase').value);render();});
    el('reset').addEventListener('click',()=>{stop();step=0;render();});
    el('back-step').addEventListener('click',()=>{stop();step=Math.max(0,step-1);render();});
    el('forward-step').addEventListener('click',()=>{stop();step=Math.min(engines.active.stepCount,step+1);render();});
    el('play').addEventListener('click',run);
  } catch(err) {el('sim-status').textContent='The comparison patch could not be loaded. '+err.message;}
}
init();
