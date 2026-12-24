// The experiments of the player that need the law's own readers (kernel/janus-readers.js):
// a screen of 20 or 80 homes settled in this page by the kernel, the causal set a named
// observer reconstructs from its book, the order witness on it, the growth of the region
// it has surveyed, the bit words of the records before its record, the two loop readings
// of the law's pair reader, the entropy and openness of a summary of three pages, the
// angle between two questions as one mark per seal gives it, the four pages of the law's
// survey with the family of distributions of the two later ones, and the three pages of one
// author between two fixed questions with what two returns predict of their entropy.
//
// The kernel makes the law's moves on the seeded input, or on a prepared tape that replaces
// the private input of named homes and nothing else. Every reading below is taken from the
// seals the named observer holds; the contacts are found by matching receipts, never read
// from the screen's table. The drawings add what they say they add: columns, a chart, a height.
// The entropy, the angle and the survey experiment and the experiment on two returns also
// count over every setting of private poles, which an experimenter runs through and no home
// holds: their views say so. The survey and the experiment on two returns name the author of a
// reply that another seal carries by the screen's table of contacts, as the law's collectors
// do, and their views say that too.
import {settle, law, causal, readings, pair, hierarchy, entropy, angles, survey, returns, same} from '../kernel/janus-readers.js?v=14';

const fmt=n=>Number(n).toLocaleString('en-US');
const MONO='10.5px "IBM Plex Mono",ui-monospace,Menlo,monospace';

// ---- a run settled here
// The inputs offered for a screen and seed: the seeded one, the prepared control of the law's
// pair record, the preparation of the law's entropy records that the player shows, one
// preparation of each block of the law's angle records, one preparation of each setting of
// the law's survey records, and one preparation of each menu of the law's records of returns.
const BLOCK={angles0:0,angles1:1};
const SETTING={survey00:'00',survey01:'01',survey10:'10',survey11:'11'};
const MENU={returns00:'00',returns11:'11',returns55:'55',returns10:'10',returns15:'15'};
export const inputs=(level,seed)=>[{name:'seed',text:'As the seed draws it'},
  ...(level===0&&String(seed)==='1044'?[{name:'pole',text:'Opposite pole at home 2, slot 3'}]:[]),
  ...(level===0&&String(seed)==='321'?[{name:'entropy',text:'Fixed questions at homes 0 and 1'},
    {name:'angles0',text:'Two questions per home, block 0'},{name:'angles1',text:'Two questions per home, block 1'},
    ...Object.entries(SETTING).map(([name,s])=>({name,text:`Second replies asked ${s[0]} and ${s[1]}`})),
    ...Object.entries(MENU).map(([name,m])=>({name,text:`Home 0 asked ${m[0]} first and ${m[1]} last`}))]:[])];
