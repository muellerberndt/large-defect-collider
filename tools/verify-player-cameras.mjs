/** Shipped cameras, the relations the decoder enforces, and a mutation run that shows each refusal is needed. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {decodeCamera,fitCamera,arrivals,repairs,comparison} from '../docs/LSS/player-camera.js';
import {catalogueCameraParams} from '../docs/LSS/catalogue-camera-link.js';
import {loadMaterialPortChart} from '../docs/LSS/material-ports.js';

const missing=-128,calibrated=[0,1,-3];
const status=w=>w>>4,own=w=>w&3,far=w=>(w>>2)&3,word=(st,o,f)=>st<<4|f<<2|o;
const setStatus=(n,s,st)=>{n[6][s]=n[6][s]&15|st<<4;};

// The alterations. Each one turns a packet into one that the release producer cannot write. Where the packet
// offers the place for it, an alteration breaks one relation only, so the decoder refuses it with that relation's
// message and a decoder without that refusal accepts it. `suite` returns the relations it exercised and the
// alterations for which the packet has no place.
export function suite(decode,packet,name,chart){
  const at=new Map(packet.nodes.map((n,i)=>[n[0],i])),row=o=>packet.nodes[at.get(o)];
  const whole=n=>n[4].every(p=>p!=null&&at.has(p)),unbooked=n=>n[8][7]===missing;
  const strictSlot=n=>[0,1,2].find(s=>status(n[6][s])===1),home=n=>n[9]?.[2];
  // A gateway between two owners that have a row for every peer and no booked transfer.
  const seam=test=>{
    for(const a of packet.nodes)if(whole(a)&&unbooked(a))for(let s=0;s<3;s++){
      const b=row(a[4][s]),t=a[5][s];
      if(whole(b)&&unbooked(b)&&test(a,s,b,t))return {a:a[0],s,b:b[0],t};
    }
  };
  const owner=test=>packet.nodes.find(n=>whole(n)&&test(n))?.[0];
  const applied=new Map(),skipped=[];
  const refuses=(relation,label,place,change,options)=>{
    if(place==null){skipped.push(label);return;}
    const altered=structuredClone(packet),index=new Map(altered.nodes.map((n,i)=>[n[0],i])),node=o=>altered.nodes[index.get(o)];
    change(altered,node,place);
    assert.throws(()=>decode(altered,options),{message:relation},name+': '+label);
    applied.set(relation.source,(applied.get(relation.source)??0)+1);
  };
  assert.equal(decode(packet).cells.length,packet.nodes.length,name+': the unaltered packet');

  const any=owner(()=>true),free=owner(unbooked),booked=owner(n=>!unbooked(n));
  const quiet=seam((a,s)=>status(a[6][s])===0),abstained=seam((a,s)=>status(a[6][s])===3);
  const strict=seam((a,s)=>status(a[6][s])===1&&a[8][s]===3);   // `a` is the double, its reading is +3

  refuses(/^Unexpected camera source/,'another release',true,p=>{p.release+='x';});
  refuses(/^Unexpected camera source/,'unregistered run name',true,p=>{p.run='level202-r0';});
  refuses(/^A camera owner has two rows/,'duplicated owner row',true,p=>{p.nodes.push(structuredClone(p.nodes[0]));});
  refuses(/^The camera centre has no row/,'centre without a row',true,p=>{p.center=-1;});

  refuses(/^Invalid material ports/,'repeated material port',any,(p,node,o)=>{node(o)[3][1]=node(o)[3][0];});
  refuses(/^Invalid material ports/,'material port twelve',any,(p,node,o)=>{node(o)[3][2]=12;});
  if(chart){
    assert.equal(decode(packet,{ports:chart}).cells.length,packet.nodes.length,name+': the port chart');
    refuses(/^Material ports differ from the port chart/,'relabelled ports',any,(p,node,o)=>{const m=node(o)[3];node(o)[3]=[m[1],m[2],m[0]];},{ports:chart});
    refuses(/^Material ports differ from the port chart/,'owner without a chart answer',true,()=>{},{ports:()=>null});
  }

  const single=n=>unbooked(n)&&(home(n)??1)===1&&n[6].every(w=>own(w)===1);
  refuses(/^Invalid charge reading/,'uncalibrated charges',owner(single),(p,node,o)=>{node(o)[8][5]+=5;node(o)[8][6]+=5;});
  refuses(/^Invalid charge reading/,'both charges erased',owner(n=>single(n)&&n[8][5]===n[8][6]),(p,node,o)=>{node(o)[8][5]=node(o)[8][6]=missing;});
  for(const value of [-4,-2,-1,2,3,4])refuses(/^Invalid charge reading/,'charge of '+value+' thirds',owner(n=>single(n)&&n[8][5]===n[8][6]),(p,node,o)=>{node(o)[8][5]=node(o)[8][6]=value;});
  refuses(/^Invalid charge reading/,'ninth electric entry',any,(p,node,o)=>{node(o)[8].push(0);});

  const plain=n=>n[9]&&strictSlot(n)===undefined;
  refuses(/^Home load and charge disagree/,'home load three',owner(plain),(p,node,o)=>{node(o)[9][2]=3;});
  refuses(/^Home load and charge disagree/,'vacant home load of a charged owner',owner(n=>plain(n)&&home(n)===1&&n[8][5]!==0),(p,node,o)=>{node(o)[9][2]=0;});
  refuses(/^Home load and charge disagree/,'double home load without the double’s charge',owner(n=>plain(n)&&home(n)===1&&n[8][5]!==-3),(p,node,o)=>{node(o)[9][2]=2;});

  refuses(/^Invalid booked transfer/,'booked slot outside the cell',free,(p,node,o)=>{const e=node(o)[8];e[7]=7;e[3]=5;e[4]=9;});
  refuses(/^Invalid booked transfer/,'booked readings without a booked slot',free,(p,node,o)=>{const e=node(o)[8];e[3]=5;e[4]=9;});
  refuses(/^Invalid booked transfer/,'booked return differs from the gateway reading',booked,(p,node,o)=>{node(o)[8][4]+=1;});

  // Exchanging two slots of one owner, with the reverse slots of both peers, keeps every reciprocal relation.
  // The native subdivision alone tells which peer sits at which slot.
  refuses(/^Native geometry disagrees/,'two slots exchanged at one owner',any,(p,node,o)=>{
    const n=node(o);
    for(const column of [4,5,6,7,8])[n[column][0],n[column][1]]=[n[column][1],n[column][0]];
    if(n[8][7]===0||n[8][7]===1)n[8][7]=1-n[8][7];
    for(const s of [0,1])node(n[4][s])[5][n[5][s]]=s;
  });
  refuses(/^Native geometry disagrees/,'changed reverse slot',quiet,(p,node,{a,s})=>{node(a)[5][s]=(node(a)[5][s]+1)%3;});
  refuses(/^Native geometry disagrees/,'changed peer',quiet,(p,node,{a,s})=>{node(a)[4][s]=node(a)[4][(s+1)%3];});
  if(packet.run!=='level2')refuses(/^Native geometry disagrees/,'gateway hidden at both ends',quiet,(p,node,{a,s,b,t})=>{node(a)[4][s]=node(b)[4][t]=null;});

  const remote=quiet&&quiet.b!==packet.center?quiet:seam((a,s,b)=>b[0]!==packet.center);
  refuses(/^Missing peer row/,'named peer without a row',remote,(p,node,{b})=>{p.nodes=p.nodes.filter(n=>n[0]!==b);});
  if(packet.run==='level2')refuses(/^Missing peer row/,'complete sphere with an open gateway',remote,(p,node,{b})=>{
    p.nodes=p.nodes.filter(n=>n[0]!==b);for(const n of p.nodes)n[4]=n[4].map(x=>x===b?null:x);});

  refuses(/^Unknown service status/,'service status two',quiet,(p,node,{a,s,b,t})=>{setStatus(node(a),s,2);setStatus(node(b),t,2);});
  refuses(/^Unknown service status/,'service status above three',quiet,(p,node,{a,s,b,t})=>{setStatus(node(a),s,9);setStatus(node(b),t,9);});

  refuses(/^Invalid load word/,'load word three',quiet,(p,node,{a,s,b,t})=>{node(a)[6][s]|=3;node(b)[6][t]|=12;});
  refuses(/^Invalid load word/,'double word at an owner without the double’s charge',
    seam((a,s)=>status(a[6][s])===0&&a[8][5]!==-3&&far(a[6][s])!==0),
    (p,node,{a,s,b,t})=>{node(a)[6][s]=node(a)[6][s]&~3|2;node(b)[6][t]=node(b)[6][t]&~12|8;});
  refuses(/^Invalid load word/,'vacancy word at a charged owner',
    seam((a,s)=>status(a[6][s])===0&&a[8][5]!==0&&far(a[6][s])!==2),
    (p,node,{a,s,b,t})=>{node(a)[6][s]&=~3;node(b)[6][t]&=~12;});

  refuses(/^Invalid service receipt/,'zero reading on an abstained gateway',abstained,(p,node,{a,s,b,t})=>{node(a)[8][s]=node(b)[8][t]=0;});
  refuses(/^Invalid service receipt/,'rank on an abstained gateway',abstained,(p,node,{a,s,b,t})=>{node(a)[7][s]=node(b)[7][t]=900;});
  refuses(/^Invalid service receipt/,'served gateway with rank zero',quiet,(p,node,{a,s,b,t})=>{node(a)[7][s]=node(b)[7][t]=0;});
  refuses(/^Invalid service receipt/,'served gateway with a fractional rank',quiet,(p,node,{a,s,b,t})=>{node(a)[7][s]=node(b)[7][t]=900.5;});
  refuses(/^Invalid service receipt/,'strict reading erased with the charge restored',strict,(p,node,{a,s,b,t})=>{
    node(a)[8][s]=node(b)[8][t]=missing;node(a)[8][6]-=3;node(b)[8][6]+=3;});

  let twice;
  for(const a of packet.nodes)if(!twice&&whole(a))for(const s of [0,1,2])for(const u of [0,1,2]){
    if(twice||s===u||status(a[6][s])===3||status(a[6][u])===3)continue;
    const b=row(a[4][s]),t=a[5][s];
    if(b[7].every((r,k)=>k===t||status(b[6][k])===3||r!==a[7][u]))twice={a:a[0],s,u,b:b[0],t};
  }
  refuses(/^Two services of one owner share a rank/,'two services of one owner with one rank',twice,(p,node,{a,s,u,b,t})=>{node(a)[7][s]=node(b)[7][t]=node(a)[7][u];});

  let transfer;
  for(const f of [3,1,-1,-3])if(!transfer){
    const place=seam((a,s,b)=>status(a[6][s])===0&&calibrated.includes(a[8][6]+f)&&calibrated.includes(b[8][6]-f));
    if(place)transfer={...place,f};
  }
  refuses(/^Invalid quiet service/,'balanced transfer on a quiet gateway',transfer,(p,node,{a,s,b,t,f})=>{
    node(a)[8][s]=f;node(b)[8][t]=-f;node(a)[8][6]+=f;node(b)[8][6]-=f;});
  refuses(/^Invalid quiet service/,'quiet service between a double and a vacancy',
    seam((a,s,b)=>status(a[6][s])===0&&a[8][5]===-3&&b[8][5]===0),
    (p,node,{a,s,b,t})=>{node(a)[6][s]=word(0,2,0);node(b)[6][t]=word(0,0,2);});

  // A second strict write that satisfies every other relation: the writer keeps its home load in the word, and
  // the peer has the opposite home load, the matching charge and no strict write of its own.
  let second;
  for(const a of packet.nodes)if(!second&&whole(a)&&strictSlot(a)!==undefined){
    const h=own(a[6][strictSlot(a)]);
    for(const u of [0,1,2]){
      if(second||status(a[6][u])!==0)continue;
      const b=row(a[4][u]),t=a[5][u];
      if(strictSlot(b)===undefined&&b[8][5]===(h===2?0:-3)&&(home(b)??2-h)===2-h)second={a:a[0],u,b:b[0],t,h};
    }
  }
  refuses(/^Two strict services/,'second strict write at one owner',second,(p,node,{a,u,b,t,h})=>{node(a)[6][u]=word(1,h,2-h);node(b)[6][t]=word(1,2-h,h);});

  refuses(/^Invalid strict service/,'strict status between two owners that are no double and vacancy',
    seam((a,s,b)=>status(a[6][s])===0&&strictSlot(a)===undefined&&strictSlot(b)===undefined),
    (p,node,{a,s,b,t})=>{setStatus(node(a),s,1);setStatus(node(b),t,1);});
  refuses(/^Invalid strict service/,'strict write of a double facing a single',
    seam((a,s,b)=>status(a[6][s])===0&&own(a[6][s])===2&&far(a[6][s])===1&&strictSlot(a)===undefined&&strictSlot(b)===undefined),
    (p,node,{a,s,b,t})=>{setStatus(node(a),s,1);setStatus(node(b),t,1);});
  refuses(/^Invalid strict service/,'home load of a strict writer changed to a single',owner(n=>n[9]&&strictSlot(n)!==undefined),(p,node,o)=>{node(o)[9][2]=1;});

  refuses(/^Disagreeing service receipts/,'one-sided rank',quiet,(p,node,{a,s})=>{node(a)[7][s]+=1000;});
  refuses(/^Disagreeing service receipts/,'one-sided receipt',seam((a,s)=>status(a[6][s])===0&&own(a[6][s])===1),
    (p,node,{a,s})=>{const w=node(a)[6][s];node(a)[6][s]=w&~12|(far(w)===1?2:1)<<2;});

  refuses(/^Disagreeing electric comparison/,'strict reading changed at the double alone',strict,(p,node,{a,s})=>{node(a)[8][s]=0;node(a)[8][6]-=3;});
  refuses(/^Disagreeing electric comparison/,'strict reading changed at the vacancy alone',strict,(p,node,{b,t})=>{node(b)[8][t]=0;node(b)[8][6]+=3;});

  refuses(/^Disagreeing booked transfer/,'one-sided booked reading',booked,(p,node,o)=>{node(o)[8][3]+=1;});
  refuses(/^Disagreeing booked transfer/,'booked transfer changed at both ends',booked,(p,node,o)=>{
    const n=node(o),slot=n[8][7];n[8][3]+=1;node(n[4][slot])[8][3]-=1;});
  refuses(/^Disagreeing booked transfer/,'booked transfer named at one end alone',booked,(p,node,o)=>{const e=node(o)[8];e[7]=e[3]=e[4]=missing;});

  // The booked slot moved to another gateway of the same owner, whose peer books an equal transfer elsewhere:
  // every reading still agrees with the peer it now names, and the naming alone is one-sided.
  let renamed;
  for(const x of packet.nodes)if(!renamed&&whole(x)&&!unbooked(x)){
    const s=x[8][7],y=row(x[4][s]);
    for(const u of [0,1,2]){
      if(renamed||u===s||x[8][u]!==x[8][s])continue;
      const z=row(x[4][u]);
      if(z[8][7]!==missing&&z[8][7]!==x[5][u]&&z[8][3]===y[8][3]&&z[8][4]===y[8][4]&&x[8][3]===x[8][u]+z[8][6]-x[8][6])renamed={o:x[0],u};
    }
  }
  refuses(/^Disagreeing booked transfer/,'booked transfer renamed to another gateway',renamed,(p,node,{o,u})=>{node(o)[8][7]=u;});

  refuses(/^Invalid primary charge budget/,'settled charge changed',free,(p,node,o)=>{const e=node(o)[8];e[6]=calibrated.find(c=>c!==e[6]);});
  return {applied,skipped};
}

const base=new URL('../docs/LSS/data/player-electric/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',base)));
// The frame rule of the pinned port chart answers for every key. A live camera has no file digest, so the
// decoder compares its port labels with this rule on every owner.
const chart=(await loadMaterialPortChart('l202',{base:new URL('../docs/LSS/data/',import.meta.url)})).rule;
const packets={},exercised=new Set();
for(const [name,receipt] of Object.entries(manifest.cameras)){
  const bytes=await readFile(new URL(name+'.json',base));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),receipt.sha256);
  const packet=packets[name]=JSON.parse(bytes);
  const camera=decodeCamera(packet);
  assert.equal(camera.cells.length,receipt.owners);
  assert.equal(camera.gateways.length,receipt.interior_gateways);
  const counts=[null,-3,0,3].map(value=>camera.gateways.filter(g=>g.outward===value).length);
  for(const count of counts)assert.ok(count>0);
  if(name==='journal'){
    camera.aperture=new Set(manifest.central_aperture);
    const close=fitCamera(camera),journal=arrivals(close);
    assert.equal(close.cells.length,126);assert.equal(close.gateways.length,173);
    // The replay of first receipts ends at the last version for which the cut holds every origin. Its counts are
    // those of the release journal: the close cut through version 8, the wide cut through version 82.
    assert.deepEqual([journal.last,journal.native.length,journal.central.at(-1).count],[8,9,86]);
    assert.equal(journal.central[0].count,1);
    const wide=arrivals(fitCamera(camera,82));
    assert.deepEqual([wide.last,wide.central.at(-1).count],[82,9510]);
    assert.deepEqual(wide.native.slice(0,13).map(f=>f.activeOffsets.length),[1,3,5,6,5,9,15,19,23,24,24,28,32]);
    assert.deepEqual(journal.native.map(f=>f.activeOffsets.length),wide.native.slice(0,9).map(f=>f.activeOffsets.length));
    assert.ok(repairs(close).tracks.length);
    // The repair replay of the close cut gives every served gateway its own stage, rank by rank and outward
    // from the centre within a rank, and reads the loads that both ends recorded.
    const served=close.gateways.filter(g=>g.rank!=null),fixed=repairs(close);
    assert.equal(served.length,153);
    assert.equal(fixed.native.length,1+served.length);assert.equal(fixed.central.length,fixed.native.length);
    assert.deepEqual(new Set(fixed.sequence),new Set(served));
    fixed.native.slice(1).forEach((f,i)=>{
      assert.equal(f.step,i+1);assert.deepEqual(f.events,[fixed.sequence[i]]);assert.equal(f.rank,f.events[0].rank);
      if(i)assert.ok(fixed.sequence[i-1].rank<=f.rank);
    });
    const tally=[0,0,0],strictTally=[0,0,0];
    for(const g of served){
      const c=comparison(g),word=g.receipts[0];
      // The peer holds the transposed word, so both ends report the same two loads.
      assert.deepEqual(c.loads,[word&3,(word>>2)&3]);assert.deepEqual([g.receipts[1]&3,(g.receipts[1]>>2)&3],[c.loads[1],c.loads[0]]);
      (g.strict?strictTally:tally)[c.difference]++;
      if(g.strict){assert.deepEqual(c.after,[1,1]);assert.equal(close.cells.find(x=>x.offset===c.from).initial_load,2);}
      else assert.deepEqual(c.after,c.loads);
    }
    // A strict service always joins a double and a vacancy; a quiet one compares loads at most one apart.
    assert.deepEqual([tally,strictTally],[[95,52,0],[0,0,6]]);
    assert.equal(fixed.native.filter(f=>f.comparison?.strict).length,fixed.tracks.length);
    for(const track of fixed.tracks)assert.equal(fixed.native[track.step].events[0],track.birth);
    // Each owner repairs at most once. A kept mismatch counts until either end is repaired.
    assert.equal(fixed.repairStep.size,12);
    assert.match(fixed.native.at(-1).reading,/^Loads .*: they match\. 6 repairs so far, 42 seams keep a mismatch\.$/);
    // A wide cut keeps one stage per rank.
    const wideRepairs=repairs(fitCamera(camera,82));
    assert.equal(wideRepairs.sequence,null);assert.equal(wideRepairs.native.length,58);
    assert.ok(wideRepairs.native.slice(1).every(f=>f.label==='Service '+f.rank));
  }
  if(name==='birth-level2'){
    const born=camera.gateways.find(g=>g.a===122&&g.b===125);
    assert.ok(born.strict);assert.equal(born.outward,3);
  }
  const {applied,skipped}=suite(decodeCamera,packet,name,packet.run==='level2'?null:chart);
  for(const relation of applied.keys())exercised.add(relation);
  console.log(name+': '+receipt.owners+' native owners, '+receipt.interior_gateways+' authenticated gateways, '+
    [...applied.values()].reduce((a,b)=>a+b)+' altered packets refused'+(skipped.length?' (no place for: '+skipped.join('; ')+')':''));
}

// Mutation run. Every refusal of the decoder is disabled in turn. The alterations must then fail on a small
// Level 202 cut or on the Level 2 sphere, which shows that some altered packet is stopped by that refusal alone.
const moduleURL=new URL('../docs/LSS/player-camera.js',import.meta.url),source=await readFile(moduleURL,'utf8');
const from=source.indexOf('export function decodeCamera'),to=source.indexOf('export async function loadCamera');
assert.ok(from>0&&to>from);
const inner=new Set(packets.journal.nodes.filter(n=>n[1]<=12).map(n=>n[0]));
const small={...packets.journal,nodes:packets.journal.nodes.filter(n=>inner.has(n[0])).map(n=>{const copy=structuredClone(n);copy[4]=copy[4].map(p=>inner.has(p)?p:null);return copy;})};
const trials=[['small Level 202 cut',small,chart],['birth-level2',packets['birth-level2'],null]];
for(const [name,packet,ports] of trials)suite(decodeCamera,packet,name,ports);
const folder=await mkdtemp(join(tmpdir(),'ldc-decoder-')),survivors=[],refusals=[];
try{
  for(let i=source.indexOf('throw Error(',from),k=0;i>=0&&i<to;i=source.indexOf('throw Error(',i+1),k++){
    const message=/^throw Error\('([^']*)'/.exec(source.slice(i))[1].replace(/ at $/,'');
    refusals.push(message);
    assert.ok([...exercised].some(relation=>new RegExp(relation).test(message)),'No alteration names the refusal: '+message);
    const file=join(folder,'mutant-'+k+'.mjs');
    await writeFile(file,(source.slice(0,i)+'void Error('+source.slice(i+12)).replace(/from '(\.\/[^']+)'/g,(all,path)=>"from '"+new URL(path,moduleURL).href+"'"));
    const mutant=(await import(pathToFileURL(file).href)).decodeCamera;
    let killed=false;
    for(const [name,packet,ports] of trials){
      try{suite(mutant,packet,name,ports);}catch(error){assert.ok(error instanceof assert.AssertionError,error);killed=true;break;}
    }
    if(!killed)survivors.push(message);
  }
}finally{await rm(folder,{recursive:true,force:true});}
assert.deepEqual(survivors,[],'The alterations pass on a decoder without these refusals.');
assert.equal(new Set(refusals).size,refusals.length);
console.log('mutation run: '+refusals.length+' refusals of the decoder, each needed by an altered packet');

const route=catalogueCameraParams({board:'l202',component_id:7,anchor_offset:21,anchor_address:'123456789012345678921',row_index:5000},
  {run:'level202-r7904',seams:[{first_offset:21,second_offset:20,second_address:'123456789012345678920'}]});
assert.deepEqual(route,{run:'level202-r7904',board:'l202',station:'123456789012345678921',row:'5000',partner:'123456789012345678920',id:'7'});
