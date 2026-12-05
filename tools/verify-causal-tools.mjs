// End-to-end checks of the headless causal set reader and of the player's causal replays.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,writeFileSync,rmSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {decodeCamera} from '../docs/LSS/player-camera.js';
import {setups} from '../docs/LSS/player-experiments.js';
import {causalReplay,causalLimits} from '../docs/LSS/player-causal.js';
import {enrolledBall} from '../docs/LSS/native-preparation.js';
import {causalSet,scopeEvents,orderStatistics,chartAgreement} from '../docs/LSS/causal-set.js';
import {searchChart} from '../docs/LSS/causal-chart.js';

const tool=fileURLToPath(new URL('causal-set.mjs',import.meta.url)),folder=mkdtempSync(join(tmpdir(),'ldc-causal-'));
let freshReading;
// The scratch folder goes away on every exit, also after a failed assertion.
process.on('exit',()=>rmSync(folder,{recursive:true,force:true}));
const run=(...args)=>spawnSync(process.execPath,[tool,...args],{encoding:'utf8',maxBuffer:1<<28});
const json=(...args)=>{const r=run(...args);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
const refused=(pattern,status,...args)=>{const r=run(...args);assert.equal(r.status,status,r.stdout.slice(0,200));assert.match(r.stderr,pattern);};

// Help names every command and every source of records.
{
  const help=run('--help');
  assert.equal(help.status,0);
  for(const word of ['summary','growth','events','check','canonical','interval','chart','--space','--searches','--level','--camera','--wiring','--order','--observer','--tip','--rule','--scope','--output'])assert.ok(help.stdout.includes(word),word);
  assert.equal(run().stdout,help.stdout);
  refused(/Unknown command/,2,'measure','--level','1');
  refused(/one of --level/,2,'summary','--level','1','--camera','journal');
  refused(/one of --level/,2,'summary');
  refused(/credited or consultations/,2,'summary','--level','1','--rule','fastest');
  refused(/interval or past/,2,'summary','--level','1','--scope','future');
}

// The same history from the seed, from the shipped camera and from plain ports.
{
  const seeded=json('summary','--level','202','--tip','16'),shipped=json('summary','--camera','journal','--tip','16');
  assert.deepEqual([seeded.interval.events,seeded.interval.ordered_pairs,seeded.interval.links,seeded.interior.events,seeded.past_events],[455,29682,1333,453,1951]);
  assert.deepEqual(shipped.interval,seeded.interval);
  assert.deepEqual([seeded.tip,shipped.tip],[{requested:16,used:16,last_certified:16,journal_sealed:false},{requested:16,used:16,last_certified:82,journal_sealed:false}]);
  assert.equal(seeded.observer.offset,1597151118);assert.match(seeded.observer.native_address,/^5660194798\d+3758$/);
  assert.equal(seeded.source.seed,'2026120202');assert.match(seeded.source.preparation,/registered seed/);
  const manifest=JSON.parse(readFileSync(new URL('../docs/LSS/data/player-electric/manifest.json',import.meta.url)));
  assert.equal(shipped.source.camera_sha256,manifest.cameras.journal.sha256);
  assert.ok(Math.abs(seeded.interior.myrheim_meyer_reading-2.7434)<1e-3);
  assert.deepEqual(Object.keys(seeded.flat_references).slice(0,3),['1+1','2+1','3+1']);
  assert.match(seeded.reading,/journal order/);
  const ball=enrolledBall({level:202,radius:8}),{wiring}=ball,file=join(folder,'ports.json');
  writeFileSync(file,JSON.stringify({owners:wiring.offsets,key_offset_base:ball.addressBase,
    ports:wiring.offsets.map((_,i)=>[0,1,2].filter(s=>wiring.peers[3*i+s]>=0).map(s=>[s,wiring.offsets[wiring.peers[3*i+s]]])),
    open:wiring.offsets.filter((_,i)=>wiring.open[i])}));
  const plain=json('summary','--wiring',file,'--observer','1597151118','--tip','8');
  assert.deepEqual([plain.interval.events,plain.interval.ordered_pairs,plain.tip.last_certified],[78,1248,8]);
  assert.match(plain.source.wiring_sha256,/^[0-9a-f]{64}$/);
  assert.match(json('summary','--level','3','--seed','7','--tip','4').source.preparation,/Fresh preparation/);
  const both=json('summary','--level','202','--tip','6','--rule','consultations');
  assert.deepEqual([both.rule,both.interval.events,both.interval.ordered_pairs],['consultations',43,384]);
  assert.equal(json('summary','--level','202','--tip','8','--scope','past').past.events,271);
}

// A version that the cut does not certify is refused with a nonzero exit.
refused(/certifies observer 1597151118 through version 82/,1,'summary','--camera','journal','--tip','90');
refused(/outside the registered Level 202 chart/,1,'summary','--level','202','--observer','1'+'0'.repeat(120));
refused(/level 1 to 13/,1,'summary','--level','14');

// Growth on a complete sphere ends where the journal seals.
{
  const grown=json('growth','--level','1','--tip','30');
  assert.deepEqual(grown.tip,{requested:30,used:11,last_certified:11,journal_sealed:true});
  assert.deepEqual(grown.rows.map(r=>r.events),[1,2,6,9,15,21,32,43,62,81,109,120]);
  assert.deepEqual(grown.rows.map(r=>r.ordered_pairs),[0,1,9,23,60,121,247,440,799,1333,2232,2785]);
  assert.ok(Math.abs(grown.rows[11].interior_ordering_fraction-196/531)<1e-12);
  assert.equal(grown.rows[11].doubling_exponent,null);assert.ok(grown.rows[10].doubling_exponent>2);
  const below=json('growth','--level','1','--scope','past','--tip','11');
  assert.deepEqual(below.rows.map(r=>r.events),[1,5,13,24,43,71,108,157,217,286,360,396]);
  assert.ok(!('interior_events' in below.rows[5]));
}

// Rules of a causal set and agreement between named observers.
{
  // Without a tip the check reads each history through version 16 or its last certified version.
  assert.deepEqual(json('check','--level','1','--observers','0,5').histories.map(h=>[h.tip.used,h.tip.journal_sealed]),[[11,true],[11,true]]);
  const checked=json('check','--level','1','--observers','0,16,3,4','--tip','11');
  assert.deepEqual(checked.histories.map(h=>h.causal_set_rules.events),[396,370,387,419]);
  for(const h of checked.histories)assert.deepEqual([h.causal_set_rules.no_cycle,h.causal_set_rules.irreflexive,h.causal_set_rules.antisymmetric,h.causal_set_rules.transitive,h.causal_set_rules.every_interval_finite],[true,true,true,true,true]);
  assert.equal(checked.comparisons.length,6);
  for(const c of checked.comparisons){assert.equal(c.same_sources_on_every_shared_event,true);assert.match(c.finding,/same order on every shared event/);}
  const apart=json('check','--level','8','--observers','0,700000','--tip','2');
  assert.deepEqual([apart.comparisons[0].shared_events,apart.comparisons[0].same_sources_on_every_shared_event],[0,null]);
  assert.match(apart.comparisons[0].finding,/Nothing to compare/);
}

// The order of a whole settlement, an interval between two named events, and exports.
{
  const whole=json('canonical','--level','1');
  assert.deepEqual([whole.events,whole.owners,whole.causal_set_rules.no_cycle,whole.causal_set_rules.transitive],[978,80,true,true]);
  refused(/--through/,2,'canonical','--level','8');
  refused(/--through/,2,'canonical','--level','202');
  // On Level 202 the order of a cut lists the certified records of every owner through the named version.
  const cut=json('canonical','--level','202','--through','2');
  assert.deepEqual([cut.events,cut.owners,cut.direct_links,cut.causal_set_rules.transitive],[14,9,19,true]);
  assert.equal(json('interval','--level','202','--through','4','--from','1597151118/0','--to','1597151118/4').interval.events,19);
  const relay=json('interval','--level','1','--from','8/2','--to','1/6');
  assert.deepEqual([relay.ordered,relay.interval.events,relay.interval.chains_of_1_2_3_4_events],[true,5,[5,10,10,5]]);
  const reverse=json('interval','--level','1','--from','1/6','--to','8/2');
  assert.deepEqual([reverse.ordered,reverse.interval],[false,null]);
  refused(/outside the certified order/,2,'interval','--level','1','--from','8/2','--to','1/99');
  const file=join(folder,'order.json'),written=json('events','--level','202','--tip','16','--output',file),bytes=readFileSync(file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),written.sha256);
  const record=JSON.parse(bytes);
  assert.deepEqual([record.schema,record.rule,record.scope,record.tip_version,record.requested_tip_version,record.last_certified_version,record.journal_sealed,record.cut_open_owners>0],
    ['ldc.observer-causal-set.v2','credited','interval',16,16,16,false,true]);
  assert.deepEqual([record.events_owner_offset_and_version.length,record.covers_earlier_later_indices.length],[455,1333]);
  // An exported order reads back as the same order, also when gzipped and when its events are shuffled.
  const again=json('summary','--order',file);
  assert.deepEqual([again.order.events,again.order.ordered_pairs,again.order.links,again.causal_set_rules.no_cycle,again.source.stated_rule],[455,29682,1333,true,'credited']);
  const order=Array.from(record.events_owner_offset_and_version.keys()).reverse(),place=new Map(order.map((x,i)=>[x,i])),mixed=join(folder,'mixed.json.gz');
  writeFileSync(mixed,gzipSync(JSON.stringify({events:order.map(x=>record.events_owner_offset_and_version[x]),links:record.covers_earlier_later_indices.map(([a,b])=>[place.get(a),place.get(b)])})));
  const span=json('interval','--order',mixed,'--from','1597151118/0','--to','1597151118/16');
  assert.deepEqual([span.interval.events,span.interval.ordered_pairs,span.interior.events,span.interior.ordered_pairs],[455,29682,453,28775]);
  const loop=join(folder,'loop.json');
  writeFileSync(loop,JSON.stringify({events:[[1,0],[2,0],[3,0]],links:[[0,1],[1,2],[2,0]]}));
  refused(/cycle/,1,'summary','--order',loop);
  refused(/no observer or tip/,2,'growth','--order',file);
}

