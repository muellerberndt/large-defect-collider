import {dataDirectory} from './asset-directory.js';
import {compactGraph} from './compact-exchange.js';
import {catalogueCell} from './compact-source.js';
import {heraldFrames,heraldTrial} from './birth-herald.js';
import {MaterialLoopView} from './material-loop-view.js';
import {sha256} from './digest.js';
const q=new URLSearchParams(location.search),base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const el=id=>document.getElementById(id),fmt=new Intl.NumberFormat('en-US'),num=x=>Number(x.toFixed(5)).toString();
let summary,packet,cert,api,fixture,trial,frames,geometry,chosen,clock,catalogue,catalogueRef;
const acquired=new Map();
const view=new MaterialLoopView(el('view'),p=>{chosen=p;paint();});
async function verified(url,pin){
 const res=await fetch(url);if(!res.ok)throw Error('Native resource is unavailable.');
 const bytes=await res.arrayBuffer(),hex=Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hex!==pin)throw Error('Native resource checksum differs.');return bytes;
}
const decode=bytes=>JSON.parse(new TextDecoder().decode(bytes));
function url(params,file='campaign-herald.html'){
 const u=new URL(file,location.href);u.search='';for(const [k,v] of Object.entries(params))if(v!=null)u.searchParams.set(k,v);
 if(q.has('dataBase'))u.searchParams.set('dataBase',base.href);return u.href;
}
function selectionRef(){
 if(el('fixture').value==='catalogue')return {...catalogueRef,catalogue:1,source:catalogue.formation.source_offset};
 return {id:el('fixture').value};
}
function settings(change={}){return {board:el('board').value,...selectionRef(),operation:el('operation').value,herald:el('herald').value,branch:el('branch').value,time:el('time').value,...change};}
function stop(){clearInterval(clock);clock=null;el('play').textContent='Play';}
function paint(){
 if(!frames)return;const t=Number(el('time').value),branch=Number(el('branch').value),state=frames[t+2];const max=geometry.sites.length;
 view.read(state.slice(0,max),chosen);
 el('cut').textContent=t===-2?'Strict birth':t===-1?'Inward operation':'After readout · t = '+num(t/4);
 const site=geometry.sites[chosen];el('visual').textContent='Viewer shows '+geometry.cells.length+' near cells of the '+fixture.cells.length+'-cell surveyed propagation. Port brightness is the predicted occupation on this preparation. Selected observer '+site.station+', port '+site.port+' · '+num(state[chosen])+'.';
 if(t<0){el('position').textContent=t===-2?'The two facing native mouths carry the strict write’s antisymmetric weak component.':'The booked internal swaps have completed. The local yes/no measurements follow at the next cut.';el('energy').textContent='';}
 else{
  const j=trial.journal[t],counts=j.position.hits[branch],ret=j.compact.hits[branch],arms=['source yes','partner yes',trial.herald?'rejected':'unread'];
  const rx=num(2*j.clock_x.hits[branch][0]/j.clock_x.denominators[branch]-1),ry=num(2*j.clock_y.hits[branch][0]/j.clock_y.denominators[branch]-1);
  el('position').textContent='All '+fmt.format(j.position.denominators[branch])+' '+arms[branch]+' occupation surveys are included. Source / partner / elsewhere clicks '+counts.map(v=>fmt.format(v)).join(' / ')+'. Independent compact returns '+ret.map(v=>fmt.format(v)).join(' / ')+' (source / partner / neither).';
  const s=trial.branch_readings[branch],frequency=s.phase?' Local phase clock '+num(s.phase.frequency)+' ['+s.phase.interval.map(num).join(', ')+'].':' The return quadratures of this superposition do not select a single frequency.';
  el('energy').textContent='Terminal seam energy '+num(s.energy)+' ['+s.energy_interval.map(num).join(', ')+'].'+frequency+' The independently sampled return quadratures at this cut are '+rx+' and '+ry+'.';
 }
 el('matched').href=url(settings({herald:trial.herald?'false':'true',branch:trial.herald?2:trial.operation==='partner'?1:trial.operation==='none'?2:0}));
 el('matched').textContent=trial.herald?'Compare the unread control':'Compare the local measurement';
 history.replaceState(null,'',url(settings()));
}
function branch(){
 stop();const b=Number(el('branch').value);
 frames=heraldFrames(fixture,packet,cert,api,trial.operation,trial.herald,b);
 geometry=compactGraph(fixture,packet.internal,1,'open');
 chosen=b===1?fixture.partner_cell*12+fixture.partner.adjacent_sensitive_port:fixture.source.adjacent_sensitive_port;
 view.load({stations:geometry.cells,geometry:fixture.geometry},geometry);paint();
}
function choose(wanted=null){
 stop();
 const custom=el('fixture').value==='catalogue',operation=el('operation').value,herald=el('herald').value==='true';
 if(custom){
  fixture=catalogue;const key=operation+'/'+herald;
  if(!acquired.has(key))acquired.set(key,heraldTrial(fixture,packet,cert,api,operation,herald));
  trial=acquired.get(key);
 }else{
  trial=summary.runs.find(r=>r.board===el('board').value&&r.footprint===Number(el('fixture').value)&&r.operation===operation&&r.herald===herald);
  fixture=packet.cases.find(f=>f.id===trial.footprint&&f.board===trial.board);
 }
 el('status').textContent=custom?'Fresh acquisition on catalogue source '+fixture.formation.source_offset+' · complete native radius '+fixture.completed_radius+' · '+trial.shots_per_instrument.toLocaleString()+' issued per register.':'Published acquisition · '+summary.trials+' settings · '+summary.native_fixtures+' surveyed sources.';
 const command=el('source-command');
 command.textContent=custom?'node tools/compact-catalogue.mjs --board '+fixture.board+' --'+(catalogueRef.id!=null?'id '+catalogueRef.id:'station '+catalogueRef.station)+' --source '+fixture.formation.source_offset+' --radius 5 --operation '+operation+' --herald '+(herald?'yes':'no'):'node tools/birth-herald.mjs --trial '+trial.id;
 const old=wanted??el('branch').value,labels=['Yes · source cell','Yes · partner cell',trial.herald?'No · neither cell':'Unread · full stock'];
 el('branch').replaceChildren(...labels.flatMap((s,i)=>trial.prediction[i]>0?[new Option(s,i)]:[]));if([...el('branch').options].some(o=>o.value===String(old)))el('branch').value=old;
 el('address').textContent='Native observers '+trial.source+' and '+trial.partner+' · source mouth '+trial.ports[0]+' → internal '+trial.ports[1]+' · partner mouth '+trial.ports[2]+' → internal '+trial.ports[3]+'.';
 for(const [i,k] of ['yes-a','yes-b','no'].entries())el(k).textContent=fmt.format(trial.classification_cohort[i]);
 el('no-heading').textContent=trial.herald?'Neither yes · initial cohort':'Unread · initial cohort';el('issued').textContent=fmt.format(trial.issued);
 el('ledger').textContent='The initial classification cohort contains '+fmt.format(trial.shots_per_instrument)+' births. Across every independent follow-up register this setting counted '+trial.all_enrollments.map(v=>fmt.format(v)).join(' / ')+' source yes, partner yes and '+(trial.herald?'rejected':'unread')+' preparations.';
 el('tag').href=url({board:trial.board,...(custom?catalogueRef:{id:trial.footprint}),source:trial.source,stage:'formation'},'./');
 el('weigh').href=url(custom?{board:trial.board,...catalogueRef,source:trial.source,radius:5,prep:'birth-singlet',time:4}:{trial:[trial.board,trial.footprint,'birth-5-open-birth-singlet-4'].join('-')},'campaign-compact.html');branch();
}
function board(want,arm){const fs=packet.cases.filter(f=>f.board===el('board').value);el('fixture').replaceChildren(...fs.map(f=>new Option(f.id,f.id)));if(catalogue?.board===el('board').value)el('fixture').add(new Option('Catalogue · '+catalogue.formation.source_offset,'catalogue'));
 if(want==='catalogue'||fs.some(f=>f.id===Number(want)))el('fixture').value=want;choose(arm);}