function prepared(level,seed,input){
  if(level!==0) return null;
  if(input==='entropy') return String(seed)==='321'?entropy.shown().tape:null;
  if(Object.hasOwn(BLOCK,input)) return String(seed)==='321'?angles.shown(BLOCK[input]).tape:null;
  if(Object.hasOwn(SETTING,input)) return String(seed)==='321'?survey.shown(SETTING[input]).tape:null;
  if(Object.hasOwn(MENU,input)) return String(seed)==='321'?returns.shown(MENU[input]).tape:null;
  if(input!=='pole') return null;
  const [,slots]=law.opening(20,seed)[2];
  return {2:{poles:[null,null,law.opp[slots[2][1]]]}};
}
// live({level, seed, observer, input}): the kernel settles the sphere; the journal of the
// observer becomes a replay like the stored ones (the version at which each seal arrived,
// the pages of every home, the observer's own sums).
export function live({level,seed,observer,input='seed'}){
  const safe=Number.isSafeInteger(Number(seed));
  const prepare=prepared(level,seed,input);
  // an input this screen and seed do not have is the seeded one
  if(!prepare) input='seed';
  const run=settle(level,safe?Number(seed):BigInt(seed),{prepare}), n=run.n, obs=observer;
  if(!(Number.isInteger(obs)&&obs>=0&&obs<n)) throw Error(`This screen has homes 0 to ${n-1}.`);
  const version=new Uint16Array(n), pages=new Uint8Array(3*n);
  run.arrivals[obs].forEach((batch,r)=>{for(const i of batch) version[i]=4+r;});
  run.own.forEach((own,h)=>own.forEach(([x,q,y,w],k)=>{pages[3*h+k]=(x>0?1:0)|(y>0?2:0)|(w>0?4:0)|(q<<3);}));
  // requests one after another: 0 the same port, 1 a neighbouring one, 2 a far one, 3 the opposite
  const cls=(p,q)=>p===q?0:q===law.opp[p]?3:law.side(p,q)===1?1:2;
  const seals=[], sum=[], dis=[], comparison=[], cum=[0,0,0,0];
  for(const batch of run.arrivals[obs]){
    let s=0,d=0;
    for(const i of batch){
      const own=run.own[i];
      for(const page of own){s+=page[3];d+=page[3]<0?1:0;}
      for(const k of [1,2]){
        const c=cls(own[k-1][1],own[k][1]), changed=own[k-1][3]!==own[k][3];
        if(c===1||c===2){cum[0]++;if((c===1&&!changed)||(c===2&&changed)) cum[1]++;}
        else{cum[2]++;if((c===0&&!changed)||(c===3&&changed)) cum[3]++;}
      }
    }
    seals.push(batch.length);sum.push(s);dis.push(d);comparison.push(cum.slice());
  }
  const last=run.clocks[obs].at(-1);
  const meta={id:`live-L${level}-${seed}-${obs}-${input}`,live:true,input,law:'janus',kind:'sphere',level,depth:null,seed:safe?Number(seed):String(seed),homes:String(n),screen_homes:n,
    observer:{name:String(obs),label:`home ${obs}`,home:String(obs),local:obs},delivery:'complete',radius:null,settled:true,last_version:last,seals_held:n,
    own:run.own[obs],series:{first_version:4,seals,sum,disagreements:dis,comparison},predicted:{more_likely:(1+1/Math.sqrt(5))/2},
    prepared:run.prepared,digest:run.digest,source:null,mesh:{level,shift:0,flat:false,cells:n,complete:true},view:'every home'};
  return {meta,arrays:{version:{data:version},pages:{data:pages}},run};
}

// ---- the causal set of one observer
// The law's reader gets the observer's final seals and its last version, nothing else. It
// returns the arrows, their closure, the three scopes the law's command prints and the order
// witness. Added here: at which of its versions each event enters the past of the observer's
// record, the counts of that past version by version, and how the witness decided each pair.
const SPANS=64;
export function reconstruct(run,obs){
  const T=run.clocks[obs].at(-1), n=run.n, size=n*T, code=new Uint8Array(size*size);
  const data=causal.replayRun(law.replay(run,0),obs,{each(a,b,delta,span,ordered){
    if(span>=SPANS) throw Error('A path is longer than this drawing holds.');
    code[a*size+b]=1+2*span+(ordered?1:0);
  }});
  const past=data.past, e=(h,v)=>h*T+v-1, seen=new Uint8Array(size).fill(255), at=[{events:0,ordered:0,incomparable:0}];
  for(let v=1;v<=T;v++){
    const mask=past[e(obs,v)]|(1n<<BigInt(e(obs,v)));
    at.push(causal.counts(past,mask));
    let a=0;
    for(let x=mask;x>0n;x>>=32n,a+=32){let w=Number(x&0xffffffffn);for(let b=0;w;b++,w>>>=1) if((w&1)&&seen[a+b]===255) seen[a+b]=v;}
  }
  const d=readings.distance(data.contacts)[obs], col=Array.from({length:n},(_,h)=>h).sort((a,b)=>d.get(a)-d.get(b)||a-b), colOf=new Int32Array(n);
  col.forEach((h,j)=>{colOf[h]=j;});
  return {data,T,n,size,obs,seen,at,code,dist:d,colOf,rings:Math.max(...d.values()),arcs:data.dependencies,scopes:data.scopes,witness:data.witness,
    digest:data.digest,order:data.order_sha256,fit:null};
}

