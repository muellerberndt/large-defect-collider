#!/usr/bin/env node
// The catalogue of collective preparations (science/collective/catalogue.py) must restate the v4 cut of campaign
// 20261213-v4-r13952-01 and agree with itself, with the published baseline and with the browser modules.
//  - The census adds up: groups by size, grouped repairs, bridges per repair, rings, the groups of three or more.
//  - The baseline that the builder recounted from the projection equals weak.json and directory.json, which other
//    builders wrote: repairs, bridges, the 112 pair patterns, the 56 isolated ones and their openings, the 104
//    footprint classes.
//  - Every index file and home page has the digest that collective.json and the receipts name, and lists each group
//    of three or more once, by topology, pattern and id. The summary agrees with the index files of the same build:
//    counts and histograms of every topology and pattern, representatives. Native rows and offsets of all member
//    homes rise together. A group with a contact that leaves the reporting core has its charge and its counts of
//    vacant, held and abstained neighbours unread.
//  - Every pattern holds one double and one vacancy per strict contact, whose settled charges sum to −e.
//  - The same enumeration on the three v3 cuts of the seed (collective-runs.json, written by compare_runs.py) finds
//    the same records of every reporting home and the same closed groups, both ways.
//  - Only connection is claimed as evidence.
//  - With --online, five groups read from the public archive, one of them at the edge of the reporting core, pass
//    the checks of the browser and give the readings of the index; a ring presented as a chain and three repairs
//    of a chain of four are refused; the cameras of two groups decode against the native geometry and the port chart,
//    and the replay of the group at the edge shows its unread readings as unread.
// The independent recount of the groups from the projection is check_groups.py, which needs the projection.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {readOptions} from './options.mjs';

const usage=`node tools/verify-collective.mjs [--online]

Checks the catalogue of groups of linked repairs on the Level 202 cut of Reciprocal Seam v4 offline: the census,
the reproduced baseline, every index file and home page, the patterns and the evidence levels.
  --online   Also checks five groups and the cameras of two against the public archive and requires two forged
             groups to be refused.`;
const {values:v}=readOptions({options:{help:{type:'boolean'},online:{type:'boolean'}}});
if(v.help){console.log(usage);process.exit(0);}

const data=new URL('../docs/LSS/data/',import.meta.url),folder='reciprocal_seam_v4/';
const bytes=(name)=>readFileSync(new URL(folder+name,data));
const json=(name)=>JSON.parse(bytes(name));
const sha=(b)=>createHash('sha256').update(b).digest('hex');
const receipts=JSON.parse(readFileSync(new URL('receipts.json',data))).files;
const c=json('collective.json'),P=json('collective-patterns.json'),weak=json('weak.json'),directory=json('directory.json');
const sum=(xs)=>xs.reduce((n,x)=>n+x,0);
let checks=0;
const ok=(cond,why)=>{assert.ok(cond,why);checks++;};
const eq=(a,b,why)=>{assert.deepEqual(a,b,why);checks++;};

// The cut.
const manifest='da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07';
eq([c.law,c.run,c.campaign,c.release,c.seed,c.shot,c.manifest_sha256],['reciprocal_seam_v4','level202-r13952','20261213-v4-r13952-01','20261203-electric-seams-v1',2026120202,0,manifest],'the cut');
eq([P.run,P.manifest_sha256],[c.run,manifest],'patterns of the same cut');
eq([weak.manifest_sha256,directory.manifest_sha256],[manifest,manifest],'baseline of the same cut');
eq(c.inputs,{'weak.json':sha(bytes('weak.json')),'directory.json':sha(bytes('directory.json'))},'inputs are the shipped baseline');
eq(Object.keys(c.builders),['project.py','groups.cpp','../reciprocal_seam_v4/projection.hpp','check_groups.py','collective.py','catalogue.py',
  '../reciprocal_seam_v4/compact.py','../electric_catalogue/build.py'],'builders');
for(const name of Object.keys(c.builders))
  eq(c.builders[name],sha(readFileSync(new URL('../science/collective/'+name,import.meta.url))),'builder '+name+' is the committed source');