async function main(){
 summary=decode(await verified(new URL('birth-herald.json',base),'d48fb39c1d2665685fe0643e905d3169adefd1d7db3b0ef539636ccef72d1995'));
 const pairs=await Promise.all([verified(new URL('compact-cells.json',base),summary.inputs['data/compact-cells.json']),verified(new URL('compact-exchange-audit.json',base),summary.inputs['data/compact-exchange-audit.json']),verified(new URL('./engine/material-wave.wasm',import.meta.url),summary.inputs['engine/material-wave.wasm'])]);
 packet=decode(pairs[0]);cert=decode(pairs[1]);api=(await WebAssembly.instantiate(pairs[2])).instance.exports;
 el('board').value=q.get('board')==='l13'?'l13':'l202';el('herald').value=q.get('herald')==='false'?'false':'true';
 if(['source','partner','both','none'].includes(q.get('operation')))el('operation').value=q.get('operation');
 if(q.has('time')&&/^-?\d+$/.test(q.get('time'))&&Number(q.get('time'))>=-2&&Number(q.get('time'))<=16)el('time').value=q.get('time');
 for(const a of document.querySelectorAll('[data-local]'))if(q.has('dataBase')){const u=new URL(a.href);u.searchParams.set('dataBase',base.href);a.href=u.href;}
 if(q.get('catalogue')==='1'){
  if(Number(q.has('id'))+Number(q.has('station'))!==1)throw Error('Choose one catalogue footprint or one reporting station.');
  catalogueRef=q.has('id')?{id:Number(q.get('id'))}:{station:Number(q.get('station'))};
  catalogue=await catalogueCell(packet,{board:el('board').value,component:catalogueRef.id,station:catalogueRef.station,
   source:q.has('source')?Number(q.get('source')):null,radius:5},base);
  catalogue.campaign_key=['catalogue',catalogueRef.id==null?'station':'footprint',catalogue.id,catalogue.formation.source_offset,'r'+(catalogue.completed_radius)].join('-');
 }
 el('packet').href=new URL('birth-herald.json',base);el('bench').hidden=false;board(catalogue?'catalogue':q.get('id'),q.get('branch'));
 el('board').addEventListener('change',()=>board(null,null));for(const id of ['fixture','operation','herald'])el(id).addEventListener('change',()=>choose(null));el('branch').addEventListener('change',branch);el('time').addEventListener('input',paint);
 el('play').addEventListener('click',()=>{if(clock){stop();return;}if(Number(el('time').value)===16)el('time').value=-2;el('play').textContent='Hold';clock=setInterval(()=>{if(Number(el('time').value)===16){stop();return;}el('time').value=Number(el('time').value)+1;paint();},220);});
 const t=summary.totals;el('total').textContent='All matching campaigns issued '+fmt.format(t.issued)+' simulated birth preparations. Source yes '+fmt.format(t.source_yes)+', partner yes '+fmt.format(t.partner_yes)+', rejected '+fmt.format(t.rejected)+', unread controls '+fmt.format(t.unheralded)+'. Intervals are simultaneous 99% bounds across the declared follow-up registers.';

}
main().catch(e=>{el('status').textContent=e.message;el('status').dataset.error=true;});