// The order witness on every pair, tallied by the gap of versions and the length of the
// shortest path, and by the version of the observer at which both events lie in its past.
// cells[t] counts the pairs inside the past of its record at version t; cells[T + 1] all pairs.
export function fit(L){
  if(L.fit) return L.fit;
  const {T,size,seen,code}=L, per=T*SPANS*2, grid=new Int32Array((T+2)*per);
  let widest=0;
  for(let a=0;a<size;a++){
    const u=a%T, first=seen[a];
    for(let b=0;b<size;b++){
      const c=code[a*size+b];
      if(!c) continue;
      const span=(c-1)>>1, enter=Math.min(T+1,Math.max(first,seen[b]));
      grid[enter*per+((b%T-u)*SPANS+span)*2+((c-1)&1)]++;
      if(span>widest) widest=span;
    }
  }
  const cells=[];
  let run=new Int32Array(per);
  for(let v=0;v<=T+1;v++){
    const next=run.slice();
    for(let k=0;k<per;k++) next[k]+=grid[v*per+k];
    cells.push(run=next);
  }
  const totals=cells.map(c=>{let o=0,u=0,low=Infinity;for(let d=0;d<T;d++) for(let s=0;s<SPANS;s++){const a=c[(d*SPANS+s)*2+1], b=c[(d*SPANS+s)*2];o+=a;u+=b;
    if(a) low=Math.min(low,d*(T+2)-s*(T+1));if(b) low=Math.min(low,s*(T+1)-d*(T+2));}return {ordered:o,unrelated:u,gap:low};});
  return L.fit={cells,totals,widest};
}

// ---- the bit words of the law's hierarchy reader, on the reconstructed order
// A reply carries its two signs as a word of two bits. For each nonempty set of the positions
// of a word the reader keeps one bit per record: is the number of records up to it, whose
// word is nonzero with every set bit inside the set, odd? Two bits give 3 such bits, those
// give 7, those give 127. words(L): the words of the observer's own records, the version of
// the observer at which each word first lies among the records up to its record, and the
// counts of different words in the three scopes of the law's reader.
export function words(L){
  if(L.words) return L.words;
  const {T,size,obs,seen}=L, past=L.data.past;
  const ids=Array.from({length:size},(_,e)=>{const a=hierarchy.ones(past[e]);a.push(e);return a;});
  const R=hierarchy.sequence(hierarchy.initial(L.data.seals,T),ids);
  const own=[0,1,2].map(k=>Array.from({length:T},(_,v)=>Number(R[k][obs*T+v])));
  const first=[0,1,2,3].map(k=>{
    const m=new Map();
    for(let a=0;a<size;a++){
      const w=R[k][a];
      if(!w||seen[a]===255) continue;
      const key=k<3?Number(w):w.toString(16);
      if(!m.has(key)||m.get(key)>seen[a]) m.set(key,seen[a]);
    }
    return m;
  });
  const count=first.map(m=>{const c=new Array(T+1).fill(0);for(const v of m.values()) c[v]++;for(let t=1;t<=T;t++) c[t]+=c[t-1];return c;});
  const rank=Array.from({length:T+1},(_,t)=>hierarchy.rank(own[2].slice(0,t)));
  const all=Array.from({length:size},(_,a)=>a), kinds=(k,list)=>{const set=new Set();for(const a of list){const w=R[k][a];if(w) set.add(String(w));}return set.size;};
  // common: the events up to the last record of every home, as the law's reader takes them
  let shared=null;
  for(let h=0;h<L.n;h++){const e=(h+1)*T-1, m=past[e]|(1n<<BigInt(e));shared=shared===null?m:shared&m;}
  const scopes=[['common',hierarchy.ones(shared)],['receiver',all.filter(a=>seen[a]!==255)],['reconstructed',all]].map(([name,list])=>({name,events:list.length,kinds:[0,1,2,3].map(k=>kinds(k,list))}));
  const missing=[];
  for(let w=1;w<128;w++) if(!first[2].has(w)) missing.push(w);
  return L.words={own,first,count,rank,scopes,missing};
}

// ---- the law's pair reader on 20 homes
// The net index of each of its two loops, read by the eight homes around them from the seals
// each holds at its own version v, and their forecast for version 7 from the 59 pages they
// hold at version 6. null where the reader stops, with its reason in stops.
export function loopReadings(run){
  if(run.n!==20) return null;
  const T=run.clocks[0].at(-1), index=[], stops={};
  for(let v=4;v<=T;v++){
    try{index[v]=pair.indices(new Map(pair.PATCH.map(h=>[h,pair.held(run,h,v)])));}catch(e){index[v]=null;stops[v]=e.message;}
  }
  let forecast;
  try{
    const f=pair.forecast(new Map(pair.PATCH.map(h=>[h,new Map(run.books[h][2].map(i=>[i,run.seals[i]]))])));
    forecast={predicted:f.predicted_v7,known:f.known_pages,legal:f.possible_pages.length,inputs:f.question_pole_count};
  }catch(e){
    forecast=null;
  }
  return {loops:pair.LOOPS,homes:pair.PATCH,index,stops,forecast,last:T};
}

