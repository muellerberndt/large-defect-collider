// Where the settled spheres of the Unison Arc law live, and how a run is opened.
import {sha256hex} from './records.js';

export const RELEASE={
  id:'20261218-spectra-v1',
  base:'https://dovybzrnzxfo1.cloudfront.net/local-replays/unison-arc/20261218-spectra-v1/',
  manifest_sha256:'a16924a79d171568b4d6d84876bbc6272068f22a7ab90d16cfe354e6851d75c8',
  kernel:'ffcc2590b73eaf3fc0d8cb3f7b0852180a7b5357',
  law:'https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/unison/round_screen',
  data:'https://floatingpragma.ai/experiments/lss202-data.html'
};
export const SEEDS=[1801,2801,3801,41001];
export const RUN_IDS=[0,1,2,3,4].flatMap(L=>SEEDS.map(s=>`L${L}-${s+L}`));
export const DEFAULT_RUN='L3-1804';
export const homesAt=L=>20*4**L;

const cache=new Map();
async function fetchBytes(url){
  if(cache.has(url)) return cache.get(url);
  const p=fetch(url).then(r=>{if(!r.ok) throw Error(`Could not read ${url.split('/').slice(-2).join('/')} (${r.status}).`);return r.arrayBuffer();});
  cache.set(url,p);
  try{return await p;}catch(e){cache.delete(url);throw e;}
}
const json=buf=>JSON.parse(new TextDecoder().decode(buf));

export async function releaseManifest(){
  const buf=await fetchBytes(RELEASE.base+'manifest.json');
  const digest=await sha256hex(buf);
  return {manifest:json(buf),verified:digest===RELEASE.manifest_sha256,digest};
}

// A run of the release: manifest, home records and the receivers' result, each checked
// against the SHA-256 that the run manifest lists.
export async function openRelease(id){
  if(!RUN_IDS.includes(id)) throw Error('Unknown run '+id+'.');
  const base=RELEASE.base+id+'/';
  const [mbuf,hbuf,rbuf]=await Promise.all(['manifest.json','home.json','result.json'].map(f=>fetchBytes(base+f)));
  const manifest=json(mbuf);
  const checks={};
  for(const [name,buf] of [['home.json',hbuf],['result.json',rbuf]]){
    const want=manifest.files?.[name]?.sha256;
    checks[name]=want?(await sha256hex(buf))===want:null;
  }
  return {
    kind:'release',id,base,manifest,home:json(hbuf),result:json(rbuf),checks,
    files:Object.entries(manifest.files||{}).map(([name,f])=>({name,bytes:f.bytes,sha256:f.sha256,url:base+name})),
    passArchive:async()=>fetchBytes(base+'pass.npz'),
    passBytes:manifest.files?.['pass.npz']?.bytes
  };
}

// A replay folder that the command line wrote, opened from this computer.
export async function openLocal(fileList){
  const files=new Map([...fileList].map(f=>[f.name,f]));
  if(!files.has('home.json')) throw Error('Choose a folder or files that include home.json.');
  const text=async n=>files.has(n)?JSON.parse(await files.get(n).text()):null;
  const home=await text('home.json');
  const result=await text('result.json');
  const manifest=await text('manifest.json');
  const checks={};
  if(manifest?.files) for(const [name,f] of Object.entries(manifest.files)) if(files.has(name))
    checks[name]=(await sha256hex(await files.get(name).arrayBuffer()))===f.sha256;
  return {
    kind:'local',id:`local L${home.level}-${home.seed}`,home,result,manifest,checks,
    files:[...files.values()].map(f=>({name:f.name,bytes:f.size})),
    passArchive:files.has('pass.npz')?async()=>files.get('pass.npz').arrayBuffer():null,
    passBytes:files.get('pass.npz')?.size
  };
}
