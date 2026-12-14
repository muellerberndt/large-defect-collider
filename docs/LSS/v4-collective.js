// Collective preparations of the Level 202 cut of Reciprocal Seam v4. A strict repair turns a double and a
// vacancy into two singles. An enrolled quiet contact between homes of two different repairs links them, and
// every connected set of linked repairs is one group. The catalogue lists each group of three or more repairs
// by the graph of its homes (topology) and by the loads, settled charges and service order on that graph
// (pattern). Connection is the first level of evidence. Correlation, persistence, motion and binding need
// experiments on new copies. Built by science/collective; every file is checked against its receipt first.
import {fmt,pct,heading,stats,more,table,bars,select,controls} from './catalogue-readings.js';
import {checkedJSON,checkedBytes} from './receipts.js';
import {read,compare,pin,run,total} from './v4-archive.js';

const base=new URL('./data/',import.meta.url);
const folder='reciprocal_seam_v4/';
const science='https://github.com/muellerberndt/large-defect-collider/tree/main/science/collective';
const UNREAD=-128, NONE=4294967295;
const UNREAD8=255;   // a count nobody could read: a member contact leaves the reporting core
export const tally=(x)=>x===UNREAD8?'unread':fmt(x);
const orNull=(x)=>x===UNREAD8?null:x;   // the same count in a downloaded record
const require=(ok,why)=>{if(!ok)throw Error(why);};
const el=(id)=>document.getElementById(id);
const tag=(kind='Archived')=>'Collective preparations · Radius 13,952 · '+kind;
// Charges in thirds of e, written in units of e.
export const charge=(x)=>{
  if(x===UNREAD)return 'unread';
  if(x===0)return '0';
  const n=Math.abs(x),s=x<0?'−':'+';
  return s+(n%3?n+'e/3':n===3?'e':n/3+'e');
};
const load=(x)=>x===2?'double':x===0?'vacancy':'single';
const plural=(n,one,many)=>fmt(n)+' '+(n===1?one:many);

let catalogue,patternFile;
// collective.json, with the start of every topology in the listing of the index.
export function loadCollective(){
  catalogue??=checkedJSON(folder+'collective.json',{base}).then((c)=>{
    require(c.law==='reciprocal_seam_v4'&&c.run===run&&c.manifest_sha256===pin&&c.seed===2026120202&&c.shot===0,'Wrong collective catalogue');
    let at=0;
    for(const t of c.topologies){t.start=at;at+=t.count;}
    require(at===c.census.larger&&at===c.evidence.connected,'Topology counts disagree with the census');
    require(c.index.groups.reduce((n,f)=>n+f.count,0)===at,'The group index disagrees with the census');
    return c;
  }).catch((e)=>{catalogue=null;throw e;});
  return catalogue;
}
// The same enumeration on the v3 cuts of the same seed, compared with this cut by native offset.
let runsFile;
export function loadRuns(c){
  runsFile??=checkedJSON(folder+'collective-runs.json',{base}).then((r)=>{
    require(r.schema==='ldc.collective-runs.v1'&&r.large.run===c.run&&r.large.manifest_sha256===c.manifest_sha256&&r.seed===c.seed&&r.release===c.release,
      'Comparison of another cut');
    return r;
  }).catch((e)=>{runsFile=null;throw e;});
  return runsFile;
}
const runsTable=(r)=>'<p>The same enumeration on the three v3 cuts of seed '+r.seed+', separate archived runs at radius 2,582, 3,000 and 7,904, finds the same groups. Every reporting home of a v3 cut has the same projected records as in '+r.large.run+'. Every closed group of a v3 cut is the group with the same id here, with the same repairs, bridges and flags, and every group here whose homes and their neighbours report in the v3 cut is a closed group there.</p>'+
  table(['Cut','Reporting homes','Groups of two or more','Closed','Closed, three or more','Groups of '+r.large.run+' inside','Differences'],r.cuts.map((x)=>{
    const diff=Object.entries(x.records).filter(([k])=>k!=='reporting_homes'&&k!=='first_differing_offsets').reduce((n,[,v])=>n+v,0)+
      x.closed.missing_in_large+x.closed.different+x.interior.missing_in_small+x.interior.different;
    return [x.run,fmt(x.records.reporting_homes),fmt(x.closed.groups),fmt(x.closed.closed),fmt(x.closed.sizes_from_2.slice(1).reduce((n,k)=>n+k,0)),fmt(x.interior.groups),fmt(diff)];
  }));

// The labelled patterns of every topology, numbered from 1 in the order of the listing.
export function loadPatterns(c){
  patternFile??=checkedJSON(folder+'collective-patterns.json',{base}).then((f)=>{
    require(f.run===c.run&&f.manifest_sha256===c.manifest_sha256,'Patterns of another cut');
    const out=new Map();
    for(const t of c.topologies){
      const rows=f.topologies[t.id];
      require(rows&&rows.length===t.patterns,'Missing patterns of topology '+t.id);
      let at=t.start;
      out.set(t.id,rows.map(([count,homes,ends],i)=>{
        require(homes.length===t.homes&&ends.length===t.ends.length&&/^[ABCD]+$/.test(homes)&&/^[01]*$/.test(ends),'Unreadable pattern of topology '+t.id);
        const q={id:i+1,count,start:at,homes:[...homes].map((x)=>f.labels[x]),ends:[...ends].map(Number)};
        at+=count;
        return q;
      }));
      require(at===t.start+t.count,'Pattern counts disagree with topology '+t.id);
    }
    return out;
  }).catch((e)=>{patternFile=null;throw e;});
  return patternFile;
}

