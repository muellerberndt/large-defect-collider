import {dataDirectory} from './asset-directory.js';
import {sha256} from './digest.js';
const el=k=>document.getElementById(k),q=new URLSearchParams(location.search),base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const fmt=new Intl.NumberFormat('en-US'),num=n=>Number(n.toFixed(5)).toString();
let dossier,geometry,source,run,meta;
async function load(file,pin){const r=await fetch(new URL(file,base));if(!r.ok)throw Error('Native archive unavailable.');
 const b=await r.arrayBuffer(),hex=Array.from(new Uint8Array(await sha256(b)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hex!==pin)throw Error('Native archive checksum differs.');return JSON.parse(new TextDecoder().decode(b));}
function link(kind){const u=new URL(location.href);for(const [k,v] of [['id',run.footprint],['kind',kind],['cut',el('cut').value],['edge',el('edge').value]])u.searchParams.set(k,v);return u.href;}
function paint(){
 if(!run)return;const j=run.journal[Number(el('cut').value)],cut=Number(el('edge').value),pair=meta.cut_edges[cut],sum=v=>v.reduce((x,y)=>x+y,0);
 el('time').textContent=num(j.time);el('interior').textContent=fmt.format(j.region_clicks);el('shell').textContent=fmt.format(sum(j.shell_port_clicks));
 el('current').textContent=j.cut_plus_minus[cut].map(x=>fmt.format(x)).join(' / ');el('work').textContent=num(run.work);
 el('reading').textContent='Across all six current meters, outward and inward eigen-outcomes totaled '+fmt.format(sum(j.cut_plus_minus.map(r=>r[0])))+' and '+fmt.format(sum(j.cut_plus_minus.map(r=>r[1])))+' on independent replica banks. The energy interval is ['+run.work_interval.map(num).join(', ')+'].';
 const alternate={'compact-inside':'compact-outside','compact-outside':'compact-inside','bright-outward':'bright-inward','bright-inward':'bright-outward'}[run.kind];
 el('compare').href=link(alternate);history.replaceState(null,'',link(run.kind));
 const cv=el('chart'),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 const dp=Math.min(2,devicePixelRatio||1);cv.width=Math.round(w*dp);cv.height=Math.round(h*dp);const ctx=cv.getContext('2d');ctx.setTransform(dp,0,0,dp,0,0);ctx.fillStyle='#020703';ctx.fillRect(0,0,w,h);
 const all=source.cells,bound=Math.max(...all.map(c=>Math.hypot(...c.tangent.slice(0,2)))),scale=Math.min(w,h)*.44/bound;
 const p=all.map(c=>[w/2+c.tangent[0]*scale,h/2-c.tangent[1]*scale]);
 for(const [a,,b] of source.gateways){const selected=all[a].offset===pair[0]&&all[b].offset===pair[2];
  ctx.beginPath();ctx.moveTo(...p[a]);ctx.lineTo(...p[b]);ctx.strokeStyle=selected?'#f1cc99':all[a].ring<=1&&all[b].ring<=1?'#75977a':'#29442f';ctx.lineWidth=selected?3:1;ctx.stroke();}
 const selected=run.kind==='compact-inside'?[meta.center]:run.kind==='compact-outside'?[meta.outer_dark]:[meta.cut_edges[0][0],meta.cut_edges[0][2]];
 all.forEach((c,i)=>{const shell=meta.shell_cells.indexOf(c.offset),value=shell<0?0:sum(j.shell_port_clicks.slice(shell*12,shell*12+12))/dossier.shots_per_meter;
  ctx.beginPath();ctx.arc(...p[i],shell<0?3.5:4+7*Math.sqrt(value),0,2*Math.PI);ctx.fillStyle=value>.0001?'#8ce29e':c.ring<=1?'#54765c':'#102315';ctx.fill();
  ctx.strokeStyle=selected.includes(c.offset)?'#f5f6e5':shell>=0?'#80bc8e':'#324c38';ctx.lineWidth=selected.includes(c.offset)?2.8:1;ctx.stroke();});
}
function select(preserve=false){const id=Number(el('fixture').value);
 meta=dossier.fixtures.find(x=>x.footprint===id);source=geometry.cases.find(f=>f.id===id);run=dossier.runs.find(r=>r.footprint===id&&r.kind===el('kind').value);
 const old=preserve?el('edge').value:'0';el('edge').replaceChildren(...meta.cut_edges.map((e,i)=>new Option(e[0]+' → '+e[2],i)));el('edge').value=old||'0';
 el('sites').textContent='Central observer '+meta.center+' · outside compact preparation '+meta.outer_dark+' · bright launch on '+meta.cut_edges[0][0]+' port '+meta.cut_edges[0][1]+' and '+meta.cut_edges[0][2]+' port '+meta.cut_edges[0][3]+'.';paint();}
async function main(){dossier=await load('compact-enclosure.json','769ccf38ce0630ded18beb5a7de03f093ba3298ea836465a172813405054a2ab');geometry=await load('compact-cells.json',dossier.inputs['compact-cells.json']);
 el('fixture').replaceChildren(...dossier.fixtures.map(f=>new Option(f.board.toUpperCase()+' · '+f.footprint,f.footprint)));
 if(dossier.fixtures.some(f=>f.footprint===Number(q.get('id'))))el('fixture').value=q.get('id');
 if([...el('kind').options].some(o=>o.value===q.get('kind')))el('kind').value=q.get('kind');
 if(/^[0-8]$/.test(q.get('cut')))el('cut').value=q.get('cut');el('bench').hidden=false;select();
 if(/^[0-5]$/.test(q.get('edge')))el('edge').value=q.get('edge');paint();
 el('fixture').addEventListener('change',()=>select());el('kind').addEventListener('change',()=>select(true));el('edge').addEventListener('change',paint);el('cut').addEventListener('input',paint);new ResizeObserver(paint).observe(el('chart'));
 el('raw').href=new URL('compact-enclosure.json',base);el('status').textContent=dossier.trials+' native preparations · '+fmt.format(dossier.settings)+' independent detector settings';
}
main().catch(e=>{el('status').textContent=e.message;});