// Every causal replay of the player builds from its camera and states the engine's counts.
{
  const real=globalThis.fetch;
  globalThis.fetch=async(resource,options)=>{
    const address=new URL(resource);
    return address.protocol==='file:'?new Response(await readFile(fileURLToPath(address))):real(resource,options);
  };
  const base=new URL('../docs/LSS/data/',import.meta.url),cameras=new Map();
  const camera=async name=>{
    if(!cameras.has(name))cameras.set(name,decodeCamera(JSON.parse(await readFile(new URL('player-electric/'+name+'.json',base)))));
    return cameras.get(name);
  };
  const build=async(id,query='')=>{
    const spec=setups.find(s=>s.id===id);
    return causalReplay(spec,await camera(spec.cut),new URLSearchParams(query),{base});
  };
  const sound=replay=>{
    const cells=new Set(replay.screen.cells.map(c=>c.offset));
    assert.ok(replay.frames.length>1&&replay.meta&&replay.description);
    for(const frame of replay.frames){
      assert.ok(frame.label&&frame.screen&&frame.reading&&!/undefined|NaN/.test(frame.label+frame.screen+frame.reading));
      assert.ok(replay.scenes[frame.scene]);
      for(const offset of frame.activeOffsets)assert.ok(cells.has(offset));
    }
    for(const scene of replay.scenes){
      assert.ok(scene.members.length&&scene.radius>0&&scene.height>=0);
      for(const x of scene.members)for(let k=0;k<3;k++)assert.ok(Number.isFinite(scene.place[3*x+k]));
      for(let i=0;i<scene.links.length;i+=2)assert.ok(scene.inside[scene.links[i]]&&scene.inside[scene.links[i+1]]&&scene.links[i]<scene.links[i+1]);
      for(const [a,b] of scene.marks?.links??[])assert.ok(scene.inside[a]&&scene.inside[b]);
      assert.ok(scene.describe(scene.members[0]).length>10);
    }
    return replay;
  };
  const causal=setups.filter(s=>s.causal);
  assert.deepEqual(causal.map(s=>s.id),['causal-growth','causal-readings','causal-agreement','causal-sphere','causal-consensus','causal-charts','causal-flat-chart-58','causal-flat-chart-four','causal-flat-chart-78','causal-flat-chart-98']);
  assert.equal(new Set(setups.map(s=>s.id)).size,setups.length);
  const growth=sound(await build('causal-growth'));
  assert.equal(growth.frames.length,17);assert.equal(growth.scope,'interval');
  assert.match(growth.frames[16].reading,/455 records lie between .* 1,333 links\. 29,682 pairs are ordered and 73,603 are unordered/);
  assert.equal(growth.scenes[0].links.length,2*1333);
  const past=sound(await build('causal-growth','scope=past'));
  assert.match(past.frames[16].reading,/1,951 records lie below it, joined by 5,878 links/);
  assert.equal(sound(await build('causal-growth','tip=999')).frames.length,causalLimits.interval+1);
  assert.equal(sound(await build('causal-growth','tip=999&scope=past')).frames.length,causalLimits.past+1);
  const readings=sound(await build('causal-readings'));
  assert.equal(readings.frames.length,9);assert.equal(readings.scenes[1].marks.links.length,1);
  assert.match(readings.frames[7].reading,/384 pairs are ordered where the recorded reports order 381/);
  assert.match(readings.frames[8].reading,/Observer …1114 at version 3 read version 2 of observer …1117/);
  const agreed=sound(await build('causal-agreement'));
  assert.match(agreed.frames.at(-1).reading,/holds 271 records and that of observer …1106 holds 289\. 231 records are in both histories\. Every shared record has the same sources in both, across 561 links/);
  assert.ok(agreed.scenes[0].appearSecond);
  const sphere=sound(await build('causal-sphere'));
  assert.equal(sphere.frames.length,25);
  assert.match(sphere.frames[24].reading,/874 records lie between .* This is the last version of the journal that adds a report/);
  const charts=sound(await build('causal-charts'));
  assert.equal(charts.frames.length,8);
  for(const i of [5,7])assert.match(charts.frames[i].reading,/171 of 171 pairs keep their order in this chart: 81 ordered pairs lie inside the cone and 90 unordered pairs outside it\. No pair lies on the cone/);
  assert.ok(charts.scenes[3].plane&&charts.scenes[3].height>0&&charts.scenes[2].height<=1);
  // Saved chart experiments replay with the order and every chart score computed again.
  const saved=sound(await build('causal-flat-chart-58'));
  assert.equal(saved.frames.length,8+1+8);
  assert.match(saved.frames[8].reading,/32 searches with one chart direction found no such chart, and 32 searches with two chart directions found no such chart\. A failed search is no proof/);
  assert.match(saved.frames.at(-1).reading,/1,653 of 1,653 pairs keep their order: 702 ordered pairs inside the cone, 951 unordered pairs outside it and none on it/);
  assert.match(saved.frames.at(-1).reading,/one common chart time.*measures no range and no clock.*no reading of the dimension of space/);
  // One version later the saved searches fit four chart directions where three found none. The view shows three of them.
  const four=sound(await build('causal-flat-chart-four'));
  assert.equal(four.frames.length,9+1+9);
  assert.match(four.frames[9].reading,/32 searches with three chart directions found no such chart/);
  assert.match(four.frames.at(-1).reading,/four chart directions.*three widest of its four chart directions.*3,003 of 3,003 pairs keep their order/);
  {
    const file=JSON.parse(await readFile(new URL('causal/chart-credited-8.json',base))),chart=file.charts.find(c=>c.found),scene=four.scenes.at(-1);
    const extent=k=>Math.max(...chart.points.map(p=>p[k]))-Math.min(...chart.points.map(p=>p[k]));
    const widest=[1,2,3,4].sort((a,b)=>extent(b)-extent(a)).slice(0,3).sort((a,b)=>a-b),floor=Math.min(...chart.points.map(p=>p[widest[2]]/chart.unit));
    assert.ok(extent(widest[2])>extent([1,2,3,4].find(k=>!widest.includes(k))));
    scene.members.forEach((x,i)=>{
      const shown=[scene.place[3*x],scene.place[3*x+1],scene.place[3*x+2]+floor],saved=widest.map(k=>chart.points[i][k]/chart.unit);
      for(let k=0;k<3;k++)assert.ok(Math.abs(shown[k]-saved[k])<1e-3,'record '+i+' direction '+k);
    });
  }
  // Every observer of the Level 2 sphere at its own version, and the agreed records in the sphere chart. The
  // counts and scores are those of the consensus reader.
  {
    const consensus=sound(await build('causal-consensus'));
    assert.deepEqual([consensus.frames.length,consensus.scenes.length,consensus.scenes[0].members.length,consensus.screen.cells.length],[29+29+1,2,7852,317]);
    assert.match(consensus.frames[0].reading,/0 pairs of observers share an origin, of 50,086\. The joint history holds 317 records, and 0 of them lie in every history/);
    assert.match(consensus.frames[14].reading,/50,086 pairs of observers share an origin, of 50,086\. The joint history holds 4,755 records/);
    assert.match(consensus.frames[28].reading,/317 observers hold every origin of the sphere\. The joint history holds 7,852 records, and 496 of them lie in every history\. Every journal has closed.*no independent measurement/);
    assert.match(consensus.frames[29].screen,/sphere of radius 18\.47/);assert.match(consensus.frames[43].screen,/sphere of radius 1\.00/);
    assert.match(consensus.frames.at(-1).reading,/keeps the order of 28,512,433 of 30,823,026 pairs, 92\.5 percent, and predicts the version of a first receipt to 2\.5 versions on average\. A chart without places keeps 82\.0 percent\. Neither keeps every pair/);
    assert.match(consensus.frames.at(-1).reading,/observer 0 holds 6,585 of the 7,852 records and keeps 93\.1 percent of the pairs inside\. It and the chart of observer 161, the farthest observer, order all 14,501,805 pairs of records inside both alike/);
    assert.match(consensus.frames.at(-1).reading,/A chart time is no clock, a chart distance is no measured range and the number of chart directions is no measured dimension\.$/);
    // Every stage lights the observers that write a record at its version, and the last one the two chart owners.
    assert.deepEqual([consensus.frames[0].activeOffsets.length,consensus.frames[28].activeOffsets.length,consensus.frames.at(-1).activeOffsets],[317,5,[0,161]]);
    // In the first scene every record stands at its version, and observer 0's own records on one vertical line.
    const scene=consensus.scenes[0],own=scene.members.filter(x=>scene.set.offsetOf(x)===0);
    for(const x of scene.members)assert.equal(scene.place[3*x+2],scene.set.version[x]);
    for(const x of own)assert.ok(Math.abs(scene.place[3*x])<1e-6&&Math.abs(scene.place[3*x+1])<1e-6);
    // In the sphere chart the records of one version lie on one sphere about the centre.
    // The diagram starts at its lowest record, so the height of the centre follows from two records of one version.
    const chart=consensus.scenes[1],radii=new Map(),square=x=>chart.place[3*x]**2+chart.place[3*x+1]**2+chart.place[3*x+2]**2;
    const homes=chart.members.filter(x=>chart.set.version[x]===0).sort((a,b)=>chart.place[3*a+2]-chart.place[3*b+2]),[low,high]=[homes[0],homes.at(-1)];
    const centre=(square(high)-square(low))/(2*(chart.place[3*high+2]-chart.place[3*low+2]));
    for(const x of chart.members){
      const r=Math.hypot(chart.place[3*x],chart.place[3*x+1],chart.place[3*x+2]-centre),v=chart.set.version[x];
      if(!radii.has(v))radii.set(v,r);assert.ok(Math.abs(radii.get(v)-r)<1e-3*r,'version '+v);
    }
    assert.ok(Math.abs(radii.get(14)-1)<2e-3&&Math.abs(radii.get(0)-18.47)<.01&&Math.abs(radii.get(28)-18.47)<.01);
  }
  assert.match(sound(await build('causal-flat-chart-78')).frames.at(-1).reading,/3,003 of 3,003 pairs keep their order/);
  // The largest-margin chart of the 98 records at version 9 has five chart directions. The view shows three.
  const widest=sound(await build('causal-flat-chart-98'));
  assert.equal(widest.frames.length,10+10);
  assert.match(widest.frames.at(-1).reading,/five chart directions.*three widest of its five chart directions.*4,753 of 4,753 pairs keep their order.*by more than 0\.01700912523 squared version units\. Saved weights prove that bound/);
  // The replay trusts a saved file for nothing it draws or states. Each altered file below is refused.
  const file=new URL('causal/chart-credited-7.json',base).href,original=JSON.parse(await readFile(new URL(file))),stub=globalThis.fetch;
  let serial=0;
  const receiptsURL=new URL('receipts.json',base).href,receipts=JSON.parse(await readFile(new URL(receiptsURL)));
  const altered=async(change,{receipt=true}={})=>{
    const copy=structuredClone(original);change(copy,copy.charts.find(c=>c.found));
    const text=JSON.stringify(copy),files={...receipts.files,...(receipt?{'causal/chart-credited-7.json':createHash('sha256').update(text).digest('hex')}:{})};
    // The receipts are read once per folder, so each altered file is served from a folder of its own.
    const folder=new URL('altered-'+(serial++)+'/',base);
    globalThis.fetch=async(resource,options)=>{
      const address=new URL(resource).href;
      if(address===new URL('receipts.json',folder).href)return new Response(JSON.stringify({...receipts,files}));
      if(address===new URL('causal/chart-credited-7.json',folder).href)return new Response(text);
      return stub(address.startsWith(folder.href)?new URL(address.slice(folder.href.length),base):resource,options);
    };
    const spec=setups.find(s=>s.id==='causal-flat-chart-58');
    try{return await causalReplay(spec,await camera(spec.cut),new URLSearchParams(''),{base:folder});}finally{globalThis.fetch=stub;}
  };
  // A saved file that differs from its receipt is refused before anything is read from it.
  await assert.rejects(altered((f,c)=>{c.points[5][1]+=1;},{receipt:false}),/chart-credited-7\.json differs from its receipt/);
  assert.equal((await altered(()=>{})).frames.length,saved.frames.length);
  await assert.rejects(altered((f,c)=>{c.points[5][1]+=50*c.unit;}),/does not fit the order computed here/);
  await assert.rejects(altered((f,c)=>{c.space=5;}),/names 5 chart directions and uses 3/);
  await assert.rejects(altered((f,c)=>{for(const p of c.points)p[3]=0;}),/names 3 chart directions and uses 2/);
  await assert.rejects(altered((f,c)=>{c.points[5][0]+=c.unit;}),/another chart time than its version/);
  await assert.rejects(altered((f,c)=>{for(const p of c.points)p[0]*=2;}),/another chart time than its version/);
  await assert.rejects(altered((f,c)=>{c.unit=0;}),/incomplete/);
  await assert.rejects(altered((f,c)=>{c.points.pop();}),/incomplete/);
  await assert.rejects(altered(f=>{f.covers_earlier_later_indices[4][0]=0;}),/saved order differs/);
  await assert.rejects(altered(f=>{f.events_owner_offset_and_version[4][1]+=1;}),/saved order differs/);
  await assert.rejects(altered(f=>{f.rule='consultations';}),/saved order differs/);
  await assert.rejects(altered(f=>{f.schema='ldc.causal-experiment.v9';}),/Unknown saved experiment/);
  // Coordinates that stay zero add no chart direction: the same chart padded to nine coordinates replays as before.
  const padded=await altered((f,c)=>{for(const p of c.points)p.push(0,0,0,0,0,0);});
  assert.match(padded.frames.at(-1).reading,/three chart directions.*1,653 of 1,653 pairs keep their order/);
  globalThis.fetch=real;
}

