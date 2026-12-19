// Stored experiments and how a replay is opened. The registry docs/data/experiments.json
// has one line per experiment, written by tools/replay/export.py. A replay is two NumPy
// archives: loads, readings, stop word, seals and continuum coefficients in the first,
// hand signs in the second. A run folder written by the command line (home.json,
// pass.npz, versions.npz) opens from this computer into the same structure.
import {sphere,seamSlots} from './geometry.js';
import {readNpz,inflate,base64,sha256hex} from './npz.js';
import {degreeFor,fitter,fit} from './continuum.js';

export const LAWS={spindle:'Unison Spindle',loom:'Unison Loom'};
export const GROUPS={spindle:'Unison Spindle (reference)',loom:'Unison Loom (control)'};
export const homesAt=L=>20*4**L;

const cache=new Map();
function fetchBytes(url){
  if(!cache.has(url)) cache.set(url,fetch(url).then(r=>{
    if(!r.ok) throw Error(`Could not read ${url.split('/').pop()} (${r.status}).`);
    return r.arrayBuffer();
  }).catch(e=>{cache.delete(url);throw e;}));
  return cache.get(url);
}

export async function registry(base='data/experiments.json'){
  const r=await fetch(base,{cache:'no-cache'});
  if(!r.ok) throw Error('Could not read the list of experiments.');
  return (await r.json()).experiments;
}

export function label(e){
  const fmt=n=>Number(n).toLocaleString('en-US');
  const extra=e.kind==='slice'?' · slice, not settled':e.set&&!/^Stored with/.test(e.set)?` · ${e.set.toLowerCase()}`:'';
  return `L${e.level} · seed ${e.seed} · ${fmt(e.homes)} homes · ${fmt(e.writes)} writes${extra}`;
}

// The in-memory replay. Arrays are indexed by write t = 1..P for readings (row t-1),
// by t = 0..P for loads, and by t = 1..W for hand signs (row t-1).
function assemble(entry,a,geom){
  const n=geom.homes, P=entry.writes;
  const loads=a.loads, census=new Int32Array((P+1)*3);
  for(let t=0;t<=P;t++) for(let i=0;i<n;i++){const v=loads[t*n+i];if(v<3) census[t*3+v]++;}
  const done=new Int32Array(P+1);
  for(let t=1;t<=P;t++) done[t]=done[t-1]+a.strict[t];
  const map=(ids,size)=>{const m=new Int32Array(size).fill(-1);if(ids) ids.forEach((v,k)=>{m[v]=k;});else for(let k=0;k<size;k++) m[k]=k;return m;};
  const observers=a.observers?[...a.observers]:null;
  return {
    entry,geom,n,P,W:a.hand.length/(observers?observers.length:n),
    loads,census,strict:a.strict,done,exchanges:a.exchanges,stop:a.stop,seal:a.seal,
    hand:a.hand,handCol:map(observers,n),handWidth:observers?observers.length:n,
    lo:a.lo,hi:a.hi,close:a.close,seamCol:map(a.seam_ids,geom.seams),seamWidth:a.seam_ids?a.seam_ids.length:geom.seams,
    rate:a.rate,cornerCol:map(a.corner_ids,geom.corners),cornerWidth:a.corner_ids?a.corner_ids.length:geom.corners,
    observers,ell:a.ell,K:(a.ell+1)**2,coef:a.coef,r2:a.r2,centre:a.centre,spread:a.spread,r2noise:a.r2noise
  };
}

const deq=(arr,scale)=>{const out=new Float32Array(arr.data.length), s=Number(scale.data[0]);for(let k=0;k<out.length;k++) out[k]=arr.data[k]*s;return out;};

export async function openStored(entry,progress=()=>{}){
  const bufs=[];let got=0;
  for(const url of entry.parts){
    bufs.push(await fetchBytes(url));
    got+=bufs.at(-1).byteLength;progress(got,entry.bytes);
  }
  const z={};
  for(const b of bufs) Object.assign(z,await readNpz(b));
  const geom=entry.kind==='slice'?disk(z,entry):sphere(entry.level), n=geom.homes, P=entry.writes;
  const lx=z.loads_xor.data, loads=new Uint8Array(lx.length);
  loads.set(lx.subarray(0,n));
  for(let k=n;k<lx.length;k++) loads[k]=loads[k-n]^lx[k];
  if(loads.length!==(P+1)*n) throw Error('The replay has the wrong number of passes.');
  const K=(entry.ell+1)**2, coef=z.sh?.data;
  return assemble(entry,{
    loads,strict:z.strict.data,exchanges:z.exchanges.data,stop:z.stop.data,seal:z.seal.data,hand:z.hand.data,
    observers:z.observers?.data,seam_ids:z.seam_ids?.data,corner_ids:z.corner_ids?.data,
    lo:deq(z.lo,z.lo_scale),hi:deq(z.hi,z.hi_scale),close:deq(z.close,z.close_scale),rate:deq(z.rate,z.rate_scale),
    ell:entry.ell,coef:coef?t=>coef.subarray((t-1)*4*K,t*4*K):null,r2:coef?(t,j)=>z.sh_r2.data[(t-1)*4+j]:null,
    centre:entry.centre,spread:entry.spread,r2noise:entry.r2noise
  },geom);
}