const gunzip=async(raw)=>new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const chunks=new Map(),pages=new Map();
function chunk(c,n){
  if(!chunks.has(n))chunks.set(n,(async()=>{
    const file=c.index.groups[n];
    const data=await gunzip(await checkedBytes(folder+file.path,{base}));
    const view=new DataView(data.buffer);
    require(String.fromCharCode(...data.subarray(0,4))==='LDCG'&&view.getUint32(4,true)===1&&view.getUint32(8,true)===file.count&&
      view.getUint32(12,true)===file.homes&&data.length===16+24*file.count+4*file.homes,'Unreadable group index '+file.path);
    const first=new Uint32Array(file.count+1);
    for(let k=0;k<file.count;k++)first[k+1]=first[k]+2*data[16+24*k+9];
    require(first[file.count]===file.homes,'Unreadable group index '+file.path);
    return {file,view,first};
  })().catch((e)=>{chunks.delete(n);throw e;}));
  return chunks.get(n);
}
function decode(ch,k){
  const v=ch.view,o=16+24*k,h=16+24*ch.file.count+4*ch.first[k];
  const r={position:ch.file.first+k,row:v.getUint32(o,true),offset:v.getUint32(o+4,true),slot:v.getUint8(o+8),repairs:v.getUint8(o+9),
    bridges:v.getUint8(o+10),flags:v.getUint8(o+11),topology:v.getUint16(o+12,true),pattern:v.getUint16(o+14,true),charge:v.getInt8(o+16),
    observers:v.getUint8(o+17),vacant:v.getUint8(o+18),held:v.getUint8(o+19),abstained:v.getUint8(o+20),writes:v.getUint8(o+21),
    booked:v.getUint8(o+22),footprints:v.getUint8(o+23)};
  r.rows=Array.from({length:2*r.repairs},(_,j)=>v.getUint32(h+4*j,true));
  r.id=3*r.offset+r.slot;
  return r;
}
// The group at a position of the listing: topology, then pattern, then group id.
export async function groupAt(c,position){
  const n=c.index.groups.findIndex((f)=>position>=f.first&&position<f.first+f.count);
  require(n>=0,'No group at position '+position);
  const ch=await chunk(c,n);
  return decode(ch,position-ch.file.first);
}
function page(c,n){
  if(!pages.has(n))pages.set(n,(async()=>{
    const file=c.index.homes[n];
    const data=await gunzip(await checkedBytes(folder+file.path,{base}));
    const view=new DataView(data.buffer);
    require(String.fromCharCode(...data.subarray(0,4))==='LDCH'&&view.getUint32(4,true)===1&&view.getUint32(8,true)===file.count&&
      data.length===12+8*file.count,'Unreadable home page '+file.path);
    return {offsets:new Uint32Array(data.buffer,12,file.count),positions:new Uint32Array(data.buffer,12+4*file.count,file.count)};
  })().catch((e)=>{pages.delete(n);throw e;}));
  return pages.get(n);
}
// The group of three or more repairs that holds the home at a native offset, or null.
export async function groupOfHome(c,offset){
  const n=c.index.homes.findIndex((p)=>offset>=p.first_offset&&offset<=p.last_offset);
  if(n<0)return null;
  const p=await page(c,n);
  let lo=0,hi=p.offsets.length-1;
  while(lo<=hi){
    const mid=(lo+hi)>>1,x=p.offsets[mid];
    if(x===offset)return groupAt(c,p.positions[mid]);
    if(x<offset)lo=mid+1;else hi=mid-1;
  }
  return null;
}

// Each label takes the place, of sixteen around its home, that crosses the fewest lines, homes, marks and
// labels already placed; among equal places it prefers the side opposite the home's own contacts.
function labels(P,away,cx,cy,r,marks,edges,width,height,text){
  const crosses=(b,[x1,y1],[x2,y2])=>{
    let t0=0,t1=1;
    for(const [p,d] of [[x1-x2,x1-b[0]],[x2-x1,b[2]-x1],[y1-y2,y1-b[1]],[y2-y1,b[3]-y1]]){
      if(p===0){if(d<0)return false;continue;}
      const f=d/p;
      if(p<0){if(f>t1)return false;t0=Math.max(t0,f);}else{if(f<t0)return false;t1=Math.min(t1,f);}
    }
    return t0<=t1;
  };
  const near=(b,x,y,rad)=>Math.hypot(x-Math.max(b[0],Math.min(x,b[2])),y-Math.max(b[1],Math.min(y,b[3])))<rad;
  const meets=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
  const placed=[];
  const order=P.map((_,i)=>i).sort((a,b)=>edges.filter((e)=>e.includes(b)).length-edges.filter((e)=>e.includes(a)).length||a-b);
  const out=new Array(P.length);
  for(const i of order){
    const [x,y]=P[i],wl=6.7*text[i].length;
    let [ax,ay]=away[i];
    if(Math.hypot(ax,ay)<1e-6){ax=x-cx;ay=y-cy;}
    const al=Math.hypot(ax,ay)||1;
    let best=null;
    for(let k=0;k<16;k++){
      const ux=Math.cos(k*Math.PI/8),uy=Math.sin(k*Math.PI/8);
      const x0=x+(r+6)*ux,y0=y+(r+6)*uy+4;
      const anchor=ux>.35?'start':ux<-.35?'end':'middle';
      const left=anchor==='start'?x0:anchor==='end'?x0-wl:x0-wl/2;
      const b=[left-1,y0-10,left+wl+1,y0+3];
      let score=-8*(ux*ax+uy*ay)/al-2*Math.abs(ux);
      for(const [u,v] of edges)if(crosses(b,P[u],P[v]))score+=100;
      P.forEach(([hx,hy])=>{if(near(b,hx,hy,r+2))score+=100;});
      for(const [mx,my] of marks)if(near(b,mx,my,4.5))score+=60;
      for(const o of placed)if(meets(b,o))score+=200;
      if(b[0]<0||b[1]<0||b[2]>width||b[3]>height)score+=300;
      if(!best||score<best.score)best={score,b,anchor,x0,y0};
    }
    placed.push(best.b);
    out[i]='<text text-anchor="'+best.anchor+'" x="'+best.x0.toFixed(1)+'" y="'+best.y0.toFixed(1)+'">'+text[i]+'</text>';
  }
  return out.join('');
}