// The exact score. An ordered pair counts only inside the forward cone, and large coordinates are scored in
// whole-number arithmetic: the interval of the second pair is one, where rounded arithmetic gives zero.
{
  const chain={related:(i,j)=>i<j},loose={related:()=>false},score=(statistics,...points)=>chartAgreement(points.map((_,i)=>i),statistics,x=>points[x]);
  assert.deepEqual(score(chain,[0,0,0],[5,3,0]),{pairs:1,agree:1,timelikeOrdered:1,spacelikeUnordered:0,lightlikeOrdered:0,lightlikeUnordered:0,misses:0});
  assert.deepEqual([score(chain,[5,0,0],[0,3,0]).misses,score(chain,[5,0,0],[0,5,0]).misses,score(chain,[0,0,0],[3,5,0]).misses,score(loose,[0,0,0],[5,3,0]).misses],[1,1,1,1]);
  assert.deepEqual([score(chain,[0,0,0],[5,5,0]).lightlikeOrdered,score(loose,[0,0,0],[5,5,0]).lightlikeUnordered,score(loose,[0,0,0],[3,5,0]).spacelikeUnordered],[1,1,1]);
  const n=2**13,far=score(chain,[0,0,0],[2*n*n+1,2*n*n,2*n]);
  assert.deepEqual([far.timelikeOrdered,far.lightlikeOrdered,far.agree],[1,0,1]);
  assert.equal((2*n*n+1)**2-(2*n*n)**2-(2*n)**2,0);
  const wide=Array.from({length:17},(_,k)=>k?2**22-1:0),tick=[...wide];tick[0]=1;
  assert.equal(score(chain,wide,tick).timelikeOrdered,1);
  assert.throws(()=>score(chain,[0,.5,0],[1,0,0]),/whole|integer/i);
}