// The census adds up.
const k=c.census,sizes=Object.entries(k.sizes).map(([s,n])=>[Number(s),n]);
eq(sum(sizes.map(([,n])=>n)),k.groups,'groups by size');
eq(sum(sizes.map(([s,n])=>s*n)),k.grouped_repairs,'grouped repairs');
eq(sum(sizes.filter(([s])=>s>=3).map(([,n])=>n)),k.larger,'groups of three or more');
eq(sum(sizes.filter(([s])=>s>=3).map(([s,n])=>s*n)),k.larger_repairs,'repairs in groups of three or more');
eq(sum(k.degrees),k.repairs,'bridges per repair cover every repair');
eq(k.repairs-k.degrees[0],k.grouped_repairs,'a repair with a bridge is grouped');
eq(sum(Object.values(k.cycles)),k.groups,'rings per group');
eq(k.seams,k.repairs+k.one_reporting_end,'seams are repairs or have one reporting end');

// The baseline equals the published catalogue.
eq(c.baseline.strict,weak.coverage.strict,'repairs of weak.json');
eq(k.repairs,weak.coverage.strict,'repairs of the census');
eq(c.baseline.bridges,sum(weak.patterns.map((p)=>p.count)),'bridges of weak.json');
eq(sum(k.degrees.map((n,d)=>n*d)),2*c.baseline.bridges,'two ends per bridge');
eq(c.baseline.isolated,sum(weak.patterns.filter((p)=>p.isolated_footprints).map((p)=>p.count)),'bridges between single-seam footprints');
eq([c.baseline.patterns,c.baseline.isolated_patterns],[weak.patterns.length,weak.patterns.filter((p)=>p.isolated_footprints).length],'pair patterns');
eq(c.baseline.openings,sum(weak.patterns.map((p)=>p.outlets?.count??0)),'openings recounted from the projection');
eq([c.baseline.footprints.classes,c.baseline.footprints.complete],[directory.classes.length,sum(directory.classes.map((d)=>d.count))],'footprint classes');
eq([c.baseline.strict,c.baseline.bridges,c.baseline.isolated,c.baseline.isolated_patterns,c.baseline.openings],[12501370,1220408,453432,56,4641],'the published baseline of WEAK.md');
// Every pair pattern of weak.json, split into pairs and links inside larger groups.
const key=(isolated,pattern)=>(isolated?1:0)+':'+pattern.join(',');
const published=new Map(weak.patterns.map((p)=>[key(p.isolated_footprints,p.pattern),p.count]));
eq(c.pairs.length,published.size,'every pair pattern');
for(const p of c.pairs){
  eq(p.links,published.get(key(p.isolated_footprints,p.pattern)),'links of pair pattern '+p.pattern);
  eq(p.in_pairs+p.in_larger,p.links,'pairs and larger groups of '+p.pattern);
  if(p.isolated_footprints)eq(weak.patterns.filter((q)=>q.isolated_footprints)[p.view-1].pattern,p.pattern,'release view of '+p.pattern);
  else eq(p.view,null,'no release view');
}
eq(sum(c.pairs.map((p)=>p.in_pairs)),k.sizes['2'],'one bridge per linked pair');
eq(sum(c.pairs.map((p)=>p.in_larger)),k.larger_bridges,'bridges of the groups of three or more');
const fp=Object.values(c.footprint_classes);
eq(sum(fp.map((x)=>x.in_pairs)),2*k.sizes['2'],'footprints of the linked pairs');
eq(sum(fp.map((x)=>x.in_larger)),k.larger_repairs,'footprints of the larger groups');
eq(sum(fp.map((x)=>x.repairs)),k.repairs,'footprints of all repairs');
for(const d of directory.classes)ok((c.footprint_classes[d.id]?.repairs??0)<=d.count*d.size,'repairs of footprint class '+d.id);

