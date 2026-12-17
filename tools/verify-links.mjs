// Every local link of the shipped pages and of the documentation points at something that exists: a file, an
// anchor inside a page, or an entry of the player. Links to other hosts are not followed.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {experiments,setups,pages} from '../docs/LSS/player-experiments.js';
import {SITE} from '../docs/LSS/laws.js';

const root=new URL('../',import.meta.url),docs=new URL('docs/',root);
const entries=new Set([...experiments,...setups].map(e=>e.id).concat(Object.keys(pages)));
// The pages of a law with its own folder, such as v4/, are checked with the top-level pages.
const html=readdirSync(docs).filter(name=>name.endsWith('.html'))
  .concat(Object.values(SITE).filter(site=>site.folder).flatMap(({folder})=>
    readdirSync(new URL(folder,docs)).filter(name=>name.endsWith('.html')).map(name=>folder+name)));
const problems=[];
function pageIds(name,text){
  const ids=new Set();
  for(const [,id] of text.matchAll(/\sid="([^"]+)"/g)){
    if(ids.has(id))problems.push(name+': duplicate anchor #'+id);
    ids.add(id);
  }
  return ids;
}
const idsOf=new Map(html.map(name=>[name,pageIds(name,readFileSync(new URL(name,docs),'utf8'))]));
let checked=0;
function local(from,target,context){
  if(/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)||target.startsWith('data:'))return;
  checked++;
  const [path,hash]=target.split('#'),[file,query]=path.split('?');
  // A bare anchor or query stays on the page. A path from the site root starts at docs/.
  const inside=fileURLToPath(from).startsWith(fileURLToPath(docs));
  const resolved=file===''?(query!=null&&inside?new URL('index.html',docs):from):file.startsWith('/')?new URL(file.slice(1)||'index.html',docs):new URL(file,from);
  let name=fileURLToPath(resolved);
  // The site serves the index of a folder. A document of the repository can name a folder itself.
  if(resolved.pathname.endsWith('/')&&(inside||existsSync(fileURLToPath(new URL('index.html',resolved)))))name=fileURLToPath(new URL('index.html',resolved));
  if(!existsSync(name)){problems.push(context+': missing '+target);return;}
  const page=name.endsWith('.html')&&name.startsWith(fileURLToPath(docs))?name.slice(fileURLToPath(docs).length):null;
  // Replays of the archived player, at its own address or through the entry page.
  if(query&&(page==='index.html'||page==='archived-player.html')){
    const id=new URLSearchParams(query).get('setup')??new URLSearchParams(query).get('experiment');
    if(id&&!entries.has(id)&&!/^row-\d+$/.test(id))problems.push(context+': unknown player entry '+id);
  }
  // Anchors that a page writes itself at run time are not checked here. The browser run covers them.
  if(hash&&page&&idsOf.has(page)&&!idsOf.get(page).has(hash)&&!dynamic.has(page))problems.push(context+': missing anchor #'+hash+' in '+page);
}
// Pages whose anchors are rendered by their scripts.
// In v4/ the catalogue routes its hash and the player reads its query at run time.
const dynamic=new Set(['archived-player.html','v4/catalogue.html','v4/index.html','journal.html','catalogue.html','standard-model.html','particles-leptons.html','particles-quarks.html','particles-bosons.html','reciprocal-seam-particle-catalogue.html','instruments.html']);
for(const name of html){
  const text=readFileSync(new URL(name,docs),'utf8'),from=new URL(name,docs);
  for(const [,target] of text.matchAll(/\s(?:href|src)="([^"]+)"/g))local(from,target.replaceAll('&amp;','&'),'docs/'+name);
}
for(const name of ['README.md','FEATURES.md','ARCHIVE.md','ENGINE.md','AGENTS.md','CHANGELOG.md','science/README.md','science/reciprocal_seam_v5/WORLD.md','science/JOURNAL.md','science/electric_catalogue/README.md','science/electric_catalogue/RANKING.md','science/electric_catalogue/IDENTIFICATION.md']){
  const file=new URL(name,root);
  if(!existsSync(fileURLToPath(file)))continue;
  const text=readFileSync(file,'utf8');
  if(name==='science/JOURNAL.md')pageIds(name,text);
  for(const [,target] of text.matchAll(/\]\(([^)\s]+)\)/g))local(file,target.split('#')[0]||name.split('/').at(-1),name);
}
for(const line of problems)console.error(line);
assert.equal(problems.length,0,problems.length+' broken local links');
console.log('Verified '+checked+' local links of '+html.length+' pages and the documentation.');