// ---- entropy and openness of a summary of three pages (the law's entropy records)
// The record is on 20 homes with seed 321. A is the first reply of home 0; B and C are the
// first and second replies of home 1. An experimenter fixes their questions, 1, 1 and 0, and
// the opening directions of the two homes.
// entropyRun(run): the three pages of the run on the screen, read as the law reads them, from
// the seal of home 1 and from the last book of home 19, with the word of their nine signs.
// Fails where the run is not the preparation of that record which the player shows.
export function entropyRun(run){
  const plan=entropy.shown(), pages=entropy.triple(law.replay(run,2)), word=entropy.word(pages);
  if(run.n!==20||word!==entropy.direct(plan.arm).words[plan.setting]) throw Error('The run on the screen is not the preparation of the entropy record.');
  // which home a reply went to: from the contacts of the screen
  const to=[run.near[0][0],run.near[1][0],run.near[1][1]];
  return {arm:plan.arm,poles:plan.poles,setting:plan.setting,word,signs:entropy.signs(word),k:entropy.k(word),
    pages:[['A',0,1],['B',1,1],['C',1,2]].map(([name,home,reply],i)=>({name,home,reply,to:to[i],page:pages[i]}))};
}
// entropyStudy(): what does not depend on the run on the screen. The words of all 8,640
// preparations are worked out from the inputs of the two authors with the law's response
// and no screen is settled for them (entropy.study). For the labels, which of A, B and C the
// record of each home fixes at each of its versions 1 to 9, the kernel settles 64 screens:
// the first pole setting of each word of the openings 00 (entropy.books, entropy.labels).
let STUDY=null;
export function entropyStudy(){
  if(STUDY) return STUDY;
  const s=entropy.study(), masks=entropy.labels(entropy.books('00'));
  const flat=m=>({labels:m.labels,H:m.H.value,openness:m.openness.value,H_slope:m.H_slope.value,openness_slope:m.openness_slope.value,
    checks:m.checks.map(c=>({t:c.parameter.value,dH:c.dH.value,dOmega:c.dOmega.value,KL:c.KL.value}))});
  return STUDY={runs:s.runs,a:entropy.A,b:entropy.B,groups:s.groups,pairs:s.pairs,masks,ceiling:s.ceiling,
    three:{A:{...flat(s.triples.projections.A),...s.three.A},B:{...flat(s.triples.projections.B),...s.three.B}}};
}

// ---- the angle between two questions, read from one mark (the law's angle records)
// The record is on 20 homes with seed 321. An experimenter gives every home the three
// questions a, a and b of one ordered pair, and all homes one setting of the three private
// poles, each of the 12³ in turn. The 40 ordered pairs make two blocks of 20 homes.
// anglesRun(run, obs, input): what home obs reads on the run on the screen from the seals it
// holds at its last version, one row per author: the version of obs at which the seal came,
// the two question labels, the three pairs of signs of the author's pages and the mark, 1
// where those pairs are all different (angles.held, which reads as the law's reader does).
// Fails where the run is not the preparation of that block which the player shows: the pages
// of every home have to be the pages its own input gives by the law's response.
export function anglesRun(run,obs,input){
  const block=BLOCK[input], plan=angles.shown(block);
  if(run.n!==20||!angles.start(block,plan.poles).every((own,h)=>same(law.replies(own),run.own[h]))) throw Error('The run on the screen is not the preparation of the angle record.');
  return {block,poles:plan.poles,setting:plan.setting,rows:angles.held(run,obs,run.clocks[obs].at(-1))};
}
// anglesStudy(): what does not depend on the run on the screen (angles.study). The pages of
// all 6,912 preparations of the law's two angle blocks and of its prepared check of one author
// are worked out from each home's own input with the law's response, and no screen is settled.
// tapes: the settings of three poles. den: the denominator of the table of cosines, whose
// entries [a, b] stand for (a + b·√5)/den; the table with equal weight per tape is over `tapes`.
let ANGLES=null;
export function anglesStudy(){
  if(ANGLES) return ANGLES;
  const s=angles.study();
  return ANGLES={...s,tapes:12**3,den:angles.DEN,screens:s.runs+s.prepared.reduce((n,p)=>n+p.runs,0)};
}