// A drawing of a topology: homes as circles (filled: double before settlement, open: vacancy), strict
// contacts as solid lines, bridges dashed. A dot near a bridge end is filled when that home had repaired
// before the bridge was served. Labels give the settled charge.
export function drawing(t,q,{width=Math.min(660,330+42*t.repairs),height=Math.min(430,200+30*t.repairs),small=false}={}){
  const px=small?5:64,py=small?5:28;
  const w=Math.max(...t.layout.map((p)=>p[0]),1e-3),h=Math.max(...t.layout.map((p)=>p[1]),1e-3);
  const s=Math.min((width-2*px)/w,(height-2*py)/h);
  const P=t.layout.map(([x,y])=>[(width-w*s)/2+x*s,(height-h*s)/2+y*s]);
  const cx=P.reduce((n,p)=>n+p[0],0)/P.length,cy=P.reduce((n,p)=>n+p[1],0)/P.length;
  const away=P.map(()=>[0,0]),along=P.map(()=>null);
  for(const [a,b] of [...t.strict,...t.quiet])for(const [u,o] of [[a,b],[b,a]]){
    const d=Math.hypot(P[u][0]-P[o][0],P[u][1]-P[o][1])||1,e=[(P[u][0]-P[o][0])/d,(P[u][1]-P[o][1])/d];
    away[u][0]+=e[0];away[u][1]+=e[1];along[u]??=e;
  }
  // Where a home's contacts cancel, as inside a straight chain, its label goes to the side of the chain.
  away.forEach((a,i)=>{
    if(Math.hypot(...a)>=.3||!along[i])return;
    let n=[-along[i][1],along[i][0]];
    const out=[P[i][0]-cx,P[i][1]-cy];
    if(n[0]*out[0]+n[1]*out[1]<0||Math.abs(n[0]*out[0]+n[1]*out[1])<1e-6&&n[1]>0)n=[-n[0],-n[1]];
    away[i]=n;
  });
  const r=small?2.6:8;
  const line=([u,v],cls)=>'<line class="'+cls+'" x1="'+P[u][0].toFixed(1)+'" y1="'+P[u][1].toFixed(1)+'" x2="'+P[v][0].toFixed(1)+'" y2="'+P[v][1].toFixed(1)+'"/>';
  let svg=t.strict.map((e)=>line(e,'strict')).join('')+t.quiet.map((e)=>line(e,'bridge')).join('');
  const marks=q&&!small?t.ends.map(([home,[u,v]],i)=>{
    const other=u===home?v:u,f=0.3;
    return [P[home][0]+f*(P[other][0]-P[home][0]),P[home][1]+f*(P[other][1]-P[home][1]),q.ends[i]];
  }):[];
  svg+=marks.map(([x,y,after])=>'<circle class="end'+(after?' after':'')+'" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3.2"/>').join('');
  svg+=P.map(([x,y],i)=>{
    const home=q?.homes[i];
    const cls=home?(home[0]===2?'home double':'home vacancy'):'home';
    return '<circle class="'+cls+'" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+r+'"/>';
  }).join('');
  if(!small&&q)svg+=labels(P,away,cx,cy,r,marks,[...t.strict,...t.quiet],width,height,P.map((_,i)=>(i+1)+' · '+charge(q.homes[i][1])));
  const what=t.repairs+' repairs, '+t.bridges+(t.bridges===1?' bridge':' bridges')+(t.cycles?', '+t.cycles+(t.cycles===1?' ring':' rings'):'');
  return '<svg class="collective-graph'+(small?' small':'')+'" viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" role="img" aria-label="Topology '+t.id+': '+what+'">'+svg+'</svg>';
}

const shapeOf=(c,t)=>c.shapes.find((s)=>s.id===t.shape);
const evidence=[
  ['connected','Connected','Enrolled quiet contacts join the repairs in the settled archive.'],
  ['correlated','Correlated','On new copies, the readings of members differ from the product of their separate readings.'],
  ['persistent','Persistent','Named observers recognize the same group in later comparisons on their own clocks.'],
  ['mobile','Mobile','Observers record the group at another place while it stays recognizable.'],
  ['bound','Bound','Separating the members changes a reading that separate repairs leave unchanged.'],
  ['identified','Identified','The readings match a named particle under a stated preparation and detector.'],
];
// The experiments a group needs before any level above Connected. The linked pairs have the first three.
const experiments=[
  ['Release the complete group','Open every strict contact and bridge of the group on new copies with the exterior fixed.'],
  ['Disable chosen bridges','Park one or more bridges and compare the readings at the outer homes.'],
  ['Record intermediate placements','Mark every visit, so that observers can follow which constituents moved.'],
  ['Release the constituents separately','Release each repair alone and compare with the joint release.'],
  ['Add empty neighbours','Open the vacant outward neighbours as well, so that the group has room to move.'],
  ['Enlarge the region','Release a larger region with fewer fixed exterior contacts.'],
];

let active=null;
// Renders #collective[/…] into body. args: [] or ['find', repairs, shape, rings, boundary, charge, level]
// for the overview, [topology, pattern, example] for an entry, ['group', id] or ['home', offset] to find one.
export async function showCollective(body,args,{route,noMatch}){
  active?.abort();
  const job=new AbortController();active=job;
  const c=await loadCollective();
  if(job.signal.aborted)return;
  const [first,...rest]=args;
  if(first===undefined||first==='find')return overview(c,body,rest,{route,noMatch});
  if(first==='group'||first==='home'){
    const value=rest[0];
    if(rest.length!==1||!/^\d{1,11}$/.test(value))return noMatch('collective');
    const offset=first==='group'?Math.floor(Number(value)/3):Number(value);
    if(offset>NONE)return noMatch('collective');
    body.innerHTML='<p role="status">Looking up the group…</p>';
    const g=await groupOfHome(c,offset);
    if(job.signal.aborted)return;
    if(!g||first==='group'&&g.id!==Number(value)){
      body.innerHTML='<p role="alert" id="missing-reading">'+(first==='group'?'No group of three or more repairs has the id '+fmt(Number(value))+'. A group id is three times the lowest native offset of its homes plus the slot of that home’s strict contact.'
        :'The home at offset '+fmt(offset)+' belongs to no group of three or more repairs.')+' <a href="#collective">Browse the groups</a> · <a href="?offset='+offset+'&amp;slot=0#lookup">Read this home</a></p>';
      return;
    }
    const t=c.topologies.find((x)=>x.id===g.topology),q=(await loadPatterns(c)).get(t.id)[g.pattern-1];
    route('collective',String(t.id),String(q.id),String(g.position-q.start+1));
    return entry(c,body,[String(t.id),String(q.id),String(g.position-q.start+1)],{route,noMatch,job,known:g});
  }
  return entry(c,body,args,{route,noMatch,job});
}