// The chart search on the 19-record interval: no chart found with one chart direction, an exact chart with three.
{
  const ball=enrolledBall({level:202,radius:4}),set=causalSet(ball.wiring,ball.observer,{tip:4}),members=scopeEvents(set),closed=orderStatistics(set,members);
  assert.equal(searchChart(set,members,closed,{space:1,steps:3000,restarts:3}).found,false);
  const chart=searchChart(set,members,closed,{space:3,steps:12000,margin:.01,apart:.05});
  assert.ok(chart.found);assert.deepEqual([chart.agreement.pairs,chart.agreement.agree,chart.agreement.misses],[171,171,0]);
  assert.ok(chart.points.every(p=>p.length===4&&p.every(Number.isSafeInteger)&&p[0]%chart.unit===0));
  // Moving one record far away breaks the chart, and the exact score shows it.
  const moved=chart.points.map((p,i)=>i===5?[p[0],p[1]+50*chart.unit,p[2],p[3]]:p),index=new Map(Array.from(members,(x,i)=>[x,i]));
  assert.ok(chartAgreement(members,closed,x=>moved[index.get(x)]).misses>0);
  assert.throws(()=>searchChart(set,members,closed,{space:17}),/one to 16 chart directions/);
  // Nine chart directions are admitted, and a chart with fewer directions is a chart with nine: the rest stay zero.
  const nine=chart.points.map(p=>[...p,0,0,0,0,0,0]);
  assert.equal(nine[0].length,10);assert.equal(chartAgreement(members,closed,x=>nine[index.get(x)]).agree,171);
  assert.ok(searchChart(set,members,closed,{space:9,steps:12000,margin:.01,apart:.05}).found);
  assert.throws(()=>searchChart(set,members,closed,{steps:0}),/at least one step/);
  // A chart is reported only after its rounded points pass the exact score. The same search with one chart unit
  // per version satisfies its constraints at the same step, and its rounding moves records onto the cone. It
  // reports no chart.
  assert.equal(searchChart(set,members,closed,{space:3,unit:1,steps:12000,margin:.01,apart:.05}).found,false);
  // A chart with five directions carries five coordinates after its time, and the exact score takes them all.
  const wide=searchChart(set,members,closed,{space:5,steps:12000,margin:.01,apart:.05});
  assert.ok(wide.found&&wide.points.every(p=>p.length===6));assert.equal(wide.agreement.agree,171);
  const lifted=wide.points.map((p,i)=>i===5?[...p.slice(0,5),p[5]+50*wide.unit]:p);
  assert.ok(chartAgreement(members,closed,x=>lifted[index.get(x)]).misses>0);
  assert.throws(()=>chartAgreement(members,closed,x=>index.get(x)?wide.points[index.get(x)]:[0,0,0,0]),/same number of chart coordinates/);
  // The headless command starts from the screen placement and writes an experiment file with the order and its charts.
  const file=join(folder,'chart.json'),written=json('chart','--level','202','--tip','5','--searches','2','--steps','5000','--output',file),record=JSON.parse(readFileSync(file));
  assert.deepEqual(written.charts.map(c=>[c.space,c.found]),[[1,false],[2,true],[3,true],[4,true]]);
  // Two searches of four starts each found no chart with one chart direction.
  assert.deepEqual([written.charts[0].searches,written.charts[0].steps],[8,5000]);
  assert.deepEqual([record.schema,record.events,record.ordered_pairs+record.unordered_pairs,record.tip.used,record.rule],['ldc.causal-experiment.v2',28,378,5,'credited']);
  assert.equal(record.charts[2].points.length,28);
  assert.ok(record.charts[1].points.every(p=>p.length===4&&p[3]===0)&&record.charts[3].points.every(p=>p.length===5));
  assert.match(record.chart_reading,/one common time.*a search that finds no chart proves nothing.*no reading of the dimension of space/);
  freshReading=record.chart_reading;
  // One chart direction fits the six records at version 2. A list of direction counts is searched in turn.
  assert.deepEqual(json('chart','--level','202','--tip','2','--space','1,2','--searches','2','--steps','5000').charts.map(c=>[c.space,c.found]),[[1,true],[2,true]]);
}

