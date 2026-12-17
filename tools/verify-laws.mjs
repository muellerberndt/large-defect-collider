#!/usr/bin/env node
// The register of repair laws agrees with the shipped kernel, every page names its data and
// carries its shell, the pages of the current law link no archived page, published addresses of
// archived pages keep working, every replay names a law with replays, and the command line
// refuses a law without a kernel: the Node readers, the shared option reader and the native runner.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {CURRENT_LAW,DATASETS,DEFAULT_LAW,LANDING,LAWS,LAW_ALIASES,PAGES,PROGRAMME,SITE,counterpart,entryLaw,hasDataset,landingHref,lawById,lawPages,pageFile,pageHref,resolveLaw} from '../docs/LSS/laws.js';
import {experiments,setups} from '../docs/LSS/player-experiments.js';
import {release} from '../docs/LSS/electric-archive.js';
import {takeLaw} from './laws.mjs';
import {readOptions} from './options.mjs';
// A shell that exports LDC_LAW would change the defaults these checks read.
delete process.env.LDC_LAW;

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

// Every page of the collider names its data and carries the shell.
const pages=readdirSync(docs).filter(name=>name.endsWith('.html'));
for(const name of pages){
  const html=readFileSync(new URL(name,docs),'utf8');
  // A page that only forwards to another one has no content of its own.
  if(/http-equiv="refresh"/.test(html))continue;
  assert.ok(name in PAGES,name+' names no data in the register');
  assert.ok(DATASETS[PAGES[name]],name+' names unknown data');
  const shell=/<header class="mast"/.test(html),direct=html.includes('<script type="module" src="LSS/law-context.js"></script>');
  assert.ok(shell||direct,name+' has no shell');
}
for(const name of Object.keys(PAGES))assert.ok(name===''||pages.includes(name),'the register names a missing page '+name);