// Shapes and topologies.
eq(c.shapes[0],{id:1,name:'linked pair',repairs:2,bridges:1,cycles:0,count:k.sizes['2'],degrees:[1,1],topologies:[1]},'the linked pair');
eq(new Set(c.shapes.map((s)=>s.name)).size,c.shapes.length,'unique shape names');
eq(sum(c.shapes.slice(1).map((s)=>s.count)),k.larger,'shapes of the larger groups');
const T=c.topologies;
eq(T.map((t)=>t.id),T.map((_,i)=>i+2),'topology ids');
eq(sum(T.map((t)=>t.count)),k.larger,'topologies of the larger groups');
for(let i=1;i<T.length;i++)ok(T[i-1].repairs<T[i].repairs||T[i-1].repairs===T[i].repairs&&T[i-1].count>=T[i].count,'topologies by size, then count');
const letter={A:[2,-3],B:[2,0],C:[0,-3],D:[0,0]};
eq(P.labels,letter,'pattern letters');
for(const t of T){
  const s=c.shapes.find((x)=>x.id===t.shape);
  ok(s&&s.topologies.includes(t.id)&&s.repairs===t.repairs&&s.bridges===t.bridges,'shape of topology '+t.id);
  eq([t.homes,t.strict.length,t.quiet.length,t.cycles,t.layout.length,t.ends.length],[2*t.repairs,t.repairs,t.bridges,t.bridges-t.repairs+1,t.homes,2*t.bridges],'size of topology '+t.id);
  // Strict contacts pair the homes; bridges join homes of different repairs; the graph is connected, degree at most 3.
  const repairOf=new Array(t.homes).fill(-1),degree=new Array(t.homes).fill(0);
  t.strict.forEach(([a,b],r)=>{repairOf[a]=r;repairOf[b]=r;degree[a]++;degree[b]++;});
  ok(repairOf.every((r)=>r>=0),'strict contacts pair every home of topology '+t.id);
  const parent=[...repairOf.keys()],root=(x)=>parent[x]===x?x:(parent[x]=root(parent[x]));
  for(const [a,b] of [...t.strict,...t.quiet])parent[root(a)]=root(b);
  for(const [a,b] of t.quiet){ok(repairOf[a]!==repairOf[b],'a bridge joins two repairs in topology '+t.id);degree[a]++;degree[b]++;}
  ok(degree.every((d)=>d<=3)&&new Set(degree.map((_,i)=>root(i))).size===1,'connected trivalent homes in topology '+t.id);
  eq(t.ends.map(([h,[a,b]])=>h===a||h===b),t.ends.map(()=>true),'bridge ends of topology '+t.id);
  for(const name of ['charge','vacant_neighbours','writes','booked','footprints'])eq(sum(Object.values(t[name])),t.count,name+' of topology '+t.id);
  eq(sum(Object.values(t.charge_open)),t.open,'charge of the open groups of topology '+t.id);
  const rows=P.topologies[t.id];
  eq(rows.length,t.patterns,'patterns of topology '+t.id);
  eq(sum(rows.map((r)=>r[0])),t.count,'groups of the patterns of topology '+t.id);
  eq(new Set(rows.map((r)=>r[1]+'/'+r[2])).size,rows.length,'distinct patterns of topology '+t.id);
  for(const [count,homes,ends] of rows){
    ok(count>0&&homes.length===t.homes&&ends.length===2*t.bridges&&/^[ABCD]+$/.test(homes)&&/^[01]*$/.test(ends),'pattern of topology '+t.id);
    for(const [a,b] of t.strict){
      const [la,qa]=letter[homes[a]],[lb,qb]=letter[homes[b]];
      ok(la+lb===2&&la!==lb&&qa+qb===-3,'a double and a vacancy repaired to −e in topology '+t.id);
    }
  }
  for(let i=1;i<rows.length;i++)ok(rows[i-1][0]>=rows[i][0],'patterns by count in topology '+t.id);
}