function overview(c,body,args,{route,noMatch}){
  const sizes=Object.entries(c.census.sizes).map(([k,n])=>[Number(k),n]);
  const charges=[...new Set(c.topologies.flatMap((t)=>Object.keys(t.charge).map(Number)))].sort((a,b)=>a-b);
  const options={
    repairs:['any',...sizes.filter(([k])=>k>=3).map(([k])=>String(k))],
    shape:['any',...c.shapes.filter((s)=>s.repairs>=3).map((s)=>String(s.id))],
    rings:['any',...[...new Set(c.topologies.map((t)=>t.cycles))].sort().map(String)],
    boundary:['any','inside','touching'],
    charge:['any',...charges.map(String)],
    level:evidence.map(([k])=>k),
  };
  const keys=Object.keys(options);
  const chosen=Object.fromEntries(keys.map((k,i)=>[k,args[i]??options[k][0]]));
  if(args.length>keys.length||keys.some((k)=>!options[k].includes(chosen[k])))return noMatch('collective');
  const count=(t)=>{
    if(chosen.level!=='connected')return c.evidence[chosen.level]??0;
    const all=chosen.charge==='any'?t.count:t.charge[chosen.charge]??0;
    const open=chosen.charge==='any'?t.open:t.charge_open[chosen.charge]??0;
    return chosen.boundary==='any'?all:chosen.boundary==='inside'?all-open:open;
  };
  const rows=c.topologies.filter((t)=>(chosen.repairs==='any'||t.repairs===Number(chosen.repairs))&&
    (chosen.shape==='any'||t.shape===Number(chosen.shape))&&(chosen.rings==='any'||t.cycles===Number(chosen.rings))).map((t)=>[t,count(t)]).filter(([,n])=>n>0);
  const found=rows.reduce((n,[,m])=>n+m,0);
  const larger=c.census.larger,pairs=c.census.sizes['2'];
  const largest=Math.max(...sizes.map(([k])=>k));
  const names=Object.fromEntries(c.shapes.map((s)=>[s.id,s.name]));
  const shapeName=(s)=>s.name+(s.topologies.length>1?' · '+s.topologies.length+' topologies':'');
  const label={repairs:'Repairs',shape:'Shape of the repairs',rings:'Rings',boundary:'Slice boundary',charge:'Neighbourhood charge',level:'Evidence'};
  const text={any:'Any',inside:'Inside the reporting core',touching:'Touches the boundary'};
  const levelText=Object.fromEntries(evidence.map(([k,name])=>[k,name]));
  const optionText=(k,v)=>v==='any'?'Any':k==='shape'?shapeName(c.shapes.find((s)=>s.id===Number(v))):k==='charge'?charge(Number(v)):k==='level'?levelText[v]:text[v]??v;
  const pairRows=c.pairs.filter((p)=>p.isolated_footprints);
  const isolated=pairRows.reduce((n,p)=>n+p.links,0),isolatedLarger=pairRows.reduce((n,p)=>n+p.in_larger,0);
  const bridgesLarger=c.pairs.reduce((n,p)=>n+p.in_larger,0);
  const fpc=c.footprint_classes,single=fpc['1']??{in_pairs:0,in_larger:0},incomplete=fpc['0']??{in_pairs:0,in_larger:0};
  const inLarger=Object.values(fpc).reduce((n,x)=>n+x.in_larger,0);
  const tr=c.triples;
  body.innerHTML=
    heading(tag(),'Which repairs settled in linked groups?',
      'A strict repair turns a double and a vacancy into two singles. An enrolled quiet contact between homes of two different repairs links them. Following every link gives the connected groups. Connection makes a group a candidate for experiments. It shows no binding, persistence or motion.')+
    stats([[fmt(larger),'groups of three or more repairs'],[fmt(c.census.larger_repairs),'repairs in them'],[fmt(c.topologies.length),'topologies'],
      [fmt(largest),'repairs in the largest group'],[fmt(pairs),'linked pairs']])+
    '<h3>Groups by number of repairs</h3>'+bars(sizes.map(([k,n])=>[k===2?'2 · linked pairs':String(k),n]))+
    '<p class="note">Of the '+fmt(c.baseline.strict)+' strict repairs of the cut, '+fmt(c.census.grouped_repairs)+' belong to a group of two or more, and '+fmt(c.baseline.strict-c.census.grouped_repairs)+' have no bridge. '+fmt(c.census.cycles['1']??0)+' groups contain one ring of repairs and '+fmt(c.census.cycles['2']??0)+' contain two.</p>'+
    '<h3>Find a topology</h3>'+
    controls(...keys.map((k)=>select('collective-'+k,label[k],options[k].map((v)=>[v,optionText(k,v)]),chosen[k])))+
    '<p role="status" id="collective-found">'+(chosen.level==='connected'?plural(found,'group','groups')+' in '+plural(rows.length,'topology','topologies')+'.'
      :'No group has been tested at this level. Only connection is recorded. See <a href="#collective-evidence">what each level needs</a>.')+'</p>'+
    (rows.length?'<div class="collective-topologies">'+table(['Topology','Shape','Repairs · bridges · rings','Crossed · forked','Groups','Patterns','At the boundary','All single-seam'],rows.map(([t,n])=>[
      '<a href="#collective/'+t.id+'" class="collective-thumb">'+drawing(t,null,{width:48,height:32,small:true})+'T'+t.id+'</a>',names[t.shape],t.repairs+' · '+t.bridges+' · '+t.cycles,t.through+' · '+t.forked,
      fmt(n),fmt(t.patterns),fmt(t.open),fmt(t.isolated_footprints)]))+'</div>':'')+
    '<p class="note">Topologies with the same shape of repairs differ in where the bridges meet them. A repair is crossed when bridges meet both of its homes. A home is forked when two bridges meet it. All single-seam counts the groups whose every repair is a single-seam footprint.</p>'+
    '<h3>Find a group</h3>'+
    '<form id="collective-find" class="choices"><label>Group id or home offset<input id="collective-number" inputmode="numeric" pattern="[0-9, ]*" autocomplete="off" placeholder="e.g. '+fmt(c.topologies[0].representative.group).replace(/,/g,'')+'"></label><button type="submit">Find</button></form>'+
    '<p class="note">A group id is three times the lowest native offset of its homes plus the slot of that home’s strict contact. Any home offset of a member finds its group.</p>'+
    '<h3 id="collective-evidence">Evidence</h3>'+
    table(['Level','Groups','What it needs'],evidence.map(([k,name,need])=>[name,c.evidence[k]==null?'not tested':fmt(c.evidence[k]),need]))+
    '<p class="note">No group has a calibrated energy comparison or a particle assignment. Motion and binding are separate questions: a group can move without binding, and bind without moving. A net charge of zero would not by itself make a group neutral to every detector, and no experiment has compared the readings of a group with the sum of those of its constituents.</p>'+
    more('Groups of three: chains, forks and rings',
      '<p>Count every set of three repairs joined by two or three bridges. A chain runs through the middle repair from one home to the other. A fork joins both bridges at the same home. A ring closes all three.</p>'+
      table(['Triple','Whole group of three','Inside a larger group'],[['Chain through a repair','through'],['Fork at one home','fork'],['Ring','ring']].map(([name,k])=>[name,fmt(tr[k+'_whole']??0),fmt(tr[k+'_inside']??0)])))+
    more('Linked pairs inside larger groups',
      '<p>The release test of <a href="#bridges">linked repairs</a> uses the '+fmt(isolated)+' bridges between two single-seam footprints. '+fmt(isolated-isolatedLarger)+' of them form a group of two. In the other '+fmt(isolatedLarger)+', the two repairs belong to a larger group whose other members stay fixed in that test. Of all '+fmt(c.baseline.bridges)+' bridges, '+fmt(bridgesLarger)+' lie inside groups of three or more.</p>'+
      table(['Pattern of the release test','Bridges','In a group of two','In a larger group'],pairRows.filter((p)=>p.view).sort((a,b)=>a.view-b.view).map((p)=>[
        '<a href="#bridges/'+p.view+'">'+p.view+'</a> · '+p.pattern.slice(0,2).map((x)=>x>0?'+'+x:String(x)).join(', '),fmt(p.links),fmt(p.in_pairs),fmt(p.in_larger)])))+
    more('Footprint classes of the members',
      '<p>Each repair also belongs to one <a href="#formations">footprint</a>: seams that share closed native faces. Of the '+fmt(inLarger)+' repairs in groups of three or more, '+fmt(single.in_larger)+' are single-seam footprints, '+fmt(incomplete.in_larger)+' have a footprint that leaves the reporting core and '+fmt(inLarger-single.in_larger-incomplete.in_larger)+' share a footprint with another seam. The group and the footprint are different readings: bridges are quiet contacts, footprints follow shared faces.</p>')+
    more('How were the groups found?',
      '<p>The native enumerator reads the verified projection of run '+c.run+' (manifest SHA-256 <code>'+c.manifest_sha256+'</code>). From its output the builder recounts the published baseline: '+fmt(c.baseline.strict)+' strict repairs, '+fmt(c.baseline.bridges)+' bridges, '+fmt(c.baseline.isolated)+' bridges between single-seam footprints in '+c.baseline.isolated_patterns+' patterns, and '+fmt(c.baseline.openings)+' with vacant neighbours at both ends, each equal to the pair catalogue. Every one of the '+fmt(c.baseline.footprints.classes)+' footprint classes equals its published count.</p>'+
      '<p>An independent counter in Python reads the same records with SciPy and finds the same repairs, bridges, groups, sizes, rings, degrees, partition and, group by group, the same boundary flags. Every bridge is enrolled at both ends, and the two ends of every bridge, and of every repair in a group, agree on its service rank. A rank orders services; it is no time on any observer’s clock.</p>'+
      '<p>A topology is the graph of the homes, strict contacts and bridges up to relabelling. A pattern adds, per home, the load before settlement and the settled charge, and per bridge end whether that home had repaired before the bridge was served. Topologies are numbered by size and then by count, patterns by count. The group id does not depend on these numbers.</p>'+
      '<div id="collective-runs"></div>')+
    '<div class="sources note"><a href="'+science+'/README.md">Method and controls ↗</a> &nbsp; <a download href="'+new URL(folder+'collective.json',base).href+'">collective.json ↓</a></div>';
  loadRuns(c).then((r)=>{const box=el('collective-runs');if(box)box.innerHTML=runsTable(r);})
    .catch((e)=>{const box=el('collective-runs');if(box)box.textContent='The comparison with the v3 cuts could not be verified against its receipt.';console.error(e);});
  for(const k of keys)el('collective-'+k).onchange=()=>{
    const values=keys.map((x)=>el('collective-'+x).value);
    const plain=values.every((v,i)=>v===options[keys[i]][0]);
    route('collective',...(plain?[]:['find',...values]));
    overview(c,body,plain?[]:values,{route,noMatch});
    el('collective-'+k)?.focus({preventScroll:true});
  };
  el('collective-find').onsubmit=async(e)=>{
    e.preventDefault();
    const value=el('collective-number').value.trim().replace(/[,\s]/g,'');
    if(!/^\d{1,11}$/.test(value))return;
    // Group ids and home offsets can share a range of numbers: try the number as a group id first.
    const n=Number(value),g=Math.floor(n/3)<=NONE?await groupOfHome(c,Math.floor(n/3)).catch(()=>null):null;
    location.hash='#collective/'+(g?.id===n?'group':'home')+'/'+value;
  };
}

