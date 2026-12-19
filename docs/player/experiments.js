// The table of stored experiments, read from the registry that the player uses.
import {registry,LAWS} from './replay.js';
const by=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-US');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const FILES=['home.json','pass.npz','versions.npz'];

// A folder in the theory repository serves its files under /raw/; an archive folder directly.
function fileUrl(base,name){
  if(/github\.com\/.+\/tree\//.test(base)) return base.replace('/tree/','/raw/').replace(/\/?$/,'/')+name;
  return base.replace(/\/?$/,'/')+name;
}

registry().then(list=>{
  const rows=list.map(e=>{
    const src=e.source?.url;
    const files=src?`<a href="${esc(src)}">folder</a> · `+FILES.map(f=>`<a href="${esc(fileUrl(src,f))}" title="SHA-256 ${esc(e.source.files?.[f]||'')}">${f}</a>`).join(' · '):'';
    const paths=e.level===2&&e.twin?` · <a href="./?run=${encodeURIComponent(e.id)}&amp;view=tracks">Tracks</a>`:'';
    return `<tr><td>${LAWS[e.law]||esc(e.law)}</td><td>${esc(e.set)}</td><td class="num">${e.level}</td><td class="num">${e.seed}</td><td class="num">${fmt(e.homes)}</td><td class="num">${fmt(e.writes)}</td><td class="num">${fmt(e.strict)}</td><td class="num">${fmt(e.lastSeal)}</td><td>${e.settled?'yes':'no'}</td><td><a href="./?run=${encodeURIComponent(e.id)}">Replay</a>${paths} <span class="muted">${(e.bytes/1e6).toFixed(2)} MB</span></td><td>${files}</td></tr>`;
  }).join('');
  by('runs').innerHTML=`<thead><tr><th>Law</th><th>Set</th><th class="num">Level</th><th class="num">Seed</th><th class="num">Homes</th><th class="num">Active writes</th><th class="num">Strict repairs</th><th class="num">Last seal</th><th>Settled</th><th>Replay</th><th>Source files</th></tr></thead><tbody>${rows}</tbody>`;
  by('count-note').textContent='';
}).catch(e=>{by('count-note').textContent=e.message;});