// Every experiment file shipped with the player holds the engine's order and charts that fit it on every pair.
// The saved searches fit one chart direction at version 2 and four at version 8.
// At version 9 the charts come from the largest-margin method and carry the largest margin of any chart.
const outcomes={'chart-credited-2.json':[[1,true]],'chart-credited-3.json':[[1,false],[2,true]],'chart-credited-6.json':[[1,false],[2,true]],'chart-credited-7.json':[[1,false],[2,false],[3,true]],
  'chart-credited-8.json':[[3,false],[4,true]],'chart-credited-9.json':[[6,true]],'chart-consultations-8.json':[[2,false],[3,true]],'chart-consultations-9.json':[[5,true]]};
assert.deepEqual(readdirSync(new URL('../docs/LSS/data/causal/',import.meta.url)).filter(name=>name.startsWith('chart-')).sort(),Object.keys(outcomes).sort());
const chartMargins=JSON.parse(readFileSync(new URL('../docs/LSS/data/causal/largest-margins.json',import.meta.url)));
let tested=0,reading;
for(const [name,expected] of Object.entries(outcomes)){
  const saved=JSON.parse(readFileSync(new URL('../docs/LSS/data/causal/'+name,import.meta.url)));
  const ball=enrolledBall({level:202,radius:saved.tip.used}),set=causalSet(ball.wiring,saved.observer.offset,{tip:saved.tip.used,rule:saved.rule}),members=scopeEvents(set),closed=orderStatistics(set,members);
  assert.deepEqual(saved.events_owner_offset_and_version,Array.from(members,x=>[set.offsetOf(x),set.version[x]]));
  assert.equal(saved.covers_earlier_later_indices.length,closed.directLinks);
  assert.equal(saved.schema,'ldc.causal-experiment.v2');
  // Every saved file states the same reading of a chart, the one the headless reader writes.
  reading??=freshReading;assert.equal(saved.chart_reading,reading);
  assert.match(reading,/proves nothing\. The number of directions belongs to the chart and is no reading of the dimension of space\.$/);
  assert.deepEqual(saved.charts.map(c=>[c.space,c.found]),expected);
  const index=new Map(Array.from(members,(x,i)=>[x,i]));
  for(const chart of saved.charts){
    if(!chart.found){assert.ok(chart.searches===32&&chart.steps===20000&&chart.fewest_open_constraints>0);continue;}
    assert.ok(chart.points.every(p=>p.length===1+Math.max(3,chart.space)));
    const score=chartAgreement(members,closed,x=>chart.points[index.get(x)]);
    assert.deepEqual(score,chart.agreement);assert.equal(score.agree,score.pairs);assert.equal(score.pairs,members.length*(members.length-1)/2);
    if(saved.tip.used===9)assert.ok(chart.search.largest_margin>0&&chart.search.largest_margin<.02&&chart.search.dual_bound>=chart.search.largest_margin&&chart.search.dual_bound-chart.search.largest_margin<2e-6);
    // The margin of the exact chart, in whole chart units: the least distance of a pair from the cone. It is
    // positive, and it lies below the bound that the saved weights prove for every chart of these records.
    let least=Infinity;
    for(let i=0;i<chart.points.length;i++)for(let j=i+1;j<chart.points.length;j++){
      const a=chart.points[i],b=chart.points[j];let interval=(b[0]-a[0])**2;
      for(let k=1;k<a.length;k++)interval-=(b[k]-a[k])**2;
      assert.ok(Number.isSafeInteger(interval));
      least=Math.min(least,closed.related(i,j)?interval:-interval);
    }
    const bound=chartMargins[saved.rule][saved.tip.used]?.dual_bound;
    assert.ok(least>0);
    if(bound!=null){assert.ok(least/chart.unit**2<=bound,name+' '+least/chart.unit**2+' '+bound);tested++;}
    if(saved.tip.used===9)assert.ok(least/chart.unit**2>.9*chart.search.largest_margin,name+' '+least/chart.unit**2);
  }
}
// The saved margin bounds. Every bound is recomputed here from its saved weights. The order is rebuilt from the
// seed. The weighted matrix plus its shift is factorised, which shows that it is positive definite, and the
// bound on the margin of every chart follows as the weighted squared gaps plus the shift times the trace bound.
{
  const margins=JSON.parse(readFileSync(new URL('../docs/LSS/data/causal/largest-margins.json',import.meta.url)));
  const proofs=JSON.parse(readFileSync(new URL('../docs/LSS/data/causal/'+margins.certificates,import.meta.url)));
  assert.deepEqual([margins.schema,proofs.schema,proofs.seed,proofs.observer_offset],['ldc.causal-chart-margins.v2','ldc.causal-chart-margin-certificates.v1',margins.seed,margins.observer_offset]);
  // Cholesky factorisation in place. True when every pivot is positive.
  const positiveDefinite=(a,n)=>{
    for(let j=0;j<n;j++){
      let d=a[j*n+j];for(let k=0;k<j;k++)d-=a[j*n+k]*a[j*n+k];
      if(!(d>0))return false;
      const root=Math.sqrt(d);a[j*n+j]=root;
      for(let i=j+1;i<n;i++){let x=a[i*n+j];for(let k=0;k<j;k++)x-=a[i*n+k]*a[j*n+k];a[i*n+j]=x/root;}
    }
    return true;
  };
  const boundOf=(rule,tip,proof,{flip=-1,shift=proof.shift}={})=>{
    const ball=enrolledBall({level:202,radius:tip}),set=causalSet(ball.wiring,margins.observer_offset,{tip,rule}),members=scopeEvents(set),closed=orderStatistics(set,members),n=members.length;
    const version=i=>set.version[members[i]],y=new Float64Array(n*n),seen=new Set();
    // The first record lies below every other, so a record sits within its squared version of the origin.
    let trace=0,total=0,weighted=0;
    for(let j=1;j<n;j++){assert.ok(closed.related(0,j)&&version(j)>version(0));trace+=(version(j)-version(0))**2;}
    proof.weights_first_second_weight.forEach(([i,j,w],k)=>{
      assert.ok(Number.isInteger(i)&&Number.isInteger(j)&&0<=i&&i<j&&j<n&&w>0&&!seen.has(i*n+j));seen.add(i*n+j);
      const s=(closed.related(i,j)!==(k===flip))?w:-w;total+=w;
      y[i*n+i]+=s;y[j*n+j]+=s;y[i*n+j]-=s;y[j*n+i]-=s;weighted+=s*(version(j)-version(i))**2;
    });
    for(let i=0;i<n;i++)y[i*n+i]+=shift;
    return {records:n,total,valid:shift>0&&positiveDefinite(y,n),bound:weighted+shift*trace};
  };
  for(const rule of ['credited','consultations']){
    const rows=Object.entries(margins[rule]).sort((a,b)=>a[0]-b[0]);
    assert.deepEqual(Object.keys(proofs[rule]).sort((a,b)=>a-b),rows.map(r=>r[0]));
    for(const [version,row] of rows){
      const proof=proofs[rule][version],checked=boundOf(rule,Number(version),proof);
      assert.deepEqual([row.records,proof.records,checked.valid],[checked.records,checked.records,true],rule+' '+version);
      assert.ok(Math.abs(checked.total-1)<1e-9);
      // The saved bound is the recomputed one, rounded upward, and it lies above the solver's value.
      assert.ok(row.dual_bound>=checked.bound&&row.dual_bound-checked.bound<=2e-9*checked.bound,rule+' '+version+' '+checked.bound);
      assert.ok(row.dual_bound>=row.largest_margin&&row.dual_bound-row.largest_margin<1e-5);
    }
    for(let i=1;i<rows.length;i++)assert.ok(rows[i][1].dual_bound<rows[i-1][1].dual_bound&&rows[i][1].records>=rows[i-1][1].records);
    // At version 10 the solver returns zero within its tolerance, and no chart of the 127 records has a margin above 2e-6.
    assert.deepEqual([margins[rule][10].largest_margin,margins[rule][10].records],[0,127]);
    assert.ok(Math.abs(margins[rule][10].solver_value)<1e-7&&margins[rule][10].dual_bound<2e-6);
    const chart=JSON.parse(readFileSync(new URL('../docs/LSS/data/causal/chart-'+rule+'-9.json',import.meta.url))).charts[0];
    assert.deepEqual([chart.search.largest_margin,chart.search.dual_bound],[margins[rule][9].largest_margin,margins[rule][9].dual_bound]);
    // The factorisation carries the proof: without the shift the matrix is not positive definite, and weights
    // with one sign reversed prove nothing.
    const proof=proofs[rule][10],heaviest=proof.weights_first_second_weight.reduce((best,w,k,all)=>w[2]>all[best][2]?k:best,0);
    assert.equal(boundOf(rule,10,proof,{shift:0}).valid,false);
    assert.equal(boundOf(rule,10,proof,{flip:heaviest}).valid,false);
  }
}
console.log('Verified the headless causal set reader, its exports and refusals, the chart search, the saved experiments and the causal replays of the player.');
