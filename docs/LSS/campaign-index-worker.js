import {readIndexManifest,readIndexBoard,queryIndex} from './campaign-index-core.js';
import {archiveIndexSHA256} from './archive-index-pin.js';

const manifests=new Map(),boards=new Map();
let newest=0;
self.onmessage=async({data})=>{
  const {id,board,base,filter}=data;newest=id;
  try{
    let promise=manifests.get(base);
    if(!promise){promise=readIndexManifest(base,{pin:archiveIndexSHA256});manifests.set(base,promise);}
    let manifest;
    try{manifest=await promise;}catch(error){manifests.delete(base);throw error;}
    if(id!==newest)return;
    const key=base+'|'+board;
    let request=boards.get(key);
    if(!request){
      request=readIndexBoard(manifest,board,base,{progress:(made,total)=>self.postMessage({kind:'progress',board,base,made,total})});
      boards.set(key,request);
    }
    let index;
    try{index=await request;}catch(error){boards.delete(key);throw error;}
    if(id!==newest)return;
    const result=queryIndex(index,filter);
    self.postMessage({kind:'result',id,board,domain:index.domain,shapes:[...new Set(Object.values(manifest.classes))],
      flags:manifest.fixed_flags,manifestHash:archiveIndexSHA256,result});
  }catch(error){if(id===newest)self.postMessage({kind:'error',id,message:error.message});}
};
