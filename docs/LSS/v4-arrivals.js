// Observer 0's receipt of initial loads. Times here never advance a prepared release.
import {checked,files,pin} from './v4-archive.js';
export const receiptDigest='eded3c54b6dbced107b8aa076875b79f6ae463e584bab29889935d7c5daca9f2';

export function lookup(meta,issuers,words,ex){
  const i=issuers.indexOf(ex.rows[0]);
  if(meta.manifest_sha256!==pin||meta.receiver!==1597151118||meta.triples!==issuers.length||
     words.length!==issuers.length*3||i<0)throw Error('Unexpected observer directory.');
  return [0,1,2].map(j=>{
    const word=words[3*i+j];
    if(word===-1)return null;
    const entry=[word>>4,(word>>2)&3,word&3];
    if(word<0||entry[0]>meta.last_productive||entry[2]!==ex.loads[j])
      throw Error('Arrival and home load disagree.');
    return entry;
  });
}

let directory;
async function load(){
  const get=async(name,digest)=>checked(await fetch(new URL(name,files)),digest);
  const meta=JSON.parse(new TextDecoder().decode(await get('arrivals.json',receiptDigest)));
  const [issuers,words]=await Promise.all([
    get('eligible.bin',meta.issuer_index_sha256),get('arrivals.bin',meta.binary_sha256)
  ]);
  return [meta,new Uint32Array(issuers),new Int32Array(words)];
}
export async function arrivals(ex){
  if(!directory)directory=load().catch(e=>{directory=null;throw e;});
  return lookup(...await directory,ex);
}
