import {sha256} from './digest.js';
import {mount} from './campaign-volume-engine.js';
import {boundaryTrial} from './campaign-volume-boundary-core.js';

const $=name=>document.getElementById(name),parameters=new URLSearchParams(location.search);
const fmt=new Intl.NumberFormat('en-US'),n=(x,d=3)=>Number(x).toFixed(d),bounds=v=>'['+v.map(z=>n(z)).join(', ')+']';
let models,native,crossShard,wm,release,active,result,cut,selected;
function field(id,name,value){
  const row=document.createElement('div'),term=document.createElement('dt'),out=document.createElement('dd');
  term.textContent=name;out.textContent=value;row.append(term,out);$(id).append(row);
}
function row(id,cells){
  const tr=document.createElement('tr');for(const text of cells){const td=document.createElement('td');td.textContent=text;tr.append(td);}$(id).tBodies[0].append(tr);
}
function canvas(node){
  const dpr=devicePixelRatio||1,w=node.clientWidth,h=node.clientHeight;
  node.width=Math.round(w*dpr);node.height=Math.round(h*dpr);
  const ctx=node.getContext('2d');ctx.scale(dpr,dpr);ctx.font='11px ui-monospace, monospace';ctx.lineJoin='round';
  return {ctx,w,h};
}
function line(ctx,points,color,width=1){
  if(points.length<2)return;ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function point(ctx,p,r,color){
  ctx.beginPath();ctx.arc(p[0],p[1],r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
function paintNative(){
  const {ctx,w,h}=canvas($('native-map')),radius=.41*Math.min(w,h);
  const at=active.nodes.map(node=>[w/2+radius*node.disk[0],h/2-radius*node.disk[1]]),inside=new Set(cut.region);
  const idx=new Map(active.nodes.map((s,i)=>[s.offset,i]));
  for(const [a,,b] of active.aperture.edges)
    line(ctx,[at[a],at[b]],inside.has(active.nodes[a].offset)&&inside.has(active.nodes[b].offset)?'#44734d':'#1f3826');
  for(const link of cut.cut){
    const a=at[idx.get(link.inner)],b=at[idx.get(link.outer)],strict=link.local_receipts?.inner>>4===1;
    line(ctx,[a,b],strict?'#f5bd76':link.local_receipts?'#9bc7a5':'#64776a',strict?3.3:2);
    if(strict){point(ctx,a,4,'#ffca86');point(ctx,b,4,'#ffca86');}
  }
  active.nodes.forEach((s,i)=>point(ctx,at[i],inside.has(s.offset)?3.3:1.8,inside.has(s.offset)?'#a2efb4':'#547562'));
  const central=at[active.aperture.center_index];ctx.fillStyle='#effaf0';ctx.fillText('O₀',central[0]+5,central[1]-6);
  for(const link of cut.cut.filter(l=>l.local_receipts?.inner>>4===1)){
    const a=at[idx.get(link.inner)],b=at[idx.get(link.outer)];line(ctx,[a,b],'#ffd28a',2);point(ctx,b,3.5,'#ffd28a');
  }
}
function paintShell(){
  const {ctx,w,h}=canvas($('shell-map')),cx=w*.5,cy=h*.48,r=.36*Math.min(w,h);
  const colors=['#e6ba86','#6f8b75','#a2efb4'];
  for(const [i,g] of result.chartAlternatives.entries()){
    const a=r*Math.sqrt(g.areaFactor),col=colors[i];
    ctx.beginPath();ctx.arc(cx,cy,a,0,2*Math.PI);ctx.strokeStyle=col;ctx.lineWidth=1.3;ctx.stroke();
    if(i!==1)continue;
    for(const y of [-.58,0,.58]){const lat=Math.sqrt(1-y*y);ctx.beginPath();ctx.ellipse(cx,cy-a*y*.9,a*lat,a*.23*lat,0,0,2*Math.PI);ctx.strokeStyle='#334c3a';ctx.stroke();}
    for(const angle of [-.53,.53]){ctx.beginPath();ctx.ellipse(cx,cy,a*.36,a,angle,0,2*Math.PI);ctx.stroke();}
  }
  point(ctx,[cx,cy],3,'#b0e6ba');ctx.fillStyle='#b0e6ba';ctx.fillText('O₀',cx+7,cy-5);
  if($('loops').checked){
    const outer=result.chartAlternatives[2],a=r*Math.sqrt(outer.areaFactor);
    for(const [angle,col] of [[0,'#a2efb4'],[Math.PI/2,'#a9dfe3']]){
      ctx.beginPath();ctx.ellipse(cx,cy,a,a*.34,angle,0,2*Math.PI);ctx.strokeStyle=col;ctx.lineWidth=1.7;ctx.stroke();
    }
  }
  ctx.fillStyle='#abc2b0';ctx.textAlign='center';ctx.fillText($('loops').checked?'Two perpendicular tangential rulers':'Common radial range · three areal radii',cx,h-10);ctx.textAlign='left';
}
function paint(){if(result&&cut){paintNative();paintShell();}}
function update(){
  if(!result)return;
  const hops=Number($('radius').value),loops=$('loops').checked;
  cut=(active.name==='l13'?crossShard.cuts:result.regionalSurvey).find(c=>c.hops===hops);$('cut-size').textContent=cut.region.length+' stations · '+cut.cut.length+' cut bonds';
  $('native-data').replaceChildren();$('chart-data').replaceChildren();
  field('native-data','Complete triple-gateway stations',cut.region.length);
  field('native-data','Distinct reciprocal cut bonds',cut.cut.length);
  field('native-data','Both material receipts available',cut.fully_read_cut_links+' / '+cut.cut.length);
  field('native-data','Jointly enrolled / strict among fully read',cut.mutually_enrolled_read+' / '+cut.strict_read);
  field('native-data','Regional sharp stock change',cut.balance?String(cut.balance.observed_regional_change):'Incomplete local word');
  field('native-data','Net outward stock units',cut.balance?String(cut.balance.outward_stock_units):'Incomplete boundary coverage');
  field('native-data','Origin ingress–load entropy',n(cut.origin_class_entropy_bits,6)+' bits per uniformly selected regional origin');
  if(active.name==='l13'){
    field('native-data','Initial / settled sharp-load sampling entropy',n(cut.origin_sampling_initial_entropy_bits,6)+' / '+n(cut.origin_sampling_settled_entropy_bits,6)+' bits');
    field('native-data','Coverage in the original single-shard view',cut.previous_local_shard_cut_links+' / '+cut.cut.length+' cut bonds');
  }
  $('native-note').textContent=active.name==='l13'?'Five authenticated material shards cover the circular aperture. Every boundary link has its own material mouths, reciprocal words and appointment record. The outward crossing sum agrees with the independently replayed regional stock change.':
    'The Level 202 central origin reports agree with the local initial loads. Each enrolled boundary word has an independently verified opposite endpoint and appointment rank.';
  field('chart-data','Shared parked detector reports',result.commonHistory.flat().length+' · five epochs at nine readers');
  field('chart-data','Identical proper volume in all charts',n(result.chartAlternatives[0].volume)+' chart units³');
  field('chart-data','Proper volume of the native stock region','Unmeasured');
  field('chart-data','Admissible model areas',result.chartAlternatives.map(g=>n(g.area,2)).join(' / ')+' chart units²');
  field('chart-data','Worst-arm error from common records alone','≥ '+n(result.chartAlternatives[1].area/16,2)+' chart units²');
  if(loops)field('chart-data','Outer transverse-length estimates',result.tangentialSurvey.readings[0].arms.map(a=>n(a.length.value,2)).join(' / ')+' chart units');
  $('chart-note').textContent=loops?'The outer transverse-length records distinguish all three charts in this experiment. For a round shell, each measured great-circle length C gives area C²/π.':
    'All three charts preserve proper radial distance, the reference bearings, native relay times and parked detector counts. Their boundary areas span 93.75% to 106.25% of the flat area.';
  $('loop-readings').hidden=!loops;$('loop-table').tBodies[0].replaceChildren();
  if(loops){
    for(const r of result.tangentialSurvey.readings)
      row('loop-table',[r.name+' · '+fmt.format(r.station),...r.arms.map(a=>fmt.format(a.record.count)+' / '+fmt.format(a.record.shots)+' · '+bounds(a.length.bounds)),r.held.agreed?'Passed':'Missed']);
    $('loop-note').textContent='Intervals are joint 99% counting and gain-calibration bounds, in tangential ruler units. Each independently repeated outer loop agreed with its perpendicular partner in this variant.';
  }
  $('transfer').hidden=!result.stockControl;$('stock-table').tBodies[0].replaceChildren();
  if(result.stockControl){
    const a=native.isolated_transfer;
    $('transfer-detail').textContent='In the Level 202 two-hop region, footprint '+a.component_id+' sends one sharp unit outward at rank '+a.rank+
      '. The neighboring observers record 18 and 24. Their acknowledged directions are opposite. Holding their final appointment gives the ten-site settled word '+result.stockControl.heldWord+
      '. Executing it gives '+result.stockControl.executedWord+'. The regional origin-sampling entropy changes from '+n(a.held_random_origin_entropy_bits,6)+' to '+n(a.repaired_random_origin_entropy_bits,6)+' bits.';
    for(const r of result.stockControl.trials)row('stock-table',[n(r.probability,2),fmt.format(r.passedWords)+' / '+fmt.format(r.shots),n(r.measuredRegionalWordEntropyBits,6)+' bits',
      fmt.format(r.returnedOuterCredits[1]),fmt.format(r.separateWeight.site.secondaryOneGapPositive)+' / '+fmt.format(r.separateWeight.bond.secondaryOneGapPositive)]);
    $('transfer-note').textContent='The three replica ensembles use randomized hold/execute gates. Each full regional word agrees with the changing local stock and the separately returned exterior stock. In the site-energy apparatus an executed event deposits one gap and excites the secondary load. In the enrolled-bond apparatus it deposits half a gap and leaves that load unexcited. Both couplings pass the same one-gap reference.';
    const u=new URL('./',location.href);u.searchParams.set('board','l202');u.searchParams.set('id',String(a.component_id));u.searchParams.set('observer','source');u.searchParams.set('stage','formation');
    if(parameters.has('dataBase'))u.searchParams.set('dataBase',parameters.get('dataBase'));$('tag').href=u;
  }
  const u=new URL(location.href);u.search='';
  if(parameters.has('dataBase'))u.searchParams.set('dataBase',parameters.get('dataBase'));
  u.searchParams.set('board',active.name);u.searchParams.set('radius',hops);u.searchParams.set('variant',selected);
  if(loops)u.searchParams.set('loops','1');history.replaceState(null,'',u);$('permalink').href=u;
  $('command').textContent='node tools/volume-boundary.mjs --board '+active.name+' --variant '+selected;
  $('release').textContent=release.configurations+' surveyed configurations · '+fmt.format(release.tangentialExposures)+' loop pointer exposures · '+
    fmt.format(release.nativeGateAssignments)+' Level 202 holds or executions. '+release.lengthSurveysResolvingThreeCharts+' / '+(3*release.configurations)+' loop surveys resolved all three charts.';
  $('status').textContent='Loaded '+(active.name==='l202'?'Level 202':'Level 13')+' native records and boundary variant '+selected+'.';paint();
}
function configure(){
  selected=Number($('variant').value);active=models[$('board').value];
  result=boundaryTrial(active,native,selected,wm);update();
}
function failure(e){$('status').textContent=e.message;}
$('radius').onchange=update;$('loops').onchange=update;
$('board').onchange=()=>{try{configure();}catch(e){failure(e);}};
$('form').onsubmit=e=>{e.preventDefault();try{configure();}catch(e){failure(e);}};
$('download').onclick=()=>{
  if(!result)return;
  const data={...result,selectedNativeCut:cut,readTangential:$('loops').checked};
  if(active.name==='l13')data.crossShardNativeSurvey=crossShard;
  if(!$('loops').checked)delete data.tangentialSurvey;
  const uri=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');
  a.href=uri;a.download=active.name+'-boundary-'+selected+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(uri),500);
};
new ResizeObserver(paint).observe($('native-map'));
async function load(url){
  const r=await fetch(url);if(!r.ok)throw Error('Missing '+url.pathname+' ('+r.status+').');return r.arrayBuffer();
}
async function check(data,expected){
  const bytes=new Uint8Array(await sha256(data));
  if(Array.from(bytes,c=>c.toString(16).padStart(2,'0')).join('')!==expected)throw Error('A boundary asset differs from its registered inputs.');
}
async function init(){
  const base=window.catalogueDataBase??new URL('data/',import.meta.url);
  const [a,b,s,x,w,reader,primary]=await Promise.all([...['volume-apertures.json','volume-boundary-native.json','volume-boundary.json','volume-boundary-l13-complete.json'].map(n=>new URL(n,base)),
    ...['engine/aperture-pointer.wasm','campaign-volume-boundary-core.js','campaign-volume-engine.js'].map(n=>new URL(n,import.meta.url))].map(load));
  const parse=x=>JSON.parse(new TextDecoder().decode(x));release=parse(s);native=parse(b);crossShard=parse(x);
  if(crossShard.aperture_sha256!==release.inputs.aperture||crossShard.earlier_cut_sha256!==release.inputs.native)throw Error('The Level 13 survey uses a different circular aperture.');
  await Promise.all([check(a,release.inputs.aperture),check(b,release.inputs.native),check(w,release.inputs.wasm),
    check(reader,release.inputs.reader),check(primary,release.inputs.primary),
    check(x,'80091718d95bb5067ceac5062bb912820b9a193f3dc3eaad58b9bc01cd7978c8')]);
  models=Object.fromEntries(Object.entries(parse(a).boards).map(([key,board])=>[key,mount(key,board)]));
  wm=(await WebAssembly.instantiate(w)).instance.exports;
  for(let k=1;k<=6;k++)$('radius').append(new Option(k+' gateway hop'+(k===1?'':'s'),k));
  $('board').value=parameters.get('board')==='l13'?'l13':'l202';$('radius').value=Math.min(6,Math.max(1,Number(parameters.get('radius')??2)||2));
  $('variant').value=parameters.get('variant')??0;$('loops').checked=parameters.get('loops')==='1';
  if(parameters.has('dataBase'))for(const a of document.querySelectorAll('a[href]'))if(new URL(a.href).origin===location.origin){const u=new URL(a.href);u.searchParams.set('dataBase',parameters.get('dataBase'));a.href=u;}
  configure();
}
init().catch(failure);