// One topology, one pattern and one example group of it.
async function entry(c,body,[tid,pid='1',nth='1',...extra],{route,noMatch,job,known}){
  const t=c.topologies.find((x)=>String(x.id)===tid);
  if(!t||extra.length||!/^[1-9]\d*$/.test(pid)||!/^[1-9]\d*$/.test(nth))return noMatch('collective');
  const all=(await loadPatterns(c)).get(t.id);
  if(job.signal.aborted)return;
  const q=all[Number(pid)-1];
  if(!q||Number(nth)>q.count)return noMatch('collective');
  const n=Number(nth),shape=shapeOf(c,t);
  const which=(test)=>q.homes.map((h,i)=>test(h)?i+1:0).filter(Boolean).join(', ')||'none';
  const before=t.ends.map(([home,[u,v]],i)=>[home,u===home?v:u,q.ends[i]]);
  const patternList=all.length>400?all.slice(0,400):all;
  const hist=(h,name)=>bars(Object.entries(h).map(([k,v])=>[name(Number(k)),v]).sort((a,b)=>0));
  body.innerHTML=
    heading(tag(),'Topology T'+t.id+' · '+shape.name,
      plural(t.count,'group','groups')+' of '+t.repairs+' repairs share this graph of '+t.homes+' homes, '+t.repairs+' strict contacts and '+plural(t.bridges,'bridge','bridges')+'. Choose a pattern of loads, settled charges and service order, then an example. Each example reads its homes from the archive and opens in the player.')+
    '<div class="collective-figure">'+drawing(t,q)+
    '<ul class="collective-legend note"><li><i class="double"></i>double before settlement</li><li><i class="vacancy"></i>vacancy before settlement</li><li><i class="strict"></i>strict repair</li><li><i class="bridge"></i>bridge: enrolled quiet contact</li><li><i class="after"></i>this home had repaired before the bridge was served</li><li>Labels: home · settled charge</li></ul></div>'+
    stats([[fmt(t.count),'groups'],[fmt(all.length),'patterns'],[fmt(t.automorphisms),'symmetries of the graph'],[fmt(t.open),'touch the boundary'],[fmt(t.isolated_footprints),'every member a single-seam footprint']])+
    controls(select('collective-pattern','Pattern · groups',patternList.map((x)=>[x.id,x.id+' · '+fmt(x.count)]),q.id),
      '<label>Example of '+fmt(q.count)+'<input id="collective-example" type="number" min="1" max="'+q.count+'" step="1" value="'+n+'"></label>')+
    (all.length>patternList.length?'<p class="note">The list shows the '+patternList.length+' most frequent of '+fmt(all.length)+' patterns. Open any group by its id to reach the others.</p>':'')+
    '<p><strong>Pattern '+q.id+'</strong> · '+plural(q.count,'group','groups')+' ('+pct(q.count/t.count)+' of this topology)</p>'+
    '<ul class="collective-pattern"><li>Doubles before settlement: homes '+which((h)=>h[0]===2)+'. Vacancies: homes '+which((h)=>h[0]===0)+'.</li>'+
      '<li>Settled at −e: homes '+which((h)=>h[1]===-3)+'. Settled at 0: homes '+which((h)=>h[1]===0)+'.</li>'+
      '<li>Bridges, and the homes that had already repaired when they met: '+t.quiet.map(([a,b])=>{
        const done=[a,b].filter((h)=>before.some(([x,o,y])=>x===h&&o===(h===a?b:a)&&y));
        return (a+1)+'–'+(b+1)+' ('+(done.length===2?'both':done.length?'home '+(done[0]+1):'neither')+')';
      }).join(', ')+'.</li></ul>'+
    '<div id="collective-example-body"><p role="status">Reading the group index…</p></div>'+
    '<h3>Readings of all '+fmt(t.count)+' groups of this topology</h3>'+
    '<p>Neighbourhood charge: the settled charge of the members and of all their distinct native neighbours. A strict repair contributes −e, so the members alone always carry −'+t.repairs+'e.</p>'+
    hist(t.charge,charge)+
    more('Vacant neighbours, primary writes, bookings and footprints',
      '<h4>Distinct vacant outward neighbours</h4>'+hist(t.vacant_neighbours,(k)=>tally(Number(k)))+
      '<h4>Repairs with a nonzero primary write on the strict contact</h4>'+hist(t.writes,String)+
      '<h4>A booked comparison crosses the group boundary</h4>'+hist(t.booked,(k)=>k?'yes':'no')+
      '<h4>Distinct footprints among the members</h4>'+hist(t.footprints,(k)=>tally(Number(k)))+
      '<p class="note">At '+fmt(t.bridges_after_both)+' bridges both homes had already repaired when the bridge was served, at '+fmt(t.bridges_before_both)+' neither had. '+fmt(t.cross_footprint_bridges)+' bridges join different footprints. '+fmt(t.booked_changes)+' booked comparisons that members issued across the boundary changed the reading.</p>')+
    '<h3>Experiments on this topology</h3>'+
    table(['Comparison','Status','What it shows'],experiments.map(([name,what])=>[name,'not run',what]))+
    '<p class="note">The <a href="#bridges">linked-pair release</a> runs the complete pair, parks its bridge and marks every visit, on new copies with the exterior fixed. No experiment has been run on a group of three or more. Each new result will name its preparation, detector and controls here.</p>'+
    '<p><a href="#collective">All topologies</a>'+(shape.topologies.length>1?' · Same shape: '+shape.topologies.filter((x)=>x!==t.id).slice(0,12).map((x)=>'<a href="#collective/'+x+'">T'+x+'</a>').join(' '):'')+'</p>'+
    '<div class="sources note"><a href="'+science+'/README.md">Method and controls ↗</a> &nbsp; <a download href="'+new URL(folder+'collective.json',base).href+'">collective.json ↓</a></div>';
  const go=(p,k)=>{route('collective',String(t.id),String(p),String(k));entry(c,body,[String(t.id),String(p),String(k)],{route,noMatch,job});};
  el('collective-pattern').onchange=()=>{go(el('collective-pattern').value,1);el('collective-pattern')?.focus({preventScroll:true});};
  el('collective-example').onchange=()=>{
    const k=el('collective-example').valueAsNumber;
    if(Number.isInteger(k)&&k>=1&&k<=q.count){go(q.id,k);el('collective-example')?.focus({preventScroll:true});}
  };
  const g=known&&known.position===q.start+n-1?known:await groupAt(c,q.start+n-1);
  if(job.signal.aborted)return;
  require(g.topology===t.id&&g.pattern===q.id,'The group index disagrees with the catalogue');
  example(c,t,q,g,job.signal);
}

