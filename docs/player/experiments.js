// The list of stored experiments: one row per screen, with the journal of every named
// observer as a link into the player.
const fmt=n=>Number(n).toLocaleString('en-US');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cap=s=>s[0].toUpperCase()+s.slice(1);
const note=document.getElementById('count-note'), table=document.getElementById('runs');
const screenKey=e=>`${e.kind}/${e.level}/${e.radius??'all'}`;

function row(list){
  const e=list[0], versions=list.map(x=>x.last_version), lo=Math.min(...versions), hi=Math.max(...versions);
  const screen=e.kind==='slice'?`Level ${e.level} slice · ${fmt(e.screen_homes)} homes around observer 0`:`${fmt(e.screen_homes)} homes · level ${e.level}`;
  const delivered=e.settled?'every seal, to every home':`to the named observers, from ${fmt(e.radius)} contacts`;
  // one line per seed: the observers, each with the replay that draws every home where one is stored
  const seeds=[...new Set(list.map(x=>x.seed))].map(seed=>{
    const names=[...new Set(list.filter(x=>x.seed===seed).map(x=>x.observer.name))];
    const links=names.map(name=>{
      const drawings=list.filter(x=>x.seed===seed&&x.observer.name===name), best=drawings.find(x=>x.mesh.shift===0)||drawings[0];
      return `<a href="./?run=${encodeURIComponent(best.id)}">${esc(best.observer.label)}</a>`;
    });
    return `<span class="muted">seed ${seed}</span> ${links.join(' · ')}`;
  });
  const runs=[...new Map(list.map(x=>[x.source.run,x.source])).values()].map(s=>s.url?`<a href="${esc(s.url)}">${esc(s.run)}</a>`:esc(s.run));
  return `<tr><td>${screen}</td><td>${delivered}</td><td class="num">${lo===hi?fmt(lo):`${fmt(lo)} to ${fmt(hi)}`}</td><td class="links">${seeds.join('<br>')}</td><td>${runs.join('<br>')}</td></tr>`;
}

fetch('data/janus/index.json',{cache:'no-cache'}).then(r=>{
  if(!r.ok) throw Error('Could not read the list of experiments.');
  return r.json();
}).then(({experiments,release})=>{
  const screens=new Map();
  for(const e of experiments){const k=screenKey(e);if(!screens.has(k)) screens.set(k,[]);screens.get(k).push(e);}
  const groups=[['Settled spheres',e=>e.kind==='sphere'&&e.settled],
    ['Level 202 slice · a slice is never settled',e=>e.kind==='slice'],
    ['Larger spheres · journals of named observers',e=>e.kind==='sphere'&&!e.settled]];
  let html='<thead><tr><th>Screen</th><th>Seals delivered</th><th class="num">Last version of the observers</th><th>Replays, by observer</th><th>Run folder</th></tr></thead>';
  for(const [name,test] of groups){
    const rows=[...screens.values()].filter(list=>test(list[0]));
    if(rows.length) html+=`<tbody><tr class="group"><th colspan="5">${name}</th></tr>${rows.map(row).join('')}</tbody>`;
  }
  table.innerHTML=html;
  note.innerHTML='Every run executes <b>Janus v1</b>, the repair law. It is specified on 20 and 80 homes; larger screens carry the same moves to further subdivisions of the same screen. A replay is the journal of one named observer: the seals that reached it, version by version.'+
    (release?` <a href="${esc(release)}">Download the runs</a>.`:'');
}).catch(e=>{note.textContent=e.message;});