// ---- a statistical area from later replies (the law's survey records)
// The record is on 20 homes with seed 321. A and B are the first replies of homes 0 and 1, U
// and V their second replies. An experimenter fixes the directions the two homes open on, the
// requests of the four pages and the poles of A and B, and runs through the poles of U and V.
// A setting names the requests of U and V.
// surveyRun(run, obs, input): the four pages of the run on the screen, read as the law's
// collector reads them from the last book of home 19 (survey.collect.delivered), and for each
// version of home obs which of them its records hold: its own replies up to its version 3,
// then the pages its seals carry (survey.held). Fails where the run is not the preparation of
// that setting which the player shows: the four pages have to be those the inputs of homes 0
// and 1 give by the law's response.
export function surveyRun(run,obs,input){
  const setting=SETTING[input], plan=survey.shown(setting), R=law.replay(run,2);
  const pages=run.n===20?survey.collect.delivered(new Map(R.books[19].at(-1).map(i=>[i,R.seals[i]]))):null;
  if(!pages||!same(pages,survey.pages(survey.start(setting,plan.preparation)))) throw Error('The run on the screen is not the preparation of the survey record.');
  // which home a reply went to: from the contacts of the screen
  const to=[run.near[0][0],run.near[1][0],run.near[0][1],run.near[1][1]];
  const held=run.clocks[obs].map(v=>survey.held(R,obs,v).map((p,i)=>p?survey.NAMES[i]:'').join(''));
  const [arm,f,g,u,v]=plan.preparation;
  return {setting,requests:[...setting].map(Number),arm,first:[f,g],second:[u,v],place:plan.place,count:survey.preparations().length,word:survey.word(pages),held,
    pages:[['A',0,1],['B',1,1],['U',0,2],['V',1,2]].map(([name,home,reply],i)=>({name,home,reply,to:to[i],page:pages[i],since:held.findIndex(x=>x.includes(name))+1}))};
}
// surveyStudy(): what does not depend on the run on the screen and is worked out here
// (survey.study). The four pages of all 9,216 preparations follow from the inputs of homes 0
// and 1 by the law's response, and no screen is settled: per setting the different words of
// a pair of openings and the exact means of the products of decisions. Then the leading model
// on the symmetric line at the gain of the record's example, at 199 values of z. The audit of
// the law, with its certificates, takes seconds of exact arithmetic; the player reads its
// result from data/janus/survey.json, which the check of the readers holds against them.
let SURVEY=null;
export function surveyStudy(){
  if(SURVEY) return SURVEY;
  const s=survey.study();
  return SURVEY={...s,readers:survey.READERS,per:s.settings[0].trials};
}

// ---- an entropy change predicted from two returns (the menu records of the law's modular note)
// The record is on 20 homes with seed 321. An experimenter gives home 0 one port e as the
// direction it opens on, as its first question and as the pole of its first reply, and a port
// f as its last question. A menu names e and f. The second question of home 0 and the poles
// of its second and third reply run through all 12³ settings.
// returnsRun(run, obs, input): the three pages of home 0 on the run on the screen, read as the
// law's collector reads them from the last book of home 19 (returns.collect.read), and for
// each version of home obs how many of them its records hold: its own replies up to its
// version 3, then the start of the three that its seals carry (returns.held). Fails where the
// run is not the preparation of that menu which the player shows: the pages of every home
// have to be the pages its own input gives by the law's response.
export function returnsRun(run,obs,input){
  const menu=MENU[input], plan=returns.shown(menu), begin=returns.start(plan.first,plan.last,plan.preparation), R=law.replay(run,2);
  const pages=run.n===20?returns.collect.read(new Map(R.books[19].at(-1).map(i=>[i,R.seals[i]])),returns.contacts()):null;
  if(!pages||!begin.every((own,h)=>same(law.replies(own),run.own[h]))||!same(pages,run.own[0])) throw Error('The run on the screen is not the preparation of the record of two returns.');
  const held=run.clocks[obs].map(v=>returns.held(R,obs,v).length), [q,u,v]=plan.preparation;
  // oblique: the second question is neither the first nor the last question nor a port opposite to one of them
  // to: which home a reply went to, from the contacts of the screen
  return {menu,first:plan.first,last:plan.last,question:q,oblique:[plan.first,plan.last].every(p=>q!==p&&q!==law.opp[p]),poles:[plan.first,u,v],
    place:plan.place,count:12**3,word:returns.word(pages),held,
    pages:pages.map((page,k)=>({reply:k+1,to:run.near[0][k],page,since:held.findIndex(n=>n>k)+1}))};
}
// returnsStudy(): what does not depend on the run on the screen (returns.study). The three
// pages of all 8,640 preparations of the five menus follow from the input of home 0 by the
// law's response, and no screen is settled; the result of the law's reader is worked out from
// those words here, in a fraction of a second. opposite: the port opposite to each port.
let RETURNS=null;
export function returnsStudy(){
  if(RETURNS) return RETURNS;
  return RETURNS={...returns.study(),per:12**3,opposite:[...law.opp]};
}