// The boundary flags 1, 2 and 4. Flag 8 is a reading of the footprints and is shown with them.
const flagText=(f)=>[f&1?'a member contact leaves the reporting core':'',f&2?'a quiet contact of a member reaches a strict contact with one reporting end':'',
  f&4?'a member abstains towards another strict contact':''].filter(Boolean);

function example(c,t,q,g,signal){
  const box=el('collective-example-body');
  if(!box)return;
  const player='./?replay=collective&group='+g.id;
  box.innerHTML='<h3>Group '+fmt(g.id)+'</h3>'+
    '<p>Lowest home offset '+fmt(g.offset)+', strict slot '+g.slot+'. <a href="'+player+'">Open in the player</a> · <a href="?offset='+g.offset+'&amp;slot='+g.slot+'#lookup">Read its first repair</a></p>'+
    table(['Reading of the settled archive','Value'],[
      ['Neighbourhood charge',charge(g.charge)],
      ['Distinct outward observers',fmt(g.observers)],
      ['Vacant outward neighbours',tally(g.vacant)],
      ['Outward neighbours that settled as held singles',tally(g.held)],
      ['Outward contacts that abstained',tally(g.abstained)],
      ['Repairs with a nonzero primary write',fmt(g.writes)+' of '+g.repairs],
      ['Member homes that issued or recorded a booked comparison across the boundary',fmt(g.booked)],
      ['Distinct footprints',tally(g.footprints)+(g.flags&8?' · every member is a single-seam footprint':'')],
      ['Boundary',flagText(g.flags).join('; ')||'inside the reporting core'],
    ])+
    (g.flags&1?'<p class="note">A member contact leaves the reporting core, so the charge and the counts of vacant, held and abstained neighbours are unread in this cut.</p>':'')+
    (g.footprints===UNREAD8?'<p class="note">The footprint of a member leaves the reporting core, so the number of footprints is unread.</p>':'')+
    '<p><button type="button" id="collective-read">Read the '+g.rows.length+' homes and their neighbours from the archive</button> <button type="button" id="collective-download">Download the preparation record</button></p>'+
    '<div id="collective-archive" role="status"></div>';
  let reading=null;
  const readAll=()=>reading??=verifyGroup(t,q,g,signal).catch((e)=>{reading=null;throw e;});
  el('collective-read').onclick=async()=>{
    const out=el('collective-archive');
    out.textContent='Reading '+g.rows.length+' homes…';
    try{
      const v=await readAll();
      if(signal.aborted)return;
      out.innerHTML='<p>The archive agrees with the index. Every strict contact and bridge passes the two-ended check, and no member has another bridge, to a member or to a repair outside the group. The labels equal pattern '+q.id+'. The boundary flags and the readings above equal those recomputed from '+fmt(v.neighbours.size)+' outward neighbours and '+fmt(v.beyond)+' homes beyond them, except the footprints, which need the faces around the members.</p>'+
        table(['Home','Offset','Before','Settled charge','Strict contact','Bridges','Outward contacts'],v.homes.map((h,i)=>[
          String(i+1),'<a href="?offset='+h.offset+'&amp;slot='+v.strictSlot[i]+'#lookup">'+fmt(h.offset)+'</a>',load(h.home),charge(h.charges[1]),
          'slot '+v.strictSlot[i]+' · rank '+fmt(h.contacts[v.strictSlot[i]].rank),
          v.bridgeSlots[i].map((s)=>'<a href="?offset='+h.offset+'&amp;slot='+s+'#lookup">slot '+s+'</a> · rank '+fmt(h.contacts[s].rank)).join('<br>')||'—',
          v.outward[i].map(({slot,status,peer})=>'slot '+slot+' · '+(peer==null?'outside the slice':status===3?'abstained':'quiet, '+peer)).join('<br>')||'—']));
    }catch(e){if(!signal.aborted){out.textContent='The archive read failed: '+e.message;console.error(e);}}
  };
  el('collective-download').onclick=async()=>{
    const out=el('collective-archive');
    out.textContent='Reading the homes for the record…';
    try{
      const v=await readAll();
      if(signal.aborted)return;
      const record=await preparation(c,t,q,g,v);
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,1)+'\n'],{type:'application/json'}));
      link.download='v4-collective-'+g.id+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      out.textContent='Saved v4-collective-'+g.id+'.json.';
    }catch(e){if(!signal.aborted){out.textContent='The archive read failed: '+e.message;console.error(e);}}
  };
}

