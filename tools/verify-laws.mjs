#!/usr/bin/env node
// The register of repair laws agrees with the shipped kernel, every page names its data and
// loads the law switch, every replay names a law with replays, and the command line refuses a
// law without a kernel: the Node readers, the shared option reader and the native runner.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DATASETS,DEFAULT_LAW,LAWS,PAGES,PROGRAMME,entryLaw,hasDataset,lawById,resolveLaw} from '../docs/LSS/laws.js';
import {experiments,setups} from '../docs/LSS/player-experiments.js';
import {release} from '../docs/LSS/electric-archive.js';
import {takeLaw} from './laws.mjs';
import {readOptions} from './options.mjs';

const root=new URL('../',import.meta.url),docs=new URL('docs/',root);
const read=path=>readFileSync(new URL(path,root),'utf8');

// The register.
assert.equal(new Set(LAWS.map(law=>law.id)).size,LAWS.length,'two laws share a name');
const reference=lawById(DEFAULT_LAW);
assert.ok(reference,'the default law is not registered');
assert.deepEqual([...reference.datasets].sort(),Object.keys(DATASETS).sort(),'the default law lacks data its pages show');
assert.equal(resolveLaw(null),reference);assert.equal(resolveLaw(''),reference);assert.equal(resolveLaw('nope'),null);
assert.ok(PROGRAMME.length>0);
for(const law of LAWS){
  assert.ok(law.id&&law.title&&law.label&&law.version&&law.summary&&law.rer?.name&&law.rer?.source,'incomplete law '+law.id);
  assert.equal(law.rer.name,law.id,law.id+' is not the name of its RER candidate');
  for(const name of law.datasets)assert.ok(DATASETS[name],law.id+' names unknown data '+name);
  // A law without a kernel runs nothing, so it has no data of its own.
  if(!law.kernel)assert.equal(law.datasets.length,0,law.id+' has data and no kernel');
  else assert.ok(existsSync(new URL(law.kernel,new URL('LSS/',docs))),law.id+' names a missing kernel');
  if(law.kernel)assert.match(law.rer.pin??'',/^[0-9a-f]{40}$/,law.id+' has a kernel and no pinned revision');
}
// The default law is the one the shipped kernel was compiled from.
{
  const receipt=JSON.parse(read('docs/LSS/engine/module.json'));
  const pin=/pub const PIN: &str = "([0-9a-f]{40})"/.exec(read('src/electric.rs'))[1];
  assert.equal(reference.rer.pin,pin,'the register and the engine name different revisions');
  assert.equal(reference.rer.pin,receipt.electric_pin,'the register and the module receipt name different revisions');
  assert.ok(receipt.electric_source.startsWith(reference.rer.source),'the module was compiled from another law');
  assert.equal(reference.release,release,'the register and the archive name different releases');
}

// Every page of the collider names its data and loads the law switch.
const pages=readdirSync(docs).filter(name=>name.endsWith('.html'));
for(const name of pages){
  const html=readFileSync(new URL(name,docs),'utf8');
  // A page that only forwards to another one has no content of its own.
  if(/http-equiv="refresh"/.test(html))continue;
  assert.ok(name in PAGES,name+' names no data in the register');
  assert.ok(DATASETS[PAGES[name]],name+' names unknown data');
  const shell=/<header class="mast"/.test(html),direct=html.includes('<script type="module" src="LSS/law-context.js"></script>');
  assert.ok(shell||direct,name+' does not load the law switch');
}
for(const name of Object.keys(PAGES))assert.ok(name===''||pages.includes(name),'the register names a missing page '+name);
assert.equal(PAGES[''],PAGES['index.html']);
// The masthead pages load the switch through the shell.
assert.match(read('docs/LSS/player-shell.js'),/from '\.\/law-context\.js'/);

// Every replay names a law that has replays.
for(const e of [...experiments,...setups])assert.ok(hasDataset(lawById(entryLaw(e)),'replays'),e.id+' names a law without replays');

// The command line.
{
  const argv=['--board','l13','--law','reciprocal_seam','--seed','4'];
  assert.equal(takeLaw(argv),reference);assert.deepEqual(argv,['--board','l13','--seed','4']);
  const equals=['--law='+DEFAULT_LAW];assert.equal(takeLaw(equals),reference);assert.deepEqual(equals,[]);
  assert.equal(takeLaw([]),reference);
  const options=readOptions({options:{seed:{type:'string'}}},['--seed','-3','--law',DEFAULT_LAW]);
  assert.equal(options.values.seed,'-3');assert.equal(options.law,reference);
}
const tool=(...args)=>spawnSync(process.execPath,args,{cwd:fileURLToPath(root),encoding:'utf8'});
for(const law of LAWS.filter(law=>!law.kernel)){
  for(const reader of ['tools/observe.mjs','tools/slice.mjs','tools/consensus-atlas.mjs']){
    const r=tool(reader,'--law',law.id);
    assert.equal(r.status,2,reader+' ran '+law.id);
    assert.match(r.stderr,/no kernel or runs/,reader+' gave no reason for refusing '+law.id);
  }
}
for(const args of [['--law','nope'],['--law'],['--law',DEFAULT_LAW,'--law',DEFAULT_LAW]])
  assert.equal(tool('tools/observe.mjs',...args).status,2,'observe.mjs accepted '+args.join(' '));
{
  const r=tool('tools/laws.mjs','--json'),listed=JSON.parse(r.stdout);
  assert.equal(r.status,0);assert.equal(listed.default,DEFAULT_LAW);
  assert.deepEqual(listed.laws.map(law=>law.id),LAWS.map(law=>law.id));
}
// The native runner takes the default law and refuses any other.
const lss=new URL('target/release/lss',root);
if(existsSync(lss)){
  const run=(...args)=>spawnSync(fileURLToPath(lss),args,{encoding:'utf8'});
  const plain=run('repair','1','0'),named=run('--law',DEFAULT_LAW,'repair','1','0');
  assert.equal(named.status,0);assert.equal(named.stdout,plain.stdout);
  for(const law of LAWS.filter(law=>law.id!==DEFAULT_LAW)){
    const r=run('--law',law.id,'repair','1','0');
    assert.notEqual(r.status,0,'the native runner ran '+law.id);
    assert.match(r.stderr,/no kernel of the law/);
  }
}
console.log(`laws: ${LAWS.length} registered, default ${DEFAULT_LAW}; ${pages.length} pages; ${experiments.length+setups.length} replays${existsSync(lss)?'; native runner checked':''}`);
