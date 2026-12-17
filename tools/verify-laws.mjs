#!/usr/bin/env node
// The register of repair laws agrees with the shipped kernel, every page names its data and
// loads the law switch, every replay names a law with replays, and the command line refuses a
// law without a kernel: the Node readers, the shared option reader and the native runner.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {CURRENT_LAW,DATASETS,DEFAULT_LAW,LANDING,LAWS,LAW_ALIASES,PAGES,PROGRAMME,SITE,counterpart,entryLaw,hasDataset,landingHref,lawById,lawPages,pageHref,resolveLaw} from '../docs/LSS/laws.js';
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

// Each law has its own pages, written from the register: the masthead with the sections of
// the law and the law switch, the head block and, for a law with a folder, the whole page.
{
  const {sitePages,expected}=await import('./site-pages.mjs');
  const listed=sitePages();
  for(const [law,page,url] of listed){
    const html=readFileSync(url,'utf8');
    assert.equal(html,expected(law,page,html),SITE[law.id].folder+page+' is out of date: run node tools/site-pages.mjs');
    if(page==='help.html'){
      for(const id of ['substrate','fields','spacetime']){
        assert.ok(html.includes('href="#'+id+'"')&&html.includes('<section id="'+id+'">'),law.id+' missing manual section '+id);
      }
      assert.match(html,/objective reality/i);
    }
    assert.equal((html.match(/<header class="mast" data-site="masthead">/g)||[]).length,1,page+' has no single masthead');
    assert.ok(html.includes(`<meta name="ldc-law" content="${law.id}"`),page+' does not name its law');
    // The brand opens the landing. Only the root player names it for the gate.
    assert.ok(html.includes(`<a class="brand" href="${landingHref(law)}">`),SITE[law.id].folder+page+' does not link the landing');
    assert.equal(html.includes('data-landing="'),!SITE[law.id].folder&&page==='index.html',SITE[law.id].folder+page+' names the landing');
    // The law switch names the current law first and marks every other law as earlier.
    const order=[...html.matchAll(/<div class="law-switch"[^]*?<\/div>/g)][0][0].match(/data-law="[a-z_0-9]+"/g).map(x=>x.slice(10,-1));
    assert.deepEqual(order,[CURRENT_LAW,...LAWS.map(other=>other.id).filter(id=>id!==CURRENT_LAW)],page+' orders the law switch '+order);
    assert.equal(html.match(/<div class="law-switch"[^]*?<\/div>/)[0].split('>earlier<').length-1,LAWS.length-1,page+' does not mark the earlier laws');
    // Every page names its law in the banner: the current law or an earlier one.
    assert.ok(html.includes(`<p class="law-bar-name">${law.title} <span>${law.id===CURRENT_LAW?'Current law':'Earlier law'}</span>`),SITE[law.id].folder+page+' has no law banner');
    for(const other of LAWS.filter(other=>other!==law)){
      const target=counterpart(page,other);
      assert.ok(lawPages(other).includes(target),page+' has no counterpart under '+other.id);
      assert.ok(existsSync(new URL(SITE[other.id].folder+target,docs)),'missing counterpart '+SITE[other.id].folder+target);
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
  // Every page of a folder has a namesake under the default law, so the switch returns to it.
  for(const law of folders)for(const page of lawPages(law))assert.equal(counterpart(page,reference),page);
  assert.equal(resolveLaw('v4'),lawById('reciprocal_seam_v4'));assert.equal(resolveLaw('v3'),reference);
  assert.equal(resolveLaw('v5'),lawById('reciprocal_seam_v5'));
  // The landing is Holographic world of the current law. A link to the root player names its law,
  // because the bare root address opens the landing.
  const [v3,v4,v5]=['reciprocal_seam','reciprocal_seam_v4','reciprocal_seam_v5'].map(lawById);
  assert.equal(CURRENT_LAW,v5.id);assert.equal(LANDING.law,CURRENT_LAW);
  assert.deepEqual([v3,v4,v5].map(landingHref),['v5/?mode=world','../v5/?mode=world','./?mode=world']);
  assert.deepEqual([v3,v4,v5].map(law=>pageHref(law,v3,'index.html')),['./?law=v3','../?law=v3','../?law=v3']);
  assert.deepEqual([v3,v4,v5].map(law=>pageHref(law,v3,'catalogue.html')),['catalogue.html','../catalogue.html','../catalogue.html']);
  assert.equal(pageHref(v3,v5,'index.html'),'v5/');assert.equal(pageHref(v5,v5,'index.html'),'./');
}

// The law gate sends a link with ?law= to the page of that law before the body is parsed,
// with every other parameter and the hash.
{
  const {runInNewContext}=await import('node:vm');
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
  const page=name=>readFileSync(new URL(name,docs),'utf8');
  const site='https://ldc.floatingpragma.ai/';
  for(const [href,name,end] of [
    ['?law=v5&key=1','index.html','v5/?key=1'],
    ['v4/?pass=sphere&contact=4','v4/index.html','v5/?pass=sphere&contact=4'],
    ['v5/?home=48','v5/index.html','v4/?home=48'],
    ['v5/?setup=central-journal','v5/index.html','?setup=central-journal'],
    ['v4/catalogue.html?law=reciprocal_seam_v5&id=42','v4/catalogue.html','v5/catalogue.html?id=42'],
    ['v5/catalogue.html?law=v4','v5/catalogue.html','v4/catalogue.html'],
    ['v5/slices.html?law=v3','v5/slices.html','slices.html'],
  ]) assert.equal(gate(site+href,page(name)).replaced,site+end);
  let r=gate(site+'?law=reciprocal_seam_v4&home=1358981654&field=0&step=3#notebook',page('index.html'));
  assert.equal(r.replaced,site+'v4/?home=1358981654&field=0&step=3#notebook');assert.ok(r.hidden);
  r=gate(site+'particles-leptons.html?law=v4',page('particles-leptons.html'));
  assert.equal(r.replaced,site+'v4/particles-leptons.html');
  r=gate(site+'slices.html?law=reciprocal_seam_v4&dataBase=x&id=7#tab',page('slices.html'));
  assert.equal(r.replaced,site+'v4/slices.html?dataBase=x&id=7#tab');
  r=gate(site+'evidence.html?law=reciprocal_seam_v4',page('evidence.html'));
  assert.equal(r.replaced,site+'v4/evidence.html');
  r=gate(site+'v4/catalogue.html?law=reciprocal_seam&run=level202-r7904',page('v4/catalogue.html'));
  assert.equal(r.replaced,site+'catalogue.html?run=level202-r7904');
  // The bare root address opens the landing before the body is parsed. Any query keeps the root player.
  for(const href of [site,site+'index.html',site+'#top']){
    r=gate(href,page('index.html'));
    assert.equal(r.replaced,site+'v5/?mode=world',href+' did not open the landing');assert.ok(r.hidden);
  }
  for(const href of [site+'?law=v3',site+'?law=reciprocal_seam',site+'index.html?law=v3',site+'?experiment=row-04',site+'?setup=central-journal',site+'?station=1597151118'])
    assert.deepEqual(gate(href,page('index.html')),{replaced:null,pending:false,hidden:false},href+' moved');
  // ?law=v3 on another law's player reaches the root player with its parameter.
  for(const name of ['v4/index.html','v5/index.html'])assert.equal(gate(site+name.replace('index.html','')+'?law=v3',page(name)).replaced,site+'?law=v3');
  for(const name of ['v4/','v5/','v5/?mode=world','v5/?mode=screen'])
    assert.deepEqual(gate(site+name,page(name.replace(/\?.*/,'')+'index.html')),{replaced:null,pending:false,hidden:false},name+' moved');
  // A replay link reaches the player of the law that recorded it, with no ?law=.
  r=gate(site+'?home=1358981654&step=3#notebook',page('index.html'));
  assert.equal(r.replaced,site+'v4/?home=1358981654&step=3#notebook');assert.ok(r.hidden);
  r=gate(site+'v4/?experiment=row-04',page('v4/index.html'));
  assert.equal(r.replaced,site+'?experiment=row-04');
  r=gate(site+'v4/?setup=central-journal&run=level202-r7904',page('v4/index.html'));
  assert.equal(r.replaced,site+'?setup=central-journal&run=level202-r7904');
  // The replay decides over ?law=, in one step.
  r=gate(site+'?law=v3&home=1',page('index.html'));
  assert.equal(r.replaced,site+'v4/?home=1');
  // A replay of the page's own law under another ?law= stays and drops the parameter.
  r=gate(site+'v4/?home=1&law=v3#x',page('v4/index.html'));
  assert.equal(r.replaced,null);assert.equal(r.rewritten,'/v4/?home=1#x');
  r=gate(site+'?law=v4&experiment=row-4',page('index.html'));
  assert.equal(r.replaced,null);assert.equal(r.rewritten,'/?experiment=row-4');
  // Its own replay and a page that is no player keep the page.
  for(const [href,name] of [[site+'v4/?home=1&experiment=row-04','v4/index.html'],[site+'?experiment=row-04&home=1','index.html'],
    [site+'catalogue.html?home=1','catalogue.html'],[site+'v4/catalogue.html?experiment=row-04','v4/catalogue.html']])
    assert.deepEqual(gate(href,page(name)),{replaced:null,pending:false,hidden:false},href+' moved');
  for(const [href,name] of [[site+'catalogue.html',  'catalogue.html'],[site+'catalogue.html?law=reciprocal_seam','catalogue.html'],[site+'catalogue.html?law=v3','catalogue.html'],
    [site+'v4/catalogue.html?law=reciprocal_seam_v4&home=1','v4/catalogue.html'],[site+'v4/?law=v4','v4/index.html']])
    assert.deepEqual(gate(href,page(name)),{replaced:null,pending:false,hidden:false},href+' moved');
  r=gate(site+'catalogue.html?law=nope',page('catalogue.html'));
  assert.equal(r.replaced,null);assert.ok(r.pending,'an unknown law shows the page before its notice');
}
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
