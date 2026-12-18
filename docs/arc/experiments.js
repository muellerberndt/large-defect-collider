// The runs of the release, read from its manifest and checked against the published SHA-256.
import {RELEASE,releaseManifest} from './runs.js';
const by=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-US');
const FILES=['home.json','pass.npz','versions.npz','result.json','manifest.json'];

async function main(){
  try{
    const {manifest,verified,digest}=await releaseManifest();
    by('release-check').innerHTML=verified?
      `<span class="tag ok">verified</span> Release manifest SHA-256 <span class="hash">${digest}</span>`:
      `<span class="tag warm">mismatch</span> The release manifest has SHA-256 <span class="hash">${digest}</span>, not the published value.`;
    const rows=Object.entries(manifest.runs).map(([id,r])=>{
      const L=Number(id.slice(1,2)), seed=id.split('-')[1];
      const files=FILES.map(f=>`<a href="${RELEASE.base}${id}/${f}">${f.replace(/\.(json|npz)$/,'')}</a>`).join(' · ');
      return `<tr><td><a href="./?run=${id}">${id}</a></td><td class="num">${L}</td><td class="num">${fmt(20*4**L)}</td><td class="num">${seed}</td><td class="num">${fmt(r.passes)}</td><td class="num">${fmt(r.strict)}</td><td class="num">${fmt(r.accepted)}</td><td>${files}</td></tr>`;
    }).join('');
    by('runs').innerHTML=`<thead><tr><th>Run</th><th class="num">Level</th><th class="num">Homes</th><th class="num">Seed</th><th class="num">Active passes</th><th class="num">Strict repairs</th><th class="num">Lines passing every check</th><th>Files</th></tr></thead><tbody>${rows}</tbody>`;
  }catch(e){by('release-check').textContent=e.message;}
}
main();