// The index files and home pages.
const records=[],gunzip=(name,file)=>{
  const raw=bytes(name);
  eq(sha(raw),file.sha256,name+' digest');
  eq(receipts[folder+name],file.sha256,name+' receipt');
  eq(raw.length,file.bytes,name+' size');
  return gunzipSync(raw);
};
eq(c.index.groups.map((f)=>f.first),c.index.groups.map((_,i)=>i*8192),'index files of 8,192 groups');
for(const file of c.index.groups){
  const d=gunzip(file.path,file);
  eq([d.toString('latin1',0,4),d.readUInt32LE(4),d.readUInt32LE(8),d.readUInt32LE(12),d.length],['LDCG',1,file.count,file.homes,16+24*file.count+4*file.homes],file.path+' header');
  let h=16+24*file.count;
  for(let j=0;j<file.count;j++){
    const o=16+24*j,r={position:file.first+j,row:d.readUInt32LE(o),offset:d.readUInt32LE(o+4),slot:d[o+8],repairs:d[o+9],bridges:d[o+10],flags:d[o+11],
      topology:d.readUInt16LE(o+12),pattern:d.readUInt16LE(o+14),charge:d.readInt8(o+16),observers:d[o+17],vacant:d[o+18],held:d[o+19],
      abstained:d[o+20],writes:d[o+21],booked:d[o+22],footprints:d[o+23]};
    r.rows=Array.from({length:2*r.repairs},(_,x)=>d.readUInt32LE(h+4*x));h+=8*r.repairs;
    records.push(r);
  }
  eq(h,d.length,file.path+' homes');
}
eq(records.length,k.larger,'one record per group of three or more');
const byTopology=new Map(T.map((t)=>[t.id,t])),seenRows=new Set(),ids=new Set();
const hist=new Map(T.map((t)=>[t.id,{charge:{},charge_open:{},vacant_neighbours:{},writes:{},booked:{},footprints:{},open:0,single:0,patterns:new Map()}]));
const add=(h,x)=>{h[x]=(h[x]??0)+1;};
let previous=null;
for(const r of records){
  const t=byTopology.get(r.topology);
  ok(t&&r.repairs===t.repairs&&r.bridges===t.bridges&&r.pattern>=1&&r.pattern<=t.patterns&&r.slot<3,'record '+r.position);
  const id=3*r.offset+r.slot;
  ok(!ids.has(id),'one record per group id');ids.add(id);
  if(previous)ok(previous.topology<r.topology||previous.topology===r.topology&&(previous.pattern<r.pattern||previous.pattern===r.pattern&&3*previous.offset+previous.slot<id),'listing order at '+r.position);
  previous=r;
  ok(Math.min(...r.rows)===r.row,'the group id belongs to its lowest home');
  for(const x of r.rows){ok(!seenRows.has(x),'a home in one group only');seenRows.add(x);}
  const s=hist.get(r.topology);
  add(s.charge,r.charge);add(s.vacant_neighbours,r.vacant);add(s.writes,r.writes);add(s.booked,Math.min(r.booked,1));add(s.footprints,r.footprints);
  if(r.flags&3){s.open++;add(s.charge_open,r.charge);}
  if(r.flags&8)s.single++;
  s.patterns.set(r.pattern,(s.patterns.get(r.pattern)??0)+1);
  const open=(r.flags&1)!==0,unread=[r.charge===-128,r.vacant===255,r.held===255,r.abstained===255];
  ok(unread.every((x)=>x===open),'unread readings of record '+r.position+' where a contact leaves the reporting core');
  ok(r.writes<=r.repairs&&(r.footprints===255||r.footprints>=1&&r.footprints<=r.repairs)&&(open||r.held+r.vacant<=r.observers)&&r.booked<=2*r.repairs,'readings of record '+r.position);
  ok(r.charge===-128||r.charge<=0||r.observers>0,'neighbourhood charge of record '+r.position);
}
const keys=(h)=>Object.fromEntries(Object.entries(h).map(([x,n])=>[String(x),n]));
for(const t of T){
  const s=hist.get(t.id);
  for(const name of ['charge','charge_open','vacant_neighbours','writes','booked','footprints'])eq(keys(s[name]),keys(t[name]),name+' recomputed for topology '+t.id);
  eq([s.open,s.single],[t.open,t.isolated_footprints],'boundary and footprints recomputed for topology '+t.id);
  eq([...s.patterns.keys()].sort((a,b)=>a-b).map((p)=>s.patterns.get(p)),P.topologies[t.id].map((r)=>r[0]),'pattern counts recomputed for topology '+t.id);
  const g=records.filter((r)=>r.topology===t.id).reduce((a,r)=>3*r.offset+r.slot<3*a.offset+a.slot?r:a);
  eq([t.representative.group,t.representative.rows,t.representative.slot],[3*g.offset+g.slot,g.rows,g.slot],'representative of topology '+t.id);
}
eq(sum(T.map((t)=>t.open)),records.filter((r)=>r.flags&3).length,'open groups');
// The home pages: every member offset once, mapped to its group; rows and offsets rise together.
const offsets=new Map();
let last=-1,count=0;
for(const file of c.index.homes){
  const d=gunzip(file.path,file);
  eq([d.toString('latin1',0,4),d.readUInt32LE(4),d.readUInt32LE(8),d.length],['LDCH',1,file.count,12+8*file.count],file.path+' header');
  for(let j=0;j<file.count;j++){
    const x=d.readUInt32LE(12+4*j),p=d.readUInt32LE(12+4*file.count+4*j);
    ok(x>last&&p<records.length,'rising offsets in '+file.path);last=x;count++;
    if(!offsets.has(p))offsets.set(p,[]);
    offsets.get(p).push(x);
  }
  eq([d.readUInt32LE(12),d.readUInt32LE(12+4*file.count-4)],[file.first_offset,file.last_offset],file.path+' range');
}
eq(count,2*k.larger_repairs,'every member home');
const pairs=[];
for(const r of records){
  const xs=offsets.get(r.position);
  ok(xs&&xs.length===r.rows.length&&xs[0]===r.offset,'home offsets of group '+r.position);
  const rows=[...r.rows].sort((a,b)=>a-b);
  rows.forEach((row,i)=>pairs.push([row,xs[i]]));
}
pairs.sort((a,b)=>a[0]-b[0]);
for(let i=1;i<pairs.length;i++)ok(pairs[i][1]>pairs[i-1][1],'native rows and offsets rise together');
const offsetOf=new Map(pairs);
for(const t of T){
  const r=records.find((x)=>3*x.offset+x.slot===t.representative.group);
  const sorted=r.rows.map((row)=>offsetOf.get(row));
  eq(sorted,t.representative.offsets,'offsets of the representative of topology '+t.id);
}

