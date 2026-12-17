// The player's register: every entry plays in the player on a shipped camera, belongs to a group and has a summary.
// Earlier entries that opened separate pages resolve to an existing page or to a replay. The journal replay of
// observer 0 agrees with the camera and with the registered observer record.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {experiments,setups,groups,pages} from '../docs/LSS/player-experiments.js';
import {decodeCamera,fitCamera,arrivals} from '../docs/LSS/player-camera.js';
import {farJournal} from '../docs/LSS/player-far-journal.js';

const docs=new URL('../docs/',import.meta.url),data=new URL('LSS/data/',docs);
const cameras=Object.keys(JSON.parse(readFileSync(new URL('player-electric/manifest.json',data))).cameras);
const entries=[...experiments,...setups];
assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
for(const e of entries){
  assert.ok(e.id&&e.title&&e.summary&&e.category&&e.board,'incomplete entry '+e.id);
  assert.ok(groups.includes(e.group),e.id+' has no group');
  if(e.evidence){
    assert.ok(existsSync(new URL(e.receiptURL,docs)),e.id+' has no shipped detector records');
    assert.equal(e.cut,undefined,e.id+' has an unrelated camera');
  }else assert.ok(cameras.includes(e.cut),e.id+' has no shipped camera');
  // An entry of the player never opens another page.
  assert.equal(e.href,undefined,e.id+' leaves the player');
}
for(const name of groups)assert.ok(entries.some(e=>e.group===name),'empty group '+name);
// The record link of every entry leads somewhere that exists: an entry of the journal page, a section of a
// document of this repository, or a record of the research repository on its main branch or in its archive tag.
{
  const journal=readFileSync(new URL('journal.html',docs),'utf8'),root=new URL('../',import.meta.url);
  const slug=heading=>heading.trim().toLowerCase().replace(/[^\p{L}\p{N} -]/gu,'').replace(/ /g,'-');
  const research=new URL('../../reverse-engineering-reality/',import.meta.url);
  for(const e of entries){
    const local=/^journal\.html#([a-z0-9-]+)$/.exec(e.notes??''),own=/^https:\/\/github\.com\/muellerberndt\/large-defect-collider\/blob\/main\/([A-Z]+\.md)#([a-z0-9-]+)$/.exec(e.notes??'');
    const record=/^https:\/\/github\.com\/FloatingPragma\/observer-patch-holography\/blob\/(main|archive-2026-12-17)\/(model\/[\w\/.-]+\.md)$/.exec(e.notes??'');
    assert.ok(local||own||record,e.id+' has no record link');
    if(local)assert.ok(journal.includes('class="entry" id="'+local[1]+'"'),e.id+' names no journal entry: '+local[1]);
    if(own)assert.ok(readFileSync(new URL(own[1],root),'utf8').split('\n').some(line=>/^#+ /.test(line)&&slug(line.replace(/^#+ /,''))===own[2]),e.id+' names no section: '+e.notes);
    // A record of an earlier law lies in the tagged archive of the research repository, not in its checkout.
    if(record&&record[1]==='main'&&existsSync(fileURLToPath(new URL('model/',research))))assert.ok(existsSync(fileURLToPath(new URL(record[2],research))),e.id+' names no research record: '+record[2]);
  }
}
for(const [id,target] of Object.entries(pages)){
  assert.ok(!entries.some(e=>e.id===id),id+' is both an entry and an earlier page');
  const replay=/^\.\/\?setup=([a-z0-9-]+)$/.exec(target)?.[1];
  if(replay)assert.ok(setups.some(e=>e.id===replay),target);
  else assert.ok(existsSync(fileURLToPath(new URL(target.split('#')[0],docs))),target);
}
// The index of the page lists the benches and reports that have their own pages. Each of them exists.
const page=readFileSync(new URL('archived-player.html',docs),'utf8');
for(const [,href] of page.matchAll(/<a href="([a-z-]+\.html)(?:#[a-z-]+)?"/g))assert.ok(existsSync(fileURLToPath(new URL(href,docs))),href);
assert.match(page,/id="experiment-index"/);

// Observer 0's journal through version 3,000, in bins of 32 versions.
{
  const real=globalThis.fetch;
  globalThis.fetch=async resource=>new Response(await readFile(fileURLToPath(new URL(resource))));
  const camera=fitCamera(decodeCamera(JSON.parse(readFileSync(new URL('player-electric/journal.json',data)))),82);
  const far=await farJournal(camera,{base:data});
  // A camera of another observer is refused.
  await assert.rejects(farJournal({...camera,center:camera.center+1},{base:data}),/another observer/);
  globalThis.fetch=real;
  assert.deepEqual([far.reach,far.through,far.total,far.native.length,far.central.length],[82,3000,13113716,94,94]);
  // The first two bins lie inside the cut, and the camera's own arrivals equal the record there.
  const wide=arrivals(camera).native.map(f=>f.activeOffsets.length),sum=(a,b)=>wide.slice(a,b+1).reduce((x,y)=>x+y,0);
  assert.deepEqual(far.native.slice(0,2).map(f=>f.activeOffsets.length),[sum(0,31),sum(32,63)]);
  assert.deepEqual(far.native.slice(0,2).map(f=>f.activeOffsets.length),[1319,4272]);
  assert.match(far.native[0].reading,/^\+1,319 reports · 1,319 \/ 13,113,716 received\./);
  // The third bin crosses the edge of the cut. Its reading counts the origins that the cut holds and those beyond
  // it, and the substrate lights the ones it holds: every origin through version 82 and some of the later ones.
  const inCut=(first,last)=>camera.cells.filter(c=>c.arrival&&c.arrival[0]>=first&&c.arrival[0]<=last).length;
  assert.deepEqual([far.native[2].activeOffsets.length,sum(64,82)],[inCut(64,95),3919]);
  assert.equal(far.native[2].reading.split(' · ')[0],'+7,265 reports: '+inCut(64,95).toLocaleString('en-US')+' from origins in this cut and '+(7265-inCut(64,95)).toLocaleString('en-US')+' from beyond it');
  // Every later stage lights something: the origins of the bin that the cut holds, or observer 0, which records
  // the reports of origins beyond the cut.
  far.native.slice(3).forEach((f,k)=>{
    const held=inCut(32*(k+3),32*(k+3)+31);
    if(held){assert.equal(f.activeOffsets.length,held);assert.match(f.reading,/ from origins in this cut and [\d,]+ from beyond it · /);}
    else{assert.deepEqual(f.activeOffsets,[camera.center]);assert.match(f.reading,/reports, all from origins beyond this cut\. Observer 0, lit on the screen, records them · /);}
  });
  assert.ok(far.native.slice(8).every(f=>f.activeOffsets.length===1));
  assert.ok(!far.native.some(f=>/_|undefined|NaN/.test(f.reading)));
  assert.match(far.native.at(-1).reading,/13,113,716 \/ 13,113,716 received\.$/);
  assert.equal(far.central.at(-1).count,13113716);assert.equal(far.central.at(-1).shells.length,94);
  // Nine tagged stations report inside the certified journal.
  assert.equal(far.native.reduce((n,f)=>n+(f.reading.match(/The tagged /g)?.length??0),0),9);
}
// One version number: the package, the engine crate, the page, the README and the release notes.
{
  const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url))).version,text=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
  assert.match(version,/^\d+\.\d+\.\d+$/);
  assert.ok(text('Cargo.toml').includes('version = "'+version+'"'));
  assert.ok(page.includes('Large Defect Collider '+version+' ·'));
  assert.ok(text('README.md').includes('This is version '+version+'.'));
  assert.ok(text('CHANGELOG.md').includes('\n## '+version+'\n'));
  const release=(await import('../docs/LSS/electric-archive.js')).release;
  for(const name of ['ARCHIVE.md','CHANGELOG.md','docs/archived-player.html'])assert.ok(text(name).includes(release),name+' names another release');
}
console.log('Verified the player register: '+entries.length+' entries in '+groups.length+' groups, '+Object.keys(pages).length+' earlier page links, and the journal replay of observer 0.');
