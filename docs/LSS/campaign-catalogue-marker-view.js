import {sha256} from './digest.js';
import {words,panels,markerTrial,taggedShot,phases,shots} from './campaign-catalogue-marker-core.js';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),fmt=new Intl.NumberFormat('en-US');
const number=(x,d=3)=>Number(x).toFixed(d),interval=r=>'['+r.map(v=>number(v)).join(', ')+']';
const groupColor={all:'#a5edb4','++':'#8acfdd','+-':'#eba76d','-+':'#8dc3ff','--':'#c4a0d5'};
let targets,regions,bindings,kernel,registry,active,relay,trial,mode,basis,k,phase,ordinal,cut,log,timer,variant;
const field=(id,title,value)=>{const wrap=document.createElement('div'),t=document.createElement('dt'),v=document.createElement('dd');t.textContent=title;v.textContent=value;wrap.append(t,v);$(id).append(wrap);};
const row=(id,values)=>{const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td);}$(id).tBodies[0].append(tr);};
function canvas(id){const c=$(id),w=c.clientWidth,h=c.clientHeight,d=devicePixelRatio||1;c.width=Math.round(w*d);c.height=Math.round(h*d);const ctx=c.getContext('2d');ctx.scale(d,d);ctx.font='11px ui-monospace,monospace';return {ctx,w,h};}
function line(ctx,pts,col,width=1){if(pts.length<2)return;ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke();}
function dot(ctx,p,r,col,fill=true){ctx.beginPath();ctx.arc(...p,r,0,2*Math.PI);if(fill){ctx.fillStyle=col;ctx.fill();}else{ctx.strokeStyle=col;ctx.lineWidth=1.2;ctx.stroke();}}
function boardPlot(){
  const {ctx,w,h}=canvas('screen'),r=active.route,b=regions[r.board],map=new Map(b.stations.map(s=>[s.offset,s.disk]));
  const start=map.get(r.source),end=map.get(r.receiver),dx=end[0]-start[0],dy=end[1]-start[1],len=Math.hypot(dx,dy),scale=Math.min(w*.55,h*.67)/len;
  const mid=start.map((x,i)=>(x+end[i])/2);
  const p=offset=>{const point=map.get(offset),x=point[0]-mid[0],y=point[1]-mid[1];return [w/2+scale*(x*dx+y*dy)/len,h/2-scale*(y*dx-x*dy)/len];};
  for(const [a,,c] of b.edges)line(ctx,[p(b.stations[a].offset),p(b.stations[c].offset)],'#21352a');
  for(const node of b.stations)dot(ctx,p(node.offset),1.8,'#3b5443');
  for(const lane of r.lanes){line(ctx,lane.map(p),'#526e58',1.5);line(ctx,lane.slice(0,Math.min(cut,3)+1).map(p),'#a5edb4',2.8);}
  line(ctx,[p(r.source),p(r.slits[0])],'#eeb17a',3);
  for(const [i,title] of [[r.source,'target partner / source'],[r.slits[0],'driven endpoint'],[r.slits[1],'idle slit'],[r.receiver,'output detector']]){
    const loc=p(i),col=i===r.slits[0]||i===r.source?'#ffd09c':'#aaefba',above=loc[1]<h/2-1;
    dot(ctx,loc,5,col);ctx.fillStyle=col;ctx.textAlign=i===r.source?'left':i===r.receiver?'right':'center';ctx.fillText(title,loc[0],loc[1]+(above?-10:18));
  }
  ctx.textAlign='left';ctx.fillStyle='#a5bba8';ctx.fillText('Archived strict rank '+active.birth.native_rank,10,h-10);
}
function spectrum(){
  const {ctx,w,h}=canvas('contrast'),x0=35,x1=w-19,y0=h-33,y1=18,model=trial.experiments[k].panels[mode][basis];
  const x=i=>x0+(x1-x0)*i/(phases-1),y=v=>y0-(y0-y1)*v;
  ctx.fillStyle='#96aa9b';ctx.textAlign='right';
  for(const v of [0,.25,.5,.75,1]){line(ctx,[[x0,y(v)],[x1,y(v)]],'#263b2e');ctx.fillText(number(v,2),x0-5,y(v)+4);}
  ctx.textAlign='center';for(const [i,t] of [[0,'0'],[2,'π/2'],[4,'π'],[6,'3π/2']])ctx.fillText(t,x(i),y0+19);
  line(ctx,[[x(phase),y0],[x(phase),y1]],'#61786b',1);
  const groups=['all',...Object.keys(model.rows[0].groups).filter(g=>g!=='sharp'&&model.rows.some(r=>r.groups[g].total>0))];
  $('legend').replaceChildren();
  for(const g of groups){
    const color=groupColor[g],points=[];
    for(const r of model.rows){const n=g==='all'?r.detector:r.groups[g];if(n.total)points.push([x(r.phase),y(n.plus/n.total),r.phase]);}
    line(ctx,points.map(v=>v.slice(0,2)),color,g==='all'?2:1.3);
    for(const [px,py,i] of points)dot(ctx,[px,py],i===phase?4:2.4,color,i%2===0);
    const l=document.createElement('span');l.textContent=g==='all'?'All ports':g;l.style.color=color;$('legend').append(l);
  }
}
function paint(){if(log&&trial){boardPlot();spectrum();}}
function halt(){clearInterval(timer);timer=null;$('play').textContent='Play acquisition';}
function update(){
  if(!trial)return;const r=active.route;
  phase=Number($('phase').value);ordinal=Number($('ordinal').value);
  if(!Number.isInteger(ordinal)||ordinal<0||ordinal>=shots)return;
  log=taggedShot(active,relay,variant,k,mode,basis,phase,ordinal,kernel);$('cut').max=log.centralAcquisitionRound;cut=Number($('cut').value);
  $('phase-out').textContent=phase+' / 8 turns';$('cut-out').textContent=cut+' / '+log.centralAcquisitionRound;
  const model=trial.experiments[k].panels[mode][basis],m=model.rows[phase],weak=panels[mode].formed;
  $('target').replaceChildren();$('summary').replaceChildren();
  field('target','Native strict service',fmt.format(active.birth.from)+' ↔ '+fmt.format(active.birth.to)+' at rank '+active.birth.native_rank);
  field('target','Slit-side / opposite native stock',active.stocks_slit_then_source.join(' / ')+' before, 1 / 1 after');
  field('target','Weak pulse at material port',active.slit_material_port+' · '+k+' signed turns of π/6');
  field('target','Work deposited in site / bond coupling',active.original_target.site_weight_half_units+' / '+active.original_target.bond_weight_half_units+' half-gap units');
  $('target-note').textContent=r.board==='l202'?'Footprint 4791453344 is the same isolated outward stock transfer in the two-hop native boundary survey.':'The sharp 10–11 contact is the registered Level 13 work reference. The local halo supplies its two reciprocal birth records.';
  $('footprint').hidden=active.original_target.component==null;
  if(active.original_target.component){const u=new URL('./',location.href);u.searchParams.set('board',r.board);u.searchParams.set('id',active.original_target.component);u.searchParams.set('observer','partner');u.searchParams.set('stage','formation');if(params.has('dataBase'))u.searchParams.set('dataBase',params.get('dataBase'));$('footprint').href=u;}
  field('summary','Positive output ports',fmt.format(m.detector.plus)+' / '+fmt.format(m.detector.total));
  field('summary','Measured overlap · real',number(model.fit.real.value)+' '+interval(model.fit.real.bounds));
  field('summary','Measured overlap · imaginary',number(model.fit.imag.value)+' '+interval(model.fit.imag.bounds));
  field('summary','Held quadratures',model.fit.held.filter(x=>x.agreed).length+' / 4 passed');
  if(weak)field('summary','Joint two-endpoint '+basis+' entropy',number(m.jointTargetBits,6)+' bits');
  $('scope').textContent=weak?(mode==='formed-common'?'Acting alike on both endpoints preserves the singlet and supplies the determinant phase seen on the incoming stocks.':
    'Driving one endpoint changes the optical overlap. The response is measured relative to the idle optical lane. Its port phase is set by a commanded pulse.'):
    'On the incoming preparation a vacancy has unit pulse response and a doubled stock receives the weak-word determinant phase.';
  $('events').tBodies[0].replaceChildren();for(const e of log.journal.filter(v=>v.round<=cut))row('events',[e.round,fmt.format(e.station),e.read,
    e.bit!=null?String(e.bit):e.sign??(e.pair?e.pair+' · port '+e.port:e.turns!=null?e.turns+' · port '+e.materialPort:e.ordinal??'')]);
  $('receipt-note').textContent='The optical output is recorded by '+fmt.format(r.receiver)+'. An independently booked report can reach Observer 0 at '+fmt.format(relay.center)+' in round '+log.centralAcquisitionRound+' along the authenticated shortest enrolled suffix.';
  $('measurement').tBodies[0].replaceChildren();for(const [a,o] of Object.entries(m.groups))row('measurement',[a,fmt.format(o.total),fmt.format(o.plus),o.total?number(o.plus/o.total):'—']);
  const block=trial.experiments[k].blocked[panels[mode].drive];
  $('arm-info').textContent='On separate left-only and right-only preparations of the formed pair, the X record changes by '+number(block.slitContrast)+' at the slit and '+number(block.partnerContrast)+
    ' at its partner. Their equal-sign fraction changes by '+number(block.pairContrast)+'. Comparing both records carries '+number(block.comparedRecordInformationBits,6)+' bits about the injected lane.';
  const u=new URL(location.href);u.search='';if(params.has('dataBase'))u.searchParams.set('dataBase',params.get('dataBase'));
  for(const [key,val] of Object.entries({board:r.board,panel:mode,basis,turns:k,variant,phase,shot:ordinal,cut}))u.searchParams.set(key,String(val));
  $('permalink').href=u;history.replaceState(null,'',u);
  $('command').textContent='node tools/volume-marker.mjs --board '+r.board+' --turns '+k+' --variant '+variant+' --mode '+mode+' --basis '+basis+' --phase '+phase+' --shot '+ordinal;
  paint();
}
function configure(){
  halt();const board=$('board').value,v=Number($('variant').value);
  if(!Number.isInteger(v)||v<0||v>999)throw Error('Select an integer variant between zero and 999.');
  if(!active||active.route.board!==board||variant!==v){active=targets[board];relay=bindings[board];variant=v;trial=markerTrial(active,v,kernel);}
  mode=$('panel').value;k=Number($('word').value);const selected=$('basis').value;
  $('basis').replaceChildren(...panels[mode].bases.map(v=>new Option(v==='sharp'?'Sharp stock only':v,v)));
  $('basis').value=panels[mode].bases.includes(selected)?selected:panels[mode].bases.at(-1);basis=$('basis').value;
  $('native-title').textContent=board==='l202'?'Footprint 4791453344':'Reference seam 10–11';
  $('status').textContent='Acquired the registered native column, measured work models and '+fmt.format(trial.jointExposures)+' joint probe preparations.';
  $('registry').textContent=registry.trials+' configurations with '+fmt.format(registry.jointExposures)+' joint exposures and '+fmt.format(registry.blockedArmExposures)+' blocked-arm checks. '+fmt.format(registry.heldPassed)+' / '+fmt.format(registry.heldQuadratureComparisons)+' held optical quadratures agreed.';
  $('play').disabled=false;update();
}
function fail(e){$('status').textContent=e.message;}
for(const id of ['board','panel','word','basis'])$(id).onchange=()=>{try{configure();}catch(e){fail(e);}};
$('settings').onsubmit=e=>{e.preventDefault();try{configure();}catch(e){fail(e);}};
for(const id of ['cut','phase','ordinal'])$(id).oninput=()=>{halt();update();};
$('play').onclick=()=>{if(timer){halt();return;}if(Number($('cut').value)>=Number($('cut').max)){$('cut').value=0;update();}$('play').textContent='Pause';
  timer=setInterval(()=>{if(Number($('cut').value)>=Number($('cut').max)){halt();return;}$('cut').value=Number($('cut').value)+1;update();},360);};