// Slice hook. A slice replay (registry kind "slice", not settled) carries its own flat
// geometry in the first archive: disk_xy (corners × 2, the disk around observer 0 scaled
// into the unit disk), disk_faces (homes × 3, local corner indices, counter-clockwise),
// disk_neighbors (homes × 3, the home across side s, -1 beyond the slice) and optionally
// disk_slots (homes × 3, the seam of side s; otherwise seams are the local corner pairs
// in lexicographic order). Loads, readings and hand signs use the same arrays as a
// sphere; a load of 3 marks a home whose record of that write the slice does not hold.
// There is no continuum fit on a slice. tools/replay/export.py documents the adapter.
function disk(z,entry){
  const xy=z.disk_xy.data, F=z.disk_faces.data, N=z.disk_neighbors.data, n=F.length/3;
  const verts=[];for(let k=0;k<xy.length;k+=2) verts.push([xy[k],xy[k+1],0]);
  const faces=[],neighbors=[];
  for(let i=0;i<n;i++){faces.push([F[3*i],F[3*i+1],F[3*i+2]]);neighbors.push([N[3*i],N[3*i+1],N[3*i+2]]);}
  const centres=faces.map(f=>[0,1].map(d=>(verts[f[0]][d]+verts[f[1]][d]+verts[f[2]][d])/3).concat(1));
  const S=z.disk_slots?.data;
  const slots=S?faces.map((_,i)=>[S[3*i],S[3*i+1],S[3*i+2]]):seamSlots(faces);
  return {flat:true,level:entry.level,faces,verts,neighbors,slots,centres,homes:n,corners:verts.length,seams:1+Math.max(...slots.flat())};
}

// A run folder from this computer: decode the comparison codes, read the two archives and
// fit the continuum here, one write at a time when it is first shown.
export async function openLocal(fileList){
  const files=new Map([...fileList].map(f=>[f.name,f]));
  for(const name of ['home.json','pass.npz','versions.npz']) if(!files.has(name)) throw Error('Choose the three files of a run folder: home.json, pass.npz and versions.npz.');
  const home=JSON.parse(await files.get('home.json').text());
  const tape=await readNpz(await files.get('pass.npz').arrayBuffer());
  const book=await readNpz(await files.get('versions.npz').arrayBuffer());
  const geom=sphere(home.level), n=geom.homes, P=home.passes;
  const codes=P?await inflate(base64(home.records)):new Uint8Array(0);
  if(codes.length!==n*3*P) throw Error('The comparison stream has the wrong length.');
  if(P&&await sha256hex(codes)!==home.records_sha256) throw Error('The comparison stream does not match its SHA-256.');
  const loads=new Uint8Array((P+1)*n), strict=new Int32Array(P+1), exchanges=new Int32Array(P+1);
  loads.set(home.initial_loads,0);
  for(let i=0;i<n;i++){
    const row=codes.subarray(i*3*P,(i+1)*3*P);
    for(let t=1;t<=P;t++){
      loads[t*n+i]=Math.floor(row[3*t-1]/3)%3;
      for(let s=0;s<3;s++){
        const c=row[3*(t-1)+s], a=Math.floor(c/27), b=Math.floor(c/9)%3, x=Math.floor(c/3)%3;
        if(a===2&&b===0) strict[t]++;
        if(x!==a) exchanges[t]++;
      }
    }
  }
  for(let t=1;t<=P;t++) exchanges[t]/=2;
  const f32=a=>Float32Array.from(a.data);
  const rate=f32(tape.rate), C=geom.corners;
  const ell=degreeFor(C), op=fitter(geom.verts,ell), K=op.K;
  const memo=new Map();
  const solve=t=>{
    if(!memo.has(t)){
      const c=new Float32Array(4*K), r=[0,0,0,0], v=new Float64Array(C);
      for(let j=0;j<4;j++){
        for(let i=0;i<C;i++) v[i]=rate[((t-1)*C+i)*4+j];
        const out=fit(op,v);c.set(out.coef,j*K);r[j]=out.r2;
      }
      memo.set(t,{c,r});
    }
    return memo.get(t);
  };
  // Colour scale from up to 120 writes spread over the run.
  const centre=[0,0,0,0], spread=[1,1,1,1];
  if(P){
    const ts=[...new Set(Array.from({length:Math.min(P,120)},(_,k)=>1+Math.floor(k*P/Math.min(P,120))))];
    for(let j=0;j<4;j++){
      const vals=[];
      for(const t of ts){const {c}=solve(t);for(let i=0;i<C;i++){let f=0;for(let a=0;a<K;a++) f+=op.B[i*K+a]*c[j*K+a];vals.push(f);}}
      vals.sort((x,y)=>x-y);centre[j]=vals[vals.length>>1];
      const dev=vals.map(x=>Math.abs(x-centre[j])).sort((x,y)=>x-y);
      spread[j]=dev[Math.floor(.98*(dev.length-1))]||1;
    }
  }
  const seal=Int32Array.from(book.seal.data);
  const settled=!(home.final_loads.includes(0)&&home.final_loads.includes(2));
  const entry={id:'local',law:null,set:'From this computer',kind:'sphere',level:home.level,seed:home.seed,homes:n,writes:P,
    lastSeal:Math.max(...seal),strict:home.strict_repairs,settled,ell,r2noise:(K-1)/(C-1),local:true};
  return assemble(entry,{
    loads,strict,exchanges,stop:Uint8Array.from(home.stop_flags),seal,hand:Int8Array.from(book.hand.data),
    lo:f32(tape.lo),hi:f32(tape.hi),close:f32(tape.close),rate,ell,
    coef:t=>solve(t).c,r2:(t,j)=>solve(t).r[j],centre,spread,r2noise:entry.r2noise
  },geom);
}