// ---- drawings
// G.pad, where the page sets it, is the room its label takes at the top and its legend at the bottom.
const text=(ctx,s,x,y,align='left',colour='#9ab4b5')=>{ctx.font=MONO;ctx.fillStyle=colour;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y);};
const room=G=>G.pad||{top:52,bottom:34};

// Every event the observer reconstructs, one column per home (nearest first), one row per
// version, with the arrows. Bright: its record at version t and what precedes it.
export function drawCausal(G,L,t,who){
  const ctx=G.ctx,width=G.width,height=G.height,{T,n,obs,seen,arcs,colOf,dist,rings}=L, Lm=46,Rt=14,T0=room(G).top+12,B=room(G).bottom+48;
  const colW=(width-Lm-Rt)/n,rowH=(height-T0-B)/Math.max(1,T-1),rad=n<=20?4.2:2.4, now=Math.min(t,T);
  const X=h=>Lm+(colOf[h]+.5)*colW,Y=v=>height-B-(v-1)*rowH, me=t>=1?obs*T+now-1:-1, mine=a=>t>=1&&seen[a]<=now;
  ctx.lineWidth=1;
  for(const bright of [false,true]){
    ctx.strokeStyle=bright?'rgba(128,231,238,.5)':'rgba(128,160,170,.12)';
    ctx.beginPath();
    for(const [a,b] of arcs){if(mine(b)!==bright) continue;ctx.moveTo(X(Math.floor(a/T)),Y(a%T+1));ctx.lineTo(X(Math.floor(b/T)),Y(b%T+1));}
    ctx.stroke();
  }
  for(let a=0;a<n*T;a++){
    const h=Math.floor(a/T),v=a%T+1,own=mine(a);
    ctx.fillStyle=a===me?'#ffffff':own?(v<=3?'#ffc57c':v===4?'#3fd1b1':'#80e7ee'):v<=t?'#3b6166':'#22393c';
    ctx.beginPath();ctx.arc(X(h),Y(v),a===me?rad+2:rad,0,2*Math.PI);ctx.fill();
  }
  for(let v=1;v<=T;v++) if(T<=12||v%2===1||v===T) text(ctx,String(v),Lm-12,Y(v),'right');
  ctx.save();ctx.translate(12,height/2);ctx.rotate(-Math.PI/2);text(ctx,'version of each home',0,0,'center');ctx.restore();
  for(let d=0;d<=rings;d++){
    const xs=[];for(let h=0;h<n;h++) if(dist.get(h)===d) xs.push(X(h));
    const a=Math.min(...xs),b=Math.max(...xs);
    ctx.strokeStyle='#34575b';ctx.beginPath();ctx.moveTo(a-colW*.35,height-B+12);ctx.lineTo(b+colW*.35,height-B+12);ctx.stroke();
    text(ctx,String(d),(a+b)/2,height-B+23,'center');
  }
  text(ctx,`contacts from ${who}, found by matching receipts`,width-Rt,height-B+38,'right');
}