// Read every member and its outward neighbours from the public archive. Check each strict contact and bridge
// from both ends, that the members hold no other bridge, among themselves or to a repair outside the group,
// the labels of the pattern, the boundary flags 1, 2 and 4, and recompute the readings of the index. The
// footprint count and flag 8 come from the index: they need the faces around the members.
export async function verifyGroup(t,q,g,signal){
  const homes=await Promise.all(g.rows.map((r)=>read(r,signal)));
  const member=new Map(homes.map((h,i)=>[h.row,i]));
  require(member.size===homes.length&&homes.every((h)=>h.core&&h.formed),'A member is no reporting repair');
  require(t.strict.length===g.repairs&&t.quiet.length===g.bridges&&new Set(t.strict.flat()).size===homes.length,'The topology differs from the group');
  const strictSlot=homes.map((h)=>h.contacts.findIndex((x)=>x.status===1));
  for(const [u,v] of t.strict){
    const a=homes[u],b=homes[v];
    require(a.contacts[strictSlot[u]].peer===b.row,'Strict contacts disagree with the topology');
    compare(a,strictSlot[u],b);
  }
  const bridgeSlots=homes.map(()=>[]),listed=new Set();
  for(const [u,v] of t.quiet){
    const a=homes[u],b=homes[v],s=a.contacts.findIndex((x)=>x.peer===b.row);
    require(s>=0&&a.contacts[s].status===0&&a.contacts[s].enrolled,'A bridge is no enrolled quiet contact');
    compare(a,s,b);
    bridgeSlots[u].push(s);bridgeSlots[v].push(a.contacts[s].back);
    listed.add(Math.min(u,v)+','+Math.max(u,v));
  }
  q.homes.forEach(([l,qq],i)=>require(homes[i].home===l&&homes[i].charges[1]===qq,'The labels differ from the pattern'));
  t.ends.forEach(([h,[u,v]],i)=>{
    const other=u===h?v:u,s=homes[h].contacts.findIndex((x)=>x.peer===homes[other].row);
    require((homes[h].contacts[s].loads[0]===1)===!!q.ends[i],'The service order differs from the pattern');
  });
  const low=homes.reduce((x,h)=>h.offset<x.offset?h:x);
  require(3*low.offset+strictSlot[homes.indexOf(low)]===g.id&&low.offset===g.offset,'The group id differs from the lowest home');
  // Outward contacts and the observers on the other end.
  const outward=homes.map((h,i)=>h.contacts.filter((x)=>x.slot!==strictSlot[i]&&!member.has(x.peer)).map((x)=>({slot:x.slot,status:x.status,row:x.peer,peer:null})));
  const peers=[...new Set(outward.flat().map((x)=>x.row).filter((r)=>r<total))];
  const read2=await Promise.all(peers.map((r)=>read(r,signal)));
  const neighbours=new Map(read2.map((h)=>[h.row,h]));
  for(const list of outward)for(const x of list)if(x.row<total)x.peer=fmt(neighbours.get(x.row).offset);
  // A reporting neighbour with a strict contact: is that contact a repair, with both ends reporting?
  const partners=[...new Set([...neighbours.values()].filter((h)=>h.core).map((h)=>h.contacts.find((x)=>x.status===1)?.peer)
    .filter((r)=>r!=null&&r<total&&!neighbours.has(r)&&!member.has(r)))];
  const read3=await Promise.all(partners.map((r)=>read(r,signal)));
  const known=new Map([...neighbours,...read3.map((h)=>[h.row,h])]);
  const seamOf=(h)=>{const x=h.contacts.find((y)=>y.status===1);return x?!!known.get(x.peer)?.core:null;};
  let flags=0;
  homes.forEach((h,i)=>{
    for(const x of h.contacts){
      if(x.slot===strictSlot[i])continue;
      if(member.has(x.peer)){
        const j=member.get(x.peer);
        if(x.status===3){flags|=4;continue;}
        require(x.status===0&&listed.has(Math.min(i,j)+','+Math.max(i,j)),'Two members share a contact that is no bridge of the topology');
        continue;
      }
      const p=x.peer<total?neighbours.get(x.peer):null;
      if(!p?.core){flags|=1;continue;}
      const seam=seamOf(p);
      if(x.status===3){if(seam!==null)flags|=4;continue;}
      require(x.status===0,'A strict contact outside its repair');
      require(seam!==true,'A quiet contact joins a member to a repair outside the group');
      if(seam===false)flags|=2;
    }
  });
  require((g.flags&7)===flags,'The archive gives other boundary flags: '+flags+' instead of '+(g.flags&7));
  const open=(flags&1)!==0,reporting=[...neighbours.values()].filter((h)=>h.core);
  const observers=reporting.length+outward.flat().filter((x)=>x.row>=total).length+[...neighbours.values()].filter((h)=>!h.core).length;
  const sum=-3*g.repairs+reporting.reduce((n,h)=>n+h.charges[1],0);
  const expected={charge:open?UNREAD:sum,observers,
    vacant:open?UNREAD8:reporting.filter((h)=>h.home===0&&h.settled===0).length,
    held:open?UNREAD8:reporting.filter((h)=>!h.formed&&h.home===1).length,
    abstained:open?UNREAD8:outward.flat().filter((x)=>x.status===3).length,
    writes:t.strict.filter(([u])=>homes[u].contacts[strictSlot[u]].primary!==0).length,
    booked:homes.filter((h)=>h.contacts.some((x)=>(x.booking&&h.issuer||x.incoming!==null)&&!member.has(x.peer))).length};
  for(const [k,v] of Object.entries(expected))require(g[k]===v,'The archive gives another '+k+' reading: '+v+' instead of '+g[k]);
  return {homes,strictSlot,bridgeSlots,outward,neighbours,beyond:read3.length};
}

