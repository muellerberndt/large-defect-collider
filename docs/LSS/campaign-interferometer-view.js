import {sha256} from './digest.js';
import {protocols,groupNames,interferometerTrial,individual,phaseCount,sampleShots} from './campaign-interferometer-core.js';

const $=id=>document.getElementById(id),p=new URLSearchParams(location.search),fmt=new Intl.NumberFormat('en-US');
const decimals=(x,n=3)=>Number(x).toFixed(n),band=arr=>'['+arr.map(n=>decimals(n)).join(', ')+']';
const colors=['#7b8e80','#a2edb4','#f4c183'];
const notes={
  open:'Both coherent alternatives reach the recombiner. A positive port is frequent at zero phase and rare at half a turn. The apparatus books no trajectory measurement.',
  which:'The two slit observers read complementary Z bits. Selecting a named slit gives a flat detector-port distribution across phase.',
  erase:'The coherent path markers are read locally in X after the output port was acquired. Combining the two X signs gives opposite fringes whose sum has a flat port distribution.',
  copied:'Each slit wrote a durable Z copy before the output port reading. Late X measurements on the original markers leave both coincidence distributions flat.',
  weak:'A local nondestructive detector responds only on the left lane. A reported zero is an acquired detector outcome. Its conditional fringe depends on the calibrated efficiency.',
  sham:'The locally booked neutral detector has the same click and no-click flags as the weak detector on the matched draws. Its sign is independent of the path, so its two selected groups retain the open fringe.',
};
let routes,boards,manifest,wm,active,experiment,mode,variant,q,shot,round,phase,ordinal,timer;
function addField(id,name,value){
  const wrap=document.createElement('div'),label=document.createElement('dt'),term=document.createElement('dd');
  label.textContent=name;term.textContent=value;wrap.append(label,term);$(id).append(wrap);
}
function addRow(id,items){
  const r=document.createElement('tr');for(const item of items){const td=document.createElement('td');td.textContent=item;r.append(td);}$(id).tBodies[0].append(r);
}
function canvas(node){
  const w=node.clientWidth,h=node.clientHeight,dpr=devicePixelRatio||1;node.width=Math.round(w*dpr);node.height=Math.round(h*dpr);
  const ctx=node.getContext('2d');ctx.scale(dpr,dpr);ctx.font='11px ui-monospace, monospace';return {ctx,w,h};
}
function line(ctx,pts,color,width=1,dashed=false){
  if(pts.length<2)return;ctx.beginPath();ctx.setLineDash(dashed?[3,4]:[]);ctx.moveTo(...pts[0]);for(const point of pts.slice(1))ctx.lineTo(...point);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([]);
}
function circle(ctx,[x,y],r,color,fill=true){
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);if(fill){ctx.fillStyle=color;ctx.fill();}else{ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.stroke();}
}
function nativePlot(){
  const {ctx,w,h}=canvas($('route')),board=boards[active.board],nodes=board.stations,lookup=new Map(nodes.map(n=>[n.offset,n.disk]));
  const src=lookup.get(active.source),det=lookup.get(active.receiver),dx=det[0]-src[0],dy=det[1]-src[1],len=Math.hypot(dx,dy);
  const mid=src.map((x,i)=>(x+det[i])/2),scale=Math.min(.55*w,.70*h)/len;
  const coord=pt=>{const x=pt[0]-mid[0],y=pt[1]-mid[1];return [w/2+scale*(x*dx+y*dy)/len,h/2-scale*(y*dx-x*dy)/len];};
  const at=new Map(nodes.map(n=>[n.offset,coord(n.disk)]));
  for(const [a,,b] of board.edges)line(ctx,[at.get(nodes[a].offset),at.get(nodes[b].offset)],'#26352b');
  for(const loc of at.values())circle(ctx,loc,2,'#3a5642');
  const any=Array.from(new Set(active.lanes.flat()));
  for(const lane of active.lanes){
    line(ctx,lane.map(v=>at.get(v)),'#386146',2.2);
    if(round>0)line(ctx,lane.slice(0,Math.min(3,round)+1).map(v=>at.get(v)),'#9fe5b2',2.8);
    if(round>=4&&mode!=='open'){
      const head=round-4;line(ctx,lane.slice(1,2+head).map(v=>at.get(v)),'#e9b981',2.2,true);
    }
  }
  for(const i of any)circle(ctx,at.get(i),3.1,'#9cceaa');
  const acquired=new Set(shot.journal.filter(r=>r.round<=round&&r.read!=null).map(r=>r.station));
  const roles=[[active.source,'source'],[active.slits[0],'slit L'],[active.slits[1],'slit R'],[active.receiver,'port detector']];
  for(const [site,name] of roles){
    const pos=at.get(site);circle(ctx,pos,5,acquired.has(site)?'#f4c183':'#c4edcb');circle(ctx,pos,8,'#6b8f73',false);
    ctx.fillStyle=acquired.has(site)?'#f4d8ac':'#d1dfd3';ctx.textAlign=site===active.receiver?'right':site===active.source?'left':'center';
    const above=pos[1]<h/2-1,dy=above?-12:18;ctx.fillText(name,pos[0],pos[1]+dy);
  }
  ctx.textAlign='left';ctx.fillStyle='#95ab9b';ctx.fillText('read locally by round '+round,9,h-10);
}
function fringePlot(){
  const {ctx,w,h}=canvas($('fringes')),x0=38,x1=w-17,y0=h-34,y1=17,cur=experiment.data[mode];
  const x=i=>x0+(x1-x0)*i/(phaseCount-1),y=p=>y0-(y0-y1)*p;
  ctx.fillStyle='#98ada1';ctx.textAlign='right';
  for(const v of [0,.25,.5,.75,1]){line(ctx,[[x0,y(v)],[x1,y(v)]],'#26382c');ctx.fillText(v.toFixed(2),x0-5,y(v)+4);}
  ctx.textAlign='center';for(const i of [0,4,8,12,15])ctx.fillText(['0','π/2','π','3π/2','15π/8'][[0,4,8,12,15].indexOf(i)],x(i),y0+18);
  line(ctx,[[x(phase),y0],[x(phase),y1]],'#61786b',1,true);
  for(const [j,g] of cur.groups.entries()){
    const color=cur.groups.length===1?colors[1]:colors[j],pts=cur.rows.map(r=>[x(r.phase),y(r.counts[g].plus/r.counts[g].shots)]);
    line(ctx,pts,color,j?1.8:1);
    pts.forEach((pt,i)=>{circle(ctx,pt,i%2?2.6:2.2,color,i%2===0);if(i===phase)circle(ctx,pt,5,color,false);});
  }
}
function paint(){if(experiment&&shot){nativePlot();fringePlot();}}
function stop(){clearInterval(timer);timer=null;$('play').textContent='Play local records';}
function update(){
  if(!experiment)return;
  phase=Number($('phase').value);round=Number($('round').value);ordinal=Math.min(sampleShots-1,Math.max(0,Number($('ordinal').value)||0));
  if(!Number.isInteger(ordinal))return;
  shot=individual(active,variant,q,mode,phase,ordinal,wm);
  const cur=experiment.data[mode],phaseRow=cur.rows[phase],cal=experiment.calibration;
  $('phase-label').textContent=phase+' / 16 turns';$('round-label').textContent=round+' / 6';
  $('counts').replaceChildren();$('records').replaceChildren();$('calibration').replaceChildren();
  for(const group of cur.groups){const c=phaseRow.counts[group];addField('counts',groupNames[group],fmt.format(c.plus)+' positives / '+fmt.format(c.shots));}
  if(mode==='weak'||mode==='sham'){
    const r=experiment.pairedNoClick;addField('counts','Matched zeros at bright + dark settings',fmt.format(r.pooledNoClicks));
    addField('counts','Directed / opposite port changes',fmt.format(r.directedPortChanges)+' / '+fmt.format(r.oppositeChanges));
    addField('counts','Measured no-click visibility loss',decimals(r.estimateVisibilityDeficit)+' '+band(r.deficitBounds));
  }else if(['which','erase','copied'].includes(mode))addField('counts','Receiver bits identical across all three marker experiments',fmt.format(phaseCount*sampleShots)+' / '+fmt.format(phaseCount*sampleShots));
  $('interpretation').textContent=notes[mode];
  for(const r of shot.journal.filter(r=>r.round<=round)){
    const label='Round '+r.round+' · '+fmt.format(r.station);
    addField('records',label,r.kind+(r.read!=null?' · '+r.read:r.group?' · '+groupNames[r.group]:''));
  }
  $('record-note').textContent='The aggregate interference plot uses completed independent exposures. This journal shows only measurements acquired by the chosen round.';
  $('fits').tBodies[0].replaceChildren();for(const g of cur.groups){const f=cur.fits[g];addRow('fits',[groupNames[g],decimals(f.cosine.value),band(f.cosine.bounds),f.checks.filter(c=>c.agreed).length+' / '+f.checks.length]);}
  $('fit-note').textContent='Fit the signed cosine amplitude and phase offset on eight even phase sectors. Eight independently measured odd sectors check the prediction. Open points show the held readings. The fringe plot shows the raw positive-port frequency.';
  const path=experiment.pathInformation;$('information').tBodies[0].replaceChildren();
  for(const [name,r] of [['Local click basis',path.which],['Neutral matched detector',path.neutral],['Optimized coherent basis',path.optimal]])
    addRow('information',[name,decimals(r.pathDistinguishability)+' '+band(r.bounds),decimals(r.posteriorLeftGivenZero),decimals(r.mutualInformationBits,6)+' bits']);
  $('information-note').textContent='At native station '+fmt.format(path.station)+', fresh reversible markers can also be measured along the direction that best distinguishes the two blocked-path preparations. The measured squared distinguishability plus squared unconditional fringe amplitude is '+
    decimals(path.combinedCentral)+' '+band(path.combinedBounds)+'.';
  const refs=[['Known positive port',cal.upper],['Known negative port',cal.lower],['Balanced source at the left slit',cal.splitter],
    ['Left-only detector preparation',cal.leftOnly],['Right-only detector preparation',cal.rightOnly],['Held one-lane recombiner check',cal.heldOneLane]];
  for(const [name,v] of refs)addField('calibration',name,fmt.format(v.plus)+' / '+fmt.format(v.shots));
  addField('calibration','Positive-port gain',decimals(cal.gain));addField('calibration','Measured left-slit efficiency',decimals(cal.measuredEfficiency));
  $('legend').replaceChildren(...cur.groups.map((g,j)=>{const s=document.createElement('span');s.textContent=groupNames[g];s.style.color=cur.groups.length===1?colors[1]:colors[j];return s;}));
  const u=new URL(location.href);u.search='';
  if(p.has('dataBase'))u.searchParams.set('dataBase',p.get('dataBase'));
  for(const [key,value] of Object.entries({board:active.board,mode,variant,efficiency:q,phase,shot:ordinal,round}))u.searchParams.set(key,String(value));
  history.replaceState(null,'',u);$('permalink').href=u;
  $('command').textContent='node tools/volume-interferometer.mjs --board '+active.board+' --variant '+variant+' --efficiency '+q+
    ' --mode '+mode+' --phase '+phase+' --shot '+ordinal;
  paint();
}
function configure(loadNew=false){
  stop();const b=$('board').value,newQ=Number($('efficiency').value),v=Number($('variant').value);
  if(!Number.isInteger(v)||v<0||v>999)throw Error('Select an integer variant between zero and 999.');
  if(loadNew||!active||active.board!==b||newQ!==q||variant!==v){active=routes[b];q=newQ;variant=v;experiment=interferometerTrial(active,v,newQ,wm);}
  mode=$('protocol').value;
  $('routes').tBodies[0].replaceChildren();active.gateway_receipts.forEach((links,k)=>links.forEach(r=>addRow('routes',[
    k?'Right':'Left',fmt.format(r.from)+' → '+fmt.format(r.to),r.slots.join(' / '),r.native_rank,r.material_words.join(' / ')])));
  $('occupation').tBodies[0].replaceChildren();for(const t of experiment.localOccupancy.trays)addRow('occupation',[
    t.round+' · '+(t.phase?'π':'0'),t.stations.map(v=>fmt.format(v)).join(' / '),t.occupied.map(v=>fmt.format(v)).join(' / '),
    fmt.format(t.ports[0].plus+t.ports[1].plus)+' / '+fmt.format(sampleShots)]);
  $('geometry-note').textContent=active.board==='l202'?'The output detector is the central native observer. Every optical gateway has a matched pair of enrolled material receipts.':
    'The local output detector is native station 14, three graph hops from Observer 0. Station 14 compares the slit journals here. Observer 0’s archived origin report about station 14 is a separate acquisition.';
  $('status').textContent='Acquired '+fmt.format(experiment.exposures)+' joint exposures using source '+fmt.format(active.source)+', slits '+active.slits.map(v=>fmt.format(v)).join(' and ')+', and receiver '+fmt.format(active.receiver)+'.';
  $('registry').textContent=manifest.trials+' configurations on both screens · '+fmt.format(manifest.pairedJointExposures)+' joint exposures · '+fmt.format(manifest.calibrationExposures)+' separate calibration reads · '+fmt.format(manifest.separateOccupationExposures)+' independent occupation reads · '+
    fmt.format(manifest.observationsHeldPassed)+' / '+fmt.format(manifest.observationsHeld)+' held phase predictions passed.';
  $('play').disabled=false;update();
}
function failure(e){$('status').textContent=e.message;}
$('form').onsubmit=e=>{e.preventDefault();try{configure();}catch(e){failure(e);}};
for(const id of ['board','protocol','efficiency'])$(id).onchange=()=>{try{configure();}catch(e){failure(e);}};
for(const id of ['phase','round','ordinal'])$(id).oninput=()=>{stop();update();};
$('play').onclick=()=>{
  if(timer){stop();return;}if(Number($('round').value)===6){$('round').value=0;update();}$('play').textContent='Pause';
  timer=setInterval(()=>{if(Number($('round').value)>=6){stop();return;}$('round').value=Number($('round').value)+1;update();},410);
};
$('download').onclick=()=>{if(!experiment)return;const uri=URL.createObjectURL(new Blob([JSON.stringify({namedRoute:active,trial:experiment,exposure:shot,
  acquired:shot.journal.filter(r=>r.round<=round)},null,2)],{type:'application/json'})),a=document.createElement('a');
  a.href=uri;a.download=active.board+'-two-slit-'+variant+'-'+mode+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(uri),500);};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