// The same enumeration on the three v3 cuts of the seed (compare_runs.py): no record and no closed group differs.
const runs=json('collective-runs.json');
eq(receipts[folder+'collective-runs.json'],sha(bytes('collective-runs.json')),'receipt of the v3 comparison');
eq([runs.schema,runs.seed,runs.release,runs.large.run,runs.large.manifest_sha256],['ldc.collective-runs.v1',c.seed,c.release,c.run,manifest],'v3 comparison of this cut');
eq([runs.large.repairs,runs.large.bridges,runs.large.groups],[k.repairs,c.baseline.bridges,k.groups],'the large cut of the v3 comparison is this census');
// Manifests of the v3 runs of release 20261203-electric-seams-v1, as the archive gives them.
const v3={'level202-r2582':'51ae4864b4f0fc8c6ad85a5cbd39d03dea83904c1167f4027500914d001621f1',
  'level202-r3000':'4c394867bb29e6f11a783817708eb7e04e65405d9b2185c72eda04bb01a3bb47',
  'level202-r7904':'c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac'};
eq(runs.cuts.map((x)=>[x.run,x.manifest_sha256]),Object.entries(v3),'the three v3 cuts');
for(const x of runs.cuts){
  const r=x.records;
  eq([r.rows,r.electric,r.ports,r.reverse,r.ranks,r.neighbours,r.reporting,r.first_differing_offsets.length],[0,0,0,0,0,0,0,0],'records of '+x.run+' equal those of '+c.run);
  ok(r.reporting_homes>0&&r.reporting_homes<x.owners&&x.repairs<k.repairs&&x.bridges<c.baseline.bridges,'size of '+x.run);
  eq([x.closed.missing_in_large,x.closed.different,x.interior.missing_in_small,x.interior.different],[0,0,0,0],'groups of '+x.run);
  eq([x.closed.closed,x.closed.sizes_from_2],[x.interior.groups,x.interior.sizes_from_2],'closed groups of '+x.run+' are the groups of '+c.run+' inside it');
  ok(x.closed.closed<=x.closed.groups&&sum(x.closed.sizes_from_2)===x.closed.closed,'census of '+x.run);
}

// Evidence: connection only.
eq(c.evidence.connected,k.larger,'connected groups');
for(const level of ['correlated','persistent','mobile','bound','identified'])eq(c.evidence[level],null,level+' is untested');

// The camera base address of the player module is the one of the slice camera of the same run.
const {keyOffsetBase,radius}=await import('../docs/LSS/v4-collective-replay.js');
const packet=JSON.parse(readFileSync(new URL(folder+'player/journal.json',data)));
eq([keyOffsetBase,packet.run],[packet.key_offset_base,c.run],'camera base address');

// The audit's controls: the representative ring of three (T4) and a chain of four with its third repair at the end.
function ring3Id(T){return T.find((t)=>t.id===4).representative.group;}
function chain4Id(){return 4076915340;}

