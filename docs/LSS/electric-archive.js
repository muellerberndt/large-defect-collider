// A bounded read from the versioned material objects. The API can look up
// arbitrary full addresses; this reader indexes the stored row and its peers.
export const release = '20261203-electric-seams-v1';
export const archiveRoot = new URL('https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/'+release+'/observations/');
export const runs = ['level1','level2','level3','level4','level8','level10','level13','level15-patch','level202-r2582','level202-r3000'];
const missing = -128;
const sha256 = /^[0-9a-f]{64}$/;
// Calibrated charges of the seven stocks, in thirds of e. A sharp reading is one of these, and a primary
// comparison moves three thirds or none.
const chargeThirds = [0,1,1,1,0,-3,-3];
export async function supplementaryRuns({base=archiveRoot,load=fetch,signal}={}) {
  const response=await load(new URL('supplementary.json',base),{signal});
  if(response.status===404)return [];
  if(!response.ok)throw new Error('Supplementary run register unavailable.');
  const index=await response.json();
  if(index.schema!=='oph.reciprocal-seam.observations.supplementary.v1'||
    index.release!==release||!index.runs||typeof index.runs!=='object'||Array.isArray(index.runs))
    throw new Error('Unrecognized supplementary run register.');
  return Promise.all(Object.entries(index.runs).map(async ([run,entry])=>{
    if(!/^level202-r[1-9][0-9]*$/.test(run)||runs.includes(run)||
      entry?.manifest!==run+'/manifest.json'||!sha256.test(entry.manifest_sha256))
      throw new Error('Invalid supplementary manifest reference.');
    const result=await load(new URL(entry.manifest,base),{signal});
    if(!result.ok)throw new Error('Supplementary manifest unavailable.');
    const bytes=await result.arrayBuffer();
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const hex=Array.from(hash,byte=>byte.toString(16).padStart(2,'0')).join('');
    if(hex!==entry.manifest_sha256)throw new Error('Supplementary manifest digest mismatch.');
    const manifest=JSON.parse(new TextDecoder().decode(bytes));
    if(manifest.schema!=='oph.reciprocal-seam.observations.run.v1'||manifest.release!==release||
      manifest.run!==run||!Number.isSafeInteger(manifest.owners)||manifest.owners<1||
      manifest.owners!==entry.owners||!sha256.test(manifest.electric_sha256))
      throw new Error('Supplementary manifest does not match the register.');
    return {run,owners:manifest.owners,electricSHA256:manifest.electric_sha256};
  }));
}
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
function validateRow(index,owners) {
  if(!Number.isSafeInteger(index)||index<0||index>=owners)throw new RangeError('Observer row is outside this run.');
}
async function readRange(folder,name,index,width,load,signal){
  const start=index*width,end=start+width-1;
  const response=await load(new URL(name,folder),{headers:{Range:'bytes='+start+'-'+end},signal});
  if(response.status!==206)throw new Error('The archive did not supply the requested byte range for '+name+'.');
  if(!response.headers.get('Content-Range')?.startsWith('bytes '+start+'-'+end+'/'))throw new Error('Wrong archive range for '+name+'.');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==width)throw new Error('Incomplete archive row for '+name+'.');
  return bytes;
}
function signed(bytes){return Array.from(new Int8Array(bytes));}
function readLinks(bytes){const view=new DataView(bytes);return [0,4,8].map(offset=>view.getUint32(offset,true));}
export async function observe(run,index,{base=archiveRoot,load=fetch,signal}={}) {
  let supplemental;
  if(!runs.includes(run)){
    if(!/^level202-r[1-9][0-9]*$/.test(run))throw new RangeError('Unknown settled run.');
    supplemental=(await supplementaryRuns({base,load,signal})).find(item=>item.run===run);
    if(!supplemental)throw new RangeError('Unknown settled run.');
  }
  const folder=new URL(run+'/material/',base);
  const response=await load(new URL('electric-summary.json',folder),{signal});
  if(!response.ok)throw new Error('The verified electric release is unavailable for this run.');
  const summary=await response.json();
  if(summary.schema!=='oph.reciprocal-seam.electric.v1'||summary.release!==release||summary.record_bytes!==8||
    summary.unit!=='e/3'||summary.missing_i8!==missing||!Array.isArray(summary.charge_thirds)||
    summary.charge_thirds.length!==chargeThirds.length||summary.charge_thirds.some((q,i)=>q!==chargeThirds[i])||
    !Number.isSafeInteger(summary.owners)||summary.owners<1||
    !sha256.test(summary.electric_sha256))throw new Error('Unrecognized signed electric archive.');
  if(supplemental&&(summary.electric_sha256!==supplemental.electricSHA256||summary.owners!==supplemental.owners))
    throw new Error('Supplementary electric record does not match its manifest.');
  validateRow(index,summary.owners);
  const get=(name,i,width)=>readRange(folder,name,i,width,load,signal);
  const row=async i=>{
    const [electric,adjacency,reverse]=await Promise.all([get('electric.i8',i,8),get('neighbors.u32',i,12),get('reverse.u8',i,3)]);
    const reading=signed(electric);
    if(reading.slice(0,3).some(v=>v!==missing&&v!==0&&Math.abs(v)!==3)||reading.slice(5,7).some(q=>!chargeThirds.includes(q)))
      throw new Error('An electric reading lies outside the calibrated values.');
    return {electric:reading,neighbors:readLinks(adjacency),reverse:Array.from(new Uint8Array(reverse))};
  };
  const home=await row(index);
  const sparse=run.endsWith('-patch') || run.startsWith('level202-');
  const core=sparse ? new Uint8Array(await get('core-mask.u8',index,1))[0] : 1;
  if(core!==0&&core!==1)throw new Error('Invalid core membership.');
  const readings=await Promise.all(home.neighbors.map(async(peer,slot)=>{
    const value=home.electric[slot],back=home.reverse[slot];
    if(peer===0xffffffff){
      if(value!==missing || home.electric[7]===slot)throw new Error('An exterior seam carries an unattested receipt.');
      return {slot,peer:null,back:null,primary:null,booked:null};
    }
    validateRow(peer,summary.owners);
    if(peer===index||back>2)throw new Error('Invalid gateway address.');
    const remote=await row(peer);
    if(remote.neighbors[back]!==index||remote.reverse[back]!==slot)throw new Error('Peers disagree on gateway addressing.');
    const opposite=remote.electric[back];
    if(value===missing?opposite!==missing:opposite!==-value)throw new Error('Peers disagree on primary flux.');
    const booked=home.electric[7]===slot;
    if(booked!==(remote.electric[7]===back))throw new Error('Peers disagree on the booked route.');
    if(booked&&[3,4].some(k=>home.electric[k]===missing||remote.electric[k]!==-home.electric[k]))
      throw new Error('Peers disagree on booked outward flux.');
    if(booked&&(value===missing||[home.electric[6],remote.electric[6]].includes(missing)||
      home.electric[3]!==value+remote.electric[6]-home.electric[6]||home.electric[4]!==value))
      throw new Error('Booked exchange or inverse disagrees with the measured charge transfer.');
    return {slot,peer,back,primary:value===missing?null:value,booked:booked?[home.electric[3],home.electric[4]]:null};
  }));
  if(home.electric[7]===missing&&[3,4].some(k=>home.electric[k]!==missing))
    throw new Error('Missing booked slot for an electric reading.');
  if(home.electric[7]!==missing && ![0,1,2].includes(home.electric[7]))throw new Error('Invalid booked gateway.');
  const charge=home.electric.slice(5,7).map(v=>v===missing?null:v);
  const outwardChange=readings.reduce((sum,reading)=>sum+(reading.primary??0),0);
  if(charge.includes(null)||outwardChange!==charge[1]-charge[0])
    throw new Error('Primary charge change disagrees with the sum of the recorded electric changes.');
  return {release,run,index,owners:summary.owners,core:!!core,seed:summary.seed,shot:summary.shot,readings,charge,
    digest:summary.electric_sha256,summaryURL:new URL('electric-summary.json',folder).href};
}