// The machine-readable record of one group, for experiments on new copies.
async function preparation(c,t,q,g,v){
  const files=await checkedJSON('receipts.json',{base}).catch(()=>null);
  return {schema:'ldc.collective-preparation.v1',law:c.law,run:c.run,campaign:c.campaign,release:c.release,seed:c.seed,shot:c.shot,
    manifest_sha256:c.manifest_sha256,catalogue_sha256:files?.files?.[folder+'collective.json']??null,
    group:g.id,topology:t.id,pattern:q.id,repairs:g.repairs,bridges:g.bridges,
    homes:v.homes.map((h,i)=>({home:i+1,offset:h.offset,row:h.row,load_before:h.home,settled_charge_thirds:h.charges[1],strict_slot:v.strictSlot[i],
      contacts:h.contacts.map((x)=>({slot:x.slot,status:['quiet','strict',null,'abstained'][x.status],rank:x.rank,loads_at_service:x.loads,
        primary_thirds:x.primary,member:v.homes.some((m)=>m.row===x.peer)?v.homes.findIndex((m)=>m.row===x.peer)+1:null,
        peer_offset:(v.homes.find((m)=>m.row===x.peer)??v.neighbours.get(x.peer))?.offset??null}))})),
    strict:t.strict.map(([u,w])=>({homes:[u+1,w+1],slots:[v.strictSlot[u],v.strictSlot[w]]})),
    links:t.quiet.map(([u,w])=>{const s=v.homes[u].contacts.findIndex((x)=>x.peer===v.homes[w].row);return {homes:[u+1,w+1],slots:[s,v.homes[u].contacts[s].back]};}),
    readings:{neighbourhood_charge_thirds:g.charge===UNREAD?null:g.charge,observers:g.observers,vacant:orNull(g.vacant),held:orNull(g.held),abstained:orNull(g.abstained),
      writes:g.writes,booked:g.booked,footprints:orNull(g.footprints),single_seam_footprints:(g.flags&8)!==0,boundary:flagText(g.flags)},
    unread:[g.charge===UNREAD?'neighbourhood_charge_thirds':'',...['vacant','held','abstained','footprints'].filter((k)=>g[k]===UNREAD8)].filter(Boolean),
    evidence:'connected',
    experiments:experiments.map(([name,what])=>({name,what,status:'not run'})),
    scope:'Archived settlement of shot 0. A null reading, listed under unread, is one this cut cannot give: a member contact or a member footprint leaves the reporting core. A rank orders services and is no time on any observer’s clock. No elapsed time, rest energy or particle assignment follows from this record.',
    source:location.href};
}
