import {createEngine} from './engine/engine.js';
const el=id=>document.getElementById(id), form=el('prepare');
let patches,patch, engines=[], frames=[],timer=0,epoch=0;
const custom=new URL(location.href).searchParams.get('dataBase');
if(custom) for(const a of document.querySelectorAll('a[href]')) {const u=new URL(a.href);u.searchParams.set('dataBase',custom);a.href=u.href;}
function draw(canvas,state,charged){
  const box=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  canvas.width=Math.round(box.width*dpr);canvas.height=Math.round(box.height*dpr);
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const xy=patch.nodes.map(n=>[n.x+.5*n.y,-.866025403784*n.y]);
  const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const k=Math.min((box.width-54)/(xmax-xmin),(box.height-34)/(ymax-ymin));
  const points=xy.map(([x,y])=>[(x-(xmin+xmax)/2)*k+box.width/2,(y-(ymin+ymax)/2)*k+box.height/2]);
  const idx=new Map(patch.nodes.map((n,i)=>[n.offset,i]));
  ctx.lineWidth=1;ctx.strokeStyle='#304837';ctx.beginPath();
  for(const [a,b] of patch.edges){ctx.moveTo(...points[idx.get(a)]);ctx.lineTo(...points[idx.get(b)]);}ctx.stroke();
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],v=state.occupied[i];ctx.fillStyle=v===0?'#456349':v>0?'#71f795':'#d0f7b6';
    const radius=v===0?1.8:Math.min(8,k*.83);
    ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
    if(charged && v){ctx.strokeStyle='#0e2417';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-radius*.55,y);ctx.lineTo(x+radius*.55,y);if(v>0){ctx.moveTo(x,y-radius*.55);ctx.lineTo(x,y+radius*.55);}ctx.stroke();}
  }
}
const measures=[['Carriers','count'],['Net charge','net'],['Proposed hops','attempts'],['Accepted hops','accepted'],['Blocked by occupancy','blocked'],['Empty source','idle'],['Rejected by energy rule','rejected'],['Field energy','energy'],['Maximum Poisson residual','residual']];
function render(){
  if(!frames.length)return;
  draw(el('gas'),frames[0],false);draw(el('plasma'),frames[1],true);
  el('frame').textContent='Sweep '+frames[0].step;
  el('readings').replaceChildren(...measures.map(([label,key])=>{
    const row=document.createElement('tr');const h=document.createElement('th');h.scope='row';h.textContent=label;row.append(h);
    for(const [i,f] of frames.entries()){const td=document.createElement('td');td.textContent=i===0&&['energy','residual'].includes(key)?'—':key==='residual'?f[key].toExponential(2):key==='energy'?f[key].toFixed(4):String(f[key]);row.append(td);}return row;
  }));
}
function stop(){clearInterval(timer);timer=0;el('run').textContent='Run';}
function advance(){frames=engines.map(e=>e.sweep());render();}
async function prepare(){
  const own=++epoch;stop();el('run').disabled=true;el('once').disabled=true;
  try {
    if(!patches){const response=await fetch(new URL('propagation-patches.json',window.catalogueDataBase));if(!response.ok) throw new Error('Could not load native graph.');patches=(await response.json()).boards;}
    const current=patches[form.elements.board.value],arr=await Promise.all([createEngine(current),createEngine(current)]);
    if(epoch!==own)return;
    const seed=Number(form.elements.seed.value),pairs=Number(form.elements.pairs.value);
    const states=arr.map((e,i)=>e.startEnsemble(i?'plasma':'gas',seed,pairs));patch=current;engines=arr;frames=states;
    el('status').textContent='Matched preparation · '+patch.nodes.length+' stations · '+patch.edges.length+' reciprocal bonds';el('run').disabled=false;el('once').disabled=false;render();
  }catch(e){el('status').textContent=e.message;}
}
form.addEventListener('submit',e=>{e.preventDefault();prepare();});el('once').onclick=()=>{stop();advance();};el('run').onclick=()=>{if(timer){stop();return;}advance();timer=setInterval(advance,220);el('run').textContent='Pause';};
window.addEventListener('resize',render);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});prepare();