// The witness as a cone: every pair of events in the observer's past, by the gap of their
// versions (upward) and the length of the shortest path between them (to the right).
const WARM=[255,197,124], COOL=[128,231,238];
export function drawFit(G,L,t){
  const ctx=G.ctx,{T}=L,F=fit(L),now=Math.max(0,Math.min(t,T)),c=F.cells[now], Lm=62,Rt=20,T0=room(G).top+10,B=room(G).bottom+46;
  const cols=F.widest+1,cw=(G.width-Lm-Rt)/cols,ch=(G.height-T0-B)/T, X=s=>Lm+s*cw,Y=d=>G.height-B-(d+1)*ch;
  let top=1;
  for(let k=0;k<c.length;k++) if(c[k]>top) top=c[k];
  const numbers=cw>=30&&ch>=15;
  for(let d=0;d<T;d++) for(let s=0;s<cols;s++){
    const o=c[(d*SPANS+s)*2+1],u=c[(d*SPANS+s)*2],count=o+u;
    ctx.fillStyle='rgba(52,87,91,.16)';ctx.fillRect(X(s)+.5,Y(d)+.5,cw-1,ch-1);
    if(!count) continue;
    const k=.22+.78*Math.log(1+count)/Math.log(1+top),rgb=o?WARM:COOL;
    ctx.fillStyle=`rgba(${rgb[0]},${rgb[1]},${rgb[2]},${k.toFixed(3)})`;ctx.fillRect(X(s)+.5,Y(d)+.5,cw-1,ch-1);
    if(numbers){ctx.font='9.5px "IBM Plex Mono",ui-monospace,Menlo,monospace';ctx.fillStyle=k>.55?'#061012':'#d8ecec';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(count>=10000?`${Math.round(count/1000)}k`:String(count),X(s)+cw/2,Y(d)+ch/2+.5);}
  }
  // the edge of the cone: a path as long as the gap of versions, with tubes of length (T+1)/(T+2) per version;
  // and the same edge with tubes a third as long, which would join pairs that have no order
  const edge=(slope,colour,dash)=>{
    const far=Math.min(cols-1,(T-1)*slope);
    ctx.strokeStyle=colour;ctx.lineWidth=1.4;ctx.setLineDash(dash);ctx.beginPath();
    ctx.moveTo(X(0)+cw/2,Y(0)+ch/2);ctx.lineTo(X(far)+cw/2,Y(far/slope)+ch/2);ctx.stroke();ctx.setLineDash([]);
  };
  edge(3,'rgba(255,197,124,.75)',[2,4]);
  edge((T+2)/(T+1),'#ffffff',[5,4]);
  for(let d=0;d<T;d++) if(T<=12||d%2===0||d===T-1) text(ctx,String(d),Lm-10,Y(d)+ch/2,'right');
  const every=cols<=24?1:cols<=48?2:4;
  for(let s=0;s<cols;s+=every) text(ctx,String(s),X(s)+cw/2,G.height-B+14,'center');
  ctx.save();ctx.translate(14,(T0+G.height-B)/2);ctx.rotate(-Math.PI/2);text(ctx,'gap of versions between two events',0,0,'center');ctx.restore();
  text(ctx,'shortest path between them along the tubes, in version steps',Lm+(G.width-Lm-Rt)/2,G.height-B+34,'center');
}

// The region the observer has surveyed: every home whose seal it holds, at its place on the
// flat chart around the observer. A corner of the chart is raised to the version at which
// the first seal around it arrived, so the homes held make one surface that rises outward.
const EARLY=[63,209,177], LATE=[141,152,201];
// the corners of the chart, each with the earliest arrival among the homes around it
function chartCorners(R){
  if(R.chart) return R.chart;
  const n=R.n,P=R.P,id=new Int32Array(3*n),at=[],low=[];
  for(let i=0;i<n;i++) for(let k=0;k<3;k++){
    const o=9*i+3*k;
    let j=0;
    for(;j<at.length;j++) if(Math.abs(P[at[j]]-P[o])<1e-5&&Math.abs(P[at[j]+1]-P[o+1])<1e-5&&Math.abs(P[at[j]+2]-P[o+2])<1e-5) break;
    if(j===at.length){at.push(o);low.push(Infinity);}
    id[3*i+k]=j;
    if(R.first[i]) low[j]=Math.min(low[j],R.first[i]);
  }
  return R.chart={id,low};
}
export function drawGrowth(G,R,t,cam){
  const ctx=G.ctx,n=R.n,W=R.W,pad=room(G),free=Math.max(40,G.height-pad.top-pad.bottom),{id,low}=chartCorners(R);
  const rr=Math.min(G.width/2.2,free/1.75)*cam.zoom,cx=G.width/2+cam.pan[0],oy=pad.top+free*.66+cam.pan[1];
  const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),H=1.25,span=Math.max(1,W-4);
  const proj=(u,v,h)=>{const x=u*c+v*s,zz=-u*s+v*c,y=(h-.5)*H;return [cx+rr*x,oy-rr*(y*cp-zz*sp),y*sp+zz*cp];};
  const lo=proj(0,0,0),hi=proj(0,0,1),tris=[],now=Math.min(t,W);
  for(let i=0;i<n;i++){
    const a=R.first[i];
    if(!a||a>t||R.far[i]) continue;
    const q=[0,1,2].map(k=>proj(R.Q[6*i+2*k],R.Q[6*i+2*k+1],(low[id[3*i+k]]-4)/span)),x=(a-4)/span;
    tris.push([q[0][2]+q[1][2]+q[2][2],a===now&&a>4?[197,255,255]:[EARLY[0]+(LATE[0]-EARLY[0])*x,EARLY[1]+(LATE[1]-EARLY[1])*x,EARLY[2]+(LATE[2]-EARLY[2])*x],q[0],q[1],q[2]]);
  }
  tris.sort((a,b)=>a[0]-b[0]);
  ctx.globalAlpha=.92;
  for(const q of tris){
    ctx.fillStyle=`rgb(${q[1][0]|0},${q[1][1]|0},${q[1][2]|0})`;ctx.strokeStyle='rgba(6,16,18,.6)';ctx.lineWidth=.8;
    ctx.beginPath();ctx.moveTo(q[2][0],q[2][1]);ctx.lineTo(q[3][0],q[3][1]);ctx.lineTo(q[4][0],q[4][1]);ctx.closePath();ctx.fill();ctx.stroke();
  }
  ctx.globalAlpha=1;
  // the versions of the observer, upward
  ctx.strokeStyle='rgba(197,255,255,.5)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(lo[0],lo[1]);ctx.lineTo(hi[0],hi[1]);ctx.stroke();
  for(let v=4;v<=W;v++){const p=proj(0,0,(v-4)/span);ctx.fillStyle=v<=t?'#ffffff':'#4b7377';ctx.beginPath();ctx.arc(p[0],p[1],v===now?4:2,0,2*Math.PI);ctx.fill();}
  text(ctx,`version ${fmt(W)}`,hi[0]+9,hi[1],'left','#d8ecec');text(ctx,'version 4',lo[0]+9,lo[1]+11,'left','#d8ecec');
}