// Each law has its own pages, written from the register: the masthead with the sections of
// the law, the bar under it, the head block and, for a law with a folder, the whole page.
// The entry page at the root address is written with them.
const archivedPage=html=>html.includes('<meta name="robots" content="noindex">');
{
  const {sitePages,expected}=await import('./site-pages.mjs');
  const listed=sitePages();
  assert.equal(listed.filter(([law])=>!law).length,1,'the root address has no single entry page');
  // Addresses of archived pages, as a page of docs/v5/ could link them.
  const oldAddress=/^(?:https:\/\/ldc\.floatingpragma\.ai)?\/?(?:\.\.\/)?(?:v4\/|(?!v5\/)[a-z0-9-]+\.html|\?(?:law|experiment|setup|home|replay)=)/;
  for(const [law,page,url] of listed){
    const html=readFileSync(url,'utf8');
    assert.equal(html,expected(law,page,html),(law?SITE[law.id].folder:'')+page+' is out of date: run node tools/site-pages.mjs');
    if(!law)continue;
    const name=SITE[law.id].folder+pageFile(law,page),current=law.id===CURRENT_LAW;
    if(page==='help.html'){
      for(const id of ['substrate','fields','spacetime']){
        assert.ok(html.includes('href="#'+id+'"')&&html.includes('<section id="'+id+'">'),law.id+' missing manual section '+id);
      }
      assert.match(html,/objective reality/i);
    }
    assert.equal((html.match(/<header class="mast" data-site="masthead">/g)||[]).length,1,name+' has no single masthead');
    assert.ok(html.includes(`<meta name="ldc-law" content="${law.id}"`),name+' does not name its law');
    assert.ok(html.includes(`<a class="brand" href="${landingHref(law)}">`),name+' does not link the landing');
    assert.ok(!html.includes('law-switch'),name+' has a law switch');
    // An archived page is out of the index and says in one line where the Collider is.
    assert.equal(archivedPage(html),!current,name+(current?' is out of the index':' is in the index'));
    const line=`Archived page of an earlier experiment. The current Collider is <a href="${landingHref(law)}">here</a>.`;
    assert.equal(html.split(line).length-1,current?0:1,name+' carries the archive line wrongly');
    // A page of the current law links the story, and nothing on it leads to an archived page.
    if(current){
      assert.equal(html.includes('>What am I looking at?<'),true,name+' does not link the story');
      assert.ok(!html.includes('rel="alternate"'),name+' names an archived page in its head');
      for(const [,href] of html.matchAll(/href="([^"]+)"/g)){
        if(/^(?:\.\.\/(?:LSS\/|favicon)|#|\.\/|\?)/.test(href))continue;
        if(/^https:/.test(href)?!/^https:\/\/ldc\.floatingpragma\.ai\//.test(href):!href.startsWith('../'))continue;
        assert.ok(!oldAddress.test(href),name+' links the archived page '+href);
      }
    }else for(const other of LAWS.filter(other=>other!==law)){
      const target=counterpart(page,other);
      assert.ok(lawPages(other).includes(target),page+' has no counterpart under '+other.id);
      assert.ok(existsSync(new URL(SITE[other.id].folder+pageFile(other,target),docs)),'missing counterpart '+SITE[other.id].folder+target);
      assert.ok(html.includes(`<link rel="alternate" href="${pageHref(law,other,target)}" data-law="${other.id}"`),page+' does not link its '+other.id+' page');
    }
    if(SITE[law.id].folder){
      // A page of another law loads its shell and nothing of the default law's data.
      assert.ok(html.includes('src="../LSS/site-law.js"'),page+' does not load the law shell');
      for(const v3 of ['player.js"','static-catalogue.js','reciprocal-seam-v3/','law-context.js','particle-index.js','standard-model.js'])
        assert.ok(!html.includes(v3),SITE[law.id].folder+page+' loads '+v3);
    }
  }
  const folders=LAWS.filter(law=>SITE[law.id].folder);
  for(const law of folders)for(const name of readdirSync(new URL(SITE[law.id].folder,docs)))
    assert.ok(!name.endsWith('.html')||lawPages(law).includes(name),SITE[law.id].folder+name+' is not in the register');
  for(const law of folders)for(const page of lawPages(law))assert.equal(counterpart(page,reference),page);
  assert.equal(resolveLaw('v4'),lawById('reciprocal_seam_v4'));assert.equal(resolveLaw('v3'),reference);
  assert.equal(resolveLaw('v5'),lawById('reciprocal_seam_v5'));
  // The landing is Holographic world of the current law.
  const [v3,v4,v5]=['reciprocal_seam','reciprocal_seam_v4','reciprocal_seam_v5'].map(lawById);
  assert.equal(CURRENT_LAW,v5.id);assert.equal(LANDING.law,CURRENT_LAW);
  assert.deepEqual([null,v3,v4,v5].map(landingHref),['v5/?mode=world','v5/?mode=world','../v5/?mode=world','./?mode=world']);
  assert.deepEqual([v3,v4,v5].map(law=>pageHref(law,v3,'index.html')),['archived-player.html','../archived-player.html','../archived-player.html']);
  assert.deepEqual([v3,v4,v5].map(law=>pageHref(law,v3,'catalogue.html')),['catalogue.html','../catalogue.html','../catalogue.html']);
  assert.equal(pageHref(v3,v5,'index.html'),'v5/');assert.equal(pageHref(v5,v5,'index.html'),'./');
  // Nothing else in the folders that the current pages load names an archived page.
  for(const name of readdirSync(new URL('LSS/',docs)).filter(name=>/^v5-.*\.js$/.test(name))){
    const text=read('docs/LSS/'+name);
    for(const [,href] of text.matchAll(/['"`](\.\.\/[a-z0-9-]+\.html[^'"`]*|\.\.\/v4\/[^'"`]*)['"`]/g))assert.fail(name+' links the archived page '+href);
  }
  assert.doesNotMatch(read('docs/v5/llms.txt'),/ldc\.floatingpragma\.ai\/(?!v5\/|LSS\/data\/reciprocal_seam_v5\/)/);
}

// The entry page at the root address opens the landing without loading a player. An address
// published for an archived replay, or with ?law=, goes to the page that holds it.
const {runInNewContext}=await import('node:vm');
const site='https://ldc.floatingpragma.ai/';
{
  const html=read('docs/index.html');
  assert.equal((html.match(/<script/g)||[]).length,1);assert.ok(!/<script[^>]*src=|<link[^>]*stylesheet|import /.test(html),'the entry page loads a file');
  assert.ok(html.length<6000,'the entry page has grown');
  const script=/<script>([^]*?)<\/script>/.exec(html)[1];
  const enter=address=>{
    let opened=null;
    const url=new URL(address,site);
    runInNewContext(script,{location:{href:url.href,search:url.search,hash:url.hash,replace:to=>{opened=to;}},URL,URLSearchParams});
    assert.ok(opened?.startsWith(site),address+' opened nothing');
    return opened.slice(site.length);
  };
  for(const [address,end] of [
    ['','v5/?mode=world'],['index.html','v5/?mode=world'],['#top','v5/?mode=world'],['?utm_source=x','v5/?mode=world'],['?law=v5','v5/?mode=world'],['?law=nope','v5/?mode=world'],
    ['?law=v5&key=1','v5/?key=1'],['?mode=screen','v5/?mode=screen'],['?pass=sphere&contact=4#x','v5/?pass=sphere&contact=4#x'],
    ['?experiment=row-04','archived-player.html?experiment=row-04'],['?setup=central-journal&wide=1','archived-player.html?setup=central-journal&wide=1'],
    ['?law=v3','archived-player.html'],['?law=reciprocal_seam&experiment=row-4#a','archived-player.html?experiment=row-4#a'],
    ['?station=1597151118&run=level202-r7904','archived-player.html?station=1597151118&run=level202-r7904'],
    ['?law=v4','v4/'],['?law=reciprocal_seam_v4&home=1358981654&field=0&step=3#notebook','v4/?home=1358981654&field=0&step=3#notebook'],
    ['?home=1&step=3#notebook','v4/?home=1&step=3#notebook'],['?replay=slice-journal','v4/?replay=slice-journal'],['?law=v3&home=1','v4/?home=1'],
  ])assert.equal(enter(address),end,address);
}

// The law gate sends a link with ?law= on an archived page to the page of that law before the
// body is parsed, with every other parameter and the hash. A page of the current law drops it.
{
  const source=read('docs/LSS/law-gate.js');
  const gate=(href,head)=>{
    const attrs=html=>Object.fromEntries([...html.matchAll(/([a-z-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
    const metas=[...head.matchAll(/<meta name="ldc-law"[^>]*>/g)].map(m=>attrs(m[0]));
    const links=[...head.matchAll(/<link rel="alternate"[^>]*>/g)].map(m=>attrs(m[0]));
    const el=a=>({...a,getAttribute:k=>a[k]??null,hasAttribute:k=>k in a,get content(){return a.content;},get href(){return new URL(a.href,href).href;}});
    let replaced=null,pending=false,hidden=false,rewritten=null;
    const location={href,pathname:new URL(href).pathname,search:new URL(href).search,hash:new URL(href).hash,replace:url=>{replaced=url;}};
    const history={state:null,replaceState:(state,title,url)=>{rewritten=url;}};
    const document={
      addEventListener(){},
      querySelector:sel=>sel.startsWith('meta')&&metas[0]?el(metas[0]):null,
      querySelectorAll:()=>links.map(el),
      documentElement:{style:{set visibility(v){hidden=v==='hidden';}},setAttribute:k=>{if(k==='data-law-pending')pending=true;},removeAttribute(){}},
    };
    runInNewContext(source,{location,history,document,URL,URLSearchParams,setTimeout:()=>{}});
    return rewritten===null?{replaced,pending,hidden}:{replaced,pending,hidden,rewritten};
  };
  const page=name=>readFileSync(new URL(name,docs),'utf8'),stays={replaced:null,pending:false,hidden:false};
  for(const [href,name,end] of [
    ['archived-player.html?law=v4&step=1','archived-player.html','v4/?step=1'],
    ['archived-player.html?home=1358981654&step=3#notebook','archived-player.html','v4/?home=1358981654&step=3#notebook'],
    ['v4/?pass=sphere&contact=4','v4/index.html','v5/?pass=sphere&contact=4'],
    ['v4/?experiment=row-04','v4/index.html','archived-player.html?experiment=row-04'],
    ['v4/?setup=central-journal&run=level202-r7904','v4/index.html','archived-player.html?setup=central-journal&run=level202-r7904'],
    ['v4/?law=v3','v4/index.html','archived-player.html'],
    ['v4/catalogue.html?law=reciprocal_seam_v5&id=42','v4/catalogue.html','v5/catalogue.html?id=42'],
    ['v4/catalogue.html?law=reciprocal_seam&run=level202-r7904','v4/catalogue.html','catalogue.html?run=level202-r7904'],
    ['particles-leptons.html?law=v4','particles-leptons.html','v4/particles-leptons.html'],
    ['slices.html?law=reciprocal_seam_v4&dataBase=x&id=7#tab','slices.html','v4/slices.html?dataBase=x&id=7#tab'],
    ['evidence.html?law=reciprocal_seam_v4','evidence.html','v4/evidence.html'],
    // The replay decides over ?law=, in one step.
    ['archived-player.html?law=v3&home=1','archived-player.html','v4/?home=1'],
  ]){
    const r=gate(site+href,page(name));
    assert.equal(r.replaced,site+end);assert.ok(r.hidden);
  }
  // A replay of the page's own law under another ?law= stays and drops the parameter.
  for(const [href,name,end] of [['v4/?home=1&law=v3#x','v4/index.html','/v4/?home=1#x'],['archived-player.html?law=v4&experiment=row-4','archived-player.html','/archived-player.html?experiment=row-4'],
    // A page of the current law shows its own records under any ?law=.
    ['v5/catalogue.html?law=v4&id=2#y','v5/catalogue.html','/v5/catalogue.html?id=2#y'],['v5/?law=v3','v5/index.html','/v5/'],['v5/slices.html?law=nope','v5/slices.html','/v5/slices.html'],['v5/?home=48&law=v5','v5/index.html','/v5/?home=48']])
    assert.deepEqual(gate(site+href,page(name)),{...stays,rewritten:end},href);
  // Every other address keeps its page.
  for(const [href,name] of [['v4/','v4/index.html'],['v5/','v5/index.html'],['v5/?mode=world','v5/index.html'],['v5/?mode=screen','v5/index.html'],['archived-player.html','archived-player.html'],
    ['v4/?home=1&experiment=row-04','v4/index.html'],['archived-player.html?experiment=row-04&home=1','archived-player.html'],['archived-player.html?station=1597151118','archived-player.html'],
    ['catalogue.html?home=1','catalogue.html'],['v4/catalogue.html?experiment=row-04','v4/catalogue.html'],['catalogue.html','catalogue.html'],['catalogue.html?law=reciprocal_seam','catalogue.html'],
    ['catalogue.html?law=v3','catalogue.html'],['v4/catalogue.html?law=reciprocal_seam_v4&home=1','v4/catalogue.html'],['v4/?law=v4','v4/index.html']])
    assert.deepEqual(gate(site+href,page(name)),stays,href+' moved');
  const r=gate(site+'catalogue.html?law=nope',page('catalogue.html'));
  assert.equal(r.replaced,null);assert.ok(r.pending,'an unknown law shows the page before its notice');
}
assert.equal(PAGES[''],PAGES['index.html']);
// The archived pages load the law context through the shell.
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
  // The short names choose the same law.
  for(const [short,id] of Object.entries(LAW_ALIASES)){
    const law=lawById(id);
    if(law.kernel)assert.equal(takeLaw(['--law',short],{runs:[id]}),law);
  }
}
// Every law that runs names the command line that runs it.
for(const law of LAWS.filter(law=>law.kernel))assert.ok(law.command,law.id+' names no command line');
const tool=(...args)=>spawnSync(process.execPath,args,{cwd:fileURLToPath(root),encoding:'utf8',env:{...process.env,LDC_LAW:''}});
const withLaw=(name,...args)=>spawnSync(process.execPath,args,{cwd:fileURLToPath(root),encoding:'utf8',env:{...process.env,LDC_LAW:name}});
// The readers of the default law refuse another law that runs and name its command.
for(const law of LAWS.filter(law=>law.kernel&&law.id!==DEFAULT_LAW)){
  for(const reader of ['tools/observe.mjs','tools/slice.mjs','tools/consensus-atlas.mjs']){
    for(const r of [tool(reader,'--law',law.id),withLaw(law.id,reader)]){
      assert.equal(r.status,2,reader+' ran '+law.id);
      assert.ok(r.stderr.includes('use '+law.command),reader+' did not name the command of '+law.id);
    }
  }
}
// The v4 command line runs v4, by default and by name, and refuses v3 with its command.
{
  for(const r of [tool('tools/v4.mjs','replays','--json'),tool('tools/v4.mjs','--law','v4','replays','--json'),withLaw('v4','tools/v4.mjs','replays','--json')]){
    assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).length,39);
  }
  // Help answers under any LDC_LAW; an explicit --law still decides.
  for(const r of [withLaw('v3','tools/v4.mjs','--help'),withLaw('v4','tools/settle.mjs','--help'),withLaw('v4','tools/observe.mjs','--help')])
    assert.equal(r.status,0,r.stderr);
  assert.equal(tool('tools/observe.mjs','--law','v4','--help').status,2);
  for(const r of [tool('tools/v4.mjs','--law','v3','census'),withLaw('v3','tools/v4.mjs','census')]){
    assert.equal(r.status,2,'tools/v4.mjs ran v3');assert.ok(r.stderr.includes('use '+reference.command));
  }
  const replay=JSON.parse(tool('tools/v4.mjs','replay','1358981654','--count','20','--json').stdout);
  assert.equal(replay.replay,25);assert.deepEqual(replay.readings.map(r=>r.count),[20]);
  // Several counts: a comma list or a repeated option, in any order; bare numbers are refused with the form to use.
  for(const args of [['replay','1','--count','0,8,20'],['--count=0','replay','--count','8,20','1']])
    assert.deepEqual(JSON.parse(tool('tools/v4.mjs',...args,'--json').stdout).readings.map(r=>r.count),[0,8,20],args.join(' '));
  {const r=tool('tools/v4.mjs','replay','1','--count','0','8');assert.equal(r.status,2);assert.ok(r.stderr.includes('--count 0,8,20'));}
  const census=JSON.parse(tool('tools/v4.mjs','census','--json').stdout);
  assert.equal(census.reporting,292008385);
  const info=JSON.parse(tool('tools/v4.mjs','information','--json').stdout);
  assert.ok(info.some(c=>c.id==='guard_primary'));
  for(const args of [['bogus'],['replay','99'],['replay','1','--field','2'],['census','extra']])
    assert.equal(tool('tools/v4.mjs',...args).status,2,'tools/v4.mjs accepted '+args.join(' '));
}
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
  const run=(...args)=>spawnSync(fileURLToPath(lss),args,{encoding:'utf8',env:{...process.env,LDC_LAW:''}});
  const plain=run('repair','1','0'),named=run('--law',DEFAULT_LAW,'repair','1','0'),short=run('--law','v3','repair','1','0');
  assert.equal(named.status,0);assert.equal(named.stdout,plain.stdout);assert.equal(short.stdout,plain.stdout);
  for(const law of LAWS.filter(law=>law.id!==DEFAULT_LAW)){
    const r=run('--law',law.id,'repair','1','0');
    assert.notEqual(r.status,0,'the native runner ran '+law.id);
    assert.match(r.stderr,/no kernel of the law/);
    if(law.command)assert.ok(r.stderr.includes('use '+law.command),'the native runner did not name the command of '+law.id);
    const help=spawnSync(fileURLToPath(lss),['--help'],{encoding:'utf8',env:{...process.env,LDC_LAW:law.id}});
    assert.equal(help.status,0,'the native runner refused --help under LDC_LAW='+law.id);
  }
}
console.log(`laws: ${LAWS.length} registered, default ${DEFAULT_LAW}; ${pages.length} pages; ${experiments.length+setups.length} replays${existsSync(lss)?'; native runner checked':''}`);