$('download').onclick=()=>{if(!log)return;const data={target:active,turns:k,registration:trial.calibration,comparison:trial.experiments[k],acquired:log.journal.filter(e=>e.round<=cut),relay};
  const uri=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=uri;a.download=active.route.board+'-marker-'+k+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(uri),500);};
new ResizeObserver(paint).observe($('screen'));document.addEventListener('visibilitychange',()=>{if(document.hidden)halt();});
async function fetchBytes(url){const r=await fetch(url);if(!r.ok)throw Error('Could not load '+url.pathname);return r.arrayBuffer();}
async function digest(data,hex){const actual=Array.from(new Uint8Array(await sha256(data)),n=>n.toString(16).padStart(2,'0')).join('');if(actual!==hex)throw Error('A native marker asset differs from its registered source.');}
async function init(){
  const base=window.catalogueDataBase??new URL('data/',import.meta.url);
  const [target,aperture,relays,summary,wasm,model]=await Promise.all([...['volume-marker-native.json','volume-apertures.json','volume-journal-relays.json','volume-marker.json'].map(n=>new URL(n,base)),
    ...['engine/aperture-pointer.wasm','campaign-catalogue-marker-core.js'].map(n=>new URL(n,import.meta.url))].map(fetchBytes));
  const parse=d=>JSON.parse(new TextDecoder().decode(d));registry=parse(summary);
  await Promise.all([[target,'target'],[aperture,'aperture'],[relays,'relays'],[wasm,'kernel'],[model,'model']].map(([data,key])=>digest(data,registry.inputs[key])));
  targets=parse(target).boards;regions=parse(aperture).boards;bindings=parse(relays).boards;kernel=(await WebAssembly.instantiate(wasm)).instance.exports;
  for(const [key,p] of Object.entries(panels))$('panel').append(new Option(p.label,key));
  for(const k of words)$('word').append(new Option(k===0?'Idle':(k>0?'+':'')+k+' × π/6',String(k)));
  $('board').value=params.get('board')==='l13'?'l13':'l202';$('panel').value=Object.hasOwn(panels,params.get('panel'))?params.get('panel'):'formed-slit';
  $('word').value=String(params.has('turns')&&words.includes(Number(params.get('turns')))?Number(params.get('turns')):6);
  $('variant').value=params.get('variant')??0;$('phase').value=params.get('phase')??0;$('ordinal').value=params.get('shot')??11;
  const b=params.get('basis')??'ZZ';$('basis').append(new Option(b,b));$('cut').value=params.get('cut')??12;
  if(params.has('dataBase'))for(const a of document.querySelectorAll('a[href]'))if(new URL(a.href).origin===location.origin){const u=new URL(a.href);u.searchParams.set('dataBase',params.get('dataBase'));a.href=u;}
  configure();
}
init().catch(fail);