// The bit words: above, the words of the observer's own records, one column per version;
// below, which of the 3, 7 and 127 words occur among the records up to its record.
export function drawWords(G,L,t,who){
  const ctx=G.ctx,W=words(L),{T}=L,pad=room(G),now=Math.max(0,Math.min(t,T));
  const x0=112,x1=G.width-18,top=pad.top+30,bottom=G.height-pad.bottom-8,free=Math.max(120,bottom-top);
  const ch=Math.max(6,Math.min(21,(free-150)/19.5)),cw=(x1-x0)/T,tone=[[255,197,124],[63,209,177],[128,231,238]];
  const cell=(x,y,w,h,colour)=>{ctx.fillStyle=colour;ctx.fillRect(x+1,y+1,Math.max(1,w-2),Math.max(1,h-2));};
  const shade=(rgb,a)=>`rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
  let y=top;
  text(ctx,`the words of the records of ${who}`,x0,y-16,'left','#d8ecec');
  [[0,2,'two signs'],[1,3,'first step'],[2,7,'second step']].forEach(([k,bits,name])=>{
    for(let b=0;b<bits;b++,y+=ch) for(let v=1;v<=T;v++){
      const on=(W.own[k][v-1]>>b)&1;
      cell(x0+(v-1)*cw,y,cw,ch,v>now?'rgba(52,87,91,.13)':on?(v===now?'#ffffff':shade(tone[k],.95)):'rgba(52,87,91,.42)');
    }
    text(ctx,name,x0-10,y-bits*ch/2,'right');
    y+=ch*.5;
  });
  for(let v=1;v<=T;v++) if(T<=12||v%2===1||v===T) text(ctx,String(v),x0+(v-.5)*cw,y+5,'center');
  text(ctx,'version',x0-10,y+5,'right');
  y+=52;
  text(ctx,`different words among the records up to its record at version ${now}`,x0,y-16,'left','#d8ecec');
  const lit=(k,key)=>{const f=W.first[k].get(key);return f===undefined||f>now?'rgba(52,87,91,.3)':f===now?'#ffffff':shade(tone[k],.35+.6*(f/T));};
  const side=Math.min(ch*1.15,(x1-x0)/32);
  [[0,3],[1,7]].forEach(([k,total])=>{
    for(let w=1;w<=total;w++) cell(x0+(w-1)*side,y,side,side,lit(k,w));
    text(ctx,`${W.count[k][now]} of ${total}`,x0-10,y+side/2,'right');
    y+=side+6;
  });
  const gw=(x1-x0)/32, gh=Math.max(6,Math.min(side,(bottom-y)/4));
  for(let w=1;w<128;w++) cell(x0+((w-1)%32)*gw,y+Math.floor((w-1)/32)*gh,gw,gh,lit(2,w));
  text(ctx,`${W.count[2][now]} of 127`,x0-10,y+2*gh,'right');
}