new ResizeObserver(paint).observe($('route'));
async function load(url){const r=await fetch(url);if(!r.ok)throw Error('Could not load '+url.pathname);return r.arrayBuffer();}
async function check(bytes,expected){
  const digest=new Uint8Array(await sha256(bytes));if(Array.from(digest,r=>r.toString(16).padStart(2,'0')).join('')!==expected)throw Error('Two-path asset differs from the registered inputs.');
}
async function init(){
  const base=window.catalogueDataBase??new URL('data/',import.meta.url);
  const [rawRoutes,rawBoards,summary,kernel,model]=await Promise.all([...['volume-interferometer-native.json','volume-apertures.json','volume-interferometer.json'].map(n=>new URL(n,base)),
    ...['engine/aperture-pointer.wasm','campaign-interferometer-core.js'].map(n=>new URL(n,import.meta.url))].map(load));
  const parse=x=>JSON.parse(new TextDecoder().decode(x));manifest=parse(summary);
  await Promise.all([check(rawRoutes,manifest.inputs.native),check(rawBoards,manifest.inputs.aperture),check(kernel,manifest.inputs.kernel),check(model,manifest.inputs.reader)]);
  routes=parse(rawRoutes).boards;boards=parse(rawBoards).boards;wm=(await WebAssembly.instantiate(kernel)).instance.exports;
  for(const [k,label] of Object.entries(protocols))$('protocol').append(new Option(label,k));
  $('board').value=p.get('board')==='l13'?'l13':'l202';$('protocol').value=Object.hasOwn(protocols,p.get('mode'))?p.get('mode'):'erase';
  const efficiency=Number(p.get('efficiency')??.75);$('efficiency').value={[.25]:'.25',[.5]:'.5',[.75]:'.75',[1]:'1'}[efficiency]??'.75';
  $('variant').value=p.get('variant')??0;$('phase').value=p.get('phase')??0;$('round').value=p.get('round')??6;$('ordinal').value=p.get('shot')??11;
  if(p.has('dataBase'))for(const link of document.querySelectorAll('a[href]'))if(new URL(link.href).origin===location.origin){const u=new URL(link.href);u.searchParams.set('dataBase',p.get('dataBase'));link.href=u;}
  configure(true);
}
init().catch(failure);