if(v.online){
  // The browser modules read data files with fetch. Serve the local tree for file addresses.
  const remote=globalThis.fetch;
  globalThis.fetch=async(url,init)=>{
    const u=new URL(String(url));
    if(u.protocol!=='file:')return remote(url,init);
    try{return new Response(readFileSync(u));}catch{return new Response(null,{status:404});}
  };
  const {loadCollective,loadPatterns,groupOfHome,verifyGroup}=await import('../docs/LSS/v4-collective.js');
  const {collectiveReplay}=await import('../docs/LSS/v4-collective-replay.js');
  const cat=await loadCollective(),all=await loadPatterns(cat);
  const largest=T.filter((t)=>t.repairs===Math.max(...T.map((x)=>x.repairs)))[0];
  for(const t of [T[0],T[1],T[2],largest]){
    const g=await groupOfHome(cat,Math.floor(t.representative.group/3));
    eq(g.id,t.representative.group,'reverse lookup of topology '+t.id);
    const q=all.get(t.id)[g.pattern-1];
    const read=await verifyGroup(t,q,g);
    eq(read.homes.map((h)=>h.offset),t.representative.offsets,'archive offsets of topology '+t.id);
  }
  // A group at the edge of the reporting core: its unread counts must come out unread from the archive too.
  const edge=records.find((r)=>r.flags&1),te=byTopology.get(edge.topology);
  const ge=await groupOfHome(cat,edge.offset);
  eq(ge.id,3*edge.offset+edge.slot,'reverse lookup of the group at the edge');
  await verifyGroup(te,all.get(te.id)[ge.pattern-1],ge);
  const edgeReplay=await collectiveReplay(new URLSearchParams({group:String(ge.id)}));
  const outwardStage=edgeReplay.study.frames.find((f)=>f.title==='Outward observers');
  eq(['Vacant','Held singles','Outward contacts that abstained','Neighbourhood charge'].map((k)=>outwardStage.rows.find(([n])=>n===k)[1]),
    ['unread','unread','unread','unread'],'unread readings in the replay of the group at the edge');
  // Controls that must fail: a ring of three presented as a chain of three on the same homes, and three of the four
  // repairs of a chain of four presented as a chain of three.
  const {read:readRow}=await import('../docs/LSS/v4-archive.js');
  const chain=T.find((t)=>t.id===2),loads=async(rows)=>{
    const homes=await Promise.all(rows.map((r)=>readRow(r)));
    return {id:1,homes:homes.map((x)=>[x.home,x.charges[1]]),ends:chain.ends.map(([a,[u,w]])=>{
      const o=a===u?w:u,s=homes[a].contacts.findIndex((x)=>x.peer===homes[o].row);return homes[a].contacts[s].loads[0]===1?1:0;})};
  };
  const refused=async(g,why)=>{
    let error=null;
    try{await verifyGroup(chain,await loads(g.rows),g);}catch(e){error=e;}
    ok(error&&why.test(error.message),'refused: '+(error?.message??'accepted'));
  };
  const ring3=await groupOfHome(cat,Math.floor(ring3Id(T)/3));
  const h=ring3.rows;
  await refused({...ring3,rows:[h[0],h[3],h[2],h[5],h[1],h[4]],topology:2,bridges:2},/no bridge of the topology/);
  const four=await groupOfHome(cat,Math.floor(chain4Id(T)/3)),f=four.rows;
  eq([four.id,four.topology],[chain4Id(T),5],'the chain of four of the control');
  await refused({...four,rows:[f[0],f[7],f[2],f[3],f[1],f[4]],topology:2,repairs:3,bridges:2},/repair outside the group/);
  const ring=T[2],built=await collectiveReplay(new URLSearchParams({group:String(ring.representative.group)}));
  eq(built.screen.frames.length,1+1+ring.repairs+ring.bridges+1,'stages of the ring replay');
  ok(built.screen.cells.length>ring.homes&&built.screen.cells.every((x)=>Number.isFinite(x.tangent?.[0])),'camera of the ring replay');
  eq(built.study.frames.length,built.screen.frames.length,'stage readings of the ring replay');
  ok(built.volume.empty&&radius===2,'no volume reading');
  console.log('online: five groups and two cameras read from the archive, two forged groups refused');
}
console.log('Checked the collective catalogue: '+checks+' comparisons, '+records.length+' groups, '+count+' member homes.');
