import {archiveRoot} from './electric-archive.js';
import {sha256} from './digest.js';

// Read one whole file, or the byte range {start,end,size} of one. A request or a body that fails in transit
// names its source in place of the browser's bare "Failed to fetch" or "network error". A refused request
// names the file and its HTTP status. A range the server did not return is refused before its body is read.
export async function readBytes(url,{load=fetch,signal,range,source}={}){
  const file=url.pathname.split('/').pop();
  source??=url.href.startsWith(archiveRoot.href)?'Level 202 observation archive':'site';
  const options=range?{signal,headers:{Range:'bytes='+range.start+'-'+range.end}}:signal?{signal}:undefined;
  const transit=(cause,message)=>cause instanceof TypeError?new Error(message,{cause}):cause;
  let response;
  try{response=await load(url,options);}
  catch(cause){throw transit(cause,'The '+source+' could not be reached.');}
  if(!response.ok)throw new Error('Could not read '+file+' ('+response.status+').');
  // A server that ignores the range sends the whole file. Stop that transfer.
  if(range&&(response.status!==206||response.headers.get('Content-Range')!=='bytes '+range.start+'-'+range.end+'/'+range.size)){
    await response.body?.cancel().catch(()=>{});
    throw new Error('The archive did not return the requested range of '+file+'.');
  }
  try{return await response.arrayBuffer();}
  catch(cause){throw transit(cause,'The transfer of '+file+' from the '+source+' was interrupted.');}
}
export async function sha256Hex(bytes){
  return Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
}
